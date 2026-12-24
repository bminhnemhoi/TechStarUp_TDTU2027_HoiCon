package vn.hoicon.sentinel.ui.sp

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
) {
    var typing by rememberSaveable { mutableStateOf(!scanAvailable) }
    LaunchedEffect(state.scanError) { if (state.scanError != null) typing = true }
    if (state.expired && !typing) {
        SpErrInviteScreen(onScan = if (scanAvailable) onScan else ({ typing = true }), onLater = onBack)
        return
    }
    val say = spSay(R.array.sp_say_family)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpSteps(2, 4, Modifier.weight(1f)); SpListenPill(say) } },
        dock = {
            if (typing) {
                SpButton(
                    stringResource(if (state.loading) R.string.sp_loading else R.string.sp_family_connect), onSubmit,
                    enabled = !state.loading && state.code.length == codeLength,
                )
                if (scanAvailable) SpButton(stringResource(R.string.sp_family_scan), onScan, kind = SpKind.Plain, icon = SpIcon.Scan)
                else SpButton(stringResource(R.string.sp_back), onBack, kind = SpKind.Plain)
            } else {
                SpButton(stringResource(R.string.sp_family_scan), onScan, icon = SpIcon.Scan, enabled = !state.loading)
                SpButton(stringResource(R.string.sp_family_type), { typing = true }, kind = SpKind.Plain)
            }
        },
    ) {
        SpH2(stringResource(R.string.sp_family_title))
        if (typing) {
            Text(stringResource(R.string.sp_family_code_label), style = SpType.BodyStrong)
            OutlinedTextField(
                value = state.code,
                onValueChange = onCodeChange,
                singleLine = true,
                enabled = !state.loading,
                textStyle = TextStyle(fontFamily = Nunito, fontSize = 36.sp, letterSpacing = 10.sp, textAlign = TextAlign.Center, color = Sp.Ink),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                shape = RoundedCornerShape(18.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = Sp.Teal, unfocusedBorderColor = Sp.Line, focusedContainerColor = Sp.Paper,
                    unfocusedContainerColor = Sp.Paper, cursorColor = Sp.Teal,
                ),
                modifier = Modifier.fillMaxWidth().heightIn(min = 72.dp),
            )
        } else {
            SpCenter { SpQrArt() }
        }
        SpHowTo(listOf(stringResource(R.string.sp_family_step1), stringResource(R.string.sp_family_step2)))
        val notice = state.error ?: state.scanError
        if (notice != null) {
            Box(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) { SpNotice(notice) }
        }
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
fun SpDisclosureScreen(onAccept: () -> Unit, onDecline: () -> Unit) {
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
        Fact(SpIcon.Users, stringResource(R.string.sp_disclosure_send))
        Fact(SpIcon.Lock, stringResource(R.string.sp_disclosure_never))
        // Agreeing records the SHA-256 of these two texts (ConsentSync): every line must be on screen, not only the facts above.
        SpH3(stringResource(R.string.sp_disclosure_full))
        SpConsentText(ConsentLedger.CORE_PROTECTION, showAi = false)
        SpConsentText(ConsentLedger.GUARDIAN_ALERTS, showAi = false)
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

@Composable
fun spPermTitle(p: SensorPermission): String = stringResource(copyOf(p).title)

fun spPermIcon(p: SensorPermission): SpIcon = copyOf(p).icon

/** Numbered list of the five permissions; the next one has a teal ring, granted ones a green tick. */
@Composable
fun SpPermList(
    granted: Set<SensorPermission>,
    next: SensorPermission?,
    onOpen: ((SensorPermission) -> Unit)? = null,
    onDisable: ((SensorPermission) -> Unit)? = null,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SP_PERMISSIONS.forEachIndexed { i, p ->
            val on = p in granted
            val shape = RoundedCornerShape(18.dp)
            val title = spPermTitle(p)
            val tap = if (on) onDisable else onOpen
            val state = stringResource(if (on) R.string.sp_perm_on else R.string.sp_perm_off)
            Row(
                Modifier.fillMaxWidth().heightIn(min = 64.dp).clip(shape)
                    .background(if (on) Sp.LowBg else Sp.Paper)
                    .border(if (p == next) 3.dp else 2.dp, if (p == next) Sp.Teal else if (on) Color(0xFFBFE3CF) else Sp.Line, shape)
                    .then(if (tap != null) Modifier.clickableRole { tap(p) } else Modifier)
                    .semantics(mergeDescendants = true) { contentDescription = "$title, $state" }
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                SpTile(copyOf(p).icon, size = 40.dp, iconSize = 22.dp, radius = 12.dp, bg = if (on) Color(0xFFDDF1E6) else Sp.TealTint, fg = if (on) Sp.LowFg else Sp.Teal)
                Text(title, style = SpType.BodyStrong, modifier = Modifier.weight(1f))
                Box(
                    Modifier.size(32.dp).clip(CircleShape).background(if (on) Sp.LowAc else if (p == next) Sp.Teal else Color(0xFFEFE3DB)),
                    contentAlignment = Alignment.Center,
                ) {
                    if (on) SpIconView(SpIcon.Check, Color.White, 20.dp)
                    else Text("${i + 1}", style = SpType.Label, color = if (p == next) Color.White else Sp.Ink2)
                }
            }
        }
    }
}

/**
 * The whole permission step of the first run: list → one screen per permission (a picture of the dialog or Settings
 * page that opens) → back to the list with a tick → "Đang bảo vệ". The activity detects a grant on resume.
 */
@Composable
fun SpPermissionFlow(
    granted: Set<SensorPermission>,
    consentPending: Boolean,
    onOpen: (SensorPermission) -> Unit,
    onFinish: () -> Unit,
) {
    var current by rememberSaveable { mutableIntStateOf(-1) }
    val missing = SP_PERMISSIONS.filter { it !in granted }
    // Back from Settings with the permission on: show the list again with its tick.
    if (current >= 0 && SP_PERMISSIONS[current] in granted) current = -1
    if (missing.isEmpty()) {
        SpPermDoneScreen(granted, consentPending, onFinish)
        return
    }
    if (current >= 0) {
        androidx.activity.compose.BackHandler { current = -1 }
        SpPermStepScreen(SP_PERMISSIONS[current], current + 1, SP_PERMISSIONS.size) { onOpen(SP_PERMISSIONS[current]) }
        return
    }
    val next = missing.first()
    val say = spSay(R.array.sp_say_perms)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpSteps(4, 4, Modifier.weight(1f)); SpListenPill(say) } },
        dock = {
            val n = SP_PERMISSIONS.indexOf(next) + 1
            SpButton(stringResource(R.string.sp_perms_next, n, SP_PERMISSIONS.size), { current = n - 1 })
            if (missing.size < SP_PERMISSIONS.size) SpButton(stringResource(R.string.sp_perms_finish_anyway), onFinish, kind = SpKind.Plain)
        },
        gap = 14.dp,
    ) {
        SpH2(if (missing.size == SP_PERMISSIONS.size) stringResource(R.string.sp_perms_title) else stringResource(R.string.sp_perms_title_n, missing.size))
        SpPermList(granted, next) { p -> current = SP_PERMISSIONS.indexOf(p) }
        if (consentPending) SpNote(stringResource(R.string.perm_consent_pending), SpIcon.Clock)
    }
}

@Composable
fun SpPermStepScreen(permission: SensorPermission, index: Int, total: Int, onOpen: () -> Unit) {
    val c = copyOf(permission)
    val say = spSay(if (c.dialog != null) R.array.sp_say_perm_dialog else R.array.sp_say_perm_settings)
    val progress = stringResource(R.string.sp_perm_progress, index, total)
    SpScreen(
        top = {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = progress }, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    repeat(total) { i ->
                        Box(Modifier.weight(1f).padding(vertical = 2.dp).heightIn(min = 8.dp).clip(RoundedCornerShape(4.dp)).background(if (i < index) Sp.Teal else Color(0xFFEBD3C5)))
                    }
                }
                SpListenMini(say)
            }
        },
        dock = { SpButton(stringResource(if (c.dialog != null) R.string.sp_continue else R.string.sp_perm_open_settings), onOpen) },
        gap = 14.dp,
    ) {
        SpH2(stringResource(c.title))
        SpBody(stringResource(c.how))
        if (c.dialog != null && c.allow != null) {
            SpDialogArt(
                stringResource(R.string.sp_perm_tag_dialog), stringResource(c.dialog), stringResource(R.string.sp_perm_dialog_note),
                stringResource(R.string.sp_perm_cancel), stringResource(c.allow),
            )
        } else if (c.page != null) {
            SpSettingsArt(stringResource(R.string.sp_perm_tag_settings), stringResource(c.page))
        }
        SpPurpose("${stringResource(R.string.sp_perm_used_for)} ${stringResource(c.forWhat)}")
        // Granting this permission records its consent purpose (ConsentSync): show the very words that are hashed.
        ConsentLedger.purposeOf(permission)?.let { SpConsentText(it) }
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
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SpSnapLogo()
                    Text(stringResource(R.string.sp_perms_done_title), style = SpType.H2, color = Color.White)
                    Text(
                        stringResource(R.string.sp_perms_done_body, SP_PERMISSIONS.count { it in granted }, SP_PERMISSIONS.size),
                        style = SpType.BodyStrong, color = Sp.Butter,
                    )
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
