package com.nulvix.uninstaller.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.FolderDelete
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SelectAll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nulvix.uninstaller.R
import com.nulvix.uninstaller.core.model.AndroidLeftoverCategory
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.AppQueryEngine
import com.nulvix.uninstaller.ui.NulvixUiState
import com.nulvix.uninstaller.ui.components.EmptyStateCard
import com.nulvix.uninstaller.ui.components.GuidedPermissionCard
import com.nulvix.uninstaller.ui.components.StatusPill
import com.nulvix.uninstaller.ui.theme.NulvixAmber
import com.nulvix.uninstaller.ui.theme.NulvixAmberBright
import com.nulvix.uninstaller.ui.theme.NulvixAmberContainer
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
import com.nulvix.uninstaller.ui.theme.NulvixTextMuted
import com.nulvix.uninstaller.ui.theme.NulvixTextPrimary
import com.nulvix.uninstaller.ui.theme.NulvixTextSecondary

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LeftoversTabScreen(
    state: NulvixUiState,
    onSelectCategory: (AndroidLeftoverCategory?) -> Unit,
    onScan: () -> Unit,
    onOpenAllFilesSettings: () -> Unit,
    onToggleSelection: (String) -> Unit,
    onSelectSafeVisible: (List<AndroidLeftoverItem>) -> Unit,
    onClearSelection: () -> Unit,
    onRequestDeleteItem: (AndroidLeftoverItem) -> Unit,
    onRequestBatchDelete: () -> Unit
) {
    val visibleItems = remember(state.leftoverItems, state.leftoverCategoryFilter) {
        if (state.leftoverCategoryFilter == null) {
            state.leftoverItems
        } else {
            state.leftoverItems.filter { it.category == state.leftoverCategoryFilter }
        }
    }

    val totalReclaim = remember(state.leftoverItems) {
        state.leftoverItems.sumOf { it.sizeBytes }
    }
    val selectedBytes = remember(state.leftoverItems, state.selectedLeftoverIds) {
        state.leftoverItems.filter { it.id in state.selectedLeftoverIds }.sumOf { it.sizeBytes }
    }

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
            if (!state.hasAllFilesAccess) {
                item(key = "all_files_permission") {
                    GuidedPermissionCard(
                        icon = Icons.Rounded.FolderOpen,
                        title = stringResource(R.string.perm_all_files_title),
                        body = stringResource(R.string.perm_all_files_body),
                        actionLabel = stringResource(R.string.perm_all_files_action),
                        onAction = onOpenAllFilesSettings,
                        accentColor = NulvixCyanBright,
                        containerColor = NulvixCyanContainer
                    )
                }
            }

            item(key = "leftover_scanner_header") {
                Card(
                    colors = CardDefaults.cardColors(containerColor = NulvixSurface),
                    border = BorderStroke(1.dp, NulvixBorder),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Android Residual Cleaner",
                                style = MaterialTheme.typography.titleMedium,
                                color = NulvixTextPrimary,
                                modifier = Modifier.weight(1f)
                            )
                            if (state.leftoverItems.isNotEmpty()) {
                                StatusPill(
                                    text = AppQueryEngine.formatBytes(totalReclaim),
                                    fg = NulvixAmberBright,
                                    bg = NulvixAmberContainer
                                )
                            }
                        }

                        Text(
                            text = "Scans orphaned /Android/data & /Android/obb folders, stale & duplicate Download/*.apk files, and safe empty subfolders while locking /DCIM, /Pictures, /Documents & APK Vault.",
                            style = MaterialTheme.typography.bodySmall,
                            color = NulvixTextMuted
                        )

                        FlowRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = onScan,
                                enabled = !state.isLoadingApps && !state.isScanningLeftovers,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = NulvixCyan,
                                    contentColor = NulvixOnCyan
                                ),
                                modifier = Modifier.heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Rounded.Search, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = if (state.leftoverItems.isEmpty()) {
                                        stringResource(R.string.leftovers_scan_action)
                                    } else {
                                        "Rescan (${state.leftoverItems.size})"
                                    },
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            if (visibleItems.isNotEmpty()) {
                                OutlinedButton(
                                    onClick = { onSelectSafeVisible(visibleItems) },
                                    border = BorderStroke(1.dp, NulvixEmeraldBright.copy(alpha = 0.45f)),
                                    modifier = Modifier.heightIn(min = 48.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.SelectAll,
                                        contentDescription = null,
                                        tint = NulvixEmeraldBright,
                                        modifier = Modifier.size(17.dp)
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Text(
                                        text = "Select Safe",
                                        color = NulvixEmeraldBright
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (!state.androidDataAccessible || !state.androidObbAccessible) {
                item(key = "scoped_storage_notice") {
                    Surface(
                        color = NulvixAmberContainer.copy(alpha = 0.55f),
                        border = BorderStroke(1.dp, NulvixAmber.copy(alpha = 0.4f)),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Info,
                                contentDescription = null,
                                tint = NulvixAmberBright,
                                modifier = Modifier
                                    .padding(top = 2.dp)
                                    .size(18.dp)
                            )
                            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(
                                    text = "Scoped Storage Status",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = NulvixAmberBright
                                )
                                val restrictedDirs = buildList {
                                    if (!state.androidDataAccessible) add("/Android/data")
                                    if (!state.androidObbAccessible) add("/Android/obb")
                                }.joinToString(" & ")
                                Text(
                                    text = "${stringResource(R.string.leftovers_scoped_notice)} Restricted right now: $restrictedDirs. All Files Access still unlocks Download/*.apk & empty user folders.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = NulvixTextSecondary
                                )
                            }
                        }
                    }
                }
            }

            item(key = "leftover_category_chips") {
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    val categories = listOf(
                        null to "All",
                        AndroidLeftoverCategory.OrphanAndroidData to "/Android/data",
                        AndroidLeftoverCategory.OrphanAndroidObb to "/Android/obb",
                        AndroidLeftoverCategory.StaleDownloadApk to "Stale APKs",
                        AndroidLeftoverCategory.DuplicateDownloadApk to "Duplicate APKs",
                        AndroidLeftoverCategory.EmptyDirectory to "Empty Folders"
                    )
                    categories.forEach { (category, label) ->
                        FilterChip(
                            selected = state.leftoverCategoryFilter == category,
                            onClick = { onSelectCategory(category) },
                            label = { Text(label, style = MaterialTheme.typography.labelMedium) },
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = NulvixSurface,
                                labelColor = NulvixTextSecondary,
                                selectedContainerColor = NulvixCyanContainer,
                                selectedLabelColor = NulvixCyanBright
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = state.leftoverCategoryFilter == category,
                                borderColor = NulvixBorder,
                                selectedBorderColor = NulvixCyan.copy(alpha = 0.6f)
                            ),
                            modifier = Modifier.heightIn(min = 40.dp)
                        )
                    }
                }
            }

            if (visibleItems.isEmpty() && !state.isScanningLeftovers) {
                item(key = "leftovers_empty") {
                    EmptyStateCard(
                        icon = Icons.Rounded.FolderDelete,
                        title = if (state.leftoverItems.isEmpty()) {
                            "No Leftovers Found Yet"
                        } else {
                            "No Items in This Category"
                        },
                        body = if (state.leftoverItems.isEmpty()) {
                            "Tap Scan Storage to inspect Download/*.apk installers, orphaned app directories, and empty user folders."
                        } else {
                            "Switch to All or another category chip to view other detected items."
                        },
                        actionLabel = if (state.leftoverItems.isEmpty()) stringResource(R.string.leftovers_scan_action) else null,
                        onAction = if (state.leftoverItems.isEmpty()) onScan else null
                    )
                }
            } else {
                items(visibleItems, key = { it.id }) { item ->
                    LeftoverItemCard(
                        item = item,
                        selected = item.id in state.selectedLeftoverIds,
                        onToggleSelect = { onToggleSelection(item.id) },
                        onClean = { onRequestDeleteItem(item) }
                    )
                }
            }
        }

        if (state.selectedLeftoverIds.isNotEmpty()) {
            Surface(
                color = NulvixCardElevated,
                border = BorderStroke(1.dp, NulvixRoseBright.copy(alpha = 0.45f)),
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
                            text = "${state.selectedLeftoverIds.size} selected • ${AppQueryEngine.formatBytes(selectedBytes)}",
                            style = MaterialTheme.typography.titleSmall,
                            color = NulvixTextPrimary
                        )
                        TextButton(
                            onClick = onClearSelection,
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Text(stringResource(R.string.action_clear), color = NulvixTextSecondary)
                        }
                    }

                    Button(
                        onClick = onRequestBatchDelete,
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
                            imageVector = Icons.Rounded.CleaningServices,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "${stringResource(R.string.leftovers_clean_selected)} (${state.selectedLeftoverIds.size})",
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun LeftoverItemCard(
    item: AndroidLeftoverItem,
    selected: Boolean,
    onToggleSelect: () -> Unit,
    onClean: () -> Unit
) {
    val categoryLabel = when (item.category) {
        AndroidLeftoverCategory.OrphanAndroidData -> stringResource(R.string.leftovers_cat_data)
        AndroidLeftoverCategory.OrphanAndroidObb -> stringResource(R.string.leftovers_cat_obb)
        AndroidLeftoverCategory.StaleDownloadApk -> stringResource(R.string.leftovers_cat_stale_apk)
        AndroidLeftoverCategory.DuplicateDownloadApk -> stringResource(R.string.leftovers_cat_duplicate_apk)
        AndroidLeftoverCategory.EmptyDirectory -> stringResource(R.string.leftovers_cat_empty_dir)
    }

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
                        onCheckedChange = { onToggleSelect() },
                        colors = CheckboxDefaults.colors(
                            checkedColor = NulvixCyan,
                            checkmarkColor = NulvixOnCyan,
                            uncheckedColor = NulvixTextMuted
                        )
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = item.displayName,
                        style = MaterialTheme.typography.titleSmall,
                        color = NulvixTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = item.path,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp,
                        color = NulvixTextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Spacer(Modifier.width(8.dp))

                StatusPill(
                    text = if (item.sizeBytes > 0L) AppQueryEngine.formatBytes(item.sizeBytes) else "0 B",
                    fg = NulvixAmberBright,
                    bg = NulvixAmberContainer
                )
            }

            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                StatusPill(
                    text = categoryLabel,
                    fg = NulvixCyanBright,
                    bg = NulvixCyanContainer
                )
                StatusPill(
                    text = if (item.isDirectory) "Folder" else "APK File",
                    fg = NulvixEmeraldBright,
                    bg = NulvixEmeraldContainer
                )
            }

            Text(
                text = item.reason,
                style = MaterialTheme.typography.bodySmall,
                color = NulvixTextSecondary
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End
            ) {
                Button(
                    onClick = onClean,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NulvixRoseContainer,
                        contentColor = NulvixRoseBright
                    ),
                    border = BorderStroke(1.dp, NulvixRoseBright.copy(alpha = 0.4f)),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.DeleteOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Clean", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
