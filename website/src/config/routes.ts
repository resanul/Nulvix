export type HowToRouteId =
  | 'uninstall-guide'
  | 'extensions-guide'
  | 'adobe-cc-guide'
  | 'onedrive-guide'
  | 'riot-vanguard-guide'
  | 'antivirus-guide'
  | 'file-in-use-guide';

export type RouteId =
  | 'home'
  | 'revo-alternative'
  | 'iobit-alternative'
  | 'geek-alternative'
  | 'bcuninstaller-alternative'
  | 'hibit-alternative'
  | 'security'
  | 'changelog'
  | HowToRouteId;

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface RouteMeta {
  id: RouteId;
  path: string;
  title: string;
  description: string;
  keywords: string[];
  ogImage: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  breadcrumbs: BreadcrumbItem[];
}

export const ROUTES: readonly RouteMeta[] = [
  {
    id: 'home',
    path: '/',
    title: 'Nulvix — Best Free, Open-Source Windows Uninstaller (v1.0.7)',
    description:
      'Free, open-source Windows 10 & 11 uninstaller without bloat. 1-click Setup EXE with browser extension cleaner, ETW monitor & 1-click rollback.',
    keywords: [
      'best windows uninstaller',
      'free windows uninstaller',
      'open-source uninstaller',
      'clean uninstaller without bloat',
      'windows 10 uninstaller',
      'windows 11 uninstaller',
      'portable windows uninstaller',
      'nulvix uninstaller',
    ],
    ogImage: '/images/og-cover.png',
    changefreq: 'weekly',
    priority: '1.0',
    breadcrumbs: [{ name: 'Home', path: '/' }],
  },
  {
    id: 'revo-alternative',
    path: '/revo-uninstaller-alternative',
    title: 'Free Open-Source Revo Uninstaller Alternative (No Upsells) — Nulvix',
    description:
      'Free, open-source Revo Uninstaller alternative. Portable Windows x64 software removal, browser extension manager, live ETW install monitor, and 1-click rollback.',
    keywords: [
      'revo uninstaller alternative',
      'free windows uninstaller',
      'open-source uninstaller',
      'clean uninstaller without bloat',
      'best windows uninstaller',
      'revo uninstaller free alternative',
    ],
    ogImage: '/images/og-cover.png',
    changefreq: 'monthly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Revo Uninstaller Alternative', path: '/revo-uninstaller-alternative' },
    ],
  },
  {
    id: 'iobit-alternative',
    path: '/iobit-uninstaller-alternative',
    title: 'Clean IObit Uninstaller Alternative Without Ads or Bloat — Nulvix',
    description:
      'Switch to a clean IObit Uninstaller alternative without ads, popups, or background services. MIT-licensed portable Windows uninstaller with 1-click rollback.',
    keywords: [
      'iobit uninstaller alternative',
      'clean uninstaller without bloat',
      'free windows uninstaller',
      'open-source uninstaller',
      'best windows uninstaller',
      'iobit alternative no ads',
    ],
    ogImage: '/images/og-cover.png',
    changefreq: 'monthly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'IObit Uninstaller Alternative', path: '/iobit-uninstaller-alternative' },
    ],
  },
  {
    id: 'uninstall-guide',
    path: '/how-to-completely-uninstall-programs-windows',
    title: 'How to Completely Uninstall Programs on Windows (No Leftovers) — Nulvix',
    description:
      'Step-by-step guide to completely uninstall programs on Windows 10 & 11, clean AppData & Registry leftovers safely, unlock locked files, and keep 1-click rollback.',
    keywords: [
      'how to completely uninstall programs windows',
      'remove leftover files and registry keys windows',
      'best windows uninstaller',
      'clean uninstaller without bloat',
      'force uninstall locked program windows',
    ],
    ogImage: '/images/og-cover.png',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      {
        name: 'How to Completely Uninstall Programs on Windows',
        path: '/how-to-completely-uninstall-programs-windows',
      },
    ],
  },
  {
    id: 'extensions-guide',
    path: '/how-to-remove-browser-extensions-windows',
    title: 'How to Remove Browser Extensions on Windows (Chrome, Edge) — Nulvix',
    description:
      'Learn how to completely remove stubborn browser extensions across Chrome, Edge, Brave, and Firefox profiles on Windows using Nulvix with quarantine backup.',
    keywords: [
      'how to remove browser extensions windows',
      'remove chrome edge brave firefox extensions',
      'free windows uninstaller',
      'clean browser add-ons windows 11',
      'open-source uninstaller',
    ],
    ogImage: '/images/og-cover.png',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      {
        name: 'How to Remove Browser Extensions on Windows',
        path: '/how-to-remove-browser-extensions-windows',
      },
    ],
  },
  {
    id: 'security',
    path: '/security',
    title: 'Nulvix Security Architecture, Signing & IntegrityGuard',
    description:
      'Inspect how Nulvix v1.0.7 uses IntegrityGuard anti-tamper, Strong-Name RSA signing, 3-Tier SafetyGuard, and SID-restricted Named Pipe IPC.',
    keywords: [
      'nulvix security architecture',
      'integrityguard anti-tamper',
      '3-tier safetyguard windows',
      'driverless etw windows uninstaller',
      'open-source uninstaller',
    ],
    ogImage: '/images/05-install-monitor.png',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Security & Architecture', path: '/security' },
    ],
  },
  {
    id: 'changelog',
    path: '/changelog',
    title: 'Nulvix Changelog & Release History (v1.0.0 to v1.0.7)',
    description:
      'Full release notes for Nulvix Windows Uninstaller from v1.0.0 through v1.0.7, including download progress UI, Light/Dark contrast, and Setup EXE.',
    keywords: [
      'nulvix changelog',
      'nulvix v1.0.7 release notes',
      'windows uninstaller releases',
      'nulvix github releases',
    ],
    ogImage: '/images/01-programs.png',
    changefreq: 'weekly',
    priority: '0.7',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Release Changelog', path: '/changelog' },
    ],
  },
  {
    id: 'geek-alternative',
    path: '/geek-uninstaller-alternative',
    title: 'Free Open-Source Geek Uninstaller Alternative | Nulvix',
    description:
      'Compare Nulvix v1.0.7 vs Geek Uninstaller Free & Pro: built-in ETW monitor, Windows Store UWP tab, Quarantine Vault, and browser extension removal.',
    keywords: [
      'geek uninstaller alternative',
      'open source geek uninstaller replacement',
      'free windows uninstaller with etw monitor',
      'geek uninstaller pro alternative',
    ],
    ogImage: '/images/06-quarantine-undo.png',
    changefreq: 'weekly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Geek Uninstaller Alternative', path: '/geek-uninstaller-alternative' },
    ],
  },
  {
    id: 'bcuninstaller-alternative',
    path: '/bcuninstaller-alternative',
    title: 'Lightweight Bulk Crap Uninstaller Alternative | Nulvix',
    description:
      'Looking for a modern Bulk Crap Uninstaller (BCUninstaller) alternative? Nulvix brings a fast OLED UI, ETW install tracking, and 3-tier SafetyGuard.',
    keywords: [
      'bcuninstaller alternative',
      'bulk crap uninstaller alternative',
      'modern windows uninstaller mit',
      'clean uninstaller without bloat',
    ],
    ogImage: '/images/01-programs.png',
    changefreq: 'weekly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'BCUninstaller Alternative', path: '/bcuninstaller-alternative' },
    ],
  },
  {
    id: 'hibit-alternative',
    path: '/hibit-uninstaller-alternative',
    title: 'Open-Source HiBit Uninstaller Alternative | Nulvix',
    description:
      'Compare Nulvix (MIT Open Source) vs HiBit Uninstaller: open source C#/.NET code, preview-first 3-tier SafetyGuard, and 1-click Quarantine undo.',
    keywords: [
      'hibit uninstaller alternative',
      'open source uninstaller vs hibit',
      'free portable windows uninstaller',
      'windows 11 residual cleaner',
    ],
    ogImage: '/images/04-residual-cleanup-modal.png',
    changefreq: 'weekly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'HiBit Uninstaller Alternative', path: '/hibit-uninstaller-alternative' },
    ],
  },
  {
    id: 'adobe-cc-guide',
    path: '/uninstall-adobe-creative-cloud-completely',
    title: 'How to Completely Uninstall Adobe Creative Cloud (Win)',
    description:
      'Cleanly remove Adobe Creative Cloud, CoreSync, CCXProcess, and leftover AppData, ProgramData, and Registry entries on Windows 10 & 11 with Nulvix.',
    keywords: [
      'how to completely uninstall adobe creative cloud',
      'remove adobe creative cloud leftovers windows',
      'delete coresync ccxprocess windows 11',
      'adobe cleaner tool alternative',
    ],
    ogImage: '/images/04-residual-cleanup-modal.png',
    changefreq: 'monthly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      {
        name: 'Uninstall Adobe Creative Cloud',
        path: '/uninstall-adobe-creative-cloud-completely',
      },
    ],
  },
  {
    id: 'onedrive-guide',
    path: '/uninstall-onedrive-windows-11',
    title: 'How to Uninstall OneDrive Completely on Windows 11 & 10',
    description:
      'Step-by-step guide to unlink, disable auto-reinstall policies, and remove Microsoft OneDrive leftovers and Explorer shell pins safely with Nulvix.',
    keywords: [
      'how to uninstall onedrive windows 11',
      'completely remove onedrive windows 10',
      'delete onedrive leftover folders registry',
      'remove onedrive explorer sidebar',
    ],
    ogImage: '/images/02-windows-apps.png',
    changefreq: 'monthly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Uninstall OneDrive Windows 11', path: '/uninstall-onedrive-windows-11' },
    ],
  },
  {
    id: 'riot-vanguard-guide',
    path: '/uninstall-riot-vanguard-valorant',
    title: 'How to Completely Uninstall Riot Vanguard & Valorant',
    description:
      'Safely stop vgc/vgk kernel anti-cheat services, uninstall Riot Vanguard and Riot Client, and purge leftover AppData and Registry keys via Nulvix.',
    keywords: [
      'how to uninstall riot vanguard',
      'completely remove valorant windows 11',
      'remove vgk vgc service leftovers',
      'riot client force uninstall',
    ],
    ogImage: '/images/07-force-unlocker.png',
    changefreq: 'monthly',
    priority: '0.9',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Uninstall Riot Vanguard', path: '/uninstall-riot-vanguard-valorant' },
    ],
  },
  {
    id: 'antivirus-guide',
    path: '/uninstall-mcafee-norton-completely',
    title: 'How to Completely Uninstall McAfee & Norton on Windows',
    description:
      'Remove stubborn pre-installed McAfee and Norton services, scheduled tasks, locked DLLs, and leftover registry hives cleanly on Windows 10 & 11.',
    keywords: [
      'how to uninstall mcafee completely',
      'remove norton antivirus completely windows 11',
      'clean bloatware antivirus leftovers',
      'force remove stubborn antivirus',
    ],
    ogImage: '/images/04-residual-cleanup-modal.png',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Uninstall McAfee & Norton', path: '/uninstall-mcafee-norton-completely' },
    ],
  },
  {
    id: 'file-in-use-guide',
    path: '/fix-file-in-use-uninstall-windows',
    title: "Fix 'File In Use' Error When Uninstalling on Windows",
    description:
      "Resolve stubborn Windows 'The action cannot be completed because the file is open' errors using Nulvix Force Unlocker, Restart Manager & MoveFileExW.",
    keywords: [
      'file in use error uninstall windows',
      'folder in use cannot delete windows 11',
      'windows restart manager unlock dll',
      'movefileexw boot time delete',
    ],
    ogImage: '/images/07-force-unlocker.png',
    changefreq: 'monthly',
    priority: '0.8',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Fix File In Use Uninstall Error', path: '/fix-file-in-use-uninstall-windows' },
    ],
  },
] as const;

export const NOT_FOUND_META: Omit<RouteMeta, 'id' | 'changefreq' | 'priority'> & {
  path: '/404';
} = {
  path: '/404',
  title: '404 — Page Not Found | Nulvix Uninstaller',
  description:
    'The requested Nulvix page could not be found. Return to the homepage or explore our Windows uninstaller guides and comparisons.',
  keywords: ['nulvix', 'windows uninstaller'],
  ogImage: '/images/og-cover.png',
  breadcrumbs: [
    { name: 'Home', path: '/' },
    { name: 'Page Not Found', path: '/404' },
  ],
};

export function normalizePath(rawUrlOrPath: string): string {
  const input = rawUrlOrPath.trim();
  if (!input) return '/';

  let pathname: string;
  try {
    const parsed = new URL(input, 'https://nulvix.local');
    pathname = parsed.pathname;
  } catch {
    pathname = input.split(/[?#]/)[0] ?? '/';
  }

  pathname = pathname.replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  if (!pathname.startsWith('/')) {
    pathname = `/${pathname}`;
  }

  if (pathname === '/index.html') {
    return '/';
  }
  if (pathname.endsWith('/index.html')) {
    pathname = pathname.slice(0, -'/index.html'.length) || '/';
  }
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }

  return pathname || '/';
}

export function getRouteByPath(rawUrlOrPath: string): RouteMeta | undefined {
  const normalized = normalizePath(rawUrlOrPath);
  return ROUTES.find((route) => route.path === normalized);
}

export function getCanonicalUrl(routePath: string, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, '');
  const normalized = normalizePath(routePath);
  return normalized === '/' ? `${base}/` : `${base}${normalized}`;
}
