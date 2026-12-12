// Paste-anything: detect the format of pasted text and transform it, entirely in the browser.
// Only routes to tools DevSwiftTools actually ships.
(function (root) {
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const FORMATS = {
    json:   { label: 'JSON',     tool: '/tools/json-formatter',   name: 'JSON Formatter' },
    json5:  { label: 'JSON5',    tool: '/tools/json5-formatter',  name: 'JSON5 Formatter' },
    yaml:   { label: 'YAML',     tool: '/tools/yaml-to-json',     name: 'YAML → JSON' },
    xml:    { label: 'XML',      tool: '/tools/xml-formatter',    name: 'XML Formatter' },
    html:   { label: 'HTML',     tool: '/tools/html-formatter',   name: 'HTML Formatter' },
    sql:    { label: 'SQL',      tool: '/tools/sql-formatter',    name: 'SQL Formatter' },
    csv:    { label: 'CSV',      tool: '/tools/csv-to-json',      name: 'CSV → JSON' },
    md:     { label: 'Markdown', tool: '/tools/md-to-html', name: 'Markdown → HTML' },
    b64img: { label: 'Base64 image', tool: '/tools/base64-to-image', name: 'Base64 → Image' },
    b64:    { label: 'Base64',   tool: '/tools/base64-generator',   name: 'Base64 Encoder / Decoder' },
    date:   { label: 'Date',     tool: '/tools/timestamp-converter', name: 'Timestamp Converter' },
    dates:  { label: 'Dates',    tool: '/tools/timestamp-converter', name: 'Timestamp Converter' },
    math:   { label: 'Math',     tool: '/tools/math-evaluator',     name: 'Math Evaluator' },
    code:   { label: 'Code',     tool: '/tools/code-to-image',      name: 'Code to Image' },
    text:   { label: 'Plain text', tool: '/tools/hash-generator',        name: 'SHA-256 Hash' }
  };

  // A single line that is a date: ISO 8601, 12/31/2024, 2024/12/31, "May 1, 2024", "Mon, 01 Jan 2024 10:00 GMT",
  // a JS Date string, or a 10/13-digit epoch. Returns the Date, or null. Free text that merely contains a date is not one.
  const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i;
  const SLASH_DATE = /^(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}\/\d{1,2}\/\d{1,2})([ T]\d{1,2}:\d{2}(:\d{2})?)?$/;
  const NAMED_DATE = new RegExp('^((mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\\s+)?(\\d{1,2}\\s+' + MONTH + '|' + MONTH + '\\s+\\d{1,2}(st|nd|rd|th)?,?)\\s+\\d{4}\\b', 'i');
  function parseDate(raw) {
    // "2026-12-11", '2026-12-11' and `2026-12-11` are dates too: one matching pair of quotes is dropped
    let s = raw.trim().replace(/^(["'`])(.*)\1$/s, '$2').trim();
    if (!s || s.length > 80 || /\n/.test(s)) return null;
    // ISO's basic form (20261211T124118+0530), a "UTC"/"GMT" word for Z, and an RFC 9557 zone note after an offset ([Asia/Kolkata])
    s = s.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2}(?:\.\d+)?)(?=Z|[+-]\d|$)/i, '$1-$2-$3T$4:$5:$6');
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) s = s.replace(/(\d)\s*(?:UTC|GMT)$/i, '$1Z').replace(/(Z|[+-]\d{2}:?\d{2})\[[\w/+-]+\]$/i, '$1');
    if (/^\d{10}$/.test(s)) return new Date(+s * 1000);
    if (/^\d{13}$/.test(s)) return new Date(+s);
    let t;
    if (ISO_DATE.test(s)) t = s.replace(' ', 'T').replace(/\s+(?=Z|[+-]\d)/i, '');
    else if (SLASH_DATE.test(s) || NAMED_DATE.test(s)) t = s.replace(/(\d)(st|nd|rd|th)\b/i, '$1').replace(/\s*\([^)]*\)\s*$/, '');
    else return null;
    const d = new Date(t);
    return isNaN(d.getTime()) ? null : d;
  }
  // the visitor's date format (Settings → Dates & times), in their time zone; ISO 8601 by default
  const DATE_FORMATS = { iso: 'ISO 8601', long: 'Long', short: 'Day/month/year', us: 'Month/day/year', rfc: 'RFC 2822', unix: 'Unix seconds' };
  // the zone as the visitor picked it (ICU may rename Asia/Kolkata to Asia/Calcutta); a bad or empty one means this device's
  const zoneOf = tz => { if (tz) try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch (e) { /* unknown zone */ } return Intl.DateTimeFormat().resolvedOptions().timeZone; };
  function zoned(d, tz, fmt) {
    const zone = zoneOf(tz);
    if (fmt === 'unix') return String(Math.floor(d.getTime() / 1000));
    if (fmt === 'long' || fmt === 'short' || fmt === 'us') return d.toLocaleString(fmt === 'us' ? 'en-US' : 'en-GB', { dateStyle: fmt === 'long' ? 'long' : 'short', timeStyle: 'short', timeZone: zone });
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
    const off = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(d.getTime() / 1000) * 1000) / 60000);
    const o = (off < 0 ? '-' : '+') + String(Math.floor(Math.abs(off) / 60)).padStart(2, '0') + ':' + String(Math.abs(off) % 60).padStart(2, '0');
    if (fmt === 'rfc') return `${p.weekday}, ${p.day} ${new Date(Date.UTC(+p.year, +p.month - 1, 1)).toUTCString().slice(8, 11)} ${p.year} ${p.hour}:${p.minute}:${p.second} ${o.replace(':', '')}`;
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${zone === 'UTC' ? 'Z' : o}`;
  }
  const dateNote = (tz, fmt) => `Shown in ${zoneOf(tz)} as ${DATE_FORMATS[fmt] || DATE_FORMATS.iso}.`;

  function ago(d) {
    const s = (d.getTime() - Date.now()) / 1000, abs = Math.abs(s);
    const [n, u] = abs < 60 ? [s, 'second'] : abs < 3600 ? [s / 60, 'minute'] : abs < 86400 ? [s / 3600, 'hour'] : abs < 2629800 ? [s / 86400, 'day'] : abs < 31557600 ? [s / 2629800, 'month'] : [s / 31557600, 'year'];
    return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(n), u);
  }

  function tryJSON(s) { try { return { ok: true, v: JSON.parse(s) }; } catch (e) { return { ok: false, e }; } }

  // shortcut: JSON5 subset (comments, unquoted keys, single quotes, trailing commas); full JSON5 lives in the JSON5 tool.
  function json5ToJSON(s) {
    let out = '', i = 0;
    while (i < s.length) {
      const c = s[i], n = s[i + 1];
      if (c === '"' || c === "'") {
        let j = i + 1, str = '';
        while (j < s.length && s[j] !== c) { if (s[j] === '\\') { str += s[j] + s[j + 1]; j += 2; } else { str += s[j++]; } }
        out += '"' + (c === "'" ? str.replace(/\\'/g, "'").replace(/"/g, '\\"') : str) + '"'; i = j + 1;
      } else if (c === '/' && n === '/') { while (i < s.length && s[i] !== '\n') i++; }
      else if (c === '/' && n === '*') { i = s.indexOf('*/', i + 2); i = i < 0 ? s.length : i + 2; }
      else { out += c; i++; }
    }
    return out.replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":').replace(/,(\s*[}\]])/g, '$1');
  }

  // shortcut: YAML subset (nested maps, "- " lists, scalars, # comments); anchors and multi-line strings go to the full tool.
  function parseYAML(src) {
    const lines = src.split(/\r?\n/).map(l => l.replace(/\s+#.*$/, '')).filter(l => l.trim() && !/^\s*#/.test(l) && l.trim() !== '---');
    let i = 0;
    const scalar = v => {
      v = v.trim();
      if (/^(['"]).*\1$/.test(v)) return v.slice(1, -1);
      if (v === 'true' || v === 'false') return v === 'true';
      if (v === 'null' || v === '~' || v === '') return null;
      if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
      if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(',').map(x => x.trim()).filter(Boolean).map(scalar);
      return v;
    };
    const ind = l => l.match(/^ */)[0].length;
    function block(level) {
      const isList = lines[i].trim().startsWith('- ') || lines[i].trim() === '-';
      const out = isList ? [] : {};
      while (i < lines.length && ind(lines[i]) === level) {
        const t = lines[i].trim();
        if (isList) {
          if (!t.startsWith('-')) throw new Error('Mixed list and map at line ' + (i + 1));
          const rest = t.replace(/^-\s?/, '');
          if (!rest) { i++; out.push(i < lines.length && ind(lines[i]) > level ? block(ind(lines[i])) : null); }
          else if (/^[^:'"]+:(\s|$)/.test(rest) && !/^https?:/.test(rest)) {
            // "- key: value" starts an inline map item
            lines[i] = ' '.repeat(level + 2) + rest; out.push(block(level + 2));
          } else { out.push(scalar(rest)); i++; }
        } else {
          const m = t.match(/^("[^"]+"|'[^']+'|[^:]+):(?:\s+(.*))?$/);
          if (!m) throw new Error('Expected "key: value" at line ' + (i + 1));
          const key = m[1].replace(/^['"]|['"]$/g, '').trim();
          i++;
          if (m[2] !== undefined && m[2] !== '') out[key] = scalar(m[2]);
          else out[key] = i < lines.length && ind(lines[i]) > level ? block(ind(lines[i])) : null;
        }
      }
      return out;
    }
    if (!lines.length) throw new Error('Empty YAML');
    const v = block(ind(lines[0]));
    if (i < lines.length) throw new Error('Unexpected indentation at line ' + (i + 1));
    return v;
  }

  function toYAML(v, d = 0) {
    const pad = '  '.repeat(d);
    const sc = x => x === null ? 'null' : typeof x === 'string' ? (/^[\w./@-][\w ./@-]*$/.test(x) && !/^(true|false|null|-?\d)/.test(x) ? x : JSON.stringify(x)) : String(x);
    if (Array.isArray(v)) return v.length ? v.map(x => (x && typeof x === 'object') ? pad + '- ' + toYAML(x, d + 1).trimStart() : pad + '- ' + sc(x)).join('\n') : pad + '[]';
    if (v && typeof v === 'object') return Object.keys(v).length ? Object.entries(v).map(([k, x]) => (x && typeof x === 'object' && Object.keys(x).length) ? pad + k + ':\n' + toYAML(x, d + 1) : pad + k + ': ' + (x && typeof x === 'object' ? (Array.isArray(x) ? '[]' : '{}') : sc(x))).join('\n') : pad + '{}';
    return pad + sc(v);
  }

  function toCSV(v) {
    if (!Array.isArray(v) || !v.length || v.some(r => !r || typeof r !== 'object' || Array.isArray(r))) throw new Error('JSON → CSV needs an array of objects');
    const cols = [...new Set(v.flatMap(Object.keys))];
    const cell = x => { const s = x === undefined || x === null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return [cols.join(','), ...v.map(r => cols.map(c => cell(r[c])).join(','))].join('\n');
  }

  function csvRows(s, d = ',') {
    const rows = [[]]; let f = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"' && s[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
      else if (c === '"') q = true;
      else if (c === d) { rows[rows.length - 1].push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; rows[rows.length - 1].push(f); f = ''; rows.push([]); }
      else f += c;
    }
    rows[rows.length - 1].push(f);
    return rows.filter(r => r.some(x => x !== ''));
  }
  // a tab in the first line and no comma means TSV
  const delimOf = s => { const l = s.split(/\r?\n/, 1)[0]; return l.includes('\t') && !l.includes(',') ? '\t' : ','; };
  function parseCSV(s, d = delimOf(s)) {
    const [head, ...body] = csvRows(s, d);
    const num = x => x !== '' && !isNaN(x) ? Number(x) : x;
    return body.map(r => Object.fromEntries(head.map((h, k) => [h, num(r[k] ?? '')])));
  }

  function formatMarkup(s) {
    const voids = /^<(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)\b/i;
    const tokens = s.replace(/>\s+</g, '><').trim().split(/(<[^>]+>)/).map(t => t.trim()).filter(Boolean);
    let d = 0;
    return tokens.map(t => {
      if (/^<\//.test(t)) d = Math.max(0, d - 1);
      const line = '  '.repeat(d) + t;
      if (/^<[^/!?]/.test(t) && !/\/>$/.test(t) && !voids.test(t)) d++;
      return line;
    }).join('\n').replace(/(<([\w:-]+)[^>]*>)\n\s*([^<\n]+)\n\s*(<\/\2>)/g, '$1$3$4');
  }

  const SQL_BREAK = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'UNION ALL', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'JOIN', 'ON', 'AND', 'OR', 'RETURNING'];
  const SQL_WORDS = SQL_BREAK.concat(['WITH', 'AS', 'IN', 'IS', 'NOT', 'NULL', 'LIKE', 'BETWEEN', 'DISTINCT', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'DESC', 'ASC', 'CREATE', 'TABLE', 'PRIMARY', 'KEY', 'EXISTS', 'UNION']);
  function formatSQL(s) {
    // protect string literals from keyword rewriting
    const lits = []; let t = s.replace(/'(?:''|[^'])*'/g, m => { lits.push(m); return '\u0000' + (lits.length - 1) + '\u0000'; });
    t = t.replace(/\s+/g, ' ').trim();
    SQL_WORDS.forEach(w => { t = t.replace(new RegExp('\\b' + w.replace(' ', '\\s+') + '\\b', 'gi'), w); });
    SQL_BREAK.forEach(w => {
      const lead = (w === 'AND' || w === 'OR' || w === 'ON') ? '\n  ' : '\n';
      // never split "LEFT JOIN" into "LEFT\nJOIN"
      const guard = w === 'JOIN' ? '(?<!LEFT|RIGHT|INNER)' : '';
      t = t.replace(new RegExp(guard + '\\s+\\b' + w + '\\b', 'g'), lead + w);
    });
    t = t.replace(/^(SELECT(?: DISTINCT)?) (.+)$/m, (m, kw, cols) => kw + '\n  ' + cols.replace(/,\s*(?![^()]*\))/g, ',\n  '));
    return t.replace(/\u0000(\d+)\u0000/g, (_, k) => lits[k]).trim();
  }

  function renderMarkdown(s) {
    const inline = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, a, h) => /^(https?:|\/|#)/.test(h) ? `<a href="${h}">${a}</a>` : a);
    const out = []; let list = null;
    const close = () => { if (list) { out.push('</' + list + '>'); list = null; } };
    s.split(/\r?\n/).forEach(l => {
      let m;
      if ((m = l.match(/^(#{1,6})\s+(.*)/))) { close(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); }
      else if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (list !== 'ul') { close(); list = 'ul'; out.push('<ul>'); } out.push('<li>' + inline(m[1]) + '</li>'); }
      else if ((m = l.match(/^\s*\d+\.\s+(.*)/))) { if (list !== 'ol') { close(); list = 'ol'; out.push('<ol>'); } out.push('<li>' + inline(m[1]) + '</li>'); }
      else if (l.trim()) { close(); out.push('<p>' + inline(l) + '</p>'); }
      else close();
    });
    close();
    return out.join('\n');
  }

  function b64decode(s) {
    const bin = atob(s.replace(/\s+/g, ''));
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  // arithmetic without eval: + - * / % ^, ×, ÷, brackets, unary minus, a few functions and pi/e. Throws on anything else.
  const FN = { sqrt: Math.sqrt, abs: Math.abs, sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log, exp: Math.exp, round: Math.round, floor: Math.floor, ceil: Math.ceil };
  function calc(src) {
    const t = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/\*\*/g, '^').match(/\d+(?:,\d{3})*(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+|[a-z]+|[-+*/%^()]|\S/gi) || [];
    let i = 0;
    const peek = () => t[i], take = () => t[i++];
    const prim = () => {
      const x = take();
      if (x === undefined) throw new Error('Unexpected end');
      if (x === '(') { const v = sum(); if (take() !== ')') throw new Error('Missing )'); return v; }
      if (x === '-') return -pow();
      if (x === '+') return pow();
      if (/^[\d.]/.test(x)) return parseFloat(x.replace(/,/g, ''));
      const k = x.toLowerCase();
      if (k === 'pi') return Math.PI;
      if (k === 'e') return Math.E;
      if (FN[k] && peek() === '(') return FN[k](prim());
      throw new Error(`Unknown "${x}"`);
    };
    const pow = () => { const b = prim(); return peek() === '^' ? (take(), Math.pow(b, pow())) : b; };
    const prod = () => { let v = pow(); while (/^[*/%]$/.test(peek() || '')) { const o = take(), r = pow(); v = o === '*' ? v * r : o === '/' ? v / r : v % r; } return v; };
    function sum() { let v = prod(); while (peek() === '+' || peek() === '-') { const o = take(), r = prod(); v = o === '+' ? v + r : v - r; } return v; }
    const v = sum();
    if (i < t.length) throw new Error(`Unexpected "${t[i]}"`);
    return v;
  }
  const MATH_LINE = /^[\d\s.,+\-*/%^()×÷]*(?:(?:sqrt|abs|sin|cos|tan|log|ln|exp|round|floor|ceil|pi)[\d\s.,+\-*/%^()×÷]*)*$/i;
  // a line is a sum when it has an operator between operands and evaluates to a number
  const isMath = l => MATH_LINE.test(l) && /[\d)a-z]\s*[-+*/%^×÷]\s*[-+(\d.a-z]/i.test(l) && (() => { try { return Number.isFinite(calc(l)); } catch (e) { return false; } })();
  const fmtNum = v => Number.isInteger(v) ? v.toLocaleString('en-US') : Number(v.toPrecision(12)).toLocaleString('en-US', { maximumFractionDigits: 10 });

  // the language of pasted source code, from tell-tale lines; null when it reads like prose
  const LANGS = [
    ['Protocol Buffers', /^\s*syntax\s*=\s*"proto[23]"|^\s*message\s+\w+\s*\{/m],
    ['C++', /^\s*#include\s*[<"]|\bstd::|\bcout\s*<<|\btemplate\s*<|\bnamespace\s+\w+\s*\{/m, s => /\bstd::|cout|template\s*<|namespace|class\s+\w+|::/.test(s) || /\.(cpp|hpp)/.test(s)],
    ['C', /^\s*#include\s*[<"]|\bint\s+main\s*\(|\bprintf\s*\(|\bmalloc\s*\(/m],
    ['Java', /^\s*(package\s+[\w.]+;|import\s+java\.)|\bpublic\s+(final\s+)?class\s+\w+|System\.out\.print|public\s+static\s+void\s+main/m],
    ['C#', /^\s*using\s+System|\bnamespace\s+[\w.]+\s*;|Console\.Write|\basync\s+Task\b/m],
    ['Kotlin', /^\s*fun\s+\w+\s*\(|\bval\s+\w+\s*[:=]|^\s*data\s+class\b/m],
    ['Go', /^\s*package\s+\w+\s*$|^\s*func\s+(\(\w+\s+\*?\w+\)\s*)?\w+\s*\(|\bfmt\.Print|:=\s*/m, s => /^\s*package\s+\w+\s*$|^\s*func\s/m.test(s)],
    ['Rust', /^\s*(pub\s+)?fn\s+\w+|\blet\s+mut\s+|\bimpl\s+\w+|println!\(|^\s*use\s+std::/m],
    ['Swift', /^\s*import\s+(UIKit|SwiftUI|Foundation)\b|\bguard\s+let\b|\bfunc\s+\w+\(.*\)\s*->/m],
    ['PHP', /^<\?php|\$\w+\s*=.*;\s*$/m, s => /^<\?php/.test(s)],
    ['Python', /^\s*(def\s+\w+\s*\(.*\)\s*(->\s*[\w\[\], .]+)?:|class\s+\w+(\(.*\))?:|from\s+[\w.]+\s+import\s|import\s+\w+(\s+as\s+\w+)?\s*$|if\s+__name__\s*==)/m],
    ['Ruby', /^\s*(def\s+\w+[?!]?(\(.*\))?\s*$|require\s+['"]|module\s+\w+\s*$|puts\s)|\bend\s*$/m, s => /^\s*def\s+\w+[?!]?(\(.*\))?\s*$/m.test(s) && /^\s*end\s*$/m.test(s)],
    ['TypeScript', /^\s*(export\s+)?(interface|type)\s+\w+\s*[={<]|:\s*(string|number|boolean|void|unknown)\b|\bas\s+const\b/m],
    ['JavaScript', /^\s*(import\s+.+\s+from\s+['"]|export\s+(default\s+)?(function|const|class)|const\s+\w+\s*=|let\s+\w+\s*=|function\s+\w*\s*\(|module\.exports|require\(['"])|=>\s*[{(]?|console\.log\(/m, s => /;\s*$|\bconst\b|\bfunction\b|=>|console\./m.test(s)],
    ['Shell', /^#!\/(usr\/)?bin\/(env\s+)?(ba|z)?sh|^\s*(echo|export|sudo|apt(-get)?|brew|npm|cd|ls|chmod|curl|set\s+-e)\s/m],
    ['Dockerfile', /^\s*FROM\s+[\w./:-]+(\s+AS\s+\w+)?\s*$/im, s => /^\s*(RUN|COPY|CMD|ENTRYPOINT|WORKDIR)\s/m.test(s)],
    ['Terraform', /^\s*(resource|provider|variable|module|output|data)\s+"[\w-]+"(\s+"[\w-]+")?\s*\{/m],
    ['GraphQL', /^\s*(type|input|enum|interface|schema)\s+\w+\s*\{|^\s*(query|mutation|subscription)\s+\w*\s*[({]/m],
    ['CSS', /^\s*([.#]?[\w-]+(\s*[,>+~ ]\s*[.#]?[\w-]+)*|:root|@media[^{]*)\s*\{\s*$|^\s*[\w-]+\s*:\s*[^;{}]+;\s*$|^\s*[.#]?[\w-]+[^{}\n]*\{[^{}]*:[^{}]*;[^{}]*\}/m, s => /\{[^{}]*:[^{}]*;?[^{}]*\}/.test(s) && !/\b(function|const|return)\b/.test(s)],
  ];
  function codeLang(s) {
    for (const [name, re, also] of LANGS) if (re.test(s) && (!also || also(s))) return name;
    return null;
  }
  const isCode = s => { if (/^```|\]\(https?:/m.test(s)) return null; const l = codeLang(s); return l && (/[{};]|^\s*(def|fn|func|package|import|#include|FROM|resource|syntax)\b/m.test(s) || s.split('\n').length > 1) ? l : null; };

  // stats and a cleaned copy for prose: words, lines, reading time and the commonest words
  function textStats(raw) {
    const words = raw.match(/[\p{L}\p{N}'’-]+/gu) || [], lines = raw.split(/\r?\n/), chars = [...raw].length;
    const sentences = (raw.match(/[^.!?]+[.!?]+/g) || []).length || (raw.trim() ? 1 : 0);
    const freq = {}; words.forEach(w => { const k = w.toLowerCase(); if (k.length > 3) freq[k] = (freq[k] || 0) + 1; });
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w, n]) => `${w} (${n})`).join(', ');
    const mins = words.length / 230, rt = mins < 1 ? `${Math.max(1, Math.round(mins * 60))} sec` : `${Math.round(mins)} min`;
    const rows = [['Words', words.length.toLocaleString()], ['Characters', chars.toLocaleString()], ['Characters (no spaces)', [...raw.replace(/\s/g, '')].length.toLocaleString()],
      ['Lines', lines.length.toLocaleString()], ['Blank lines', lines.filter(l => !l.trim()).length.toLocaleString()], ['Sentences', sentences.toLocaleString()],
      ['Reading time', rt], ['Longest line', `${Math.max(0, ...lines.map(l => l.length)).toLocaleString()} chars`]];
    if (top) rows.push(['Most used words', top]);
    return rows.map(([k, v]) => k.padEnd(24) + v).join('\n');
  }
  const cleanText = raw => raw.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

  function table(rows, cap = 500) {
    const [head, ...body] = rows, n = Math.max(...rows.map(r => r.length));
    const cell = (t, c) => `<${t}>${esc(String(c ?? ''))}</${t}>`;
    return `<div class="tbl"><table><thead><tr>${Array.from({ length: n }, (_, k) => cell('th', head[k])).join('')}</tr></thead><tbody>${body.slice(0, cap).map(r => `<tr>${Array.from({ length: n }, (_, k) => cell('td', r[k])).join('')}</tr>`).join('')}</tbody></table>${body.length > cap ? `<p class="tbl-more">Showing ${cap.toLocaleString()} of ${body.length.toLocaleString()} rows. Open a CSV tool for all of them.</p>` : ''}</div>`;
  }

  function detect(raw) {
    const s = raw.trim();
    if (!s) return 'empty';
    if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(s)) return 'b64img';
    if (/^[\[{]/.test(s)) {
      if (tryJSON(s).ok) return 'json';
      if (tryJSON(json5ToJSON(s)).ok) return 'json5';
      return 'json'; // looks like JSON but broken: the JSON error is the most useful thing to show
    }
    if (parseDate(s)) return 'date'; // before bare numbers
    { const ls = s.split(/\r?\n/).map(l => l.trim()).filter(Boolean); const n = ls.filter(parseDate).length; if (ls.length <= 5000 && n >= 2 && (n === ls.length || (ls.length >= 4 && n / ls.length >= 0.75))) return 'dates'; } // a header or a stray line is allowed // a 10- or 13-digit epoch is a time, not JSON
    if (/^"(?:\\.|[^"\\])*"$|^-?\d+(\.\d+)?$|^(true|false|null)$/.test(s)) return 'json';
    if (/^</.test(s)) return /^<!doctype html|<(html|head|body|div|span|p|a|ul|ol|li|section|main|header|footer|nav|img|button|form|table|h[1-6])\b/i.test(s) ? 'html' : 'xml';
    if (/^(select|insert\s+into|update|delete\s+from|create\s+table|alter\s+table|with\s+\w+\s+as|drop\s+table)\b/i.test(s)) return 'sql';
    { const ls = s.split(/\r?\n/).map(l => l.trim()).filter(Boolean); if (ls.length <= 500 && ls.every(isMath)) return 'math'; }
    if (isCode(s)) return 'code'; // before Markdown: a "# comment" or "#include" is not a heading
    const compact = s.replace(/\s+/g, '');
    if (/^[A-Za-z0-9+/]+={0,2}$/.test(compact) && compact.length >= 8 && compact.length % 4 === 0 && /[A-Z]/.test(compact) && /[a-z0-9]/.test(compact)) {
      try { const t = b64decode(s); if (/^[\t\n\r\x20-\x7e\u00a0-\uffff]*$/.test(t)) return 'b64'; } catch (e) { /* not base64 */ }
    }
    const lines = s.split(/\r?\n/).filter(l => l.trim());
    if (/^#{1,6}\s|^\s*[-*]\s+\S|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|^```/m.test(s) && !/^\s*[\w"'-]+:\s/.test(lines[0])) return 'md';
    if (lines.length >= 2) {
      const commas = lines.map(l => (l.match(/,/g) || []).length);
      if (commas[0] >= 1 && commas.every(c => c === commas[0]) && !/:\s/.test(lines[0])) return 'csv';
      if (lines.every(l => /^\s*(- |-$|[\w"'.-][^:]*:(\s|$))/.test(l))) { try { parseYAML(s); return 'yaml'; } catch (e) { /* fall through */ } }
    }
    if (lines.length === 1 && /^[\w"'.-][^:\n]*:\s+\S/.test(s)) return 'yaml';
    return 'text';
  }

  // Returns { views: [{ id, label, text?, html?, image? }] } or { error }. Async because SHA-256 uses SubtleCrypto.
  async function transform(fmt, raw, opts = {}) {
    const s = raw.trim();
    const j = v => JSON.stringify(v, null, 2);
    try {
      switch (fmt) {
        case 'json': {
          const r = tryJSON(s); if (!r.ok) return { error: r.e.message };
          const views = [{ id: 'pretty', label: 'Formatted', text: j(r.v) }, { id: 'min', label: 'Minified', text: JSON.stringify(r.v) }, { id: 'yaml', label: '→ YAML', text: toYAML(r.v) }];
          try { views.push({ id: 'csv', label: '→ CSV', text: toCSV(r.v) }); } catch (e) { /* only arrays of objects convert */ }
          return { views };
        }
        case 'json5': { const v = JSON.parse(json5ToJSON(s)); return { views: [{ id: 'pretty', label: 'As JSON', text: j(v) }, { id: 'min', label: 'Minified', text: JSON.stringify(v) }] }; }
        case 'yaml': { const v = parseYAML(s); return { views: [{ id: 'json', label: '→ JSON', text: j(v) }, { id: 'yaml', label: 'Normalised', text: toYAML(v) }] }; }
        case 'html': return { views: [{ id: 'preview', label: 'Preview', frame: s }, { id: 'pretty', label: 'Formatted', text: formatMarkup(s) }] };
        case 'xml': {
          if (fmt === 'xml' && typeof DOMParser !== 'undefined') { const doc = new DOMParser().parseFromString(s, 'application/xml'); const pe = doc.querySelector('parsererror'); if (pe) return { error: (pe.textContent || 'Malformed XML').split('\n')[0] }; }
          return { views: [{ id: 'pretty', label: 'Formatted', text: formatMarkup(s) }] };
        }
        case 'sql': return { views: [{ id: 'pretty', label: 'Formatted', text: formatSQL(s) }] };
        case 'csv': {
          const d = delimOf(s), rows = csvRows(s, d), v = parseCSV(s, d);
          if (!rows.length) return { error: 'No rows found.' };
          const md = rows.map((r, k) => '| ' + r.map(c => c.replace(/\|/g, '\\|')).join(' | ') + ' |' + (k === 0 ? '\n|' + r.map(() => ' --- |').join('') : '')).join('\n');
          return { views: [{ id: 'table', label: `Table · ${(rows.length - 1).toLocaleString()} rows`, html: table(rows) }, { id: 'json', label: '→ JSON', text: j(v) }, { id: 'yaml', label: '→ YAML', text: toYAML(v) }, { id: 'mdtable', label: '→ Markdown', text: md }] };
        }
        case 'math': {
          const ls = s.split(/\r?\n/).map(l => l.trim()).filter(Boolean), res = ls.map(l => { try { return calc(l); } catch (e) { return e; } });
          if (res.every(r => r instanceof Error)) return { error: res[0].message };
          const w = Math.max(...ls.map(l => l.length)), nums = res.filter(r => typeof r === 'number' && Number.isFinite(r));
          const views = [{ id: 'result', label: ls.length > 1 ? 'Results' : 'Result', text: ls.map((l, k) => res[k] instanceof Error ? `${l.padEnd(w)}  → ${res[k].message}` : `${l.padEnd(w)}  = ${fmtNum(res[k])}`).join('\n') }];
          if (nums.length > 1) views.push({ id: 'total', label: 'Total', text: [['Sum of results', nums.reduce((a, b) => a + b, 0)], ['Average', nums.reduce((a, b) => a + b, 0) / nums.length], ['Smallest', Math.min(...nums)], ['Largest', Math.max(...nums)]].map(([k, v]) => k.padEnd(16) + fmtNum(v)).join('\n') });
          const one = nums.length === 1 ? nums[0] : null;
          if (one !== null) views.push({ id: 'forms', label: 'Other forms', text: [['Exact value', String(one)], ['Rounded (2 dp)', one.toFixed(2)], ['Scientific', one.toExponential(6)], ...(Number.isSafeInteger(one) ? [['Hex', (one < 0 ? '-0x' : '0x') + Math.abs(one).toString(16)], ['Binary', (one < 0 ? '-0b' : '0b') + Math.abs(one).toString(2)]] : []), ['As a percentage', fmtNum(one * 100) + '%']].map(([k, v]) => k.padEnd(16) + v).join('\n') });
          return { views };
        }
        case 'code': {
          const lang = opts.lang || codeLang(s) || 'Code';
          return { views: [{ id: 'code', label: lang, text: raw.replace(/\r\n?/g, '\n') }, { id: 'stats', label: 'Stats', text: textStats(raw) }] };
        }
        case 'dates': {
          const ls = s.split(/\r?\n/).map(l => l.trim()).filter(Boolean), ds = ls.map(parseDate);
          const bad = ls.filter((l, k) => !ds[k]);
          if (bad.length === ls.length) return { error: 'None of these lines is a date this box can read.' };
          const ok = ls.map((l, k) => [l, ds[k]]).filter(([, d]) => d);
          const head = ['Input', zoneOf(opts.tz), 'ISO 8601 (UTC)', 'Unix seconds', 'Relative'];
          const rows = [head, ...ls.map((l, k) => ds[k] ? [l, zoned(ds[k], opts.tz, opts.dateFmt), ds[k].toISOString(), String(Math.floor(ds[k].getTime() / 1000)), ago(ds[k])] : [l, 'not a date', '', '', ''])];
          const sorted = ok.slice().sort((a, b) => a[1] - b[1]), span = sorted.length > 1 ? Math.round((sorted[sorted.length - 1][1] - sorted[0][1]) / 86400000) : 0;
          return { note: dateNote(opts.tz, opts.dateFmt), views: [
            { id: 'table', label: `${ok.length} dates`, html: table(rows) },
            { id: 'iso', label: 'ISO 8601', text: ok.map(([, d]) => d.toISOString()).join('\n') },
            { id: 'unix', label: 'Unix seconds', text: ok.map(([, d]) => String(Math.floor(d.getTime() / 1000))).join('\n') },
            { id: 'utc', label: 'UTC', text: ok.map(([, d]) => d.toUTCString()).join('\n') },
            { id: 'sorted', label: 'Sorted', text: sorted.map(([l, d]) => d.toISOString() + '  ' + l).join('\n') + `\n\nEarliest to latest: ${span.toLocaleString()} day${span === 1 ? '' : 's'}${bad.length ? ` · ${bad.length} line${bad.length > 1 ? 's' : ''} skipped (not a date)` : ''}` },
          ] };
        }
        case 'md': { const h = renderMarkdown(s); return { views: [{ id: 'preview', label: 'Preview', html: h }, { id: 'html', label: 'HTML source', text: h }] }; }
        case 'b64img': return { views: [{ id: 'img', label: 'Image', image: s }] };
        case 'b64': return { views: [{ id: 'decoded', label: 'Decoded', text: b64decode(s) }] };
        case 'date': {
          const d = parseDate(s); if (!d) return { error: 'Not a date this box can read. Try the Timestamp Converter.' };
          const ms = d.getTime(), zone = zoneOf(opts.tz), mine = zoned(d, opts.tz, opts.dateFmt);
          const rows = [[zone, mine], ['ISO 8601 (UTC)', d.toISOString()], ['UTC', d.toUTCString()], ['Unix seconds', String(Math.floor(ms / 1000))], ['Unix ms', String(ms)], ['Relative', ago(d)]];
          const w = Math.max(...rows.map(([k]) => k.length)) + 2;
          return { note: dateNote(opts.tz, opts.dateFmt), views: [
            { id: 'all', label: 'Converted', text: rows.map(([k, v]) => k.padEnd(w) + v).join('\n') },
            { id: 'mine', label: zone, text: mine },
            { id: 'iso', label: 'ISO 8601', text: d.toISOString() },
            { id: 'unix', label: 'Unix seconds', text: String(Math.floor(ms / 1000)) },
            { id: 'ms', label: 'Unix ms', text: String(ms) },
            { id: 'utc', label: 'UTC', text: d.toUTCString() },
          ] };
        }
        case 'text': {
          // a file's text is shown as it is; pasted text gets stats and a cleaned copy, with the hash last
          if (opts.file) return { views: [{ id: 'plain', label: 'Text', text: raw }, { id: 'stats', label: 'Stats', text: textStats(raw) }, { id: 'clean', label: 'Cleaned', text: cleanText(raw) }] };
          const bytes = new TextEncoder().encode(raw);
          const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
          let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
          return { views: [{ id: 'stats', label: 'Stats', text: textStats(raw) }, { id: 'clean', label: 'Cleaned', text: cleanText(raw) }, { id: 'sha', label: 'SHA-256', text: hash }, { id: 'b64', label: 'Base64', text: btoa(bin) }] };
        }
      }
    } catch (e) { return { error: e.message }; }
    return { error: 'Unknown format' };
  }

  const api = { detect, parseDate, transform, codeLang, calc, zoned, DATE_FORMATS, FORMATS, esc, parseYAML, toYAML, toCSV, parseCSV, json5ToJSON, formatSQL, formatMarkup };
  if (typeof module !== 'undefined') module.exports = api; else root.DST = api;
// globalThis, not window: the build turns "typeof window" into a constant, and this file also runs in the table worker, which has no window
})(globalThis);
