import type { RouteId } from '../config/routes.ts';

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
      question: 'Is ZeroTrace truly free and open source without hidden upsells?',
      answer:
        'Yes. ZeroTrace v1.0.3 is 100% free and open source under the MIT License. There are no Pro tiers, no nag popups, no bundled offers, and zero telemetry.',
    },
    {
      question: 'Do I need to install Node.js, npm, or the .NET runtime to run ZeroTrace?',
      answer:
        'No. Download ZeroTrace-Setup-v1.0.3.exe (~56 MB) and run the installer. ZeroTrace is a fully self-contained Windows x64 application with .NET 8, embedded WebView2 UI, and anti-tamper protection bundled. No technical setup, Node.js, or npm required.',
    },
    {
      question: 'How does ZeroTrace prevent accidental deletion of critical Windows files?',
      answer:
        'ZeroTrace uses a preview-first Deep Residual Scanner with a 3-tier SafetyGuard (Safe, Review, Protected) plus a Quarantine Vault for 1-click rollback and optional System Restore Point creation.',
    },
    {
      question: 'How does the Live ETW Install Monitor work without a kernel driver?',
      answer:
        'ZeroTrace leverages built-in Event Tracing for Windows (ETW) sessions to record file, registry, and service changes during new software setups without installing any third-party kernel driver.',
    },
  ],
  'revo-alternative': [
    {
      question: 'Why choose ZeroTrace as a Revo Uninstaller alternative?',
      answer:
        'ZeroTrace provides core features many users upgrade for—such as real-time ETW install monitoring, Windows Store/UWP app separation, multi-browser extension removal, and Force Unlocker—completely free and open source.',
    },
    {
      question: 'Does ZeroTrace run portably without installing background services?',
      answer:
        'Yes. ZeroTrace runs from an extracted portable ZIP with zero permanent background services. Elevated privileges are requested on demand only for ZeroTrace.Helper.exe over a SID-restricted Named Pipe.',
    },
    {
      question: 'Can I undo an uninstallation if something goes wrong?',
      answer:
        'Yes. Every residual file and registry key removed by ZeroTrace is stored in an isolated Quarantine Vault for 1-click rollback, alongside optional Windows System Restore Point creation.',
    },
  ],
  'iobit-alternative': [
    {
      question: 'What makes ZeroTrace a cleaner IObit Uninstaller alternative?',
      answer:
        'Unlike ad-supported freemium uninstallers, ZeroTrace contains zero promotional popups, zero bundleware, zero telemetry, and zero persistent background tray daemons.',
    },
    {
      question: 'Can ZeroTrace remove stubborn locked programs and browser extensions?',
      answer:
        'Yes. ZeroTrace combines Windows Restart Manager process unlocking and boot-time MoveFileExW cleanup with multi-profile extension management for Chrome, Edge, Brave, and Firefox.',
    },
    {
      question: 'Is ZeroTrace safe to verify before running?',
      answer:
        'Yes. The full C#/.NET and React/WebView2 source code is published on GitHub under the MIT License so anyone can audit how ZeroTrace scans, quarantines, and removes software.',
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
        'Yes. ZeroTrace displays a preview-first cleanup modal categorized into Safe, Review, and Protected tiers so you inspect every file and registry key before confirming.',
    },
    {
      question: 'How does ZeroTrace handle files locked by background processes?',
      answer:
        'ZeroTrace uses the Force Uninstaller and Windows Restart Manager (rstrtmgr.dll) to detect and close locking processes or schedule boot-time deletion via MoveFileExW.',
    },
  ],
  'extensions-guide': [
    {
      question: 'Which browsers does ZeroTrace Extension Manager support?',
      answer:
        'ZeroTrace scans and manages extensions across Google Chrome, Microsoft Edge, Brave, and Mozilla Firefox, including multiple user profiles on Windows 10 and 11.',
    },
    {
      question: 'Are removed browser extensions backed up in case I need one back?',
      answer:
        'Yes. Removed extensions are backed up to the Quarantine Vault so you can restore them in one click if needed.',
    },
    {
      question: 'Can I see how much disk space an extension uses before removing it?',
      answer:
        'Yes. ZeroTrace calculates the on-disk footprint for each detected extension across browser profiles before you select items for removal.',
    },
  ],
};

const HOW_TO_GUIDES: Record<'uninstall-guide' | 'extensions-guide', HowToGuideEntry> = {
  'uninstall-guide': {
    name: 'How to Completely Uninstall Programs on Windows 10 & 11 with ZeroTrace',
    description:
      'Remove desktop Win32 and Windows Store UWP apps along with AppData, ProgramData, and Registry leftovers using ZeroTrace v1.0.3.',
    totalTime: 'PT3M',
    image: '/images/04-residual-cleanup-modal.png',
    tools: ['ZeroTrace Uninstaller v1.0.3 (Windows x64 Setup Installer)'],
    supplies: ['Windows 10 (1903+) or Windows 11 (x64)'],
    steps: [
      {
        name: 'Install and launch ZeroTrace',
        text: 'Download ZeroTrace-Setup-v1.0.3.exe from official GitHub Releases and run the setup wizard. ZeroTrace launches immediately without extra dependencies.',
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
      'Audit disk usage and cleanly remove unwanted browser extensions across multiple Windows browser profiles using ZeroTrace v1.0.3.',
    totalTime: 'PT2M',
    image: '/images/03-browser-extensions.png',
    tools: ['ZeroTrace Uninstaller v1.0.3 (Windows x64 Portable ZIP)'],
    supplies: ['Google Chrome, Microsoft Edge, Brave, or Mozilla Firefox on Windows'],
    steps: [
      {
        name: 'Launch ZeroTrace and open Browser Extensions',
        text: 'Open ZeroTrace.exe and select the Browser Extensions tab from the left sidebar to scan installed profiles.',
        image: '/images/03-browser-extensions.png',
      },
      {
        name: 'Filter by browser or user profile and inspect footprint',
        text: 'Inspect extensions detected across Chrome, Edge, Brave, and Firefox along with their profile source and on-disk storage footprint.',
        image: '/images/03-browser-extensions.png',
      },
      {
        name: 'Close browser locks and remove selected extensions',
        text: 'Select unwanted extensions and trigger cleanup. ZeroTrace safely removes extension folders and references while writing a backup to Quarantine.',
        image: '/images/06-quarantine-undo.png',
      },
      {
        name: 'Restore anytime from Quarantine & Undo',
        text: 'If an extension was removed by mistake, visit Quarantine & Undo inside ZeroTrace to restore it in one click.',
        image: '/images/06-quarantine-undo.png',
      },
    ],
  },
};

export function getRouteFaqs(routeId: RouteId): readonly FaqEntry[] {
  return ROUTE_FAQS[routeId];
}

export function getRouteHowTo(
  routeId: 'uninstall-guide' | 'extensions-guide',
): HowToGuideEntry {
  return HOW_TO_GUIDES[routeId];
}
