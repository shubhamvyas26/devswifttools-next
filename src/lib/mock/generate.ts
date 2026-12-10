import { Faker, base, en } from '@faker-js/faker';
import { generators, IDENTITY, type Val } from './tokens.ts';

export const MAX_RECORDS = 100_000;
/** Sample files stream to disk, so they can be far bigger than what the page holds for copying. */
export const MAX_FILE_RECORDS = 10_000_000;
const TOKEN = /\{\{\s*([a-z0-9_]+)(\|unique)?\s*\}\}/g;
const RETRIES = 200;

type Node = (f: Faker) => unknown;

/**
 * Remembers values by a 32-bit hash: about 8 bytes per value, so 10M unique emails fit where a Set of strings would not.
 * A hash collision only reads as "seen" and costs one retry; it never lets a repeat through.
 */
export class Seen {
  private t = new Uint32Array(1 << 16);
  private n = 0;
  private static hash(v: Val) {
    const s = typeof v === 'string' ? v : `${typeof v}:${v}`;
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return (h >>> 0) || 1; // 0 marks an empty slot
  }
  private put(h: number) {
    const m = this.t.length - 1;
    let i = h & m;
    while (this.t[i]) { if (this.t[i] === h) return false; i = (i + 1) & m; }
    this.t[i] = h;
    this.n++;
    return true;
  }
  /** Adds v; false if it (or a value with the same hash) was already there. */
  add(v: Val) {
    if (this.n * 10 >= this.t.length * 7) {
      const old = this.t;
      this.t = new Uint32Array(old.length * 2);
      this.n = 0;
      for (const h of old) if (h) this.put(h);
    }
    return this.put(Seen.hash(v));
  }
}

/**
 * Compiles a schema (any JSON value with {{token}} strings) into a record generator.
 * Identity tokens and tokens marked |unique never repeat within one generator.
 * Throws on unknown tokens.
 */
export function createGenerator(schema: unknown, opts: { seed?: number } = {}) {
  const f = new Faker({ locale: [en, base] });
  if (opts.seed !== undefined) f.seed(opts.seed);
  const unknown = new Set<string>();
  let made = 0;

  const token = (key: string, unique: boolean): Node => {
    const gen = generators[key];
    if (!gen) { unknown.add(`{{${key}}}`); return () => null; }
    if (!unique && !IDENTITY.has(key)) return gen;
    const seen = new Seen();
    const label = `{{${key}${unique ? '|unique' : ''}}}`;
    return (f) => {
      for (let i = 0; i < RETRIES; i++) {
        const v = gen(f);
        if (seen.add(v)) return v;
      }
      throw new Error(`${label} ran out of distinct values after ${made} records. Remove |unique or combine it with another token.`);
    };
  };

  const compile = (v: unknown): Node => {
    if (typeof v === 'string') {
      const parts = [...v.matchAll(TOKEN)];
      if (!parts.length) return () => v;
      const nodes = parts.map((m) => token(m[1], !!m[2]));
      // The whole string is one token: keep the value's own type.
      if (parts.length === 1 && parts[0][0] === v) return nodes[0];
      return (f) => { let i = 0; return v.replace(TOKEN, () => String(nodes[i++](f))); };
    }
    if (Array.isArray(v)) { const items = v.map(compile); return (f) => items.map((n) => n(f)); }
    if (v && typeof v === 'object') {
      const entries = Object.entries(v).map(([k, x]) => [k, compile(x)] as const);
      return (f) => { const o: Record<string, unknown> = {}; for (const [k, n] of entries) o[k] = n(f); return o; };
    }
    return () => v;
  };

  const root = compile(schema);
  if (unknown.size) throw new Error(`Unknown tokens: ${[...unknown].join(', ')}. Pick tokens from the list.`);
  return { next: () => { const r = root(f); made++; return r; } };
}

const flatten = (v: unknown, prefix: string, out: Record<string, unknown>) => {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const [k, x] of Object.entries(v)) flatten(x, prefix ? `${prefix}.${k}` : k, out);
  } else out[prefix || 'value'] = Array.isArray(v) ? JSON.stringify(v) : v;
  return out;
};
const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV header from the given records; nested keys joined with dots, arrays JSON-encoded. */
export function csvHeader(records: unknown[]): string[] {
  const cols = new Set<string>();
  for (const r of records) for (const k of Object.keys(flatten(r, '', {}))) cols.add(k);
  return [...cols];
}
export const csvRow = (r: unknown, cols: string[]) => { const o = flatten(r, '', {}); return cols.map((c) => cell(o[c])).join(',') + '\n'; };
export const toCsv = (records: unknown[]) => { const cols = csvHeader(records); return cols.map(cell).join(',') + '\n' + records.map((r) => csvRow(r, cols)).join(''); };
