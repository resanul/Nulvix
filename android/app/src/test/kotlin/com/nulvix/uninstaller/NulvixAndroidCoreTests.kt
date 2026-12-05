package com.nulvix.uninstaller

import com.nulvix.uninstaller.core.debloat.AndroidDebloatCatalog
import com.nulvix.uninstaller.core.leftovers.AndroidLeftoverScanner
import com.nulvix.uninstaller.core.model.AndroidLeftoverCategory
import com.nulvix.uninstaller.core.model.AppQueryEngine
import com.nulvix.uninstaller.core.model.AppSortOption
import com.nulvix.uninstaller.core.model.AppsFilter
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.DebloatHistoryEntry
import com.nulvix.uninstaller.core.model.DebloatSafetyTier
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.platform.DebloatHistoryStore
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class NulvixAndroidCoreTests {
    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun safetyGuard_validatesPackagesAndProtectsCriticalSystemAndStorage() {
        assertTrue(AndroidSafetyGuard.isValidAndroidPackageName("com.instagram.android"))
        assertTrue(AndroidSafetyGuard.isValidAndroidPackageName("org.telegram.messenger"))
        assertFalse(AndroidSafetyGuard.isValidAndroidPackageName("com.bad;rm"))
        assertFalse(AndroidSafetyGuard.isValidAndroidPackageName("../etc/passwd"))
        assertFalse(AndroidSafetyGuard.isValidAndroidPackageName("singleword"))

        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("android"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.systemui"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.google.android.gms"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.google.android.webview"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.providers.media"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.nulvix.uninstaller"))
        assertFalse(AndroidSafetyGuard.isCriticalSystemPackage("com.facebook.appmanager"))

        val root = tempFolder.newFolder("storage")
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(root.absolutePath, root))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(root, "DCIM").absolutePath, root))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(root, "DCIM/Camera/photo.jpg").absolutePath, root))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(root, "Android/data").absolutePath, root))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(root, "Android/obb").absolutePath, root))
        assertTrue(AndroidSafetyGuard.isProtectedStoragePath(File(root, "NulvixApkVault").absolutePath, root))
        assertFalse(AndroidSafetyGuard.isProtectedStoragePath(File(root, "Android/data/com.removed.app").absolutePath, root))
    }

    @Test
    fun debloatCatalog_buildsRootlessAdbCommandsAndRefusesCriticalOsPackages() {
        val removeCmd = AndroidDebloatCatalog.buildUninstallCommand("com.miui.msa.global")
        assertEquals("pm uninstall --user 0 com.miui.msa.global", removeCmd)

        val restoreCmd = AndroidDebloatCatalog.buildRestoreCommand("com.miui.msa.global")
        assertEquals("cmd package install-existing com.miui.msa.global", restoreCmd)

        var blocked = false
        try {
            AndroidDebloatCatalog.buildUninstallCommand("com.google.android.gms")
        } catch (_: IllegalArgumentException) {
            blocked = true
        }
        assertTrue("Critical OS package must throw IllegalArgumentException", blocked)

        val matched = AndroidDebloatCatalog.matchInstalled(setOf("com.facebook.system", "com.android.systemui"))
        assertTrue(matched.first { it.packageName == "com.facebook.system" }.isInstalled)
        assertEquals(DebloatSafetyTier.Protected, matched.first { it.packageName == "com.android.systemui" }.safetyTier)
    }

    @Test
    fun leftoverScanner_findsOrphanAndroidDataObbAndStaleDownloadsWhileIgnoringInstalled() {
        val storage = tempFolder.newFolder("emulated0")
        val now = 1_700_000_000_000L

        val orphanData = File(storage, "Android/data/com.oldgame.rpg").apply { mkdirs() }
        File(orphanData, "save.bin").writeText("12345678")

        val activeData = File(storage, "Android/data/org.telegram.messenger").apply { mkdirs() }
        File(activeData, "cache.dat").writeText("active")

        val orphanObb = File(storage, "Android/obb/com.removed.studio").apply { mkdirs() }
        File(orphanObb, "main.obb").writeText("assets")

        val downloads = File(storage, "Download").apply { mkdirs() }
        val staleApk = File(downloads, "old-installer.apk").apply {
            writeText("apkbytes")
            setLastModified(now - 10L * 86_400_000L)
        }
        val freshApk = File(downloads, "fresh-installer.apk").apply {
            writeText("apkbytes")
            setLastModified(now - 1L * 86_400_000L)
        }

        val items = AndroidLeftoverScanner.scanStorage(
            installedPackages = setOf("org.telegram.messenger"),
            externalStorageRoot = storage,
            nowMs = now,
            staleApkDays = 7
        )

        assertEquals(3, items.size)
        assertTrue(items.any { it.category == AndroidLeftoverCategory.OrphanAndroidData && it.displayName == "com.oldgame.rpg" })
        assertTrue(items.any { it.category == AndroidLeftoverCategory.OrphanAndroidObb && it.displayName == "com.removed.studio" })
        assertTrue(items.any { it.category == AndroidLeftoverCategory.StaleDownloadApk && it.displayName == "old-installer.apk" })
        assertFalse(items.any { it.displayName == "org.telegram.messenger" })
        assertFalse(items.any { it.displayName == "fresh-installer.apk" })

        assertTrue(AndroidLeftoverScanner.deleteLeftoverSafely(staleApk, storage))
        assertFalse(staleApk.exists())
        assertTrue(freshApk.exists())
        assertFalse(AndroidLeftoverScanner.deleteLeftoverSafely(File(storage, "Android/data"), storage))
    }

    @Test
    fun apkVaultManager_backupsListsVerifiesSha256AndSafelyDeletes() {
        val sandbox = tempFolder.newFolder("vault_test")
        val srcApk = File(sandbox, "base.apk").apply { writeText("android-apk-binary-payload-v1") }
        val vaultDir = File(sandbox, "NulvixApkVault")

        val entry = ApkVaultManager.backupApk(srcApk, "com.example.demo", "2.4.1", vaultDir, nowMs = 123456L)
        assertEquals(64, entry.sha256.length)
        assertEquals("https://www.virustotal.com/gui/file/${entry.sha256}", ApkVaultManager.virusTotalUrl(entry.sha256))

        val listed = ApkVaultManager.listVaultEntries(vaultDir)
        assertEquals(1, listed.size)
        assertEquals("com.example.demo", listed[0].packageName)
        assertEquals(entry.sha256, listed[0].sha256)

        val outsideAttack = entry.copy(apkPath = File(sandbox, "base.apk").absolutePath)
        assertFalse(ApkVaultManager.deleteVaultEntry(outsideAttack, vaultDir))
        assertTrue(srcApk.exists())

        assertTrue(ApkVaultManager.deleteVaultEntry(entry, vaultDir))
        assertTrue(ApkVaultManager.listVaultEntries(vaultDir).isEmpty())
    }

    @Test
    fun appQueryEngine_filtersAtUnused30DayBoundaryAndSortsDeterministically() {
        val dayMs = 86_400_000L
        val now = 1_800_000_000_000L
        val threshold100Mb = 100L * 1024L * 1024L

        val largeStaleUser = sampleApp(
            packageName = "com.example.largeold",
            displayName = "Zulu Large",
            isSystemApp = false,
            apkSizeBytes = threshold100Mb,
            installedTimeMs = now - 60L * dayMs,
            lastUsedTimeMs = now - 30L * dayMs // exact 30d boundary
        )
        val recentUser = sampleApp(
            packageName = "com.example.recent",
            displayName = "Alpha Recent",
            isSystemApp = false,
            apkSizeBytes = threshold100Mb - 1L,
            installedTimeMs = now - 2L * dayMs,
            lastUsedTimeMs = now - (30L * dayMs - 1L) // 1ms shy of 30 days
        )
        val unknownUsageUser = sampleApp(
            packageName = "com.example.neverused",
            displayName = "Beta NeverUsed",
            isSystemApp = false,
            apkSizeBytes = 25L * 1024L * 1024L,
            installedTimeMs = now - 10L * dayMs,
            lastUsedTimeMs = 0L
        )
        val veryOldUser = sampleApp(
            packageName = "com.example.ancient",
            displayName = "Charlie Ancient",
            isSystemApp = false,
            apkSizeBytes = 10L * 1024L * 1024L,
            installedTimeMs = now - 120L * dayMs,
            lastUsedTimeMs = now - 90L * dayMs
        )
        val staleSystem = sampleApp(
            packageName = "com.oem.systemtool",
            displayName = "OEM System Tool",
            isSystemApp = true,
            apkSizeBytes = 150L * 1024L * 1024L,
            installedTimeMs = now - 200L * dayMs,
            lastUsedTimeMs = now - 45L * dayMs
        )

        val apps = listOf(largeStaleUser, recentUser, unknownUsageUser, veryOldUser, staleSystem)

        // Filter modes
        assertEquals(5, AppQueryEngine.filterAndSortApps(apps, "", AppsFilter.All, false, AppSortOption.SizeDesc, now).size)
        assertEquals(
            setOf("com.example.largeold", "com.example.recent", "com.example.neverused", "com.example.ancient"),
            AppQueryEngine.filterAndSortApps(apps, "", AppsFilter.User, false, AppSortOption.SizeDesc, now).map { it.packageName }.toSet()
        )
        assertEquals(
            setOf("com.example.largeold", "com.oem.systemtool"),
            AppQueryEngine.filterAndSortApps(apps, "", AppsFilter.Large100Mb, false, AppSortOption.SizeDesc, now).map { it.packageName }.toSet()
        )
        assertEquals(
            listOf("com.oem.systemtool"),
            AppQueryEngine.filterAndSortApps(apps, "", AppsFilter.System, false, AppSortOption.SizeDesc, now).map { it.packageName }
        )

        // unused30DaysOnly excludes system apps, lastUsedTimeMs == 0, and < 30d; includes >= 30d
        val unused = AppQueryEngine.filterAndSortApps(
            apps = apps,
            query = "",
            filter = AppsFilter.All,
            unused30DaysOnly = true,
            sort = AppSortOption.LastUsedOldest,
            nowMs = now
        )
        assertEquals(listOf("com.example.ancient", "com.example.largeold"), unused.map { it.packageName })

        // Search query matches packageName and displayName case-insensitively with whitespace trimmed
        val searchMatches = AppQueryEngine.filterAndSortApps(
            apps = apps,
            query = "  ZULU ",
            filter = AppsFilter.User,
            unused30DaysOnly = false,
            sort = AppSortOption.NameAsc,
            nowMs = now
        )
        assertEquals(listOf("com.example.largeold"), searchMatches.map { it.packageName })

        // Sorting checks across all 4 AppSortOption values
        assertEquals(
            listOf("com.oem.systemtool", "com.example.largeold", "com.example.recent", "com.example.neverused", "com.example.ancient"),
            AppQueryEngine.filterAndSortApps(apps, "", AppsFilter.All, false, AppSortOption.SizeDesc, now).map { it.packageName }
        )
        assertEquals(
            listOf("com.example.recent", "com.example.neverused", "com.example.ancient", "com.oem.systemtool", "com.example.largeold"),
            AppQueryEngine.filterAndSortApps(apps, "", AppsFilter.All, false, AppSortOption.NameAsc, now).map { it.packageName }
        )
        assertEquals(
            listOf("com.example.ancient", "com.oem.systemtool", "com.example.largeold", "com.example.recent", "com.example.neverused"),
            AppQueryEngine.filterAndSortApps(apps, "", AppsFilter.All, false, AppSortOption.LastUsedOldest, now).map { it.packageName }
        )
        assertEquals(
            listOf("com.example.recent", "com.example.neverused", "com.example.largeold", "com.example.ancient", "com.oem.systemtool"),
            AppQueryEngine.filterAndSortApps(apps, "", AppsFilter.All, false, AppSortOption.RecentlyInstalled, now).map { it.packageName }
        )
    }

    @Test
    fun appQueryEngine_mapsDangerousPermissionsAndFormatsBytes() {
        assertEquals("Camera", AppQueryEngine.mapDangerousPermissionLabel("android.permission.CAMERA"))
        assertEquals("Microphone", AppQueryEngine.mapDangerousPermissionLabel(" android.permission.RECORD_AUDIO "))
        assertEquals("Location", AppQueryEngine.mapDangerousPermissionLabel("android.permission.ACCESS_FINE_LOCATION"))
        assertEquals("Location", AppQueryEngine.mapDangerousPermissionLabel("android.permission.ACCESS_BACKGROUND_LOCATION"))
        assertEquals("Contacts", AppQueryEngine.mapDangerousPermissionLabel("android.permission.READ_CONTACTS"))
        assertEquals("Storage / Media", AppQueryEngine.mapDangerousPermissionLabel("android.permission.MANAGE_EXTERNAL_STORAGE"))
        assertEquals("Storage / Media", AppQueryEngine.mapDangerousPermissionLabel("android.permission.READ_MEDIA_IMAGES"))
        assertEquals("Phone & Calls", AppQueryEngine.mapDangerousPermissionLabel("android.permission.READ_PHONE_STATE"))
        assertEquals("SMS", AppQueryEngine.mapDangerousPermissionLabel("android.permission.SEND_SMS"))
        assertEquals("Calendar", AppQueryEngine.mapDangerousPermissionLabel("android.permission.READ_CALENDAR"))
        assertEquals("Sensors", AppQueryEngine.mapDangerousPermissionLabel("android.permission.BODY_SENSORS"))
        assertEquals("Install Packages", AppQueryEngine.mapDangerousPermissionLabel("android.permission.REQUEST_INSTALL_PACKAGES"))
        assertNull(AppQueryEngine.mapDangerousPermissionLabel("android.permission.INTERNET"))

        assertEquals("0 B", AppQueryEngine.formatBytes(0L))
        assertEquals("0 B", AppQueryEngine.formatBytes(-50L))
        assertEquals("512 B", AppQueryEngine.formatBytes(512L))
        assertEquals("1 KB", AppQueryEngine.formatBytes(1024L))
        assertEquals("512 KB", AppQueryEngine.formatBytes(512L * 1024L))
        assertEquals("1.0 MB", AppQueryEngine.formatBytes(1024L * 1024L))
        assertEquals("1.00 GB", AppQueryEngine.formatBytes(1024L * 1024L * 1024L))
        assertEquals("2.50 GB", AppQueryEngine.formatBytes(2_684_354_560L))
    }

    @Test
    fun safetyGuard_protectsExpandedCriticalPackagesAndRejectsUnsafeEmptyDirs() {
        // Expanded critical packages & prefixes
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.launcher"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.launcher3"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.keychain"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.nfc"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.bluetooth"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.providers.contacts"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.inputmethod.latin"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("com.android.internal.systemui.navbar.gestural"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("COM.NULVIX.UNINSTALLER"))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage("   "))
        assertTrue(AndroidSafetyGuard.isCriticalSystemPackage(null))

        // OEM bloat remains removable
        assertFalse(AndroidSafetyGuard.isCriticalSystemPackage("com.miui.msa.global"))
        assertFalse(AndroidSafetyGuard.isCriticalSystemPackage("com.samsung.android.bixby.agent"))
        assertFalse(AndroidSafetyGuard.isCriticalSystemPackage("com.heytap.market"))
        assertFalse(AndroidSafetyGuard.isCriticalSystemPackage("com.aura.oobe.samsung"))

        val storage = tempFolder.newFolder("safe_empty_root")
        val androidCustom = File(storage, "Android/custom/sub").apply { mkdirs() }
        val androidData = File(storage, "Android/data").apply { mkdirs() }
        val androidObb = File(storage, "Android/obb").apply { mkdirs() }
        val dcimSub = File(storage, "DCIM/EmptyAlbum").apply { mkdirs() }
        val downloadRoot = File(storage, "Download").apply { mkdirs() }
        val picturesSub = File(storage, "Pictures/Screenshots").apply { mkdirs() }
        val vaultSub = File(storage, "NulvixApkVault/temp").apply { mkdirs() }
        val dotNomedia = File(storage, ".nomedia").apply { mkdirs() }
        val dotThumbnails = File(storage, "OldApp/.thumbnails").apply { mkdirs() }

        val safeUserDir = File(storage, "OldAppFolder").apply { mkdirs() }
        val safeDownloadSub = File(storage, "Download/TempExtract").apply { mkdirs() }
        val outsideDir = tempFolder.newFolder("outside_dir")
        val regularFile = File(storage, "notes.txt").apply { writeText("hi") }

        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(storage, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(androidCustom, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(androidData, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(androidObb, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(dcimSub, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(downloadRoot, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(picturesSub, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(vaultSub, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(dotNomedia, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(dotThumbnails, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(outsideDir, storage))
        assertFalse(AndroidSafetyGuard.isSafeEmptyDirCandidate(regularFile, storage))

        assertTrue(AndroidSafetyGuard.isSafeEmptyDirCandidate(safeUserDir, storage))
        assertTrue(AndroidSafetyGuard.isSafeEmptyDirCandidate(safeDownloadSub, storage))
    }

    @Test
    fun debloatCatalog_exposesExpandedPresetsOemScopesAndValidatedBatchScripts() {
        assertTrue(AndroidDebloatCatalog.presets.size >= 18)

        val scopes = AndroidDebloatCatalog.distinctOemScopes()
        assertTrue(scopes.containsAll(
            listOf(
                "Cross-OEM Preload",
                "Samsung OneUI",
                "Xiaomi / HyperOS",
                "OPPO / OnePlus / Realme",
                "Motorola / Lenovo",
                "Carrier Preload",
                "Android Core"
            )
        ))

        // Valid multi-package script (deduplicated & trimmed)
        val script = AndroidDebloatCatalog.buildBatchScript(
            listOf(" com.miui.msa.global ", "com.facebook.system", "com.miui.msa.global")
        )
        assertTrue(script.startsWith("#!/system/bin/sh"))
        assertTrue(script.contains("pm uninstall --user 0 com.miui.msa.global"))
        assertTrue(script.contains("# Restore: cmd package install-existing com.miui.msa.global"))
        assertTrue(script.contains("pm uninstall --user 0 com.facebook.system"))
        assertEquals(
            1,
            Regex("pm uninstall --user 0 com\\.miui\\.msa\\.global").findAll(script).count()
        )

        // Refuses empty list
        var emptyRejected = false
        try {
            AndroidDebloatCatalog.buildBatchScript(listOf("  ", ""))
        } catch (_: IllegalArgumentException) {
            emptyRejected = true
        }
        assertTrue(emptyRejected)

        // Refuses any critical OS package in batch
        var criticalRejected = false
        try {
            AndroidDebloatCatalog.buildBatchScript(listOf("com.miui.msa.global", "com.android.systemui"))
        } catch (_: IllegalArgumentException) {
            criticalRejected = true
        }
        assertTrue(criticalRejected)

        // Refuses malformed package name in batch
        var malformedRejected = false
        try {
            AndroidDebloatCatalog.buildBatchScript(listOf("com.miui.msa.global", "com.bad;rm -rf /"))
        } catch (_: IllegalArgumentException) {
            malformedRejected = true
        }
        assertTrue(malformedRejected)
    }

    @Test
    fun leftoverScanner_diagnosticsEmitsTopMostEmptyDirsDuplicatesAndDeletesBatchSafely() {
        val storage = tempFolder.newFolder("diag_storage")
        val now = 1_800_000_000_000L

        // Orphan data & obb
        val orphanData = File(storage, "Android/data/com.uninstalled.notes").apply { mkdirs() }
        File(orphanData, "db.sqlite").writeText("12345")
        val orphanObb = File(storage, "Android/obb/com.uninstalled.game").apply { mkdirs() }
        File(orphanObb, "patch.obb").writeText("1234567890")
        // Non-package or invalid dirs inside Android/* must not trigger EmptyDirectory
        File(storage, "Android/customEmpty").mkdirs()

        // Downloads: duplicate older/equal APK (even if old mtime, must emit ONLY DuplicateDownloadApk, not StaleDownloadApk)
        val downloads = File(storage, "Download").apply { mkdirs() }
        val dupInstalledApk = File(downloads, "whatsapp-old.apk").apply {
            writeText("dup-apk-content")
            setLastModified(now - 20L * 86_400_000L)
        }
        // Newer version APK for installed package should NOT be flagged as duplicate, but if stale (>7d) surfaces as StaleDownloadApk
        val newerUpdateApk = File(downloads, "whatsapp-newer.apk").apply {
            writeText("newer-apk")
            setLastModified(now - 10L * 86_400_000L)
        }
        val freshThirdPartyApk = File(downloads, "fresh-uninstalled.apk").apply {
            writeText("fresh")
            setLastModified(now - 2L * 86_400_000L)
        }

        // Empty directories:
        // Nested completely empty tree -> emit ONLY top-most parent "LegacyEmptyTree"
        val nestedEmptyParent = File(storage, "LegacyEmptyTree").apply { mkdirs() }
        File(nestedEmptyParent, "level1/level2").mkdirs()
        // Mixed folder with a file and an empty subfolder -> emit ONLY "MixedApp/emptyCache"
        val mixedParent = File(storage, "MixedApp").apply { mkdirs() }
        File(mixedParent, "keep.txt").writeText("keep")
        val mixedEmptySub = File(mixedParent, "emptyCache").apply { mkdirs() }
        // Protected / hidden empty folders must be skipped
        File(storage, "DCIM/EmptyCamera").mkdirs()
        File(storage, ".hiddenCache").mkdirs()
        File(storage, "NulvixApkVault/emptyVaultSub").mkdirs()
        val downloadEmptySub = File(downloads, "EmptySubInDownload").apply { mkdirs() }

        val result = AndroidLeftoverScanner.scanStorageWithDiagnostics(
            installedPackages = setOf("com.whatsapp"),
            externalStorageRoot = storage,
            nowMs = now,
            staleApkDays = 7,
            installedVersions = mapOf("com.whatsapp" to 200L),
            includeEmptyDirs = true,
            apkPackageReader = { file ->
                when (file.name) {
                    "whatsapp-old.apk" -> "com.whatsapp" to 150L
                    "whatsapp-newer.apk" -> "com.whatsapp" to 250L
                    "fresh-uninstalled.apk" -> "com.other.app" to 10L
                    else -> null
                }
            }
        )

        assertTrue(result.androidDataAccessible)
        assertTrue(result.androidObbAccessible)

        val dupItems = result.items.filter { it.category == AndroidLeftoverCategory.DuplicateDownloadApk }
        val staleItems = result.items.filter { it.category == AndroidLeftoverCategory.StaleDownloadApk }
        val emptyItems = result.items.filter { it.category == AndroidLeftoverCategory.EmptyDirectory }

        assertEquals(1, dupItems.size)
        assertEquals("whatsapp-old.apk", dupItems.single().displayName)
        assertTrue(dupItems.single().reason.contains("Already installed on device"))

        assertEquals(1, staleItems.size)
        assertEquals("whatsapp-newer.apk", staleItems.single().displayName)

        assertEquals(
            setOf(
                nestedEmptyParent.canonicalPath,
                mixedEmptySub.canonicalPath,
                downloadEmptySub.canonicalPath
            ),
            emptyItems.map { File(it.path).canonicalPath }.toSet()
        )

        // Batch delete skips protected roots while deleting safe items
        val protectedDataRoot = File(storage, "Android/data")
        val deletedCount = AndroidLeftoverScanner.deleteLeftoversSafely(
            targets = listOf(dupInstalledApk, nestedEmptyParent, protectedDataRoot, storage),
            storageRootOverride = storage
        )
        assertEquals(2, deletedCount)
        assertFalse(dupInstalledApk.exists())
        assertFalse(nestedEmptyParent.exists())
        assertTrue(protectedDataRoot.exists())
        assertTrue(freshThirdPartyApk.exists())
        assertTrue(newerUpdateApk.exists())

        // Missing storage root reports inaccessible and empty
        val missingResult = AndroidLeftoverScanner.scanStorageWithDiagnostics(
            installedPackages = emptySet(),
            externalStorageRoot = File(storage, "does_not_exist")
        )
        assertFalse(missingResult.androidDataAccessible)
        assertFalse(missingResult.androidObbAccessible)
        assertTrue(missingResult.items.isEmpty())
    }

    @Test
    fun apkVaultManager_totalsBytesAndWritesSanitizedDebloatScripts() {
        val entries = listOf(
            ApkVaultEntry("1", "com.a", "1.0", "/tmp/a.apk", "aa", 1_500L, 1L),
            ApkVaultEntry("2", "com.b", "2.0", "/tmp/b.apk", "bb", 2_500L, 2L),
            ApkVaultEntry("3", "com.c", "3.0", "/tmp/c.apk", "cc", -99L, 3L)
        )
        assertEquals(4_000L, ApkVaultManager.totalVaultBytes(entries))

        val scriptDir = tempFolder.newFolder("scripts")
        val written = ApkVaultManager.writeDebloatScript(
            scriptDir = scriptDir,
            fileName = "../../evil name:test",
            content = "#!/system/bin/sh\necho ok\n"
        )
        assertEquals(scriptDir.canonicalPath, written.parentFile?.canonicalPath)
        assertEquals("evil_name_test.sh", written.name)
        assertEquals("#!/system/bin/sh\necho ok\n", written.readText())

        var dotNameRejected = false
        try {
            ApkVaultManager.writeDebloatScript(scriptDir, ".hidden", "echo bad")
        } catch (_: IllegalArgumentException) {
            dotNameRejected = true
        }
        assertTrue(dotNameRejected)
    }

    @Test
    fun debloatHistoryStore_roundTripsEscapedTsvAndCapsAt50Entries() {
        val historyFile = File(tempFolder.newFolder("history"), "nulvix_debloat_history.tsv")
        val store = DebloatHistoryStore(historyFile)

        assertTrue(store.load().isEmpty())

        val special = DebloatHistoryEntry(
            packageName = "com.oem.stub",
            displayName = "OEM\tStub\\App\nLine2\rEnd",
            uninstallCommand = "pm uninstall --user 0 com.oem.stub",
            restoreCommand = "cmd package install-existing com.oem.stub",
            recordedAtMs = 1000L
        )
        store.append(special)
        val loadedSpecial = store.load()
        assertEquals(1, loadedSpecial.size)
        assertEquals(special, loadedSpecial.single())

        // Append 55 entries -> capped at 50 most recent
        for (i in 1..55) {
            store.append(
                DebloatHistoryEntry(
                    packageName = "com.pkg.item$i",
                    displayName = "App $i",
                    uninstallCommand = "pm uninstall --user 0 com.pkg.item$i",
                    restoreCommand = "cmd package install-existing com.pkg.item$i",
                    recordedAtMs = 2000L + i
                )
            )
        }

        val reloaded = DebloatHistoryStore(historyFile).load()
        assertEquals(50, reloaded.size)
        assertEquals("com.pkg.item55", reloaded.first().packageName)
        assertEquals("com.pkg.item6", reloaded.last().packageName)

        assertTrue(store.clear().isEmpty())
        assertFalse(historyFile.exists())
    }

    private fun sampleApp(
        packageName: String,
        displayName: String,
        isSystemApp: Boolean,
        apkSizeBytes: Long,
        installedTimeMs: Long,
        lastUsedTimeMs: Long
    ) = InstalledAndroidApp(
        packageName = packageName,
        displayName = displayName,
        versionName = "1.0.0",
        versionCode = 1L,
        isSystemApp = isSystemApp,
        sourceApkPath = "/data/app/$packageName/base.apk",
        apkSizeBytes = apkSizeBytes,
        dataSizeBytes = 0L,
        cacheSizeBytes = 0L,
        installedTimeMs = installedTimeMs,
        lastUsedTimeMs = lastUsedTimeMs
    )
}
