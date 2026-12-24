package vn.hoicon.sentinel.ui.sp

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.ui.theme.BeVietnamPro

/**
 * SafePause "Khiên ấm" palette (docs/design/safepause-app, PR #32). Every text/background pair used by the screens
 * was measured >= 7:1 (CLAUDE.md rule 15). Coral, butter and teal-deco are for shapes, never for text.
 */
object Sp {
    val Bg = Color(0xFFFFF6F0)
    val Bg2 = Color(0xFFFFEDE3)
    val Card = Color(0xFFFFE9DD)
    val Paper = Color(0xFFFFFDFB)
    val Line = Color(0xFFF0D9CC)
    val Ink = Color(0xFF1A1626)
    val Ink2 = Color(0xFF5A3E36)
    val Teal = Color(0xFF0A4F46)
    val TealTop = Color(0xFF0E5D53)
    val TealEdge = Color(0xFF06322C)
    val TealDeco = Color(0xFF0F6E62)
    val TealTint = Color(0xFFE3F1EE)
    val Butter = Color(0xFFFFE15A)
    val Coral = Color(0xFFFF6E4F)
    val LowFg = Color(0xFF13603F)
    val LowBg = Color(0xFFF0F9F4)
    val LowAc = Color(0xFF1E7B53)
    val MidFg = Color(0xFF7A4A00)
    val MidBg = Color(0xFFFFF8E6)
    val MidAc = Color(0xFFA66300)
    val HighFg = Color(0xFF8C2F10)
    val HighBg = Color(0xFFFFF7F2)
    val HighAc = Color(0xFFC4561D)
    val Focus = Color(0xFF005FCC)
    val Shadow = Color(0xFF5A2D1A)
}

/** Nunito (OFL 1.1, variable weight axis) is bundled in res/font, so headings render offline like Be Vietnam Pro. */
@OptIn(ExperimentalTextApi::class)
val Nunito = FontFamily(
    listOf(600, 700, 800, 900).map { w ->
        Font(R.font.nunito, FontWeight(w), variationSettings = FontVariation.Settings(FontVariation.weight(w)))
    },
)

/**
 * Compact scale so a screen fits one page without scrolling (Tiến, 24/12/2026: the app is also for students and middle-aged people).
 * It still follows the system text size. Screens shown during a suspicious call keep the large sizes of rule 15: see [SpUrgent].
 */
object SpType {
    val H1 = TextStyle(fontFamily = Nunito, fontWeight = FontWeight.Black, fontSize = 28.sp, lineHeight = 33.sp, letterSpacing = (-0.02).em, color = Sp.Ink)
    val H2 = TextStyle(fontFamily = Nunito, fontWeight = FontWeight.Black, fontSize = 22.sp, lineHeight = 27.sp, letterSpacing = (-0.01).em, color = Sp.Ink)
    val Title = TextStyle(fontFamily = Nunito, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, lineHeight = 23.sp, color = Sp.Ink)
    val Label = TextStyle(fontFamily = Nunito, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, lineHeight = 20.sp, color = Sp.Ink)
    val Body = TextStyle(fontFamily = BeVietnamPro, fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 23.sp, color = Sp.Ink2)
    val BodyStrong = Body.copy(fontWeight = FontWeight.SemiBold, color = Sp.Ink)
    val Ai = TextStyle(fontFamily = BeVietnamPro, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 21.sp, color = Sp.Teal)
    val Button = TextStyle(fontFamily = BeVietnamPro, fontWeight = FontWeight.Bold, fontSize = 18.sp, lineHeight = 23.sp)
    val ButtonPlain = TextStyle(fontFamily = BeVietnamPro, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 21.sp, color = Sp.Ink)
    val Number = TextStyle(fontFamily = Nunito, fontWeight = FontWeight.Black, fontSize = 26.sp, lineHeight = 28.sp, color = Sp.Ink)
}
