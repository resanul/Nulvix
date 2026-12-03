<div align="center">

<img src="docs/images/logo.png" alt="ZeroTrace Logo" width="128" height="128" />

# ZeroTrace

**The Next-Gen, Zero-Bloat, Ultra-Fast Windows Uninstaller & System Cleaner**

[![Release](https://img.shields.io/badge/Download-ZeroTrace%20Setup%20EXE-00c853?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/resanul/ZeroTrace/releases/latest)
[![Website](https://img.shields.io/badge/Official%20Website-zerotrace--peach.vercel.app-06b6d4?style=for-the-badge&logo=vercel&logoColor=white)](https://zerotrace-peach.vercel.app)

[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011%20(x64)-0078D6?logo=windows&logoColor=white)](#)
[![.NET](https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet&logoColor=white)](#)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](#)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](#)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4-38B2AC?logo=tailwind-css&logoColor=white)](#)
[![Creator](https://img.shields.io/badge/Creator-Mir%20Resanul%20Karim-06b6d4?logo=github&logoColor=white)](https://github.com/resanul)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Mir%20Resanul%20Karim-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/resanul/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

*Zero telemetry. Zero advertisements. Zero hidden upsells. Pure performance.*

</div>

---

## ⚡ 1-Click Download & Run (No Dependencies Required)

**For clients and users:** You do **NOT** need to install Node.js, npm, or any .NET SDKs! ZeroTrace is packaged as a ready-to-run Windows application.

### Option 1: One-Click Windows Setup Installer (Recommended)
1. **[👉 Download ZeroTrace Setup Installer (.exe)](https://github.com/resanul/ZeroTrace/releases/latest)** — grab **`ZeroTrace-Setup-v1.0.3.exe`** (~56 MB).
2. Double-click the installer and follow the setup wizard.
3. Automatically creates Desktop and Start Menu shortcuts and registers a clean Windows uninstaller.

### Option 2: Standalone Portable ZIP
1. **[👉 Download ZeroTrace Portable ZIP](https://github.com/resanul/ZeroTrace/releases/latest)** — grab **`ZeroTrace-win-x64.zip`**.
2. Extract the folder anywhere and double-click **`ZeroTrace.exe`** (ideal for USB drives).

---

## 📌 Overview

**ZeroTrace** is a modern, high-performance uninstaller engineered for Windows power users and professionals. Standard Windows uninstallation routines frequently leave behind gigabytes of leftover files, registry hives, scheduled tasks, and orphaned services. 

Unlike bloated commercial uninstallers that spam upgrade promotions or hog system resources with unnecessary background processes, **ZeroTrace** provides surgical, deep-clean removal with instant undo/quarantine rollback capabilities, a real-time installation monitor, and full browser extension management.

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
*Zero-driver kernel tracing logging every created file, folder, registry entry, and scheduled task during installation.*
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

### 🛡️ 4. Quarantine & 1-Click Rollback (Zero-Risk Guarantee)
- Every file, folder, and registry entry removed during uninstallation is safely archived into a compressed quarantine store.
- If anything ever breaks, restore it with a single click from the **Quarantine & Undo** manager.
- Integrates with native Windows System Restore Point creation prior to uninstallation.

### ⚡ 5. Real-Time Installation Monitor (ETW)
- Leverages kernel-level **Event Tracing for Windows (ETW)** to log all file creations, registry modifications, and service registrations during fresh software setups.
- Enables 100% complete, bit-for-bit uninstallation by replaying the exact changes captured during installation.

### 🔓 6. Force & Process Unlocker
- Powered by the Windows **Restart Manager API** (`rstrtmgr.dll`).
- Identifies and terminates stubborn locking handles, background processes, and loaded DLLs holding locks on files targeted for deletion.

---

## 🏗️ Architecture & Technology Stack

ZeroTrace is engineered with a modular, decoupling pattern combining the raw power of native Windows C# APIs with the flexibility of a modern web interface:

```
┌────────────────────────────────────────────────────────┐
│               ZeroTrace.UI (React 19 + TS)             │
│        Vite • Tailwind CSS • Lucide Icons • Web        │
└───────────────────────────▲────────────────────────────┘
                            │  JSON IPC (window.chrome.webview)
┌───────────────────────────▼────────────────────────────┐
│              ZeroTrace.App (WinForms Host)             │
│       Microsoft Edge WebView2 Embedded Web Runtime     │
├────────────────────────────────────────────────────────┤
│                     ZeroTrace.Core                     │
│  • DiscoveryService (ARP Registry, MSI, UWP, Winget)   │
│  • ResidualScanner (FileSystem + Registry Heuristics)  │
│  • BrowserExtensionService (Chrome, Edge, Brave, FF)   │
│  • QuarantineManager (Safe Backup & Rollback Engine)   │
│  • InstallMonitor (Event Tracing for Windows - ETW)    │
│  • ProcessUnlocker (Windows Restart Manager)           │
│  • IntegrityGuard (SHA-256 Attribution & Anti-Tamper)  │
├────────────────────────────────────────────────────────┤
│                   ZeroTrace.Helper                     │
│        Out-of-Process UAC Elevation Worker & Service   │
└────────────────────────────────────────────────────────┘
```

---

<details>
<summary>🛠️ <b>For Developers & Contributors: Building from Source (Optional)</b></summary>

<br />

If you are a developer looking to inspect or contribute to the ZeroTrace codebase:

### Prerequisites
1. **Windows 10 / 11 (64-bit)**
2. **[.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)**
3. **[Node.js 18+](https://nodejs.org/)** and **npm**

### Quick Build & Test Commands
```bash
# 1. Clone repository
git clone https://github.com/resanul/ZeroTrace.git
cd ZeroTrace

# 2. Build Web UI
cd src/ZeroTrace.UI
npm install
npm run build
cd ../..

# 3. Run Automated Tests
dotnet test

# 4. Run Desktop App
dotnet run --project src/ZeroTrace.App
```

### Self-Contained Publishing
```bash
dotnet publish src/ZeroTrace.App/ZeroTrace.App.csproj -c Release -r win-x64 --self-contained true -o publish/
```

</details>

---

## 🧪 Unit Testing

ZeroTrace includes an automated test suite verifying:
- ARP Registry parsing & duplicate deduplication
- UWP Package enumeration & system app boundary safety
- Heuristic residual scoring & protected path filtering
- Browser extension manifest parsing & localized metadata extraction
- Quarantine backup integrity & restoration paths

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
      <p><b>Founder, Lead Systems Architect &amp; Creator of ZeroTrace Uninstaller</b></p>
      <p>
        Designed and engineered from the ground up as a fast, privacy-first, zero-bloat Windows uninstaller and system sanitizer—without telemetry, ads, or background bloatware.
      </p>
      <ul>
        <li><b>LinkedIn:</b> <a href="https://www.linkedin.com/in/resanul/">linkedin.com/in/resanul</a></li>
        <li><b>GitHub:</b> <a href="https://github.com/resanul">@resanul</a></li>
        <li><b>Project Home:</b> <a href="https://github.com/resanul/ZeroTrace">github.com/resanul/ZeroTrace</a></li>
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
