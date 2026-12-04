# Nulvix for Linux — Cross-Platform Product Requirements Document (PRD)

**Product:** Nulvix Uninstaller (Linux Edition)  
**Target Distributions:** Debian, Ubuntu, Linux Mint (`.deb` / `apt` / `dpkg`), Rocky Linux, RHEL, AlmaLinux, Fedora (`.rpm` / `dnf` / `yum` / `rpm`), plus universal **Flatpak**, **Snap**, and **AppImage**  
**Architecture Model:** Shared C#/.NET 8 Linux Core Engine (`Nulvix.Linux.Core`) + Native CLI (`nulvix-cli`) + Native Photino.NET Desktop GUI reusing `src/Nulvix.UI` (Phase 2)

---

## 1. Executive Summary

Windows power users rely on **Nulvix** for surgical uninstalls, residual scanning, quarantine rollback, startup management, browser extension cleanup, and file lock resolution. Linux desktop and workstation users lack an equivalent cross-distro tool that combines package removal with user-level XDG residual purging, reversible quarantine undo, systemd/autostart management, and a clean unified CLI + GUI across both **Debian-based** and **RHEL/Rocky-based** systems.

Nulvix Linux is structured inside the `resanul/Nulvix` monorepo so Windows builds (`Nulvix.sln`) and Linux builds (`Nulvix.Linux.sln`) remain completely decoupled while sharing `src/Nulvix.UI` in Phase 2.

---

## 2. Release Phasing

### Phase 1 — Linux Core Engine, CLI & Native `.deb`/`.rpm` Packaging (Current)
- **`Nulvix.Linux.Core` (`net8.0`, zero third-party dependencies):**
  - **Distro & Tooling Detection (`LinuxDistroDetector`):** Parses `/etc/os-release`, classifies `Debian` (`debian`, `ubuntu`, `linuxmint`, `pop`) vs `Rhel` (`rocky`, `rhel`, `almalinux`, `fedora`, `centos`), and probes `PATH` for `apt-get`, `dpkg-query`, `dnf`, `yum`, `rpm`, `flatpak`, `snap`, `pkexec`, `sudo`, `systemctl`, `lsof`, `fuser`.
  - **Unified Package Enumerator (`LinuxPackageEnumerator`):**
    - `dpkg-query` (Debian/Ubuntu/Mint `.deb` packages)
    - `rpm -qa` (Rocky/RHEL/AlmaLinux/Fedora `.rpm` packages)
    - `flatpak list --app` (sandboxed Flatpak applications)
    - `snap list` (Snap packages)
    - `AppImage` discovery across `~/Applications`, `~/.local/bin`, and `/opt`
  - **Safe Uninstall Engine (`LinuxUninstallEngine`):**
    - Strict regex package identifier validation rejecting shell metacharacters and path traversal
    - `ArgumentList`-based execution (never `sh -c`) supporting `--dry-run` previews
    - `apt-get purge -y --auto-remove`, `dnf remove -y` (or `yum remove -y`), `flatpak uninstall -y --delete-data`, `snap remove --purge`, and AppImage + `.desktop` quarantine
  - **Protected Residual Scanner (`LinuxResidualScanner`):**
    - Scans XDG user paths (`~/.config`, `~/.local/share`, `~/.cache`, `~/.local/state`, `~/.var/app`, `~/snap`, `~/.local/share/applications`) and read-only system locations (`/etc`, `/var/lib`, `/var/log`, `/opt`)
    - Enforces a strict `IsProtectedPath` allow/deny guard blocking `/`, `/etc`, `/usr`, `$HOME`, `~/.ssh`, `~/.gnupg`, `~/.config`, and Nulvix's own quarantine store
  - **Reversible Quarantine Store (`LinuxQuarantineService`):**
    - Stores deleted leftovers under `~/.local/share/nulvix/quarantine/<batch-id>/` with `manifest.json` SHA-256 digests and one-command restore (`--quarantine-restore`), including cross-filesystem copy+delete fallback
  - **Startup & Browser Extensions & `/proc` Unlocker:**
    - `LinuxStartupManager` (`~/.config/autostart/*.desktop`, `systemctl --user`, `systemctl`)
    - `LinuxBrowserExtensionScanner` (Chrome, Chromium, Brave, Edge + Firefox `extensions.json`)
    - `LinuxForceUnlocker` (managed `/proc/<pid>/fd` symlink inspection)
  - **`Nulvix.Linux.Cli` (`nulvix-cli`):** Full scriptable CLI with `--json` / CSV exports and `--dry-run`.
  - **Automated Packaging & Ubuntu CI (`linux-ci.yml`):** Produces `.deb`, `.rpm`, and `.tar.gz`, verifies `dotnet test Nulvix.Linux.sln`, installs the `.deb` on Ubuntu runner, runs live CLI smoke tests, and verifies `.rpm` payload via `rpm -qpl`.

### Phase 2 — Native Linux Desktop GUI (`Photino.NET` + `Nulvix.UI` + Polkit)
- Wrap `src/Nulvix.UI` (React/Vite bundle) inside a lightweight **Photino.NET** (`WebKitGTK`) Linux host (`Nulvix.Linux.App`) implementing the same IPC bridge (`window.chrome.webview` / `window.external` adapter).
- Integrate **Polkit (`pkexec`)** policy (`com.nulvix.uninstaller.policy`) for native graphical root elevation prompts on GNOME, KDE, Cinnamon, and XFCE without storing credentials.
- Publish Linux `.deb` and `.rpm` assets alongside Windows builds on GitHub Releases, `https://129-154-254-138.sslip.io/`, `README.md`, and `https://nulvix.vercel.app`.

---

## 3. Non-Negotiable Safety Rules
1. Never construct shell strings (`sh -c`); always invoke package managers using `ProcessStartInfo.ArgumentList`.
2. Never delete or move any path failing `LinuxResidualScanner.IsProtectedPath`.
3. Never modify Windows projects (`Nulvix.sln`, `src/Nulvix.Core`, `src/Nulvix.App`, `src/Nulvix.Helper`, `tests/Nulvix.Tests`) during Linux Phase 1.
