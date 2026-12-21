package vn.hoicon.sentinel.intervention

import android.content.Context
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONException
import vn.hoicon.sentinel.BuildConfig
import vn.hoicon.sentinel.CallProtection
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
        manual: Boolean = false,
        result: ((Boolean) -> Unit)? = null,
    ): Unit {
        if (drill || key.isBlank() || (manual && reason != AlertReason.VOICE)) return
        val app = context.applicationContext
        val episode = CallProtection.activeKey ?: if (key.startsWith("pause:")) {
            CallProtection.pauseEpisode(app) ?: key
        } else key
        scope.launch {
            val store = TokenStorage.create(app)
            fun failed(): Unit {
                if (reason == AlertReason.VOICE) result?.invoke(false)
            }
            val session = store.alertSession() ?: return@launch failed()
            fun allowed(): Boolean =
                store.alertSession() == session && (manual || store.alertMode().permits(reason.purpose)) &&
                    (reason != AlertReason.VOICE || store.voiceAllowed()) &&
                    !store.needsRepair && store.pendingDeleteId == null && SentinelServices.of(app).mayShare()
            if (!allowed()) return@launch failed()
            var claimed = false
            var sent = false
            try {
                val me = api.me(session)
                val remote = AlertMode.fromMe(me)
                // A web downgrade to risk-only must still allow a later explicit "yes" on this screen.
                if (!manual && !remote.permits(reason.purpose)) return@launch failed()
                if (!allowed()) return@launch failed()
                claimed = attempts.claim(episode, store.alertMode(), reason, drill, manual = manual)
                if (!claimed) {
                    // A pause, financial hint, or manual tap can reach the server before another trigger.
                    // Reuse its actual outcome, including an ambiguous network failure.
                    if (reason == AlertReason.VOICE) result?.invoke(attempts.outcome(episode)?.await() == true)
                    return@launch
                }
                sent = AlertApi.hasRecipient(me) && api.send(session, reason, manual)
            } catch (failure: AlertFailure) {
                if (failure.status == 401 && store.alertSession() == session) store.saveAlerts(null, AlertMode.MANUAL)
                sent = false
            } catch (_: IOException) {
                sent = false
            } catch (_: JSONException) {
                sent = false
            } finally {
                if (claimed) attempts.outcome(episode)?.complete(sent)
            }
            result?.invoke(sent)
        }
    }
}
