<div align="center">

<img src="docs/images/logo.png" alt="Nulvix Logo" width="128" height="128" />

# Nulvix

**The Next-Gen, Bloat-Free, Ultra-Fast Windows Uninstaller & System Cleaner**

[![Release](https://img.shields.io/badge/Download-Nulvix%20Setup%20EXE-00c853?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/resanul/Nulvix/releases/latest)
[![Website](https://img.shields.io/badge/Official%20Website-nulvix.tech-06b6d4?style=for-the-badge&logo=vercel&logoColor=white)](https://nulvix.tech)
[![VirusTotal](https://img.shields.io/badge/VirusTotal-Verify%20SHA--256-394EFF?style=for-the-badge&logo=virustotal&logoColor=white)](https://www.virustotal.com/gui/file/1b014079bd2ee02b56659bf75f9ab28c43f789a5bcde039a7442f2773c88d24d)

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011%20(x64)-0078D6?logo=windows&logoColor=white)](#)
[![Creator](https://img.shields.io/badge/Creator-Mir%20Resanul%20Karim-06b6d4?logo=github&logoColor=white)](https://github.com/resanul)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Mir%20Resanul%20Karim-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/resanul/)
[![Security](https://img.shields.io/badge/Security-Policy%20%26%20Checksums-10b981?logo=shield&logoColor=white)](SECURITY.md)
[![License](https://img.shields.io/badge/License-End--User%20Freeware-green.svg)](LICENSE)

*No telemetry. No advertisements. No hidden upsells. Pure performance.*

</div>

---

## ⚡ 1-Click Download & Run (No Dependencies Required)

**For Windows users:** You do **NOT** need to install Node.js, npm, or any .NET SDKs. Nulvix is packaged as a ready-to-run, standalone Windows application.

### Option 1: One-Click Windows Setup Installer (Recommended)
1. **[👉 Download Nulvix Setup Installer (.exe)](https://github.com/resanul/Nulvix/releases/latest)** — grab **`Nulvix-Setup-v1.3.4.exe`** (~56 MB).
2. Double-click the installer and follow the setup wizard.
3. Automatically creates Desktop and Start Menu shortcuts and registers a clean Windows uninstaller.

### Option 2: Standalone Portable ZIP
1. **[👉 Download Nulvix Portable ZIP](https://github.com/resanul/Nulvix/releases/latest)** — grab **`Nulvix-win-x64.zip`**.
2. Extract the folder anywhere and double-click **`Nulvix.exe`** (ideal for USB drives).

### 🔐 SHA-256 Checksums & VirusTotal Verification (`v1.3.2`)

Verify the integrity of your download locally with PowerShell (`Get-FileHash .\Nulvix-Setup-v1.3.4.exe -Algorithm SHA256`) or inspect the official binary report directly on **VirusTotal**:

| Release Asset | SHA-256 Checksum | VirusTotal Report |
| :--- | :--- | :--- |
| **`Nulvix-Setup-v1.3.4.exe`** *(Setup Installer)* | `1b014079bd2ee02b56659bf75f9ab28c43f789a5bcde039a7442f2773c88d24d` | [🛡️ Check on VirusTotal](https://www.virustotal.com/gui/file/1b014079bd2ee02b56659bf75f9ab28c43f789a5bcde039a7442f2773c88d24d) |
| **`Nulvix-win-x64.zip`** *(Portable ZIP)* | `38e61a1a79cffbc95afe4c1cc9c97e11ad3b949f767d1f0d6ba26cb7af7d6de6` | [🛡️ Check on VirusTotal](https://www.virustotal.com/gui/file/38e61a1a79cffbc95afe4c1cc9c97e11ad3b949f767d1f0d6ba26cb7af7d6de6) |
| **`Nulvix.exe`** *(Installed App Binary)* | `9fc0d524ee37e1a062ab704586b64aef49ef846ddc3c468091184b26dd8e7464` | [🛡️ Check on VirusTotal](https://www.virustotal.com/gui/file/9fc0d524ee37e1a062ab704586b64aef49ef846ddc3c468091184b26dd8e7464) |

> You can also verify any SHA-256 hash directly on the web at **[nulvix.tech/#virustotal-verify](https://nulvix.tech/#virustotal-verify)** or inside Nulvix using **Hunter Mode** (`1-Click VirusTotal` lookup on any running Windows executable). See [SECURITY.md](SECURITY.md) for verification instructions and vulnerability reporting.

---

## 🚧 Upcoming Cross-Platform Editions (Preview — In Active Development)

### 🐧 Linux Edition *(Upcoming — Debian / Ubuntu / Mint & Rocky / RHEL / Fedora)*

Nulvix for Linux is in active development as a native cross-distro **Desktop GUI** alongside a standalone **CLI** (`nulvix-cli`):

- **Target Distributions:** Debian 12+, Ubuntu 22.04/24.04+, Linux Mint 21/22+, Rocky Linux 8/9, RHEL 8/9, AlmaLinux, Fedora
- **Package Sources:** `apt` / `dpkg`, `dnf` / `yum` / `rpm`, `flatpak`, `snap`, and portable `.AppImage`
- **Linux-Native Modules:** `Packages`, `Browser Extensions`, `Systemd & Autostart`, `XDG Residuals` (`/` / `/etc` / `/usr` / `~/.ssh` / `~/.gnupg` protected), `System Hygiene`, `/proc Unlocker`, and `Quarantine & Undo`.

![Nulvix Linux Edition — Debian, Ubuntu, Mint, Rocky & RHEL](docs/images/15-linux-edition.png)

---

### 📱 Android Mobile Edition *(Upcoming Preview)*

Nulvix Mobile for Android is engineered natively for Android storage, APK management, and rootless debloating:
- **Apps — StorageStats, Unused 30d+ & App Inspector:** Displays APK + User Data + Cache bars, `Unused 30d+` filter, App Inspector bottom sheet (Install Source, SDK targets, permission badges, APK SHA-256, VirusTotal), and sequential backup-first **Batch Uninstall**.
- **Debloat — Rootless ADB / Shizuku System Debloater:** Includes 22 OEM & carrier debloat presets (`Samsung`, `Xiaomi / HyperOS`, `OPPO / OnePlus / Realme`, `Motorola`, `Carrier`), guided **Shizuku & ADB Setup Sheet**, batch `.sh` export, and persistent **Debloat History** with 1-tap restore while protecting core OS packages (`SystemUI`, `Play Services`, `WebView`).
- **Leftovers — Scoped-Storage-Aware Residual Cleaner:** Guided `All Files Access` onboarding, orphaned folder discovery, **Duplicate & Stale APKs**, and safe top-most **Empty Folders** with `/DCIM`, `/Pictures`, `/Documents`, and `NulvixApkVault` protection.
- **Vault — APK Rollback, Sharing & Integrity:** Archives `base.apk` backups with SHA-256 checksums, Reinstall & Share APK, Copy SHA-256, and 1-click **Verify on VirusTotal**.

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

### 8. Startup, Scheduled Tasks & Explorer Context Menu Manager *(v1.1.0)*
*Disable auto-start bloat (`HKCU/HKLM Run` & Startup folders), hidden third-party Scheduled Tasks, and cluttered File Explorer right-click entries with `Missing File` and `Protected` OS safeguards.*
![Startup, Tasks and Context Menu Manager](docs/images/08-startup-tasks-context.png)

---

### 9. Orphaned Leftovers & Ghost App Scanner *(v1.1.0)*
*Discover broken Uninstall registry entries and stale AppData/ProgramData folders left behind by apps removed before Nulvix — with every cleanup backed up to Quarantine Vault for 1-click Undo.*
![Orphaned Leftovers Scanner](docs/images/09-orphaned-traces.png)

---

### 10. Win32 Hunter Mode — Drag Crosshair to Any Window *(v1.1.0 – v1.3.2)*
*Drag a floating desktop crosshair onto any running window or Desktop shortcut icon to resolve its executable target, publisher, SHA-256 fingerprint + 1-click VirusTotal check, and trigger Uninstall, Force Unlock, Open Location, or Process Termination.*
![Hunter Mode Target Inspector](docs/images/10-hunter-mode.png)

---

### 11. In-App Auto-Updater with Live `%` Progress Bar & Release Notes *(v1.1.0)*
*Checks official GitHub Releases automatically, displays full release notes inside the app, and streams real-time download progress (`%` & `MB / Total MB`) before launching the verified Setup wizard.*
![In-App Auto-Updater Progress Bar](docs/images/11-updater-progress.png)

---

### 12. Settings — Cryptographic Signature, App Binary SHA-256 & 1-Click VirusTotal *(v1.1.1)*
*Computes the live SHA-256 checksum of the running `Nulvix.exe` executable inside Settings → Cryptographic Signature Fingerprint alongside Strong-Name verification and 1-click **Verify on VirusTotal** / **Copy Binary SHA-256** actions.*
![Settings Cryptographic Signature and VirusTotal](docs/images/12-settings-virustotal.png)

---

### 13. Windows 11 Safe Debloat Presets, Unified Games/CLI & Export *(v1.2.0)*
*Curated Windows 11 bloatware and OEM trialware removal with core OS protection (never touches Store, WebView2, or Defender), alongside unified Steam, Epic Games, Scoop, Chocolatey & Portable app discovery, one-click JSON/CSV inventory export, and headless CLI automation.*
![Windows 11 Safe Debloat Presets](docs/images/13-win11-debloat.png)

---

### 14. Safe System Hygiene Cleaner, Authenticode Trust & Shell Integration *(v1.3.1)*
*Inspect any app's Authenticode digital signature & SHA-256 in 1 click directly from Programs, toggle zero-UAC Explorer right-click integration (`"Uninstall with Nulvix"` / `"Unlock & Delete"`) in Settings, and safely reclaim disk space from stale `%TEMP%` files (>7 days), empty leftover folders, and broken `.lnk` shortcuts with Quarantine Undo.*
![Safe System Hygiene Cleaner](docs/images/14-system-hygiene.png)

---

### 15. Linux Edition — Debian / Ubuntu / Mint & Rocky / RHEL / Fedora *(Upcoming Preview)*
*100% Linux-native desktop UI + `nulvix-cli` managing `APT/dpkg`, `DNF/RPM`, `Flatpak`, `Snap`, and `.AppImage` packages with Polkit elevation, `systemd`/`.desktop` startup control, `/proc` unlocker, and XDG residual quarantine.*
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

### 🧩 3. Multi-Browser Extensions Manager
- Supports **Google Chrome**, **Microsoft Edge**, **Brave Browser**, and **Mozilla Firefox** across all user profiles (`Default`, `Profile 1`, etc.), with on-disk footprint size calculation and quarantine backup.

### 🛡️ 4. Quarantine & 1-Click Rollback (Risk-Free Guarantee)
- Every removed file, folder, and registry entry is archived into a compressed quarantine store with native Windows System Restore Point integration.

### ⚡ 5. Real-Time Installation Monitor (ETW)
- Leverages kernel-level **Event Tracing for Windows (ETW)** to log file creations, registry modifications, and service registrations during software installs.

### 🔓 6. Force & Process Unlocker
- Powered by the Windows **Restart Manager API** (`rstrtmgr.dll`) plus boot-time `MoveFileExW` scheduling for kernel-locked remnants.

### 🚀 7. Startup, Scheduled Tasks & Explorer Context Menu Manager *(v1.1.0)*
- Non-destructive `StartupApproved\Run` toggles, Scheduled Task management (locking `\Microsoft\Windows\*`), and File Explorer context menu auditing.

### 👻 8. Orphaned Leftovers & Ghost App Scanner *(v1.1.0)*
- Detects broken Uninstall registry entries and unmatched stale AppData/ProgramData folders with `Safe`/`Review` tiers and Quarantine Undo.

### 🎯 9. Win32 Hunter Mode & Security Inspection *(v1.1.0 – v1.3.2)*
- Drag crosshair onto any running window or Desktop shortcut icon (`.lnk`/`.url`) to resolve target binary, publisher, **SHA-256**, and **1-click VirusTotal** report.

### 🔄 10. Built-In Auto-Updater, Self SHA-256 Check & Adaptive UI *(v1.0.6 – v1.1.1)*
- Streams real-time download progress (`%` & `MB / Total MB`), verifies PE headers before launching setup, and computes runtime SHA-256 inside Settings.

### 🎮 11. Unified Steam, Epic, Scoop, Chocolatey & Portable Discovery + CLI & Win11 Debloat *(v1.2.0)*
- Discovers Steam/Epic games, Scoop/Chocolatey/Portable apps, exports JSON/CSV/Winget inventories, and offers 14 safe Windows 11 debloat presets.

### 🛡️ 12. Authenticode Binary Trust, Right-Click Shell Menu & Safe System Hygiene *(v1.3.0 – v1.3.1)*
- Inspect Authenticode certificates per app, enable optional zero-UAC Explorer context menu items, and safely clean stale `%TEMP%` files, empty folders, and broken `.lnk` shortcuts.

---

### ✨ 13. Resizable Auto-Fit Tables, Browser Profile Badges & Full-Width Views *(v1.3.3 – v1.3.4)*
- Drag-to-resize column dividers (|) with Auto-Fit Columns, inline Browser & Profile badges, and full-width adaptive layouts across Settings, Install Monitor, Force & Unlocker, and Quarantine & Undo.

---

## 🔍 Comparisons & Windows Cleanup Guides

- **[Best Free Windows Uninstaller (2026 Comparison Hub)](https://nulvix.tech/best-free-windows-uninstaller)** — Nulvix vs Revo, IObit, Geek, CCleaner, Wise, Ashampoo & Total Uninstall
- **[Revo Uninstaller Alternative](https://nulvix.tech/revo-uninstaller-alternative)** | **[IObit Alternative](https://nulvix.tech/iobit-uninstaller-alternative)** | **[CCleaner Alternative](https://nulvix.tech/ccleaner-uninstaller-alternative)** | **[Geek Alternative](https://nulvix.tech/geek-uninstaller-alternative)**
- **[Uninstall Adobe Creative Cloud](https://nulvix.tech/uninstall-adobe-creative-cloud-completely)** | **[Uninstall OneDrive](https://nulvix.tech/uninstall-onedrive-windows-11)** | **[Remove Riot Vanguard](https://nulvix.tech/uninstall-riot-vanguard-valorant)** | **[Debloat Windows 11](https://nulvix.tech/uninstall-bloatware-windows-11)**
- **[Fix File In Use Errors](https://nulvix.tech/fix-file-in-use-uninstall-windows)** | **[Full Release Changelog](https://nulvix.tech/changelog)**

---

## 🛡️ Feedback, Bug Reports & Security

- **Report a Bug or Feature Request:** Open an issue on [GitHub Issues](https://github.com/resanul/Nulvix/issues).
- **Release Changelog:** View full release notes in [CHANGELOG.md](CHANGELOG.md) and [Releases](https://github.com/resanul/Nulvix/releases).
- **Security Policy & Verification:** Read [SECURITY.md](SECURITY.md) before reporting security findings or verifying installer hashes.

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
        <li><b>Official Website:</b> <a href="https://nulvix.tech">nulvix.tech</a></li>
        <li><b>LinkedIn:</b> <a href="https://www.linkedin.com/in/resanul/">linkedin.com/in/resanul</a></li>
        <li><b>GitHub:</b> <a href="https://github.com/resanul">@resanul</a></li>
        <li><b>Project Releases:</b> <a href="https://github.com/resanul/Nulvix/releases">github.com/resanul/Nulvix/releases</a></li>
      </ul>
    </td>
  </tr>
</table>

---

## 📜 License

Nulvix Uninstaller is distributed as proprietary freeware for personal and professional end-user use — Copyright &copy; 2026 **Mir Resanul Karim**. See the [LICENSE](LICENSE) file for terms.

---

<div align="center">
<sub>Crafted with ❤️ by <b>Mir Resanul Karim</b> for a cleaner, faster Windows experience.</sub>
</div>
