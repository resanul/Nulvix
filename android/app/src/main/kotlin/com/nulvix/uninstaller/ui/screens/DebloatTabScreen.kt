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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Restore
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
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
import com.nulvix.uninstaller.core.debloat.AndroidDebloatCatalog
import com.nulvix.uninstaller.core.model.DebloatCandidate
import com.nulvix.uninstaller.core.model.DebloatHistoryEntry
import com.nulvix.uninstaller.core.model.DebloatSafetyTier
import com.nulvix.uninstaller.ui.NulvixUiState
import com.nulvix.uninstaller.ui.components.EmptyStateCard
import com.nulvix.uninstaller.ui.components.StatusPill
import com.nulvix.uninstaller.ui.components.formatDateOrFallback
import com.nulvix.uninstaller.ui.theme.NulvixAmber
import com.nulvix.uninstaller.ui.theme.NulvixAmberBright
import com.nulvix.uninstaller.ui.theme.NulvixAmberContainer
import com.nulvix.uninstaller.ui.theme.NulvixBorder
import com.nulvix.uninstaller.ui.theme.NulvixCardElevated
import com.nulvix.uninstaller.ui.theme.NulvixCyan
import com.nulvix.uninstaller.ui.theme.NulvixCyanBright
import com.nulvix.uninstaller.ui.theme.NulvixCyanContainer
import com.nulvix.uninstaller.ui.theme.NulvixEmerald
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldBright
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldContainer
import com.nulvix.uninstaller.ui.theme.NulvixOnCyan
import com.nulvix.uninstaller.ui.theme.NulvixRose
import com.nulvix.uninstaller.ui.theme.NulvixRoseBright
import com.nulvix.uninstaller.ui.theme.NulvixRoseContainer
import com.nulvix.uninstaller.ui.theme.NulvixSurface
import com.nulvix.uninstaller.ui.theme.NulvixSurfaceVariant
import com.nulvix.uninstaller.ui.theme.NulvixTextMuted
import com.nulvix.uninstaller.ui.theme.NulvixTextPrimary
import com.nulvix.uninstaller.ui.theme.NulvixTextSecondary
import java.util.Locale

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun DebloatTabScreen(
    state: NulvixUiState,
    onSearchChange: (String) -> Unit,
    onSelectTier: (DebloatSafetyTier?) -> Unit,
    onSelectOem: (String?) -> Unit,
    onToggleSelection: (String) -> Unit,
    onClearSelection: () -> Unit,
    onExportBatchScript: () -> Unit,
    onCopyUninstall: (String, String) -> Unit,
    onCopyRestore: (String) -> Unit,
    onOpenShizukuGuide: () -> Unit,
    onClearHistory: () -> Unit
) {
    val oemScopes = remember { AndroidDebloatCatalog.distinctOemScopes() }
    var historyExpanded by remember { mutableStateOf(false) }

    val visibleCandidates = remember(
        state.debloatCandidates,
        state.debloatSearchQuery,
        state.debloatTierFilter,
        state.debloatOemFilter
    ) {
        val q = state.debloatSearchQuery.trim().lowercase(Locale.ROOT)
        state.debloatCandidates.filter { candidate ->
            val matchesTier = state.debloatTierFilter == null || candidate.safetyTier == state.debloatTierFilter
            val matchesOem = state.debloatOemFilter == null || candidate.oemScope == state.debloatOemFilter
            val matchesQuery = q.isEmpty() ||
                candidate.displayName.lowercase(Locale.ROOT).contains(q) ||
                candidate.packageName.lowercase(Locale.ROOT).contains(q) ||
                candidate.oemScope.lowercase(Locale.ROOT).contains(q) ||
                candidate.description.lowercase(Locale.ROOT).contains(q)
            matchesTier && matchesOem && matchesQuery
        }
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
            item(key = "debloat_header") {
                Card(
                    colors = CardDefaults.cardColors(containerColor = NulvixSurface),
                    border = BorderStroke(
                        1.dp,
                        if (state.isShizukuInstalled) NulvixEmerald.copy(alpha = 0.5f) else NulvixBorder
                    ),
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
                            Text(
                                text = "Rootless ADB / Shizuku Debloater",
                                style = MaterialTheme.typography.titleMedium,
                                color = NulvixTextPrimary,
                                modifier = Modifier.weight(1f)
                            )
                            Spacer(Modifier.width(8.dp))
                            StatusPill(
                                text = if (state.isShizukuInstalled) "Shizuku Detected" else "ADB Ready",
                                fg = if (state.isShizukuInstalled) NulvixEmeraldBright else NulvixCyanBright,
                                bg = if (state.isShizukuInstalled) NulvixEmeraldContainer else NulvixCyanContainer
                            )
                        }
                        Text(
                            text = "Generates safe pm uninstall --user 0 commands and batch .sh scripts without root. Critical OS packages remain permanently locked.",
                            style = MaterialTheme.typography.bodySmall,
                            color = NulvixTextMuted
                        )
                        OutlinedButton(
                            onClick = onOpenShizukuGuide,
                            border = BorderStroke(1.dp, NulvixCyan.copy(alpha = 0.45f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Terminal,
                                contentDescription = null,
                                tint = NulvixCyanBright,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = stringResource(R.string.debloat_guide_button),
                                color = NulvixCyanBright,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }
            }

            item(key = "debloat_filters") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = state.debloatSearchQuery,
                        onValueChange = onSearchChange,
                        singleLine = true,
                        leadingIcon = {
                            Icon(Icons.Rounded.Search, contentDescription = null, tint = NulvixTextMuted)
                        },
                        trailingIcon = {
                            if (state.debloatSearchQuery.isNotEmpty()) {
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
                                text = stringResource(R.string.debloat_search_hint),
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
                        val tierChips = listOf(
                            null to "All",
                            DebloatSafetyTier.Safe to stringResource(R.string.debloat_tier_safe),
                            DebloatSafetyTier.Review to stringResource(R.string.debloat_tier_review),
                            DebloatSafetyTier.Protected to stringResource(R.string.debloat_tier_protected)
                        )
                        tierChips.forEach { (tier, label) ->
                            FilterChip(
                                selected = state.debloatTierFilter == tier,
                                onClick = { onSelectTier(tier) },
                                label = { Text(label, style = MaterialTheme.typography.labelMedium) },
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = NulvixSurface,
                                    labelColor = NulvixTextSecondary,
                                    selectedContainerColor = NulvixCyanContainer,
                                    selectedLabelColor = NulvixCyanBright
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = state.debloatTierFilter == tier,
                                    borderColor = NulvixBorder,
                                    selectedBorderColor = NulvixCyan.copy(alpha = 0.6f)
                                ),
                                modifier = Modifier.heightIn(min = 40.dp)
                            )
                        }
                    }

                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        item(key = "oem_all") {
                            FilterChip(
                                selected = state.debloatOemFilter == null,
                                onClick = { onSelectOem(null) },
                                label = {
                                    Text(
                                        text = stringResource(R.string.debloat_oem_all),
                                        style = MaterialTheme.typography.labelMedium
                                    )
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = NulvixSurface,
                                    labelColor = NulvixTextSecondary,
                                    selectedContainerColor = NulvixEmeraldContainer,
                                    selectedLabelColor = NulvixEmeraldBright
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = state.debloatOemFilter == null,
                                    borderColor = NulvixBorder,
                                    selectedBorderColor = NulvixEmerald.copy(alpha = 0.6f)
                                ),
                                modifier = Modifier.heightIn(min = 40.dp)
                            )
                        }
                        items(oemScopes, key = { it }) { scope ->
                            FilterChip(
                                selected = state.debloatOemFilter == scope,
                                onClick = { onSelectOem(scope) },
                                label = { Text(scope, style = MaterialTheme.typography.labelMedium) },
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = NulvixSurface,
                                    labelColor = NulvixTextSecondary,
                                    selectedContainerColor = NulvixEmeraldContainer,
                                    selectedLabelColor = NulvixEmeraldBright
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = state.debloatOemFilter == scope,
                                    borderColor = NulvixBorder,
                                    selectedBorderColor = NulvixEmerald.copy(alpha = 0.6f)
                                ),
                                modifier = Modifier.heightIn(min = 40.dp)
                            )
                        }
                    }
                }
            }

            if (state.debloatHistory.isNotEmpty()) {
                item(key = "debloat_history") {
                    DebloatHistorySection(
                        history = state.debloatHistory,
                        expanded = historyExpanded,
                        onToggleExpanded = { historyExpanded = !historyExpanded },
                        onCopyRestore = onCopyRestore,
                        onClearHistory = onClearHistory
                    )
                }
            }

            if (visibleCandidates.isEmpty()) {
                item(key = "debloat_empty") {
                    EmptyStateCard(
                        icon = Icons.Rounded.CleaningServices,
                        title = "No Debloat Presets Match",
                        body = "Try resetting your OEM or safety tier filter to view all curated Android debloat entries."
                    )
                }
            } else {
                items(visibleCandidates, key = { it.id }) { candidate ->
                    DebloatCandidateCard(
                        item = candidate,
                        selected = candidate.packageName in state.selectedDebloatPackages,
                        onToggleSelect = { onToggleSelection(candidate.packageName) },
                        onCopyUninstall = { onCopyUninstall(candidate.packageName, candidate.displayName) },
                        onCopyRestore = { onCopyRestore(candidate.packageName) }
                    )
                }
            }
        }

        if (state.selectedDebloatPackages.isNotEmpty()) {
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
                            text = "${state.selectedDebloatPackages.size} debloat target(s) selected",
                            style = MaterialTheme.typography.titleSmall,
                            color = NulvixCyanBright
                        )
                        TextButton(
                            onClick = onClearSelection,
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Text(stringResource(R.string.action_clear), color = NulvixTextSecondary)
                        }
                    }

                    Button(
                        onClick = onExportBatchScript,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = NulvixCyan,
                            contentColor = NulvixOnCyan
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Share,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "${stringResource(R.string.debloat_export_script)} (${state.selectedDebloatPackages.size})",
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
private fun DebloatCandidateCard(
    item: DebloatCandidate,
    selected: Boolean,
    onToggleSelect: () -> Unit,
    onCopyUninstall: () -> Unit,
    onCopyRestore: () -> Unit
) {
    val isProtected = item.safetyTier == DebloatSafetyTier.Protected
    val (badgeFg, badgeBg, badgeLabel) = when (item.safetyTier) {
        DebloatSafetyTier.Safe -> Triple(NulvixEmeraldBright, NulvixEmeraldContainer, "Safe to Remove")
        DebloatSafetyTier.Review -> Triple(NulvixAmberBright, NulvixAmberContainer, "Review First")
        DebloatSafetyTier.Protected -> Triple(NulvixRoseBright, NulvixRoseContainer, "OS Protected")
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
                if (!isProtected) {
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
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = item.displayName,
                        style = MaterialTheme.typography.titleSmall,
                        color = NulvixTextPrimary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${item.packageName} • ${item.oemScope}",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        color = NulvixTextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                StatusPill(text = badgeLabel, fg = badgeFg, bg = badgeBg)
                if (item.isInstalled) {
                    StatusPill(
                        text = "Installed on Device",
                        fg = NulvixCyanBright,
                        bg = NulvixCyanContainer
                    )
                }
            }

            Text(
                text = item.description,
                style = MaterialTheme.typography.bodySmall,
                color = NulvixTextSecondary
            )

            if (isProtected) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.padding(top = 2.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Lock,
                        contentDescription = null,
                        tint = NulvixRoseBright,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Locked by AndroidSafetyGuard — cannot be uninstalled or scripted",
                        style = MaterialTheme.typography.labelSmall,
                        color = NulvixRoseBright
                    )
                }
            } else {
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onCopyUninstall,
                        border = BorderStroke(1.dp, NulvixCyan.copy(alpha = 0.45f)),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        modifier = Modifier.heightIn(min = 48.dp)
                    ) {
                        Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(15.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = stringResource(R.string.debloat_copy_cmd),
                            style = MaterialTheme.typography.labelMedium,
                            color = NulvixCyanBright
                        )
                    }

                    OutlinedButton(
                        onClick = onCopyRestore,
                        border = BorderStroke(1.dp, NulvixBorder),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        modifier = Modifier.heightIn(min = 48.dp)
                    ) {
                        Icon(Icons.Rounded.Restore, contentDescription = null, modifier = Modifier.size(15.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = stringResource(R.string.debloat_copy_restore),
                            style = MaterialTheme.typography.labelMedium
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DebloatHistorySection(
    history: List<DebloatHistoryEntry>,
    expanded: Boolean,
    onToggleExpanded: () -> Unit,
    onCopyRestore: (String) -> Unit,
    onClearHistory: () -> Unit
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = NulvixCardElevated),
        border = BorderStroke(1.dp, NulvixBorder),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
                    .clickable(onClick = onToggleExpanded),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.History,
                        contentDescription = null,
                        tint = NulvixCyanBright,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "${stringResource(R.string.debloat_history_title)} (${history.size})",
                        style = MaterialTheme.typography.titleSmall,
                        color = NulvixTextPrimary
                    )
                }
                Icon(
                    imageVector = if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                    contentDescription = null,
                    tint = NulvixTextSecondary
                )
            }

            if (expanded) {
                Column(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(top = 8.dp)
                ) {
                    history.take(10).forEach { entry ->
                        Surface(
                            color = NulvixSurface,
                            border = BorderStroke(1.dp, NulvixBorder),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .padding(end = 8.dp)
                                ) {
                                    Text(
                                        text = entry.displayName,
                                        style = MaterialTheme.typography.labelLarge,
                                        color = NulvixTextPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${entry.packageName} • ${formatDateOrFallback(entry.recordedAtMs, "")}",
                                        fontFamily = FontFamily.Monospace,
                                        fontSize = 10.sp,
                                        color = NulvixTextMuted,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                OutlinedButton(
                                    onClick = { onCopyRestore(entry.packageName) },
                                    border = BorderStroke(1.dp, NulvixEmerald.copy(alpha = 0.45f)),
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                                    modifier = Modifier.heightIn(min = 48.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Restore,
                                        contentDescription = null,
                                        tint = NulvixEmeraldBright,
                                        modifier = Modifier.size(15.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = "Restore",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = NulvixEmeraldBright
                                    )
                                }
                            }
                        }
                    }

                    TextButton(
                        onClick = onClearHistory,
                        modifier = Modifier
                            .align(Alignment.End)
                            .heightIn(min = 48.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.DeleteSweep,
                            contentDescription = null,
                            tint = NulvixRoseBright,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(6.dp))
                        Text("Clear History", color = NulvixRoseBright)
                    }
                }
            }
        }
    }
}
