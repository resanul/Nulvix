<div align="center">

<img src="docs/images/logo.png" alt="Nulvix Logo" width="128" height="128" />

# Nulvix

**The Next-Gen, Bloat-Free, Ultra-Fast Windows Uninstaller & System Cleaner**

[![Release](https://img.shields.io/badge/Download-Nulvix%20Setup%20EXE-00c853?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/resanul/Nulvix/releases/latest)
[![Website](https://img.shields.io/badge/Official%20Website-nulvix.vercel.app-06b6d4?style=for-the-badge&logo=vercel&logoColor=white)](https://nulvix.vercel.app)
[![VirusTotal](https://img.shields.io/badge/VirusTotal-Verify%20SHA--256-394EFF?style=for-the-badge&logo=virustotal&logoColor=white)](https://www.virustotal.com/gui/file/035461a9167419ff31278223ff653e4baa15920d6759d8dc7ccf556f4fcbe25b)

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011%20(x64)-0078D6?logo=windows&logoColor=white)](#)
[![.NET](https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet&logoColor=white)](#)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](#)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](#)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4-38B2AC?logo=tailwind-css&logoColor=white)](#)
[![Creator](https://img.shields.io/badge/Creator-Mir%20Resanul%20Karim-06b6d4?logo=github&logoColor=white)](https://github.com/resanul)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Mir%20Resanul%20Karim-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/resanul/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

*No telemetry. No advertisements. No hidden upsells. Pure performance.*

</div>

---

## ⚡ 1-Click Download & Run (No Dependencies Required)

**For clients and users:** You do **NOT** need to install Node.js, npm, or any .NET SDKs! Nulvix is packaged as a ready-to-run Windows application.

### Option 1: One-Click Windows Setup Installer (Recommended)
1. **[👉 Download Nulvix Setup Installer (.exe)](https://github.com/resanul/Nulvix/releases/latest)** — grab **`Nulvix-Setup-v1.3.1.exe`** (~56 MB).
2. Double-click the installer and follow the setup wizard.
3. Automatically creates Desktop and Start Menu shortcuts and registers a clean Windows uninstaller.

### Option 2: Standalone Portable ZIP
1. **[👉 Download Nulvix Portable ZIP](https://github.com/resanul/Nulvix/releases/latest)** — grab **`Nulvix-win-x64.zip`**.
2. Extract the folder anywhere and double-click **`Nulvix.exe`** (ideal for USB drives).

### 🔐 SHA-256 Checksums & VirusTotal Verification (`v1.3.1`)

Verify the integrity of your download locally with PowerShell (`Get-FileHash .\Nulvix-Setup-v1.3.1.exe -Algorithm SHA256`) or inspect the official binary report directly on **VirusTotal**:

| Release Asset | SHA-256 Checksum | VirusTotal Report |
| :--- | :--- | :--- |
| **`Nulvix-Setup-v1.3.1.exe`** *(Setup Installer)* | `035461a9167419ff31278223ff653e4baa15920d6759d8dc7ccf556f4fcbe25b` | [🛡️ Check on VirusTotal](https://www.virustotal.com/gui/file/035461a9167419ff31278223ff653e4baa15920d6759d8dc7ccf556f4fcbe25b) |
| **`Nulvix-win-x64.zip`** *(Portable ZIP)* | `bdf2a90779cde4f5ee5c44265edee7489921cfefca45aaa072ff68de2e97c686` | [🛡️ Check on VirusTotal](https://www.virustotal.com/gui/file/bdf2a90779cde4f5ee5c44265edee7489921cfefca45aaa072ff68de2e97c686) |
| **`Nulvix.exe`** *(Installed App Binary)* | `d8171f9b88b2f2924532f9cbf24b0e097dba867b2756d407f3daa1a938729052` | [🛡️ Check on VirusTotal](https://www.virustotal.com/gui/file/d8171f9b88b2f2924532f9cbf24b0e097dba867b2756d407f3daa1a938729052) |

> You can also verify any SHA-256 hash directly from the web at **[nulvix.vercel.app/#virustotal-verify](https://nulvix.vercel.app/#virustotal-verify)** or inside Nulvix using **Hunter Mode** (`1-Click VirusTotal` lookup on any running Windows executable).

---

## 🚧 Upcoming Cross-Platform Editions (Preview — In Active Development)

### 🐧 Linux Edition *(Upcoming — Debian / Ubuntu / Mint & Rocky / RHEL / Fedora)*

Nulvix for Linux is in active development as a native cross-distro **Desktop GUI** (`Photino.NET` / WebKitGTK with a 100% Linux-native sidebar + Polkit `pkexec` elevation) alongside a standalone **CLI** (`nulvix-cli`) verified continuously on [`.github/workflows/linux-ci.yml`](.github/workflows/linux-ci.yml).

- **Target Distributions:** Debian 12+, Ubuntu 22.04/24.04+, Linux Mint 21/22+, Rocky Linux 8/9, RHEL 8/9, AlmaLinux, Fedora
- **Package Sources:** `apt` / `dpkg`, `dnf` / `yum` / `rpm`, `flatpak`, `snap`, and portable `.AppImage`
- **Linux-Native Modules:** `Packages`, `Browser Extensions`, `Systemd & Autostart`, `XDG Residuals` (`/` / `/etc` / `/usr` / `~/.ssh` / `~/.gnupg` protected), `System Hygiene`, `/proc Unlocker`, and `Quarantine & Undo` (`~/.local/share/nulvix/quarantine`).

![Nulvix Linux Edition — Debian, Ubuntu, Mint, Rocky & RHEL](docs/images/15-linux-edition.png)

```bash
# Planned CLI & package workflow (public release downloads coming soon)
nulvix                                   # Launch native Linux Desktop GUI (or from App Menu)
nulvix-cli --distro --json               # Detect distro family & available package managers
nulvix-cli --list --source=apt --json    # List APT/RPM/Flatpak/Snap/AppImage packages
nulvix-cli --scan-leftovers vlc          # Safely scan ~/.config, ~/.local/share, ~/.cache residuals
nulvix-cli --quarantine-list             # Inspect & restore quarantined batches (--quarantine-restore)
```

---

### 📱 Android Mobile Edition *(Upcoming — Kotlin + Jetpack Compose Preview)*

Nulvix Mobile for Android (`com.nulvix.uninstaller` under [`android/`](android/), architecture & Play Store research in [`docs/PRD-Android.md`](docs/PRD-Android.md)) is engineered natively for Android storage, APK management, and rootless debloating (no Windows concepts), built & tested continuously by [`.github/workflows/android-ci.yml`](.github/workflows/android-ci.yml):
- **Apps — StorageStats, Unused 30d+ & App Inspector:** Enumerates installed packages via `PackageManager` + `StorageStatsManager` (APK + User Data + Cache bars) and `UsageStatsManager` (`Unused 30d+`, sorting), with an **App Inspector** bottom sheet (Install Source, SDK targets, readable dangerous permission badges, Split APK indicator, signing + APK SHA-256, VirusTotal) and sequential backup-first **Batch Uninstall** (`ACTION_DELETE`).
- **Debloat — Rootless ADB / Shizuku System Debloater:** Features a 22-entry OEM & carrier catalog (`Samsung`, `Xiaomi / HyperOS`, `OPPO / OnePlus / Realme`, `Motorola`, `Carrier`), guided **Shizuku & ADB Setup Sheet**, batch `.sh` script export via `FileProvider`, and persistent **Debloat History** with 1-tap `cmd package install-existing` restore — while `AndroidSafetyGuard` permanently locks critical OS packages (`SystemUI`, `Play Services`, `WebView`).
- **Leftovers — Scoped-Storage-Aware Residual Cleaner:** Guided `MANAGE_EXTERNAL_STORAGE` / `All Files Access` onboarding with honest Android 11+ `/Android/data` & `/Android/obb` status, scanning orphaned package folders, **Duplicate & Stale APKs** (`Download/*.apk`), and safe top-most **Empty Folders** with confirmation dialogs and `/DCIM`, `/Pictures`, `/Documents`, and `NulvixApkVault` protection.
- **Vault — APK Rollback, Sharing & Integrity:** Archives `base.apk` backups with live SHA-256 checksums, searchable entries, `FileProvider` **Reinstall** & **Share APK**, Copy SHA-256, and 1-click **Verify on VirusTotal**.

![Nulvix Mobile for Android — Upcoming Preview](docs/images/16-android-edition.png)

---

## 📌 Overview

**Nulvix** is a modern, high-performance uninstaller engineered for Windows power users and professionals. Standard Windows uninstallation routines frequently leave behind gigabytes of leftover files, registry hives, scheduled tasks, and orphaned services. 

Unlike bloated commercial uninstallers that spam upgrade promotions or hog system resources with unnecessary background processes, **Nulvix** provides surgical, deep-clean removal with instant undo/quarantine rollback capabilities, a real-time installation monitor, and full browser extension management.

---

## 📸 Live Application Screenshots

### 1. Installed Desktop Programs (Win32 & MSI)
*Clean dark interface with auto-fitting and resizable columns, instant search, and real-time category filtering.*
![Desktop Programs](docs/images/01-programs.png)

---

### 2. Windows Apps (Microsoft Store, UWP & MSIX)
*Dedicated view for modern UWP and MSIX apps with clear Store/UWP tags and system protection boundaries.*
![Windows Apps](docs/images/02-windows-apps.png)

---

### 3. Integrated Browser Extensions Manager
*Inspect and batch-uninstall extensions across Google Chrome, Microsoft Edge, Brave, and Mozilla Firefox with size calculation.*
![Browser Extensions](docs/images/03-browser-extensions.png)

---

### 4. Surgical Residual Scanner & One-Click Cleanup
*Deep scanning across AppData, ProgramData, and Registry with movable dialog, category filtering, and select-all control.*
![Residual Clean Modal](docs/images/04-residual-cleanup-modal.png)

---

### 5. Live Installation Monitor (ETW)
*Driverless kernel tracing logging every created file, folder, registry entry, and scheduled task during installation.*
![Install Monitor](docs/images/05-install-monitor.png)

---

### 6. Quarantine & 1-Click Rollback History
*Compressed backup repository ensuring 100% reversible removals with native System Restore Point integration.*
![Quarantine & Undo](docs/images/06-quarantine-undo.png)

---

### 7. Force & Process Unlocker
*Powered by Windows Restart Manager API to detect and release stubborn locking file handles and DLLs.*
![Force Unlocker](docs/images/07-force-unlocker.png)

---

### 8. Startup, Scheduled Tasks & Explorer Context Menu Manager *(New in v1.1.0)*
*Disable auto-start bloat (`HKCU/HKLM Run` & Startup folders), hidden third-party Scheduled Tasks, and cluttered File Explorer right-click entries with `Missing File` and `Protected` OS safeguards.*
![Startup, Tasks and Context Menu Manager](docs/images/08-startup-tasks-context.png)

---

### 9. Orphaned Leftovers & Ghost App Scanner *(New in v1.1.0)*
*Discover broken Uninstall registry entries and stale AppData/ProgramData folders left behind by apps removed before Nulvix — with every cleanup backed up to Quarantine Vault for 1-click Undo.*
![Orphaned Leftovers Scanner](docs/images/09-orphaned-traces.png)

---

### 10. Win32 Hunter Mode — Drag Crosshair to Any Window *(New in v1.1.0)*
*Drag a floating desktop crosshair onto any running window to resolve its process, executable path, publisher, SHA-256 fingerprint + 1-click VirusTotal check, and trigger Uninstall, Force Unlock, Open Location, or Process Termination.*
![Hunter Mode Target Inspector](docs/images/10-hunter-mode.png)

---

### 11. In-App Auto-Updater with Live `%` Progress Bar & Release Notes *(New in v1.1.0)*
*Checks official GitHub Releases automatically (with HTML fallback when API is rate-limited), displays full release notes inside the app, and streams real-time download progress (`%` & `MB / Total MB`) before launching the verified Setup wizard.*
![In-App Auto-Updater Progress Bar](docs/images/11-updater-progress.png)

---

### 12. Settings — Cryptographic Signature, App Binary SHA-256 & 1-Click VirusTotal *(New in v1.1.1)*
*Computes the live SHA-256 checksum of the running `Nulvix.exe` executable inside Settings → Cryptographic Signature Fingerprint alongside Strong-Name PublicKeyToken verification, Embedded UI SHA-256, and 1-click **Verify on VirusTotal** / **Copy Binary SHA-256** actions.*
![Settings Cryptographic Signature and VirusTotal](docs/images/12-settings-virustotal.png)

---

### 13. Windows 11 Safe Debloat Presets, Unified Games/CLI & Export *(New in v1.2.0)*
*Curated Windows 11 bloatware and OEM trialware removal with core OS protection (never touches Store, WebView2, or Defender), alongside unified Steam, Epic Games, Scoop, Chocolatey & Portable app discovery, one-click JSON/CSV inventory export, and headless CLI automation.*
![Windows 11 Safe Debloat Presets](docs/images/13-win11-debloat.png)

---

### 14. Safe System Hygiene Cleaner, Authenticode Trust & Shell Integration *(New in v1.3.1)*
*Inspect any app's Authenticode digital signature & SHA-256 in 1 click directly from Programs, toggle zero-UAC Explorer right-click integration (`"Uninstall with Nulvix"` / `"Unlock & Delete"`) in Settings, and safely reclaim disk space from stale `%TEMP%` files (>7 days), empty leftover folders, and broken `.lnk` shortcuts with Quarantine Undo.*
![Safe System Hygiene Cleaner](docs/images/14-system-hygiene.png)

---

### 15. Linux Edition — Debian / Ubuntu / Mint & Rocky / RHEL / Fedora *(Upcoming Preview)*
*100% Linux-native `Photino.NET` (WebKitGTK) desktop UI + `nulvix-cli` managing `APT/dpkg`, `DNF/RPM`, `Flatpak`, `Snap`, and `.AppImage` packages with Polkit `pkexec` elevation, `systemd`/`.desktop` startup control, `/proc` unlocker, and XDG residual quarantine.*
![Linux Edition Desktop UI](docs/images/15-linux-edition.png)

---

### 16. Android Mobile Edition — App Purge, Shizuku Debloat & APK Vault *(Upcoming Preview)*
*Material 3 Dark Cyber OLED mobile UI for APK/Data/Cache breakdown, Unused 30d+ & App Inspector auditing, rootless ADB/Shizuku OEM bloatware removal with `.sh` export & restore history, scoped-storage-aware leftover cleanup, and APK Vault rollback + SHA-256 VirusTotal verification.*
![Android Mobile Edition Emulator Screenshots](docs/images/16-android-edition.png)

---

## 🚀 Key Features

### 🖥️ 1. Separate Programs & Windows Apps Management
- **Win32 & Desktop Programs:** Enumerate 32-bit and 64-bit software from Windows Installer (MSI), Registry ARP keys, and Winget.
- **Windows Store / UWP / MSIX:** Dedicated section for modern UWP and MSIX applications with explicit tags distinguishing Store apps from critical system components.
- **Auto-Fit & Resizable Columns:** Custom column sizing tailored to any display resolution.

### 🧹 2. Deep Residual Scanner & Heuristic Engine
- **Filesystem Traversal:** Scans `AppData\Local`, `AppData\Roaming`, `AppData\LocalLow`, `ProgramData`, `Common Files`, and temporary directories for leftover application traces.
- **Registry Sweep:** Detects orphaned keys in `HKLM` and `HKCU` (`Software`, `CurrentVersion\Uninstall`, `App Paths`, `Run` keys).
- **Shortcut & Start Menu Cleaner:** Resolves and purges broken `.lnk` shortcuts on the Desktop and Start Menu.
- **Safety Categorization:** Residual items are graded into *Safe (0)*, *Review (1)*, and *Protected (2)* to prevent accidental deletion of critical dependencies.
- **Movable & Non-intrusive Modals:** Dialogs can be dragged and repositioned smoothly across multi-monitor setups.

### 🧩 3. Multi-Browser Extensions Manager
- Complete support for Chromium and Gecko-based browsers:
  - **Google Chrome**
  - **Microsoft Edge**
  - **Brave Browser**
  - **Mozilla Firefox**
- Scans all user profiles (`Default`, `Profile 1`, etc.).
- Computes on-disk extension footprints, resolves localized manifests (`_locales`), and extracts icons.
- Single and batch extension uninstallation with safe quarantine backups.

### 🛡️ 4. Quarantine & 1-Click Rollback (Risk-Free Guarantee)
- Every file, folder, and registry entry removed during uninstallation is safely archived into a compressed quarantine store.
- If anything ever breaks, restore it with a single click from the **Quarantine & Undo** manager.
- Integrates with native Windows System Restore Point creation prior to uninstallation.

### ⚡ 5. Real-Time Installation Monitor (ETW)
- Leverages kernel-level **Event Tracing for Windows (ETW)** to log all file creations, registry modifications, and service registrations during fresh software setups.
- Enables 100% complete, bit-for-bit uninstallation by replaying the exact changes captured during installation.

### 🔓 6. Force & Process Unlocker
- Powered by the Windows **Restart Manager API** (`rstrtmgr.dll`).
- Identifies and terminates stubborn locking handles, background processes, and loaded DLLs holding locks on files targeted for deletion, with boot-time `MoveFileExW` scheduling for kernel-locked remnants.

### 🚀 7. Startup, Scheduled Tasks & Explorer Context Menu Manager *(v1.1.0)*
- **Startup Apps:** Lists `HKCU`/`HKLM` `Run` & `RunOnce` entries plus User/All-Users Startup folder shortcuts, highlights `Missing File` dead entries, and toggles via native `StartupApproved\Run` without destroying entries.
- **Scheduled Tasks:** Parses Windows Task Scheduler (`schtasks.exe`) to surface third-party background updaters with Enable/Disable/Delete controls while locking `\Microsoft\Windows\*` OS tasks.
- **Explorer Context Menu:** Audits `*\shell`, `Directory\shell`, `Directory\Background\shell`, and `ContextMenuHandlers` with non-destructive `LegacyDisable` toggle or safe removal.

### 👻 8. Orphaned Leftovers & Ghost App Scanner *(v1.1.0)*
- Detects **Broken/Ghost Uninstall Registry Entries** whose install folder and uninstaller binary no longer exist on disk.
- Scans `%LocalAppData%`, `%AppData%`, and `%ProgramData%` for stale, unmatched folders left behind by previously uninstalled software — strictly excluding Windows, browser, GPU driver, and runtime folders via `SafetyGuard`.
- Grades items into `Safe` and `Review` tiers and archives every removed item into **Quarantine Vault** for 1-click Undo.

### 🎯 9. Win32 Hunter Mode & Security Inspection *(v1.1.0)*
- Click **Hunter Mode** in the sidebar to summon a floating desktop crosshair overlay.
- Drag and drop onto any open window (`WindowFromPoint` + `GetWindowThreadProcessId`) to inspect process name, PID, publisher, executable path, and **SHA-256 hash** with a **1-click VirusTotal lookup**.
- Immediately **Uninstall** the matched application, send its folder to **Force & Unlocker**, **Open File Location**, or safely **Terminate** non-critical processes.

### 🔄 10. Built-In Auto-Updater, Self SHA-256 VirusTotal Check & Adaptive UI *(v1.0.6 – v1.1.1)*
- **Live Download Progress Bar:** Streams real-time `%` progress, `MB / Total MB` counter, and phase status (`Connecting → Downloading → Verifying → Launching`) over WebView2 events, verifying Windows PE `'MZ'` headers before launching the upgrade wizard.
- **In-App Binary SHA-256 & 1-Click VirusTotal Verification (`v1.1.1`):** Computes the live SHA-256 digest of the running `Nulvix.exe` executable inside Settings → **Cryptographic Signature Fingerprint** with **Verify on VirusTotal** and **Copy Binary SHA-256** buttons.
- **Adaptive Light & Dark Contrast:** Uses semantic `light-dark()` CSS tokens across every panel, modal, badge, and code fingerprint block for crisp WCAG AA/AAA readability in both Light and Dark themes.

### 🎮 11. Unified Steam, Epic, Scoop, Chocolatey & Portable Discovery + CLI & Win11 Debloat *(v1.2.0)*
- **Games & Developer Tooling Detection:** Parses Steam `libraryfolders.vdf` / `appmanifest_*.acf`, Epic Games `.item` manifests, Scoop packages, Chocolatey `.nuspec`, and standalone Portable app folders with a dedicated **Games & CLI** filter pill.
- **Windows 11 Safe Debloat Presets:** Evaluates 14 curated presets (`Safe Bloatware`, `OEM Trialware`, `Optional Microsoft`) with Restore Point and Quarantine Undo safety, excluding Store, WebView2, and Windows Defender.
- **App List Export & Headless CLI Mode:** Export installed inventory to **JSON / CSV / Winget** from the UI toolbar or run `Nulvix.exe --list --json`, `--export <path> --format json|csv|winget`, `--scan-orphans --json`, and `--uninstall "<pattern>" --silent --clean-safe`.

### 🛡️ 12. Authenticode Binary Trust, Right-Click Shell Menu & Safe System Hygiene *(v1.3.0 – v1.3.1)*
- **Per-App Authenticode Signature & VirusTotal Check:** Click the shield icon on any Desktop Program row to inspect embedded Authenticode certificate status (`Verified Signed` / `Unsigned` / `Missing Binary`), signer subject, and binary SHA-256 with a 1-click **Check on VirusTotal** action.
- **Optional Explorer Right-Click Integration:** Enable zero-UAC per-user (`HKCU\Software\Classes`) context menu items (`"Uninstall with Nulvix"` and `"Unlock & Delete with Nulvix"`) on `.exe`, `.lnk`, and directories directly from Settings.
- **Safe System Hygiene Cleaner:** Conservative, zero-registry cleanup targeting broken `.lnk` shortcuts, empty leftover AppData directories, and stale `%TEMP%` files untouched for >7 days — backed by **Quarantine Vault** 1-click Undo.

---

## 🏗️ Architecture & Technology Stack

Nulvix is engineered with a modular, decoupling pattern combining the raw power of native Windows C# APIs with the flexibility of a modern web interface:

```
┌────────────────────────────────────────────────────────┐
│               Nulvix.UI (React 19 + TS)             │
│        Vite • Tailwind CSS • Lucide Icons • Web        │
└───────────────────────────▲────────────────────────────┘
                            │  JSON IPC (window.chrome.webview)
┌───────────────────────────▼────────────────────────────┐
│              Nulvix.App (WinForms Host)             │
│       Microsoft Edge WebView2 Embedded Web Runtime     │
├────────────────────────────────────────────────────────┤
│                     Nulvix.Core                     │
│  • DiscoveryService (ARP Registry, MSI, UWP, Winget)   │
│  • ResidualScanner & OrphanedTracesScanner             │
│  • StartupManagerService (Startup, Tasks, ContextMenu) │
│  • HunterTargetResolver (Process-to-App + SHA-256)     │
│  • BrowserExtensionService (Chrome, Edge, Brave, FF)   │
│  • QuarantineManager (Safe Backup & Rollback Engine)   │
│  • InstallMonitor (Event Tracing for Windows - ETW)    │
│  • ProcessUnlocker (Windows Restart Manager)           │
│  • AppUpdateService (Streaming Progress & ReleaseNotes)│
│  • IntegrityGuard (SHA-256 Attribution & Anti-Tamper)  │
├────────────────────────────────────────────────────────┤
│                   Nulvix.Helper                     │
│        Out-of-Process UAC Elevation Worker & Service   │
└────────────────────────────────────────────────────────┘
```

---

<details>
<summary>🛠️ <b>For Developers & Contributors: Building from Source (Optional)</b></summary>

<br />

If you are a developer looking to inspect or contribute to the Nulvix codebase:

### Prerequisites
1. **Windows 10 / 11 (64-bit)**
2. **[.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)**
3. **[Node.js 18+](https://nodejs.org/)** and **npm**

### Quick Build & Test Commands
```bash
# 1. Clone repository
git clone https://github.com/resanul/Nulvix.git
cd Nulvix

# 2. Build Web UI
cd src/Nulvix.UI
npm install
npm run build
cd ../..

# 3. Run Automated Tests
dotnet test

# 4. Run Desktop App
dotnet run --project src/Nulvix.App
```

### Self-Contained Publishing
```bash
dotnet publish src/Nulvix.App/Nulvix.App.csproj -c Release -r win-x64 --self-contained true -o publish/
```

</details>

---

## 🧪 Unit Testing

Nulvix includes an automated **65-test xUnit suite** verifying:
- ARP Registry parsing & duplicate deduplication
- UWP Package enumeration & system app boundary safety
- Heuristic residual scoring, orphaned trace detection & protected path filtering
- Startup, Scheduled Tasks (`schtasks` CSV parsing) & Context Menu safety guards
- Hunter Mode process-to-app resolution & SHA-256 hashing
- Browser extension manifest parsing & localized metadata extraction
- Quarantine backup integrity & restoration paths
- Auto-updater semver parsing, streaming progress reporting & HTML release-notes extraction

Run the tests anytime using:
```bash
dotnet test --logger "console;verbosity=detailed"
```

---

## 👨‍💻 Author, Founder & Creator

<table>
  <tr>
    <td align="left">
      <h3>Mir Resanul Karim</h3>
      <p><b>Founder, Lead Systems Architect &amp; Creator of Nulvix Uninstaller</b></p>
      <p>
        Designed and engineered from the ground up as a fast, privacy-first, bloat-free Windows uninstaller and system sanitizer—without telemetry, ads, or background bloatware.
      </p>
      <ul>
        <li><b>LinkedIn:</b> <a href="https://www.linkedin.com/in/resanul/">linkedin.com/in/resanul</a></li>
        <li><b>GitHub:</b> <a href="https://github.com/resanul">@resanul</a></li>
        <li><b>Project Home:</b> <a href="https://github.com/resanul/Nulvix">github.com/resanul/Nulvix</a></li>
        <li><b>Binary Attribution:</b> Embedded PE metadata (<code>Company</code> &amp; <code>LegalCopyright</code>), Inno Setup publisher signature, and runtime SHA-256 verification via <code>IntegrityGuard</code></li>
      </ul>
    </td>
  </tr>
</table>

---

## 📜 License

This project is licensed under the **MIT License** — Copyright &copy; 2026 **Mir Resanul Karim**. See the [LICENSE](LICENSE) file for details.

---

<div align="center">
<sub>Crafted with ❤️ by <b>Mir Resanul Karim</b> for a cleaner, faster Windows experience.</sub>
</div>
