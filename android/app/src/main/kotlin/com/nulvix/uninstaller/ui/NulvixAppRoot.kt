package com.nulvix.uninstaller.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.FolderDelete
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.DebloatCandidate
import com.nulvix.uninstaller.core.model.DebloatSafetyTier
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.platform.AndroidPackageRepository
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import com.nulvix.uninstaller.ui.theme.NulvixAmber
import com.nulvix.uninstaller.ui.theme.NulvixAmberBright
import com.nulvix.uninstaller.ui.theme.NulvixBg
import com.nulvix.uninstaller.ui.theme.NulvixBorder
import com.nulvix.uninstaller.ui.theme.NulvixCyan
import com.nulvix.uninstaller.ui.theme.NulvixCyanBright
import com.nulvix.uninstaller.ui.theme.NulvixEmerald
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldBright
import com.nulvix.uninstaller.ui.theme.NulvixRose
import com.nulvix.uninstaller.ui.theme.NulvixRoseBright
import com.nulvix.uninstaller.ui.theme.NulvixSurface
import com.nulvix.uninstaller.ui.theme.NulvixSurfaceVariant
import com.nulvix.uninstaller.ui.theme.NulvixTextMuted
import com.nulvix.uninstaller.ui.theme.NulvixTextPrimary
import com.nulvix.uninstaller.ui.theme.NulvixTheme
import java.io.File

@Composable
fun NulvixAppRoot(viewModel: NulvixViewModel = viewModel()) {
    val state by viewModel.state.collectAsState()
    val context = LocalContext.current

    NulvixScaffoldContent(
        state = state,
        onSelectTab = viewModel::selectTab,
        onRefresh = viewModel::refreshAll,
        onSearchChange = viewModel::updateSearch,
        onSelectAppsFilter = viewModel::selectAppsFilter,
        onToggleAppSelection = viewModel::togglePackageSelection,
        onUninstallApp = { AndroidPackageRepository.launchSystemUninstall(context, it.packageName) },
        onBatchUninstall = viewModel::batchUninstallSelected,
        onBackupApk = viewModel::backupApk,
        onInspectIntegrity = viewModel::inspectIntegrity,
        onOpenUsageSettings = { AndroidPackageRepository.openUsageStatsSettings(context) },
        onSelectDebloatTier = viewModel::selectDebloatTier,
        onCopyAdbUninstall = viewModel::copyAdbUninstall,
        onCopyAdbRestore = viewModel::copyAdbRestore,
        onScanLeftovers = viewModel::scanLeftovers,
        onDeleteLeftover = viewModel::deleteLeftover,
        onReinstallVaultApk = { AndroidPackageRepository.launchApkInstall(context, File(it.apkPath)) },
        onVerifyVirusTotal = { sha ->
            AndroidPackageRepository.openUrl(context, ApkVaultManager.virusTotalUrl(sha))
        },
        onDeleteVaultEntry = viewModel::deleteVaultEntry,
        onDismissBanner = viewModel::clearBanner,
        onDismissIntegrity = viewModel::dismissIntegrityDialog
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NulvixScaffoldContent(
    state: NulvixUiState,
    onSelectTab: (NulvixMobileTab) -> Unit,
    onRefresh: () -> Unit,
    onSearchChange: (String) -> Unit,
    onSelectAppsFilter: (AppsFilter) -> Unit,
    onToggleAppSelection: (String) -> Unit,
    onUninstallApp: (InstalledAndroidApp) -> Unit,
    onBatchUninstall: () -> Unit,
    onBackupApk: (InstalledAndroidApp) -> Unit,
    onInspectIntegrity: (InstalledAndroidApp) -> Unit,
    onOpenUsageSettings: () -> Unit,
    onSelectDebloatTier: (DebloatSafetyTier?) -> Unit,
    onCopyAdbUninstall: (String) -> Unit,
    onCopyAdbRestore: (String) -> Unit,
    onScanLeftovers: () -> Unit,
    onDeleteLeftover: (AndroidLeftoverItem) -> Unit,
    onReinstallVaultApk: (ApkVaultEntry) -> Unit,
    onVerifyVirusTotal: (String) -> Unit,
    onDeleteVaultEntry: (ApkVaultEntry) -> Unit,
    onDismissBanner: () -> Unit,
    onDismissIntegrity: () -> Unit
) {
    Scaffold(
        containerColor = NulvixBg,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = NulvixSurface,
                    titleContentColor = NulvixTextPrimary
                ),
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(NulvixCyan),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("N", fontWeight = FontWeight.Black, color = Color(0xFF04101B), fontSize = 16.sp)
                        }
                        Column {
                            Text("Nulvix Mobile", fontWeight = FontWeight.Bold, fontSize = 17.sp)
                            Text(
                                "Clean Android Uninstaller • v0.1.0",
                                fontSize = 11.sp,
                                color = NulvixTextMuted
                            )
                        }
                    }
                },
                actions = {
                    IconButton(onClick = onRefresh) {
                        Icon(Icons.Rounded.Refresh, contentDescription = "Refresh apps", tint = NulvixCyanBright)
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(containerColor = NulvixSurface, contentColor = NulvixTextPrimary) {
                val navItems = listOf(
                    Triple(NulvixMobileTab.Apps, "Apps", Icons.Rounded.Apps),
                    Triple(NulvixMobileTab.Debloat, "Debloat", Icons.Rounded.CleaningServices),
                    Triple(NulvixMobileTab.Leftovers, "Leftovers", Icons.Rounded.FolderDelete),
                    Triple(NulvixMobileTab.Vault, "Vault", Icons.Rounded.Shield)
                )
                navItems.forEach { (tab, label, icon) ->
                    NavigationBarItem(
                        selected = state.activeTab == tab,
                        onClick = { onSelectTab(tab) },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label, fontSize = 11.sp) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = NulvixCyanBright,
                            selectedTextColor = NulvixCyanBright,
                            unselectedIconColor = NulvixTextMuted,
                            unselectedTextColor = NulvixTextMuted,
                            indicatorColor = Color(0xFF0E3A4D)
                        )
                    )
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(NulvixBg)
        ) {
            if (state.isLoadingApps || state.isScanningLeftovers) {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = NulvixCyan,
                    trackColor = NulvixSurfaceVariant
                )
            }

            state.statusBanner?.let { banner ->
                Surface(
                    color = Color(0xFF0E2A38),
                    border = BorderStroke(1.dp, NulvixCyan.copy(alpha = 0.45f)),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(banner, fontSize = 12.sp, color = NulvixCyanBright, modifier = Modifier.weight(1f))
                        TextButton(onClick = onDismissBanner) {
                            Text("OK", color = NulvixCyanBright, fontSize = 12.sp)
                        }
                    }
                }
            }

            when (state.activeTab) {
                NulvixMobileTab.Apps -> AppsTabScreen(
                    state = state,
                    onSearchChange = onSearchChange,
                    onSelectFilter = onSelectAppsFilter,
                    onToggleSelection = onToggleAppSelection,
                    onUninstall = onUninstallApp,
                    onBatchUninstall = onBatchUninstall,
                    onBackupApk = onBackupApk,
                    onInspectIntegrity = onInspectIntegrity,
                    onOpenUsageSettings = onOpenUsageSettings
                )
                NulvixMobileTab.Debloat -> DebloatTabScreen(
                    state = state,
                    onSelectTier = onSelectDebloatTier,
                    onCopyUninstall = onCopyAdbUninstall,
                    onCopyRestore = onCopyAdbRestore
                )
                NulvixMobileTab.Leftovers -> LeftoversTabScreen(
                    state = state,
                    onScan = onScanLeftovers,
                    onDelete = onDeleteLeftover
                )
                NulvixMobileTab.Vault -> VaultTabScreen(
                    state = state,
                    onReinstall = onReinstallVaultApk,
                    onVerifyVirusTotal = onVerifyVirusTotal,
                    onDelete = onDeleteVaultEntry
                )
            }
        }
    }

    state.integrityDialogReport?.let { report ->
        IntegrityReportDialog(
            report = report,
            onVerifyVirusTotal = { report.virusTotalUrl?.let { _ -> report.apkSha256?.let(onVerifyVirusTotal) } },
            onDismiss = onDismissIntegrity
        )
    }
}

@Composable
private fun AppsTabScreen(
    state: NulvixUiState,
    onSearchChange: (String) -> Unit,
    onSelectFilter: (AppsFilter) -> Unit,
    onToggleSelection: (String) -> Unit,
    onUninstall: (InstalledAndroidApp) -> Unit,
    onBatchUninstall: () -> Unit,
    onBackupApk: (InstalledAndroidApp) -> Unit,
    onInspectIntegrity: (InstalledAndroidApp) -> Unit,
    onOpenUsageSettings: () -> Unit
) {
    val q = state.searchQuery.trim().lowercase()
    val filteredApps = state.installedApps.filter { app ->
        val matchesQuery = q.isEmpty() ||
            app.displayName.lowercase().contains(q) ||
            app.packageName.lowercase().contains(q)
        val matchesFilter = when (state.appsFilter) {
            AppsFilter.All -> true
            AppsFilter.User -> !app.isSystemApp
            AppsFilter.Large100Mb -> app.totalSizeBytes >= 100L * 1024L * 1024L
            AppsFilter.System -> app.isSystemApp
        }
        matchesQuery && matchesFilter
    }

    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        if (!state.hasUsageStatsAccess) {
            Card(
                colors = CardDefaults.cardColors(containerColor = Color(0xFF281D09)),
                border = BorderStroke(1.dp, NulvixAmber.copy(alpha = 0.4f)),
                modifier = Modifier.fillMaxWidth().padding(top = 8.dp)
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Grant Usage Access for Data & Cache Sizes", fontWeight = FontWeight.SemiBold, fontSize = 12.sp, color = NulvixAmberBright)
                        Text("Optional: unlocks exact App Data + Cache breakdown via StorageStatsManager.", fontSize = 11.sp, color = NulvixTextMuted)
                    }
                    TextButton(onClick = onOpenUsageSettings) {
                        Text("Grant", color = NulvixAmberBright, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        OutlinedTextField(
            value = state.searchQuery,
            onValueChange = onSearchChange,
            singleLine = true,
            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = NulvixTextMuted) },
            placeholder = { Text("Search app name or com.package...", fontSize = 13.sp, color = NulvixTextMuted) },
            modifier = Modifier.fillMaxWidth().padding(top = 10.dp)
        )

        LazyRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            contentPadding = PaddingValues(vertical = 8.dp)
        ) {
            val chips = listOf(
                AppsFilter.User to "User Apps",
                AppsFilter.Large100Mb to "Large (>100 MB)",
                AppsFilter.System to "System",
                AppsFilter.All to "All (${state.installedApps.size})"
            )
            items(chips) { (filter, label) ->
                FilterChip(
                    selected = state.appsFilter == filter,
                    onClick = { onSelectFilter(filter) },
                    label = { Text(label, fontSize = 12.sp) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = NulvixCyan.copy(alpha = 0.22f),
                        selectedLabelColor = NulvixCyanBright
                    )
                )
            }
        }

        if (state.selectedPackages.isNotEmpty()) {
            Button(
                onClick = onBatchUninstall,
                colors = ButtonDefaults.buttonColors(containerColor = NulvixRose, contentColor = Color.White),
                modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp)
            ) {
                Icon(Icons.Rounded.DeleteOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Uninstall Selected (${state.selectedPackages.size})", fontWeight = FontWeight.Bold)
            }
        }

        LazyColumn(
            verticalArrangement = Arrangement.spacedBy(8.dp),
            contentPadding = PaddingValues(bottom = 18.dp)
        ) {
            items(filteredApps, key = { it.packageName }) { app ->
                AppStorageCard(
                    app = app,
                    selected = app.packageName in state.selectedPackages,
                    onToggleSelect = { onToggleSelection(app.packageName) },
                    onBackup = { onBackupApk(app) },
                    onInspect = { onInspectIntegrity(app) },
                    onUninstall = { onUninstall(app) }
                )
            }
        }
    }
}

@Composable
private fun AppStorageCard(
    app: InstalledAndroidApp,
    selected: Boolean,
    onToggleSelect: () -> Unit,
    onBackup: () -> Unit,
    onInspect: () -> Unit,
    onUninstall: () -> Unit
) {
    val total = app.totalSizeBytes.coerceAtLeast(1L).toFloat()
    val apkFrac = (app.apkSizeBytes / total).coerceIn(0.05f, 1f)
    val dataFrac = (app.dataSizeBytes / total).coerceIn(0f, 1f - apkFrac)
    val cacheFrac = (1f - apkFrac - dataFrac).coerceAtLeast(0f)

    Card(
        colors = CardDefaults.cardColors(containerColor = NulvixSurface),
        border = BorderStroke(1.dp, if (selected) NulvixCyan else NulvixBorder)
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(checked = selected, onCheckedChange = { onToggleSelect() })
                Column(modifier = Modifier.weight(1f)) {
                    Text(app.displayName, fontWeight = FontWeight.Bold, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(
                        "${app.packageName} • v${app.versionName}",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        color = NulvixTextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                StatusPill(formatSize(app.totalSizeBytes), NulvixCyanBright, NulvixCyan.copy(alpha = 0.16f))
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(99.dp))
                    .background(NulvixSurfaceVariant)
            ) {
                Box(modifier = Modifier.fillMaxHeight().weight(apkFrac.coerceAtLeast(0.02f)).background(NulvixCyan))
                if (dataFrac > 0.01f) {
                    Box(modifier = Modifier.fillMaxHeight().weight(dataFrac).background(NulvixEmerald))
                }
                if (cacheFrac > 0.01f) {
                    Box(modifier = Modifier.fillMaxHeight().weight(cacheFrac).background(NulvixAmber))
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("APK ${formatSize(app.apkSizeBytes)}", fontSize = 10.sp, color = NulvixCyanBright)
                Text("Data ${formatSize(app.dataSizeBytes)}", fontSize = 10.sp, color = NulvixEmeraldBright)
                Text("Cache ${formatSize(app.cacheSizeBytes)}", fontSize = 10.sp, color = NulvixAmberBright)
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = onBackup, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                    Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Backup APK", fontSize = 11.sp)
                }
                OutlinedButton(onClick = onInspect, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                    Icon(Icons.Rounded.VerifiedUser, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("SHA-256", fontSize = 11.sp)
                }
                Spacer(Modifier.weight(1f))
                Button(
                    onClick = onUninstall,
                    enabled = !app.isSystemApp,
                    colors = ButtonDefaults.buttonColors(containerColor = NulvixRose.copy(alpha = 0.18f), contentColor = NulvixRoseBright),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                ) {
                    Text(if (app.isSystemApp) "System" else "Uninstall", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun DebloatTabScreen(
    state: NulvixUiState,
    onSelectTier: (DebloatSafetyTier?) -> Unit,
    onCopyUninstall: (String) -> Unit,
    onCopyRestore: (String) -> Unit
) {
    val visible = state.debloatCandidates.filter {
        state.debloatTierFilter == null || it.safetyTier == state.debloatTierFilter
    }

    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        Card(
            colors = CardDefaults.cardColors(containerColor = NulvixSurface),
            border = BorderStroke(1.dp, if (state.isShizukuInstalled) NulvixEmerald.copy(alpha = 0.5f) else NulvixBorder),
            modifier = Modifier.fillMaxWidth().padding(top = 10.dp)
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                    Text("Rootless ADB / Shizuku Debloater", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    StatusPill(
                        text = if (state.isShizukuInstalled) "Shizuku Detected" else "ADB Mode Ready",
                        fg = if (state.isShizukuInstalled) NulvixEmeraldBright else NulvixCyanBright,
                        bg = (if (state.isShizukuInstalled) NulvixEmerald else NulvixCyan).copy(alpha = 0.16f)
                    )
                }
                Text(
                    "Uses pm uninstall --user 0 (no root needed). Critical Android packages stay permanently locked to prevent bootloops.",
                    fontSize = 11.sp,
                    color = NulvixTextMuted
                )
            }
        }

        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(vertical = 8.dp)) {
            val filters = listOf(
                null to "All",
                DebloatSafetyTier.Safe to "Safe",
                DebloatSafetyTier.Review to "Review",
                DebloatSafetyTier.Protected to "OS Protected"
            )
            items(filters) { (tier, label) ->
                FilterChip(
                    selected = state.debloatTierFilter == tier,
                    onClick = { onSelectTier(tier) },
                    label = { Text(label, fontSize = 12.sp) }
                )
            }
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 18.dp)) {
            items(visible, key = { it.id }) { item ->
                DebloatCard(
                    item = item,
                    onCopyUninstall = { onCopyUninstall(item.packageName) },
                    onCopyRestore = { onCopyRestore(item.packageName) }
                )
            }
        }
    }
}

@Composable
private fun DebloatCard(
    item: DebloatCandidate,
    onCopyUninstall: () -> Unit,
    onCopyRestore: () -> Unit
) {
    val (badgeFg, badgeBg, badgeLabel) = when (item.safetyTier) {
        DebloatSafetyTier.Safe -> Triple(NulvixEmeraldBright, NulvixEmerald.copy(alpha = 0.16f), "Safe to Remove")
        DebloatSafetyTier.Review -> Triple(NulvixAmberBright, NulvixAmber.copy(alpha = 0.16f), "Review First")
        DebloatSafetyTier.Protected -> Triple(NulvixRoseBright, NulvixRose.copy(alpha = 0.16f), "OS Protected")
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = NulvixSurface),
        border = BorderStroke(1.dp, NulvixBorder)
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                    Text(item.displayName, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("${item.packageName} • ${item.oemScope}", fontFamily = FontFamily.Monospace, fontSize = 11.sp, color = NulvixTextMuted)
                }
                StatusPill(badgeLabel, badgeFg, badgeBg)
            }
            Text(item.description, fontSize = 12.sp, color = NulvixTextMuted)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (item.safetyTier == DebloatSafetyTier.Protected) {
                    Icon(Icons.Rounded.Lock, contentDescription = null, tint = NulvixRoseBright, modifier = Modifier.size(16.dp))
                    Text("Blocked by AndroidSafetyGuard", fontSize = 11.sp, color = NulvixRoseBright)
                } else {
                    OutlinedButton(onClick = onCopyUninstall, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                        Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(5.dp))
                        Text("Copy ADB Remove", fontSize = 11.sp)
                    }
                    OutlinedButton(onClick = onCopyRestore, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                        Text("Copy Restore", fontSize = 11.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun LeftoversTabScreen(
    state: NulvixUiState,
    onScan: () -> Unit,
    onDelete: (AndroidLeftoverItem) -> Unit
) {
    val totalReclaim = state.leftoverItems.sumOf { it.sizeBytes }

    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 10.dp)) {
        Card(
            colors = CardDefaults.cardColors(containerColor = NulvixSurface),
            border = BorderStroke(1.dp, NulvixBorder)
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Android Storage Residual Scanner", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text(
                    "Finds orphaned /Android/data & /Android/obb app folders and stale /Download/*.apk installers older than 7 days while protecting /DCIM, /Pictures & Vault.",
                    fontSize = 12.sp,
                    color = NulvixTextMuted
                )
                Button(
                    onClick = onScan,
                    colors = ButtonDefaults.buttonColors(containerColor = NulvixCyan, contentColor = Color(0xFF04101B)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        if (state.leftoverItems.isEmpty()) "Scan Android Leftovers" else "Re-Scan (${formatSize(totalReclaim)} Found)",
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        Spacer(Modifier.height(10.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 18.dp)) {
            items(state.leftoverItems, key = { it.id }) { item ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = NulvixSurface),
                    border = BorderStroke(1.dp, NulvixBorder)
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(item.displayName, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            Text(item.path, fontFamily = FontFamily.Monospace, fontSize = 10.sp, color = NulvixTextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(item.reason, fontSize = 11.sp, color = NulvixEmeraldBright)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            StatusPill(formatSize(item.sizeBytes), NulvixAmberBright, NulvixAmber.copy(alpha = 0.16f))
                            TextButton(onClick = { onDelete(item) }) {
                                Text("Clean", color = NulvixRoseBright, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun VaultTabScreen(
    state: NulvixUiState,
    onReinstall: (ApkVaultEntry) -> Unit,
    onVerifyVirusTotal: (String) -> Unit,
    onDelete: (ApkVaultEntry) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        contentPadding = PaddingValues(vertical = 10.dp)
    ) {
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = NulvixSurface),
                border = BorderStroke(1.dp, NulvixCyan.copy(alpha = 0.4f))
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("APK Rollback Vault & Signing Trust", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text(
                        "Back up any app's base APK from the Apps tab before uninstalling. Every archived APK carries a verified SHA-256 digest.",
                        fontSize = 12.sp,
                        color = NulvixTextMuted
                    )
                    Text(
                        "Nulvix Mobile v0.1.0-alpha.1 • Author: Mir Resanul Karim • No ads • No telemetry",
                        fontSize = 11.sp,
                        color = NulvixCyanBright
                    )
                }
            }
        }

        items(state.vaultEntries, key = { it.id }) { entry ->
            Card(
                colors = CardDefaults.cardColors(containerColor = NulvixSurface),
                border = BorderStroke(1.dp, NulvixBorder)
            ) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(entry.packageName, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            Text("v${entry.versionName} • ${formatSize(entry.sizeBytes)}", fontSize = 11.sp, color = NulvixTextMuted)
                        }
                        StatusPill("APK Backup", NulvixEmeraldBright, NulvixEmerald.copy(alpha = 0.16f))
                    }
                    Text("SHA-256: ${entry.sha256}", fontFamily = FontFamily.Monospace, fontSize = 10.sp, color = NulvixCyanBright)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onReinstall(entry) },
                            colors = ButtonDefaults.buttonColors(containerColor = NulvixCyan, contentColor = Color(0xFF04101B)),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                        ) {
                            Text("Reinstall", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                        OutlinedButton(
                            onClick = { onVerifyVirusTotal(entry.sha256) },
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                        ) {
                            Text("VirusTotal", fontSize = 11.sp)
                        }
                        Spacer(Modifier.weight(1f))
                        TextButton(onClick = { onDelete(entry) }) {
                            Text("Delete", color = NulvixRoseBright, fontSize = 11.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun IntegrityReportDialog(
    report: ApkIntegrityReport,
    onVerifyVirusTotal: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        containerColor = NulvixSurface,
        onDismissRequest = onDismiss,
        title = { Text("${report.displayName} Integrity", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(report.packageName, fontFamily = FontFamily.Monospace, fontSize = 12.sp, color = NulvixCyanBright)
                Text("APK SHA-256:", fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                Text(report.apkSha256 ?: "Unavailable", fontFamily = FontFamily.Monospace, fontSize = 11.sp, color = NulvixEmeraldBright)
                Text("Signing Cert SHA-256:", fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                Text(report.signingCertSha256 ?: "Unavailable", fontFamily = FontFamily.Monospace, fontSize = 11.sp, color = NulvixTextMuted)
                Text(report.note, fontSize = 11.sp, color = NulvixTextMuted)
            }
        },
        confirmButton = {
            if (report.apkSha256 != null) {
                Button(onClick = onVerifyVirusTotal) {
                    Text("Verify on VirusTotal")
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Close")
            }
        }
    )
}

@Composable
private fun StatusPill(text: String, fg: Color, bg: Color) {
    Surface(
        color = bg,
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, fg.copy(alpha = 0.35f))
    ) {
        Text(
            text = text,
            color = fg,
            fontSize = 10.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
        )
    }
}

private fun formatSize(bytes: Long): String {
    if (bytes <= 0L) return "0 B"
    val mb = bytes / (1024.0 * 1024.0)
    if (mb >= 1024.0) return "%.2f GB".format(mb / 1024.0)
    if (mb >= 1.0) return "%.1f MB".format(mb)
    return "${bytes / 1024L} KB"
}

@Preview(showBackground = true, widthDp = 412, heightDp = 892)
@Composable
fun NulvixAppsTabPreview() {
    NulvixTheme {
        NulvixScaffoldContent(
            state = NulvixUiState(
                activeTab = NulvixMobileTab.Apps,
                hasUsageStatsAccess = true,
                installedApps = listOf(
                    InstalledAndroidApp("com.instagram.android", "Instagram", "358.0", 358, false, "/data/app/base.apk", 180_000_000L, 620_000_000L, 410_000_000L, 0L),
                    InstalledAndroidApp("com.spotify.music", "Spotify", "8.9.96", 899, false, "/data/app/base.apk", 115_000_000L, 640_000_000L, 165_000_000L, 0L)
                )
            ),
            onSelectTab = {}, onRefresh = {}, onSearchChange = {}, onSelectAppsFilter = {},
            onToggleAppSelection = {}, onUninstallApp = {}, onBatchUninstall = {}, onBackupApk = {},
            onInspectIntegrity = {}, onOpenUsageSettings = {}, onSelectDebloatTier = {},
            onCopyAdbUninstall = {}, onCopyAdbRestore = {}, onScanLeftovers = {}, onDeleteLeftover = {},
            onReinstallVaultApk = {}, onVerifyVirusTotal = {}, onDeleteVaultEntry = {},
            onDismissBanner = {}, onDismissIntegrity = {}
        )
    }
}
