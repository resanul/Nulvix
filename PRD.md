# ZeroTrace Uninstaller - Product Requirements Document (PRD)

## 1. Overview & Goals
ZeroTrace Uninstaller is an open-source, production-grade Windows 10/11 application removal, residual cleaner, and installation monitor designed as a free, privacy-first alternative to commercial tools like Revo and IObit Uninstaller.

## 2. Core Features & Requirements
- [x] **REQ-1:** Full App Discovery (Win32 Registry 32/64-bit, MSI, UWP/MSIX, Winget package manager enrichment).
- [x] **REQ-2:** Deep Residual Leftover Scanner (AppData, LocalAppData, ProgramData, Registry HKCU/HKLM, Services, Scheduled Tasks).
- [x] **REQ-3:** 3-Tier SafetyGuard (Safe, Review, Protected) preventing system corruption.
- [x] **REQ-4:** Quarantine & 1-Click Rollback Vault with transaction journaling and VSS System Restore points.
- [x] **REQ-5:** Restart Manager Process Unlocker & Unlock-and-Delete with boot-time deletion fallback.
- [x] **REQ-6:** Multi-browser extension cleaner (Chrome, Edge, Brave, Firefox across profiles).
- [x] **REQ-7:** Modern OLED Dark Desktop Shell (.NET 8 + WebView2 + React 19 + Tailwind CSS).
- [x] **REQ-8:** One-Click Windows Setup Installer (.exe) with Inno Setup, Start Menu / Desktop shortcuts, and registered Windows uninstaller (`unins000.exe`).
- [x] **REQ-9:** In-Process Direct Execution & Graceful Fallback eliminating IPC pipe timeouts on external client devices.
- [x] **REQ-10:** Seamless Setup Finish Launch (`shellexec` & `PrivilegesRequired=admin`) eliminating Win32 CreateProcess Error 740 elevation failure.
- [x] **REQ-11:** Centered Uninstall & Batch Confirmation Popups. Single program selection routes to the full `UninstallDialog`; multi-program selections route to the dedicated `BatchUninstallDialog`. All modal dialogs are forced to the viewport center (`position: fixed; inset: 0; margin: auto;`) with smooth drag support.
- [x] **REQ-12:** Creator Signature, Immutable Binary Attribution & Anti-Tamper Security Guard. Embedded PE metadata (Company: Mir Resanul Karim, Copyright: Copyright © 2026 Mir Resanul Karim), Inno Setup binary publisher info, UI Creator & Cryptographic Integrity Card in Settings, sidebar attribution, and runtime SHA-256 assembly integrity validation in `ZeroTrace.Core.Security.IntegrityGuard`.
- [x] **REQ-13:** Embedded UI Assets, Strict Anti-Tamper Blocking, Strong-Name Signing & IL Obfuscation.
  - UI assets (`src/ZeroTrace.UI/dist`) compiled as `<EmbeddedResource>` inside `ZeroTrace.dll` and served via `CoreWebView2.WebResourceRequested` (no plain `ui/` files on disk).
  - Persistent 2048-bit RSA Strong-Name signing (`ZeroTrace.snk`, PublicKeyToken `e8f92328119eb4c6`) enforced across all assemblies.
  - Strict startup tamper blocking (`IntegrityGuard.EnforceApplicationIntegrity`) in `ZeroTrace.App` and `ZeroTrace.Helper` halting execution if metadata, Strong-Name key, or embedded UI creator attribution is altered.
  - Automated `Obfuscar` IL obfuscation + string hiding + Strong-Name re-signing integrated into `.config/dotnet-tools.json`, `obfuscar.xml`, and `.github/workflows/release.yml` (40/40 tests passing).
- [x] **REQ-14:** Built-In Auto-Updater (`AppUpdateService` + Centered `UpdateModal` + Manual Update Buttons). Checks GitHub Releases on startup with rate-limit web fallback, pops up centered modal when newer release exists, includes manual "Update / Check for Updates" buttons in Sidebar and Settings, verifies HTTPS trusted origin + PE header, downloads Setup EXE, and launches upgrade installer cleanly (56/56 tests passing).

## 3. Technical Architecture & Constraints
- Platform: Windows 10 (1903+) & Windows 11 (x64)
- Runtime: Self-contained .NET 8 (no Node.js/npm/.NET required on client machines)
- Shell: WinForms hosting Microsoft.Web.WebView2
- Frontend: React 19, TypeScript 5.7, Tailwind CSS v4
- Packaging: Inno Setup 6.7 (LZMA2/ultra64 solid compression, ~55 MB setup executable)

## 4. Acceptance Criteria
- [x] 36/36 Unit Tests passing in `tests/ZeroTrace.Tests`.
- [x] 93/96 Automated Puppeteer/Chrome E2E and SEO tests passing.
- [x] Inno Setup script executes `ShellExecuteEx` (`shellexec`) on completion without Error 740.
- [x] GitHub Actions release workflow builds both standalone setup `.exe` and portable `.zip`.
