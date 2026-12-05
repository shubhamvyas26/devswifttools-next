// Runs every solution file's hidden harness; passes when stdout is "ok". Run: npm run prep:verify [-- <section>/<slug>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.join(process.cwd(), 'content/interview');
const target = process.argv[2] ? path.resolve(root, process.argv[2]) : root;

function* solutions(d: string): Generator<string> {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) yield* solutions(p);
    else if (path.basename(d) === 'solutions' && !e.name.startsWith('.')) yield p;
  }
}

// Java tools: $JAVA_HOME/bin, then keg-only Homebrew openjdk, then PATH.
const jbin = [process.env.JAVA_HOME && path.join(process.env.JAVA_HOME, 'bin'), '/opt/homebrew/opt/openjdk/bin']
  .find((d) => d && fs.existsSync(path.join(d, 'javac')));
const jtool = (n: string) => (jbin ? path.join(jbin, n) : n);

const sh = (cmd: string, args: string[]) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 120000 });

function runFile(f: string, tmp: string) {
  switch (path.extname(f)) {
    case '.py': return sh('python3', [f]);
    case '.js': return sh('node', [f]);
    case '.go': return sh('go', ['run', f]);
    case '.cpp': {
      const c = sh('g++', ['-std=c++17', '-O1', f, '-o', path.join(tmp, 'a.out')]);
      return c.status === 0 ? sh(path.join(tmp, 'a.out'), []) : c;
    }
    case '.java': {
      const c = sh(jtool('javac'), ['-d', tmp, f]);
      return c.status === 0 ? sh(jtool('java'), ['-cp', tmp, 'Main']) : c;
    }
    default: return { status: 1, stdout: '', stderr: 'unknown extension' };
  }
}

let fail = 0, total = 0;
for (const f of solutions(target)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prep-'));
  const r = runFile(f, tmp);
  fs.rmSync(tmp, { recursive: true, force: true });
  const ok = r.status === 0 && String(r.stdout).trim() === 'ok';
  total++;
  if (!ok) fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${path.relative(process.cwd(), f)}${ok ? '' : '\n' + (r.stderr || r.stdout || ('error' in r ? r.error?.message ?? '' : ''))}`);
}
console.log(`${total - fail}/${total} passed`);
process.exit(fail ? 1 : 0);
