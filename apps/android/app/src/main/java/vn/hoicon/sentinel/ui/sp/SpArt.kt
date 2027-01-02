package vn.hoicon.sentinel.ui.sp

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.hoicon.sentinel.ui.theme.BeVietnamPro
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

// Shapes of the logo (64 × 64 box): the two halves of the shield that close on each other.
private const val SHIELD_L = "M9 14A6 6 0 0 1 15 8H24.5A3.5 3.5 0 0 1 28 11.5V54.5A3 3 0 0 1 23.6 57.1C15 52.6 9 43.2 9 31Z"
private const val SHIELD_R = "M55 14A6 6 0 0 0 49 8H39.5A3.5 3.5 0 0 0 36 11.5V54.5A3 3 0 0 0 40.4 57.1C49 52.6 55 43.2 55 31Z"
private const val HEART = "M0 10s-11-6.4-11-14.2a6 6 0 0 1 11-3.1 6 6 0 0 1 11 3.1C11 3.6 0 10 0 10Z"

private fun path(d: String): Path = PathParser().parsePathString(d).toPath()

/**
 * Welcome art (prototype "hello"): the app icon in the middle sends out soft rings; four things the app watches (a
 * stranger's call, the bank, the OTP lock, the family) orbit around it on a tilted ellipse: behind the icon they are
 * smaller and fainter. One teal tone. Static when animations are off.
 */
@Composable
fun SpHelloArt(modifier: Modifier = Modifier, description: String) {
    val motion = spMotionOn()
    val loop = rememberInfiniteTransition(label = "hello")
    val orbit by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(14_000, easing = LinearEasing)), label = "orbit")
    val pulse by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(3_600, easing = FastOutSlowInEasing)), label = "pulse")
    val float by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(2_500, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "float")
    val t = if (motion) orbit else 0.06f
    val icons = listOf(SpIcon.Incoming, SpIcon.Bank, SpIcon.Lock).map { rememberVectorPainter(it.vector(Sp.Teal)) }
    val left = remember { path(SHIELD_L) }
    val right = remember { path(SHIELD_R) }
    val heart = remember { path(HEART) }
    Box(
        modifier.fillMaxWidth().aspectRatio(if (androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp < 720) 300f / 160f else 300f / 214f).clip(RoundedCornerShape(26.dp))
            .background(Brush.radialGradient(listOf(Color(0xFF13665A), Sp.Teal, Color(0xFF063A33))))
            .semantics { contentDescription = description },
    ) {
        Canvas(Modifier.fillMaxSize()) {
            // Fit the 300 x 214 scene inside the box (shorter box on 640 dp phones), centred.
            val s = minOf(size.width / 300f, size.height / 214f)
            val ox = (size.width - 300f * s) / 2f
            val oy = (size.height - 200f * s) / 2f
            fun p(x: Float, y: Float) = Offset(ox + x * s, oy + y * s)
            // Orbit path.
            rotate(-8f, p(150f, 104f)) {
                drawOval(
                    Color.White.copy(alpha = 0.18f), topLeft = p(32f, 68f), size = Size(236f * s, 72f * s),
                    style = Stroke(1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(2f * s, 6f * s))),
                )
            }
            val tilt = -8f * PI.toFloat() / 180f
            val orbs = (0 until 4).map { i ->
                val a = t * 2f * PI.toFloat() + i * PI.toFloat() / 2f + 0.5f
                val x0 = cos(a) * 118f
                val y0 = sin(a) * 36f
                val x = 150f + x0 * cos(tilt) - y0 * sin(tilt)
                val y = 104f + x0 * sin(tilt) + y0 * cos(tilt)
                val depth = (sin(a) + 1f) / 2f
                Triple(i, p(x, y), depth)
            }
            fun orb(i: Int, at: Offset, depth: Float) {
                val k = (0.72f + 0.36f * depth) * s
                val alpha = 0.55f + 0.45f * depth
                drawCircle(Color(0xFFFFFDFB).copy(alpha = alpha), 21f * k, at)
                drawCircle(Color(0xFF06322C).copy(alpha = 0.08f * alpha), 21f * k, at, style = Stroke(1.5f * k))
                if (i < 3) {
                    translate(at.x - 12f * k, at.y - 12f * k) {
                        with(icons[i]) { draw(Size(24f * k, 24f * k), alpha = alpha) }
                    }
                } else {
                    translate(at.x, at.y) { scale(k, k, Offset.Zero) { drawPath(heart, Sp.Teal.copy(alpha = alpha)) } }
                }
            }
            orbs.filter { it.third <= 0.5f }.forEach { (i, at, d) -> orb(i, at, d) }
            // Soft rings sent out by the icon.
            if (motion) {
                for (shift in listOf(0f, 0.5f)) {
                    val k = (pulse + shift) % 1f
                    drawCircle(Color.White.copy(alpha = 0.5f * (1f - k)), 44f * s * (1f + 0.6f * k), p(150f, 100f), style = Stroke(1.5f * s))
                }
            }
            // App icon: white tile with the two halves of the shield.
            val lift = if (motion) (float - 0.5f) * 6f * s else 0f
            translate(0f, lift) {
                val tl = p(106f, 56f)
                drawIntoShadow(tl, Size(88f * s, 88f * s), 27f * s)
                drawRoundRect(
                    Brush.verticalGradient(listOf(Color.White, Color(0xFFEEF5F3)), tl.y, tl.y + 88f * s),
                    tl, Size(88f * s, 88f * s), CornerRadius(27f * s),
                )
                translate(p(118.6f, 67.7f).x, p(118.6f, 67.7f).y) {
                    scale(0.98f * s, 0.98f * s, Offset.Zero) {
                        drawPath(left, Brush.verticalGradient(listOf(Color(0xFF1B8A76), Color(0xFF0F6E62)), 8f, 57f))
                        drawPath(right, Brush.verticalGradient(listOf(Color(0xFF0D5C52), Color(0xFF06322C)), 8f, 57f))
                    }
                }
            }
            orbs.filter { it.third > 0.5f }.forEach { (i, at, d) -> orb(i, at, d) }
        }
    }
}

/** Soft drop shadow under the icon tile (Canvas has no blur, so a few faded layers stand in for it). */
private fun DrawScope.drawIntoShadow(topLeft: Offset, size: Size, radius: Float) {
    for (i in 1..6) {
        val grow = i * 2.2f
        drawRoundRect(
            Color(0xFF021C18).copy(alpha = 0.07f), Offset(topLeft.x - grow / 2, topLeft.y + 6f + i * 1.6f),
            Size(size.width + grow, size.height + grow / 2), CornerRadius(radius + grow / 2),
        )
    }
}

/** The SafePause logo drawn in two colours (used on stages). */
@Composable
fun SpLogo(modifier: Modifier = Modifier, leftColor: Color = Sp.Butter, rightColor: Color = Color.White) {
    val left = remember { path(SHIELD_L) }
    val right = remember { path(SHIELD_R) }
    Canvas(modifier) {
        val k = size.minDimension / 64f
        scale(k, k, Offset.Zero) {
            drawPath(left, leftColor)
            drawPath(right, rightColor)
        }
    }
}

/**
 * "Bật xong": the two halves of the shield slide in from the sides and close with a small "click" (spring overshoot),
 * the signature motion of the app.
 */
@Composable
fun SpSnapLogo(modifier: Modifier = Modifier) {
    val motion = spMotionOn()
    val k = remember { Animatable(if (motion) 0f else 1f) }
    LaunchedEffect(Unit) {
        if (motion) {
            kotlinx.coroutines.delay(200)
            k.animateTo(1f, spring(dampingRatio = 0.42f, stiffness = 260f))
        }
    }
    val left = remember { path(SHIELD_L) }
    val right = remember { path(SHIELD_R) }
    Canvas(modifier.size(68.dp)) {
        val s = size.minDimension / 64f
        val v = k.value
        val shift = (1f - v) * 26f * s
        val turn = (1f - v) * 16f
        val alpha = v.coerceIn(0f, 1f)
        translate(-shift, 0f) {
            rotate(-turn, Offset(18f * s, 32f * s)) { scale(s, s, Offset.Zero) { drawPath(left, Sp.Butter.copy(alpha = alpha)) } }
        }
        translate(shift, 0f) {
            rotate(turn, Offset(46f * s, 32f * s)) { scale(s, s, Offset.Zero) { drawPath(right, Color.White.copy(alpha = alpha)) } }
        }
    }
}

/** Room for a picture: a tall enough phone at a normal text size. Otherwise the words and buttons keep the whole page. */
@Composable
internal fun spRoomForArt(minHeight: Int = 780): Boolean {
    // Read from the configuration, not LocalDensity: SpUrgent enlarges the latter.
    val config = androidx.compose.ui.platform.LocalConfiguration.current
    return config.screenHeightDp >= minHeight && config.fontScale <= 1.15f
}

/**
 * Home: the two halves of the shield close once when the page opens, then soft rings leave it while the phone is watched.
 * Values are read while drawing only, so nothing recomposes. Closed and still when animations are off.
 */
@Composable
fun SpShieldHero(size: Dp, modifier: Modifier = Modifier) {
    val motion = spMotionOn()
    val close = remember { Animatable(if (motion) 0f else 1f) }
    LaunchedEffect(motion) {
        if (motion) {
            kotlinx.coroutines.delay(400) // the launch screen is still fading over the page before that
            close.animateTo(1f, spring(dampingRatio = 0.55f, stiffness = 260f))
        }
    }
    val pulse = if (motion) {
        rememberInfiniteTransition(label = "watch").animateFloat(0f, 1f, infiniteRepeatable(tween(4_000, easing = LinearEasing)), label = "ring")
    } else {
        null
    }
    val left = remember { path(SHIELD_L) }
    val right = remember { path(SHIELD_R) }
    Canvas(modifier.size(size)) {
        val s = this.size.minDimension / 64f
        val v = close.value
        val middle = Offset(32f * s, 32.5f * s)
        if (pulse == null) {
            drawCircle(Color.White.copy(alpha = 0.18f), 40f * s, middle, style = Stroke(1.5.dp.toPx()))
        } else {
            for (shift in listOf(0f, 0.5f)) {
                val k = (pulse.value + shift) % 1f
                drawCircle(Color.White.copy(alpha = 0.35f * (1f - k) * v.coerceIn(0f, 1f)), (34f + 18f * k) * s, middle, style = Stroke(1.5.dp.toPx()))
            }
        }
        val gap = (1f - v) * 9f * s
        translate(-gap, 0f) { scale(s, s, Offset.Zero) { drawPath(left, Brush.verticalGradient(listOf(Color(0xFFFFEC8F), Sp.Butter), 8f, 57f)) } }
        translate(gap, 0f) { scale(s, s, Offset.Zero) { drawPath(right, Brush.verticalGradient(listOf(Sp.Butter, Color(0xFFF2C736)), 8f, 57f)) } }
    }
}

/** The pause in one picture: the shield stands between the caller and the bank. Still, and complete in the first frame. */
@Composable
fun SpBlockArt(target: SpIcon, modifier: Modifier = Modifier) {
    val left = remember { path(SHIELD_L) }
    val right = remember { path(SHIELD_R) }
    Box(modifier.fillMaxWidth().height(104.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val y = size.height / 2f
            val c = size.width / 2f
            val reach = 52.dp.toPx()
            // The caller's line stops at the shield; the way to the money stays empty.
            drawLine(Sp.HighAc, Offset(36.dp.toPx(), y), Offset(c - reach, y), 4.dp.toPx(), StrokeCap.Round)
            drawLine(
                Sp.Line, Offset(c + reach, y), Offset(size.width - 36.dp.toPx(), y), 4.dp.toPx(), StrokeCap.Round,
                PathEffect.dashPathEffect(floatArrayOf(2.dp.toPx(), 10.dp.toPx())),
            )
            val s = 92.dp.toPx() / 64f
            translate(c - 32f * s, y - 32.5f * s) {
                scale(s, s, Offset.Zero) { drawPath(left, Sp.Teal); drawPath(right, Sp.TealDeco) }
            }
        }
        SpTile(SpIcon.Incoming, Modifier.align(Alignment.CenterStart), bg = Sp.HighAc, fg = Color.White, size = 64.dp, iconSize = 34.dp, radius = 20.dp)
        SpTile(target, Modifier.align(Alignment.CenterEnd), size = 64.dp, iconSize = 34.dp, radius = 20.dp)
    }
}

/** "Đã báo": the message travels once from this phone to the family member, then rests next to them. */
@Composable
fun SpSentArt(initial: String?, modifier: Modifier = Modifier) {
    val motion = spMotionOn()
    val go = remember { Animatable(if (motion) 0f else 1f) }
    LaunchedEffect(motion) { if (motion) go.animateTo(1f, tween(900, delayMillis = 150, easing = FastOutSlowInEasing)) }
    val chat = rememberVectorPainter(SpIcon.Chat.vector(Sp.Teal))
    SpStage(modifier, padding = 20.dp) {
        Box(Modifier.fillMaxWidth().height(96.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize()) {
                val y = size.height / 2f
                val from = 84.dp.toPx()
                val to = size.width - 84.dp.toPx()
                drawLine(
                    Color.White.copy(alpha = 0.45f), Offset(from, y), Offset(to, y), 3.dp.toPx(), StrokeCap.Round,
                    PathEffect.dashPathEffect(floatArrayOf(1.dp.toPx(), 9.dp.toPx())),
                )
                val r = 22.dp.toPx()
                val at = Offset(from + r + (to - from - 2 * r) * go.value, y)
                drawCircle(Color.White, r, at)
                val w = 24.dp.toPx()
                translate(at.x - w / 2f, at.y - w / 2f) { with(chat) { draw(Size(w, w)) } }
            }
            SpTile(SpIcon.Mark, Modifier.align(Alignment.CenterStart), bg = Color.White.copy(alpha = 0.14f), fg = Sp.Butter, size = 72.dp, iconSize = 42.dp, radius = 22.dp)
            if (initial != null) SpAvatar(initial, Modifier.align(Alignment.CenterEnd), size = 72.dp)
            else SpTile(SpIcon.Users, Modifier.align(Alignment.CenterEnd), bg = Sp.Butter, size = 72.dp, iconSize = 38.dp, radius = 36.dp)
        }
    }
}

/** Decorative QR code in a white card with a sweeping coral scan line. */
@Composable
fun SpQrArt(modifier: Modifier = Modifier) {
    val motion = spMotionOn()
    val loop = rememberInfiniteTransition(label = "scan")
    val y by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(2_200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "scanY")
    val bits = "111101111100100001101111101001010110110110001011100111101111001101000110100111011101011"
    Box(modifier.spShadow(RoundedCornerShape(24.dp)).clip(RoundedCornerShape(24.dp)).background(Color.White).padding(18.dp)) {
        // Small enough that "Nhập mã 6 số" below stays visible on a 360 × 640 dp phone.
        Canvas(Modifier.size(84.dp)) {
            val cell = size.width / 9f
            val gap = 1.5.dp.toPx()
            for (i in 0 until 81) {
                if (bits[i] == '1') {
                    val cx = (i % 9) * cell
                    val cy = (i / 9) * cell
                    drawRoundRect(Sp.Ink, Offset(cx + gap / 2, cy + gap / 2), Size(cell - gap, cell - gap), CornerRadius(2.dp.toPx()))
                }
            }
            // Corner brackets of the viewfinder.
            val b = 18.dp.toPx()
            val w = 3.dp.toPx()
            val o = -10.dp.toPx()
            drawLine(Sp.Teal, Offset(o, o), Offset(o + b, o), w, StrokeCap.Round)
            drawLine(Sp.Teal, Offset(o, o), Offset(o, o + b), w, StrokeCap.Round)
            drawLine(Sp.Teal, Offset(size.width - o, size.height - o), Offset(size.width - o - b, size.height - o), w, StrokeCap.Round)
            drawLine(Sp.Teal, Offset(size.width - o, size.height - o), Offset(size.width - o, size.height - o - b), w, StrokeCap.Round)
            val ly = (if (motion) y else 0.5f) * size.height
            drawRoundRect(Sp.Coral.copy(alpha = 0.25f), Offset(-6f, ly - 6f), Size(size.width + 12f, 12f), CornerRadius(6f))
            drawRoundRect(Sp.Coral, Offset(-4f, ly - 1.5.dp.toPx()), Size(size.width + 8f, 3.dp.toPx()), CornerRadius(2f))
        }
    }
}

/** Tapping hand that points at what to press (prototype "hand", 2.4 s loop). */
@Composable
fun SpHand(modifier: Modifier = Modifier) {
    val motion = spMotionOn()
    val loop = rememberInfiniteTransition(label = "tap")
    val k by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(1_200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "tapK")
    val v = if (motion) k else 0f
    SpIconView(SpIcon.Hand, Sp.Ink, 46.dp, modifier.graphicsLayer { translationY = -8f * v; scaleX = 1f - 0.08f * v; scaleY = scaleX })
}

/** Small dark tag on top of an illustration: "Hộp thoại của Android", "Trang Cài đặt". */
@Composable
private fun SysTag(text: String, modifier: Modifier = Modifier) {
    Text(
        text, modifier.clip(RoundedCornerShape(8.dp)).background(Sp.Ink).padding(horizontal = 10.dp, vertical = 4.dp),
        color = Color.White, fontFamily = BeVietnamPro, fontWeight = FontWeight.Bold, fontSize = 13.sp,
    )
}

/**
 * Picture of the Android dialog that is about to open, with the hand on the button to choose. Decorative: the real
 * dialog follows. Text here is small on purpose (it mimics the system) and the screen says the same thing in 20sp.
 */
@Composable
fun SpDialogArt(
    tag: String,
    question: String,
    note: String?,
    cancel: String,
    allow: String,
    modifier: Modifier = Modifier,
    choices: List<String> = emptyList(),
) {
    val said = (listOf(question) + choices + allow).joinToString(" ")
    Box(modifier.fillMaxWidth().padding(top = 12.dp, bottom = 22.dp).semantics { contentDescription = "$tag: $said" }) {
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 6.dp).shadow(16.dp, RoundedCornerShape(26.dp), ambientColor = Color(0x801A1626))
                .clip(RoundedCornerShape(26.dp)).background(Color(0xFFECE6F0)).padding(start = 18.dp, end = 18.dp, top = 36.dp, bottom = 14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Sp.Teal), contentAlignment = Alignment.Center) {
                    SpLogo(Modifier.size(26.dp))
                }
                Text(question, color = Color(0xFF1D1B20), fontFamily = BeVietnamPro, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, lineHeight = 20.sp)
            }
            if (choices.isNotEmpty()) Column { choices.forEachIndexed { i, c -> ChoiceRow(c, i == choices.lastIndex) } }
            if (note != null) Text(note, color = Color(0xFF49454F), fontFamily = BeVietnamPro, fontSize = 13.sp)
            Row(Modifier.fillMaxWidth().padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.End)) {
                Text(cancel, Modifier.padding(horizontal = 14.dp, vertical = 10.dp), color = Color(0xFF4A4458), fontFamily = BeVietnamPro, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                Text(
                    allow, Modifier.clip(RoundedCornerShape(20.dp)).background(Color(0xFFCFE9E2)).padding(horizontal = 14.dp, vertical = 10.dp),
                    color = Sp.Teal, fontFamily = BeVietnamPro, fontWeight = FontWeight.SemiBold, fontSize = 14.sp,
                )
            }
        }
        SysTag(tag, Modifier.offset(x = 22.dp, y = (-12).dp))
        SpHand(Modifier.align(Alignment.BottomEnd).offset(x = (-14).dp, y = 22.dp))
    }
}

/**
 * Picture of the battery page: first the words of the row (not the switch beside them, which would turn the background off),
 * then the choice to pick. The numbers match the steps on the screen. [row] = null on phones that show the choices at once.
 */
@Composable
fun SpBatteryArt(tag: String, row: String?, choice: String, modifier: Modifier = Modifier) {
    Box(modifier.fillMaxWidth().padding(top = 12.dp).semantics { contentDescription = listOfNotNull(tag, row, choice).joinToString(". ") }) {
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 6.dp).shadow(16.dp, RoundedCornerShape(22.dp), ambientColor = Color(0x801A1626))
                .clip(RoundedCornerShape(22.dp)).background(Color.White).padding(start = 14.dp, end = 14.dp, top = 36.dp, bottom = 14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (row != null) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    row, Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(Color(0xFFFFF8E6)).padding(horizontal = 10.dp, vertical = 12.dp),
                    color = Color(0xFF1D1B20), fontFamily = BeVietnamPro, fontWeight = FontWeight.Bold, fontSize = 15.sp, lineHeight = 20.sp,
                )
                SpHand()
                Box(Modifier.width(1.dp).height(28.dp).background(Color(0xFFCCCCCC)))
                Box(Modifier.width(44.dp).height(26.dp).clip(RoundedCornerShape(13.dp)).background(Color(0xFFB9C7C4))) {
                    Box(Modifier.padding(3.dp).offset(x = 18.dp).size(20.dp).clip(CircleShape).background(Color.White))
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { ChoiceRow(choice, true) }
                SpHand()
            }
        }
        SysTag(tag, Modifier.offset(x = 22.dp, y = (-12).dp))
    }
}

/** One round-button choice as Android draws it, the one to pick highlighted. */
@Composable
private fun ChoiceRow(label: String, picked: Boolean) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(if (picked) Color(0xFFFFF8E6) else Color.Transparent)
            .padding(horizontal = 8.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            Modifier.size(20.dp).border(2.dp, if (picked) Sp.Teal else Color(0xFF767676), CircleShape).padding(5.dp).clip(CircleShape)
                .background(if (picked) Sp.Teal else Color.Transparent),
        )
        Text(
            label, color = if (picked) Color(0xFF1D1B20) else Color(0xFF666666), fontFamily = BeVietnamPro,
            fontWeight = if (picked) FontWeight.Bold else FontWeight.Medium, fontSize = 15.sp,
        )
    }
}

/** Picture of the Settings page with the SafePause row and its switch that flips on by itself. */
@Composable
fun SpSettingsArt(
    tag: String,
    header: String,
    rows: List<String> = listOf("Máy ảnh", "SafePause", "Zalo"),
    pick: Int = 1,
    modifier: Modifier = Modifier,
) {
    val motion = spMotionOn()
    val loop = rememberInfiniteTransition(label = "tog")
    val k by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(2_400, easing = LinearEasing)), label = "togK")
    val on = if (motion) ((k - 0.25f) / 0.15f).coerceIn(0f, 1f) * (1f - ((k - 0.85f) / 0.1f).coerceIn(0f, 1f)) else 1f
    Box(modifier.fillMaxWidth().padding(top = 12.dp).semantics { contentDescription = "$tag: $header, ${rows[pick]}" }) {
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 6.dp).shadow(16.dp, RoundedCornerShape(22.dp), ambientColor = Color(0x801A1626))
                .clip(RoundedCornerShape(22.dp)).background(Color.White).padding(start = 14.dp, end = 14.dp, top = 36.dp, bottom = 6.dp),
        ) {
            Text(header, Modifier.padding(start = 4.dp, bottom = 10.dp), color = Color(0xFF1D1B20), fontFamily = BeVietnamPro, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Box(Modifier.fillMaxWidth().height(1.dp).background(Color(0xFFEEEEEE)))
            rows.forEachIndexed { i, r -> SetRow(r, if (i == pick) on else 0f, i == pick) }
        }
        SysTag(tag, Modifier.offset(x = 22.dp, y = (-12).dp))
        SpHand(Modifier.align(Alignment.CenterEnd).offset(x = 2.dp, y = 22.dp))
    }
}

@Composable
private fun SetRow(label: String, on: Float, highlight: Boolean) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(RoundedCornerShape(12.dp))
            .background(if (highlight) Color(0xFFFFF8E6) else Color.Transparent).padding(horizontal = 8.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            label, Modifier.weight(1f), color = if (highlight) Color(0xFF1D1B20) else Color(0xFF666666), fontFamily = BeVietnamPro,
            fontWeight = if (highlight) FontWeight.Bold else FontWeight.Medium, fontSize = 15.sp,
        )
        val track = androidx.compose.ui.graphics.lerp(Color(0xFFCFCFCF), Sp.Teal, on)
        Box(Modifier.width(44.dp).height(26.dp).clip(RoundedCornerShape(13.dp)).background(track)) {
            Box(Modifier.padding(3.dp).offset(x = 18.dp * on).size(20.dp).clip(CircleShape).background(Color.White))
        }
    }
}

/** "Nghe cùng": a phone with a sound wave inside a dashed ring (the sound never leaves the phone). */
@Composable
fun SpEarArt(modifier: Modifier = Modifier) {
    val motion = spMotionOn()
    val loop = rememberInfiniteTransition(label = "eq")
    val k by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(1_000, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "eqK")
    val spin by loop.animateFloat(0f, 1f, infiniteRepeatable(tween(8_000, easing = LinearEasing)), label = "wall")
    Box(
        modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(26.dp))
            .background(Brush.radialGradient(listOf(Color(0xFF13665A), Sp.Teal, Color(0xFF063A33)))),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(Modifier.size(280.dp, 120.dp)) {
            val s = size.width / 280f
            drawRoundRect(Color(0xFFFFFDFB), Offset(112f * s, 10f * s), Size(56f * s, 100f * s), CornerRadius(12f * s))
            drawRoundRect(Sp.TealTint, Offset(118f * s, 20f * s), Size(44f * s, 80f * s), CornerRadius(6f * s))
            val bars = listOf(12f, 32f, 20f, 40f, 16f)
            bars.forEachIndexed { i, h ->
                val phase = if (motion) ((k + i * 0.15f) % 1f) else 0.5f
                val hh = h * (0.5f + 0.5f * phase) * s
                drawRoundRect(Sp.Teal, Offset((124f + i * 8f) * s, 60f * s - hh / 2), Size(5f * s, hh), CornerRadius(2.5f * s))
            }
            drawRoundRect(
                Sp.Butter, Offset(100f * s, 2f * s), Size(80f * s, 116f * s), CornerRadius(20f * s),
                style = Stroke(3f * s, pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f * s, 8f * s), (if (motion) spin else 0f) * 28f * s)),
            )
            for (x in listOf(40f, 60f, 220f, 240f)) drawCircle(Color.White.copy(alpha = 0.5f), 4f * s, Offset(x * s, 60f * s))
        }
    }
}

/** Error art: a big round tile with a soft halo (prototype "errart"). */
@Composable
fun SpErrorArt(icon: SpIcon, modifier: Modifier = Modifier) {
    Box(modifier.fillMaxWidth().padding(vertical = 4.dp), contentAlignment = Alignment.Center) {
        Box(Modifier.size(132.dp).clip(CircleShape).background(Sp.MidBg))
        Box(Modifier.size(96.dp).clip(CircleShape).background(Color(0xFFFFEFC7)), contentAlignment = Alignment.Center) {
            SpIconView(icon, Sp.MidFg, 52.dp)
        }
    }
}

/** Ring of the remaining time before deletion: no seconds, so it never rushes anyone. */
@Composable
fun SpCountdownRing(fraction: Float, modifier: Modifier = Modifier) {
    Canvas(modifier.size(120.dp)) {
        val w = 10.dp.toPx()
        drawArc(Sp.Line, 0f, 360f, false, Offset(w / 2, w / 2), Size(size.width - w, size.height - w), style = Stroke(w))
        drawArc(
            Sp.HighAc, -90f, 360f * fraction.coerceIn(0f, 1f), false, Offset(w / 2, w / 2), Size(size.width - w, size.height - w),
            style = Stroke(w, cap = StrokeCap.Round),
        )
    }
}

/** Pulsing dot (live states: "Đang nghe cùng", waiting step). */
@Composable
fun SpPulseDot(color: Color, modifier: Modifier = Modifier, size: Int = 10) {
    val motion = spMotionOn()
    val loop = rememberInfiniteTransition(label = "dot")
    val k by loop.animateFloat(0.6f, 1f, infiniteRepeatable(tween(600), RepeatMode.Reverse), label = "dotK")
    Box(modifier.size(size.dp).graphicsLayer { val v = if (motion) k else 1f; scaleX = v; scaleY = v; alpha = v }.clip(CircleShape).background(color))
}

