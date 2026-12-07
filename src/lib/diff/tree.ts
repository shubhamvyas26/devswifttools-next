import { diffArrays } from 'diff';
import { parseDocument } from 'yaml';
import { normalize, pairRuns } from './lines.ts';
import { inline } from './similar.ts';
import { noStats, type Opts, type Stats, type TreeChange } from './types.ts';

const at = (text: string, pos: number) => {
  const before = text.slice(0, pos).split('\n');
  return `line ${before.length}, column ${before[before.length - 1].length + 1}`;
};

/** Parses JSON or YAML; errors name the line and column. */
export function parseTree(text: string, mode: 'json' | 'yaml'): { ok: true; value: unknown } | { ok: false; error: string } {
  if (mode === 'json') {
    try { return { ok: true, value: JSON.parse(text) }; }
    catch (e) {
      const msg = (e as Error).message;
      const lc = msg.match(/line (\d+) column (\d+)/);
      const pos = msg.match(/position (\d+)/);
      const where = lc ? `line ${lc[1]}, column ${lc[2]}` : at(text, pos ? +pos[1] : text.length);
      return { ok: false, error: `JSON error at ${where}: ${msg.replace(/\s*\(line.*$|\s*at position.*$/, '')}` };
    }
  }
  const doc = parseDocument(text);
  const err = doc.errors[0];
  if (err) {
    const p = err.linePos?.[0];
    return { ok: false, error: `YAML error at line ${p?.line ?? 1}, column ${p?.col ?? 1}: ${err.message.split('\n')[0]}` };
  }
  return { ok: true, value: doc.toJS() };
}

const kind = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const isObj = (v: unknown): v is Record<string, unknown> => kind(v) === 'object';

/** Pretty JSON with keys sorted at every level: the same value always prints the same. */
export function canonical(v: unknown): string {
  const sort = (x: unknown): unknown =>
    Array.isArray(x) ? x.map(sort) : isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sort(x[k])])) : x;
  return JSON.stringify(sort(v), null, 2) ?? 'undefined';
}

const prop = (path: string, k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? (path ? `${path}.${k}` : k) : `${path}[${JSON.stringify(k)}]`);
const KEYS = ['id', 'key', 'name', 'uuid', 'slug'];

/** The first of id/key/name/uuid/slug that every item on both sides has, with unique primitive values. */
function matchKey(a: unknown[], b: unknown[]): string | null {
  for (const k of KEYS) {
    const ok = (xs: unknown[]) => {
      const seen = new Set<unknown>();
      for (const x of xs) {
        if (!isObj(x) || !(k in x) || isObj(x[k]) || Array.isArray(x[k]) || seen.has(x[k])) return false;
        seen.add(x[k]);
      }
      return true;
    };
    if (a.length && b.length && ok(a) && ok(b)) return k;
  }
  return null;
}

/** Changes between two parsed documents, as key paths. Key order never counts. */
export function diffTree(a: unknown, b: unknown, o: Opts): { changes: TreeChange[]; stats: Stats } {
  const out: TreeChange[] = [];
  const walk = (x: unknown, y: unknown, path: string) => {
    const kx = kind(x), ky = kind(y);
    if (kx !== ky) { out.push({ path, kind: 'type', old: x, new: y }); return; }
    if (isObj(x) && isObj(y)) {
      for (const k of Object.keys(x)) k in y ? walk(x[k], y[k], prop(path, k)) : out.push({ path: prop(path, k), kind: 'removed', old: x[k] });
      for (const k of Object.keys(y)) if (!(k in x)) out.push({ path: prop(path, k), kind: 'added', new: y[k] });
      return;
    }
    if (Array.isArray(x) && Array.isArray(y)) return walkArray(x, y, path);
    if (typeof x === 'string' && typeof y === 'string') {
      if (normalize(x, o) !== normalize(y, o)) { const s = inline(x, y); out.push({ path, kind: 'changed', old: x, new: y, segA: s.a, segB: s.b }); }
      return;
    }
    if (x !== y) out.push({ path, kind: 'changed', old: x, new: y });
  };
  const walkArray = (x: unknown[], y: unknown[], path: string) => {
    const k = matchKey(x, y);
    if (k) {
      const id = (v: unknown) => (v as Record<string, unknown>)[k];
      const seg = (v: unknown) => `${path}[${k}=${String(id(v))}]`;
      const ys = new Map(y.map((v, i) => [id(v), i]));
      const xs = new Map(x.map((v, i) => [id(v), i]));
      const common = x.filter((v) => ys.has(id(v))).map(id);
      const order = y.filter((v) => xs.has(id(v))).map(id);
      // Items outside the longest common order are the ones that moved; shifting from inserts is not a move.
      const kept = new Set<unknown>();
      for (const p of diffArrays(common.map(String), order.map(String))) if (!p.added && !p.removed) p.value.forEach((v) => kept.add(v));
      for (const v of x) {
        const j = ys.get(id(v));
        if (j === undefined) { out.push({ path: seg(v), kind: 'removed', old: v }); continue; }
        if (!o.ignoreArrayOrder && !kept.has(String(id(v)))) out.push({ path: seg(v), kind: 'moved', from: xs.get(id(v)), to: j });
        walk(v, y[j], seg(v));
      }
      for (const v of y) if (!xs.has(id(v))) out.push({ path: seg(v), kind: 'added', new: v });
      return;
    }
    const cx = x.map(canonical), cy = y.map(canonical);
    if (o.ignoreArrayOrder) {
      const pool = new Map<string, number[]>();
      cy.forEach((c, i) => pool.set(c, [...(pool.get(c) ?? []), i]));
      const left: number[] = [];
      cx.forEach((c, i) => (pool.get(c)?.length ? pool.get(c)!.shift() : left.push(i)));
      const right = [...pool.values()].flat().sort((p, q) => p - q);
      return pairUp(left, right);
    }
    let ia = 0, ib = 0;
    const parts = diffArrays(cx, cy);
    for (let p = 0; p < parts.length; p++) {
      if (!parts[p].added && !parts[p].removed) { ia += parts[p].value.length; ib += parts[p].value.length; continue; }
      const left: number[] = [], right: number[] = [];
      while (p < parts.length && (parts[p].added || parts[p].removed)) {
        for (let c = 0; c < parts[p].value.length; c++) parts[p].removed ? left.push(ia++) : right.push(ib++);
        p++;
      }
      p--;
      pairUp(left, right);
    }
    function pairUp(left: number[], right: number[]) {
      for (const [i, j] of pairRuns(left.map((n) => cx[n]), right.map((n) => cy[n]))) {
        if (i !== null && j !== null) walk(x[left[i]], y[right[j]], `${path}[${right[j]}]`);
        else if (i !== null) out.push({ path: `${path}[${left[i]}]`, kind: 'removed', old: x[left[i]] });
        else out.push({ path: `${path}[${right[j!]}]`, kind: 'added', new: y[right[j!]] });
      }
    }
  };
  walk(a, b, '');
  const stats = noStats();
  for (const c of out) {
    if (c.kind === 'changed' || c.kind === 'type') stats.changed++;
    else if (c.kind === 'added') stats.added++;
    else if (c.kind === 'removed') stats.removed++;
    else stats.moved++;
  }
  return { changes: out, stats };
}
