/** Data and document tools: CSV studio, profiling, cleaning, sorting and filtering, charts, and a Markdown editor. */
import type { Arg, Micro, Opts } from './types.ts';
import { parseCsv, toCsv, detectDelimiter, uniq, MICRO, DELIMS } from './micro.ts';
import { words } from './devtools.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- tables ----------
export interface Table { head: string[]; rows: string[][]; delim: string }
export function table(s: string): Table {
  const delim = detectDelimiter(s), all = parseCsv(s, delim);
  if (!all.length) throw new Error('No rows found.');
  const width = Math.max(...all.map((r) => r.length));
  const [head, ...rows] = all.map((r) => [...r, ...Array(width - r.length).fill('')]);
  return { head: head.map((h, i) => h.trim() || `column_${i + 1}`), rows, delim };
}
/** A column by name (any case) or 1-based number. */
export function col(head: string[], ref: string): number {
  const k = ref.trim(), i = head.findIndex((h) => h.toLowerCase() === k.toLowerCase());
  if (i >= 0) return i;
  if (/^\d+$/.test(k) && +k >= 1 && +k <= head.length) return +k - 1;
  throw new Error(`No column "${k}". Columns: ${head.join(', ')}`);
}
const cols = (head: string[], refs: string) => refs.split(',').map((x) => x.trim()).filter(Boolean).map((x) => col(head, x));
const out = (t: Table) => toCsv([t.head, ...t.rows], t.delim);

/** A number from a cell, ignoring thousands separators, currency signs and %. NaN when it isn't one. */
export const numeric = (v: string) => { const s = v.trim().replace(/^[$€£₹¥]|[,%\s]|[$€£₹¥]$/g, ''); return s && /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? +s : NaN; };
const isNum = (v: string) => !Number.isNaN(numeric(v));

export const htmlTable = (t: { head: string[]; rows: string[][] }, max = 500) =>
  `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:13px/1.4 system-ui,sans-serif;color:#18181b;background:#fff}table{border-collapse:collapse;width:max-content;min-width:100%}th,td{border:1px solid #e4e4e7;padding:4px 8px;text-align:left;white-space:nowrap;max-width:320px;overflow:hidden;text-overflow:ellipsis}th{position:sticky;top:0;background:#f4f4f5}td.n{text-align:right;font-variant-numeric:tabular-nums}tr:nth-child(even) td{background:#fafafa}p{margin:8px;color:#71717a}</style><table><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${t.rows.slice(0, max).map((r) => `<tr>${r.map((c) => `<td${isNum(c) ? ' class="n"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>${t.rows.length > max ? `<p>Showing ${max} of ${t.rows.length} rows.</p>` : ''}`;

// ---------- studio ----------
function rangeOf(spec: string, n: number): [number, number] {
  const m = spec.trim().match(/^(\d*)\s*(?:-|to|\.\.)\s*(\d*)$|^(\d+)$/);
  if (!spec.trim()) return [0, n];
  if (!m) throw new Error('Rows: write a range like 1-100, 50- or 10.');
  if (m[3]) return [0, Math.min(n, +m[3])];
  return [Math.max(0, (+m[1] || 1) - 1), Math.min(n, +m[2] || n)];
}
export function studio(s: string, o: Opts): Table {
  const t = table(s), [pick, rename, rows] = o.args;
  const idx = pick.trim() ? cols(t.head, pick) : t.head.map((_, i) => i);
  const names = new Map<string, string>();
  for (const pair of rename.split(',').map((x) => x.trim()).filter(Boolean)) {
    const [a, b] = pair.split('=').map((x) => x?.trim());
    if (!a || !b) throw new Error('Rename: write old=new, separated by commas.');
    names.set(t.head[col(t.head, a)], b);
  }
  const [from, to] = rangeOf(rows, t.rows.length);
  return { head: idx.map((i) => names.get(t.head[i]) ?? t.head[i]), rows: t.rows.slice(from, to).map((r) => idx.map((i) => r[i])), delim: t.delim };
}
export function render(t: Table, f: string): string {
  if (f === 'TSV') return toCsv([t.head, ...t.rows], '\t');
  if (f === 'JSON') return JSON.stringify(t.rows.map((r) => Object.fromEntries(t.head.map((h, i) => [h, r[i]]))), null, 2);
  if (f === 'Markdown table') {
    const cell = (c: string) => c.replace(/\|/g, '\\|').replace(/\n/g, '<br>');
    return [`| ${t.head.map(cell).join(' | ')} |`, `| ${t.head.map((_, i) => (t.rows.length && t.rows.every((r) => !r[i].trim() || isNum(r[i])) ? '---:' : '---')).join(' | ')} |`, ...t.rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
  }
  if (f === 'HTML table') return `<table>\n  <thead>\n    <tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>\n  </thead>\n  <tbody>\n${t.rows.map((r) => `    <tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('\n')}\n  </tbody>\n</table>`;
  return toCsv([t.head, ...t.rows], ',');
}

// ---------- analyze ----------
const BOOL = /^(true|false|yes|no|y|n)$/i;
const DATE = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$|^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}$/;
function kind(vals: string[]): string {
  if (!vals.length) return 'empty';
  const all = (f: (v: string) => boolean) => vals.every(f);
  if (all(isNum)) return all((v) => Number.isInteger(numeric(v))) ? 'integer' : 'number';
  if (all((v) => BOOL.test(v.trim()))) return 'boolean';
  if (all((v) => DATE.test(v.trim()))) return 'date';
  const n = vals.filter(isNum).length;
  return n / vals.length >= 0.8 ? `number (${vals.length - n} not numbers)` : 'text';
}
const short = (s: string, n = 24) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const n2 = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
export function profile(s: string): string {
  const t = table(s), N = t.rows.length;
  const rows = t.head.map((h, i) => {
    const vals = t.rows.map((r) => r[i]), filled = vals.filter((v) => v.trim()), k = kind(filled);
    const nums = filled.map(numeric).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
    const counts = new Map<string, number>();
    for (const v of filled) counts.set(v, (counts.get(v) ?? 0) + 1);
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, c]) => c > 1).map(([v, c]) => `${short(v, 16)} (${c})`).join(', ');
    const numCol = k.startsWith('number') || k === 'integer';
    const lens = filled.map((v) => v.length);
    return [h, k, String(filled.length), `${N - filled.length}${N ? ` (${Math.round(((N - filled.length) / N) * 100)}%)` : ''}`, String(counts.size),
      numCol && nums.length ? n2(nums[0]) : lens.length ? `${Math.min(...lens)} chars` : '',
      numCol && nums.length ? n2(nums.at(-1)!) : lens.length ? `${Math.max(...lens)} chars` : '',
      numCol && nums.length ? n2(nums.reduce((a, b) => a + b, 0) / nums.length) : '',
      top || (counts.size === filled.length && filled.length ? 'all unique' : ''),
    ].map((c) => c.replace(/\|/g, '\\|'));
  });
  const headRow = ['Column', 'Type', 'Filled', 'Empty', 'Unique', 'Min', 'Max', 'Mean', 'Most common'];
  return [`${N} rows × ${t.head.length} columns`, '', `| ${headRow.join(' | ')} |`, `|${headRow.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}
export function missing(s: string): string {
  const t = table(s), N = t.rows.length;
  const gaps = t.head.map((h, i) => [h, t.rows.flatMap((r, j) => (r[i].trim() ? [] : [j + 1]))] as const);
  const complete = t.rows.filter((r) => r.every((c) => c.trim())).length;
  const list = (a: number[]) => (a.length > 12 ? `${a.slice(0, 12).join(', ')} … +${a.length - 12} more` : a.join(', '));
  return [
    `${N} rows · ${complete} complete (${N ? Math.round((complete / N) * 100) : 0}%) · ${N - complete} with gaps`,
    '',
    ...gaps.map(([h, a]) => `${h.padEnd(Math.max(...t.head.map((x) => x.length)) + 2)}${a.length ? `${a.length} missing (${Math.round((a.length / N) * 100)}%)   rows ${list(a)}` : 'complete'}`),
    '',
    'Row numbers count data rows, starting at 1 under the header.',
  ].join('\n');
}

// ---------- clean, split, merge ----------
const HEAD_CASE: Record<string, (h: string) => string> = {
  snake_case: (h) => words(h).map((w) => w.toLowerCase()).join('_'),
  lowercase: (h) => h.toLowerCase(),
  'Title Case': (h) => words(h).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' '),
};
export function clean(s: string, o: Opts): string {
  const [trim, collapse, dropEmpty, dedupe, dropCols, headCase, fill] = o.args;
  const t = table(s);
  const fix = (c: string) => { let v = trim ? c.trim() : c; if (collapse) v = v.replace(/[^\S\n]+/g, ' '); return v; };
  let head = t.head.map(fix), rows = t.rows.map((r) => r.map(fix));
  if (dropEmpty) rows = rows.filter((r) => r.some((c) => c.trim()));
  if (dedupe) { const seen = new Set<string>(); rows = rows.filter((r) => { const k = JSON.stringify(r); return !seen.has(k) && !!seen.add(k); }); }
  if (dropCols) { const keep = head.map((_, i) => rows.some((r) => r[i].trim())); head = head.filter((_, i) => keep[i]); rows = rows.map((r) => r.filter((_, i) => keep[i])); }
  if (HEAD_CASE[headCase]) head = head.map((h) => HEAD_CASE[headCase](h) || h);
  if (fill) rows = rows.map((r) => r.map((c) => (c.trim() ? c : fill)));
  return out({ head, rows, delim: t.delim });
}
export function splitCol(s: string, o: Opts): string {
  const t = table(s), [ref, sepRaw, partsRaw, namesRaw, keep] = o.args, i = col(t.head, ref);
  const sep = sepRaw === '' ? ' ' : sepRaw.replace(/\\t/g, '\t'), max = Math.max(0, Math.floor(+partsRaw || 0));
  const split = (v: string) => {
    const p = v.split(sep);
    return max && p.length > max ? [...p.slice(0, max - 1), p.slice(max - 1).join(sep)] : p;
  };
  const parts = t.rows.map((r) => split(r[i]).map((x) => x.trim()));
  const n = max || Math.max(1, ...parts.map((p) => p.length)), given = namesRaw.split(',').map((x) => x.trim()).filter(Boolean);
  const names = Array.from({ length: n }, (_, k) => given[k] ?? `${t.head[i]}_${k + 1}`);
  const at = (arr: string[], ins: string[]) => [...arr.slice(0, i + (keep ? 1 : 0)), ...ins, ...arr.slice(i + 1)];
  return out({ head: at(t.head, names), rows: t.rows.map((r, j) => at(r, Array.from({ length: n }, (_, k) => parts[j][k] ?? ''))), delim: t.delim });
}
export function mergeCols(s: string, o: Opts): string {
  const t = table(s), [refs, sepRaw, name, keep] = o.args, idx = cols(t.head, refs);
  if (idx.length < 2) throw new Error('List at least two columns to merge, separated by commas.');
  const sep = sepRaw.replace(/\\t/g, '\t'), first = Math.min(...idx);
  const merged = t.rows.map((r) => idx.map((i) => r[i].trim()).filter(Boolean).join(sep));
  const build = (arr: string[], v: string) => { const rest = keep ? [...arr] : arr.filter((_, k) => !idx.includes(k)); const at = keep ? arr.length : first - idx.filter((k) => k < first).length; rest.splice(at, 0, v); return rest; };
  return out({ head: build(t.head, name.trim() || 'merged'), rows: t.rows.map((r, j) => build(r, merged[j])), delim: t.delim });
}

// ---------- sort and filter ----------
type Test = (row: string[]) => boolean;
const unq = (v: string) => v.trim().replace(/^(["'])(.*)\1$/, '$2');
function clause(head: string[], c: string): Test {
  let m = c.match(/^\s*(.+?)\s+(is not empty|is empty|not contains|contains|starts with|ends with)\s*(.*)$/i);
  if (m) {
    const i = col(head, m[1]), op = m[2].toLowerCase(), v = unq(m[3]).toLowerCase();
    return {
      'is empty': (r: string[]) => !r[i].trim(), 'is not empty': (r: string[]) => !!r[i].trim(),
      contains: (r: string[]) => r[i].toLowerCase().includes(v), 'not contains': (r: string[]) => !r[i].toLowerCase().includes(v),
      'starts with': (r: string[]) => r[i].toLowerCase().startsWith(v), 'ends with': (r: string[]) => r[i].toLowerCase().endsWith(v),
    }[op]!;
  }
  m = c.match(/^\s*(.+?)\s*(>=|<=|!=|==|=|>|<)\s*(.*)$/);
  if (!m) throw new Error(`Can't read "${c.trim()}". Write column op value, like age > 30 or city = Paris.`);
  const i = col(head, m[1]), op = m[2], v = unq(m[3]), nv = numeric(v);
  return (r) => {
    const a = r[i].trim(), na = numeric(a), both = !Number.isNaN(na) && !Number.isNaN(nv);
    const d = both ? na - nv : a.localeCompare(v, undefined, { sensitivity: 'accent', numeric: true });
    return op === '>' ? d > 0 : op === '<' ? d < 0 : op === '>=' ? d >= 0 : op === '<=' ? d <= 0 : op === '!=' ? d !== 0 : d === 0;
  };
}
export function sortFilter(s: string, o: Opts): Table {
  const t = table(s), [filter, sortBy, order, limit] = o.args;
  const tests = filter.trim() ? filter.split(/\s+and\s+/i).map((c) => clause(t.head, c)) : [];
  let rows = t.rows.filter((r) => tests.every((f) => f(r)));
  if (sortBy.trim()) {
    const i = col(t.head, sortBy), dir = order === 'Descending' ? -1 : 1;
    rows = [...rows].sort((a, b) => {
      const x = a[i].trim(), y = b[i].trim();
      if (!x || !y) return !x && !y ? 0 : x ? -1 : 1; // empty cells last either way
      const nx = numeric(x), ny = numeric(y);
      return dir * (!Number.isNaN(nx) && !Number.isNaN(ny) ? nx - ny : x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' }));
    });
  }
  const n = Math.floor(+limit);
  return { ...t, rows: n > 0 ? rows.slice(0, n) : rows };
}

// ---------- several tables ----------
// Multi tools get Opts.tables in the visitor's order: earlier tables win when two have a value for the same key.
type Named = Table & { name: string; pos: Map<string, number> };
const low = (v: string) => v.trim().toLowerCase();
/** Files come as Opts.tables; pasted text holds the tables separated by a line of --- */
function named(s: string, o: Opts): Named[] {
  const ts = (o.tables ?? s.split(/^\s*-{3,}\s*$/m).map((text, i) => ({ name: `Table ${i + 1}`, text }))).filter((t) => t.text.trim());
  if (!ts.length) throw new Error('No rows found.');
  return ts.map((t) => { const x = table(t.text); return { ...x, name: t.name, pos: new Map(x.head.map((h, i) => [low(h), i] as const).reverse()) }; });
}
/** Every header of every table, first spelling kept, matched by name in any case. */
function union(ts: Named[]): string[] {
  const seen = new Set<string>(), head: string[] = [];
  for (const t of ts) for (const h of t.head) if (!seen.has(low(h))) { seen.add(low(h)); head.push(h); }
  return head;
}
const list = (v: string) => v.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
/** Each table's rows by key (trimmed, any case); a repeated key keeps its first row. */
function keyed(ts: Named[], key: string): Map<string, string[]>[] {
  return ts.map((t) => {
    const k = t.pos.get(low(key));
    if (k === undefined) throw new Error(`"${t.name}" has no column "${key.trim()}". Its columns: ${t.head.join(', ')}`);
    const m = new Map<string, string[]>();
    for (const r of t.rows) { const v = low(r[k]); if (v && !m.has(v)) m.set(v, r); }
    return m;
  });
}
/** Column `c` for key `v` from the first table that has the key and a non-empty value there. */
function firstValue(ts: Named[], maps: Map<string, string[]>[], v: string, c: string): { val: string; from: string } | undefined {
  for (let i = 0; i < ts.length; i++) {
    const j = ts[i].pos.get(low(c)), r = maps[i].get(v);
    if (j !== undefined && r && r[j].trim()) return { val: r[j], from: ts[i].name };
  }
}
const csvOf = (head: string[], rows: string[][]) => toCsv([head, ...rows], ',');

/** args: key, columns to fill, filter column, filter values, other rows, overwrite, add "filled_from" */
export function fillFrom(s: string, o: Opts): string {
  const [main, ...rest] = named(s, o);
  if (!rest.length) throw new Error('Add at least two tables: the sheet to fill first, then the sheets to fill it from.');
  const [key, fill, whereCol, whereVals, others, overwrite, note, addNew] = o.args;
  const k = col(main.head, key), maps = keyed(rest, key);
  const want = (fill.trim() ? list(fill) : main.head).filter((c) => low(c) !== low(main.head[k]));
  const head = [...main.head];
  for (const c of want) if (!main.pos.has(low(c))) head.push(c); // a column only the other sheets have is added at the end
  const at = want.map((c) => head.findIndex((h) => low(h) === low(c)));
  const w = whereCol.trim() ? col(main.head, whereCol) : -1, vals = new Set(list(whereVals).map(low));
  const rows: string[][] = [];
  for (const r0 of main.rows) {
    const r = [...r0, ...Array(head.length - r0.length).fill('')];
    if (w >= 0 && vals.size && !vals.has(low(r[w]))) { if (others !== 'Leave out') rows.push(note ? [...r, ''] : r); continue; }
    const from = new Set<string>();
    want.forEach((c, i) => {
      if (r[at[i]].trim() && !overwrite) return;
      const got = firstValue(rest, maps, low(r[k]), c);
      if (got) { r[at[i]] = got.val; from.add(got.from); }
    });
    rows.push(note ? [...r, [...from].join('; ')] : r);
  }
  if (addNew) {
    // keys the other sheets have and the main one lacks become new rows, in the sources' order
    const have = new Set(main.rows.map((r) => low(r[k])));
    for (const m of maps) for (const [v, r0] of m) {
      if (have.has(v)) continue;
      have.add(v);
      const src = rest[maps.indexOf(m)], from = new Set<string>([src.name]);
      const r = head.map((h, i) => { if (i === k) return r0[src.pos.get(low(key))!]; const got = firstValue(rest, maps, v, h); if (got) from.add(got.from); return got?.val ?? ''; });
      rows.push(note ? [...r, [...from].join('; ')] : r);
    }
  }
  return csvOf(note ? [...head, 'filled_from'] : head, rows);
}

/** args: key, columns, which keys */
export function joinFiles(s: string, o: Opts): string {
  const ts = named(s, o), [key, pick, keep] = o.args, maps = keyed(ts, key);
  const kName = ts[0].head[ts[0].pos.get(low(key))!];
  const all = union(ts).filter((h) => low(h) !== low(key));
  const want = pick.trim() ? list(pick).filter((c) => low(c) !== low(key)) : all;
  for (const c of want) if (!all.some((h) => low(h) === low(c))) throw new Error(`No table has a column "${c}". Columns: ${all.join(', ')}`);
  const keys = keep === 'Keys in the first file' ? [...maps[0].keys()] : [...new Set(maps.flatMap((m) => [...m.keys()]))];
  const rows: string[][] = [];
  for (const v of keys) {
    if (keep === 'Keys in every file' && !maps.every((m) => m.has(v))) continue;
    const r = maps.find((m) => m.has(v))!.get(v)!, t = ts[maps.findIndex((m) => m.has(v))];
    rows.push([r[t.pos.get(low(key))!], ...want.map((c) => firstValue(ts, maps, v, c)?.val ?? '')]);
  }
  return csvOf([kName, ...want], rows);
}

/** args: column, values, match, add "source_file" */
export function findRows(s: string, o: Opts): string {
  const ts = named(s, o), [c, values, match, source] = o.args, vals = list(values).map(low);
  if (!vals.length) throw new Error('Type the values to look for, one per line or separated by commas.');
  if (!ts.some((t) => t.pos.has(low(c)))) throw new Error(`No table has a column "${c.trim()}". Columns: ${union(ts).join(', ')}`);
  const set = new Set(vals), head = union(ts), rows: string[][] = [];
  const hit = match === 'Contains' ? (v: string) => vals.some((x) => v.includes(x)) : (v: string) => set.has(v);
  for (const t of ts) {
    const j = t.pos.get(low(c));
    if (j === undefined) continue;
    const map = head.map((h) => t.pos.get(low(h)));
    for (const r of t.rows) if (hit(low(r[j]))) rows.push([...map.map((i) => (i === undefined ? '' : r[i])), ...(source ? [t.name] : [])]);
  }
  return csvOf(source ? [...head, 'source_file'] : head, rows);
}

/** args: add "source_file" */
export function appendFiles(s: string, o: Opts): string {
  const ts = named(s, o), head = union(ts), source = o.args[0], rows: string[][] = [];
  for (const t of ts) {
    const map = head.map((h) => t.pos.get(low(h)));
    for (const r of t.rows) rows.push([...map.map((i) => (i === undefined ? '' : r[i])), ...(source ? [t.name] : [])]);
  }
  return csvOf(source ? [...head, 'source_file'] : head, rows);
}


/** mode Rows: one row per key with a status; Columns: which columns each table has. args: key, columns, show, tolerance, ignore case */
export function compareFiles(s: string, o: Opts): string {
  const ts = named(s, o);
  if (ts.length !== 2) throw new Error(`Compare needs exactly two tables (there are ${ts.length}). The first is A, the second B.`);
  const [a, b] = ts;
  if (o.mode === 'Columns') {
    const rows = union(ts).map((h) => { const i = a.pos.get(low(h)), j = b.pos.get(low(h)); return [h, i === undefined ? '' : String(i + 1), j === undefined ? '' : String(j + 1), i === undefined ? `only in ${b.name}` : j === undefined ? `only in ${a.name}` : i === j ? 'same' : 'moved']; });
    return csvOf(['column', `position in ${a.name}`, `position in ${b.name}`, 'status'], rows);
  }
  const [key, pick, show, tol, loose] = o.args, maps = keyed(ts, key), t = Math.abs(numeric(tol)) || 0;
  const kn = low(key), shared = a.head.filter((h) => low(h) !== kn && b.pos.has(low(h)));
  const cs = pick.trim() ? list(pick).filter((c) => low(c) !== kn) : shared;
  for (const c of cs) if (!a.pos.has(low(c)) || !b.pos.has(low(c))) throw new Error(`"${c}" must be a column in both tables. Shared columns: ${shared.join(', ')}`);
  const count = (x: Named) => { const k = x.pos.get(kn)!, n = new Map<string, number>(); for (const r of x.rows) { const v = low(r[k]); if (v) n.set(v, (n.get(v) ?? 0) + 1); } return n; };
  const na = count(a), nb = count(b);
  const same = (x: string, y: string) => {
    const p = numeric(x), q = numeric(y);
    if (!Number.isNaN(p) && !Number.isNaN(q)) return Math.abs(p - q) <= t + 1e-9;
    return loose ? low(x) === low(y) : x === y;
  };
  const rows: string[][] = [];
  for (const v of new Set([...maps[0].keys(), ...maps[1].keys()])) {
    const ra = maps[0].get(v), rb = maps[1].get(v), r = ra ?? rb!, x = ra ? a : b;
    const dup = [(na.get(v) ?? 0) > 1 && `${a.name} ×${na.get(v)}`, (nb.get(v) ?? 0) > 1 && `${b.name} ×${nb.get(v)}`].filter(Boolean);
    const diff = ra && rb ? cs.filter((c) => !same(ra[a.pos.get(low(c))!], rb[b.pos.get(low(c))!])) : [];
    const status = dup.length ? `duplicate key: ${dup.join(', ')}` : !rb ? `only in ${a.name}` : !ra ? `only in ${b.name}` : diff.length ? `mismatch: ${diff.join(', ')}` : 'match';
    const kind = status.split(':')[0].replace(/ in .*/, '');
    if (show !== 'All' && { Mismatches: 'mismatch', 'Missing rows': 'only', Duplicates: 'duplicate key', Matches: 'match' }[show] !== kind) continue;
    rows.push([r[x.pos.get(kn)!], status, ...cs.flatMap((c) => [ra ? ra[a.pos.get(low(c))!] : '', rb ? rb[b.pos.get(low(c))!] : ''])]);
  }
  return csvOf([a.head[a.pos.get(kn)!], 'status', ...cs.flatMap((c) => [`${c} (${a.name})`, `${c} (${b.name})`])], rows);
}

// ---------- find and replace ----------
/** args: find, replace, columns, match, match case */
export function findReplace(s: string, o: Opts): string {
  const t = table(s), [find, repl, pick, match, mcase] = o.args;
  const at = new Set(pick.trim() ? cols(t.head, pick) : t.head.map((_, i) => i));
  const fl = mcase ? 'g' : 'gi';
  const re = match === 'Regex' ? new RegExp(find, fl) : new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), fl);
  const swap = match === 'Whole cell'
    ? (v: string) => (mcase ? v.trim() === find.trim() : low(v) === low(find)) ? repl : v // an empty Find matches empty cells
    : (v: string) => (!find ? v : match === 'Regex' ? v.replace(re, repl) : v.replace(re, () => repl)); // a plain replacement is literal: no $1
  return out({ ...t, rows: t.rows.map((r) => r.map((v, i) => (at.has(i) ? swap(v) : v))) });
}

// ---------- group by, pivot ----------
const num = (x: number) => String(+x.toFixed(10));
const AGG: Record<string, (vs: string[]) => string> = {
  Sum: (vs) => { const xs = vs.map(numeric).filter((x) => !Number.isNaN(x)); return xs.length ? num(xs.reduce((a, b) => a + b, 0)) : ''; },
  Count: (vs) => String(vs.filter((v) => v.trim()).length),
  Average: (vs) => { const xs = vs.map(numeric).filter((x) => !Number.isNaN(x)); return xs.length ? num(xs.reduce((a, b) => a + b, 0) / xs.length) : ''; },
  Min: (vs) => { const xs = vs.map(numeric).filter((x) => !Number.isNaN(x)); return xs.length ? num(Math.min(...xs)) : ''; },
  Max: (vs) => { const xs = vs.map(numeric).filter((x) => !Number.isNaN(x)); return xs.length ? num(Math.max(...xs)) : ''; },
  'Distinct count': (vs) => String(new Set(vs.filter((v) => v.trim()).map(low)).size),
  First: (vs) => vs.find((v) => v.trim()) ?? '',
  Last: (vs) => [...vs].reverse().find((v) => v.trim()) ?? '',
};
/** modes: Group by, Pivot, Unpivot, Count values. args: group columns, value column, function, pivot column */
export function groupBy(s: string, o: Opts): string {
  const t = table(s), [g, valCol, fn, pivCol] = o.args, f = AGG[fn] ?? AGG.Sum;
  const gs = g.trim() ? cols(t.head, g) : [];
  if (o.mode === 'Unpivot') {
    if (!gs.length) throw new Error('Pick the columns to keep as they are; every other column becomes rows.');
    const rest = t.head.map((_, i) => i).filter((i) => !gs.includes(i));
    return csvOf([...gs.map((i) => t.head[i]), 'column', 'value'], t.rows.flatMap((r) => rest.map((i) => [...gs.map((j) => r[j]), t.head[i], r[i]])));
  }
  if (!gs.length) throw new Error('Pick at least one column to group by.');
  const groups = new Map<string, string[][]>();
  for (const r of t.rows) { const k = JSON.stringify(gs.map((i) => low(r[i]))); (groups.get(k) ?? groups.set(k, []).get(k)!).push(r); }
  const lead = (rs: string[][]) => gs.map((i) => rs[0][i]);
  if (o.mode === 'Count values') {
    const total = t.rows.length;
    return csvOf([...gs.map((i) => t.head[i]), 'count', 'percent'], [...groups.values()].sort((x, y) => y.length - x.length).map((rs) => [...lead(rs), String(rs.length), num(Math.round((rs.length / total) * 1e4) / 100)]));
  }
  const v = col(t.head, valCol);
  if (o.mode === 'Pivot') {
    const p = col(t.head, pivCol), keys = [...new Map(t.rows.map((r) => [low(r[p]), r[p]] as const)).entries()];
    return csvOf([...gs.map((i) => t.head[i]), ...keys.map(([, k]) => k || '(blank)')], [...groups.values()].map((rs) => [...lead(rs), ...keys.map(([k]) => { const vs = rs.filter((r) => low(r[p]) === k).map((r) => r[v]); return vs.length ? f(vs) : ''; })]));
  }
  return csvOf([...gs.map((i) => t.head[i]), `${fn.toLowerCase().replace(/ /g, '_')}_${t.head[v]}`, 'rows'], [...groups.values()].map((rs) => [...lead(rs), f(rs.map((r) => r[v])), String(rs.length)]));
}

// ---------- formula column ----------
type V = string | number | boolean;
type Fn = (r: string[], row: number) => V;
const toNum = (x: V) => (typeof x === 'number' ? x : typeof x === 'boolean' ? +x : x.trim() ? numeric(x) : 0); // a blank cell counts as 0, as in Excel
const toStr = (x: V) => (typeof x === 'number' ? num(x) : typeof x === 'boolean' ? (x ? 'TRUE' : 'FALSE') : x);
const truthy = (x: V) => (typeof x === 'string' ? !!x.trim() && !/^(false|0|no)$/i.test(x.trim()) : !!x);
const dayOf = (x: V) => { const d = Date.parse(toStr(x)); if (Number.isNaN(d)) throw new Error(`"${toStr(x)}" is not a date`); return d / 864e5; };
const FUNCS: Record<string, (a: V[], row: number) => V> = {
  IF: (a) => (truthy(a[0]) ? a[1] : a[2] ?? ''), AND: (a) => a.every(truthy), OR: (a) => a.some(truthy), NOT: (a) => !truthy(a[0]),
  CONCAT: (a) => a.map(toStr).join(''), UPPER: (a) => toStr(a[0]).toUpperCase(), LOWER: (a) => toStr(a[0]).toLowerCase(), TRIM: (a) => toStr(a[0]).trim(),
  LEN: (a) => toStr(a[0]).length, LEFT: (a) => toStr(a[0]).slice(0, toNum(a[1] ?? 1)), RIGHT: (a) => { const v = toStr(a[0]), n = toNum(a[1] ?? 1); return n > 0 ? v.slice(-n) : ''; },
  MID: (a) => toStr(a[0]).substr(toNum(a[1]) - 1, toNum(a[2])), REPLACE: (a) => toStr(a[0]).split(toStr(a[1])).join(toStr(a[2] ?? '')),
  CONTAINS: (a) => low(toStr(a[0])).includes(low(toStr(a[1]))), ISBLANK: (a) => !toStr(a[0]).trim(),
  ROUND: (a) => { const p = 10 ** toNum(a[1] ?? 0); return Math.round(toNum(a[0]) * p) / p; }, ABS: (a) => Math.abs(toNum(a[0])),
  MIN: (a) => Math.min(...a.map(toNum)), MAX: (a) => Math.max(...a.map(toNum)), SUM: (a) => a.map(toNum).reduce((x, y) => x + y, 0),
  DATE_DIFF: (a) => Math.round(dayOf(a[0]) - dayOf(a[1])), ROW: (_, row) => row + 1,
};
/** A small expression language, parsed once and run per row; never eval. Columns by name, or [name with spaces]. */
export function compileFormula(src: string, head: string[]): Fn {
  const toks: string[] = [], re = /\s*(?:(\d+\.?\d*|\.\d+)|("(?:[^"]|"")*"|'[^']*')|\[([^\]]+)\]|([A-Za-z_][\w.]*)|(>=|<=|<>|!=|==|[-+*/%&(),=<>]))/y;
  for (let m; re.lastIndex < src.trimEnd().length;) {
    if (!(m = re.exec(src))) throw new Error(`Can't read the formula near "${src.slice(re.lastIndex, re.lastIndex + 12)}".`);
    toks.push(m[1] !== undefined ? `#${m[1]}` : m[2] !== undefined ? `$${m[2].slice(1, -1).replace(/""/g, '"')}` : m[3] !== undefined ? `@${m[3]}` : m[4] ?? m[5]);
  }
  let i = 0;
  const peek = () => toks[i], take = (t?: string) => { if (t && low(toks[i] ?? '') !== low(t)) throw new Error(`Expected ${t} in the formula${toks[i] ? ` before "${toks[i].replace(/^[#$@]/, '')}"` : ''}.`); return toks[i++]; };
  const bin = (next: () => Fn, ops: string[], apply: (op: string, x: Fn, y: Fn) => Fn) => () => { let x = next(); while (peek() && ops.includes(low(peek()))) { const op = low(take()), y = next(); x = apply(op, x, y); } return x; };
  const eq = (x: V, y: V) => { const p = toNum(x), q = toNum(y); return !Number.isNaN(p) && !Number.isNaN(q) ? p - q : low(toStr(x)).localeCompare(low(toStr(y)), undefined, { numeric: true }); };
  const primary = (): Fn => {
    const t = take();
    if (t === undefined) throw new Error('The formula ends too early.');
    if (t === '(') { const e = or(); take(')'); return e; }
    if (t === '-') { const e = primary(); return (r, n) => -toNum(e(r, n)); }
    if (t[0] === '#') { const v = +t.slice(1); return () => v; }
    if (t[0] === '$') { const v = t.slice(1); return () => v; }
    if (low(t) === 'not') { const e = primary(); return (r, n) => !truthy(e(r, n)); }
    if (/^(true|false)$/i.test(t)) { const v = low(t) === 'true'; return () => v; }
    if (peek() === '(' && t[0] !== '@') {
      const f = FUNCS[t.toUpperCase()];
      if (!f) throw new Error(`Unknown function ${t}. Functions: ${Object.keys(FUNCS).join(', ')}`);
      take('('); const args: Fn[] = [];
      if (peek() !== ')') do args.push(or()); while (peek() === ',' && take(','));
      take(')');
      if (t.toUpperCase() === 'IF') return (r, n) => (truthy(args[0](r, n)) ? args[1]?.(r, n) ?? '' : args[2]?.(r, n) ?? ''); // only the branch taken runs
      return (r, n) => f(args.map((a) => a(r, n)), n);
    }
    const c = col(head, t.replace(/^@/, ''));
    return (r) => r[c] ?? '';
  };
  const mul = bin(primary, ['*', '/', '%'], (op, x, y) => (r, n) => { const a = toNum(x(r, n)), b = toNum(y(r, n)); if (Number.isNaN(a) || Number.isNaN(b)) throw new Error('not a number'); if (op !== '*' && b === 0) throw new Error('division by zero'); return op === '*' ? a * b : op === '/' ? a / b : a % b; });
  const add = bin(mul, ['+', '-', '&'], (op, x, y) => (r, n) => { if (op === '&') return toStr(x(r, n)) + toStr(y(r, n)); const a = toNum(x(r, n)), b = toNum(y(r, n)); if (Number.isNaN(a) || Number.isNaN(b)) throw new Error('not a number'); return op === '+' ? a + b : a - b; });
  const cmp = bin(add, ['=', '==', '!=', '<>', '>', '<', '>=', '<='], (op, x, y) => (r, n) => { const d = eq(x(r, n), y(r, n)); return op === '>' ? d > 0 : op === '<' ? d < 0 : op === '>=' ? d >= 0 : op === '<=' ? d <= 0 : op === '!=' || op === '<>' ? d !== 0 : d === 0; });
  const and = bin(cmp, ['and'], (_, x, y) => (r, n) => truthy(x(r, n)) && truthy(y(r, n)));
  const or: () => Fn = bin(and, ['or'], (_, x, y) => (r, n) => truthy(x(r, n)) || truthy(y(r, n)));
  if (!toks.length) throw new Error('Write a formula, like price * quantity.');
  const e = or();
  if (i < toks.length) throw new Error(`Unexpected "${toks[i].replace(/^[#$@]/, '')}" in the formula.`);
  return e;
}
/** args: new column, formula, on error */
export function formulaColumn(s: string, o: Opts): string {
  const t = table(s), [name, src] = o.args, f = compileFormula(src, t.head), c = name.trim() || 'result';
  const at = t.head.findIndex((h) => low(h) === low(c));
  const rows = t.rows.map((r, n) => { let v: string; try { v = toStr(f(r, n)); } catch (e) { v = `#ERROR ${(e as Error).message}`; } return at >= 0 ? r.map((x, j) => (j === at ? v : x)) : [...r, v]; });
  return out({ ...t, head: at >= 0 ? t.head : [...t.head, c], rows });
}

// ---------- charts ----------
const PAL = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#06b6d4', '#a855f7', '#84cc16', '#ec4899'];
export function niceTicks(lo: number, hi: number): number[] {
  if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / 5, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((x) => x >= raw)!;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v <= Math.ceil(hi / step) * step + step / 2; v += step) out.push(+v.toPrecision(12));
  return out;
}
const label = (n: number) => (Math.abs(n) >= 1e6 ? `${+(n / 1e6).toFixed(2)}M` : Math.abs(n) >= 1e4 ? `${+(n / 1e3).toFixed(1)}k` : String(+n.toFixed(2)));
export function chartData(s: string, o: Opts): { labels: string[]; series: [string, number[]][] } {
  const t = table(s), [, lab, vals, agg] = o.args;
  const li = lab.trim() ? col(t.head, lab) : 0;
  const vi = vals.trim() ? cols(t.head, vals) : t.head.map((_, i) => i).filter((i) => i !== li && t.rows.some((r) => r[i].trim()) && t.rows.every((r) => !r[i].trim() || isNum(r[i])));
  if (agg !== 'Count' && !vi.length) throw new Error('No numeric columns found. Name the value columns, separated by commas.');
  if (agg === 'None' || !agg) return { labels: t.rows.map((r) => r[li]), series: vi.map((i) => [t.head[i], t.rows.map((r) => numeric(r[i]))]) };
  const labels = uniq(t.rows.map((r) => r[li]));
  const group = (i: number) => labels.map((l) => {
    const xs = t.rows.filter((r) => r[li] === l).map((r) => numeric(r[i])).filter((x) => !Number.isNaN(x));
    const sum = xs.reduce((a, b) => a + b, 0);
    return agg === 'Average' ? (xs.length ? sum / xs.length : NaN) : sum;
  });
  if (agg === 'Count') return { labels, series: [['count', labels.map((l) => t.rows.filter((r) => r[li] === l).length)]] };
  return { labels, series: vi.map((i) => [`${t.head[i]} (${agg.toLowerCase()})`, group(i)]) };
}
export function chart(s: string, o: Opts): string {
  const type = o.args[0], title = o.args[4].trim(), { labels, series } = chartData(s, o);
  if (!labels.length) throw new Error('No data rows.');
  if (labels.length > 500) throw new Error(`${labels.length} points is too many to read; filter the data or aggregate by a column first.`);
  const W = 960, H = 540, font = 'font-family="system-ui, sans-serif"';
  const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${font}><rect width="${W}" height="${H}" fill="#fff"/>${title ? `<text x="${W / 2}" y="34" text-anchor="middle" font-size="20" font-weight="700" fill="#18181b">${esc(title)}</text>` : ''}`;
  const legend = (names: string[], y: number) => names.map((n, i) => `<rect x="${24 + (i % 4) * 230}" y="${y + Math.floor(i / 4) * 22}" width="12" height="12" rx="2" fill="${PAL[i % PAL.length]}"/><text x="${42 + (i % 4) * 230}" y="${y + 11 + Math.floor(i / 4) * 22}" font-size="13" fill="#3f3f46">${esc(short(n, 28))}</text>`).join('');

  if (type === 'Pie') {
    const vals = series[0][1].map((v) => (Number.isNaN(v) || v < 0 ? 0 : v)), total = vals.reduce((a, b) => a + b, 0);
    if (!total) throw new Error('A pie chart needs positive values.');
    const cx = 330, cy = H / 2 + (title ? 14 : 0), R = 200;
    let a0 = -Math.PI / 2;
    const slices = vals.map((v, i) => {
      const a1 = a0 + (v / total) * 2 * Math.PI, large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a: number) => `${(cx + R * Math.cos(a)).toFixed(2)} ${(cy + R * Math.sin(a)).toFixed(2)}`;
      const d = v === total ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${PAL[i % PAL.length]}"/>` : `<path d="M${cx} ${cy}L${p(a0)}A${R} ${R} 0 ${large} 1 ${p(a1)}Z" fill="${PAL[i % PAL.length]}" stroke="#fff" stroke-width="2"/>`;
      a0 = a1;
      return d;
    });
    const keys = labels.map((l, i) => `<rect x="580" y="${90 + i * 26}" width="14" height="14" rx="3" fill="${PAL[i % PAL.length]}"/><text x="602" y="${102 + i * 26}" font-size="14" fill="#3f3f46">${esc(short(l || '(blank)', 26))} · ${label(vals[i])} (${((vals[i] / total) * 100).toFixed(1)}%)</text>`).slice(0, 16);
    return `${head}${slices.join('')}${keys.join('')}${labels.length > 16 ? `<text x="580" y="${90 + 16 * 26 + 12}" font-size="13" fill="#71717a">+${labels.length - 16} more</text>` : ''}</svg>`;
  }

  const all = series.flatMap(([, v]) => v).filter((v) => !Number.isNaN(v));
  if (!all.length) throw new Error('No numbers in the value columns.');
  const ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all));
  const lo = ticks[0], hi = ticks.at(-1)!, L = 72, R = W - 24, T = title ? 60 : 28, legendRows = series.length > 1 ? Math.ceil(series.length / 4) : 0, B = H - 64 - legendRows * 22;
  const y = (v: number) => B - ((v - lo) / (hi - lo)) * (B - T), band = (R - L) / labels.length, x = (i: number) => L + band * (i + 0.5);
  const every = Math.ceil(labels.length / 24);
  const axes = [
    ...ticks.map((v) => `<line x1="${L}" x2="${R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="${v === 0 ? '#a1a1aa' : '#e4e4e7'}"/><text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#71717a">${label(v)}</text>`),
    ...labels.map((l, i) => (i % every ? '' : `<text x="${x(i).toFixed(1)}" y="${B + 18}" text-anchor="${labels.length > 8 ? 'end' : 'middle'}" font-size="12" fill="#52525b"${labels.length > 8 ? ` transform="rotate(-35 ${x(i).toFixed(1)} ${B + 18})"` : ''}>${esc(short(l, 14))}</text>`)),
  ];
  let marks = '';
  if (type === 'Bar') {
    const gw = band * 0.8, bw = gw / series.length;
    marks = series.map(([, v], si) => v.map((n, i) => (Number.isNaN(n) ? '' : `<rect x="${(x(i) - gw / 2 + si * bw).toFixed(1)}" y="${Math.min(y(n), y(0)).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${Math.abs(y(n) - y(0)).toFixed(1)}" fill="${PAL[si % PAL.length]}" rx="2"/>`)).join('')).join('');
  } else {
    marks = series.map(([, v], si) => {
      const pts = v.map((n, i) => (Number.isNaN(n) ? null : `${x(i).toFixed(1)},${y(n).toFixed(1)}`)).filter(Boolean) as string[];
      const c = PAL[si % PAL.length];
      const area = type === 'Area' && pts.length > 1 ? `<polygon points="${pts[0].split(',')[0]},${y(Math.max(lo, 0)).toFixed(1)} ${pts.join(' ')} ${pts.at(-1)!.split(',')[0]},${y(Math.max(lo, 0)).toFixed(1)}" fill="${c}" opacity=".15"/>` : '';
      return `${area}<polyline points="${pts.join(' ')}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>${labels.length <= 60 ? pts.map((p) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="3.5" fill="${c}"/>`).join('') : ''}`;
    }).join('');
  }
  return `${head}${axes.join('')}${marks}${series.length > 1 ? legend(series.map(([n]) => n), H - 18 - legendRows * 22) : ''}</svg>`;
}

// ---------- markdown ----------
export async function markdown(s: string, o: Opts): Promise<string> {
  const [{ micromark }, { gfm, gfmHtml }] = await Promise.all([import('micromark'), import('micromark-extension-gfm')]);
  return micromark(s, { extensions: [gfm()], htmlExtensions: [gfmHtml()], allowDangerousHtml: o.args[0] === '1' });
}
const MD_CSS = 'body{margin:0 auto;max-width:760px;padding:24px;font:16px/1.65 system-ui,sans-serif;color:#18181b;background:#fff}h1,h2,h3{line-height:1.25;margin:1.4em 0 .5em}h1{font-size:2em}h2{font-size:1.5em;border-bottom:1px solid #e4e4e7;padding-bottom:.2em}code{font:.9em ui-monospace,monospace;background:#f4f4f5;padding:.1em .35em;border-radius:4px}pre{background:#f4f4f5;padding:12px 14px;border-radius:8px;overflow:auto}pre code{background:none;padding:0}blockquote{margin:1em 0;padding:0 1em;border-left:4px solid #d4d4d8;color:#52525b}table{border-collapse:collapse}th,td{border:1px solid #e4e4e7;padding:6px 10px}img{max-width:100%}a{color:#4f46e5}li input{margin-right:.4em}';
const MD_SAMPLE = '# Release notes\n\nVersion **2.4** ships faster builds and a new `--watch` flag.\n\n## What changed\n\n- [x] Parallel compilation\n- [x] Smaller bundles\n- [ ] Plugin API (next release)\n\n| Metric | Before | After |\n|---|---:|---:|\n| Build | 48 s | 21 s |\n| Bundle | 412 kB | 288 kB |\n\n> Upgrade with `npm i tool@2.4`. Nothing breaks.\n\n```js\nbuild({ watch: true });\n```\n\nRead the [full changelog](https://example.com/changelog). ~~Old flag~~ removed.';

const csvSample = 'name,team,city,age,salary,start_date\nAsha Rao,Platform,Bengaluru,31,"98,000",2021-03-14\nBen Ortiz,Design,Lisbon,27,72000,2023-01-09\nChen Wei,Platform,Singapore,38,121000,2018-07-02\nDana Kim,Data,Seoul,,88000,2022-11-21\nEli Novak,Design,Prague,45,94000,2016-05-30\nFatima Zahra,Data,Casablanca,29,,2024-02-12\nAsha Rao,Platform,Bengaluru,31,"98,000",2021-03-14';
const tablePreview = (f: (s: string, o: Opts) => Table) => (_: string, o: Opts) => htmlTable(f(o.input ?? '', o));

const MD: Micro = {
  sample: MD_SAMPLE, inLabel: 'Markdown', outLabel: 'HTML', placeholder: 'Write Markdown. GitHub-flavored: tables, task lists, strikethrough and autolinks.',
  args: [['Allow raw HTML', '', 'check']],
  run: markdown, download: ['document.html', 'text/html'],
  preview: (out) => `<!doctype html><meta charset="utf-8"><style>${MD_CSS}</style>${out}`,
};
const ANALYZE = (modes: string[]): Micro => ({
  sample: csvSample, modes, inLabel: 'CSV', outLabel: 'Report', slow: true, table: true,
  run: (s, o) => (o.mode === 'Missing values' ? missing(s) : profile(s)),
});

// Excel: the worker reads a workbook sheet as CSV text, so these are table tools named for the file people have.
const xl = (o: Partial<Micro> & Pick<Micro, 'run'>): Micro => ({ slow: true, table: true, filesFirst: true, sample: csvSample, inLabel: 'Sheet', placeholder: 'Drop an Excel file on the Files tab, or paste cells copied from a sheet.', ...o });
const sameTable = (s: string) => toCsv(parseCsv(s, detectDelimiter(s)), ',');

const multi = (o: Partial<Micro> & Pick<Micro, 'run' | 'sample'>): Micro => ({ slow: true, table: true, multi: true, filesFirst: true, form: true, outTable: () => true, inLabel: 'Tables', outLabel: 'Result', placeholder: 'Drop two or more CSV or Excel files on the Files tab, or paste tables here separated by a line of ---', download: ['result.csv', 'text/csv'], ...o });
const FILL = multi({
  sample: 'api,epic,owner,auth,rate_limit\nGET /users,Epic1,,,\nPOST /orders,Epic2,,,\nGET /health,Epic3,,,\nDELETE /users,Epic1,Ops,,\n---\napi,owner,auth,rate_limit\nGET /users,Identity team,OAuth2,100/min\nPOST /orders,Commerce,,50/min\n---\napi,owner,auth,rate_limit\nGET /users,Old team,API key,60/min\nPOST /orders,Commerce,OAuth2,30/min\nDELETE /users,Identity team,OAuth2,10/min',
  args: [['Key column (in every table)', 'api', 'column'], ['Columns to fill (blank = all)', '', 'columns'], ['Only rows where column (blank = all rows)', 'epic'], ['…has one of these values', 'Epic1, Epic2', 'textarea'], ['Other rows', 'Keep unchanged', 'select:Keep unchanged|Leave out'], ['Overwrite cells that have a value', '', 'check'], ['Add a filled_from column', '1', 'check']],
  run: fillFrom, download: ['filled.csv', 'text/csv'],
});
const JOIN = multi({
  sample: 'id,name,email\n1,Ada,ada@example.com\n2,Grace,\n3,Linus,linus@example.com\n---\nid,email,plan\n2,grace@example.com,Pro\n3,linus@old.example.com,Free\n4,margaret@example.com,Team',
  args: [['Key column (in every table)', 'id', 'column'], ['Columns (blank = all)', '', 'columns'], ['Rows', 'Keys in any file', 'select:Keys in any file|Keys in the first file|Keys in every file']],
  run: joinFiles, download: ['joined.csv', 'text/csv'],
});
const FIND = multi({
  sample: 'order_id,customer,status\nA-100,Ada,paid\nA-101,Grace,refunded\nA-102,Linus,paid\n---\norder_id,customer,amount\nB-200,Ada,40\nB-201,Margaret,95',
  args: [['Column', 'customer', 'column'], ['Values (one per line or comma-separated)', 'Ada, Margaret', 'textarea'], ['Match', 'Same value (any case)', 'select:Same value (any case)|Contains'], ['Add a source_file column', '1', 'check']],
  run: findRows, download: ['matches.csv', 'text/csv'],
});
const APPEND = multi({
  sample: 'name,email,city\nAda,ada@example.com,London\nGrace,grace@example.com,New York\n---\nemail,name,team\nlinus@example.com,Linus,Kernel',
  args: [['Add a source_file column', '1', 'check']],
  run: appendFiles, download: ['merged.csv', 'text/csv'],
});

const COMPARE = multi({
  modes: ['Rows', 'Columns'],
  sample: 'txn_id,amount,status\nTXN001,500,paid\nTXN002,1000,paid\nTXN003,750,paid\nTXN005,20,paid\nTXN005,20,paid\n---\ntxn_id,amount,status\nTXN001,500.00,PAID\nTXN002,950,paid\nTXN004,300,paid\nTXN005,20,paid',
  args: [['Key column (in both tables)', 'txn_id', 'column'], ['Columns to compare (blank = all shared)', '', 'columns'], ['Show', 'All', 'select:All|Mismatches|Missing rows|Duplicates|Matches'], ['Number tolerance', '0', 'number'], ['Ignore case and spaces', '1', 'check']],
  run: compareFiles, download: ['comparison.csv', 'text/csv'],
});
const UPDATE: Micro = { ...FILL, sample: 'customer_id,name,status,balance\nC1,Ada,active,120\nC2,Grace,active,80\nC3,Linus,paused,0\n---\ncustomer_id,status,balance\nC2,closed,0\nC3,,15\nC4,active,60',
  args: FILL.args!.map(([l, d, k], i) => [l, ['customer_id', '', '', '', 'Keep unchanged', '1', '1'][i] ?? d, k] as Arg).concat([['Add keys only in other sheets', '1', 'check']]) };
FILL.args!.push(['Add keys only in other sheets', '', 'check']);
const one = (o: Partial<Micro> & Pick<Micro, 'run' | 'args'>): Micro => ({ slow: true, table: true, form: true, outTable: () => true, sample: csvSample, inLabel: 'CSV', ...o });
const REPLACE = one({
  args: [['Find', 'Platform'], ['Replace with', 'Infrastructure'], ['Columns (blank = all)', '', 'columns'], ['Match', 'Part of cell', 'select:Part of cell|Whole cell|Regex'], ['Match case', '', 'check']],
  run: findReplace, download: ['replaced.csv', 'text/csv'],
});
const GROUP = one({
  modes: ['Group by', 'Pivot', 'Count values', 'Unpivot'],
  args: [['Group by (Unpivot: columns to keep)', 'team', 'columns'], ['Value column', 'salary', 'column'], ['Function', 'Sum', 'select:Sum|Count|Average|Min|Max|Distinct count|First|Last'], ['Pivot: columns from', 'city', 'column']],
  run: groupBy, download: ['grouped.csv', 'text/csv'],
});
const FORMULA = one({
  args: [['New column (or an existing one to replace)', 'salary_next_year'], ['Formula', 'ROUND(salary * 1.1, 0)', 'textarea']],
  run: formulaColumn, download: ['formula.csv', 'text/csv'],
});

export const TOOLS: Record<string, Micro> = {
  'excel-viewer': xl({ outTable: () => true, outLabel: 'CSV', run: sameTable }),
  'excel-to-csv': xl({ modes: Object.keys(DELIMS), outTable: () => true, outLabel: 'CSV', download: ['sheet.csv', 'text/csv'], run: (s, o) => toCsv(parseCsv(s, detectDelimiter(s)), DELIMS[o.mode] ?? ',') }),
  'excel-to-json': xl({ ...MICRO['csv-to-json'], filesFirst: true, inLabel: 'Sheet', placeholder: 'Drop an Excel file on the Files tab, or paste cells copied from a sheet.' }),
  'excel-to-sql': xl({ ...MICRO['csv-to-sql'], filesFirst: true, inLabel: 'Sheet', placeholder: 'Drop an Excel file on the Files tab, or paste cells copied from a sheet.' }),
  'csv-to-excel': { slow: true, table: true, sample: csvSample, inLabel: 'CSV', outTable: () => true, outLabel: 'CSV', run: sameTable },
  'csv-studio': {
    slow: true, table: true, outTable: (o) => o.args[3] === 'CSV' || o.args[3] === 'TSV',
    sample: csvSample, inLabel: 'CSV', form: true,
    args: [['Columns (blank = all)', 'name, team, salary', 'columns'], ['Rename (old=new)', 'salary=annual_salary'], ['Rows (e.g. 1-100)', ''], ['Output', 'CSV', 'select:CSV|TSV|JSON|Markdown table|HTML table']],
    run: (s, o) => render(studio(s, o), o.args[3]),
    preview: tablePreview(studio),
  },
  'csv-analyzer': ANALYZE(['Profile', 'Missing values']),
  'csv-missing': ANALYZE(['Missing values', 'Profile']),
  'csv-cleaner': {
    slow: true, table: true, outTable: () => true, 
    sample: '  First Name ,LAST name,  Email \n  ada ,  Lovelace,ada@example.com\n,,\ngrace,   Hopper ,  grace@example.com\ngrace,   Hopper ,  grace@example.com', inLabel: 'CSV', outLabel: 'Clean CSV', form: true,
    args: [['Trim cells', '1', 'check'], ['Collapse repeated spaces', '1', 'check'], ['Remove empty rows', '1', 'check'], ['Remove duplicate rows', '1', 'check'], ['Remove empty columns', '', 'check'], ['Header case', 'snake_case', 'select:Keep|snake_case|lowercase|Title Case'], ['Fill empty cells with', '']],
    run: clean, download: ['clean.csv', 'text/csv'],
  },
  'csv-split-column': {
    slow: true, table: true, outTable: () => true, 
    sample: 'id,full_name,email\n1,Ada Lovelace,ada@example.com\n2,Grace Brewster Hopper,grace@example.com\n3,Linus,linus@example.com', inLabel: 'CSV', form: true,
    args: [['Column', 'full_name', 'column'], ['Separator', ' '], ['Max parts (0 = all)', '2', 'number'], ['New column names', 'first_name, last_name'], ['Keep original column', '', 'check']],
    run: splitCol, download: ['split.csv', 'text/csv'],
  },
  'csv-merge-columns': {
    slow: true, table: true, outTable: () => true, 
    sample: 'id,first_name,last_name,city\n1,Ada,Lovelace,London\n2,Grace,Hopper,New York\n3,Linus,,Helsinki', inLabel: 'CSV', form: true,
    args: [['Columns to merge', 'first_name, last_name', 'columns'], ['Separator', ' '], ['New column name', 'full_name'], ['Keep original columns', '', 'check']],
    run: mergeCols, download: ['merged.csv', 'text/csv'],
  },
  'csv-sort-filter': {
    slow: true, table: true, outTable: () => true, 
    sample: csvSample, inLabel: 'CSV', form: true,
    args: [['Filter', 'team = Platform and age > 30'], ['Sort by', 'salary', 'column'], ['Order', 'Descending', 'select:Ascending|Descending'], ['Limit (blank = all)', '', 'number']],
    run: (s, o) => out(sortFilter(s, o)), download: ['filtered.csv', 'text/csv'],
    preview: tablePreview(sortFilter),
  },
  'fill-from-other-sheets': FILL,
  'autofill-excel-from-another-sheet': FILL,
  'join-csv-files': JOIN,
  'vlookup-two-files': JOIN,
  'search-csv-files': FIND,
  'filter-rows-by-list': FIND,
  'merge-csv-files': APPEND,
  'update-csv-from-another-csv': UPDATE,
  'compare-csv-files': COMPARE,
  'compare-two-excel-files': COMPARE,
  'reconcile-transactions': { ...COMPARE, args: COMPARE.args!.map((a, i) => (i === 2 ? [a[0], 'Mismatches', a[2]] as Arg : a)) },
  'csv-find-replace': REPLACE,
  'csv-group-by': GROUP,
  'pivot-table-online': { ...GROUP, modes: ['Pivot', 'Group by', 'Count values', 'Unpivot'] },
  'csv-formula': FORMULA,
  'combine-excel-files': APPEND,
  'csv-chart': {
    slow: true, table: true,
    sample: 'month,revenue,costs\nJan,42000,31000\nFeb,45500,30500\nMar,51000,33800\nApr,49800,34100\nMay,56300,35500\nJun,61200,36900', inLabel: 'CSV', outLabel: 'SVG', form: true,
    args: [['Chart', 'Bar', 'select:Bar|Line|Area|Pie'], ['Label column (blank = first)', '', 'column'], ['Value columns (blank = all numeric)', '', 'columns'], ['Group by label', 'None', 'select:None|Sum|Average|Count'], ['Title', 'Revenue vs costs, H1']],
    run: chart, png: 1920, download: ['chart.svg', 'image/svg+xml'],
    preview: (svg) => `<!doctype html><meta charset="utf-8"><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">${svg.replace('<svg', '<svg style="max-width:100%;height:auto"')}</body>`,
  },
  'markdown-editor': MD,
  'markdown-preview': MD,
};

