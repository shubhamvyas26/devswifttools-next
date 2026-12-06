// Knowledge Hub lint. --fix applies mechanical fixes; --report writes docs/blog-queue.tsv (worst first).
// Rules live in docs/blog-style.md; banned phrases are read from its ```banned block.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const style = fs.readFileSync(path.join(root, 'docs/blog-style.md'), 'utf8');
const BANNED = (style.match(/```banned\n([\s\S]*?)```/)?.[1] ?? '').split('\n').map((s) => s.trim().toLowerCase()).filter(Boolean);
const EMOJI = /[\p{Extended_Pictographic}️‍]/gu;
const BOX = /[┌┐└┘│─├┤┬┴┼═║╔╗╚╝╭╮╯╰]/;
const FENCE = /^(`{3,}|~{3,})/;

/** Split markdown into lines tagged with whether they sit inside a code fence (fence lines count as code). */
function tagLines(md) {
  // tabs = line of a fenced block that directly follows another (blank lines only between):
  // the renderer shows those as extra tabs of one example.
  let open = null, tabs = false, afterBlock = false;
  return md.split('\n').map((line) => {
    const m = line.match(FENCE);
    if (m && !open) { open = m[1]; tabs = afterBlock; return { line, code: true, tabs }; }
    if (m && open && line.trim() === open) { open = null; afterBlock = true; return { line, code: true, tabs }; }
    if (!open && line.trim()) afterBlock = false;
    return { line, code: !!open, tabs: !!open && tabs };
  });
}

export function fixText(md) {
  let out = md.replace(/^---\n[\s\S]*?\n---\n/, (fm) => fm.replace(/^readTime:/m, "readtime:"));
  const lines = tagLines(out).map(({ line, code }) =>
    !code && /^#{1,6} /.test(line) ? line.replace(EMOJI, '').replace(/^(#{1,6}) +/, '$1 ').trimEnd() : line);
  out = lines.join('\n');
  // Drop an in-post "Table of Contents" section when it is only a link list; the page renders its own TOC.
  return out.replace(/^## Table of Contents\n((?:\s*(?:\d+\.|[-*])\s+\[.*\n|\s*\n|---\n)*)(?=## )/m, '');
}

/** Point /diagrams/*.png links at the .svg rendering when one exists (exists gets the path under data/diagrams). */
export const svgLinks = (md, exists) =>
  md.replace(/\(\/diagrams\/([^)\s]+)\.png\)/g, (m, p) => (exists(`${p}.svg`) ? `(/diagrams/${p}.svg)` : m));

export function score(md) {
  const tagged = tagLines(md);
  const prose = tagged.filter((t) => !t.code).map((t) => t.line).join('\n').toLowerCase();
  const phrases = BANNED.reduce((n, p) => n + prose.split(p).length - 1, 0);
  let ascii = 0, inBox = false;
  for (const t of tagged) {
    if (!t.code) { inBox = false; continue; }
    if (FENCE.test(t.line)) { inBox = false; continue; }
    if (BOX.test(t.line) && !inBox) { ascii++; inBox = true; }
  }
  const noAlt = (md.match(/!\[\s*\]\(/g) ?? []).length;
  const codeLines = tagged.filter((t) => t.code && !t.tabs).length;
  const proseLines = tagged.filter((t) => !t.code && t.line.trim()).length;
  const codeHeavy = codeLines > proseLines ? 1 : 0;
  return { phrases, ascii, noAlt, codeHeavy, total: phrases + ascii + noAlt + codeHeavy * 5 };
}

const CODE_LANGS = /^(go|js|javascript|ts|typescript|python|py|java)$/;
const NEED = [['go'], ['javascript', 'js'], ['python', 'py'], ['java']];
/** Each tabbed code example (adjacent fences) in a program language needs Go, JS, Python and Java. Language subjects are exempt. */
export function fourLangs(md, rel) {
  if (/^(go|javascript|nodejs)\//.test(rel)) return [];
  const groups = [];
  let open = null, cur = null, line = 0;
  for (const l of md.split('\n')) {
    line++;
    const m = l.match(FENCE);
    if (m && !open) {
      open = m[1];
      if (!cur) groups.push((cur = { line, langs: [] }));
      cur.langs.push(l.slice(open.length).trim().split(/\s/)[0].toLowerCase());
    } else if (m && open && l.trim() === open) open = null;
    else if (!open && l.trim()) cur = null;
  }
  return groups
    .filter((g) => g.langs.some((x) => CODE_LANGS.test(x)))
    .map((g) => ({ line: g.line, missing: NEED.filter((alts) => !alts.some((a) => g.langs.includes(a))).map((a) => a[0]) }))
    .filter((g) => g.missing.length)
    .map((g) => `line ${g.line}: missing ${g.missing.join(', ')}`);
}

const posts = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? posts(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = posts(path.join(root, 'content/learn'));
  if (process.argv.includes('--fix')) {
    let n = 0;
    for (const f of files) { const a = fs.readFileSync(f, 'utf8'), b = svgLinks(fixText(a), (p) => ["data/diagrams", "public/diagrams"].some((d) => fs.existsSync(path.join(root, d, p)))); if (a !== b) { fs.writeFileSync(f, b); n++; } }
    console.log(`fixed ${n} of ${files.length}`);
  }
  const gaps = files.flatMap((f) => { const rel = path.relative(path.join(root, 'content/learn'), f); return fourLangs(fs.readFileSync(f, 'utf8'), rel).map((g) => `${rel} ${g}`); });
  if (process.argv.includes('--langs')) { gaps.forEach((g) => console.log(g)); console.log(`${gaps.length} examples missing a language`); }
  if (process.argv.includes('--report')) {
    const rows = files.map((f) => ({ f: path.relative(root, f), ...score(fs.readFileSync(f, 'utf8')) })).sort((a, b) => b.total - a.total);
    fs.writeFileSync(path.join(root, 'docs/blog-queue.tsv'),
      'total\tphrases\tascii\tnoAlt\tcodeHeavy\tpath\n' + rows.map((r) => [r.total, r.phrases, r.ascii, r.noAlt, r.codeHeavy, r.f].join('\t')).join('\n') + '\n');
    console.log(`flagged ${rows.filter((r) => r.total > 0).length} of ${rows.length}`);
  }
}
