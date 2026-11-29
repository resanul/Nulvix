import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const E2E_DIR = path.resolve(__dirname, '..');

const res = spawnSync(
  process.execPath,
  ['--test', path.join(E2E_DIR, 'specs', 'tier4-e2e-lighthouse-live.test.mjs')],
  {
    cwd: E2E_DIR,
    stdio: 'inherit',
    env: { ...process.env, LIGHTHOUSE_ONLY: '1' },
  }
);

process.exit(res.status ?? 1);
