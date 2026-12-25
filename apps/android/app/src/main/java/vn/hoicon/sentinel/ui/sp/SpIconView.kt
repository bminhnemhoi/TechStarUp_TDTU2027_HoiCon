package vn.hoicon.sentinel.ui.sp

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

private fun parse(hex: String?, current: Color): Color? = when (hex) {
    null -> null
    "current" -> current
    else -> {
        val v = hex.removePrefix("#")
        val full = if (v.length == 3) v.map { "$it$it" }.joinToString("") else v
        Color(("FF$full").toLong(16))
    }
}

internal fun SpIcon.vector(tint: Color): ImageVector {
    val b = ImageVector.Builder(name = name, defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = box, viewportHeight = box)
    for (p in parts) {
        b.addPath(
            pathData = PathParser().parsePathString(p.d).toNodes(),
            fill = parse(p.fill, tint)?.let(::SolidColor),
            stroke = parse(p.stroke, tint)?.let(::SolidColor),
            strokeLineWidth = p.width,
            strokeLineCap = if (p.roundCap) StrokeCap.Round else StrokeCap.Butt,
            strokeLineJoin = if (p.roundJoin) StrokeJoin.Round else StrokeJoin.Miter,
        )
    }
    return b.build()
}

/** Decorative by default: the text next to it carries the meaning (TalkBack reads the label, not the icon). */
@Composable
fun SpIconView(icon: SpIcon, tint: Color, size: Dp, modifier: Modifier = Modifier, description: String? = null) {
    val vector = remember(icon, tint) { icon.vector(tint) }
    Image(painter = rememberVectorPainter(vector), contentDescription = description, modifier = modifier.size(size))
}
