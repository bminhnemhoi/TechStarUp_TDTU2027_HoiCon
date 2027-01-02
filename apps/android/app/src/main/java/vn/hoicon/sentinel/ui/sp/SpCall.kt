package vn.hoicon.sentinel.ui.sp

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.pause.HoldToContinue
import vn.hoicon.sentinel.pause.PauseKind
import vn.hoicon.sentinel.ui.PAUSE_COUNTDOWN_SECONDS
import vn.hoicon.sentinel.ui.SafePauseActions

// ================================================================= 7 Cuộc gọi

/** Picture of the incoming-call warning (the real one is drawn by the system dialer + the call-protection overlay). */
@Composable
fun SpRingScreen(onClose: () -> Unit) = SpUrgent {
    val say = spSay(R.array.sp_say_ring)
    SpScreen(
        background = androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color(0xFF14322D), Color(0xFF0A2420))),
        darkBars = true,
        top = { Row(Modifier.fillMaxWidth()) { Box(Modifier.weight(1f)); SpListenPill(say) } },
        dock = { SpButton(stringResource(R.string.sp_done), onClose, kind = SpKind.Alt) },
    ) {
        Column(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(stringResource(R.string.sp_ring_sim), style = SpType.Body, color = Color.White.copy(alpha = 0.85f))
            Box(Modifier.size(96.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.12f)), contentAlignment = Alignment.Center) {
                SpIconView(SpIcon.User, Color.White, 52.dp)
            }
            Text("··· 317", style = SpType.H1, color = Color.White)
            Text(stringResource(R.string.sp_ring_caller), style = SpType.Body, color = Color.White.copy(alpha = 0.85f))
        }
        SpCard(color = Sp.Paper) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                SpIconView(SpIcon.Mark, Sp.Teal, 26.dp)
                Text(stringResource(R.string.sp_ring_label), style = SpType.Ai)
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                SpTile(SpIcon.Warn, bg = Sp.HighAc, fg = Color.White)
                Column {
                    Text(stringResource(R.string.sp_ring_title), style = SpType.Title, color = Sp.HighFg)
                    Text(stringResource(R.string.sp_ring_body), style = SpType.Body, color = Sp.Ink)
                }
            }
        }
    }
}

/**
 * "Trợ lý cuộc gọi" (Quick Settings tile, PR #26): four icon tiles, Có / Không. Never listens to the call.
 * [answer] null = asking, true = signs of a scam ⇒ "Hãy cúp máy", false = no sign yet.
 */
@Composable
fun SpAssistScreen(answer: Boolean?, notice: String?, onYes: () -> Unit, onNo: () -> Unit, onCall: () -> Unit, onClose: () -> Unit) = SpUrgent {
    when (answer) {
        true -> SpHangUpScreen(stringResource(R.string.sp_hang_up_said), notice, live = false, onCall = onCall, onSecondary = onClose, secondary = stringResource(R.string.sp_done))
        false -> {
            val say = spSay(R.array.sp_say_assist)
            SpScreen(
                top = { SpNavBar(stringResource(R.string.sp_assist_kicker), onClose, stringResource(R.string.sp_back), say) },
                dock = {
                    SpButton(stringResource(R.string.sp_home_call), onCall, icon = SpIcon.Phone)
                    SpButton(stringResource(R.string.sp_done), onClose, kind = SpKind.Alt)
                },
            ) {
                SpCenter { SpSeal(SpIcon.Check, 84.dp) }
                SpH1(stringResource(R.string.sp_assist_safe_title))
                SpBody(stringResource(R.string.sp_assist_safe_body))
                if (notice != null) SpNotice(notice, icon = SpIcon.Info)
            }
        }
        null -> {
            val say = spSay(R.array.sp_say_assist)
            SpScreen(
                top = { SpNavBar(stringResource(R.string.sp_assist_kicker), onClose, stringResource(R.string.sp_back), say) },
                dock = {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        SpButton(stringResource(R.string.sp_assist_yes), onYes, Modifier.weight(1f), kind = SpKind.Warn, icon = SpIcon.Warn)
                        SpButton(stringResource(R.string.sp_assist_no), onNo, Modifier.weight(1f), kind = SpKind.Alt)
                    }
                },
                gap = 14.dp,
            ) {
                SpH2(stringResource(R.string.sp_assist_title))
                val items = listOf(
                    SpIcon.Coin to R.string.sp_assist_money, SpIcon.Key to R.string.sp_assist_otp,
                    SpIcon.Download to R.string.sp_assist_app, SpIcon.Lock to R.string.sp_assist_secret,
                )
                items.chunked(2).forEach { pair ->
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        pair.forEach { (icon, label) -> SpSignTile(icon, stringResource(label), Modifier.weight(1f)) }
                    }
                }
                SpNote(stringResource(R.string.sp_assist_note), SpIcon.Ear)
            }
        }
    }
}

@Composable
internal fun SpSignTile(icon: SpIcon, label: String, modifier: Modifier) {
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier.heightIn(min = 112.dp).spShadow(shape, 6.dp).clip(shape).background(Sp.Paper).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        SpTile(icon, bg = Sp.MidBg, fg = Sp.MidFg)
        Text(label, style = SpType.Label)
    }
}

/** "Hãy cúp máy": what to say to the caller, then call family. Used by the assistant and by "nghe cùng". */
@Composable
fun SpHangUpScreen(reason: String, notice: String?, live: Boolean, onCall: () -> Unit, onSecondary: () -> Unit, secondary: String) = SpUrgent {
    val say = spSay(R.array.sp_say_heard)
    SpScreen(
        background = androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Sp.HighBg, Sp.Bg2)),
        top = {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (live) {
                    Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SpPulseDot(Sp.HighAc)
                        Text(stringResource(R.string.sp_heard_live), style = SpType.BodyStrong, color = Sp.HighFg)
                    }
                } else SpAiLine(stringResource(R.string.sp_ai), Modifier.weight(1f))
                SpListenMini(say)
            }
        },
        dock = {
            SpButton(stringResource(R.string.sp_home_call), onCall, icon = SpIcon.Phone)
            SpButton(secondary, onSecondary, kind = SpKind.Alt)
        },
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            SpTile(SpIcon.Phone, bg = Sp.HighAc, fg = Color.White, size = 64.dp, iconSize = 34.dp, radius = 20.dp)
            Text(stringResource(R.string.sp_hang_up), style = SpType.H1, color = Sp.HighFg, modifier = Modifier.semantics { heading(); liveRegion = LiveRegionMode.Assertive })
        }
        SpBody(reason, style = SpType.BodyStrong)
        SpCard {
            Text(stringResource(R.string.sp_say_to_caller), style = SpType.Body, color = Sp.Ink2)
            Text("“${stringResource(R.string.sp_say_line)}”", style = SpType.Title, color = Sp.Teal)
        }
        if (notice != null) SpNotice(notice, icon = SpIcon.Bell)
    }
}

// ================================================================= 8 Màn nhắc

/** The pause: a card over the bank app, or the whole page in the most dangerous cases (`PauseRequest.asCard`). */
@Composable
fun SpPauseScreen(
    kind: PauseKind,
    card: Boolean,
    trial: Boolean,
    callActive: Boolean,
    talking: Boolean,
    callName: String?,
    secondsLeft: Int,
    status: HoldToContinue.Status,
    statusText: String,
    progress: Float,
    actions: SafePauseActions,
) {
    val remote = kind == PauseKind.REMOTE_CONTROL
    val head = stringResource(
        when {
            card -> if (callActive) R.string.sp_pause_card_active else R.string.sp_pause_card_ended
            kind == PauseKind.MANUAL -> R.string.sp_pause_head_manual
            remote && callActive -> R.string.sp_pause_head_remote
            remote -> R.string.sp_pause_head_remote_ended
            callActive -> R.string.sp_pause_head
            else -> R.string.sp_pause_head_ended
        },
    )
    val hint: @Composable () -> Unit = {
        if (statusText.isNotEmpty()) {
            Text(
                statusText, style = SpType.Body, color = Sp.Ink2, textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
            )
        }
    }
    val buttons: @Composable ColumnScope.() -> Unit = {
        SpButton(
            when {
                talking && callName != null -> stringResource(R.string.sp_pause_message_named, callName)
                talking -> stringResource(R.string.sp_pause_message)
                callName != null -> stringResource(R.string.sp_pause_call_named, callName)
                else -> stringResource(R.string.sp_pause_call)
            },
            actions.onAskChild, icon = if (talking) SpIcon.Chat else SpIcon.Phone,
        )
        SpButton(stringResource(R.string.pause_cancel), actions.onCancel, kind = SpKind.Alt)
        // The hint comes and goes while the finger is down, so it must never move the button away from the finger: that
        // cancelled every hold. The page's buttons hang from the bottom, the card's from the top.
        if (!card) hint()
        if (status == HoldToContinue.Status.ConfirmReady) {
            SpButton(stringResource(R.string.pause_confirm_button), actions.onConfirm, kind = SpKind.Plain)
        } else {
            SpPauseHold(kind != PauseKind.FINANCIAL, status, progress, actions)
        }
        if (card) hint()
    }
    val top: @Composable () -> Unit = {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SpAiLine(stringResource(if (trial) R.string.sp_pause_trial else R.string.sp_ai), Modifier.weight(1f))
            SpListenMini(actions.onReplay, if (card) Modifier.offset(x = 8.dp) else Modifier)
        }
    }
    // The card is compact like a notification; only its message is enlarged. The page keeps every large size.
    if (card) SpPauseCard(top, head, buttons) else SpUrgent { SpPausePage(top, head, remote, secondsLeft, buttons) }
}

/**
 * Looks like a notification, stays until a button is pressed. The bank app stays visible behind it but cannot be
 * touched. The very first frame already shows the whole card; it only settles down a few dp.
 */
@Composable
private fun SpPauseCard(top: @Composable () -> Unit, head: String, buttons: @Composable ColumnScope.() -> Unit) {
    val drop = remember { Animatable(1f) }
    val motion = spMotionOn()
    LaunchedEffect(Unit) { if (motion) drop.animateTo(0f, tween(220, easing = LinearOutSlowInEasing)) else drop.snapTo(0f) }
    SpBarIcons(dark = false)
    Box(Modifier.fillMaxSize().background(Sp.Ink.copy(alpha = 0.55f)).safeDrawingPadding().padding(8.dp), contentAlignment = Alignment.TopCenter) {
        val shape = RoundedCornerShape(28.dp)
        Column(
            Modifier.spColumnWidth().graphicsLayer { translationY = -24.dp.toPx() * drop.value }.clip(shape).background(Sp.Paper)
                .border(2.dp, Sp.HighAc, shape).verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            top()
            SpUrgent {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    SpH2(stringResource(R.string.sp_pause_card_title), color = Sp.HighFg)
                    Text(head, style = SpType.Body, color = Sp.Ink)
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp), content = buttons)
        }
    }
}

@Composable
private fun SpPausePage(
    top: @Composable () -> Unit,
    head: String,
    remote: Boolean,
    secondsLeft: Int,
    buttons: @Composable ColumnScope.() -> Unit,
) {
    val calmDone = secondsLeft <= 0
    SpScreen(top = top, dock = buttons, gap = 14.dp) {
        SpH1(stringResource(R.string.sp_pause_title), color = Sp.HighFg)
        if (spRoomForArt(800)) SpBlockArt(if (remote) SpIcon.Download else SpIcon.Bank)
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Sp.HighBg).border(2.dp, Color(0xFFF3C9B3), RoundedCornerShape(16.dp))
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            SpTile(SpIcon.Incoming, bg = Sp.HighAc, fg = Color.White, size = 36.dp, iconSize = 20.dp, radius = 10.dp)
            Text(head, style = SpType.BodyStrong, color = Sp.HighFg)
        }
        SpPurpose(stringResource(if (remote) R.string.sp_pause_rule_remote else R.string.sp_pause_rule), SpIcon.ShieldPlain)
        SpPurpose(stringResource(R.string.sp_pause_password), SpIcon.Key)
        // Calm minute: a bar, never a number of seconds (docs/DESIGN-SYSTEM.md: no countdown that scares).
        val calm by animateFloatAsState(1f - secondsLeft / PAUSE_COUNTDOWN_SECONDS.toFloat(), tween(900), label = "calm")
        Column(
            Modifier.semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(stringResource(if (calmDone) R.string.sp_pause_calm_done else R.string.sp_pause_calm), style = SpType.Body, color = Sp.Ink2)
            Box(Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(5.dp)).background(Sp.Line)) {
                Box(Modifier.fillMaxWidth(calm.coerceIn(0f, 1f)).height(10.dp).clip(RoundedCornerShape(5.dp)).background(Sp.Teal))
            }
        }
    }
}

/** The quiet third action: hold 3 s. Press/release go to [HoldToContinue] in the activity (same gesture as spec 022). */
@Composable
private fun SpPauseHold(remote: Boolean, status: HoldToContinue.Status, progress: Float, actions: SafePauseActions) {
    val label = stringResource(if (remote) R.string.sp_pause_hold_remote else R.string.sp_pause_hold)
    val holding = status == HoldToContinue.Status.Holding
    val a11y = stringResource(R.string.sp_pause_hold_a11y)
    val actionLabel = stringResource(R.string.pause_continue_a11y_action)
    val longLabel = stringResource(R.string.pause_continue_long_click_label)
    val shape = RoundedCornerShape(18.dp)
    Box(
        Modifier.fillMaxWidth().heightIn(min = 64.dp).height(IntrinsicSize.Min).clip(shape).background(Color.Transparent).border(2.dp, Sp.Line, shape)
            .pointerInput(Unit) {
                detectTapGestures(onPress = {
                    actions.onHoldPress()
                    tryAwaitRelease()
                    actions.onHoldRelease()
                })
            }
            .semantics(mergeDescendants = true) {
                role = Role.Button
                contentDescription = a11y
                onClick { actions.onHoldTap(); true }
                onLongClick(label = longLabel) { actions.onAccessibleContinue(); true }
                customActions = listOf(CustomAccessibilityAction(actionLabel) { actions.onAccessibleContinue(); true })
            },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.align(Alignment.CenterStart).fillMaxWidth(progress.coerceIn(0f, 1f)).fillMaxHeight().background(Sp.Teal.copy(alpha = 0.12f)))
        Row(Modifier.padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            SpIconView(SpIcon.Hand, Sp.Ink2, 22.dp)
            Text(if (holding) stringResource(R.string.sp_pause_holding) else label, style = SpType.ButtonPlain, color = Sp.Ink, textAlign = TextAlign.Center)
        }
    }
}

// ================================================================= 9 Đã báo / trả lời / lỗi gửi

/** The server took the message; then the wait for an answer. It never says "seen": the server does not tell this phone. */
@Composable
fun SpAlertedScreen(name: String?, waiting: Boolean, onCall: () -> Unit, onHome: () -> Unit) = SpUrgent {
    val say = spSay(R.array.sp_say_alerted)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpAiLine(stringResource(R.string.sp_ai), Modifier.weight(1f)); SpListenMini(say) } },
        dock = {
            SpButton(if (name != null) stringResource(R.string.sp_pause_call_named, name) else stringResource(R.string.sp_pause_call), onCall, icon = SpIcon.Phone)
            SpButton(stringResource(R.string.sp_go_home), onHome, kind = SpKind.Alt)
        },
    ) {
        if (spRoomForArt()) SpSentArt(name?.take(1)?.uppercase()) else SpCenter { SpSeal(SpIcon.Bell, 64.dp) }
        SpH1(if (name != null) stringResource(R.string.sp_alerted_title_named, name) else stringResource(R.string.sp_alerted_title))
        SpCard {
            SpTimelineRow(stringResource(R.string.sp_alerted_sent), done = true, current = false)
            SpTimelineRow(stringResource(if (waiting) R.string.sp_alerted_wait else R.string.sp_alerted_no_reply), done = false, current = waiting)
        }
        SpNotice(stringResource(R.string.sp_alerted_todo), icon = SpIcon.Key)
    }
}

@Composable
private fun SpTimelineRow(text: String, done: Boolean, current: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(
            Modifier.size(32.dp).clip(CircleShape).background(if (done) Sp.LowAc else if (current) Sp.Butter else Sp.Line),
            contentAlignment = Alignment.Center,
        ) {
            if (done) SpIconView(SpIcon.Check, Color.White, 20.dp) else if (current) SpPulseDot(Sp.Teal)
        }
        Text(text, style = if (current) SpType.BodyStrong else SpType.Body, color = if (done || current) Sp.Ink else Sp.Ink2)
    }
}

enum class SpReply { SCAM, CALL, KNOWN }

/** The family member's answer from Zalo/web, as the main line, and one thing to do. */
@Composable
fun SpReplyScreen(name: String?, reply: SpReply, onCall: () -> Unit, onHome: () -> Unit) = SpUrgent {
    val say = spSay(R.array.sp_say_reply)
    val (text, todo, scam) = when (reply) {
        SpReply.SCAM -> Triple(R.string.sp_reply_scam, R.string.sp_reply_todo_scam, true)
        SpReply.CALL -> Triple(R.string.sp_reply_call, R.string.sp_reply_todo_call, false)
        SpReply.KNOWN -> Triple(R.string.sp_reply_known, R.string.sp_reply_todo_known, false)
    }
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpAiLine(stringResource(R.string.sp_ai), Modifier.weight(1f)); SpListenMini(say) } },
        dock = {
            SpButton(if (name != null) stringResource(R.string.sp_pause_call_named, name) else stringResource(R.string.sp_pause_call), onCall, icon = SpIcon.Phone)
            SpButton(stringResource(R.string.sp_go_home), onHome, kind = SpKind.Alt)
        },
    ) {
        SpH2(stringResource(R.string.sp_reply_title))
        if (scam && spRoomForArt()) SpBlockArt(SpIcon.Bank)
        SpCard(color = if (scam) Sp.HighBg else Sp.Paper) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                if (name != null) SpAvatar(name.take(1).uppercase(), size = 64.dp) else SpTile(SpIcon.Users, bg = Sp.Butter, size = 64.dp, iconSize = 34.dp, radius = 32.dp)
                Text(name ?: stringResource(R.string.sp_reply_someone), style = SpType.Title, color = Sp.Ink)
            }
            Text("“${stringResource(text)}”", style = if (spRoomForArt()) SpType.H1 else SpType.H2, color = if (scam) Sp.HighFg else Sp.Teal,
                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Assertive })
        }
        SpNotice(stringResource(todo), icon = if (scam) SpIcon.Warn else SpIcon.Phone, urgent = scam)
    }
}

/** Offline when alerting: it will be sent later; a phone call still works without data. */
@Composable
fun SpErrSendScreen(name: String?, onCall: () -> Unit, onRetry: () -> Unit) {
    val say = spSay(R.array.sp_say_err_send)
    SpScreen(
        top = { Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) { SpAiLine(stringResource(R.string.sp_ai), Modifier.weight(1f)); SpListenMini(say) } },
        dock = {
            SpButton(if (name != null) stringResource(R.string.sp_pause_call_named, name) else stringResource(R.string.sp_pause_call), onCall, icon = SpIcon.Phone)
            SpButton(stringResource(R.string.sp_err_send_retry), onRetry, kind = SpKind.Alt, icon = SpIcon.Refresh)
        },
    ) {
        SpCenter { SpErrorArt(SpIcon.WifiOff) }
        SpH1(stringResource(R.string.sp_err_send_title))
        SpHowTo(listOf(stringResource(R.string.sp_err_send_offline), stringResource(R.string.sp_err_send_auto), stringResource(R.string.sp_err_send_call)))
    }
}

// ================================================================= 10 Kiểm tra

@Composable
fun SpCheckScreen(
    text: String,
    error: String?,
    checking: Boolean,
    canScan: Boolean,
    onTextChange: (String) -> Unit,
    onPaste: () -> Unit,
    onScan: () -> Unit,
    onCheck: () -> Unit,
    onBack: () -> Unit,
) {
    val say = spSay(R.array.sp_say_check)
    SpScreen(
        top = { SpNavBar(stringResource(R.string.sp_check_brand), onBack, stringResource(R.string.sp_back), say) },
        dock = { SpButton(stringResource(if (checking) R.string.sp_loading else R.string.sp_check_go), onCheck, icon = SpIcon.Search, enabled = !checking) },
        gap = 14.dp,
    ) {
        Text(stringResource(R.string.sp_check_label), style = SpType.Title)
        OutlinedTextField(
            value = text, onValueChange = onTextChange,
            modifier = Modifier.fillMaxWidth().heightIn(min = 72.dp),
            textStyle = SpType.Body.copy(color = Sp.Ink), singleLine = false, maxLines = 3,
            placeholder = { Text(stringResource(R.string.sp_check_hint), style = SpType.Body, color = Sp.Ink2) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
            shape = RoundedCornerShape(18.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = Sp.Teal, unfocusedBorderColor = Sp.Line, focusedContainerColor = Sp.Paper, unfocusedContainerColor = Sp.Paper,
            ),
            isError = error != null,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            SpButton(stringResource(R.string.sp_check_paste), onPaste, Modifier.weight(1f), kind = SpKind.Alt, icon = SpIcon.Paste)
            if (canScan) SpButton(stringResource(R.string.sp_check_qr), onScan, Modifier.weight(1f), kind = SpKind.Alt, icon = SpIcon.Scan)
        }
        if (error != null) SpNotice(error, urgent = true)
        SpNote(stringResource(R.string.sp_check_note), SpIcon.Info)
    }
}

enum class SpVerdict { DANGER, WARN, SAFE, UNKNOWN }

/** E10 result: one coloured verdict (icon + words, never colour alone), what was checked, the reasons, one thing to do. */
@Composable
fun SpResultScreen(
    verdict: SpVerdict,
    title: String,
    advice: String,
    subject: String?,
    reasons: List<String>,
    sources: List<String>,
    message: String?,
    disclaimer: String,
    onCall: () -> Unit,
    onDone: () -> Unit,
    onListen: () -> Unit,
    onPreview: (() -> Unit)? = null,
) {
    val (bg, fg, ac, icon) = when (verdict) {
        SpVerdict.DANGER -> Quad(Sp.HighBg, Sp.HighFg, Sp.HighAc, SpIcon.Warn)
        SpVerdict.WARN -> Quad(Sp.MidBg, Sp.MidFg, Sp.MidAc, SpIcon.Warn)
        SpVerdict.SAFE -> Quad(Sp.LowBg, Sp.LowFg, Sp.LowAc, SpIcon.CheckShield)
        SpVerdict.UNKNOWN -> Quad(Sp.Paper, Sp.Ink, Sp.Teal, SpIcon.Info)
    }
    SpScreen(
        top = { SpNavBar(stringResource(R.string.sp_result_title), onDone, stringResource(R.string.sp_back), onListen) },
        dock = {
            SpButton(stringResource(R.string.sp_home_call), onCall, icon = SpIcon.Phone)
            SpButton(stringResource(R.string.sp_done), onDone, kind = SpKind.Alt)
        },
        gap = 14.dp,
    ) {
        SpAiLine(stringResource(R.string.sp_ai))
        val shape = RoundedCornerShape(24.dp)
        Column(
            Modifier.fillMaxWidth().clip(shape).background(bg).border(2.dp, ac.copy(alpha = 0.45f), shape).padding(16.dp)
                .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                SpTile(icon, bg = ac, fg = Color.White, size = 52.dp, iconSize = 30.dp, radius = 16.dp)
                Column(Modifier.weight(1f)) {
                    Text(title, style = SpType.H2, color = fg)
                    Text(advice, style = SpType.BodyStrong, color = fg)
                }
            }
        }
        if (subject != null) SpPurpose("${stringResource(R.string.sp_result_you)}: $subject", SpIcon.Search)
        if (reasons.isNotEmpty()) {
            SpCard {
                reasons.forEachIndexed { i, r ->
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(Modifier.size(24.dp).clip(CircleShape).background(Sp.Butter), contentAlignment = Alignment.Center) {
                            SpFixedText { Text("${i + 1}", style = SpType.Label.copy(fontSize = SpType.Label.fontSize * 0.875f), color = Sp.Ink) }
                        }
                        Text(r, style = SpType.Body, color = Sp.Ink, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
        if (onPreview != null) SpButton(stringResource(R.string.guard_preview), onPreview, kind = SpKind.Alt, icon = SpIcon.Search)
        if (sources.isNotEmpty()) SpNote("${stringResource(R.string.sp_result_sources)}: ${sources.joinToString(", ")}", SpIcon.Info)
        if (message != null) SpNotice(message, icon = SpIcon.Phone)
        SpBody(disclaimer)
    }
}

private data class Quad(val a: Color, val b: Color, val c: Color, val d: SpIcon)
