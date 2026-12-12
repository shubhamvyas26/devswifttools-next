import DST from "../paste-detect.js";
/**
 * Pure logic for the developer utilities: JWT, timestamps, URL encoding, regex, cron, colors,
 * JSON to TypeScript and case conversion. No DOM and no network; every tool page calls these.
 * Self-check: node --experimental-strip-types src/lib/tools/devtools.check.ts
 */

// ---------- JWT ----------
function b64urlDecode(part: string): string {
  const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export interface JwtResult { header: unknown; payload: unknown; signature: string; claims: string[] }

/** Decodes a JWT without verifying it. Throws with a readable message when the token is malformed. */
export function decodeJwt(token: string, now = Date.now()): JwtResult {
  const parts = token.trim().replace(/^Bearer\s+/i, '').split('.');
  if (parts.length !== 3) throw new Error(`A JWT has 3 parts separated by dots; this has ${parts.length}.`);
  const parse = (p: string, name: string) => {
    try { return JSON.parse(b64urlDecode(p)); } catch { throw new Error(`The ${name} is not valid Base64URL-encoded JSON.`); }
  };
  const header = parse(parts[0], 'header');
  const payload = parse(parts[1], 'payload') as Record<string, unknown>;
  const claims: string[] = [];
  const when = (k: string, label: string) => {
    const v = payload?.[k];
    if (typeof v !== 'number') return;
    const ms = v * 1000;
    claims.push(`${label}: ${new Date(ms).toISOString()} (${relative(ms, now)})`);
  };
  when('iat', 'Issued');
  when('nbf', 'Not before');
  when('exp', 'Expires');
  if (typeof payload?.exp === 'number') claims.push(payload.exp * 1000 < now ? 'Status: expired' : 'Status: not expired');
  return { header, payload, signature: parts[2], claims };
}


// ---------- Time ----------
export function relative(ms: number, now = Date.now()): string {
  const diff = ms - now, abs = Math.abs(diff);
  const units: [number, string][] = [[31536000000, 'year'], [2592000000, 'month'], [86400000, 'day'], [3600000, 'hour'], [60000, 'minute'], [1000, 'second']];
  for (const [size, name] of units) {
    if (abs >= size) {
      const n = Math.floor(abs / size);
      return diff < 0 ? `${n} ${name}${n > 1 ? 's' : ''} ago` : `in ${n} ${name}${n > 1 ? 's' : ''}`;
    }
  }
  return 'now';
}

/** One input line (epoch seconds, epoch milliseconds or a date string) to every common representation. */
export function convertTimestamp(line: string, now = Date.now()): string {
  const t = line.trim();
  if (!t) return '';
  let ms: number;
  if (/^-?\d+(\.\d+)?$/.test(t)) {
    const n = Number(t);
    // shortcut: 11+ integer digits is read as milliseconds; right for dates between 1973 and 5138.
    ms = t.replace(/^-/, '').split('.')[0].length >= 11 ? n : n * 1000;
  } else {
    // the paste box's parser first: it reads "… UTC", "+0530", "[Asia/Kolkata]" and 20261211T124118Z, which Date.parse does not
    ms = DST.parseDate(t)?.getTime() ?? Date.parse(t);
    if (Number.isNaN(ms)) return `${t}\n  Not a timestamp or a date this browser can read.`;
  }
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return `${t}\n  Out of range.`;
  return [
    t,
    `  UTC       ${d.toISOString()}`,
    `  Local     ${d.toString()}`,
    `  Seconds   ${Math.floor(ms / 1000)}`,
    `  Millis    ${ms}`,
    `  Relative  ${relative(ms, now)}`,
  ].join('\n');
}

// ---------- URL ----------
export function urlEncode(s: string): string { return encodeURIComponent(s); }

/** Decodes percent-encoding ('+' as space); for a full URL with a query, lists the parameters too. */
export function urlDecode(s: string): string {
  const decoded = decodeURIComponent(s.replace(/\+/g, ' '));
  let url: URL | null = null;
  try { url = new URL(s.trim()); } catch { /* not a full URL: no breakdown */ }
  if (!url || ![...url.searchParams].length) return decoded;
  const rows = [...url.searchParams].map(([k, v]) => `  ${k} = ${v}`);
  return `${decoded}\n\nQuery parameters\n${rows.join('\n')}`;
}

// ---------- Regex ----------
export interface RegexMatch { index: number; text: string; groups: (string | undefined)[]; named?: Record<string, string | undefined> }

export function runRegex(pattern: string, flags: string, text: string, limit = 1000): RegexMatch[] {
  const re = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
  const out: RegexMatch[] = [];
  for (const m of text.matchAll(re)) {
    out.push({ index: m.index ?? 0, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : undefined });
    if (out.length >= limit) break;
  }
  return out;
}

// ---------- Cron ----------
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MACROS: Record<string, string> = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };

interface CronField { values: Set<number>; any: boolean; raw: string }
export interface Cron { minute: CronField; hour: CronField; dom: CronField; month: CronField; dow: CronField }

function parseField(raw: string, min: number, max: number, names: string[] | null, name: string): CronField {
  const values = new Set<number>();
  const val = (s: string) => {
    const i = names ? names.indexOf(s.toLowerCase()) : -1;
    const n = i >= 0 ? i + (name === 'month' ? 1 : 0) : Number(s);
    if (s === '' || !Number.isInteger(n)) throw new Error(`"${s}" is not a valid ${name} value.`);
    return n;
  };
  for (const part of raw.split(',')) {
    const [range, stepS] = part.split('/');
    const step = stepS === undefined ? 1 : Number(stepS);
    if (!Number.isInteger(step) || step < 1) throw new Error(`"${part}" has an invalid step in the ${name} field.`);
    let lo: number, hi: number;
    if (range === '*') { lo = min; hi = max; }
    else if (range.includes('-')) { const [a, b] = range.split('-'); lo = val(a); hi = val(b); }
    else { lo = val(range); hi = stepS === undefined ? lo : max; }
    if (lo < min || hi > max || lo > hi) throw new Error(`"${part}" is outside ${min}–${max} in the ${name} field.`);
    for (let v = lo; v <= hi; v += step) values.add(name === 'day-of-week' && v === 7 ? 0 : v);
  }
  return { values, any: raw === '*', raw };
}

export function parseCron(expr: string): Cron {
  const e = MACROS[expr.trim().toLowerCase()] ?? expr.trim();
  const f = e.split(/\s+/);
  if (f.length !== 5) throw new Error(`A cron expression has 5 fields (minute hour day month weekday); this has ${f.length}.`);
  return {
    minute: parseField(f[0], 0, 59, null, 'minute'),
    hour: parseField(f[1], 0, 23, null, 'hour'),
    dom: parseField(f[2], 1, 31, null, 'day-of-month'),
    month: parseField(f[3], 1, 12, MONTHS, 'month'),
    dow: parseField(f[4], 0, 7, DAYS, 'day-of-week'),
  };
}

function dayMatches(c: Cron, d: Date): boolean {
  const dom = c.dom.values.has(d.getDate()), dow = c.dow.values.has(d.getDay());
  // Standard cron: when both day fields are restricted, either one matching is enough.
  if (!c.dom.any && !c.dow.any) return dom || dow;
  return dom && dow;
}

/** The next `count` run times after `from`, in local time. Searches up to 5 years ahead. */
export function nextRuns(c: Cron, from: Date, count = 5): Date[] {
  const out: Date[] = [];
  const d = new Date(from); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
  const limit = from.getTime() + 5 * 366 * 86400000;
  while (out.length < count && d.getTime() < limit) {
    if (!c.month.values.has(d.getMonth() + 1)) { d.setMonth(d.getMonth() + 1, 1); d.setHours(0, 0); continue; }
    if (!dayMatches(c, d)) { d.setDate(d.getDate() + 1); d.setHours(0, 0); continue; }
    if (!c.hour.values.has(d.getHours())) { d.setHours(d.getHours() + 1, 0); continue; }
    if (!c.minute.values.has(d.getMinutes())) { d.setMinutes(d.getMinutes() + 1); continue; }
    out.push(new Date(d));
    d.setMinutes(d.getMinutes() + 1);
  }
  return out;
}

const pad = (n: number) => String(n).padStart(2, '0');
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const sorted = (f: CronField) => [...f.values].sort((a, b) => a - b);
const stepOf = (f: CronField) => f.raw.match(/^(?:\*|0)\/(\d+)$/)?.[1];
const rangeOf = (f: CronField) => /^\w+-\w+$/.test(f.raw);

function describeValues(f: CronField, label: (n: number) => string): string {
  const v = sorted(f);
  if (rangeOf(f) && v.length > 2) return `${label(v[0])} through ${label(v[v.length - 1])}`;
  return list(v.map(label));
}

/** Plain-English reading of a cron expression. */
export function describeCron(c: Cron): string {
  const { minute: m, hour: h } = c;
  let time: string;
  const mStep = stepOf(m), hStep = stepOf(h);
  if (!m.any && !mStep && !h.any && !hStep && m.values.size * h.values.size <= 6 && !rangeOf(h)) {
    time = `At ${list(sorted(h).flatMap((hh) => sorted(m).map((mm) => `${pad(hh)}:${pad(mm)}`)))}`;
  } else {
    const ms = m.any ? 'Every minute' : mStep ? `Every ${mStep} minutes` : `At minute ${describeValues(m, String)}`;
    const hs = h.any ? (m.any || mStep ? '' : ' past every hour')
      : hStep ? `, every ${hStep} hours`
      : rangeOf(h) ? `, from ${pad(sorted(h)[0])}:00 through ${pad(sorted(h).at(-1)!)}:59`
      : `, during the ${list(sorted(h).map((x) => `${pad(x)}:00`))} hour${h.values.size > 1 ? 's' : ''}`;
    time = ms + hs;
  }
  const parts = [time];
  const dow = c.dow.any ? '' : describeValues(c.dow, (n) => DAY_NAMES[n]);
  const dom = c.dom.any ? '' : `on day ${describeValues(c.dom, String)} of the month`;
  if (dom && dow) parts.push(`${dom}, or on ${dow}`);
  else if (dom) parts.push(dom);
  else if (dow) parts.push(`on ${dow}`);
  if (!c.month.any) parts.push(`in ${describeValues(c.month, (n) => MONTH_NAMES[n - 1])}`);
  return parts.join(', ') + '.';
}

// ---------- Color ----------
export interface Rgb { r: number; g: number; b: number; a: number }

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)));
const alpha = (a?: string) => (a === undefined ? 1 : a.endsWith('%') ? parseFloat(a) / 100 : Math.min(1, parseFloat(a)));

export function parseColor(input: string): Rgb {
  const s = input.trim().toLowerCase();
  let m = s.match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
  }
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) return { r: clamp(+m[1], 255), g: clamp(+m[2], 255), b: clamp(+m[3], 255), a: alpha(m[4]) };
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) return { ...hslToRgb(+m[1], +m[2], +m[3]), a: alpha(m[4]) };
  throw new Error('Use a HEX (#cc7c5e), rgb(204, 124, 94) or hsl(16, 52%, 58%) color.');
}

export function hslToRgb(h: number, s: number, l: number) {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}

export function rgbToHsl({ r, g, b }: Rgb) {
  const R = r / 255, G = g / 255, B = b / 255, max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2, d = max - min;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h = Math.round(h * 60); if (h < 0) h += 360;
  }
  return { h, s: Math.round(s * 100), l: Math.round(l * 100) };
}

const lum = ({ r, g, b }: Rgb) => {
  const c = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
};
export const contrast = (a: Rgb, b: Rgb) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

export const toHex = (c: Rgb) => '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase() + (c.a < 1 ? Math.round(c.a * 255).toString(16).padStart(2, '0').toUpperCase() : '');

export function describeColor(c: Rgb): string {
  const { h, s, l } = rgbToHsl(c);
  const a = c.a < 1 ? ` / ${+c.a.toFixed(2)}` : '';
  const white: Rgb = { r: 255, g: 255, b: 255, a: 1 }, black: Rgb = { r: 0, g: 0, b: 0, a: 1 };
  const verdict = (x: number) => `${x.toFixed(2)}:1  ${x >= 7 ? 'AAA' : x >= 4.5 ? 'AA' : x >= 3 ? 'AA for large text only' : 'fails AA'}`;
  return [
    `HEX   ${toHex(c)}`,
    `RGB   rgb(${c.r} ${c.g} ${c.b}${a})`,
    `HSL   hsl(${h} ${s}% ${l}%${a})`,
    '',
    'Contrast, as text in this color (alpha ignored)',
    `  on white  ${verdict(contrast(c, white))}`,
    `  on black  ${verdict(contrast(c, black))}`,
  ].join('\n');
}

// ---------- JSON to TypeScript ----------
const pascal = (s: string) => (s.replace(/[^a-zA-Z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase()) || 'Item').replace(/^\d/, '_$&');
const safeKey = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));
const singular = (s: string) => s.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** TypeScript interfaces inferred from a JSON sample. Keys missing from some array items become optional. */
export function jsonToTs(json: string, rootName = 'Root'): string {
  const data = JSON.parse(json);
  const decls = new Map<string, string>();
  const unique = (base: string) => { let n = base, i = 2; while (decls.has(n)) n = `${base}${i++}`; return n; };

  const typeOf = (v: unknown, name: string): string => {
    if (v === null) return 'null';
    if (Array.isArray(v)) {
      if (!v.length) return 'unknown[]';
      const types = new Set<string>();
      const objs = v.filter(isObj);
      if (objs.length) types.add(objectType(objs, singular(name)));
      for (const x of v) if (!isObj(x)) types.add(typeOf(x, singular(name)));
      const u = [...types].join(' | ');
      return types.size > 1 ? `(${u})[]` : `${u}[]`;
    }
    if (isObj(v)) return objectType([v], name);
    return typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' ? typeof v : 'unknown';
  };

  const objectType = (objs: Record<string, unknown>[], name: string): string => {
    const iname = unique(pascal(name));
    decls.set(iname, '');
    const keys = [...new Set(objs.flatMap((o) => Object.keys(o)))];
    const lines = keys.map((k) => {
      const present = objs.filter((o) => k in o);
      const types = [...new Set(present.map((o) => typeOf(o[k], k)))];
      return `  ${safeKey(k)}${present.length < objs.length ? '?' : ''}: ${types.join(' | ')};`;
    });
    decls.set(iname, `export interface ${iname} {\n${lines.join('\n')}\n}`);
    return iname;
  };

  const top = typeOf(data, rootName);
  const out = [...decls.values()];
  if (!decls.has(top)) out.unshift(`export type ${pascal(rootName)} = ${top};`);
  return out.join('\n\n');
}

// ---------- Case ----------
export function words(s: string): string[] {
  return s
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z\d]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
export const CASES: [string, (w: string[]) => string][] = [
  ['camelCase', (w) => w.map((x, i) => (i ? cap(x) : x)).join('')],
  ['PascalCase', (w) => w.map(cap).join('')],
  ['snake_case', (w) => w.join('_')],
  ['CONSTANT_CASE', (w) => w.join('_').toUpperCase()],
  ['kebab-case', (w) => w.join('-')],
  ['Title Case', (w) => w.map(cap).join(' ')],
  ['Sentence case', (w) => cap(w.join(' '))],
  ['dot.case', (w) => w.join('.')],
  ['path/case', (w) => w.join('/')],
  ['lower case', (w) => w.join(' ')],
  ['UPPER CASE', (w) => w.join(' ').toUpperCase()],
];

/** Every case for every non-empty input line, grouped by case. */
export function convertCases(text: string): string {
  const lines = text.split('\n').map(words).filter((w) => w.length);
  if (!lines.length) return '';
  return CASES.map(([name, fn]) => `${name}\n${lines.map((w) => `  ${fn(w)}`).join('\n')}`).join('\n\n');
}

// ---------- Time zones ----------
const fmtCache = new Map<string, Intl.DateTimeFormat>();
function partsIn(zone: string, ms: number) {
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
    fmtCache.set(zone, f);
  }
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second, wd: p.weekday };
}

/** Minutes the zone is ahead of UTC at that instant (IST is +330, New York in winter is -300). */
export function zoneOffset(zone: string, ms: number): number {
  const p = partsIn(zone, ms);
  return Math.round((Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000) / 60000);
}

export const isZone = (zone: string) => { try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true; } catch { return false; } };

/** The instant at which a zone's wall clock shows the given time; `note` flags DST gaps and overlaps. */
export function wallTimeToUtc(zone: string, y: number, mo: number, d: number, h: number, mi: number, s = 0): { ms: number; note?: string } {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  const o1 = zoneOffset(zone, guess - zoneOffset(zone, guess) * 60000);
  const ms = guess - o1 * 60000;
  const back = partsIn(zone, ms);
  if (back.h !== h || back.mi !== mi) return { ms, note: `${pad(h)}:${pad(mi)} does not exist in ${zone} that day (clocks spring forward); shown as ${pad(back.h)}:${pad(back.mi)}.` };
  const later = ms + 3600000;
  if (zoneOffset(zone, later) !== o1 && partsIn(zone, later).h === h) return { ms, note: `${pad(h)}:${pad(mi)} happens twice in ${zone} that day (clocks fall back); this is the first one.` };
  return { ms };
}

const offsetLabel = (min: number) => `UTC${min < 0 ? '−' : '+'}${pad(Math.floor(Math.abs(min) / 60))}:${pad(Math.abs(min) % 60)}`;

export function formatInZone(zone: string, ms: number): string {
  const p = partsIn(zone, ms);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}:${pad(p.s)} ${p.wd}  ${offsetLabel(zoneOffset(zone, ms))}`;
}

/**
 * One input line read as a wall time in `from`, shown in `to` and in UTC. Accepts "2026-07-01 14:30",
 * "2026-07-01T14:30:00", "14:30" (today in `from`) or "now". A trailing Z or offset (+05:30) fixes the instant
 * and ignores `from`.
 */
export function convertZone(line: string, from: string, to: string, now = Date.now()): string {
  const t = line.trim();
  if (!t) return '';
  let ms: number, note: string | undefined;
  const m = t.match(/^(?:(\d{4})-(\d{1,2})-(\d{1,2})[T\s]+)?(\d{1,2}):(\d{2})(?::(\d{2}))?$/i);
  if (/^now$/i.test(t)) ms = now;
  else if (/(?:z|[+-]\d{2}:?\d{2})$/i.test(t) && !Number.isNaN(Date.parse(t))) ms = Date.parse(t);
  else if (m) {
    const today = partsIn(from, now);
    const [y, mo, d] = m[1] ? [+m[1], +m[2], +m[3]] : [today.y, today.mo, today.d];
    const [h, mi, s] = [+m[4], +m[5], +(m[6] ?? 0)];
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) return `${t}\n  Not a valid date or time.`;
    ({ ms, note } = wallTimeToUtc(from, y, mo, d, h, mi, s));
  } else return `${t}\n  Use 2026-07-01 14:30, 14:30 or now.`;
  const zones = [...new Set([to, 'UTC', from])];
  const w = Math.max(...zones.map((z) => z.length));
  const rows = [t, ...zones.map((z) => `  ${z.padEnd(w)}  ${formatInZone(z, ms)}`)];
  if (note) rows.push(`  Note: ${note}`);
  return rows.join('\n');
}
