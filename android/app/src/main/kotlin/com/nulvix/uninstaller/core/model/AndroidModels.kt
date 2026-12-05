package com.nulvix.uninstaller.core.model

enum class DebloatSafetyTier {
    Safe,
    Review,
    Protected
}

enum class AndroidLeftoverCategory {
    OrphanAndroidData,
    OrphanAndroidObb,
    StaleDownloadApk,
    EmptyDirectory
}

data class InstalledAndroidApp(
    val packageName: String,
    val displayName: String,
    val versionName: String,
    val versionCode: Long,
    val isSystemApp: Boolean,
    val sourceApkPath: String?,
    val apkSizeBytes: Long,
    val dataSizeBytes: Long,
    val cacheSizeBytes: Long,
    val installedTimeMs: Long
) {
    val totalSizeBytes: Long
        get() = apkSizeBytes + dataSizeBytes + cacheSizeBytes
}

data class DebloatCandidate(
    val id: String,
    val displayName: String,
    val packageName: String,
    val oemScope: String,
    val safetyTier: DebloatSafetyTier,
    val description: String,
    val isInstalled: Boolean = false
)

data class AndroidLeftoverItem(
    val id: String,
    val displayName: String,
    val path: String,
    val category: AndroidLeftoverCategory,
    val sizeBytes: Long,
    val isDirectory: Boolean,
    val reason: String
)

data class ApkVaultEntry(
    val id: String,
    val packageName: String,
    val versionName: String,
    val apkPath: String,
    val sha256: String,
    val sizeBytes: Long,
    val backedUpAtMs: Long
)

data class ApkIntegrityReport(
    val packageName: String,
    val displayName: String,
    val apkPath: String?,
    val apkSha256: String?,
    val signingCertSha256: String?,
    val virusTotalUrl: String?,
    val note: String
)
