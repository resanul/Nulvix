import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const E2E_DIR = path.resolve(__dirname, '..');

function collectMjsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectMjsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.mjs')) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

const dirs = ['lib', 'scripts', 'specs'].map((d) => path.join(E2E_DIR, d));
const mjsFiles = dirs.flatMap((d) => collectMjsFiles(d));

if (mjsFiles.length === 0) {
  console.error('No .mjs files found to check.');
  process.exit(1);
}

for (const file of mjsFiles) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  console.log(`SYNTAX_OK: ${path.relative(E2E_DIR, file)}`);
}

const configMod = await import(pathToFileURL(path.join(E2E_DIR, 'lib', 'config.mjs')).href);
const serverMod = await import(pathToFileURL(path.join(E2E_DIR, 'lib', 'server.mjs')).href);
const assertionsMod = await import(pathToFileURL(path.join(E2E_DIR, 'lib', 'assertions.mjs')).href);

const requiredConfigExports = [
  'CANONICAL_ROUTES',
  'WALKTHROUGH_SCREENSHOTS',
  'DOWNLOAD_URL',
  'REPO_URL',
  'PRODUCT_TRUTH',
  'resolveChromePath',
  'resolveSiteUrl',
  'resolveTargetUrl',
  'resolveLiveUrl',
];
for (const key of requiredConfigExports) {
  if (!(key in configMod)) {
    throw new Error(`Missing export ${key} in lib/config.mjs`);
  }
}

if (typeof serverMod.startDistServer !== 'function') {
  throw new Error('Missing startDistServer export in lib/server.mjs');
}

for (const key of ['parseHtml', 'extractMetadata', 'parseJsonLdBlocks', 'parseSitemapXml', 'parseRobotsTxt']) {
  if (typeof assertionsMod[key] !== 'function') {
    throw new Error(`Missing export ${key} in lib/assertions.mjs`);
  }
}

console.log(`IMPORTS_OK: Verified ${mjsFiles.length} files and all lib exports.`);
