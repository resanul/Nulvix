package com.nulvix.uninstaller.ui.theme

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

private val CyberOledColorScheme = darkColorScheme(
    primary = NulvixCyan,
    onPrimary = NulvixOnCyan,
    primaryContainer = NulvixCyanContainer,
    onPrimaryContainer = NulvixCyanBright,
    secondary = NulvixEmerald,
    onSecondary = NulvixOnEmerald,
    secondaryContainer = NulvixEmeraldContainer,
    onSecondaryContainer = NulvixEmeraldBright,
    tertiary = NulvixAmber,
    onTertiary = NulvixOnAmber,
    tertiaryContainer = NulvixAmberContainer,
    onTertiaryContainer = NulvixAmberBright,
    error = NulvixRose,
    onError = NulvixOnRose,
    errorContainer = NulvixRoseContainer,
    onErrorContainer = NulvixRoseBright,
    background = NulvixBg,
    onBackground = NulvixTextPrimary,
    surface = NulvixSurface,
    onSurface = NulvixTextPrimary,
    surfaceVariant = NulvixSurfaceVariant,
    onSurfaceVariant = NulvixTextSecondary,
    surfaceDim = NulvixBg,
    surfaceBright = NulvixCardElevated,
    surfaceContainerLowest = NulvixBg,
    surfaceContainerLow = NulvixBgElevated,
    surfaceContainer = NulvixCard,
    surfaceContainerHigh = NulvixCardElevated,
    surfaceContainerHighest = NulvixBorder,
    outline = NulvixBorder,
    outlineVariant = NulvixDivider,
    scrim = NulvixBg
)

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

@Composable
fun NulvixTheme(
    darkTheme: Boolean = true,
    dynamicColor: Boolean = false,
    content: @Composable () -> Unit
) {
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = view.context.findActivity()?.window
            if (window != null) {
                WindowCompat.getInsetsController(window, view).apply {
                    isAppearanceLightStatusBars = false
                    isAppearanceLightNavigationBars = false
                }
            }
        }
    }

    // Dynamic color is intentionally disabled to preserve Nulvix's Dark Cyber OLED identity.
    MaterialTheme(
        colorScheme = CyberOledColorScheme,
        typography = Typography,
        content = content
    )
}
