package com.nulvix.uninstaller

import com.nulvix.uninstaller.core.debloat.AndroidDebloatCatalog
import com.nulvix.uninstaller.core.leftovers.AndroidLeftoverScanner
import com.nulvix.uninstaller.core.model.AndroidLeftoverCategory
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.AppQueryEngine
import com.nulvix.uninstaller.core.model.AppSortOption
import com.nulvix.uninstaller.core.model.AppsFilter
import com.nulvix.uninstaller.core.model.DebloatHistoryEntry
import com.nulvix.uninstaller.core.model.DeviceStorageSummary
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.model.LeftoverScanResult
import com.nulvix.uninstaller.core.platform.DebloatHistoryStore
import com.nulvix.uninstaller.core.platform.NulvixPlatformGateway
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import com.nulvix.uninstaller.ui.NulvixStateController
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@OptIn(ExperimentalCoroutinesApi::class)
class NulvixChallengerRegressionTests {
    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun safetyGuard_rejectsPackageInjectionUnicodeSpacesAndSingleSegment() {
        val maliciousInputs = listOf(
            "",
            "   ",
            "single",
            "com.example; rm -rf /",
            "com.example\nrm -rf /",
            "com.example\r\nreboot",
            "com.example && id",
            "com.example | cat /etc/passwd",
            "com.example $(id)",
            "com.example `id`",
            "com.example app",
            "com.exämple.app",
            "com.123bad.app",
            "com.example..app",
            "../com.example.app",
            "com/example/app",
            "com\\example\\app",
            "com.example.",
            ".com.example"
        )
        for (candidate in maliciousInputs) {
            assertFalse("Expected invalid package: '$candidate'", AndroidSafetyGuard.isValidAndroidPackageName(candidate))
            var uninstallRejected = false
            try {
                AndroidDebloatCatalog.buildUninstallCommand(candidate)
            } catch (_: IllegalArgumentException) {
                uninstallRejected = true
            }
            assertTrue("Expected buildUninstallCommand to reject '$candidate'", uninstallRejected)

            var restoreRejected = false
            try {
                AndroidDebloatCatalog.buildRestoreCommand(candidate)
            } catch (_: IllegalArgumentException) {
                restoreRejected = true
            }
            assertTrue("Expected buildRestoreCommand to reject '$candidate'", restoreRejected)
        }

        // Valid uppercase segment and trailing whitespace still normalize cleanly
        assertEquals(
            "pm uninstall --user 0 Com.Example.App_1",
            AndroidDebloatCatalog.buildUninstallCommand("  Com.Example.App_1\n")
        )
        // Critical system package blocked even with mixed case and whitespace
        var criticalMixedCaseBlocked = false
        try {
            AndroidDebloatCatalog.buildUninstallCommand("  COM.ANDROID.SYSTEMUI \n")
        } catch (_: IllegalArgumentException) {
            criticalMixedCaseBlocked = true
        }
        assertTrue(criticalMixedCaseBlocked)
    }

    @Test
    fun safetyGuard_blocksPathTraversalTrailingSlashesAndCaseVariantsOnMediaRoots() {
        val storage = tempFolder.newFolder("probe_storage")
        val dcimCamera = File(storage, "DCIM/Camera").apply { mkdirs() }
        File(dcimCamera, "keep.jpg").writeText("photo")

        // Traversal via .. into protected root or outside storage must be blocked
        val traversalIntoData = File(storage, "Temp/../Android/data")
        val traversalIntoRoot = File(storage, "Download/..")
        val traversalOutside = File(storage, "../outside_secret").apply { mkdirs() }

        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(traversalIntoData.path, storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(traversalIntoRoot.path, storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(storage.absolutePath + "/", storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(storage.absolutePath + "\\", storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(storage, "dcim").path, storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(storage, "pictures/Vacation").path, storage))

        assertFalse(AndroidLeftoverScanner.deleteLeftoverSafely(traversalIntoData, storage))
        assertFalse(AndroidLeftoverScanner.deleteLeftoverSafely(traversalIntoRoot, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(traversalOutside, storage))
        assertTrue(dcimCamera.exists())
    }

    @Test
    fun apkVaultManager_writeDebloatScriptSanitizesTraversalUnicodeAndBlankNames() {
        val scriptDir = tempFolder.newFolder("debloat_scripts")

        val blankFallback = ApkVaultManager.writeDebloatScript(scriptDir, "   ", "#!/system/bin/sh\n")
        assertEquals("nulvix-debloat.sh", blankFallback.name)
        assertEquals(scriptDir.canonicalPath, blankFallback.parentFile?.canonicalPath)

        val unicodeName = ApkVaultManager.writeDebloatScript(scriptDir, "../../üñîçødê;rm.SH", "echo safe")
        assertTrue(unicodeName.name.endsWith(".SH"))
        assertEquals(scriptDir.canonicalPath, unicodeName.parentFile?.canonicalPath)

        for (bad in listOf(".", "..", "../../", ".hidden.sh", "///...")) {
            var rejected = false
            try {
                ApkVaultManager.writeDebloatScript(scriptDir, bad, "echo bad")
            } catch (_: IllegalArgumentException) {
                rejected = true
            }
            assertTrue("Expected writeDebloatScript to reject '$bad'", rejected)
        }
    }

    @Test
    fun leftoverScanner_skipsHiddenNomediaDirsAndHandlesApkVersionComparisons() {
        val storage = tempFolder.newFolder("scanner_edge_storage")
        val now = 1_900_000_000_000L

        // Non-hidden empty folder containing a hidden .nomedia subfolder or .nomedia file MUST NOT be deleted
        val folderWithNomediaDir = File(storage, "UserPhotos").apply { mkdirs() }
        File(folderWithNomediaDir, ".nomedia").mkdirs()

        val folderWithNomediaFile = File(storage, "UserMusic").apply { mkdirs() }
        File(folderWithNomediaFile, ".nomedia").writeText("")

        // Folder with deep nested empty folders (only top-most emitted)
        val deepEmpty = File(storage, "LegacyApp").apply { mkdirs() }
        File(deepEmpty, "a/b/c/d").mkdirs()

        // Download APKs: equal versionCode, lower versionCode, higher versionCode (fresh vs stale)
        val downloads = File(storage, "Download").apply { mkdirs() }
        val equalVerApk = File(downloads, "app-equal.apk").apply {
            writeText("eq")
            setLastModified(now - 1_000L) // fresh, still duplicate because versionCode == installed
        }
        val higherVerFreshApk = File(downloads, "app-higher-fresh.apk").apply {
            writeText("hi")
            setLastModified(now - 1_000L) // fresh & newer -> must NOT be flagged at all
        }
        val higherVerStaleApk = File(downloads, "app-higher-stale.apk").apply {
            writeText("hi-old")
            setLastModified(now - 10L * 86_400_000L) // stale & newer -> StaleDownloadApk only
        }

        val result = AndroidLeftoverScanner.scanStorageWithDiagnostics(
            installedPackages = setOf("com.example.target"),
            externalStorageRoot = storage,
            nowMs = now,
            staleApkDays = 7,
            installedVersions = mapOf("com.example.target" to 100L),
            includeEmptyDirs = true,
            apkPackageReader = { file ->
                when (file.name) {
                    "app-equal.apk" -> "com.example.target" to 100L
                    "app-higher-fresh.apk" -> "com.example.target" to 101L
                    "app-higher-stale.apk" -> "com.example.target" to 105L
                    else -> null
                }
            }
        )

        val emptyPaths = result.items
            .filter { it.category == AndroidLeftoverCategory.EmptyDirectory }
            .map { File(it.path).canonicalPath }
            .toSet()
        assertEquals(setOf(deepEmpty.canonicalPath), emptyPaths)
        assertFalse(emptyPaths.contains(folderWithNomediaDir.canonicalPath))
        assertFalse(emptyPaths.contains(folderWithNomediaFile.canonicalPath))

        val dupNames = result.items
            .filter { it.category == AndroidLeftoverCategory.DuplicateDownloadApk }
            .map { it.displayName }
        assertEquals(listOf("app-equal.apk"), dupNames)

        val staleNames = result.items
            .filter { it.category == AndroidLeftoverCategory.StaleDownloadApk }
            .map { it.displayName }
        assertEquals(listOf("app-higher-stale.apk"), staleNames)

        assertFalse(result.items.any { it.path == higherVerFreshApk.absolutePath })
        assertTrue(equalVerApk.exists() && higherVerStaleApk.exists())
    }

    @Test
    fun appQueryEngine_handlesZeroByteAppsNegativeTimestampsAndMixedWhitespace() {
        val now = 2_000_000_000_000L
        val zeroByteApp = InstalledAndroidApp(
            packageName = "com.example.zerobyte",
            displayName = "Zero Byte App",
            versionName = "1.0",
            versionCode = 1L,
            isSystemApp = false,
            sourceApkPath = null,
            apkSizeBytes = 0L,
            dataSizeBytes = 0L,
            cacheSizeBytes = 0L,
            installedTimeMs = 0L,
            lastUsedTimeMs = 0L
        )
        val negativeTimeApp = InstalledAndroidApp(
            packageName = "com.example.negtime",
            displayName = "Negative Time App",
            versionName = "1.0",
            versionCode = 1L,
            isSystemApp = false,
            sourceApkPath = null,
            apkSizeBytes = 512L,
            dataSizeBytes = 0L,
            cacheSizeBytes = 0L,
            installedTimeMs = -100L,
            lastUsedTimeMs = -500L
        )
        val futureUsedApp = InstalledAndroidApp(
            packageName = "com.example.future",
            displayName = "Future Used App",
            versionName = "1.0",
            versionCode = 1L,
            isSystemApp = false,
            sourceApkPath = null,
            apkSizeBytes = 1024L,
            dataSizeBytes = 0L,
            cacheSizeBytes = 0L,
            installedTimeMs = now + 5_000L,
            lastUsedTimeMs = now + 10_000L
        )

        val all = listOf(zeroByteApp, negativeTimeApp, futureUsedApp)

        // Mixed whitespace query behaves as empty query
        val whitespaceFiltered = AppQueryEngine.filterAndSortApps(
            apps = all,
            query = " \t\n  ",
            filter = AppsFilter.All,
            unused30DaysOnly = false,
            sort = AppSortOption.NameAsc,
            nowMs = now
        )
        assertEquals(3, whitespaceFiltered.size)

        // unused30DaysOnly must exclude 0L, negative, and future lastUsedTimeMs
        val unused = AppQueryEngine.filterAndSortApps(
            apps = all,
            query = "",
            filter = AppsFilter.All,
            unused30DaysOnly = true,
            sort = AppSortOption.LastUsedOldest,
            nowMs = now
        )
        assertTrue(unused.isEmpty())

        // LastUsedOldest places positive timestamp before 0/negative
        val sortedByLastUsed = AppQueryEngine.filterAndSortApps(
            apps = all,
            query = "",
            filter = AppsFilter.All,
            unused30DaysOnly = false,
            sort = AppSortOption.LastUsedOldest,
            nowMs = now
        )
        assertEquals("com.example.future", sortedByLastUsed.first().packageName)
        assertEquals("0 B", AppQueryEngine.formatBytes(zeroByteApp.totalSizeBytes))
    }

    @Test
    fun stateController_ignoresEmptySelectionsAndRapidAdvanceOnEmptyQueue() = runTest {
        val gateway = ChallengerFakeGateway()
        val dispatcher = StandardTestDispatcher(testScheduler)
        val scope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(gateway, scope, dispatcher)
            advanceUntilIdle()

            controller.requestBatchUninstallConfirmation()
            assertNull(controller.state.value.pendingConfirmAction)

            controller.requestBatchDeleteLeftoversConfirmation()
            assertNull(controller.state.value.pendingConfirmAction)

            controller.startBatchUninstall(emptyList())
            controller.startBatchUninstall(listOf("com.android.systemui", "bad;pkg"))
            advanceUntilIdle()
            assertNull(controller.state.value.currentUninstallTarget)
            assertTrue(controller.state.value.uninstallQueue.isEmpty())

            controller.exportBatchDebloatScript()
            assertTrue(controller.state.value.statusBanner?.contains("Select one or more") == true)

            // Calling advanceUninstallQueue when already empty safely resets and refreshes
            val refreshesBefore = gateway.refreshCount
            controller.advanceUninstallQueue()
            advanceUntilIdle()
            assertEquals(refreshesBefore + 1, gateway.refreshCount)
            assertNull(controller.state.value.currentUninstallTarget)
        } finally {
            scope.cancel()
        }
    }

    @Test
    fun debloatHistoryStore_handlesCorruptedLinesAndTrailingBackslashes() {
        val dir = tempFolder.newFolder("corrupt_history")
        val file = File(dir, "history.tsv")
        file.writeText(
            listOf(
                "",
                "malformed_without_tabs",
                "a\tb\tc\td\tnot_a_number",
                "com.valid.pkg\tValid\\\\Name\\n2\tpm uninstall --user 0 com.valid.pkg\tcmd package install-existing com.valid.pkg\t12345"
            ).joinToString("\n")
        )

        val loaded = DebloatHistoryStore(file).load()
        assertEquals(1, loaded.size)
        assertEquals("Valid\\Name\n2", loaded.single().displayName)
        assertEquals(12345L, loaded.single().recordedAtMs)
    }

    @Test
    fun stateController_refreshAllSerializesLatestWinsAndPrunesRemovedSelections() {
        val appA = InstalledAndroidApp("com.example.a", "App A", "1.0", 1L, false, "/data/app/a.apk", 100L, 0L, 0L, 1000L)
        val appB = InstalledAndroidApp("com.example.b", "App B", "1.0", 1L, false, "/data/app/b.apk", 100L, 0L, 0L, 1000L)
        val debloatApp = InstalledAndroidApp("com.facebook.system", "Meta Stub", "1.0", 1L, true, "/system/app/meta.apk", 100L, 0L, 0L, 1000L)
        val leftover1 = AndroidLeftoverItem("l1", "old.apk", "/storage/emulated/0/Download/old.apk", AndroidLeftoverCategory.StaleDownloadApk, 128L, false, "Stale")

        val firstRefreshStarted = CountDownLatch(1)
        val allowFirstRefreshFinish = CountDownLatch(1)
        var callIndex = 0
        var appsToReturn: List<InstalledAndroidApp> = listOf(appA, appB, debloatApp)

        val gateway = ChallengerFakeGateway(
            onLoadApps = {
                val idx = ++callIndex
                if (idx == 2) {
                    // Slow in-flight refresh #2
                    firstRefreshStarted.countDown()
                    allowFirstRefreshFinish.await(5, TimeUnit.SECONDS)
                    listOf(appA, appB, debloatApp)
                } else {
                    appsToReturn
                }
            },
            onScanLeftovers = {
                LeftoverScanResult(listOf(leftover1), androidDataAccessible = false, androidObbAccessible = false)
            }
        )

        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
        try {
            val controller = NulvixStateController(gateway, scope, Dispatchers.IO)
            waitUntil { !controller.state.value.isLoadingApps && controller.state.value.installedApps.size == 3 }

            // Select apps, debloat candidate, and leftovers before a new refresh removes appA and debloatApp
            controller.togglePackageSelection(appA.packageName)
            controller.togglePackageSelection(appB.packageName)
            controller.toggleDebloatSelection(debloatApp.packageName)
            controller.toggleDebloatSelection("com.miui.msa.global")
            controller.scanLeftovers()
            waitUntil { !controller.state.value.isScanningLeftovers && controller.state.value.leftoverItems.size == 1 }
            controller.toggleLeftoverSelection("l1")
            controller.toggleLeftoverSelection("stale-nonexistent-id")

            // Trigger slow refresh #2, wait until it's mid-flight, then trigger newer refresh #3
            controller.refreshAll()
            assertTrue(firstRefreshStarted.await(5, TimeUnit.SECONDS))

            appsToReturn = listOf(appB)
            controller.refreshAll()
            waitUntil { !controller.state.value.isLoadingApps && controller.state.value.installedApps == listOf(appB) }

            // Now let slow refresh #2 finish; it must NOT overwrite newer refresh #3 snapshot
            allowFirstRefreshFinish.countDown()
            Thread.sleep(150)

            val finalState = controller.state.value
            assertEquals(listOf(appB), finalState.installedApps)
            assertEquals(setOf(appB.packageName), finalState.selectedPackages)
            // debloatApp transitioned from installed -> uninstalled, so it must be pruned while com.miui.msa.global stays
            assertEquals(setOf("com.miui.msa.global"), finalState.selectedDebloatPackages)
            // stale-nonexistent-id pruned while valid l1 remains
            assertEquals(setOf("l1"), finalState.selectedLeftoverIds)
        } finally {
            allowFirstRefreshFinish.countDown()
            scope.cancel()
        }
    }

    @Test
    fun stateController_batchUninstallAbortsOnBackupFailureAndCancelPreventsResurrection() = runTest {
        val appA = InstalledAndroidApp("com.example.a", "App A", "1.0", 1L, false, "/data/app/a.apk", 100L, 0L, 0L, 1000L)
        val appB = InstalledAndroidApp("com.example.b", "App B", "1.0", 1L, false, "/data/app/b.apk", 100L, 0L, 0L, 1000L)

        // Part 1: Backup failure aborts batch uninstall with statusBanner warning
        val failGateway = ChallengerFakeGateway(
            onLoadApps = { listOf(appA, appB) },
            onBackupApk = { throw IllegalStateException("disk full") }
        )
        val dispatcher = StandardTestDispatcher(testScheduler)
        val scope = CoroutineScope(SupervisorJob() + dispatcher)
        try {
            val controller = NulvixStateController(failGateway, scope, dispatcher)
            advanceUntilIdle()

            controller.setBackupBeforeBatchUninstall(true)
            controller.startBatchUninstall(listOf(appA.packageName, appB.packageName))
            advanceUntilIdle()

            val state = controller.state.value
            assertNull(state.currentUninstallTarget)
            assertTrue(state.uninstallQueue.isEmpty())
            assertTrue(state.statusBanner?.contains("backup failed", ignoreCase = true) == true)
            assertTrue(state.statusBanner?.contains("cancelled", ignoreCase = true) == true)
        } finally {
            scope.cancel()
        }

        // Part 2: Cancelling while backup is in-flight prevents queue resurrection
        val backupStarted = CountDownLatch(1)
        val allowBackupFinish = CountDownLatch(1)
        val raceGateway = ChallengerFakeGateway(
            onLoadApps = { listOf(appA, appB) },
            onBackupApk = { app ->
                backupStarted.countDown()
                allowBackupFinish.await(5, TimeUnit.SECONDS)
                ApkVaultEntry(
                    id = "${app.packageName}.apk",
                    packageName = app.packageName,
                    versionName = app.versionName,
                    apkPath = "/vault/${app.packageName}.apk",
                    sha256 = "a".repeat(64),
                    sizeBytes = 100L,
                    backedUpAtMs = 1L
                )
            }
        )
        val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
        try {
            val controller = NulvixStateController(raceGateway, ioScope, Dispatchers.IO)
            waitUntil { !controller.state.value.isLoadingApps }

            controller.setBackupBeforeBatchUninstall(true)
            controller.startBatchUninstall(listOf(appA.packageName, appB.packageName))
            assertTrue(backupStarted.await(5, TimeUnit.SECONDS))

            controller.cancelUninstallQueue()
            allowBackupFinish.countDown()
            Thread.sleep(150)

            assertNull(controller.state.value.currentUninstallTarget)
            assertTrue(controller.state.value.uninstallQueue.isEmpty())
        } finally {
            allowBackupFinish.countDown()
            ioScope.cancel()
        }
    }

    @Test
    fun stateController_scanLeftoversWaitsForActiveRefreshInsteadOfScanningEmptyApps() {
        val appA = InstalledAndroidApp("com.example.a", "App A", "1.0", 1L, false, "/data/app/a.apk", 100L, 0L, 0L, 1000L)
        val refreshStarted = CountDownLatch(1)
        val allowRefreshFinish = CountDownLatch(1)
        var capturedAppsDuringScan: List<InstalledAndroidApp>? = null

        val gateway = ChallengerFakeGateway(
            onLoadApps = {
                refreshStarted.countDown()
                allowRefreshFinish.await(5, TimeUnit.SECONDS)
                listOf(appA)
            },
            onScanLeftovers = { apps ->
                capturedAppsDuringScan = apps
                LeftoverScanResult(emptyList(), androidDataAccessible = false, androidObbAccessible = false)
            }
        )

        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
        try {
            val controller = NulvixStateController(gateway, scope, Dispatchers.IO)
            assertTrue(refreshStarted.await(5, TimeUnit.SECONDS))
            assertTrue(controller.state.value.isLoadingApps)
            assertTrue(controller.state.value.installedApps.isEmpty())

            // Trigger scanLeftovers while initial refreshAll is blocked
            controller.scanLeftovers()
            Thread.sleep(50)
            // Release refreshAll
            allowRefreshFinish.countDown()

            waitUntil { !controller.state.value.isLoadingApps && !controller.state.value.isScanningLeftovers }
            assertEquals(listOf(appA), capturedAppsDuringScan)
        } finally {
            allowRefreshFinish.countDown()
            scope.cancel()
        }
    }

    @Test
    fun safetyGuard_blocksLowercaseAndMixedCaseFusePathsWithoutOverride() {
        // Windows File.canonicalPath prepends current drive letter (e.g. "I:") to "/storage/emulated/0/...",
        // whereas Android/Linux POSIX canonicalPath preserves leading "/storage/emulated/0/...".
        val storage = tempFolder.newFolder("fuse_case_root")
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(storage, "android/data").absolutePath, storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(storage, "ANDROID/OBB").absolutePath, storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(storage, "download").absolutePath, storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(storage, "nulvixapkvault").absolutePath, storage))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(storage, "NULVIXAPKVAULT/app.apk").absolutePath, storage))

        // Without storageRootOverride: NulvixApkVault segment & mediaDirs work on all OSes;
        // absolute /storage/emulated/0/* paths match on POSIX/Android (and when drive-letter free).
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath("/storage/emulated/0/nulvixapkvault"))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath("/storage/emulated/0/NULVIXAPKVAULT/base.apk"))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath("/storage/emulated/0/dcim"))
        if (File.separatorChar == '/') {
            assertTrue(AndroidSafetyGuard.isProtectedStoragePath("/storage/emulated/0/android/data"))
            assertTrue(AndroidSafetyGuard.isProtectedStoragePath("/storage/emulated/0/ANDROID/OBB"))
            assertTrue(AndroidSafetyGuard.isProtectedStoragePath("/storage/emulated/0/download"))
            assertTrue(AndroidSafetyGuard.isProtectedStoragePath("/sdcard/android/media"))
        }
    }

    @Test
    fun apkVaultManager_roundTripsNewlinesTabsAndBackslashesInVersionNameMetadata() {
        val sandbox = tempFolder.newFolder("vault_meta_escape")
        val srcApk = File(sandbox, "base.apk").apply { writeText("apk-payload-meta-test") }
        val vaultDir = File(sandbox, "NulvixApkVault")
        val trickyVersion = "1.0\nCORRUPT\t\\test"

        val entry = ApkVaultManager.backupApk(
            sourceApk = srcApk,
            packageName = "com.example.meta",
            versionName = trickyVersion,
            vaultDir = vaultDir,
            nowMs = 777_000L
        )
        val listed = ApkVaultManager.listVaultEntries(vaultDir).single()

        assertEquals("com.example.meta", listed.packageName)
        assertEquals(trickyVersion, listed.versionName)
        assertEquals(entry.sha256, listed.sha256)
        assertEquals(entry.sizeBytes, listed.sizeBytes)
        assertEquals(777_000L, listed.backedUpAtMs)
    }

    private fun waitUntil(timeoutMs: Long = 5_000L, predicate: () -> Boolean) {
        val deadline = System.currentTimeMillis() + timeoutMs
        while (System.currentTimeMillis() < deadline) {
            if (predicate()) return
            Thread.sleep(15)
        }
        assertTrue("Timed out waiting for condition", predicate())
    }
}

private class ChallengerFakeGateway(
    private val onLoadApps: () -> List<InstalledAndroidApp> = { emptyList() },
    private val onScanLeftovers: (List<InstalledAndroidApp>) -> LeftoverScanResult = {
        LeftoverScanResult(emptyList(), androidDataAccessible = false, androidObbAccessible = false)
    },
    private val onBackupApk: (InstalledAndroidApp) -> ApkVaultEntry = {
        throw IllegalStateException("backup failed")
    }
) : NulvixPlatformGateway {
    var refreshCount = 0
    override fun hasUsageStatsAccess(): Boolean = false
    override fun hasAllFilesAccess(): Boolean = false
    override fun canRequestPackageInstalls(): Boolean = true
    override fun isShizukuInstalled(): Boolean = false
    override fun getDeviceStorageSummary(): DeviceStorageSummary = DeviceStorageSummary(0L, 0L)
    override fun loadInstalledApps(): List<InstalledAndroidApp> {
        refreshCount++
        return onLoadApps()
    }
    override fun scanDeviceLeftovers(installedApps: List<InstalledAndroidApp>): LeftoverScanResult =
        onScanLeftovers(installedApps)
    override fun inspectApkIntegrity(app: InstalledAndroidApp): ApkIntegrityReport =
        ApkIntegrityReport(app.packageName, app.displayName, null, null, null, null, "")
    override fun backupApk(app: InstalledAndroidApp): ApkVaultEntry = onBackupApk(app)
    override fun listVaultEntries(): List<ApkVaultEntry> = emptyList()
    override fun deleteVaultEntry(entry: ApkVaultEntry): Boolean = false
    override fun deleteLeftover(item: AndroidLeftoverItem): Boolean = false
    override fun launchSystemUninstall(packageName: String) = Unit
    override fun launchAppInfoSettings(packageName: String) = Unit
    override fun launchApkInstall(apkFile: File): Boolean = false
    override fun openUnknownAppSourcesSettings() = Unit
    override fun shareApkFile(entry: ApkVaultEntry): Boolean = false
    override fun shareDebloatScript(scriptContent: String): Boolean = false
    override fun openUsageStatsSettings() = Unit
    override fun openAllFilesSettings() = Unit
    override fun openUrl(url: String) = Unit
    override fun copyToClipboard(label: String, text: String) = Unit
    override fun loadDebloatHistory(): List<DebloatHistoryEntry> = emptyList()
    override fun appendDebloatHistory(entry: DebloatHistoryEntry): List<DebloatHistoryEntry> = emptyList()
    override fun clearDebloatHistory(): List<DebloatHistoryEntry> = emptyList()
}
