import { diffArrays } from 'diff';
import { inline, similarity } from './similar.ts';
import { noStats, type Opts, type Row, type Stats } from './types.ts';

export function normalize(s: string, o: Opts): string {
  let t = o.ignoreCase ? s.toLowerCase() : s;
  if (o.ignoreWhitespace) t = t.replace(/\s+/g, ' ').trim();
  return t;
}

/** Cheap 0..1 score from the shared start and end; catches one-word edits in long or single-token lines. */
function edgeRatio(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  let p = 0;
  while (p < n && a[p] === b[p]) p++;
  let s = 0;
  while (s < n - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  return a.length + b.length ? (2 * (p + s)) / (a.length + b.length) : 1;
}

export const pairScore = (a: string, b: string) =>
  Math.max(edgeRatio(a, b), a.length > 2000 || b.length > 2000 ? 0 : similarity(a, b));

type Pair = [number, number] | [number, null] | [null, number];

/** Pairs removed with added lines in order, keeping only pairs scoring 0.5 or more; the rest stay unpaired. */
export function pairRuns(del: string[], add: string[]): Pair[] {
  const out: Pair[] = [];
  const n = del.length, m = add.length;
  const matched: [number, number][] = [];
  if (n * m <= 40000) {
    const sc = del.map((d) => add.map((a) => pairScore(d, a)));
    const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
    for (let i = 1; i <= n; i++)
      for (let j = 1; j <= m; j++) {
        const s = sc[i - 1][j - 1];
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1], s >= 0.5 ? dp[i - 1][j - 1] + s : -1);
      }
    for (let i = n, j = m; i > 0 && j > 0; ) {
      const s = sc[i - 1][j - 1];
      if (s >= 0.5 && dp[i][j] === dp[i - 1][j - 1] + s) { matched.unshift([i - 1, j - 1]); i--; j--; }
      else if (dp[i][j] === dp[i - 1][j]) i--;
      else j--;
    }
  } else {
    // shortcut: past 200x200 pair by position; fine for bulk rewrites, upgrade if real diffs need better
    for (let k = 0; k < Math.min(n, m); k++) if (pairScore(del[k], add[k]) >= 0.5) matched.push([k, k]);
  }
  let i = 0, j = 0;
  for (const [x, y] of [...matched, [n, m] as [number, number]]) {
    while (i < x) out.push([i++, null]);
    while (j < y) out.push([null, j++]);
    if (x < n) out.push([i++, j++]);
  }
  return out;
}

type Line = { text: string; no: number; key: string };
const toLines = (s: string, o: Opts): Line[] =>
  (s === '' ? [] : s.split(o.ignoreEol ? /\r?\n/ : '\n'))
    .map((text, i) => ({ text, no: i + 1, key: normalize(text, o) }))
    .filter((l) => !(o.ignoreBlank && !l.text.trim()));

/** Builds rows from two sequences of units (lines or sentences), pairing edited units and marking moved ones. */
export function alignUnits(A: Line[], B: Line[]): { rows: Row[]; stats: Stats } {
  const rows: Row[] = [];
  const stats = noStats();
  let ia = 0, ib = 0;
  const parts = diffArrays(A.map((l) => l.key), B.map((l) => l.key));
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k];
    if (!p.added && !p.removed) {
      for (let c = 0; c < p.value.length; c++, ia++, ib++) rows.push({ kind: 'same', a: A[ia].text, b: B[ib].text, aNo: A[ia].no, bNo: B[ib].no });
      continue;
    }
    const del: Line[] = [], add: Line[] = [];
    while (k < parts.length && (parts[k].added || parts[k].removed)) {
      const q = parts[k];
      for (let c = 0; c < q.value.length; c++) q.removed ? del.push(A[ia++]) : add.push(B[ib++]);
      k++;
    }
    k--;
    for (const [x, y] of pairRuns(del.map((l) => l.key), add.map((l) => l.key))) {
      if (x !== null && y !== null) {
        const a = del[x], b = add[y];
        const seg = a.text.length > 2000 || b.text.length > 2000 ? null : inline(a.text, b.text);
        rows.push({ kind: 'changed', a: a.text, b: b.text, aNo: a.no, bNo: b.no, segA: seg?.a, segB: seg?.b });
      } else if (x !== null) rows.push({ kind: 'del', a: del[x].text, aNo: del[x].no });
      else rows.push({ kind: 'add', b: add[y!].text, bNo: add[y!].no });
    }
  }
  // Moved: a removed unit that reappears verbatim elsewhere (12+ chars) is one move, not a delete and an add.
  const keyOf = (r: Row, side: 'a' | 'b') => (side === 'a' ? A : B).find((l) => l.no === (side === 'a' ? r.aNo : r.bNo))?.key ?? '';
  const adds = new Map<string, Row[]>();
  for (const r of rows) if (r.kind === 'add') { const key = keyOf(r, 'b'); if (key.trim().length >= 12) adds.set(key, [...(adds.get(key) ?? []), r]); }
  let moveId = 0;
  for (const r of rows) {
    if (r.kind !== 'del') continue;
    const hit = adds.get(keyOf(r, 'a'))?.shift();
    if (hit) { r.kind = hit.kind = 'moved'; r.moveId = hit.moveId = ++moveId; }
  }
  for (const r of rows) {
    if (r.kind === 'changed') stats.changed++;
    else if (r.kind === 'add') stats.added++;
    else if (r.kind === 'del') stats.removed++;
  }
  stats.moved = moveId;
  return { rows, stats };
}

export const diffLinesMode = (a: string, b: string, o: Opts) => alignUnits(toLines(a, o), toLines(b, o));
export type { Line };
