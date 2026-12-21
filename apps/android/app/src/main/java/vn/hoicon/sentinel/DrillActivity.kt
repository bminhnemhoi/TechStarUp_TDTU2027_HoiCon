package vn.hoicon.sentinel

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.accessibility.AccessibilityManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.launch
import vn.hoicon.sentinel.domain.rules.RiskWindowManager
import vn.hoicon.sentinel.domain.drill.DrillUi
import vn.hoicon.sentinel.domain.drill.StopReason
import vn.hoicon.sentinel.pause.Speaker
import vn.hoicon.sentinel.ui.DrillScreen
import vn.hoicon.sentinel.ui.MotionScreen

/**
 * E11 "Luyện tập nhận biết lừa đảo" (Spec 028). Opened by tapping the invitation notification, never exported and never
 * started on its own: no full-screen intent, so it cannot cover a real call or the safe pause. It does not depend on the
 * network; the saved offer carries the whole script.
 */
class DrillActivity : ComponentActivity() {
    private val model: DrillModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        watchRiskWindow()
        setContent {
            val ui = model.ui
            val depth = when (ui) {
                DrillUi.Invite -> 0
                // The explanation follows the question before advancing to the next scenario.
                is DrillUi.Step -> ui.index * 2 + if (ui.feedback == null) 1 else 2
                is DrillUi.Debrief -> Int.MAX_VALUE
                is DrillUi.Stopped -> 0
            }
            MotionScreen(depth, enabled = ui !is DrillUi.Stopped && !model.realCallOn) {
                // Back: on the invitation it is "Để lúc khác"; during the drill "Dừng luyện tập"; on the debrief "Xong".
                when (ui) {
                    DrillUi.Invite -> BackHandler(onBack = ::decline)
                    is DrillUi.Step -> BackHandler(onBack = model::back)
                    is DrillUi.Debrief -> BackHandler(onBack = ::complete)
                    else -> Unit
                }
                ReadAloud(ui)
                DrillScreen(
                    ui = ui,
                    onStart = model::start,
                    onLater = ::decline,
                    onChoose = model::choose,
                    onNext = model::next,
                    onStop = model::stop,
                    onDone = ::complete,
                    onClose = ::finish,
                    onListen = { if (model.riskWindowKnown && !model.realCallOn) speak(ui) },
                )
            }
        }
    }

    /**
     * The voice is shared with the safe pause (one TTS for the whole app). While a risk window is open this screen gives
     * way: it ends the drill, stays silent and never stops the speaker (Spec 028 FR-008, constitution I).
     */
    private fun watchRiskWindow() {
        val dao = SentinelServices.of(this).database.riskWindow()
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.CREATED) {
                dao.observe().collect { model.onRealCall(RiskWindowManager.isOpen(it, System.currentTimeMillis())) }
            }
        }
    }

    private fun decline() {
        model.decline()
        finish()
    }

    private fun complete() {
        model.complete()
        finish()
    }

    /** Read the exercise and feedback directly. The AI label stays on screen. */
    private fun sentences(ui: DrillUi): List<String> = when (ui) {
        DrillUi.Invite -> listOf(getString(R.string.drill_invite_title), getString(R.string.drill_invite_body))
        is DrillUi.Step -> ui.feedback?.let { listOf(getString(if (it.correct) R.string.drill_right else R.string.drill_wrong), it.text) }
            ?: buildList {
                add(getString(R.string.drill_caller_says))
                add(ui.lineVi)
                add(getString(R.string.drill_pick))
                // The options in the order on screen, so a person who only listens can still choose.
                ui.choices.forEachIndexed { i, c -> add(getString(R.string.drill_option, i + 1, c.labelVi)) }
            }
        is DrillUi.Debrief -> buildList {
            add(ui.evaluation.praiseVi)
            add(getString(R.string.drill_debrief_score, ui.evaluation.correctCount, ui.evaluation.total))
            add(getString(R.string.drill_debrief_flags))
            addAll(ui.evaluation.redFlagsVi)
            add(getString(R.string.drill_debrief_family))
            add(getString(R.string.drill_debrief_speech_end))
        }
        is DrillUi.Stopped -> listOf(
            getString(R.string.drill_stopped_title),
            // The same words as the screen: "no one is calling" must never be said over a real call.
            getString(
                when (ui.reason) {
                    StopReason.UNAVAILABLE -> R.string.drill_expired_body
                    StopReason.CALL -> R.string.drill_call_body
                    StopReason.BY_PERSON -> R.string.drill_stopped_body
                },
            ),
        )
    }

    private fun speak(ui: DrillUi) = Speaker.speak(this, sentences(ui))

    @Composable
    private fun ReadAloud(ui: DrillUi) {
        // One read per screen: the feedback after a choice is a new thing to hear, so it is part of the key.
        val key = when (ui) {
            is DrillUi.Step -> Triple(ui.index, ui.feedback?.chosenId, "step")
            else -> ui
        }
        // Wait until the risk window has been read once: speaking first and learning of a call afterwards talks over it.
        val known = model.riskWindowKnown
        LaunchedEffect(key, known) {
            // TalkBack users already hear the screen; two voices at once is worse than one.
            val screenReader = getSystemService(AccessibilityManager::class.java).isTouchExplorationEnabled
            if (known && !screenReader && !model.realCallOn && model.lastSpoken != key) {
                model.lastSpoken = key
                speak(ui)
            }
        }
        // Never cut the safe pause's own words: only stop what this screen said.
        DisposableEffect(key) { onDispose { if (!model.realCallOn) Speaker.stop() } }
    }

    companion object {
        fun intent(context: Context): Intent = Intent(context, DrillActivity::class.java)
    }
}
