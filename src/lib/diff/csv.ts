import { diffArrays } from 'diff';
import { normalize, pairRuns } from './lines.ts';
import { inline } from './similar.ts';
import { noStats, type CsvResult, type CsvRow, type Opts, type Stats } from './types.ts';

const DELIMS = [',', ';', '\t', '|'];

/** The delimiter used the same number of times on 90% or more of the first 50 non-empty lines, or null. */
export function sniffDelimiter(text: string): string | null {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 50);
  if (lines.length < 2) return null;
  let best: string | null = null, bestN = 0;
  for (const d of DELIMS) {
    const counts = lines.map((l) => l.split(d).length - 1);
    const n = counts[0];
    if (n < 1) continue;
    if (counts.filter((c) => c === n).length / counts.length >= 0.9 && n > bestN) { best = d; bestN = n; }
  }
  return best;
}

/** RFC 4180: quoted fields may hold the delimiter, newlines and doubled quotes. */
export function parseCsv(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

const numeric = (s: string) => /^\s*-?\d+([.,]\d+)?\s*$/.test(s);
const looksHeader = (r: string[] | undefined) => !!r && r.every((c) => c.trim() && !numeric(c)) && new Set(r).size === r.length;

/** Rows matched by a key column (or by order), columns matched by header name, changed cells highlighted. */
export function diffCsv(a: string, b: string, o: Opts, key?: string | null): { csv: CsvResult; stats: Stats } {
  const delim = sniffDelimiter(a) ?? sniffDelimiter(b) ?? ',';
  const A = parseCsv(a, delim), B = parseCsv(b, delim);
  const header = looksHeader(A[0]) && looksHeader(B[0]);
  const width = Math.max(0, ...A.map((r) => r.length), ...B.map((r) => r.length));
  const numbered = Array.from({ length: width }, (_, i) => String(i + 1));
  const ha = header ? A[0] : numbered, hb = header ? B[0] : numbered;
  const ra = header ? A.slice(1) : A, rb = header ? B.slice(1) : B;
  const names = [...ha, ...hb.filter((n) => !ha.includes(n))];
  const columns = names.map((name) => ({ name, status: (!hb.includes(name) ? 'removed' : !ha.includes(name) ? 'added' : 'same') as 'same' | 'added' | 'removed' }));
  const ia = new Map(ha.map((n, i) => [n, i])), ib = new Map(hb.map((n, i) => [n, i]));
  const val = (r: string[], m: Map<string, number>, n: string) => { const i = m.get(n); return i === undefined ? '' : (r[i] ?? ''); };
  const norm = (s: string) => normalize(o.trimCells ? s.trim() : s, o);
  const common = columns.filter((c) => c.status === 'same').map((c) => c.name);

  const unique = (rows: string[][], m: Map<string, number>, n: string) => {
    const vs = rows.map((r) => norm(val(r, m, n)));
    return vs.every((v) => v !== '') && new Set(vs).size === vs.length;
  };
  const k = key === null ? null : key && common.includes(key) ? key : (common.find((n) => ra.length + rb.length > 0 && unique(ra, ia, n) && unique(rb, ib, n)) ?? null);

  const line = (r: string[], m: Map<string, number>) => names.map((n) => val(r, m, n));
  const compareRows = (x: string[], y: string[]): CsvRow => {
    const cells = names.map((n, i) => {
      if (columns[i].status !== 'same') return null;
      const va = val(x, ia, n), vb = val(y, ib, n);
      return norm(va) === norm(vb) ? null : inline(va, vb);
    });
    return { kind: cells.some(Boolean) ? 'changed' : 'same', key: k ? val(y, ib, k) : undefined, a: line(x, ia), b: line(y, ib), cells };
  };

  const rows: CsvRow[] = [];
  if (k) {
    const byKey = new Map(rb.map((r) => [norm(val(r, ib, k)), r]));
    const seen = new Set<string>();
    for (const r of ra) {
      const id = norm(val(r, ia, k)), m = byKey.get(id);
      if (m) { seen.add(id); rows.push(compareRows(r, m)); }
      else rows.push({ kind: 'del', key: val(r, ia, k), a: line(r, ia) });
    }
    for (const r of rb) if (!seen.has(norm(val(r, ib, k)))) rows.push({ kind: 'add', key: val(r, ib, k), b: line(r, ib) });
  } else {
    const ja = ra.map((r) => common.map((n) => norm(val(r, ia, n))).join('\u0001'));
    const jb = rb.map((r) => common.map((n) => norm(val(r, ib, n))).join('\u0001'));
    let x = 0, y = 0;
    const parts = diffArrays(ja, jb);
    for (let p = 0; p < parts.length; p++) {
      if (!parts[p].added && !parts[p].removed) { for (const _ of parts[p].value) rows.push(compareRows(ra[x++], rb[y++])); continue; }
      const L: number[] = [], R: number[] = [];
      while (p < parts.length && (parts[p].added || parts[p].removed)) { for (const _ of parts[p].value) parts[p].removed ? L.push(x++) : R.push(y++); p++; }
      p--;
      for (const [i, j] of pairRuns(L.map((n) => ja[n].replaceAll('\u0001', ' ')), R.map((n) => jb[n].replaceAll('\u0001', ' ')))) {
        if (i !== null && j !== null) rows.push(compareRows(ra[L[i]], rb[R[j]]));
        else if (i !== null) rows.push({ kind: 'del', a: line(ra[L[i]], ia) });
        else rows.push({ kind: 'add', b: line(rb[R[j!]], ib) });
      }
    }
  }
  const stats = noStats();
  for (const r of rows) if (r.kind === 'changed') stats.changed++; else if (r.kind === 'add') stats.added++; else if (r.kind === 'del') stats.removed++;
  return { csv: { columns, key: k, rows }, stats };
}
