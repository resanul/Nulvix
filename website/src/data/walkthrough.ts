export type WalkthroughIconId =
  | 'programs'
  | 'windows-apps'
  | 'browser-extensions'
  | 'residual-cleaner'
  | 'install-monitor'
  | 'quarantine-undo'
  | 'force-unlocker'
  | 'startup-tasks'
  | 'orphaned-traces'
  | 'hunter-mode'
  | 'auto-updater'
  | 'settings-virustotal'
  | 'win11-debloat'
  | 'system-hygiene'
  | 'linux-edition';

export interface WalkthroughHotspot {
  id: string;
  label: string;
  controlName: string;
  description: string;
  xPercent: number;
  yPercent: number;
  tone: 'cyan' | 'emerald' | 'amber';
}

export interface WalkthroughStep {
  id: string;
  stepNumber: number;
  title: string;
  shortTitle: string;
  badge: string;
  iconId: WalkthroughIconId;
  image: string;
  webp: string;
  alt: string;
  desc: string;
  workflowSummary: string;
  hotspots: readonly WalkthroughHotspot[];
}

export const WALKTHROUGH_STEPS: readonly WalkthroughStep[] = [
  {
    id: 'programs',
    stepNumber: 1,
    title: '1. Desktop Programs',
    shortTitle: 'Programs',
    badge: 'Win32 & MSI',
    iconId: 'programs',
    image: '/images/01-programs.png',
    webp: '/images/01-programs.webp',
    alt: 'Nulvix Desktop Programs view showing Win32, MSI, InnoSetup, NSIS, and Monitored software list',
    desc: 'Instant discovery of 32-bit & 64-bit software across ARP registry hives, MSI databases, and Winget packages with sortable, auto-fit columns.',
    workflowSummary:
      'Filter by Large (>500 MB), Recent, Rarely Used, or Monitored apps, then trigger uninstall + deep residual scan.',
    hotspots: [
      {
        id: 'programs-filters',
        label: 'Smart Quick Filters',
        controlName: 'Filter Pills (Large / Recent / Monitored)',
        description:
          'Slice installed software instantly by disk footprint (>500 MB), install age, rarely used apps, or packages tracked with Live Install Monitor manifests.',
        xPercent: 78,
        yPercent: 13,
        tone: 'cyan',
      },
      {
        id: 'programs-framework',
        label: 'Installer Framework Detection',
        controlName: 'MONITORED Badge & MSI/InnoSetup/NSIS Tags',
        description:
          'Automatically identifies MSI, InnoSetup, NSIS, and Winget frameworks so Nulvix invokes the cleanest native uninstall path first.',
        xPercent: 68,
        yPercent: 25,
        tone: 'emerald',
      },
      {
        id: 'programs-uninstall',
        label: 'Uninstall + Deep Scan Trigger',
        controlName: 'Row Uninstall Action',
        description:
          'Starts guided removal: optional System Restore Point, native vendor uninstaller, and preview-first 3-tier SafetyGuard residual cleanup.',
        xPercent: 93,
        yPercent: 25,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'windows-apps',
    stepNumber: 2,
    title: '2. Windows Apps',
    shortTitle: 'Windows Apps',
    badge: 'Store & UWP',
    iconId: 'windows-apps',
    image: '/images/02-windows-apps.png',
    webp: '/images/02-windows-apps.webp',
    alt: 'Nulvix Windows Apps view separating Microsoft Store, UWP, and MSIX packages from Win32 software',
    desc: 'Dedicated partition for Microsoft Store, UWP, and MSIX applications. Separates user Store packages from protected Windows system components.',
    workflowSummary:
      'Inspect Store / UWP package sizes cleanly without risking core Windows shell dependencies.',
    hotspots: [
      {
        id: 'uwp-sidebar',
        label: 'Win32 / UWP Separation',
        controlName: 'Dedicated Windows Apps View',
        description:
          'Queries Windows PackageManager directly so modern Appx/MSIX packages never clutter the classic Win32 Desktop Programs list.',
        xPercent: 12,
        yPercent: 18,
        tone: 'cyan',
      },
      {
        id: 'uwp-filters',
        label: 'System Component Guard',
        controlName: 'Store Apps vs System Components Filter',
        description:
          'Separates removable Microsoft Store apps from critical OS system frameworks so accidental shell breakage is avoided.',
        xPercent: 78,
        yPercent: 13,
        tone: 'emerald',
      },
      {
        id: 'uwp-toolbar',
        label: 'Auto-Fit Table Controls',
        controlName: 'Auto-Fit Columns & Refresh',
        description:
          'Resizes columns dynamically to fit long publisher and MSIX version strings with a single click.',
        xPercent: 88,
        yPercent: 7,
        tone: 'cyan',
      },
    ],
  },
  {
    id: 'browser-extensions',
    stepNumber: 3,
    title: '3. Browser Extensions',
    shortTitle: 'Extensions',
    badge: 'Multi-Browser',
    iconId: 'browser-extensions',
    image: '/images/03-browser-extensions.png',
    webp: '/images/03-browser-extensions.webp',
    alt: 'Nulvix Browser Extensions manager listing Chrome, Edge, Brave, and Firefox extensions with profile and size details',
    desc: 'Audit and remove extensions across Google Chrome, Microsoft Edge, Brave, and Mozilla Firefox—covering every local browser profile.',
    workflowSummary:
      'Spot hidden or space-heavy add-ons across browser profiles and quarantine them safely in one batch.',
    hotspots: [
      {
        id: 'ext-browsers',
        label: '4-Browser Filter Strip',
        controlName: 'Chrome / Edge / Brave / Firefox Tabs',
        description:
          'Filter extensions by Chromium or Gecko engine, inspecting counts per browser right from the top filter strip.',
        xPercent: 75,
        yPercent: 13,
        tone: 'cyan',
      },
      {
        id: 'ext-profile-id',
        label: 'Profile & Extension ID Audit',
        controlName: 'Extension ID & Profile Source Columns',
        description:
          'Displays exact manifest IDs and profile names (Default, default-release) to catch adware or hijacked profile extensions.',
        xPercent: 64,
        yPercent: 25,
        tone: 'emerald',
      },
      {
        id: 'ext-size-remove',
        label: 'Disk Footprint & Safe Removal',
        controlName: 'Size Column & Quarantine Backup',
        description:
          'Calculates real disk usage per extension and backs up deleted extension directories to Quarantine for 1-click Undo.',
        xPercent: 84,
        yPercent: 25,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'residual-cleaner',
    stepNumber: 4,
    title: '4. Residual Scanner',
    shortTitle: 'SafetyGuard',
    badge: 'SafetyGuard',
    iconId: 'residual-cleaner',
    image: '/images/04-residual-cleanup-modal.png',
    webp: '/images/04-residual-cleanup-modal.webp',
    alt: 'Nulvix 3-tier SafetyGuard residual cleanup preview modal showing Safe, Review, and Protected classifications',
    desc: 'Preview-first leftover scanner across AppData, ProgramData, Program Files, and Registry hives with 3-tier SafetyGuard risk scoring.',
    workflowSummary:
      'Inspect every leftover item before deletion: Safe items are pre-checked, Review items need confirmation, and Protected OS paths stay locked.',
    hotspots: [
      {
        id: 'guard-tiers',
        label: '3-Tier SafetyGuard Filter',
        controlName: 'Safe (2) / Review (1) / Protected (1)',
        description:
          'Grades each leftover by confidence and path risk: Safe (high confidence), Review (shared publisher folders), and Protected (OS-signed System32 locks).',
        xPercent: 18,
        yPercent: 14,
        tone: 'cyan',
      },
      {
        id: 'guard-restore',
        label: 'Native Uninstaller & Restore Point',
        controlName: 'Pre-Cleanup Safety Toggles',
        description:
          'Runs the native vendor uninstaller first and optionally creates a Windows System Restore Point before touching any leftover files.',
        xPercent: 14,
        yPercent: 18,
        tone: 'emerald',
      },
      {
        id: 'guard-confirm',
        label: 'Preview-First Quarantine Commit',
        controlName: 'Uninstall & Clean Action',
        description:
          'Nothing is deleted blindly—only checked items are moved into the isolated Quarantine Vault with 1-click Undo.',
        xPercent: 51,
        yPercent: 72,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'install-monitor',
    stepNumber: 5,
    title: '5. Install Monitor',
    shortTitle: 'ETW Monitor',
    badge: 'Kernel ETW',
    iconId: 'install-monitor',
    image: '/images/05-install-monitor.png',
    webp: '/images/05-install-monitor.webp',
    alt: 'Nulvix Live Install Monitor using driverless ETW tracing and saved install manifests',
    desc: 'Driverless kernel tracing via Event Tracing for Windows (ETW) plus snapshot diffing records files, registry keys, services, and tasks.',
    workflowSummary:
      'Pick any .exe or .msi installer to capture a deterministic install manifest with no third-party kernel drivers.',
    hotspots: [
      {
        id: 'etw-picker',
        label: 'Installer Target Selector',
        controlName: 'Installer Executable (.exe / .msi) + Browse',
        description:
          'Select any setup executable or MSI installer; Nulvix wraps launch in a live ETW session without modifying system drivers.',
        xPercent: 56,
        yPercent: 19,
        tone: 'cyan',
      },
      {
        id: 'etw-launch',
        label: 'Driverless ETW Session',
        controlName: 'Launch & Monitor Installer',
        description:
          'Combines native Windows ETW kernel events with pre/post snapshot diffing to capture every created directory and registry value.',
        xPercent: 30,
        yPercent: 35,
        tone: 'emerald',
      },
      {
        id: 'etw-manifest',
        label: 'Saved Install Manifests',
        controlName: 'Deterministic Manifest Store',
        description:
          'Persists exact file, folder, and registry counts (e.g. manifest-01) so later uninstallation achieves surgical 100% removal.',
        xPercent: 30,
        yPercent: 51,
        tone: 'cyan',
      },
    ],
  },
  {
    id: 'quarantine-undo',
    stepNumber: 6,
    title: '6. Quarantine & Undo',
    shortTitle: 'Quarantine',
    badge: '1-Click Rollback',
    iconId: 'quarantine-undo',
    image: '/images/06-quarantine-undo.png',
    webp: '/images/06-quarantine-undo.webp',
    alt: 'Nulvix Quarantine and Rollback History showing transaction records with Undo / Restore and Purge buttons',
    desc: 'Every removed file, extension folder, and registry key is backed up in an isolated transaction vault before deletion for 1-click recovery.',
    workflowSummary:
      'Verify transaction IDs and restore deleted files and registry entries in one click, or purge when space is no longer needed.',
    hotspots: [
      {
        id: 'quarantine-tx',
        label: 'Transaction Audit Log',
        controlName: 'Transaction Record (tx-20261128-001)',
        description:
          'Groups all files and registry entries from each cleanup run into an atomic transaction with item count, status, and timestamp.',
        xPercent: 28,
        yPercent: 16,
        tone: 'cyan',
      },
      {
        id: 'quarantine-undo',
        label: '1-Click Atomic Rollback',
        controlName: 'Undo / Restore Button',
        description:
          'Restores quarantined files to original disk paths and re-imports backed-up registry keys with a single click.',
        xPercent: 80,
        yPercent: 16,
        tone: 'emerald',
      },
      {
        id: 'quarantine-purge',
        label: 'Permanent Vault Purge',
        controlName: 'Purge Action',
        description:
          'Permanently clears verified old quarantine transactions once you confirm the system runs cleanly after removal.',
        xPercent: 87,
        yPercent: 16,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'force-unlocker',
    stepNumber: 7,
    title: '7. Force Unlocker',
    shortTitle: 'Force Unlocker',
    badge: 'Restart Manager',
    iconId: 'force-unlocker',
    image: '/images/07-force-unlocker.png',
    webp: '/images/07-force-unlocker.webp',
    alt: 'Nulvix Force Uninstaller and Lock Hunter with Inspect Locking Processes, Unlock & Delete, and Force Uninstall Target buttons',
    desc: 'Integrates Windows Restart Manager (rstrtmgr.dll) to detect and close locking processes or schedule boot-time deletion via MoveFileExW.',
    workflowSummary:
      'Point at any stubborn folder or locked DLL to inspect holding processes, release locks safely, or queue boot-time removal.',
    hotspots: [
      {
        id: 'force-inspect',
        label: 'Restart Manager Lock Scanner',
        controlName: 'Inspect Locking Processes (rstrtmgr.dll)',
        description:
          'Queries the native Windows Restart Manager API to identify exact executables and services holding open handles on target files.',
        xPercent: 29,
        yPercent: 25,
        tone: 'cyan',
      },
      {
        id: 'force-unlock',
        label: 'Unlock & Delete Handles',
        controlName: 'Unlock & Delete Action',
        description:
          'Gracefully releases process locks via Nulvix.Helper.exe (SID-restricted Named Pipe IPC) and removes stubborn artifacts.',
        xPercent: 42,
        yPercent: 25,
        tone: 'emerald',
      },
      {
        id: 'force-boot',
        label: 'Boot-Time MoveFileExW Queue',
        controlName: 'Force Uninstall Target',
        description:
          'Schedules kernel-locked files for clean deletion on the next Windows reboot via MoveFileExW (MOVEFILE_DELAY_UNTIL_REBOOT).',
        xPercent: 54,
        yPercent: 25,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'startup-tasks',
    stepNumber: 8,
    title: '8. Startup & Tasks',
    shortTitle: 'Startup & Tasks',
    badge: 'System Hygiene',
    iconId: 'startup-tasks',
    image: '/images/08-startup-tasks-context.png',
    webp: '/images/08-startup-tasks-context.webp',
    alt: 'Nulvix v1.1.1 Startup Apps, Scheduled Tasks, and Explorer Context Menu Manager screen',
    desc: 'Audit HKCU/HKLM Run startup items, Startup folder shortcuts, third-party Scheduled Tasks, and File Explorer context-menu clutter with OS safety guards.',
    workflowSummary:
      'Disable auto-start bloat non-destructively via Windows StartupApproved\\Run or LegacyDisable while locking core OS tasks.',
    hotspots: [
      {
        id: 'startup-tabs',
        label: '3-in-1 Hygiene Switcher',
        controlName: 'Startup Apps / Scheduled Tasks / Context Menu Tabs',
        description:
          'Switch cleanly between Registry Run keys, Task Scheduler third-party updaters, and Explorer right-click shell handlers.',
        xPercent: 38,
        yPercent: 18,
        tone: 'cyan',
      },
      {
        id: 'startup-toggle',
        label: 'Non-Destructive Disable & Delete',
        controlName: 'Enable / Disable & Remove Controls',
        description:
          'Uses native StartupApproved\\Run and LegacyDisable so entries stay recoverable while Missing File items are flagged automatically.',
        xPercent: 86,
        yPercent: 34,
        tone: 'emerald',
      },
      {
        id: 'startup-guard',
        label: 'OS Protection Boundary',
        controlName: 'Protected Microsoft Task Safeguard',
        description:
          'Prevents accidental tampering with critical \\Microsoft\\Windows\\* scheduled tasks and built-in system shell verbs.',
        xPercent: 64,
        yPercent: 34,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'orphaned-traces',
    stepNumber: 9,
    title: '9. Orphaned Traces',
    shortTitle: 'Orphaned Traces',
    badge: 'Ghost Cleaner',
    iconId: 'orphaned-traces',
    image: '/images/09-orphaned-traces.png',
    webp: '/images/09-orphaned-traces.webp',
    alt: 'Nulvix v1.1.1 Orphaned Leftovers and Ghost App Scanner showing broken registry entries and stale folders',
    desc: 'Find broken Uninstall registry keys and stale AppData/ProgramData folders left behind before Nulvix was installed — always reversible via Quarantine Vault.',
    workflowSummary:
      'Scan offline leftovers into Safe vs Review confidence tiers and clean selected remnants with 1-click Quarantine rollback.',
    hotspots: [
      {
        id: 'orphan-scan',
        label: 'System-Wide Ghost Audit',
        controlName: 'Scan System for Orphaned Traces',
        description:
          'Cross-references HKLM/HKCU Uninstall hives against on-disk folders and excludes OS, GPU, browser, and runtime directories.',
        xPercent: 84,
        yPercent: 13,
        tone: 'cyan',
      },
      {
        id: 'orphan-tier',
        label: 'Confidence Tier Pre-Selection',
        controlName: 'Safe vs Review Badges',
        description:
          'Pre-selects verified Safe items only; Review items require explicit opt-in and always archive into Quarantine Vault.',
        xPercent: 45,
        yPercent: 36,
        tone: 'emerald',
      },
      {
        id: 'orphan-clean',
        label: 'Quarantined Cleanup Commit',
        controlName: 'Clean Selected Traces',
        description:
          'Archives removed keys and directories under an atomic transaction ID so 1-click Undo remains available in Quarantine.',
        xPercent: 84,
        yPercent: 25,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'hunter-mode',
    stepNumber: 10,
    title: '10. Hunter Mode',
    shortTitle: 'Hunter Mode',
    badge: 'Win32 Crosshair',
    iconId: 'hunter-mode',
    image: '/images/10-hunter-mode.png',
    webp: '/images/10-hunter-mode.webp',
    alt: 'Nulvix v1.1.1 Win32 Hunter Mode Target Inspector showing PID, binary path, SHA-256, and VirusTotal lookup',
    desc: 'Drag a floating desktop crosshair onto any open window via WindowFromPoint to resolve its executable, publisher, SHA-256 fingerprint, and matched app.',
    workflowSummary:
      'Target mystery popups or overlays on desktop, verify SHA-256 on VirusTotal in 1 click, or trigger immediate uninstall/force unlock.',
    hotspots: [
      {
        id: 'hunter-crosshair',
        label: 'Floating Win32 Crosshair',
        controlName: 'Hunter Mode Sidebar Trigger',
        description:
          'Summons an always-on-top crosshair overlay that resolves any window handle back to PID, process binary, and installed app.',
        xPercent: 12,
        yPercent: 56,
        tone: 'cyan',
      },
      {
        id: 'hunter-vt',
        label: 'SHA-256 & 1-Click VirusTotal',
        controlName: 'Executable SHA-256 + VirusTotal Action',
        description:
          'Computes the live SHA-256 hash of the captured executable and opens the VirusTotal file report with one click.',
        xPercent: 55,
        yPercent: 54,
        tone: 'emerald',
      },
      {
        id: 'hunter-actions',
        label: 'Immediate Response Actions',
        controlName: 'Uninstall / Force Unlocker / Terminate',
        description:
          'Uninstall the matched package, send its directory to Restart Manager unlocker, open in Explorer, or kill non-critical PIDs.',
        xPercent: 56,
        yPercent: 72,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'auto-updater',
    stepNumber: 11,
    title: '11. Auto-Updater',
    shortTitle: 'Auto-Updater',
    badge: 'Live % Progress',
    iconId: 'auto-updater',
    image: '/images/11-updater-progress.png',
    webp: '/images/11-updater-progress.webp',
    alt: 'Nulvix v1.1.1 In-App Auto-Updater dialog displaying release notes and real-time 67% download progress bar',
    desc: 'Checks official GitHub Releases automatically, displays full CHANGELOG notes before upgrading, and streams live percentage + MB progress.',
    workflowSummary:
      'Verify changelog notes inside the app, stream installer download progress with PE MZ validation, and launch upgrade cleanly.',
    hotspots: [
      {
        id: 'updater-notes',
        label: 'Structured Release Notes',
        controlName: "What's New Changelog Viewer",
        description:
          'Fetches curated release notes automatically (with HTML fallback if GitHub REST API is rate-limited) so every change is clear.',
        xPercent: 50,
        yPercent: 49,
        tone: 'cyan',
      },
      {
        id: 'updater-bar',
        label: 'Live Streaming Progress Bar',
        controlName: 'Percentage & MB / Total MB Meter',
        description:
          'Tracks Connecting, Downloading, Verifying (PE MZ check), and Launching phases over WebView2 without freezing the UI.',
        xPercent: 50,
        yPercent: 64,
        tone: 'emerald',
      },
      {
        id: 'updater-cta',
        label: '1-Click Verified Upgrade',
        controlName: 'Downloading / Update Now Trigger',
        description:
          'Downloads the Setup installer directly from official GitHub Releases into temp and starts the upgrade wizard cleanly.',
        xPercent: 69,
        yPercent: 75,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'settings-virustotal',
    stepNumber: 12,
    title: '12. Integrity & VirusTotal',
    shortTitle: 'Settings & Hash',
    badge: 'v1.1.1 Security',
    iconId: 'settings-virustotal',
    image: '/images/12-settings-virustotal.png',
    webp: '/images/12-settings-virustotal.webp',
    alt: 'Nulvix v1.1.1 Settings showing live App Binary SHA-256 fingerprint, Verify on VirusTotal button, and Strong-Name verification',
    desc: 'Adaptive Light/Dark settings card computing the live SHA-256 digest of the running Nulvix.exe alongside Strong-Name key and 1-click VirusTotal lookup.',
    workflowSummary:
      'Switch between System/Light/Dark themes, configure Restore Points & silent batch defaults, and verify Nulvix.exe on VirusTotal anytime.',
    hotspots: [
      {
        id: 'settings-theme',
        label: 'Adaptive Light / Dark UI',
        controlName: 'System Default / Light / Dark Switcher',
        description:
          'Uses semantic light-dark() CSS variables across all tables, fingerprint blocks, and dialogs for crisp contrast in both modes.',
        xPercent: 34,
        yPercent: 10,
        tone: 'cyan',
      },
      {
        id: 'settings-sha256',
        label: 'Live Nulvix.exe SHA-256',
        controlName: 'Cryptographic Signature Fingerprint Card',
        description:
          'Displays the Strong-Name PublicKeyToken (e8f92328119eb4c6), Embedded UI SHA-256, and live App Binary SHA-256 digest.',
        xPercent: 48,
        yPercent: 65,
        tone: 'emerald',
      },
      {
        id: 'settings-vt-btn',
        label: '1-Click VirusTotal Self-Check',
        controlName: 'Verify on VirusTotal & Copy Hash Buttons',
        description:
          'Opens the official VirusTotal report for your exact running Nulvix.exe hash or copies the 64-char SHA-256 digest in one click.',
        xPercent: 32,
        yPercent: 72,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'win11-debloat',
    stepNumber: 13,
    title: '13. Win11 Debloat',
    shortTitle: 'Win11 Debloat',
    badge: 'v1.2.0 Tier 2',
    iconId: 'win11-debloat',
    image: '/images/13-win11-debloat.png',
    webp: '/images/13-win11-debloat.webp',
    alt: 'Nulvix v1.2.0 Windows 11 Safe Debloat Presets showing bundled bloatware and OEM trialware controls',
    desc: 'Curated, conservative Windows 11 bloatware and OEM trialware presets with explicit safety explanations while strictly protecting Microsoft Store and WebView2.',
    workflowSummary:
      'Filter installed bloatware by category (Safe Bloatware, OEM Trialware, Optional Microsoft) and remove selected items with System Restore Point and Quarantine rollback.',
    hotspots: [
      {
        id: 'debloat-filters',
        label: 'Conservative Category Pills',
        controlName: 'Safe Bloatware / OEM Trialware / Optional Microsoft',
        description:
          'Separates risk-free bloatware (Clipchamp, Bing News, Solitaire) from optional tools and OEM trialware stubs.',
        xPercent: 45,
        yPercent: 27,
        tone: 'cyan',
      },
      {
        id: 'debloat-safety',
        label: 'Restore Point & Core OS Guard',
        controlName: 'System Protection Banner & Safety Notes',
        description:
          'Hard-excludes Windows Store, Edge WebView2, DesktopAppInstaller, and Windows Security from removal.',
        xPercent: 52,
        yPercent: 18,
        tone: 'emerald',
      },
      {
        id: 'debloat-remove',
        label: 'Batch Bloat Removal',
        controlName: 'Remove Selected Button',
        description:
          'Runs native Appx/Win32 removal cleanly followed by automated residual scanning and Quarantine Vault backup.',
        xPercent: 90,
        yPercent: 12,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'system-hygiene',
    stepNumber: 14,
    title: '14. System Hygiene',
    shortTitle: 'System Hygiene',
    badge: 'v1.3.1 Tier 3',
    iconId: 'system-hygiene',
    image: '/images/14-system-hygiene.png',
    webp: '/images/14-system-hygiene.webp',
    alt: 'Nulvix v1.3.1 Safe System Hygiene Cleaner showing broken shortcuts, empty folders, and stale Temp files over 7 days',
    desc: 'Conservative, non-registry system hygiene cleaner that finds stale %TEMP% files (>7 days), empty leftover AppData directories, and broken .lnk shortcuts — backed by Quarantine Undo.',
    workflowSummary:
      'Scan safely without risky registry cleaners, filter by Broken Shortcuts / Empty Folders / Stale Temp >7d, and clean into Quarantine Vault.',
    hotspots: [
      {
        id: 'hygiene-scan',
        label: 'Conservative Safe Scan',
        controlName: 'Scan Safe Hygiene Action',
        description:
          'Inspects %TEMP% files older than 7 days, Desktop/Start Menu broken .lnk targets, and empty leftover directories.',
        xPercent: 28,
        yPercent: 19,
        tone: 'cyan',
      },
      {
        id: 'hygiene-filters',
        label: 'Category Breakdown Pills',
        controlName: 'Broken Shortcuts / Empty Folders / Stale Temp >7d',
        description:
          'Review exact file sizes, paths, and last-modified timestamps before selecting items for Quarantine cleanup.',
        xPercent: 45,
        yPercent: 26,
        tone: 'emerald',
      },
      {
        id: 'hygiene-clean',
        label: 'Quarantine-Backed Cleanup',
        controlName: 'Clean Selected Button',
        description:
          'Moves every cleaned shortcut, empty folder, or temp file into Quarantine Vault so 1-click Undo stays available.',
        xPercent: 41,
        yPercent: 19,
        tone: 'amber',
      },
    ],
  },
  {
    id: 'linux-edition',
    stepNumber: 15,
    title: '15. Linux Edition (Upcoming)',
    shortTitle: 'Linux Edition',
    badge: 'Coming Soon • DEB & RPM',
    iconId: 'linux-edition',
    image: '/images/15-linux-edition.png',
    webp: '/images/15-linux-edition.webp',
    alt: 'Nulvix Linux Edition upcoming Photino GTK UI displaying APT, RPM, Flatpak, Snap, and AppImage packages across Debian, Ubuntu, Mint, Rocky Linux, and RHEL',
    desc: 'Upcoming cross-distro Linux Edition for Debian, Ubuntu, Linux Mint (.deb) and Rocky Linux, RHEL, AlmaLinux, Fedora (.rpm) — preview UI shown here ahead of public release.',
    workflowSummary:
      'Upcoming release combining native Photino/WebKitGTK UI and nulvix-cli with Polkit pkexec elevation, XDG residual scanning, systemd/autostart control, and SHA-256 quarantine rollback.',
    hotspots: [
      {
        id: 'linux-sources',
        label: 'APT, RPM, Flatpak, Snap & AppImage',
        controlName: 'Linux Package Type Discovery',
        description:
          'Separates Linux package formats cleanly across dpkg/apt, rpm/dnf, Flatpak, Snap, and portable AppImage — zero Windows tabs or registry clutter.',
        xPercent: 71,
        yPercent: 40,
        tone: 'cyan',
      },
      {
        id: 'linux-quarantine',
        label: 'XDG Residuals & Quarantine Vault',
        controlName: 'Linux-Only Navigation Sidebar',
        description:
          'Dedicated Linux sidebar (Packages, Browser Extensions, Systemd & Autostart, XDG Residuals, /proc Unlocker, Quarantine & Undo) guarding /, /etc, /usr, ~/.ssh, and ~/.gnupg.',
        xPercent: 10,
        yPercent: 52,
        tone: 'emerald',
      },
      {
        id: 'linux-polkit',
        label: 'Native WebKitGTK + Polkit Elevation',
        controlName: 'Uninstall + pkexec Elevation',
        description:
          'Upcoming .deb and .rpm packages integrate Polkit pkexec graphical root prompts on Ubuntu, Mint, and Rocky Linux alongside headless nulvix-cli.',
        xPercent: 94,
        yPercent: 27,
        tone: 'amber',
      },
    ],
  },
] as const;
