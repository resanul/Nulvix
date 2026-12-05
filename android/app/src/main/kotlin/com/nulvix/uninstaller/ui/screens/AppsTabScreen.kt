package com.nulvix.uninstaller.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.ArrowDropDown
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.QueryStats
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Sort
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nulvix.uninstaller.R
import com.nulvix.uninstaller.core.model.AppQueryEngine
import com.nulvix.uninstaller.core.model.AppSortOption
import com.nulvix.uninstaller.core.model.AppsFilter
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard
import com.nulvix.uninstaller.ui.NulvixUiState
import com.nulvix.uninstaller.ui.components.AppIconBadge
import com.nulvix.uninstaller.ui.components.DeviceStorageHeader
import com.nulvix.uninstaller.ui.components.EmptyStateCard
import com.nulvix.uninstaller.ui.components.GuidedPermissionCard
import com.nulvix.uninstaller.ui.components.SegmentedStorageBar
import com.nulvix.uninstaller.ui.components.StatusPill
import com.nulvix.uninstaller.ui.components.formatDateOrFallback
import com.nulvix.uninstaller.ui.theme.NulvixAmberBright
import com.nulvix.uninstaller.ui.theme.NulvixAmberContainer
import com.nulvix.uninstaller.ui.theme.NulvixBg
import com.nulvix.uninstaller.ui.theme.NulvixBorder
import com.nulvix.uninstaller.ui.theme.NulvixCardElevated
import com.nulvix.uninstaller.ui.theme.NulvixCyan
import com.nulvix.uninstaller.ui.theme.NulvixCyanBright
import com.nulvix.uninstaller.ui.theme.NulvixCyanContainer
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldBright
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldContainer
import com.nulvix.uninstaller.ui.theme.NulvixOnCyan
import com.nulvix.uninstaller.ui.theme.NulvixRoseBright
import com.nulvix.uninstaller.ui.theme.NulvixRoseContainer
import com.nulvix.uninstaller.ui.theme.NulvixSurface
import com.nulvix.uninstaller.ui.theme.NulvixSurfaceVariant
import com.nulvix.uninstaller.ui.theme.NulvixTextMuted
import com.nulvix.uninstaller.ui.theme.NulvixTextPrimary
import com.nulvix.uninstaller.ui.theme.NulvixTextSecondary

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AppsTabScreen(
    state: NulvixUiState,
    onSearchChange: (String) -> Unit,
    onSelectFilter: (AppsFilter) -> Unit,
    onToggleUnused30Days: () -> Unit,
    onSelectSort: (AppSortOption) -> Unit,
    onToggleSelection: (String) -> Unit,
    onSelectAllVisible: (List<InstalledAndroidApp>) -> Unit,
    onClearSelection: () -> Unit,
    onSetBackupBeforeBatch: (Boolean) -> Unit,
    onRequestBatchUninstall: () -> Unit,
    onInspectApp: (InstalledAndroidApp) -> Unit,
    onBackupApk: (InstalledAndroidApp) -> Unit,
    onUninstallApp: (InstalledAndroidApp) -> Unit,
    onOpenUsageSettings: () -> Unit
) {
    val filteredApps = remember(
        state.installedApps,
        state.searchQuery,
        state.appsFilter,
        state.unused30DaysOnly,
        state.appsSort
    ) {
        AppQueryEngine.filterAndSortApps(
            apps = state.installedApps,
            query = state.searchQuery,
            filter = state.appsFilter,
            unused30DaysOnly = state.unused30DaysOnly,
            sort = state.appsSort
        )
    }

    val userAppCount = remember(state.installedApps) {
        state.installedApps.count { !it.isSystemApp }
    }
    var sortMenuExpanded by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 14.dp)
    ) {
        LazyColumn(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            contentPadding = PaddingValues(top = 10.dp, bottom = 18.dp)
        ) {
            item(key = "storage_header") {
                DeviceStorageHeader(
                    storage = state.deviceStorage,
                    totalAppCount = state.installedApps.size,
                    userAppCount = userAppCount,
                    vaultCount = state.vaultEntries.size
                )
            }

            if (!state.hasUsageStatsAccess) {
                item(key = "usage_permission") {
                    GuidedPermissionCard(
                        icon = Icons.Rounded.QueryStats,
                        title = stringResource(R.string.perm_usage_title),
                        body = stringResource(R.string.perm_usage_body),
                        actionLabel = stringResource(R.string.perm_usage_action),
                        onAction = onOpenUsageSettings,
                        accentColor = NulvixAmberBright,
                        containerColor = NulvixAmberContainer
                    )
                }
            }

            item(key = "search_and_filters") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = state.searchQuery,
                        onValueChange = onSearchChange,
                        singleLine = true,
                        leadingIcon = {
                            Icon(Icons.Rounded.Search, contentDescription = null, tint = NulvixTextMuted)
                        },
                        trailingIcon = {
                            if (state.searchQuery.isNotEmpty()) {
                                IconButton(
                                    onClick = { onSearchChange("") },
                                    modifier = Modifier.size(48.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Close,
                                        contentDescription = stringResource(R.string.action_clear),
                                        tint = NulvixTextMuted
                                    )
                                }
                            }
                        },
                        placeholder = {
                            Text(
                                text = stringResource(R.string.apps_search_hint),
                                style = MaterialTheme.typography.bodyMedium,
                                color = NulvixTextMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        },
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = NulvixCyan,
                            unfocusedBorderColor = NulvixBorder,
                            focusedContainerColor = NulvixSurface,
                            unfocusedContainerColor = NulvixSurface,
                            focusedTextColor = NulvixTextPrimary,
                            unfocusedTextColor = NulvixTextPrimary
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )

                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val chips = listOf(
                            AppsFilter.User to stringResource(R.string.apps_filter_user),
                            AppsFilter.All to "${stringResource(R.string.apps_filter_all)} (${state.installedApps.size})",
                            AppsFilter.Large100Mb to stringResource(R.string.apps_filter_large),
                            AppsFilter.System to stringResource(R.string.apps_filter_system)
                        )
                        chips.forEach { (filter, label) ->
                            FilterChip(
                                selected = state.appsFilter == filter,
                                onClick = { onSelectFilter(filter) },
                                label = { Text(label, style = MaterialTheme.typography.labelMedium) },
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = NulvixSurface,
                                    labelColor = NulvixTextSecondary,
                                    selectedContainerColor = NulvixCyanContainer,
                                    selectedLabelColor = NulvixCyanBright
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = state.appsFilter == filter,
                                    borderColor = NulvixBorder,
                                    selectedBorderColor = NulvixCyan.copy(alpha = 0.6f)
                                ),
                                modifier = Modifier.heightIn(min = 40.dp)
                            )
                        }

                        FilterChip(
                            selected = state.unused30DaysOnly,
                            onClick = onToggleUnused30Days,
                            label = {
                                Text(
                                    text = stringResource(R.string.apps_filter_unused_30d),
                                    style = MaterialTheme.typography.labelMedium
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = NulvixSurface,
                                labelColor = NulvixTextSecondary,
                                selectedContainerColor = NulvixAmberContainer,
                                selectedLabelColor = NulvixAmberBright
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = state.unused30DaysOnly,
                                borderColor = NulvixBorder,
                                selectedBorderColor = NulvixAmberBright.copy(alpha = 0.6f)
                            ),
                            modifier = Modifier.heightIn(min = 40.dp)
                        )

                        Box {
                            FilterChip(
                                selected = true,
                                onClick = { sortMenuExpanded = true },
                                leadingIcon = {
                                    Icon(
                                        imageVector = Icons.Rounded.Sort,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                },
                                trailingIcon = {
                                    Icon(
                                        imageVector = Icons.Rounded.ArrowDropDown,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp)
                                    )
                                },
                                label = {
                                    Text(
                                        text = sortLabel(state.appsSort),
                                        style = MaterialTheme.typography.labelMedium
                                    )
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = NulvixCardElevated,
                                    selectedLabelColor = NulvixTextPrimary,
                                    selectedLeadingIconColor = NulvixCyanBright,
                                    selectedTrailingIconColor = NulvixTextSecondary
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = true,
                                    selectedBorderColor = NulvixBorder
                                ),
                                modifier = Modifier.heightIn(min = 40.dp)
                            )
                            DropdownMenu(
                                expanded = sortMenuExpanded,
                                onDismissRequest = { sortMenuExpanded = false },
                                containerColor = NulvixSurfaceVariant
                            ) {
                                AppSortOption.entries.forEach { option ->
                                    DropdownMenuItem(
                                        text = {
                                            Text(
                                                text = sortLabel(option),
                                                color = if (state.appsSort == option) NulvixCyanBright else NulvixTextPrimary
                                            )
                                        },
                                        onClick = {
                                            onSelectSort(option)
                                            sortMenuExpanded = false
                                        }
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (state.unused30DaysOnly && !state.hasUsageStatsAccess) {
                item(key = "unused_needs_permission") {
                    EmptyStateCard(
                        icon = Icons.Rounded.QueryStats,
                        title = "Usage Access Needed for Unused Apps",
                        body = "Android requires Usage Access before any app can see when apps were last opened. Grant Usage Access to detect apps unused for 30+ days.",
                        actionLabel = stringResource(R.string.perm_usage_action),
                        onAction = onOpenUsageSettings
                    )
                }
            } else if (filteredApps.isEmpty() && !state.isLoadingApps) {
                item(key = "apps_empty") {
                    EmptyStateCard(
                        icon = Icons.Rounded.Apps,
                        title = "No Matching Apps",
                        body = if (state.searchQuery.isNotBlank() || state.unused30DaysOnly) {
                            "Try clearing your search query or switching back to User / All apps."
                        } else {
                            "Tap Refresh in the top bar to reload installed Android packages."
                        }
                    )
                }
            } else {
                items(filteredApps, key = { it.packageName }) { app ->
                    AppStorageCard(
                        app = app,
                        selected = app.packageName in state.selectedPackages,
                        onToggleSelect = { onToggleSelection(app.packageName) },
                        onInspect = { onInspectApp(app) },
                        onBackup = { onBackupApk(app) },
                        onUninstall = { onUninstallApp(app) }
                    )
                }
            }
        }

        if (state.selectedPackages.isNotEmpty()) {
            Surface(
                color = NulvixCardElevated,
                border = BorderStroke(1.dp, NulvixCyan.copy(alpha = 0.45f)),
                shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${state.selectedPackages.size} app(s) selected",
                            style = MaterialTheme.typography.titleSmall,
                            color = NulvixCyanBright
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            TextButton(
                                onClick = { onSelectAllVisible(filteredApps) },
                                modifier = Modifier.heightIn(min = 48.dp)
                            ) {
                                Text(stringResource(R.string.action_select_all), color = NulvixCyanBright)
                            }
                            TextButton(
                                onClick = onClearSelection,
                                modifier = Modifier.heightIn(min = 48.dp)
                            ) {
                                Text(stringResource(R.string.action_clear), color = NulvixTextSecondary)
                            }
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                            .clickable { onSetBackupBeforeBatch(!state.backupBeforeBatchUninstall) },
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = stringResource(R.string.apps_batch_backup_toggle),
                            style = MaterialTheme.typography.bodySmall,
                            color = NulvixTextPrimary,
                            modifier = Modifier.weight(1f)
                        )
                        Switch(
                            checked = state.backupBeforeBatchUninstall,
                            onCheckedChange = onSetBackupBeforeBatch,
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = NulvixOnCyan,
                                checkedTrackColor = NulvixCyan
                            )
                        )
                    }

                    Button(
                        onClick = onRequestBatchUninstall,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = NulvixRoseContainer,
                            contentColor = NulvixRoseBright
                        ),
                        border = BorderStroke(1.dp, NulvixRoseBright.copy(alpha = 0.5f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.DeleteOutline,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "${stringResource(R.string.apps_batch_uninstall_action)} (${state.selectedPackages.size})",
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun sortLabel(option: AppSortOption): String = when (option) {
    AppSortOption.SizeDesc -> stringResource(R.string.apps_sort_size)
    AppSortOption.NameAsc -> stringResource(R.string.apps_sort_name)
    AppSortOption.LastUsedOldest -> stringResource(R.string.apps_sort_last_used)
    AppSortOption.RecentlyInstalled -> stringResource(R.string.apps_sort_recent)
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AppStorageCard(
    app: InstalledAndroidApp,
    selected: Boolean,
    onToggleSelect: () -> Unit,
    onInspect: () -> Unit,
    onBackup: () -> Unit,
    onUninstall: () -> Unit
) {
    val isLockedSystem = app.isSystemApp || AndroidSafetyGuard.isCriticalSystemPackage(app.packageName)

    Card(
        colors = CardDefaults.cardColors(containerColor = NulvixSurface),
        border = BorderStroke(1.dp, if (selected) NulvixCyan else NulvixBorder),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier.size(48.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Checkbox(
                        checked = selected,
                        enabled = !isLockedSystem,
                        onCheckedChange = { onToggleSelect() },
                        colors = CheckboxDefaults.colors(
                            checkedColor = NulvixCyan,
                            checkmarkColor = NulvixOnCyan,
                            uncheckedColor = NulvixTextMuted
                        )
                    )
                }

                AppIconBadge(
                    packageName = app.packageName,
                    displayName = app.displayName,
                    size = 40.dp
                )

                Spacer(Modifier.width(10.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = app.displayName,
                        style = MaterialTheme.typography.titleSmall,
                        color = NulvixTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${app.packageName} • v${app.versionName}",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        color = NulvixTextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Spacer(Modifier.width(6.dp))

                StatusPill(
                    text = AppQueryEngine.formatBytes(app.totalSizeBytes),
                    fg = NulvixCyanBright,
                    bg = NulvixCyanContainer
                )
            }

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                StatusPill(
                    text = app.installSourceLabel,
                    fg = if (app.isSystemApp) NulvixTextSecondary else NulvixEmeraldBright,
                    bg = if (app.isSystemApp) NulvixSurfaceVariant else NulvixEmeraldContainer
                )
                if (app.isSplitApk) {
                    StatusPill(
                        text = if (app.splitCount > 0) {
                            "${stringResource(R.string.apps_badge_split_apk)} (${app.splitCount})"
                        } else {
                            stringResource(R.string.apps_badge_split_apk)
                        },
                        fg = NulvixAmberBright,
                        bg = NulvixAmberContainer
                    )
                }
                if (app.lastUsedTimeMs > 0L) {
                    StatusPill(
                        text = "Used ${formatDateOrFallback(app.lastUsedTimeMs, "")}",
                        fg = NulvixTextSecondary,
                        bg = NulvixSurfaceVariant
                    )
                }
            }

            SegmentedStorageBar(
                apkBytes = app.apkSizeBytes,
                dataBytes = app.dataSizeBytes,
                cacheBytes = app.cacheSizeBytes
            )

            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onInspect,
                    border = BorderStroke(1.dp, NulvixBorder),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.Info, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(stringResource(R.string.action_inspect), style = MaterialTheme.typography.labelMedium)
                }

                OutlinedButton(
                    onClick = onBackup,
                    border = BorderStroke(1.dp, NulvixBorder),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(stringResource(R.string.action_backup_apk), style = MaterialTheme.typography.labelMedium)
                }

                Button(
                    onClick = onUninstall,
                    enabled = !isLockedSystem,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NulvixRoseContainer,
                        contentColor = NulvixRoseBright,
                        disabledContainerColor = NulvixSurfaceVariant,
                        disabledContentColor = NulvixTextMuted
                    ),
                    border = if (!isLockedSystem) BorderStroke(1.dp, NulvixRoseBright.copy(alpha = 0.4f)) else null,
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(
                        imageVector = if (isLockedSystem) Icons.Rounded.Lock else Icons.Rounded.DeleteOutline,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(Modifier.width(5.dp))
                    Text(
                        text = if (isLockedSystem) "System" else stringResource(R.string.action_uninstall),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}
