# Nulvix Mobile for Android — Product Requirements Document (PRD)

**Product:** Nulvix Mobile (Android Edition)  
**Package ID:** `com.nulvix.uninstaller`  
**Minimum SDK:** Android 8.0 Oreo (`minSdk = 26`), `targetSdk = 35`, `compileSdk = 35`  
**Stack:** Native Kotlin + Jetpack Compose (Material 3 Dark Cyber OLED), `PackageManager`, `StorageStatsManager`, `FileProvider`, Rootless ADB / Shizuku workflow

---

## 1. Purpose & Platform Purity
Nulvix Mobile brings bloat-free app management, storage reclamation, rootless system debloating, and APK integrity verification to Android — engineered **100% around Android's native ecosystem**. It intentionally excludes desktop Windows/Linux concepts (Registry keys, MSI, systemd, Win32 services) and operates strictly within Android security boundaries.

---

## 2. Four Core Tabs

### 1. Apps — User Apps & Storage Purge
- Queries installed user and system applications via Android `PackageManager` (`PackageManager.ApplicationInfoFlags` on API 33+).
- Retrieves per-app **APK + User Data + Cache** storage breakdown via `StorageStatsManager` (`PACKAGE_USAGE_STATS`) with automatic fallback to APK `File.length()` when usage access is not yet granted.
- Search by display name or package ID (`com.*`), filter (`All`, `User`, `Large >100MB`, `System`), multi-select **Batch Uninstall** (`Intent.ACTION_DELETE` queue), 1-tap **Backup APK**, and **APK SHA-256 / Signing Certificate / VirusTotal** inspection.

### 2. Debloat — Rootless ADB / Shizuku System Debloater
- Detects **Shizuku** (`moe.shizuku.privileged.api`) availability on the device.
- Curated OEM & carrier bloatware catalog (Samsung, Xiaomi/MIUI, OnePlus/OPPO/ColorOS, carrier analytics, preinstalled partner stubs) categorized by `Safe`, `Review`, and `Protected` tiers.
- Enforces `AndroidSafetyGuard.isCriticalSystemPackage` so essential OS packages (`android`, `com.android.systemui`, `com.android.settings`, `com.android.vending`, `com.android.webview`, `com.google.android.webview`, `com.google.android.gms`, `com.android.providers.*`) can **never** be targeted.
- Generates exact rootless `pm uninstall --user 0 <pkg>` and reversible `cmd package install-existing <pkg>` commands (throws on protected or malformed package IDs).

### 3. Leftovers — `/Android/data`, `/Android/obb` & Stale APK Cleaner
- Scans external storage for orphaned app directories under `Android/data/<pkg>` and `Android/obb/<pkg>` whose package ID is no longer installed on the device.
- Scans `Download/` for already-downloaded `.apk` installers older than 7 days (`StaleDownloadApk`).
- Protects top-level directories (`/DCIM`, `/Pictures`, `/Documents`, `/Download`, `/Android`, `/Android/data`, `/Android/obb`, `/Android/media`, and `NulvixApkVault`) via `AndroidSafetyGuard.isProtectedStoragePath` before any deletion.

### 4. Vault — Local APK Backup & Signing Integrity
- Backs up any app's `base.apk` into app-private `filesDir/NulvixApkVault/` with SHA-256 checksums (`ApkVaultManager`).
- One-tap **Reinstall** via `FileProvider` (`${applicationId}.fileprovider`), 1-click **Verify on VirusTotal**, and path-traversal-safe deletion.

---

## 3. Non-Negotiable Safety Boundaries
1. Never leave `Nulvix.sln` (Windows) or `Nulvix.Linux.sln` (Linux) modified during Android Phase 1.
2. Never allow removal or command generation for critical Android system packages or invalid package identifiers.
3. Never delete root/media storage folders failing `AndroidSafetyGuard.isProtectedStoragePath`.
