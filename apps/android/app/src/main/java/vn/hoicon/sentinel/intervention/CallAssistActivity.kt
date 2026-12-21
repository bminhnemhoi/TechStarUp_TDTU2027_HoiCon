package vn.hoicon.sentinel.intervention

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.core.service.quicksettings.PendingIntentActivityWrapper
import androidx.core.service.quicksettings.TileServiceCompat
import java.util.UUID
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.pause.Dialer
import vn.hoicon.sentinel.pause.SafePauseActivity
import vn.hoicon.sentinel.pause.PauseRequest
import vn.hoicon.sentinel.ui.MotionScreen
import vn.hoicon.sentinel.ui.NoticePanel
import vn.hoicon.sentinel.ui.OnboardingScaffold
import vn.hoicon.sentinel.ui.PrimaryButton
import vn.hoicon.sentinel.ui.SecondaryButton

/** Independent of the four-question assistant so existing tiles keep their original action. */
class UrgedTile : TileService() {
    override fun onStartListening(): Unit {
        super.onStartListening()
        qsTile?.apply {
            state = Tile.STATE_INACTIVE
            subtitle = getString(R.string.urged_tile_hint)
            updateTile()
        }
    }

    override fun onClick(): Unit {
        super.onClick()
        if (isLocked) unlockAndRun { pause() } else pause()
    }

    private fun pause(): Unit {
        val intent = SafePauseActivity.intent(this, PauseRequest.manual())
        TileServiceCompat.startActivityAndCollapse(this, PendingIntentActivityWrapper(this, 61, intent, 0, false))
    }
}

class CallAssistTile : TileService() {
    override fun onClick(): Unit {
        super.onClick()
        if (isLocked) unlockAndRun { openAssistant() } else openAssistant()
    }

    private fun openAssistant(): Unit {
        val intent = Intent(this, CallAssistActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        TileServiceCompat.startActivityAndCollapse(this, PendingIntentActivityWrapper(this, 0, intent, 0, false))
    }
}

/** Local /goi equivalent. Silent during calls. No audio, network or sign-in needed for the guidance. */
class CallAssistActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?): Unit {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (Build.VERSION.SDK_INT >= 31) window.setHideOverlayWindows(true)
        setContent {
            val key = rememberSaveable { UUID.randomUUID().toString() }
            var answer by rememberSaveable { mutableStateOf<Boolean?>(null) }
            var notice by rememberSaveable { mutableStateOf<Int?>(null) }
            val yes = answer == true
            LaunchedEffect(answer) {
                if (answer == false || notice != null) return@LaunchedEffect
                val reason = if (yes) AlertReason.ANSWER else AlertReason.PAUSE
                AutoAlerts.trigger(this@CallAssistActivity, key, reason) { sent ->
                    runOnUiThread { notice = if (sent) R.string.call_sent else R.string.call_failed }
                }
            }
            MotionScreen(depth = if (answer == null) 0 else 1, enabled = !yes) {
                OnboardingScaffold(actions = {
                    if (answer == null) {
                        PrimaryButton(getString(R.string.call_yes), { answer = true })
                        SecondaryButton(getString(R.string.call_no), { answer = false })
                    } else {
                        PrimaryButton(getString(R.string.call_dial), {
                            if (!Dialer.open(this@CallAssistActivity)) notice = R.string.e6_dialer_failed
                        })
                        SecondaryButton(getString(R.string.call_close), ::finish)
                    }
                }) {
                    Text(getString(R.string.call_tile), style = MaterialTheme.typography.bodyMedium)
                    when (answer) {
                        null -> {
                            Text(getString(R.string.call_question), style = MaterialTheme.typography.headlineSmall)
                            Text(getString(R.string.call_private), style = MaterialTheme.typography.bodyMedium)
                        }
                        true -> {
                            Text(getString(R.string.call_end), style = MaterialTheme.typography.headlineSmall)
                            Text(getString(R.string.call_say), style = MaterialTheme.typography.bodyLarge)
                            NoticePanel(getString(R.string.call_warning))
                        }
                        false -> {
                            Text(getString(R.string.call_unsure), style = MaterialTheme.typography.headlineSmall)
                            Text(getString(R.string.call_verify), style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                    notice?.let { NoticePanel(getString(it)) }
                }
            }
        }
    }
}
