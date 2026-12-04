import type { RouteId } from '../config/routes.ts';
import type { ComparisonRow } from './pages.ts';

export interface TechnicalSectionBlock {
  title: string;
  badge?: string;
  description: string;
  items: readonly string[];
}

export interface ComparisonSpec {
  heading: string;
  subtitle: string;
  caption: string;
  competitorLabel: string;
  rows: readonly ComparisonRow[];
}

export interface RelatedLinkItem {
  path: string;
  label: string;
}

export interface SeoPageSpec {
  routeId: Exclude<
    RouteId,
    | 'home'
    | 'revo-alternative'
    | 'iobit-alternative'
    | 'uninstall-guide'
    | 'extensions-guide'
  >;
  heading: string;
  subtitle: string;
  introNote: string;
  blocks: readonly TechnicalSectionBlock[];
  comparison?: ComparisonSpec;
  relatedLinks: readonly RelatedLinkItem[];
}

export const SEO_PAGE_SPECS: Record<SeoPageSpec['routeId'], SeoPageSpec> = {
  security: {
    routeId: 'security',
    heading: 'Nulvix Security Architecture: IntegrityGuard, Signing & 3-Tier SafetyGuard',
    subtitle:
      'Built for least-privilege execution on Windows 10 & 11 x64: RSA Strong-Name signed assemblies, startup integrity verification, SID-restricted IPC, and transparent open-source auditing.',
    introNote:
      'Every Nulvix binary ships without background services, without kernel drivers, and without telemetry.',
    blocks: [
      {
        title: 'Strong-Name Signing, IL Hardening & Startup IntegrityGuard',
        badge: 'Anti-Tamper Verification',
        description:
          'Release builds compile against a dedicated RSA Strong-Name keypair (Nulvix.snk), strip casual reverse-engineering noise via Obfuscar on core logic, and validate runtime binary integrity on startup.',
        items: [
          'RSA Strong-Name signing across Nulvix.Core.dll, Nulvix.App.dll, and Nulvix.Helper.exe',
          'SHA-256 verification and IntegrityGuard startup checks inside Program Files installs',
          'Reproducible GitHub Actions release pipeline publishing Setup EXE + SHA-256 checksums',
        ],
      },
      {
        title: 'Least-Privilege Desktop Shell + SID-Restricted Elevated Helper',
        badge: 'Named Pipe IPC',
        description:
          'Unlike uninstallers that demand permanent full administrator privileges or install autostart daemons, Nulvix.exe renders its WebView2 UI as a standard user.',
        items: [
          'Spawns Nulvix.Helper.exe on demand only during elevated cleanup operations',
          'Authorizes commands over a SID-restricted Windows Named Pipe bound to the active session user',
          'Exits helper processes immediately once uninstallation or quarantine transactions finish',
        ],
      },
      {
        title: '3-Tier SafetyGuard & Isolated Quarantine Vault',
        badge: 'Preview-First Protection',
        description:
          'Candidate leftovers from Deep Residual Scanning never execute silent bulk deletions. Every entry is classified and archived atomically before removal.',
        items: [
          'Safe / Review / Protected classification guards SystemRoot, WinSxS, and shared OS hives',
          'Atomic Quarantine Vault stores removed files, extensions, and .reg rollbacks for 1-click Undo',
          'Optional Windows System Restore Point creation prior to destructive third-party uninstallers',
        ],
      },
    ],
    relatedLinks: [
      { path: '/changelog', label: 'Release Changelog (v1.1.0)' },
      { path: '/how-to-completely-uninstall-programs-windows', label: 'Complete Uninstall Guide' },
      { path: '/fix-file-in-use-uninstall-windows', label: 'Fix File In Use Errors' },
    ],
  },
  changelog: {
    routeId: 'changelog',
    heading: 'Nulvix Changelog & Release History (v1.0.0 to v1.3.1)',
    subtitle:
      'Track every feature milestone, security hardening upgrade, and installer improvement across official MIT-licensed GitHub Releases.',
    introNote:
      'Both the signed Nulvix-Setup-v1.3.1.exe installer (~56 MB) and portable Nulvix-win-x64.zip archive include self-contained .NET 8 and require no separate runtime installation.',
    blocks: [
      {
        title: 'v1.3.1 — Authenticode Trust Shield, Right-Click Shell Menu & Safe System Hygiene',
        badge: 'Latest Release',
        description:
          'Major Tier 3 security & UX release with embedded Authenticode certificate inspection + 1-click VirusTotal per app, optional zero-UAC Explorer context menu verbs, and a conservative Safe System Hygiene cleaner.',
        items: [
          'Per-app Authenticode Digital Signature & SHA-256 inspector modal + 1-click VirusTotal check right from Programs rows',
          'Optional HKCU Windows right-click integration ("Uninstall with Nulvix" & "Unlock & Delete with Nulvix") toggled in Settings',
          'Safe System Hygiene tab for Broken Shortcuts, Empty Folders, and Stale Temp (>7 days) backed by Quarantine Vault',
        ],
      },
      {
        title: 'v1.2.0 — Steam/Epic/Scoop/Choco Detection, Win11 Debloat & Headless CLI',
        badge: 'Previous Release',
        description:
          'Major Tier 2 release unifying Steam, Epic Games, Scoop, Chocolatey & Portable app discovery alongside Windows 11 Safe Debloat presets, JSON/CSV/Winget export, and headless CLI automation.',
        items: [
          'Unified Steam, Epic Games, Scoop, Chocolatey & Portable app detection + Games & CLI filter pill',
          'Windows 11 Safe Debloat Presets tab with conservative safety notes and core OS protection',
          'App Inventory Export (JSON/CSV/Winget) + Nulvix.exe --list / --export / --uninstall CLI mode',
        ],
      },
      {
        title: 'v1.1.1 — In-App Binary SHA-256 & 1-Click VirusTotal Verification',
        badge: 'Previous Release',
        description:
          'Added runtime SHA-256 hashing of the running Nulvix.exe binary inside Settings → Cryptographic Signature Fingerprint with 1-click VirusTotal lookup, Copy Hash, and automated release checksum tables.',
        items: [
          'Live App Binary SHA-256 + Verify on VirusTotal & Copy Hash buttons in Settings',
          'Interactive SHA-256 & VirusTotal verifier on nulvix.vercel.app/#virustotal-verify and /security',
          'Automated SHA-256 & VirusTotal verification tables appended to every GitHub Release',
        ],
      },
      {
        title: 'v1.1.0 — Startup/Tasks Manager, Orphaned Scanner & Hunter Mode',
        badge: 'Major Release',
        description:
          'Major Tier 1 release adding Startup/Scheduled Tasks/Explorer Context Menu control, Ghost App & Orphaned Leftover scanning with Quarantine Undo, and Win32 Hunter Mode crosshair.',
        items: [
          'Startup Apps, Scheduled Tasks & Explorer Context Menu Manager with OS protection guards',
          'Orphaned Leftovers & Broken Uninstall Registry Scanner backed by Quarantine Vault',
          'Win32 Hunter Mode drag-to-inspect crosshair with SHA-256 + 1-click VirusTotal check',
        ],
      },
      {
        title: 'v1.0.7 — Live Updater Download Progress Bar & Modal Polish',
        badge: 'Previous Release',
        description:
          'Added real-time installer streaming progress (percentage bar, MB downloaded vs total MB, and phase status) over the WebView2 bridge plus a clean modal width fix.',
        items: [
          'Real-time updateDownloadProgress WebView2 event streaming across connecting, downloading, verifying, and launching phases',
          'Accessible UpdateModal progress bar with live percentage, MB counters, and fixed dialog bounds',
          'Published signed Nulvix-Setup-v1.0.7.exe and portable Nulvix-win-x64.zip via GitHub Actions',
        ],
      },
      {
        title: 'v1.0.6 — Adaptive Light/Dark Theme Contrast & Expanded Guides',
        badge: 'Previous Release',
        description:
          'Upgraded desktop Light and Dark mode readability using adaptive light-dark() semantic color tokens, wider sidebar navigation labels, and an expanded 15-page Windows guide hub.',
        items: [
          'Semantic Light/Dark contrast tokens across Settings, Integrity card, Modals, and Browser Extensions',
          'Expanded sidebar width so Browser Extensions displays cleanly without truncation',
          'Updated Nulvix-Setup-v1.0.6.exe installer and 15 pre-rendered documentation & comparison routes',
        ],
      },
      {
        title: 'v1.0.5 — Production Brand, Setup Installer & Icon Engineering',
        badge: 'Previous Release',
        description:
          'Completed the unified Nulvix brand migration across desktop engine, WebView2 UI, Inno Setup wizard, Strong-Name signing, and multi-resolution native Windows resources.',
        items: [
          'Added one-click Nulvix-Setup-v1.0.5.exe Inno Setup installer with Program Files deployment',
          'Engineered standards-compliant 7-layer Windows .ico resources (16px to 256px, 32-bit BGRA)',
          'Enabled IntegrityGuard self-check, Obfuscar release hardening, and full 56-test CI verification',
        ],
      },
      {
        title: 'v1.0.3 – v1.0.4 — Driverless ETW Monitor, Force Unlocker & Quarantine UX',
        badge: 'Engine Upgrades',
        description:
          'Expanded cleanup reliability for locked DLLs, browser multi-profile discovery, and safer rollback transactions.',
        items: [
          'Driverless Live ETW Install Monitor recording real-time file, registry, and service writes',
          'Integrated Windows Restart Manager (rstrtmgr.dll) + MoveFileExW boot-time queueing',
          'Multi-profile Browser Extension Manager for Chrome, Microsoft Edge, Brave, and Firefox',
        ],
      },
      {
        title: 'v1.0.0 – v1.0.2 — Core Win32 + UWP Engine & 3-Tier SafetyGuard',
        badge: 'Initial Release',
        description:
          'Established the self-contained .NET 8 backend, WebView2 cyber dark interface, and preview-first SafetyGuard architecture.',
        items: [
          'Separated Classic Desktop Win32/MSI/Winget programs from Windows Store UWP/MSIX apps',
          '3-Tier SafetyGuard classification (Safe, Review, Protected) in Deep Residual modal',
          'Atomic Quarantine Vault with 1-click file & registry restoration',
        ],
      },
    ],
    relatedLinks: [
      { path: '/security', label: 'Security & IntegrityGuard' },
      { path: '/geek-uninstaller-alternative', label: 'Compare vs Geek Uninstaller' },
      { path: '/uninstall-adobe-creative-cloud-completely', label: 'Uninstall Adobe Creative Cloud' },
    ],
  },
  'geek-alternative': {
    routeId: 'geek-alternative',
    heading: 'Free & Open-Source Geek Uninstaller Alternative — Nulvix v1.1.0',
    subtitle:
      'Keep the speed and simplicity you like about Geek Uninstaller while unlocking real-time ETW install tracking, Windows Store management, multi-browser extension removal, and Quarantine rollback free.',
    introNote:
      'Nulvix runs cleanly on Windows 10 (1903+) & Windows 11 x64 under the MIT License—no commercial Pro upsell gates.',
    comparison: {
      heading: 'Nulvix v1.1.0 vs Geek Uninstaller (Free & Pro)',
      subtitle:
        'Side-by-side comparison of open-source availability, ETW monitoring, safety guardrails, and pricing.',
      caption: 'Feature comparison between Nulvix v1.1.0, Geek Uninstaller, and Windows Settings',
      competitorLabel: 'Geek Uninstaller (Free / Pro)',
      rows: [
        {
          feature: 'Licensing & Source Code',
          nulvix: '100% Free & Open Source (MIT)',
          iobit: 'Freeware / Closed Source',
          revo: 'Closed source ($24.95 Pro for key features)',
          windowsDefault: 'Proprietary OS Component',
        },
        {
          feature: 'Real-Time Installation Monitor',
          nulvix: 'Included Free (Driverless Windows ETW)',
          iobit: 'Pro tier only',
          revo: 'Requires Geek Pro upgrade',
          windowsDefault: 'Not supported',
        },
        {
          feature: 'Rollback & Safety Classifications',
          nulvix: '3-Tier SafetyGuard + 1-Click Quarantine Vault',
          iobit: 'Basic confirmation dialog',
          revo: 'Binary delete checklist without vault',
          windowsDefault: 'None',
        },
        {
          feature: 'Browser Extensions Manager',
          nulvix: 'Chrome, Edge, Brave & Firefox profiles included',
          iobit: 'Not included',
          revo: 'Manual outside tool',
          windowsDefault: 'Not supported',
        },
        {
          feature: 'Locked File & Process Unlocker',
          nulvix: 'Restart Manager + MoveFileExW built-in',
          iobit: 'Pro Force Removal',
          revo: 'Included (no Restart Manager handle tree)',
          windowsDefault: 'Fails with File In Use error',
        },
      ],
    },
    blocks: [
      {
        title: 'Why Power Users Switch From Geek Uninstaller to Nulvix',
        badge: 'Open-Source Advantage',
        description:
          'Geek Uninstaller pioneered lightweight cleanup, but key workflows like real-time install monitoring, batch removal, and thorough startup/browser tools are paywalled or omitted.',
        items: [
          'Driverless Live ETW Install Monitor included free out of the box',
          'Clean separation between Desktop Win32/MSI apps and Microsoft Store UWP/MSIX apps',
          'Verifiable C# / .NET 8 codebase auditable on GitHub with MIT licensing',
        ],
      },
    ],
    relatedLinks: [
      { path: '/revo-uninstaller-alternative', label: 'Compare vs Revo Uninstaller' },
      { path: '/bcuninstaller-alternative', label: 'Compare vs BCUninstaller' },
      { path: '/security', label: 'Verify Security & Signing' },
    ],
  },
  'bcuninstaller-alternative': {
    routeId: 'bcuninstaller-alternative',
    heading: 'Modern Open-Source Bulk Crap Uninstaller (BCUninstaller) Alternative',
    subtitle:
      'Love open-source accountability like BCUninstaller, but want a faster hardware-accelerated OLED UI, driverless ETW monitoring, multi-browser extension removal, and guided 3-tier SafetyGuard?',
    introNote:
      'Nulvix delivers lightweight native Windows discovery with minimal visual clutter and built-in rollback protection.',
    comparison: {
      heading: 'Nulvix v1.1.0 vs Bulk Crap Uninstaller (BCUninstaller)',
      subtitle:
        'See how Nulvix compares to BCUninstaller for everyday cleanup speed, UX clarity, and leftover safety.',
      caption: 'Feature comparison between Nulvix v1.1.0, BCUninstaller, and Windows Settings',
      competitorLabel: 'BCUninstaller',
      rows: [
        {
          feature: 'Interface & Visual Clarity',
          nulvix: 'OLED Dark WebView2 UI (Focused 6-Tab Flow)',
          iobit: 'Dense WinForms data grids',
          revo: 'WinForms multi-wizard dialogs',
          windowsDefault: 'Basic Settings list',
        },
        {
          feature: 'Install Change Tracking',
          nulvix: 'Built-in Driverless ETW + Snapshot Diff',
          iobit: 'External script / post-scan heuristic',
          revo: 'Static junk rating heuristics',
          windowsDefault: 'None',
        },
        {
          feature: 'SafetyGuard & Quarantine Undo',
          nulvix: '3-Tier SafetyGuard + Isolated Quarantine Vault',
          iobit: 'Color confidence warnings (no central undo vault)',
          revo: 'Registry .reg export only',
          windowsDefault: 'None',
        },
        {
          feature: 'Multi-Browser Extension Cleanup',
          nulvix: 'Chrome, Edge, Brave & Firefox disk audit included',
          iobit: 'Not primary focus',
          revo: 'Limited Store/Win32 catalog',
          windowsDefault: 'Not supported',
        },
        {
          feature: 'Setup Experience',
          nulvix: '56 MB Setup EXE or Portable ZIP',
          iobit: 'Installer or ZIP',
          revo: 'Installer or Portable',
          windowsDefault: 'Built-in OS',
        },
      ],
    },
    blocks: [
      {
        title: 'Faster Daily Workflows Without Overwhelming Complexity',
        badge: 'Human-Centered Design',
        description:
          'BCUninstaller excels at enterprise scriptability, while Nulvix focuses on fast, confident cleanup for developers, gamers, and IT admins who want crystal-clear previews.',
        items: [
          'Instant Desktop Win32 vs Microsoft Store UWP catalog separation',
          'Preview-first residual grading prevents deleting shared Visual C++ or system hives',
          'Quarantine & Undo tab makes every cleanup session reversible in one click',
        ],
      },
    ],
    relatedLinks: [
      { path: '/hibit-uninstaller-alternative', label: 'Compare vs HiBit Uninstaller' },
      { path: '/geek-uninstaller-alternative', label: 'Compare vs Geek Uninstaller' },
      { path: '/how-to-completely-uninstall-programs-windows', label: 'Complete Uninstall Guide' },
    ],
  },
  'hibit-alternative': {
    routeId: 'hibit-alternative',
    heading: 'Open-Source HiBit Uninstaller Alternative — Transparent MIT Cleanup',
    subtitle:
      'Compare Nulvix v1.1.0 against HiBit Uninstaller: replace closed-source utilities with verifiable C#/.NET code, driverless ETW install monitoring, and atomic Quarantine rollback.',
    introNote:
      'HiBit offers many bundled tweaks, whereas Nulvix concentrates on surgical, auditable software removal and system hygiene.',
    comparison: {
      heading: 'Nulvix v1.1.0 vs HiBit Uninstaller',
      subtitle:
        'Compare source transparency, leftover safety checks, browser extension management, and locked-file unlocking.',
      caption: 'Feature comparison between Nulvix v1.1.0, HiBit Uninstaller, and Windows Settings',
      competitorLabel: 'HiBit Uninstaller',
      rows: [
        {
          feature: 'Open-Source Auditability',
          nulvix: '100% Open Source (MIT on GitHub)',
          iobit: 'Closed Source Freeware',
          revo: 'Closed source proprietary binary',
          windowsDefault: 'Proprietary OS Component',
        },
        {
          feature: 'Real-Time ETW Tracing',
          nulvix: 'Driverless Live ETW Install Monitor',
          iobit: 'Basic install monitoring',
          revo: 'Snapshot monitor',
          windowsDefault: 'None',
        },
        {
          feature: 'SafetyGuard Leftover Grading',
          nulvix: 'Safe / Review / Protected 3-Tier Modal',
          iobit: 'Flat file/registry checkboxes',
          revo: 'Grouped tree without risk tiers',
          windowsDefault: 'None',
        },
        {
          feature: 'Recovery & Rollback',
          nulvix: 'Quarantine Vault (Files, Reg & Extensions)',
          iobit: 'Registry backup file',
          revo: 'Restore point + manual reg backup',
          windowsDefault: 'None',
        },
        {
          feature: 'Telemetry & Bundled Extras',
          nulvix: 'Clean single-purpose utility, no ads',
          iobit: 'Contains extra system tweak utilities',
          revo: 'Multiple extra optimization tabs',
          windowsDefault: 'Built into Settings',
        },
      ],
    },
    blocks: [
      {
        title: 'Surgical Uninstallation Without Closed-Source Shell Clutter',
        badge: 'MIT Open Source',
        description:
          'Security-conscious Windows users prefer inspecting exactly how elevated file and registry deletion tools work before running them.',
        items: [
          'Inspect every line of Deep Residual Scanner and SafetyGuard logic on GitHub',
          'SID-restricted Named Pipe IPC isolates elevated operations inside Nulvix.Helper.exe',
          'Full Restart Manager & MoveFileExW unlocker built cleanly into one focused tab',
        ],
      },
    ],
    relatedLinks: [
      { path: '/security', label: 'Nulvix Security Architecture' },
      { path: '/iobit-uninstaller-alternative', label: 'Compare vs IObit Uninstaller' },
      { path: '/uninstall-mcafee-norton-completely', label: 'Remove Stuck Antivirus Suites' },
    ],
  },
  'adobe-cc-guide': {
    routeId: 'adobe-cc-guide',
    heading: 'How to Completely Uninstall Adobe Creative Cloud & Clean Leftovers on Windows',
    subtitle:
      'Eliminate lingering CoreSync.exe, CCXProcess.exe, Node IPC services, gigabytes of hidden AppData caches, and broken Adobe Creative Cloud installers cleanly with Nulvix.',
    introNote:
      'Standard Windows Settings often refuses to uninstall Creative Cloud Desktop while Creative Cloud Libraries, CoreSync, or Premiere cache daemons hold open locks.',
    blocks: [
      {
        title: 'Common Adobe Leftovers & Background Services on Windows 10/11',
        badge: 'Target Paths',
        description:
          'Even after running the standard Adobe setup remover, multiple hidden folders and scheduled services often stay behind consuming SSD space.',
        items: [
          '%ProgramFiles%\\Adobe and %ProgramFiles(x86)%\\Common Files\\Adobe\\OOBE',
          '%LocalAppData%\\Adobe and %AppData%\\Adobe (Media Cache, CEP extensions, Cloud Sync)',
          '%ProgramData%\\Adobe\\SLStore and HKLM\\SOFTWARE\\Adobe licensing & uninstall entries',
        ],
      },
      {
        title: 'Resolving Creative Cloud Dependency & Process Locks',
        badge: 'Force & Unlocker',
        description:
          'Use Nulvix Force & Unlocker whenever CoreSync, AdobeIPCBroker, or CCXProcess prevent clean folder deletion.',
        items: [
          'Identifies exact locking process PIDs through Windows Restart Manager (rstrtmgr.dll)',
          'Queues stubborn DLL handlers for clean boot-time deletion via MoveFileExW',
          'Quarantines every cleaned Adobe folder so presets or brushes remain 1-click recoverable',
        ],
      },
    ],
    relatedLinks: [
      { path: '/fix-file-in-use-uninstall-windows', label: 'Fix File In Use Errors' },
      { path: '/how-to-completely-uninstall-programs-windows', label: 'General Uninstall Guide' },
      { path: '/uninstall-onedrive-windows-11', label: 'Remove OneDrive on Windows 11' },
    ],
  },
  'onedrive-guide': {
    routeId: 'onedrive-guide',
    heading: 'How to Uninstall OneDrive Completely on Windows 11 & Windows 10',
    subtitle:
      'Remove Microsoft OneDrive cleanly without risking personal desktop files, clean leftover %LocalAppData% folders, and clear orphaned File Explorer sidebar entries.',
    introNote:
      'Always unlink your OneDrive account first so local synced documents remain intact inside your user profile before purging app remnants.',
    blocks: [
      {
        title: 'Leftover OneDrive Paths & Explorer Namespace Keys Checked by Nulvix',
        badge: 'Safe Inspection',
        description:
          'Microsoft OneDrive places executables in user AppData and injects persistent CLSID pins inside the Windows File Explorer navigation pane.',
        items: [
          '%LocalAppData%\\Microsoft\\OneDrive and %ProgramData%\\Microsoft OneDrive caches',
          'HKCU\\Software\\Microsoft\\OneDrive configuration and startup Run values',
          'Orphaned Explorer NameSpace CLSID {018D5C66-4533-4307-9B53-224DE2ED1FE6} pins',
        ],
      },
      {
        title: 'Safe Removal Guardrails via 3-Tier SafetyGuard',
        badge: 'File Protection',
        description:
          'SafetyGuard distinguishes application binaries and registry clutter from your personal Documents/Desktop folder inside %UserProfile%.',
        items: [
          'Never auto-selects personal cloud cache folders outside known OneDrive binary paths',
          'Releases FileSyncShell64.dll Explorer locks via Restart Manager & MoveFileExW',
          'Archives all removed OneDrive configuration keys in Quarantine Vault',
        ],
      },
    ],
    relatedLinks: [
      { path: '/how-to-completely-uninstall-programs-windows', label: 'Windows 11 Uninstall Guide' },
      { path: '/uninstall-mcafee-norton-completely', label: 'Clean OEM Bloatware & AV' },
      { path: '/security', label: 'How SafetyGuard Protects Files' },
    ],
  },
  'riot-vanguard-guide': {
    routeId: 'riot-vanguard-guide',
    heading: 'How to Completely Uninstall Riot Vanguard, Valorant & Riot Client on Windows',
    subtitle:
      'Cleanly unload the vgk.sys kernel anti-cheat driver, remove Valorant and Riot Client in the proper dependency order, and wipe leftover AppData shader caches.',
    introNote:
      'Riot Client refuses removal while Valorant is still registered, and Valorant folders remain locked while Vanguard runs in the system tray.',
    blocks: [
      {
        title: 'Correct Uninstallation Sequence & Kernel Driver Handling',
        badge: 'vgc & vgk.sys',
        description:
          'Unload Vanguard first so file locks on C:\\Program Files\\Riot Vanguard release smoothly without unexpected blue screens or access errors.',
        items: [
          'Step 1: Exit Vanguard from tray or stop service vgc so vgk.sys releases handles',
          'Step 2: Uninstall Riot Vanguard -> Valorant -> Riot Client cleanly via Nulvix',
          'Step 3: Scan %LocalAppData%\\Riot Games, %ProgramData%\\Riot Games, and vgk.sys remnants',
        ],
      },
      {
        title: 'Boot-Time Cleanup for Locked Anti-Cheat Files',
        badge: 'MoveFileExW',
        description:
          'If kernel driver hooks keep vgk.sys locked until Windows restarts, Nulvix schedules safe removal on the next reboot.',
        items: [
          'Inspect locking handles directly inside Force & Unlocker before rebooting',
          'Use 1-click System Restore Point + Quarantine Vault prior to cleanup',
          'Verify clean ARP Uninstall registry keys so Valorant never appears as a phantom entry',
        ],
      },
    ],
    relatedLinks: [
      { path: '/fix-file-in-use-uninstall-windows', label: 'Unlock Stubborn Processes' },
      { path: '/uninstall-adobe-creative-cloud-completely', label: 'Uninstall Adobe Creative Cloud' },
      { path: '/changelog', label: 'See Nulvix v1.1.0 Changes' },
    ],
  },
  'antivirus-guide': {
    routeId: 'antivirus-guide',
    heading: 'How to Completely Uninstall McAfee & Norton Antivirus Remnants on Windows',
    subtitle:
      'Eliminate stubborn OEM-preinstalled security bloatware, background updaters, bundled browser extensions, and registry traces blocking Windows Defender.',
    introNote:
      'Even after Control Panel removal, pre-installed McAfee LiveSafe or Norton 360 suites commonly leave active updater tasks and Chrome/Edge extensions behind.',
    blocks: [
      {
        title: 'Hidden Antivirus Remnants & Browser Extensions',
        badge: 'Clean Sweep',
        description:
          'Nulvix surfaces both disk remnants and browser extensions introduced by OEM trial security suites.',
        items: [
          '%ProgramFiles%\\McAfee, %ProgramData%\\McAfee, and Symantec / Norton shared engines',
          'Orphaned HKLM\\SOFTWARE uninstall & shell extension entries slowing File Explorer',
          'Bundled McAfee WebAdvisor or Norton Safe Web extensions across Chrome, Edge, and Firefox',
        ],
      },
      {
        title: 'Why Force Unlocker & SafetyGuard Matter for Security Suites',
        badge: 'Balanced Cleanup',
        description:
          'Deleting random registry keys blindly can harm Windows Security Center. SafetyGuard grades every match cleanly.',
        items: [
          'Separates verified vendor paths (Safe) from shared framework entries (Review)',
          'Keeps core Windows Defender paths protected under Protected tier rules',
          'Quarantines deleted folders and .reg items for instant rollback if needed',
        ],
      },
    ],
    relatedLinks: [
      { path: '/how-to-remove-browser-extensions-windows', label: 'Remove Browser Extensions' },
      { path: '/fix-file-in-use-uninstall-windows', label: 'Fix Locked Antivirus DLLs' },
      { path: '/iobit-uninstaller-alternative', label: 'Compare vs IObit Uninstaller' },
    ],
  },
  'file-in-use-guide': {
    routeId: 'file-in-use-guide',
    heading: "Fix 'File In Use' Error When Uninstalling or Deleting Folders on Windows 11 & 10",
    subtitle:
      'Pinpoint the exact background process holding a locked DLL or folder with Windows Restart Manager (rstrtmgr.dll) inside Nulvix and finish stubborn removals cleanly.',
    introNote:
      'Seeing "The action cannot be completed because the folder or a file in it is open in another program" means an active handle—not OS corruption—is blocking cleanup.',
    blocks: [
      {
        title: 'How Windows Restart Manager Pinpoints Hidden Locks',
        badge: 'rstrtmgr.dll',
        description:
          'Instead of guessing processes in Task Manager or forcing a blind reboot, Nulvix Force & Unlocker asks Windows directly who owns each handle.',
        items: [
          'Queries native Windows Restart Manager sessions against locked EXEs, DLLs, and folders',
          'Displays human-readable process names and PIDs (Explorer shell hooks, tray updaters, browsers)',
          'Safely releases locking handles only for processes targeting the deleted app directory',
        ],
      },
      {
        title: 'When Kernel or Shell Locks Require MoveFileExW Boot Cleanup',
        badge: 'Guaranteed Removal',
        description:
          'For deeply hooked Explorer context-menu DLLs or anti-cheat drivers, Force & Unlocker schedules native Windows boot-time cleanup.',
        items: [
          'Registers MOVEFILE_DELAY_UNTIL_REBOOT via Win32 MoveFileExW before GUI shell initialization',
          'Logs every pending operation cleanly without installing permanent third-party drivers',
          'Works seamlessly alongside Nulvix Deep Residual Scanner and Quarantine Vault',
        ],
      },
    ],
    relatedLinks: [
      { path: '/uninstall-riot-vanguard-valorant', label: 'Uninstall Riot Vanguard' },
      { path: '/uninstall-adobe-creative-cloud-completely', label: 'Uninstall Adobe Creative Cloud' },
      { path: '/security', label: 'SID-Restricted Helper Architecture' },
    ],
  },
};
