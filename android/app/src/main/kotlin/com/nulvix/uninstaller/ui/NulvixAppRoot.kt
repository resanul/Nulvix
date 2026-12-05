package com.nulvix.uninstaller.ui

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.FolderDelete
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import com.nulvix.uninstaller.R
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.ui.components.AppInspectorBottomSheet
import com.nulvix.uninstaller.ui.components.NulvixConfirmDialog
import com.nulvix.uninstaller.ui.components.NulvixTopBar
import com.nulvix.uninstaller.ui.components.ShizukuGuideSheet
import com.nulvix.uninstaller.ui.screens.AppsTabScreen
import com.nulvix.uninstaller.ui.screens.DebloatTabScreen
import com.nulvix.uninstaller.ui.screens.LeftoversTabScreen
import com.nulvix.uninstaller.ui.screens.VaultTabScreen
import com.nulvix.uninstaller.ui.theme.NulvixBg
import com.nulvix.uninstaller.ui.theme.NulvixCyan
import com.nulvix.uninstaller.ui.theme.NulvixCyanBright
import com.nulvix.uninstaller.ui.theme.NulvixCyanContainer
import com.nulvix.uninstaller.ui.theme.NulvixSurface
import com.nulvix.uninstaller.ui.theme.NulvixSurfaceVariant
import com.nulvix.uninstaller.ui.theme.NulvixTextMuted
import com.nulvix.uninstaller.ui.theme.NulvixTextPrimary
import com.nulvix.uninstaller.ui.theme.NulvixTheme

@Composable
fun NulvixAppRoot(viewModel: NulvixViewModel = viewModel()) {
    val state by viewModel.state.collectAsState()

    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        viewModel.refreshAll()
    }

    val uninstallLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) {
        viewModel.advanceUninstallQueue()
    }

    LaunchedEffect(state.currentUninstallTarget) {
        val targetPackage = state.currentUninstallTarget ?: return@LaunchedEffect
        val intent = Intent(Intent.ACTION_DELETE, Uri.parse("package:$targetPackage"))
        runCatching {
            uninstallLauncher.launch(intent)
        }.onFailure {
            viewModel.advanceUninstallQueue()
        }
    }

    LaunchedEffect(state.inspectedApp?.packageName) {
        val app = state.inspectedApp ?: return@LaunchedEffect
        if (state.integrityDialogReport?.packageName != app.packageName) {
            viewModel.inspectIntegrity(app)
        }
    }

    NulvixScaffoldContent(
        state = state,
        onSelectTab = viewModel::selectTab,
        onRefresh = viewModel::refreshAll,
        onOpenShizukuGuide = { viewModel.setShowShizukuGuideSheet(true) },
        onDismissBanner = viewModel::clearBanner,
        onSearchChange = viewModel::updateSearch,
        onSelectAppsFilter = viewModel::selectAppsFilter,
        onToggleUnused30Days = viewModel::toggleUnused30DaysOnly,
        onSelectSort = viewModel::selectAppsSort,
        onToggleAppSelection = viewModel::togglePackageSelection,
        onSelectAllVisibleApps = viewModel::selectAllVisibleApps,
        onClearAppSelection = viewModel::clearPackageSelection,
        onSetBackupBeforeBatch = viewModel::setBackupBeforeBatchUninstall,
        onRequestBatchUninstall = viewModel::requestBatchUninstallConfirmation,
        onInspectApp = viewModel::openAppInspector,
        onBackupApk = viewModel::backupApk,
        onUninstallSingleApp = { app -> viewModel.startBatchUninstall(listOf(app.packageName)) },
        onOpenUsageSettings = viewModel::openUsageStatsSettings,
        onDebloatSearchChange = viewModel::updateDebloatSearch,
        onSelectDebloatTier = viewModel::selectDebloatTier,
        onSelectDebloatOem = viewModel::selectDebloatOem,
        onToggleDebloatSelection = viewModel::toggleDebloatSelection,
        onClearDebloatSelection = viewModel::clearDebloatSelection,
        onExportBatchDebloatScript = viewModel::exportBatchDebloatScript,
        onCopyAdbUninstall = viewModel::copyAdbUninstall,
        onCopyAdbRestore = viewModel::copyAdbRestore,
        onClearDebloatHistory = viewModel::clearDebloatHistory,
        onSelectLeftoverCategory = viewModel::selectLeftoverCategory,
        onScanLeftovers = viewModel::scanLeftovers,
        onOpenAllFilesSettings = viewModel::openAllFilesSettings,
        onToggleLeftoverSelection = viewModel::toggleLeftoverSelection,
        onSelectAllLeftovers = viewModel::selectAllVisibleLeftovers,
        onClearLeftoverSelection = viewModel::clearLeftoverSelection,
        onRequestDeleteLeftover = viewModel::requestDeleteLeftoverConfirmation,
        onRequestBatchDeleteLeftovers = viewModel::requestBatchDeleteLeftoversConfirmation,
        onVaultSearchChange = viewModel::updateVaultSearch,
        onCopySha256 = viewModel::copySha256,
        onVerifyVirusTotal = viewModel::openVirusTotal,
        onShareVaultApk = viewModel::shareVaultApk,
        onReinstallVaultApk = viewModel::reinstallVaultEntry,
        onRequestDeleteVaultEntry = viewModel::requestDeleteVaultEntryConfirmation
    )

    val inspectedApp = state.inspectedApp
    if (inspectedApp != null) {
        val matchingIntegrity = state.integrityDialogReport?.takeIf {
            it.packageName == inspectedApp.packageName
        }
        AppInspectorBottomSheet(
            app = inspectedApp,
            integrityReport = matchingIntegrity,
            onDismiss = {
                viewModel.dismissAppInspector()
                viewModel.dismissIntegrityDialog()
            },
            onLoadIntegrity = { viewModel.inspectIntegrity(inspectedApp) },
            onCopySha256 = viewModel::copySha256,
            onVerifyVirusTotal = viewModel::openVirusTotal,
            onOpenAppInfo = { viewModel.openAppInfoSettings(inspectedApp.packageName) },
            onBackupApk = { viewModel.backupApk(inspectedApp) },
            onUninstall = {
                viewModel.dismissAppInspector()
                viewModel.dismissIntegrityDialog()
                viewModel.startBatchUninstall(listOf(inspectedApp.packageName))
            }
        )
    }

    if (state.showShizukuGuideSheet) {
        ShizukuGuideSheet(
            isShizukuInstalled = state.isShizukuInstalled,
            selectedDebloatCount = state.selectedDebloatPackages.size,
            onCopySampleCommand = {
                viewModel.copyAdbUninstall("com.facebook.appmanager", "Meta App Manager")
            },
            onExportScript = viewModel::exportBatchDebloatScript,
            onDismiss = { viewModel.setShowShizukuGuideSheet(false) }
        )
    }

    val confirmAction = state.pendingConfirmAction
    if (confirmAction != null) {
        NulvixConfirmDialog(
            action = confirmAction,
            backupBeforeBatchUninstall = state.backupBeforeBatchUninstall,
            onConfirm = viewModel::confirmPendingAction,
            onDismiss = viewModel::dismissConfirmAction
        )
    }
}

@Composable
fun NulvixScaffoldContent(
    state: NulvixUiState,
    onSelectTab: (NulvixMobileTab) -> Unit,
    onRefresh: () -> Unit,
    onOpenShizukuGuide: () -> Unit,
    onDismissBanner: () -> Unit,
    onSearchChange: (String) -> Unit,
    onSelectAppsFilter: (AppsFilter) -> Unit,
    onToggleUnused30Days: () -> Unit,
    onSelectSort: (com.nulvix.uninstaller.core.model.AppSortOption) -> Unit,
    onToggleAppSelection: (String) -> Unit,
    onSelectAllVisibleApps: (List<InstalledAndroidApp>) -> Unit,
    onClearAppSelection: () -> Unit,
    onSetBackupBeforeBatch: (Boolean) -> Unit,
    onRequestBatchUninstall: () -> Unit,
    onInspectApp: (InstalledAndroidApp) -> Unit,
    onBackupApk: (InstalledAndroidApp) -> Unit,
    onUninstallSingleApp: (InstalledAndroidApp) -> Unit,
    onOpenUsageSettings: () -> Unit,
    onDebloatSearchChange: (String) -> Unit,
    onSelectDebloatTier: (com.nulvix.uninstaller.core.model.DebloatSafetyTier?) -> Unit,
    onSelectDebloatOem: (String?) -> Unit,
    onToggleDebloatSelection: (String) -> Unit,
    onClearDebloatSelection: () -> Unit,
    onExportBatchDebloatScript: () -> Unit,
    onCopyAdbUninstall: (String, String) -> Unit,
    onCopyAdbRestore: (String) -> Unit,
    onClearDebloatHistory: () -> Unit,
    onSelectLeftoverCategory: (com.nulvix.uninstaller.core.model.AndroidLeftoverCategory?) -> Unit,
    onScanLeftovers: () -> Unit,
    onOpenAllFilesSettings: () -> Unit,
    onToggleLeftoverSelection: (String) -> Unit,
    onSelectAllLeftovers: (List<com.nulvix.uninstaller.core.model.AndroidLeftoverItem>) -> Unit,
    onClearLeftoverSelection: () -> Unit,
    onRequestDeleteLeftover: (com.nulvix.uninstaller.core.model.AndroidLeftoverItem) -> Unit,
    onRequestBatchDeleteLeftovers: () -> Unit,
    onVaultSearchChange: (String) -> Unit,
    onCopySha256: (String, String) -> Unit,
    onVerifyVirusTotal: (String) -> Unit,
    onShareVaultApk: (com.nulvix.uninstaller.core.model.ApkVaultEntry) -> Unit,
    onReinstallVaultApk: (com.nulvix.uninstaller.core.model.ApkVaultEntry) -> Unit,
    onRequestDeleteVaultEntry: (com.nulvix.uninstaller.core.model.ApkVaultEntry) -> Unit
) {
    Scaffold(
        containerColor = NulvixBg,
        contentWindowInsets = WindowInsets.safeDrawing,
        topBar = {
            NulvixTopBar(
                isShizukuInstalled = state.isShizukuInstalled,
                isRefreshing = state.isLoadingApps || state.isScanningLeftovers,
                onShizukuChipClick = onOpenShizukuGuide,
                onRefresh = onRefresh
            )
        },
        bottomBar = {
            NavigationBar(
                containerColor = NulvixSurface,
                contentColor = NulvixTextPrimary
            ) {
                val navItems = listOf(
                    Triple(NulvixMobileTab.Apps, stringResource(R.string.tab_apps), Icons.Rounded.Apps),
                    Triple(NulvixMobileTab.Debloat, stringResource(R.string.tab_debloat), Icons.Rounded.CleaningServices),
                    Triple(NulvixMobileTab.Leftovers, stringResource(R.string.tab_leftovers), Icons.Rounded.FolderDelete),
                    Triple(NulvixMobileTab.Vault, stringResource(R.string.tab_vault), Icons.Rounded.Shield)
                )
                navItems.forEach { (tab, label, icon) ->
                    NavigationBarItem(
                        selected = state.activeTab == tab,
                        onClick = { onSelectTab(tab) },
                        icon = { Icon(imageVector = icon, contentDescription = label) },
                        label = {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelSmall,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = NulvixCyanBright,
                            selectedTextColor = NulvixCyanBright,
                            unselectedIconColor = NulvixTextMuted,
                            unselectedTextColor = NulvixTextMuted,
                            indicatorColor = NulvixCyanContainer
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
                .imePadding()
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
                    color = NulvixCyanContainer.copy(alpha = 0.72f),
                    border = BorderStroke(1.dp, NulvixCyan.copy(alpha = 0.45f)),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 6.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(start = 12.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = banner,
                            style = MaterialTheme.typography.bodySmall,
                            color = NulvixCyanBright,
                            modifier = Modifier.weight(1f)
                        )
                        TextButton(
                            onClick = onDismissBanner,
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Text(
                                text = "OK",
                                color = NulvixCyanBright,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }

            when (state.activeTab) {
                NulvixMobileTab.Apps -> AppsTabScreen(
                    state = state,
                    onSearchChange = onSearchChange,
                    onSelectFilter = onSelectAppsFilter,
                    onToggleUnused30Days = onToggleUnused30Days,
                    onSelectSort = onSelectSort,
                    onToggleSelection = onToggleAppSelection,
                    onSelectAllVisible = onSelectAllVisibleApps,
                    onClearSelection = onClearAppSelection,
                    onSetBackupBeforeBatch = onSetBackupBeforeBatch,
                    onRequestBatchUninstall = onRequestBatchUninstall,
                    onInspectApp = onInspectApp,
                    onBackupApk = onBackupApk,
                    onUninstallApp = onUninstallSingleApp,
                    onOpenUsageSettings = onOpenUsageSettings
                )
                NulvixMobileTab.Debloat -> DebloatTabScreen(
                    state = state,
                    onSearchChange = onDebloatSearchChange,
                    onSelectTier = onSelectDebloatTier,
                    onSelectOem = onSelectDebloatOem,
                    onToggleSelection = onToggleDebloatSelection,
                    onClearSelection = onClearDebloatSelection,
                    onExportBatchScript = onExportBatchDebloatScript,
                    onCopyUninstall = onCopyAdbUninstall,
                    onCopyRestore = onCopyAdbRestore,
                    onOpenShizukuGuide = onOpenShizukuGuide,
                    onClearHistory = onClearDebloatHistory
                )
                NulvixMobileTab.Leftovers -> LeftoversTabScreen(
                    state = state,
                    onSelectCategory = onSelectLeftoverCategory,
                    onScan = onScanLeftovers,
                    onOpenAllFilesSettings = onOpenAllFilesSettings,
                    onToggleSelection = onToggleLeftoverSelection,
                    onSelectSafeVisible = onSelectAllLeftovers,
                    onClearSelection = onClearLeftoverSelection,
                    onRequestDeleteItem = onRequestDeleteLeftover,
                    onRequestBatchDelete = onRequestBatchDeleteLeftovers
                )
                NulvixMobileTab.Vault -> VaultTabScreen(
                    state = state,
                    onSearchChange = onVaultSearchChange,
                    onCopySha256 = onCopySha256,
                    onVerifyVirusTotal = onVerifyVirusTotal,
                    onShareApk = onShareVaultApk,
                    onReinstall = onReinstallVaultApk,
                    onRequestDelete = onRequestDeleteVaultEntry,
                    onGoToAppsTab = { onSelectTab(NulvixMobileTab.Apps) }
                )
            }
        }
    }
}

@Preview(showBackground = true, widthDp = 360, heightDp = 640)
@Composable
fun NulvixAppsTabPreview() {
    NulvixTheme {
        NulvixScaffoldContent(
            state = NulvixUiState(
                activeTab = NulvixMobileTab.Apps,
                hasUsageStatsAccess = true,
                installedApps = listOf(
                    InstalledAndroidApp(
                        packageName = "com.instagram.android",
                        displayName = "Instagram",
                        versionName = "358.0",
                        versionCode = 358,
                        isSystemApp = false,
                        sourceApkPath = "/data/app/base.apk",
                        apkSizeBytes = 180_000_000L,
                        dataSizeBytes = 620_000_000L,
                        cacheSizeBytes = 410_000_000L,
                        installedTimeMs = 1_730_000_000_000L,
                        installSourceLabel = "Play Store",
                        isSplitApk = true,
                        splitCount = 4
                    )
                )
            ),
            onSelectTab = {},
            onRefresh = {},
            onOpenShizukuGuide = {},
            onDismissBanner = {},
            onSearchChange = {},
            onSelectAppsFilter = {},
            onToggleUnused30Days = {},
            onSelectSort = {},
            onToggleAppSelection = {},
            onSelectAllVisibleApps = {},
            onClearAppSelection = {},
            onSetBackupBeforeBatch = {},
            onRequestBatchUninstall = {},
            onInspectApp = {},
            onBackupApk = {},
            onUninstallSingleApp = {},
            onOpenUsageSettings = {},
            onDebloatSearchChange = {},
            onSelectDebloatTier = {},
            onSelectDebloatOem = {},
            onToggleDebloatSelection = {},
            onClearDebloatSelection = {},
            onExportBatchDebloatScript = {},
            onCopyAdbUninstall = { _, _ -> },
            onCopyAdbRestore = {},
            onClearDebloatHistory = {},
            onSelectLeftoverCategory = {},
            onScanLeftovers = {},
            onOpenAllFilesSettings = {},
            onToggleLeftoverSelection = {},
            onSelectAllLeftovers = {},
            onClearLeftoverSelection = {},
            onRequestDeleteLeftover = {},
            onRequestBatchDeleteLeftovers = {},
            onVaultSearchChange = {},
            onCopySha256 = { _, _ -> },
            onVerifyVirusTotal = {},
            onShareVaultApk = {},
            onReinstallVaultApk = {},
            onRequestDeleteVaultEntry = {}
        )
    }
}
