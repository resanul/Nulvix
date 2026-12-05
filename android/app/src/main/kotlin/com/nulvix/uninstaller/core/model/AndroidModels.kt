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
    EmptyDirectory,
    DuplicateDownloadApk
}

enum class AppSortOption {
    SizeDesc,
    NameAsc,
    LastUsedOldest,
    RecentlyInstalled
}

// Keep AppsFilter with existing 4 constants so untouched NulvixAppRoot.kt compiles cleanly during M1;
// unused-app filtering is controlled orthogonally via unused30DaysOnly: Boolean on NulvixUiState & AppQueryEngine.
enum class AppsFilter {
    All,
    User,
    Large100Mb,
    System
}

data class LeftoverScanResult(
    val items: List<AndroidLeftoverItem>,
    val androidDataAccessible: Boolean,
    val androidObbAccessible: Boolean
)

data class DeviceStorageSummary(
    val totalBytes: Long,
    val freeBytes: Long
) {
    val usedBytes: Long
        get() = (totalBytes - freeBytes).coerceAtLeast(0L)

    val usedFraction: Float
        get() = if (totalBytes > 0L) (usedBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f) else 0f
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
    val installedTimeMs: Long,
    val lastUpdatedTimeMs: Long = installedTimeMs,
    val lastUsedTimeMs: Long = 0L,
    val installSourceLabel: String = "Unknown",
    val minSdk: Int = 0,
    val targetSdk: Int = 0,
    val isSplitApk: Boolean = false,
    val splitCount: Int = 0,
    val dangerousPermissions: List<String> = emptyList()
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

data class DebloatHistoryEntry(
    val packageName: String,
    val displayName: String,
    val uninstallCommand: String,
    val restoreCommand: String,
    val recordedAtMs: Long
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
