// Renders diagrams/*.mmd to .svg (default) and .dark.svg with a src-sha1 header. Run: npm run prep:diagrams [-- <dir>]
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.argv[2] ? path.resolve(process.argv[2]) : path.join(process.cwd(), 'content/interview');

function* mmds(d: string): Generator<string> {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) yield* mmds(p);
    else if (e.name.endsWith('.mmd') && path.basename(d) === 'diagrams') yield p;
  }
}

const chrome = process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cfg = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mmdc-')), 'puppeteer.json');
fs.writeFileSync(cfg, JSON.stringify({ executablePath: chrome }));

let bad = 0;
outer: for (const f of mmds(root)) {
  const header = `<!-- src-sha1: ${crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex')} -->\n`;
  const outs: [string, string][] = [[f.replace(/\.mmd$/, '.svg'), 'default'], [f.replace(/\.mmd$/, '.dark.svg'), 'dark']];
  if (outs.every(([o]) => fs.existsSync(o) && fs.readFileSync(o, 'utf8').startsWith(header))) continue;
  for (const [o, theme] of outs) {
    const r = spawnSync('npx', ['-y', '@mermaid-js/mermaid-cli@11', '-i', f, '-o', o, '-t', theme, '-b', 'transparent', '-p', cfg], { encoding: 'utf8' });
    if (r.status !== 0) { console.error(`${f}: render failed\n${r.stderr}`); bad++; continue outer; }
    fs.writeFileSync(o, header + fs.readFileSync(o, 'utf8'));
  }
  console.log(`rendered ${path.relative(process.cwd(), f)}`);
}
process.exit(bad ? 1 : 0);
