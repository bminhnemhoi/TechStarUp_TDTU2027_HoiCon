package vn.hoicon.sentinel

import android.content.ClipboardManager
import android.content.Intent
import vn.hoicon.sentinel.linkguard.ReadOnlyActivity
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import vn.hoicon.sentinel.data.lookup.LookupOutcome
import vn.hoicon.sentinel.pause.Speaker
import vn.hoicon.sentinel.ui.LookupConsentScreen
import vn.hoicon.sentinel.ui.LookupLook
import vn.hoicon.sentinel.ui.subject
import vn.hoicon.sentinel.ui.visibleReasons
import vn.hoicon.sentinel.ui.sp.SpCheckScreen
import vn.hoicon.sentinel.ui.sp.SpResultScreen
import vn.hoicon.sentinel.ui.sp.SpVerdict
import androidx.compose.ui.res.stringResource
import vn.hoicon.sentinel.ui.QrScan
import vn.hoicon.sentinel.ui.animateLinkResult
import vn.hoicon.sentinel.ui.lookupSpeech
import vn.hoicon.sentinel.ui.noticeText
import vn.hoicon.sentinel.ui.splitDisclosure
import vn.hoicon.sentinel.ui.MotionScreen

/**
 * E10 "Kiểm tra số hay đường link" (Spec 026). Opened from E6 only ([MainActivity] has already made sure the device is
 * paired and the current disclosure accepted), never exported. Nothing here is on the safe-pause path: the pause
 * works without it, and a lookup that cannot reach the server falls back to the on-device list.
 */
class LookupActivity : ComponentActivity() {
    private val model: LookupModel by viewModels()
    private var askChildMessage by mutableStateOf<Int?>(null)
    private val canScan by lazy { QrScan.available(this) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        model.incidentId = intent.getStringExtra(EXTRA_INCIDENT_ID)
        setContent {
            // Warnings, calls and transfers must be at full contrast on the first frame.
            val animate = model.step != LookupStep.RESULT || model.outcome?.let(::animateLinkResult) == true
            MotionScreen(model.step.ordinal, enabled = animate) {
                when (model.step) {
                    LookupStep.CONSENT -> {
                        ReadAloud(LookupStep.CONSENT) { resources.getStringArray(R.array.lookups_consent_speech).toList() }
                        LookupConsentScreen(
                            onAccept = { model.acceptConsent(resources) },
                            onDecline = ::finish,
                            onListen = { speak(resources.getStringArray(R.array.lookups_consent_speech).toList()) },
                        )
                    }
                    LookupStep.INPUT -> SpCheckScreen(
                        text = model.text,
                        error = model.error?.let { stringResource(it.message) },
                        checking = model.checking,
                        canScan = canScan,
                        onTextChange = model::onTextChange,
                        onPaste = ::paste,
                        onScan = { QrScan.scan(this) { raw -> if (raw == null) model.scanFailed() else model.onScanned(raw) } },
                        onCheck = model::check,
                        onBack = ::finish,
                    )
                    LookupStep.RESULT -> model.outcome?.let { outcome ->
                        BackHandler(onBack = ::backToInput)
                        ReadAloud(outcome) { sentences(outcome) }
                        val look = LookupLook.of(outcome)
                        val answer = outcome as? LookupOutcome.Answer
                        SpResultScreen(
                            verdict = when (look) {
                                LookupLook.DANGEROUS -> SpVerdict.DANGER
                                LookupLook.WARNING, LookupLook.OFFLINE_LISTED, LookupLook.TRANSFER -> SpVerdict.WARN
                                LookupLook.SAFE -> SpVerdict.SAFE
                                else -> SpVerdict.UNKNOWN
                            },
                            title = stringResource(look?.title ?: noticeText((outcome as LookupOutcome.Notice).reason)),
                            advice = look?.let { stringResource(it.shortAdvice(outcome)) } ?: "",
                            subject = subject(outcome).ifBlank { null },
                            reasons = answer?.let { visibleReasons(it.answer.kind, it.answer.reasons.map { r -> r.text }) }.orEmpty(),
                            sources = answer?.answer?.sources?.map { src ->
                                if (src.type == "heuristic") stringResource(R.string.lookup_rule_source) else src.name
                            }.orEmpty(),
                            message = askChildMessage?.let { stringResource(it) },
                            disclaimer = answer?.answer?.disclaimer?.let { splitDisclosure(it).second }?.ifBlank { null }
                                ?: stringResource(R.string.sp_result_reference),
                            onCall = ::askChild,
                            onDone = ::finish,
                            onListen = { speak(sentences(outcome)) },
                            onPreview = model.previewUrl?.let { url ->
                                {
                                    Speaker.stop()
                                    startActivity(Intent(this, ReadOnlyActivity::class.java).putExtra(ReadOnlyActivity.IntentKey, url))
                                }
                            },
                        )
                    }
                }
            }
        }
    }

    /** Reads the clipboard only when the person taps "Dán đường link". */
    private fun paste() {
        val clip = getSystemService(ClipboardManager::class.java).primaryClip
        model.paste(clip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(this))
    }

    private fun backToInput() {
        askChildMessage = null
        model.backToInput()
    }

    /** "Hỏi con": the same as on E6: tell the family and open the dialer. */
    private fun askChild() {
        val opened = SentinelServices.of(this).askChild(this)
        askChildMessage = if (opened) R.string.e6_ask_child_sent else R.string.e6_dialer_failed
    }

    /** Read the verdict and advice, or the reason a verdict was unavailable. */
    private fun sentences(outcome: LookupOutcome): List<String> {
        if (outcome is LookupOutcome.Notice) return listOf(getString(noticeText(outcome.reason)))
        val look = LookupLook.of(outcome) ?: return emptyList()
        return lookupSpeech(getString(look.title), getString(look.actionFor(outcome)))
    }

    private fun speak(sentences: List<String>) = Speaker.speak(this, sentences)

    @Composable
    private fun ReadAloud(key: Any, sentences: () -> List<String>) {
        LaunchedEffect(key) {
            // TalkBack users already hear the screen; two voices at once is worse than one.
            val screenReader = getSystemService(AccessibilityManager::class.java).isTouchExplorationEnabled
            if (!screenReader && model.lastSpoken != key) {
                model.lastSpoken = key
                speak(sentences())
            }
        }
        DisposableEffect(key) { onDispose { Speaker.stop() } }
    }

    companion object {
        /** An open incident this check belongs to (optional): a dangerous answer then also raises the family's level. */
        const val EXTRA_INCIDENT_ID = "vn.hoicon.extra.LOOKUP_INCIDENT_ID"
    }
}
