package com.nulvix.uninstaller

import com.nulvix.uninstaller.core.model.AndroidLeftoverCategory
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.AppSortOption
import com.nulvix.uninstaller.core.model.AppsFilter
import com.nulvix.uninstaller.core.model.DebloatHistoryEntry
import com.nulvix.uninstaller.core.model.DebloatSafetyTier
import com.nulvix.uninstaller.core.model.DeviceStorageSummary
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.model.LeftoverScanResult
import com.nulvix.uninstaller.core.platform.NulvixPlatformGateway
import com.nulvix.uninstaller.ui.NulvixConfirmAction
import com.nulvix.uninstaller.ui.NulvixMobileTab
import com.nulvix.uninstaller.ui.NulvixStateController
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

@OptIn(ExperimentalCoroutinesApi::class)
class NulvixViewModelTest {

    @Test
    fun initialRefresh_populatesEnvironmentFlagsStorageAppsDebloatAndVault() = runTest {
        val gateway = FakeNulvixPlatformGateway().apply {
            usageStatsAccess = true
            allFilesAccess = false
            shizukuInstalled = true
            deviceStorage = DeviceStorageSummary(totalBytes = 128_000_000_000L, freeBytes = 48_000_000_000L)
            installedApps = listOf(
                userApp("com.example.one", "App One"),
                userApp("com.facebook.system", "Meta Installer", isSystem = true),
                userApp("com.android.systemui", "System UI", isSystem = true)
            )
            vaultEntries = mutableListOf(
                ApkVaultEntry("one.apk", "com.example.one", "1.0", "/vault/one.apk", "a".repeat(64), 1024L, 100L)
            )
            debloatHistory = mutableListOf(
                DebloatHistoryEntry("com.miui.msa.global", "MIUI Ads", "pm uninstall --user 0 com.miui.msa.global", "cmd package install-existing com.miui.msa.global", 500L)
            )
        }

        val dispatcher = StandardTestDispatcher(testScheduler)
        val controllerScope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(gateway, controllerScope, dispatcher)
            advanceUntilIdle()

            val state = controller.state.value
            assertFalse(state.isLoadingApps)
            assertTrue(state.hasUsageStatsAccess)
            assertFalse(state.hasAllFilesAccess)
            assertTrue(state.isShizukuInstalled)
            assertEquals(128_000_000_000L, state.deviceStorage.totalBytes)
            assertEquals(3, state.installedApps.size)
            assertEquals(1, state.vaultEntries.size)
            assertEquals(1, state.debloatHistory.size)
            assertTrue(state.debloatCandidates.first { it.packageName == "com.facebook.system" }.isInstalled)
            assertFalse(state.debloatCandidates.first { it.packageName == "com.miui.msa.global" }.isInstalled)
        } finally {
            controllerScope.cancel()
        }
    }

    @Test
    fun navigationFiltersSortAndUsageAccessState_updateCleanly() = runTest {
        val gateway = FakeNulvixPlatformGateway().apply {
            usageStatsAccess = false
        }
        val dispatcher = UnconfinedTestDispatcher(testScheduler)
        val controllerScope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(gateway, controllerScope, dispatcher)

            controller.selectTab(NulvixMobileTab.Debloat)
            assertEquals(NulvixMobileTab.Debloat, controller.state.value.activeTab)

            controller.updateSearch("telegram")
            controller.selectAppsFilter(AppsFilter.Large100Mb)
            controller.setUnused30DaysOnly(true)
            assertTrue(controller.state.value.unused30DaysOnly)
            assertFalse(controller.state.value.hasUsageStatsAccess)

            controller.toggleUnused30DaysOnly()
            assertFalse(controller.state.value.unused30DaysOnly)
            controller.selectAppsSort(AppSortOption.LastUsedOldest)
            assertEquals("telegram", controller.state.value.searchQuery)
            assertEquals(AppsFilter.Large100Mb, controller.state.value.appsFilter)
            assertEquals(AppSortOption.LastUsedOldest, controller.state.value.appsSort)

            controller.updateDebloatSearch("bixby")
            controller.selectDebloatTier(DebloatSafetyTier.Safe)
            controller.selectDebloatOem("Samsung OneUI")
            controller.selectLeftoverCategory(AndroidLeftoverCategory.DuplicateDownloadApk)
            controller.updateVaultSearch("demo")
            controller.setShowShizukuGuideSheet(true)

            val state = controller.state.value
            assertEquals("bixby", state.debloatSearchQuery)
            assertEquals(DebloatSafetyTier.Safe, state.debloatTierFilter)
            assertEquals("Samsung OneUI", state.debloatOemFilter)
            assertEquals(AndroidLeftoverCategory.DuplicateDownloadApk, state.leftoverCategoryFilter)
            assertEquals("demo", state.vaultSearchQuery)
            assertTrue(state.showShizukuGuideSheet)

            // Returning from Usage Access Settings refreshes flag
            controller.openUsageStatsSettings()
            assertTrue(gateway.openedUsageSettings)
            gateway.usageStatsAccess = true
            controller.refreshAll()
            assertTrue(controller.state.value.hasUsageStatsAccess)
        } finally {
            controllerScope.cancel()
        }
    }

    @Test
    fun batchUninstall_confirmsBacksUpSequentiallyBeforeAdvancingQueueAndRefreshesOnFinish() = runTest {
        val appA = userApp("com.example.alpha", "Alpha")
        val appB = userApp("com.example.beta", "Beta")
        val sysApp = userApp("com.android.systemui", "System UI", isSystem = true)

        val gateway = FakeNulvixPlatformGateway().apply {
            installedApps = listOf(appA, appB, sysApp)
        }
        val dispatcher = StandardTestDispatcher(testScheduler)
        val controllerScope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(gateway, controllerScope, dispatcher)
            advanceUntilIdle()

            // selectAllVisibleApps excludes system/critical packages
            controller.selectAllVisibleApps(listOf(appA, appB, sysApp))
            assertEquals(setOf("com.example.alpha", "com.example.beta"), controller.state.value.selectedPackages)

            // Request confirmation dialog -> dismiss -> request again -> confirm
            controller.requestBatchUninstallConfirmation()
            val confirm = controller.state.value.pendingConfirmAction
            assertTrue(confirm is NulvixConfirmAction.BatchUninstall)
            assertEquals(2, (confirm as NulvixConfirmAction.BatchUninstall).apps.size)

            controller.dismissConfirmAction()
            assertNull(controller.state.value.pendingConfirmAction)

            controller.setBackupBeforeBatchUninstall(true)
            controller.requestBatchUninstallConfirmation()
            controller.confirmPendingAction()
            assertNull(controller.state.value.pendingConfirmAction)

            advanceUntilIdle()

            // Both APKs must be backed up before the first uninstall prompt starts
            assertEquals(listOf("com.example.alpha", "com.example.beta"), gateway.backedUpPackages)
            assertEquals(2, controller.state.value.vaultEntries.size)
            assertTrue(controller.state.value.selectedPackages.isEmpty())
            assertEquals("com.example.alpha", controller.state.value.currentUninstallTarget)
            assertEquals(listOf("com.example.beta"), controller.state.value.uninstallQueue)
            assertEquals(1, gateway.refreshCount)

            // Advance queue to second app
            controller.advanceUninstallQueue()
            assertEquals("com.example.beta", controller.state.value.currentUninstallTarget)
            assertTrue(controller.state.value.uninstallQueue.isEmpty())
            assertEquals(1, gateway.refreshCount)

            // Simulate app removal on OS and advance final queue item -> triggers refreshAll()
            gateway.installedApps = listOf(sysApp)
            controller.advanceUninstallQueue()
            advanceUntilIdle()

            assertNull(controller.state.value.currentUninstallTarget)
            assertTrue(controller.state.value.uninstallQueue.isEmpty())
            assertEquals(2, gateway.refreshCount)
            assertEquals(listOf(sysApp), controller.state.value.installedApps)

            // Test cancelUninstallQueue & backupBeforeBatchUninstall = false
            gateway.backedUpPackages.clear()
            controller.setBackupBeforeBatchUninstall(false)
            controller.startBatchUninstall(listOf("com.example.alpha", "com.example.beta", "com.android.systemui"))
            advanceUntilIdle()
            assertTrue(gateway.backedUpPackages.isEmpty())
            assertEquals("com.example.alpha", controller.state.value.currentUninstallTarget)
            controller.cancelUninstallQueue()
            assertNull(controller.state.value.currentUninstallTarget)
            assertTrue(controller.state.value.uninstallQueue.isEmpty())
        } finally {
            controllerScope.cancel()
        }
    }

    @Test
    fun appInspector_andLazyIntegrityReport_workWithSettingsAndVirusTotal() = runTest {
        val app = userApp("com.example.inspect", "InspectMe", isSplit = true, splitCount = 3)
        val gateway = FakeNulvixPlatformGateway().apply {
            installedApps = listOf(app)
        }
        val dispatcher = UnconfinedTestDispatcher(testScheduler)
        val controllerScope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(gateway, controllerScope, dispatcher)

            controller.openAppInspector(app)
            assertEquals(app, controller.state.value.inspectedApp)

            controller.openAppInfoSettings(app.packageName)
            assertEquals(app.packageName, gateway.appInfoSettingsOpenedFor)

            controller.inspectIntegrity(app)
            val report = controller.state.value.integrityDialogReport
            assertNotNull(report)
            assertEquals(app.packageName, report?.packageName)
            assertEquals("f".repeat(64), report?.apkSha256)

            controller.openVirusTotal(report!!.apkSha256!!)
            assertEquals("https://www.virustotal.com/gui/file/${"f".repeat(64)}", gateway.lastOpenedUrl)

            controller.dismissIntegrityDialog()
            assertNull(controller.state.value.integrityDialogReport)

            controller.dismissAppInspector()
            assertNull(controller.state.value.inspectedApp)
        } finally {
            controllerScope.cancel()
        }
    }

    @Test
    fun debloatFlow_copiesCommandsExportsScriptWithFallbackAndManagesHistory() = runTest {
        val gateway = FakeNulvixPlatformGateway()
        val dispatcher = UnconfinedTestDispatcher(testScheduler)
        val controllerScope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(gateway, controllerScope, dispatcher)

            // Critical package selection is blocked silently
            controller.toggleDebloatSelection("com.google.android.gms")
            assertTrue(controller.state.value.selectedDebloatPackages.isEmpty())

            // Critical command copy sets error banner and adds no history
            controller.copyAdbUninstall("com.android.systemui")
            assertTrue(controller.state.value.debloatHistory.isEmpty())
            assertTrue(controller.state.value.statusBanner?.contains("Blocked") == true)

            // Valid command copy appends history and copies to clipboard
            controller.copyAdbUninstall("com.miui.msa.global")
            assertEquals("pm uninstall --user 0 com.miui.msa.global", gateway.lastClipboardText)
            assertEquals(1, controller.state.value.debloatHistory.size)
            assertEquals("com.miui.msa.global", controller.state.value.debloatHistory.first().packageName)

            // Restore copy
            controller.copyAdbRestore("com.miui.msa.global")
            assertEquals("cmd package install-existing com.miui.msa.global", gateway.lastClipboardText)

            // Batch script export success appends all selected packages & clears selection
            controller.toggleDebloatSelection("com.facebook.system")
            controller.toggleDebloatSelection("com.facebook.appmanager")
            assertEquals(2, controller.state.value.selectedDebloatPackages.size)

            gateway.shareDebloatScriptResult = true
            controller.exportBatchDebloatScript()
            assertTrue(gateway.lastSharedDebloatScript?.contains("pm uninstall --user 0 com.facebook.system") == true)
            assertTrue(gateway.lastSharedDebloatScript?.contains("pm uninstall --user 0 com.facebook.appmanager") == true)
            assertTrue(controller.state.value.selectedDebloatPackages.isEmpty())
            assertEquals(3, controller.state.value.debloatHistory.size)

            // Batch script export fallback copies script to clipboard when share returns false
            controller.toggleDebloatSelection("com.miui.analytics")
            gateway.shareDebloatScriptResult = false
            controller.exportBatchDebloatScript()
            assertTrue(gateway.lastClipboardText?.contains("pm uninstall --user 0 com.miui.analytics") == true)
            assertTrue(controller.state.value.statusBanner?.contains("clipboard") == true)

            // Clear history
            controller.clearDebloatHistory()
            assertTrue(controller.state.value.debloatHistory.isEmpty())
        } finally {
            controllerScope.cancel()
        }
    }

    @Test
    fun leftoversFlow_scansWithDiagnosticsAndExecutesConfirmedBatchDelete() = runTest {
        val item1 = AndroidLeftoverItem(
            id = "dup-1",
            displayName = "dup.apk",
            path = "/storage/emulated/0/Download/dup.apk",
            category = AndroidLeftoverCategory.DuplicateDownloadApk,
            sizeBytes = 5_000L,
            isDirectory = false,
            reason = "Already installed"
        )
        val item2 = AndroidLeftoverItem(
            id = "empty-1",
            displayName = "OldApp",
            path = "/storage/emulated/0/OldApp",
            category = AndroidLeftoverCategory.EmptyDirectory,
            sizeBytes = 0L,
            isDirectory = true,
            reason = "Empty folder"
        )
        val protectedItem = AndroidLeftoverItem(
            id = "blocked-1",
            displayName = "data",
            path = "/storage/emulated/0/Android/data",
            category = AndroidLeftoverCategory.OrphanAndroidData,
            sizeBytes = 999L,
            isDirectory = true,
            reason = "Protected"
        )

        val gateway = FakeNulvixPlatformGateway().apply {
            leftoverScanResult = LeftoverScanResult(
                items = listOf(item1, item2, protectedItem),
                androidDataAccessible = false,
                androidObbAccessible = true
            )
            blockedLeftoverIds = setOf("blocked-1")
        }
        val dispatcher = UnconfinedTestDispatcher(testScheduler)
        val controllerScope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(gateway, controllerScope, dispatcher)

            controller.scanLeftovers()
            val scanned = controller.state.value
            assertFalse(scanned.isScanningLeftovers)
            assertEquals(3, scanned.leftoverItems.size)
            assertFalse(scanned.androidDataAccessible)
            assertTrue(scanned.androidObbAccessible)

            controller.selectAllVisibleLeftovers(listOf(item1, item2))
            assertEquals(setOf("dup-1", "empty-1"), controller.state.value.selectedLeftoverIds)

            controller.requestBatchDeleteLeftoversConfirmation()
            val confirm = controller.state.value.pendingConfirmAction
            assertTrue(confirm is NulvixConfirmAction.DeleteLeftovers)
            assertEquals(2, (confirm as NulvixConfirmAction.DeleteLeftovers).items.size)

            controller.confirmPendingAction()
            assertEquals(listOf(protectedItem), controller.state.value.leftoverItems)
            assertTrue(controller.state.value.selectedLeftoverIds.isEmpty())
            assertTrue(controller.state.value.statusBanner?.contains("Cleaned 2 of 2") == true)

            // Attempting to clean blocked item preserves item and shows scoped/protected banner
            controller.requestDeleteLeftoverConfirmation(protectedItem)
            controller.confirmPendingAction()
            assertEquals(listOf(protectedItem), controller.state.value.leftoverItems)
            assertTrue(controller.state.value.statusBanner?.contains("Blocked or unavailable") == true)
        } finally {
            controllerScope.cancel()
        }
    }

    @Test
    fun vaultFlow_handlesBackupShareReinstallPermissionGateCopyAndConfirmedDelete() = runTest {
        val app = userApp("com.example.split", "Split App", isSplit = true, splitCount = 2)
        val missingSourceApp = userApp("com.example.nosrc", "No Source", sourceApkPath = null)
        val gateway = FakeNulvixPlatformGateway().apply {
            installedApps = listOf(app, missingSourceApp)
            canInstallPackages = false
        }
        val dispatcher = UnconfinedTestDispatcher(testScheduler)
        val controllerScope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(gateway, controllerScope, dispatcher)

            // Missing source path reports error banner
            controller.backupApk(missingSourceApp)
            assertTrue(controller.state.value.statusBanner?.contains("unavailable") == true)

            // Split APK backup succeeds and includes split note in banner
            controller.backupApk(app)
            assertEquals(1, controller.state.value.vaultEntries.size)
            assertTrue(controller.state.value.statusBanner?.contains("base APK only") == true)
            val entry = controller.state.value.vaultEntries.single()

            // Share APK
            gateway.shareApkResult = true
            controller.shareVaultApk(entry)
            assertEquals(entry.id, gateway.lastSharedVaultEntryId)

            gateway.shareApkResult = false
            controller.shareVaultApk(entry)
            assertTrue(controller.state.value.statusBanner?.contains("Unable to share") == true)

            // Copy SHA-256
            controller.copySha256("SHA-256", entry.sha256)
            assertEquals(entry.sha256, gateway.lastClipboardText)

            // Reinstall blocked by unknown app sources permission -> routes to settings
            controller.reinstallVaultEntry(entry)
            assertTrue(gateway.openedUnknownAppSources)
            assertNull(gateway.lastInstalledApkFile)
            assertTrue(controller.state.value.statusBanner?.contains("Install unknown apps") == true)

            // Reinstall permitted -> launches APK install
            gateway.canInstallPackages = true
            gateway.launchApkInstallResult = true
            controller.reinstallVaultEntry(entry)
            assertEquals(File(entry.apkPath).path, gateway.lastInstalledApkFile?.path)

            // Confirmed vault delete
            controller.requestDeleteVaultEntryConfirmation(entry)
            assertTrue(controller.state.value.pendingConfirmAction is NulvixConfirmAction.DeleteVaultEntry)
            controller.confirmPendingAction()
            assertTrue(controller.state.value.vaultEntries.isEmpty())
            assertTrue(controller.state.value.statusBanner?.contains("Removed com.example.split") == true)
        } finally {
            controllerScope.cancel()
        }
    }

    private fun userApp(
        packageName: String,
        displayName: String,
        isSystem: Boolean = false,
        sourceApkPath: String? = "/data/app/$packageName/base.apk",
        isSplit: Boolean = false,
        splitCount: Int = 0
    ) = InstalledAndroidApp(
        packageName = packageName,
        displayName = displayName,
        versionName = "1.0.0",
        versionCode = 10L,
        isSystemApp = isSystem,
        sourceApkPath = sourceApkPath,
        apkSizeBytes = 12_000_000L,
        dataSizeBytes = 3_000_000L,
        cacheSizeBytes = 1_000_000L,
        installedTimeMs = 1_700_000_000_000L,
        isSplitApk = isSplit,
        splitCount = splitCount
    )
}

private class FakeNulvixPlatformGateway : NulvixPlatformGateway {
    var usageStatsAccess = false
    var allFilesAccess = false
    var canInstallPackages = true
    var shizukuInstalled = false
    var deviceStorage = DeviceStorageSummary(64_000_000_000L, 32_000_000_000L)
    var installedApps: List<InstalledAndroidApp> = emptyList()
    var leftoverScanResult = LeftoverScanResult(emptyList(), androidDataAccessible = false, androidObbAccessible = false)
    var blockedLeftoverIds: Set<String> = emptySet()
    var vaultEntries: MutableList<ApkVaultEntry> = mutableListOf()
    var debloatHistory: MutableList<DebloatHistoryEntry> = mutableListOf()

    var shareApkResult = true
    var shareDebloatScriptResult = true
    var launchApkInstallResult = true

    var refreshCount = 0
    val backedUpPackages = mutableListOf<String>()
    var openedUsageSettings = false
    var openedAllFilesSettings = false
    var openedUnknownAppSources = false
    var appInfoSettingsOpenedFor: String? = null
    var lastOpenedUrl: String? = null
    var lastClipboardText: String? = null
    var lastSharedVaultEntryId: String? = null
    var lastSharedDebloatScript: String? = null
    var lastInstalledApkFile: File? = null

    override fun hasUsageStatsAccess(): Boolean = usageStatsAccess
    override fun hasAllFilesAccess(): Boolean = allFilesAccess
    override fun canRequestPackageInstalls(): Boolean = canInstallPackages
    override fun isShizukuInstalled(): Boolean = shizukuInstalled
    override fun getDeviceStorageSummary(): DeviceStorageSummary = deviceStorage

    override fun loadInstalledApps(): List<InstalledAndroidApp> {
        refreshCount++
        return installedApps
    }

    override fun scanDeviceLeftovers(installedApps: List<InstalledAndroidApp>): LeftoverScanResult =
        leftoverScanResult

    override fun inspectApkIntegrity(app: InstalledAndroidApp): ApkIntegrityReport =
        ApkIntegrityReport(
            packageName = app.packageName,
            displayName = app.displayName,
            apkPath = app.sourceApkPath,
            apkSha256 = "f".repeat(64),
            signingCertSha256 = "c".repeat(64),
            virusTotalUrl = "https://www.virustotal.com/gui/file/${"f".repeat(64)}",
            note = "Fake integrity check"
        )

    override fun backupApk(app: InstalledAndroidApp): ApkVaultEntry {
        backedUpPackages += app.packageName
        val entry = ApkVaultEntry(
            id = "${app.packageName}-${app.versionName}.apk",
            packageName = app.packageName,
            versionName = app.versionName,
            apkPath = "/vault/${app.packageName}-${app.versionName}.apk",
            sha256 = "a".repeat(64),
            sizeBytes = app.apkSizeBytes,
            backedUpAtMs = 1_700_000_000_000L
        )
        vaultEntries.removeAll { it.id == entry.id }
        vaultEntries.add(0, entry)
        return entry
    }

    override fun listVaultEntries(): List<ApkVaultEntry> = vaultEntries.toList()

    override fun deleteVaultEntry(entry: ApkVaultEntry): Boolean =
        vaultEntries.removeAll { it.id == entry.id }

    override fun deleteLeftover(item: AndroidLeftoverItem): Boolean =
        item.id !in blockedLeftoverIds

    override fun launchSystemUninstall(packageName: String) = Unit

    override fun launchAppInfoSettings(packageName: String) {
        appInfoSettingsOpenedFor = packageName
    }

    override fun launchApkInstall(apkFile: File): Boolean {
        lastInstalledApkFile = apkFile
        return launchApkInstallResult
    }

    override fun openUnknownAppSourcesSettings() {
        openedUnknownAppSources = true
    }

    override fun shareApkFile(entry: ApkVaultEntry): Boolean {
        lastSharedVaultEntryId = entry.id
        return shareApkResult
    }

    override fun shareDebloatScript(scriptContent: String): Boolean {
        lastSharedDebloatScript = scriptContent
        return shareDebloatScriptResult
    }

    override fun openUsageStatsSettings() {
        openedUsageSettings = true
    }

    override fun openAllFilesSettings() {
        openedAllFilesSettings = true
    }

    override fun openUrl(url: String) {
        lastOpenedUrl = url
    }

    override fun copyToClipboard(label: String, text: String) {
        lastClipboardText = text
    }

    override fun loadDebloatHistory(): List<DebloatHistoryEntry> = debloatHistory.toList()

    override fun appendDebloatHistory(entry: DebloatHistoryEntry): List<DebloatHistoryEntry> {
        debloatHistory = (listOf(entry) + debloatHistory).take(50).toMutableList()
        return debloatHistory.toList()
    }

    override fun clearDebloatHistory(): List<DebloatHistoryEntry> {
        debloatHistory.clear()
        return emptyList()
    }
}
