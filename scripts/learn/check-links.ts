// Prints every catalogue link that does not answer 2xx/3xx: status url file. Exits 0.
// Run: node --experimental-strip-types scripts/learn/check-links.ts
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

const root = path.join(process.cwd(), 'content/learn');
const files = [path.join(root, 'directories.yaml'), ...fs.readdirSync(root).map((d) => path.join(root, d, 'resources.yaml'))].filter((f) => fs.existsSync(f));
const seen = new Set<string>();
const jobs = files.flatMap((f) => (parse(fs.readFileSync(f, 'utf8')) as { url: string }[]).filter((r) => !seen.has(r.url) && seen.add(r.url)).map((r) => ({ url: r.url, file: path.relative(process.cwd(), f) })));

async function probe(url: string): Promise<string> {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(10_000), headers: { 'User-Agent': 'devswifttools-link-check' } });
    return res.status < 400 ? '' : String(res.status);
  } catch (e) {
    return (e as Error).name === 'TimeoutError' ? 'timeout' : 'error';
  }
}

let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < jobs.length) {
    const j = jobs[i++];
    const bad = await probe(j.url);
    if (bad) console.log(`${bad} ${j.url} ${j.file}`);
  }
}));
console.error(`checked ${jobs.length} urls`);
