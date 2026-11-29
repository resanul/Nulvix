# ZeroTrace Uninstaller — VM / Windows Sandbox Verification Checklist

Run these manual validation tests inside a clean **Windows Sandbox (`.wsb`)** or disposable **Hyper-V / VMware Windows 10/11 VM** (with a snapshot taken beforehand) before shipping a release build.

---

## 0. Sandbox Setup
1. Build release binaries:
   - `cd src\ZeroTrace.UI && npm run build`
   - `dotnet publish src\ZeroTrace.App\ZeroTrace.App.csproj -c Release -r win-x64 --self-contained false`
   - `dotnet publish src\ZeroTrace.Helper\ZeroTrace.Helper.csproj -c Release -r win-x64 --self-contained false`
2. Ensure `ZeroTrace.Helper.exe` and the `ui\` directory sit alongside `ZeroTrace.App.exe`.
3. Install Microsoft Edge WebView2 Runtime if testing on a stripped LTSC/Server image (pre-installed on standard Windows 10/11).

---

## 1. Least-Privilege Launch & Discovery
- [ ] Launch `ZeroTrace.App.exe` as a **standard (non-admin) user**.
- [ ] Verify **no UAC prompt** appears on startup.
- [ ] Verify **Applications** list populates with Win32 (64-bit & 32-bit), MSI, UWP/MSIX, and Winget-matched applications.
- [ ] Verify search, sorting (`Name`, `Publisher`, `Size`, `Installed`), and quick filters (*Large*, *Recent*, *Store / UWP*, *Monitored*) update instantaneously.
- [ ] Toggle **Settings → Appearance** (*System Default*, *Light*, *Dark*) and confirm colors and native `<dialog>` contrast adapt cleanly.

---

## 2. Live Install Monitor (ETW + Snapshot Diff)
- [ ] Open **Install Monitor**, browse to a test installer (e.g., 7-Zip `.msi` or Notepad++ `.exe` NSIS installer).
- [ ] Click **Launch & Monitor Installer** and approve the single UAC prompt for `ZeroTrace.Helper.exe`.
- [ ] Complete the third-party installation normally.
- [ ] Confirm the new manifest appears under **Saved Install Manifests** with recorded files, directories, and registry keys (and zero `%TEMP%` installer junk).
- [ ] Return to **Applications**, click **Refresh**, and verify the newly installed app shows the **`MONITORED`** badge.

---

## 3. Standard Uninstall, Leftover Scoring & Quarantine Rollback
- [ ] Select the monitored test app and click **Uninstall**.
- [ ] Verify native `<dialog>` opens, runs the scan, and groups leftovers into **Safe**, **Review**, and **Protected** tiers.
- [ ] Confirm **Protected** items cannot be checked and **Safe** items include `Monitor Manifest` badges where applicable.
- [ ] Enable **System Restore Point** (if System Protection is enabled on `C:\` in the VM) and click **Uninstall & Clean**.
- [ ] Verify the app disappears from **Applications** and its install directory / `HKLM\SOFTWARE\...` key are removed.
- [ ] Open **Quarantine & Undo** and confirm a transaction entry exists with `registry_backup.reg` and quarantined files.
- [ ] Click **Undo / Restore** on that transaction, approve UAC, and verify files and registry keys are restored to their original paths.

---

## 4. Batch Silent Uninstall Queue
- [ ] Install 2 test apps of different installer types (e.g., one **MSI** + one **Inno Setup** or **NSIS**).
- [ ] Select both checkboxes in **Applications** and click **Uninstall Selected (2)** in the bottom action bar.
- [ ] Verify both uninstall unattended (no interactive wizard popups) and safe leftovers are cleaned automatically.

---

## 5. Force Uninstall, Restart Manager & Boot-Time Deletion
- [ ] Create a test folder `C:\Program Files\LockTest` containing a running background `.exe` or loaded `.dll` (e.g., a PowerShell process holding an open file handle to `C:\Program Files\LockTest\lock.dat`).
- [ ] Open **Force & Unlocker**, select `C:\Program Files\LockTest`, and click **Inspect Locking Processes**.
- [ ] Verify Restart Manager lists the locking process PID & name, and flags critical OS processes (`explorer.exe` / `svchost.exe` if tested) as **Critical OS Process (Protected)**.
- [ ] Click **Unlock & Delete** and verify the non-critical locking process is closed and the file is deleted.
- [ ] For a kernel/system-locked test file, verify `MoveFileExW` queues deletion into `HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\PendingFileRenameOperations` and the file is gone after a VM reboot.

---

## 6. Clean-Room & Safety Invariants
- [ ] Attempt to pass `C:\Windows\System32` or `HKLM\SYSTEM` to **Force & Unlocker**.
- [ ] Verify `SafetyGuard` blocks the request both in UI/Core and server-side in `ZeroTrace.Helper.exe`.
- [ ] Confirm Task Manager / Services (`services.msc`) / Task Scheduler show **zero** lingering `ZeroTrace` background services, kernel drivers, or promotional scheduled tasks after closing `ZeroTrace.App.exe`.
