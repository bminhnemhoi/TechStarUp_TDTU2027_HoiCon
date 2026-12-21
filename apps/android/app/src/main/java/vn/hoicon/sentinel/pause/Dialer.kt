package vn.hoicon.sentinel.pause

import android.content.ActivityNotFoundException
import android.app.Activity
import android.os.Bundle
import android.widget.Toast
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.SentinelServices
import android.content.Context
import android.content.Intent
import android.net.Uri
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.sensing.HcSpikeLog

/**
 * "Hỏi con" only prepares a call. The person confirms it in the dialer. An unset destination
 * leaves the keypad empty. The family is told separately through the `ask_child_pressed` event.
 */
object Dialer {
    fun open(context: Context): Boolean = open(onMissing = { HcSpikeLog.w("no dialer") }) { action ->
        val destination = TokenStorage.create(context).callbackNumber()
        val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (destination != null) intent.data = Uri.fromParts("tel", destination, null)
        context.startActivity(intent)
    }

    /** [start] gets the action only (never a number or data): `ACTION_DIAL` with nothing else. A phone without a dialer ⇒ false, never a throw. */
    internal fun open(onMissing: (Exception) -> Unit = { HcSpikeLog.w("no dialer", it) }, start: (action: String) -> Unit): Boolean = try {
        start(Intent.ACTION_DIAL)
        true
    } catch (e: ActivityNotFoundException) {
        onMissing(e)
        false
    } catch (e: SecurityException) {
        onMissing(e)
        false
    }
}

/** One press of "Hỏi con": the event goes to the family queue first, then the dialer is tried (a missing dialer never hides the press). */
class AskChild(private val record: () -> Unit, private val dial: () -> Boolean) {
    fun press(): Boolean {
        record()
        return dial()
    }
}

/** Private entry point for a notification tap when Android cannot show the full pause. */
class AskChildActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?): Unit {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) {
            val opened = if (intent.action == DIAL_ONLY) Dialer.open(this) else SentinelServices.of(this).askChild(this)
            if (!opened) Toast.makeText(this, R.string.e6_dialer_failed, Toast.LENGTH_LONG).show()
        }
        finish()
    }

    companion object {
        const val DIAL_ONLY = "vn.hoicon.sentinel.DIAL_ONLY"
    }
}
