/** Data and document tools: CSV studio, profiling, cleaning, sorting and filtering, charts, and a Markdown editor. */
import type { Micro, Opts } from './types.ts';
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

