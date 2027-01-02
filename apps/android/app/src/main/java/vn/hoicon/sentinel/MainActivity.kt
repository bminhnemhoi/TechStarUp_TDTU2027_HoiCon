package vn.hoicon.sentinel

import android.widget.Toast
import vn.hoicon.sentinel.data.local.CallerMarks
import vn.hoicon.sentinel.linkguard.GuardVpnService
import vn.hoicon.sentinel.pause.PauseRequest
import vn.hoicon.sentinel.pause.SafePauseActivity
import vn.hoicon.sentinel.sensing.CallSignalStore
import vn.hoicon.sentinel.sensing.CallStateMonitor
import vn.hoicon.sentinel.work.GuardCheck
import vn.hoicon.sentinel.work.GuardCheckScheduler
import vn.hoicon.sentinel.ui.sp.SpPermissionFlow
import android.animation.ValueAnimator
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.ContactsContract
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import vn.hoicon.rules.PhoneHasher
import vn.hoicon.sentinel.data.consent.ConsentLedger
import vn.hoicon.sentinel.data.consent.ConsentSwitches
import vn.hoicon.sentinel.data.consent.ConsentSync
import vn.hoicon.sentinel.data.consent.consentTexts
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.data.remote.DataRequestApiClient
import vn.hoicon.sentinel.data.remote.PairingApiClient
import vn.hoicon.sentinel.data.remote.PrivacyDelete
import vn.hoicon.sentinel.domain.rules.RiskWindowManager
import vn.hoicon.sentinel.sensing.Notifications
import vn.hoicon.sentinel.sensing.SensorPermission
import vn.hoicon.sentinel.sensing.SensorPermissions
import vn.hoicon.sentinel.ui.ConsentSwitchScreen
import vn.hoicon.sentinel.ui.CallbackScreen
import vn.hoicon.sentinel.ui.PermissionsScreen
import vn.hoicon.sentinel.ui.PrivacyDeleteScreen
import vn.hoicon.sentinel.ui.deleteTimeText
import vn.hoicon.sentinel.ui.switchNoun
import vn.hoicon.sentinel.ui.ProtectionStatusScreen
import vn.hoicon.sentinel.ui.ProtectionUiState
import vn.hoicon.sentinel.ui.rememberLaunchMotion
import vn.hoicon.sentinel.ui.MotionScreen
import vn.hoicon.sentinel.ui.theme.HoiConTokens
import vn.hoicon.sentinel.work.HeartbeatScheduler
import vn.hoicon.sentinel.work.OutboxScheduler
import vn.hoicon.sentinel.work.ThreatSyncScheduler

import vn.hoicon.sentinel.intervention.AutoAlerts
import vn.hoicon.sentinel.intervention.InterventionActivity
import vn.hoicon.sentinel.linkguard.GuardSettingsActivity
import vn.hoicon.sentinel.ui.sp.SP_PERMISSIONS
import vn.hoicon.sentinel.ui.sp.SpDataScreen
import vn.hoicon.sentinel.ui.sp.SpDeleteScreen
import vn.hoicon.sentinel.ui.sp.SpHistoryScreen
import vn.hoicon.sentinel.ui.sp.SpHomeScreen
import vn.hoicon.sentinel.ui.sp.SpHomeState
import vn.hoicon.sentinel.ui.sp.SpLevel
import vn.hoicon.sentinel.ui.sp.SpLocal
import vn.hoicon.sentinel.ui.sp.SpNumberScreen
import vn.hoicon.sentinel.ui.sp.SpPermsManageScreen
import vn.hoicon.sentinel.ui.sp.SpRecipientsScreen
import vn.hoicon.sentinel.ui.sp.SpSettingsScreen
import vn.hoicon.sentinel.ui.sp.SpSettingsState
import vn.hoicon.sentinel.ui.sp.SpWaitScreen
import androidx.compose.ui.res.stringResource
/**
 * Home = E6 "Đang bảo vệ" (Spec 022). A device that has not accepted the current disclosure is sent to [OnboardingActivity]
 * first (spec 020). Without a family member only the on-phone protection runs ([paired] = false). Once paired, the background senders (outbox, heartbeat) are
 * scheduled here; they only run with a network and never touch the safe pause.
 */
class MainActivity : ComponentActivity() {
    private var granted by mutableStateOf(emptySet<SensorPermission>())
    private var familyName by mutableStateOf("")
    private var paired by mutableStateOf(false)
    private var windowOpen by mutableStateOf(false)
    private var phoneBack = Page.SETTINGS
    private var askChildSent by mutableStateOf(false)
    private var dialerFailed by mutableStateOf(false)
    private var needsRepair by mutableStateOf(false)
    private var drillsOffer by mutableStateOf(false)
    private var alertReconfirmNeeded by mutableStateOf(false)
    private var tokens: TokenStorage? = null
    private enum class Page { HOME, SETTINGS, PHONE, PERMISSIONS, FIX, PRIVACY, RECIPIENTS, HISTORY }
    private var historyBack = Page.HOME
    private var fixBack = Page.HOME
    private var fixFirst: SensorPermission? = null
    private var recipients by mutableStateOf(emptyList<SpLocal.Recipient>())
    private var week by mutableStateOf(emptyList<SpLocal.Event>())
    private var marks by mutableStateOf(emptyMap<Long, CallerMarks.Mark?>())
    private var level by mutableStateOf(SpLevel.MANUAL)
    private var page by mutableStateOf(Page.HOME)
    private var familyPlan by mutableStateOf<String?>(null)
    private var loadingPlan by mutableStateOf(false)
    private var callbackTail by mutableStateOf<String?>(null)
    private var pendingNumber by mutableStateOf<String?>(null)
    private var callbackError by mutableStateOf<Int?>(null)
    private val pickNumber = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == RESULT_OK) {
            page = Page.PHONE
            val uri = result.data?.data
            lifecycleScope.launch {
                val selected = withContext(Dispatchers.IO) { selectedNumber(uri) }
                if (page == Page.PHONE) {
                    pendingNumber = selected
                    callbackError = if (selected == null) R.string.family_failed else null
                }
            }
        }
    }
    private var consents: ConsentSync? = null
    private var switches: ConsentSwitches? = null
    private var switchStates by mutableStateOf(emptyMap<String, Boolean>())

    /** E12 confirmation in progress: purpose to "turning off" (false = asking again before switching `guardian_alerts` back on). */
    private var privacyDelete: PrivacyDelete? = null
    private var deleteScreen by mutableStateOf(false)
    private var deleteSending by mutableStateOf(false)
    private var deleteMessage by mutableStateOf<Int?>(null)
    private var deletePendingAt by mutableStateOf<Long?>(null)
    private var switchNotice by mutableStateOf<String?>(null)
    private var pendingSwitch by mutableStateOf<Pair<String, Boolean>?>(null)

    private val permissions = PermissionOpener(this, onChanged = ::refresh)

    override fun onCreate(savedInstanceState: Bundle?) {
        setTheme(R.style.Theme_HoiCon)
        super.onCreate(savedInstanceState)
        val tokens = TokenStorage.create(this).also { this.tokens = it }
        val session = tokens.load()
        if (!tokens.setupDone()) {
            startActivity(Intent(this, OnboardingActivity::class.java))
            finish()
            return
        }
        familyName = session?.familyName.orEmpty()
        paired = session != null
        page = Page.entries.firstOrNull { it.name == savedInstanceState?.getString("page") } ?: Page.HOME
        callbackTail = tokens.callbackNumber()?.takeLast(3)
        consents = ConsentSync(tokens, PairingApiClient(BuildConfig.API_BASE_URL))
        switches = ConsentSwitches(tokens)
        privacyDelete = PrivacyDelete(tokens, DataRequestApiClient(BuildConfig.API_BASE_URL))
        GuardCheckScheduler.schedule(this) // on this phone only: tells the person when Android switched the protection off
        if (paired) { // without a family member there is nothing to send or fetch: no other background work
            HeartbeatScheduler.schedule(this)
            ThreatSyncScheduler.schedule(this)
            OutboxScheduler.schedulePeriodic(this)
            OutboxScheduler.kick(this) // events queued while offline go out now
        }
        watchRiskWindow()
        enableEdgeToEdge()
        val launcherStart = savedInstanceState == null && intent.action == Intent.ACTION_MAIN &&
            intent.hasCategory(Intent.CATEGORY_LAUNCHER) && ValueAnimator.areAnimatorsEnabled()
        // A cold start can draw Compose well before Android uncovers it. Until then keep home fully usable.
        var enterHome by mutableStateOf(launcherStart && Build.VERSION.SDK_INT < 31)
        if (launcherStart && Build.VERSION.SDK_INT >= 31) {
            splashScreen.setOnExitAnimationListener { splash ->
                if (canAnimateHome()) {
                    enterHome = true
                    val duration = HoiConTokens.Motion.ShortMs.toLong()
                    splash.iconView?.let { icon ->
                        icon.animate().scaleX(0.72f).scaleY(0.72f).setDuration(duration).start()
                    }
                    splash.animate().alpha(0f).setDuration(duration)
                        .withEndAction { splash.remove() }.start()
                } else {
                    splash.remove()
                }
            }
        }
        setContent {
            val depth = when {
                deleteScreen || pendingSwitch != null || (page == Page.PHONE && pendingNumber != null) -> 3
                page == Page.HOME -> 0
                page == Page.SETTINGS -> 1
                else -> 2
            }
            // Home notices stay visible immediately without disabling subsequent settings navigation.
            val urgentHome = page == Page.HOME && (needsRepair || askChildSent)
            MotionScreen(depth, enabled = !windowOpen && !urgentHome) {
                BackHandler(enabled = page != Page.HOME) {
                    when {
                        deleteScreen -> deleteScreen = false
                        pendingSwitch != null -> pendingSwitch = null
                        page == Page.PHONE -> closeCallback()
                        page == Page.SETTINGS -> page = Page.HOME
                        page == Page.HISTORY -> page = historyBack
                        page == Page.FIX -> page = fixBack
                        else -> page = Page.SETTINGS
                    }
                }
                val pending = pendingSwitch
                val pendingDelete = deletePendingAt
                when {
                    page == Page.PHONE -> SpNumberScreen(
                        saved = callbackTail, selected = pendingNumber?.takeLast(3), error = callbackError?.let { stringResource(it) },
                        onPick = ::chooseCallback, onUse = { pendingNumber?.let(::saveCallback) },
                        onRemove = { saveCallback(null) }, onBack = ::closeCallback,
                    )
                    deleteScreen -> SpDeleteScreen(
                        localOnly = !paired,
                        guardianNotified = switchStates[ConsentLedger.GUARDIAN_ALERTS] == true,
                        sending = deleteSending,
                        message = deleteMessage?.let { stringResource(it) },
                        onHeld = { if (paired) sendDeleteRequest() else wipePhone(OnboardingActivity.EXTRA_WIPED) },
                        onTooShort = { deleteMessage = if (paired) R.string.delete_too_short else R.string.sp_delete_local_short },
                        onBack = { deleteScreen = false },
                    )
                    pending != null -> ConsentSwitchScreen(
                        purpose = pending.first,
                        turningOff = pending.second,
                        onConfirm = { confirmSwitch(pending.first, pending.second) },
                        onBack = { pendingSwitch = null },
                    )
                    page == Page.FIX -> SpPermissionFlow(
                        granted = granted, consentPending = false, onOpen = permissions::open, onFinish = { page = Page.HOME },
                        tried = permissions.tried, start = fixFirst, onExit = { page = fixBack },
                    )
                    page == Page.PERMISSIONS -> SpPermsManageScreen(granted, { fix(it, Page.PERMISSIONS) }, permissions::openToDisable) { page = Page.SETTINGS }
                    page == Page.PRIVACY && pendingDelete != null -> SpWaitScreen(
                        executeAtMs = pendingDelete, notice = switchNotice, onCancel = ::cancelDeleteRequest, onBack = { page = Page.SETTINGS },
                    )
                    page == Page.PRIVACY -> SpDataScreen(
                        consents = switchStates,
                        consentLabel = { stringResource(switchNoun(it)) },
                        notice = switchNotice,
                        onToggle = { purpose, on -> if (on) turnOn(purpose) else pendingSwitch = purpose to true },
                        onDelete = { deleteMessage = null; deleteScreen = true },
                        onBack = { page = Page.SETTINGS },
                    )
                    page == Page.RECIPIENTS -> SpRecipientsScreen(familyName, recipients) { page = Page.SETTINGS }
                    page == Page.HISTORY -> SpHistoryScreen(week, { page = historyBack }, marks, talking = CallStateMonitor.talking(this), onMark = ::markCaller)
                    page == Page.SETTINGS -> SpSettingsScreen(
                        state = SpSettingsState(
                            recipients = recipients.size, level = level, reconfirm = alertReconfirmNeeded, grantedCount = granted.count { it in SP_PERMISSIONS },
                            callbackTail = callbackTail, listenLabel = CallProtection.settingsLabel, version = BuildConfig.VERSION_NAME,
                        ),
                        onBack = { page = Page.HOME },
                        onRecipients = { if (paired) page = Page.RECIPIENTS else connectFamily() },
                        onLevel = { startActivity(Intent(this@MainActivity, InterventionActivity::class.java)) },
                        onListen = CallProtection.settingsLabel?.let { { CallProtection.open(this@MainActivity) } },
                        onGuard = { startActivity(Intent(this@MainActivity, GuardSettingsActivity::class.java)) },
                        onDrills = if (drillsOffer) { { startActivity(Intent(this@MainActivity, DrillConsentActivity::class.java)) } } else null,
                        onNumber = { page = Page.PHONE },
                        onPermissions = { switchNotice = null; page = Page.PERMISSIONS },
                        onHistory = { historyBack = Page.SETTINGS; page = Page.HISTORY },
                        onData = { switchNotice = null; page = Page.PRIVACY },
                        onTrial = { startActivity(SafePauseActivity.intent(this@MainActivity, PauseRequest.trial())) },
                    )
                    else -> SpHomeScreen(
                        state = SpHomeState(
                            paired = paired,
                            familyName = familyName,
                            granted = granted,
                            windowOpen = windowOpen,
                            level = level,
                            recipients = recipients,
                            callsWeek = week.count { it.kind == SpLocal.Kind.CALL },
                            pausesWeek = week.count { it.kind == SpLocal.Kind.PAUSE },
                            needsRepair = needsRepair,
                            reconfirm = alertReconfirmNeeded,
                            dialerFailed = askChildSent && dialerFailed,
                            noNumber = askChildSent && callbackTail == null,
                            callOpened = askChildSent && !dialerFailed,
                            deletePending = pendingDelete != null,
                        ),
                        onCall = ::askChild,
                        onCheck = { startActivity(Intent(this@MainActivity, LookupActivity::class.java)) },
                        onSettings = { page = Page.SETTINGS },
                        onFix = { fix(it, Page.HOME) },
                        onHistory = { historyBack = Page.HOME; page = Page.HISTORY },
                        onRepair = ::reconnect,
                        onDeleteWait = { page = Page.PRIVACY },
                        onConnect = ::connectFamily,
                    )
                }
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle): Unit {
        outState.putString("page", page.name)
        super.onSaveInstanceState(outState)
    }

    private fun closeCallback(): Unit {
        callbackError = null
        pendingNumber = null
        page = phoneBack
        phoneBack = Page.SETTINGS
    }

    private fun chooseCallback(): Unit {
        callbackError = null
        try {
            pickNumber.launch(Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI))
        } catch (_: ActivityNotFoundException) {
            callbackError = R.string.family_unavailable
        } catch (_: SecurityException) {
            callbackError = R.string.family_unavailable
        }
    }

    /** The system grants read access to just the chosen row. Never request READ_CONTACTS or read a name. */
    private fun selectedNumber(uri: Uri?): String? {
        if (uri == null || uri.scheme != "content" || uri.authority != ContactsContract.AUTHORITY) return null
        val column = ContactsContract.CommonDataKinds.Phone.NUMBER
        return try {
            contentResolver.query(uri, arrayOf(column), null, null, null)?.use { cursor ->
                if (cursor.count == 1 && cursor.moveToFirst()) cursor.getString(0)?.let(PhoneHasher::toE164) else null
            }
        } catch (_: RuntimeException) {
            // The picker can revoke access, or the user can remove this row before the query.
            null
        }
    }

    private fun saveCallback(number: String?): Unit {
        if (tokens?.setCallback(number) != true) {
            callbackError = if (number == null) R.string.family_remove_failed else R.string.family_failed
            return
        }
        callbackTail = number?.takeLast(3)
        closeCallback()
    }

    override fun onResume() {
        super.onResume()
        refresh()
    }

    /** Back on: `guardian_alerts` shows its words again first; `lookups` and `drills` go through their own consent screens. */
    private fun turnOn(purpose: String) {
        when (purpose) {
            ConsentLedger.GUARDIAN_ALERTS -> pendingSwitch = purpose to false
            ConsentLedger.LOOKUPS -> startActivity(Intent(this, LookupActivity::class.java))
            ConsentLedger.DRILLS -> startActivity(Intent(this, DrillConsentActivity::class.java))
        }
    }

    /** E12: the request goes out only after the 3-second hold; the phone keeps everything until the server has purged (spec 038 FR-006). */
    private fun sendDeleteRequest() {
        val delete = privacyDelete ?: return
        if (deleteSending) return
        deleteSending = true
        deleteMessage = null
        lifecycleScope.launch {
            val outcome = withContext(Dispatchers.IO) { delete.request() }
            deleteSending = false
            when (outcome) {
                is PrivacyDelete.Outcome.Sent -> {
                    deletePendingAt = outcome.executeAfterMs
                    deleteScreen = false
                    switchNotice = null
                }
                PrivacyDelete.Outcome.Offline -> deleteMessage = R.string.delete_offline
                is PrivacyDelete.Outcome.Busy -> deleteMessage = R.string.delete_busy
                PrivacyDelete.Outcome.Refused -> deleteMessage = R.string.delete_refused
                else -> deleteMessage = R.string.delete_failed
            }
        }
    }

    private fun cancelDeleteRequest() {
        val delete = privacyDelete ?: return
        lifecycleScope.launch {
            val outcome = withContext(Dispatchers.IO) { delete.cancel() }
            when (outcome) {
                PrivacyDelete.Outcome.Cancelled -> { deletePendingAt = null; switchNoticeRes(R.string.delete_cancelled) }
                PrivacyDelete.Outcome.TooLate -> switchNoticeRes(R.string.delete_cancel_too_late)
                PrivacyDelete.Outcome.Offline -> switchNoticeRes(R.string.delete_offline)
                else -> switchNoticeRes(R.string.delete_cancel_unavailable)
            }
        }
    }

    private fun switchNoticeRes(res: Int) { switchNotice = getString(res) }

    /** The server refused the token after the waiting time of the request we sent: it has purged, so the phone clears its own data too and goes back to E1. */
    private fun wipeAfterPurge() = wipePhone(OnboardingActivity.EXTRA_PURGED)

    /** Clears what this app keeps on the phone and goes back to E1, which says why ([reason] is an extra of [OnboardingActivity]). */
    private fun wipePhone(reason: String) {
        SentinelServices.of(this).wipeOutbox()
        vn.hoicon.sentinel.data.drill.PrefsDrillStore(this).clearAll()
        Notifications.cancelDrillInvitation(this)
        SpLocal.clear(this)
        GuardVpnService.turnOff(this)
        tokens?.clear()
        startActivity(Intent(this, OnboardingActivity::class.java).putExtra(reason, true))
        finish()
    }

    private fun confirmSwitch(purpose: String, turningOff: Boolean) {
        val switches = switches ?: return
        if (turningOff) switches.turnOff(purpose) else switches.turnOn(purpose)
        pendingSwitch = null
        switchNotice = getString(if (turningOff) R.string.switch_notice_off else R.string.switch_notice_on, getString(switchNoun(purpose)))
        refresh() // appends the ledger row (or queues it when offline: the next resume retries)
    }

    private fun markCaller(atMs: Long, mark: CallerMarks.Mark?) {
        val tokens = tokens ?: return
        if (CallStateMonitor.talking(this)) return // checked again: the call may have started with the choice open
        lifecycleScope.launch {
            val (saved, now) = withContext(Dispatchers.IO) { CallerMarks.set(tokens, atMs, mark) to CallerMarks.ofHistory(tokens) }
            marks = now
            // Marked right after the call, while the 10 minutes still run: the warning gets stronger at once.
            // "Số quen" waits for the next call, so nobody can be talked into switching this one off.
            if (saved && mark == CallerMarks.Mark.SCAM) CallSignalStore.update(this@MainActivity) {
                // Already flagged: [ScreenedCall.phone] may be an earlier caller, so the name of the latest one stays as it is.
                if (!it.flagged && it.phone?.h1?.let(CallerMarks::isScam) == true) it.copy(flagged = true, latestFlagged = true) else it
            }
            if (!saved) Toast.makeText(this@MainActivity, R.string.family_failed, Toast.LENGTH_LONG).show()
        }
    }

    private fun canAnimateHome(): Boolean =
        page == Page.HOME && !windowOpen && !askChildSent && !needsRepair && !missingCore()

    /** A permission the protection needs (one the consent ledger tracks) that is not granted right now. */
    private fun missingCore(): Boolean = SensorPermission.entries.any { ConsentLedger.purposeOf(it) != null && it !in granted }

    /** Guides through [first] and then everything else that is off, instead of dropping the person into a system page. */
    private fun fix(first: SensorPermission, back: Page) {
        fixFirst = first
        fixBack = back
        page = Page.FIX
    }

    /** "Kết nối người thân" of an app that works without one yet; [OnboardingActivity] comes back here whatever happens. */
    private fun connectFamily() {
        startActivity(Intent(this, OnboardingActivity::class.java).putExtra(OnboardingActivity.EXTRA_CONNECT, true))
        finish()
    }

    /**
     * The device token was refused: forget the family (and its queued events) and go straight to the code. The on-phone protection,
     * the history and the number to call stay, whether or not a new code is entered.
     */
    private fun reconnect() {
        val oldPlace = tokens?.alertSession()
        SentinelServices.of(this).wipeOutbox()
        vn.hoicon.sentinel.data.drill.PrefsDrillStore(this).clearAll()
        Notifications.cancelDrillInvitation(this)
        SpLocal.saveCallName(this, null)
        if (tokens?.forgetPairing() != true) tokens?.clear()
        if (oldPlace != null) AutoAlerts.leaveCircle(oldPlace)
        connectFamily()
    }

    private fun refresh() {
        recipients = SpLocal.recipients(paired)
        week = SpLocal.week(this)
        val first = recipients.firstOrNull()?.relation
        SpLocal.saveCallName(this, if (familyName.isNotBlank() && first != null) "$familyName · $first" else familyName.ifBlank { null })
        level = tokens?.alertMode()?.let { m -> SpLevel.entries[m.level] } ?: SpLevel.MANUAL
        needsRepair = tokens?.needsRepair ?: false
        alertReconfirmNeeded = tokens?.alertReconfirmNeeded() == true
        privacyDelete?.let { pd ->
            if (pd.serverHasPurged(System.currentTimeMillis())) return wipeAfterPurge()
            deletePendingAt = pd.pending()?.executeAfterMs
        }
        drillsOffer = paired && tokens?.acceptedDrillsVersion != ConsentLedger.VERSION
        granted = SensorPermissions.granted(this)
        GuardCheck.seen(this, granted)
        lifecycleScope.launch { marks = withContext(Dispatchers.IO) { tokens?.let(CallerMarks::ofHistory).orEmpty() } }
        if (paired) switches?.let { sw -> switchStates = ConsentSwitches.SWITCHABLE.associateWith(sw::isOn) }
        val sync = consents ?: return
        // A permission turned off in Settings becomes a new granted=false ledger row (the ledger only grows).
        val texts = consentTexts(resources)
        val now = granted
        lifecycleScope.launch {
            val outcome = withContext(Dispatchers.IO) { sync.run(now, texts) }
            // The grant is on the server's ledger now: events may go out (they were not queued before this point).
            if (outcome == ConsentSync.Outcome.UP_TO_DATE) OutboxScheduler.kick(this@MainActivity)
        }
    }

    /** E6 shows the risk-window banner while the Sentinel's window row says a stranger's call is being watched. */
    private fun watchRiskWindow() {
        val dao = SentinelServices.of(this).database.riskWindow()
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                dao.observe().collect { windowOpen = RiskWindowManager.isOpen(it, System.currentTimeMillis()) }
            }
        }
    }

    /** "Hỏi con": queue `ask_child_pressed` for the family and open the dialer so the person can call at once. */
    private fun askChild() {
        // Nobody to tell and no number yet: an empty keypad helps no one, so choose the number first.
        if (!paired && callbackTail == null) {
            phoneBack = Page.HOME
            page = Page.PHONE
            return
        }
        SpLocal.log(this, SpLocal.Kind.ASK)
        week = SpLocal.week(this)
        dialerFailed = !SentinelServices.of(this).askChild(this)
        askChildSent = true
    }
}
