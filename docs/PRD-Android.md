# Nulvix Mobile for Android — Product Requirements Document (PRD)

**Product:** Nulvix Mobile (Android Edition)  
**Package ID:** `com.nulvix.uninstaller`  
**Minimum / Target / Compile SDK:** Android 8.0 Oreo (`minSdk = 26`), `targetSdk = 35`, `compileSdk = 36`  
**Stack:** Native Kotlin + Jetpack Compose (Material 3 Dark Cyber OLED), `PackageManager`, `StorageStatsManager`, `UsageStatsManager`, `FileProvider`, `NulvixStateController` / `NulvixPlatformGateway`, Rootless ADB / Shizuku workflow

---

## 1. Purpose & Platform Purity
Nulvix Mobile brings bloat-free app management, storage reclamation, rootless system debloating, and APK integrity verification to Android — engineered **100% around Android's native ecosystem** with zero ads, zero paywalls, and zero snake-oil ("RAM booster" / "CPU cooler") gimmicks. It intentionally excludes desktop Windows/Linux concepts (Registry keys, MSI, `.lnk`, Explorer context menus, systemd, Win32 services) and operates strictly within Android security and scoped-storage boundaries.

---

## 2. Play Store Competitor & Review Research

Analysis of leading Google Play Store uninstallers, cleaners, and debloaters alongside user review pain points directly shaped Nulvix Mobile's architecture and UX:

| Competitor Analyzed | Key User Praise | Common Play Store Complaints & Pain Points | Nulvix Mobile Solution |
| :--- | :--- | :--- | :--- |
| **SD Maid SE** | Scoped-storage awareness, CorpseFinder, AppControl, zero ads | Abrupt permission prompts intimidate casual users; confusion over Android 11+ `/Android/data` restrictions | Dismissible/contextual **Guided Permission Cards** (`Usage Access`, `All Files Access`) + honest **Scoped Storage Status** notice explaining Android 11+ `/Android/data` & `/Android/obb` boundaries |
| **Canta + Shizuku** | Rootless `pm uninstall --user 0` with UAD safety tiers | Shizuku wireless debugging setup friction; bootloop fear; lack of command history / restore guidance | In-app **Shizuku & ADB Guide** sheet, 22-entry curated OEM catalog (`Safe` / `Review` / `OS Protected`) locked by `AndroidSafetyGuard`, batch `.sh` export via `FileProvider`, and **Debloat History** with 1-tap `cmd package install-existing` restore |
| **AppMgr III** | Lightweight app list & APK export | Impossible "Move to SD" claims on modern Android; silent cache-clear failures on Android 11–15; banner ads | Honest `APK + Data + Cache` bars (`StorageStatsManager`) + 1-tap **App Info & Cache** deep link (`ACTION_APPLICATION_DETAILS_SETTINGS`) inside the **App Inspector Bottom Sheet** |
| **App Manager / Inure** | Deep package auditing (signing SHA-256, split APKs, permissions) | Steep developer-jargon curve (App Manager) or paywalled batch/inspector features (Inure) | Approachable **App Inspector Bottom Sheet** translating dangerous permissions into readable chips (`Camera`, `Location`, `Microphone`, `Contacts`, `Storage / Media`, `Phone & Calls`, `SMS`) with Install Source, SDK targets, and VirusTotal check |
| **Easy Uninstaller** | Simple multi-select uninstall queue | Selection resets on large lists, tiny checkboxes, popup ads interrupting bulk removal | Sticky **Batch Action Bar** (`48dp+` touch targets, `Select All` / `Clear`, optional **Backup APKs before Uninstall** toggle) driving a sequential `ActivityResultContracts.StartActivityForResult` `ACTION_DELETE` queue |
| **Files by Google / CCleaner** | Unused-app detection & clean card layout (Files); broad cleaner reach (CCleaner) | Files hides Unused Apps abruptly without Usage Access and has no APK backup; CCleaner pushes upsells and risky bulk deletes | Always-visible **Unused 30d+** chip with guided Usage Access fallback; **Duplicate & Stale APK** detection + top-most safe **Empty Folder** cleanup with explicit confirmation dialogs |

---

## 3. Visual Design System & Guided Permissions

- **Material 3 Dark Cyber OLED Palette:** Deep OLED backdrop (`#070B13`), layered slate surfaces (`#0F1726` / `#162033`), crisp `1dp` borders (`#24324B`), Cyan (`#06B6D4` / `#67E8F9`), Emerald (`#10B981` / `#6EE7B7`), Amber (`#F59E0B` / `#FCD34D`), and WCAG AA >= 4.5:1 destructive pairings (`#3B0A17` container + `#FDA4AF` foreground).
- **Compact Viewport & Accessibility:** Edge-to-edge `WindowInsets.safeDrawing` + `imePadding()`, `>=48dp` interactive touch targets, Material vector icons (`Icons.Rounded.*` — zero emojis in UI), and adaptive `FlowRow` action bars verified down to `360dp` compact width (`720×1280 @ 320dpi`).
- **Guided Permissions & Auto-Refresh:** `LifecycleEventEffect(Lifecycle.Event.ON_RESUME)` automatically refreshes `PACKAGE_USAGE_STATS`, `MANAGE_EXTERNAL_STORAGE` (or `READ_EXTERNAL_STORAGE` on API <= 32), `canRequestPackageInstalls()`, device storage, and installed packages upon returning from Android Settings or uninstall prompts.

---

## 4. Four Core Tabs & Modals

### 1. Apps — User Apps, Storage Intelligence & App Inspector
- **Device Storage Header:** Displays total/used/free internal storage alongside user app, total package, and Vault counts.
- **Query, Filter & Sort Engine (`AppQueryEngine`):** Real-time search by display name or package ID, filter chips (`User`, `All`, `100 MB+`, `System`, `Unused 30d+` via `UsageStatsManager.queryUsageStats`), and sort menu (`Largest`, `Name A-Z`, `Least Used`, `Recently Installed`).
- **Per-App Breakdown & Split APK Awareness:** Queries `StorageStatsManager` via `appInfo.storageUuid` for exact **APK + User Data + Cache** segmented bars (falling back cleanly to APK size when Usage Access is ungranted) and surfaces `Split APK` badges (`splitNames.size`).
- **App Inspector Bottom Sheet:** Displays Install Source (`Play Store`, `Package Installer`, `Amazon Appstore`, `F-Droid`, `System Preload`, `Sideloaded / ADB`), `minSdk` / `targetSdk`, last-used & install dates, readable dangerous permission chips, lazy **Base APK SHA-256** & **Signing Certificate SHA-256**, 1-click **Verify on VirusTotal**, **App Info & Cache**, **Backup APK**, and **Uninstall**.
- **Sequential Backup-First Batch Uninstall:** Multi-select queue with an optional **Backup APKs before Uninstall** toggle that archives `base.apk` files into Vault before stepping through OS `Intent.ACTION_DELETE` confirmations one package at a time.

### 2. Debloat — Rootless ADB / Shizuku System Debloater
- **Guided Setup & Shizuku Detection:** Detects `moe.shizuku.privileged.api` availability and provides a 3-step **Shizuku & ADB Guide** modal sheet (Developer Options -> Wireless/USB Debugging -> Shizuku or ADB).
- **Curated OEM Catalog (`AndroidDebloatCatalog`):** 22 presets across `Cross-OEM Preload`, `Samsung OneUI`, `Xiaomi / HyperOS`, `OPPO / OnePlus / Realme`, `Motorola / Lenovo`, `Carrier Preload`, and `Android Core` with search, safety-tier chips (`Safe`, `Review`, `OS Protected`), and horizontal OEM scope chips.
- **Safety Lock (`AndroidSafetyGuard`):** Permanently locks core OS packages (`android`, `com.android.systemui`, `com.android.settings`, `com.android.vending`, `com.android.webview`, `com.google.android.webview`, `com.google.android.gms`, `com.android.providers.*`, `com.android.inputmethod.*`, `com.android.launcher*`, `com.nulvix.uninstaller`) against removal or script generation.
- **Batch `.sh` Export & Debloat History:** Copies individual `pm uninstall --user 0 <pkg>` / `cmd package install-existing <pkg>` commands, exports multi-select `#!/system/bin/sh` scripts via `FileProvider`, and records a persistent 50-entry **Debloat History** with 1-tap restore commands.

### 3. Leftovers — Scoped-Storage-Aware Residual Cleaner
- **Honest Android 11+ Scoped Storage Handling:** Evaluates `MANAGE_EXTERNAL_STORAGE` (API 30+) / `READ_EXTERNAL_STORAGE` (API 26–29) and reports `androidDataAccessible` / `androidObbAccessible` accurately when Android OS restricts direct `/Android/data` and `/Android/obb` listing to SAF or USB ADB.
- **Five Scan Categories (`AndroidLeftoverScanner`):**
  1. `OrphanAndroidData`: `/Android/data/<pkg>` directories for uninstalled packages.
  2. `OrphanAndroidObb`: `/Android/obb/<pkg>` expansion folders for uninstalled packages.
  3. `DuplicateDownloadApk`: `Download/*.apk` files matching an already-installed package at an equal or older `versionCode`.
  4. `StaleDownloadApk`: `Download/*.apk` installers untouched for >= 7 days.
  5. `EmptyDirectory`: Top-most empty residual directories inside safe non-media user subfolders (explicitly skipping the entire `Android/` subtree and hidden `.dot` folders).
- **Explicit Confirmation & Path Guardrails:** Every single or batch deletion requires an explicit `AlertDialog` confirmation and passes `AndroidSafetyGuard.isProtectedStoragePath` (`/DCIM`, `/Pictures`, `/Documents`, `/Download`, `/Movies`, `/Music`, `/Android`, `/Android/data`, `/Android/obb`, `/Android/media`, `NulvixApkVault`).

### 4. Vault — Local APK Rollback, Sharing & Verification
- Archives `base.apk` + `.meta` sidecar into app-private `filesDir/NulvixApkVault/` with live SHA-256 digests (`ApkVaultManager`) and displays total Vault footprint (`APK count • total size`).
- Search archived APKs by package name, version, or SHA-256.
- One-tap **Reinstall** (checking `canRequestPackageInstalls()` and routing to `ACTION_MANAGE_UNKNOWN_APP_SOURCES` if needed), **Share APK** via `FileProvider` (`ACTION_SEND`), **Copy SHA-256**, **Verify on VirusTotal**, and confirmation-gated path-traversal-safe deletion.

---

## 5. Non-Negotiable Safety Boundaries
1. Never modify Windows (`Nulvix.sln`, `src/Nulvix.*`) or Linux (`Nulvix.Linux.sln`, `src/Nulvix.Linux.*`) files during Android development.
2. Never allow command generation, scripting, or uninstallation targeting critical Android system packages or invalid package identifiers.
3. Never delete root/media storage folders or hidden dot-directories failing `AndroidSafetyGuard.isProtectedStoragePath` or `isSafeEmptyDirCandidate`.
