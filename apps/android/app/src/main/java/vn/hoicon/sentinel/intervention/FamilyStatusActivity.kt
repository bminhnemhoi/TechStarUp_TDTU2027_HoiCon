package vn.hoicon.sentinel.intervention

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONException
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.pause.AskChildActivity
import vn.hoicon.sentinel.sensing.HcSpikeLog
import vn.hoicon.sentinel.ui.sp.SpAlertedScreen
import vn.hoicon.sentinel.ui.sp.SpLocal
import vn.hoicon.sentinel.ui.sp.SpReply
import vn.hoicon.sentinel.ui.sp.SpReplyScreen
import vn.hoicon.sentinel.ui.theme.HoiConTheme

/**
 * "Đã báo" after a pause whose alert the server accepted, then the family's answer in the same place. Asks the server only
 * while it is visible; [FamilyDeliveryWorker] keeps asking in the background and its notification opens this screen.
 */
class FamilyStatusActivity : ComponentActivity() {
    private var reply by mutableStateOf<FamilyReply?>(null)
    private var single by mutableStateOf(false)
    private var waiting by mutableStateOf(true)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // The bank app can be right behind this page: back does what the safe button does, as on the pause.
        onBackPressedDispatcher.addCallback(this) { home() }
        read(intent)
        savedInstanceState?.getString(REPLY)?.let { saved -> reply = strongest(reply, FamilyReply.entries.firstOrNull { it.name == saved }) }
        setContent {
            HoiConTheme {
                val name = if (single) SpLocal.callName(this) else null
                when (reply) {
                    null -> SpAlertedScreen(name, waiting, ::call, ::home)
                    FamilyReply.SCAM -> SpReplyScreen(name, SpReply.SCAM, ::call, ::home)
                    FamilyReply.CALL_ME -> SpReplyScreen(name, SpReply.CALL, ::call, ::home)
                    FamilyReply.KNOWN -> SpReplyScreen(name, SpReply.KNOWN, ::call, ::home)
                }
            }
        }
        lifecycleScope.launch { repeatOnLifecycle(Lifecycle.State.RESUMED) { ask() } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        reply = null // a new alert, or the reply the notification carries
        read(intent)
    }

    override fun onResume() {
        super.onResume()
        FamilyDelivery.onScreen = reply
    }

    override fun onPause() {
        FamilyDelivery.onScreen = null
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString(REPLY, reply?.name)
    }

    private fun read(intent: Intent) {
        reply = FamilyReply.entries.firstOrNull { it.name == intent.getStringExtra(REPLY) }
        single = if (reply != null) intent.getBooleanExtra(SINGLE, false) else FamilyDelivery.latest?.single == true
    }

    private suspend fun ask() {
        while (true) {
            val sent = FamilyDelivery.latest
            waiting = sent?.waiting(System.currentTimeMillis()) == true
            if (sent == null || !sent.asksAgain(reply, System.currentTimeMillis())) return
            val next = withContext(Dispatchers.IO) {
                try {
                    TokenStorage.create(applicationContext).alertSession()?.let { AutoAlerts.api.reply(it, sent.id) }
                } catch (_: IOException) {
                    null // offline or a server hiccup: the next round asks again
                } catch (_: JSONException) {
                    null
                }
            }
            if (next != null && sent == FamilyDelivery.latest) {
                reply = strongest(reply, next)
                FamilyDelivery.onScreen = reply
                getSystemService(NotificationManager::class.java).cancel(FamilyDelivery.NOTIFICATION_ID)
            }
            delay(ASK_EVERY_MS)
        }
    }

    private fun call() {
        startActivity(Intent(this, AskChildActivity::class.java).setAction(AskChildActivity.DIAL_ONLY))
        finish()
    }

    private fun home() {
        try {
            startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: ActivityNotFoundException) {
            HcSpikeLog.w("no home activity", e)
        }
        finish()
    }

    internal companion object {
        private const val REPLY = "reply"
        private const val SINGLE = "single"
        private const val ASK_EVERY_MS = 3_000L

        fun intent(context: Context, reply: FamilyReply? = null, single: Boolean = false): Intent =
            Intent(context, FamilyStatusActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .putExtra(REPLY, reply?.name).putExtra(SINGLE, single)
    }
}
