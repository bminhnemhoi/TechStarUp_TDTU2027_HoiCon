package vn.hoicon.sentinel.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.pause.PauseRequest
import vn.hoicon.sentinel.pause.SafePauseActivity
import vn.hoicon.sentinel.ui.theme.BrandGreen
import vn.hoicon.sentinel.ui.theme.BrandGreenText
import vn.hoicon.sentinel.ui.theme.HoiConTheme
import vn.hoicon.sentinel.ui.theme.HoiConTokens
import vn.hoicon.sentinel.ui.theme.RiskLowBg
import vn.hoicon.sentinel.ui.theme.RiskMediumAccent
import vn.hoicon.sentinel.ui.theme.RiskMediumBg
import vn.hoicon.sentinel.ui.theme.RiskMediumFg

/** What E6 shows; computed by the activity from permissions, the paired family and the risk-window row. */
data class ProtectionUiState(
    val familyName: String,
    /** A permission the protection needs is missing: the title says so instead of "Đang bảo vệ". */
    val missingPermissions: Boolean,
    /** A call from a stranger opened the risk window and it has not run out. */
    val windowOpen: Boolean,
    /** "Hỏi con" was pressed on this screen: the answer stays visible when the person comes back from the dialer. */
    val askChildSent: Boolean,
    /** The phone has no dialer that opened: say so instead of pretending the call can be made. */
    val dialerFailed: Boolean = false,
    /** The server refused the device token: the family cannot be reached until the phone is paired again. */
    val needsRepair: Boolean = false,
    /** The person has not agreed to practice calls yet: a small link offers it (Spec 028); it disappears once agreed. */
    val drillsOffer: Boolean = false,
    val callbackTail: String? = null,
    /** Consent wording version updated: previously enabled auto-alerts were reset to MANUAL until re-confirmed. */
    val alertReconfirmNeeded: Boolean = false,
)

/**
 * E6 "Đang bảo vệ" (Spec 022 FR-005): the home screen after pairing. Says in one word whether the person is protected,
 * with "Hỏi con" and lookup as daily actions. The paired family and configuration live behind Settings.
 * Words and an icon always carry the state, never colour alone (docs/DESIGN-SYSTEM.md).
 */
@Composable
fun ProtectionStatusScreen(
    state: ProtectionUiState,
    onAskChild: () -> Unit,
    onPermissions: () -> Unit,
    modifier: Modifier = Modifier,
    onReconnect: () -> Unit = {},
    onLookup: () -> Unit = {},
    onDrills: () -> Unit = {},
    onCallback: () -> Unit = {},
    settingsOpen: Boolean = false,
    onOpenSettings: () -> Unit = onPermissions,
    onCloseSettings: () -> Unit = {},
    onPrivacy: () -> Unit = onPermissions,
    plan: String? = null,
    loadingPlan: Boolean = false,
    deletionPending: Boolean = false,
    entrance: State<Float>? = null,
): Unit {
    if (settingsOpen) {
        SettingsScreen(
            state, plan, loadingPlan, deletionPending, onCallback, onPermissions,
            onPrivacy, onDrills, onReconnect, onCloseSettings,
        )
        return
    }
    OnboardingScaffold(
        modifier = modifier,
        sideActions = true,
        actions = {
            PrimaryButton(
                text = stringResource(R.string.e6_ask_child), onClick = onAskChild,
                modifier = Modifier.arrive(entrance, LaunchPart.ASK),
            )
        },
    ) {
        HomeHeader(onOpenSettings, Modifier.arrive(entrance, LaunchPart.HEADER))
        if (state.missingPermissions) {
            NoticePanel(text = stringResource(R.string.e6_title_missing))
        } else if (!state.needsRepair) {
            ProtectedBadge(Modifier.arrive(entrance, LaunchPart.BADGE))
        }
        if (state.needsRepair) {
            NoticePanel(text = stringResource(R.string.e6_repair_notice))
        }
        if (state.alertReconfirmNeeded) {
            NoticePanel(text = stringResource(R.string.alert_reconfirm))
        }
        // What changed or needs an answer comes first: at 200% only the top of the page is on screen.
        if (state.askChildSent) {
            NoticePanel(text = stringResource(if (state.dialerFailed) R.string.e6_dialer_failed else R.string.e6_ask_child_sent))
        }
        if (state.windowOpen) {
            WindowOpenCard()
            val context = androidx.compose.ui.platform.LocalContext.current
            SecondaryButton(stringResource(R.string.pause_manual_action), {
                context.startActivity(SafePauseActivity.intent(context, PauseRequest.manual()))
            })
        }
        if (state.missingPermissions && !state.needsRepair) {
            Text(stringResource(R.string.e6_body_missing), style = MaterialTheme.typography.bodyMedium)
        }
        // Keep the daily check available even when the family connection needs attention.
        ListenButton(
            text = stringResource(R.string.e6_lookup), onClick = onLookup,
            modifier = Modifier.fillMaxWidth().arrive(entrance, LaunchPart.LOOKUP),
        )
    }
}

@Composable
internal fun CallbackScreen(
    saved: String?,
    selected: String?,
    error: Int?,
    onPick: () -> Unit,
    onConfirm: () -> Unit,
    onRemove: () -> Unit,
    onBack: () -> Unit,
): Unit {
    OnboardingScaffold(
        actions = {
            val label = when {
                selected != null -> R.string.family_use
                saved != null -> R.string.family_replace
                else -> R.string.family_pick
            }
            PrimaryButton(text = stringResource(label), onClick = if (selected != null) onConfirm else onPick)
            SecondaryButton(text = stringResource(R.string.family_back), onClick = onBack)
        },
    ) {
        val title = when {
            selected != null -> stringResource(R.string.family_confirm, selected)
            saved != null -> stringResource(R.string.family_number, saved)
            else -> stringResource(R.string.family_pick)
        }
        Text(title, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
        Text(stringResource(R.string.family_privacy), style = MaterialTheme.typography.bodyLarge)
        if (error != null) NoticePanel(stringResource(error))
        if (saved != null && selected == null) {
            ListenButton(text = stringResource(R.string.family_remove), onClick = onRemove)
        }
    }
}

/** The shield, the word "Đang bảo vệ bác" and the green card: the "all good" state, icon + words. */
@Composable
internal fun ProtectedBadge(modifier: Modifier, label: String = stringResource(R.string.e6_title_ok)): Unit {
    val shape = RoundedCornerShape(HoiConTokens.Size.RadiusCardDp.dp)
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(RiskLowBg)
            .border(2.dp, BrandGreen, shape)
            .padding(HoiConTokens.Size.SpaceLgDp.dp),
    ) {
        Image(
            painter = painterResource(R.drawable.ic_shield_check),
            contentDescription = null,
            colorFilter = ColorFilter.tint(BrandGreen),
            modifier = Modifier.size(56.dp),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.headlineSmall,
            color = BrandGreenText,
            modifier = Modifier.padding(start = HoiConTokens.Size.SpaceMdDp.dp).semantics { heading() },
        )
    }
}

/** A stranger's call is being watched: calm amber (never the red palette), says what to do. */
@Composable
private fun WindowOpenCard() {
    val shape = RoundedCornerShape(HoiConTokens.Size.RadiusCardDp.dp)
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(RiskMediumBg)
            .border(2.dp, RiskMediumAccent, shape)
            .padding(HoiConTokens.Size.SpaceLgDp.dp)
            .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
    ) {
        Image(
            painter = painterResource(R.drawable.ic_stat_shield),
            contentDescription = null,
            colorFilter = ColorFilter.tint(RiskMediumAccent),
            modifier = Modifier.size(40.dp),
        )
        Column(
            verticalArrangement = Arrangement.spacedBy(HoiConTokens.Size.SpaceSmDp.dp),
            modifier = Modifier.padding(start = HoiConTokens.Size.SpaceMdDp.dp),
        ) {
            Text(
                text = stringResource(R.string.e6_window_title),
                style = MaterialTheme.typography.titleLarge,
                color = RiskMediumFg,
                modifier = Modifier.semantics { heading() },
            )
            Text(text = stringResource(R.string.e6_window_body), style = MaterialTheme.typography.bodyMedium, color = RiskMediumFg)
        }
    }
}

@Preview(showBackground = true, locale = "vi")
@Preview(showBackground = true, locale = "vi", fontScale = 2f, name = "Cỡ chữ 200%")
@Composable
private fun ProtectionStatusPreview() {
    HoiConTheme {
        ProtectionStatusScreen(
            state = ProtectionUiState("Gia đình Bác Ba", missingPermissions = false, windowOpen = true, askChildSent = false),
            onAskChild = {},
            onPermissions = {},
        )
    }
}
