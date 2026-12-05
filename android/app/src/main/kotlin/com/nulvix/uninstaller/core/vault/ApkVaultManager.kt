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

    fun totalVaultBytes(entries: List<ApkVaultEntry>): Long =
        entries.sumOf { it.sizeBytes.coerceAtLeast(0L) }

    fun writeDebloatScript(scriptDir: File, fileName: String, content: String): File {
        scriptDir.mkdirs()
        val rawName = fileName.trim().ifBlank { "nulvix-debloat.sh" }
        val baseOnly = rawName.substringAfterLast('/').substringAfterLast('\\')
        val sanitized = baseOnly.replace(Regex("[^a-zA-Z0-9._-]"), "_")
            .let { if (it.endsWith(".sh", ignoreCase = true)) it else "$it.sh" }
        require(sanitized.isNotBlank() && sanitized != ".sh" && !sanitized.startsWith(".")) {
            "Invalid debloat script file name: '$fileName'"
        }
        val rootCanonical = scriptDir.canonicalPath
        val target = File(scriptDir, sanitized)
        require(target.canonicalPath.startsWith(rootCanonical + File.separator)) {
            "Blocked path traversal for debloat script: '$fileName'"
        }
        target.writeText(content)
        return target
    }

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
        val sanitizedPackageName = escapeMetaField(packageName)
        val sanitizedVersionName = escapeMetaField(versionName)
        metaFile.writeText("$sanitizedPackageName\n$sanitizedVersionName\n$sha256\n$sizeBytes\n$nowMs")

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
                        packageName = unescapeMetaField(lines[0]),
                        versionName = unescapeMetaField(lines[1]),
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

    private fun escapeMetaField(value: String): String = value
        .replace("\\", "\\\\")
        .replace("\t", "\\t")
        .replace("\r", "\\r")
        .replace("\n", "\\n")

    private fun unescapeMetaField(value: String): String {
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
