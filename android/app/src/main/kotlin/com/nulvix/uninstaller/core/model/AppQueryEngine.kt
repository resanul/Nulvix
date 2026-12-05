package com.nulvix.uninstaller.core.model

import java.util.Locale

object AppQueryEngine {
    private const val LARGE_APP_THRESHOLD_BYTES = 100L * 1024L * 1024L
    private const val UNUSED_30_DAYS_MS = 30L * 86_400_000L

    fun filterAndSortApps(
        apps: List<InstalledAndroidApp>,
        query: String,
        filter: AppsFilter,
        unused30DaysOnly: Boolean,
        sort: AppSortOption,
        nowMs: Long = System.currentTimeMillis()
    ): List<InstalledAndroidApp> {
        val q = query.trim().lowercase(Locale.ROOT)
        val filtered = apps.filter { app ->
            val matchesQuery = q.isEmpty() ||
                app.displayName.lowercase(Locale.ROOT).contains(q) ||
                app.packageName.lowercase(Locale.ROOT).contains(q)
            val matchesFilter = when (filter) {
                AppsFilter.All -> true
                AppsFilter.User -> !app.isSystemApp
                AppsFilter.Large100Mb -> app.totalSizeBytes >= LARGE_APP_THRESHOLD_BYTES
                AppsFilter.System -> app.isSystemApp
            }
            val matchesUnused = !unused30DaysOnly || (
                !app.isSystemApp &&
                    app.lastUsedTimeMs > 0L &&
                    (nowMs - app.lastUsedTimeMs) >= UNUSED_30_DAYS_MS
                )
            matchesQuery && matchesFilter && matchesUnused
        }

        return when (sort) {
            AppSortOption.SizeDesc -> filtered.sortedWith(
                compareByDescending<InstalledAndroidApp> { it.totalSizeBytes }
                    .thenBy { it.displayName.lowercase(Locale.ROOT) }
            )
            AppSortOption.NameAsc -> filtered.sortedWith(
                compareBy<InstalledAndroidApp> { it.displayName.lowercase(Locale.ROOT) }
                    .thenBy { it.packageName.lowercase(Locale.ROOT) }
            )
            AppSortOption.LastUsedOldest -> filtered.sortedWith(
                compareBy<InstalledAndroidApp>(
                    { if (it.lastUsedTimeMs > 0L) 0 else 1 },
                    { it.lastUsedTimeMs },
                    { it.displayName.lowercase(Locale.ROOT) }
                )
            )
            AppSortOption.RecentlyInstalled -> filtered.sortedWith(
                compareByDescending<InstalledAndroidApp> { it.installedTimeMs }
                    .thenBy { it.displayName.lowercase(Locale.ROOT) }
            )
        }
    }

    fun mapDangerousPermissionLabel(permission: String): String? {
        val perm = permission.trim()
        return when {
            perm == "android.permission.CAMERA" -> "Camera"
            perm == "android.permission.RECORD_AUDIO" -> "Microphone"
            perm == "android.permission.ACCESS_FINE_LOCATION" ||
                perm == "android.permission.ACCESS_COARSE_LOCATION" ||
                perm == "android.permission.ACCESS_BACKGROUND_LOCATION" -> "Location"
            perm == "android.permission.READ_CONTACTS" ||
                perm == "android.permission.WRITE_CONTACTS" ||
                perm == "android.permission.GET_ACCOUNTS" -> "Contacts"
            perm == "android.permission.READ_EXTERNAL_STORAGE" ||
                perm == "android.permission.WRITE_EXTERNAL_STORAGE" ||
                perm == "android.permission.READ_MEDIA_IMAGES" ||
                perm == "android.permission.READ_MEDIA_VIDEO" ||
                perm == "android.permission.READ_MEDIA_AUDIO" ||
                perm == "android.permission.MANAGE_EXTERNAL_STORAGE" -> "Storage / Media"
            perm == "android.permission.READ_PHONE_STATE" ||
                perm == "android.permission.READ_PHONE_NUMBERS" ||
                perm == "android.permission.CALL_PHONE" ||
                perm == "android.permission.READ_CALL_LOG" ||
                perm == "android.permission.WRITE_CALL_LOG" ||
                perm == "android.permission.ANSWER_PHONE_CALLS" -> "Phone & Calls"
            perm == "android.permission.READ_SMS" ||
                perm == "android.permission.RECEIVE_SMS" ||
                perm == "android.permission.SEND_SMS" ||
                perm == "android.permission.RECEIVE_MMS" -> "SMS"
            perm == "android.permission.READ_CALENDAR" ||
                perm == "android.permission.WRITE_CALENDAR" -> "Calendar"
            perm == "android.permission.BODY_SENSORS" ||
                perm == "android.permission.ACTIVITY_RECOGNITION" -> "Sensors"
            perm == "android.permission.REQUEST_INSTALL_PACKAGES" -> "Install Packages"
            else -> null
        }
    }

    fun formatBytes(bytes: Long): String {
        if (bytes <= 0L) return "0 B"
        val kb = bytes / 1024.0
        if (kb < 1.0) return "$bytes B"
        val mb = kb / 1024.0
        if (mb < 1.0) return String.format(Locale.US, "%d KB", (bytes / 1024L).coerceAtLeast(1L))
        val gb = mb / 1024.0
        if (gb >= 1.0) return String.format(Locale.US, "%.2f GB", gb)
        return String.format(Locale.US, "%.1f MB", mb)
    }
}
