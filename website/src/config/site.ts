export const DEFAULT_SITE_URL = 'https://nulvix.vercel.app' as const;
export const DOWNLOAD_URL = 'https://129-154-254-138.sslip.io/Nulvix-Setup-latest.exe' as const;
export const PORTABLE_DOWNLOAD_URL =
  'https://129-154-254-138.sslip.io/Nulvix-win-x64-latest.zip' as const;
export const GITHUB_RELEASES_LATEST_URL =
  'https://github.com/resanul/Nulvix/releases/latest' as const;
export const RELEASES_URL = 'https://github.com/resanul/Nulvix/releases' as const;
export const REPO_URL = 'https://github.com/resanul/Nulvix' as const;
export const ISSUES_URL = 'https://github.com/resanul/Nulvix/issues' as const;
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
  name: 'Nulvix',
  fullName: 'Nulvix Uninstaller',
  version: '1.3.1',
  license: 'MIT',
  licenseUrl: 'https://github.com/resanul/Nulvix/blob/main/LICENSE',
  author: 'Mir Resanul Karim',
  os: 'Windows 10 (1903+) & Windows 11 (x64)',
  operatingSystemSchema: 'Windows 10, Windows 11',
  packageArchive: 'Nulvix-Setup-v1.3.1.exe',
  portableArchive: 'Nulvix-win-x64.zip',
  executable: 'Nulvix.exe',
  setupInstaller: 'Nulvix-Setup-v1.3.1.exe',
  elevatedHelper: 'Nulvix.Helper.exe',
  downloadSize: '~56 MB',
  setupSha256: '035461a9167419ff31278223ff653e4baa15920d6759d8dc7ccf556f4fcbe25b',
  portableSha256: 'bdf2a90779cde4f5ee5c44265edee7489921cfefca45aaa072ff68de2e97c686',
  appBinarySha256: 'd8171f9b88b2f2924532f9cbf24b0e097dba867b2756d407f3daa1a938729052',
  virusTotalSetupUrl:
    'https://www.virustotal.com/gui/file/035461a9167419ff31278223ff653e4baa15920d6759d8dc7ccf556f4fcbe25b',
  virusTotalPortableUrl:
    'https://www.virustotal.com/gui/file/bdf2a90779cde4f5ee5c44265edee7489921cfefca45aaa072ff68de2e97c686',
  virusTotalAppBinaryUrl:
    'https://www.virustotal.com/gui/file/d8171f9b88b2f2924532f9cbf24b0e097dba867b2756d407f3daa1a938729052',
  runtimeRequirement:
    'Self-contained Windows Setup Installer (.exe); no extra runtimes, Node.js, npm, or manual zip extraction required',
  architectureSummary:
    'Embedded WebView2 UI inside a Strong-Name signed, IL-obfuscated .NET 8 shell paired with an on-demand elevated Nulvix.Helper.exe via SID-restricted Named Pipe IPC',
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
