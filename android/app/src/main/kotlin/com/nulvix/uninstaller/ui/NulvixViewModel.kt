package com.nulvix.uninstaller.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.nulvix.uninstaller.core.debloat.AndroidDebloatCatalog
import com.nulvix.uninstaller.core.leftovers.AndroidLeftoverScanner
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.DebloatCandidate
import com.nulvix.uninstaller.core.model.DebloatSafetyTier
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.platform.AndroidPackageRepository
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

enum class NulvixMobileTab {
    Apps,
    Debloat,
    Leftovers,
    Vault
}

enum class AppsFilter {
    All,
    User,
    Large100Mb,
    System
}

data class NulvixUiState(
    val activeTab: NulvixMobileTab = NulvixMobileTab.Apps,
    val isLoadingApps: Boolean = false,
    val isScanningLeftovers: Boolean = false,
    val searchQuery: String = "",
    val appsFilter: AppsFilter = AppsFilter.User,
    val debloatTierFilter: DebloatSafetyTier? = null,
    val hasUsageStatsAccess: Boolean = false,
    val isShizukuInstalled: Boolean = false,
    val installedApps: List<InstalledAndroidApp> = emptyList(),
    val selectedPackages: Set<String> = emptySet(),
    val debloatCandidates: List<DebloatCandidate> = AndroidDebloatCatalog.presets,
    val leftoverItems: List<AndroidLeftoverItem> = emptyList(),
    val vaultEntries: List<ApkVaultEntry> = emptyList(),
    val integrityDialogReport: ApkIntegrityReport? = null,
    val statusBanner: String? = null
)

class NulvixViewModel(application: Application) : AndroidViewModel(application) {
    private val _state = MutableStateFlow(NulvixUiState())
    val state: StateFlow<NulvixUiState> = _state.asStateFlow()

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

    fun selectDebloatTier(tier: DebloatSafetyTier?) {
        _state.update { it.copy(debloatTierFilter = tier) }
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

    fun clearBanner() {
        _state.update { it.copy(statusBanner = null) }
    }

    fun dismissIntegrityDialog() {
        _state.update { it.copy(integrityDialogReport = null) }
    }

    fun refreshAll() {
        val ctx = getApplication<Application>()
        viewModelScope.launch {
            _state.update { it.copy(isLoadingApps = true) }
            val result = withContext(Dispatchers.IO) {
                val usage = AndroidPackageRepository.hasUsageStatsAccess(ctx)
                val shizuku = AndroidPackageRepository.isShizukuInstalled(ctx)
                val apps = AndroidPackageRepository.loadInstalledApps(ctx)
                val installedSet = apps.map { it.packageName }.toSet()
                val debloat = AndroidDebloatCatalog.matchInstalled(installedSet)
                val vault = ApkVaultManager.listVaultEntries(AndroidPackageRepository.getVaultDir(ctx))
                Triple(Pair(usage, shizuku), Pair(apps, debloat), vault)
            }
            _state.update {
                it.copy(
                    isLoadingApps = false,
                    hasUsageStatsAccess = result.first.first,
                    isShizukuInstalled = result.first.second,
                    installedApps = result.second.first,
                    debloatCandidates = result.second.second,
                    vaultEntries = result.third
                )
            }
        }
    }

    fun scanLeftovers() {
        val ctx = getApplication<Application>()
        viewModelScope.launch {
            _state.update { it.copy(isScanningLeftovers = true) }
            val found = withContext(Dispatchers.IO) {
                AndroidPackageRepository.scanDeviceLeftovers(ctx)
            }
            _state.update {
                it.copy(
                    isScanningLeftovers = false,
                    leftoverItems = found,
                    statusBanner = "Scanned storage: found ${found.size} leftover item(s)."
                )
            }
        }
    }

    fun deleteLeftover(item: AndroidLeftoverItem) {
        viewModelScope.launch {
            val deleted = withContext(Dispatchers.IO) {
                AndroidLeftoverScanner.deleteLeftoverSafely(File(item.path))
            }
            _state.update { cur ->
                val updated = if (deleted) cur.leftoverItems.filterNot { it.id == item.id } else cur.leftoverItems
                val msg = if (deleted) {
                    "Cleaned ${item.displayName}"
                } else {
                    "Blocked or unavailable (protected Android path or scoped storage restriction)."
                }
                cur.copy(leftoverItems = updated, statusBanner = msg)
            }
        }
    }

    fun backupApk(app: InstalledAndroidApp) {
        val src = app.sourceApkPath
        if (src.isNullOrBlank()) {
            _state.update { it.copy(statusBanner = "Base APK path unavailable for ${app.displayName}.") }
            return
        }
        val ctx = getApplication<Application>()
        viewModelScope.launch {
            val outcome = withContext(Dispatchers.IO) {
                runCatching {
                    val entry = ApkVaultManager.backupApk(
                        sourceApk = File(src),
                        packageName = app.packageName,
                        versionName = app.versionName,
                        vaultDir = AndroidPackageRepository.getVaultDir(ctx)
                    )
                    val list = ApkVaultManager.listVaultEntries(AndroidPackageRepository.getVaultDir(ctx))
                    Pair(entry, list)
                }
            }
            outcome.onSuccess { (entry, list) ->
                _state.update {
                    it.copy(
                        vaultEntries = list,
                        statusBanner = "Backed up ${entry.packageName} APK (SHA-256: ${entry.sha256.take(12)}...)"
                    )
                }
            }.onFailure { err ->
                _state.update { it.copy(statusBanner = "Backup failed: ${err.message}") }
            }
        }
    }

    fun inspectIntegrity(app: InstalledAndroidApp) {
        val ctx = getApplication<Application>()
        viewModelScope.launch {
            val report = withContext(Dispatchers.IO) {
                AndroidPackageRepository.inspectApkIntegrity(ctx, app)
            }
            _state.update { it.copy(integrityDialogReport = report) }
        }
    }

    fun batchUninstallSelected() {
        val ctx = getApplication<Application>()
        val targets = _state.value.selectedPackages.toList()
        if (targets.isEmpty()) return
        targets.forEach { pkg ->
            AndroidPackageRepository.launchSystemUninstall(ctx, pkg)
        }
        _state.update {
            it.copy(
                selectedPackages = emptySet(),
                statusBanner = "Launched Android uninstall prompt for ${targets.size} package(s)."
            )
        }
    }

    fun copyAdbUninstall(packageName: String) {
        val ctx = getApplication<Application>()
        val cmd = runCatching { AndroidDebloatCatalog.buildUninstallCommand(packageName) }.getOrElse {
            _state.update { s -> s.copy(statusBanner = it.message ?: "Blocked package.") }
            return
        }
        AndroidPackageRepository.copyToClipboard(ctx, "Nulvix ADB Debloat", cmd)
        _state.update { it.copy(statusBanner = "Copied ADB command: adb shell $cmd") }
    }

    fun copyAdbRestore(packageName: String) {
        val ctx = getApplication<Application>()
        val cmd = runCatching { AndroidDebloatCatalog.buildRestoreCommand(packageName) }.getOrElse {
            _state.update { s -> s.copy(statusBanner = it.message ?: "Invalid package.") }
            return
        }
        AndroidPackageRepository.copyToClipboard(ctx, "Nulvix ADB Restore", cmd)
        _state.update { it.copy(statusBanner = "Copied restore command: adb shell $cmd") }
    }

    fun deleteVaultEntry(entry: ApkVaultEntry) {
        val ctx = getApplication<Application>()
        viewModelScope.launch {
            val updated = withContext(Dispatchers.IO) {
                val vaultDir = AndroidPackageRepository.getVaultDir(ctx)
                ApkVaultManager.deleteVaultEntry(entry, vaultDir)
                ApkVaultManager.listVaultEntries(vaultDir)
            }
            _state.update { it.copy(vaultEntries = updated, statusBanner = "Removed ${entry.packageName} from Vault.") }
        }
    }
}
