# Changelog

All notable releases and improvements to **Nulvix Uninstaller** are documented below.

## v1.3.5
### What's New
- **Official Microsoft Store Release (`9N4D899Q816C`):** Now officially published and Microsoft-signed on the **Microsoft Store** (`https://apps.microsoft.com/detail/9N4D899Q816C`), featuring Policy 10.2.2 Store-managed updates (`kernel32` `GetCurrentPackageFullName` detection) and `asInvoker` Desktop Bridge launch compatibility alongside zero-SmartScreen installation.
- **Synchronized Release & MSIX Build Guards:** Unified `v1.3.5` version metadata across `Nulvix.App`, `Nulvix.Core`, `Nulvix.Helper`, Setup EXE, Portable ZIP, Microsoft Store MSIX, and automated MSIX manifest/version verification guards in `build-msix.ps1`.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.3.4...v1.3.5

## v1.3.4
### What's New
- **Full-Width Layout Consistency:** Removed narrow container width caps (`max-w-2xl` / `max-w-4xl`) on **Settings**, **Install Monitor**, **Force & Unlocker**, and **Quarantine & Undo** so every view fills the desktop window cleanly with zero unused right-hand margin.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.3.3...v1.3.4

## v1.3.3
### What's New
- **Browser Extensions Table Polish:** Added draggable column resize bars (`|`), persistent column widths, and an `Auto-Fit Columns` reset button matching the Programs table layout 1:1.
- **Zero Right-Edge Clipping:** Consolidated `Browser & Profile` cleanly into a two-line cell so the right-hand `Uninstall` action button always renders in full across default and resized windows.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.3.2...v1.3.3

## v1.3.2
### What's New
- **Hunter Mode Desktop Shortcut Resolution (`.lnk` / `.url`):** Dropping the Hunter Mode crosshair directly onto a Desktop shortcut icon now resolves its target executable, SHA-256 checksum, publisher, and matching installed app cleanly instead of capturing `explorer.exe`.
- **Hunter Mode System Directory Safeguard:** Fixed false app matches (such as `explorer.exe` via `C:\Windows`) by guarding OS shell processes and generic system directories (`C:\Windows`, `Program Files`) in `HunterTargetResolver`.
- **Cleaner Shortcut Modal:** When capturing a non-running Desktop shortcut target, the modal shows `Desktop Shortcut Target` and omits the inapplicable Terminate Process action.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.3.1...v1.3.2

## v1.3.1
### What's New
- **System Hygiene View Polish:** Fixed duplicate view mount when navigating directly to the **System Hygiene** tab so scan results render in a single clean panel.
- Includes all **v1.3.0** security & hygiene features (Authenticode Trust Shield + 1-Click App VirusTotal Check, Optional Right-Click Shell Integration, Safe System Hygiene Cleaner).

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.3.0...v1.3.1

## v1.3.0
### What's New
- **Authenticode Digital Signature & 1-Click VirusTotal App Trust:** Added an embedded Trust shield inspector button on every Desktop Program row to inspect Authenticode certificate subject, missing binary status, and live SHA-256 checksum with 1-click VirusTotal lookup.
- **Optional Windows Explorer Right-Click Integration:** Added a zero-UAC per-user (`HKCU\Software\Classes`) toggle in **Settings** to add `"Uninstall with Nulvix"` and `"Unlock & Delete with Nulvix"` directly onto `.exe`, `.lnk`, and folder right-click menus (`--shell-uninstall`, `--shell-unlock`).
- **Safe System Hygiene Cleaner:** Added a conservative, zero-registry **System Hygiene** tab to safely clean stale `%TEMP%` files (>7 days), empty leftover AppData folders, and broken `.lnk` shortcuts backed by Quarantine Vault 1-click Undo.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.2.0...v1.3.0

## v1.2.0
### What's New
- **Unified Steam, Epic Games, Scoop, Chocolatey & Portable App Detection:** Discovers Steam `libraryfolders.vdf` / `appmanifest_*.acf` games, Epic Games `.item` installs, Scoop & Chocolatey packages, and standalone Portable apps right inside Installed Programs with a new **Games & CLI** quick filter pill.
- **Windows 11 Safe Debloat Presets:** Added the **Win11 Debloat** tab with 14 curated, conservative presets (`Safe Bloatware`, `OEM Trialware`, `Optional Microsoft`) featuring safety notes, System Restore Point & Quarantine Undo protection, and strict OS guards protecting Store, WebView2, and Windows Security.
- **App List Export (JSON / CSV / Winget) & Headless CLI Mode (`Nulvix.exe`):** Export installed inventory directly from the Programs toolbar (`Export JSON` / `Export CSV`) or automate headlessly from scripts via `Nulvix.exe --list --json`, `--export <path> --format json|csv|winget`, `--scan-orphans --json`, and `--uninstall "<pattern>" --silent --clean-safe`.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.1.1...v1.2.0

## v1.1.1
### What's New
- **In-App Binary SHA-256 & 1-Click VirusTotal Verification:** The Settings → **Cryptographic Signature Fingerprint** card now computes the live SHA-256 digest of the running `Nulvix.exe` executable and adds **Verify on VirusTotal** and **Copy Binary SHA-256** actions for instant self-verification.
- **Website & Release Checksum Verification:** Added official SHA-256 checksums, 1-click VirusTotal links, and an interactive SHA-256 lookup tool on `https://nulvix.vercel.app/#virustotal-verify` and `/security`, plus automated SHA-256 + VirusTotal checksum tables in GitHub Releases.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.1.0...v1.1.1

## v1.1.0
### What's New
- **Startup, Scheduled Tasks & Explorer Context Menu Manager:** Manage `HKCU/HKLM Run` startup entries, Startup folder shortcuts, third-party Windows Scheduled Tasks, and File Explorer right-click menu items with `Missing File` and `Protected` OS safeguards.
- **Orphaned Leftovers & Ghost App Scanner:** Detect broken Uninstall registry entries and stale AppData/ProgramData folders from previously removed software, with every cleanup backed up to Quarantine Vault for 1-click Undo.
- **Win32 Hunter Mode (Drag-to-Inspect):** Launch a floating desktop crosshair widget, drop it onto any open window to inspect process/path/SHA-256 + 1-click VirusTotal, and directly Uninstall, Force Unlock, Open Location, or Terminate non-critical processes.
- **Automated Release Notes & Rate-Limit Fallback:** GitHub Releases now ship full structured release notes automatically, and the in-app updater parses HTML release notes even when GitHub REST API is rate-limited.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.0.7...v1.1.0

## v1.0.7
### What's New
- **Live Updater Download Progress Bar:** Added real-time download streaming progress (`0%–100%`, `MB / Total MB` downloaded counter, and phase labels: Connecting, Downloading, Verifying, Launching) inside the in-app Update dialog via WebView2 events.
- **Update Modal Layout Fix:** Fixed the outer `<dialog>` width alignment so no dark container margin extends past the modal card.
- **Automated Release Notes Pipeline:** Added structured release notes extraction in CI and HTML release-notes parsing in fallback update checks when the GitHub API is rate-limited.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.0.6...v1.0.7

## v1.0.6
### What's New
- **Adaptive Light & Dark Theme Contrast:** Replaced static dark-only neutral/accent classes with semantic `light-dark()` CSS tokens (`--bg-code`, `--info-text`, `--success-text`, `--warning-text`, `--danger-text`) across Settings, Integrity verification card, Browser Extensions badges, and Modals.
- **Sidebar Readability:** Widened navigation sidebar (`w-64`) so **Browser Extensions** renders in full without truncation.
- **15 Pre-Rendered Guides & Comparisons:** Expanded the Nulvix site (`https://nulvix.vercel.app`) with Security Architecture, Changelog, Geek/BCUninstaller/HiBit comparisons, and stubborn app removal guides.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.0.5...v1.0.6

## v1.0.5
### What's New
- **One-Click Windows Setup Installer:** Added native Inno Setup EXE (`Nulvix-Setup-v1.0.5.exe`) with clean Start Menu/Desktop shortcuts and `Program Files` installation alongside portable `Nulvix-win-x64.zip`.
- **Native Windows Multi-Layer Icon:** Regenerated standards-compliant `.ico` resources (`16px`–`256px`, 32-bit BGRA).
- **Strong-Name Signing & Anti-Tamper:** Enabled RSA Strong-Name signing (`Nulvix.snk`), Obfuscar IL hardening, and startup `IntegrityGuard` SHA-256 verification.

**Full Changelog:** https://github.com/resanul/Nulvix/compare/v1.0.4...v1.0.5
