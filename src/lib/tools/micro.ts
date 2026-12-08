/**
 * Micro-tools: one registry entry per tool page served by src/app/tools/[slug].
 * Each tool is a pure function of (input, mode, args); the page renders the shared Workbench around it.
 * Catalogue copy (name, description, group) lives in src/data/site-tools.ts; this file is logic only.
 * Self-check: node --experimental-strip-types src/lib/tools/micro.check.ts
 */
import { CASES, words, relative, convertTimestamp } from './devtools.ts';

import type { Opts, Micro } from './types.ts';
export type { Opts, Micro } from './types.ts';
export { sampleFor } from './types.ts';

// ---------- helpers ----------
export const enc = new TextEncoder();
export const utf8 = (s: string) => Array.from(enc.encode(s));
export const fromBytes = (b: number[]) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(b));
export const lines = (s: string) => s.replace(/\r\n?/g, '\n').split('\n');
/** One result per input line; a bad line reports its own error and the rest still convert. */
export const each = (s: string, fn: (l: string) => string) =>
  lines(s).map((l) => { const t = l.trim(); if (!t) return ''; try { return fn(t); } catch (e) { return `${t}  ✗ ${(e as Error).message}`; } }).join('\n');
export const uniq = <T,>(a: T[]) => [...new Set(a)];
export const int = (s: string, def: number, min: number, max: number) => {
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
/** Uniform random integer in [0, n) from the platform CSPRNG, without modulo bias. */
export function randInt(n: number): number {
  const lim = Math.floor(0x100000000 / n) * n;
  const b = new Uint32Array(1);
  do crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
}
export const randFrom = (alphabet: string, len: number) => Array.from({ length: len }, () => alphabet[randInt(alphabet.length)]).join('');
export const randBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const FIRST = 'Olivia Liam Emma Noah Ava Oliver Sophia Elijah Isabella James Mia Lucas Amara Mateo Priya Arjun Yuki Hiroshi Fatima Omar Chloe Ethan Zara Leo Aisha Kai Nora Ivan Elena Diego Sofia Chen Mei Kwame Ada Lars Ingrid Rahul Ananya Tomás Lucía'.split(' ');
const LAST = 'Smith Johnson Garcia Brown Patel Nguyen Kim Müller Rossi Silva Okafor Tanaka Sato Kowalski Novak Hansen Dubois Martin Lopez Gonzalez Singh Sharma Ali Khan Wang Li Chen Andersen Moreau Costa Ibrahim Mensah Walker Young Wright Hughes Reid Murphy'.split(' ');
const CITIES = 'London Paris Berlin Madrid Rome Lisbon Amsterdam Stockholm Warsaw Dublin New York Toronto Chicago Austin Seattle Mexico City São Paulo Lagos Nairobi Cairo Dubai Mumbai Bengaluru Singapore Tokyo Seoul Sydney Auckland'.split(/ (?=[A-Z])/);
const pick = <T,>(a: T[]) => a[randInt(a.length)];
const ascii = (s: string) => s.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase();
const person = () => { const f = pick(FIRST), l = pick(LAST); return { f, l, user: `${ascii(f)}.${ascii(l)}${randInt(100)}` }; };
function fakeName(format: string): string {
  const p = person();
  return ({ First: p.f, Last: p.l, 'Last, First': `${p.l}, ${p.f}`, Username: p.user, Email: `${p.user}@example.com` } as Record<string, string>)[format] ?? `${p.f} ${p.l}`;
}
const MOCK_COLS: Record<string, (i: number, p: ReturnType<typeof person>) => string> = {
  id: (i) => String(i + 1), uuid: () => uuidv7(), name: (_, p) => `${p.f} ${p.l}`, first_name: (_, p) => p.f, last_name: (_, p) => p.l,
  email: (_, p) => `${p.user}@example.com`, username: (_, p) => p.user, city: () => pick(CITIES), age: () => String(18 + randInt(63)),
  signup_date: () => new Date(Date.UTC(2020, 0, 1) + randInt(6 * 365) * 864e5).toISOString().slice(0, 10), amount: () => (randInt(100000) / 100).toFixed(2),
  active: () => (randInt(2) ? 'true' : 'false'), score: () => String(randInt(101)), phone: () => `+1-555-${String(randInt(1000)).padStart(3, '0')}-${String(randInt(10000)).padStart(4, '0')}`,
};
/** RFC 9562 UUID v7: 48-bit Unix milliseconds, then random bits, so IDs sort by creation time. */
export function uuidv7(ms = Date.now()): string {
  const b = randBytes(16);
  for (let i = 0; i < 6; i++) b[i] = Math.floor(ms / 2 ** (8 * (5 - i))) & 0xff;
  b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80; // version 7, RFC variant
  return hex(b).replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}
export const hex = (b: Uint8Array | number[]) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
export const extract = (re: RegExp) => (s: string, o: Opts) => {
  const all = s.match(re) ?? [];
  return (o.mode === 'All' ? all : uniq(all)).join('\n');
};
export const pad = (n: number, w = 2) => String(n).padStart(w, '0');
export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(+n.toPrecision(10)));

// ---------- CSV ----------
/** Picks the delimiter that splits the first lines into a consistent number of fields; quoted text is ignored. */
export function detectDelimiter(text: string): string {
  const sample = text.split(/\r\n?|\n/).filter((l) => l.trim()).slice(0, 10);
  const fields = (line: string, d: string) => {
    let n = 1, q = false;
    for (const c of line) { if (c === '"') q = !q; else if (c === d && !q) n++; }
    return n;
  };
  let best = ',', bestMatch = 0, bestWidth = 1;
  for (const d of [',', '\t', ';', '|']) {
    const width = sample.length ? fields(sample[0], d) : 1;
    if (width < 2) continue;
    const match = sample.filter((l) => fields(l, d) === width).length;
    if (match > bestMatch || (match === bestMatch && width > bestWidth)) [best, bestMatch, bestWidth] = [d, match, width];
  }
  return best;
}
/** RFC 4180 parser: quoted fields, doubled quotes and newlines inside quotes. Throws on an unclosed quote. */
export function parseCsv(text: string, delim = detectDelimiter(text)): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  const s = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell.trim() === '') { q = true; cell = ''; }
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (q) throw new Error('A quoted field is never closed.');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  // a blank line is a value only in a one-column file; elsewhere it's a stray line, not an empty record
  return rows.some((r) => r.length > 1) ? rows.filter((r) => r.length > 1 || r[0] !== '') : rows;
}
export const toCsv = (rows: string[][], delim = ',') =>
  rows.map((r) => r.map((c) => (c.includes(delim) || /["\n\r]/.test(c) || c !== c.trim() ? `"${c.replace(/"/g, '""')}"` : c)).join(delim)).join('\n');
export const DELIMS: Record<string, string> = { Comma: ',', Tab: '\t', Semicolon: ';', Pipe: '|' };

// ---------- SQL / CSS / HTML minify ----------
/** Collapses SQL to one line: drops comments, keeps quoted strings and identifiers exactly. */
export function minifySql(sql: string): string {
  const held: string[] = [];
  let out = '', i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === c && sql[j + 1] !== c)) j += sql[j] === c ? 2 : 1;
      out += `\u0000${held.push(sql.slice(i, j + 1)) - 1}\u0000`; i = j + 1;
    } else if (c === '-' && sql[i + 1] === '-') { while (i < sql.length && sql[i] !== '\n') i++; }
    else if (c === '/' && sql[i + 1] === '*') { const e = sql.indexOf('*/', i + 2); i = e < 0 ? sql.length : e + 2; out += ' '; }
    else { out += c; i++; }
  }
  return out.replace(/\s+/g, ' ').replace(/ ?([(),;=<>]) ?/g, '$1').trim().replace(/\u0000(\d+)\u0000/g, (_, n) => held[+n]);
}
export function minifyCss(css: string): string {
  const held: string[] = [];
  let out = '', i = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < css.length && css[j] !== c) j += css[j] === '\\' ? 2 : 1;
      out += `\u0000${held.push(css.slice(i, j + 1)) - 1}\u0000`; i = j + 1;
    } else if (c === '/' && css[i + 1] === '*') { const e = css.indexOf('*/', i + 2); i = e < 0 ? css.length : e + 2; }
    else { out += c; i++; }
  }
  return out
    .replace(/\s+/g, ' ')
    .replace(/ ?([{};,>~]) ?/g, '$1')
    // "a :hover" (descendant + pseudo) keeps its space; only spaces after ":" in declarations go
    .replace(/: /g, ':')
    .replace(/([{;][\w-]+) :/g, '$1:')
    .replace(/;}/g, '}')
    .trim()
    .replace(/\u0000(\d+)\u0000/g, (_, n) => held[+n]);
}
// shortcut: regex minifier, not a parser; <pre>, <textarea>, <script> and <style> are kept verbatim.
export function minifyHtml(html: string): string {
  const keep: string[] = [];
  const held = html.replace(/<(pre|textarea|script|style)\b[\s\S]*?<\/\1>/gi, (m) => `<\u0001${keep.push(m) - 1}>`);
  return held
    .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/<\u0001(\d+)>/g, (_, n) => keep[+n]);
}

// ---------- encodings ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(s: string): string {
  let bits = '', out = '';
  for (const b of utf8(s)) bits += b.toString(2).padStart(8, '0');
  for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return out.padEnd(Math.ceil(out.length / 8) * 8, '=');
}
export function unbase32(s: string): string {
  const clean = s.toUpperCase().replace(/[\s=]/g, '');
  let bits = '';
  for (const ch of clean) {
    const v = B32.indexOf(ch);
    if (v < 0) throw new Error(`"${ch}" is not a Base32 character (A–Z, 2–7).`);
    bits += v.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return fromBytes(bytes);
}
const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...',
  ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.',
};
const UNMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', euro: '€', pound: '£', yen: '¥', cent: '¢', sect: '§', deg: '°', plusmn: '±',
  times: '×', divide: '÷', middot: '·', bull: '•', laquo: '«', raquo: '»', larr: '←', rarr: '→', uarr: '↑', darr: '↓', para: '¶',
};
// shortcut: the most common named entities plus every numeric one; rarer names pass through unchanged.
export const decodeEntities = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? m);
const charKind = (c: string) =>
  /\p{Lu}/u.test(c) ? 'uppercase letter' : /\p{Ll}/u.test(c) ? 'lowercase letter' : /\p{L}/u.test(c) ? 'letter' : /\p{N}/u.test(c) ? 'digit' :
  /\p{Zs}/u.test(c) ? (c === ' ' ? 'space' : 'special space') : /\p{Cf}/u.test(c) ? 'invisible format character' : /\p{Cc}/u.test(c) ? 'control character' :
  /\p{M}/u.test(c) ? 'combining mark' : /\p{Extended_Pictographic}/u.test(c) ? 'emoji' : /\p{P}/u.test(c) ? 'punctuation' : 'symbol';
const INVISIBLE: Record<string, string> = { '\u00a0': '⍽', '\u200b': '[ZWSP]', '\u200c': '[ZWNJ]', '\u200d': '[ZWJ]', '\ufeff': '[BOM]', '\u2060': '[WJ]', '\u00ad': '[SHY]', '\u202f': '[NNBSP]', '\u2009': '[THINSP]', '\u3000': '[IDSP]' };

// ---------- numbers ----------
export function toBigInt(raw: string, base: number | 'auto'): bigint {
  let s = raw.trim().replace(/[_\s]/g, '').toLowerCase();
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  let b = base === 'auto' ? 10 : base;
  if (base === 'auto' && /^0[xbo]/.test(s)) { b = { x: 16, b: 2, o: 8 }[s[1] as 'x' | 'b' | 'o']; s = s.slice(2); }
  else if (b === 16) s = s.replace(/^0x/, '');
  else if (b === 2) s = s.replace(/^0b/, '');
  else if (b === 8) s = s.replace(/^0o/, '');
  if (!s) throw new Error('Empty number.');
  let n = 0n;
  for (const ch of s) {
    const v = parseInt(ch, 36);
    if (Number.isNaN(v) || v >= b) throw new Error(`"${ch}" is not a base-${b} digit.`);
    n = n * BigInt(b) + BigInt(v);
  }
  return neg ? -n : n;
}
export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error('Roman numerals cover 1 to 3999.');
  const t: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, r] of t) while (n >= v) { out += r; n -= v; }
  return out;
}
export function fromRoman(s: string): number {
  const u = s.toUpperCase();
  const v: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let n = 0;
  for (let i = 0; i < u.length; i++) {
    const a = v[u[i]], b = v[u[i + 1]] ?? 0;
    if (!a) throw new Error(`"${u[i]}" is not a Roman numeral.`);
    n += a < b ? -a : a;
  }
  if (n < 1 || n > 3999 || toRoman(n) !== u) throw new Error(`${s} is not a standard numeral${n >= 1 && n <= 3999 ? ` (did you mean ${toRoman(n)}?)` : ''}.`);
  return n;
}
export function ipv4(s: string): string {
  const t = s.trim();
  let n: number;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(t)) {
    const p = t.split('.').map(Number);
    if (p.some((x) => x > 255)) throw new Error('Each IPv4 part must be 0–255.');
    n = p[0] * 16777216 + p[1] * 65536 + p[2] * 256 + p[3];
  } else if (/^0x[\da-f]{1,8}$/i.test(t)) n = parseInt(t, 16);
  else if (/^\d+$/.test(t) && +t <= 0xffffffff) n = +t;
  else throw new Error(`"${t}" is not an IPv4 address, 32-bit integer or 0x hex value.`);
  const dotted = [24, 16, 8, 0].map((sh) => (n >>> sh) & 255);
  return [
    t,
    `  dotted   ${dotted.join('.')}`,
    `  integer  ${n}`,
    `  hex      0x${n.toString(16).padStart(8, '0').toUpperCase()}`,
    `  binary   ${dotted.map((x) => x.toString(2).padStart(8, '0')).join('.')}`,
    `  octal    ${dotted.map((x) => '0' + x.toString(8)).join('.')}`,
  ].join('\n');
}
function percentile(sorted: number[], p: number): number {
  const i = (sorted.length - 1) * p, lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (i - lo);
}
export function stats(text: string): string {
  const xs = (text.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi) ?? []).map(Number);
  if (!xs.length) return '';
  const s = [...xs].sort((a, b) => a - b), n = xs.length, sum = xs.reduce((a, b) => a + b, 0), mean = sum / n;
  const ss = xs.reduce((a, x) => a + (x - mean) ** 2, 0);
  const freq = new Map<number, number>();
  xs.forEach((x) => freq.set(x, (freq.get(x) ?? 0) + 1));
  const top = Math.max(...freq.values());
  const modes = top > 1 ? [...freq].filter(([, c]) => c === top).map(([x]) => fmt(x)).join(', ') : 'none (every value appears once)';
  const q1 = percentile(s, 0.25), q3 = percentile(s, 0.75);
  const rows: [string, string][] = [
    ['Count', fmt(n)], ['Sum', fmt(sum)], ['Mean', fmt(mean)], ['Median', fmt(percentile(s, 0.5))], ['Mode', modes],
    ['Min', fmt(s[0])], ['Max', fmt(s[n - 1])], ['Range', fmt(s[n - 1] - s[0])],
    ['SD (sample)', n > 1 ? fmt(Math.sqrt(ss / (n - 1))) : 'needs 2+ values'], ['SD (population)', fmt(Math.sqrt(ss / n))],
    ['Variance (sample)', n > 1 ? fmt(ss / (n - 1)) : 'needs 2+ values'], ['Variance (population)', fmt(ss / n)],
    ['Q1 (P25)', fmt(q1)], ['Q3 (P75)', fmt(q3)], ['IQR', fmt(q3 - q1)],
    ...[10, 90, 95, 99].map((p): [string, string] => [`P${p}`, fmt(percentile(s, p / 100))]),
  ];
  return rows.map(([k, v]) => `${k.padEnd(22)}${v}`).join('\n');
}

// ---------- text ----------
export function analyze(t: string): string {
  if (!t.trim()) return '';
  const w = t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
  const sentences = t.split(/[.!?]+(?=\s|$)/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
  const paras = t.split(/\n\s*\n/).filter((x) => x.trim()).length;
  const ls = lines(t);
  const mins = (wpm: number) => { const m = w.length / wpm; return m < 1 ? `${Math.max(1, Math.round(m * 60))} sec` : `${Math.round(m)} min`; };
  const freq = new Map<string, number>();
  w.forEach((x) => { const k = x.toLowerCase(); if (k.length > 3) freq.set(k, (freq.get(k) ?? 0) + 1); });
  const top = [...freq].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, c]) => `${k} (${c})`).join(', ');
  return [
    ['Words', w.length], ['Characters', [...t].length], ['Characters (no spaces)', [...t.replace(/\s/g, '')].length],
    ['Sentences', sentences], ['Paragraphs', paras], ['Lines', ls.length], ['Blank lines', ls.filter((l) => !l.trim()).length],
    ['Longest line', `${Math.max(...ls.map((l) => [...l].length))} chars`], ['Bytes (UTF-8)', enc.encode(t).length],
    ['Avg word length', w.length ? (w.join('').length / w.length).toFixed(1) : 0], ['Avg words / sentence', sentences ? (w.length / sentences).toFixed(1) : 0],
    ['Reading time', `${mins(238)} at 238 wpm`], ['Speaking time', `${mins(150)} at 150 wpm`], ['Most used (4+ letters)', top || '–'],
  ].map(([k, v]) => `${String(k).padEnd(24)}${v}`).join('\n');
}
export const githubAnchor = (h: string) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
export function markdownToc(md: string): string {
  let fence = false;
  const seen = new Map<string, number>();
  const found: [number, string][] = [];
  for (const l of lines(md)) {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; continue; }
    const m = !fence && l.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const text = m[2].replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '');
    let a = githubAnchor(text);
    const k = seen.get(a) ?? 0;
    seen.set(a, k + 1);
    if (k) a += `-${k}`;
    found.push([m[1].length, `- [${text}](#${a})`]);
  }
  // indent relative to the shallowest heading so a doc that starts at ## is not over-indented
  const min = Math.min(...found.map(([d]) => d));
  return found.map(([d, l]) => '  '.repeat(d - min) + l).join('\n');
}
const TRACKING = /^(utm_\w+|fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|li_fat_id|mc_cid|mc_eid|_hsenc|_hsmi|mkt_tok|igshid|ref_src|ref_url|_ga|_gl|oly_anon_id|oly_enc_id|vero_id|s_cid|spm)$/i;
const cleanUrl = (strip: RegExp) => (l: string) => {
  try {
    const u = new URL(l);
    [...u.searchParams.keys()].forEach((k) => strip.test(k) && u.searchParams.delete(k));
    return u.toString().replace(/\?(?=#|$)/, '');
  } catch { return `${l}   ← not a full URL`; }
};
const PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{2,5}[\s.-]?\d{3,4}(?:[\s.-]?\d{3,5})?\b/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const URLS = /\bhttps?:\/\/[^\s<>"'`)\]]*[^\s<>"'`)\].,;:!?]/g;
function luhn(d: string) {
  let s = 0;
  for (let i = 0; i < d.length; i++) { let x = +d[d.length - 1 - i]; if (i % 2) { x *= 2; if (x > 9) x -= 9; } s += x; }
  return s % 10 === 0;
}
export function redact(t: string, label: boolean): string {
  const mask = (kind: string) => (m: string) => (label ? `[${kind}]` : m.replace(/[^\s.-]/g, '█'));
  return t
    .replace(EMAIL, mask('EMAIL'))
    .replace(/\b(?:\d[ -]?){12,18}\d\b/g, (m) => mask(luhn(m.replace(/\D/g, '')) ? 'CARD' : 'NUMBER')(m))
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, mask('IP'))
    .replace(PHONE, (m) => (m.replace(/\D/g, '').length >= 7 ? mask('PHONE')(m) : m));
}

// ---------- time ----------
/** Seconds from "1:30:00", "45:00", "1h 30m 10s", "90m", "PT1H30M" or a bare number of seconds. */
export function parseDuration(s: string): number {
  const t = s.trim();
  const iso = t.match(/^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (iso && t.length > 2) return +(iso[1] ?? 0) * 86400 + +(iso[2] ?? 0) * 3600 + +(iso[3] ?? 0) * 60 + +(iso[4] ?? 0);
  if (/^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(t)) return t.split(':').map(Number).reduce((a, x) => a * 60 + x, 0);
  if (/^\d+(\.\d+)?$/.test(t)) return +t;
  const re = /(\d+(?:\.\d+)?)\s*(days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/gi;
  let n = 0, hit = false, m: RegExpExecArray | null;
  while ((m = re.exec(t))) { n += +m[1] * ({ d: 86400, h: 3600, m: 60, s: 1 } as Record<string, number>)[m[2][0].toLowerCase()]; hit = true; }
  if (!hit || t.replace(re, '').trim()) throw new Error(`Cannot read "${s}" as a duration.`);
  return n;
}
export function fmtDuration(sec: number): string {
  const a = Math.round(Math.abs(sec));
  return `${sec < 0 ? '-' : ''}${Math.floor(a / 3600)}:${pad(Math.floor((a % 3600) / 60))}:${pad(a % 60)}`;
}
export const isoDuration = (sec: number) => {
  const a = Math.round(Math.abs(sec)), d = Math.floor(a / 86400), h = Math.floor((a % 86400) / 3600), m = Math.floor((a % 3600) / 60), s = a % 60;
  const t = `${h ? h + 'H' : ''}${m ? m + 'M' : ''}${s ? s + 'S' : ''}`;
  return `${sec < 0 ? '-' : ''}P${d ? d + 'D' : ''}${t ? 'T' + t : d ? '' : 'T0S'}`;
};
/** Calendar dates only (YYYY-MM-DD or anything Date parses), as UTC midnight so DST never shifts a day. */
export function parseDay(s: string): number {
  const t = s.trim();
  const m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const ms = Date.parse(t);
  if (Number.isNaN(ms)) throw new Error(`Cannot read "${s}" as a date. Use YYYY-MM-DD.`);
  const d = new Date(ms);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}
const plural = (n: number, w: string) => `${n} ${w}${n === 1 || n === -1 ? '' : 's'}`;
export const DAY = 86400000;
export const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const weekday = (ms: number) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(ms).getUTCDay()];
export const isWeekday = (ms: number) => new Date(ms).getUTCDay() % 6 !== 0;
/** Mon–Fri days in [a, b), skipping holidays; negative when b is before a. */
export function businessDays(a: number, b: number, holidays: Set<number> = new Set()): number {
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  let n = 0;
  for (let d = lo; d < hi; d += DAY) if (isWeekday(d) && !holidays.has(d)) n++;
  return a <= b ? n : -n;
}
export function isoWeek(ms: number): [year: number, week: number] {
  const d = new Date(ms), day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y = d.getUTCFullYear();
  return [y, Math.ceil(((+d - Date.UTC(y, 0, 1)) / DAY + 1) / 7)];
}
function twoDates(input: string): [number, number] {
  const ds = lines(input).filter((l) => l.trim());
  if (ds.length < 2) throw new Error('Enter two dates, one per line.');
  return [parseDay(ds[0]), parseDay(ds[1])];
}

// ---------- the registry ----------
const caseOf = (name: string, sample: string): Micro => {
  const fn = CASES.find(([n]) => n === name)![1];
  return { run: (s) => each(s, (l) => fn(words(l))), sample, placeholder: 'One name or phrase per line', outLabel: name };
};
const CASE_SAMPLE = 'user profile id\nparseHTTPResponse\nMAX_RETRY_COUNT';
export const generator = (m: Omit<Micro, 'noInput'>): Micro => ({ ...m, noInput: true, random: true });
const secret = (mode?: string): Micro => generator({
  modes: mode ? undefined : ['Hex', 'Base64', 'Base64URL'], args: [['Bytes', '32'], ['Count', '3']], outLabel: 'Secrets',
  run: (_, o) => Array.from({ length: int(o.args[1], 3, 1, 100) }, () => {
    const b = randBytes(int(o.args[0], 32, 1, 1024)), m = mode ?? o.mode;
    return m === 'Hex' ? hex(b) : m === 'Base64' ? b64(b) : b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }).join('\n'),
});
const delimit = (to?: string, sample = 'name\tcity\tscore\nAda\tLondon\t91\nLin, J\tTaipei\t88'): Micro => ({
  modes: to ? undefined : Object.keys(DELIMS), sample, slow: true, table: true, outTable: () => true, 
  run: (s, o) => toCsv(parseCsv(s), DELIMS[to ?? o.mode]),
});
const statsTool: Micro = { run: stats, sample: '12, 15, 15, 18, 21, 22, 22, 22, 30, 41', placeholder: 'Numbers separated by commas, spaces or new lines', outLabel: 'Statistics' };
const analyzer: Micro = { run: analyze, sample: 'Write the plan first.\n\nThen build the smallest thing that works, and measure it. Most tools are simpler than they look.', outLabel: 'Counts' };
export const multiline = (s: string) => s.replace(/\n(?=\S)/g, '\n\n');

// ---------- gzip, Punycode, zalgo ----------
const errMsg = (e: unknown) => `Error: ${e instanceof Error ? e.message : String(e)}`;
const pump = async (bytes: Uint8Array, t: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(t as unknown as ReadableWritablePair)).arrayBuffer());

/** RFC 3492 decoder for the part of an xn-- label after the prefix. */
function punyDecode(input: string): string {
  const base = 36, tMin = 1, tMax = 26;
  const adapt = (d: number, n: number, first: boolean) => {
    d = first ? Math.floor(d / 700) : d >> 1; d += Math.floor(d / n);
    let k = 0; for (; d > ((base - tMin) * tMax >> 1); k += base) d = Math.floor(d / (base - tMin));
    return k + Math.floor((base - tMin + 1) * d / (d + 38));
  };
  let n = 128, i = 0, bias = 72;
  const b = input.lastIndexOf('-'), out: number[] = [];
  for (let j = 0; j < Math.max(b, 0); j++) { if (input.charCodeAt(j) > 127) throw new Error('Bad Punycode label.'); out.push(input.charCodeAt(j)); }
  for (let x = b > 0 ? b + 1 : 0; x < input.length;) {
    const old = i; let w = 1;
    for (let k = base; ; k += base) {
      if (x >= input.length) throw new Error('Bad Punycode label.');
      const c = input.charCodeAt(x++);
      const d = c >= 48 && c <= 57 ? c - 22 : c >= 65 && c <= 90 ? c - 65 : c >= 97 && c <= 122 ? c - 97 : base;
      if (d >= base) throw new Error('Bad Punycode label.');
      i += d * w;
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (d < t) break;
      w *= base - t;
    }
    const len = out.length + 1;
    bias = adapt(i - old, len, old === 0); n += Math.floor(i / len); i %= len;
    if (n > 0x10ffff) throw new Error('Bad Punycode label.');
    out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
}
const toUnicodeHost = (h: string) => h.split('.').map((l) => (/^xn--/i.test(l) ? punyDecode(l.slice(4)) : l)).join('.');

export const MICRO: Record<string, Micro> = {
  // ---- encoding ----
  'html-entities': {
    modes: ['Basic', 'Non-ASCII too'], sample: '<a href="/x?a=1&b=2">Café — “quoted”</a>',
    run: (s, o) => {
      const basic = s.replace(/[&<>"']/g, (c) => `&${({ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot', "'": '#39' } as Record<string, string>)[c]};`);
      return o.mode === 'Basic' ? basic : basic.replace(/[^\x00-\x7f]/gu, (c) => `&#x${c.codePointAt(0)!.toString(16).toUpperCase()};`);
    },
  },
  'html-decode': { run: decodeEntities, sample: '&lt;p&gt;Fish &amp; chips &mdash; &#163;9 &#x2713;&lt;/p&gt;' },
  'hex-encoder': {
    modes: ['Spaced', 'Compact', '0x', '\\x'], sample: 'Hello, 世界',
    run: (s, o) => {
      const h = utf8(s).map((b) => b.toString(16).padStart(2, '0'));
      return o.mode === 'Compact' ? h.join('') : o.mode === '0x' ? h.map((x) => '0x' + x).join(' ') : o.mode === '\\x' ? h.map((x) => '\\x' + x).join('') : h.join(' ');
    },
  },
  'hex-decoder': {
    sample: '48 65 6c 6c 6f 2c 20 e4 b8 96 e7 95 8c',
    run: (s) => {
      const h = s.replace(/0x|\\x|[\s,:-]/gi, '');
      if (!h) return '';
      if (!/^[\da-f]*$/i.test(h)) throw new Error('Only 0–9 and A–F are hex digits.');
      if (h.length % 2) throw new Error('Hex bytes come in pairs; there is an odd digit.');
      try { return fromBytes(h.match(/../g)!.map((x) => parseInt(x, 16))); } catch { throw new Error('Those bytes are not valid UTF-8 text.'); }
    },
  },
  'binary-converter': {
    modes: ['Text → binary', 'Binary → text'], twoWay: true, sample: 'Hi!',
    run: (s, o) => {
      if (o.mode === 'Text → binary') return utf8(s).map((b) => b.toString(2).padStart(8, '0')).join(' ');
      const bits = s.replace(/\s/g, '');
      if (/[^01]/.test(bits)) throw new Error('Binary input can only contain 0, 1 and spaces.');
      if (bits.length % 8) throw new Error(`${bits.length} bits is not a whole number of bytes (multiples of 8).`);
      return fromBytes((bits.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2)));
    },
  },
  'ascii-converter': {
    modes: ['Text → codes', 'Codes → text'], twoWay: true, sample: 'ABC abc',
    run: (s, o) => (o.mode === 'Text → codes' ? utf8(s).join(' ') : fromBytes((s.match(/\d+/g) ?? []).map((x) => { if (+x > 255) throw new Error(`${x} is not a byte (0–255).`); return +x; }))),
  },
  'octal-converter': {
    modes: ['Text → octal', 'Octal → text'], twoWay: true, sample: 'Octal',
    run: (s, o) => (o.mode === 'Text → octal' ? utf8(s).map((b) => b.toString(8).padStart(3, '0')).join(' ') : fromBytes((s.match(/[0-7]+/g) ?? []).map((x) => { if (parseInt(x, 8) > 255) throw new Error(`${x} is not a byte (000–377).`); return parseInt(x, 8); }))),
  },
  'unicode-converter': {
    modes: ['Text → escapes', 'Escapes → text'], twoWay: true, sample: 'Café ☕ 👋',
    run: (s, o) => (o.mode === 'Text → escapes'
      ? [...s].map((c) => { const p = c.codePointAt(0)!; return p < 0x7f && p > 0x1f ? c : p > 0xffff ? `\\u{${p.toString(16).toUpperCase()}}` : `\\u${p.toString(16).toUpperCase().padStart(4, '0')}`; }).join('')
      : s.replace(/\\u\{([\da-f]+)\}|\\u([\da-f]{4})|\\x([\da-f]{2})/gi, (_, a, b, c) => (a ? String.fromCodePoint(parseInt(a, 16)) : String.fromCharCode(parseInt(b ?? c, 16))))),
  },
  'code-point-converter': {
    modes: ['Text → U+', 'U+ → text'], twoWay: true, sample: 'A€😀',
    run: (s, o) => (o.mode === 'Text → U+'
      ? [...s].map((c) => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ')
      : (s.match(/(?:U\+|0x)?[\da-f]{2,6}/gi) ?? []).map((x) => { const p = parseInt(x.replace(/^(U\+|0x)/i, ''), 16); if (p > 0x10ffff) throw new Error(`${x} is beyond U+10FFFF.`); return String.fromCodePoint(p); }).join('')),
  },
  'base32-encoder': { modes: ['Encode', 'Decode'], twoWay: true, sample: 'foobar', run: (s, o) => (o.mode === 'Encode' ? base32(s) : unbase32(s)) },
  rot13: { sample: 'Why did the chicken cross the road?', run: (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode(((c.toLowerCase().charCodeAt(0) - 97 + 13) % 26) + (c <= 'Z' ? 65 : 97))) },
  'morse-code': {
    modes: ['Text → Morse', 'Morse → text'], twoWay: true, sample: 'SOS Help',
    run: (s, o) => (o.mode === 'Text → Morse'
      ? s.toUpperCase().split(/\s+/).filter(Boolean).map((w) => [...w].map((c) => MORSE[c] ?? '?').join(' ')).join(' / ')
      : s.trim().split(/\s*[/|]\s*|\s{3,}/).map((w) => w.split(/\s+/).filter(Boolean).map((c) => UNMORSE[c] ?? '?').join('')).join(' ')),
  },
  'unicode-inspector': {
    sample: 'Aé 1\u200b😀', outLabel: 'Characters',
    run: (s) => [...s].map((c) => {
      const p = c.codePointAt(0)!;
      const show = INVISIBLE[c] ?? (/[\p{C}\s]/u.test(c) ? ' ' : c);
      const u16 = Array.from({ length: c.length }, (_, i) => c.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')).join(' ');
      const u8 = utf8(c).map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
      return `${show.padEnd(8)}U+${p.toString(16).toUpperCase().padStart(4, '0').padEnd(7)} UTF-8 ${u8.padEnd(12)} UTF-16 ${u16.padEnd(10)} ${charKind(c)}`;
    }).join('\n'),
  },
  'number-base-converter': {
    modes: ['Auto', 'Binary', 'Octal', 'Decimal', 'Hex'], sample: '255\n0x1F\n0b1010\n18446744073709551615', placeholder: 'One number per line. Auto reads 0x, 0b and 0o prefixes.',
    run: (s, o) => multiline(each(s, (l) => {
      const n = toBigInt(l, ({ Auto: 'auto', Binary: 2, Octal: 8, Decimal: 10, Hex: 16 } as Record<string, number | 'auto'>)[o.mode]);
      const neg = n < 0n ? '-' : '', a = n < 0n ? -n : n;
      return `${l}\n  dec ${n}\n  hex ${neg}0x${a.toString(16).toUpperCase()}\n  oct ${neg}0o${a.toString(8)}\n  bin ${neg}0b${a.toString(2)}\n  b36 ${neg}${a.toString(36)}`;
    })),
  },
  'ip-converter': { sample: '192.168.1.10\n3232235786\n0xC0A8010A', run: (s) => multiline(each(s, ipv4)) },

  // ---- JSON ----
  'json-sort-keys': {
    modes: ['A → Z', 'Z → A'], sample: '{"name":"Ada","address":{"zip":"N1","city":"London"},"id":7}',
    run: (s, o) => {
      const dir = o.mode === 'A → Z' ? 1 : -1;
      const sort = (v: unknown): unknown => (Array.isArray(v) ? v.map(sort) : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -dir : a > b ? dir : 0)).map(([k, x]) => [k, sort(x)])) : v);
      return JSON.stringify(sort(JSON.parse(s)), null, 2);
    },
  },
  'json-flatten': {
    sample: '{"user":{"name":"Ada","tags":["admin","ops"]},"active":true}',
    run: (s) => {
      const out: Record<string, unknown> = {};
      const walk = (v: unknown, p: string) => {
        if (v && typeof v === 'object' && Object.keys(v).length) Object.entries(v).forEach(([k, x]) => walk(x, p ? `${p}.${k}` : k));
        else out[p] = v;
      };
      walk(JSON.parse(s), '');
      return JSON.stringify(out, null, 2);
    },
  },
  'json-unflatten': {
    sample: '{"user.name":"Ada","user.tags.0":"admin","user.tags.1":"ops","active":true}',
    run: (s) => {
      const flat = JSON.parse(s) as Record<string, unknown>;
      if (!flat || typeof flat !== 'object' || Array.isArray(flat)) throw new Error('Expected one object with dot-path keys.');
      const root: Record<string, unknown> = {};
      for (const [path, v] of Object.entries(flat)) {
        const ks = path.split('.');
        let cur: Record<string, unknown> = root;
        ks.forEach((k, i) => {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') throw new Error(`"${k}" is not allowed as a key.`);
          if (i === ks.length - 1) cur[k] = v;
          else cur = (cur[k] ??= /^\d+$/.test(ks[i + 1]) ? [] : {}) as Record<string, unknown>;
        });
      }
      return JSON.stringify(root, null, 2);
    },
  },
  'json-escape': { modes: ['Quoted', 'Without quotes'], sample: 'He said "hi"\n\tthen left \\o/', run: (s, o) => { const j = JSON.stringify(s); return o.mode === 'Quoted' ? j : j.slice(1, -1); } },
  'json-unescape': {
    sample: '"He said \\"hi\\"\\n\\tthen left \\\\o/"',
    run: (s) => {
      const t = s.trim();
      if (!t) return '';
      try { const v = JSON.parse(t.startsWith('"') ? t : `"${t}"`); return typeof v === 'string' ? v : JSON.stringify(v); } catch { throw new Error('Not a valid JSON string literal: check for an unescaped quote or backslash.'); }
    },
  },

  // ---- web ----
  'url-parser': {
    sample: 'https://user:pw@api.example.com:8443/v1/items/42?sort=desc&tag=a&tag=b#reviews',
    run: (s) => {
      if (!s.trim()) return '';
      let u: URL;
      try { u = new URL(s.trim()); } catch { throw new Error('Not a full URL. Include the scheme, like https://'); }
      const q = [...u.searchParams].map(([k, v]) => `  ${k} = ${v}`).join('\n');
      return [['Protocol', u.protocol], ['Username', u.username], ['Password', u.password ? '•'.repeat(u.password.length) : ''], ['Host', u.hostname], ['Port', u.port || '(default)'],
        ['Origin', u.origin], ['Path', decodeURIComponent(u.pathname)], ['Segments', u.pathname.split('/').filter(Boolean).join('  |  ')], ['Query', u.search], ['Hash', u.hash]]
        .filter(([, v]) => v).map(([k, v]) => `${k.padEnd(10)}${v}`).join('\n') + (q ? `\n\nParameters\n${q}` : '');
    },
  },
  'url-cleaner': { sample: 'https://shop.example.com/p/42?color=red&utm_source=news&utm_medium=email&fbclid=IwAR0x&gclid=abc', run: (s) => each(s, cleanUrl(TRACKING)), placeholder: 'One URL per line' },
  'utm-cleaner': { sample: 'https://example.com/post?id=9&utm_source=x&utm_campaign=launch', run: (s) => each(s, cleanUrl(/^utm_/i)), placeholder: 'One URL per line' },
  'query-string-parser': {
    modes: ['Table', 'JSON'], sample: 'https://example.com/search?q=hello%20world&page=2&tag=a&tag=b&empty=',
    run: (s, o) => {
      const t = s.trim(), qs = t.includes('?') ? t.slice(t.indexOf('?') + 1).split('#')[0] : t.replace(/^#/, '');
      const ps = [...new URLSearchParams(qs)];
      if (!ps.length) return '';
      if (o.mode === 'Table') { const w = Math.max(...ps.map(([x]) => x.length)) + 2; return ps.map(([k, v]) => `${k.padEnd(w)}${v}`).join('\n'); }
      const obj: Record<string, string | string[]> = {};
      ps.forEach(([k, v]) => { const c = obj[k]; obj[k] = c === undefined ? v : Array.isArray(c) ? [...c, v] : [c, v]; });
      return JSON.stringify(obj, null, 2);
    },
  },
  'github-url-parser': {
    sample: 'https://github.com/vercel/next.js/blob/canary/packages/next/package.json\ngit@github.com:facebook/react.git',
    run: (s) => multiline(each(s, (l) => {
      const m = l.match(/^(?:git@github\.com:|(?:https?:\/\/)?(?:www\.)?github\.com\/|https?:\/\/raw\.githubusercontent\.com\/)([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/(?:(?:tree|blob|raw)\/)?([^/\s]+)(?:\/(\S*))?)?\/?$/);
      if (!m) return `${l}\n  not a GitHub repository URL`;
      const [, owner, repo, branch, path] = m;
      const file = path && branch && (l.includes('raw.githubusercontent') || /\/(blob|raw)\//.test(l));
      return [l, `  owner   ${owner}`, `  repo    ${repo}`, branch && `  branch  ${branch}`, path && `  path    ${path}`, `  https   https://github.com/${owner}/${repo}.git`, `  ssh     git@github.com:${owner}/${repo}.git`,
        file && `  raw     https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`].filter(Boolean).join('\n');
    })),
  },
  'slug-generator': {
    modes: ['Hyphens', 'Underscores'], sample: 'Hello, World! Ça va?\n10 Tips for Faster Builds (2026)', placeholder: 'One title per line',
    run: (s, o) => { const sep = o.mode === 'Hyphens' ? '-' : '_'; return each(s, (l) => l.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, sep).split(sep).filter(Boolean).join(sep)); },
  },
  'whitespace-visualizer': {
    sample: 'tab\there\u00a0nbsp  two spaces \u200bzero-width\r\nwindows line',
    run: (s) => {
      if (!s) return '';
      const count = (re: RegExp) => (s.match(re) ?? []).length;
      const head = `tabs ${count(/\t/g)} · no-break spaces ${count(/\u00a0/g)} · invisible ${count(/[\u200b-\u200d\ufeff\u2060\u00ad]/g)} · CRLF ${count(/\r\n/g)} · lines ending in a space ${lines(s).filter((l) => /[ \t]$/.test(l)).length}`;
      const body = lines(s.replace(/\r\n/g, '\u0001')).map((l) => l.replace(/[ \t\u00a0\u200b-\u200d\ufeff\u2060\u00ad\u202f\u2009\u3000]/g, (ch) => (ch === ' ' ? '·' : ch === '\t' ? '→   ' : INVISIBLE[ch])).replace(/\u0001/g, '↵\n')).join('¶\n');
      return `${head}\n\n${body}`;
    },
  },

  // ---- code ----
  'git-branch-name': {
    args: [['Prefix', 'feature']], sample: 'PROJ-142 Fix login redirect when session expires\nAdd dark mode toggle', placeholder: 'Ticket id and title, one per line',
    run: (s, o) => each(s, (l) => {
      const p = o.args[0].trim().replace(/\/+$/, '');
      let slug = l.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (slug.length > 60) slug = slug.slice(0, 60).replace(/-[^-]*$/, ''); // cut at a word boundary
      return p ? `${p}/${slug}` : slug;
    }),
  },
  'semver-parser': {
    sample: '1.4.2\nv2.0.0-rc.1+build.5\n1.2', placeholder: 'One version per line',
    run: (s) => multiline(each(s, (l) => {
      const m = l.match(/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-z-][\da-z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-z-][\da-z-]*))*))?(?:\+([\da-z-]+(?:\.[\da-z-]+)*))?$/i);
      if (!m) return `${l}\n  not valid SemVer 2.0 (needs MAJOR.MINOR.PATCH)`;
      const [, ma, mi, pa, pre, build] = m;
      return [l, `  major ${ma}  minor ${mi}  patch ${pa}`, pre && `  pre-release ${pre}`, build && `  build ${build}`,
        `  next  patch ${ma}.${mi}.${pre ? pa : +pa + 1} · minor ${ma}.${+mi + 1}.0 · major ${+ma + 1}.0.0`].filter(Boolean).join('\n');
    })),
  },
  'csv-to-json': {
    table: true,
    args: [['Delimiter', 'Auto', 'select:Auto|Comma|Tab|Semicolon|Pipe'], ['Convert numbers, true/false, null', '', 'check'], ['Trim spaces', '', 'check'], ['Empty cell as null', '', 'check']],
    slow: true, download: ['data.json', 'application/json'], outLabel: 'JSON',
    sample: 'id,name,email,active\n00123,Ada Lovelace,ada@example.com,true\n00124,"Hopper, Grace",grace@example.com,false\n00125,Alan Turing,,true',
    run: (s, o) => {
      const [delim, convert, trim, emptyNull] = o.args;
      const [head, ...rows] = parseCsv(s, DELIMS[delim] ?? detectDelimiter(s));
      if (!head) return '[]';
      const val = (v: string): string | number | boolean | null => {
        if (trim) v = v.trim();
        if (emptyNull && v === '') return null;
        if (!convert) return v;
        if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
        if (v === 'null') return null;
        // only when lossless: 00123, 0x1A, 1e5, 1.50 and huge integers stay text
        return v !== '' && String(Number(v)) === v ? Number(v) : v;
      };
      return JSON.stringify(rows.map((r) => Object.fromEntries(head.map((h, i) => [h, val(r[i] ?? '')]))), null, 2);
    },
  },
  'json-to-csv': {
    args: [['Nested objects', 'Flatten', 'select:Flatten|Keep as JSON'], ['Delimiter', 'Comma', 'select:Comma|Tab|Semicolon|Pipe']],
    slow: true, download: ['data.csv', 'text/csv'], outLabel: 'CSV',
    sample: '[\n  {"id": "007", "name": "Ada", "address": {"city": "London", "zip": "N1"}, "tags": ["math", "code"]},\n  {"id": "008", "name": "Grace", "address": {"city": "New York"}, "active": true}\n]',
    run: (s, o) => {
      const data: unknown = JSON.parse(s);
      const list = Array.isArray(data) ? data : [data];
      const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
      if (!list.every(isObj)) throw new Error('Expected a JSON object or an array of objects.');
      const flat = (obj: Record<string, unknown>, pre = '', out: Record<string, string> = {}) => {
        for (const [k, v] of Object.entries(obj)) {
          if (o.args[0] === 'Flatten' && isObj(v)) flat(v, `${pre}${k}.`, out);
          else out[pre + k] = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
        }
        return out;
      };
      const rows = list.map((r) => flat(r));
      const head = [...new Set(rows.flatMap(Object.keys))];
      return toCsv([head, ...rows.map((r) => head.map((h) => r[h] ?? ''))], DELIMS[o.args[1]] ?? ',');
    },
  },
  'csv-to-sql': {
    table: true,
    slow: true,
    modes: ['INSERT', 'CREATE + INSERT'],
    args: [['Table', 'my_table'], ['Dialect', 'PostgreSQL', 'select:PostgreSQL|MySQL|SQLite|SQL Server'], ['Rows per INSERT', '500', 'number']],
    sample: "id,name,active,score\n1,Ada,true,91.5\n2,O'Brien,false,",
    run: (s, o) => {
      const [head, ...rows] = parseCsv(s);
      if (!head || !rows.length) throw new Error('Need a header row and at least one data row.');
      const [table, dialect = 'PostgreSQL', size] = o.args;
      const t = table.trim() || 'my_table';
      const id = (x: string) => (/^[a-z_]\w*$/i.test(x) ? x : dialect === 'MySQL' ? `\`${x.replace(/`/g, '``')}\`` : dialect === 'SQL Server' ? `[${x.replace(/]/g, ']]')}]` : `"${x.replace(/"/g, '""')}"`);
      const bitBool = dialect === 'SQLite' || dialect === 'SQL Server';
      const isNum = (v: string) => /^-?\d+(\.\d+)?$/.test(v) && !/^-?0\d/.test(v);
      // MySQL treats backslash as an escape; SQL Server needs N'…' to keep text outside its default code page
      const str = (v: string) => { const body = v.replace(/'/g, "''"); return dialect === 'MySQL' ? `'${body.replace(/\\/g, '\\\\')}'` : dialect === 'SQL Server' ? `N'${body}'` : `'${body}'`; };
      const bool = (v: string) => (bitBool ? (/^true$/i.test(v) ? '1' : '0') : v.toUpperCase());
      const val = (v: string) => (v === '' || /^null$/i.test(v) ? 'NULL' : isNum(v) ? v : /^(true|false)$/i.test(v) ? bool(v) : str(v));
      const type = (i: number) => {
        const vs = rows.map((r) => r[i] ?? '').filter((v) => v !== '');
        const boolType = dialect === 'SQL Server' ? 'BIT' : dialect === 'SQLite' ? 'INTEGER' : 'BOOLEAN';
        return !vs.length ? 'TEXT' : vs.every((v) => isNum(v) && !v.includes('.')) ? 'INTEGER' : vs.every(isNum) ? 'NUMERIC' : vs.every((v) => /^(true|false)$/i.test(v)) ? boolType : 'TEXT';
      };
      // SQL Server rejects more than 1000 rows in one VALUES list
      const per = Math.min(Math.max(1, parseInt(size, 10) || 500), dialect === 'SQL Server' ? 1000 : Infinity);
      const create = `CREATE TABLE ${id(t)} (\n${head.map((h, i) => `  ${id(h)} ${type(i)}`).join(',\n')}\n);\n\n`;
      const batches: string[] = [];
      for (let b = 0; b < rows.length; b += per)
        batches.push(`INSERT INTO ${id(t)} (${head.map(id).join(', ')}) VALUES\n${rows.slice(b, b + per).map((r) => `  (${head.map((_, i) => val(r[i] ?? '')).join(', ')})`).join(',\n')};`);
      return (o.mode === 'INSERT' ? '' : create) + batches.join('\n\n');
    },
  },
  'sql-in-clause': {
    modes: ['Strings', 'Numbers'], sample: 'apple\nbanana\napple\ncherry', placeholder: 'Values separated by new lines or commas',
    run: (s, o) => {
      const v = uniq(s.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean));
      if (!v.length) return '';
      if (o.mode === 'Numbers') { const bad = v.find((x) => !/^-?\d+(\.\d+)?$/.test(x)); if (bad) throw new Error(`"${bad}" is not a number.`); }
      return `IN (${v.map((x) => (o.mode === 'Numbers' ? x : `'${x.replace(/'/g, "''")}'`)).join(', ')})`;
    },
  },
  'sql-minifier': { sample: "-- active users\nSELECT id,\n       name   -- display name\nFROM users\nWHERE status = 'a  b'  /* keep spaces in strings */\nORDER BY id;", run: minifySql },
  'html-minifier': { sample: '<!-- nav -->\n<ul>\n  <li> <a href="/">Home</a> </li>\n  <li>About</li>\n</ul>\n<pre>  keep   this  </pre>', run: minifyHtml },
  'css-minifier': { sample: '/* buttons */\n.btn ,\n.btn:hover {\n  color : red;\n  content: "a  b";\n}\n', run: minifyCss },
  'css-formatter': {
    sample: '.btn,.btn:hover{color:red;padding:4px 8px}@media (max-width:600px){.btn{display:block}}',
    run: async (s) => {
      if (!s.trim()) return '';
      const [prettier, css] = await Promise.all([import('prettier/standalone'), import('prettier/plugins/postcss')]);
      return prettier.format(s, { parser: 'css', plugins: [css] });
    },
  },
  'regex-escape': { sample: 'price: $5.00 (approx.) [USD]?', run: (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') },
  'regex-splitter': {
    args: [['Pattern', '[,;]\\s*'], ['Flags', '']], sample: 'red, green;blue,  yellow',
    run: (s, o) => (o.args[0] ? s.split(new RegExp(o.args[0], o.args[1].replace(/[gy]/g, ''))).join('\n') : s),
  },
  'regex-match-extractor': {
    modes: ['Whole match', 'Group 1', 'All groups'], args: [['Pattern', '([\\w.+-]+)@([\\w-]+\\.[\\w.]+)'], ['Flags', 'g']], sample: 'Contact ada@example.com or ops@test.io for access.',
    run: (s, o) => {
      if (!o.args[0]) return '';
      const re = new RegExp(o.args[0], o.args[1].includes('g') ? o.args[1] : o.args[1] + 'g');
      return [...s.matchAll(re)].slice(0, 10000).map((m) => (o.mode === 'Whole match' ? m[0] : o.mode === 'Group 1' ? m[1] ?? '' : m.slice(1).join('\t'))).join('\n');
    },
  },

  // ---- generators ----
  'nanoid-generator': generator({
    args: [['Size', '21'], ['Count', '5'], ['Alphabet', 'A-Za-z0-9_-']], outLabel: 'IDs',
    run: (_, o) => {
      // "a-z" style ranges expand; a trailing "-" is literal
      const al = uniq([...o.args[2].replace(/(.)-(.)/gu, (_m, a: string, b: string) => {
        const [x, y] = [a.codePointAt(0)!, b.codePointAt(0)!];
        return y >= x ? Array.from({ length: y - x + 1 }, (_z, i) => String.fromCodePoint(x + i)).join('') : a + '-' + b;
      })]).join('');
      if ([...al].length < 2) throw new Error('The alphabet needs at least 2 characters.');
      const chars = [...al];
      return Array.from({ length: int(o.args[1], 5, 1, 1000) }, () => Array.from({ length: int(o.args[0], 21, 2, 256) }, () => chars[randInt(chars.length)]).join('')).join('\n');
    },
  }),
  'random-string': generator({
    modes: ['Letters + digits', 'Letters', 'Digits', 'Hex', 'With symbols'], args: [['Length', '16'], ['Count', '5']], outLabel: 'Strings',
    run: (_, o) => {
      const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', D = '0123456789';
      const al = ({ Letters: L, Digits: D, Hex: '0123456789abcdef', 'With symbols': L + D + '!@#$%^&*()-_=+[]{};:,.?/' } as Record<string, string>)[o.mode] ?? L + D;
      return Array.from({ length: int(o.args[1], 5, 1, 1000) }, () => randFrom(al, int(o.args[0], 16, 1, 4096))).join('\n');
    },
  }),
  'secret-generator': secret(),
  'random-hex': secret('Hex'),
  'random-base64': secret('Base64'),
  'pin-generator': generator({ args: [['Digits', '4'], ['Count', '5']], outLabel: 'PINs', run: (_, o) => Array.from({ length: int(o.args[1], 5, 1, 1000) }, () => randFrom('0123456789', int(o.args[0], 4, 3, 32))).join('\n') }),
  'random-number': generator({
    modes: ['Any', 'Unique', 'Unique, sorted'], args: [['Min', '1'], ['Max', '100'], ['Count', '10']], outLabel: 'Numbers',
    run: (_, o) => {
      const lo = Math.ceil(+o.args[0]), hi = Math.floor(+o.args[1]), n = int(o.args[2], 10, 1, 10000);
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo) throw new Error('Max must be at least Min.');
      const span = hi - lo + 1;
      if (span > 2 ** 32) throw new Error('The range is limited to about 4.29 billion values.');
      if (o.mode !== 'Any' && n > span) throw new Error(`Only ${span} unique numbers exist between ${lo} and ${hi}.`);
      const out: number[] = [], seen = new Set<number>();
      while (out.length < n) { const x = lo + randInt(span); if (o.mode === 'Any' || !seen.has(x)) { seen.add(x); out.push(x); } }
      return (o.mode === 'Unique, sorted' ? out.sort((a, b) => a - b) : out).join('\n');
    },
  }),
  'random-name': generator({
    args: [['Count', '10'], ['Format', 'First Last', 'select:First Last|First|Last|Last, First|Username|Email']], outLabel: 'Names',
    run: (_, o) => Array.from({ length: int(o.args[0], 10, 1, 1000) }, () => fakeName(o.args[1])).join('\n'),
  }),
  'mock-csv': generator({
    slow: true,
    args: [['Rows', '20'], ['Columns', 'id, name, email, city, age, signup_date, amount, active'], ['Separator', 'Comma', 'select:Comma|Tab|Semicolon']], outLabel: 'CSV', download: ['mock-data.csv', 'text/csv'],
    run: (_, o) => {
      const cols = o.args[1].split(',').map((c) => c.trim()).filter(Boolean), sep = ({ Tab: '\t', Semicolon: ';' } as Record<string, string>)[o.args[2]] ?? ',';
      const bad = cols.find((c) => !(c in MOCK_COLS));
      if (bad) throw new Error(`Unknown column "${bad}". Use any of: ${Object.keys(MOCK_COLS).join(', ')}.`);
      const rows = Array.from({ length: int(o.args[0], 20, 1, 10000) }, (_z, i) => { const p = person(); return cols.map((c) => MOCK_COLS[c](i, p)); });
      return [cols, ...rows].map((r) => r.map((v) => (v.includes(sep) || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v)).join(sep)).join('\n');
    },
  }),
  'random-color': generator({
    args: [['Count', '6']], outLabel: 'Colors',
    run: (_, o) => Array.from({ length: int(o.args[0], 6, 1, 500) }, () => {
      const [r, g, b] = randBytes(3), [R, G, B] = [r / 255, g / 255, b / 255], mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
      const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
      const h = !d ? 0 : mx === R ? 60 * (((G - B) / d) % 6) : mx === G ? 60 * ((B - R) / d + 2) : 60 * ((R - G) / d + 4);
      return `#${hex([r, g, b]).toUpperCase()}   rgb(${r}, ${g}, ${b})   hsl(${Math.round((h + 360) % 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
    }).join('\n'),
  }),
  'lorem-ipsum': generator({
    modes: ['Paragraphs', 'Sentences', 'Words'], args: [['Count', '3']], outLabel: 'Placeholder text',
    run: (_, o) => {
      const W = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
      const word = () => W[randInt(W.length)];
      const sentence = () => { const w = Array.from({ length: 8 + randInt(10) }, word); w[0] = w[0][0].toUpperCase() + w[0].slice(1); return w.join(' ') + '.'; };
      const n = int(o.args[0], 3, 1, 500);
      if (o.mode === 'Words') return ['Lorem', 'ipsum', ...Array.from({ length: Math.max(0, n - 2) }, word)].slice(0, n).join(' ');
      if (o.mode === 'Sentences') return Array.from({ length: n }, sentence).join(' ');
      return Array.from({ length: n }, (_, i) => (i ? '' : 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ') + Array.from({ length: 4 + randInt(3) }, sentence).join(' ')).join('\n\n');
    },
  }),

  // ---- text ----
  'text-cleaner': {
    modes: ['Tidy', 'Tidy + dedupe', 'Tidy + dedupe + sort'], sample: '  Hello   world  \n\n\n\nhello world\r\nApples\u200b and\tpears  ',
    run: (s, o) => {
      let ls = lines(s.replace(/[\u200b-\u200d\ufeff\u2060]/g, '')).map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim());
      if (o.mode !== 'Tidy') { const seen = new Set<string>(); ls = ls.filter((l) => { const k = l.toLowerCase(); if (!l) return true; if (seen.has(k)) return false; seen.add(k); return true; }); }
      if (o.mode === 'Tidy + dedupe + sort') ls = ls.filter(Boolean).sort((a, b) => a.localeCompare(b));
      return ls.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    },
  },
  'text-analyzer': analyzer,
  'word-counter': analyzer,
  'character-counter': analyzer,
  'reading-time': analyzer,
  'sentence-counter': analyzer,
  'paragraph-counter': analyzer,
  'line-counter': analyzer,
  'remove-duplicate-lines': {
    modes: ['Exact', 'Ignore case', 'Ignore case + spaces'], sample: 'apple\nBanana\napple\nbanana \ncherry',
    run: (s, o) => {
      const seen = new Set<string>();
      const key = (l: string) => (o.mode === 'Exact' ? l : o.mode === 'Ignore case' ? l.toLowerCase() : l.toLowerCase().replace(/\s+/g, ' ').trim());
      return lines(s).filter((l) => { const k = key(l); if (seen.has(k)) return false; seen.add(k); return true; }).join('\n');
    },
  },
  'sort-lines': {
    modes: ['A → Z', 'Z → A', 'Natural', 'By length', 'Numeric'], sample: 'item10\nItem2\nitem1\nbanana\napple',
    run: (s, o) => {
      const nat = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
      const cmp: Record<string, (a: string, b: string) => number> = {
        'A → Z': (a, b) => a.localeCompare(b), 'Z → A': (a, b) => b.localeCompare(a), Natural: nat.compare,
        'By length': (a, b) => a.length - b.length || a.localeCompare(b), Numeric: (a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0),
      };
      return lines(s).sort(cmp[o.mode]).join('\n');
    },
  },
  'reverse-lines': { sample: 'first\nsecond\nthird', run: (s) => lines(s).reverse().join('\n') },
  'shuffle-lines': {
    random: true, sample: 'Ada\nGrace\nLinus\nMargaret\nKen',
    run: (s) => { const a = lines(s); for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a.join('\n'); },
  },
  'remove-empty-lines': { modes: ['Empty', 'Whitespace-only too'], sample: 'one\n\ntwo\n   \nthree', run: (s, o) => lines(s).filter((l) => (o.mode === 'Empty' ? l !== '' : l.trim())).join('\n') },
  'trim-whitespace': { modes: ['Both ends', 'Start', 'End'], sample: '   indented\ntrailing   \n  both  ', run: (s, o) => lines(s).map((l) => (o.mode === 'Start' ? l.trimStart() : o.mode === 'End' ? l.trimEnd() : l.trim())).join('\n') },
  'remove-extra-spaces': { sample: 'Too    many   spaces\there .  Fixed  now ', run: (s) => lines(s).map((l) => l.replace(/[ \t\u00a0]+/g, ' ').replace(/ ([,.;:!?])/g, '$1').trim()).join('\n') },
  'line-numbers': {
    modes: ['Add', 'Remove'], args: [['Separator', '. ']], sample: 'alpha\nbeta\ngamma',
    run: (s, o) => {
      const ls = lines(s), w = String(ls.length).length;
      return o.mode === 'Add' ? ls.map((l, i) => `${String(i + 1).padStart(w)}${o.args[0]}${l}`).join('\n') : ls.map((l) => l.replace(/^\s*\d+[.):|\t-]?\s?/, '')).join('\n');
    },
  },
  'find-replace': {
    modes: ['Plain', 'Ignore case', 'Regex'], args: [['Find', 'cat'], ['Replace', 'dog']], sample: 'The cat sat. Cat food is for the CAT.',
    run: (s, o) => {
      const [f, r] = o.args;
      if (!f) return s;
      if (o.mode === 'Plain') return s.split(f).join(r);
      if (o.mode === 'Regex') return s.replace(new RegExp(f, 'g'), r);
      return s.replace(new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), () => r);
    },
  },
  'extract-urls': { modes: ['Unique', 'All'], sample: 'Docs at https://example.com/docs, mirror http://mirror.example.org/a?b=1. Repo: https://github.com/x/y', run: extract(URLS) },
  'extract-emails': { modes: ['Unique', 'All'], sample: 'Write to ada@example.com, cc ops.team+alerts@corp.io; ada@example.com again.', run: extract(EMAIL) },
  'extract-hashtags': { modes: ['Unique', 'All'], sample: 'Shipping today! #buildinpublic #devtools #DevTools #buildinpublic', run: extract(/(?<![\p{L}\p{N}_#&])#[\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*/gu) },
  'extract-mentions': { modes: ['Unique', 'All'], sample: 'Thanks @ada and @grace_h! cc @ada (email: x@y.com)', run: extract(/(?<![\w@.])@\w+(?![\w@.]*\.\w)/g) },
  'extract-numbers': { modes: ['All', 'Unique'], sample: 'Order 42 shipped 3 items at $19.99, -5% off, total 1,234.50', run: extract(/-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?/g) },
  'extract-phone-numbers': {
    modes: ['Unique', 'All'], sample: 'Call +1 415-555-0132 or (020) 7946 0958. Office: +91 98765 43210.',
    run: (s, o) => extract(PHONE)(s, o).split('\n').filter((x) => x.replace(/\D/g, '').length >= 7).join('\n'),
  },
  'duplicate-word-finder': {
    sample: 'The the plan is is simple. We build, we measure, we learn and we we repeat.',
    run: (s) => {
      if (!s.trim()) return '';
      const doubled = [...s.matchAll(/\b(\p{L}+)\s+\1\b/giu)].map((m) => `  "${m[0]}"`);
      const freq = new Map<string, number>();
      (s.toLowerCase().match(/\p{L}[\p{L}'’]*/gu) ?? []).forEach((w) => freq.set(w, (freq.get(w) ?? 0) + 1));
      const top = [...freq].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([w, c]) => `  ${w.padEnd(16)}${c}`);
      return `Accidental doubles (${doubled.length})\n${doubled.join('\n') || '  none'}\n\nMost repeated words\n${top.join('\n') || '  none'}`;
    },
  },
  'repeated-phrase-finder': {
    args: [['Min words', '3']], sample: 'At the end of the day we ship. At the end of the day the user decides. We ship what the user decides.',
    run: (s, o) => {
      const w = s.toLowerCase().match(/\p{L}[\p{L}\p{N}'’]*/gu) ?? [], min = int(o.args[0], 3, 2, 10), found = new Map<string, number>();
      for (let n = 8; n >= min; n--) {
        const c = new Map<string, number>();
        for (let i = 0; i + n <= w.length; i++) { const k = w.slice(i, i + n).join(' '); c.set(k, (c.get(k) ?? 0) + 1); }
        // a shorter phrase that only repeats inside a longer one already found adds nothing
        c.forEach((v, k) => { if (v > 1 && ![...found].some(([f, fv]) => fv >= v && f.includes(k))) found.set(k, v); });
      }
      return [...found].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 50).map(([k, v]) => `${v}×  ${k}`).join('\n');
    },
  },
  'strip-html-tags': {
    sample: '<h1>Title</h1>\n<p>Some <b>bold</b> &amp; <a href="#">linked</a> text.</p><script>alert(1)</script>',
    run: (s) => decodeEntities(s.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(),
  },
  'smart-quotes': {
    modes: ['Quotes', 'Quotes, dashes, ellipsis'], sample: '“Don’t,” she said — it’s ‘fine’… really – mostly.',
    run: (s, o) => { const q = s.replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″«»]/g, '"'); return o.mode === 'Quotes' ? q : q.replace(/—/g, '--').replace(/–/g, '-').replace(/…/g, '...').replace(/\u00a0/g, ' '); },
  },
  'text-redactor': { modes: ['█ blocks', '[LABELS]'], sample: 'Ada (ada@example.com, +44 20 7946 0958) paid with 4242 4242 4242 4242 from 10.0.0.12.', run: (s, o) => redact(s, o.mode !== '█ blocks') },
  'html-to-markdown': {
    sample: '<h2>Install</h2><p>Run <code>npm i</code>, then read <a href="/docs">the docs</a>.</p><ul><li>Fast</li><li><b>Local</b></li></ul>',
    run: async (s) => {
      if (!s.trim()) return '';
      const T = (await import('turndown')).default;
      return new T({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' }).remove(['script', 'style']).turndown(s);
    },
  },
  'markdown-toc': { sample: '# Guide\n## Install\n### On macOS\n## Usage\n```\n# not a heading\n```\n## Usage', run: markdownToc },
  'markdown-link-extractor': {
    sample: 'See [docs](https://example.com/docs "Docs") and ![logo](/img/logo.png).\nRef: [spec][1] and <https://auto.link>\n\n[1]: https://spec.example.org',
    run: (s) => {
      const out: string[] = [];
      for (const m of s.matchAll(/(!?)\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) out.push(`${m[1] ? 'image' : 'link '}  ${m[3]}  (${m[2] || 'no text'})`);
      for (const m of s.matchAll(/^\s*\[([^\]]+)\]:\s*<?(\S+?)>?(?:\s+.*)?$/gm)) out.push(`ref    ${m[2]}  ([${m[1]}])`);
      for (const m of s.matchAll(/<(https?:\/\/[^>\s]+)>/g)) out.push(`auto   ${m[1]}`);
      return out.join('\n');
    },
  },
  'markdown-formatter': {
    sample: '# Title\nSome *text* here\n* one\n+ two\n\n\n\n1) first\nHeading\n===',
    run: async (s) => {
      if (!s.trim()) return '';
      const [prettier, md] = await Promise.all([import('prettier/standalone'), import('prettier/plugins/markdown')]);
      return prettier.format(s, { parser: 'markdown', plugins: [md] });
    },
  },

  // ---- data ----
  'csv-duplicates': {
    slow: true, table: true, outTable: () => true, 
    modes: ['Remove duplicates', 'Show duplicates'], sample: 'id,name\n1,Ada\n2,Grace\n1,Ada\n3,Linus\n2,Grace',
    run: (s, o) => {
      const [head, ...rows] = parseCsv(s);
      if (!head) return '';
      const seen = new Map<string, number>(), keep: string[][] = [];
      rows.forEach((r) => { const k = JSON.stringify(r); if (!seen.has(k)) keep.push(r); seen.set(k, (seen.get(k) ?? 0) + 1); });
      return o.mode === 'Remove duplicates' ? toCsv([head, ...keep]) : toCsv([[...head, 'count'], ...[...seen].filter(([, c]) => c > 1).map(([k, c]) => [...(JSON.parse(k) as string[]), String(c)])]);
    },
  },
  'csv-delimiter-converter': delimit(),
  'tsv-to-csv': delimit('Comma'),
  'csv-to-tsv': delimit('Tab', 'name,city,score\nAda,London,91\n"Lin, J",Taipei,88'),
  'csv-validator': {
    table: true,
    slow: true,
    sample: 'id,name,name,email\n1,Ada,A,ada@x.io\n2,Grace\n3,Linus,L,l@x.io,extra',
    run: (s) => {
      if (!s.trim()) return '';
      const d = detectDelimiter(s);
      let rows: string[][];
      try { rows = parseCsv(s, d); } catch (e) { return `✗ ${(e as Error).message}`; }
      const [head, ...body] = rows, issues: string[] = [];
      const dupH = head.filter((h, i) => head.indexOf(h) !== i);
      if (dupH.length) issues.push(`Duplicate headers: ${uniq(dupH).join(', ')}`);
      head.forEach((h, i) => { if (!h.trim()) issues.push(`Empty header in column ${i + 1}`); });
      body.forEach((r, i) => { if (r.length !== head.length) issues.push(`Row ${i + 2}: ${r.length} fields, header has ${head.length}`); });
      const name = ({ ',': 'comma', '\t': 'tab', ';': 'semicolon', '|': 'pipe' } as Record<string, string>)[d];
      const summary = `${name} delimited · ${head.length} columns · ${body.length} data rows`;
      return `${issues.length ? `✗ ${issues.length} issue${issues.length > 1 ? 's' : ''}` : '✓ Valid CSV'}\n${summary}${issues.length ? '\n\n' + issues.slice(0, 200).join('\n') : ''}`;
    },
  },
  'csv-formatter': {
    slow: true, table: true, outTable: () => true, 
    modes: ['Comma', 'Tab', 'Semicolon', 'Pipe'], sample: ' id ; name ;note\n1;"Ada";  ok \n2;"Lin, J";"said ""hi"""',
    run: (s, o) => toCsv(parseCsv(s).map((r) => r.map((c) => c.trim())), DELIMS[o.mode]),
  },
  'statistics-calculator': statsTool,
  'standard-deviation': statsTool,
  'percentile-calculator': statsTool,
  'average-calculator': statsTool,

  // ---- time ----
  'time-calculator': {
    sample: '1:30:00 + 45:00 - 0:10:30\n2h 15m + 90m', placeholder: 'Add and subtract durations: 1:30:00 + 45:00, 2h 15m - 20m',
    run: (s) => each(s, (l) => {
      let total = 0;
      for (const m of l.matchAll(/([+-]?)\s*([^+-]+)/g)) total += (m[1] === '-' ? -1 : 1) * parseDuration(m[2]);
      return `${l}  =  ${fmtDuration(total)}  (${isoDuration(total)}, ${total} s)`;
    }),
  },
  'duration-calculator': {
    sample: '1h 20m\n45:30\nPT2H5M\n900', placeholder: 'One duration per line: 1h 20m, 45:30, PT2H5M or seconds',
    run: (s) => {
      const ds = lines(s).filter((l) => l.trim()).map(parseDuration);
      if (!ds.length) return '';
      const t = ds.reduce((a, b) => a + b, 0);
      return `${ds.map((d, i) => `${String(i + 1).padStart(3)}. ${fmtDuration(d).padEnd(12)}${isoDuration(d)}`).join('\n')}\n\nTotal     ${fmtDuration(t)}\nISO 8601  ${isoDuration(t)}\nSeconds   ${t}\nMinutes   ${fmt(t / 60)}\nHours     ${fmt(t / 3600)}`;
    },
  },
  'date-difference': {
    sample: '2026-01-15\n2026-12-25', placeholder: 'Two dates, one per line (YYYY-MM-DD)',
    run: (s) => {
      const [a, b] = twoDates(s), days = Math.round((b - a) / DAY), A = new Date(Math.min(a, b)), B = new Date(Math.max(a, b));
      // whole months from the start date (Jan 31 + 1 month = Feb 29), then the days left over
      const plusMonths = (k: number) => { const y = A.getUTCFullYear(), m = A.getUTCMonth() + k; return Date.UTC(y, m, Math.min(A.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate())); };
      let mo = (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + B.getUTCMonth() - A.getUTCMonth();
      if (plusMonths(mo) > +B) mo--;
      const d = Math.round((+B - plusMonths(mo)) / DAY);
      return [`From      ${ymd(a)} (${weekday(a)})`, `To        ${ymd(b)} (${weekday(b)})`, '', `Days      ${days}`,
        `Weeks     ${plural(Math.trunc(days / 7), 'week')} ${plural(Math.abs(days % 7), 'day')}`, `Calendar  ${plural(Math.floor(mo / 12), 'year')} ${plural(mo % 12, 'month')} ${plural(d, 'day')}`,
        `Weekdays  ${businessDays(a, b)} (Mon–Fri, end date excluded)`, `Hours     ${days * 24}`].join('\n');
    },
  },
  'working-days': {
    args: [['Holidays', '2026-12-25, 2026-12-26']], sample: '2026-12-01\n2026-12-31', placeholder: 'Start and end date, one per line',
    run: (s, o) => {
      const [a, b] = twoDates(s), [lo, hi] = a <= b ? [a, b] : [b, a];
      const h = new Set(o.args[0].split(/[\s,]+/).filter(Boolean).map(parseDay));
      const skipped = [...h].filter((x) => x >= lo && x <= hi && isWeekday(x)).length;
      return `Working days  ${businessDays(lo, hi + DAY, h)}\n${ymd(lo)} to ${ymd(hi)}, both included · Mon–Fri · ${skipped} holiday${skipped === 1 ? '' : 's'} on a weekday excluded`;
    },
  },
  'add-days': {
    modes: ['Calendar days', 'Business days'], args: [['Days', '30']], sample: '2026-12-04', placeholder: 'One date per line (YYYY-MM-DD)',
    run: (s, o) => each(s, (l) => {
      const start = parseDay(l), n = parseInt(o.args[0], 10) || 0;
      let d = start;
      if (o.mode === 'Calendar days') d += n * DAY;
      else for (let left = Math.abs(n); left > 0;) { d += Math.sign(n) * DAY; if (isWeekday(d)) left--; }
      return `${ymd(start)} ${n >= 0 ? '+' : '−'} ${Math.abs(n)} ${o.mode === 'Calendar days' ? 'days' : 'business days'}  =  ${ymd(d)} (${weekday(d)})`;
    }),
  },
  'week-number': {
    sample: '2026-01-01\n2026-12-04\n2027-01-03', placeholder: 'One date per line',
    run: (s) => each(s, (l) => {
      const d = parseDay(l), [y, w] = isoWeek(d), doy = Math.round((d - Date.UTC(new Date(d).getUTCFullYear(), 0, 1)) / DAY) + 1;
      return `${ymd(d)}  ${weekday(d).padEnd(9)}  ISO week ${y}-W${pad(w)}  day ${doy} of the year`;
    }),
  },
  'iso-8601-formatter': {
    sample: '2026-12-04T14:30:00Z\n1764858600', placeholder: 'Dates or Unix timestamps, one per line',
    run: (s) => lines(s).filter((l) => l.trim()).map((l) => `${l.trim()}\n${convertTimestamp(l)}`).join('\n\n'),
  },
  'relative-time': {
    sample: '2026-01-01T00:00:00Z\n2027-06-30\n1700000000', placeholder: 'Dates or Unix timestamps, one per line',
    run: (s) => each(s, (l) => { const ms = /^\d{9,10}$/.test(l) ? +l * 1000 : /^\d{12,13}$/.test(l) ? +l : Date.parse(l); return Number.isNaN(ms) ? `${l}  ← not a date` : `${l}  →  ${relative(ms)}`; }),
  },
  'roman-numerals': { sample: '2026\nMCMXCIV\n49', placeholder: 'Numbers or numerals, one per line', run: (s) => each(s, (l) => (/^\d+$/.test(l) ? `${l} = ${toRoman(+l)}` : `${l.toUpperCase()} = ${fromRoman(l)}`)) },

  // ---- case variants: landing pages for the case converter ----
  'camel-case': caseOf('camelCase', CASE_SAMPLE),
  'pascal-case': caseOf('PascalCase', CASE_SAMPLE),
  'snake-case': caseOf('snake_case', CASE_SAMPLE),
  'kebab-case': caseOf('kebab-case', CASE_SAMPLE),
  'constant-case': caseOf('CONSTANT_CASE', CASE_SAMPLE),
  'dot-case': caseOf('dot.case', CASE_SAMPLE),
  'path-case': caseOf('path/case', CASE_SAMPLE),
  lowercase: caseOf('lower case', 'Hello World\nSHOUTING TEXT'),
  uppercase: caseOf('UPPER CASE', 'hello world\nquiet text'),
  'title-case': caseOf('Title Case', 'the quick brown fox\nparseHTTPResponse'),
  'sentence-case': caseOf('Sentence case', 'THE QUICK BROWN FOX\nhello world'),
  'gzip-compressor': {
    modes: ['Compress', 'Decompress'], twoWay: true, slow: true, sample: 'Hello, gzip! '.repeat(8).trim(), outLabel: 'Result', placeholder: 'Text to compress, or Base64 of a gzip file to decompress',
    run: async (s, o) => {
      try {
        if (o.mode === 'Compress') return b64(await pump(enc.encode(s), new CompressionStream('gzip')));
        const bin = atob(s.replace(/\s+/g, ''));
        return fromBytes(Array.from(await pump(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream('gzip'))));
      } catch (e) { return o.mode === 'Compress' ? errMsg(e) : 'Error: That is not valid Base64 gzip data.'; }
    },
  },
  'punycode-converter': {
    modes: ['To Punycode', 'To Unicode'], twoWay: true, sample: 'münchen.de\nbücher.example\n日本語.jp', placeholder: 'Domain names, one per line',
    run: (s, o) => {
      try {
        return lines(s).map((l) => { const t = l.trim(); return !t ? '' : o.mode === 'To Punycode' ? new URL(`http://${t}`).hostname : toUnicodeHost(t.toLowerCase()); }).join('\n');
      } catch (e) { return `Error: ${e instanceof TypeError ? 'That is not a valid domain name.' : (e as Error).message}`; }
    },
  },
  'zalgo-text': {
    random: true, modes: ['Mini', 'Normal', 'Maxi'], sample: 'hi', placeholder: 'Text to corrupt', outLabel: 'Zalgo',
    run: (s, o) => {
      const per = { Mini: 2, Normal: 6, Maxi: 14 }[o.mode] ?? 6;
      return Array.from(s, (c) => (/\s/.test(c) ? c : c + Array.from({ length: 1 + randInt(per) }, () => String.fromCharCode(0x300 + randInt(0x70))).join(''))).join('');
    },
  },
};
