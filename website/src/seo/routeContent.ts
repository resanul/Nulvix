import type { HowToRouteId, RouteId } from '../config/routes.ts';

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface HowToStepEntry {
  name: string;
  text: string;
  image?: string;
}

export interface HowToGuideEntry {
  name: string;
  description: string;
  totalTime: string;
  image: string;
  tools: string[];
  supplies: string[];
  steps: HowToStepEntry[];
}

const ROUTE_FAQS: Record<RouteId, readonly FaqEntry[]> = {
  home: [
    {
      question: 'Is Nulvix truly free and open source without hidden upsells?',
      answer:
        'Yes. Nulvix v1.0.6 is 100% free and open source under the MIT License. There are no Pro tiers, no nag popups, no bundled offers, and no telemetry.',
    },
    {
      question: 'Do I need to install Node.js, npm, or the .NET runtime to run Nulvix?',
      answer:
        'No. Download Nulvix-Setup-v1.0.6.exe (~56 MB) and run the installer. Nulvix is a fully self-contained Windows x64 application with .NET 8, embedded WebView2 UI, and anti-tamper protection bundled. No technical setup, Node.js, or npm required.',
    },
    {
      question: 'How does Nulvix prevent accidental deletion of critical Windows files?',
      answer:
        'Nulvix uses a preview-first Deep Residual Scanner with a 3-tier SafetyGuard (Safe, Review, Protected) plus a Quarantine Vault for 1-click rollback and optional System Restore Point creation.',
    },
    {
      question: 'How does the Live ETW Install Monitor work without a kernel driver?',
      answer:
        'Nulvix leverages built-in Event Tracing for Windows (ETW) sessions to record file, registry, and service changes during new software setups without installing any third-party kernel driver.',
    },
  ],
  'revo-alternative': [
    {
      question: 'Why choose Nulvix as a Revo Uninstaller alternative?',
      answer:
        'Nulvix provides core features many users upgrade for—such as real-time ETW install monitoring, Windows Store/UWP app separation, multi-browser extension removal, and Force Unlocker—completely free and open source.',
    },
    {
      question: 'Does Nulvix run portably without installing background services?',
      answer:
        'Yes. Nulvix runs from an extracted portable ZIP with no permanent background services. Elevated privileges are requested on demand only for Nulvix.Helper.exe over a SID-restricted Named Pipe.',
    },
    {
      question: 'Can I undo an uninstallation if something goes wrong?',
      answer:
        'Yes. Every residual file and registry key removed by Nulvix is stored in an isolated Quarantine Vault for 1-click rollback, alongside optional Windows System Restore Point creation.',
    },
  ],
  'iobit-alternative': [
    {
      question: 'What makes Nulvix a cleaner IObit Uninstaller alternative?',
      answer:
        'Unlike ad-supported freemium uninstallers, Nulvix contains no promotional popups, no bundleware, no telemetry, and no persistent background tray daemons.',
    },
    {
      question: 'Can Nulvix remove stubborn locked programs and browser extensions?',
      answer:
        'Yes. Nulvix combines Windows Restart Manager process unlocking and boot-time MoveFileExW cleanup with multi-profile extension management for Chrome, Edge, Brave, and Firefox.',
    },
    {
      question: 'Is Nulvix safe to verify before running?',
      answer:
        'Yes. The full C#/.NET and React/WebView2 source code is published on GitHub under the MIT License so anyone can audit how Nulvix scans, quarantines, and removes software.',
    },
  ],
  'uninstall-guide': [
    {
      question: 'Why does Windows Settings leave leftover files and registry keys behind?',
      answer:
        'Standard vendor uninstallers often skip user-specific AppData, ProgramData, cache folders, and orphaned registry entries, which accumulate over time.',
    },
    {
      question: 'Should I run a Deep Residual Scan before deleting leftovers?',
      answer:
        'Yes. Nulvix displays a preview-first cleanup modal categorized into Safe, Review, and Protected tiers so you inspect every file and registry key before confirming.',
    },
    {
      question: 'How does Nulvix handle files locked by background processes?',
      answer:
        'Nulvix uses the Force Uninstaller and Windows Restart Manager (rstrtmgr.dll) to detect and close locking processes or schedule boot-time deletion via MoveFileExW.',
    },
  ],
  'extensions-guide': [
    {
      question: 'Which browsers does Nulvix Extension Manager support?',
      answer:
        'Nulvix scans and manages extensions across Google Chrome, Microsoft Edge, Brave, and Mozilla Firefox, including multiple user profiles on Windows 10 and 11.',
    },
    {
      question: 'Are removed browser extensions backed up in case I need one back?',
      answer:
        'Yes. Removed extensions are backed up to the Quarantine Vault so you can restore them in one click if needed.',
    },
      {
        question: 'Can I see how much disk space an extension uses before removing it?',
        answer:
          'Yes. Nulvix calculates the on-disk footprint for each detected extension across browser profiles before you select items for removal.',
      },
    ],
    security: [
      {
        question: 'How does Nulvix protect its binaries against tampering?',
        answer:
          'Core .NET assemblies are Strong-Name signed with RSA (`Nulvix.snk`), hardened against casual decompilation, and verified at startup by IntegrityGuard (`SHA-256` manifest and Authenticode/file checks).',
      },
      {
        question: 'Why does Nulvix run un-elevated until cleanup is triggered?',
        answer:
          'Nulvix follows least-privilege separation: the WebView2 desktop shell runs as a standard user and launches Nulvix.Helper.exe on demand over a SID-restricted Named Pipe only when elevated cleanup is required.',
      },
      {
        question: 'What does the 3-tier SafetyGuard protect against?',
        answer:
          'SafetyGuard classifies every candidate residual path into Safe, Review, or Protected tiers and blocks destructive writes targeting SystemRoot, WinSxS, ProgramData package caches, or critical Windows hives.',
      },
    ],
    changelog: [
      {
        question: 'What changed in Nulvix v1.0.6?',
        answer:
          'Nulvix v1.0.6 upgraded adaptive Light and Dark mode contrast across Settings, Cryptographic Signature verification cards, Extension Badges, and Modals using `light-dark()` semantic tokens, widened the sidebar so "Browser Extensions" never truncates, and shipped `Nulvix-Setup-v1.0.6.exe`.',
      },
      {
        question: 'Can I still download the portable Windows x64 ZIP build?',
        answer:
          'Yes. Every GitHub Release publishes both the signed `Nulvix-Setup-v1.0.6.exe` wizard and the self-contained `Nulvix-win-x64.zip` portable archive with checksums.',
      },
      {
        question: 'Does upgrading from an older version preserve Quarantine backups?',
        answer:
          'Yes. Quarantine metadata and atomic rollback snapshots are stored in `%LocalAppData%\\Nulvix\\Quarantine`, so upgrading Setup or portable builds keeps previous undo entries intact.',
      },
    ],
    'geek-alternative': [
      {
        question: 'What features does Nulvix offer free compared to Geek Uninstaller Pro?',
        answer:
          'While Geek Uninstaller reserves real-time installation monitoring, batch removal, and browser cleanup for its Pro edition, Nulvix includes driverless ETW install tracking, Windows Store separation, extension cleanup, Force Unlocker, and Quarantine rollback free under the MIT License.',
      },
      {
        question: 'Is Nulvix open source unlike Geek Uninstaller?',
        answer:
          'Yes. Geek Uninstaller is closed-source freeware, whereas the complete C#/.NET 8 engine and React/WebView2 frontend of Nulvix are open source on GitHub.',
      },
      {
        question: 'Does Nulvix require permanent background services?',
        answer:
          'No. Nulvix exits completely when closed and invokes elevated cleanup on demand via `Nulvix.Helper.exe` without installing background services or kernel drivers.',
      },
    ],
    'bcuninstaller-alternative': [
      {
        question: 'How does Nulvix differ from Bulk Crap Uninstaller (BCUninstaller)?',
        answer:
          'Both are free and MIT-style open source, but Nulvix prioritizes a fast dark-mode WebView2 UI, real-time ETW install tracing, multi-profile browser extension management, and an interactive 3-tier SafetyGuard modal rather than dense WinForms tables.',
      },
      {
        question: 'Does Nulvix still support UWP / Microsoft Store apps and Win32 MSI installers?',
        answer:
          'Yes. Nulvix enumerates Win32 ARP registry entries, MSI installers, Winget packages, and Windows Store UWP/MSIX packages cleanly in separated tabs.',
      },
      {
        question: 'How does Nulvix prevent accidental over-deletion of shared folders?',
        answer:
          'Instead of auto-checking aggressive wildcard matches, Nulvix separates items into Safe, Review, and Protected tiers and writes every removed item to an isolated Quarantine Vault.',
      },
    ],
    'hibit-alternative': [
      {
        question: 'Why pick Nulvix over HiBit Uninstaller?',
        answer:
          'Nulvix is 100% open source on GitHub, runs without closed-source shell extensions, traces installations via driverless Windows ETW sessions, and backs up deletions to a transaction-tracked Quarantine Vault.',
      },
      {
        question: 'Can Nulvix force-delete locked DLLs just like HiBit?',
        answer:
          'Yes. Nulvix includes Force & Unlocker backed by Windows Restart Manager (`rstrtmgr.dll`) to release file locks and `MoveFileExW` scheduling for boot-time cleanup.',
      },
      {
        question: 'Is there a portable version or Setup EXE?',
        answer:
          'Both options are built via GitHub Actions on every release tag: one-click `Nulvix-Setup-v1.0.6.exe` and `Nulvix-win-x64.zip`.',
      },
    ],
    'adobe-cc-guide': [
      {
        question: 'Why does Adobe Creative Cloud refuse to uninstall cleanly from Windows Settings?',
        answer:
          'Adobe runs interdependent background processes (`CoreSync.exe`, `CCXProcess.exe`, `AdobeIPCBroker.exe`, and `AGMService`) that lock Program Files directories and prevent the native uninstaller from finishing while apps are referenced.',
      },
      {
        question: 'Which leftover Adobe folders does Nulvix scan and preview safely?',
        answer:
          'After running the native Adobe uninstaller, Nulvix inspects `%ProgramFiles%\\Adobe`, `%ProgramFiles(x86)%\\Common Files\\Adobe`, `%ProgramData%\\Adobe`, and `%LocalAppData%\\Adobe` inside the 3-tier SafetyGuard modal.',
      },
      {
        question: 'Can I recover Creative Cloud preferences if I delete too much?',
        answer:
          'Yes. Every file and registry key removed via Nulvix is archived in the Quarantine Vault so you can restore settings or brushes with 1 click.',
      },
    ],
    'onedrive-guide': [
      {
        question: 'How can I uninstall Microsoft OneDrive completely on Windows 11 without breaking personal files?',
        answer:
          'Pause syncing and unlink your account in OneDrive Settings first so your cloud/local folder stays safe under `%UserProfile%\\OneDrive`, then uninstall `Microsoft OneDrive` cleanly in Nulvix and review leftover AppData/shell pins.',
      },
      {
        question: 'Why does Windows 11 sometimes re-add OneDrive after an update?',
        answer:
          'Cumulative Windows updates can trigger `OneDriveSetup.exe` from `SysWOW64` or leave Explorer namespace GUID registry keys (`{018D5C66-4533-4307-9B53-224DE2ED1FE6}`) intact unless those remnants are cleaned.',
      },
      {
        question: 'Does Nulvix protect Windows system files during OneDrive cleanup?',
        answer:
          'Yes. SafetyGuard marks protected OS binaries appropriately while safely quarantining orphaned user-profile OneDrive folders and explorer CLSID remnants.',
      },
    ],
    'riot-vanguard-guide': [
      {
        question: 'Why is a normal uninstall unable to remove Riot Vanguard (`vgk.sys`)?',
        answer:
          'Riot Vanguard loads a kernel-mode driver (`vgk.sys`) and user-mode service (`vgc`) at boot, keeping handles open inside `C:\\Program Files\\Riot Vanguard` until exited from the tray or stopped via Force Unlocker.',
      },
      {
        question: 'What is the safest order to remove Valorant, Riot Vanguard, and Riot Client?',
        answer:
          'Exit Riot Vanguard from the system tray (`vgc` stop), uninstall Riot Vanguard first, then uninstall Valorant, and finally uninstall Riot Client followed by a Deep Residual Scan in Nulvix.',
      },
      {
        question: 'Will Nulvix clean leftover `%LocalAppData%\\Riot Games` and crash dumps?',
        answer:
          'Yes. Nulvix previews leftover Riot Games folders, shader caches, and registry Uninstall keys in its Safe/Review modal and moves removed items into Quarantine.',
      },
    ],
    'antivirus-guide': [
      {
        question: 'Why do McAfee and Norton stay stuck or keep background updaters after standard uninstallation?',
        answer:
          'OEM-bundled security suites install tamper-protected services, browser extensions, and scheduled tasks across `ProgramData`, `AppData`, and `HKLM\\SOFTWARE` that survive basic MSI removal.',
      },
      {
        question: 'How does Nulvix handle locked antivirus DLLs and shell extensions?',
        answer:
          'First run the vendor uninstaller via Nulvix; then inspect flagged `McAfee` / `Norton` leftovers in the preview modal and use Force & Unlocker (`Restart Manager` + boot-time `MoveFileExW`) for locked files.',
      },
      {
        question: 'Does Nulvix also remove unwanted McAfee/Norton browser extensions?',
        answer:
          'Yes. Open the Browser Extensions tab in Nulvix to remove WebAdvisor or Norton Safe Web add-ons across Chrome, Edge, Brave, and Firefox simultaneously.',
      },
    ],
    'file-in-use-guide': [
      {
        question: 'What causes "The action cannot be completed because the folder or a file in it is open in another program" in Windows 11?',
        answer:
          'An active background service, Explorer thumbnail handler, shell extension DLL, or tray process still holds an open Win32 file handle inside the application folder.',
      },
      {
        question: 'How does Nulvix Force Unlocker safely release locked files?',
        answer:
          'Nulvix queries the native Windows Restart Manager (`rstrtmgr.dll`) to pinpoint the exact PIDs locking the path so you can release them selectively, or queues stubborn locks for boot-time deletion via `MoveFileExW`.',
      },
      {
        question: 'Is Force Unlocker safer than killing random processes in Task Manager?',
        answer:
          'Yes. Rather than guessing which process holds a DLL lock, Nulvix shows the exact locking executable and archives deleted leftovers into Quarantine Vault for 1-click rollback.',
      },
    ],
};

const HOW_TO_GUIDES: Record<HowToRouteId, HowToGuideEntry> = {
  'uninstall-guide': {
    name: 'How to Completely Uninstall Programs on Windows 10 & 11 with Nulvix',
    description:
      'Remove desktop Win32 and Windows Store UWP apps along with AppData, ProgramData, and Registry leftovers using Nulvix v1.0.6.',
    totalTime: 'PT3M',
    image: '/images/04-residual-cleanup-modal.png',
    tools: ['Nulvix Uninstaller v1.0.6 (Windows x64 Setup Installer)'],
    supplies: ['Windows 10 (1903+) or Windows 11 (x64)'],
    steps: [
      {
        name: 'Install and launch Nulvix',
        text: 'Download Nulvix-Setup-v1.0.6.exe from official GitHub Releases and run the setup wizard. Nulvix launches immediately without extra dependencies.',
        image: '/images/01-programs.png',
      },
      {
        name: 'Select the Win32 or Windows Store app to uninstall',
        text: 'Locate the program in Desktop Programs (Win32/MSI) or switch to Windows Apps (UWP/MSIX) where third-party apps are cleanly separated from OS packages.',
        image: '/images/02-windows-apps.png',
      },
      {
        name: 'Review leftovers in the 3-tier SafetyGuard modal',
        text: 'Run the native uninstaller, then inspect AppData, ProgramData, and Registry leftovers grouped into Safe, Review, and Protected tiers before confirming cleanup.',
        image: '/images/04-residual-cleanup-modal.png',
      },
      {
        name: 'Unlock locked files or roll back via Quarantine if needed',
        text: 'Use Force & Unlocker (Restart Manager / MoveFileExW) for stubborn locked files, or open Quarantine & Undo to restore quarantined entries in 1 click.',
        image: '/images/06-quarantine-undo.png',
      },
    ],
  },
  'extensions-guide': {
    name: 'How to Remove Browser Extensions on Windows Across Chrome, Edge, Brave & Firefox',
    description:
      'Audit disk usage and cleanly remove unwanted browser extensions across multiple Windows browser profiles using Nulvix v1.0.6.',
    totalTime: 'PT2M',
    image: '/images/03-browser-extensions.png',
    tools: ['Nulvix Uninstaller v1.0.6 (Windows x64 Portable ZIP)'],
    supplies: ['Google Chrome, Microsoft Edge, Brave, or Mozilla Firefox on Windows'],
    steps: [
      {
        name: 'Launch Nulvix and open Browser Extensions',
        text: 'Open Nulvix.exe and select the Browser Extensions tab from the left sidebar to scan installed profiles.',
        image: '/images/03-browser-extensions.png',
      },
      {
        name: 'Filter by browser or user profile and inspect footprint',
        text: 'Inspect extensions detected across Chrome, Edge, Brave, and Firefox along with their profile source and on-disk storage footprint.',
        image: '/images/03-browser-extensions.png',
      },
      {
        name: 'Close browser locks and remove selected extensions',
        text: 'Select unwanted extensions and trigger cleanup. Nulvix safely removes extension folders and references while writing a backup to Quarantine.',
        image: '/images/06-quarantine-undo.png',
      },
      {
        name: 'Restore anytime from Quarantine & Undo',
        text: 'If an extension was removed by mistake, visit Quarantine & Undo inside Nulvix to restore it in one click.',
        image: '/images/06-quarantine-undo.png',
      },
    ],
  },
  'adobe-cc-guide': {
    name: 'How to Completely Uninstall Adobe Creative Cloud & Clean Leftovers on Windows',
    description:
      'Stop Adobe CoreSync and CCXProcess locks, uninstall Creative Cloud, and safely clean leftover AppData, ProgramData, and Registry keys with Nulvix.',
    totalTime: 'PT5M',
    image: '/images/04-residual-cleanup-modal.png',
    tools: ['Nulvix Uninstaller v1.0.6 (Windows x64)'],
    supplies: ['Windows 10 (1903+) or Windows 11 (x64)'],
    steps: [
      {
        name: 'Close Adobe background processes and uninstall Adobe apps',
        text: 'Sign out and uninstall individual Photoshop, Premiere, or Illustrator apps inside Nulvix Desktop Programs first, then target Adobe Creative Cloud Desktop.',
        image: '/images/01-programs.png',
      },
      {
        name: 'Scan leftover Adobe folders with Deep Residual Scanner',
        text: 'After the native uninstaller finishes, review %LocalAppData%\\Adobe, %ProgramData%\\Adobe, and Common Files leftovers graded by 3-tier SafetyGuard.',
        image: '/images/04-residual-cleanup-modal.png',
      },
      {
        name: 'Release locked CoreSync or IPCBroker handles with Force Unlocker',
        text: 'If CoreSync.exe or AdobeIPCBroker locks a DLL, open Force & Unlocker in Nulvix to identify the locking PID via Restart Manager or schedule boot cleanup via MoveFileExW.',
        image: '/images/07-force-unlocker.png',
      },
      {
        name: 'Verify Quarantine backup and clean Browser Extensions if present',
        text: 'Check Quarantine & Undo to confirm every deleted Adobe remnant is recoverable, then clear any bundled Adobe Acrobat browser extensions in Browser Extensions.',
        image: '/images/06-quarantine-undo.png',
      },
    ],
  },
  'onedrive-guide': {
    name: 'How to Completely Uninstall Microsoft OneDrive on Windows 11 & Windows 10',
    description:
      'Unlink Microsoft OneDrive safely without losing local files, run native removal inside Nulvix, and purge AppData and Explorer namespace leftovers.',
    totalTime: 'PT4M',
    image: '/images/02-windows-apps.png',
    tools: ['Nulvix Uninstaller v1.0.6 (Windows x64)'],
    supplies: ['Windows 10 or Windows 11 (x64)'],
    steps: [
      {
        name: 'Unlink OneDrive account before uninstalling',
        text: 'Right-click the OneDrive cloud tray icon, open Settings > Account > Unlink this PC so your cloud sync stops cleanly while local files remain untouched.',
        image: '/images/01-programs.png',
      },
      {
        name: 'Remove Microsoft OneDrive from Nulvix Desktop Programs',
        text: 'Locate Microsoft OneDrive in Nulvix, optionally enable Create System Restore Point, and run Uninstall.',
        image: '/images/02-windows-apps.png',
      },
      {
        name: 'Preview leftover AppData & Explorer namespace registry keys',
        text: 'Inspect %LocalAppData%\\Microsoft\\OneDrive and HKCU CLSID sidebar leftovers inside Nulvix 3-tier SafetyGuard before clicking Clean Selected.',
        image: '/images/04-residual-cleanup-modal.png',
      },
      {
        name: 'Unlock Explorer shell locks if files remain open',
        text: 'If FileSyncShell64.dll is locked by explorer.exe, use Nulvix Force & Unlocker (Restart Manager / MoveFileExW) to finalize cleanup cleanly.',
        image: '/images/07-force-unlocker.png',
      },
    ],
  },
  'riot-vanguard-guide': {
    name: 'How to Completely Uninstall Riot Vanguard, Valorant & Riot Client on Windows',
    description:
      'Safely exit the Riot Vanguard vgc/vgk driver service, remove Valorant and Riot Client, and purge leftover game caches and Registry keys with Nulvix.',
    totalTime: 'PT4M',
    image: '/images/07-force-unlocker.png',
    tools: ['Nulvix Uninstaller v1.0.6 (Windows x64)'],
    supplies: ['Windows 10 or Windows 11 (x64)'],
    steps: [
      {
        name: 'Exit Riot Vanguard from the Windows system tray',
        text: 'Right-click the Riot Vanguard tray icon and select Exit Vanguard (and allow administrator confirmation) to unload vgk.sys before uninstalling.',
        image: '/images/01-programs.png',
      },
      {
        name: 'Uninstall Riot Vanguard, then Valorant, then Riot Client',
        text: 'Remove Riot Vanguard first inside Nulvix Desktop Programs, followed by Valorant and Riot Client so dependencies do not block uninstallation.',
        image: '/images/07-force-unlocker.png',
      },
      {
        name: 'Purge %LocalAppData%\\Riot Games and Registry leftovers',
        text: 'Use Nulvix Deep Residual Scanner to preview crash logs, Riot Client metadata, and Uninstall registry remnants under Safe & Review tiers.',
        image: '/images/04-residual-cleanup-modal.png',
      },
      {
        name: 'Clear any kernel-locked leftover files at next reboot',
        text: 'If C:\\Program Files\\Riot Vanguard\\vgk.sys stays locked, queue MoveFileExW boot-time removal inside Force & Unlocker and reboot once.',
        image: '/images/06-quarantine-undo.png',
      },
    ],
  },
  'antivirus-guide': {
    name: 'How to Completely Uninstall McAfee & Norton Antivirus Remnants on Windows',
    description:
      'Remove stubborn OEM-installed McAfee and Norton services, locked DLLs, browser extensions, and registry traces cleanly using Nulvix v1.0.6.',
    totalTime: 'PT5M',
    image: '/images/04-residual-cleanup-modal.png',
    tools: ['Nulvix Uninstaller v1.0.6 (Windows x64)'],
    supplies: ['Windows 10 or Windows 11 (x64)'],
    steps: [
      {
        name: 'Trigger the primary McAfee or Norton uninstaller inside Nulvix',
        text: 'Locate the security suite under Desktop Programs in Nulvix and initiate uninstallation with optional System Restore Point enabled.',
        image: '/images/01-programs.png',
      },
      {
        name: 'Audit surviving AppData, ProgramData, and Registry traces',
        text: 'Inspect ProgramData and HKLM/HKCU registry remnants surfaced by Nulvix 3-tier SafetyGuard while leaving core Windows Defender keys untouched.',
        image: '/images/04-residual-cleanup-modal.png',
      },
      {
        name: 'Remove bundled WebAdvisor or Safe Web browser extensions',
        text: 'Switch to the Browser Extensions tab in Nulvix to remove bundled antivirus add-ons across Chrome, Edge, Brave, and Firefox profiles.',
        image: '/images/03-browser-extensions.png',
      },
      {
        name: 'Clear locked security shell DLLs with Force & Unlocker',
        text: 'Target any stubborn antivirus directory using Force & Unlocker to resolve Restart Manager locks or schedule clean MoveFileExW removal.',
        image: '/images/07-force-unlocker.png',
      },
    ],
  },
  'file-in-use-guide': {
    name: "How to Fix 'File In Use' Errors When Uninstalling or Deleting Folders on Windows",
    description:
      'Use Windows Restart Manager process detection and MoveFileExW boot-time queueing inside Nulvix Force Unlocker to delete stubborn locked software folders.',
    totalTime: 'PT2M',
    image: '/images/07-force-unlocker.png',
    tools: ['Nulvix Uninstaller v1.0.6 (Force & Unlocker module)'],
    supplies: ['Windows 10 or Windows 11 (x64)'],
    steps: [
      {
        name: 'Identify the locked folder triggering File In Use',
        text: 'Note the exact directory in Program Files or AppData where Windows displays "The action cannot be completed because the file is open".',
        image: '/images/01-programs.png',
      },
      {
        name: 'Inspect open file handles via Nulvix Force & Unlocker',
        text: 'Open the Force & Unlocker tab inside Nulvix and select the locked folder or stubborn executable to query Windows Restart Manager (rstrtmgr.dll).',
        image: '/images/07-force-unlocker.png',
      },
      {
        name: 'Release locking background processes cleanly',
        text: 'Review every reported locking process PID and terminate or release locks safely so normal cleanup completes without closing unrelated apps.',
        image: '/images/04-residual-cleanup-modal.png',
      },
      {
        name: 'Queue stubborn kernel locks with MoveFileExW + Quarantine',
        text: 'For OS-held or shell-hooked DLLs, choose boot-time MoveFileExW scheduling while retaining recovery visibility in Quarantine & Undo.',
        image: '/images/06-quarantine-undo.png',
      },
    ],
  },
};

export function getRouteFaqs(routeId: RouteId): readonly FaqEntry[] {
  return ROUTE_FAQS[routeId];
}

export function getRouteHowTo(routeId: HowToRouteId): HowToGuideEntry {
  return HOW_TO_GUIDES[routeId];
}
