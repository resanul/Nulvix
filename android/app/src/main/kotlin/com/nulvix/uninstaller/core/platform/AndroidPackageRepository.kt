package com.nulvix.uninstaller.core.platform

import android.app.AppOpsManager
import android.app.usage.StorageStatsManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Process
import android.os.storage.StorageManager
import android.provider.Settings
import androidx.core.content.FileProvider
import com.nulvix.uninstaller.core.leftovers.AndroidLeftoverScanner
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import java.io.File
import java.security.MessageDigest

object AndroidPackageRepository {
    fun getVaultDir(context: Context): File = File(context.filesDir, "NulvixApkVault")

    fun hasUsageStatsAccess(context: Context): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun isShizukuInstalled(context: Context): Boolean = try {
        context.packageManager.getPackageInfo("moe.shizuku.privileged.api", 0)
        true
    } catch (_: Exception) {
        false
    }

    fun loadInstalledApps(context: Context): List<InstalledAndroidApp> {
        val pm = context.packageManager
        val usageAccess = hasUsageStatsAccess(context)
        val storageStats = if (usageAccess) {
            context.getSystemService(Context.STORAGE_STATS_SERVICE) as? StorageStatsManager
        } else {
            null
        }
        val defaultUuid = StorageManager.UUID_DEFAULT
        val packages: List<PackageInfo> = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getInstalledPackages(PackageManager.PackageInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION")
            pm.getInstalledPackages(0)
        }

        return packages.mapNotNull { pkgInfo ->
            val appInfo = pkgInfo.applicationInfo ?: return@mapNotNull null
            val isSystem = (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0
            val label = pm.getApplicationLabel(appInfo).toString().ifBlank { pkgInfo.packageName }
            val sourcePath = appInfo.sourceDir
            var apkBytes = sourcePath?.let { File(it).takeIf(File::exists)?.length() } ?: 0L
            var dataBytes = 0L
            var cacheBytes = 0L

            if (storageStats != null) {
                try {
                    val stats = storageStats.queryStatsForPackage(
                        defaultUuid,
                        pkgInfo.packageName,
                        Process.myUserHandle()
                    )
                    apkBytes = stats.appBytes.coerceAtLeast(apkBytes)
                    dataBytes = stats.dataBytes
                    cacheBytes = stats.cacheBytes
                } catch (_: Exception) {
                    // Fallback gracefully to source APK size
                }
            }

            val verCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                pkgInfo.longVersionCode
            } else {
                @Suppress("DEPRECATION")
                pkgInfo.versionCode.toLong()
            }

            InstalledAndroidApp(
                packageName = pkgInfo.packageName,
                displayName = label,
                versionName = pkgInfo.versionName ?: "1.0",
                versionCode = verCode,
                isSystemApp = isSystem,
                sourceApkPath = sourcePath,
                apkSizeBytes = apkBytes,
                dataSizeBytes = dataBytes,
                cacheSizeBytes = cacheBytes,
                installedTimeMs = pkgInfo.firstInstallTime
            )
        }.sortedByDescending { it.totalSizeBytes }
    }

    fun scanDeviceLeftovers(context: Context): List<AndroidLeftoverItem> {
        val installed = loadInstalledApps(context).map { it.packageName }.toSet()
        @Suppress("DEPRECATION")
        val storageRoot = Environment.getExternalStorageDirectory()
        return AndroidLeftoverScanner.scanStorage(installed, storageRoot)
    }

    fun inspectApkIntegrity(context: Context, app: InstalledAndroidApp): ApkIntegrityReport {
        val apkFile = app.sourceApkPath?.let(::File)?.takeIf { it.exists() && it.isFile }
        val apkSha = apkFile?.let { ApkVaultManager.computeFileSha256(it) }
        val certSha = readSigningCertSha256(context.packageManager, app.packageName)
        return ApkIntegrityReport(
            packageName = app.packageName,
            displayName = app.displayName,
            apkPath = apkFile?.absolutePath,
            apkSha256 = apkSha,
            signingCertSha256 = certSha,
            virusTotalUrl = apkSha?.let(ApkVaultManager::virusTotalUrl),
            note = if (apkSha != null) {
                "Verified directly from installed base APK on device."
            } else {
                "APK path inaccessible on this Android profile."
            }
        )
    }

    fun launchSystemUninstall(context: Context, packageName: String) {
        val intent = Intent(Intent.ACTION_DELETE, Uri.parse("package:$packageName")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun launchApkInstall(context: Context, apkFile: File): Boolean {
        if (!apkFile.exists()) return false
        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            apkFile
        )
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        return true
    }

    fun openUsageStatsSettings(context: Context) {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun openUrl(context: Context, url: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun copyToClipboard(context: Context, label: String, text: String) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        clipboard?.setPrimaryClip(ClipData.newPlainText(label, text))
    }

    private fun readSigningCertSha256(pm: PackageManager, packageName: String): String? = try {
        val certBytes: ByteArray? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val info = pm.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES)
            val signers = info.signingInfo?.apkContentsSigners
            signers?.firstOrNull()?.toByteArray()
        } else {
            @Suppress("DEPRECATION")
            val info = pm.getPackageInfo(packageName, PackageManager.GET_SIGNATURES)
            @Suppress("DEPRECATION")
            info.signatures?.firstOrNull()?.toByteArray()
        }
        certBytes?.let {
            MessageDigest.getInstance("SHA-256").digest(it).joinToString("") { b -> "%02x".format(b) }
        }
    } catch (_: Exception) {
        null
    }
}
