/** Pure helpers for the two tools that fetch: currency rates (ECB via Frankfurter) and DNS over HTTPS. Never throw. */

export type Rates = { base: string; date: string; rates: Record<string, number> };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function parseRates(json: unknown): Rates | Error {
  if (!isObj(json) || typeof json.base !== 'string' || typeof json.date !== 'string' || !isObj(json.rates)) return new Error('Unexpected rates response.');
  const rates: Record<string, number> = {};
  for (const [k, v] of Object.entries(json.rates)) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return new Error('Unexpected rates response.');
    rates[k] = v;
  }
  return { base: json.base, date: json.date, rates };
}

/** NaN when either code is unknown. The base currency is not in `rates`; it is worth 1. */
export function convert(amount: number, from: string, to: string, r: { base: string; rates: Record<string, number> }): number {
  const rate = (c: string) => (c === r.base ? 1 : Object.hasOwn(r.rates, c) ? r.rates[c] : NaN);
  return (amount / rate(from)) * rate(to);
}

/** Locale-tolerant: "1,5" is 1.5, "1,500" is 1500, "1.234,56" is 1234.56. NaN when it is not a number. */
export function parseAmount(s: string): number {
  let t = s.replace(/[\s ']/g, '');
  const c = t.lastIndexOf(','), d = t.lastIndexOf('.');
  if (c >= 0 && d >= 0) t = c > d ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (c >= 0) t = /^[1-9]\d{0,2}(,\d{3})+$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
  const n = /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : NaN;
  return Number.isFinite(n) ? n : NaN;
}

const TYPES: Record<number, string> = { 1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 15: 'MX', 16: 'TXT', 28: 'AAAA', 257: 'CAA' };
const RCODES = ['NOERROR', 'FORMERR', 'SERVFAIL', 'NXDOMAIN', 'NOTIMP', 'REFUSED'];
export type DnsAnswer = { name: string; type: string; ttl: number; data: string };

export function parseDoh(json: unknown): { status: string; answers: DnsAnswer[] } | Error {
  if (!isObj(json) || typeof json.Status !== 'number') return new Error('Unexpected DNS response.');
  const status = RCODES[json.Status] ?? `RCODE${json.Status}`;
  const answers: DnsAnswer[] = [];
  if (Array.isArray(json.Answer)) {
    for (const a of json.Answer) {
      if (!isObj(a) || typeof a.name !== 'string' || typeof a.type !== 'number' || typeof a.data !== 'string') continue;
      answers.push({ name: a.name, type: TYPES[a.type] ?? `TYPE${a.type}`, ttl: typeof a.TTL === 'number' ? a.TTL : NaN, data: a.data });
    }
  }
  return { status, answers };
}

/** Normalises a typed name (IDN becomes punycode) or explains why it cannot be looked up. */
export function dnsName(input: string): string | Error {
  const bad = new Error('Enter a domain name such as example.com.');
  const t = input.trim().replace(/\.+$/, '');
  if (!t || /[\s/?#@:\\]/.test(t) || t.split('.').some((l) => !l)) return bad;
  // URL parsing would rewrite numeric names (1.2.3, 127.1, 0x7f.1) into IPv4 addresses
  if (/^(\d+|0x[0-9a-f]*)$/i.test(t.split('.').pop()!)) return new Error('That looks like an IP address; enter a domain name.');
  let h: string;
  try { h = new URL('http://' + t).hostname; } catch { return bad; }
  if (!h || h.length > 253) return new Error('That name is too long (253 characters at most).');
  if (h.split('.').some((l) => l.length > 63)) return new Error('A label between dots can be at most 63 characters.');
  return h;
}
