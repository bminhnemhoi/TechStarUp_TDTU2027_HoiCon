package vn.hoicon.sentinel.ui.sp

import vn.hoicon.sentinel.data.local.CallerMarks
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.relocation.BringIntoViewRequester
import android.os.SystemClock
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringArrayResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.sensing.SensorPermission
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

// ================================================================= 5 Trang chính

/** Everything the home screen shows; built by MainActivity from the real state. */
data class SpHomeState(
    val familyName: String,
    val granted: Set<SensorPermission>,
    val windowOpen: Boolean,
    val level: SpLevel,
    val recipients: List<SpLocal.Recipient>,
    val callsWeek: Int,
    val pausesWeek: Int,
    val needsRepair: Boolean = false,
    /** The consent text changed, so auto-alerts went back to manual until the person chooses again. */
    val reconfirm: Boolean = false,
    val dialerFailed: Boolean = false,
    val noNumber: Boolean = false,
    val callOpened: Boolean = false,
    val deletePending: Boolean = false,
    val paired: Boolean = true,
)

@Composable
fun SpHomeScreen(
    state: SpHomeState,
    onCall: () -> Unit,
    onCheck: () -> Unit,
    onSettings: () -> Unit,
    onFix: (SensorPermission) -> Unit,
    onHistory: () -> Unit,
    onRepair: () -> Unit,
    onDeleteWait: () -> Unit,
    onConnect: () -> Unit = {},
) {
    val missing = SP_PERMISSIONS.filter { it !in state.granted }
    // Nothing to fix and nothing to announce: the shield takes the free space. Any notice brings the compact block back.
    val calm = missing.isEmpty() && !state.needsRepair && !state.reconfirm && !state.dialerFailed && !state.callOpened && !state.noNumber && !state.deletePending
    val hero = if (calm && spRoomForArt(740)) {
        (LocalConfiguration.current.screenHeightDp - (if (state.paired) 520 else 610) - if (state.windowOpen) 48 else 0).coerceAtMost(if (state.windowOpen) 332 else 380).takeIf { it >= 200 }?.dp
    } else {
        null
    }
    val say = spSay(if (missing.isEmpty()) R.array.sp_say_home else R.array.sp_say_missing)
    SpScreen(
        top = { SpBrandBar(say, onSettings = onSettings, settingsLabel = stringResource(R.string.sp_settings)) },
        dock = {
            SpButton(stringResource(R.string.sp_home_call), onCall, icon = SpIcon.Phone)
            SpButton(stringResource(R.string.sp_home_check), onCheck, kind = SpKind.Alt, icon = SpIcon.Search)
        },
        gap = 14.dp,
    ) {
        if (state.needsRepair) {
            SpNotice(stringResource(R.string.sp_home_repair_body), urgent = true, title = stringResource(R.string.sp_home_repair_title), icon = SpIcon.Refresh)
            SpButton(stringResource(R.string.sp_home_repair), onRepair, kind = SpKind.Alt, icon = SpIcon.Refresh)
        }
        if (state.reconfirm) SpNotice(stringResource(R.string.alert_reconfirm), icon = SpIcon.Bell)
        // The answer to "Gọi người thân" must be seen: first on the page, and scrolled to when the person was further down.
        if (state.dialerFailed || state.callOpened || state.noNumber) {
            val seen = remember { BringIntoViewRequester() }
            LaunchedEffect(Unit) { seen.bringIntoView() }
            Column(Modifier.bringIntoViewRequester(seen).semantics { liveRegion = LiveRegionMode.Polite }, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (state.dialerFailed) SpNotice(stringResource(R.string.sp_home_dialer_failed), icon = SpIcon.Phone)
                if (state.callOpened && !state.noNumber) SpNotice(stringResource(R.string.sp_home_call_opened), icon = SpIcon.Phone)
                if (state.noNumber) SpNotice(stringResource(R.string.sp_home_no_number), icon = SpIcon.Phone)
            }
        }
        SpStatusStage(state.granted.count { it in SP_PERMISSIONS }, missing.size, state.windowOpen, onFix = missing.firstOrNull()?.let { p -> { onFix(p) } }, hero = hero)
        if (missing.isNotEmpty()) {
            SpFixCard(missing, onFix)
        } else if (!state.paired) {
            SpConnectCard(onConnect)
        } else {
            SpRecipientCard(state.familyName, state.recipients, state.level, onSettings)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SpStat(state.callsWeek, stringResource(R.string.sp_home_calls), SpIcon.Incoming, onHistory, Modifier.weight(1f))
            SpStat(state.pausesWeek, stringResource(R.string.sp_home_pauses), SpIcon.Shield, onHistory, Modifier.weight(1f))
        }
        if (state.deletePending) {
            Box(Modifier.clickableRole(onDeleteWait)) { SpNotice(stringResource(R.string.sp_wait_title), icon = SpIcon.Clock) }
        }
    }
}

/** The teal status block: shield, one-word state, the live risk-window line; five pills while something is missing. [hero] = its height on a calm, tall page. */
@Composable
fun SpStatusStage(on: Int, missing: Int, windowOpen: Boolean, onFix: (() -> Unit)? = null, hero: Dp? = null) {
    val warn = missing > 0
    val title = when {
        missing == 0 -> stringResource(R.string.sp_home_ok)
        missing == 1 -> stringResource(R.string.sp_home_missing_one)
        else -> stringResource(R.string.sp_home_missing_n, missing)
    }
    val sub = if (warn) stringResource(R.string.sp_home_ok_sub, on, SP_PERMISSIONS.size) else stringResource(R.string.sp_home_ok_does)
    // With very large text the "Bật ngay" button is below the fold: the block that says something is missing opens the same steps.
    val open = if (onFix == null) Modifier else Modifier.clip(RoundedCornerShape(26.dp)).clickable(role = Role.Button, onClickLabel = stringResource(R.string.sp_home_fix), onClick = onFix)
    SpStage(open, warn = warn) {
        if (hero != null) {
            Column(
                Modifier.fillMaxWidth().heightIn(min = hero - 32.dp).semantics(mergeDescendants = true) { contentDescription = "$title. $sub" },
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterVertically),
            ) {
                SpShieldHero(hero * 0.42f, Modifier.padding(bottom = hero * 0.09f))
                Text(title, style = SpType.H1, color = Color.White, textAlign = TextAlign.Center)
                Text(sub, style = SpType.Body, color = Color.White, textAlign = TextAlign.Center)
            }
        } else Row(
            Modifier.semantics(mergeDescendants = true) { contentDescription = "$title. $sub" },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            SpShieldLive(icon = if (warn) SpIcon.Warn else SpIcon.Mark, tint = if (warn) Color.White else Sp.Butter, breathe = !warn)
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(title, style = SpType.H2, color = Color.White)
                Text(sub, style = SpType.Body, color = Color.White)
            }
        }
        if (warn) SpPills(on, SP_PERMISSIONS.size, Color.White)
        if (windowOpen) {
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color.White.copy(alpha = 0.14f))
                    .padding(horizontal = 12.dp, vertical = 8.dp)
                    .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                SpPulseDot(Sp.Butter)
                Text(stringResource(R.string.sp_home_window), style = SpType.BodyStrong, color = Color.White)
            }
        }
    }
}

/** What is off and why it matters; one button goes through every missing permission in a row. */
@Composable
private fun SpFixCard(missing: List<SensorPermission>, onFix: (SensorPermission) -> Unit) {
    val permission = missing.first()
    val many = missing.size > 1
    SpCard(color = Sp.MidBg) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SpTile(if (many) SpIcon.Shield else spPermIcon(permission), bg = Sp.MidAc, fg = Color.White)
            Column(Modifier.weight(1f)) {
                Text(if (many) stringResource(R.string.sp_home_fix_many) else spPermTitle(permission), style = SpType.BodyStrong, color = Sp.MidFg, maxLines = 2, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                Text(if (many) stringResource(R.string.sp_home_fix_many_then) else spPermWhy(permission, short = true), style = SpType.Body, color = Sp.MidFg)
            }
        }
        SpButton(stringResource(R.string.sp_home_fix), { onFix(permission) }, kind = SpKind.Warn, icon = SpIcon.Shield)
    }
}

/** Nobody connected yet: what still works, what does not, one button to change it. Not a warning: the phone is protected. */
@Composable
private fun SpConnectCard(onConnect: () -> Unit) {
    SpCard {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SpTile(SpIcon.Users)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(stringResource(R.string.sp_connect_title), style = SpType.Title)
                Text(stringResource(R.string.sp_connect_body), style = SpType.Body, color = Sp.Ink2)
            }
        }
        SpButton(stringResource(R.string.sp_connect_go), onConnect, kind = SpKind.Alt, icon = SpIcon.Plus)
    }
}

/** First recipient as a "pinned photo" card (initial, not a photo: the app never reads contacts). */
@Composable
private fun SpRecipientCard(familyName: String, recipients: List<SpLocal.Recipient>, level: SpLevel, onClick: () -> Unit) {
    val first = recipients.firstOrNull()
    val name = spRecipientName(0, first, familyName)
    val more = (recipients.size - 1).coerceAtLeast(0)
    val levelText = stringResource(
        when (level) {
            SpLevel.MANUAL -> R.string.sp_home_level_manual
            SpLevel.RISK -> R.string.sp_home_level_risk
            SpLevel.OPEN -> R.string.sp_home_level_open
        },
    )
    SpCard(Modifier.clickableRole(onClick)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            SpAvatar(name.take(1).uppercase(), badge = if (more > 0) "+$more" else null)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(name, style = SpType.Title)
                Text(levelText, style = SpType.Body, color = Sp.Ink2)
            }
            SpIconView(SpIcon.Chev, Sp.Ink2, 22.dp)
        }
    }
}

/** "Lan · Con" for the paired one (its label comes from pairing), the relationship alone for the others. */
@Composable
fun spRecipientName(index: Int, recipient: SpLocal.Recipient?, familyName: String): String {
    val relation = recipient?.relation ?: stringArrayResource(R.array.sp_relations).first()
    return if (index == 0 && familyName.isNotBlank()) "$familyName · $relation" else relation
}

@Composable
private fun SpStat(value: Int, label: String, icon: SpIcon, onClick: () -> Unit, modifier: Modifier) {
    val shape = RoundedCornerShape(22.dp)
    Column(
        modifier.spShadow(shape, 6.dp).clip(shape).background(Sp.Paper)
            .clickable(role = Role.Button, onClickLabel = stringResource(R.string.sp_home_stats), onClick = onClick)
            .semantics(mergeDescendants = true) { contentDescription = "$value $label" }
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("$value", style = SpType.Number, color = Sp.Teal)
            SpIconView(icon, Sp.TealDeco, 22.dp)
        }
        Text(label, style = SpType.Body.copy(lineHeight = SpType.Body.fontSize * 1.25f), color = Sp.Ink2)
    }
}

// ================================================================= 11 Cài đặt

data class SpSettingsState(
    val recipients: Int,
    val level: SpLevel,
    val grantedCount: Int,
    val callbackTail: String?,
    val listenLabel: String?,
    val version: String,
    val reconfirm: Boolean = false,
)

@Composable
fun SpSettingsScreen(
    state: SpSettingsState,
    onBack: () -> Unit,
    onRecipients: () -> Unit,
    onLevel: () -> Unit,
    onListen: (() -> Unit)?,
    onGuard: () -> Unit,
    onDrills: (() -> Unit)?,
    onNumber: () -> Unit,
    onPermissions: () -> Unit,
    onHistory: () -> Unit,
    onData: () -> Unit,
    onTrial: () -> Unit = {},
) {
    val say = spSay(R.array.sp_say_settings)
    SpScreen(top = { SpNavBar(stringResource(R.string.sp_settings), onBack, stringResource(R.string.sp_back), say) }, gap = 14.dp) {
        SpListCard {
            SpListRow(
                SpIcon.Users, stringResource(R.string.sp_set_recipients),
                if (state.recipients == 0) stringResource(R.string.sp_set_recipients_none) else stringResource(R.string.sp_set_recipients_n, state.recipients),
                onRecipients, side = true,
            )
            SpDivider()
            SpListRow(
                SpIcon.Bell, stringResource(R.string.sp_set_level),
                stringResource(
                    if (state.reconfirm) R.string.alert_reconfirm_short else when (state.level) {
                        SpLevel.MANUAL -> R.string.sp_set_level_manual
                        SpLevel.RISK -> R.string.sp_set_level_risk
                        SpLevel.OPEN -> R.string.sp_set_level_open
                    },
                ),
                onLevel, side = true,
            )
            SpDivider()
            SpListRow(SpIcon.Phone, stringResource(R.string.sp_set_number),
                state.callbackTail?.let { stringResource(R.string.sp_set_number_tail, it) } ?: stringResource(R.string.sp_set_number_none), onNumber, side = true)
            if (state.listenLabel != null) {
                SpDivider()
                SpListRow(SpIcon.Ear, stringResource(R.string.sp_set_listen), state.listenLabel, onListen, side = true)
            }
            SpDivider()
            SpListRow(SpIcon.Shield, stringResource(R.string.guard_title), null, onGuard)
            SpDivider()
            SpListRow(SpIcon.Hand, stringResource(R.string.sp_set_trial), null, onTrial)
            if (onDrills != null) {
                SpDivider()
                SpListRow(SpIcon.Star, stringResource(R.string.sp_set_drills), null, onDrills)
            }
        }
        SpListCard {
            SpListRow(SpIcon.CheckShield, stringResource(R.string.sp_set_perms),
                stringResource(R.string.sp_set_perms_n, state.grantedCount, SP_PERMISSIONS.size), onPermissions, side = true)
            SpDivider()
            SpListRow(SpIcon.Clock, stringResource(R.string.sp_set_history), null, onHistory)
            SpDivider()
            SpListRow(SpIcon.Lock, stringResource(R.string.sp_set_data), null, onData)
        }
        SpBody(stringResource(R.string.sp_set_version, state.version), Modifier.fillMaxWidth(), style = SpType.Body.copy(textAlign = TextAlign.Center))
    }
}

/** Permissions list reached from Settings: a tap turns an item on, or opens the page where one that is on is switched off. */
@Composable
fun SpPermsManageScreen(granted: Set<SensorPermission>, onOpen: (SensorPermission) -> Unit, onDisable: (SensorPermission) -> Unit, onBack: () -> Unit) {
    val say = spSay(R.array.sp_say_perms)
    val next = SP_PERMISSIONS.firstOrNull { it !in granted }
    SpScreen(top = { SpNavBar(stringResource(R.string.sp_set_perms), onBack, stringResource(R.string.sp_back), say) }) {
        SpPills(granted.count { it in SP_PERMISSIONS }, SP_PERMISSIONS.size, Sp.Teal)
        SpPermList(granted, next, onOpen, onDisable)
        SpNote(stringResource(R.string.sp_perm_manage_note), SpIcon.Info)
    }
}

// ================================================================= 12 Người nhận

/** Who is told. One person today: the family member this phone is paired with. More people need the server first (P2-22). */
@Composable
fun SpRecipientsScreen(familyName: String, recipients: List<SpLocal.Recipient>, onBack: () -> Unit) {
    val say = spSay(R.array.sp_say_recipients)
    SpScreen(top = { SpNavBar(stringResource(R.string.sp_rcp_title), onBack, stringResource(R.string.sp_back), say) }, gap = 12.dp) {
        recipients.forEachIndexed { i, r ->
            val name = spRecipientName(i, r, familyName)
            SpCard(padding = 14.dp) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    SpAvatar(name.take(1).uppercase(), size = 48.dp)
                    Column(Modifier.weight(1f)) {
                        Text(name, style = SpType.BodyStrong.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Bold))
                        Text(stringResource(R.string.sp_rcp_connected), style = SpType.Body, color = Sp.LowFg)
                    }
                }
            }
        }
        SpNote(stringResource(R.string.sp_rcp_note), SpIcon.Bell)
    }
}

/** "Số để gọi": the contact picker returns one number; only its last 3 digits are ever shown. */
@Composable
fun SpNumberScreen(saved: String?, selected: String?, error: String?, onPick: () -> Unit, onUse: () -> Unit, onRemove: () -> Unit, onBack: () -> Unit) {
    SpScreen(
        top = { SpNavBar(stringResource(R.string.sp_number_title), onBack, stringResource(R.string.sp_back)) },
        dock = {
            if (selected != null) SpButton(stringResource(R.string.sp_number_use), onUse, icon = SpIcon.Check)
            SpButton(stringResource(R.string.sp_number_pick), onPick, kind = if (selected != null) SpKind.Alt else SpKind.Main, icon = SpIcon.Users)
            if (saved != null && selected == null) SpButton(stringResource(R.string.sp_number_remove), onRemove, kind = SpKind.Plain, icon = SpIcon.Trash)
        },
    ) {
        SpBody(stringResource(R.string.sp_number_body))
        if (selected != null) SpNotice(stringResource(R.string.sp_number_selected, selected), icon = SpIcon.Phone)
        else if (saved != null) SpPurpose(stringResource(R.string.sp_number_current, saved), SpIcon.Phone)
        if (error != null) SpNotice(error, urgent = true)
    }
}

// ================================================================= 13 Dữ liệu

@Composable
fun SpDataScreen(
    consents: Map<String, Boolean>,
    consentLabel: @Composable (String) -> String,
    notice: String?,
    onToggle: (String, Boolean) -> Unit,
    onDelete: () -> Unit,
    onBack: () -> Unit,
) {
    val say = spSay(R.array.sp_say_privacy)
    SpScreen(
        top = { SpNavBar(stringResource(R.string.sp_data_title), onBack, stringResource(R.string.sp_back), say) },
        dock = { SpButton(stringResource(R.string.sp_data_delete), onDelete, kind = SpKind.Danger, icon = SpIcon.Trash) },
        gap = 14.dp,
    ) {
        if (notice != null) SpNotice(notice, icon = SpIcon.Check)
        val kept = stringResource(R.string.sp_data_kept)
        val keptItems = listOf(stringResource(R.string.sp_data_kept1), stringResource(R.string.sp_data_kept2))
        val never = stringResource(R.string.sp_data_never)
        val neverItems = listOf(stringResource(R.string.sp_data_never1))
        // Two columns need about 400 dp; narrower phones stack them so each line keeps its words together.
        if (androidx.compose.ui.platform.LocalConfiguration.current.screenWidthDp >= 400) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                SpDataColumn(kept, keptItems, true, Modifier.weight(1f))
                SpDataColumn(never, neverItems, false, Modifier.weight(1f))
            }
        } else {
            SpDataColumn(kept, keptItems, true, Modifier.fillMaxWidth())
            SpDataColumn(never, neverItems, false, Modifier.fillMaxWidth())
        }
        if (consents.isNotEmpty()) {
            SpH2(stringResource(R.string.sp_consents_title))
            SpListCard {
                consents.entries.forEachIndexed { i, (purpose, on) ->
                    if (i > 0) SpDivider()
                    val label = consentLabel(purpose).replaceFirstChar { it.uppercase() }
                    SpListRow(
                        if (on) SpIcon.CheckShield else SpIcon.ShieldPlain, label,
                        if (on) null else stringResource(R.string.sp_consent_off), null,
                    ) { SpSwitch(on, label) { onToggle(purpose, !on) } }
                }
            }
            SpNote(stringResource(R.string.sp_consents_note), SpIcon.Info)
        }
    }
}

@Composable
private fun SpDataColumn(title: String, items: List<String>, kept: Boolean, modifier: Modifier) {
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier.clip(shape).background(if (kept) Sp.TealTint else Sp.HighBg).border(2.dp, if (kept) Color(0xFFBFDCD6) else Color(0xFFF3C9B3), shape).padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SpIconView(if (kept) SpIcon.Lock else SpIcon.ShieldPlain, if (kept) Sp.Teal else Sp.HighFg, 22.dp)
            Text(title, style = SpType.Label, color = if (kept) Sp.Teal else Sp.HighFg)
        }
        items.forEach { Text(it, style = SpType.Body, color = Sp.Ink) }
    }
}

/** E12 delete: held 3 s (rule 4 style), then a 24-hour wait that can be cancelled (spec 038). */
@Composable
fun SpDeleteScreen(
    guardianNotified: Boolean,
    sending: Boolean,
    message: String?,
    onHeld: () -> Unit,
    onTooShort: () -> Unit,
    onBack: () -> Unit,
    localOnly: Boolean = false,
) {
    SpScreen(
        top = { SpNavBar(stringResource(R.string.sp_data_title), onBack, stringResource(R.string.sp_back)) },
        dock = {
            SpHoldButton(
                stringResource(if (sending) R.string.sp_loading else R.string.sp_delete_hold),
                stringResource(R.string.sp_delete_holding), danger = true, enabled = !sending, onHeld = onHeld, onTooShort = onTooShort,
            )
            SpButton(stringResource(R.string.sp_back), onBack, kind = SpKind.Main)
        },
    ) {
        SpCenter { SpErrorArt(SpIcon.Trash) }
        SpH1(stringResource(R.string.sp_delete_title))
        if (localOnly) {
            SpBody(stringResource(R.string.sp_delete_local_body))
        } else {
            SpBody(stringResource(R.string.sp_delete_body))
            SpBody(stringResource(R.string.sp_delete_keep))
        }
        if (guardianNotified) SpNote(stringResource(R.string.sp_delete_guardian), SpIcon.Bell)
        if (message != null) SpNotice(message, urgent = true)
    }
}

private enum class SpA11yHold { IDLE, WAITING, READY }

/**
 * Hold-to-confirm used where a mistake costs data (delete). The safe pause keeps its own [HoldToContinue] logic;
 * this one is local: 3 s, release early = too short. A TalkBack click has no duration, so it starts the same 3-second
 * wait and only a second click confirms.
 */
@Composable
fun SpHoldButton(label: String, holdingLabel: String, danger: Boolean, enabled: Boolean, onHeld: () -> Unit, onTooShort: () -> Unit) {
    var progress by remember { mutableFloatStateOf(0f) }
    var holding by remember { mutableStateOf(false) }
    var a11y by remember { mutableStateOf(SpA11yHold.IDLE) }
    LaunchedEffect(holding) {
        if (!holding) { progress = 0f; return@LaunchedEffect }
        val start = SystemClock.elapsedRealtime()
        while (holding) {
            progress = ((SystemClock.elapsedRealtime() - start) / 3000f).coerceAtMost(1f)
            if (progress >= 1f) { holding = false; progress = 0f; onHeld(); break }
            delay(16)
        }
    }
    LaunchedEffect(a11y, enabled) {
        if (!enabled) a11y = SpA11yHold.IDLE
        else if (a11y == SpA11yHold.WAITING) { delay(3000); a11y = SpA11yHold.READY }
    }
    val a11yState = when (a11y) {
        SpA11yHold.IDLE -> null
        SpA11yHold.WAITING -> stringResource(R.string.sp_hold_a11y_wait)
        SpA11yHold.READY -> stringResource(R.string.sp_hold_a11y_ready)
    }
    val fg = if (danger) Sp.HighFg else Sp.Teal
    val shape = RoundedCornerShape(18.dp)
    Box(
        Modifier.fillMaxWidth().heightIn(min = 64.dp).clip(shape).background(Sp.Paper).border(2.dp, if (danger) Sp.HighAc else Sp.Teal, shape)
            .pointerInput(enabled) {
                if (!enabled) return@pointerInput
                detectTapGestures(onPress = {
                    a11y = SpA11yHold.IDLE
                    holding = true
                    tryAwaitRelease()
                    if (holding) { holding = false; onTooShort() }
                })
            }
            .semantics(mergeDescendants = true) {
                role = Role.Button
                contentDescription = label
                if (a11yState != null) {
                    stateDescription = a11yState
                    liveRegion = LiveRegionMode.Polite
                }
                if (!enabled) {
                    disabled()
                } else {
                    onClick(label) {
                        when (a11y) {
                            SpA11yHold.IDLE -> a11y = SpA11yHold.WAITING
                            SpA11yHold.WAITING -> Unit
                            SpA11yHold.READY -> { a11y = SpA11yHold.IDLE; onHeld() }
                        }
                        true
                    }
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.align(Alignment.BottomStart).fillMaxWidth(progress).height(64.dp).background((if (danger) Sp.HighAc else Sp.Teal).copy(alpha = 0.14f)))
        Text(if (holding) holdingLabel else label, style = SpType.Button, color = fg, textAlign = TextAlign.Center, modifier = Modifier.padding(16.dp))
    }
}

@Composable
fun SpWaitScreen(executeAtMs: Long, notice: String?, onCancel: () -> Unit, onBack: () -> Unit) {
    val say = spSay(R.array.sp_say_delete_wait)
    val now = System.currentTimeMillis()
    val leftMs = (executeAtMs - now).coerceAtLeast(0)
    val hours = (leftMs / 3_600_000).toInt()
    val at = SimpleDateFormat("HH:mm, dd/MM", Locale.forLanguageTag("vi-VN")).format(Date(executeAtMs))
    SpScreen(
        top = { SpNavBar(stringResource(R.string.sp_data_title), onBack, stringResource(R.string.sp_back), say) },
        dock = { SpButton(stringResource(R.string.sp_wait_cancel), onCancel, icon = SpIcon.Refresh) },
    ) {
        SpCenter {
            Box(contentAlignment = Alignment.Center) {
                SpCountdownRing(1f - leftMs / (24f * 3_600_000f), Modifier.size(180.dp))
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        if (hours >= 1) stringResource(R.string.sp_wait_left, hours) else stringResource(R.string.sp_wait_left_min),
                        style = SpType.Title, color = Sp.Teal, textAlign = TextAlign.Center,
                    )
                }
            }
        }
        SpH1(stringResource(R.string.sp_wait_title))
        SpPurpose(stringResource(R.string.sp_wait_at, at), SpIcon.Clock)
        SpBody(stringResource(R.string.sp_wait_body))
        if (notice != null) SpNotice(notice)
    }
}

// ================================================================= 14 Lịch sử

@Composable
fun SpHistoryScreen(
    events: List<SpLocal.Event>,
    onBack: () -> Unit,
    marks: Map<Long, CallerMarks.Mark?> = emptyMap(),
    talking: Boolean = false,
    onMark: (Long, CallerMarks.Mark?) -> Unit = { _, _ -> },
) {
    var opened by rememberSaveable { mutableStateOf<Long?>(null) }
    val say = spSay(R.array.sp_say_history)
    SpScreen(top = { SpNavBar(stringResource(R.string.sp_hist_title), onBack, stringResource(R.string.sp_back), say) }, gap = 12.dp) {
        if (events.isEmpty()) {
            SpCard { SpBody(stringResource(R.string.sp_hist_empty)) }
        } else {
            SpListCard {
                events.forEachIndexed { i, e ->
                    if (i > 0) SpDivider()
                    val (icon, title, sub) = when (e.kind) {
                        SpLocal.Kind.PAUSE -> Triple(SpIcon.Shield, stringResource(R.string.sp_hist_pause), if (e.note == null) stringResource(R.string.sp_hist_pause_self) else stringResource(R.string.sp_hist_pause_sub, e.note))
                        SpLocal.Kind.CALL -> Triple(
                            SpIcon.Incoming,
                            e.tail?.let { stringResource(R.string.sp_hist_call, it) } ?: stringResource(R.string.sp_hist_call_any),
                            null,
                        )
                        SpLocal.Kind.ASK -> Triple(SpIcon.Users, stringResource(R.string.sp_hist_ask), null)
                    }
                    val line = listOfNotNull(sub, spWhen(e.at)).joinToString(" · ")
                    // Only a call whose number was not hidden can be marked; [marks] has an entry for exactly those.
                    val markable = e.kind == SpLocal.Kind.CALL && e.at in marks
                    SpHistoryRow(
                        icon, title, line, highlight = e.kind == SpLocal.Kind.PAUSE, mark = marks[e.at],
                        onClick = if (markable) { { opened = if (opened == e.at) null else e.at } } else null,
                    )
                    if (markable && opened == e.at) SpMarkChoice(marks[e.at], talking) { onMark(e.at, it); opened = null }
                }
            }
        }
        SpNote(stringResource(R.string.sp_hist_note), SpIcon.Lock)
    }
}

@Composable
private fun SpHistoryRow(icon: SpIcon, title: String, sub: String, highlight: Boolean, mark: CallerMarks.Mark? = null, onClick: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().background(if (highlight) Sp.MidBg else Color.Transparent)
            .then(if (onClick != null) Modifier.clickable(onClickLabel = stringResource(R.string.sp_mark), role = Role.Button, onClick = onClick) else Modifier)
            .heightIn(min = 52.dp).padding(horizontal = 12.dp, vertical = 8.dp)
            .semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        SpTile(icon, bg = if (highlight) Sp.MidAc else Sp.TealTint, fg = if (highlight) Color.White else Sp.Teal, size = 36.dp, iconSize = 20.dp, radius = 12.dp)
        Column(Modifier.weight(1f)) {
            Text(title, style = SpType.BodyStrong, color = if (highlight) Sp.MidFg else Sp.Ink)
            Text(sub, style = SpType.Body, color = if (highlight) Sp.MidFg else Sp.Ink2)
        }
        if (onClick != null) {
            val scam = mark == CallerMarks.Mark.SCAM
            Text(
                stringResource(when (mark) { CallerMarks.Mark.KNOWN -> R.string.sp_mark_known; CallerMarks.Mark.SCAM -> R.string.sp_mark_scam; null -> R.string.sp_mark }),
                style = SpType.Label, color = if (scam) Sp.HighFg else Sp.Teal,
            )
        }
    }
}

/** "Số quen" / "Lừa đảo" for one number. Locked while on the line, so a caller cannot talk someone into "Số quen". */
@Composable
private fun SpMarkChoice(mark: CallerMarks.Mark?, talking: Boolean, onMark: (CallerMarks.Mark?) -> Unit) {
    Column(Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (talking) return@Column SpBody(stringResource(R.string.sp_mark_wait))
        if (mark != null) return@Column SpButton(stringResource(R.string.sp_mark_clear), { onMark(null) }, kind = SpKind.Alt)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SpButton(stringResource(R.string.sp_mark_known), { onMark(CallerMarks.Mark.KNOWN) }, Modifier.weight(1f), kind = SpKind.Alt)
            SpButton(stringResource(R.string.sp_mark_scam), { onMark(CallerMarks.Mark.SCAM) }, Modifier.weight(1f), kind = SpKind.Danger)
        }
        SpBody(stringResource(R.string.sp_mark_effect))
    }
}

/** "Hôm nay 09:14", "Hôm qua 20:05", "Thứ Bảy 10:40". */
fun spWhen(at: Long, now: Long = System.currentTimeMillis()): String {
    val time = SimpleDateFormat("HH:mm", Locale.forLanguageTag("vi-VN")).format(Date(at))
    val c = Calendar.getInstance().apply { timeInMillis = at }
    val today = Calendar.getInstance().apply { timeInMillis = now }
    val days = ((today.apply { set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }.timeInMillis -
        Calendar.getInstance().apply { timeInMillis = at; set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }.timeInMillis) / 86_400_000L).toInt()
    val day = when (days) {
        0 -> "Hôm nay"
        1 -> "Hôm qua"
        else -> when (c.get(Calendar.DAY_OF_WEEK)) {
            Calendar.MONDAY -> "Thứ Hai"; Calendar.TUESDAY -> "Thứ Ba"; Calendar.WEDNESDAY -> "Thứ Tư"
            Calendar.THURSDAY -> "Thứ Năm"; Calendar.FRIDAY -> "Thứ Sáu"; Calendar.SATURDAY -> "Thứ Bảy"; else -> "Chủ Nhật"
        }
    }
    return "$day $time"
}
