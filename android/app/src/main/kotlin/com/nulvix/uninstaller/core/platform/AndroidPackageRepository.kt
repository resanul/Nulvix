package com.nulvix.uninstaller.core.platform

import android.Manifest
import android.app.AppOpsManager
import android.app.usage.StorageStatsManager
import android.app.usage.UsageStatsManager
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
import android.os.StatFs
import android.provider.Settings
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.nulvix.uninstaller.core.leftovers.AndroidLeftoverScanner
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.AppQueryEngine
import com.nulvix.uninstaller.core.model.DeviceStorageSummary
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.model.LeftoverScanResult
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import java.io.File
import java.security.MessageDigest

object AndroidPackageRepository {
    private const val USAGE_LOOKBACK_DAYS = 365L

    fun getVaultDir(context: Context): File = File(context.filesDir, "NulvixApkVault")

    fun getDebloatScriptsDir(context: Context): File = File(context.filesDir, "NulvixDebloatScripts")

    fun getDebloatHistoryFile(context: Context): File = File(context.filesDir, "nulvix_debloat_history.tsv")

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

    fun hasAllFilesAccess(context: Context): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Environment.isExternalStorageManager()
        } else {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.READ_EXTERNAL_STORAGE
            ) == PackageManager.PERMISSION_GRANTED
        }

    fun canRequestPackageInstalls(context: Context): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }

    fun isShizukuInstalled(context: Context): Boolean = try {
        context.packageManager.getPackageInfo("moe.shizuku.privileged.api", 0)
        true
    } catch (_: Exception) {
        false
    }

    fun getDeviceStorageSummary(): DeviceStorageSummary = runCatching {
        val stat = StatFs(Environment.getDataDirectory().absolutePath)
        DeviceStorageSummary(
            totalBytes = stat.totalBytes,
            freeBytes = stat.availableBytes
        )
    }.getOrDefault(DeviceStorageSummary(totalBytes = 0L, freeBytes = 0L))

    fun loadInstalledApps(context: Context): List<InstalledAndroidApp> {
        val pm = context.packageManager
        val usageAccess = hasUsageStatsAccess(context)
        val storageStats = if (usageAccess) {
            context.getSystemService(Context.STORAGE_STATS_SERVICE) as? StorageStatsManager
        } else {
            null
        }
        val usageLastUsedMap = if (usageAccess) {
            queryLastUsedTimestamps(context)
        } else {
            emptyMap()
        }

        val packages: List<PackageInfo> = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getInstalledPackages(PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong()))
        } else {
            @Suppress("DEPRECATION")
            pm.getInstalledPackages(PackageManager.GET_PERMISSIONS)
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
                        appInfo.storageUuid,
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

            val splitCount = appInfo.splitNames?.size ?: 0
            val dangerousPermissions = (pkgInfo.requestedPermissions ?: emptyArray())
                .filter { AppQueryEngine.mapDangerousPermissionLabel(it) != null }
                .distinct()
                .sorted()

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
                installedTimeMs = pkgInfo.firstInstallTime,
                lastUpdatedTimeMs = pkgInfo.lastUpdateTime,
                lastUsedTimeMs = usageLastUsedMap[pkgInfo.packageName] ?: 0L,
                installSourceLabel = resolveInstallSourceLabel(pm, pkgInfo.packageName, isSystem),
                minSdk = appInfo.minSdkVersion,
                targetSdk = appInfo.targetSdkVersion,
                isSplitApk = splitCount > 0,
                splitCount = splitCount,
                dangerousPermissions = dangerousPermissions
            )
        }.sortedByDescending { it.totalSizeBytes }
    }

    fun scanDeviceLeftovers(context: Context): List<AndroidLeftoverItem> =
        scanDeviceLeftoversWithDiagnostics(context, loadInstalledApps(context)).items

    fun scanDeviceLeftoversWithDiagnostics(
        context: Context,
        installedApps: List<InstalledAndroidApp> = loadInstalledApps(context)
    ): LeftoverScanResult {
        val pm = context.packageManager
        val installedSet = installedApps.map { it.packageName }.toSet()
        val installedVersions = installedApps.associate { it.packageName to it.versionCode }
        @Suppress("DEPRECATION")
        val storageRoot = Environment.getExternalStorageDirectory()

        val apkPackageReader: (File) -> Pair<String, Long>? = { apkFile ->
            runCatching {
                val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    pm.getPackageArchiveInfo(apkFile.absolutePath, PackageManager.PackageInfoFlags.of(0))
                } else {
                    @Suppress("DEPRECATION")
                    pm.getPackageArchiveInfo(apkFile.absolutePath, 0)
                }
                if (info != null) {
                    val verCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        info.longVersionCode
                    } else {
                        @Suppress("DEPRECATION")
                        info.versionCode.toLong()
                    }
                    info.packageName to verCode
                } else {
                    null
                }
            }.getOrNull()
        }

        val raw = AndroidLeftoverScanner.scanStorageWithDiagnostics(
            installedPackages = installedSet,
            externalStorageRoot = storageRoot,
            installedVersions = installedVersions,
            includeEmptyDirs = true,
            apkPackageReader = apkPackageReader
        )

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            return raw
        }

        val dataAccessible = raw.androidDataAccessible &&
            (File(storageRoot, "Android/data").listFiles()?.any { it.name != context.packageName } == true)
        val obbAccessible = raw.androidObbAccessible &&
            (File(storageRoot, "Android/obb").listFiles()?.any { it.name != context.packageName } == true)

        return raw.copy(
            androidDataAccessible = dataAccessible,
            androidObbAccessible = obbAccessible
        )
    }

    fun deleteLeftover(item: AndroidLeftoverItem): Boolean {
        @Suppress("DEPRECATION")
        val storageRoot = Environment.getExternalStorageDirectory()
        return AndroidLeftoverScanner.deleteLeftoverSafely(File(item.path), storageRoot)
    }

    fun inspectApkIntegrity(context: Context, app: InstalledAndroidApp): ApkIntegrityReport {
        val apkFile = app.sourceApkPath?.let(::File)?.takeIf { it.exists() && it.isFile }
        val apkSha = apkFile?.let { ApkVaultManager.computeFileSha256(it) }
        val certSha = readSigningCertSha256(context.packageManager, app.packageName)
        val splitNote = if (app.isSplitApk) {
            " Split APK bundle (${app.splitCount} splits); SHA-256 covers base APK."
        } else {
            ""
        }
        return ApkIntegrityReport(
            packageName = app.packageName,
            displayName = app.displayName,
            apkPath = apkFile?.absolutePath,
            apkSha256 = apkSha,
            signingCertSha256 = certSha,
            virusTotalUrl = apkSha?.let(ApkVaultManager::virusTotalUrl),
            note = if (apkSha != null) {
                "Verified directly from installed base APK on device.$splitNote"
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

    fun launchAppInfoSettings(context: Context, packageName: String) {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:$packageName")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun launchApkInstall(context: Context, apkFile: File): Boolean {
        if (!apkFile.exists()) return false
        if (!canRequestPackageInstalls(context)) {
            openUnknownAppSourcesSettings(context)
            return false
        }
        return runCatching {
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
            true
        }.getOrElse { false }
    }

    fun openUnknownAppSourcesSettings(context: Context) {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}")
            )
        } else {
            Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}")
            )
        }.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun shareApkFile(context: Context, entry: ApkVaultEntry): Boolean {
        val apkFile = File(entry.apkPath)
        if (!apkFile.exists() || !apkFile.isFile) return false
        return runCatching {
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                apkFile
            )
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "application/vnd.android.package-archive"
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, "${entry.packageName} v${entry.versionName}")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(sendIntent, "Share APK Backup").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(chooser)
            true
        }.getOrDefault(false)
    }

    fun shareDebloatScript(context: Context, scriptContent: String): Boolean = runCatching {
        val scriptFile = ApkVaultManager.writeDebloatScript(
            scriptDir = getDebloatScriptsDir(context),
            fileName = "nulvix-debloat-${System.currentTimeMillis()}.sh",
            content = scriptContent
        )
        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            scriptFile
        )
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, "Nulvix Android Debloat Script")
            putExtra(Intent.EXTRA_TEXT, scriptContent)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(sendIntent, "Export ADB Debloat Script").apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(chooser)
        true
    }.getOrDefault(false)

    fun openUsageStatsSettings(context: Context) {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun openAllFilesSettings(context: Context) {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Intent(
                Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                Uri.parse("package:${context.packageName}")
            )
        } else {
            Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}")
            )
        }.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching {
            context.startActivity(intent)
        }.onFailure {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val fallback = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(fallback)
            }
        }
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

    private fun queryLastUsedTimestamps(context: Context): Map<String, Long> {
        val usageStatsManager = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
            ?: return emptyMap()
        val now = System.currentTimeMillis()
        val start = now - USAGE_LOOKBACK_DAYS * 86_400_000L
        val stats = runCatching {
            usageStatsManager.queryUsageStats(UsageStatsManager.INTERVAL_BEST, start, now)
        }.getOrNull() ?: return emptyMap()

        val result = mutableMapOf<String, Long>()
        for (stat in stats) {
            val lastUsed = stat.lastTimeUsed
            if (lastUsed <= 0L) continue
            val pkg = stat.packageName ?: continue
            val existing = result[pkg] ?: 0L
            if (lastUsed > existing) {
                result[pkg] = lastUsed
            }
        }
        return result
    }

    private fun resolveInstallSourceLabel(
        pm: PackageManager,
        packageName: String,
        isSystemApp: Boolean
    ): String {
        val installer = runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                pm.getInstallSourceInfo(packageName).installingPackageName
            } else {
                @Suppress("DEPRECATION")
                pm.getInstallerPackageName(packageName)
            }
        }.getOrNull()

        return when (installer) {
            "com.android.vending" -> "Play Store"
            "com.google.android.packageinstaller",
            "com.android.packageinstaller" -> "Package Installer"
            "com.amazon.venezia" -> "Amazon Appstore"
            "org.fdroid.fdroid",
            "org.fdroid.basic" -> "F-Droid"
            "com.sec.android.app.samsungapps" -> "Galaxy Store"
            null, "" -> if (isSystemApp) "System Preload" else "Sideloaded / ADB"
            else -> installer
        }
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
