package vn.hoicon.sentinel.ui.sp

import vn.hoicon.sentinel.SystemWords
import androidx.compose.runtime.remember
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringArrayResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.data.consent.ConsentLedger
import vn.hoicon.sentinel.pause.Speaker
import vn.hoicon.sentinel.sensing.SensorPermission
import vn.hoicon.sentinel.ui.rememberConsentParts

/** Plays the screen's prepared sentences (recorded voice when bundled, the phone's Vietnamese voice otherwise). */
@Composable
fun spSay(array: Int): () -> Unit {
    val context = LocalContext.current
    return { Speaker.speak(context, context.resources.getStringArray(array).toList()) }
}

// ================================================================= 1 Chào

@Composable
fun SpWelcomeScreen(onStart: () -> Unit, notice: String? = null) {
    val say = spSay(R.array.sp_say_welcome)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpSteps(1, 4, Modifier.weight(1f)); SpListenPill(say) } },
        dock = { SpButton(stringResource(R.string.sp_welcome_start), onStart) },
    ) {
        SpHelloArt(description = stringResource(R.string.sp_welcome_art))
        if (notice != null) SpNotice(notice, icon = SpIcon.Check)
        SpAiLine(stringResource(R.string.sp_ai))
        SpH1(stringResource(R.string.sp_welcome_title))
        SpBody(stringResource(R.string.sp_welcome_body))
    }
}

// ================================================================= 2 Kết nối người thân

/**
 * What the pairing step shows. [error] is the localized sentence of a failed attempt, [expired] = the code is no longer valid,
 * [scanError] = why the last scan gave no code (the screen then switches to typing the 6 digits).
 */
data class SpPairing(val code: String, val loading: Boolean, val error: String?, val expired: Boolean, val scanError: String? = null)

@Composable
fun SpFamilyScreen(
    state: SpPairing,
    codeLength: Int,
    scanAvailable: Boolean,
    onScan: () -> Unit,
    onCodeChange: (String) -> Unit,
    onSubmit: () -> Unit,
    onBack: () -> Unit,
    onSkip: (() -> Unit)? = null,
) {
    var typing by rememberSaveable { mutableStateOf(!scanAvailable) }
    LaunchedEffect(state.scanError) { if (state.scanError != null) typing = true }
    if (state.expired && !typing) {
        SpErrInviteScreen(onScan = if (scanAvailable) onScan else ({ typing = true }), onLater = onSkip ?: onBack)
        return
    }
    val say = spSay(R.array.sp_say_family)
    SpScreen(
        top = {
            if (onSkip == null) SpNavBar(stringResource(R.string.sp_family_title), onBack, stringResource(R.string.sp_back), say)
            else Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpSteps(2, 4, Modifier.weight(1f)); SpListenPill(say) }
        },
        dock = {
            if (typing) {
                SpButton(
                    stringResource(if (state.loading) R.string.sp_loading else R.string.sp_family_connect), onSubmit,
                    enabled = !state.loading && state.code.length == codeLength,
                )
            } else {
                SpButton(stringResource(R.string.sp_family_scan), onScan, icon = SpIcon.Scan, enabled = !state.loading)
            }
            if (onSkip != null) SpButton(stringResource(R.string.sp_family_skip), onSkip, kind = SpKind.Plain, enabled = !state.loading)
        },
    ) {
        if (onSkip != null) SpH2(stringResource(R.string.sp_family_title))
        if (typing) {
            val field = remember { FocusRequester() }
            LaunchedEffect(Unit) { field.requestFocus() } // "Nhập mã 6 số" means typing now: the number keys open at once
            Text(stringResource(R.string.sp_family_code_label), style = SpType.BodyStrong)
            OutlinedTextField(
                value = state.code,
                onValueChange = onCodeChange,
                singleLine = true,
                enabled = !state.loading,
                textStyle = TextStyle(fontFamily = Nunito, fontSize = 28.sp, letterSpacing = 8.sp, textAlign = TextAlign.Center, color = Sp.Ink),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                shape = RoundedCornerShape(18.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = Sp.Teal, unfocusedBorderColor = Sp.Line, focusedContainerColor = Sp.Paper,
                    unfocusedContainerColor = Sp.Paper, cursorColor = Sp.Teal,
                ),
                modifier = Modifier.fillMaxWidth().heightIn(min = 72.dp).focusRequester(field),
            )
        } else {
            SpCenter { SpQrArt() }
        }
        SpHowTo(listOf(stringResource(R.string.sp_family_step1), stringResource(R.string.sp_family_step2)))
        val notice = state.error ?: state.scanError
        if (notice != null) {
            Box(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) { SpNotice(notice) }
        }
        if (!typing) SpButton(stringResource(R.string.sp_family_type), { typing = true }, kind = SpKind.Alt)
        else if (scanAvailable) SpButton(stringResource(R.string.sp_family_scan), onScan, kind = SpKind.Alt, icon = SpIcon.Scan)
    }
}

/** Expired / unknown invite code: what happened, why, how to fix it (numbered), one retry. */
@Composable
fun SpErrInviteScreen(onScan: () -> Unit, onLater: () -> Unit) {
    val say = spSay(R.array.sp_say_err_invite)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) { SpListenMini(say) } },
        dock = {
            SpButton(stringResource(R.string.sp_err_invite_scan), onScan, icon = SpIcon.Scan)
            SpButton(stringResource(R.string.sp_later), onLater, kind = SpKind.Plain)
        },
    ) {
        SpErrorArt(SpIcon.Clock)
        SpH2(stringResource(R.string.sp_err_invite_title))
        SpBody(stringResource(R.string.sp_err_invite_why))
        SpHowTo(listOf(stringResource(R.string.sp_err_invite_step1), stringResource(R.string.sp_err_invite_step2)))
    }
}

// ================================================================= Công bố (Play: prominent disclosure)

@Composable
fun SpDisclosureScreen(onAccept: () -> Unit, onDecline: () -> Unit, localOnly: Boolean = false) {
    val say = spSay(R.array.sp_say_disclosure)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpSteps(3, 4, Modifier.weight(1f)); SpListenPill(say) } },
        dock = {
            SpButton(stringResource(R.string.sp_disclosure_accept), onAccept)
            SpButton(stringResource(R.string.sp_disclosure_decline), onDecline, kind = SpKind.Plain)
        },
    ) {
        SpAiLine(stringResource(R.string.sp_ai))
        SpH2(stringResource(R.string.sp_disclosure_title))
        Fact(SpIcon.Incoming, stringResource(R.string.sp_disclosure_watch))
        Fact(SpIcon.Users, stringResource(if (localOnly) R.string.sp_disclosure_local else R.string.sp_disclosure_send))
        Fact(SpIcon.Lock, stringResource(R.string.sp_disclosure_never))
        // Without a family member only the on-phone text is agreed to; the family one is shown when someone is connected.
        // Agreeing records the SHA-256 of these texts (ConsentSync): every line must be on screen, not only the facts above.
        SpH3(stringResource(R.string.sp_disclosure_full))
        SpConsentText(ConsentLedger.CORE_PROTECTION, showAi = false)
        if (!localOnly) SpConsentText(ConsentLedger.GUARDIAN_ALERTS, showAi = false)
    }
}

/**
 * The consent words of [purpose] exactly as the ledger hashes them (docs/legal/consent/<purpose>.vi.md, via
 * consent_texts.xml): the title and every paragraph. [showAi] = false only where the screen already shows the same
 * "Đây là trợ lý AI SafePause." line above.
 */
@Composable
fun SpConsentText(purpose: String, showAi: Boolean = true) {
    val parts = rememberConsentParts(purpose)
    SpCard(color = Sp.Paper) {
        if (showAi) parts.ai?.let { SpAiLine(it) }
        Text(parts.title, style = SpType.Title, modifier = Modifier.semantics { heading() })
        parts.paragraphs.forEach { SpBody(it) }
    }
}

@Composable
private fun SpH3(text: String) = Text(text, style = SpType.Title, modifier = Modifier.padding(top = 6.dp).semantics { heading() })

@Composable
fun SpDeclinedScreen(onReview: () -> Unit, onClose: () -> Unit) {
    SpScreen(dock = {
        SpButton(stringResource(R.string.sp_declined_review), onReview)
        SpButton(stringResource(R.string.sp_declined_close), onClose, kind = SpKind.Plain)
    }) {
        SpErrorArt(SpIcon.ShieldPlain)
        SpH2(stringResource(R.string.sp_declined_title))
        SpBody(stringResource(R.string.sp_declined_body))
    }
}

/** One fact with a teal-tint icon tile (disclosure, "Nghe cùng"). */
@Composable
fun Fact(icon: SpIcon, text: String) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        SpTile(icon, size = 40.dp, iconSize = 22.dp, radius = 12.dp)
        Text(text, style = SpType.BodyStrong, modifier = Modifier.weight(1f))
    }
}

// ================================================================= 3 Mức báo

enum class SpLevel { MANUAL, RISK, OPEN }

@Composable
fun SpLevelOptions(selected: SpLevel, onSelect: (SpLevel) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        SpOption(stringResource(R.string.sp_level_manual), stringResource(R.string.sp_level_manual_body), selected == SpLevel.MANUAL, { onSelect(SpLevel.MANUAL) })
        SpOption(
            stringResource(R.string.sp_level_risk), stringResource(R.string.sp_level_risk_body), selected == SpLevel.RISK, { onSelect(SpLevel.RISK) },
            badge = stringResource(R.string.sp_level_badge),
        )
        SpOption(stringResource(R.string.sp_level_open), stringResource(R.string.sp_level_open_body), selected == SpLevel.OPEN, { onSelect(SpLevel.OPEN) })
    }
}

@Composable
fun SpLevelScreen(
    selected: SpLevel,
    onSelect: (SpLevel) -> Unit,
    onSave: () -> Unit,
    busy: Boolean,
    message: String?,
    onBack: (() -> Unit)?,
    step: Int? = 3,
    saveText: String? = null,
    status: String? = null,
    extras: List<Pair<String, () -> Unit>> = emptyList(),
) {
    val say = spSay(R.array.sp_say_level)
    SpScreen(
        top = {
            if (onBack != null) SpNavBar(stringResource(R.string.sp_set_level), onBack, stringResource(R.string.sp_back), say)
            else Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpSteps(step ?: 3, 4, Modifier.weight(1f)); SpListenPill(say) }
        },
        dock = { SpButton(if (busy) stringResource(R.string.sp_loading) else saveText ?: stringResource(R.string.sp_save), onSave, enabled = !busy) },
        gap = 14.dp,
    ) {
        if (onBack == null) SpH2(stringResource(R.string.sp_level_title))
        if (status != null) SpPurpose(status, SpIcon.CheckShield)
        if (message != null) SpNotice(message)
        SpLevelOptions(selected, onSelect)
        SpNote(stringResource(R.string.sp_level_note), SpIcon.Lock)
        if (!busy) extras.forEach { (label, action) -> SpButton(label, action, kind = SpKind.Alt) }
    }
}

// ================================================================= 4 Quyền

/** Order of the prototype: the two dialogs first, then the three Settings pages. */
val SP_PERMISSIONS = listOf(
    SensorPermission.CALL_SCREENING_ROLE,
    SensorPermission.NOTIFICATIONS,
    SensorPermission.USAGE_ACCESS,
    SensorPermission.DISPLAY_OVER_APPS,
    SensorPermission.BATTERY_UNRESTRICTED,
)

private class PermCopy(val title: Int, val how: Int, val forWhat: Int, val icon: SpIcon, val dialog: Int?, val allow: Int?, val page: Int?)

private fun copyOf(p: SensorPermission): PermCopy = when (p) {
    SensorPermission.CALL_SCREENING_ROLE -> PermCopy(R.string.sp_perm_screening, R.string.sp_perm_screening_how, R.string.sp_perm_screening_for, SpIcon.Incoming, R.string.sp_perm_screening_dialog, R.string.sp_perm_screening_allow, null)
    SensorPermission.NOTIFICATIONS -> PermCopy(R.string.sp_perm_notify, R.string.sp_perm_notify_how, R.string.sp_perm_notify_for, SpIcon.Bell, R.string.sp_perm_notify_dialog, R.string.sp_perm_notify_allow, null)
    SensorPermission.USAGE_ACCESS -> PermCopy(R.string.sp_perm_usage, R.string.sp_perm_usage_how, R.string.sp_perm_usage_for, SpIcon.Bank, null, null, R.string.sp_perm_usage_page)
    SensorPermission.DISPLAY_OVER_APPS -> PermCopy(R.string.sp_perm_overlay, R.string.sp_perm_overlay_how, R.string.sp_perm_overlay_for, SpIcon.Layers, null, null, R.string.sp_perm_overlay_page)
    SensorPermission.BATTERY_UNRESTRICTED -> PermCopy(R.string.sp_perm_battery, R.string.sp_perm_battery_how, R.string.sp_perm_battery_for, SpIcon.Battery, null, null, R.string.sp_perm_battery_page)
}

/** The name this phone's Settings uses; Android's Vietnamese name when the phone does not tell. */
@Composable
fun spPermTitle(p: SensorPermission, words: SystemWords = rememberWords()): String = words.name(p) ?: stringResource(copyOf(p).title)

/** "Bật để SafePause …": why the app asks, said wherever it asks. [short] = the reason only, without the promise that follows it. */
@Composable
fun spPermWhy(p: SensorPermission, short: Boolean = false): String {
    val why = stringResource(R.string.sp_perm_used_for, stringResource(copyOf(p).forWhat))
    return if (short) why.substringBefore(". ").trimEnd('.') + "." else why
}

@Composable
private fun rememberWords(): SystemWords {
    val context = LocalContext.current
    return remember(context) { SystemWords(context) }
}

fun spPermIcon(p: SensorPermission): SpIcon = copyOf(p).icon

/** Numbered list of the five permissions; the next one has a teal ring, granted ones a green tick. */
@Composable
fun SpPermList(
    granted: Set<SensorPermission>,
    next: SensorPermission?,
    onOpen: ((SensorPermission) -> Unit)? = null,
    onDisable: ((SensorPermission) -> Unit)? = null,
) {
    val words = rememberWords()
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SP_PERMISSIONS.forEachIndexed { i, p ->
            val on = p in granted
            val shape = RoundedCornerShape(18.dp)
            val title = spPermTitle(p, words)
            val tap = if (on) onDisable else onOpen
            val state = stringResource(if (on) R.string.sp_perm_on else R.string.sp_perm_off)
            Row(
                Modifier.fillMaxWidth().heightIn(min = 52.dp).clip(shape)
                    .background(if (on) Sp.LowBg else Sp.Paper)
                    .border(if (p == next) 3.dp else 2.dp, if (p == next) Sp.Teal else if (on) Color(0xFFBFE3CF) else Sp.Line, shape)
                    .then(if (tap != null) Modifier.clickableRole { tap(p) } else Modifier)
                    .semantics(mergeDescendants = true) { contentDescription = "$title, $state" }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                SpTile(copyOf(p).icon, size = 32.dp, iconSize = 20.dp, radius = 8.dp, bg = if (on) Color(0xFFDDF1E6) else Sp.TealTint, fg = if (on) Sp.LowFg else Sp.Teal)
                Column(Modifier.weight(1f)) {
                    Text(title, style = SpType.BodyStrong)
                    // In Settings only: during the first run the step that follows gives the reason.
                    if (!on && onDisable != null) Text(spPermWhy(p, short = true), style = SpType.Body, color = Sp.Ink2)
                }
                Box(
                    Modifier.size(24.dp).clip(CircleShape).background(if (on) Sp.LowAc else if (p == next) Sp.Teal else Color(0xFFEFE3DB)),
                    contentAlignment = Alignment.Center,
                ) {
                    if (on) SpIconView(SpIcon.Check, Color.White, 16.dp)
                    else SpFixedText { Text("${i + 1}", style = SpType.Label, color = if (p == next) Color.White else Sp.Ink2) }
                }
            }
        }
    }
}

/**
 * Turns on everything that is missing in one go: one tap starts it, then each permission leads straight to the next one (a
 * screen with what it is for and a picture of what opens) until "Đang bảo vệ". The activity detects each grant on resume.
 * First run: starts from the list. [start] (home, Cài đặt): straight at that permission; [onExit] leaves without finishing.
 */
@Composable
fun SpPermissionFlow(
    granted: Set<SensorPermission>,
    consentPending: Boolean,
    onOpen: (SensorPermission) -> Unit,
    onFinish: () -> Unit,
    tried: SensorPermission? = null,
    start: SensorPermission? = null,
    onExit: (() -> Unit)? = null,
) {
    var current by rememberSaveable { mutableStateOf(start) }
    var justOn by remember { mutableStateOf(emptySet<SensorPermission>()) }
    var known by remember { mutableStateOf(granted) }
    var later by remember { mutableStateOf(emptySet<SensorPermission>()) }
    val missing = SP_PERMISSIONS.filter { it !in granted }
    // One Android dialog can turn on several at once (the caller role also grants notifications and showing over other apps).
    if (granted != known) {
        justOn = granted - known
        known = granted
    }
    if (current != null && current in granted) current = missing.firstOrNull { it !in later } ?: missing.firstOrNull()
    if (missing.isEmpty()) {
        SpPermDoneScreen(granted, consentPending, onFinish)
        return
    }
    current?.let { p ->
        val leave = onExit ?: { current = null }
        androidx.activity.compose.BackHandler(onBack = leave)
        // "Để sau" leaves this one and goes on with the rest; the way out comes after the last one.
        val skip = {
            later = later + p
            justOn = emptySet()
            val rest = missing.firstOrNull { it !in later }
            if (rest != null) current = rest else (onExit ?: onFinish)()
        }
        SpPermStepScreen(p, granted, justOn, failed = tried == p, onLater = skip) { onOpen(p) }
        return
    }
    val next = missing.first()
    val say = spSay(R.array.sp_say_perms)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpSteps(4, 4, Modifier.weight(1f)); SpListenPill(say) } },
        dock = {
            SpButton(stringResource(if (missing.size == SP_PERMISSIONS.size) R.string.sp_perms_start else R.string.sp_perms_go_on), { current = next })
            if (missing.size < SP_PERMISSIONS.size) SpButton(stringResource(R.string.sp_perms_finish_anyway), onFinish, kind = SpKind.Plain)
        },
        gap = 14.dp,
    ) {
        SpH2(if (missing.size == SP_PERMISSIONS.size) stringResource(R.string.sp_perms_title) else stringResource(R.string.sp_perms_title_n, missing.size))
        SpPermList(granted, next, onOpen = { p -> current = p })
        if (consentPending) SpNote(stringResource(R.string.perm_consent_pending), SpIcon.Clock)
    }
}

/** [failed]: the person came back from the system page and it is still off. [justOn]: what was just turned on. */
@Composable
fun SpPermStepScreen(
    permission: SensorPermission,
    granted: Set<SensorPermission>,
    justOn: Set<SensorPermission> = emptySet(),
    failed: Boolean = false,
    onLater: (() -> Unit)? = null,
    onOpen: () -> Unit,
) {
    val c = copyOf(permission)
    val context = LocalContext.current
    val words = rememberWords()
    val steps = stepsOf(permission, words)
    val spoken = listOf(stringResource(c.title) + ".", spPermWhy(permission)) + steps.ifEmpty { listOf(stringResource(c.how)) }
    val say: () -> Unit = { Speaker.speak(context, spoken) }
    val progress = stringResource(R.string.sp_perm_progress, SP_PERMISSIONS.indexOf(permission) + 1, SP_PERMISSIONS.size)
    SpScreen(
        top = {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = progress }, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    SP_PERMISSIONS.forEach { p ->
                        Box(Modifier.weight(1f).padding(vertical = 2.dp).heightIn(min = 8.dp).clip(RoundedCornerShape(4.dp)).background(if (p in granted) Sp.Teal else if (p == permission) Sp.Butter else Color(0xFFEBD3C5)))
                    }
                }
                SpListenMini(say)
            }
        },
        dock = {
            SpButton(
                stringResource(if (failed) R.string.sp_perm_again else if (c.dialog != null) R.string.sp_continue else R.string.sp_perm_open_settings), onOpen,
            )
            if (onLater != null) SpButton(stringResource(R.string.sp_perm_later), onLater, kind = SpKind.Plain)
        },
        gap = 14.dp,
    ) {
        if (failed) {
            Box(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) { SpNotice(
                if (permission == SensorPermission.BATTERY_UNRESTRICTED && words.batteryRow != null) stringResource(R.string.sp_perm_battery_still_off)
                else stringResource(R.string.sp_perm_still_off),
            ) }
        } else if (justOn.isNotEmpty()) {
            Row(
                Modifier.semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                SpIconView(SpIcon.Check, Sp.LowFg, 24.dp)
                Text(
                    if (justOn.size == 1) stringResource(R.string.sp_perm_just_on, spPermTitle(justOn.first(), words)) else stringResource(R.string.sp_perm_just_on_n, justOn.size),
                    style = SpType.BodyStrong, color = Sp.LowFg)
            }
        }
        SpH2(spPermTitle(permission, words))
        SpBody(spPermWhy(permission), style = SpType.BodyStrong)
        if (steps.isEmpty()) SpBody(stringResource(c.how)) else if (steps.size == 1) SpBody(steps.single()) else SpHowTo(steps)
        SpFixedText { PermArt(permission, c, words) }
        // Granting this permission records its consent purpose (ConsentSync): show the very words that are hashed.
        ConsentLedger.purposeOf(permission)?.let { SpConsentText(it) }
        // Android turns "show over other apps" on together with this role, so its own step may never be seen: its words are shown here too.
        if (permission == SensorPermission.CALL_SCREENING_ROLE && SensorPermission.DISPLAY_OVER_APPS !in granted) {
            SpNote(
                stringResource(R.string.sp_perm_role_also, spPermTitle(SensorPermission.NOTIFICATIONS, words), spPermTitle(SensorPermission.DISPLAY_OVER_APPS, words)),
                SpIcon.Info,
            )
            SpConsentText(ConsentLedger.OVERLAY_PAUSE)
        }
    }
}

/** What to do on the system page, naming the words this phone shows; empty when they are unknown (the general wording is used). */
@Composable
private fun stepsOf(permission: SensorPermission, words: SystemWords): List<String> = when (permission) {
    SensorPermission.CALL_SCREENING_ROLE -> words.roleSet?.let { listOf(stringResource(R.string.sp_perm_do_role, it)) }
    SensorPermission.USAGE_ACCESS -> words.usageSwitch?.let { listOf(stringResource(R.string.sp_perm_do_switch, it)) }
    SensorPermission.DISPLAY_OVER_APPS -> words.overlaySwitch?.let { listOf(stringResource(R.string.sp_perm_do_switch, it)) }
    SensorPermission.NOTIFICATIONS -> words.dialogAllow?.let { listOf(stringResource(R.string.sp_perm_do_choose_dialog, it)) }
    SensorPermission.BATTERY_UNRESTRICTED -> words.batteryFree?.let { free ->
        listOfNotNull(words.batteryRow?.let { stringResource(R.string.sp_perm_do_row, it) }, stringResource(R.string.sp_perm_do_choose, free))
    }
}.orEmpty()

@Composable
private fun PermArt(permission: SensorPermission, c: PermCopy, words: SystemWords) {
    val settings = stringResource(R.string.sp_perm_tag_settings)
    when {
        permission == SensorPermission.CALL_SCREENING_ROLE -> SpDialogArt(
            stringResource(R.string.sp_perm_tag_dialog), words.roleQuestion ?: stringResource(R.string.sp_perm_screening_dialog), if (words.roleSet == null) stringResource(R.string.sp_perm_dialog_note) else null,
            stringResource(R.string.sp_perm_cancel), words.roleSet ?: stringResource(R.string.sp_perm_screening_allow),
            choices = listOf("SafePause"),
        )
        c.dialog != null && c.allow != null -> SpDialogArt(
            stringResource(R.string.sp_perm_tag_dialog), stringResource(c.dialog), stringResource(R.string.sp_perm_dialog_note),
            stringResource(R.string.sp_perm_cancel), words.dialogAllow ?: stringResource(c.allow),
        )
        permission == SensorPermission.BATTERY_UNRESTRICTED ->
            SpBatteryArt(settings, words.batteryRow, words.batteryFree ?: stringResource(R.string.sp_perm_battery_free))
        permission == SensorPermission.USAGE_ACCESS && words.usageSwitch != null -> SpSettingsArt(settings, "SafePause", listOf(words.usageSwitch), 0)
        permission == SensorPermission.DISPLAY_OVER_APPS && words.overlaySwitch != null -> SpSettingsArt(settings, "SafePause", listOf(words.overlaySwitch), 0)
        c.page != null -> SpSettingsArt(settings, stringResource(c.page))
    }
}

@Composable
fun SpPermDoneScreen(granted: Set<SensorPermission>, consentPending: Boolean, onEnter: () -> Unit) {
    val say = spSay(R.array.sp_say_done)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) { SpListenMini(say) } },
        dock = { SpButton(stringResource(R.string.sp_perms_enter), onEnter) },
        gap = 14.dp,
    ) {
        SpStage {
            Box(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    SpSnapLogo()
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(stringResource(R.string.sp_perms_done_title), style = SpType.H2, color = Color.White)
                        Text(
                            stringResource(R.string.sp_perms_done_body, SP_PERMISSIONS.count { it in granted }, SP_PERMISSIONS.size),
                            style = SpType.BodyStrong, color = Sp.Butter,
                        )
                    }
                }
            }
        }
        SpPermList(granted, null)
        if (consentPending) SpNote(stringResource(R.string.perm_consent_pending), SpIcon.Clock)
    }
}

// ================================================================= 5 Nghe cùng

@Composable
fun SpListenConsentScreen(onTurnOn: () -> Unit, onLater: () -> Unit) {
    val say = spSay(R.array.sp_say_listen_consent)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) { SpListenMini(say) } },
        dock = {
            SpButton(stringResource(R.string.sp_listen_on), onTurnOn)
            SpButton(stringResource(R.string.sp_later), onLater, kind = SpKind.Plain)
        },
    ) {
        SpH2(stringResource(R.string.sp_listen_title))
        SpEarArt()
        Fact(SpIcon.Lock, stringResource(R.string.sp_listen_fact1))
        Fact(SpIcon.Incoming, stringResource(R.string.sp_listen_fact2))
        Fact(SpIcon.Speaker, stringResource(R.string.sp_listen_fact3))
        Spacer(Modifier.size(1.dp))
    }
}

/** Clickable with a button role and no ripple quirks (rows of lists). */
fun Modifier.clickableRole(onClick: () -> Unit): Modifier =
    this.clickable(role = androidx.compose.ui.semantics.Role.Button, onClick = onClick)
