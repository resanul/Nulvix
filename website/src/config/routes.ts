export type RouteId =
  | 'home'
  | 'revo-alternative'
  | 'iobit-alternative'
  | 'uninstall-guide'
  | 'extensions-guide';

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
    title: 'ZeroTrace — Best Free, Open-Source Windows Uninstaller (v1.0.0)',
    description:
      'Free, open-source, clean Windows 10 & 11 x64 uninstaller without bloat. Portable ZIP with Win32 & UWP separation, browser extension manager, ETW install monitor, and 1-click rollback.',
    keywords: [
      'best windows uninstaller',
      'free windows uninstaller',
      'open-source uninstaller',
      'clean uninstaller without bloat',
      'windows 10 uninstaller',
      'windows 11 uninstaller',
      'portable windows uninstaller',
      'zerotrace uninstaller',
    ],
    ogImage: '/images/og-cover.png',
    changefreq: 'weekly',
    priority: '1.0',
    breadcrumbs: [{ name: 'Home', path: '/' }],
  },
  {
    id: 'revo-alternative',
    path: '/revo-uninstaller-alternative',
    title: 'Best Free Revo Uninstaller Alternative (Open-Source, No Upsells) — ZeroTrace',
    description:
      'Looking for a free, open-source Revo Uninstaller alternative? ZeroTrace delivers portable Windows x64 uninstallation, browser extension removal, live ETW install monitoring, and 1-click rollback with zero ads.',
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
    title: 'Clean IObit Uninstaller Alternative Without Ads or Bloat — ZeroTrace',
    description:
      'Switch to a clean IObit Uninstaller alternative without popups, bundleware, or background services. ZeroTrace is a free MIT-licensed portable Windows uninstaller with ETW monitoring and Quarantine rollback.',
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
    title: 'How to Completely Uninstall Programs on Windows 10 & 11 (No Leftovers) — ZeroTrace',
    description:
      'Step-by-step guide to completely uninstall programs on Windows 10 and 11, scan AppData/ProgramData/Registry leftovers safely with 3-tier SafetyGuard, unlock locked files, and keep 1-click rollback.',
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
    title: 'How to Remove Browser Extensions on Windows (Chrome, Edge, Brave, Firefox) — ZeroTrace',
    description:
      'Learn how to audit disk footprint and completely remove stubborn browser extensions across Chrome, Edge, Brave, and Firefox profiles on Windows using ZeroTrace with quarantine backup.',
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
] as const;

export const NOT_FOUND_META: Omit<RouteMeta, 'id' | 'changefreq' | 'priority'> & {
  path: '/404';
} = {
  path: '/404',
  title: '404 — Page Not Found | ZeroTrace Uninstaller',
  description:
    'The requested ZeroTrace page could not be found. Return to the homepage or explore our Windows uninstaller guides and comparisons.',
  keywords: ['zerotrace', 'windows uninstaller'],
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
    const parsed = new URL(input, 'https://zerotrace.local');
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
