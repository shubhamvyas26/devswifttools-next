/** Networking: IPv4 subnets, CIDR split and merge, IPv6, and Unix permissions. Pure functions, no network access. */
import type { Micro } from './types.ts';
import { each, lines, generator, randBytes } from './micro.ts';

export const ip2n = (s: string): number => {
  const p = s.trim().split('.');
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) throw new Error(`"${s.trim()}" is not an IPv4 address.`);
  return p.reduce((n, x) => n * 256 + +x, 0);
};
export const n2ip = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
const maskOf = (prefix: number) => (prefix === 0 ? 0 : (0xffffffff - (2 ** (32 - prefix) - 1)) >>> 0);
const prefixOfMask = (m: number) => {
  const p = m.toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(p)) throw new Error(`${n2ip(m)} is not a valid netmask (its 1-bits must be contiguous).`);
  return p.indexOf('0') < 0 ? 32 : p.indexOf('0');
};

/** "10.0.0.1/24", "10.0.0.1 255.255.255.0", "10.0.0.1/255.255.255.0" or a bare address (/32). */
export function parseCidr(s: string): { ip: number; prefix: number } {
  const t = s.trim(), m = t.match(/^([\d.]+)\s*(?:\/\s*([\d.]+)|\s+([\d.]+))?$/);
  if (!m) throw new Error(`"${t}" is not an address or CIDR block.`);
  const ip = ip2n(m[1]), mk = m[2] ?? m[3];
  if (mk === undefined) return { ip, prefix: 32 };
  if (/^\d{1,2}$/.test(mk)) { if (+mk > 32) throw new Error('A prefix is 0–32.'); return { ip, prefix: +mk }; }
  return { ip, prefix: prefixOfMask(ip2n(mk)) };
}
const network = (ip: number, prefix: number) => (ip - (ip % 2 ** (32 - prefix)));

function kind(ip: number): string {
  const in_ = (c: string) => { const { ip: n, prefix } = parseCidr(c); return network(ip, prefix) === n; };
  return in_('10.0.0.0/8') || in_('172.16.0.0/12') || in_('192.168.0.0/16') ? 'private (RFC 1918)'
    : in_('127.0.0.0/8') ? 'loopback' : in_('169.254.0.0/16') ? 'link-local' : in_('100.64.0.0/10') ? 'carrier-grade NAT (RFC 6598)'
    : in_('224.0.0.0/4') ? 'multicast' : in_('240.0.0.0/4') ? 'reserved' : in_('0.0.0.0/8') ? '"this network"'
    : in_('192.0.2.0/24') || in_('198.51.100.0/24') || in_('203.0.113.0/24') ? 'documentation (TEST-NET)' : in_('198.18.0.0/15') ? 'benchmarking' : 'public';
}

export function subnet(s: string): string {
  const { ip, prefix } = parseCidr(s);
  const size = 2 ** (32 - prefix), net = network(ip, prefix), bc = net + size - 1;
  const hosts = prefix >= 31 ? size : size - 2;
  const first = prefix >= 31 ? net : net + 1, last = prefix >= 31 ? bc : bc - 1;
  const bin = (n: number) => n.toString(2).padStart(32, '0').replace(/(.{8})(?!$)/g, '$1.');
  const cls = ip < 2 ** 31 ? 'A' : ip < 3 * 2 ** 30 ? 'B' : ip < 7 * 2 ** 29 ? 'C' : ip < 15 * 2 ** 28 ? 'D (multicast)' : 'E';
  return [
    ['Address', n2ip(ip)], ['Network', `${n2ip(net)}/${prefix}`], ['Netmask', n2ip(maskOf(prefix))], ['Wildcard', n2ip((0xffffffff - maskOf(prefix)) >>> 0)],
    ['Broadcast', prefix >= 31 ? '– (none for /31 and /32)' : n2ip(bc)], ['Host range', `${n2ip(first)} – ${n2ip(last)}`],
    ['Usable hosts', hosts.toLocaleString('en-US') + (prefix === 31 ? ' (point-to-point, RFC 3021)' : '')], ['Total addresses', size.toLocaleString('en-US')],
    ['Type', kind(ip)], ['Class', cls], ['Binary address', bin(ip)], ['Binary mask', bin(maskOf(prefix))],
    ['Reverse DNS', `${n2ip(ip).split('.').reverse().join('.')}.in-addr.arpa`],
  ].map(([k, v]) => `${k.padEnd(16)}${v}`).join('\n');
}

export function split(s: string, mode: string, arg: string): string {
  const { ip, prefix } = parseCidr(s);
  const n = +arg;
  if (!Number.isInteger(n) || n < 1) throw new Error('Enter a whole number.');
  const np = mode === 'Into N subnets' ? prefix + Math.ceil(Math.log2(n)) : mode === 'Hosts per subnet' ? 32 - Math.ceil(Math.log2(n + 2)) : n;
  if (np > 32) throw new Error(`/${prefix} cannot be split that finely.`);
  if (np < prefix) throw new Error(`/${np} is larger than /${prefix}. Pick a longer prefix.`);
  const size = 2 ** (32 - np), count = 2 ** (np - prefix), net = network(ip, prefix);
  const max = 1024, rows: string[] = [];
  for (let i = 0; i < Math.min(count, max); i++) {
    const a = net + i * size;
    rows.push(`${`${n2ip(a)}/${np}`.padEnd(20)}${np >= 31 ? `${n2ip(a)} – ${n2ip(a + size - 1)}` : `${n2ip(a + 1)} – ${n2ip(a + size - 2)}`}`);
  }
  const usable = np >= 31 ? size : size - 2;
  return `${count.toLocaleString('en-US')} subnets of /${np} · ${usable.toLocaleString('en-US')} usable hosts each\n\n${'Subnet'.padEnd(20)}Hosts\n${rows.join('\n')}${count > max ? `\n… and ${(count - max).toLocaleString('en-US')} more` : ''}`;
}

/** The smallest list of CIDR blocks that covers exactly [a, b]. */
export function rangeToCidrs(a: number, b: number): string[] {
  if (a > b) [a, b] = [b, a];
  const out: string[] = [];
  while (a <= b) {
    let size = 32;
    while (size > 0 && a % 2 ** (33 - size) === 0 && a + 2 ** (33 - size) - 1 <= b) size--;
    out.push(`${n2ip(a)}/${size}`);
    a += 2 ** (32 - size);
  }
  return out;
}
/** Merges overlapping and adjacent blocks into the fewest CIDRs. */
export function aggregate(blocks: string[]): string[] {
  const rs = blocks.map((b) => { const { ip, prefix } = parseCidr(b); const n = network(ip, prefix); return [n, n + 2 ** (32 - prefix) - 1]; }).sort((x, y) => x[0] - y[0]);
  const merged: number[][] = [];
  for (const r of rs) { const l = merged[merged.length - 1]; if (l && r[0] <= l[1] + 1) l[1] = Math.max(l[1], r[1]); else merged.push([...r]); }
  return merged.flatMap(([a, b]) => rangeToCidrs(a, b));
}

// ---------- IPv6 ----------
export function v6(s: string): bigint {
  let t = s.trim().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const v4 = t.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) { const n = ip2n(v4[1]); t = t.slice(0, -v4[1].length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`; }
  const halves = t.split('::');
  if (halves.length > 2) throw new Error('"::" may appear only once.');
  const part = (x: string) => (x ? x.split(':') : []);
  const head = part(halves[0]), tail = halves.length === 2 ? part(halves[1]) : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  const groups = [...head, ...Array(Math.max(fill, 0)).fill('0'), ...tail];
  if (groups.length !== 8 || (halves.length === 2 && fill < 1) || groups.some((g) => !/^[\da-f]{1,4}$/i.test(g))) throw new Error(`"${s.trim()}" is not a valid IPv6 address.`);
  return groups.reduce((n, g) => (n << 16n) | BigInt(parseInt(g, 16)), 0n);
}
const groups6 = (n: bigint) => Array.from({ length: 8 }, (_, i) => Number((n >> BigInt(112 - i * 16)) & 0xffffn));
export const expand6 = (n: bigint) => groups6(n).map((g) => g.toString(16).padStart(4, '0')).join(':');
/** RFC 5952: lowercase, no leading zeros, the longest run (2+) of zero groups becomes "::", leftmost on ties. */
export function compress6(n: bigint): string {
  const g = groups6(n);
  let best = -1, len = 0;
  for (let i = 0; i < 8;) {
    if (g[i]) { i++; continue; }
    let j = i; while (j < 8 && !g[j]) j++;
    if (j - i > len && j - i > 1) { best = i; len = j - i; }
    i = j;
  }
  const hex = g.map((x) => x.toString(16));
  return best < 0 ? hex.join(':') : `${hex.slice(0, best).join(':')}::${hex.slice(best + len).join(':')}`;
}
function info6(s: string): string {
  const m = s.trim().match(/^(.*?)(?:\/(\d{1,3}))?$/)!;
  const n = v6(m[1]), prefix = m[2] === undefined ? 128 : +m[2];
  if (prefix > 128) throw new Error('An IPv6 prefix is 0–128.');
  const mask = prefix ? ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - prefix)) - 1n) : 0n;
  const net = n & mask, last = net | (((1n << 128n) - 1n) ^ mask);
  const top = (bits: number, v: bigint) => n >> BigInt(128 - bits) === v;
  const type = n === 0n ? 'unspecified (::)' : n === 1n ? 'loopback (::1)' : n >> 32n === 0xffffn ? `IPv4-mapped (${[24, 16, 8, 0].map((s2) => Number((n >> BigInt(s2)) & 255n)).join('.')})`
    : top(10, 0x3fan) ? 'link-local (fe80::/10)' : top(7, 0x7en) ? 'unique local (fc00::/7, private)' : top(8, 0xffn) ? 'multicast (ff00::/8)'
    : top(32, 0x20010db8n) ? 'documentation (2001:db8::/32)' : top(16, 0x2002n) ? '6to4 (2002::/16)' : top(32, 0x20010000n) ? 'Teredo (2001::/32)' : top(3, 1n) ? 'global unicast' : 'reserved';
  const rows: [string, string][] = [['Compressed', compress6(n)], ['Expanded', expand6(n)], ['Type', type]];
  if (m[2] !== undefined) rows.push(['Network', `${compress6(net)}/${prefix}`], ['Range', `${compress6(net)} – ${compress6(last)}`], ['Addresses', prefix >= 64 ? (2n ** BigInt(128 - prefix)).toLocaleString('en-US') : `2^${128 - prefix}`], ['/64 subnets', prefix <= 64 ? (2n ** BigInt(64 - prefix)).toLocaleString('en-US') : '–']);
  rows.push(['Reverse DNS', `${expand6(n).replace(/:/g, '').split('').reverse().join('.')}.ip6.arpa`]);
  return rows.map(([k, v]) => `${k.padEnd(13)}${v}`).join('\n');
}

// ---------- chmod ----------
const WHO = ['owner', 'group', 'others'];
export function chmod(s: string): string {
  const t = s.trim();
  let mode: number;
  if (/^[0-7]{3,4}$/.test(t)) mode = parseInt(t, 8);
  else if (/^[-dlbcps]?[-r][-w][-xsS][-r][-w][-xsS][-r][-w][-xtT]$/.test(t)) {
    const p = t.length === 10 ? t.slice(1) : t;
    mode = 0;
    for (let i = 0; i < 9; i++) if (p[i] !== '-' && !'ST'.includes(p[i])) mode |= 1 << (8 - i);
    if (/[sS]/.test(p[2])) mode |= 0o4000; if (/[sS]/.test(p[5])) mode |= 0o2000; if (/[tT]/.test(p[8])) mode |= 0o1000;
  } else if (/^([ugoa]*[-+=][rwxXst]*,?)+$/.test(t)) {
    mode = 0;
    for (const clause of t.split(',').filter(Boolean)) {
      const [, who = 'a', op, perms] = clause.match(/^([ugoa]*)([-+=])([rwxXst]*)$/)!;
      const ws = (who || 'a').replace('a', 'ugo');
      let bits = 0;
      for (const w of new Set(ws)) {
        const sh = w === 'u' ? 6 : w === 'g' ? 3 : 0;
        if (perms.includes('r')) bits |= 4 << sh; if (perms.includes('w')) bits |= 2 << sh; if (/[xX]/.test(perms)) bits |= 1 << sh;
        if (perms.includes('s') && w === 'u') bits |= 0o4000; if (perms.includes('s') && w === 'g') bits |= 0o2000; if (perms.includes('t')) bits |= 0o1000;
      }
      const clear = [...new Set(ws)].reduce((m, w) => m | (7 << (w === 'u' ? 6 : w === 'g' ? 3 : 0)) | (w === 'u' ? 0o4000 : w === 'g' ? 0o2000 : 0o1000), 0);
      mode = op === '+' ? mode | bits : op === '-' ? mode & ~bits : (mode & ~clear) | bits;
    }
  } else throw new Error('Enter octal (755), symbolic (rwxr-xr-x) or a chmod clause (u=rwx,g=rx,o=).');
  const sym = WHO.map((_, i) => {
    const b = (mode >> (6 - i * 3)) & 7, sp = mode & [0o4000, 0o2000, 0o1000][i];
    const x = b & 1 ? (sp ? 'st'[i === 2 ? 1 : 0] : 'x') : sp ? 'ST'[i === 2 ? 1 : 0] : '-';
    return (b & 4 ? 'r' : '-') + (b & 2 ? 'w' : '-') + x;
  }).join('');
  const oct = (mode & 0o7000 ? (mode >> 9).toString() : '') + (mode & 0o777).toString(8).padStart(3, '0');
  const words = WHO.map((w, i) => { const b = (mode >> (6 - i * 3)) & 7; return `${w.padEnd(7)} ${[b & 4 && 'read', b & 2 && 'write', b & 1 && (i === 0 ? 'execute' : 'execute')].filter(Boolean).join(', ') || 'nothing'}`; });
  const special = [mode & 0o4000 && 'setuid: runs as the file owner', mode & 0o2000 && 'setgid: runs as the group; new files in a directory inherit it', mode & 0o1000 && 'sticky: in a directory, only owners can delete their files'].filter(Boolean);
  const warn = [(mode & 0o002) && '⚠ world-writable: anyone can modify this', (mode & 0o4000) && (mode & 0o022) && '⚠ setuid with group/world write is a privilege-escalation risk'].filter(Boolean);
  const sy = WHO.map((_, i) => `${'ugo'[i]}=${sym.slice(i * 3, i * 3 + 3).replace(/-/g, '').replace(/S/, 's').replace(/T/, 't')}`).join(',');
  return [`Octal      ${oct}`, `Symbolic   ${sym}`, `chmod      chmod ${oct} file   ·   chmod ${sy} file`, '', ...words, ...(special.length ? ['', ...special] : []), ...(warn.length ? ['', ...warn] : [])].join('\n');
}

export const TOOLS: Record<string, Micro> = {
  'subnet-calculator': { sample: '192.168.1.130/26\n10.0.0.1 255.255.240.0', placeholder: 'One address with a prefix or mask per line, e.g. 10.0.0.1/24', run: (s) => each(s, (l) => `${l}\n${subnet(l)}\n`) },
  'cidr-splitter': {
    modes: ['Into N subnets', 'Hosts per subnet', 'New prefix'], args: [['Value', '4', 'number']], sample: '10.0.0.0/22',
    run: (s, o) => split(lines(s)[0], o.mode, o.args[0]),
  },
  'ip-range-to-cidr': {
    modes: ['Range to CIDR', 'CIDR to range', 'Merge CIDRs'], sample: '10.0.0.5 - 10.0.0.20',
    placeholder: 'A range like 10.0.0.5 - 10.0.0.20 (merge mode: one CIDR per line)',
    run: (s, o) => {
      if (o.mode === 'Merge CIDRs') { const bs = lines(s).map((l) => l.trim()).filter(Boolean); const r = aggregate(bs); return `${bs.length} blocks → ${r.length}\n\n${r.join('\n')}`; }
      if (o.mode === 'CIDR to range') return each(s, (l) => { const { ip, prefix } = parseCidr(l); const n = network(ip, prefix); return `${l}  →  ${n2ip(n)} – ${n2ip(n + 2 ** (32 - prefix) - 1)}`; });
      return each(s, (l) => {
        const [a, b] = l.split(/\s*(?:-|–|to)\s*/);
        if (!b) throw new Error('Write a range as start - end.');
        const r = rangeToCidrs(ip2n(a), ip2n(b));
        return `${l}\n${r.join('\n')}`;
      });
    },
  },
  'ipv6-calculator': { sample: '2001:0db8:0000:0000:0000:ff00:0042:8329/64\nfe80::1%eth0\n::ffff:192.0.2.128', placeholder: 'IPv6 addresses, optionally with /prefix, one per line', run: (s) => each(s, (l) => `${l}\n${info6(l)}\n`) },
  'chmod-calculator': { sample: '755', placeholder: '755, rwxr-xr-x, -rw-r--r--, u=rwx,g=rx,o= or 4755', run: (s) => chmod(lines(s)[0]) },
  'mac-address-generator': generator({
    modes: ['Colon', 'Hyphen', 'Dot', 'None'], args: [['Count', '1', 'number'], ['Lowercase', '', 'check']], outLabel: 'MAC addresses',
    run: (_, o) => Array.from({ length: Math.min(100, Math.max(1, Math.round(+o.args[0]) || 1)) }, () => {
      const b = randBytes(6); b[0] = (b[0] & 0xfc) | 2; // locally administered, unicast
      const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      const m = o.mode === 'Dot' ? h.match(/.{4}/g)!.join('.') : o.mode === 'None' ? h : h.match(/../g)!.join(o.mode === 'Hyphen' ? '-' : ':');
      return o.args[1] ? m : m.toUpperCase();
    }).join('\n'),
  }),
};
