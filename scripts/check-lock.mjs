// Cloudflare builds run `npm ci` with npm 10.9.2, which rejects a lock file another npm version wrote
// (npm 12 once dropped a nested diff@9.0.0 entry and production failed). This regenerates the lock file
// with npm 10.9.2 in a scratch folder and fails if it differs from the committed one.
// Run: npm run lock:check   Fix: npx -y npm@10.9.2 install
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const CF_NPM = '10.9.2';
const dir = mkdtempSync(join(tmpdir(), 'lock-check-'));
try {
  for (const f of ['package.json', 'package-lock.json']) cpSync(f, join(dir, f));
  execFileSync('npx', ['-y', `npm@${CF_NPM}`, 'install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: dir, stdio: 'ignore' });
  if (readFileSync(join(dir, 'package-lock.json'), 'utf8') !== readFileSync('package-lock.json', 'utf8')) {
    console.error(`package-lock.json is not what npm ${CF_NPM} (Cloudflare's build npm) writes, so the deploy's npm ci would fail.\nFix: npx -y npm@${CF_NPM} install   then commit package-lock.json`);
    process.exit(1);
  }
  console.log(`lock check: package-lock.json matches npm ${CF_NPM}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
