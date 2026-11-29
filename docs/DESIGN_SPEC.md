# Phase 2: Product Architecture & Design Specification — ZeroTrace Uninstaller

> **Product Name:** ZeroTrace Uninstaller  
> **Target Platform:** Windows 10 (1903+) & Windows 11 (x64 / ARM64)  
> **Design Mandate:** Lightweight, zero-bloat, zero-ads, zero-telemetry, zero-kernel-driver Windows uninstaller that outperforms IObit Uninstaller in speed, leftover accuracy, safety, and UX.

---

## 1. Finalized Tech Stack & Rationale

| Layer | Technology | Rationale |
|---|---|---|
| **Core Engine** | **C# / .NET 8** (`ZeroTrace.Core`) | First-class, zero-wrapper access to Win32 P/Invoke (`LibraryImport`), COM (`ITaskService`, `IShellLink`), WinRT (`PackageManager` for UWP/MSIX), WMI/CIM, and Microsoft's official real-time ETW library (`Microsoft.Diagnostics.Tracing.TraceEvent`). Supports Native AOT / single-file publishing and clean interface-based unit testing. |
| **Elevated Helper** | **C# / .NET 8** (`ZeroTrace.Helper`) | Lightweight on-demand UAC process invoked **only** when executing destructive actions (uninstall, leftover cleanup, Restart Manager unlock, ETW install monitor, restore point). Zero always-running background services or kernel drivers. |
| **Desktop Host** | **C# / .NET 8 + WebView2** (`ZeroTrace.App`) | Uses Windows' built-in Edge WebView2 runtime (no 150 MB Chromium/Electron bundle). Native Mica/Acrylic backdrop, Dark/Light system theme sync, <25 MB idle RAM. |
| **UI Layer** | **React 19 + TypeScript + Vite + Tailwind CSS** (`src/ZeroTrace.UI`) | Fast, responsive Fluent 2-inspired UI with virtualized app tables, instant client-side filtering, keyboard navigation, and zero adware/upsells. |
| **Local Storage** | **SQLite** (`Microsoft.Data.Sqlite`) + JSON | Stores per-app Live Install Monitor manifests, quarantine/rollback transaction logs, and scan cache in `%LocalAppData%\ZeroTrace\`. |
| **Testing** | **xUnit + FluentAssertions** (`tests/ZeroTrace.Tests`) | 100% deterministic unit tests using mocked registry, filesystem, process, and service providers (no mutation of host OS during CI/test runs). |

> **Toolchain Prerequisite for Phase 3:** `.NET 8 Desktop Runtime` and `Node.js v24` are already installed on this machine. Before Phase 3 begins, we will install the `.NET 8 SDK` (`winget install Microsoft.DotNet.SDK.8`) so `dotnet build` and `dotnet test` work natively.

---

## 2. Repository & Project Structure

```text
i:\AI\Uninstaller\
├── ZeroTrace.sln
├── docs/
│   ├── ARCHITECTURE_ANALYSIS.md      # Phase 1 clean-room evidence report
│   ├── DESIGN_SPEC.md                # Phase 2 architecture & safety spec (this file)
│   └── SANDBOX_CHECKLIST.md          # Phase 6 VM/Windows Sandbox verification guide
├── src/
│   ├── ZeroTrace.Core/               # Core engine (platform-abstracted, 100% testable)
│   │   ├── Abstractions/             # IRegistryStore, IFileSystem, IProcessManager, etc.
│   │   ├── Models/                   # InstalledApp, LeftoverItem, RiskTier, UninstallManifest, RollbackTx
│   │   ├── Discovery/                # Win32, MSI, UWP/MSIX, Winget enumerators & normalizer
│   │   ├── Installers/               # Silent flag detector (NSIS, Inno, MSI, InstallShield, Squirrel, WiX)
│   │   ├── Scanner/                  # Deterministic + Heuristic Leftover Scanner & Risk Scorer
│   │   ├── Safety/                   # Immutable Blocklist, Authenticode verifier, Shared-App guard
│   │   ├── Rollback/                 # System Restore Point, .reg exporter, Quarantine & Undo engine
│   │   ├── Monitor/                  # ETW Real-Time Install Monitor + Pre/Post Snapshot Differ
│   │   ├── Unlocker/                 # Restart Manager API, ACL repair, MoveFileExW boot-delete
│   │   └── Queue/                    # Batch & Silent Uninstall Queue orchestrator
│   ├── ZeroTrace.Helper/             # Elevated UAC IPC Worker (Named Pipe JSON-RPC server)
│   ├── ZeroTrace.App/                # Native Windows WebView2 Desktop Shell (standard privileges)
│   └── ZeroTrace.UI/                 # React + TypeScript + Tailwind Fluent 2 frontend
└── tests/
    └── ZeroTrace.Tests/              # xUnit unit tests (mocked registry, FS, processes, safety rules)
```

---

## 3. Privilege & IPC Architecture (Least Privilege by Default)

Unlike IObit Uninstaller—which installs an always-running `Auto`-start `SYSTEM` service (`IObitUnSvr`) and three always-loaded kernel drivers—ZeroTrace runs its UI with **standard user privileges** and spawns an elevated helper **strictly on demand**.

```mermaid
sequenceDiagram
    participant UI as ZeroTrace.App (Standard User)
    participant Helper as ZeroTrace.Helper (Elevated UAC)
    participant OS as Windows APIs (Win32 / ETW / Rm / SR)

    UI->>UI: Enumerate Apps (Read-only Registry, MSI, WinRT, Winget)
    UI->>UI: User selects App(s) & approves Uninstall / Cleanup
    UI->>Helper: ShellExecuteEx("runas") with single-use session token & pipe name
    Helper->>Helper: Create Named Pipe with ACL restricted to User SID + Administrators
    UI->>Helper: JSON-RPC Request (token, action, approved item IDs)
    Helper->>OS: 1. Create System Restore Point (if enabled)
    Helper->>OS: 2. Execute Native / Silent Uninstaller
    Helper->>OS: 3. Backup .reg + Quarantine Files / Unlock via Restart Manager
    Helper-->>UI: Stream live progress events (JSON-RPC notifications)
    Helper-->>UI: Return TransactionSummary (rollback ID, rebootRequired)
    Helper->>Helper: Auto-exit after idle timeout (no persistent background process)
```

### IPC Security Controls
1. **Per-Session Pipe & Token:** Pipe name `\\.\pipe\ZeroTrace.Elevated.<32-hex-nonce>` with a 256-bit shared secret passed via protected startup handle/environment.
2. **Strict Pipe DACL:** Pipe `PipeSecurity` grants access **only** to the launching user's SID and `BUILTIN\Administrators` (denying `Everyone` and `Network`).
3. **Explicit Allow-Listed Commands:** The helper only accepts typed JSON-RPC methods (`RunUninstall`, `CleanLeftovers`, `UnlockAndDelete`, `RollbackTransaction`, `StartInstallMonitor`, `StopInstallMonitor`, `CreateRestorePoint`) and re-runs the **Safety Blocklist** server-side before touching any file or registry key—so even a compromised UI cannot instruct the helper to delete protected OS paths.

---

## 4. Core Engine Subsystem Specifications

### 4.1 Multi-Source Application Discovery (`Discovery/`)
Aggregates and deduplicates applications from four sources in parallel (`Task.WhenAll`):
1. **Win32 Registry (`Win32RegistryEnumerator`):**
   - `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall` (64-bit view)
   - `HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall` (32-bit view)
   - `HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall`
   - Filters out `SystemComponent == 1`, `ParentKeyName != null`, and empty `DisplayName` (with an optional "Show System Components" toggle).
2. **Windows Installer (`MsiEnumerator`):**
   - P/Invoke `MsiEnumProductsExW` + `MsiGetProductInfoExW` (`INSTALLPROPERTY_INSTALLEDPRODUCTNAME`, `INSTALLPROPERTY_PUBLISHER`, `INSTALLPROPERTY_INSTALLLOCATION`, `INSTALLPROPERTY_LOCALPACKAGE`).
   - Merges by MSI `ProductCode` GUID into matching Registry entries or surfaces orphaned MSI entries.
3. **UWP / MSIX (`AppxPackageEnumerator`):**
   - WinRT `Windows.Management.Deployment.PackageManager.FindPackagesForUser("")`.
   - Captures `PackageFullName`, `PackageFamilyName`, `DisplayName`, `PublisherDisplayName`, `InstalledLocation`, `IsFramework`, and `SignatureKind` (Store vs. System).
4. **Winget (`WingetEnumerator`):**
   - Reads Winget's installed package mapping (`winget list --disable-interactivity` or local SQLite source) to tag apps with their `WingetId` for clean package-manager-assisted uninstalls.
5. **Async Size & Usage Enrichment:**
   - If `EstimatedSize` is missing, calculates `InstallLocation` size asynchronously with a cancellation token and caches it in SQLite.
   - Estimates "Rarely Used" via executable `LastAccessTime` / Prefetch/MUICache heuristics when available.

### 4.2 Installer Framework & Silent Flag Detector (`Installers/`)
Inspects `UninstallString`, `QuietUninstallString`, binary PE metadata, and install directory markers to classify installer frameworks for unattended batch uninstalls:

| Framework | Detection Heuristic | Silent Uninstall Arguments |
|---|---|---|
| **QuietUninstallString** | Registry value present | Execute directly as-is |
| **MSI** | `msiexec` in command or valid `{GUID}` `ProductCode` | `msiexec.exe /x {GUID} /qn /norestart` |
| **Inno Setup** | `unins000.exe` / `Inno Setup` version resource | `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART` |
| **NSIS** | `Nullsoft` string / `uninstall.exe` PE marker | `/S` |
| **InstallShield** | `InstallShield` / `ISSetup` / `setup.exe` | `/s /v"/qn /norestart"` |
| **WiX Burn** | `Burn` bundle / `Package Cache` path | `/uninstall /quiet /norestart` |
| **Squirrel / Electron** | `Update.exe --uninstall` | `--uninstall -s` |
| **UWP / MSIX** | `AppSource.Appx` | `PackageManager.RemovePackageAsync(fullName)` |
| **Winget** | `WingetId` present (optional fallback) | `winget uninstall --id <id> --silent --accept-source-agreements` |

### 4.3 Live Installation Monitor (`Monitor/`)
Zero-driver real-time tracking of third-party installers:
1. **Launch & Process-Tree Tracking:** User launches an installer via ZeroTrace ("Monitor Install"). The elevated helper starts an in-process ETW session (`TraceEventSession`) subscribing to:
   - `KernelTraceEventParser.Keywords.Process` — tracks root installer PID and recursively adds all spawned child PIDs (including `msiexec.exe` / `cmd.exe` / `powershell.exe` children) to a thread-safe `TrackedPids` set.
   - `KernelTraceEventParser.Keywords.FileIOInit` — records `FileCreate`, `FileRename`, `DirCreate` performed by any PID in `TrackedPids`.
   - `KernelTraceEventParser.Keywords.Registry` — records `RegCreate`, `RegSetValue` performed by any PID in `TrackedPids`.
2. **Pre/Post Snapshot Verification:** Captures snapshots of `Uninstall` registry keys, Windows Services (`Win32_Service`), and Scheduled Tasks (`ITaskService`) before launch and after the installer tree exits.
3. **Noise Filtering & Manifest Persistence:** Strips transient `%TEMP%` files that no longer exist at installer exit, deduplicates paths, and saves a deterministic `UninstallManifest` to SQLite (`install_manifests` table) and JSON (`%LocalAppData%\ZeroTrace\manifests\<app_id>.json`).

### 4.4 Safety-First Deep Leftover Scanner & Risk Scoring (`Scanner/` & `Safety/`)

Every candidate leftover is evaluated through a 3-stage pipeline:
1. **Candidate Collection:**
   - **Manifest Source (if monitored):** Exact files, folders, registry keys, services, and tasks recorded during installation.
   - **Heuristic Source (always available):** Anchor tokens derived from `InstallLocation`, `DisplayName`, `Publisher`, `ProductCode`, and `DisplayIcon` scanned across:
     - Filesystem: `InstallLocation`, `%ProgramFiles%`, `%ProgramFiles(x86)%`, `%ProgramData%`, `%LocalAppData%`, `%LocalAppData%\..\LocalLow`, `%AppData%`, Start Menu (`CommonPrograms` & `Programs`), Desktop `.lnk` targets.
     - Registry: `HKLM`/`HKCU\Software\<Publisher>\<App>`, `HKLM`/`HKCU\Software\WOW6432Node\<Publisher>\<App>`, `HKCR` CLSIDs/ProgIDs pointing into `InstallLocation`, `Run`/`RunOnce`, `App Paths`, `MuiCache`, `ShellEx` handlers referencing deleted DLLs.
     - Services & Scheduled Tasks: Services whose `BinaryPathName` points into `InstallLocation`; Scheduled Tasks whose `ExecAction.Path` points into `InstallLocation`.
2. **Confidence & Risk Scoring (0–100):**
   - **Base Signals:**
     - `+95`: Recorded in Live Install Monitor manifest and still exists.
     - `+90`: Exact `InstallLocation` directory or file inside it.
     - `+85`: Service, Scheduled Task, Shortcut (`.lnk`), or Registry CLSID/AppPath whose target path points directly into `InstallLocation`.
     - `+75`: Exact `<AppName>` folder in `%AppData%` / `%LocalAppData%` / `%ProgramData%` or exact `Software\<Publisher>\<AppName>` key.
     - `+50`: Publisher-level folder (`%AppData%\<Publisher>`) or fuzzy token match.
   - **Penalties & Overrides:**
     - **Hard Override → `Protected` (Score = 0, Unselectable):** Matches Immutable System Blocklist, Authenticode Microsoft/Windows OS signed binary, or root container directory.
     - **Shared-App Penalty (`-40` → downgraded to `Review`):** Publisher folder/key is also referenced by another currently installed application.
     - **Generic Name Guard:** Tokens shorter than 4 characters or on the generic-word stop-list (`App`, `Data`, `Tools`, `Update`, `Common`, `System`, `Windows`, `Microsoft`, `Temp`, `Bin`) are never used as standalone heuristic anchors.
3. **Final 3-Tier Classification:**
   - **`Safe` (High Confidence, Score ≥ 80):** Pre-checked for cleanup; clear evidence shown.
   - **`Review` (Medium Confidence, Score 40–79):** Unchecked by default; user must explicitly opt in after reviewing the match reason.
   - **`Protected` (System / Shared, Score < 40 or Blocklisted):** Locked and uncheckable in UI; rejected server-side by `ZeroTrace.Helper`.

### 4.5 Immutable Safety Rules & Blocklists (`Safety/SafetyGuard.cs`)
Hard-coded, unit-tested, and enforced in **both** `ZeroTrace.Core` and `ZeroTrace.Helper`:
- **Never-Delete Filesystem Roots & Subtrees:**
  - `%SystemRoot%` (`C:\Windows`), `System32`, `SysWOW64`, `WinSxS`, `Boot`, `Recovery`, `EFI`, `$Recycle.Bin`, `System Volume Information`.
  - Exact container roots: `C:\`, `C:\Program Files`, `C:\Program Files (x86)`, `C:\ProgramData`, `C:\Users`, `%UserProfile%`, `%AppData%`, `%LocalAppData%`, `%ProgramFiles%\Common Files`, `%ProgramFiles%\WindowsApps`.
- **Never-Delete Registry Hives & Critical Keys:**
  - `HKLM\SYSTEM`, `HKLM\SAM`, `HKLM\SECURITY`, `HKLM\BCD00000000`, `HKLM\HARDWARE`.
  - `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`, `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion` (root), `HKLM\SOFTWARE\Classes` (root), `HKCU\Software\Microsoft\Windows` (root).
  - Exact hive/container roots (`HKLM\SOFTWARE`, `HKCU\SOFTWARE`, `HKCR`).
- **OS Signature Protection:** Any executable/DLL verified via `WinVerifyTrust` / Windows Catalog as Microsoft Windows OS component is automatically classified `Protected`.
- **Critical Process Guard (for Restart Manager / Force Unlock):** Never terminate `System`, `smss.exe`, `csrss.exe`, `wininit.exe`, `services.exe`, `lsass.exe`, `svchost.exe`, `dwm.exe`, `winlogon.exe`, `fontdrvhost.exe`.

### 4.6 Atomic Safety, Rollback & Quarantine (`Rollback/`)
Every cleanup operation creates an atomic `RollbackTransaction` (UUID):
1. **Pre-Uninstall System Restore Point (Optional, On by Default):** Invokes `SRSetRestorePointW` (`srclient.dll`) / WMI `SystemRestore.CreateRestorePoint` named `"ZeroTrace: Before uninstalling <AppName>"`.
2. **Automatic Registry Backup:** Before deleting any registry key/value, exports the full key subtree to a standard Windows `.reg` file (`%LocalAppData%\ZeroTrace\quarantine\<tx_id>\registry_backup.reg`).
3. **Soft-Delete Quarantine Staging:** Instead of permanent `File.Delete`, moves target files/folders into `%LocalAppData%\ZeroTrace\quarantine\<tx_id>\files\` (preserving original path mapping in `manifest.json`) or Windows Recycle Bin (`SHFileOperation` / `IFileOperation` `FOF_ALLOWUNDO`).
4. **One-Click Undo:** Re-imports `registry_backup.reg` (via elevated `reg.exe import` / native API) and moves quarantined files back to their original paths, verifying checksums/paths and marking the transaction `Restored`.

### 4.7 Force Uninstall & Locked File Unlocker (`Unlocker/`)
1. **Lock Detection:** Calls `RmStartSession` → `RmRegisterResources` → `RmGetList` (`rstrtmgr.dll`) to list exact locking PIDs, process names, and Windows services.
2. **Safe Unlock:** Filters out protected OS processes (Critical Process Guard). Offers the user a clear list of locking apps and performs `RmShutdown` (graceful) before falling back to `TerminateProcess` if approved.
3. **ACL Ownership Repair:** On `UnauthorizedAccessException`, enables `SeTakeOwnershipPrivilege` and updates the file/directory DACL cleanly via `SetNamedSecurityInfoW`.
4. **Boot-Time Deletion:** Any file still locked by the kernel or a protected process is queued via `MoveFileExW(path, null, MOVEFILE_DELAY_UNTIL_REBOOT)` and reported to the UI with a "Reboot Required to Finish Cleanup" banner.

---

## 5. UI / UX Design (Fluent 2, Zero Bloat)

- **Theme:** Native Windows 11 Fluent 2 aesthetic with automatic Dark/Light mode sync (plus manual toggle), crisp 1px borders, subtle surface elevation, and clear typography (`Segoe UI Variable` / `Inter`).
- **Navigation Sidebar:**
  1. **All Applications** (with quick filter pills: *All*, *Large (>500 MB)*, *Recently Installed (30d)*, *Rarely Used*, *Windows Store / UWP*, *Monitored*)
  2. **Install Monitor** (Launch & track new installer, view saved manifests)
  3. **Force Uninstaller** (Drag-and-drop or browse any stubborn folder/exe)
  4. **Quarantine & Rollback** (Browse past uninstall transactions with one-click Undo & Purge)
  5. **Settings** (Auto Restore Point toggle, Quarantine retention days, Show System Components toggle)
- **Batch Queue & Uninstall Flow:**
  - Multi-select checkboxes → floating bottom action bar (*"Uninstall 3 Selected"* / *"Silent Batch Uninstall"*).
  - Step-by-step modal: `1. Restore Point` → `2. Native Uninstaller` → `3. Deep Leftover Review (Safe / Review / Protected tabs)` → `4. Complete (with Undo & Reboot status)`.

---

## 6. Phased Implementation Roadmap (Steps 3–6)

- **Step 3 (Core Engine):** Install `.NET 8 SDK`, scaffold `ZeroTrace.sln`, implement `ZeroTrace.Core` (App Discovery, Installer Detector, Safety Guard, Leftover Scanner + Risk Scorer, Rollback/Quarantine Engine) + initial `ZeroTrace.Tests`.
- **Step 4 (Live Monitor & Unlocker):** Implement ETW Real-Time Install Monitor + Pre/Post Snapshot Differ, Restart Manager Unlocker + `MoveFileExW` Boot-Delete, Batch Uninstall Queue, and `ZeroTrace.Helper` elevated Named Pipe worker.
- **Step 5 (Production UI):** Build `ZeroTrace.UI` (React + TypeScript + Tailwind Fluent 2) and `ZeroTrace.App` (native WebView2 host) wired end-to-end to `ZeroTrace.Core` & `ZeroTrace.Helper`.
- **Step 6 (Tests & Sandbox Verification):** Expand xUnit test suite across all safety/scanner/rollback edge cases, verify build/tests pass 100%, and deliver `docs/SANDBOX_CHECKLIST.md` for Windows Sandbox / VM validation.

---

**Awaiting your approval of `docs/DESIGN_SPEC.md` to proceed to Step 3 (Core Engine implementation).**
