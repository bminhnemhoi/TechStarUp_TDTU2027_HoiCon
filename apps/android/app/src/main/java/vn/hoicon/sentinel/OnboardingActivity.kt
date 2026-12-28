package vn.hoicon.sentinel

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.res.stringResource
import vn.hoicon.sentinel.pause.Speaker
import vn.hoicon.sentinel.sensing.SensorPermission
import vn.hoicon.sentinel.sensing.SensorPermissions
import vn.hoicon.sentinel.ui.DisclosureDeclinedScreen
import vn.hoicon.sentinel.ui.PairingScreen
import vn.hoicon.sentinel.ui.PermissionStepScreen
import vn.hoicon.sentinel.ui.ProminentDisclosureScreen
import vn.hoicon.sentinel.ui.WelcomeScreen
import vn.hoicon.sentinel.ui.MotionScreen
import vn.hoicon.sentinel.ui.PairingError
import vn.hoicon.sentinel.ui.PairingUi
import vn.hoicon.sentinel.intervention.InterventionActivity
import vn.hoicon.sentinel.ui.QrScan
import vn.hoicon.sentinel.ui.sp.SpDeclinedScreen
import vn.hoicon.sentinel.ui.sp.SpDisclosureScreen
import vn.hoicon.sentinel.ui.sp.SpFamilyScreen
import vn.hoicon.sentinel.ui.sp.SpPairing
import vn.hoicon.sentinel.ui.sp.SpPermissionFlow
import vn.hoicon.sentinel.ui.sp.SpWelcomeScreen

/**
 * First-run flow E1 Chào mừng → E2 Ghép đôi → E3 Công bố nổi bật → E4 Cấp quyền → [MainActivity].
 * [MainActivity] sends the user here until the current disclosure is accepted. E2 can be skipped: the app then protects on the phone
 * only, and the home screen reopens E2 later ([EXTRA_CONNECT]); the family part of the disclosure is asked at that moment.
 * The safe-pause path never goes through here and works without it (no network, no pairing needed).
 */
class OnboardingActivity : ComponentActivity() {
    private val model: OnboardingModel by viewModels()
    private var granted by mutableStateOf(emptySet<SensorPermission>())

    /** Why the last scan gave no invite code (scanner could not open, or the code held no 6 digits); null = nothing to say. */
    private var scanProblem by mutableStateOf<ScanProblem?>(null)
    private val permissions = PermissionOpener(this, onChanged = ::refresh)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (connecting && model.step == OnboardingStep.WELCOME) model.start()
        setContent {
            MotionScreen(model.step.ordinal) {
                when (model.step) {
                    OnboardingStep.WELCOME -> {
                        StopSpeechOnLeave(OnboardingStep.WELCOME)
                        SpWelcomeScreen(
                            onStart = model::start,
                            notice = when {
                                intent.getBooleanExtra(EXTRA_PURGED, false) -> stringResource(R.string.delete_done_welcome)
                                intent.getBooleanExtra(EXTRA_WIPED, false) -> stringResource(R.string.sp_delete_local_done)
                                else -> null
                            },
                        )
                    }
                    OnboardingStep.PAIRING -> {
                        val back = if (connecting) ::leave else model::backToWelcome
                        BackHandler(onBack = back)
                        val failed = model.pairing as? PairingUi.Failed
                        SpFamilyScreen(
                            state = SpPairing(
                                code = model.code,
                                loading = model.pairing is PairingUi.Loading,
                                error = failed?.let { stringResource(it.error.message) },
                                expired = failed?.error == PairingError.INVALID,
                                scanError = scanProblem?.let { stringResource(it.message) },
                            ),
                            codeLength = 6,
                            scanAvailable = canScan,
                            onScan = ::scanInvite,
                            onCodeChange = { scanProblem = null; model.onCodeChange(it) },
                            onSubmit = model::submit,
                            onBack = back,
                            onSkip = if (connecting) null else model::skipFamily,
                        )
                    }
                    OnboardingStep.DISCLOSURE -> {
                        BackHandler(onBack = ::decline)
                        StopSpeechOnLeave(OnboardingStep.DISCLOSURE)
                        SpDisclosureScreen(
                            localOnly = !model.paired,
                            onAccept = {
                                model.acceptDisclosure(resources, granted)
                                if (connecting) finishOnboarding()
                            },
                            onDecline = ::decline,
                        )
                    }
                    OnboardingStep.DISCLOSURE_DECLINED -> SpDeclinedScreen(
                        onReview = model::reviewDisclosure,
                        onClose = ::finishAffinity,
                    )
                    OnboardingStep.PERMISSIONS -> SpPermissionFlow(
                        granted = granted,
                        consentPending = model.consentPending,
                        onOpen = permissions::open,
                        onFinish = ::finishOnboarding,
                        tried = permissions.tried,
                    )
                }
            }
        }
    }

    private val connecting by lazy { intent.getBooleanExtra(EXTRA_CONNECT, false) }

    private fun leave() {
        if (model.canLeave()) finishOnboarding()
    }

    /** Refusing the family part never takes away the on-phone protection that was already in use. */
    private fun decline() {
        if (model.dropFamily()) finishOnboarding() else model.declineDisclosure()
    }

    private val canScan by lazy { QrScan.available(this) }

    /** Only a QR that is exactly the 6-digit code is used ([inviteCode]); it then submits itself. */
    private fun scanInvite() {
        scanProblem = null
        QrScan.scan(this) { raw ->
            val code = raw?.let(::inviteCode)
            scanProblem = when {
                raw == null -> ScanProblem.UNAVAILABLE
                code == null -> ScanProblem.NOT_INVITE
                else -> null
            }
            model.onCodeChange(code ?: "")
        }
    }

    override fun onResume() {
        super.onResume()
        refresh()
    }

    private fun refresh() {
        granted = SensorPermissions.granted(this)
        // E4: record each permission the user just turned on (or off), once the disclosure has been accepted.
        if (model.step == OnboardingStep.PERMISSIONS) model.syncConsents(resources, granted)
    }

    /**
     * Nothing is read aloud on its own when the app opens (Tiến, 22/12/2026): the person taps "Nghe" to hear a screen.
     * Leaving a step still cuts off whatever "Nghe" started there.
     */
    @Composable
    private fun StopSpeechOnLeave(step: OnboardingStep) {
        DisposableEffect(step) { onDispose { Speaker.stop() } }
    }

    /** Pairing alone reports nothing: ask "Khi nào báo" right away (nothing pre-chosen), on top of the home screen. */
    private fun finishOnboarding() {
        val home = Intent(this, MainActivity::class.java)
        if (model.asksAlertLevel()) startActivities(arrayOf(home, Intent(this, InterventionActivity::class.java)))
        else startActivity(home)
        finish()
    }

    companion object {
        /** Set when the server purged the family's data after an E12 delete request: E1 says so. */
        const val EXTRA_PURGED = "purged"

        /** Set by "Xóa trên máy này" of an app without a family member. */
        const val EXTRA_WIPED = "wiped"

        /** Opened from the home screen of an app that works without a family member, to connect one now. */
        const val EXTRA_CONNECT = "connect"
    }
}

/** The pairing code in a scanned QR, or null. Digits inside a link, a bank QR or a phone number are never a code. */
internal fun inviteCode(raw: String): String? = raw.trim().takeIf { it.length == 6 && it.all { c -> c in '0'..'9' } }

/** A scan that ended without an invite code. [UNAVAILABLE]: Google's scanner did not open (e.g. its module is not downloaded). */
private enum class ScanProblem(val message: Int) {
    UNAVAILABLE(R.string.sp_family_scan_unavailable),
    NOT_INVITE(R.string.sp_family_scan_failed),
}
