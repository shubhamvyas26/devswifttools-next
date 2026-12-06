// docs/learn/catalogue.md -> content/learn/<subject>/resources.yaml + content/learn/directories.yaml
// Run: node --experimental-strip-types scripts/learn/catalogue.ts
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { stringify } from 'yaml';
import type { Format, Level, Resource } from '../../src/lib/learn/types.ts';

const SECTIONS: [string, string][] = [
  ['DSA', 'dsa'], ['LLD', 'lld'], ['HLD', 'system-design'], ['Networking', 'networking'], ['Operating systems', 'os'],
  ['Databases', 'databases'], ['Distributed systems', 'distributed-systems'], ['Compilers', 'compilers'],
  ['Programming languages', 'languages'], ['Concurrency', 'concurrency'], ['Cryptography', 'security'],
  ['Performance', 'performance'], ['Testing', 'testing'], ['DevOps', 'devops'], ['Mathematics', 'math'],
  ['Web development', 'web'], ['Data engineering', 'data-engineering'], ['Build systems', 'tooling'],
  ['Embedded', 'embedded'], ['AI', 'ai'],
];
const CHECKED = '2026-12-06';

const FORMAT_RULES: [RegExp, Format][] = [
  [/curated|topic index/i, 'list'],
  [/course|video|lecture/i, 'course'],
  [/exercise|problem set|challenge|labs/i, 'practice'],
  [/interactive|visuali[sz]|game/i, 'interactive'],
  [/paper|standard|specification|rfc/i, 'paper'],
  [/textbook|book|guide|handbook|manual/i, 'book'],
];
const formatOf = (s: string): Format => FORMAT_RULES.find(([re]) => re.test(s))?.[1] ?? 'docs';
const levelOf = (s: string): Level => s.split(/[–-]/)[0].trim().toLowerCase() as Level;
const LICENCE = /\b(MIT|Apache-2\.0|BSD-3-Clause|ISC|MPL-2\.0|EPL-1\.0|CDDL-1\.0|GPL-3\.0|CC0|CC BY(?:-NC)?(?:-SA|-ND)?(?: \d\.\d)?)(?![\w-])/;
const licenceOf = (s: string) => LICENCE.exec(s)?.[1].replace(/ /g, '-') ?? 'unknown';
const urlOf = (s: string) => /\]\(([^)]+)\)/.exec(s)?.[1] ?? '';
const cells = (line: string) => line.split('|').slice(1, -1).map((c) => c.trim());

export function parseCatalogue(md: string): { subjects: Record<string, Resource[]>; directories: Resource[] } {
  const subjects: Record<string, Resource[]> = {};
  const directories: Resource[] = [];
  let subject = '', inDirs = false;
  const add = (id: string, r: Resource) => {
    const list = (subjects[id] ??= []);
    if (!list.some((x) => x.url === r.url)) list.push(r);
  };
  for (const line of md.split('\n')) {
    if (line.startsWith('### ')) { subject = SECTIONS.find(([k]) => line.slice(4).startsWith(k))?.[1] ?? ''; inDirs = false; continue; }
    if (line.startsWith('## ')) { inDirs = /directories/i.test(line); subject = ''; continue; }
    if (!line.startsWith('|') || /^\|\s*(#|Directory|-+:?)\s*\|/.test(line) || /^\|[-:| ]+\|$/.test(line)) continue;
    const c = cells(line);
    if (inDirs) {
      directories.push({ title: c[0], url: urlOf(c[1]), format: 'list', level: 'beginner', coverage: c[2], licence: 'unknown', reuse: 'link', checked: CHECKED });
      continue;
    }
    if (!subject || c.length < 8) continue;
    const [n, title, link, fmt, lic, reuse, level, coverage] = c;
    const licence = licenceOf(lic);
    const r: Resource = {
      title, url: urlOf(link), format: formatOf(fmt), level: levelOf(level), coverage, licence,
      reuse: /^(Adapt|Redistribute)/.test(reuse) && !/ND/.test(licence) ? 'adapt' : 'link', checked: CHECKED,
    };
    const row = Number(n);
    if (subject === 'languages' && row <= 8) add('go', r);
    else if (subject === 'languages' && row >= 19 && row <= 22) add('javascript', r);
    else add(subject, r);
    if (subject === 'web' && /^Node\.js/.test(title)) add('nodejs', r);
  }
  return { subjects, directories };
}

function main() {
  const root = process.cwd();
  const { subjects, directories } = parseCatalogue(fs.readFileSync(path.join(root, 'docs/learn/catalogue.md'), 'utf8'));
  for (const [id, list] of Object.entries(subjects)) {
    fs.mkdirSync(path.join(root, 'content/learn', id), { recursive: true });
    fs.writeFileSync(path.join(root, 'content/learn', id, 'resources.yaml'), stringify(list));
  }
  fs.writeFileSync(path.join(root, 'content/learn/directories.yaml'), stringify(directories));
  console.log(`wrote ${Object.values(subjects).flat().length} resources in ${Object.keys(subjects).length} subjects, ${directories.length} directories`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
