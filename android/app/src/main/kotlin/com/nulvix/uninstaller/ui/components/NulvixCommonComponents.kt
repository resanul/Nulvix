package com.nulvix.uninstaller.ui.components

import android.graphics.Bitmap
import android.graphics.Canvas as AndroidCanvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nulvix.uninstaller.R
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.AppQueryEngine
import com.nulvix.uninstaller.core.model.DeviceStorageSummary
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard
import com.nulvix.uninstaller.ui.NulvixConfirmAction
import com.nulvix.uninstaller.ui.theme.NulvixAmber
import com.nulvix.uninstaller.ui.theme.NulvixAmberBright
import com.nulvix.uninstaller.ui.theme.NulvixAmberContainer
import com.nulvix.uninstaller.ui.theme.NulvixBg
import com.nulvix.uninstaller.ui.theme.NulvixBorder
import com.nulvix.uninstaller.ui.theme.NulvixCardElevated
import com.nulvix.uninstaller.ui.theme.NulvixCyan
import com.nulvix.uninstaller.ui.theme.NulvixCyanBright
import com.nulvix.uninstaller.ui.theme.NulvixCyanContainer
import com.nulvix.uninstaller.ui.theme.NulvixDivider
import com.nulvix.uninstaller.ui.theme.NulvixEmerald
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldBright
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldContainer
import com.nulvix.uninstaller.ui.theme.NulvixOnCyan
import com.nulvix.uninstaller.ui.theme.NulvixRoseBright
import com.nulvix.uninstaller.ui.theme.NulvixRoseContainer
import com.nulvix.uninstaller.ui.theme.NulvixSurface
import com.nulvix.uninstaller.ui.theme.NulvixSurfaceAlt
import com.nulvix.uninstaller.ui.theme.NulvixSurfaceVariant
import com.nulvix.uninstaller.ui.theme.NulvixTextMuted
import com.nulvix.uninstaller.ui.theme.NulvixTextPrimary
import com.nulvix.uninstaller.ui.theme.NulvixTextSecondary
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun NulvixVectorMark(
    modifier: Modifier = Modifier,
    size: Dp = 34.dp
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height

        val shieldPath = Path().apply {
            moveTo(w * 0.50f, h * 0.06f)
            lineTo(w * 0.90f, h * 0.22f)
            lineTo(w * 0.86f, h * 0.58f)
            cubicTo(w * 0.83f, h * 0.77f, w * 0.68f, h * 0.89f, w * 0.50f, h * 0.95f)
            cubicTo(w * 0.32f, h * 0.89f, w * 0.17f, h * 0.77f, w * 0.14f, h * 0.58f)
            lineTo(w * 0.10f, h * 0.22f)
            close()
        }

        drawPath(
            path = shieldPath,
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF0B2438), Color(0xFF0E3A4D)),
                start = Offset(0f, 0f),
                end = Offset(w, h)
            )
        )
        drawPath(
            path = shieldPath,
            color = NulvixCyan,
            style = Stroke(width = w * 0.065f, join = StrokeJoin.Round)
        )

        val monogramPath = Path().apply {
            moveTo(w * 0.34f, h * 0.68f)
            lineTo(w * 0.34f, h * 0.33f)
            lineTo(w * 0.66f, h * 0.67f)
            lineTo(w * 0.66f, h * 0.32f)
        }
        drawPath(
            path = monogramPath,
            color = NulvixCyanBright,
            style = Stroke(
                width = w * 0.095f,
                cap = StrokeCap.Round,
                join = StrokeJoin.Round
            )
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NulvixTopBar(
    isShizukuInstalled: Boolean,
    isRefreshing: Boolean,
    onShizukuChipClick: () -> Unit,
    onRefresh: () -> Unit
) {
    TopAppBar(
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = NulvixSurface,
            titleContentColor = NulvixTextPrimary
        ),
        title = {
            Row(
                modifier = Modifier.padding(end = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                NulvixVectorMark(size = 34.dp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.app_name),
                        style = MaterialTheme.typography.titleLarge,
                        color = NulvixTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = stringResource(R.string.app_subtitle),
                        style = MaterialTheme.typography.labelSmall,
                        color = NulvixTextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        },
        actions = {
            Box(
                modifier = Modifier
                    .defaultMinSize(minHeight = 48.dp)
                    .clip(RoundedCornerShape(50))
                    .clickable(onClick = onShizukuChipClick)
                    .padding(horizontal = 2.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    color = if (isShizukuInstalled) NulvixEmeraldContainer else NulvixCyanContainer,
                    shape = RoundedCornerShape(999.dp),
                    border = BorderStroke(
                        1.dp,
                        (if (isShizukuInstalled) NulvixEmerald else NulvixCyan).copy(alpha = 0.5f)
                    )
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(if (isShizukuInstalled) NulvixEmeraldBright else NulvixCyanBright)
                        )
                        Text(
                            text = if (isShizukuInstalled) "Shizuku" else "ADB Ready",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = if (isShizukuInstalled) NulvixEmeraldBright else NulvixCyanBright,
                            maxLines = 1
                        )
                    }
                }
            }
            Spacer(Modifier.width(2.dp))
            IconButton(
                onClick = onRefresh,
                modifier = Modifier.size(48.dp)
            ) {
                if (isRefreshing) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(20.dp),
                        strokeWidth = 2.dp,
                        color = NulvixCyanBright
                    )
                } else {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = stringResource(R.string.action_refresh),
                        tint = NulvixCyanBright
                    )
                }
            }
        }
    )
}

@Composable
fun DeviceStorageHeader(
    storage: DeviceStorageSummary,
    totalAppCount: Int,
    userAppCount: Int,
    vaultCount: Int,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = NulvixSurface),
        border = BorderStroke(1.dp, NulvixBorder),
        shape = RoundedCornerShape(14.dp)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Storage,
                        contentDescription = null,
                        tint = NulvixCyanBright,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = stringResource(R.string.apps_device_storage_title),
                        style = MaterialTheme.typography.titleSmall,
                        color = NulvixTextPrimary
                    )
                }
                Text(
                    text = if (storage.totalBytes > 0L) {
                        "${AppQueryEngine.formatBytes(storage.freeBytes)} free"
                    } else {
                        "Scanning..."
                    },
                    style = MaterialTheme.typography.labelMedium,
                    color = NulvixEmeraldBright
                )
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(NulvixSurfaceVariant)
            ) {
                if (storage.usedFraction > 0f) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(storage.usedFraction.coerceIn(0.03f, 1f))
                            .clip(RoundedCornerShape(999.dp))
                            .background(
                                Brush.horizontalGradient(
                                    colors = listOf(NulvixCyan, NulvixEmerald)
                                )
                            )
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = if (storage.totalBytes > 0L) {
                        "${AppQueryEngine.formatBytes(storage.usedBytes)} / ${AppQueryEngine.formatBytes(storage.totalBytes)}"
                    } else {
                        "Calculating storage"
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = NulvixTextSecondary
                )
                Text(
                    text = "$userAppCount user • $totalAppCount total • $vaultCount vault",
                    style = MaterialTheme.typography.labelSmall,
                    color = NulvixTextMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
fun SegmentedStorageBar(
    apkBytes: Long,
    dataBytes: Long,
    cacheBytes: Long,
    modifier: Modifier = Modifier
) {
    val totalLong = apkBytes.coerceAtLeast(0L) + dataBytes.coerceAtLeast(0L) + cacheBytes.coerceAtLeast(0L)

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(5.dp)) {
        if (totalLong <= 0L) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(NulvixSurfaceAlt)
            )
        } else {
            val total = totalLong.toFloat()
            val apkFrac = (apkBytes.coerceAtLeast(0L) / total).coerceIn(0f, 1f)
            val dataFrac = (dataBytes.coerceAtLeast(0L) / total).coerceIn(0f, (1f - apkFrac).coerceAtLeast(0f))
            val cacheFrac = (cacheBytes.coerceAtLeast(0L) / total).coerceIn(0f, (1f - apkFrac - dataFrac).coerceAtLeast(0f))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(NulvixSurfaceVariant)
            ) {
                if (apkFrac > 0.005f) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .weight(apkFrac)
                            .background(NulvixCyan)
                    )
                }
                if (dataFrac > 0.005f) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .weight(dataFrac)
                            .background(NulvixEmerald)
                    )
                }
                if (cacheFrac > 0.005f) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .weight(cacheFrac)
                            .background(NulvixAmber)
                    )
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            SegmentLegend(
                dotColor = NulvixCyanBright,
                label = "${stringResource(R.string.apps_label_apk)} ${AppQueryEngine.formatBytes(apkBytes)}",
                textColor = NulvixCyanBright
            )
            SegmentLegend(
                dotColor = NulvixEmeraldBright,
                label = "${stringResource(R.string.apps_label_data)} ${AppQueryEngine.formatBytes(dataBytes)}",
                textColor = NulvixEmeraldBright
            )
            SegmentLegend(
                dotColor = NulvixAmberBright,
                label = "${stringResource(R.string.apps_label_cache)} ${AppQueryEngine.formatBytes(cacheBytes)}",
                textColor = NulvixAmberBright
            )
        }
    }
}

@Composable
private fun SegmentLegend(
    dotColor: Color,
    label: String,
    textColor: Color
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(dotColor)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = textColor,
            maxLines = 1
        )
    }
}

@Composable
fun StatusPill(
    text: String,
    fg: Color,
    bg: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        color = bg,
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, fg.copy(alpha = 0.35f))
    ) {
        Text(
            text = text,
            color = fg,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
        )
    }
}

@Composable
fun GuidedPermissionCard(
    icon: ImageVector,
    title: String,
    body: String,
    actionLabel: String,
    onAction: () -> Unit,
    modifier: Modifier = Modifier,
    accentColor: Color = NulvixAmberBright,
    containerColor: Color = NulvixAmberContainer,
    secondaryLabel: String? = null,
    onSecondary: (() -> Unit)? = null
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = containerColor.copy(alpha = 0.65f)),
        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.45f)),
        shape = RoundedCornerShape(14.dp)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accentColor,
                    modifier = Modifier.size(20.dp)
                )
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    color = accentColor,
                    modifier = Modifier.weight(1f)
                )
            }
            Text(
                text = body,
                style = MaterialTheme.typography.bodySmall,
                color = NulvixTextSecondary
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Button(
                    onClick = onAction,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = accentColor,
                        contentColor = NulvixBg
                    ),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text(
                        text = actionLabel,
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
                    )
                }
                if (secondaryLabel != null && onSecondary != null) {
                    TextButton(
                        onClick = onSecondary,
                        modifier = Modifier.heightIn(min = 48.dp)
                    ) {
                        Text(
                            text = secondaryLabel,
                            style = MaterialTheme.typography.labelLarge,
                            color = NulvixTextSecondary
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun AppIconBadge(
    packageName: String,
    displayName: String,
    modifier: Modifier = Modifier,
    size: Dp = 40.dp
) {
    val context = LocalContext.current
    val bitmap by produceState<Bitmap?>(initialValue = null, packageName) {
        value = withContext(Dispatchers.IO) {
            runCatching {
                val drawable = context.packageManager.getApplicationIcon(packageName)
                drawableToBitmap(drawable, 96)
            }.getOrNull()
        }
    }

    Box(
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(10.dp))
            .background(NulvixCardElevated)
            .border(1.dp, NulvixBorder, RoundedCornerShape(10.dp)),
        contentAlignment = Alignment.Center
    ) {
        val loaded = bitmap
        if (loaded != null) {
            Image(
                bitmap = loaded.asImageBitmap(),
                contentDescription = displayName,
                modifier = Modifier
                    .size(size - 6.dp)
                    .clip(RoundedCornerShape(8.dp))
            )
        } else {
            Icon(
                imageVector = Icons.Rounded.Android,
                contentDescription = displayName,
                tint = NulvixCyanBright,
                modifier = Modifier.size(size * 0.58f)
            )
        }
    }
}

private fun drawableToBitmap(drawable: Drawable, targetPx: Int): Bitmap {
    if (drawable is BitmapDrawable && drawable.bitmap != null) {
        return drawable.bitmap
    }
    val w = drawable.intrinsicWidth.takeIf { it > 0 } ?: targetPx
    val h = drawable.intrinsicHeight.takeIf { it > 0 } ?: targetPx
    val clampedW = w.coerceAtMost(targetPx)
    val clampedH = h.coerceAtMost(targetPx)
    val bitmap = Bitmap.createBitmap(clampedW, clampedH, Bitmap.Config.ARGB_8888)
    val canvas = AndroidCanvas(bitmap)
    drawable.setBounds(0, 0, canvas.width, canvas.height)
    drawable.draw(canvas)
    return bitmap
}

@Composable
fun EmptyStateCard(
    icon: ImageVector,
    title: String,
    body: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = NulvixSurface),
        border = BorderStroke(1.dp, NulvixBorder),
        shape = RoundedCornerShape(14.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(NulvixCyanContainer),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = NulvixCyanBright,
                    modifier = Modifier.size(24.dp)
                )
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = NulvixTextPrimary,
                textAlign = TextAlign.Center
            )
            Text(
                text = body,
                style = MaterialTheme.typography.bodySmall,
                color = NulvixTextMuted,
                textAlign = TextAlign.Center
            )
            if (actionLabel != null && onAction != null) {
                Spacer(Modifier.height(4.dp))
                Button(
                    onClick = onAction,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NulvixCyan,
                        contentColor = NulvixOnCyan
                    ),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text(actionLabel, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AppInspectorBottomSheet(
    app: InstalledAndroidApp,
    integrityReport: ApkIntegrityReport?,
    onDismiss: () -> Unit,
    onLoadIntegrity: () -> Unit,
    onCopySha256: (String, String) -> Unit,
    onVerifyVirusTotal: (String) -> Unit,
    onOpenAppInfo: () -> Unit,
    onBackupApk: () -> Unit,
    onUninstall: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isProtected = app.isSystemApp || AndroidSafetyGuard.isCriticalSystemPackage(app.packageName)
    val permissionLabels = app.dangerousPermissions
        .mapNotNull { AppQueryEngine.mapDangerousPermissionLabel(it) }
        .distinct()

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = NulvixSurface,
        contentColor = NulvixTextPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                AppIconBadge(
                    packageName = app.packageName,
                    displayName = app.displayName,
                    size = 48.dp
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = app.displayName,
                        style = MaterialTheme.typography.titleLarge,
                        color = NulvixTextPrimary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${app.packageName} • v${app.versionName} (${app.versionCode})",
                        fontFamily = FontFamily.Monospace,
                        style = MaterialTheme.typography.bodySmall,
                        color = NulvixTextMuted,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                StatusPill(
                    text = AppQueryEngine.formatBytes(app.totalSizeBytes),
                    fg = NulvixCyanBright,
                    bg = NulvixCyanContainer
                )
            }

            SegmentedStorageBar(
                apkBytes = app.apkSizeBytes,
                dataBytes = app.dataSizeBytes,
                cacheBytes = app.cacheSizeBytes
            )

            if (app.isSplitApk) {
                Surface(
                    color = NulvixAmberContainer.copy(alpha = 0.6f),
                    border = BorderStroke(1.dp, NulvixAmber.copy(alpha = 0.45f)),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Info,
                            contentDescription = null,
                            tint = NulvixAmberBright,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "${stringResource(R.string.inspector_split_note)} (${app.splitCount} split APKs)",
                            style = MaterialTheme.typography.bodySmall,
                            color = NulvixAmberBright
                        )
                    }
                }
            }

            Surface(
                color = NulvixBg,
                border = BorderStroke(1.dp, NulvixBorder),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    InspectorMetaRow(
                        label = stringResource(R.string.inspector_install_source),
                        value = app.installSourceLabel
                    )
                    InspectorMetaRow(
                        label = stringResource(R.string.inspector_sdk_targets),
                        value = if (app.minSdk > 0 || app.targetSdk > 0) {
                            "Min SDK ${app.minSdk} • Target SDK ${app.targetSdk}"
                        } else {
                            "Unavailable"
                        }
                    )
                    InspectorMetaRow(
                        label = stringResource(R.string.inspector_last_used),
                        value = formatDateOrFallback(app.lastUsedTimeMs, "No recent usage data")
                    )
                    InspectorMetaRow(
                        label = "Installed",
                        value = formatDateOrFallback(app.installedTimeMs, "System / Unknown")
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = stringResource(R.string.inspector_permissions),
                    style = MaterialTheme.typography.titleSmall,
                    color = NulvixTextPrimary
                )
                if (permissionLabels.isEmpty()) {
                    Text(
                        text = "No sensitive runtime permissions declared.",
                        style = MaterialTheme.typography.bodySmall,
                        color = NulvixTextMuted
                    )
                } else {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        permissionLabels.forEach { label ->
                            StatusPill(
                                text = label,
                                fg = NulvixAmberBright,
                                bg = NulvixAmberContainer
                            )
                        }
                    }
                }
            }

            HorizontalDivider(color = NulvixDivider)

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = stringResource(R.string.inspector_integrity),
                        style = MaterialTheme.typography.titleSmall,
                        color = NulvixTextPrimary
                    )
                    if (integrityReport == null) {
                        OutlinedButton(
                            onClick = onLoadIntegrity,
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Icon(Icons.Rounded.VerifiedUser, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(stringResource(R.string.inspector_sha256_verify))
                        }
                    }
                }

                if (integrityReport != null) {
                    Surface(
                        color = NulvixBg,
                        border = BorderStroke(1.dp, NulvixBorder),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            DigestBlock(
                                title = "Base APK SHA-256",
                                hash = integrityReport.apkSha256,
                                accentColor = NulvixEmeraldBright,
                                onCopy = { hash -> onCopySha256("Base APK SHA-256", hash) }
                            )
                            DigestBlock(
                                title = "Signing Cert SHA-256",
                                hash = integrityReport.signingCertSha256,
                                accentColor = NulvixCyanBright,
                                onCopy = { hash -> onCopySha256("Signing Cert SHA-256", hash) }
                            )
                            Text(
                                text = integrityReport.note,
                                style = MaterialTheme.typography.bodySmall,
                                color = NulvixTextMuted
                            )
                            if (integrityReport.apkSha256 != null) {
                                OutlinedButton(
                                    onClick = { onVerifyVirusTotal(integrityReport.apkSha256) },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 48.dp)
                                ) {
                                    Icon(Icons.AutoMirrored.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(stringResource(R.string.inspector_virustotal))
                                }
                            }
                        }
                    }
                }
            }

            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onOpenAppInfo,
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.Settings, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.action_app_info))
                }
                OutlinedButton(
                    onClick = onBackupApk,
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.action_backup_apk))
                }
                Button(
                    onClick = onUninstall,
                    enabled = !isProtected,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NulvixRoseContainer,
                        contentColor = NulvixRoseBright,
                        disabledContainerColor = NulvixSurfaceVariant,
                        disabledContentColor = NulvixTextMuted
                    ),
                    border = if (!isProtected) BorderStroke(1.dp, NulvixRoseBright.copy(alpha = 0.4f)) else null,
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.DeleteOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = if (isProtected) "System Protected" else stringResource(R.string.action_uninstall),
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}

@Composable
private fun InspectorMetaRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = NulvixTextMuted
        )
        Spacer(Modifier.width(12.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium,
            color = NulvixTextPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun DigestBlock(
    title: String,
    hash: String?,
    accentColor: Color,
    onCopy: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                color = NulvixTextSecondary
            )
            if (!hash.isNullOrBlank()) {
                IconButton(
                    onClick = { onCopy(hash) },
                    modifier = Modifier.size(48.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.ContentCopy,
                        contentDescription = stringResource(R.string.action_copy),
                        tint = accentColor,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }
        Text(
            text = hash ?: "Unavailable",
            fontFamily = FontFamily.Monospace,
            fontSize = 11.sp,
            color = if (hash != null) accentColor else NulvixTextMuted,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ShizukuGuideSheet(
    isShizukuInstalled: Boolean,
    selectedDebloatCount: Int,
    onCopySampleCommand: () -> Unit,
    onExportScript: () -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = NulvixSurface,
        contentColor = NulvixTextPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (isShizukuInstalled) NulvixEmeraldContainer else NulvixCyanContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Terminal,
                        contentDescription = null,
                        tint = if (isShizukuInstalled) NulvixEmeraldBright else NulvixCyanBright
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.debloat_guide_title),
                        style = MaterialTheme.typography.titleLarge,
                        color = NulvixTextPrimary
                    )
                    Text(
                        text = if (isShizukuInstalled) {
                            "Shizuku app detected on device"
                        } else {
                            "Rootless ADB mode ready (no root needed)"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = if (isShizukuInstalled) NulvixEmeraldBright else NulvixCyanBright
                    )
                }
            }

            GuideStepCard(
                stepText = stringResource(R.string.debloat_guide_step1),
                icon = Icons.Rounded.Settings
            )
            GuideStepCard(
                stepText = stringResource(R.string.debloat_guide_step2),
                icon = Icons.Rounded.Security
            )
            GuideStepCard(
                stepText = stringResource(R.string.debloat_guide_step3),
                icon = Icons.Rounded.CheckCircle
            )

            Surface(
                color = NulvixBg,
                border = BorderStroke(1.dp, NulvixBorder),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = "Quick Host ADB Command",
                        style = MaterialTheme.typography.labelMedium,
                        color = NulvixTextSecondary
                    )
                    Text(
                        text = "adb shell pm uninstall --user 0 <package>",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                        color = NulvixCyanBright
                    )
                    Text(
                        text = "Restore anytime: adb shell cmd package install-existing <package>",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        color = NulvixEmeraldBright
                    )
                }
            }

            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onCopySampleCommand,
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Copy Sample Command")
                }
                Button(
                    onClick = {
                        onExportScript()
                        onDismiss()
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NulvixCyan,
                        contentColor = NulvixOnCyan
                    ),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = if (selectedDebloatCount > 0) {
                            "${stringResource(R.string.debloat_export_script)} ($selectedDebloatCount)"
                        } else {
                            stringResource(R.string.debloat_export_script)
                        },
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}

@Composable
private fun GuideStepCard(
    stepText: String,
    icon: ImageVector
) {
    Surface(
        color = NulvixCardElevated,
        border = BorderStroke(1.dp, NulvixBorder),
        shape = RoundedCornerShape(10.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = NulvixCyanBright,
                modifier = Modifier
                    .padding(top = 2.dp)
                    .size(18.dp)
            )
            Text(
                text = stepText,
                style = MaterialTheme.typography.bodyMedium,
                color = NulvixTextPrimary
            )
        }
    }
}

@Composable
fun NulvixConfirmDialog(
    action: NulvixConfirmAction,
    backupBeforeBatchUninstall: Boolean,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit
) {
    val title: String
    val body: String
    val confirmLabel: String

    when (action) {
        is NulvixConfirmAction.BatchUninstall -> {
            title = stringResource(R.string.confirm_uninstall_title)
            val previewNames = action.apps.take(4).joinToString(", ") { it.displayName }
            val overflow = if (action.apps.size > 4) " (+${action.apps.size - 4} more)" else ""
            val backupNote = if (backupBeforeBatchUninstall) {
                "Base APKs will be archived to Vault before Android prompts you to uninstall each app."
            } else {
                "Android will prompt you to confirm uninstalling each selected app one by one."
            }
            body = "Selected (${action.apps.size}): $previewNames$overflow.\n\n$backupNote"
            confirmLabel = "Continue (${action.apps.size})"
        }
        is NulvixConfirmAction.DeleteLeftovers -> {
            title = stringResource(R.string.confirm_leftovers_title)
            val totalBytes = action.items.sumOf { it.sizeBytes }
            val preview = action.items.take(3).joinToString(", ") { it.displayName }
            val overflow = if (action.items.size > 3) " (+${action.items.size - 3} more)" else ""
            body = "Permanently delete ${action.items.size} residual item(s) ($preview$overflow) freeing ${AppQueryEngine.formatBytes(totalBytes)}? Protected Android folders remain locked."
            confirmLabel = "Delete (${action.items.size})"
        }
        is NulvixConfirmAction.DeleteVaultEntry -> {
            title = stringResource(R.string.confirm_vault_delete_title)
            body = "Remove the archived APK for ${action.entry.packageName} (v${action.entry.versionName}, ${AppQueryEngine.formatBytes(action.entry.sizeBytes)}) from your local Vault?"
            confirmLabel = stringResource(R.string.action_delete)
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = NulvixSurface,
        titleContentColor = NulvixTextPrimary,
        textContentColor = NulvixTextSecondary,
        icon = {
            Icon(
                imageVector = Icons.Rounded.WarningAmber,
                contentDescription = null,
                tint = NulvixRoseBright
            )
        },
        title = {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
                color = NulvixTextPrimary
            )
        },
        text = {
            Text(
                text = body,
                style = MaterialTheme.typography.bodyMedium,
                color = NulvixTextSecondary
            )
        },
        confirmButton = {
            Button(
                onClick = onConfirm,
                colors = ButtonDefaults.buttonColors(
                    containerColor = NulvixRoseContainer,
                    contentColor = NulvixRoseBright
                ),
                border = BorderStroke(1.dp, NulvixRoseBright.copy(alpha = 0.5f)),
                modifier = Modifier.heightIn(min = 48.dp)
            ) {
                Text(confirmLabel, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier.heightIn(min = 48.dp)
            ) {
                Text(stringResource(R.string.action_cancel), color = NulvixTextSecondary)
            }
        }
    )
}

fun formatDateOrFallback(timestampMs: Long, fallback: String): String {
    if (timestampMs <= 0L) return fallback
    return SimpleDateFormat("MMM d, yyyy", Locale.US).format(Date(timestampMs))
}
