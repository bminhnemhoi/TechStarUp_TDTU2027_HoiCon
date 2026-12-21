package vn.hoicon.sentinel.ui.sp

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
import androidx.compose.ui.res.stringArrayResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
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
    val dialerFailed: Boolean = false,
    val noNumber: Boolean = false,
    val deletePending: Boolean = false,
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
) {
    val missing = SP_PERMISSIONS.filter { it !in state.granted }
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
        SpStatusStage(state.granted.count { it in SP_PERMISSIONS }, missing.size, state.windowOpen)
        if (missing.isNotEmpty()) {
            SpFixCard(missing.first(), onFix)
        } else {
            SpRecipientCard(state.familyName, state.recipients, state.level, onSettings)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SpStat(state.callsWeek, stringResource(R.string.sp_home_calls), SpIcon.Incoming, onHistory, Modifier.weight(1f))
            SpStat(state.pausesWeek, stringResource(R.string.sp_home_pauses), SpIcon.Shield, onHistory, Modifier.weight(1f))
        }
        if (state.dialerFailed) SpNotice(stringResource(R.string.sp_home_dialer_failed))
        if (state.noNumber) SpNotice(stringResource(R.string.sp_home_no_number), icon = SpIcon.Phone)
        if (state.deletePending) {
            Box(Modifier.clickableRole(onDeleteWait)) { SpNotice(stringResource(R.string.sp_wait_title), icon = SpIcon.Clock) }
        }
    }
}

/** The teal status block: breathing shield, one-word state, five pills, the live risk-window line. */
@Composable
fun SpStatusStage(on: Int, missing: Int, windowOpen: Boolean) {
    val warn = missing > 0
    val title = when {
        missing == 0 -> stringResource(R.string.sp_home_ok)
        missing == 1 -> stringResource(R.string.sp_home_missing_one)
        else -> stringResource(R.string.sp_home_missing_n, missing)
    }
    val sub = stringResource(R.string.sp_home_ok_sub, on, SP_PERMISSIONS.size)
    SpStage(warn = warn) {
        Row(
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
        SpPills(on, SP_PERMISSIONS.size, if (warn) Color.White else Sp.Butter)
        if (windowOpen) {
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color.White.copy(alpha = 0.14f))
                    .padding(horizontal = 12.dp, vertical = 10.dp)
                    .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                SpPulseDot(Sp.Butter)
                Column {
                    Text(stringResource(R.string.sp_home_window), style = SpType.BodyStrong, color = Color.White)
                    Text(stringResource(R.string.sp_home_window_sub), style = SpType.Body, color = Color.White)
                }
            }
        }
    }
}

/** One missing permission: what is off, what happens because of it, one button to fix it. */
@Composable
private fun SpFixCard(permission: SensorPermission, onFix: (SensorPermission) -> Unit) {
    val core = permission == SensorPermission.CALL_SCREENING_ROLE || permission == SensorPermission.USAGE_ACCESS
    SpCard(color = Sp.MidBg) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SpTile(spPermIcon(permission), bg = Sp.MidAc, fg = Color.White)
            Column(Modifier.weight(1f)) {
                Text(stringResource(R.string.sp_home_fix_off, spPermTitle(permission)), style = SpType.BodyStrong, color = Sp.MidFg)
                Text(stringResource(if (core) R.string.sp_home_fix_then else R.string.sp_home_fix_then_other), style = SpType.Body, color = Sp.MidFg)
            }
        }
        SpButton(stringResource(R.string.sp_home_fix), { onFix(permission) }, kind = SpKind.Warn, icon = SpIcon.Refresh)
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
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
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
)

@Composable
fun SpSettingsScreen(
    state: SpSettingsState,
    onBack: () -> Unit,
    onRecipients: () -> Unit,
    onLevel: () -> Unit,
    onListen: (() -> Unit)?,
    onNumber: () -> Unit,
    onPermissions: () -> Unit,
    onHistory: () -> Unit,
    onData: () -> Unit,
) {
    val say = spSay(R.array.sp_say_settings)
    SpScreen(top = { SpNavBar(stringResource(R.string.sp_settings), onBack, stringResource(R.string.sp_back), say) }, gap = 14.dp) {
        SpListCard {
            SpListRow(
                SpIcon.Users, stringResource(R.string.sp_set_recipients),
                if (state.recipients == 0) stringResource(R.string.sp_set_recipients_none) else stringResource(R.string.sp_set_recipients_n, state.recipients),
                onRecipients,
            )
            SpDivider()
            SpListRow(
                SpIcon.Bell, stringResource(R.string.sp_set_level),
                stringResource(
                    when (state.level) {
                        SpLevel.MANUAL -> R.string.sp_level_manual
                        SpLevel.RISK -> R.string.sp_level_risk
                        SpLevel.OPEN -> R.string.sp_level_open
                    },
                ),
                onLevel,
            )
            SpDivider()
            SpListRow(SpIcon.Phone, stringResource(R.string.sp_set_number),
                state.callbackTail?.let { stringResource(R.string.sp_set_number_tail, it) } ?: stringResource(R.string.sp_set_number_none), onNumber)
            SpDivider()
            SpListRow(SpIcon.Ear, stringResource(R.string.sp_set_listen),
                state.listenLabel ?: stringResource(R.string.sp_set_listen_na), onListen)
        }
        SpListCard {
            SpListRow(SpIcon.CheckShield, stringResource(R.string.sp_set_perms),
                stringResource(R.string.sp_set_perms_n, state.grantedCount, SP_PERMISSIONS.size), onPermissions)
            SpDivider()
            SpListRow(SpIcon.Clock, stringResource(R.string.sp_set_history), stringResource(R.string.sp_set_history_sub), onHistory)
            SpDivider()
            SpListRow(SpIcon.Lock, stringResource(R.string.sp_set_data), stringResource(R.string.sp_set_data_sub), onData)
        }
        SpBody(stringResource(R.string.sp_set_version, state.version), Modifier.fillMaxWidth(), style = SpType.Body.copy(textAlign = TextAlign.Center))
    }
}

/** Permissions list reached from Settings: same list as the first run, a tap opens the dialog or Settings page. */
@Composable
fun SpPermsManageScreen(granted: Set<SensorPermission>, onOpen: (SensorPermission) -> Unit, onBack: () -> Unit) {
    val say = spSay(R.array.sp_say_perms)
    val next = SP_PERMISSIONS.firstOrNull { it !in granted }
    SpScreen(top = { SpNavBar(stringResource(R.string.sp_set_perms), onBack, stringResource(R.string.sp_back), say) }) {
        SpPills(granted.count { it in SP_PERMISSIONS }, SP_PERMISSIONS.size, Sp.Teal)
        SpPermList(granted, next, onOpen)
        SpNote(stringResource(R.string.sp_perm_open_settings), SpIcon.Info)
    }
}

// ================================================================= 12 Người nhận

@Composable
fun SpRecipientsScreen(
    familyName: String,
    recipients: List<SpLocal.Recipient>,
    onChange: (List<SpLocal.Recipient>) -> Unit,
    onBack: () -> Unit,
) {
    val say = spSay(R.array.sp_say_recipients)
    var adding by rememberSaveable { mutableStateOf(false) }
    if (adding) {
        SpRecipientAddScreen(onAdd = { onChange(recipients + it); adding = false }, onBack = { adding = false })
        return
    }
    val full = recipients.size >= SpLocal.MAX_RECIPIENTS
    SpScreen(
        top = { SpNavBar(stringResource(R.string.sp_rcp_title), onBack, stringResource(R.string.sp_back), say) },
        dock = {
            SpButton(
                stringResource(if (full) R.string.sp_rcp_full else R.string.sp_rcp_add), { adding = true },
                kind = SpKind.Alt, icon = SpIcon.Plus, enabled = !full,
            )
        },
        gap = 12.dp,
    ) {
        recipients.forEachIndexed { i, r ->
            val name = spRecipientName(i, r, familyName)
            SpCard(padding = 14.dp) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.size(36.dp).clip(CircleShape).background(Sp.Teal), contentAlignment = Alignment.Center) {
                        Text("${i + 1}", style = SpType.Label, color = Color.White)
                    }
                    SpAvatar(name.take(1).uppercase(), size = 48.dp, waiting = !r.connected)
                    Column(Modifier.weight(1f)) {
                        Text(name, style = SpType.BodyStrong.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Bold))
                        Text(
                            stringResource(if (r.connected) R.string.sp_rcp_connected else R.string.sp_rcp_pending),
                            style = SpType.Body, color = if (r.connected) Sp.LowFg else Sp.MidFg,
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (i > 0) {
                        val full = stringResource(R.string.sp_rcp_up, name)
                        SpButton(
                            stringResource(R.string.sp_rcp_up_short), {
                                onChange(recipients.toMutableList().also { l -> val x = l.removeAt(i); l.add(i - 1, x) })
                            },
                            Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = full }, kind = SpKind.Alt, icon = SpIcon.Up,
                        )
                    }
                    if (recipients.size > 1) {
                        val full = stringResource(R.string.sp_rcp_remove, name)
                        SpButton(
                            stringResource(R.string.sp_rcp_remove_short), { onChange(recipients.filterIndexed { j, _ -> j != i }) },
                            Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = full }, kind = SpKind.Danger, icon = SpIcon.Trash,
                        )
                    }
                }
            }
        }
        SpNote(stringResource(R.string.sp_rcp_note), SpIcon.Bell)
    }
}

@Composable
private fun SpRecipientAddScreen(onAdd: (SpLocal.Recipient) -> Unit, onBack: () -> Unit) {
    val relations = stringArrayResource(R.array.sp_relations)
    var relation by rememberSaveable { mutableStateOf(relations.first()) }
    SpScreen(
        top = { SpNavBar(stringResource(R.string.sp_rcp_add_title), onBack, stringResource(R.string.sp_back)) },
        dock = { SpButton(stringResource(R.string.sp_rcp_add_save), { onAdd(SpLocal.Recipient(relation, connected = false)) }, icon = SpIcon.Plus) },
        gap = 10.dp,
    ) {
        SpBody(stringResource(R.string.sp_rcp_relation), style = SpType.BodyStrong)
        relations.forEach { r -> SpOption(r, null, relation == r, { relation = r }) }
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
                        stringResource(if (on) R.string.sp_consent_on else R.string.sp_consent_off), null,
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
        modifier.clip(shape).background(if (kept) Sp.TealTint else Sp.HighBg).border(2.dp, if (kept) Color(0xFFBFDCD6) else Color(0xFFF3C9B3), shape).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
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
fun SpDeleteScreen(guardianNotified: Boolean, sending: Boolean, message: String?, onHeld: () -> Unit, onTooShort: () -> Unit, onBack: () -> Unit) {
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
        SpBody(stringResource(R.string.sp_delete_body))
        if (guardianNotified) SpNote(stringResource(R.string.sp_delete_guardian), SpIcon.Bell)
        if (message != null) SpNotice(message, urgent = true)
    }
}

/**
 * Hold-to-confirm used where a mistake costs data (delete). The safe pause keeps its own [HoldToContinue] logic;
 * this one is local: 3 s, release early = too short.
 */
@Composable
fun SpHoldButton(label: String, holdingLabel: String, danger: Boolean, enabled: Boolean, onHeld: () -> Unit, onTooShort: () -> Unit) {
    var progress by remember { mutableFloatStateOf(0f) }
    var holding by remember { mutableStateOf(false) }
    LaunchedEffect(holding) {
        if (!holding) { progress = 0f; return@LaunchedEffect }
        val start = System.currentTimeMillis()
        while (holding) {
            progress = ((System.currentTimeMillis() - start) / 3000f).coerceAtMost(1f)
            if (progress >= 1f) { holding = false; progress = 0f; onHeld(); break }
            delay(16)
        }
    }
    val fg = if (danger) Sp.HighFg else Sp.Teal
    val shape = RoundedCornerShape(18.dp)
    Box(
        Modifier.fillMaxWidth().heightIn(min = 64.dp).clip(shape).background(Sp.Paper).border(2.dp, if (danger) Sp.HighAc else Sp.Teal, shape)
            .pointerInput(enabled) {
                if (!enabled) return@pointerInput
                detectTapGestures(onPress = {
                    holding = true
                    tryAwaitRelease()
                    if (holding) { holding = false; onTooShort() }
                })
            }
            .semantics(mergeDescendants = true) {
                role = Role.Button
                contentDescription = label
                onClick(label) { if (enabled) onHeld(); true }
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
fun SpHistoryScreen(events: List<SpLocal.Event>, onBack: () -> Unit) {
    val say = spSay(R.array.sp_say_history)
    SpScreen(top = { SpNavBar(stringResource(R.string.sp_hist_title), onBack, stringResource(R.string.sp_back), say) }, gap = 12.dp) {
        if (events.isEmpty()) {
            SpCard { SpBody(stringResource(R.string.sp_hist_empty)) }
        } else {
            SpListCard {
                events.forEachIndexed { i, e ->
                    if (i > 0) SpDivider()
                    val (icon, title, sub) = when (e.kind) {
                        SpLocal.Kind.PAUSE -> Triple(SpIcon.Shield, stringResource(R.string.sp_hist_pause), stringResource(R.string.sp_hist_pause_sub, e.note ?: "ngân hàng"))
                        SpLocal.Kind.CALL -> Triple(
                            SpIcon.Incoming,
                            e.tail?.let { stringResource(R.string.sp_hist_call, it) } ?: stringResource(R.string.sp_hist_call_any),
                            stringResource(R.string.sp_hist_call_sub),
                        )
                        SpLocal.Kind.ASK -> Triple(SpIcon.Users, stringResource(R.string.sp_hist_ask), stringResource(R.string.sp_hist_ask_sub))
                    }
                    SpHistoryRow(icon, title, "$sub · ${spWhen(e.at)}", highlight = e.kind == SpLocal.Kind.PAUSE)
                }
            }
        }
        SpNote(stringResource(R.string.sp_hist_note), SpIcon.Lock)
    }
}

@Composable
private fun SpHistoryRow(icon: SpIcon, title: String, sub: String, highlight: Boolean) {
    Row(
        Modifier.fillMaxWidth().background(if (highlight) Sp.MidBg else Color.Transparent).padding(horizontal = 14.dp, vertical = 12.dp)
            .semantics(mergeDescendants = true) {},
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        SpTile(icon, bg = if (highlight) Sp.MidAc else Sp.TealTint, fg = if (highlight) Color.White else Sp.Teal)
        Column(Modifier.weight(1f)) {
            Text(title, style = SpType.BodyStrong, color = if (highlight) Sp.MidFg else Sp.Ink)
            Text(sub, style = SpType.Body, color = if (highlight) Sp.MidFg else Sp.Ink2)
        }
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
