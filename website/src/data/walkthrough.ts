export type WalkthroughIconId =
  | 'programs'
  | 'windows-apps'
  | 'browser-extensions'
  | 'residual-cleaner'
  | 'install-monitor'
  | 'quarantine-undo'
  | 'force-unlocker';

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
    alt: 'ZeroTrace Desktop Programs view showing Win32, MSI, InnoSetup, NSIS, and Monitored software list',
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
          'Automatically identifies MSI, InnoSetup, NSIS, and Winget frameworks so ZeroTrace invokes the cleanest native uninstall path first.',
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
    alt: 'ZeroTrace Windows Apps view separating Microsoft Store, UWP, and MSIX packages from Win32 software',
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
    alt: 'ZeroTrace Browser Extensions manager listing Chrome, Edge, Brave, and Firefox extensions with profile and size details',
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
    alt: 'ZeroTrace 3-tier SafetyGuard residual cleanup preview modal showing Safe, Review, and Protected classifications',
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
    alt: 'ZeroTrace Live Install Monitor using zero-driver ETW tracing and saved install manifests',
    desc: 'Zero-driver kernel tracing via Event Tracing for Windows (ETW) plus snapshot diffing records files, registry keys, services, and tasks.',
    workflowSummary:
      'Pick any .exe or .msi installer to capture a deterministic install manifest with zero third-party kernel drivers.',
    hotspots: [
      {
        id: 'etw-picker',
        label: 'Installer Target Selector',
        controlName: 'Installer Executable (.exe / .msi) + Browse',
        description:
          'Select any setup executable or MSI installer; ZeroTrace wraps launch in a live ETW session without modifying system drivers.',
        xPercent: 56,
        yPercent: 19,
        tone: 'cyan',
      },
      {
        id: 'etw-launch',
        label: 'Zero-Driver ETW Session',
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
    alt: 'ZeroTrace Quarantine and Rollback History showing transaction records with Undo / Restore and Purge buttons',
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
    alt: 'ZeroTrace Force Uninstaller and Lock Hunter with Inspect Locking Processes, Unlock & Delete, and Force Uninstall Target buttons',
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
          'Gracefully releases process locks via ZeroTrace.Helper.exe (SID-restricted Named Pipe IPC) and removes stubborn artifacts.',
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
] as const;
