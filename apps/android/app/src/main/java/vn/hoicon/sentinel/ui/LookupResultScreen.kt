package vn.hoicon.sentinel.ui

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.data.lookup.LookupOutcome
import vn.hoicon.sentinel.data.lookup.NoticeReason
import vn.hoicon.sentinel.data.remote.LookupAnswer
import vn.hoicon.sentinel.data.remote.LookupKind
import vn.hoicon.sentinel.data.remote.LookupReason
import vn.hoicon.sentinel.data.remote.LookupSource
import vn.hoicon.sentinel.data.remote.LookupVerdict
import vn.hoicon.sentinel.ui.theme.BrandNavy
import vn.hoicon.sentinel.ui.theme.HoiConTheme
import vn.hoicon.sentinel.ui.theme.HoiConTokens
import vn.hoicon.sentinel.ui.theme.RiskCriticalAccent
import vn.hoicon.sentinel.ui.theme.RiskCriticalBg
import vn.hoicon.sentinel.ui.theme.RiskCriticalFg
import vn.hoicon.sentinel.ui.theme.RiskHighAccent
import vn.hoicon.sentinel.ui.theme.RiskHighBg
import vn.hoicon.sentinel.ui.theme.RiskHighFg
import vn.hoicon.sentinel.ui.theme.RiskLowAccent
import vn.hoicon.sentinel.ui.theme.RiskLowBg
import vn.hoicon.sentinel.ui.theme.RiskLowFg
import vn.hoicon.sentinel.ui.theme.SurfaceMuted

/**
 * The five things E10 can say (Spec 026 FR-011), each with its own colour AND icon AND words, never colour alone.
 * A phone number can never be [SAFE]: [LookupOutcome] and the client both rule that out, and [of] has no way to ask for it.
 */
internal enum class LookupLook(
    val bg: Color,
    val fg: Color,
    val accent: Color,
    @DrawableRes val icon: Int,
    @StringRes val iconDescription: Int,
    @StringRes val title: Int,
    @StringRes val action: Int,
) {
    DANGEROUS(RiskCriticalBg, RiskCriticalFg, RiskCriticalAccent, R.drawable.ic_risk_danger, R.string.lookup_icon_danger, R.string.lookup_dangerous_title, R.string.lookup_dangerous_action),
    WARNING(RiskHighBg, RiskHighFg, RiskHighAccent, R.drawable.ic_risk_warning, R.string.lookup_icon_warning, R.string.lookup_warning_title, R.string.lookup_warning_action),
    UNKNOWN(SurfaceMuted, BrandNavy, BrandNavy, R.drawable.ic_risk_unknown, R.string.lookup_icon_unknown, R.string.lookup_unknown_title, R.string.lookup_unknown_action),
    SAFE(RiskLowBg, RiskLowFg, RiskLowAccent, R.drawable.ic_shield_check, R.string.lookup_icon_safe, R.string.lookup_safe_title, R.string.lookup_safe_action),
    OFFLINE_LISTED(RiskHighBg, RiskHighFg, RiskHighAccent, R.drawable.ic_risk_offline, R.string.lookup_icon_offline, R.string.lookup_offline_listed_title, R.string.lookup_offline_listed_action),
    OFFLINE_UNKNOWN(SurfaceMuted, BrandNavy, BrandNavy, R.drawable.ic_risk_offline, R.string.lookup_icon_offline, R.string.lookup_offline_unknown_title, R.string.lookup_offline_unknown_action),
    TRANSFER(RiskHighBg, RiskHighFg, RiskHighAccent, R.drawable.ic_risk_warning, R.string.lookup_icon_transfer, R.string.lookup_transfer_title, R.string.lookup_transfer_action),
    ;

    @StringRes
    fun shortAdvice(outcome: LookupOutcome): Int {
        val answer = outcome as? LookupOutcome.Answer
        return when (this) {
            DANGEROUS -> when (answer?.answer?.reasons?.firstOrNull()?.code) {
                "app_download" -> R.string.lookup_tip_download
                "phishing_url" -> R.string.lookup_tip_phishing
                else -> R.string.lookup_tip_stop
            }
            WARNING -> if (answer?.kind == LookupKind.URL) R.string.lookup_tip_link else R.string.lookup_tip_stop
            UNKNOWN -> if (isAutomatedCall(outcome)) {
                R.string.lookup_tip_automated
            } else R.string.lookup_tip_unknown
            SAFE -> R.string.lookup_tip_safe
            OFFLINE_LISTED -> R.string.lookup_tip_stop
            OFFLINE_UNKNOWN -> R.string.lookup_tip_offline
            TRANSFER -> R.string.lookup_tip_transfer
        }
    }

    @StringRes
    fun actionFor(outcome: LookupOutcome): Int =
        if (this == UNKNOWN && outcome is LookupOutcome.Answer && outcome.kind == LookupKind.URL) {
            R.string.lookup_unknown_link_action
        } else {
            action
        }

    companion object {
        fun of(outcome: LookupOutcome): LookupLook? = when (outcome) {
            is LookupOutcome.Answer -> when (outcome.answer.verdict) {
                LookupVerdict.DANGEROUS -> DANGEROUS
                LookupVerdict.WARNING -> WARNING
                LookupVerdict.UNKNOWN -> UNKNOWN
                LookupVerdict.SAFE -> if (outcome.kind == LookupKind.URL) SAFE else UNKNOWN
            }
            is LookupOutcome.Offline -> if (outcome.possiblyListed) OFFLINE_LISTED else OFFLINE_UNKNOWN
            is LookupOutcome.Transfer -> TRANSFER
            is LookupOutcome.Notice -> null
        }
    }
}

internal fun animateLinkResult(outcome: LookupOutcome): Boolean {
    if (outcome !is LookupOutcome.Answer || outcome.kind != LookupKind.URL) return false
    return when (LookupLook.of(outcome)) {
        LookupLook.SAFE, LookupLook.UNKNOWN -> true
        else -> false
    }
}

/** The AI label stays on screen. Speech starts with the verdict. */
fun lookupSpeech(title: String, action: String): List<String> = listOf(title, action)

@Deprecated("The AI label is visual only", ReplaceWith("lookupSpeech(title, action)"))
fun lookupSpeech(ai: String, title: String, action: String): List<String> = lookupSpeech(title, action)

/**
 * E10 result. Two actions only: "Hỏi con" (main) and "Xong". The card, the advice, the reasons and the sources scroll;
 * the two buttons stay pinned at the bottom at any text size. [askChildMessage] is the answer to a tap on "Hỏi con".
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LookupResultScreen(
    outcome: LookupOutcome,
    onAskChild: () -> Unit,
    onDone: () -> Unit,
    onListen: () -> Unit,
    modifier: Modifier = Modifier,
    @StringRes askChildMessage: Int? = null,
    onPreview: (() -> Unit)? = null,
) {
    val look = LookupLook.of(outcome)
    var details by rememberSaveable(outcome) { mutableStateOf(false) }
    OnboardingScaffold(
        modifier = modifier,
        sideActions = true,
        actions = {
            PrimaryButton(text = stringResource(R.string.e6_ask_child), onClick = onAskChild)
            SecondaryButton(text = stringResource(R.string.lookup_done), onClick = onDone)
        },
    ) {
        val disclosure = when (outcome) {
            is LookupOutcome.Answer -> outcome.answer.disclaimer.ifBlank { stringResource(R.string.lookup_offline_ai) }
            else -> stringResource(R.string.lookup_offline_ai)
        }
        // Keep the decision and next action visible even at large text sizes.
        val (_, disclaimerRest) = splitDisclosure(disclosure)
        Text(text = stringResource(R.string.lookup_ai), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold)
        val link = (outcome as? LookupOutcome.Answer)?.takeIf { it.kind == LookupKind.URL }
        when {
            look != null -> VerdictCard(look, subject(outcome), link != null, isAutomatedCall(outcome))
            outcome is LookupOutcome.Notice -> NoticePanel(text = stringResource(noticeText(outcome.reason)))
        }
        // The answer to "Hỏi con" sits right under the card so it is seen without scrolling at 200% text.
        if (askChildMessage != null) NoticePanel(text = stringResource(askChildMessage))
        if (look != null) {
            Text(text = stringResource(look.shortAdvice(outcome)), style = MaterialTheme.typography.bodyLarge)
            if (link != null && look == LookupLook.UNKNOWN && onPreview != null) {
                SecondaryButton(stringResource(R.string.guard_preview), onPreview)
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                ListenButton(text = stringResource(R.string.onboarding_listen_again), onClick = onListen)
                ListenButton(
                    text = stringResource(if (details) R.string.hide_details else R.string.show_details),
                    onClick = { details = !details },
                )
            }
            if (details) {
                if (outcome is LookupOutcome.Answer) {
                    visibleReasons(outcome.answer.kind, outcome.answer.reasons.map { it.text })
                        .forEach { Text(text = it, style = MaterialTheme.typography.bodyMedium) }
                    Sources(outcome.answer.sources)
                } else {
                    Text(text = stringResource(look.actionFor(outcome)), style = MaterialTheme.typography.bodyMedium)
                }
                if (disclaimerRest.isNotEmpty()) Text(text = disclaimerRest, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

/** "Đây là trợ lý AI SafePause. Kết quả chỉ để tham khảo…" ⇒ the first sentence and the rest ("" if there is only one). */
internal fun splitDisclosure(text: String): Pair<String, String> {
    val cut = text.indexOf(". ")
    return if (cut < 0) text to "" else text.substring(0, cut + 1) to text.substring(cut + 2).trim()
}

/**
 * The server's reasons are shown as written, except a phone reason that calls the number "an toàn": a phone number is never
 * declared safe (Spec 026 FR-003), whatever the server says.
 */
internal fun visibleReasons(kind: LookupKind, reasons: List<String>): List<String> =
    if (kind == LookupKind.PHONE) reasons.filterNot { it.contains("an toàn", ignoreCase = true) } else reasons

@StringRes
internal fun noticeText(reason: NoticeReason): Int = when (reason) {
    NoticeReason.RATE_LIMITED -> R.string.lookup_notice_rate
    NoticeReason.CONSENT_PENDING -> R.string.lookup_notice_consent
    NoticeReason.GENERIC -> R.string.lookup_notice_generic
    NoticeReason.QR_UNREADABLE -> R.string.lookup_notice_qr
    NoticeReason.NOT_CONNECTED -> R.string.sp_check_not_connected
}

@Composable
internal fun subject(outcome: LookupOutcome): String {
    if (outcome is LookupOutcome.Transfer) {
        val bank = outcome.bank ?: stringResource(R.string.lookup_bank_unknown)
        val destination = stringResource(R.string.lookup_transfer_destination, bank, outcome.accountTail)
        val payee = outcome.payeeName.takeIf { it.isNotBlank() }?.let { stringResource(R.string.lookup_transfer_payee, it) }
        val amount = outcome.amountVnd?.let { stringResource(R.string.lookup_transfer_amount, "%,d".format(java.util.Locale.GERMANY, it)) }
        return listOfNotNull(destination, amount, payee).joinToString("\n")
    }
    val (kind, label) = when (outcome) {
        is LookupOutcome.Answer -> outcome.kind to outcome.subject
        is LookupOutcome.Offline -> outcome.kind to outcome.subject
        is LookupOutcome.Notice, is LookupOutcome.Transfer -> return ""
    }
    return stringResource(if (kind == LookupKind.PHONE) R.string.lookup_subject_phone else R.string.lookup_subject_link, label)
}

internal fun isAutomatedCall(outcome: LookupOutcome): Boolean =
    outcome is LookupOutcome.Answer && outcome.kind == LookupKind.PHONE &&
        outcome.answer.verdict == LookupVerdict.UNKNOWN && outcome.answer.reasons.any { it.code == "automated_call" }

@Composable
private fun VerdictCard(look: LookupLook, subject: String, isLink: Boolean, automated: Boolean): Unit {
    val shape = RoundedCornerShape(HoiConTokens.Size.RadiusCardDp.dp)
    val title = if (automated) R.string.lookup_automated_heading else if (!isLink) look.title else when (look) {
        LookupLook.SAFE -> R.string.lookup_safe_link_title
        LookupLook.WARNING -> R.string.lookup_warning_link_title
        LookupLook.DANGEROUS -> R.string.lookup_dangerous_link_title
        else -> R.string.lookup_unknown_link_title
    }
    val strong = look == LookupLook.SAFE || look == LookupLook.WARNING || look == LookupLook.DANGEROUS
    val ink = if (strong) Color.White else look.fg
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(if (strong) look.fg else look.bg)
            .border(2.dp, if (strong) look.fg else look.accent, shape)
            .padding(HoiConTokens.Size.SpaceLgDp.dp)
            .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
    ) {
        Image(
            painter = painterResource(look.icon),
            contentDescription = null, // the title beside it already says the same; the icon is for the eye (shape + colour + words)
            colorFilter = ColorFilter.tint(if (strong) ink else look.accent),
            modifier = Modifier.size(56.dp),
        )
        Column(
            verticalArrangement = Arrangement.spacedBy(HoiConTokens.Size.SpaceSmDp.dp),
            modifier = Modifier.padding(start = HoiConTokens.Size.SpaceMdDp.dp),
        ) {
            Text(
                text = stringResource(title),
                style = MaterialTheme.typography.headlineSmall,
                color = ink,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.semantics { heading() },
            )
            if (subject.isNotEmpty()) Text(text = subject, style = MaterialTheme.typography.bodyMedium, color = ink)
        }
    }
}

@Composable
private fun Sources(sources: List<LookupSource>) {
    if (sources.isEmpty()) return
    val lines = sources.map { source ->
        if (source.type == "heuristic") stringResource(R.string.lookup_rule_source) else source.name
    }
    InfoCard(title = stringResource(R.string.lookup_sources_title), body = lines.joinToString("\n"))
}

private fun sampleAnswer(kind: LookupKind, verdict: LookupVerdict) = LookupAnswer(
    verificationId = "01851bd2-0000-7000-8000-0000000000aa",
    kind = kind,
    verdict = verdict,
    confidence = 0.9,
    reasons = listOf(LookupReason("listed_high", "Số này nằm trong danh sách cảnh báo lừa đảo.")),
    sources = listOf(LookupSource("Cục An ninh mạng (mẫu)", "threat_list", "0123456789abcdef", null)),
    disclaimer = "Đây là trợ lý AI SafePause. Kết quả chỉ để tham khảo.",
    incidentLevel = null,
    isDemo = true,
)

@Preview(showBackground = true, locale = "vi")
@Preview(showBackground = true, locale = "vi", fontScale = 2f, name = "Cỡ chữ 200%")
@Composable
private fun DangerPreview() {
    HoiConTheme {
        LookupResultScreen(LookupOutcome.Answer(LookupKind.PHONE, "002", sampleAnswer(LookupKind.PHONE, LookupVerdict.DANGEROUS)), {}, {}, {})
    }
}

@Preview(showBackground = true, locale = "vi", name = "An toàn (đường link, xem trước)")
@Composable
private fun SafePreview() {
    HoiConTheme {
        LookupResultScreen(LookupOutcome.Answer(LookupKind.URL, "example.org", sampleAnswer(LookupKind.URL, LookupVerdict.SAFE)), {}, {}, {})
    }
}

@Preview(showBackground = true, locale = "vi", name = "Mất mạng")
@Composable
private fun OfflinePreview() {
    HoiConTheme { LookupResultScreen(LookupOutcome.Offline(LookupKind.PHONE, "002", possiblyListed = true), {}, {}, {}) }
}
