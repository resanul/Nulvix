package com.nulvix.uninstaller.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.nulvix.uninstaller.core.debloat.AndroidDebloatCatalog
import com.nulvix.uninstaller.core.model.AndroidLeftoverCategory
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.AppSortOption
import com.nulvix.uninstaller.core.model.AppsFilter
import com.nulvix.uninstaller.core.model.DebloatCandidate
import com.nulvix.uninstaller.core.model.DebloatHistoryEntry
import com.nulvix.uninstaller.core.model.DebloatSafetyTier
import com.nulvix.uninstaller.core.model.DeviceStorageSummary
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.platform.AndroidPlatformGateway
import com.nulvix.uninstaller.core.platform.NulvixPlatformGateway
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

enum class NulvixMobileTab {
    Apps,
    Debloat,
    Leftovers,
    Vault
}

typealias AppsFilter = com.nulvix.uninstaller.core.model.AppsFilter

sealed interface NulvixConfirmAction {
    data class BatchUninstall(val apps: List<InstalledAndroidApp>) : NulvixConfirmAction
    data class DeleteLeftovers(val items: List<AndroidLeftoverItem>) : NulvixConfirmAction
    data class DeleteVaultEntry(val entry: ApkVaultEntry) : NulvixConfirmAction
}

data class NulvixUiState(
    val activeTab: NulvixMobileTab = NulvixMobileTab.Apps,
    val isLoadingApps: Boolean = false,
    val isScanningLeftovers: Boolean = false,
    val searchQuery: String = "",
    val appsFilter: AppsFilter = AppsFilter.User,
    val unused30DaysOnly: Boolean = false,
    val appsSort: AppSortOption = AppSortOption.SizeDesc,
    val debloatSearchQuery: String = "",
    val debloatTierFilter: DebloatSafetyTier? = null,
    val debloatOemFilter: String? = null,
    val leftoverCategoryFilter: AndroidLeftoverCategory? = null,
    val vaultSearchQuery: String = "",
    val hasUsageStatsAccess: Boolean = false,
    val hasAllFilesAccess: Boolean = false,
    val isShizukuInstalled: Boolean = false,
    val androidDataAccessible: Boolean = false,
    val androidObbAccessible: Boolean = false,
    val deviceStorage: DeviceStorageSummary = DeviceStorageSummary(0L, 0L),
    val installedApps: List<InstalledAndroidApp> = emptyList(),
    val selectedPackages: Set<String> = emptySet(),
    val backupBeforeBatchUninstall: Boolean = true,
    val uninstallQueue: List<String> = emptyList(),
    val currentUninstallTarget: String? = null,
    val selectedDebloatPackages: Set<String> = emptySet(),
    val debloatCandidates: List<DebloatCandidate> = AndroidDebloatCatalog.presets,
    val debloatHistory: List<DebloatHistoryEntry> = emptyList(),
    val leftoverItems: List<AndroidLeftoverItem> = emptyList(),
    val selectedLeftoverIds: Set<String> = emptySet(),
    val vaultEntries: List<ApkVaultEntry> = emptyList(),
    val inspectedApp: InstalledAndroidApp? = null,
    val integrityDialogReport: ApkIntegrityReport? = null,
    val pendingConfirmAction: NulvixConfirmAction? = null,
    val showShizukuGuideSheet: Boolean = false,
    val statusBanner: String? = null
)

class NulvixStateController(
    private val gateway: NulvixPlatformGateway,
    private val scope: CoroutineScope,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO
) {
    private val _state = MutableStateFlow(NulvixUiState())
    val state: StateFlow<NulvixUiState> = _state.asStateFlow()

    private var refreshJob: Job? = null
    private var batchUninstallJob: Job? = null

    init {
        refreshAll()
    }

    fun selectTab(tab: NulvixMobileTab) {
        _state.update { it.copy(activeTab = tab) }
    }

    fun updateSearch(query: String) {
        _state.update { it.copy(searchQuery = query) }
    }

    fun selectAppsFilter(filter: AppsFilter) {
        _state.update { it.copy(appsFilter = filter) }
    }

    fun setUnused30DaysOnly(enabled: Boolean) {
        _state.update { it.copy(unused30DaysOnly = enabled) }
    }

    fun toggleUnused30DaysOnly() {
        _state.update { it.copy(unused30DaysOnly = !it.unused30DaysOnly) }
    }

    fun selectAppsSort(sort: AppSortOption) {
        _state.update { it.copy(appsSort = sort) }
    }

    fun updateDebloatSearch(query: String) {
        _state.update { it.copy(debloatSearchQuery = query) }
    }

    fun selectDebloatTier(tier: DebloatSafetyTier?) {
        _state.update { it.copy(debloatTierFilter = tier) }
    }

    fun selectDebloatOem(oem: String?) {
        _state.update { it.copy(debloatOemFilter = oem) }
    }

    fun selectLeftoverCategory(category: AndroidLeftoverCategory?) {
        _state.update { it.copy(leftoverCategoryFilter = category) }
    }

    fun updateVaultSearch(query: String) {
        _state.update { it.copy(vaultSearchQuery = query) }
    }

    fun togglePackageSelection(packageName: String) {
        _state.update { cur ->
            val next = if (packageName in cur.selectedPackages) {
                cur.selectedPackages - packageName
            } else {
                cur.selectedPackages + packageName
            }
            cur.copy(selectedPackages = next)
        }
    }

    fun selectAllVisibleApps(apps: List<InstalledAndroidApp>) {
        val selectable = apps
            .filterNot { it.isSystemApp || AndroidSafetyGuard.isCriticalSystemPackage(it.packageName) }
            .map { it.packageName }
            .toSet()
        _state.update { it.copy(selectedPackages = selectable) }
    }

    fun clearPackageSelection() {
        _state.update { it.copy(selectedPackages = emptySet()) }
    }

    fun setBackupBeforeBatchUninstall(enabled: Boolean) {
        _state.update { it.copy(backupBeforeBatchUninstall = enabled) }
    }

    fun toggleDebloatSelection(packageName: String) {
        if (!AndroidSafetyGuard.isValidAndroidPackageName(packageName) ||
            AndroidSafetyGuard.isCriticalSystemPackage(packageName)
        ) {
            return
        }
        _state.update { cur ->
            val next = if (packageName in cur.selectedDebloatPackages) {
                cur.selectedDebloatPackages - packageName
            } else {
                cur.selectedDebloatPackages + packageName
            }
            cur.copy(selectedDebloatPackages = next)
        }
    }

    fun clearDebloatSelection() {
        _state.update { it.copy(selectedDebloatPackages = emptySet()) }
    }

    fun toggleLeftoverSelection(itemId: String) {
        _state.update { cur ->
            val next = if (itemId in cur.selectedLeftoverIds) {
                cur.selectedLeftoverIds - itemId
            } else {
                cur.selectedLeftoverIds + itemId
            }
            cur.copy(selectedLeftoverIds = next)
        }
    }

    fun selectAllVisibleLeftovers(items: List<AndroidLeftoverItem>) {
        _state.update { it.copy(selectedLeftoverIds = items.map(AndroidLeftoverItem::id).toSet()) }
    }

    fun clearLeftoverSelection() {
        _state.update { it.copy(selectedLeftoverIds = emptySet()) }
    }

    fun clearBanner() {
        _state.update { it.copy(statusBanner = null) }
    }

    fun openAppInspector(app: InstalledAndroidApp) {
        _state.update { it.copy(inspectedApp = app) }
    }

    fun dismissAppInspector() {
        _state.update { it.copy(inspectedApp = null) }
    }

    fun dismissIntegrityDialog() {
        _state.update { it.copy(integrityDialogReport = null) }
    }

    fun setShowShizukuGuideSheet(show: Boolean) {
        _state.update { it.copy(showShizukuGuideSheet = show) }
    }

    fun requestBatchUninstallConfirmation() {
        val cur = _state.value
        val targets = cur.installedApps.filter {
            it.packageName in cur.selectedPackages &&
                !it.isSystemApp &&
                !AndroidSafetyGuard.isCriticalSystemPackage(it.packageName)
        }
        if (targets.isEmpty()) return
        _state.update { it.copy(pendingConfirmAction = NulvixConfirmAction.BatchUninstall(targets)) }
    }

    fun requestDeleteLeftoverConfirmation(item: AndroidLeftoverItem) {
        _state.update { it.copy(pendingConfirmAction = NulvixConfirmAction.DeleteLeftovers(listOf(item))) }
    }

    fun requestBatchDeleteLeftoversConfirmation() {
        val cur = _state.value
        val targets = cur.leftoverItems.filter { it.id in cur.selectedLeftoverIds }
        if (targets.isEmpty()) return
        _state.update { it.copy(pendingConfirmAction = NulvixConfirmAction.DeleteLeftovers(targets)) }
    }

    fun requestDeleteVaultEntryConfirmation(entry: ApkVaultEntry) {
        _state.update { it.copy(pendingConfirmAction = NulvixConfirmAction.DeleteVaultEntry(entry)) }
    }

    fun dismissConfirmAction() {
        _state.update { it.copy(pendingConfirmAction = null) }
    }

    fun confirmPendingAction() {
        val action = _state.value.pendingConfirmAction ?: return
        _state.update { it.copy(pendingConfirmAction = null) }
        when (action) {
            is NulvixConfirmAction.BatchUninstall -> startBatchUninstall(action.apps.map { it.packageName })
            is NulvixConfirmAction.DeleteLeftovers -> deleteLeftovers(action.items)
            is NulvixConfirmAction.DeleteVaultEntry -> deleteVaultEntry(action.entry)
        }
    }

    fun refreshAll() {
        refreshJob?.cancel()
        refreshJob = scope.launch {
            _state.update { it.copy(isLoadingApps = true) }
            val snapshot = withContext(ioDispatcher) {
                val usage = gateway.hasUsageStatsAccess()
                val allFiles = gateway.hasAllFilesAccess()
                val shizuku = gateway.isShizukuInstalled()
                val storage = gateway.getDeviceStorageSummary()
                val apps = gateway.loadInstalledApps()
                val installedSet = apps.map { it.packageName }.toSet()
                val debloat = AndroidDebloatCatalog.matchInstalled(installedSet)
                val history = gateway.loadDebloatHistory()
                val vault = gateway.listVaultEntries()
                RefreshSnapshot(
                    usageAccess = usage,
                    allFilesAccess = allFiles,
                    shizukuInstalled = shizuku,
                    deviceStorage = storage,
                    installedApps = apps,
                    debloatCandidates = debloat,
                    debloatHistory = history,
                    vaultEntries = vault
                )
            }
            if (!isActive) return@launch
            val installedSet = snapshot.installedApps.map { it.packageName }.toSet()
            val selectableDebloat = snapshot.debloatCandidates
                .filter { it.safetyTier != DebloatSafetyTier.Protected }
                .map { it.packageName }
                .toSet()
            _state.update { cur ->
                val previouslyInstalledDebloat = cur.debloatCandidates
                    .filter { it.isInstalled }
                    .map { it.packageName }
                    .toSet()
                val removedDebloat = previouslyInstalledDebloat - installedSet
                val validLeftoverIds = cur.leftoverItems.map { it.id }.toSet()
                cur.copy(
                    isLoadingApps = false,
                    hasUsageStatsAccess = snapshot.usageAccess,
                    hasAllFilesAccess = snapshot.allFilesAccess,
                    isShizukuInstalled = snapshot.shizukuInstalled,
                    deviceStorage = snapshot.deviceStorage,
                    installedApps = snapshot.installedApps,
                    selectedPackages = cur.selectedPackages.intersect(installedSet),
                    selectedDebloatPackages = (cur.selectedDebloatPackages.intersect(selectableDebloat)) - removedDebloat,
                    selectedLeftoverIds = cur.selectedLeftoverIds.intersect(validLeftoverIds),
                    debloatCandidates = snapshot.debloatCandidates,
                    debloatHistory = snapshot.debloatHistory,
                    vaultEntries = snapshot.vaultEntries
                )
            }
        }
    }

    fun scanLeftovers() {
        scope.launch {
            _state.update { it.copy(isScanningLeftovers = true) }
            val activeRefresh = refreshJob
            if (activeRefresh != null && activeRefresh.isActive) {
                activeRefresh.join()
            }
            var appsSnapshot = _state.value.installedApps
            var loadedAppsIfEmpty: List<InstalledAndroidApp>? = null
            if (appsSnapshot.isEmpty()) {
                val fetched = withContext(ioDispatcher) { gateway.loadInstalledApps() }
                appsSnapshot = fetched
                loadedAppsIfEmpty = fetched
            }
            val result = withContext(ioDispatcher) {
                gateway.scanDeviceLeftovers(appsSnapshot)
            }
            _state.update { cur ->
                val installedSet = appsSnapshot.map { it.packageName }.toSet()
                cur.copy(
                    isScanningLeftovers = false,
                    installedApps = loadedAppsIfEmpty ?: cur.installedApps,
                    debloatCandidates = if (loadedAppsIfEmpty != null) {
                        AndroidDebloatCatalog.matchInstalled(installedSet)
                    } else {
                        cur.debloatCandidates
                    },
                    leftoverItems = result.items,
                    selectedLeftoverIds = emptySet(),
                    androidDataAccessible = result.androidDataAccessible,
                    androidObbAccessible = result.androidObbAccessible,
                    statusBanner = "Scanned storage: found ${result.items.size} leftover item(s)."
                )
            }
        }
    }

    fun deleteLeftover(item: AndroidLeftoverItem) {
        deleteLeftovers(listOf(item))
    }

    fun deleteLeftovers(items: List<AndroidLeftoverItem>) {
        if (items.isEmpty()) return
        scope.launch {
            val deletedIds = withContext(ioDispatcher) {
                items.filter { gateway.deleteLeftover(it) }.map { it.id }.toSet()
            }
            _state.update { cur ->
                val remaining = cur.leftoverItems.filterNot { it.id in deletedIds }
                val remainingSelected = cur.selectedLeftoverIds - deletedIds
                val msg = when {
                    deletedIds.isEmpty() ->
                        "Blocked or unavailable (protected Android path or scoped storage restriction)."
                    items.size == 1 -> "Cleaned ${items.first().displayName}"
                    else -> "Cleaned ${deletedIds.size} of ${items.size} leftover item(s)."
                }
                cur.copy(
                    leftoverItems = remaining,
                    selectedLeftoverIds = remainingSelected,
                    statusBanner = msg
                )
            }
        }
    }

    fun backupApk(app: InstalledAndroidApp) {
        if (app.sourceApkPath.isNullOrBlank()) {
            _state.update { it.copy(statusBanner = "Base APK path unavailable for ${app.displayName}.") }
            return
        }
        scope.launch {
            val outcome = withContext(ioDispatcher) {
                runCatching {
                    val entry = gateway.backupApk(app)
                    val list = gateway.listVaultEntries()
                    Pair(entry, list)
                }
            }
            outcome.onSuccess { (entry, list) ->
                val splitNote = if (app.isSplitApk) " (base APK only — split bundle)" else ""
                _state.update {
                    it.copy(
                        vaultEntries = list,
                        statusBanner = "Backed up ${entry.packageName} APK$splitNote (SHA-256: ${entry.sha256.take(12)}...)"
                    )
                }
            }.onFailure { err ->
                _state.update { it.copy(statusBanner = "Backup failed: ${err.message}") }
            }
        }
    }

    fun inspectIntegrity(app: InstalledAndroidApp) {
        scope.launch {
            val report = withContext(ioDispatcher) {
                gateway.inspectApkIntegrity(app)
            }
            _state.update { it.copy(integrityDialogReport = report) }
        }
    }

    fun batchUninstallSelected() {
        val targets = _state.value.selectedPackages.toList()
        startBatchUninstall(targets)
    }

    fun startBatchUninstall(packageNames: List<String>) {
        val cur = _state.value
        val validPackages = packageNames
            .map { it.trim() }
            .filter {
                AndroidSafetyGuard.isValidAndroidPackageName(it) &&
                    !AndroidSafetyGuard.isCriticalSystemPackage(it)
            }
            .distinct()
        if (validPackages.isEmpty()) return

        val shouldBackup = cur.backupBeforeBatchUninstall
        val appsByPackage = cur.installedApps.associateBy { it.packageName }

        batchUninstallJob?.cancel()
        batchUninstallJob = scope.launch {
            var backedUpCount = 0
            var updatedVault: List<ApkVaultEntry>? = null
            if (shouldBackup) {
                val backupOutcome = withContext(ioDispatcher) {
                    var count = 0
                    var failures = 0
                    var firstError: String? = null
                    for (pkg in validPackages) {
                        if (!isActive) break
                        val app = appsByPackage[pkg] ?: continue
                        if (app.sourceApkPath.isNullOrBlank()) {
                            failures++
                            if (firstError == null) {
                                firstError = "Base APK path unavailable for ${app.displayName}"
                            }
                            continue
                        }
                        runCatching { gateway.backupApk(app) }
                            .onSuccess { count++ }
                            .onFailure { err ->
                                failures++
                                if (firstError == null) {
                                    firstError = err.message ?: "Backup error"
                                }
                            }
                    }
                    Triple(count, failures, firstError)
                }
                if (!isActive) return@launch
                backedUpCount = backupOutcome.first
                val failedCount = backupOutcome.second
                val firstError = backupOutcome.third
                updatedVault = withContext(ioDispatcher) { gateway.listVaultEntries() }
                if (!isActive) return@launch

                if (failedCount > 0) {
                    _state.update {
                        it.copy(
                            vaultEntries = updatedVault ?: it.vaultEntries,
                            statusBanner = "APK backup failed for $failedCount app(s) (${firstError ?: "error"}); batch uninstall cancelled to prevent unbacked removal."
                        )
                    }
                    return@launch
                }
            }

            if (!isActive) return@launch
            val firstTarget = validPackages.first()
            val remainingQueue = validPackages.drop(1)
            val backupBanner = if (shouldBackup && backedUpCount > 0) {
                "Backed up $backedUpCount APK(s) to Vault. "
            } else {
                ""
            }
            _state.update {
                it.copy(
                    selectedPackages = emptySet(),
                    vaultEntries = updatedVault ?: it.vaultEntries,
                    uninstallQueue = remainingQueue,
                    currentUninstallTarget = firstTarget,
                    statusBanner = "${backupBanner}Uninstall queued for ${validPackages.size} package(s)."
                )
            }
        }
    }

    fun advanceUninstallQueue() {
        val cur = _state.value
        val next = cur.uninstallQueue.firstOrNull()
        if (next != null) {
            _state.update {
                it.copy(
                    currentUninstallTarget = next,
                    uninstallQueue = it.uninstallQueue.drop(1)
                )
            }
        } else {
            _state.update {
                it.copy(
                    currentUninstallTarget = null,
                    uninstallQueue = emptyList()
                )
            }
            refreshAll()
        }
    }

    fun cancelUninstallQueue() {
        batchUninstallJob?.cancel()
        batchUninstallJob = null
        _state.update {
            it.copy(
                currentUninstallTarget = null,
                uninstallQueue = emptyList()
            )
        }
    }

    fun copyAdbUninstall(packageName: String, displayName: String? = null) {
        val uninstallCmd = runCatching { AndroidDebloatCatalog.buildUninstallCommand(packageName) }.getOrElse {
            _state.update { s -> s.copy(statusBanner = it.message ?: "Blocked package.") }
            return
        }
        val restoreCmd = AndroidDebloatCatalog.buildRestoreCommand(packageName)
        val resolvedName = displayName
            ?: _state.value.debloatCandidates.firstOrNull { it.packageName == packageName }?.displayName
            ?: packageName

        gateway.copyToClipboard("Nulvix ADB Debloat", uninstallCmd)
        scope.launch {
            val history = withContext(ioDispatcher) {
                gateway.appendDebloatHistory(
                    DebloatHistoryEntry(
                        packageName = packageName,
                        displayName = resolvedName,
                        uninstallCommand = uninstallCmd,
                        restoreCommand = restoreCmd,
                        recordedAtMs = System.currentTimeMillis()
                    )
                )
            }
            _state.update {
                it.copy(
                    debloatHistory = history,
                    statusBanner = "Copied ADB command: adb shell $uninstallCmd"
                )
            }
        }
    }

    fun copyAdbRestore(packageName: String) {
        val cmd = runCatching { AndroidDebloatCatalog.buildRestoreCommand(packageName) }.getOrElse {
            _state.update { s -> s.copy(statusBanner = it.message ?: "Invalid package.") }
            return
        }
        gateway.copyToClipboard("Nulvix ADB Restore", cmd)
        _state.update { it.copy(statusBanner = "Copied restore command: adb shell $cmd") }
    }

    fun exportBatchDebloatScript() {
        val cur = _state.value
        val targets = cur.selectedDebloatPackages.toList()
        if (targets.isEmpty()) {
            _state.update { it.copy(statusBanner = "Select one or more debloat packages first.") }
            return
        }
        val script = runCatching { AndroidDebloatCatalog.buildBatchScript(targets) }.getOrElse { err ->
            _state.update { it.copy(statusBanner = err.message ?: "Blocked package in script.") }
            return
        }
        scope.launch {
            val shared = withContext(ioDispatcher) {
                gateway.shareDebloatScript(script)
            }
            if (shared) {
                val now = System.currentTimeMillis()
                val candidatesByPkg = cur.debloatCandidates.associateBy { it.packageName }
                val history = withContext(ioDispatcher) {
                    var latest = cur.debloatHistory
                    for (pkg in targets) {
                        latest = gateway.appendDebloatHistory(
                            DebloatHistoryEntry(
                                packageName = pkg,
                                displayName = candidatesByPkg[pkg]?.displayName ?: pkg,
                                uninstallCommand = AndroidDebloatCatalog.buildUninstallCommand(pkg),
                                restoreCommand = AndroidDebloatCatalog.buildRestoreCommand(pkg),
                                recordedAtMs = now
                            )
                        )
                    }
                    latest
                }
                _state.update {
                    it.copy(
                        debloatHistory = history,
                        selectedDebloatPackages = emptySet(),
                        statusBanner = "Exported ADB script for ${targets.size} package(s)."
                    )
                }
            } else {
                gateway.copyToClipboard("Nulvix ADB Script", script)
                _state.update {
                    it.copy(statusBanner = "Copied batch ADB script (${targets.size} package(s)) to clipboard.")
                }
            }
        }
    }

    fun clearDebloatHistory() {
        scope.launch {
            val empty = withContext(ioDispatcher) {
                gateway.clearDebloatHistory()
            }
            _state.update {
                it.copy(
                    debloatHistory = empty,
                    statusBanner = "Cleared debloat command history."
                )
            }
        }
    }

    fun reinstallVaultEntry(entry: ApkVaultEntry) {
        if (!gateway.canRequestPackageInstalls()) {
            gateway.openUnknownAppSourcesSettings()
            _state.update {
                it.copy(
                    statusBanner = "Enable 'Install unknown apps' for Nulvix Mobile, then tap Reinstall again."
                )
            }
            return
        }
        val launched = gateway.launchApkInstall(File(entry.apkPath))
        if (!launched) {
            _state.update { it.copy(statusBanner = "APK file missing for ${entry.packageName}.") }
        }
    }

    fun shareVaultApk(entry: ApkVaultEntry) {
        scope.launch {
            val shared = withContext(ioDispatcher) {
                gateway.shareApkFile(entry)
            }
            if (!shared) {
                _state.update { it.copy(statusBanner = "Unable to share ${entry.packageName} APK.") }
            }
        }
    }

    fun copySha256(label: String, sha256: String) {
        gateway.copyToClipboard(label, sha256)
        _state.update { it.copy(statusBanner = "Copied SHA-256: ${sha256.take(16)}...") }
    }

    fun deleteVaultEntry(entry: ApkVaultEntry) {
        scope.launch {
            val updated = withContext(ioDispatcher) {
                gateway.deleteVaultEntry(entry)
                gateway.listVaultEntries()
            }
            _state.update {
                it.copy(
                    vaultEntries = updated,
                    statusBanner = "Removed ${entry.packageName} from Vault."
                )
            }
        }
    }

    fun openAppInfoSettings(packageName: String) {
        gateway.launchAppInfoSettings(packageName)
    }

    fun openUsageStatsSettings() {
        gateway.openUsageStatsSettings()
    }

    fun openAllFilesSettings() {
        gateway.openAllFilesSettings()
    }

    fun openVirusTotal(sha256: String) {
        gateway.openUrl(ApkVaultManager.virusTotalUrl(sha256))
    }

    private data class RefreshSnapshot(
        val usageAccess: Boolean,
        val allFilesAccess: Boolean,
        val shizukuInstalled: Boolean,
        val deviceStorage: DeviceStorageSummary,
        val installedApps: List<InstalledAndroidApp>,
        val debloatCandidates: List<DebloatCandidate>,
        val debloatHistory: List<DebloatHistoryEntry>,
        val vaultEntries: List<ApkVaultEntry>
    )
}

class NulvixViewModel(application: Application) : AndroidViewModel(application) {
    private val controller = NulvixStateController(
        gateway = AndroidPlatformGateway(application),
        scope = viewModelScope
    )

    val state: StateFlow<NulvixUiState> = controller.state

    fun selectTab(tab: NulvixMobileTab) = controller.selectTab(tab)
    fun updateSearch(query: String) = controller.updateSearch(query)
    fun selectAppsFilter(filter: AppsFilter) = controller.selectAppsFilter(filter)
    fun setUnused30DaysOnly(enabled: Boolean) = controller.setUnused30DaysOnly(enabled)
    fun toggleUnused30DaysOnly() = controller.toggleUnused30DaysOnly()
    fun selectAppsSort(sort: AppSortOption) = controller.selectAppsSort(sort)
    fun updateDebloatSearch(query: String) = controller.updateDebloatSearch(query)
    fun selectDebloatTier(tier: DebloatSafetyTier?) = controller.selectDebloatTier(tier)
    fun selectDebloatOem(oem: String?) = controller.selectDebloatOem(oem)
    fun selectLeftoverCategory(category: AndroidLeftoverCategory?) = controller.selectLeftoverCategory(category)
    fun updateVaultSearch(query: String) = controller.updateVaultSearch(query)
    fun togglePackageSelection(packageName: String) = controller.togglePackageSelection(packageName)
    fun selectAllVisibleApps(apps: List<InstalledAndroidApp>) = controller.selectAllVisibleApps(apps)
    fun clearPackageSelection() = controller.clearPackageSelection()
    fun setBackupBeforeBatchUninstall(enabled: Boolean) = controller.setBackupBeforeBatchUninstall(enabled)
    fun toggleDebloatSelection(packageName: String) = controller.toggleDebloatSelection(packageName)
    fun clearDebloatSelection() = controller.clearDebloatSelection()
    fun toggleLeftoverSelection(itemId: String) = controller.toggleLeftoverSelection(itemId)
    fun selectAllVisibleLeftovers(items: List<AndroidLeftoverItem>) = controller.selectAllVisibleLeftovers(items)
    fun clearLeftoverSelection() = controller.clearLeftoverSelection()
    fun clearBanner() = controller.clearBanner()
    fun openAppInspector(app: InstalledAndroidApp) = controller.openAppInspector(app)
    fun dismissAppInspector() = controller.dismissAppInspector()
    fun dismissIntegrityDialog() = controller.dismissIntegrityDialog()
    fun setShowShizukuGuideSheet(show: Boolean) = controller.setShowShizukuGuideSheet(show)
    fun requestBatchUninstallConfirmation() = controller.requestBatchUninstallConfirmation()
    fun requestDeleteLeftoverConfirmation(item: AndroidLeftoverItem) = controller.requestDeleteLeftoverConfirmation(item)
    fun requestBatchDeleteLeftoversConfirmation() = controller.requestBatchDeleteLeftoversConfirmation()
    fun requestDeleteVaultEntryConfirmation(entry: ApkVaultEntry) = controller.requestDeleteVaultEntryConfirmation(entry)
    fun dismissConfirmAction() = controller.dismissConfirmAction()
    fun confirmPendingAction() = controller.confirmPendingAction()
    fun refreshAll() = controller.refreshAll()
    fun scanLeftovers() = controller.scanLeftovers()
    fun deleteLeftover(item: AndroidLeftoverItem) = controller.deleteLeftover(item)
    fun deleteLeftovers(items: List<AndroidLeftoverItem>) = controller.deleteLeftovers(items)
    fun backupApk(app: InstalledAndroidApp) = controller.backupApk(app)
    fun inspectIntegrity(app: InstalledAndroidApp) = controller.inspectIntegrity(app)
    fun batchUninstallSelected() = controller.batchUninstallSelected()
    fun startBatchUninstall(packageNames: List<String>) = controller.startBatchUninstall(packageNames)
    fun advanceUninstallQueue() = controller.advanceUninstallQueue()
    fun cancelUninstallQueue() = controller.cancelUninstallQueue()
    fun copyAdbUninstall(packageName: String, displayName: String? = null) =
        controller.copyAdbUninstall(packageName, displayName)
    fun copyAdbRestore(packageName: String) = controller.copyAdbRestore(packageName)
    fun exportBatchDebloatScript() = controller.exportBatchDebloatScript()
    fun clearDebloatHistory() = controller.clearDebloatHistory()
    fun reinstallVaultEntry(entry: ApkVaultEntry) = controller.reinstallVaultEntry(entry)
    fun shareVaultApk(entry: ApkVaultEntry) = controller.shareVaultApk(entry)
    fun copySha256(label: String, sha256: String) = controller.copySha256(label, sha256)
    fun deleteVaultEntry(entry: ApkVaultEntry) = controller.deleteVaultEntry(entry)
    fun openAppInfoSettings(packageName: String) = controller.openAppInfoSettings(packageName)
    fun openUsageStatsSettings() = controller.openUsageStatsSettings()
    fun openAllFilesSettings() = controller.openAllFilesSettings()
    fun openVirusTotal(sha256: String) = controller.openVirusTotal(sha256)
}
