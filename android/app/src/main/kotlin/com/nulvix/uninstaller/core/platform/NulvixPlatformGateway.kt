package com.nulvix.uninstaller.core.platform

import android.app.Application
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.ApkIntegrityReport
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.DebloatHistoryEntry
import com.nulvix.uninstaller.core.model.DeviceStorageSummary
import com.nulvix.uninstaller.core.model.InstalledAndroidApp
import com.nulvix.uninstaller.core.model.LeftoverScanResult
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import java.io.File

interface NulvixPlatformGateway {
    fun hasUsageStatsAccess(): Boolean
    fun hasAllFilesAccess(): Boolean
    fun canRequestPackageInstalls(): Boolean
    fun isShizukuInstalled(): Boolean
    fun getDeviceStorageSummary(): DeviceStorageSummary
    fun loadInstalledApps(): List<InstalledAndroidApp>
    fun scanDeviceLeftovers(installedApps: List<InstalledAndroidApp>): LeftoverScanResult
    fun inspectApkIntegrity(app: InstalledAndroidApp): ApkIntegrityReport
    fun backupApk(app: InstalledAndroidApp): ApkVaultEntry
    fun listVaultEntries(): List<ApkVaultEntry>
    fun deleteVaultEntry(entry: ApkVaultEntry): Boolean
    fun deleteLeftover(item: AndroidLeftoverItem): Boolean
    fun launchSystemUninstall(packageName: String)
    fun launchAppInfoSettings(packageName: String)
    fun launchApkInstall(apkFile: File): Boolean
    fun openUnknownAppSourcesSettings()
    fun shareApkFile(entry: ApkVaultEntry): Boolean
    fun shareDebloatScript(scriptContent: String): Boolean
    fun openUsageStatsSettings()
    fun openAllFilesSettings()
    fun openUrl(url: String)
    fun copyToClipboard(label: String, text: String)
    fun loadDebloatHistory(): List<DebloatHistoryEntry>
    fun appendDebloatHistory(entry: DebloatHistoryEntry): List<DebloatHistoryEntry>
    fun clearDebloatHistory(): List<DebloatHistoryEntry>
}

class DebloatHistoryStore(
    private val historyFile: File,
    private val maxEntries: Int = 50
) {
    @Synchronized
    fun load(): List<DebloatHistoryEntry> {
        if (!historyFile.exists() || !historyFile.isFile) return emptyList()
        return runCatching {
            historyFile.readLines()
                .mapNotNull(::parseLine)
                .take(maxEntries)
        }.getOrDefault(emptyList())
    }

    @Synchronized
    fun append(entry: DebloatHistoryEntry): List<DebloatHistoryEntry> {
        val updated = (listOf(entry) + load()).take(maxEntries)
        historyFile.parentFile?.mkdirs()
        historyFile.writeText(updated.joinToString("\n", transform = ::formatLine))
        return updated
    }

    @Synchronized
    fun clear(): List<DebloatHistoryEntry> {
        if (historyFile.exists()) {
            historyFile.delete()
        }
        return emptyList()
    }

    private fun formatLine(entry: DebloatHistoryEntry): String = listOf(
        escape(entry.packageName),
        escape(entry.displayName),
        escape(entry.uninstallCommand),
        escape(entry.restoreCommand),
        entry.recordedAtMs.toString()
    ).joinToString("\t")

    private fun parseLine(line: String): DebloatHistoryEntry? {
        if (line.isBlank()) return null
        val parts = line.split('\t')
        if (parts.size < 5) return null
        val recordedAtMs = parts[4].toLongOrNull() ?: return null
        return DebloatHistoryEntry(
            packageName = unescape(parts[0]),
            displayName = unescape(parts[1]),
            uninstallCommand = unescape(parts[2]),
            restoreCommand = unescape(parts[3]),
            recordedAtMs = recordedAtMs
        )
    }

    private fun escape(value: String): String = value
        .replace("\\", "\\\\")
        .replace("\t", "\\t")
        .replace("\r", "\\r")
        .replace("\n", "\\n")

    private fun unescape(value: String): String {
        val sb = StringBuilder(value.length)
        var i = 0
        while (i < value.length) {
            val ch = value[i]
            if (ch == '\\' && i + 1 < value.length) {
                when (value[i + 1]) {
                    '\\' -> {
                        sb.append('\\')
                        i += 2
                        continue
                    }
                    't' -> {
                        sb.append('\t')
                        i += 2
                        continue
                    }
                    'r' -> {
                        sb.append('\r')
                        i += 2
                        continue
                    }
                    'n' -> {
                        sb.append('\n')
                        i += 2
                        continue
                    }
                }
            }
            sb.append(ch)
            i++
        }
        return sb.toString()
    }
}

class AndroidPlatformGateway(
    private val application: Application
) : NulvixPlatformGateway {
    private val historyStore = DebloatHistoryStore(
        AndroidPackageRepository.getDebloatHistoryFile(application)
    )

    override fun hasUsageStatsAccess(): Boolean =
        AndroidPackageRepository.hasUsageStatsAccess(application)

    override fun hasAllFilesAccess(): Boolean =
        AndroidPackageRepository.hasAllFilesAccess(application)

    override fun canRequestPackageInstalls(): Boolean =
        AndroidPackageRepository.canRequestPackageInstalls(application)

    override fun isShizukuInstalled(): Boolean =
        AndroidPackageRepository.isShizukuInstalled(application)

    override fun getDeviceStorageSummary(): DeviceStorageSummary =
        AndroidPackageRepository.getDeviceStorageSummary()

    override fun loadInstalledApps(): List<InstalledAndroidApp> =
        AndroidPackageRepository.loadInstalledApps(application)

    override fun scanDeviceLeftovers(installedApps: List<InstalledAndroidApp>): LeftoverScanResult =
        AndroidPackageRepository.scanDeviceLeftoversWithDiagnostics(application, installedApps)

    override fun inspectApkIntegrity(app: InstalledAndroidApp): ApkIntegrityReport =
        AndroidPackageRepository.inspectApkIntegrity(application, app)

    override fun backupApk(app: InstalledAndroidApp): ApkVaultEntry {
        val sourcePath = app.sourceApkPath
            ?: throw IllegalStateException("Base APK path unavailable for ${app.displayName}.")
        return ApkVaultManager.backupApk(
            sourceApk = File(sourcePath),
            packageName = app.packageName,
            versionName = app.versionName,
            vaultDir = AndroidPackageRepository.getVaultDir(application)
        )
    }

    override fun listVaultEntries(): List<ApkVaultEntry> =
        ApkVaultManager.listVaultEntries(AndroidPackageRepository.getVaultDir(application))

    override fun deleteVaultEntry(entry: ApkVaultEntry): Boolean =
        ApkVaultManager.deleteVaultEntry(entry, AndroidPackageRepository.getVaultDir(application))

    override fun deleteLeftover(item: AndroidLeftoverItem): Boolean =
        AndroidPackageRepository.deleteLeftover(item)

    override fun launchSystemUninstall(packageName: String) {
        AndroidPackageRepository.launchSystemUninstall(application, packageName)
    }

    override fun launchAppInfoSettings(packageName: String) {
        AndroidPackageRepository.launchAppInfoSettings(application, packageName)
    }

    override fun launchApkInstall(apkFile: File): Boolean =
        AndroidPackageRepository.launchApkInstall(application, apkFile)

    override fun openUnknownAppSourcesSettings() {
        AndroidPackageRepository.openUnknownAppSourcesSettings(application)
    }

    override fun shareApkFile(entry: ApkVaultEntry): Boolean =
        AndroidPackageRepository.shareApkFile(application, entry)

    override fun shareDebloatScript(scriptContent: String): Boolean =
        AndroidPackageRepository.shareDebloatScript(application, scriptContent)

    override fun openUsageStatsSettings() {
        AndroidPackageRepository.openUsageStatsSettings(application)
    }

    override fun openAllFilesSettings() {
        AndroidPackageRepository.openAllFilesSettings(application)
    }

    override fun openUrl(url: String) {
        AndroidPackageRepository.openUrl(application, url)
    }

    override fun copyToClipboard(label: String, text: String) {
        AndroidPackageRepository.copyToClipboard(application, label, text)
    }

    override fun loadDebloatHistory(): List<DebloatHistoryEntry> =
        historyStore.load()

    override fun appendDebloatHistory(entry: DebloatHistoryEntry): List<DebloatHistoryEntry> =
        historyStore.append(entry)

    override fun clearDebloatHistory(): List<DebloatHistoryEntry> =
        historyStore.clear()
}
