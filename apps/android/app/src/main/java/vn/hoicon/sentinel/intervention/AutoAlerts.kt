package vn.hoicon.sentinel.intervention

import android.content.Context
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONException
import vn.hoicon.sentinel.BuildConfig
import vn.hoicon.sentinel.SentinelServices
import vn.hoicon.sentinel.data.local.TokenStorage

/** Independent of the pause and v1 outbox. No queued retries, no sharing the device token with v2. */
internal object AutoAlerts {
    val api: AlertApi by lazy { AlertApi(BuildConfig.API_BASE_URL) }
    private val attempts = AlertOnce()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    fun trigger(
        context: Context,
        key: String,
        reason: AlertReason,
        drill: Boolean = false,
        result: ((Boolean) -> Unit)? = null,
    ): Unit {
        val app = context.applicationContext
        scope.launch {
            val store = TokenStorage.create(app)
            val session = store.alertSession() ?: return@launch
            if (drill || key.isBlank()) return@launch
            fun allowed(): Boolean =
                store.alertSession() == session && store.alertMode().permits(reason.purpose) &&
                    !store.needsRepair && store.pendingDeleteId == null && SentinelServices.of(app).mayShare()
            if (!allowed()) return@launch
            val sent = try {
                val me = api.me(session)
                val remote = AlertMode.fromMe(me)
                // A web downgrade to risk-only must still allow a later explicit "yes" on this screen.
                if (!remote.permits(reason.purpose)) return@launch
                if (!allowed() || !attempts.claim(key, store.alertMode(), reason, drill)) return@launch
                AlertApi.hasRecipient(me) && api.send(session, reason)
            } catch (failure: AlertFailure) {
                if (failure.status == 401 && store.alertSession() == session) store.saveAlerts(null, AlertMode.MANUAL)
                false
            } catch (_: IOException) {
                false
            } catch (_: JSONException) {
                false
            }
            result?.invoke(sent)
        }
    }
}
