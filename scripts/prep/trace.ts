// Writes traces/<approach>.json for each solutions/*.py and checks tests.yaml cases.
// Run: npm run prep:trace -- dsa/<slug> [--out <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import YAML from 'yaml';

const argv = process.argv.slice(2);
const oi = argv.indexOf('--out');
const outArg = oi >= 0 ? argv.splice(oi, 2)[1] : undefined;
if (!argv[0]) { console.error('usage: prep:trace -- <section>/<slug> [--out dir]'); process.exit(1); }
const dir = path.resolve(process.cwd(), 'content/interview', argv[0]);
const out = outArg ? path.resolve(outArg) : path.join(dir, 'traces');
const py = path.join(import.meta.dirname, 'trace.py');
const tests = YAML.parse(fs.readFileSync(path.join(dir, 'tests.yaml'), 'utf8'));

const run = (file: string, args: unknown[], extra: object = {}, flags: string[] = []) =>
  spawnSync('python3', [py, ...flags], { input: JSON.stringify({ file, call: tests.call, args, ...extra }), encoding: 'utf8', maxBuffer: 1 << 26 });

fs.mkdirSync(out, { recursive: true });
let bad = 0;
for (const f of fs.readdirSync(path.join(dir, 'solutions')).filter((n) => n.endsWith('.py')).sort()) {
  const file = path.join(dir, 'solutions', f);
  const approach = f.replace(/\.py$/, '');
  const r = run(file, tests.trace.args);
  if (r.status !== 0) { console.error(`${f}: trace failed\n${r.stderr}`); bad++; continue; }
  const { steps } = JSON.parse(r.stdout);
  fs.writeFileSync(path.join(out, `${approach}.json`), JSON.stringify({ approach, call: tests.call, args: tests.trace.args, steps }) + '\n');
  tests.cases.forEach((c: { args: unknown[]; expect: unknown }, i: number) => {
    const k = run(file, c.args, { expect: c.expect }, ['--check']);
    if (k.status !== 0) { console.error(`${f}: case ${i} mismatch\n${k.stderr}`); bad++; }
  });
  console.log(`${f}: ${steps.length} steps, ${tests.cases.length} cases`);
}
process.exit(bad ? 1 : 0);
