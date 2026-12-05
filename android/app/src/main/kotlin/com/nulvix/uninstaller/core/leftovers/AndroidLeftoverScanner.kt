package com.nulvix.uninstaller.core.leftovers

import com.nulvix.uninstaller.core.model.AndroidLeftoverCategory
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard
import java.io.File

object AndroidLeftoverScanner {
    private const val DAY_MS = 86_400_000L

    fun scanStorage(
        installedPackages: Set<String>,
        externalStorageRoot: File,
        nowMs: Long = System.currentTimeMillis(),
        staleApkDays: Int = 7
    ): List<AndroidLeftoverItem> {
        if (!externalStorageRoot.exists() || !externalStorageRoot.isDirectory) {
            return emptyList()
        }

        val items = mutableListOf<AndroidLeftoverItem>()
        val normalizedInstalled = installedPackages.map { it.lowercase() }.toSet()

        scanPackageSubtree(
            parentDir = File(externalStorageRoot, "Android/data"),
            category = AndroidLeftoverCategory.OrphanAndroidData,
            installedPackages = normalizedInstalled,
            storageRoot = externalStorageRoot,
            reasonPrefix = "Orphaned /Android/data folder for uninstalled package",
            out = items
        )

        scanPackageSubtree(
            parentDir = File(externalStorageRoot, "Android/obb"),
            category = AndroidLeftoverCategory.OrphanAndroidObb,
            installedPackages = normalizedInstalled,
            storageRoot = externalStorageRoot,
            reasonPrefix = "Orphaned /Android/obb expansion bundle for uninstalled package",
            out = items
        )

        val downloadsDir = File(externalStorageRoot, "Download")
        val minAgeMs = staleApkDays.coerceAtLeast(1) * DAY_MS
        if (downloadsDir.exists() && downloadsDir.isDirectory) {
            downloadsDir.listFiles()?.forEach { candidate ->
                if (candidate.isFile &&
                    candidate.name.endsWith(".apk", ignoreCase = true) &&
                    !AndroidSafetyGuard.isProtectedStoragePath(candidate.absolutePath, externalStorageRoot) &&
                    (nowMs - candidate.lastModified()) >= minAgeMs
                ) {
                    items += AndroidLeftoverItem(
                        id = "apk:${candidate.absolutePath}",
                        displayName = candidate.name,
                        path = candidate.absolutePath,
                        category = AndroidLeftoverCategory.StaleDownloadApk,
                        sizeBytes = candidate.length(),
                        isDirectory = false,
                        reason = "Downloaded APK older than $staleApkDays days"
                    )
                }
            }
        }

        return items.sortedByDescending { it.sizeBytes }
    }

    fun deleteLeftoverSafely(target: File, storageRootOverride: File? = null): Boolean {
        if (AndroidSafetyGuard.isProtectedStoragePath(target.absolutePath, storageRootOverride)) {
            return false
        }
        if (!target.exists()) return false
        return target.deleteRecursively()
    }

    private fun scanPackageSubtree(
        parentDir: File,
        category: AndroidLeftoverCategory,
        installedPackages: Set<String>,
        storageRoot: File,
        reasonPrefix: String,
        out: MutableList<AndroidLeftoverItem>
    ) {
        if (!parentDir.exists() || !parentDir.isDirectory) return
        val children = parentDir.listFiles() ?: return

        for (child in children) {
            if (!child.isDirectory) continue
            val pkg = child.name
            if (!AndroidSafetyGuard.isValidAndroidPackageName(pkg)) continue
            if (pkg.lowercase() in installedPackages) continue
            if (AndroidSafetyGuard.isCriticalSystemPackage(pkg)) continue
            if (AndroidSafetyGuard.isProtectedStoragePath(child.absolutePath, storageRoot)) continue

            val size = computeSizeBytes(child)
            out += AndroidLeftoverItem(
                id = "${category.name}:$pkg",
                displayName = pkg,
                path = child.absolutePath,
                category = category,
                sizeBytes = size,
                isDirectory = true,
                reason = "$reasonPrefix '$pkg'"
            )
        }
    }

    internal fun computeSizeBytes(file: File): Long {
        if (!file.exists()) return 0L
        if (file.isFile) return file.length()
        return file.walkTopDown()
            .filter { it.isFile }
            .sumOf { it.length() }
    }
}
