package com.nulvix.uninstaller

import com.nulvix.uninstaller.core.debloat.AndroidDebloatCatalog
import com.nulvix.uninstaller.core.leftovers.AndroidLeftoverScanner
import com.nulvix.uninstaller.core.model.AndroidLeftoverCategory
import com.nulvix.uninstaller.core.model.DebloatSafetyTier
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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
}
