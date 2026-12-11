/** Developer tools: HTTP request code, SemVer, SQL, JSON, User-Agent, playgrounds, code images and QR codes. */
import type { Micro, Opts } from './types.ts';
import { lines, each, parseCsv, multiline, generator, randBytes } from './micro.ts';

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svgPage = (svg: string, bg = '#f4f4f5') => `<!doctype html><meta charset="utf-8"><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:${bg}">${svg.replace('<svg', '<svg style="max-width:92vw;max-height:92vh;height:auto"')}</body>`;

// ---------- web config generators ----------
const one = (s = '') => s.replace(/[\r\n]+/g, ' ').trim(); // single-line field: a newline would start a new directive
const xe = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]!));
const ldScript = (o: unknown) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 2).replace(/<\//g, '<\\/').replace(/<!--/g, '\\u003c!--')}\n</script>`;
const schemaOf = (mode: string, text: string, [name, url, image, extra]: string[]) => {
  const n = one(name), u = one(url), img = one(image), x = one(extra), d = text.trim();
  if (mode === 'FAQ') {
    const l = d.split(/\r?\n/).map((t) => t.trim()).filter(Boolean);
    if (!l.length || l.length % 2) throw new Error('Give pairs of lines: a question, then its answer.');
    return { '@type': 'FAQPage', mainEntity: Array.from({ length: l.length / 2 }, (_, i) => ({ '@type': 'Question', name: l[2 * i], acceptedAnswer: { '@type': 'Answer', text: l[2 * i + 1] } })) };
  }
  if (!n) throw new Error('Enter a name.');
  const put = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  if (mode === 'Article') return put({ '@type': 'Article', headline: n, description: d, image: img, mainEntityOfPage: u, author: x && { '@type': 'Person', name: x } });
  if (mode === 'Product') {
    const p = x && /^(\d+(?:\.\d+)?)\s*([A-Za-z]{3})?$/.exec(x);
    if (x && !p) throw new Error('Write the price like 19.99 USD.');
    return put({ '@type': 'Product', name: n, description: d, image: img, url: u, offers: p && { '@type': 'Offer', price: p[1], priceCurrency: (p[2] ?? 'USD').toUpperCase() } });
  }
  return put({ '@type': mode, name: n, description: d, url: u, ...(mode === 'Organization' ? { logo: img } : { image: img }), telephone: x });
};

// ---------- HTTP requests ----------
export interface Req { method: string; url: string; headers: [string, string][]; body?: string; form?: [string, string][]; user?: string; insecure?: boolean }

/** Splits a shell command into words: single and double quotes, $'…' strings, backslash escapes and line continuations. */
export function shellWords(cmd: string): string[] {
  const out: string[] = [];
  let cur = '', has = false, i = 0;
  const s = cmd.replace(/\\\r?\n/g, ' ').replace(/\^\r?\n/g, ' ');
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { if (has) { out.push(cur); cur = ''; has = false; } i++; }
    else if (c === "'") { const e = s.indexOf("'", i + 1); if (e < 0) throw new Error('Unclosed single quote.'); cur += s.slice(i + 1, e); has = true; i = e + 1; }
    else if (c === '$' && s[i + 1] === "'") {
      let j = i + 2;
      for (; j < s.length && s[j] !== "'"; j++) {
        if (s[j] === '\\') { j++; cur += ({ n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"' } as Record<string, string>)[s[j]] ?? s[j]; } else cur += s[j];
      }
      has = true; i = j + 1;
    } else if (c === '"') {
      let j = i + 1;
      for (; j < s.length && s[j] !== '"'; j++) { if (s[j] === '\\' && /["\\$`]/.test(s[j + 1])) j++; cur += s[j]; }
      if (j >= s.length) throw new Error('Unclosed double quote.');
      has = true; i = j + 1;
    } else if (c === '\\') { cur += s[i + 1] ?? ''; has = true; i += 2; }
    else { cur += c; has = true; i++; }
  }
  if (has) out.push(cur);
  return out;
}

export function parseCurl(cmd: string): Req {
  const w = shellWords(cmd.trim());
  if (w[0] !== 'curl') throw new Error('Start with "curl".');
  const req: Req = { method: '', url: '', headers: [] };
  const data: string[] = [];
  let get = false, head = false;
  const takesValue = new Set(['-X', '--request', '-H', '--header', '-d', '--data', '--data-raw', '--data-ascii', '--data-binary', '--data-urlencode', '--json', '-F', '--form', '--form-string', '-u', '--user', '-A', '--user-agent', '-e', '--referer', '-b', '--cookie', '--url', '-o', '--output', '-m', '--max-time', '--connect-timeout', '-x', '--proxy', '-w', '--write-out', '--retry', '-c', '--cookie-jar', '--cacert', '--cert', '--key', '-T', '--upload-file']);
  for (let i = 1; i < w.length; i++) {
    let a = w[i], v: string | undefined;
    if (a.startsWith('--') && a.includes('=')) { v = a.slice(a.indexOf('=') + 1); a = a.slice(0, a.indexOf('=')); }
    else if (/^-[A-Za-z]./.test(a) && takesValue.has(a.slice(0, 2))) { v = a.slice(2); a = a.slice(0, 2); }
    else if (/^-[A-Za-z]{2,}$/.test(a)) { // bundled flags like -sSLk
      for (const f of a.slice(1)) { if (f === 'k') req.insecure = true; if (f === 'G') get = true; if (f === 'I') head = true; }
      continue;
    }
    const val = () => v ?? w[++i] ?? '';
    switch (a) {
      case '-X': case '--request': req.method = val().toUpperCase(); break;
      case '-H': case '--header': { const h = val(), k = h.indexOf(':'); if (k > 0) req.headers.push([h.slice(0, k).trim(), h.slice(k + 1).trim()]); break; }
      case '-d': case '--data': case '--data-ascii': case '--data-binary': data.push(val().replace(/^@.*/, (m) => `<contents of ${m.slice(1)}>`)); break;
      case '--data-raw': data.push(val()); break;
      case '--data-urlencode': { const d = val(), k = d.indexOf('='); data.push(k < 0 ? encodeURIComponent(d) : `${d.slice(0, k)}=${encodeURIComponent(d.slice(k + 1))}`); break; }
      case '--json': data.push(val()); req.headers.push(['Content-Type', 'application/json'], ['Accept', 'application/json']); break;
      case '-F': case '--form': case '--form-string': { const f = val(), k = f.indexOf('='); (req.form ??= []).push([f.slice(0, k), f.slice(k + 1)]); break; }
      case '-u': case '--user': req.user = val(); break;
      case '-A': case '--user-agent': req.headers.push(['User-Agent', val()]); break;
      case '-e': case '--referer': req.headers.push(['Referer', val()]); break;
      case '-b': case '--cookie': req.headers.push(['Cookie', val()]); break;
      case '--url': req.url = val(); break;
      case '-G': case '--get': get = true; break;
      case '-I': case '--head': head = true; break;
      case '-k': case '--insecure': req.insecure = true; break;
      default:
        if (takesValue.has(a)) val();
        else if (!a.startsWith('-') && !req.url) req.url = a;
    }
  }
  if (!req.url) throw new Error('No URL found in the command.');
  if (!/^\w+:\/\//.test(req.url)) req.url = 'http://' + req.url;
  if (data.length) {
    if (get) req.url += (req.url.includes('?') ? '&' : '?') + data.join('&');
    else req.body = data.join('&');
  }
  req.method ||= head ? 'HEAD' : req.body !== undefined || req.form ? 'POST' : 'GET';
  if (req.body !== undefined && !req.headers.some(([k]) => /^content-type$/i.test(k)) && !req.form) req.headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
  return req;
}

const q = (s: string) => JSON.stringify(s);
const sq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
const isJson = (r: Req) => r.headers.some(([k, v]) => /^content-type$/i.test(k) && /json/i.test(v)) && r.body !== undefined && (() => { try { JSON.parse(r.body!); return true; } catch { return false; } })();
const authHeader = (r: Req): [string, string][] => (r.user ? [['Authorization', `Basic ${typeof btoa === 'function' ? btoa(r.user) : Buffer.from(r.user).toString('base64')}`]] : []);
const indentJson = (s: string, pad: string) => JSON.stringify(JSON.parse(s), null, 2).replace(/\n/g, '\n' + pad);

export const GEN: Record<string, (r: Req) => string> = {
  cURL: (r) => [`curl${r.method === 'GET' ? '' : ` -X ${r.method}`} ${sq(r.url)}`, ...r.headers.map(([k, v]) => `-H ${sq(`${k}: ${v}`)}`), ...(r.user ? [`-u ${sq(r.user)}`] : []),
    ...(r.form ?? []).map(([k, v]) => `-F ${sq(`${k}=${v}`)}`), ...(r.body !== undefined ? [`--data-raw ${sq(r.body)}`] : []), ...(r.insecure ? ['-k'] : [])].join(' \\\n  '),
  fetch: (r) => {
    const h = [...r.headers, ...authHeader(r)].filter(([k]) => !(r.form && /^content-type$/i.test(k)));
    const body = r.form ? 'form' : r.body === undefined ? '' : isJson(r) ? `JSON.stringify(${indentJson(r.body, '  ')})` : q(r.body);
    const pre = r.form ? `const form = new FormData();\n${r.form.map(([k, v]) => v.startsWith('@') ? `form.append(${q(k)}, fileInput.files[0]); // ${v.slice(1)}` : `form.append(${q(k)}, ${q(v)});`).join('\n')}\n\n` : '';
    const opts = [`  method: ${q(r.method)},`, h.length ? `  headers: {\n${h.map(([k, v]) => `    ${q(k)}: ${q(v)},`).join('\n')}\n  },` : '', body ? `  body: ${body},` : ''].filter(Boolean).join('\n');
    return `${pre}const res = await fetch(${q(r.url)}, {\n${opts}\n});\nif (!res.ok) throw new Error(\`HTTP \${res.status}\`);\nconst data = await res.${/json/i.test(h.find(([k]) => /^accept$/i.test(k))?.[1] ?? '') || isJson(r) ? 'json' : 'text'}();`;
  },
  axios: (r) => {
    const h = r.headers.filter(([k]) => !(r.form && /^content-type$/i.test(k)));
    const data = r.form ? 'form' : r.body === undefined ? '' : isJson(r) ? indentJson(r.body, '  ') : q(r.body);
    const pre = r.form ? `const form = new FormData();\n${r.form.map(([k, v]) => `form.append(${q(k)}, ${q(v)});`).join('\n')}\n\n` : '';
    const [u, p] = r.user ? [r.user.slice(0, r.user.indexOf(':') >>> 0), r.user.slice(r.user.indexOf(':') + 1)] : [];
    return `${pre}import axios from 'axios';\n\nconst { data } = await axios({\n  method: ${q(r.method.toLowerCase())},\n  url: ${q(r.url)},${h.length ? `\n  headers: {\n${h.map(([k, v]) => `    ${q(k)}: ${q(v)},`).join('\n')}\n  },` : ''}${data ? `\n  data: ${data},` : ''}${r.user ? `\n  auth: { username: ${q(u!)}, password: ${q(p!)} },` : ''}\n});`;
  },
  Python: (r) => {
    const h = r.headers.filter(([k]) => !(r.form && /^content-type$/i.test(k)) && !(isJson(r) && /^content-type$/i.test(k)));
    const args = [q(r.url), h.length ? `headers={\n${h.map(([k, v]) => `        ${q(k)}: ${q(v)},`).join('\n')}\n    }` : '',
      r.form ? `files={\n${r.form.map(([k, v]) => `        ${q(k)}: ${v.startsWith('@') ? `open(${q(v.slice(1))}, "rb")` : `(None, ${q(v)})`},`).join('\n')}\n    }` : '',
      r.body !== undefined ? (isJson(r) ? `json=${JSON.stringify(JSON.parse(r.body), null, 4).replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None').replace(/\n/g, '\n    ')}` : `data=${q(r.body)}`) : '',
      r.user ? `auth=(${r.user.split(':').slice(0, 1).map(q)}, ${q(r.user.slice(r.user.indexOf(':') + 1))})` : '', r.insecure ? 'verify=False' : '', 'timeout=30'].filter(Boolean);
    return `import requests\n\nres = requests.${['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(r.method) ? r.method.toLowerCase() : `request(${q(r.method)}, `}(\n    ${args.join(',\n    ')},\n)\nres.raise_for_status()\nprint(res.${isJson(r) || r.headers.some(([k, v]) => /^accept$/i.test(k) && /json/.test(v)) ? 'json()' : 'text'})`.replace('request("' + r.method + '", (', `request(${q(r.method)},`);
  },
  Go: (r) => `package main\n\nimport (\n\t"fmt"\n\t"io"\n\t"net/http"${r.body !== undefined ? '\n\t"strings"' : ''}\n)\n\nfunc main() {\n\t${r.body !== undefined ? `body := strings.NewReader(${'`' + r.body.replace(/`/g, '` + "`" + `') + '`'})\n\t` : ''}req, err := http.NewRequest(${q(r.method)}, ${q(r.url)}, ${r.body !== undefined ? 'body' : 'nil'})\n\tif err != nil {\n\t\tpanic(err)\n\t}\n${r.headers.map(([k, v]) => `\treq.Header.Set(${q(k)}, ${q(v)})\n`).join('')}${r.user ? `\treq.SetBasicAuth(${q(r.user.split(':')[0])}, ${q(r.user.slice(r.user.indexOf(':') + 1))})\n` : ''}\n\tres, err := http.DefaultClient.Do(req)\n\tif err != nil {\n\t\tpanic(err)\n\t}\n\tdefer res.Body.Close()\n\tout, _ := io.ReadAll(res.Body)\n\tfmt.Println(res.Status, string(out))\n}`,
  PHP: (r) => `<?php\n$ch = curl_init(${q(r.url)});\ncurl_setopt_array($ch, [\n    CURLOPT_RETURNTRANSFER => true,\n    CURLOPT_CUSTOMREQUEST => ${q(r.method)},${r.headers.length ? `\n    CURLOPT_HTTPHEADER => [\n${r.headers.map(([k, v]) => `        ${sq(`${k}: ${v}`)},`).join('\n')}\n    ],` : ''}${r.body !== undefined ? `\n    CURLOPT_POSTFIELDS => ${sq(r.body)},` : ''}${r.form ? `\n    CURLOPT_POSTFIELDS => [\n${r.form.map(([k, v]) => `        ${sq(k)} => ${v.startsWith('@') ? `new CURLFile(${sq(v.slice(1))})` : sq(v)},`).join('\n')}\n    ],` : ''}${r.user ? `\n    CURLOPT_USERPWD => ${sq(r.user)},` : ''}${r.insecure ? '\n    CURLOPT_SSL_VERIFYPEER => false,' : ''}\n]);\n$response = curl_exec($ch);\nif ($response === false) {\n    throw new Exception(curl_error($ch));\n}\ncurl_close($ch);\necho $response;`,
  HTTPie: (r) => {
    const parts = [`http${r.insecure ? ' --verify=no' : ''}${r.form ? ' --form' : ''}${r.user ? ` -a ${sq(r.user)}` : ''} ${r.method} ${sq(r.url)}`, ...r.headers.filter(([k]) => !/^content-type$/i.test(k) || !isJson(r)).map(([k, v]) => sq(`${k}:${v}`))];
    if (r.form) parts.push(...r.form.map(([k, v]) => sq(v.startsWith('@') ? `${k}@${v.slice(1)}` : `${k}=${v}`)));
    else if (r.body !== undefined) {
      if (isJson(r) && JSON.parse(r.body) && typeof JSON.parse(r.body) === 'object' && !Array.isArray(JSON.parse(r.body))) {
        parts.push(...Object.entries(JSON.parse(r.body) as Record<string, unknown>).map(([k, v]) => sq(typeof v === 'string' ? `${k}=${v}` : `${k}:=${JSON.stringify(v)}`)));
      } else return `printf %s ${sq(r.body)} | ${parts.join(' ')}`;
    }
    return parts.join(' \\\n  ');
  },
};
const LANGS = Object.keys(GEN);

function reqFromForm(o: Opts): Req {
  const [method, url, headers, body, token] = o.args;
  if (!url.trim()) throw new Error('Enter a URL.');
  const h = lines(headers).map((l) => l.trim()).filter(Boolean).map((l): [string, string] => { const k = l.indexOf(':'); if (k < 1) throw new Error(`Header "${l}" needs a colon: Name: value`); return [l.slice(0, k).trim(), l.slice(k + 1).trim()]; });
  if (token.trim()) h.push(['Authorization', /^(Bearer|Basic|Token)\s/i.test(token.trim()) ? token.trim() : `Bearer ${token.trim()}`]);
  const b = body.trim() ? body : undefined;
  if (b !== undefined && !h.some(([k]) => /^content-type$/i.test(k))) { try { JSON.parse(b); h.push(['Content-Type', 'application/json']); } catch { h.push(['Content-Type', 'text/plain']); } }
  return { method, url: /^\w+:\/\//.test(url.trim()) ? url.trim() : 'https://' + url.trim(), headers: h, body: b };
}
const requestBuilder = (first: string): Micro => ({
  noInput: true, modes: [first, ...LANGS.filter((l) => l !== first)],
  args: [['Method', 'POST', 'select:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS'], ['URL', 'https://api.example.com/v1/users'], ['Headers (one per line)', 'Accept: application/json', 'textarea'], ['Body', '{"name": "Ada", "role": "admin"}', 'textarea'], ['Bearer token', '']],
  run: (_, o) => GEN[o.mode](reqFromForm(o)), outLabel: 'Code',
});

// ---------- SemVer (npm range rules) ----------
type SV = { M: number; m: number; p: number; pre: (string | number)[] };
export function sv(s: string): SV {
  const m = s.trim().replace(/^[=v]+/, '').match(/^(\d+)\.(\d+)\.(\d+)(?:-([\da-z.-]+))?(?:\+[\da-z.-]+)?$/i);
  if (!m) throw new Error(`"${s.trim()}" is not a valid version (MAJOR.MINOR.PATCH).`);
  return { M: +m[1], m: +m[2], p: +m[3], pre: m[4] ? m[4].split('.').map((x) => (/^\d+$/.test(x) ? +x : x)) : [] };
}
export function cmp(a: SV, b: SV): number {
  for (const k of ['M', 'm', 'p'] as const) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  if (!a.pre.length || !b.pre.length) return a.pre.length ? -1 : b.pre.length ? 1 : 0;
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i], y = b.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    if (typeof x === 'number' && typeof y === 'number') return x < y ? -1 : 1;
    if (typeof x === 'number') return -1;
    if (typeof y === 'number') return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}
const fmtSv = (v: SV) => `${v.M}.${v.m}.${v.p}${v.pre.length ? '-' + v.pre.join('.') : ''}`;
type Cmp = [op: string, v: SV];
const X = /^[x*]$/i;
function partial(s: string): [number | null, number | null, number | null, (string | number)[]] {
  const m = s.replace(/^[=v]+/, '').match(/^(\d+|[x*])?(?:\.(\d+|[x*]))?(?:\.(\d+|[x*]))?(?:-([\da-z.-]+))?(?:\+[\da-z.-]+)?$/i);
  if (!m) throw new Error(`Cannot read "${s}" in the range.`);
  const n = (x?: string) => (x === undefined || X.test(x) ? null : +x);
  return [n(m[1]), n(m[2]), n(m[3]), m[4] ? m[4].split('.').map((x) => (/^\d+$/.test(x) ? +x : x)) : []];
}
const V = (M: number, m: number, p: number, pre: (string | number)[] = []): SV => ({ M, m, p, pre });
const Z: (string | number)[] = [0]; // "-0": the lowest pre-release, so upper bounds exclude the next version's pre-releases
function desugar(tok: string): Cmp[] {
  const op = tok.match(/^(\^|~>?|[<>]=?|=)?/)![0];
  const [M, m, p, pre] = partial(tok.slice(op.length) || '*');
  if (op === '^') {
    if (M === null) return [];
    const lo = V(M, m ?? 0, p ?? 0, pre);
    const hi = M > 0 || m === null ? V(M + 1, 0, 0, Z) : m > 0 || p === null ? V(0, m + 1, 0, Z) : V(0, 0, p + 1, Z);
    return [['>=', lo], ['<', hi]];
  }
  if (op === '~' || op === '~>') {
    if (M === null) return [];
    return [['>=', V(M, m ?? 0, p ?? 0, pre)], ['<', m === null ? V(M + 1, 0, 0, Z) : V(M, m + 1, 0, Z)]];
  }
  if (op === '' || op === '=') {
    if (M === null) return [];
    if (m === null) return [['>=', V(M, 0, 0)], ['<', V(M + 1, 0, 0, Z)]];
    if (p === null) return [['>=', V(M, m, 0)], ['<', V(M, m + 1, 0, Z)]];
    return [['=', V(M, m, p, pre)]];
  }
  if (M === null) return op === '<' || op === '>' ? [['<', V(0, 0, 0, Z)]] : [];
  if (op === '>') return m === null ? [['>=', V(M + 1, 0, 0)]] : p === null ? [['>=', V(M, m + 1, 0)]] : [['>', V(M, m, p, pre)]];
  if (op === '>=') return [['>=', V(M, m ?? 0, p ?? 0, pre)]];
  if (op === '<') return [['<', p === null ? V(M, m ?? 0, 0, Z) : V(M, m!, p, pre)]];
  return [['<', m === null ? V(M + 1, 0, 0, Z) : p === null ? V(M, m + 1, 0, Z) : V(M, m, p + 1, Z)]].map(([o, v]): Cmp => (p !== null && m !== null ? ['<=', V(M, m, p, pre)] : [o as string, v as SV]));
}
export function parseRange(range: string): Cmp[][] {
  return range.split('||').map((set) => {
    const s = set.trim().replace(/([<>=~^]+)\s+/g, '$1');
    const hy = s.match(/^(\S+)\s+-\s+(\S+)$/);
    if (hy) {
      const [M2, m2, p2] = partial(hy[2]);
      const hi: Cmp[] = M2 === null ? [] : m2 === null ? [['<', V(M2 + 1, 0, 0, Z)]] : p2 === null ? [['<', V(M2, m2 + 1, 0, Z)]] : [['<=', sv(hy[2])]];
      return [...desugar('>=' + hy[1]), ...hi];
    }
    return s ? s.split(/\s+/).flatMap(desugar) : [];
  });
}
export function satisfies(v: SV, range: string): boolean {
  return parseRange(range).some((set) => {
    if (!set.every(([op, c]) => { const r = cmp(v, c); return op === '<' ? r < 0 : op === '<=' ? r <= 0 : op === '>' ? r > 0 : op === '>=' ? r >= 0 : r === 0; })) return false;
    // a pre-release only matches when a comparator in the same set names the same major.minor.patch with a pre-release
    if (!v.pre.length) return true;
    return set.some(([, c]) => c.pre.length && c.pre !== Z && c.M === v.M && c.m === v.m && c.p === v.p);
  });
}
export function bump(v: SV, kind: string, id: string): SV {
  const preId = (n: number) => (id ? [id, n] : [n]);
  switch (kind) {
    case 'major': return V(v.m === 0 && v.p === 0 && v.pre.length ? v.M : v.M + 1, 0, 0);
    case 'minor': return V(v.M, v.p === 0 && v.pre.length ? v.m : v.m + 1, 0);
    case 'patch': return V(v.M, v.m, v.pre.length ? v.p : v.p + 1);
    case 'premajor': return V(v.M + 1, 0, 0, preId(0));
    case 'preminor': return V(v.M, v.m + 1, 0, preId(0));
    case 'prepatch': return V(v.M, v.m, v.p + 1, preId(0));
    default: { // prerelease
      if (!v.pre.length) return V(v.M, v.m, v.p + 1, preId(0));
      const last = v.pre[v.pre.length - 1];
      if (id && v.pre[0] !== id) return V(v.M, v.m, v.p, preId(0));
      return V(v.M, v.m, v.p, typeof last === 'number' ? [...v.pre.slice(0, -1), last + 1] : [...v.pre, 0]);
    }
  }
}

// ---------- SQL ----------
const DIALECTS = 'PostgreSQL|MySQL|SQLite|SQL Server|Oracle';
function rowsFrom(input: string): { cols: string[]; rows: unknown[][] } {
  const t = input.trim();
  if (/^[[{]/.test(t)) {
    const data = JSON.parse(t);
    const arr: Record<string, unknown>[] = Array.isArray(data) ? data : [data];
    if (!arr.every((r) => r && typeof r === 'object' && !Array.isArray(r))) throw new Error('Expected an array of objects.');
    const cols = [...new Set(arr.flatMap((r) => Object.keys(r)))];
    return { cols, rows: arr.map((r) => cols.map((c) => (c in r ? r[c] : null))) };
  }
  const [head, ...body] = parseCsv(t);
  if (!head || !body.length) throw new Error('Paste a JSON array of objects, or CSV with a header row.');
  const typed = (v: string): unknown => (v === '' || /^null$/i.test(v) ? null : /^-?\d+(\.\d+)?$/.test(v) && !/^-?0\d/.test(v) ? +v : /^(true|false)$/i.test(v) ? /^t/i.test(v) : v);
  return { cols: head, rows: body.map((r) => head.map((_, i) => typed(r[i] ?? ''))) };
}
export function sqlInsert(input: string, o: Opts): string {
  const [table, dialect, batchS, keyArg] = o.args;
  const { cols, rows } = rowsFrom(input);
  const qi = (x: string) => (dialect === 'MySQL' ? `\`${x.replace(/`/g, '``')}\`` : dialect === 'SQL Server' ? `[${x.replace(/]/g, ']]')}]` : `"${x.replace(/"/g, '""')}"`);
  const lit = (v: unknown): string => {
    if (v === null || v === undefined) return 'NULL';
    if (typeof v === 'boolean') return dialect === 'PostgreSQL' || dialect === 'MySQL' ? String(v).toUpperCase() : v ? '1' : '0';
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
    const s = typeof v === 'string' ? v : JSON.stringify(v);
    const body = s.replace(/'/g, "''");
    return dialect === 'MySQL' ? `'${body.replace(/\\/g, '\\\\')}'` : dialect === 'SQL Server' ? `N'${body}'` : `'${body}'`;
  };
  const t = table.split('.').map(qi).join('.'), colList = cols.map(qi).join(', ');
  const vals = (r: unknown[]) => `(${r.map(lit).join(', ')})`;
  if (o.mode === 'Upsert') {
    const key = keyArg.trim() || cols[0];
    if (!cols.includes(key)) throw new Error(`Key column "${key}" is not in the data. Columns: ${cols.join(', ')}`);
    const rest = cols.filter((c) => c !== key);
    if (dialect === 'PostgreSQL' || dialect === 'SQLite') return `INSERT INTO ${t} (${colList}) VALUES\n${rows.map((r) => '  ' + vals(r)).join(',\n')}\nON CONFLICT (${qi(key)}) DO ${rest.length ? `UPDATE SET\n${rest.map((c) => `  ${qi(c)} = EXCLUDED.${qi(c)}`).join(',\n')}` : 'NOTHING'};`;
    if (dialect === 'MySQL') return `INSERT INTO ${t} (${colList}) VALUES\n${rows.map((r) => '  ' + vals(r)).join(',\n')} AS new\nON DUPLICATE KEY UPDATE\n${(rest.length ? rest : [key]).map((c) => `  ${qi(c)} = new.${qi(c)}`).join(',\n')};`;
    const src = dialect === 'Oracle' ? rows.map((r) => `  SELECT ${r.map((v, i) => `${lit(v)} AS ${qi(cols[i])}`).join(', ')} FROM dual`).join('\n  UNION ALL\n') : `  VALUES\n${rows.map((r) => '    ' + vals(r)).join(',\n')}`;
    return `MERGE INTO ${t} t\nUSING (\n${src}\n) s${dialect === 'Oracle' ? '' : ` (${colList})`}\nON (t.${qi(key)} = s.${qi(key)})\n${rest.length ? `WHEN MATCHED THEN UPDATE SET ${rest.map((c) => `t.${qi(c)} = s.${qi(c)}`).join(', ')}\n` : ''}WHEN NOT MATCHED THEN INSERT (${colList}) VALUES (${cols.map((c) => `s.${qi(c)}`).join(', ')});`;
  }
  if (o.mode === 'One per row') return rows.map((r) => `INSERT INTO ${t} (${colList}) VALUES ${vals(r)};`).join('\n');
  const size = Math.max(1, parseInt(batchS, 10) || 500), out: string[] = [];
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size);
    out.push(dialect === 'Oracle'
      ? `INSERT ALL\n${chunk.map((r) => `  INTO ${t} (${colList}) VALUES ${vals(r)}`).join('\n')}\nSELECT 1 FROM dual;`
      : `INSERT INTO ${t} (${colList}) VALUES\n${chunk.map((r) => '  ' + vals(r)).join(',\n')};`);
  }
  return out.join('\n\n');
}

// ---------- JSON ----------
export function jsonTreeHtml(v: unknown): string {
  const node = (x: unknown, key: string, path: string): string => {
    const k = key ? `<span class="k">${esc(key)}</span>: ` : '';
    if (x && typeof x === 'object') {
      const arr = Array.isArray(x), entries = Object.entries(x);
      const kids = entries.map(([ck, cv]) => node(cv, arr ? `[${ck}]` : ck, arr ? `${path}[${ck}]` : /^[A-Za-z_$][\w$]*$/.test(ck) ? `${path}.${ck}` : `${path}[${JSON.stringify(ck)}]`)).join('');
      return `<details open title="${esc(path)}"><summary>${k}<span class="t">${arr ? `Array(${entries.length})` : `{${entries.length}}`}</span></summary>${kids}</details>`;
    }
    const cls = x === null ? 'n' : typeof x;
    return `<div class="leaf" title="${esc(path)}">${k}<span class="${cls}">${esc(JSON.stringify(x))}</span></div>`;
  };
  return `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px 18px;font:13px/1.7 ui-monospace,SFMono-Regular,Menlo,monospace;background:#0f1115;color:#d6d9df}details{padding-left:16px}details>summary{margin-left:-16px;cursor:pointer;list-style:none}details>summary::before{content:"▾ ";color:#6b7280}details:not([open])>summary::before{content:"▸ "}.leaf{padding-left:16px}.k{color:#93c5fd}.string{color:#86efac}.number{color:#fdba74}.boolean{color:#f9a8d4}.n{color:#a1a1aa}.t{color:#a1a1aa}[title]:hover>summary,.leaf:hover{background:#1b1f27}</style>${node(v, '', '$')}`;
}
export function inferSchema(v: unknown): Record<string, unknown> {
  const fmt = (s: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) ? 'date-time' : /^\d{4}-\d{2}-\d{2}$/.test(s) ? 'date' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? 'email' : /^https?:\/\//.test(s) ? 'uri' : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ? 'uuid' : undefined);
  const one = (x: unknown): Record<string, unknown> => {
    if (x === null) return { type: 'null' };
    if (Array.isArray(x)) return x.length ? { type: 'array', items: merge(x.map(one)) } : { type: 'array' };
    if (typeof x === 'object') {
      const e = Object.entries(x as object);
      return { type: 'object', properties: Object.fromEntries(e.map(([k, y]) => [k, one(y)])), required: e.map(([k]) => k) };
    }
    if (typeof x === 'number') return { type: Number.isInteger(x) ? 'integer' : 'number' };
    if (typeof x === 'string') { const f = fmt(x); return f ? { type: 'string', format: f } : { type: 'string' }; }
    return { type: typeof x };
  };
  const merge = (ss: Record<string, unknown>[]): Record<string, unknown> => {
    const types = [...new Set(ss.map((s) => s.type as string))];
    if (types.length === 2 && types.includes('integer') && types.includes('number')) return { type: 'number' };
    if (types.length > 1) return { anyOf: types.map((t) => merge(ss.filter((s) => s.type === t))) };
    const t = types[0];
    if (t === 'object') {
      const keys = [...new Set(ss.flatMap((s) => Object.keys(s.properties as object)))];
      return { type: 'object', properties: Object.fromEntries(keys.map((k) => [k, merge(ss.filter((s) => k in (s.properties as object)).map((s) => (s.properties as Record<string, Record<string, unknown>>)[k]))])), required: keys.filter((k) => ss.every((s) => (s.required as string[]).includes(k))) };
    }
    if (t === 'array') { const items = ss.filter((s) => s.items).map((s) => s.items as Record<string, unknown>); return items.length ? { type: 'array', items: merge(items) } : { type: 'array' }; }
    if (t === 'string') { const f = [...new Set(ss.map((s) => s.format))]; return f.length === 1 && f[0] ? { type: 'string', format: f[0] } : { type: 'string' }; }
    return { type: t };
  };
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', ...one(v) };
}
const ptr = (p: (string | number)[]) => p.map((x) => '/' + String(x).replace(/~/g, '~0').replace(/\//g, '~1')).join('');
const dot = (p: (string | number)[]) => '$' + p.map((x) => (typeof x === 'number' ? `[${x}]` : /^[A-Za-z_$][\w$]*$/.test(x) ? '.' + x : `[${JSON.stringify(x)}]`)).join('');
export function jsonDiff(a: unknown, b: unknown, patch: boolean): string {
  const ops: { op: string; path: (string | number)[]; value?: unknown; old?: unknown }[] = [];
  const walk = (x: unknown, y: unknown, p: (string | number)[]) => {
    if (JSON.stringify(x) === JSON.stringify(y) && typeof x !== 'object') return;
    const ox = x && typeof x === 'object', oy = y && typeof y === 'object';
    if (ox && oy && Array.isArray(x) === Array.isArray(y)) {
      if (Array.isArray(x) && Array.isArray(y)) {
        for (let i = 0; i < Math.min(x.length, y.length); i++) walk(x[i], y[i], [...p, i]);
        for (let i = x.length; i < y.length; i++) ops.push({ op: 'add', path: [...p, i], value: y[i] });
        for (let i = x.length - 1; i >= y.length; i--) ops.push({ op: 'remove', path: [...p, i], old: x[i] });
      } else {
        const X = x as Record<string, unknown>, Y = y as Record<string, unknown>;
        for (const k of Object.keys(X)) if (!(k in Y)) ops.push({ op: 'remove', path: [...p, k], old: X[k] });
        for (const k of Object.keys(Y)) if (!(k in X)) ops.push({ op: 'add', path: [...p, k], value: Y[k] }); else walk(X[k], Y[k], [...p, k]);
      }
    } else if (JSON.stringify(x) !== JSON.stringify(y)) ops.push({ op: 'replace', path: p, value: y, old: x });
  };
  walk(a, b, []);
  if (patch) return JSON.stringify(ops.map(({ op, path, value }) => (op === 'remove' ? { op, path: ptr(path) } : { op, path: ptr(path), value })), null, 2);
  if (!ops.length) return '✓ No differences (key order ignored).';
  const s = (v: unknown) => JSON.stringify(v);
  const c = { add: 0, remove: 0, replace: 0 } as Record<string, number>;
  ops.forEach((x) => c[x.op]++);
  return `${c.add} added · ${c.remove} removed · ${c.replace} changed\n\n` + ops.map((x) => (x.op === 'add' ? `+ ${dot(x.path)}: ${s(x.value)}` : x.op === 'remove' ? `- ${dot(x.path)}: ${s(x.old)}` : `~ ${dot(x.path)}: ${s(x.old)} → ${s(x.value)}`)).join('\n');
}

// ---------- User-Agent ----------
export function parseUA(ua: string): string {
  const has = (re: RegExp) => re.exec(ua);
  const bots = has(/(googlebot|bingbot|duckduckbot|baiduspider|yandex(?:bot)?|slurp|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|gptbot|claudebot|applebot|petalbot|ahrefsbot|semrushbot|curl|wget|python-requests|go-http-client|postmanruntime|axios|node-fetch|okhttp)[/ ]?([\d.]*)/i);
  let browser = 'Unknown', engine = 'Unknown', os = 'Unknown', device = 'Desktop';
  const b = has(/Edg(?:e|A|iOS)?\/([\d.]+)/) ? ['Edge', RegExp.$1] : has(/(?:OPR|Opera)\/([\d.]+)/) ? ['Opera', RegExp.$1] : has(/SamsungBrowser\/([\d.]+)/) ? ['Samsung Internet', RegExp.$1]
    : has(/(?:Firefox|FxiOS)\/([\d.]+)/) ? ['Firefox', RegExp.$1] : has(/(?:CriOS|Chrome)\/([\d.]+)/) && !has(/Chromium/) ? ['Chrome', RegExp.$1] : has(/Chromium\/([\d.]+)/) ? ['Chromium', RegExp.$1]
    : has(/Version\/([\d.]+).*Safari/) ? ['Safari', RegExp.$1] : has(/(?:MSIE |rv:)([\d.]+).*Trident|Trident.*rv:([\d.]+)/) ? ['Internet Explorer', RegExp.$1 || RegExp.$2] : null;
  if (b) browser = `${b[0]} ${b[1].split('.').slice(0, 2).join('.')}`;
  engine = /Gecko\/\d/.test(ua) && /Firefox/.test(ua) ? 'Gecko' : /iPhone|iPad|iPod/.test(ua) ? 'WebKit (all iOS browsers use WebKit)' : /Chrome|Chromium|Edg|OPR|SamsungBrowser/.test(ua) ? 'Blink' : /AppleWebKit/.test(ua) ? 'WebKit' : /Trident/.test(ua) ? 'Trident' : engine;
  const win: Record<string, string> = { '10.0': '10 or 11', '6.3': '8.1', '6.2': '8', '6.1': '7', '6.0': 'Vista', '5.1': 'XP' };
  if (has(/Windows NT ([\d.]+)/)) os = `Windows ${win[RegExp.$1] ?? 'NT ' + RegExp.$1}`;
  else if (has(/iPad|Macintosh.*Mobile\//)) { os = `iPadOS ${(has(/OS (\d+[_\d]*)/)?.[1] ?? '').replace(/_/g, '.')}`.trim(); device = 'Tablet'; }
  else if (has(/(iPhone|iPod).*OS (\d+[_\d]*)/)) { os = `iOS ${RegExp.$2.replace(/_/g, '.')}`; device = 'Mobile'; }
  else if (has(/Mac OS X (\d+[_.\d]*)/)) os = `macOS ${RegExp.$1.replace(/_/g, '.')}${RegExp.$1.startsWith('10_15') ? ' (Safari and Chrome freeze this at 10.15)' : ''}`;
  else if (has(/Android ([\d.]+)/)) { os = `Android ${RegExp.$1}`; device = /Mobile/.test(ua) ? 'Mobile' : 'Tablet'; }
  else if (has(/CrOS/)) os = 'ChromeOS';
  else if (has(/Linux/)) os = 'Linux';
  if (bots) { device = 'Bot or script'; if (browser === 'Unknown') browser = `${bots[1]} ${bots[2]}`.trim(); }
  const model = has(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)?.[1];
  return [['Browser', browser], ['Engine', engine], ['OS', os], ['Device', device + (model && !/^K$|wv/.test(model) ? ` (${model})` : '')], ['Bot', bots ? `yes: ${bots[1]}` : 'no']].map(([k, v]) => `  ${k.padEnd(9)}${v}`).join('\n');
}

// ---------- browser / time ----------
function browserInfo(): string {
  if (typeof window === 'undefined') return 'Open this page in a browser to see its details.';
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean }; userAgentData?: { brands?: { brand: string; version: string }[]; platform?: string; mobile?: boolean } };
  const yes = (b: unknown) => (b ? 'yes' : 'no');
  const gl = (() => { try { const c = document.createElement('canvas').getContext('webgl'); const d = c?.getExtension('WEBGL_debug_renderer_info'); return d ? String(c!.getParameter(d.UNMASKED_RENDERER_WEBGL)) : c ? 'available' : 'not available'; } catch { return 'not available'; } })();
  const mq = (q: string) => matchMedia(q).matches;
  const rows: [string, unknown][] = [
    ['Screen', `${screen.width} × ${screen.height} (available ${screen.availWidth} × ${screen.availHeight}), ${screen.colorDepth}-bit`],
    ['Viewport', `${innerWidth} × ${innerHeight}`], ['Pixel ratio', devicePixelRatio], ['Orientation', screen.orientation?.type ?? '–'],
    ['Color scheme', mq('(prefers-color-scheme: dark)') ? 'dark' : 'light'], ['Reduced motion', yes(mq('(prefers-reduced-motion: reduce)'))], ['Wide gamut (P3)', yes(mq('(color-gamut: p3)'))], ['HDR', yes(mq('(dynamic-range: high)'))],
    ['Pointer', mq('(pointer: coarse)') ? 'coarse (touch)' : 'fine (mouse)'], ['Touch points', n.maxTouchPoints],
    ['Language', `${n.language} (${n.languages?.join(', ')})`], ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone], ['Local time', new Date().toString()],
    ['CPU threads', n.hardwareConcurrency ?? '–'], ['Memory (approx.)', n.deviceMemory ? `${n.deviceMemory} GB` : 'not exposed'], ['GPU', gl],
    ['Network', n.connection ? `${n.connection.effectiveType ?? ''} ~${n.connection.downlink ?? '?'} Mb/s, ${n.connection.rtt ?? '?'} ms RTT${n.connection.saveData ? ', data saver' : ''}` : 'not exposed'],
    ['Online', yes(n.onLine)], ['Cookies', yes(n.cookieEnabled)], ['Do Not Track', (n as Navigator & { doNotTrack?: string }).doNotTrack ?? 'unset'],
    ['Client hints', n.userAgentData ? `${n.userAgentData.brands?.map((b) => `${b.brand} ${b.version}`).join(', ')} · ${n.userAgentData.platform}${n.userAgentData.mobile ? ' · mobile' : ''}` : 'not supported'],
    ['User agent', n.userAgent],
  ];
  const feats: [string, boolean][] = [['WebAssembly', typeof WebAssembly === 'object'], ['WebGPU', 'gpu' in n], ['WebGL 2', !!document.createElement('canvas').getContext('webgl2')], ['Service Worker', 'serviceWorker' in n],
    ['IndexedDB', 'indexedDB' in window], ['Web Crypto', !!crypto?.subtle], ['WebAuthn / passkeys', 'PublicKeyCredential' in window], ['Clipboard', !!n.clipboard], ['Web Share', 'share' in n],
    ['Notifications', 'Notification' in window], ['Geolocation', 'geolocation' in n], ['Web Bluetooth', 'bluetooth' in n], ['WebUSB', 'usb' in n], ['WebHID', 'hid' in n], ['Web Serial', 'serial' in n],
    ['File System Access', 'showOpenFilePicker' in window], ['View Transitions', 'startViewTransition' in document], ['Popover API', 'popover' in HTMLElement.prototype], ['BarcodeDetector', 'BarcodeDetector' in window],
    ['WebCodecs', 'VideoEncoder' in window], ['Media Recorder', 'MediaRecorder' in window], ['Screen capture', !!n.mediaDevices?.getDisplayMedia], ['Speech synthesis', 'speechSynthesis' in window], ['Vibration', 'vibrate' in n]];
  return rows.map(([k, v]) => `${k.padEnd(18)}${v}`).join('\n') + '\n\nFeatures\n' + feats.map(([k, v]) => `  ${v ? '✓' : '✗'} ${k}`).join('\n');
}
function zonesFor(q: string): string[] {
  const all: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const t = q.trim();
  if (!t) return [];
  if (all.includes(t) || /^(UTC|GMT)$/i.test(t)) return [t.toUpperCase() === 'GMT' ? 'UTC' : t];
  const k = t.toLowerCase().replace(/\s+/g, '_');
  return all.filter((z) => z.toLowerCase().split('/').pop() === k).slice(0, 1).concat(all.filter((z) => z.toLowerCase().includes(k)).slice(0, 1)).slice(0, 1);
}
function worldClock(list: string, now = Date.now()): string {
  const rows = lines(list).filter((l) => l.trim()).map((l) => {
    const z = zonesFor(l)[0];
    if (!z) return `${l.trim().padEnd(22)}✗ unknown time zone or city`;
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: z, ...o }).format(now);
    const off = f({ timeZoneName: 'shortOffset' }).split(' ').pop();
    const h = +new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: 'numeric', hourCycle: 'h23' }).format(now);
    return `${(l.trim().includes('/') ? z.split('/').pop()!.replace(/_/g, ' ') : l.trim()).padEnd(22)}${f({ hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })}  ${f({ weekday: 'short', day: 'numeric', month: 'short' }).padEnd(12)} ${off?.padEnd(10)} ${h >= 9 && h < 18 ? '● working hours' : h >= 22 || h < 6 ? '○ night' : ''}`;
  });
  return rows.join('\n');
}

// ---------- playgrounds ----------
const CONSOLE = `<style>#__c{position:fixed;left:0;right:0;bottom:0;max-height:45%;overflow:auto;margin:0;padding:8px 12px;background:#0f1115;color:#d6d9df;font:12px/1.6 ui-monospace,Menlo,monospace;border-top:1px solid #2a2f3a}#__c:empty{display:none}#__c .e{color:#fca5a5}#__c .w{color:#fcd34d}</style><pre id="__c"></pre><script>(()=>{const o=document.getElementById('__c');const f=v=>{try{return typeof v==='string'?v:JSON.stringify(v,(k,x)=>typeof x==='bigint'?x+'n':x,2)??String(v)}catch{return String(v)}};for(const [m,c] of [['log',''],['info',''],['warn','w'],['error','e'],['debug','']]){const old=console[m];console[m]=(...a)=>{const d=document.createElement('div');d.className=c;d.textContent=a.map(f).join(' ');o.append(d);old.apply(console,a)}}addEventListener('error',e=>console.error(e.message+(e.lineno?' (line '+e.lineno+')':'')));addEventListener('unhandledrejection',e=>console.error('Unhandled rejection: '+(e.reason?.message??e.reason)))})()</script>`;
const CSS_DEMO = `<header><h1>Heading one</h1><p class="lead">A short lead paragraph with <a href="#">a link</a> and <code>inline code</code>.</p></header><main><section class="card"><h2>Card title</h2><p>Body text in a card. Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p><button class="btn">Primary</button> <button class="btn secondary">Secondary</button></section><ul><li>First item</li><li>Second item</li><li>Third item</li></ul><form><label>Email <input type="email" placeholder="you@example.com"></label><label><input type="checkbox"> Remember me</label></form><blockquote>A quotation, to test blockquote styles.</blockquote><table><tr><th>Name</th><th>Score</th></tr><tr><td>Ada</td><td>91</td></tr><tr><td>Grace</td><td>88</td></tr></table></main>`;

// ---------- code to image ----------
const THEMES: Record<string, [bg: string, fg: string, kw: string, str: string, num: string, com: string, fn: string, title: string]> = {
  Midnight: ['#0f1115', '#d6d9df', '#c792ea', '#c3e88d', '#f78c6c', '#676e95', '#82aaff', '#ffcb6b'],
  Daylight: ['#ffffff', '#24292f', '#cf222e', '#0a3069', '#0550ae', '#6e7781', '#8250df', '#953800'],
  Dracula: ['#282a36', '#f8f8f2', '#ff79c6', '#f1fa8c', '#bd93f9', '#6272a4', '#50fa7b', '#8be9fd'],
  Solarized: ['#002b36', '#93a1a1', '#859900', '#2aa198', '#d33682', '#586e75', '#268bd2', '#b58900'],
};
const BACKDROPS: Record<string, string> = { Sunset: 'linear-gradient(135deg,#f97316,#db2777)', Ocean: 'linear-gradient(135deg,#0ea5e9,#6366f1)', Mint: 'linear-gradient(135deg,#34d399,#0ea5e9)', Mono: '#e4e4e7', None: 'transparent' };
async function codeImage(code: string, o: Opts): Promise<string> {
  const [lang, theme, pad, back, title] = o.args;
  const hljs = (await import('highlight.js/lib/common')).default;
  const h = lang === 'auto' ? hljs.highlightAuto(code) : hljs.highlight(code, { language: lang, ignoreIllegals: true });
  const [bg, fg, kw, str, num, com, fn, ti] = THEMES[theme] ?? THEMES.Midnight;
  const ls = code.replace(/\t/g, '  ').split('\n');
  const cw = 8.43, lh = 21, p = +pad || 48;
  const w = Math.ceil(Math.max(32, ...ls.map((l) => l.length)) * cw + 48 + p * 2), hgt = ls.length * lh + 76 + p * 2;
  const css = `.w{box-sizing:border-box;width:${w}px;height:${hgt}px;padding:${p}px;background:${BACKDROPS[back] ?? 'transparent'};font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.f{background:${bg};color:${fg};border-radius:12px;box-shadow:0 20px 50px rgba(0,0,0,.35);overflow:hidden}.bar{height:40px;display:flex;align-items:center;gap:8px;padding:0 16px;position:relative}.bar i{width:12px;height:12px;border-radius:50%;display:block}.bar b{position:absolute;left:0;right:0;text-align:center;font:600 12px system-ui,sans-serif;opacity:.6}pre{margin:0;padding:4px 24px 28px;font-size:14px;line-height:${lh}px;white-space:pre}.hljs-keyword,.hljs-built_in,.hljs-selector-tag,.hljs-literal,.hljs-meta .hljs-keyword{color:${kw}}.hljs-string,.hljs-attr,.hljs-template-tag,.hljs-addition{color:${str}}.hljs-number,.hljs-symbol,.hljs-bullet{color:${num}}.hljs-comment,.hljs-quote{color:${com};font-style:italic}.hljs-title,.hljs-function,.hljs-section,.hljs-name{color:${fn}}.hljs-type,.hljs-class,.hljs-attribute,.hljs-variable,.hljs-property,.hljs-params{color:${ti}}.hljs-deletion{color:#f87171}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="w"><style>${css}</style><div class="f"><div class="bar"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i>${title ? `<b>${esc(title)}</b>` : ''}</div><pre>${h.value.replace(/&#x27;/g, "'")}</pre></div></div></foreignObject></svg>`;
}

// ---------- QR ----------
async function qrSvg(text: string, o: Opts): Promise<string> {
  const QR = (await import('qrcode')).default;
  const [ecl, margin, dark, light] = o.args;
  return QR.toString(text, { type: 'svg', errorCorrectionLevel: (ecl as 'L' | 'M' | 'Q' | 'H') || 'M', margin: +margin || 2, color: { dark: dark || '#000000', light: light || '#ffffff' } });
}
const qrArgs: [string, string, 'select:L|M|Q|H' | 'number' | 'color'][] = [['Error correction', 'M', 'select:L|M|Q|H'], ['Margin', '2', 'number'], ['Dark', '#000000', 'color'], ['Light', '#ffffff', 'color']];
const qrTool = (build: (o: Opts) => string, fields: [string, string, ('text' | 'check' | `select:${string}`)?][]): Micro => ({
  noInput: true, args: [...fields, ...qrArgs], png: 1024, download: ['qr-code.svg', 'image/svg+xml'], outLabel: 'SVG', preview: (out) => svgPage(out),
  run: (_, o) => { const payload = build(o); return payload ? qrSvg(payload, { ...o, args: o.args.slice(fields.length) }) : ''; },
});
const wifiEsc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
const vEsc = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

// ---------- ULID, JSON to types, docker run to compose, Markdown table ----------
const CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** A ULID: 48-bit millisecond time, then 80 random bits, in Crockford base32. */
export function ulid(ms = Date.now()): string {
  let t = '', n = ms;
  for (let i = 0; i < 10; i++) { t = CROCK[n % 32] + t; n = Math.floor(n / 32); }
  return t + Array.from(randBytes(16), (b) => CROCK[b % 32]).join('');
}

const errText = (e: unknown) => `Error: ${e instanceof Error ? e.message : String(e)}`;

type IniVal = string | number | boolean;
type IniObj = { [k: string]: IniVal | IniObj };
// a value: quoted strings keep ; and # verbatim; bare ones lose a trailing " ; comment" and become numbers/booleans
const iniValue = (raw: string): IniVal => {
  const q = raw.match(/^(["'])(.*)\1\s*([;#].*)?$/);
  if (q) return q[1] === '"' ? q[2].replace(/\\(["\\n])/g, (_, c) => (c === 'n' ? '\n' : c)) : q[2];
  const v = raw.replace(/\s+[;#].*$/, '').trim();
  return /^(true|false)$/i.test(v) ? v.toLowerCase() === 'true' : /^-?(0|[1-9]\d*)(\.\d+)?$/.test(v) && v.length < 16 ? Number(v) : v;
};
/** INI, .cfg/.conf and .env text to an object: [section] lines open a nested object; `export` before a key is dropped. */
export function iniToObj(s: string): IniObj {
  const out: IniObj = {};
  let cur = out;
  s.split(/\r?\n/).forEach((raw, i) => {
    const l = raw.trim();
    if (!l || l[0] === ';' || l[0] === '#') return;
    const sec = l.match(/^\[([^\]]+)\]$/);
    if (sec) { const k = sec[1].trim(); cur = (typeof out[k] === 'object' ? out[k] : (out[k] = {})) as IniObj; return; }
    const m = l.replace(/^export\s+/, '').match(/^([^=:]+?)\s*[=:]\s*(.*)$/);
    if (!m) throw new Error(`Line ${i + 1}: expected key = value, a [section] or a comment, found "${l.slice(0, 40)}"`);
    cur[m[1]] = iniValue(m[2]);
  });
  return out;
}
/** An object back to INI: top-level values first, then each nested object as a [section] (deeper ones as [a.b]). */
export function objToIni(v: unknown): string {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Expected a JSON object: its keys become INI keys and nested objects become [sections].');
  const val = (x: unknown) => (typeof x === 'string' && (/^\s|\s$|[;#"=]/.test(x) || x === '') ? JSON.stringify(x) : typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x));
  const out: string[] = [];
  const walk = (o: Record<string, unknown>, path: string) => {
    const leaves = Object.entries(o).filter(([, x]) => !x || typeof x !== 'object' || Array.isArray(x));
    if (path && leaves.length) out.push(`${out.length ? '\n' : ''}[${path}]`);
    for (const [k, x] of leaves) out.push(`${k} = ${val(x)}`);
    for (const [k, x] of Object.entries(o)) if (x && typeof x === 'object' && !Array.isArray(x)) walk(x as Record<string, unknown>, path ? `${path}.${k}` : k);
  };
  walk(v as Record<string, unknown>, '');
  return out.join('\n');
}
/** JSON Lines / NDJSON: one JSON value per non-blank line. A bad line is reported by its number. */
export function jsonlToArray(s: string): unknown[] {
  return s.split(/\r?\n/).flatMap((l, i) => {
    if (!l.trim()) return [];
    try { return [JSON.parse(l)]; } catch (e) { throw new Error(`Line ${i + 1} is not valid JSON: ${(e as Error).message}`); }
  });
}
export function arrayToJsonl(v: unknown): string {
  if (!Array.isArray(v)) throw new Error('Expected a JSON array: each item becomes one line.');
  return v.map((x) => JSON.stringify(x)).join('\n');
}

type JT = { k: 'int' | 'float' | 'str' | 'bool' | 'any' | 'null' } | { k: 'arr'; of: JT } | { k: 'obj'; f: Map<string, JT> };
const mergeT = (a: JT, b: JT): JT => {
  if (a.k === 'null') return b; // null says nothing about the type, so the other shape wins
  if (b.k === 'null') return a;
  if (a.k === 'obj' && b.k === 'obj') { const f = new Map(a.f); for (const [k, v] of b.f) f.set(k, f.has(k) ? mergeT(f.get(k)!, v) : v); return { k: 'obj', f }; }
  if (a.k === 'arr' && b.k === 'arr') return { k: 'arr', of: mergeT(a.of, b.of) };
  if (a.k === b.k && a.k !== 'obj' && a.k !== 'arr') return a;
  if ((a.k === 'int' && b.k === 'float') || (a.k === 'float' && b.k === 'int')) return { k: 'float' };
  return { k: 'any' };
};
const inferT = (v: unknown): JT => {
  if (typeof v === 'number') return { k: Number.isInteger(v) ? 'int' : 'float' };
  if (typeof v === 'string') return { k: 'str' };
  if (typeof v === 'boolean') return { k: 'bool' };
  if (Array.isArray(v)) return { k: 'arr', of: v.length ? v.map(inferT).reduce(mergeT) : { k: 'any' } };
  if (v && typeof v === 'object') return { k: 'obj', f: new Map(Object.entries(v).map(([k, x]) => [k, inferT(x)])) };
  return { k: 'null' };
};
const pascal = (s: string) => {
  const p = s.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'Field';
  return /^\d/.test(p) ? `N${p}` : p;
};
const KEYWORDS: Partial<Record<TypeLang, Set<string>>> = {
  python: new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' ')),
  java: new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null var record yield _'.split(' ')),
};
const ident = (s: string, lang?: TypeLang) => { let r = s.replace(/\W+/g, '_') || 'field'; if (/^\d/.test(r)) r = `_${r}`; return KEYWORDS[lang!]?.has(r) ? `${r}_` : r; };

export type TypeLang = 'go' | 'java' | 'python' | 'csharp';
const PRIM: Record<TypeLang, Record<string, string>> = {
  go: { int: 'int', float: 'float64', str: 'string', bool: 'bool', any: 'interface{}' },
  java: { int: 'int', float: 'double', str: 'String', bool: 'boolean', any: 'Object' },
  python: { int: 'int', float: 'float', str: 'str', bool: 'bool', any: 'Any' },
  csharp: { int: 'int', float: 'double', str: 'string', bool: 'bool', any: 'object' },
};
const BOXED: Record<string, string> = { int: 'Integer', double: 'Double', boolean: 'Boolean' };

/** Go structs, Java classes, Python dataclasses or C# classes for a JSON sample. Bad JSON gives an "Error:" string. */
export function jsonToTypes(json: string, lang: TypeLang, root = 'Root'): string {
  let t: JT;
  try { t = inferT(JSON.parse(json)); } catch (e) { return errText(e); }
  while (t.k === 'arr') t = t.of; // a top-level array: describe its items
  if (t.k !== 'obj') return 'Error: The top level must be an object, or an array of objects.';
  const out: string[] = [], used = new Set<string>();
  const take = (k: string) => { const n = pascal(k); let r = n, c = 1; while (used.has(r)) r = n + ++c; used.add(r); return r; };
  const typeOf = (x: JT, key: string): string => {
    if (x.k === 'obj') { const n = take(key); build(n, x); return n; }
    if (x.k !== 'arr') return PRIM[lang][x.k === 'null' ? 'any' : x.k];
    const inner = typeOf(x.of, key);
    return lang === 'go' ? `[]${inner}` : lang === 'python' ? `list[${inner}]` : `List<${lang === 'java' ? BOXED[inner] ?? inner : inner}>`;
  };
  const build = (name: string, o: Extract<JT, { k: 'obj' }>) => {
    const f = [...o.f].map(([k, v]) => [k, typeOf(v, k)] as const);
    const seen = new Set<string>(), uniq = (id: string) => { let r = id, c = 1; while (seen.has(r)) r = id + ++c; seen.add(r); return r; };
    const ids = f.map(([k]) => uniq(lang === 'go' || lang === 'csharp' ? pascal(k) : ident(k, lang)));
    out.push(lang === 'go' ? `type ${name} struct {\n${f.map(([k, ty], i) => `\t${ids[i]} ${ty} \`json:"${k}"\``).join('\n')}\n}`
      : lang === 'java' ? `class ${name} {\n${f.map(([, ty], i) => `    public ${ty} ${ids[i]};`).join('\n')}\n}`
      : lang === 'python' ? `@dataclass\nclass ${name}:\n${f.map(([, ty], i) => `    ${ids[i]}: ${ty}`).join('\n') || '    pass'}`
      : `public class ${name}\n{\n${f.map(([, ty], i) => `    public ${ty} ${ids[i]} { get; set; }`).join('\n')}\n}`);
  };
  build(take(root), t);
  const body = out.join('\n\n'), head: string[] = [];
  if (lang === 'java' && body.includes('List<')) head.push('import java.util.List;');
  if (lang === 'csharp' && body.includes('List<')) head.push('using System.Collections.Generic;');
  if (lang === 'python') { head.push('from dataclasses import dataclass'); if (/\bAny\b/.test(body)) head.push('from typing import Any'); }
  return (head.length ? `${head.join('\n')}\n\n` : '') + body;
}

const DOCKER_VALUE_FLAGS = new Set(['a', 'add-host', 'annotation', 'attach', 'blkio-weight', 'blkio-weight-device', 'c', 'cap-add', 'cap-drop', 'cgroup-parent', 'cgroupns', 'cidfile', 'cpu-count', 'cpu-percent', 'cpu-period', 'cpu-quota', 'cpu-rt-period', 'cpu-rt-runtime', 'cpu-shares', 'cpus', 'cpuset-cpus', 'cpuset-mems', 'detach-keys', 'device', 'device-cgroup-rule', 'device-read-bps', 'device-read-iops', 'device-write-bps', 'device-write-iops', 'dns', 'dns-opt', 'dns-option', 'dns-search', 'domainname', 'e', 'entrypoint', 'env', 'env-file', 'expose', 'gpus', 'group-add', 'h', 'health-cmd', 'health-interval', 'health-retries', 'health-start-period', 'health-timeout', 'hostname', 'io-maxbandwidth', 'io-maxiops', 'ip', 'ip6', 'ipc', 'isolation', 'kernel-memory', 'l', 'label', 'label-file', 'link', 'link-local-ip', 'log-driver', 'log-opt', 'm', 'mac-address', 'memory', 'memory-reservation', 'memory-swap', 'memory-swappiness', 'mount', 'name', 'net', 'net-alias', 'network', 'network-alias', 'oom-score-adj', 'p', 'pid', 'pids-limit', 'platform', 'publish', 'pull', 'restart', 'restart-policy', 'runtime', 'security-opt', 'shm-size', 'stop-signal', 'stop-timeout', 'storage-opt', 'sysctl', 'tmpfs', 'u', 'ulimit', 'use-api-socket', 'user', 'userns', 'uts', 'v', 'volume', 'volumes-from', 'w', 'workdir']);
// flags that never take a value; any other unknown --flag takes the next word unless that word is the image
const DOCKER_BOOL_FLAGS = new Set(['rm', 'privileged', 'init', 'read-only', 'detach', 'd', 'interactive', 'i', 'tty', 't', 'publish-all', 'P', 'sig-proxy', 'no-healthcheck', 'oom-kill-disable', 'quiet', 'q', 'disable-content-trust', 'help']);
// quoted when YAML would read it as a boolean, null or number (restart: no is false)
const yq = (s: string) => (/^[\w./:@%+=,-]+$/.test(s) && !/^(y|n|yes|no|true|false|on|off|null|~|[-+.\d][\d_.eE+-]*|0x[\da-f]+)$/i.test(s) ? s : JSON.stringify(s));

/** Turns one `docker run …` command into a docker-compose.yml service. Options with no compose field are listed as comments. */
export function dockerRunToCompose(cmd: string): string {
  try {
    const w = shellWords(cmd.trim());
    if (w[0] === 'sudo') w.shift();
    if (w[0] !== 'docker') throw new Error('Start with "docker run".');
    w.shift();
    if ((w[0] as string) === 'container') w.shift();
    if (w.shift() !== 'run') throw new Error('Start with "docker run".');
    const o: Record<string, string[]> = {}, skipped: string[] = [], flag = (k: string, v: string) => (o[k] ??= []).push(v);
    let image = '', rest: string[] = [];
    for (let i = 0; i < w.length; i++) {
      const a = w[i];
      if (!a.startsWith('-') || a === '-') { image = a; rest = w.slice(i + 1); break; }
      let name = a.replace(/^--?/, ''), val: string | undefined;
      const eq = name.indexOf('=');
      if (a.startsWith('--') && eq > 0) { val = name.slice(eq + 1); name = name.slice(0, eq); }
      if (!a.startsWith('--') && name.length > 1) { // -dit, or -p8080:80
        const lead = /^[dit]*/.exec(name)![0]; // -dp X is -d -p X
        for (const c of lead) flag(c, '');
        name = name.slice(lead.length);
        if (!name) continue;
        if (name.length > 1) { val = name.slice(1); name = name[0]; }
      }
      if (DOCKER_VALUE_FLAGS.has(name)) { val ??= w[++i]; if (val === undefined) throw new Error(`--${name} needs a value.`); flag(name, val); }
      else if (val === undefined && !DOCKER_BOOL_FLAGS.has(name) && a.startsWith('--') && i + 2 < w.length && !w[i + 1].startsWith('-')) flag(name, w[++i]);
      else flag(name, val ?? '');
    }
    if (!image) throw new Error('No image found. Put the image name after the options.');
    const get = (...k: string[]) => k.flatMap((x) => o[x] ?? []);
    const svc = (get('name')[0] ?? image.split('/').pop()!.split(/[:@]/)[0]) || 'app';
    const L = [`services:`, `  ${yq(svc)}:`, `    image: ${yq(image)}`];
    const list = (key: string, items: string[], q = (s: string) => yq(s)) => { if (items.length) L.push(`    ${key}:`, ...items.map((s) => `      - ${q(s)}`)); };
    const one = (key: string, v?: string, num = false) => { if (v) L.push(`    ${key}: ${num && /^\d+(\.\d+)?$/.test(v) ? v : yq(v)}`); };
    one('container_name', get('name')[0]);
    list('ports', get('p', 'publish'), (s) => JSON.stringify(s));
    const env = get('e', 'env');
    if (env.length) L.push('    environment:', ...env.map((e) => { const j = e.indexOf('='); return j < 0 ? `      ${yq(e)}:` : `      ${yq(e.slice(0, j))}: ${JSON.stringify(e.slice(j + 1))}`; }));
    list('env_file', get('env-file'));
    const vols = get('v', 'volume');
    list('volumes', vols);
    const nets = get('network', 'net'), mode = (n: string) => /^(host|none|bridge|container:.+)$/.test(n);
    one('network_mode', nets.find(mode));
    list('networks', nets.filter((n) => !mode(n)));
    one('restart', get('restart')[0]);
    one('working_dir', get('w', 'workdir')[0]);
    one('user', get('u', 'user')[0]);
    one('hostname', get('h', 'hostname')[0]);
    one('mem_limit', get('m', 'memory')[0]);
    one('cpus', get('cpus')[0], true);
    one('entrypoint', get('entrypoint')[0]);
    list('cap_add', get('cap-add')); list('cap_drop', get('cap-drop')); list('extra_hosts', get('add-host')); list('dns', get('dns')); list('devices', get('device'));
    list('expose', get('expose'), (s) => JSON.stringify(s));
    const labels = get('l', 'label');
    if (labels.length) L.push('    labels:', ...labels.map((s) => `      - ${JSON.stringify(s)}`));
    list('volumes_from', get('volumes-from'));
    one('pids_limit', get('pids-limit')[0], true);
    if (o.privileged) L.push('    privileged: true');
    if (o.t || o.tty) L.push('    tty: true');
    if (o.i || o.interactive) L.push('    stdin_open: true');
    if (rest.length) L.push(`    command: ${JSON.stringify(rest)}`);
    for (const k of Object.keys(o)) if (!['d', 'i', 't', 'rm', 'detach', 'name', 'p', 'publish', 'e', 'env', 'env-file', 'v', 'volume', 'network', 'net', 'restart', 'w', 'workdir', 'u', 'user', 'h', 'hostname', 'm', 'memory', 'cpus', 'entrypoint', 'cap-add', 'cap-drop', 'add-host', 'dns', 'device', 'expose', 'l', 'label', 'privileged', 'interactive', 'tty', 'volumes-from', 'pids-limit'].includes(k)) skipped.push(`--${k}`);
    const named = [...new Set(vols.map((v) => v.split(':')[0]).filter((s) => s && !/^[./~$]/.test(s) && !s.startsWith('/')))];
    if (named.length) L.push('volumes:', ...named.map((n) => `  ${yq(n)}:`));
    return (skipped.length ? `# Not converted (no simple compose field): ${skipped.join(' ')}\n` : '') + L.join('\n');
  } catch (e) { return errText(e); }
}

// ---------- regex railroad diagram ----------
export type RNode =
  | { t: 'seq'; items: RNode[] } | { t: 'alt'; alts: RNode[] }
  | { t: 'repeat'; node: RNode; min: number; max: number; lazy: boolean }
  | { t: 'group'; node: RNode; label: string }
  | { t: 'literal'; text: string } | { t: 'class'; text: string }
  | { t: 'anchor'; text: string } | { t: 'escape'; text: string; label: string };

const RX_MAX_SRC = 2000, RX_MAX_NODES = 400, RX_MAX_DEPTH = 24;
const ESC_NAMES: Record<string, string> = { d: 'digit', D: 'not a digit', w: 'word character', W: 'not a word character', s: 'whitespace', S: 'not whitespace', n: 'newline', r: 'carriage return', t: 'tab', f: 'form feed', v: 'vertical tab', '0': 'null' };

export function parseRegex(src: string): RNode {
  let body = src.trim();
  const m = /^\/([\s\S]*)\/([a-z]*)$/.exec(body);
  if (m) body = m[1];
  if (!body) throw new SyntaxError('Enter a regular expression.');
  if (body.length > RX_MAX_SRC) throw new SyntaxError(`Keep the pattern under ${RX_MAX_SRC} characters.`);
  let i = 0, nodes = 0, caps = 0;
  const bump = () => { if (++nodes > RX_MAX_NODES) throw new SyntaxError(`Too many parts: the diagram stops at ${RX_MAX_NODES}.`); };
  const alt = (depth: number): RNode => {
    if (depth > RX_MAX_DEPTH) throw new SyntaxError('Groups are nested too deeply.');
    const alts = [seq(depth)];
    while (body[i] === '|') { i++; alts.push(seq(depth)); }
    return alts.length === 1 ? alts[0] : (bump(), { t: 'alt', alts });
  };
  const seq = (depth: number): RNode => {
    const items: RNode[] = [];
    while (i < body.length && body[i] !== '|' && body[i] !== ')') {
      let a = atom(depth);
      const q = quant();
      if (q) { if (a.t === 'anchor') throw new SyntaxError('Nothing to repeat: an anchor cannot be repeated.'); bump(); a = { t: 'repeat', node: a, ...q }; }
      const last = items[items.length - 1];
      if (a.t === 'literal' && last?.t === 'literal') last.text += a.text; else items.push(a);
    }
    return items.length === 1 ? items[0] : (bump(), { t: 'seq', items });
  };
  const quant = () => {
    const c = body[i]; let min: number, max: number;
    if (c === '*') { min = 0; max = Infinity; i++; } else if (c === '+') { min = 1; max = Infinity; i++; } else if (c === '?') { min = 0; max = 1; i++; }
    else if (c === '{') {
      const q = /^\{(\d+)(,(\d*))?\}/.exec(body.slice(i));
      if (!q) return null;
      min = +q[1]; max = q[2] ? (q[3] ? +q[3] : Infinity) : min;
      if (max < min) throw new SyntaxError('In {n,m} the first number must not be larger than the second.');
      i += q[0].length;
    } else return null;
    const lazy = body[i] === '?'; if (lazy) i++;
    return { min, max, lazy };
  };
  const atom = (depth: number): RNode => {
    const c = body[i++]; bump();
    if (c === '(') {
      let label = `group ${++caps}`;
      const h = /^\?(<[=!]|[:=!]|<([A-Za-z_]\w*)>)/.exec(body.slice(i));
      if (h) {
        i += h[0].length; caps--;
        label = h[1] === ':' ? 'non-capturing' : h[1] === '=' ? 'followed by' : h[1] === '!' ? 'not followed by' : h[1] === '<=' ? 'preceded by' : h[1] === '<!' ? 'not preceded by' : `group ${++caps}: ${h[2]}`;
      } else if (body[i] === '?') throw new SyntaxError('Unsupported group syntax after "(?".');
      const inner = alt(depth + 1);
      if (body[i] !== ')') throw new SyntaxError('A group is never closed: missing ")".');
      i++;
      return { t: 'group', node: inner, label };
    }
    if (c === '[') {
      const s = i - 1;
      if (body[i] === '^') i++;
      while (i < body.length && body[i] !== ']') i += body[i] === '\\' ? 2 : 1;
      if (i >= body.length) throw new SyntaxError('A character class is never closed: missing "]".');
      i++;
      return { t: 'class', text: body.slice(s, i) };
    }
    if (c === '^' || c === '$') return { t: 'anchor', text: c === '^' ? 'start' : 'end' };
    if (c === '.') return { t: 'escape', text: '.', label: 'any character' };
    if (c === '*' || c === '+' || c === '?') throw new SyntaxError(`Nothing to repeat before "${c}".`);
    if (c === '\\') {
      const e = body[i++];
      if (e === undefined) throw new SyntaxError('The pattern ends with a lone backslash.');
      if (e === 'b' || e === 'B') return { t: 'anchor', text: e === 'b' ? 'word boundary' : 'not a word boundary' };
      if (/[1-9]/.test(e)) return { t: 'escape', text: '\\' + e, label: `same as group ${e}` };
      if (e in ESC_NAMES) return { t: 'escape', text: '\\' + e, label: ESC_NAMES[e] };
      if (e === 'x' || e === 'u') { const h = /^(\{[0-9a-fA-F]+\}|[0-9a-fA-F]{2,4})/.exec(body.slice(i)); const t = '\\' + e + (h ? h[0] : ''); i += h ? h[0].length : 0; return { t: 'escape', text: t, label: 'character code' }; }
      if (e === 'k' || e === 'p' || e === 'P') { const h = /^(<[^>]*>|\{[^}]*\})/.exec(body.slice(i)); const t = '\\' + e + (h ? h[0] : ''); i += h ? h[0].length : 0; return { t: 'escape', text: t, label: e === 'k' ? 'named backreference' : 'unicode property' }; }
      return { t: 'literal', text: e };
    }
    if (c === ')') throw new SyntaxError('Unmatched ")".');
    return { t: 'literal', text: c };
  };
  const out = alt(0);
  if (i < body.length) throw new SyntaxError('Unmatched ")".');
  return out;
}

interface Box { w: number; a: number; b: number; draw: (x: number, y: number) => string }
const RX = { line: '#a1a1aa', ink: '#18181b', mute: '#71717a', acc: '#6366f1', font: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace' };
const hline = (x1: number, x2: number, y: number) => x2 > x1 ? `<path d="M${x1} ${y}H${x2}"/>` : '';
const rtext = (s: string, x: number, y: number, size: number, fill: string, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${fill}"${extra}>${esc(s)}</text>`;
const tw = (s: string, size: number) => Math.ceil(s.length * size * 0.62);

function term(text: string, caption: string | null, fill: string, stroke: string, ink: string, rx = 6): Box {
  const w = Math.max(32, tw(text, 13) + 20), a = caption ? 24 : 15;
  return { w, a, b: 15, draw: (x, y) => `<rect x="${x}" y="${y - 15}" width="${w}" height="30" rx="${rx}" fill="${fill}" stroke="${stroke}"/>${rtext(text, x + w / 2, y + 4.5, 13, ink)}` + (caption ? rtext(caption, x + w / 2, y - 20, 10.5, RX.mute, ' font-family="system-ui,sans-serif"') : '') };
}

function lay(n: RNode): Box {
  switch (n.t) {
    case 'literal': return term(n.text, null, '#fafafa', '#d4d4d8', RX.ink);
    case 'class': return term(n.text, n.text === '[^]' ? 'any character' : n.text.startsWith('[^') ? 'none of' : 'one of', '#eef2ff', '#a5b4fc', '#3730a3');
    case 'escape': return term(n.text, n.label, '#eef2ff', '#a5b4fc', '#3730a3');
    case 'anchor': return term(n.text, null, '#3f3f46', '#3f3f46', '#fafafa', 15);
    case 'seq': {
      const bs = n.items.map(lay), gap = 18;
      const w = bs.reduce((s, b) => s + b.w, 0) + gap * (bs.length - 1);
      return { w, a: Math.max(...bs.map((b) => b.a)), b: Math.max(...bs.map((b) => b.b)), draw: (x, y) => { let cx = x, s = ''; bs.forEach((b, k) => { if (k) s += hline(cx, cx + gap, y); s += b.draw(cx, y); cx += b.w + gap; }); return s; } };
    }
    case 'alt': {
      const bs = n.alts.map(lay), iw = Math.max(...bs.map((b) => b.w)), w = iw + 48, g = 12;
      const ys: number[] = []; let top = 0;
      bs.forEach((b, k) => { top += k ? bs[k - 1].b + g + b.a : 0; ys.push(top); });
      return { w, a: bs[0].a, b: ys[ys.length - 1] + bs[bs.length - 1].b, draw: (x, y) => bs.map((b, k) => {
        const dy = ys[k], bx = x + 24 + (iw - b.w) / 2;
        const l = dy ? `<path d="M${x} ${y}h4q8 0 8 8v${dy - 16}q0 8 8 8h4"/><path d="M${x + w} ${y}h-4q-8 0-8 8v${dy - 16}q0 8-8 8h-4"/>` : '';
        return l + hline(dy ? x + 20 : x, bx, y + dy) + hline(bx + b.w, dy ? x + w - 20 : x + w, y + dy) + b.draw(bx, y + dy);
      }).join('') };
    }
    case 'group': {
      const c = lay(n.node), p = 14, w = c.w + p * 2;
      return { w, a: c.a + 22, b: c.b + p, draw: (x, y) => `<rect x="${x}" y="${y - c.a - 20}" width="${w}" height="${c.a + c.b + 20 + p}" rx="8" fill="none" stroke="#d4d4d8" stroke-dasharray="4 3"/>` + `<text x="${x + 8}" y="${y - c.a - 7}" font-size="10.5" fill="${RX.mute}" font-family="system-ui,sans-serif">${esc(n.label)}</text>` + hline(x, x + p, y) + c.draw(x + p, y) + hline(x + p + c.w, x + w, y) };
    }
    case 'repeat': {
      const c = lay(n.node), loop = n.max > 1, skip = n.min === 0, w = c.w + 48;
      const label = (n.max === Infinity ? (n.min === 0 ? '0 or more' : n.min === 1 ? '1 or more' : `${n.min} or more`) : n.min === n.max ? `${n.min} times` : n.min === 0 && n.max === 1 ? 'optional' : `${n.min} to ${n.max} times`) + (n.lazy ? ', lazy' : '');
      const sa = skip ? 22 : 0, lb = loop ? 38 : 0;
      return { w, a: c.a + sa, b: c.b + lb, draw: (x, y) => {
        let s = hline(x, x + 24, y) + c.draw(x + 24, y) + hline(x + 24 + c.w, x + w, y);
        if (loop) { const ly = y + c.b + 14; s += `<path d="M${x + 24 + c.w} ${y}h4q8 0 8 8v${ly - y - 16}q0 8-8 8H${x + 20}q-8 0-8-8v${-(ly - y - 16)}q0-8 8-8h4"/>` + `<path d="M${x + 12} ${y + 6}l-3.5 6h7z" fill="${RX.line}" stroke="none"/>` + rtext(label, x + w / 2, ly + 17, 10.5, RX.mute, ' font-family="system-ui,sans-serif"'); }
        if (skip) { s += `<path d="M${x + 8} ${y}q8 0 8 -8v${-(c.a + 14 - 16)}q0 -8 8 -8h${c.w - 8 + 8}q8 0 8 8v${c.a + 14 - 16}q0 8 8 8"/>`; if (!loop) s += rtext(label, x + w / 2, y - c.a - 20, 10.5, RX.mute, ' font-family="system-ui,sans-serif"'); }
        return s;
      } };
    }
  }
}

/** Renders a parsed pattern as an SVG railroad diagram. */
export function railroad(n: RNode): string {
  const b = lay(n), pad = 16, cap = 14;
  const w = b.w + 2 * (pad + cap + 14), top = Math.max(b.a, 24) + pad + 6, h = top + b.b + pad + 6, y = top, x0 = pad + cap + 14;
  const dot = (cx: number) => `<circle cx="${cx}" cy="${y}" r="${cap / 2}" fill="${RX.acc}" stroke="none"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${RX.font}"><title>Regex railroad diagram</title><rect width="100%" height="100%" fill="#fff"/><g fill="none" stroke="${RX.line}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${hline(pad + cap, x0, y)}${b.draw(x0, y)}${hline(x0 + b.w, w - pad - cap, y)}${dot(pad + cap / 2)}${dot(w - pad - cap / 2)}</g></svg>`;
}

// ---------- LLM token counter ----------
const TOKEN_MAX_CHARS = 2_000_000;

export const TOOLS: Record<string, Micro> = {
  'curl-converter': {
    modes: LANGS.filter((l) => l !== 'cURL'), outLabel: 'Code',
    sample: `curl -X POST 'https://api.example.com/v1/users?team=core' \\\n  -H 'Content-Type: application/json' \\\n  -H "Authorization: Bearer $TOKEN" \\\n  -d '{"name":"Ada","admin":true}'`,
    placeholder: 'Paste a curl command (from DevTools: right-click a request → Copy as cURL)',
    run: (s, o) => GEN[o.mode](parseCurl(s)),
  },
  'curl-generator': requestBuilder('cURL'),
  'fetch-generator': requestBuilder('fetch'),
  'axios-generator': requestBuilder('axios'),
  'httpie-generator': requestBuilder('HTTPie'),
  'query-string-builder': {
    args: [['Base URL', 'https://example.com/search']], sample: 'q = hello world\npage = 2\ntag = a\ntag = b\nempty =', placeholder: 'One key = value per line',
    run: (s, o) => {
      const p = new URLSearchParams();
      lines(s).filter((l) => l.trim()).forEach((l) => { const k = l.search(/[=:]/); if (k < 0) p.append(l.trim(), ''); else p.append(l.slice(0, k).trim(), l.slice(k + 1).trim()); });
      const qs = p.toString(), base = o.args[0].trim();
      return base ? `${base}${base.includes('?') ? '&' : '?'}${qs}\n\n?${qs}` : `?${qs}`;
    },
  },
  'utm-builder': {
    noInput: true, outLabel: 'Campaign URL',
    args: [['Website URL', 'https://example.com/pricing'], ['Source (utm_source)', 'newsletter'], ['Medium (utm_medium)', 'email'], ['Campaign (utm_campaign)', 'spring_launch'], ['Term (utm_term)', ''], ['Content (utm_content)', 'hero_button'], ['Campaign ID (utm_id)', '']],
    run: (_, o) => {
      const [url, ...v] = o.args;
      if (!url.trim()) return '';
      let u: URL;
      try { u = new URL(/^\w+:\/\//.test(url.trim()) ? url.trim() : 'https://' + url.trim()); } catch { throw new Error('That website URL is not valid.'); }
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id'].forEach((k, i) => { const x = v[i].trim(); if (x) u.searchParams.set(k, x); else u.searchParams.delete(k); });
      const warn = [!v[0].trim() && 'utm_source is required by Google Analytics.', !v[1].trim() && 'utm_medium is recommended.', !v[2].trim() && 'utm_campaign is recommended.', v.some((x) => /[A-Z]/.test(x)) && 'Tip: GA treats Email and email as different values; lowercase is safer.', v.some((x) => / /.test(x)) && 'Tip: spaces become %20 or +; underscores read better in reports.'].filter(Boolean);
      return u.toString() + (warn.length ? `\n\n${warn.join('\n')}` : '');
    },
  },
  'conventional-commit': {
    noInput: true, outLabel: 'Commit message',
    args: [['Type', 'feat', 'select:feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert'], ['Scope', 'auth'], ['Description', 'add passkey sign-in'], ['Body', 'Users can sign in with a passkey instead of a password.', 'textarea'], ['Breaking change', '', 'textarea'], ['Footer (refs)', 'Closes #142']],
    run: (_, o) => {
      const [type, scope, desc, body, breaking, footer] = o.args.map((x) => x.trim());
      if (!desc) return '';
      const head = `${type}${scope ? `(${scope})` : ''}${breaking ? '!' : ''}: ${desc}`;
      const msg = [head, body, [breaking && `BREAKING CHANGE: ${breaking}`, footer].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
      const notes = [head.length > 72 && `Header is ${head.length} characters; keep it under 72.`, /^[A-Z]/.test(desc) && 'Descriptions usually start lowercase.', /\.$/.test(desc) && 'Drop the trailing period in the description.', /^(added|fixed|updated|changed)\b/i.test(desc) && 'Use the imperative: "add", not "added".', scope && /\s/.test(scope) && 'Scopes should not contain spaces.'].filter(Boolean);
      return msg + (notes.length ? `\n\n# ${notes.join('\n# ')}` : '') + `\n\n# git commit -m ${sq(head)}${body ? ` -m ${sq(body)}` : ''}${breaking || footer ? ` -m ${sq([breaking && `BREAKING CHANGE: ${breaking}`, footer].filter(Boolean).join('\n'))}` : ''}`;
    },
  },
  'semver-calculator': {
    modes: ['Satisfies', 'Sort', 'Bump'], args: [['Range', '^1.2.0'], ['Bump', 'minor', 'select:patch|minor|major|prepatch|preminor|premajor|prerelease'], ['Pre-release id', 'rc']],
    sample: '1.2.0\n1.2.9\n1.10.0\n2.0.0\n2.0.0-rc.1\n1.3.0-beta.2\n0.9.9', placeholder: 'One version per line',
    run: (s, o) => {
      if (o.mode === 'Sort') {
        const vs = lines(s).map((l) => l.trim()).filter(Boolean);
        const bad = vs.find((v) => { try { sv(v); return false; } catch { return true; } });
        if (bad) throw new Error(`"${bad}" is not a valid version.`);
        return vs.sort((a, b) => cmp(sv(a), sv(b))).join('\n');
      }
      if (o.mode === 'Bump') return each(s, (l) => `${l}  →  ${fmtSv(bump(sv(l), o.args[1], o.args[2].trim()))}`);
      parseRange(o.args[0]);
      const desugared = parseRange(o.args[0]).map((set) => set.length ? set.map(([op, v]) => `${op}${fmtSv(v)}`).join(' ') : '*').join(' || ');
      return `Range ${o.args[0]}  means  ${desugared}\n\n` + each(s, (l) => `${satisfies(sv(l), o.args[0]) ? '✓' : '✗'} ${l}`);
    },
  },
  'sql-insert-generator': {
    modes: ['Multi-row', 'One per row', 'Upsert'], args: [['Table', 'users'], ['Dialect', 'PostgreSQL', `select:${DIALECTS}`], ['Batch', '500', 'number'], ['Key column', 'id']],
    sample: '[\n  {"id": 1, "name": "Ada", "active": true, "tags": ["admin"]},\n  {"id": 2, "name": "O\'Brien", "active": false, "tags": null}\n]',
    placeholder: 'A JSON array of objects, or CSV with a header row', run: sqlInsert,
  },
  'json-path': {
    modes: ['Values', 'Paths'], args: [['Path', '$.store.book[?(@.price < 10)].title']], slow: true,
    sample: JSON.stringify({ store: { book: [{ title: 'Sayings', author: 'Nigel', price: 8.95 }, { title: 'Sword', author: 'Evelyn', price: 12.99 }, { title: 'Moby Dick', author: 'Herman', price: 8.99, isbn: '0-553' }], bicycle: { color: 'red', price: 19.95 } } }, null, 2),
    run: async (s, o) => {
      const { JSONPath } = await import('jsonpath-plus');
      const json = JSON.parse(s);
      const r = JSONPath({ path: o.args[0] || '$', json, resultType: o.mode === 'Paths' ? 'path' : 'value', eval: 'safe' });
      return `${(r as unknown[]).length} match${(r as unknown[]).length === 1 ? '' : 'es'}\n\n${o.mode === 'Paths' ? (r as string[]).join('\n') : JSON.stringify(r, null, 2)}`;
    },
  },
  'json-viewer': {
    sample: JSON.stringify({ user: { id: 7, name: 'Ada', roles: ['admin', 'ops'], active: true, manager: null }, items: [{ sku: 'A-1', qty: 2, price: 9.5 }, { sku: 'B-7', qty: 1, price: 120 }] }),
    run: (s) => JSON.stringify(JSON.parse(s), null, 2), preview: (out) => jsonTreeHtml(JSON.parse(out)), outLabel: 'Formatted',
  },
  'json-schema': {
    sample: JSON.stringify([{ id: 1, email: 'ada@example.com', created: '2026-01-02T10:00:00Z', tags: ['a'], score: 9.5 }, { id: 2, email: 'grace@example.com', created: '2026-02-03T11:00:00Z', tags: [], score: 7, nickname: 'g' }], null, 2),
    run: (s) => JSON.stringify(inferSchema(JSON.parse(s)), null, 2), download: ['schema.json', 'application/json'], outLabel: 'JSON Schema (2020-12)',
  },
  'json-diff': {
    modes: ['Changes', 'JSON Patch'], inLabel: 'Original JSON', input2: { label: 'Changed JSON', sample: '{"name":"Ada","roles":["admin"],"age":37,"team":{"lead":"Grace"}}' },
    sample: '{"name":"Ada","roles":["admin","ops"],"age":36,"email":"ada@x.io","team":{"lead":"Linus"}}',
    run: (s, o) => {
      if (!o.input2?.trim()) return 'Paste the changed JSON in the second box.';
      let a: unknown, b: unknown;
      try { a = JSON.parse(s); } catch (e) { throw new Error(`Original JSON: ${(e as Error).message}`); }
      try { b = JSON.parse(o.input2); } catch (e) { throw new Error(`Changed JSON: ${(e as Error).message}`); }
      return jsonDiff(a, b, o.mode === 'JSON Patch');
    },
  },
  'user-agent': {
    sample: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0\nMozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1\nMozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36\nMozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    placeholder: 'One User-Agent per line', run: (s) => multiline(each(s, (l) => `${l}\n${parseUA(l)}`)),
  },
  'browser-info': { noInput: true, tick: 2000, run: browserInfo, outLabel: 'This browser' },
  'world-clock': { noInput: true, form: true, tick: 1000, args: [['Cities or time zones (one per line)', 'UTC\nLondon\nNew York\nLos Angeles\nKolkata\nSingapore\nTokyo\nSydney', 'textarea']], run: (_, o) => worldClock(o.args[0]), outLabel: 'Now' },
  'html-playground': {
    scripts: true, outLabel: 'Document', download: ['index.html', 'text/html'],
    sample: '<!doctype html>\n<style>\n  body { font: 16px system-ui; padding: 24px }\n  button { padding: 8px 14px; border-radius: 8px }\n</style>\n<h1>Hello</h1>\n<button id="b">Clicked 0 times</button>\n<script>\n  let n = 0;\n  b.onclick = () => { b.textContent = `Clicked ${++n} times`; console.log("click", n) };\n</script>',
    run: (s) => (/<html|<!doctype/i.test(s) ? s : `<!doctype html><meta charset="utf-8">${s}`), preview: (out) => out.replace(/(<head[^>]*>|<meta charset[^>]*>)/i, `$1${CONSOLE}`).replace(/^(?![\s\S]*__c)/, CONSOLE),
  },
  'css-playground': {
    outLabel: 'Document', sample: 'body { font: 16px/1.6 system-ui; max-width: 640px; margin: 32px auto; padding: 0 16px; color: #1f2937 }\n.card { border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px; box-shadow: 0 8px 24px rgb(0 0 0 / .06) }\n.btn { background: #4f46e5; color: white; border: 0; padding: 8px 14px; border-radius: 8px }\n.btn.secondary { background: #eef2ff; color: #4338ca }',
    placeholder: 'CSS, applied live to a page of common elements', run: (s) => `<!doctype html><meta charset="utf-8"><style>\n${s}\n</style>\n${CSS_DEMO}`, preview: (out) => out,
  },
  'javascript-playground': {
    scripts: true, outLabel: 'Document', placeholder: 'JavaScript. console.log output appears in the preview. No network access.',
    sample: 'const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));\nconsole.log([...Array(10).keys()].map(fib));\nconsole.log({ now: new Date().toISOString(), big: 2n ** 64n });\nconsole.warn("warnings are yellow");\nnull.boom; // errors show too',
    run: (s) => `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">${CONSOLE.replace('max-height:45%', 'top:0;max-height:none;border:0')}<script type="module">\n${s.replace(/<\/script/gi, '<\\/script')}\n</script>`,
    preview: (out) => out,
  },
  'code-to-image': {
    args: [['Language', 'auto', 'select:auto|javascript|typescript|python|go|rust|java|kotlin|swift|c|cpp|csharp|php|ruby|sql|json|yaml|bash|css|xml|markdown'], ['Theme', 'Midnight', `select:${Object.keys(THEMES).join('|')}`], ['Padding', '48', 'range:0:120:8'], ['Background', 'Sunset', `select:${Object.keys(BACKDROPS).join('|')}`], ['Title', 'example.ts']],
    sample: 'type User = { id: number; name: string };\n\n// fetch one user, typed\nexport async function getUser(id: number): Promise<User> {\n  const res = await fetch(`/api/users/${id}`);\n  if (!res.ok) throw new Error("not found");\n  return res.json();\n}',
    run: codeImage, preview: (out) => svgPage(out, '#ffffff'), png: 2048, download: ['code.svg', 'image/svg+xml'], outLabel: 'SVG', slow: true,
  },
  'qr-generator': {
    args: qrArgs, png: 1024, download: ['qr-code.svg', 'image/svg+xml'], outLabel: 'SVG', preview: (out) => svgPage(out), slow: true,
    sample: 'https://www.devswifttools.com', placeholder: 'Text or a link to encode', run: (s, o) => qrSvg(s, o),
  },
  'wifi-qr': qrTool((o) => (o.args[0] ? `WIFI:T:${o.args[2] === 'Open' ? 'nopass' : o.args[2]};S:${wifiEsc(o.args[0])};${o.args[2] === 'Open' ? '' : `P:${wifiEsc(o.args[1])};`}${o.args[3] ? 'H:true;' : ''};` : ''),
    [['Network name (SSID)', 'Home WiFi'], ['Password', ''], ['Security', 'WPA', 'select:WPA|WEP|Open'], ['Hidden network', '', 'check']]),
  'vcard-qr': qrTool((o) => {
    const [name, org, title, phone, email, url, addr] = o.args;
    if (!name.trim()) return '';
    const parts = name.trim().split(/\s+/), last = parts.length > 1 ? parts.pop()! : '';
    return ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(last)};${vEsc(parts.join(' '))};;;`, `FN:${vEsc(name.trim())}`, org && `ORG:${vEsc(org)}`, title && `TITLE:${vEsc(title)}`, phone && `TEL;TYPE=CELL:${phone}`, email && `EMAIL:${email}`, url && `URL:${url}`, addr && `ADR;TYPE=WORK:;;${vEsc(addr)};;;;`, 'END:VCARD'].filter(Boolean).join('\n');
  }, [['Full name', 'Ada Lovelace'], ['Organization', 'Analytical Engines Ltd'], ['Title', 'Engineer'], ['Phone', '+44 20 7946 0958'], ['Email', 'ada@example.com'], ['Website', 'https://example.com'], ['Address', '']]),
  'ulid-generator': generator({
    args: [['Count', '5', 'number']], outLabel: 'ULIDs',
    run: (_, o) => Array.from({ length: Math.min(100, Math.max(1, Math.round(+o.args[0]) || 1)) }, () => ulid()).join('\n'),
  }),
  'toml-converter': {
    modes: ['TOML → JSON', 'JSON → TOML'], twoWay: true, slow: true,
    sample: '# a project file\ntitle = "Example"\nports = [8000, 8001]\n\n[owner]\nname = "Ada"\n',
    placeholder: 'Paste TOML (or JSON, in the second mode)',
    run: async (s, o) => {
      try {
        const toml = await import('smol-toml');
        return o.mode === 'TOML → JSON' ? JSON.stringify(toml.parse(s), (_, v) => (typeof v === 'bigint' ? (Number.isSafeInteger(Number(v)) ? Number(v) : String(v)) : v), 2) : toml.stringify(JSON.parse(s));
      } catch (e) { return errText(e); }
    },
  },
  'ini-converter': {
    modes: ['INI → JSON', 'JSON → INI'], twoWay: true,
    sample: '; app settings\nname = DevSwiftTools\ndebug = false\n\n[database]\nhost = localhost\nport = 5432\npassword = "p;ss#word"\n',
    placeholder: 'Paste an .ini, .cfg, .conf or .env file (or JSON, in the second mode)',
    run: (s, o) => { try { return o.mode === 'INI → JSON' ? JSON.stringify(iniToObj(s), null, 2) : objToIni(JSON.parse(s)); } catch (e) { return errText(e); } },
  },
  'jsonl-converter': {
    modes: ['JSON Lines → JSON', 'JSON → JSON Lines'], twoWay: true,
    sample: '{"id":1,"name":"Ada","status":"active"}\n{"id":2,"name":"Grace","status":"pending"}\n{"id":3,"name":"Linus","status":"active"}',
    placeholder: 'Paste JSON Lines / NDJSON, one JSON value per line (or a JSON array, in the second mode)',
    run: (s, o) => { try { return o.mode === 'JSON Lines → JSON' ? JSON.stringify(jsonlToArray(s), null, 2) : arrayToJsonl(JSON.parse(s)); } catch (e) { return errText(e); } },
  },
  'json-to-go': { sample: '{"id":1,"name":"Ada","price":1.5,"tags":["a","b"],"owner":{"email":"ada@example.com"}}', outLabel: 'Go', args: [['Root name', 'Root']], run: (s, o) => jsonToTypes(s, 'go', o.args[0].trim() || 'Root') },
  'json-to-java': { sample: '{"id":1,"name":"Ada","price":1.5,"tags":["a","b"],"owner":{"email":"ada@example.com"}}', outLabel: 'Java', args: [['Root name', 'Root']], run: (s, o) => jsonToTypes(s, 'java', o.args[0].trim() || 'Root') },
  'json-to-python': { sample: '{"id":1,"name":"Ada","price":1.5,"tags":["a","b"],"owner":{"email":"ada@example.com"}}', outLabel: 'Python', args: [['Root name', 'Root']], run: (s, o) => jsonToTypes(s, 'python', o.args[0].trim() || 'Root') },
  'json-to-csharp': { sample: '{"id":1,"name":"Ada","price":1.5,"tags":["a","b"],"owner":{"email":"ada@example.com"}}', outLabel: 'C#', args: [['Root name', 'Root']], run: (s, o) => jsonToTypes(s, 'csharp', o.args[0].trim() || 'Root') },
  'docker-run-to-compose': {
    sample: 'docker run -d --name web -p 8080:80 -e MODE=prod -v data:/data --restart unless-stopped nginx:1.27', outLabel: 'docker-compose.yml',
    placeholder: 'Paste a docker run command', download: ['docker-compose.yml', 'text/yaml'], run: (s) => dockerRunToCompose(s),
  },
  'markdown-table-generator': {
    args: [['Align', 'Left', 'select:Left|Center|Right']], sample: 'Name,Role,Years\nAda,Engineer,12\nGrace,Admiral,40', placeholder: 'Paste CSV or tab-separated rows; the first row is the header', outLabel: 'Markdown',
    run: (s, o) => {
      const rows = parseCsv(s.trim()).filter((r) => r.some((c) => c.trim()));
      if (!rows.length) return '';
      const n = Math.max(...rows.map((r) => r.length)), cell = (c = '') => c.trim().replace(/\|/g, '\\|').replace(/\n/g, '<br>');
      const line = (r: string[]) => `| ${Array.from({ length: n }, (_, i) => cell(r[i])).join(' | ')} |`;
      const rule = { Left: '---', Center: ':---:', Right: '---:' }[o.args[0]] ?? '---';
      return [line(rows[0]), `| ${Array(n).fill(rule).join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
    },
  },
  'robots-txt-generator': {
    noInput: true, form: true, outLabel: 'robots.txt', download: ['robots.txt', 'text/plain'],
    args: [['User-agent (comma separated)', '*'], ['Disallow paths (one per line)', '/admin\n/tmp', 'textarea'], ['Sitemap URL', 'https://example.com/sitemap.xml']],
    run: (_, o) => {
      const uas = one(o.args[0]).split(',').map((x) => x.trim()).filter(Boolean), dis = o.args[1].split(/\r?\n/).map((x) => x.trim()).filter(Boolean), sm = one(o.args[2]);
      return [...(uas.length ? uas : ['*']).map((u) => `User-agent: ${u}`), ...(dis.length ? dis.map((p) => `Disallow: ${p}`) : ['Disallow:']), ...(sm ? ['', `Sitemap: ${sm}`] : [])].join('\n');
    },
  },
  'sitemap-generator': {
    sample: 'https://example.com/\nhttps://example.com/about\nhttps://example.com/blog?page=1&sort=new', placeholder: 'One full URL per line', outLabel: 'sitemap.xml', download: ['sitemap.xml', 'application/xml'],
    args: [['Change frequency', 'none', 'select:none|always|hourly|daily|weekly|monthly|yearly|never']],
    run: (s, o) => {
      const urls = s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      if (!urls.length) return '';
      const badUrl = urls.find((u) => !/^https?:\/\/\S+$/i.test(u));
      if (badUrl) return `Error: not an http(s) URL: ${badUrl}`;
      const cf = o.args[0] && o.args[0] !== 'none' ? `<changefreq>${o.args[0]}</changefreq>` : '';
      return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${xe(u)}</loc>${cf}</url>`).join('\n')}\n</urlset>`;
    },
  },
  'htaccess-generator': {
    noInput: true, form: true, outLabel: '.htaccess', download: ['.htaccess', 'text/plain'],
    args: [['Force HTTPS', '1', 'check'], ['www', 'Leave as is', 'select:Leave as is|Add www|Remove www'], ['Redirects (old path, space, new path)', '/old-page /new-page', 'textarea']],
    run: (_, o) => {
      const rw: string[] = [];
      if (o.args[0]) rw.push('RewriteCond %{HTTPS} off', 'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
      const sch = o.args[0] ? 'https' : '%{REQUEST_SCHEME}'; // keep the request's scheme unless HTTPS is forced
      if (o.args[1] === 'Add www') rw.push('RewriteCond %{HTTP_HOST} !^www\\. [NC]', `RewriteRule ^ ${sch}://www.%{HTTP_HOST}%{REQUEST_URI} [L,R=301]`);
      if (o.args[1] === 'Remove www') rw.push('RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]', `RewriteRule ^ ${sch}://%1%{REQUEST_URI} [L,R=301]`);
      const red = (o.args[2] ?? '').split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((p) => p.length === 2).map(([a, b]) => `Redirect 301 ${a} ${b}`);
      const out = [...(rw.length ? ['<IfModule mod_rewrite.c>', 'RewriteEngine On', ...rw, '</IfModule>'] : []), ...red];
      return out.length ? out.join('\n') : '# Nothing selected';
    },
  },
  'nginx-config-generator': {
    noInput: true, form: true, outLabel: 'nginx.conf', download: ['nginx.conf', 'text/plain'],
    modes: ['Reverse proxy', 'Static site', 'Single-page app', 'Redirect to HTTPS'],
    args: [['Domain(s), space separated', 'example.com www.example.com'], ['Upstream port (reverse proxy)', '3000', 'number'], ['Root folder (static and SPA)', '/var/www/html']],
    run: (_, o) => {
      const names = one(o.args[0]), port = Number(o.args[1]), root = one(o.args[2]);
      if (!/^[\w.*-]+( [\w.*-]+)*$/.test(names)) return 'Error: domains may only contain letters, digits, dots, hyphens and *, separated by spaces.';
      const head = `server {\n    listen 80;\n    server_name ${names};\n`;
      if (o.mode === 'Redirect to HTTPS') return `${head}    return 301 https://$host$request_uri;\n}`;
      if (o.mode === 'Reverse proxy') {
        if (!Number.isInteger(port) || port < 1 || port > 65535) return 'Error: the port must be a whole number from 1 to 65535.';
        return `${head}\n    location / {\n        proxy_pass http://127.0.0.1:${port};\n        proxy_http_version 1.1;\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n    }\n}`;
      }
      if (!/^\/[\w./-]*$/.test(root)) return 'Error: the root folder must be an absolute path with letters, digits, dots, hyphens, underscores and slashes only.';
      return `${head}    root ${root};\n    index index.html;\n\n    location / {\n        try_files $uri $uri/ ${o.mode === 'Single-page app' ? '/index.html' : '=404'};\n    }\n}`;
    },
  },
  'meta-tag-generator': {
    noInput: true, form: true, outLabel: 'HTML head tags',
    args: [['Title', 'My page title'], ['Description', 'A short summary of the page, under 160 characters.', 'textarea'], ['Page URL', 'https://example.com/page'], ['Image URL', 'https://example.com/og.png'], ['Site name', 'Example']],
    run: (_, o) => {
      const [t, d, u, img, site] = [0, 1, 2, 3, 4].map((i) => xe(one(o.args[i]))), at = (k: string, v: string, a = 'name') => (v ? `<meta ${a}="${k}" content="${v}">` : '');
      if (!t) return '';
      return [`<title>${t}</title>`, '<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">', at('description', d), u && `<link rel="canonical" href="${u}">`,
        at('og:type', 'website', 'property'), at('og:title', t, 'property'), at('og:description', d, 'property'), at('og:url', u, 'property'), at('og:image', img, 'property'), at('og:site_name', site, 'property'),
        at('twitter:card', img ? 'summary_large_image' : 'summary'), at('twitter:title', t), at('twitter:description', d), at('twitter:image', img)].filter(Boolean).join('\n');
    },
  },
  'schema-markup-generator': {
    modes: ['Article', 'Product', 'FAQ', 'Organization', 'LocalBusiness'], sample: 'A short description of the page or business.', outLabel: 'JSON-LD',
    placeholder: 'Description. For FAQ: a question line, then its answer line, repeated.',
    args: [['Name or headline', 'Example'], ['URL', 'https://example.com'], ['Image or logo URL', ''], ['Extra: author, price (19.99 USD) or phone', '']],
    run: (s, o) => {
      try { return ldScript({ '@context': 'https://schema.org', ...schemaOf(o.mode, s, o.args) }); } catch (e) { return `Error: ${(e as Error).message}`; }
    },
  },
  'regex-visualizer': {
    sample: '/^(https?):\\/\\/([\\w.-]+)(?::(\\d{2,5}))?(\\/\\S*)?$/', outLabel: 'SVG', png: -1, download: ['regex-diagram.svg', 'image/svg+xml'],
    placeholder: 'Paste a regular expression, with or without /slashes/',
    run: (s) => { try { return railroad(parseRegex(s)); } catch (e) { return `Error: ${(e as Error).message}`; } },
    preview: (out) => out.startsWith('<svg') ? svgPage(out, '#fff') : '',
  },
  'llm-token-counter': {
    sample: 'Tokens are the pieces a model reads. A short word is often one token; a long or rare word splits into several.', outLabel: 'Count',
    args: [['OpenAI price (USD per 1M input tokens)', '2.5', 'number'], ['Claude price (USD per 1M input tokens)', '3', 'number'], ['Gemini price (USD per 1M input tokens)', '1.25', 'number']],
    run: async (s, o) => {
      const prices = o.args.map((a) => (/^\s*\d*\.?\d+\s*$/.test(a) ? +a : NaN));
      if (prices.length < 3 || prices.some(Number.isNaN)) return 'Error: Prices must be plain numbers of 0 or more.';
      if (s.length > TOKEN_MAX_CHARS) return `Error: Keep the text under ${TOKEN_MAX_CHARS.toLocaleString('en-US')} characters.`;
      let n: number;
      try { n = (await import('gpt-tokenizer/encoding/o200k_base')).encode(s, { disallowedSpecial: new Set() }).length; } catch (e) { return `Error: Could not count tokens: ${(e as Error).message}`; }
      const cost = (p: number) => `$${((n / 1e6) * p).toFixed(6)}`;
      return [`Tokens: ${n}`, `Characters: ${[...s].length}`, `Words: ${s.split(/\s+/).filter(Boolean).length}`, '',
        `OpenAI (o200k_base, exact tokens): ${cost(prices[0])}`, `Claude (estimate): ${cost(prices[1])}`, `Gemini (estimate): ${cost(prices[2])}`].join('\n');
    },
  },
};
