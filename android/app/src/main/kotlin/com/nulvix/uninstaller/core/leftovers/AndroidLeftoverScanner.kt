package com.nulvix.uninstaller.core.leftovers

import com.nulvix.uninstaller.core.model.AndroidLeftoverCategory
import com.nulvix.uninstaller.core.model.AndroidLeftoverItem
import com.nulvix.uninstaller.core.model.LeftoverScanResult
import com.nulvix.uninstaller.core.safety.AndroidSafetyGuard
import java.io.File
import java.nio.file.Files

object AndroidLeftoverScanner {
    private const val DAY_MS = 86_400_000L
    private const val MAX_EMPTY_SCAN_DEPTH = 8

    fun scanStorage(
        installedPackages: Set<String>,
        externalStorageRoot: File,
        nowMs: Long = System.currentTimeMillis(),
        staleApkDays: Int = 7
    ): List<AndroidLeftoverItem> = scanStorageWithDiagnostics(
        installedPackages = installedPackages,
        externalStorageRoot = externalStorageRoot,
        nowMs = nowMs,
        staleApkDays = staleApkDays
    ).items

    fun scanStorageWithDiagnostics(
        installedPackages: Set<String>,
        externalStorageRoot: File,
        nowMs: Long = System.currentTimeMillis(),
        staleApkDays: Int = 7,
        installedVersions: Map<String, Long> = emptyMap(),
        includeEmptyDirs: Boolean = true,
        apkPackageReader: ((File) -> Pair<String, Long>?)? = null
    ): LeftoverScanResult {
        if (!externalStorageRoot.exists() || !externalStorageRoot.isDirectory) {
            return LeftoverScanResult(
                items = emptyList(),
                androidDataAccessible = false,
                androidObbAccessible = false
            )
        }

        val items = mutableListOf<AndroidLeftoverItem>()
        val normalizedInstalled = installedPackages.map { it.lowercase() }.toSet()
        val normalizedVersions = installedVersions.mapKeys { it.key.lowercase() }

        val dataDir = File(externalStorageRoot, "Android/data")
        val androidDataAccessible = scanPackageSubtree(
            parentDir = dataDir,
            category = AndroidLeftoverCategory.OrphanAndroidData,
            installedPackages = normalizedInstalled,
            storageRoot = externalStorageRoot,
            reasonPrefix = "Orphaned /Android/data folder for uninstalled package",
            out = items
        )

        val obbDir = File(externalStorageRoot, "Android/obb")
        val androidObbAccessible = scanPackageSubtree(
            parentDir = obbDir,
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
                if (!candidate.isFile || !candidate.name.endsWith(".apk", ignoreCase = true)) {
                    return@forEach
                }
                if (AndroidSafetyGuard.isProtectedStoragePath(candidate.absolutePath, externalStorageRoot)) {
                    return@forEach
                }

                val parsedApk = apkPackageReader?.invoke(candidate)
                if (parsedApk != null) {
                    val (apkPkg, apkVerCode) = parsedApk
                    val normalizedPkg = apkPkg.trim().lowercase()
                    if (normalizedPkg in normalizedInstalled) {
                        val installedVer = normalizedVersions[normalizedPkg]
                        if (installedVer == null || apkVerCode <= installedVer) {
                            val verSuffix = if (installedVer != null) {
                                "installed vCode $installedVer"
                            } else {
                                "vCode $apkVerCode"
                            }
                            items += AndroidLeftoverItem(
                                id = "dup-apk:${candidate.absolutePath}",
                                displayName = candidate.name,
                                path = candidate.absolutePath,
                                category = AndroidLeftoverCategory.DuplicateDownloadApk,
                                sizeBytes = candidate.length(),
                                isDirectory = false,
                                reason = "Already installed on device ($apkPkg, $verSuffix)"
                            )
                            return@forEach
                        }
                    }
                }

                if ((nowMs - candidate.lastModified()) >= minAgeMs) {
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

        if (includeEmptyDirs) {
            val visited = mutableSetOf<String>()
            runCatching { externalStorageRoot.canonicalPath }.getOrNull()?.let { visited += it }
            collectTopMostEmptyDirectories(
                dir = externalStorageRoot,
                storageRoot = externalStorageRoot,
                out = items,
                visited = visited,
                depth = 0
            )
        }

        return LeftoverScanResult(
            items = items.sortedByDescending { it.sizeBytes },
            androidDataAccessible = androidDataAccessible,
            androidObbAccessible = androidObbAccessible
        )
    }

    fun deleteLeftoverSafely(target: File, storageRootOverride: File? = null): Boolean {
        if (AndroidSafetyGuard.isProtectedStoragePath(target.absolutePath, storageRootOverride)) {
            return false
        }
        if (!target.exists()) return false
        return target.deleteRecursively()
    }

    fun deleteLeftoversSafely(targets: List<File>, storageRootOverride: File? = null): Int {
        var deletedCount = 0
        for (target in targets) {
            if (deleteLeftoverSafely(target, storageRootOverride)) {
                deletedCount++
            }
        }
        return deletedCount
    }

    private fun scanPackageSubtree(
        parentDir: File,
        category: AndroidLeftoverCategory,
        installedPackages: Set<String>,
        storageRoot: File,
        reasonPrefix: String,
        out: MutableList<AndroidLeftoverItem>
    ): Boolean {
        if (!parentDir.exists() || !parentDir.isDirectory || !parentDir.canRead()) return false
        val children = parentDir.listFiles() ?: return false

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
        return true
    }

    private fun collectTopMostEmptyDirectories(
        dir: File,
        storageRoot: File,
        out: MutableList<AndroidLeftoverItem>,
        visited: MutableSet<String>,
        depth: Int
    ) {
        if (depth >= MAX_EMPTY_SCAN_DEPTH) return
        val children = dir.listFiles() ?: return

        for (child in children) {
            if (!child.isDirectory) continue
            if (child.name.startsWith(".")) continue
            if (Files.isSymbolicLink(child.toPath())) continue
            val canonical = runCatching { child.canonicalPath }.getOrNull() ?: continue
            if (!visited.add(canonical)) continue

            // Skip entire Android/ subtree explicitly
            if (depth == 0 && child.name.equals("Android", ignoreCase = true)) continue

            if (AndroidSafetyGuard.isSafeEmptyDirCandidate(child, storageRoot)) {
                if (isDirectoryTreeEmpty(child, mutableSetOf(canonical), 0)) {
                    out += AndroidLeftoverItem(
                        id = "empty:${child.absolutePath}",
                        displayName = child.name,
                        path = child.absolutePath,
                        category = AndroidLeftoverCategory.EmptyDirectory,
                        sizeBytes = 0L,
                        isDirectory = true,
                        reason = "Empty residual folder with no files"
                    )
                } else {
                    collectTopMostEmptyDirectories(child, storageRoot, out, visited, depth + 1)
                }
            } else if (depth == 0 && (child.name.equals("Download", ignoreCase = true) || child.name.equals("Downloads", ignoreCase = true))) {
                // Download root itself is protected, while empty subfolders inside it can be safely surfaced
                collectTopMostEmptyDirectories(child, storageRoot, out, visited, depth + 1)
            }
        }
    }

    private fun isDirectoryTreeEmpty(
        dir: File,
        visited: MutableSet<String>,
        depth: Int
    ): Boolean {
        if (depth > MAX_EMPTY_SCAN_DEPTH) return false
        if (!dir.isDirectory) return false
        val children = dir.listFiles() ?: return false
        if (children.isEmpty()) return true
        for (child in children) {
            if (!child.isDirectory) return false
            if (child.name.startsWith(".")) return false
            if (Files.isSymbolicLink(child.toPath())) return false
            val canonical = runCatching { child.canonicalPath }.getOrNull() ?: return false
            if (!visited.add(canonical)) return false
            if (!isDirectoryTreeEmpty(child, visited, depth + 1)) return false
        }
        return true
    }

    internal fun computeSizeBytes(file: File): Long {
        if (!file.exists()) return 0L
        if (file.isFile) return file.length()
        return file.walkTopDown()
            .filter { it.isFile }
            .sumOf { it.length() }
    }
}
