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
  zeroTrace: string;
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
    title: 'Zero-Driver Live ETW Install Monitor',
    badge: 'Native Windows ETW',
    iconId: 'activity',
    description:
      'Uses Event Tracing for Windows (ETW) and snapshot diffing to log every file, folder, registry key, and service written during an installer run.',
    highlights: ['Zero kernel drivers installed', 'Deterministic install manifests'],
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
    zeroTrace: '100% Free & Open-Source (MIT)',
    iobit: 'Freemium ($19.99/yr Pro upsell)',
    revo: 'Free + Commercial Pro ($24.95)',
    windowsDefault: 'Included with Windows',
  },
  {
    feature: 'Telemetry, Popups & Ads',
    zeroTrace: 'Zero Ads, Zero Telemetry, Zero Upsells',
    iobit: 'Promotional popups & bundleware prompts',
    revo: 'Pro upgrade banners in Free edition',
    windowsDefault: 'OS diagnostics only',
  },
  {
    feature: 'Distribution & Footprint',
    zeroTrace: `One-Click Setup EXE (${PRODUCT_FACTS.downloadSize}) & Portable ZIP`,
    iobit: 'Installer + background services',
    revo: 'Traditional installer (Free portable separate)',
    windowsDefault: 'Built-in Settings UI',
  },
  {
    feature: 'Browser Extensions Cleaner',
    zeroTrace: 'Chrome, Edge, Brave & Firefox (multi-profile)',
    iobit: 'Basic browser plugin cleanup',
    revo: 'Pro-gated extended add-on tools',
    windowsDefault: 'Not supported',
  },
  {
    feature: 'Real-Time Install Monitoring',
    zeroTrace: 'Built-in Zero-Driver ETW + Snapshot Diff',
    iobit: 'Install Monitor (Pro tier)',
    revo: 'Real-Time Monitor (Pro tier only)',
    windowsDefault: 'Not supported',
  },
  {
    feature: 'Quarantine & 1-Click Rollback',
    zeroTrace: 'Isolated Vault + Optional Restore Point',
    iobit: 'Backup restricted to Pro',
    revo: 'Registry backup; full history in Pro',
    windowsDefault: 'None',
  },
  {
    feature: 'Locked File & Process Unlocker',
    zeroTrace: 'Built-in Restart Manager + MoveFileExW',
    iobit: 'Separate File Shredder / Unlocker',
    revo: 'Hunter Mode / Forced Uninstall (Pro)',
    windowsDefault: 'Fails with File In Use error',
  },
] as const;

export const ARCHITECTURE_CARDS: readonly ArchitectureCard[] = [
  {
    id: 'dotnet-engine',
    title: 'Self-Contained .NET 8 Engine',
    subtitle: 'Win32 P/Invoke + PackageManager',
    iconId: 'cpu',
    description:
      'Bundles the .NET 8 runtime inside ZeroTrace-win-x64.zip so end users never install .NET, Node.js, or npm. Queries ARP hives, MSI, Winget, and UWP packages natively.',
  },
  {
    id: 'named-pipe-ipc',
    title: 'SID-Restricted Elevated IPC',
    subtitle: 'On-Demand ZeroTrace.Helper.exe',
    iconId: 'terminal',
    description:
      'The desktop shell runs with standard user privileges and spawns ZeroTrace.Helper.exe on demand over a SID-restricted Named Pipe only when elevated cleanup is required.',
  },
  {
    id: 'webview2-host',
    title: 'WebView2 Desktop Host',
    subtitle: 'OLED Dark Mode • Zero Telemetry',
    iconId: 'shield',
    description:
      'Uses Windows Evergreen WebView2 instead of bundling Electron, delivering a fast 60 FPS hardware-accelerated UI with zero background daemons or telemetry.',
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
      'Run the setup wizard to install ZeroTrace to Program Files with verified Start Menu and Desktop shortcuts.',
  },
  {
    step: 'STEP 03',
    title: `Launch & Clean Traces`,
    description: `Open ZeroTrace on Windows 10 (1903+) or Windows 11 x64 and clean stubborn apps and residuals immediately.`,
  },
] as const;

export const SEO_GUIDE_CARDS: readonly GuideLinkCard[] = [
  {
    path: '/revo-uninstaller-alternative',
    badge: 'Comparison',
    title: 'Revo Uninstaller Alternative',
    description:
      'Compare ZeroTrace v1.0.3 against Revo Free and Pro—get live ETW install tracking, Force Unlocker, and Quarantine rollback free under MIT.',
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
    path: '/how-to-completely-uninstall-programs-windows',
    badge: 'How-To Guide',
    title: 'How to Completely Uninstall Programs on Windows',
    description:
      'Step-by-step workflow to remove Win32 & Store apps, preview AppData and Registry leftovers safely, and unlock locked files.',
    ctaLabel: 'Read Uninstall Guide',
  },
  {
    path: '/how-to-remove-browser-extensions-windows',
    badge: 'How-To Guide',
    title: 'How to Remove Browser Extensions on Windows',
    description:
      'Audit extension disk usage and batch-clean Chrome, Edge, Brave, and Firefox profiles with automatic Quarantine backup.',
    ctaLabel: 'Read Extensions Guide',
  },
] as const;
