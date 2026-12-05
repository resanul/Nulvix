package com.nulvix.uninstaller.core.vault

import com.nulvix.uninstaller.core.model.ApkVaultEntry
import java.io.File
import java.security.MessageDigest

object ApkVaultManager {
    fun computeFileSha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(8192)
            while (true) {
                val read = input.read(buffer)
                if (read <= 0) break
                digest.update(buffer, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    fun virusTotalUrl(sha256: String): String =
        "https://www.virustotal.com/gui/file/${sha256.trim().lowercase()}"

    fun backupApk(
        sourceApk: File,
        packageName: String,
        versionName: String,
        vaultDir: File,
        nowMs: Long = System.currentTimeMillis()
    ): ApkVaultEntry {
        require(sourceApk.exists() && sourceApk.isFile) {
            "Source APK does not exist: ${sourceApk.absolutePath}"
        }
        vaultDir.mkdirs()

        val safePkg = packageName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        val safeVer = versionName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        val targetApk = File(vaultDir, "${safePkg}-${safeVer}.apk")
        sourceApk.copyTo(targetApk, overwrite = true)

        val sha256 = computeFileSha256(targetApk)
        val sizeBytes = targetApk.length()
        val metaFile = File(vaultDir, "${safePkg}-${safeVer}.meta")
        metaFile.writeText("$packageName\n$versionName\n$sha256\n$sizeBytes\n$nowMs")

        return ApkVaultEntry(
            id = targetApk.name,
            packageName = packageName,
            versionName = versionName,
            apkPath = targetApk.absolutePath,
            sha256 = sha256,
            sizeBytes = sizeBytes,
            backedUpAtMs = nowMs
        )
    }

    fun listVaultEntries(vaultDir: File): List<ApkVaultEntry> {
        if (!vaultDir.exists() || !vaultDir.isDirectory) return emptyList()
        val apks = vaultDir.listFiles { f -> f.isFile && f.name.endsWith(".apk") } ?: return emptyList()

        return apks.map { apk ->
            val metaFile = File(vaultDir, apk.name.removeSuffix(".apk") + ".meta")
            if (metaFile.exists()) {
                val lines = metaFile.readLines()
                if (lines.size >= 5) {
                    return@map ApkVaultEntry(
                        id = apk.name,
                        packageName = lines[0],
                        versionName = lines[1],
                        apkPath = apk.absolutePath,
                        sha256 = lines[2],
                        sizeBytes = lines[3].toLongOrNull() ?: apk.length(),
                        backedUpAtMs = lines[4].toLongOrNull() ?: apk.lastModified()
                    )
                }
            }

            ApkVaultEntry(
                id = apk.name,
                packageName = apk.nameWithoutExtension,
                versionName = "unknown",
                apkPath = apk.absolutePath,
                sha256 = computeFileSha256(apk),
                sizeBytes = apk.length(),
                backedUpAtMs = apk.lastModified()
            )
        }.sortedByDescending { it.backedUpAtMs }
    }

    fun deleteVaultEntry(entry: ApkVaultEntry, vaultDir: File): Boolean {
        val rootCanonical = vaultDir.canonicalPath
        val apkFile = File(entry.apkPath)
        if (!apkFile.canonicalPath.startsWith(rootCanonical + File.separator)) {
            return false
        }

        val metaFile = File(apkFile.parentFile, apkFile.name.removeSuffix(".apk") + ".meta")
        if (metaFile.exists()) {
            metaFile.delete()
        }
        return apkFile.exists() && apkFile.delete()
    }
}
