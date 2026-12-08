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
    text:   { label: 'Plain text', tool: '/tools/hash-generator',        name: 'SHA-256 Hash' }
  };

  // A single line that is a date: ISO 8601, 12/31/2024, 2024/12/31, "May 1, 2024", "Mon, 01 Jan 2024 10:00 GMT",
  // a JS Date string, or a 10/13-digit epoch. Returns the Date, or null. Free text that merely contains a date is not one.
  const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i;
  const SLASH_DATE = /^(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}\/\d{1,2}\/\d{1,2})([ T]\d{1,2}:\d{2}(:\d{2})?)?$/;
  const NAMED_DATE = new RegExp('^((mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\\s+)?(\\d{1,2}\\s+' + MONTH + '|' + MONTH + '\\s+\\d{1,2}(st|nd|rd|th)?,?)\\s+\\d{4}\\b', 'i');
  function parseDate(raw) {
    const s = raw.trim();
    if (!s || s.length > 80 || /\n/.test(s)) return null;
    if (/^\d{10}$/.test(s)) return new Date(+s * 1000);
    if (/^\d{13}$/.test(s)) return new Date(+s);
    let t;
    if (ISO_DATE.test(s)) t = s.replace(' ', 'T').replace(/\s+(?=Z|[+-]\d)/i, '');
    else if (SLASH_DATE.test(s) || NAMED_DATE.test(s)) t = s.replace(/(\d)(st|nd|rd|th)\b/i, '$1').replace(/\s*\([^)]*\)\s*$/, '');
    else return null;
    const d = new Date(t);
    return isNaN(d.getTime()) ? null : d;
  }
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

  function parseCSV(s) {
    const rows = [[]]; let f = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"' && s[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { rows[rows.length - 1].push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; rows[rows.length - 1].push(f); f = ''; rows.push([]); }
      else f += c;
    }
    rows[rows.length - 1].push(f);
    const clean = rows.filter(r => r.some(x => x !== ''));
    const [head, ...body] = clean;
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

  function detect(raw) {
    const s = raw.trim();
    if (!s) return 'empty';
    if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(s)) return 'b64img';
    if (/^[\[{]/.test(s)) {
      if (tryJSON(s).ok) return 'json';
      if (tryJSON(json5ToJSON(s)).ok) return 'json5';
      return 'json'; // looks like JSON but broken: the JSON error is the most useful thing to show
    }
    if (parseDate(s)) return 'date'; // before bare numbers: a 10- or 13-digit epoch is a time, not JSON
    if (/^"(?:\\.|[^"\\])*"$|^-?\d+(\.\d+)?$|^(true|false|null)$/.test(s)) return 'json';
    if (/^</.test(s)) return /^<!doctype html|<(html|head|body|div|span|p|a|ul|ol|li|section|main|header|footer|nav|img|button|form|table|h[1-6])\b/i.test(s) ? 'html' : 'xml';
    if (/^(select|insert\s+into|update|delete\s+from|create\s+table|alter\s+table|with\s+\w+\s+as|drop\s+table)\b/i.test(s)) return 'sql';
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
  async function transform(fmt, raw) {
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
        case 'xml': case 'html': {
          if (fmt === 'xml' && typeof DOMParser !== 'undefined') { const doc = new DOMParser().parseFromString(s, 'application/xml'); const pe = doc.querySelector('parsererror'); if (pe) return { error: (pe.textContent || 'Malformed XML').split('\n')[0] }; }
          return { views: [{ id: 'pretty', label: 'Formatted', text: formatMarkup(s) }] };
        }
        case 'sql': return { views: [{ id: 'pretty', label: 'Formatted', text: formatSQL(s) }] };
        case 'csv': { const v = parseCSV(s); return { views: [{ id: 'json', label: '→ JSON', text: j(v) }, { id: 'yaml', label: '→ YAML', text: toYAML(v) }] }; }
        case 'md': { const h = renderMarkdown(s); return { views: [{ id: 'preview', label: 'Preview', html: h }, { id: 'html', label: 'HTML source', text: h }] }; }
        case 'b64img': return { views: [{ id: 'img', label: 'Image', image: s }] };
        case 'b64': return { views: [{ id: 'decoded', label: 'Decoded', text: b64decode(s) }] };
        case 'date': {
          const d = parseDate(s); if (!d) return { error: 'Not a date this box can read. Try the Timestamp Converter.' };
          const ms = d.getTime(), local = d.toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'long' });
          const rows = [['ISO 8601', d.toISOString()], ['UTC', d.toUTCString()], ['Your time zone', local], ['Unix seconds', String(Math.floor(ms / 1000))], ['Unix ms', String(ms)], ['Relative', ago(d)]];
          return { views: [
            { id: 'all', label: 'Converted', text: rows.map(([k, v]) => k.padEnd(16) + v).join('\n') },
            { id: 'iso', label: 'ISO 8601', text: d.toISOString() },
            { id: 'unix', label: 'Unix seconds', text: String(Math.floor(ms / 1000)) },
            { id: 'ms', label: 'Unix ms', text: String(ms) },
            { id: 'utc', label: 'UTC', text: d.toUTCString() },
          ] };
        }
        case 'text': {
          const bytes = new TextEncoder().encode(raw);
          const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
          let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
          return { views: [{ id: 'sha', label: 'SHA-256', text: hash }, { id: 'b64', label: 'Base64', text: btoa(bin) }] };
        }
      }
    } catch (e) { return { error: e.message }; }
    return { error: 'Unknown format' };
  }

  const api = { detect, transform, FORMATS, esc, parseYAML, toYAML, toCSV, parseCSV, json5ToJSON, formatSQL, formatMarkup };
  if (typeof module !== 'undefined') module.exports = api; else root.DST = api;
})(typeof window !== 'undefined' ? window : globalThis);
