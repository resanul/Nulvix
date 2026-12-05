package com.nulvix.uninstaller.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val NulvixBg = Color(0xFF070B13)
val NulvixSurface = Color(0xFF111827)
val NulvixSurfaceVariant = Color(0xFF172033)
val NulvixBorder = Color(0xFF23304A)
val NulvixCyan = Color(0xFF06B6D4)
val NulvixCyanBright = Color(0xFF67E8F9)
val NulvixEmerald = Color(0xFF10B981)
val NulvixEmeraldBright = Color(0xFF6EE7B7)
val NulvixAmber = Color(0xFFF59E0B)
val NulvixAmberBright = Color(0xFFFCD34D)
val NulvixRose = Color(0xFFF43F5E)
val NulvixRoseBright = Color(0xFFFDA4AF)
val NulvixTextPrimary = Color(0xFFF8FAFC)
val NulvixTextMuted = Color(0xFF94A3B8)

private val CyberOledColorScheme = darkColorScheme(
    primary = NulvixCyan,
    onPrimary = Color(0xFF04101B),
    primaryContainer = Color(0xFF0E3A4D),
    onPrimaryContainer = NulvixCyanBright,
    secondary = NulvixEmerald,
    onSecondary = Color(0xFF031A11),
    secondaryContainer = Color(0xFF0A3A2A),
    onSecondaryContainer = NulvixEmeraldBright,
    tertiary = NulvixAmber,
    onTertiary = Color(0xFF241602),
    tertiaryContainer = Color(0xFF3E2907),
    onTertiaryContainer = NulvixAmberBright,
    error = NulvixRose,
    onError = Color(0xFF2A050D),
    background = NulvixBg,
    onBackground = NulvixTextPrimary,
    surface = NulvixSurface,
    onSurface = NulvixTextPrimary,
    surfaceVariant = NulvixSurfaceVariant,
    onSurfaceVariant = NulvixTextMuted,
    outline = NulvixBorder
)

@Composable
fun NulvixTheme(
    darkTheme: Boolean = true,
    dynamicColor: Boolean = false,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = CyberOledColorScheme,
        typography = Typography,
        content = content
    )
}
