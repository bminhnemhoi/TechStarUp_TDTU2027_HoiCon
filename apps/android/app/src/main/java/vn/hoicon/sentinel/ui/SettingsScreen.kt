package vn.hoicon.sentinel.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import android.content.Intent
import vn.hoicon.sentinel.linkguard.GuardSettingsActivity
import vn.hoicon.sentinel.intervention.InterventionActivity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.ui.theme.BrandNavy

@Composable
internal fun HomeHeader(onSettings: () -> Unit, modifier: Modifier = Modifier): Unit {
    FlowRow(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        itemVerticalAlignment = Alignment.CenterVertically,
    ) {
        Text(stringResource(R.string.e6_ai), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold)
        val press = rememberPressSource()
        TextButton(
            onClick = onSettings,
            interactionSource = press,
            modifier = Modifier.pressMotion(press).heightIn(min = 64.dp),
        ) {
            Icon(painterResource(R.drawable.ic_settings), contentDescription = null, tint = BrandNavy, modifier = Modifier.size(28.dp))
            Text(
                stringResource(R.string.settings_open),
                modifier = Modifier.padding(start = 8.dp),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Bold,
                color = BrandNavy,
            )
        }
    }
}

@Composable
internal fun SettingsScreen(
    state: ProtectionUiState,
    plan: String?,
    loadingPlan: Boolean,
    deletionPending: Boolean,
    onCallback: () -> Unit,
    onPermissions: () -> Unit,
    onPrivacy: () -> Unit,
    onDrills: () -> Unit,
    onReconnect: () -> Unit,
    onBack: () -> Unit,
): Unit {
    OnboardingScaffold(
        actions = { SecondaryButton(stringResource(R.string.e6_back), onBack) },
    ) {
        Text(
            stringResource(R.string.settings_open),
            style = MaterialTheme.typography.headlineSmall,
            modifier = Modifier.semantics { heading() },
        )
        if (deletionPending) {
            NoticePanel(stringResource(R.string.settings_delete_pending))
            ListenButton(stringResource(R.string.settings_cancel_group), onPrivacy)
        }
        if (state.needsRepair) {
            NoticePanel(stringResource(R.string.e6_repair_notice))
            SecondaryButton(stringResource(R.string.e6_repair_button), onReconnect)
        } else {
            Text(connectionText(state.familyName, R.string.e6_family_body), style = MaterialTheme.typography.bodyMedium)
        }
        Column {
            SettingsItem(
                stringResource(R.string.settings_family_phone),
                state.callbackTail?.let { stringResource(R.string.settings_phone_tail, it) }
                    ?: stringResource(R.string.settings_phone_empty),
                onCallback,
            )
            SettingsItem(
                stringResource(R.string.settings_permissions),
                if (state.missingPermissions) stringResource(R.string.settings_permissions_missing) else null,
                onPermissions,
            )
            SettingsItem(stringResource(R.string.settings_privacy), onOpen = onPrivacy)
            val context = LocalContext.current
            vn.hoicon.sentinel.CallProtection.settingsLabel?.let { label ->
                SettingsItem(label, onOpen = { vn.hoicon.sentinel.CallProtection.open(context) })
            }
            SettingsItem(
                stringResource(R.string.alert_settings),
                if (state.alertReconfirmNeeded) stringResource(R.string.alert_reconfirm_short) else null,
                onOpen = { context.startActivity(Intent(context, InterventionActivity::class.java)) },
            )
            SettingsItem(stringResource(R.string.guard_title), onOpen = {
                context.startActivity(Intent(context, GuardSettingsActivity::class.java))
            })
            if (state.drillsOffer) SettingsItem(stringResource(R.string.e6_drills), onOpen = onDrills)
            val planLabel = when {
                state.needsRepair -> stringResource(R.string.settings_plan_unknown)
                loadingPlan -> stringResource(R.string.settings_plan_loading)
                plan == "free" -> stringResource(R.string.settings_plan_free)
                plan != null -> plan
                else -> stringResource(R.string.settings_plan_unknown)
            }
            SettingsItem(stringResource(R.string.settings_plan), planLabel)
        }
    }
}

@Composable
private fun SettingsItem(label: String, detail: String? = null, onOpen: (() -> Unit)? = null): Unit {
    HorizontalDivider()
    val action = if (onOpen != null) {
        val press = rememberPressSource()
        Modifier.pressMotion(press).clickable(interactionSource = press, role = Role.Button, onClick = onOpen)
    } else Modifier
    Row(
        modifier = Modifier.fillMaxWidth().then(action).heightIn(min = 72.dp).padding(vertical = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(label, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Bold, color = BrandNavy)
            if (detail != null) Text(detail, style = MaterialTheme.typography.bodyMedium)
        }
        if (onOpen != null) Icon(painterResource(R.drawable.ic_settings_next), contentDescription = null, tint = BrandNavy)
    }
}
