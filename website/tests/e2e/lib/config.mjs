import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const E2E_DIR = path.resolve(__dirname, '..');
export const WEBSITE_DIR = path.resolve(E2E_DIR, '..', '..');
export const REPO_ROOT = path.resolve(WEBSITE_DIR, '..');
export const DIST_DIR = path.join(WEBSITE_DIR, 'dist');
export const PUBLIC_IMAGES_DIR = path.join(WEBSITE_DIR, 'public', 'images');
export const WEBSITE_VERCEL_JSON = path.join(WEBSITE_DIR, 'vercel.json');
export const ROOT_VERCEL_JSON = path.join(REPO_ROOT, 'vercel.json');

export const DOWNLOAD_URL = 'https://129-154-254-138.sslip.io/Nulvix-Setup-latest.exe';
export const REPO_URL = 'https://github.com/resanul/Nulvix';
export const DEFAULT_SITE_URL = 'https://nulvix.vercel.app';

export const CANONICAL_ROUTES = [
  '/',
  '/revo-uninstaller-alternative',
  '/iobit-uninstaller-alternative',
  '/how-to-completely-uninstall-programs-windows',
  '/how-to-remove-browser-extensions-windows',
  '/security',
  '/changelog',
  '/geek-uninstaller-alternative',
  '/bcuninstaller-alternative',
  '/hibit-uninstaller-alternative',
  '/uninstall-adobe-creative-cloud-completely',
  '/uninstall-onedrive-windows-11',
  '/uninstall-riot-vanguard-valorant',
  '/uninstall-mcafee-norton-completely',
  '/fix-file-in-use-uninstall-windows',
];

export const SUB_ROUTES = CANONICAL_ROUTES.filter((r) => r !== '/');

export const WALKTHROUGH_SCREENSHOTS = [
  '01-programs',
  '02-windows-apps',
  '03-browser-extensions',
  '04-residual-cleanup-modal',
  '05-install-monitor',
  '06-quarantine-undo',
  '07-force-unlocker',
  '08-startup-tasks-context',
  '09-orphaned-traces',
  '10-hunter-mode',
  '11-updater-progress',
  '12-settings-virustotal',
  '13-win11-debloat',
  '14-system-hygiene',
  '15-linux-edition',
];

export const EXTRA_MEDIA_ASSETS = [
  'logo-72.png',
  'logo-72.webp',
  'og-cover.png',
];

export const PRODUCT_TRUTH = {
  productName: 'Nulvix',
  fullName: 'Nulvix Uninstaller',
  version: '1.3.1',
  license: 'MIT',
  author: 'Mir Resanul Karim',
  packageZip: 'Nulvix-win-x64.zip',
  exeName: 'Nulvix.exe',
  supportedOs: ['Windows 10', 'Windows 11'],
  supportedBrowsers: ['Chrome', 'Edge', 'Brave', 'Firefox'],
  safetyGuardTiers: ['Safe', 'Review', 'Protected'],
  targetKeywords: [
    'best windows uninstaller',
    'free windows uninstaller',
    'open-source uninstaller',
    'iobit uninstaller alternative',
    'revo uninstaller alternative',
    'clean uninstaller without bloat',
  ],
  forbiddenStrings: ['--dry-run', 'aggregaterating'],
  externalFontHosts: ['fonts.googleapis.com', 'fonts.gstatic.com'],
};

export function normalizeBaseUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.replace(/\/+$/, '');
}

export function resolveSiteUrl(distDir = DIST_DIR) {
  const fromEnv = normalizeBaseUrl(process.env.SITE_URL) || normalizeBaseUrl(process.env.VITE_SITE_URL);
  if (fromEnv) return fromEnv;

  const robotsPath = path.join(distDir, 'robots.txt');
  if (fs.existsSync(robotsPath)) {
    const robots = fs.readFileSync(robotsPath, 'utf8');
    const match = robots.match(/^\s*Sitemap:\s*(https?:\/\/[^\s/]+)/im);
    if (match && match[1]) {
      return normalizeBaseUrl(match[1]);
    }
  }

  return DEFAULT_SITE_URL;
}

export function resolveTargetUrl() {
  return normalizeBaseUrl(process.env.TARGET_URL);
}

export function resolveLiveUrl() {
  return normalizeBaseUrl(process.env.LIVE_URL);
}

export function resolveChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `No local Chrome or Edge binary found. Checked: ${candidates.join(', ')}. Set CHROME_PATH env var.`
  );
}

export function routeToDistCandidates(route, distDir = DIST_DIR) {
  if (route === '/') {
    return [path.join(distDir, 'index.html')];
  }
  const cleanSlug = route.replace(/^\/+/, '').replace(/\/+$/, '');
  return [
    path.join(distDir, cleanSlug, 'index.html'),
    path.join(distDir, `${cleanSlug}.html`),
  ];
}

export function resolveRouteHtmlPath(route, distDir = DIST_DIR) {
  const candidates = routeToDistCandidates(route, distDir);
  for (const p of candidates) {
    if (fs.existsSync(p) && fs.statSync(p).isFile()) {
      return p;
    }
  }
  return null;
}
