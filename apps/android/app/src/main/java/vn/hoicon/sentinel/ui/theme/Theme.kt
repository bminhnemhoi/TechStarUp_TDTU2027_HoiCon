package vn.hoicon.sentinel.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import vn.hoicon.sentinel.ui.sp.Sp

// SafePause "Khiên ấm" (docs/design/safepause-app, PR #32). Light only; every text/surface pair >= 7:1 (rule 15).
private val SafePauseColors = lightColorScheme(
    primary = Sp.Teal,
    onPrimary = Sp.Paper,
    secondary = Sp.HighFg,
    onSecondary = Sp.Paper,
    tertiary = Sp.LowFg,
    onTertiary = Sp.Paper,
    background = Sp.Bg,
    onBackground = Sp.Ink,
    surface = Sp.Bg,
    onSurface = Sp.Ink,
    surfaceVariant = Sp.Card,
    onSurfaceVariant = Sp.Ink2,
    outline = Sp.Teal,
    outlineVariant = Sp.Line,
)

@Composable
fun HoiConTheme(content: @Composable () -> Unit) {
    // Light peach screens: dark status/navigation icons, so the clock and battery stay readable.
    val view = androidx.compose.ui.platform.LocalView.current
    if (!view.isInEditMode) androidx.compose.runtime.SideEffect {
        (view.context as? android.app.Activity)?.window?.let { window ->
            androidx.core.view.WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = true
                isAppearanceLightNavigationBars = true
            }
        }
    }
    MaterialTheme(colorScheme = SafePauseColors, typography = HoiConTypography, content = content)
}
