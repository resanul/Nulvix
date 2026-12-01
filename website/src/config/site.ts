export const DEFAULT_SITE_URL = 'https://zerotrace-peach.vercel.app' as const;
export const DOWNLOAD_URL = 'https://github.com/resanul/ZeroTrace/releases/latest' as const;
export const RELEASES_URL = 'https://github.com/resanul/ZeroTrace/releases' as const;
export const REPO_URL = 'https://github.com/resanul/ZeroTrace' as const;
export const ISSUES_URL = 'https://github.com/resanul/ZeroTrace/issues' as const;
export const LINKEDIN_URL = 'https://www.linkedin.com/in/resanul/' as const;

interface ProcessLike {
  env?: Record<string, string | undefined>;
}

function readRuntimeEnv(key: string): string | undefined {
  const proc = (globalThis as { process?: ProcessLike }).process;
  const nodeVal = proc?.env?.[key];
  if (typeof nodeVal === 'string' && nodeVal.trim().length > 0) {
    return nodeVal.trim();
  }

  const viteEnv = (import.meta as ImportMeta & {
    env?: Record<string, string | boolean | undefined>;
  }).env;
  const viteVal = viteEnv?.[key];
  if (typeof viteVal === 'string' && viteVal.trim().length > 0) {
    return viteVal.trim();
  }

  return undefined;
}

function normalizeSiteUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const base =
      parsed.pathname === '/'
        ? parsed.origin
        : `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
    return base.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getSiteUrl(overrideUrl?: string): string {
  const candidates: Array<string | undefined> = [
    overrideUrl,
    readRuntimeEnv('SITE_URL'),
    readRuntimeEnv('VITE_SITE_URL'),
    readRuntimeEnv('VERCEL_PROJECT_PRODUCTION_URL'),
  ];

  for (const candidate of candidates) {
    const normalized = normalizeSiteUrl(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return DEFAULT_SITE_URL;
}

export const PRODUCT_FACTS = {
  name: 'ZeroTrace',
  fullName: 'ZeroTrace Uninstaller',
  version: '1.0.2',
  license: 'MIT',
  licenseUrl: 'https://github.com/resanul/ZeroTrace/blob/main/LICENSE',
  author: 'Mir Resanul Karim',
  os: 'Windows 10 (1903+) & Windows 11 (x64)',
  operatingSystemSchema: 'Windows 10, Windows 11',
  packageArchive: 'ZeroTrace-Setup-v1.0.2.exe',
  executable: 'ZeroTrace.exe',
  setupInstaller: 'ZeroTrace-Setup-v1.0.2.exe',
  elevatedHelper: 'ZeroTrace.Helper.exe',
  downloadSize: '~56 MB',
  runtimeRequirement:
    'Self-contained Windows Setup Installer (.exe); no extra runtimes, Node.js, npm, or manual zip extraction required',
  architectureSummary:
    'Embedded WebView2 UI inside a Strong-Name signed, IL-obfuscated .NET 8 shell paired with an on-demand elevated ZeroTrace.Helper.exe via SID-restricted Named Pipe IPC',
  defaultOgImage: '/images/og-cover.png',
  logoPath: '/images/logo-72.png',
  logoWebpPath: '/images/logo-72.webp',
} as const;

export interface NavLinkItem {
  label: string;
  shortLabel: string;
  path: string;
}

export const NAV_LINKS: readonly NavLinkItem[] = [
  { label: 'Home', shortLabel: 'Home', path: '/' },
  {
    label: 'Revo Alternative',
    shortLabel: 'vs Revo',
    path: '/revo-uninstaller-alternative',
  },
  {
    label: 'IObit Alternative',
    shortLabel: 'vs IObit',
    path: '/iobit-uninstaller-alternative',
  },
  {
    label: 'Uninstall Guide',
    shortLabel: 'Uninstall Guide',
    path: '/how-to-completely-uninstall-programs-windows',
  },
  {
    label: 'Extensions Guide',
    shortLabel: 'Extensions Guide',
    path: '/how-to-remove-browser-extensions-windows',
  },
] as const;
