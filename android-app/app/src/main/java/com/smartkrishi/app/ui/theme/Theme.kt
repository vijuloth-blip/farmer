package com.smartkrishi.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val SlateGreen = Color(0xFF0D2E24)
val FreshEmerald = Color(0xFF0F7653)
val EmeraldSoft = Color(0xFFD1FAE5)
val EmeraldInk = Color(0xFF065F46)
val WarmAmber = Color(0xFFD97706)
val AmberSoft = Color(0xFFFEF3C7)
val AmberInk = Color(0xFF92400E)
val GoldAccent = Color(0xFFC9A227)
val SageCanvas = Color(0xFFEEF3EE)
val CrispWhite = Color(0xFFFFFFFF)
val SoftBorder = Color(0xFFD5E0D9)
val MutedText = Color(0xFF52665C)
val AlertRed = Color(0xFF991B1B)
val AlertRedSoft = Color(0xFFFEE2E2)
val InfoBlue = Color(0xFF1E40AF)
val InfoBlueSoft = Color(0xFFDBEAFE)

private val SmartKrishiScheme = lightColorScheme(
    primary = SlateGreen,
    onPrimary = CrispWhite,
    secondary = FreshEmerald,
    onSecondary = CrispWhite,
    tertiary = WarmAmber,
    onTertiary = CrispWhite,
    background = SageCanvas,
    onBackground = Color(0xFF16241E),
    surface = CrispWhite,
    onSurface = Color(0xFF16241E),
    outline = SoftBorder
)

@Composable
fun SmartKrishiTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SmartKrishiScheme,
        content = content
    )
}
