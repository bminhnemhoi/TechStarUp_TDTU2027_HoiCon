package vn.hoicon.sentinel

import android.Manifest
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.io.IOException
import java.util.concurrent.Executors
import org.json.JSONException
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.intervention.AutoAlerts
import vn.hoicon.sentinel.intervention.callEpisode
import vn.hoicon.sentinel.sensing.CallSignalStore
import vn.safepause.guard.CallerView
import vn.safepause.guard.Ears

internal object CallProtection : CallSupport {
    override val settingsLabel: String = "Bảo vệ cuộc gọi"
    override fun open(context: Context): Unit = context.startActivity(Intent(context, CallProtectionActivity::class.java))
    override var cardVisible: Boolean by mutableStateOf(false)
    var service: ListeningService? = null
    var trial: Ears? = null
    private val sync = Executors.newSingleThreadExecutor()

    override val listening: Boolean get() = trial?.listening == true || service?.listening == true
    override val activeKey: String? get() = service?.key
    override fun pauseEpisode(context: Context): String? =
        CallSignalStore.load(context)?.latestScreenedAtMs?.let(::callEpisode)

    fun microphone(context: Context): Boolean =
        context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    fun screening(context: Context): Boolean =
        context.getSystemService(RoleManager::class.java).isRoleHeld(RoleManager.ROLE_CALL_SCREENING)

    fun setConsent(store: TokenStorage, enabled: Boolean, onResult: (Boolean) -> Unit): Boolean {
        if (!store.allowVoice(enabled)) return false
        if (!enabled) service?.cancel()
        if (enabled) service?.prepare()
        val session = store.alertSession() ?: return true
        sync.execute {
            if (session != store.alertSession() || enabled != store.voiceAllowed()) return@execute
            val saved = try {
                AutoAlerts.api.setListening(session, enabled)
            } catch (_: IOException) {
                false
            } catch (_: JSONException) {
                false
            }
            Handler(Looper.getMainLooper()).post { if (enabled == store.voiceAllowed()) onResult(saved) }
        }
        return true
    }

    override fun marked(context: Context, h1: String): Boolean =
        h1 in (service?.store ?: TokenStorage.create(context)).markedCallers()

    override fun screen(
        screenedAt: Long, incoming: Boolean, h1: String?, last3: String?, foreign: Boolean, spoofed: Boolean, flagged: Boolean,
    ): Boolean {
        val live = service ?: return false
        if (live.active) return false
        trial?.stop()
        trial = null
        live.cancel()
        if (!incoming || h1 == null || !live.allowed()) return false
        val signs = buildList {
            if (flagged) add("Số đã được cảnh báo.")
            if (spoofed) add("Có thể giả mạo số gọi.")
            if (foreign) add("Cuộc gọi quốc tế.")
        }
        return live.screen(screenedAt, CallerView(h1, last3, signs, flagged))
    }
}
