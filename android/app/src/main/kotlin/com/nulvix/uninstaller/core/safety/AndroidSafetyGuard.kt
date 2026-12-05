package com.nulvix.uninstaller.core.safety

import java.io.File

object AndroidSafetyGuard {
    private val PACKAGE_REGEX = Regex("^[a-zA-Z][a-zA-Z0-9_]*(\\.[a-zA-Z][a-zA-Z0-9_]*)+$")

    private val CRITICAL_SYSTEM_PACKAGES = setOf(
        "android",
        "com.android.systemui",
        "com.android.settings",
        "com.android.phone",
        "com.android.shell",
        "com.android.vending",
        "com.android.webview",
        "com.google.android.webview",
        "com.google.android.gms",
        "com.google.android.gsf",
        "com.google.android.packageinstaller",
        "com.android.packageinstaller",
        "com.android.permissioncontroller",
        "com.google.android.permissioncontroller",
        "com.android.launcher",
        "com.android.launcher3",
        "com.android.keychain",
        "com.android.nfc",
        "com.android.bluetooth",
        "com.nulvix.uninstaller"
    )

    private val CRITICAL_PREFIXES = listOf(
        "com.android.providers.",
        "com.android.inputmethod.",
        "com.android.internal."
    )

    private val PROTECTED_EMPTY_SUBTREES = setOf(
        "android",
        "dcim",
        "pictures",
        "documents",
        "movies",
        "music",
        "ringtones",
        "notifications",
        "alarms",
        "podcasts",
        "audiobooks",
        "nulvixapkvault"
    )

    fun isValidAndroidPackageName(pkg: String?): Boolean {
        if (pkg.isNullOrBlank()) return false
        if (pkg.contains("..") || pkg.contains('/') || pkg.contains('\\')) return false
        return PACKAGE_REGEX.matches(pkg.trim())
    }

    fun isCriticalSystemPackage(pkg: String?): Boolean {
        if (pkg.isNullOrBlank()) return true
        val normalized = pkg.trim().lowercase()
        if (normalized in CRITICAL_SYSTEM_PACKAGES) return true
        if (CRITICAL_PREFIXES.any { normalized.startsWith(it) }) return true
        return false
    }

    fun isProtectedStoragePath(rawPath: String?, storageRootOverride: File? = null): Boolean {
        if (rawPath.isNullOrBlank()) return true
        val normalized = normalizePath(rawPath)
        val rootNorm = storageRootOverride?.let { normalizePath(it.absolutePath) }

        val fixedProtected = mutableSetOf(
            "/",
            "/storage",
            "/storage/emulated",
            "/storage/emulated/0",
            "/sdcard",
            "/data",
            "/system",
            "/vendor",
            "/product"
        )

        val relProtected = listOf(
            "DCIM",
            "Pictures",
            "Documents",
            "Download",
            "Downloads",
            "Movies",
            "Music",
            "Ringtones",
            "Notifications",
            "Alarms",
            "Podcasts",
            "Audiobooks",
            "Android",
            "Android/data",
            "Android/obb",
            "Android/media",
            "NulvixApkVault"
        )

        if (rootNorm != null) {
            fixedProtected += rootNorm
            for (rel in relProtected) {
                fixedProtected += normalizePath(File(rootNorm, rel).absolutePath)
            }
        } else {
            for (rel in relProtected) {
                fixedProtected += "/storage/emulated/0/$rel"
                fixedProtected += "/sdcard/$rel"
            }
        }

        val fixedProtectedLower = fixedProtected.map { it.lowercase() }.toSet()
        if (normalized.lowercase() in fixedProtectedLower) return true

        val segments = normalized.split('/').filter { it.isNotEmpty() }
        if (segments.any { it.equals("NulvixApkVault", ignoreCase = true) }) return true

        // Protect media roots and their sub-contents from generic leftover scanners
        val mediaDirs = listOf(
            "/DCIM",
            "/Pictures",
            "/Documents",
            "/Movies",
            "/Music",
            "/Ringtones",
            "/Notifications",
            "/Alarms",
            "/Podcasts",
            "/Audiobooks"
        )
        if (mediaDirs.any { dir ->
                normalized.endsWith(dir, ignoreCase = true) ||
                    normalized.contains("$dir/", ignoreCase = true)
            }
        ) {
            return true
        }

        return false
    }

    fun isSafeEmptyDirCandidate(dir: File, storageRoot: File? = null): Boolean {
        if (!dir.exists() || !dir.isDirectory) return false
        if (isProtectedStoragePath(dir.absolutePath, storageRoot)) return false

        val normDir = normalizePath(dir.absolutePath)
        val relativeSegments: List<String> = if (storageRoot != null) {
            val normRoot = normalizePath(storageRoot.absolutePath)
            if (!normDir.startsWith("$normRoot/")) return false
            normDir.removePrefix("$normRoot/").split('/').filter { it.isNotEmpty() }
        } else {
            val prefix = when {
                normDir.startsWith("/storage/emulated/0/") -> "/storage/emulated/0/"
                normDir.startsWith("/sdcard/") -> "/sdcard/"
                else -> return false
            }
            normDir.removePrefix(prefix).split('/').filter { it.isNotEmpty() }
        }

        if (relativeSegments.isEmpty()) return false
        if (relativeSegments.any { it.startsWith(".") }) return false

        val topSegment = relativeSegments.first().lowercase()
        if (topSegment in PROTECTED_EMPTY_SUBTREES) return false

        return true
    }

    internal fun normalizePath(path: String): String {
        val unified = File(path).canonicalPath.replace('\\', '/')
        return if (unified.length > 1) unified.trimEnd('/') else unified
    }
}
