package vn.hoicon.sentinel.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import vn.hoicon.sentinel.ui.theme.HoiConTokens

internal val EaseOut = CubicBezierEasing(0.23f, 1f, 0.32f, 1f)

internal enum class LaunchPart(private val delayMs: Int) {
    HEADER(0), BADGE(50), LOOKUP(90), ASK(120);

    val endMs: Int get() = delayMs + HoiConTokens.Motion.MediumMs

    fun progress(elapsedMs: Float): Float =
        EaseOut.transform(((elapsedMs - delayMs) / HoiConTokens.Motion.MediumMs).coerceIn(0f, 1f))
}

/** One clock for the first frame of this activity. Leaving home or receiving an alert ends it for good. */
@Composable
internal fun rememberLaunchMotion(enabled: Boolean): State<Float>? {
    var finished by remember { mutableStateOf(!enabled) }
    if (finished) return null
    val clock = remember { Animatable(0f) }
    LaunchedEffect(enabled) {
        if (enabled) {
            val duration = LaunchPart.ASK.endMs
            clock.animateTo(duration.toFloat(), tween(duration, easing = LinearEasing))
        }
        finished = true
    }
    return if (enabled) clock.asState() else null
}

/** Read time only during drawing, keeping layout and button actions available throughout. */
internal fun Modifier.arrive(clock: State<Float>?, part: LaunchPart): Modifier =
    if (clock == null) this else graphicsLayer {
        val progress = part.progress(clock.value)
        alpha = 0.35f + 0.65f * progress
        translationY = HoiConTokens.Size.SpaceSmDp.dp.toPx() * (1f - progress)
    }
