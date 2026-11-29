# Phase 1: Architecture & Evidence Report (Clean-Room Analysis)

> **Methodology & Clean-Room Notice**
> - **Tooling Note:** The `rea` (`morluto/rea`) skill/MCP is not installed in this environment. To maintain momentum without blocking Phase 1, this analysis was performed using non-invasive Windows host inspection: directory/module inventory, PE VersionInfo metadata, Windows Service / System Driver / Scheduled Task enumeration, and static PE Import Address Table (IAT) inspection.
> - **Clean-Room Compliance:** Zero disassembly, zero decompilation, and zero proprietary code, signatures, or assets were extracted. Every finding below documents high-level architectural patterns and public Windows API usage only. Our implementation will be 100% original.

---

## 1. Reference Installation Overview & Bloat Audit

**Target Inspected:** `C:\Program Files (x86)\IObit\IObit Uninstaller`

### Core Functional Modules Observed
| Module | Size | Role (from Metadata & Imports) |
|---|---|---|
| `IObitUninstaler.exe` | 10.4 MB | Main Delphi VCL/RTL UI & orchestrator (`rtl120.bpl`, `vcl120.bpl`, `vclx120.bpl`) |
| `IUService.exe` | 190 KB | Windows Service (`IObitUnSvr`, `StartMode: Auto`) for elevated operations |
| `UninstallMonitor.exe` | 3.5 MB | User-mode companion for Real-Time Install Monitor |
| `PPUninstaller.exe` | 2.5 MB | "IObit Scanner" — post-uninstall leftover / residual scanner |
| `SpecUTool.exe` | 1.6 MB | "IObit Advanced Uninstall Tool" — stubborn program & forced removal |
| `BloatApp.dll` | 152 KB | Windows UWP/MSIX & pre-installed app enumeration |
| `PluginHelper.dll` | 139 KB | Browser extension / plugin discovery |
| `SysRest.dll` | 93 KB | System Restore Point creation, enumeration, and rollback |
| `forcedelctl.dll` | 661 KB | Force-delete controller (`DeleteFile_Fd`) via SCM driver control |
| `rgfpctl.dll` / `filectl.dll` | 550 KB / 77 KB | User-mode IPC bridge (`filter_send_msg`) to kernel filter drivers |
| `UninstallExplorer.dll` / `IUMenuRight.dll` | 2.4 MB / 287 KB | Windows Explorer shell context-menu integration |
| `sqlite3.dll` | 690 KB | Embedded SQLite engine for app metadata, rules, and install logs |
| `Drivers\win10_amd64\IUFileFilter.sys` | Kernel Driver | Running `FLTMGR.SYS` filesystem minifilter driver |
| `Drivers\win10_amd64\IURegistryFilter.sys` | Kernel Driver | Running kernel registry callback filter driver |
| `Drivers\win10_amd64\IUProcessFilter.sys` | Kernel Driver | Running kernel process/image-load monitor driver |

### Bloat, Adware & Telemetry Footprint (Explicitly Eliminated in Our Design)
Inspection revealed a substantial non-core footprint shipped alongside the uninstaller:
- **Promotional / Upsell Binaries (~25+ MB):** `UninstallPromote.exe` (4.5 MB), `ProductNews2.dll` (2.0 MB), `DPMRCTips.exe` (2.2 MB), `repstp.exe` (2.5 MB), `cbtntips.exe` (1.8 MB), `DataRecoveryTips.exe` (1.6 MB), `IUProtip.exe` (1.4 MB), and an entire `Pub\` directory (`mfap.exe`, `bf26.exe`, `iuip.exe`, `imsctadn.exe`, `PubPlatform.exe`, `PDFTRTips.exe`, `SafeTips.exe`, `HdProm16.dll`).
- **Telemetry / Stats Components:** `ProductStat3.exe`, `ProductStatistics3.dll`, `DSPut.exe` ("Data Statistics Program"), `Feedback.exe`.
- **Promotional Scheduled Task:** `IObit AS2026Sale (One-time)` executing `Pub\asc26.exe /rpop`.

**Our Advantage:** Zero ads, zero upsell helpers, zero telemetry, zero promotional scheduled tasks, and zero persistent background bloat.

---

## 2. Subsystem-by-Subsystem Architectural Analysis

### Subsystem 1: Application Enumeration
**Evidence Observed:**
- **Win32 / Registry & Signatures:** `IObitUninstaler.exe` imports `version.dll` (`GetFileVersionInfoW`), `wintrust.dll` (`CryptCATAdminCalcHashFromFileHandle`, `CryptCATCatalogInfoFromContext`), and `crypt32.dll` (`CryptQueryObject`) to extract publisher metadata, file versions, and digital signatures.
- **UWP / MSIX Discovery:** `BloatApp.dll` dynamically links WinRT (`api-ms-win-core-winrt-l1-1-0.dll`), `KERNEL32.dll` (`GetPackageFamilyName`, `K32EnumProcesses`), and `ADVAPI32.dll` (`RegEnumKeyExW`, `RegQueryValueExW`) to enumerate Store/AppX packages alongside registry metadata.
- **Browser Extensions:** `PluginHelper.dll` reads local filesystem/profile data (`CreateFileW`, `ReadFile`, `GetFileSize`) paired with `Database\PlugDB.dbd` (1.6 MB) to classify browser extensions.
- **Database Enrichment:** Uses `sqlite3.dll` with local `.dbd` databases (`AppRate.dbd`, `usoft.dbd`, `SoftHealth.dbd`, `sMarUpdateInfo.dbd`) to enrich install metadata and ratings.

**How Our Clean-Room Engine Will Outperform It:**
- **Unified Multi-Source Discovery:** Simultaneously enumerate:
  1. **Win32 Registry Hives:** `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall`, `HKLM\SOFTWARE\WOW6432Node\...\Uninstall`, and `HKCU\SOFTWARE\...\Uninstall`.
  2. **Windows Installer (MSI):** Native `MsiEnumProductsExW` + `MsiGetProductInfoExW` to catch MSI products with hidden or missing `DisplayName`/`UninstallString` entries.
  3. **UWP / MSIX:** WinRT `Windows.Management.Deployment.PackageManager` (`FindPackagesForUser`) with full `PackageFamilyName`, install location, and accurate package folder size.
  4. **Winget Packages:** Native correlation with Winget's installed package database (`winget list` / local SQLite index) for clean package-manager-aware uninstalls.
- **Accurate Size & Date Calculation:** Fall back from `EstimatedSize` / `InstallDate` registry values to asynchronous parallel directory size calculation on `InstallLocation` + executable `LastWriteTime`/`CreationTime` so missing registry metadata never shows blank sizes or dates.

---

### Subsystem 2: Leftover Scanning Engine
**Evidence Observed:**
- **Dedicated Scanner Process:** `PPUninstaller.exe` ("IObit Scanner") runs independently and imports `sqlite3.dll`, `Advapi32.dll` (`QueryServiceConfig2W`), `shlwapi.dll` (`PathCombineW`), `wininet.dll` (`FindFirstUrlCacheEntryW`/`DeleteUrlCacheEntryW`), `version.dll`, and `crypt32.dll`.
- **Rule Databases:** Relies heavily on large proprietary `.dbd` files (`SBData.dbd` at 7.0 MB, `UninstallRote.dbd` at 208 KB, `SoftPM.dbd` at 954 KB) to map known applications to residual paths and registry keys.

**How Our Clean-Room Engine Will Outperform It:**
- **Deterministic + Heuristic Hybrid Scanner:**
  - **Tier 1 (Deterministic):** If the app was tracked by our Live Install Monitor, use the exact recorded SQLite/JSON manifest.
  - **Tier 2 (Multi-Anchor Heuristic Correlation):** Extract normalized tokens from `DisplayName`, `Publisher`, `InstallLocation`, `DisplayIcon`, `UninstallString`, MSI `ProductCode`, and binary `FileVersionInfo` (`CompanyName`, `ProductName`). Correlate across:
    - **Filesystem:** `Program Files`, `Program Files (x86)`, `ProgramData`, `AppData\Local`, `AppData\LocalLow`, `AppData\Roaming`, Start Menu / Desktop `.lnk` targets, and `Temp`.
    - **Registry:** `HKLM`/`HKCU\Software\<Publisher>\<App>`, `HKCR` ProgIDs/CLSIDs/File Associations, `App Paths`, `Run`/`RunOnce` startup entries, `MuiCache`, and `Uninstall` remnants.
    - **Services & Tasks:** Windows Services (`OpenSCManagerW` / `QueryServiceConfig2W` whose `BinaryPathName` points into `InstallLocation`) and Scheduled Tasks (Task Scheduler 2.0 COM API `ITaskService` whose `ExecAction` targets `InstallLocation`).
    - **Shell Extensions:** `HKCR\*\shellex`, `Approved` Shell Extensions, and Context Menu handlers referencing deleted DLLs.
- **Transparent 3-Tier Risk Scoring:** Every finding is scored and tagged as **`Safe` (High Confidence)**, **`Review` (Medium Confidence)**, or **`Protected` (System/Shared — Blocked by Default)** with an explicit human-readable reason (e.g., *"Exact path match to InstallLocation"* vs. *"Publisher folder shared by 2 other installed apps"*).

---

### Subsystem 3: Live Install Monitor
**Evidence Observed:**
IObit implements real-time install monitoring using **three always-loaded kernel-mode drivers** bridged to `UninstallMonitor.exe`:
1. **`IUFileFilter.sys`** (`FLTMGR.SYS`): Registers a filesystem minifilter (`FltRegisterFilter`, `FltStartFiltering`), opens a kernel-to-user communication port (`FltCreateCommunicationPort`), and intercepts file creation/rename/write operations with caller process attribution (`FltGetFileNameInformation`, `FltGetDestinationFileNameInformation`, `FltGetRequestorProcessId`).
2. **`IURegistryFilter.sys`** (`ntoskrnl.exe`): Uses Windows Configuration Manager registry callbacks (`CmRegisterCallback`/`CmUnRegisterCallback`, `ObQueryNameString`, `PsLookupProcessByProcessId`) to log registry key/value changes by PID.
3. **`IUProcessFilter.sys`** (`ntoskrnl.exe`): Uses `PsSetLoadImageNotifyRoutine` and `PsLookupProcessByProcessId` to track installer process trees and child processes.
4. **User-Mode Control Plane:** `UninstallMonitor.exe` imports explicit control APIs from `rgfpctl.dll` (`Initialize_Process`, `Initialize_Registry`, `SetFilePidList`, `SetRegistryPidList`, `SetRegistryMonitorPath`, `RegisterCallBack_FP`, `RegisterCallBack_Registry_Pid`, `RegisterCallBack_Process`), which forwards commands via `filectl.dll` (`filter_send_msg`).

**Clean-Room Architectural Decision (Zero Kernel Drivers):**
- Shipping 3 kernel-mode `.sys` drivers requires an EV Code Signing Certificate + Microsoft WHQL/HLK attestation, increases OS attack surface, and risks BSODs on Windows updates.
- **Our Superior User-Mode Architecture:** We achieve real-time, process-tree-attributed install monitoring **100% in user-mode** using:
  1. **Real-Time ETW (Event Tracing for Windows):** Elevated ETW trace session subscribing to `Microsoft-Windows-Kernel-Process` (tracks installer PID + all spawned child PIDs), `Microsoft-Windows-Kernel-File` (tracks file create/rename/write by tracked PIDs), and `Microsoft-Windows-Kernel-Registry` (tracks key/value create/set by tracked PIDs).
  2. **Pre/Post Snapshot Verification:** Lightweight before/after diff of `Uninstall` registry keys, Windows Services, and Scheduled Tasks to guarantee 100% capture of declarative system changes.
  3. **Per-App Uninstall Manifests:** Persist every tracked install as a structured JSON/SQLite manifest (`manifests/<app_id>.json`) for deterministic, zero-guesswork removal later.

---

### Subsystem 4: Stubborn / Locked File Removal
**Evidence Observed:**
- `SpecUTool.exe` ("IObit Advanced Uninstall Tool") imports:
  - `forcedelctl.dll` (`DeleteFile_Fd`) — which uses SCM (`CreateServiceW`, `StartServiceW`, `ControlService`) to drive kernel/service-assisted file deletion.
  - `NTdll.dll` (`NtQuerySystemInformation`) — used to enumerate open system handles (`SystemExtendedHandleInformation`) and identify processes locking target files.
  - `advapi32.dll` (`RegSetKeySecurity`, `OpenProcessToken`, `GetTokenInformation`) — used to take ownership / modify ACLs on protected registry keys before deletion.

**How Our Clean-Room Engine Will Outperform It:**
- **Graceful First, Force Second (Zero Kernel Hacks):**
  1. **Windows Restart Manager API (`rstrtmgr.dll`):** Call `RmStartSession` → `RmRegisterResources` → `RmGetList` to accurately identify every process/service locking target files or directories.
  2. **Clean Shutdown / Termination:** Attempt graceful `RmShutdown` (or `WM_CLOSE`), falling back to `TerminateProcess` only after explicit user confirmation—never killing critical OS processes (`csrss.exe`, `lsass.exe`, `wininit.exe`, `explorer.exe` without safe restart).
  3. **ACL Ownership Repair:** For access-denied leftovers, enable `SeTakeOwnershipPrivilege` / `SeRestorePrivilege` and update DACLs cleanly via `SetNamedSecurityInfoW`.
  4. **Boot-Time Fallback:** For kernel-locked or in-use files that cannot be safely unlocked live, queue deletion via `MoveFileExW(path, NULL, MOVEFILE_DELAY_UNTIL_REBOOT)` (writes to `HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\PendingFileRenameOperations`) and display a clear reboot prompt.

---

### Subsystem 5: Safety Mechanisms & Rollback
**Evidence Observed:**
- **System Restore:** `SysRest.dll` exports `IsSREnable`, `EnableSR`, `CreateRestorePoint`, `EnumFirstPoint`, `EnumNextPoint`, `RestoreSystem`, and `DeleteRestorePoint` (backed by Windows System Restore / `srclient.dll` & WMI `SystemRestore`).
- **Digital Signature Verification:** `IObitUninstaler.exe` imports `wintrust.dll` (`CryptCATAdminAcquireContext`, `CryptCATAdminCalcHashFromFileHandle`, `CryptCATCatalogInfoFromContext`) and `crypt32.dll` (`CryptQueryObject`) to verify Windows catalog-signed system files and avoid false-positive deletions.
- **Backup & Allowlists:** Uses a hidden `Backup\` folder and local allowlist/blocklist databases (`BWR.dbd`, `startupWhite.db`).

**How Our Clean-Room Engine Will Outperform It:**
1. **Immutable System Protection Layer:** Hard-coded + dynamically resolved protected paths (`%SystemRoot%`, `System32`, `SysWOW64`, `WinSxS`, `Program Files\Common Files\Microsoft Shared`, root `Program Files`/`AppData`/`ProgramData` directories) and protected registry hives (`HKLM\SYSTEM`, `HKLM\SAM`, `HKLM\SECURITY`, `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`). Any match is automatically classified **`Protected`** and **cannot be deleted**.
2. **Authenticode & Catalog Verification:** Automatically verify signatures (`WinVerifyTrust` / Windows Catalog API); Microsoft OS-signed binaries are flagged as `Protected` unless explicitly part of a UWP/MSI package uninstall.
3. **Shared-App Reference Checking:** Before flagging a publisher folder (e.g., `AppData\Roaming\AcmeCorp`), cross-check all other currently installed applications; if another installed app shares that publisher/folder, downgrade to `Review` or `Protected`.
4. **Atomic Rollback & Quarantine:**
   - Optional automatic **Windows System Restore Point** (`SRSetRestorePointW` / WMI `SystemRestore`) before uninstall.
   - Automatic **`.reg` Registry Export** of every key/value before deletion.
   - **Soft-Delete Quarantine Staging** (move deleted files to a timestamped quarantine directory or Recycle Bin with a JSON transaction log) enabling **one-click Undo** if anything unexpected occurs.

---

## 3. Local Dev Environment Snapshot (Informing Phase 2)
Checked on this machine during Phase 1:
- **Node.js:** `v24.21.0` + `npm` (installed)
- **Python:** `3.12.10` (installed)
- **.NET Runtimes:** `.NET 8.0.30` & `.NET 10.0.13` (`Microsoft.NETCore.App` & `Microsoft.WindowsDesktop.App` installed; `.NET SDK` not yet installed)
- **Rust (`rustc`/`cargo`) & MSVC (`cl`):** Not currently installed
- **Package Manager:** `winget` is installed (can install `.NET 8 SDK` or `Rust + MSVC Build Tools` cleanly if needed).

---

## Next Step (Phase 2)
Awaiting your approval of this **Architecture & Evidence Report** to proceed to **Phase 2 (`docs/DESIGN_SPEC.md`)**, where we will finalize the tech stack, IPC privilege architecture, data schemas, and safety rules.
