package vn.hoicon.sentinel.ui.sp

import androidx.compose.ui.unit.Density
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** System setting "remove animations" (and the battery saver that sets it): every loop below stops. */
@Composable
fun spMotionOn(): Boolean {
    val context = androidx.compose.ui.platform.LocalContext.current
    return remember {
        android.provider.Settings.Global.getFloat(context.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f
    }
}

private val LocalSpUrgent = androidx.compose.runtime.staticCompositionLocalOf { false }

/** Screens of a suspicious call: read in a hurry, so text is 20sp and more, main buttons 24sp and 64dp (rule 15). */
@Composable
fun SpUrgent(content: @Composable () -> Unit) {
    if (LocalSpUrgent.current) return content()
    val density = LocalDensity.current
    // Already enlarged by the person: no second enlargement, or the warning itself is pushed off the page.
    val scale = maxOf(density.fontScale, minOf(density.fontScale * 1.25f, 1.6f))
    CompositionLocalProvider(LocalSpUrgent provides true, LocalDensity provides Density(density.density, scale), content = content)
}

/** The prototype's soft two-layer shadow (warm brown, never grey). */
fun Modifier.spShadow(shape: Shape, elevation: Dp = 10.dp): Modifier =
    shadow(elevation, shape, clip = false, ambientColor = Sp.Shadow.copy(alpha = 0.18f), spotColor = Sp.Shadow.copy(alpha = 0.30f))

/** Clock and navigation icons: [dark] on the light pages, light on dark ones. */
@Composable
internal fun SpBarIcons(dark: Boolean) {
    val view = androidx.compose.ui.platform.LocalView.current
    if (!view.isInEditMode) androidx.compose.runtime.SideEffect {
        (view.context as? android.app.Activity)?.window?.let { window ->
            androidx.core.view.WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = dark
                isAppearanceLightNavigationBars = dark
            }
        }
    }
}

/**
 * One screen of the app: peach gradient, content column (scrolls only when it does not fit, e.g. at 200% text)
 * and a dock pinned at the bottom, at most 55% of the height (docs/DESIGN-SYSTEM.md, UX-1).
 */
@Composable
fun SpScreen(
    modifier: Modifier = Modifier,
    background: Brush = Brush.verticalGradient(listOf(Sp.Bg, Sp.Bg2)),
    top: (@Composable () -> Unit)? = null,
    dock: (@Composable ColumnScope.() -> Unit)? = null,
    gap: Dp = 16.dp,
    darkBars: Boolean = false,
    content: @Composable ColumnScope.() -> Unit,
) {
    val height = LocalConfiguration.current.screenHeightDp
    // Short phones (about 640 dp, e.g. 1080x1920 at 480 dpi): tighter spacing, never smaller text.
    val compact = height < 720
    val maxDock = (height * 0.55f).dp
    SpBarIcons(dark = !darkBars)
    val scroll = rememberScrollState()
    Column(modifier.fillMaxSize().background(background).safeDrawingPadding()) {
        if (top != null) Box(Modifier.padding(start = 20.dp, end = 12.dp)) { top() } // the round buttons bring 8dp of touch area on every side
        Box(Modifier.weight(1f).fillMaxWidth()) {
            Column(
                Modifier.fillMaxSize().verticalScroll(scroll)
                    .padding(start = 20.dp, end = 20.dp, top = if (top != null) (if (compact) 0.dp else 4.dp) else 8.dp, bottom = 12.dp),
                verticalArrangement = Arrangement.spacedBy(if (compact) gap * 0.6f else gap),
                content = content,
            )
            // More below: a soft fade into the dock instead of a hard cut, so it reads as "keep scrolling".
            if (scroll.canScrollForward) {
                Box(
                    Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(36.dp)
                        .background(Brush.verticalGradient(listOf(Color.Transparent, if (darkBars) Color(0xCC0A2420) else Sp.Bg2.copy(alpha = 0.95f)))),
                )
            }
        }
        if (dock != null) {
            Column(
                Modifier.fillMaxWidth().heightIn(max = maxDock).verticalScroll(rememberScrollState())
                    .padding(start = 20.dp, end = 20.dp, top = if (compact) 8.dp else 12.dp, bottom = if (compact) 14.dp else 22.dp),
                verticalArrangement = Arrangement.spacedBy(if (compact) 8.dp else 10.dp),
                content = dock,
            )
        }
    }
}

@Composable
fun SpH1(text: String, modifier: Modifier = Modifier, color: Color = Sp.Ink) =
    Text(text, style = SpType.H1, color = color, modifier = modifier.semantics { heading() })

@Composable
fun SpH2(text: String, modifier: Modifier = Modifier, color: Color = Sp.Ink) =
    Text(text, style = SpType.H2, color = color, modifier = modifier.semantics { heading() })

@Composable
fun SpBody(text: String, modifier: Modifier = Modifier, color: Color = Sp.Ink2, style: TextStyle = SpType.Body) =
    Text(text, style = style, color = color, modifier = modifier)

/** "Đây là trợ lý AI SafePause." with the logo (rule 6). */
@Composable
fun SpAiLine(text: String, modifier: Modifier = Modifier) {
    Row(modifier.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        SpIconView(SpIcon.Mark, Sp.Teal, 22.dp)
        Text(text, style = if (LocalSpUrgent.current) SpType.Ai.copy(fontSize = SpType.Ai.fontSize * 0.85f) else SpType.Ai) // one line beside "Nghe"
    }
}

// ---------------------------------------------------------------- top bars

@Composable
fun SpBrandBar(onListen: (() -> Unit)?, listening: Boolean = false, onSettings: (() -> Unit)? = null, settingsLabel: String = "") {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(0.dp)) {
        Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SpIconView(SpIcon.Mark, Sp.Teal, 28.dp)
            // The name is a mark, not text to read: it grows with the text size only as far as it stays on one line.
            val size = with(LocalDensity.current) { minOf(SpType.Title.fontSize.toDp(), 28.dp).toSp() }
            Text("SafePause", style = SpType.Title.copy(fontSize = size), color = Sp.Ink, maxLines = 1, softWrap = false)
        }
        if (onListen != null) SpListenMini(onListen, listening = listening)
        if (onSettings != null) SpRoundButton(SpIcon.Gear, settingsLabel, onSettings)
    }
}

@Composable
fun SpNavBar(title: String, onBack: (() -> Unit)?, backLabel: String, onListen: (() -> Unit)? = null, listening: Boolean = false) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        if (onBack != null) SpRoundButton(SpIcon.Back, backLabel, onBack, Modifier.offset(x = (-8).dp))
        SpH2(title, Modifier.weight(1f))
        if (onListen != null) SpListenMini(onListen, listening = listening)
    }
}

/** Round control on paper (back, settings): drawn at 48dp, touched at 64dp (rule 15). */
@Composable
fun SpRoundButton(icon: SpIcon, label: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Box(
        modifier.size(64.dp).clip(CircleShape)
            .clickable(role = Role.Button, onClickLabel = label, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { SpDisc(Sp.Paper) { SpIconView(icon, Sp.Teal, 24.dp) } }
}

@Composable
private fun SpDisc(color: Color, content: @Composable () -> Unit) =
    Box(Modifier.size(48.dp).spShadow(CircleShape, 6.dp).clip(CircleShape).background(color), contentAlignment = Alignment.Center) { content() }

/** "Nghe": pill with the speaker; teal while the screen is being read. */
@Composable
fun SpListenPill(onClick: () -> Unit, listening: Boolean = false, label: String = "Nghe") {
    val bg = if (listening) Sp.Teal else Sp.Paper
    Row(
        Modifier.padding(end = 8.dp).clip(RoundedCornerShape(50)).clickable(role = Role.Button, onClick = onClick)
            .semantics { stateDescription = if (listening) "Đang đọc" else "" }.padding(vertical = 8.dp)
            .heightIn(min = 48.dp).spShadow(RoundedCornerShape(50), 6.dp).clip(RoundedCornerShape(50)).background(bg)
            .padding(start = 12.dp, end = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        SpSpeaker(listening, if (listening) Sp.Butter else Sp.Teal, 22.dp)
        Text(label, style = SpType.ButtonPlain, color = if (listening) Color.White else Sp.Ink)
    }
}

@Composable
fun SpListenMini(onClick: () -> Unit, modifier: Modifier = Modifier, listening: Boolean = false, label: String = "Nghe đọc màn này") {
    Box(
        modifier.size(64.dp).clip(CircleShape)
            .clickable(role = Role.Button, onClickLabel = label, onClick = onClick)
            .semantics { contentDescription = label; stateDescription = if (listening) "Đang đọc" else "" },
        contentAlignment = Alignment.Center,
    ) { SpDisc(if (listening) Sp.Teal else Sp.Paper) { SpSpeaker(listening, if (listening) Sp.Butter else Sp.Teal, 24.dp) } }
}

@Composable
private fun SpSpeaker(listening: Boolean, tint: Color, size: Dp) {
    val scale = if (listening && spMotionOn()) {
        val t = rememberInfiniteTransition(label = "talk")
        t.animateFloat(0.88f, 1.08f, infiniteRepeatable(tween(600), RepeatMode.Reverse), label = "talkScale").value
    } else 1f
    SpIconView(SpIcon.Speaker, tint, size, Modifier.scale(scale))
}

// ---------------------------------------------------------------- buttons

enum class SpKind { Main, Alt, Plain, Warn, Danger }

/**
 * Buttons of the prototype. Main = teal with a 4dp darker edge that the face presses into (the "3D" feel); Alt =
 * paper with a teal ring. 52dp minimum touch height; 64dp and a 24sp label inside [SpUrgent].
 */
@Composable
fun SpButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    kind: SpKind = SpKind.Main,
    icon: SpIcon? = null,
    enabled: Boolean = true,
) {
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val shape = RoundedCornerShape(18.dp)
    val edgeDp = when (kind) { SpKind.Main, SpKind.Warn -> 4.dp; SpKind.Alt, SpKind.Danger -> 3.dp; SpKind.Plain -> 0.dp }
    val sink by animateFloatAsState(if (pressed && enabled) 1f else 0f, tween(120), label = "sink")
    val (face, fg, edge) = when {
        !enabled -> Triple(Brush.linearGradient(listOf(Color(0xFFF3E6DD), Color(0xFFF3E6DD))), Color(0xFF6E5A52), Color.Transparent)
        kind == SpKind.Main -> Triple(Brush.verticalGradient(listOf(Sp.TealTop, Sp.Teal)), Color.White, Sp.TealEdge)
        kind == SpKind.Warn -> Triple(Brush.verticalGradient(listOf(Sp.MidFg, Sp.MidFg)), Color.White, Color(0xFF4E2F00))
        kind == SpKind.Alt -> Triple(Brush.verticalGradient(listOf(Sp.Paper, Sp.Paper)), Sp.Teal, Sp.Teal.copy(alpha = 0.2f))
        kind == SpKind.Danger -> Triple(Brush.verticalGradient(listOf(Sp.Paper, Sp.Paper)), Sp.HighFg, Sp.HighAc.copy(alpha = 0.25f))
        else -> Triple(Brush.verticalGradient(listOf(Color.Transparent, Color.Transparent)), Sp.Ink, Color.Transparent)
    }
    val urgent = LocalSpUrgent.current
    val style = when {
        kind == SpKind.Plain || (kind == SpKind.Warn && !urgent) -> SpType.ButtonPlain.copy(fontWeight = SpType.Button.fontWeight)
        urgent -> SpType.Button.copy(fontSize = SpType.Button.fontSize * (24f / 1.25f / 18f)) // 24sp once [SpUrgent] has enlarged it
        else -> SpType.Button
    }
    val density = LocalDensity.current
    androidx.compose.foundation.layout.BoxWithConstraints(modifier.fillMaxWidth().padding(bottom = edgeDp)) {
        // Half-width buttons on a 360 dp phone: drop the icon so the words never break mid-syllable.
        val showIcon = icon != null && maxWidth >= 200.dp
        if (edgeDp > 0.dp && enabled) {
            Box(Modifier.matchParentSize().offset(y = edgeDp).clip(shape).background(edge))
        }
        Row(
            Modifier.fillMaxWidth().heightIn(min = 64.dp)
                .graphicsLayer { translationY = with(density) { (edgeDp - 1.dp).toPx() } * sink }
                .clip(shape).background(face)
                .then(
                    when (kind) {
                        SpKind.Alt -> Modifier.border(2.dp, if (enabled) Sp.Teal else Color.Transparent, shape)
                        SpKind.Danger -> Modifier.border(2.dp, Sp.HighAc, shape)
                        else -> Modifier
                    },
                )
                .clickable(interactionSource = press, indication = null, enabled = enabled, role = Role.Button, onClick = onClick)
                .padding(horizontal = if (maxWidth < 200.dp) 10.dp else 20.dp, vertical = if (urgent) 12.dp else 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(if (urgent) 12.dp else 8.dp, Alignment.CenterHorizontally),
        ) {
            if (showIcon && icon != null) {
                val ring = when { !enabled -> Color(0xFFE8D6CB); kind == SpKind.Main || kind == SpKind.Warn -> Color.White.copy(alpha = 0.18f); kind == SpKind.Danger -> Sp.HighBg; else -> Sp.TealTint }
                Box(Modifier.size(if (urgent) 36.dp else 28.dp).clip(CircleShape).background(ring), contentAlignment = Alignment.Center) {
                    SpIconView(icon, fg, if (urgent) 22.dp else 18.dp)
                }
            }
            Text(text, style = style, color = fg, textAlign = TextAlign.Center)
        }
    }
}

// ---------------------------------------------------------------- surfaces

@Composable
fun SpCard(modifier: Modifier = Modifier, padding: Dp = 16.dp, color: Color = Sp.Paper, content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(22.dp)
    Column(
        modifier.fillMaxWidth().spShadow(shape).clip(shape).background(color).padding(padding),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        content = content,
    )
}

@Composable
fun SpTile(icon: SpIcon, modifier: Modifier = Modifier, bg: Color = Sp.TealTint, fg: Color = Sp.Teal, size: Dp = 44.dp, iconSize: Dp = 24.dp, radius: Dp = 14.dp) {
    Box(modifier.size(size).clip(RoundedCornerShape(radius)).background(bg), contentAlignment = Alignment.Center) {
        SpIconView(icon, fg, iconSize)
    }
}

/** Teal brand block with a butter glow in the corner and a dot pattern (home status, done, welcome). */
@Composable
fun SpStage(modifier: Modifier = Modifier, warn: Boolean = false, padding: Dp = 16.dp, content: @Composable ColumnScope.() -> Unit) {
    val base = if (warn) Sp.MidFg else Sp.Teal
    val shape = RoundedCornerShape(26.dp)
    Column(
        modifier.fillMaxWidth().clip(shape).background(base).drawBehind {
            val glow = if (warn) Color.White.copy(alpha = 0.12f) else Sp.Butter.copy(alpha = 0.33f)
            drawRect(Brush.radialGradient(listOf(glow, Color.Transparent), center = Offset(size.width * 0.85f, size.height * 0.08f), radius = size.width * 0.5f))
            if (!warn) drawRect(Brush.radialGradient(listOf(Sp.TealDeco, Color.Transparent), center = Offset(0f, size.height), radius = size.width * 0.75f))
            // dot grid, fading out from the bottom-right corner
            val step = 12.dp.toPx()
            val r = 1.6.dp.toPx()
            val cx = size.width + 30.dp.toPx() - 85.dp.toPx()
            val cy = size.height + 30.dp.toPx() - 85.dp.toPx()
            val reach = 85.dp.toPx()
            var x = size.width - 170.dp.toPx()
            while (x < size.width) {
                var y = size.height - 170.dp.toPx()
                while (y < size.height) {
                    val d = kotlin.math.hypot(x - cx, y - cy) / reach
                    val a = (1f - ((d - 0.3f) / 0.4f)).coerceIn(0f, 1f) * 0.15f
                    if (a > 0f) drawCircle(Color.White.copy(alpha = a), r, Offset(x, y))
                    y += step
                }
                x += step
            }
        }.padding(padding),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        content = content,
    )
}

/** Logo in a soft ring that "breathes" (app is running). Static when animations are off. */
@Composable
fun SpShieldLive(icon: SpIcon = SpIcon.Mark, tint: Color = Sp.Butter, ring: Color = Sp.Butter.copy(alpha = 0.4f), breathe: Boolean = true) {
    val on = breathe && spMotionOn()
    val t = rememberInfiniteTransition(label = "breathe")
    val k by t.animateFloat(0f, 1f, infiniteRepeatable(tween(1600, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "k")
    val phase = if (on) k else 1f
    Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) {
        Box(
            Modifier.size(56.dp).graphicsLayer { scaleX = 0.94f + 0.12f * phase; scaleY = scaleX; alpha = 0.5f + 0.5f * phase }
                .border(2.dp, ring, CircleShape),
        )
        Box(Modifier.size(48.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.12f)), contentAlignment = Alignment.Center) {
            SpIconView(icon, tint, 28.dp)
        }
    }
}

/** Five short bars: one per permission. */
@Composable
fun SpPills(on: Int, total: Int = 5, onColor: Color = Sp.Butter) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        repeat(total) { i ->
            Box(Modifier.weight(1f).height(8.dp).clip(RoundedCornerShape(4.dp)).background(if (i < on) onColor else Color.White.copy(alpha = 0.2f)))
        }
    }
}

/** "▬ ▬ ▬ ▬  1/4": onboarding progress. */
@Composable
fun SpSteps(current: Int, total: Int, modifier: Modifier = Modifier) {
    Row(
        modifier.semantics(mergeDescendants = true) { contentDescription = "Bước $current trên $total" },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        // The bars give way to the count when the text is enlarged, so "2/4" never breaks into three lines.
        Row(Modifier.weight(1f, fill = false), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            repeat(total) { i -> Box(Modifier.weight(1f, fill = false).widthIn(max = 30.dp).fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)).background(if (i < current) Sp.Teal else Color(0xFFEBD3C5))) }
        }
        Text("$current/$total", style = SpType.Label, color = Sp.Ink2, maxLines = 1, softWrap = false)
    }
}

@Composable
fun SpNote(text: String, icon: SpIcon = SpIcon.Info, modifier: Modifier = Modifier, tint: Color = Sp.Teal) {
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        SpIconView(icon, tint, 20.dp, Modifier.padding(top = 2.dp))
        Text(text, style = SpType.Body.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Medium), color = Sp.Ink2)
    }
}

/**
 * Text that belongs to a drawing of a fixed size (a number in a circle, a picture of an Android dialog) keeps that size when the
 * person enlarges the text; the same words are always on the screen, or in its description, as normal text.
 */
@Composable
fun SpFixedText(content: @Composable () -> Unit) {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, minOf(density.fontScale, 1f)), content = content)
}

/** Numbered steps (1, 2, 3 in teal circles). */
@Composable
fun SpHowTo(items: List<String>, modifier: Modifier = Modifier) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items.forEachIndexed { i, s ->
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(24.dp).clip(CircleShape).background(Sp.Teal), contentAlignment = Alignment.Center) {
                    SpFixedText { Text("${i + 1}", style = SpType.Label.copy(fontSize = SpType.Label.fontSize * 0.875f), color = Color.White) }
                }
                Text(s, style = SpType.Body, color = Sp.Ink2)
            }
        }
    }
}

/** Teal-tint panel: "Dùng để …" purpose of a permission or a fact. */
@Composable
fun SpPurpose(text: String, icon: SpIcon = SpIcon.Info, modifier: Modifier = Modifier) {
    Row(
        modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Sp.TealTint).padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        SpIconView(icon, Sp.Teal, 20.dp, Modifier.padding(top = 2.dp))
        Text(text, style = SpType.Body, color = Sp.Ink2)
    }
}

/** Amber / red notice: what happened, in words + an icon (never colour alone). */
@Composable
fun SpNotice(text: String, modifier: Modifier = Modifier, urgent: Boolean = false, title: String? = null, icon: SpIcon = SpIcon.Warn) {
    val bg = if (urgent) Sp.HighBg else Sp.MidBg
    val fg = if (urgent) Sp.HighFg else Sp.MidFg
    val ring = if (urgent) Color(0xFFF3C9B3) else Color(0xFFF2D9A6)
    val shape = RoundedCornerShape(18.dp)
    Row(
        modifier.fillMaxWidth().clip(shape).background(bg).border(2.dp, ring, shape).padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SpTile(icon, bg = if (urgent) Sp.HighAc else Sp.MidAc, fg = Color.White, size = 40.dp, iconSize = 22.dp, radius = 12.dp)
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            if (title != null) Text(title, style = SpType.BodyStrong, color = fg)
            Text(text, style = if (title == null) SpType.BodyStrong else SpType.Body, color = fg)
        }
    }
}

/** Settings row: tile, label, its value ([side] = on the same line, right), chevron (or a trailing control). */
@Composable
fun SpListRow(icon: SpIcon, title: String, value: String?, onClick: (() -> Unit)?, side: Boolean = false, trailing: (@Composable RowScope.() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().heightIn(min = 52.dp)
            .then(if (onClick != null) Modifier.clickable(role = Role.Button, onClick = onClick) else Modifier)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        SpTile(icon, size = 36.dp, iconSize = 20.dp, radius = 12.dp)
        val beside = side && LocalDensity.current.fontScale <= 1.3f // larger text: the value goes under the label again
        Column(Modifier.weight(1f)) {
            Text(title, style = SpType.BodyStrong.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Bold), color = Sp.Ink)
            if (value != null && !beside) Text(value, style = SpType.Body, color = Sp.Ink2)
        }
        if (value != null && beside) Text(value, style = SpType.Body, color = Sp.Ink2, textAlign = TextAlign.End)
        if (trailing != null) trailing() else if (onClick != null) SpIconView(SpIcon.Chev, Sp.Ink2, 22.dp)
    }
}

/** A group of [SpListRow]s on one paper card with hairlines between rows. */
@Composable
fun SpListCard(content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(22.dp)
    Column(Modifier.fillMaxWidth().spShadow(shape).clip(shape).background(Sp.Paper), content = content)
}

@Composable
fun SpDivider() = Box(Modifier.fillMaxWidth().padding(start = 60.dp).height(1.dp).background(Sp.Line))

/** On/off switch drawn like the prototype (teal when on). 64dp wide touch target via the row. */
@Composable
fun SpSwitch(on: Boolean, label: String, onToggle: () -> Unit) {
    val x by animateFloatAsState(if (on) 1f else 0f, tween(180), label = "knob")
    Box(
        Modifier.width(64.dp).height(48.dp).clickable(role = Role.Switch, onClick = onToggle)
            .semantics { contentDescription = label; stateDescription = if (on) "Đang bật" else "Đang tắt" },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.width(56.dp).height(32.dp).clip(RoundedCornerShape(16.dp)).background(if (on) Sp.Teal else Color(0xFFD9C8BC))) {
            Box(Modifier.padding(4.dp).offset(x = 24.dp * x).size(24.dp).clip(CircleShape).background(Color.White))
        }
    }
}

/** Initial in a butter circle (the app never reads contacts, so there is no photo). */
@Composable
fun SpAvatar(initial: String, modifier: Modifier = Modifier, size: Dp = 48.dp, waiting: Boolean = false, badge: String? = null) {
    Box(modifier.size(size)) {
        Box(
            Modifier.size(size).clip(CircleShape).background(if (waiting) Color(0xFFEFE3DB) else Sp.Butter).border(3.dp, Color.White, CircleShape),
            contentAlignment = Alignment.Center,
        ) { Text(initial, style = SpType.H2.copy(fontSize = SpType.H2.fontSize * (size.value / 48f)), color = if (waiting) Sp.Ink2 else Sp.Teal) }
        if (badge != null) {
            Box(
                Modifier.align(Alignment.BottomEnd).offset(x = 4.dp, y = 4.dp).clip(RoundedCornerShape(50)).background(Sp.Teal)
                    .border(2.dp, Color.White, RoundedCornerShape(50)).padding(horizontal = 6.dp),
            ) { Text(badge, style = SpType.Label.copy(fontSize = SpType.Label.fontSize * 0.8f), color = Color.White) }
        }
    }
}

/** Radio-like option card (alert level, relationship). */
@Composable
fun SpOption(title: String, body: String?, selected: Boolean, onClick: () -> Unit, badge: String? = null) {
    val shape = RoundedCornerShape(18.dp)
    Row(
        Modifier.fillMaxWidth().heightIn(min = 52.dp).clip(shape).background(if (selected) Sp.TealTint else Sp.Paper)
            .border(if (selected) 3.dp else 2.dp, if (selected) Sp.Teal else Sp.Line, shape)
            .clickable(role = Role.RadioButton, onClick = onClick)
            .semantics { stateDescription = if (selected) "Đã chọn" else "Chưa chọn" }
            .padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            Modifier.size(24.dp).clip(CircleShape).background(Color.White)
                .border(if (selected) 8.dp else 3.dp, if (selected) Sp.Teal else Color(0xFFBFA89B), CircleShape),
        )
        Column {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(title, style = SpType.BodyStrong.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Bold), color = Sp.Ink, modifier = Modifier.weight(1f, fill = false))
                if (badge != null) {
                    Text(badge, style = SpType.BodyStrong.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Bold), color = Sp.Ink,
                        modifier = Modifier.clip(RoundedCornerShape(8.dp)).background(Sp.Butter).padding(horizontal = 8.dp, vertical = 2.dp))
                }
            }
            if (body != null) Text(body, style = SpType.Body.copy(lineHeight = SpType.Body.fontSize * 1.3f), color = Sp.Ink2)
        }
    }
}

/** Butter seal that stamps in (scale 1.7 → 1, rotate -12° → 0). */
@Composable
fun SpSeal(icon: SpIcon = SpIcon.Check, size: Dp = 64.dp) {
    val on = spMotionOn()
    val k = remember { androidx.compose.animation.core.Animatable(if (on) 0f else 1f) }
    androidx.compose.runtime.LaunchedEffect(Unit) {
        if (on) k.animateTo(1f, androidx.compose.animation.core.spring(dampingRatio = 0.45f, stiffness = 400f))
    }
    Box(
        Modifier.size(size).graphicsLayer {
            val v = k.value
            scaleX = 1.7f - 0.7f * v; scaleY = scaleX; rotationZ = -12f * (1f - v); alpha = v.coerceIn(0f, 1f)
        }.shadow(8.dp, CircleShape).clip(CircleShape).background(Sp.Butter),
        contentAlignment = Alignment.Center,
    ) { SpIconView(icon, Sp.Teal, size * 0.6f) }
}

/** Small helper: a centred box filling the width. */
@Composable
fun SpCenter(modifier: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) =
    Box(modifier.fillMaxWidth(), contentAlignment = Alignment.Center, content = content)

/** Width cap so a tablet or landscape phone keeps a readable column. */
fun Modifier.spColumnWidth(): Modifier = widthIn(max = 560.dp)
