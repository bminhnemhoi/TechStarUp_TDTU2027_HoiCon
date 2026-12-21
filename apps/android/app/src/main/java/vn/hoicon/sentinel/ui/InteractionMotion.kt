package vn.hoicon.sentinel.ui

import android.animation.ValueAnimator
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import vn.hoicon.sentinel.ui.theme.HoiConTheme
import vn.hoicon.sentinel.ui.theme.HoiConTokens

internal fun slideDirection(previous: Int, current: Int, enabled: Boolean): Int =
    if (enabled) current.compareTo(previous) else 0

/** Animate only the incoming screen. Old buttons, speech and back handlers leave immediately. */
@Composable
internal fun MotionScreen(depth: Int, enabled: Boolean = true, content: @Composable () -> Unit): Unit {
    HoiConTheme {
        Box(Modifier.fillMaxSize().screenMotion(depth, enabled)) { content() }
    }
}

@Composable
internal fun Modifier.screenMotion(
    depth: Int,
    enabled: Boolean = true,
    strategy: CompositingStrategy = CompositingStrategy.Auto,
): Modifier {
    var previous by remember { mutableIntStateOf(depth) }
    val direction = remember(depth, enabled) {
        slideDirection(previous, depth, enabled && ValueAnimator.areAnimatorsEnabled())
    }
    SideEffect { previous = depth }
    if (direction == 0) return this
    val progress = remember(depth) { Animatable(0f) }
    LaunchedEffect(progress) {
        progress.animateTo(1f, tween(HoiConTokens.Motion.MediumMs, easing = EaseOut))
    }
    return graphicsLayer {
        val remaining = 1f - progress.value
        compositingStrategy = strategy
        translationX = direction * HoiConTokens.Size.SpaceXlDp.dp.toPx() * remaining
        alpha = 1f - 0.6f * remaining
    }
}

@Composable
internal fun rememberPressSource(): MutableInteractionSource = remember { MutableInteractionSource() }

/** Keep the full touch target and Material ripple. A cancelled press releases just like a completed one. */
@Composable
internal fun Modifier.pressMotion(source: MutableInteractionSource): Modifier {
    if (!ValueAnimator.areAnimatorsEnabled()) return this
    val pressed by source.collectIsPressedAsState()
    val factor by animateFloatAsState(
        targetValue = if (pressed) 0.975f else 1f,
        animationSpec = tween(HoiConTokens.Motion.ShortMs, easing = EaseOut),
        label = "Button press",
    )
    return drawWithContent {
        scale(factor) { this@drawWithContent.drawContent() }
    }
}
