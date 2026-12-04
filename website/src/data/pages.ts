import { PRODUCT_FACTS } from '../config/site.ts';

export type CapabilityIconId =
  | 'layers'
  | 'globe'
  | 'shield-check'
  | 'activity'
  | 'rotate-ccw'
  | 'lock';

export interface CapabilityItem {
  id: string;
  number: string;
  title: string;
  badge: string;
  iconId: CapabilityIconId;
  description: string;
  highlights: readonly string[];
}

export interface ComparisonRow {
  feature: string;
  nulvix: string;
  iobit: string;
  revo: string;
  windowsDefault: string;
}

export interface ArchitectureCard {
  id: string;
  title: string;
  subtitle: string;
  iconId: 'cpu' | 'terminal' | 'shield';
  description: string;
}

export interface QuickstartStep {
  step: string;
  title: string;
  description: string;
}

export interface GuideLinkCard {
  path: string;
  badge: string;
  title: string;
  description: string;
  ctaLabel: string;
}

export interface ReleaseHighlightCard {
  id: string;
  badge: string;
  title: string;
  description: string;
  imageBase: string;
  alt: string;
}

export const CAPABILITIES_GRID: readonly CapabilityItem[] = [
  {
    id: 'win32-uwp',
    number: '01',
    title: 'Win32 & Store / UWP Separation',
    badge: 'ARP + MSI + Winget + PackageManager',
    iconId: 'layers',
    description:
      'Separates classic 32/64-bit desktop programs (MSI, InnoSetup, NSIS, Winget) from Microsoft Store UWP/MSIX packages while protecting OS system components.',
    highlights: ['Clean dual-pane catalog', 'Framework detection & size sorting'],
  },
  {
    id: 'browser-extensions',
    number: '02',
    title: 'Multi-Browser Extension Manager',
    badge: 'Chrome • Edge • Brave • Firefox',
    iconId: 'globe',
    description:
      'Scans all local user profiles across Google Chrome, Microsoft Edge, Brave, and Mozilla Firefox to audit disk usage and remove stubborn add-ons cleanly.',
    highlights: ['Multi-profile discovery', 'Automatic Quarantine backup'],
  },
  {
    id: 'safety-guard',
    number: '03',
    title: 'Deep Residual Scanner & SafetyGuard',
    badge: '3-Tier Preview Modal',
    iconId: 'shield-check',
    description:
      'Scans AppData, ProgramData, Program Files, and Registry hives after uninstallation, grading every path into Safe, Review, and Protected tiers before removal.',
    highlights: ['Preview-first inspection', 'Protects Windows SystemRoot paths'],
  },
  {
    id: 'etw-monitor',
    number: '04',
    title: 'Driverless Live ETW Install Monitor',
    badge: 'Native Windows ETW',
    iconId: 'activity',
    description:
      'Uses Event Tracing for Windows (ETW) and snapshot diffing to log every file, folder, registry key, and service written during an installer run.',
    highlights: ['No kernel drivers installed', 'Deterministic install manifests'],
  },
  {
    id: 'quarantine-rollback',
    number: '05',
    title: 'Quarantine Vault & 1-Click Rollback',
    badge: 'Atomic Recovery',
    iconId: 'rotate-ccw',
    description:
      'Every deleted file, browser extension, and registry entry is archived in a transaction-tracked Quarantine Vault alongside optional System Restore Point creation.',
    highlights: ['1-click Undo / Restore', 'Transaction ID audit history'],
  },
  {
    id: 'force-unlocker',
    number: '06',
    title: 'Force Uninstaller & Process Unlocker',
    badge: 'Restart Manager + MoveFileExW',
    iconId: 'lock',
    description:
      'Integrates Windows Restart Manager (rstrtmgr.dll) to locate and release locking handles on stubborn DLLs or schedule kernel-locked files for boot-time cleanup.',
    highlights: ['Live process lock inspection', 'Boot-time MoveFileExW queue'],
  },
] as const;

export const COMPARISON_ROWS: readonly ComparisonRow[] = [
  {
    feature: 'Price & Licensing',
    nulvix: '100% Free & Open-Source (MIT)',
    iobit: 'Freemium ($19.99/yr Pro upsell)',
    revo: 'Free + Commercial Pro ($24.95)',
    windowsDefault: 'Included with Windows',
  },
  {
    feature: 'Telemetry, Popups & Ads',
    nulvix: 'No Ads, No Telemetry, No Upsells',
    iobit: 'Promotional popups & bundleware prompts',
    revo: 'Pro upgrade banners in Free edition',
    windowsDefault: 'OS diagnostics only',
  },
  {
    feature: 'Distribution & Footprint',
    nulvix: `One-Click Setup EXE (${PRODUCT_FACTS.downloadSize}) & Portable ZIP`,
    iobit: 'Installer + background services',
    revo: 'Traditional installer (Free portable separate)',
    windowsDefault: 'Built-in Settings UI',
  },
  {
    feature: 'Browser Extensions Cleaner',
    nulvix: 'Chrome, Edge, Brave & Firefox (multi-profile)',
    iobit: 'Basic browser plugin cleanup',
    revo: 'Pro-gated extended add-on tools',
    windowsDefault: 'Not supported',
  },
  {
    feature: 'Real-Time Install Monitoring',
    nulvix: 'Built-in Driverless ETW + Snapshot Diff',
    iobit: 'Install Monitor (Pro tier)',
    revo: 'Real-Time Monitor (Pro tier only)',
    windowsDefault: 'Not supported',
  },
  {
    feature: 'Quarantine & 1-Click Rollback',
    nulvix: 'Isolated Vault + Optional Restore Point',
    iobit: 'Backup restricted to Pro',
    revo: 'Registry backup; full history in Pro',
    windowsDefault: 'None',
  },
  {
    feature: 'Locked File & Process Unlocker',
    nulvix: 'Built-in Restart Manager + MoveFileExW',
    iobit: 'Separate File Shredder / Unlocker',
    revo: 'Hunter Mode / Forced Uninstall (Pro)',
    windowsDefault: 'Fails with File In Use error',
  },
  {
    feature: 'Startup, Scheduled Tasks & Context Menu',
    nulvix: 'Built-in Manager + OS Protection Guards',
    iobit: 'Limited startup tools (Pro upsells)',
    revo: 'Autorun Manager only (no Context Menu)',
    windowsDefault: 'Scattered across 3 legacy tools',
  },
  {
    feature: 'Orphaned Ghost App Scanner & Hunter Mode',
    nulvix: 'Included Free (Quarantine + VirusTotal SHA-256)',
    iobit: 'No Hunter Mode / no Quarantine undo',
    revo: 'Hunter Mode (Free) / Forced Scan (Pro)',
    windowsDefault: 'Not supported',
  },
] as const;

export const TIER1_RELEASE_HIGHLIGHTS: readonly ReleaseHighlightCard[] = [
  {
    id: 'startup-tasks-context',
    badge: 'v1.1.0 • System Hygiene',
    title: 'Startup, Scheduled Tasks & Context Menu Manager',
    description:
      'Disable auto-start bloat, hidden third-party Scheduled Tasks, and cluttered File Explorer right-click entries while protecting core Windows services.',
    imageBase: '08-startup-tasks-context',
    alt: 'Nulvix v1.1.0 Startup Apps, Scheduled Tasks and Explorer Context Menu Manager interface',
  },
  {
    id: 'orphaned-traces',
    badge: 'v1.1.0 • Ghost Cleaner',
    title: 'Orphaned Leftovers & Ghost App Scanner',
    description:
      'Finds broken Uninstall registry entries and stale AppData/ProgramData folders from apps uninstalled before Nulvix, backed up to Quarantine Vault.',
    imageBase: '09-orphaned-traces',
    alt: 'Nulvix v1.1.0 Orphaned Leftovers and Ghost App Scanner showing Safe and Review items',
  },
  {
    id: 'hunter-mode',
    badge: 'v1.1.0 • Win32 Crosshair',
    title: 'Win32 Hunter Mode + 1-Click VirusTotal',
    description:
      'Drag a floating crosshair onto any open window to inspect its process, path, and SHA-256 hash, then uninstall, unlock, or terminate safely.',
    imageBase: '10-hunter-mode',
    alt: 'Nulvix v1.1.0 Hunter Mode target modal displaying process details, SHA-256 hash and Uninstall button',
  },
  {
    id: 'updater-progress',
    badge: 'v1.1.0 • Auto-Updater',
    title: 'Live Download Progress Bar & Release Notes',
    description:
      'Streams real-time download percentage and MB counters over WebView2 with PE signature checks and full in-app release notes.',
    imageBase: '11-updater-progress',
    alt: 'Nulvix v1.1.0 Auto-Updater modal displaying release notes and 67% live download progress bar',
  },
] as const;

export const ARCHITECTURE_CARDS: readonly ArchitectureCard[] = [
  {
    id: 'dotnet-engine',
    title: 'Self-Contained .NET 8 Engine',
    subtitle: 'Win32 P/Invoke + PackageManager',
    iconId: 'cpu',
    description:
      'Bundles the .NET 8 runtime inside Nulvix-win-x64.zip so end users never install .NET, Node.js, or npm. Queries ARP hives, MSI, Winget, and UWP packages natively.',
  },
  {
    id: 'named-pipe-ipc',
    title: 'SID-Restricted Elevated IPC',
    subtitle: 'On-Demand Nulvix.Helper.exe',
    iconId: 'terminal',
    description:
      'The desktop shell runs with standard user privileges and spawns Nulvix.Helper.exe on demand over a SID-restricted Named Pipe only when elevated cleanup is required.',
  },
  {
    id: 'webview2-host',
    title: 'WebView2 Desktop Host',
    subtitle: 'OLED Dark Mode • No Telemetry',
    iconId: 'shield',
    description:
      'Uses Windows Evergreen WebView2 instead of bundling Electron, delivering a fast 60 FPS hardware-accelerated UI with no background daemons or telemetry.',
  },
] as const;

export const QUICKSTART_STEPS: readonly QuickstartStep[] = [
  {
    step: 'STEP 01',
    title: `Download ${PRODUCT_FACTS.packageArchive}`,
    description: `Fetch the official Windows Setup Installer (${PRODUCT_FACTS.downloadSize}) directly from GitHub Releases.`,
  },
  {
    step: 'STEP 02',
    title: 'One-Click Installation',
    description:
      'Run the setup wizard to install Nulvix to Program Files with verified Start Menu and Desktop shortcuts.',
  },
  {
    step: 'STEP 03',
    title: `Launch & Clean Traces`,
    description: `Open Nulvix on Windows 10 (1903+) or Windows 11 x64 and clean stubborn apps and residuals immediately.`,
  },
] as const;

export const SEO_GUIDE_CARDS: readonly GuideLinkCard[] = [
  {
    path: '/revo-uninstaller-alternative',
    badge: 'Comparison',
    title: 'Revo Uninstaller Alternative',
    description:
      'Compare Nulvix v1.1.0 against Revo Free and Pro—get live ETW install tracking, Force Unlocker, and Quarantine rollback free under MIT.',
    ctaLabel: 'Compare vs Revo',
  },
  {
    path: '/iobit-uninstaller-alternative',
    badge: 'Comparison',
    title: 'IObit Uninstaller Alternative',
    description:
      'Switch to a clean uninstaller without promotional popups, bundleware, or persistent background services.',
    ctaLabel: 'Compare vs IObit',
  },
  {
    path: '/geek-uninstaller-alternative',
    badge: 'Comparison',
    title: 'Geek Uninstaller Alternative',
    description:
      'Get real-time ETW monitoring, Store UWP separation, browser cleanup, and Quarantine undo free and open source.',
    ctaLabel: 'Compare vs Geek',
  },
  {
    path: '/bcuninstaller-alternative',
    badge: 'Comparison',
    title: 'BCUninstaller Alternative',
    description:
      'Faster hardware-accelerated OLED UI with driverless ETW tracking and preview-first 3-tier SafetyGuard.',
    ctaLabel: 'Compare vs BCUninstaller',
  },
  {
    path: '/hibit-uninstaller-alternative',
    badge: 'Comparison',
    title: 'HiBit Uninstaller Alternative',
    description:
      'Transparent MIT-licensed C#/.NET codebase instead of closed-source shell extensions and bundled tweaks.',
    ctaLabel: 'Compare vs HiBit',
  },
  {
    path: '/security',
    badge: 'Security & Trust',
    title: 'Security & IntegrityGuard',
    description:
      'Inspect Strong-Name RSA signing, startup IntegrityGuard checks, 3-Tier SafetyGuard, and SID-restricted Named Pipe IPC.',
    ctaLabel: 'Inspect Security Architecture',
  },
  {
    path: '/changelog',
    badge: 'Releases',
    title: 'Changelog & Release Notes',
    description:
      'Review what shipped from v1.0.0 through v1.1.0 including Startup/Tasks/Context Menu Manager, Orphaned Scanner, and Win32 Hunter Mode.',
    ctaLabel: 'View Changelog',
  },
  {
    path: '/how-to-completely-uninstall-programs-windows',
    badge: 'How-To Guide',
    title: 'How to Completely Uninstall Programs',
    description:
      'Step-by-step workflow to remove Win32 & Store apps, preview AppData and Registry leftovers safely, and unlock locked files.',
    ctaLabel: 'Read Uninstall Guide',
  },
  {
    path: '/how-to-remove-browser-extensions-windows',
    badge: 'How-To Guide',
    title: 'Remove Browser Extensions',
    description:
      'Audit extension disk usage and batch-clean Chrome, Edge, Brave, and Firefox profiles with automatic Quarantine backup.',
    ctaLabel: 'Read Extensions Guide',
  },
  {
    path: '/uninstall-adobe-creative-cloud-completely',
    badge: 'Stubborn App Guide',
    title: 'Uninstall Adobe Creative Cloud',
    description:
      'Stop CoreSync and CCXProcess locks and clean lingering Creative Cloud AppData, Common Files, and Registry hives.',
    ctaLabel: 'Read Adobe Removal Guide',
  },
  {
    path: '/uninstall-onedrive-windows-11',
    badge: 'Stubborn App Guide',
    title: 'Uninstall OneDrive on Windows 11',
    description:
      'Safely unlink your account, remove OneDrive binaries, and clear orphaned Explorer sidebar CLSID pins.',
    ctaLabel: 'Read OneDrive Guide',
  },
  {
    path: '/uninstall-riot-vanguard-valorant',
    badge: 'Stubborn App Guide',
    title: 'Uninstall Riot Vanguard & Valorant',
    description:
      'Stop vgc/vgk services cleanly, uninstall Vanguard + Valorant + Riot Client in sequence, and purge AppData traces.',
    ctaLabel: 'Read Vanguard Guide',
  },
  {
    path: '/uninstall-mcafee-norton-completely',
    badge: 'Stubborn App Guide',
    title: 'Uninstall McAfee & Norton Remnants',
    description:
      'Eliminate stubborn OEM security suite folders, locked shell DLLs, and WebAdvisor/Safe Web browser add-ons.',
    ctaLabel: 'Read Antivirus Cleanup Guide',
  },
  {
    path: '/fix-file-in-use-uninstall-windows',
    badge: 'Error Troubleshooting',
    title: 'Fix "File In Use" Uninstall Errors',
    description:
      'Resolve stubborn locked-file errors using Nulvix Force Unlocker (Windows Restart Manager + MoveFileExW boot cleanup).',
    ctaLabel: 'Fix Locked Files',
  },
] as const;
