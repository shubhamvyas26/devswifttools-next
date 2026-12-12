// Self-check for micro.ts. Run: node --experimental-strip-types src/lib/tools/micro.check.ts
import assert from 'node:assert/strict';
import { MODULES, MODULE_OF } from './registry.ts';
import { isFileTool, type Micro } from './types.ts';
import { sampleFor, parseCsv, detectDelimiter, toCsv, minifySql, minifyCss, minifyHtml, base32, unbase32, toBigInt, toRoman, fromRoman, parseDuration, isoDuration, businessDays, parseDay, isoWeek, markdownToc, redact, stats } from './micro.ts';

const TEXT = Object.fromEntries(Object.values(MODULES).flatMap((m) => Object.entries(m)).filter(([, t]) => !isFileTool(t))) as Record<string, Micro>;
const run = (slug: string, input: string, mode?: string, args?: string[], input2?: string) => {
  const t = TEXT[slug];
  return t.run(input, { mode: mode ?? t.modes?.[0] ?? '', args: args ?? (t.args ?? []).map(([, d]) => d), input2: input2 ?? t.input2?.sample });
};
const pending: Promise<void>[] = [];

// Every tool runs its own sample (or its defaults, for generators) without throwing: in its first mode always,
// and in every mode for generators and two-way tools. Other modes may reject the sample (Numbers vs words).
for (const [slug, t] of Object.entries(TEXT)) {
  for (const mode of t.modes ?? ['']) {
    if (mode !== (t.modes?.[0] ?? '') && !t.noInput && !t.twoWay) continue;
    const input = t.noInput ? '' : sampleFor(t, mode);
    const out = run(slug, input, mode);
    // the preview gets the same options the page passes, input included
    const preview = (o: string) => t.preview && assert.match(t.preview(o, { mode, args: (t.args ?? []).map(([, d]) => d), input }), /<\w/, `${slug} preview`);
    if (out instanceof Promise) { pending.push(out.then((o) => { assert.equal(typeof o, 'string', slug); preview(o); }, (e) => assert.fail(`${slug} (${mode}): ${e.message}`))); continue; }
    assert.equal(typeof out, 'string', slug);
    assert.ok(out.length > 0, `${slug} [${mode}] produced nothing for its sample`);
    preview(out);
  }
}

// CSV
assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi"""\n'), [['a', 'b'], ['x, y', 'say "hi"']]);
assert.deepEqual(parseCsv('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
assert.throws(() => parseCsv('a\n"open'), /never closed/);
// blank one-column rows are data; only the final newline is dropped
assert.deepEqual(parseCsv('note\nhi\n\nbye\n'), [['note'], ['hi'], [''], ['bye']]);
assert.deepEqual(parseCsv('a\r\nb\rc'), [['a'], ['b'], ['c']]);
assert.deepEqual(parseCsv('﻿id,name\n1,x'), [['id', 'name'], ['1', 'x']]);
assert.deepEqual(parseCsv(''), []);
// speed: 200k rows x 5 columns, quoted commas every 10th row
{
  const big = ['a,b,c,d,e', ...Array.from({ length: 200_000 }, (_, i) => (i % 10 ? `${i},x${i},y,z,${i * 2}` : `${i},"q, ${i}",y,z,${i * 2}`))].join('\n');
  const t0 = performance.now();
  const rows = parseCsv(big, ',');
  const ms = performance.now() - t0;
  assert.equal(rows.length, 200_001);
  assert.deepEqual(rows[1], ['0', 'q, 0', 'y', 'z', '0']);
  assert.deepEqual(rows[200_000], ['199999', 'x199999', 'y', 'z', '399998']);
  console.log(`parseCsv 200k rows: ${ms.toFixed(0)} ms`);
  assert.ok(ms < 1500, `parseCsv took ${ms.toFixed(0)} ms (budget 1500)`);
}
// ...but in a multi-column file a blank line is not a row
assert.deepEqual(parseCsv('a,b\n1,2\n\n3,4\n\n'), [['a', 'b'], ['1', '2'], ['3', '4']]);
assert.deepEqual(parseCsv('a,b\r\n1,2\r\n\r\n'), [['a', 'b'], ['1', '2']]);
// delimiters inside quotes don't count
assert.equal(detectDelimiter('id,desc\n1,"a;b;c;d;e"\n2,"f;g;h;i"'), ',');
assert.equal(detectDelimiter('a;b;c\n1;2;3\n4;5;6'), ';');
assert.equal(detectDelimiter('a\tb\n"x, y, z"\t2'), '\t');
assert.equal(detectDelimiter('single'), ',');
assert.equal(toCsv([['a b', 'c,d', 'e"f']]), 'a b,"c,d","e""f"');
assert.equal(run('csv-to-tsv', 'a,b\n"x, y",2'), 'a\tb\nx, y\t2');
assert.match(run('csv-validator', 'a,a\n1') as string, /Duplicate headers: a[\s\S]*Row 2: 1 fields/);
assert.equal(run('csv-duplicates', 'id\n1\n1\n2'), 'id\n1\n2');
assert.match(run('csv-to-sql', 'id,n\n1,O\'B', 'CREATE + INSERT') as string, /"?id"? INTEGER[\s\S]*\(1, 'O''B'\)/);

// CSV -> JSON: text by default, conversion only when lossless
const j = (s: string, args?: string[]) => JSON.parse(run('csv-to-json', s, undefined, args) as string);
assert.deepEqual(j('id,amt\n00123,1e5\n0x1A,12345678901234567890'), [{ id: '00123', amt: '1e5' }, { id: '0x1A', amt: '12345678901234567890' }]);
assert.deepEqual(j('n,ok,z,d\n42,true,null,1.50', ['Auto', '1', '', '']), [{ n: 42, ok: true, z: null, d: '1.50' }]);
assert.deepEqual(j('a,b\n  x ,', ['Auto', '', '1', '1']), [{ a: 'x', b: null }]);
assert.deepEqual(j('a,b\n  x ,'), [{ a: '  x ', b: '' }]);
assert.deepEqual(j('addr,n\n"1 Main St\nFlat 2",1\r\n'), [{ addr: '1 Main St\nFlat 2', n: '1' }]);
assert.deepEqual(j('a;b\n1;2'), [{ a: '1', b: '2' }]);
assert.deepEqual(j('x;y\n1,5;2', ['Semicolon', '', '', '']), [{ x: '1,5', y: '2' }]);
assert.deepEqual(j('a,b\n1'), [{ a: '1', b: '' }]);
assert.deepEqual(j('id,name'), []);

// JSON -> CSV: nested objects flatten to dotted columns
const c = (s: string, args?: string[]) => run('json-to-csv', s, undefined, args);
assert.equal(c('[{"user":{"name":"A","tags":["x","y"]},"id":"007"}]'), 'user.name,user.tags,id\nA,"[""x"",""y""]",007');
assert.equal(c('[{"user":{"name":"A"}}]', ['Keep as JSON', 'Comma']), 'user\n"{""name"":""A""}"');
assert.equal(c('[{"a":1},{"b":2}]'), 'a,b\n1,\n,2');
assert.equal(c('[{"a":"x;y","b":null}]', ['Flatten', 'Semicolon']), 'a;b\n"x;y";');
assert.equal(c('{"a":1}'), 'a\n1');
assert.throws(() => c('[1,2]'), /objects/);

// CSV -> SQL: batches and dialects
const sql = (s: string, args: string[], mode = 'INSERT') => run('csv-to-sql', s, mode, args) as string;
const many = 'id\n' + Array.from({ length: 1500 }, (_, i) => i).join('\n');
assert.equal((sql(many, ['t', 'PostgreSQL', '500']).match(/INSERT INTO/g) ?? []).length, 3);
assert.equal((sql(many, ['t', 'SQL Server', '5000']).match(/INSERT INTO/g) ?? []).length, 2);
assert.match(sql('my col,n\n1,2', ['t', 'MySQL', '500']), /INSERT INTO t \(`my col`, n\)/);
assert.match(sql('my col,n\n1,2', ['t', 'SQL Server', '500']), /INSERT INTO t \(\[my col\], n\)/);
assert.match(sql('my col,n\n1,2', ['t', 'PostgreSQL', '500']), /INSERT INTO t \("my col", n\)/);
assert.match(sql('b\ntrue', ['t', 'SQL Server', '500'], 'CREATE + INSERT'), /b BIT[\s\S]*\(1\)/);
assert.match(sql('b\ntrue', ['t', 'SQLite', '500'], 'CREATE + INSERT'), /b INTEGER[\s\S]*\(1\)/);
assert.match(sql('p\nC:\\new', ['t', 'MySQL', '500']), /\('C:\\\\new'\)/);
assert.match(sql('p\n東京', ['t', 'SQL Server', '500']), /\(N'東京'\)/);
assert.match(sql('p\nC:\\new', ['t', 'PostgreSQL', '500']), /\('C:\\new'\)/);

// every CSV tool waits for a pause in typing instead of re-parsing on each key
for (const [m, ts] of Object.entries(MODULES)) for (const [slug, t] of Object.entries(ts))
  if (/csv|tsv/.test(slug) && 'run' in t) assert.ok((t as Micro).slow, `${m}:${slug} must be slow`);

// minifiers keep strings intact
assert.equal(minifySql("SELECT a ,  b -- c\nFROM t WHERE x = 'a  -- b'"), "SELECT a,b FROM t WHERE x='a  -- b'");
assert.equal(minifyCss('.a , .b:hover { color : red ; content: "x  y" ; }'), '.a,.b:hover{color:red;content:"x  y"}');
assert.equal(minifyHtml('<p>  a  </p>\n<pre> x  y </pre>'), '<p> a </p><pre> x  y </pre>');

// encodings round-trip
assert.equal(base32('foobar'), 'MZXW6YTBOI======');
assert.equal(unbase32('MZXW6YTBOI======'), 'foobar');
assert.equal(run('hex-decoder', run('hex-encoder', 'héllo 世界') as string), 'héllo 世界');
assert.equal(run('binary-converter', 'Hi', 'Text → binary'), '01001000 01101001');
assert.equal(run('binary-converter', '01001000 01101001', 'Binary → text'), 'Hi');
assert.throws(() => run('binary-converter', '0100100', 'Binary → text'), /whole number of bytes/);
assert.equal(run('rot13', 'Hello, World'), 'Uryyb, Jbeyq');
assert.equal(run('rot13', run('rot13', 'Zz Aa') as string), 'Zz Aa');
assert.equal(run('morse-code', 'SOS HI'), '... --- ... / .... ..');
assert.equal(run('morse-code', '... --- ... / .... ..', 'Morse → text'), 'SOS HI');
assert.equal(run('unicode-converter', 'é😀'), '\\u00E9\\u{1F600}');
assert.equal(run('unicode-converter', '\\u00E9\\u{1F600}\\x41', 'Escapes → text'), 'é😀A');
assert.equal(run('code-point-converter', 'U+0041 U+1F600', 'U+ → text'), 'A😀');
assert.equal(run('html-entities', '<a href="x">é</a>', 'Non-ASCII too'), '&lt;a href=&quot;x&quot;&gt;&#xE9;&lt;/a&gt;');
assert.equal(run('html-decode', '&lt;b&gt; &amp;amp; &#x2713; &bogus;'), '<b> &amp; ✓ &bogus;');

// numbers
assert.equal(toBigInt('0xff', 'auto'), 255n);
assert.equal(toBigInt('ff', 16), 255n);
assert.equal(toBigInt('18446744073709551615', 10), 18446744073709551615n);
assert.throws(() => toBigInt('12', 2), /not a base-2 digit/);
assert.equal(toRoman(1994), 'MCMXCIV');
assert.equal(fromRoman('mcmxciv'), 1994);
assert.throws(() => fromRoman('IIII'), /did you mean IV/);
assert.match(run('ip-converter', '192.168.1.10') as string, /integer  3232235786[\s\S]*hex      0xC0A8010A/);
assert.match(run('ip-converter', '255.255.255.255') as string, /integer  4294967295/);
assert.match(stats('1 2 3 4'), /Mean {18}2\.5\nMedian {16}2\.5/);
assert.match(stats('2 4 4 4 5 5 7 9'), /SD \(population\)\s+2\n/);

// JSON
assert.equal(run('json-sort-keys', '{"b":1,"a":{"d":1,"c":2}}'), '{\n  "a": {\n    "c": 2,\n    "d": 1\n  },\n  "b": 1\n}');
const flat = run('json-flatten', '{"a":{"b":[1,{"c":2}]},"e":{}}') as string;
assert.deepEqual(JSON.parse(flat), { 'a.b.0': 1, 'a.b.1.c': 2, e: {} });
assert.deepEqual(JSON.parse(run('json-unflatten', '{"a.b.0":1,"a.b.1.c":2}') as string), { a: { b: [1, { c: 2 }] } });
assert.throws(() => run('json-unflatten', '{"__proto__.x":1}'), /not allowed/);
assert.equal(run('json-unescape', run('json-escape', 'a "q"\n\\') as string), 'a "q"\n\\');

// web
assert.equal(run('url-cleaner', 'https://x.io/p?id=1&utm_source=a&fbclid=b#top'), 'https://x.io/p?id=1#top');
assert.equal(run('url-cleaner', 'https://x.io/p?utm_source=a'), 'https://x.io/p');
assert.equal(run('utm-cleaner', 'https://x.io/?fbclid=b&utm_medium=c'), 'https://x.io/?fbclid=b');
assert.deepEqual(JSON.parse(run('query-string-parser', '?a=1&a=2&b=x%20y', 'JSON') as string), { a: ['1', '2'], b: 'x y' });
assert.match(run('github-url-parser', 'https://github.com/o/r/blob/main/src/a.ts') as string, /raw {5}https:\/\/raw\.githubusercontent\.com\/o\/r\/main\/src\/a\.ts/);
assert.match(run('github-url-parser', 'git@github.com:o/r.git') as string, /owner   o\n  repo    r\n/);
assert.equal(run('slug-generator', 'Ça va? Rock & Roll!'), 'ca-va-rock-and-roll');
assert.equal(run('git-branch-name', 'PROJ-1 Fix the bug'), 'feature/proj-1-fix-the-bug');

// text
assert.equal(run('remove-duplicate-lines', 'a\nA\na', 'Ignore case'), 'a');
assert.equal(run('sort-lines', 'item10\nitem2\nitem1', 'Natural'), 'item1\nitem2\nitem10');
assert.equal(run('find-replace', 'Cat cat', 'Ignore case', ['cat', '$&dog']), '$&dog $&dog');
assert.equal(run('find-replace', 'a1b22', 'Regex', ['\\d+', '#']), 'a#b#');
assert.equal(run('extract-emails', 'x a@b.co y a@b.co c.d+e@f.io'), 'a@b.co\nc.d+e@f.io');
assert.equal(run('extract-urls', 'see https://a.io/x?y=1. and (http://b.io)'), 'https://a.io/x?y=1\nhttp://b.io');
assert.equal(run('extract-hashtags', '#one #two #one a#b &#39; #3d #123'), '#one\n#two\n#3d');
assert.equal(run('extract-mentions', '@ada hi x@y.com @bob'), '@ada\n@bob');
assert.equal(run('line-numbers', run('line-numbers', 'a\nb') as string, 'Remove'), 'a\nb');
assert.equal(run('strip-html-tags', '<p>a &amp; b</p><script>x()</script><p>c</p>'), 'a & b\nc');
assert.equal(run('smart-quotes', '“It’s”'), '"It\'s"');
assert.equal(redact('mail a@b.io card 4242 4242 4242 4242 not 1234 5678 9012 3456', true), 'mail [EMAIL] card [CARD] not [NUMBER]');
assert.equal(markdownToc('## A\n```\n# no\n```\n### B c\n## A'), '- [A](#a)\n  - [B c](#b-c)\n- [A](#a-1)');
assert.match(run('text-analyzer', 'One two. Three four five!') as string, /^Words {19}5\n[\s\S]*Sentences {15}2/);
assert.match(run('duplicate-word-finder', 'the the end') as string, /"the the"/);
assert.match(run('repeated-phrase-finder', 'a b c d. a b c d.') as string, /^2× {2}a b c d$/);

// time
assert.equal(parseDuration('1:30:00'), 5400);
assert.equal(parseDuration('1h 30m 10s'), 5410);
assert.equal(parseDuration('PT1H30M'), 5400);
assert.throws(() => parseDuration('soon'), /Cannot read/);
assert.equal(isoDuration(90061), 'P1DT1H1M1S');
assert.equal(isoDuration(0), 'PT0S');
assert.match(run('time-calculator', '1:30:00 + 45:00 - 0:10:30') as string, /= {2}2:04:30/);
assert.equal(businessDays(parseDay('2026-12-04'), parseDay('2026-12-11')), 5); // Fri to next Fri
assert.match(run('working-days', '2026-12-01\n2026-12-31', '', ['2026-12-25']) as string, /Working days {2}22\n/);
assert.match(run('add-days', '2026-12-04', 'Business days', ['1']) as string, /= {2}2026-12-07 \(Monday\)/);
assert.match(run('add-days', '2026-12-31', 'Calendar days', ['1']) as string, /2027-01-01/);
assert.deepEqual(isoWeek(parseDay('2027-01-03')), [2026, 53]);
assert.deepEqual(isoWeek(parseDay('2026-01-01')), [2026, 1]);
assert.match(run('date-difference', '2024-01-31\n2024-03-01') as string, /Days {6}30\n[\s\S]*Calendar  0 years 1 month 1 day/);
assert.equal(run('roman-numerals', '2026\nxlix'), '2026 = MMXXVI\nXLIX = 49');

// generators: shape and range
assert.match(run('nanoid-generator', '', '', ['10', '3', 'a-c']) as string, /^[abc]{10}\n[abc]{10}\n[abc]{10}$/);
assert.match(run('pin-generator', '', '', ['6', '2']) as string, /^\d{6}\n\d{6}$/);
assert.match(run('secret-generator', '', 'Base64URL', ['32', '1']) as string, /^[\w-]{43}$/);
const nums = (run('random-number', '', 'Unique, sorted', ['1', '5', '5']) as string).split('\n').map(Number);
assert.deepEqual(nums, [1, 2, 3, 4, 5]);
assert.throws(() => run('random-number', '', 'Unique', ['1', '3', '4']), /Only 3 unique/);

// case variants
assert.equal(run('snake-case', 'parseHTTPResponse\nuser id'), 'parse_http_response\nuser_id');
assert.equal(run('path-case', 'User Profile'), 'user/profile');

await Promise.all(pending);

// Catalogue and code agree: every catalogue entry has a page, every registry tool has a catalogue entry, no duplicates.
const { SITE_TOOLS, TOOL_GROUPS } = await import('../../data/site-tools.ts');
const { LOADERS } = await import('./loaders.ts');
const { existsSync } = await import('node:fs');
assert.deepEqual(Object.keys(LOADERS).sort(), Object.keys(MODULES).sort(), 'loaders.ts and registry.ts list different modules');
const all = Object.values(MODULES).flatMap((m) => Object.keys(m));
assert.deepEqual(all.filter((s, i) => all.indexOf(s) !== i), [], 'a slug is defined in two modules');
const hrefs = SITE_TOOLS.map((t) => t.href);
// Search: every tool is reachable by its name and by its own keywords (top 8 = what the ⌘K palette shows),
// so renaming a tool never hides it; keywords are required.
{ const { searchTools } = await import('../../data/site-tools.ts');
  for (const t of SITE_TOOLS) {
    assert.ok(t.keys.trim(), `${t.href}: needs search keywords`);
    for (const q of [t.name, t.keys]) assert.ok(searchTools(q).slice(0, 8).includes(t), `${t.href}: not in the top 8 for "${q}"`);
  }
  assert.equal(searchTools('sample')[0].href, '/tools/sample-data');
  assert.equal(searchTools('hash')[0].name, 'SHA-256 Hash', 'a whole word in the name beats part of one'); }
assert.deepEqual(hrefs.filter((h, i) => hrefs.indexOf(h) !== i), [], 'duplicate catalogue hrefs');
for (const h of hrefs) {
  const slug = h.replace('/tools/', '');
  const page = new URL(`../../app/tools/${slug}/page.tsx`, import.meta.url);
  assert.ok(MODULE_OF[slug] || existsSync(page), `${h} is in the catalogue but has no page`);
  assert.ok(!(MODULE_OF[slug] && existsSync(page)), `${h} is both hand-built and in the registry; the folder would win`);
}
for (const slug of Object.keys(MODULE_OF)) assert.ok(hrefs.includes(`/tools/${slug}`), `${slug} has no catalogue entry`);

console.log(`tools: all checks passed (${Object.keys(TEXT).length} text tools, ${all.length - Object.keys(TEXT).length} file tools, ${hrefs.length} catalogue entries)`);

// ---------- dev.ts / ref.ts ----------
{
  const { parseCurl, shellWords, sv, satisfies, cmp, bump, jsonDiff, inferSchema, sqlInsert, parseUA } = await import('./dev.ts');
  assert.deepEqual(shellWords(`curl -H 'a: b' "x\\"y" $'l1\\nl2' a\\ b`), ['curl', '-H', 'a: b', 'x"y', 'l1\nl2', 'a b']);
  const r = parseCurl(`curl 'https://x.io/a' -H 'Content-Type: application/json' --data-raw '{"a":1}' -sSLk`);
  assert.equal(r.method, 'POST'); assert.equal(r.body, '{"a":1}'); assert.ok(r.insecure);
  assert.equal(parseCurl('curl -G https://x.io -d q=1 -d p=2').url, 'https://x.io?q=1&p=2');
  assert.equal(parseCurl('curl -XPUT x.io').method, 'PUT');
  assert.equal(parseCurl('curl -I https://x.io').method, 'HEAD');
  assert.deepEqual(parseCurl('curl --json \'{"a":1}\' https://x.io').headers[0], ['Content-Type', 'application/json']);
  assert.throws(() => parseCurl('wget x'), /curl/);
  const fetchOut = run('curl-converter', `curl -X POST https://x.io -H 'Content-Type: application/json' -d '{"a":true}'`, 'fetch') as string;
  assert.match(fetchOut, /JSON\.stringify\(\{\n {4}"a": true/);
  assert.match(run('curl-converter', `curl https://x.io -u ann:p:w`, 'Python') as string, /auth=\("ann", "p:w"\)/);
  // npm range semantics
  const ok = (v: string, r: string) => satisfies(sv(v), r);
  assert.ok(ok('1.9.9', '^1.2.0') && !ok('2.0.0', '^1.2.0') && !ok('1.1.0', '^1.2.0'));
  assert.ok(ok('0.2.9', '^0.2.3') && !ok('0.3.0', '^0.2.3') && ok('0.0.3', '^0.0.3') && !ok('0.0.4', '^0.0.3'));
  assert.ok(ok('1.2.9', '~1.2.3') && !ok('1.3.0', '~1.2.3') && ok('1.9.0', '~1'));
  assert.ok(!ok('2.0.0-rc.1', '^1.2.0'), 'pre-releases of the next major are excluded');
  assert.ok(!ok('1.3.0-beta.2', '^1.2.0'), 'pre-releases need a comparator on the same tuple');
  assert.ok(ok('1.2.3-beta.3', '>=1.2.3-beta.2 <1.3.0'));
  assert.ok(ok('1.5.0', '1.2.3 - 2.3') && ok('2.3.9', '1.2.3 - 2.3') && !ok('2.4.0', '1.2.3 - 2.3'));
  assert.ok(ok('3.0.0', '<2 || >=3') && !ok('2.5.0', '<2 || >=3'));
  assert.ok(ok('1.2.0', '1.2.x') && ok('5.0.0', '*') && ok('1.2.3', '<=1.2.3') && !ok('1.2.4', '<=1.2.3'));
  assert.ok(cmp(sv('1.0.0-alpha'), sv('1.0.0-alpha.1')) < 0 && cmp(sv('1.0.0-alpha.beta'), sv('1.0.0-beta')) < 0 && cmp(sv('1.0.0-rc.1'), sv('1.0.0')) < 0 && cmp(sv('1.0.0-2'), sv('1.0.0-11')) < 0);
  const b = (v: string, k: string, id = '') => { const x = bump(sv(v), k, id); return `${x.M}.${x.m}.${x.p}${x.pre.length ? '-' + x.pre.join('.') : ''}`; };
  assert.equal(b('1.2.3', 'minor'), '1.3.0'); assert.equal(b('1.2.3-rc.1', 'patch'), '1.2.3'); assert.equal(b('2.0.0-rc.1', 'major'), '2.0.0');
  assert.equal(b('1.2.3', 'prerelease', 'rc'), '1.2.4-rc.0'); assert.equal(b('1.2.4-rc.0', 'prerelease', 'rc'), '1.2.4-rc.1'); assert.equal(b('1.2.4-beta.3', 'prerelease', 'rc'), '1.2.4-rc.0');
  // SQL quoting per dialect
  const q = (input: string, mode: string, dialect: string) => sqlInsert(input, { mode, args: ['app.users', dialect, '500', 'id'] });
  assert.equal(q('[{"id":1,"n":"O\'Brien","ok":true,"x":null}]', 'One per row', 'PostgreSQL'), `INSERT INTO "app"."users" ("id", "n", "ok", "x") VALUES (1, 'O''Brien', TRUE, NULL);`);
  assert.match(q('[{"id":1,"n":"a\\\\b"}]', 'One per row', 'MySQL'), /`id`.*'a\\\\b'/);
  assert.match(q('[{"id":1,"ok":false}]', 'One per row', 'SQL Server'), /\[id\].*VALUES \(1, 0\)/);
  assert.match(q('id,name\n1,Ada\n007,Bond', 'Multi-row', 'SQLite'), /\(1, 'Ada'\),\n {2}\('007', 'Bond'\)/);
  assert.match(q('[{"id":1,"n":"a"}]', 'Upsert', 'PostgreSQL'), /ON CONFLICT \("id"\) DO UPDATE SET\n {2}"n" = EXCLUDED\."n"/);
  assert.match(q('[{"id":1,"n":"a"}]', 'Upsert', 'MySQL'), /AS new\nON DUPLICATE KEY UPDATE/);
  assert.match(q('[{"id":1,"n":"a"}]', 'Upsert', 'SQL Server'), /^MERGE INTO/);
  assert.throws(() => sqlInsert('[{"a":1}]', { mode: 'Upsert', args: ['t', 'PostgreSQL', '1', 'id'] }), /Key column/);
  // JSON diff and schema
  assert.equal(jsonDiff({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 }, false), '✓ No differences (key order ignored).');
  assert.deepEqual(JSON.parse(jsonDiff({ a: 1, 'x/y': 2, l: [1, 2, 3] }, { a: 2, l: [1] }, true)),
    [{ op: 'remove', path: '/x~1y' }, { op: 'replace', path: '/a', value: 2 }, { op: 'remove', path: '/l/2' }, { op: 'remove', path: '/l/1' }]);
  assert.match(jsonDiff({ a: 1 }, { a: '1' }, false), /~ \$\.a: 1 → "1"/);
  const sch = inferSchema([{ id: 1, e: 'a@b.co' }, { id: 2.5, e: 'c@d.io', n: null }]) as { items: { properties: Record<string, { type: string; format?: string }>; required: string[] } };
  assert.equal(sch.items.properties.id.type, 'number'); assert.equal(sch.items.properties.e.format, 'email'); assert.deepEqual(sch.items.required, ['id', 'e']);
  // UA
  assert.match(parseUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'), /Edge 131\.0[\s\S]*Windows 10 or 11/);
  assert.match(parseUA('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1'), /Chrome 131\.0[\s\S]*WebKit \(all iOS[\s\S]*iOS 18\.1[\s\S]*Mobile/);
  assert.match(parseUA('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), /Bot {6}yes: Googlebot/);
  // ref
  assert.match(run('http-status', '', undefined, ['not found']) as string, /^404 {2}Not Found/);
  assert.match(run('mime-lookup', '', undefined, ['webp']) as string, /image\/webp/);
  assert.match(run('gitignore-generator', '', undefined, ['nodejs, py, nope']) as string, /^# Not found: nope[\s\S]*# node\nnode_modules\/[\s\S]*# python/);
  assert.match(run('ascii-table', '', undefined, ['0x41']) as string, /65 {2}0x41 {2}101 {2}1000001 {2}A/);
  const { REGEX_LIBRARY } = await import('./ref.ts');
  for (const [name, src, note] of REGEX_LIBRARY) assert.doesNotThrow(() => new RegExp(src, /u flag/.test(note) ? 'u' : ''), name);
  assert.throws(() => run('json-diff', '{"a":1}', 'Changes', [], 'nope'), /^Error: Changed JSON/);
}
console.log('dev.ts / ref.ts: exact checks passed');

// ---------- net.ts / crypto.ts ----------
{
  const { subnet, split, rangeToCidrs, aggregate, ip2n, v6, compress6, expand6, chmod } = await import('./net.ts');
  assert.match(subnet('192.168.1.130/26'), /Network {9}192\.168\.1\.128\/26[\s\S]*Broadcast {7}192\.168\.1\.191[\s\S]*Host range {6}192\.168\.1\.129 – 192\.168\.1\.190[\s\S]*Usable hosts {4}62\b[\s\S]*private/);
  assert.match(subnet('10.0.0.1 255.255.240.0'), /10\.0\.0\.0\/20/);
  assert.match(subnet('10.0.0.0/31'), /Usable hosts {4}2 \(point-to-point/);
  assert.throws(() => subnet('10.0.0.1/255.0.255.0'), /contiguous/);
  assert.match(split('10.0.0.0/22', 'Into N subnets', '3'), /^4 subnets of \/24[\s\S]*10\.0\.3\.0\/24/);
  assert.match(split('10.0.0.0/24', 'Hosts per subnet', '30'), /^8 subnets of \/27 · 30 usable/);
  assert.deepEqual(rangeToCidrs(ip2n('10.0.0.5'), ip2n('10.0.0.20')), ['10.0.0.5/32', '10.0.0.6/31', '10.0.0.8/29', '10.0.0.16/30', '10.0.0.20/32']);
  assert.deepEqual(rangeToCidrs(0, 0xffffffff), ['0.0.0.0/0']);
  assert.deepEqual(aggregate(['10.0.0.0/25', '10.0.0.128/25', '10.0.1.0/24', '10.0.0.7/32']), ['10.0.0.0/23']);
  assert.equal(compress6(v6('2001:0db8:0000:0000:0000:ff00:0042:8329')), '2001:db8::ff00:42:8329');
  assert.equal(compress6(v6('2001:db8:0:0:1:0:0:1')), '2001:db8::1:0:0:1', 'leftmost longest run');
  assert.equal(compress6(v6('2001:db8:0:1:1:1:1:1')), '2001:db8:0:1:1:1:1:1', 'a single zero group is not compressed');
  assert.equal(expand6(v6('::ffff:192.0.2.128')), '0000:0000:0000:0000:0000:ffff:c000:0280');
  assert.equal(compress6(v6('::')), '::'); assert.throws(() => v6('1::2::3'), /once/); assert.throws(() => v6('1:2:3:4:5:6:7:8:9'), /valid/);
  assert.match(run('ipv6-calculator', 'fe80::1%eth0') as string, /link-local/);
  assert.match(chmod('755'), /Symbolic {3}rwxr-xr-x[\s\S]*chmod u=rwx,g=rx,o=rx/);
  assert.match(chmod('-rw-r--r--'), /Octal {6}644/);
  assert.match(chmod('4755'), /rwsr-xr-x[\s\S]*setuid/);
  assert.match(chmod('1777'), /rwxrwxrwt[\s\S]*sticky[\s\S]*world-writable/);
  assert.match(chmod('u=rw,g=r,o='), /Octal {6}640/);
  assert.match(chmod('rwxr-x--T'), /Octal {6}1750/);

  const { hmac, totp, b32decode, b32encode, signJwt, verifyJwt, encryptText, decryptText, sshKey, passphrase, WORDS } = await import('./crypto.ts');
  const { enc, hex } = await import('./micro.ts');
  assert.equal(hex(await hmac('SHA-256', enc.encode('key'), enc.encode('The quick brown fox jumps over the lazy dog'))), 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
  // RFC 6238 appendix B vectors (8 digits)
  const k1 = enc.encode('12345678901234567890'), k256 = enc.encode('12345678901234567890123456789012'), k512 = enc.encode('1234567890123456789012345678901234567890123456789012345678901234');
  assert.equal(await totp(k1, 59, 8), '94287082'); assert.equal(await totp(k1, 1111111109, 8), '07081804'); assert.equal(await totp(k1, 20000000000, 8), '65353130');
  assert.equal(await totp(k256, 59, 8, 30, 'SHA-256'), '46119246'); assert.equal(await totp(k512, 59, 8, 30, 'SHA-512'), '90693936');
  assert.equal(b32encode(b32decode('JBSWY3DPEHPK3PXP')), 'JBSWY3DPEHPK3PXP');
  assert.throws(() => b32decode('ab1'), /not valid/);
  // jwt.io's well-known HS256 example
  const tok = await signJwt('{"sub":"1234567890","name":"John Doe","iat":1516239022}', 'HS256', 'your-256-bit-secret', '');
  assert.equal(tok.split('.')[2], 'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c');
  assert.match(await verifyJwt(tok, 'your-256-bit-secret'), /^✓/); assert.match(await verifyJwt(tok, 'nope'), /^✗/);
  const withExp = JSON.parse(atob((await signJwt('{"a":1}', 'HS512', 's', '1h', 1000)).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  assert.deepEqual(withExp, { iat: 1000, a: 1, exp: 4600 });
  const ct = await encryptText('héllo ✓', 'pw');
  assert.equal(await decryptText(ct, 'pw'), 'héllo ✓');
  await assert.rejects(decryptText(ct, 'wrong'), /Wrong password/);
  assert.notEqual(await encryptText('x', 'pw'), await encryptText('x', 'pw'), 'fresh salt and IV each time');
  assert.ok(WORDS.length >= 900, `wordlist has ${WORDS.length}`);
  assert.equal(passphrase(5, '-', false, false).split('-').length, 5);
  // OpenSSH keys parse with the real ssh-keygen when it is installed
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, chmodSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  let haveKeygen = true;
  try { execFileSync('ssh-keygen', ['-?'], { stdio: 'ignore' }); } catch (e) { haveKeygen = (e as { status?: number }).status !== undefined && (e as { code?: string }).code !== 'ENOENT'; }
  for (const type of ['Ed25519', 'RSA 3072']) {
    const out = await sshKey(type, 'test@x');
    const priv = out.slice(0, out.indexOf('-----END OPENSSH PRIVATE KEY-----') + 33) + '\n';
    const pub = out.split('\n\n')[1];
    if (!haveKeygen) continue;
    const dir = mkdtempSync(`${tmpdir()}/dst-`), f = `${dir}/k`;
    writeFileSync(f, priv); chmodSync(f, 0o600);
    assert.equal(execFileSync('ssh-keygen', ['-y', '-f', f]).toString().trim(), pub.replace(/ test@x$/, '').trim() + (execFileSync('ssh-keygen', ['-y', '-f', f]).toString().trim().endsWith('test@x') ? ' test@x' : ''), `${type} key derives the same public key`);
  }
  if (!haveKeygen) console.log('  (ssh-keygen not found: skipped OpenSSH round-trip)');
}
console.log('net.ts / crypto.ts: exact checks passed');

// ---------- design.ts / data.ts ----------
{
  const D = await import('./design.ts');
  const o = (args: string[], mode = '', input?: string) => ({ mode, args, input });
  assert.equal(D.clampCss(16, 32, 360, 1280).split('\n')[0], 'font-size: clamp(1rem, 0.6087rem + 1.7391vw, 2rem);');
  assert.match(D.clampCss(32, 16, 360, 1280), /clamp\(1rem, 2\.3913rem - 1\.7391vw, 2rem\)/);
  assert.throws(() => D.clampCss(16, 32, 1280, 360), /wider/);
  assert.equal(D.pxRem('font-size: 18px;\n40\nmargin: 0 auto', o(['16'])), 'font-size: 1.125rem;\n2.5rem\nmargin: 0 auto');
  assert.equal(D.pxRem('1.5rem\n2', o(['16'], 'rem → px')), '24px\n32px');
  assert.equal(D.viewport('320px', o(['1440', '900'])), '320px = 22.222vw = 35.556vh');
  assert.equal(D.viewport('50vh', o(['1440', '900'])), '50vh = 450px  (at 1440×900)');
  assert.match(D.grid('12\n11\n13', o(['8'])), /^12 → 16 .*\n11 → 8 .*\n13 → 16 /);
  assert.match(D.aspect(1920, 1080), /Ratio {9}16:9\n.*\nClosest {7}16:9 \(exact\)/);
  assert.match(D.aspect(1366, 768, 1280), /683:384[\s\S]*Closest {7}16:9 \(approx\.\)\n[\s\S]*Width 1280 → height 719\.65/);
  assert.equal(D.palette('#3b82f6', 'Shades 50–950').length, 11);
  assert.equal(D.palette('#3b82f6', 'Triadic')[0][1], '#3b82f6');
  for (const [name, m] of Object.entries(D.CVD)) for (const v of [0, 128, 255]) D.simulate(m, v, v, v).forEach((x) => assert.ok(Math.abs(x - v) <= 1, `${name} keeps gray ${v}`));
  assert.equal(D.radius(['8', '8', '8', '8'], 'px'), '8px');
  assert.equal(D.radius(['0', '10', '0', '10'], 'px'), '0 10px');
  assert.equal(D.radius(['4', '10', '6', '10'], '%'), '4% 10% 6%');
  assert.match(D.pattern(o(['Zigzag', '#000', '#fff', '20', '2'])), /background:\n[\s\S]*;\n {2}background-size: 20px 20px;\n {2}background-color: #fff;/);
  assert.equal(D.dataUri('<svg a="b">#</svg>'), `url("data:image/svg+xml,%3Csvg a='b'%3E%23%3C/svg%3E")`);
  assert.deepEqual(D.wrap('one two three four', 9, 2), ['one two', 'three…']);
  assert.match(D.svgStats('<svg onload="x()"><script>1</script></svg>').at(-1)!, /contains <script>, has inline event handlers/);
  assert.throws(() => D.svgStats('<div/>'), /look like an SVG/);
  const before = (TEXT['svg-optimizer'].sample)!, after = await run('svg-optimizer', before);
  assert.ok(after.length < before.length * 0.8 && !after.includes('<!--') && after.startsWith('<svg'), 'svgo shrinks the sample');
  assert.equal(D.typeScale(o(['16', 'Major third 1.25', '2', '1'])).map(([n, px]) => `${n}:${px}`).join(' '), 'sm:12.8 base:16 lg:20 xl:25');

  const T = await import('./data.ts');
  const csv = 'name,team,age,pay\nAsha,Platform,31,"98,000"\nBen,Design,27,72000\nChen,Platform,38,\nDana,Data,,88000';
  assert.equal(T.render({ head: ['name', 'age'], rows: [['Asha', '31']], delim: ',' }, 'Markdown table'), '| name | age |\n| --- | ---: |\n| Asha | 31 |');
  assert.match(T.profile(csv), /^4 rows × 4 columns[\s\S]*\| age \| integer \| 3 \| 1 \(25%\) \| 3 \| 27 \| 38 \| 32 \|[\s\S]*\| pay \| integer \| 3 \| 1 \(25%\) \| 3 \| 72000 \| 98000 \| 86000 \|/);
  assert.match(T.missing(csv), /2 complete \(50%\)[\s\S]*age +1 missing \(25%\) {3}rows 4\n.*pay +1 missing \(25%\) {3}rows 3/);
  assert.equal(T.clean(' A b ,C\n x  y , 1\n,\n x y,1', o(['1', '1', '1', '1', '', 'snake_case', ''])), 'a_b,c\nx y,1');
  assert.equal(T.splitCol('id,n\n1,a b c\n2,d', o(['n', ' ', '2', 'first,rest', ''])), 'id,first,rest\n1,a,b c\n2,d,');
  assert.equal(T.mergeCols('f,x,l\na,1,b\nc,2,', o(['f, l', ' ', 'full', ''])), 'full,x\na b,1\nc,2');
  assert.equal(T.mergeCols('x,f,l\n1,a,b', o(['f,l', '-', 'k', '1'])), 'x,f,l,k\n1,a,b,a-b');
  assert.deepEqual(T.sortFilter(csv, o(['team = platform and age >= 31', 'age', 'Descending', ''])).rows.map((r) => r[0]), ['Chen', 'Asha']);
  assert.deepEqual(T.sortFilter(csv, o(['pay is empty', '', '', ''])).rows.map((r) => r[0]), ['Chen']);
  assert.deepEqual(T.sortFilter(csv, o(['', 'pay', 'Ascending', '2'])).rows.map((r) => r[0]), ['Ben', 'Dana']);
  assert.throws(() => T.sortFilter(csv, o(['age is big', '', '', ''])), /Can't read/);
  assert.deepEqual(T.niceTicks(0, 87), [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(T.chartData('k,v\na,1\nb,2\na,3', o(['Bar', '', '', 'Sum', ''])), { labels: ['a', 'b'], series: [['v (sum)', [4, 2]]] });
  assert.equal((T.chart('k,v\na,1\nb,2', o(['Bar', '', '', 'None', 'T'])).match(/<rect [^>]*rx="2"/g) ?? []).length, 2);
  assert.match(T.chart('k,v\na,1\nb,3', o(['Pie', '', '', 'None', ''])), /a · 1 \(25\.0%\)/);
  assert.equal(await T.markdown('**a** <b>x</b>', o([''])), '<p><strong>a</strong> &lt;b&gt;x&lt;/b&gt;</p>');
  assert.equal(await T.markdown('<b>x</b>', o(['1'])), '<p><b>x</b></p>');
}
console.log('design.ts / data.ts: exact checks passed');

// ---------- pixels.ts / image.ts / files.ts ----------
{
  const P = await import('./pixels.ts');
  const I = await import('./image.ts');
  const cz = I.TOOLS['image-compress'] as import('./types.ts').FileTool;
  assert.deepEqual(cz.args![1], ['Format', 'WebP', 'select:WebP|JPEG|PNG|Same as original']);
  assert.deepEqual(cz.args![2], ['Max size', 'Original', 'select:Original|4096|2560|1920|1280|800']);
  const F = await import('./files.ts');
  const { createHash } = await import('node:crypto');
  const gm = await import('gifenc');
  // Node loads gifenc's CommonJS build, where the functions sit on default; bundlers use its ESM build
  const { GIFEncoder, quantize, applyPalette } = ('GIFEncoder' in gm ? gm : (gm as unknown as { default: typeof gm }).default);
  const enc = (s: string) => new TextEncoder().encode(s);
  const px = (w: number, h: number, f: (i: number) => number[]) => { const p = P.make(w, h); for (let i = 0; i < w * h; i++) p.data.set(f(i), i * 4); return p; };

  // GIF: encode with gifenc, decode with ours; palette-exact pixels, delays and frame count survive
  const W = 61, H = 33, frames = [px(W, H, (i) => [i % 256, (i * 7) % 256, 50, 255]), px(W, H, (i) => [(i * 3) % 256, 9, 200, 255])];
  const g = GIFEncoder(), idx: Uint8Array[] = [], pals: number[][][] = [];
  for (const f of frames) { const pal = quantize(f.data, 256), ix = applyPalette(f.data, pal); pals.push(pal); idx.push(ix); g.writeFrame(ix, W, H, { palette: pal, delay: 120 }); }
  g.finish();
  const dec = P.decodeGif(g.bytes());
  assert.equal(dec.frames.length, 2); assert.deepEqual(dec.frames.map((f) => f.delay), [120, 120]);
  for (let k = 0; k < 2; k++) for (let i = 0; i < W * H; i++) assert.deepEqual([...dec.frames[k].px.data.subarray(i * 4, i * 4 + 3)], pals[k][idx[k][i]].slice(0, 3), `gif frame ${k} pixel ${i}`);
  assert.throws(() => P.decodeGif(enc('not a gif at all')), /not a GIF/);

  // color ops
  const one = (rgb: number[]) => px(1, 1, () => [...rgb, 255]);
  const g1 = P.matrix(one([200, 100, 50]), P.grayM(1)).data;
  assert.ok(g1[0] === g1[1] && g1[1] === g1[2] && Math.abs(g1[0] - P.luma(200, 100, 50)) <= 1, 'grayscale = luma');
  assert.deepEqual([...P.matrix(one([10, 20, 30]), P.grayM(0)).data], [10, 20, 30, 255], 'grayscale 0% is identity');
  assert.deepEqual([...P.matrix(one([10, 20, 30]), P.hueM(0)).data], [10, 20, 30, 255], 'hue 0 is identity');
  assert.deepEqual([...P.matrix(one([10, 20, 30]), P.saturateM(1)).data], [10, 20, 30, 255], 'saturate 1 is identity');
  assert.deepEqual([...P.invert(one([0, 128, 255])).data], [255, 127, 0, 255]);
  assert.deepEqual([...P.threshold(px(2, 1, (i) => (i ? [200, 200, 200, 255] : [20, 20, 20, 255])), 128).data], [0, 0, 0, 255, 255, 255, 255, 255]);
  assert.deepEqual(new Set(P.posterize(px(256, 1, (i) => [i, i, i, 255]), 2).data.filter((_, i) => i % 4 === 0)), new Set([0, 255]), 'posterize 2 levels');
  for (const t of Object.keys(P.CVD)) { const c = P.cvd(one([128, 128, 128]), t).data; assert.ok(Math.abs(c[0] - 128) <= 1 && Math.abs(c[2] - 128) <= 1, `${t} keeps gray`); }
  assert.deepEqual([...P.contrast(one([128, 128, 128]), 50).data], [128, 128, 128, 255], 'contrast pivots on mid-gray');
  const blurred = P.blur(px(9, 9, (i) => (i === 40 ? [255, 255, 255, 255] : [0, 0, 0, 255])), 2);
  assert.ok(blurred.data[40 * 4] < 255 && blurred.data[40 * 4] > blurred.data[0], 'blur spreads a point');
  assert.ok(P.removeColor(one([255, 255, 255]), '#ffffff', 5, 5).data[3] === 0 && P.removeColor(one([0, 0, 0]), '#ffffff', 5, 5).data[3] === 255, 'removeColor keys only the color');
  assert.equal(P.greenScreen(one([0, 255, 0]), 50).data[3], 0); assert.equal(P.greenScreen(one([200, 150, 120]), 50).data[3], 255);
  assert.deepEqual(P.opaqueBox(px(4, 4, (i) => (i === 5 || i === 10 ? [0, 0, 0, 255] : [0, 0, 0, 0]))), [1, 1, 2, 2]);
  const q = P.quantize(px(100, 10, (i) => (i % 100 < 70 ? [250, 0, 0, 255] : [0, 0, 250, 255])), 2);
  assert.deepEqual(q.map((c) => c.hex), ['#fa0000', '#0000fa']); assert.ok(Math.abs(q[0].share - 0.7) < 0.02);
  const d = P.diff(px(2, 1, () => [0, 0, 0, 255]), px(2, 1, (i) => (i ? [100, 0, 0, 255] : [0, 0, 0, 255])), 2);
  assert.equal(d.changed, 1); assert.equal(d.maxDelta, 100);
  assert.equal(P.ascii(px(3, 1, (i) => [[0, 128, 255][i], [0, 128, 255][i], [0, 128, 255][i], 255]), '#+. '), '#.');
  assert.deepEqual(I.cropBox(400, 300, 1), [50, 0, 300, 300]); assert.deepEqual(I.cropBox(400, 300, 16 / 9, 1, [0, 0]), [0, 0, 400, 225]); assert.deepEqual(I.cropBox(400, 300, 1, 2, [1, 1]), [250, 150, 150, 150]);

  // containers and metadata
  const icoB = P.ico([{ width: 16, height: 16, png: new Uint8Array(10) }, { width: 256, height: 256, png: new Uint8Array(20) }]);
  assert.deepEqual([...icoB.subarray(0, 6)], [0, 0, 1, 0, 2, 0]); assert.equal(icoB[6], 16); assert.equal(icoB[22], 0, '256 px is stored as 0');
  assert.equal(icoB.length, 6 + 32 + 30); assert.equal(new DataView(icoB.buffer).getUint32(6 + 16 + 12, true), 6 + 32 + 10, 'second image offset');
  const seg = (m: number, body: number[]) => [0xff, m, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
  const jpeg = Uint8Array.from([0xff, 0xd8, ...seg(0xe0, [...enc('JFIF\0')]), ...seg(0xe1, [...enc('Exif\0\0'), 1, 2]), ...seg(0xe2, [...enc('ICC_PROFILE\0')]), ...seg(0xfe, [...enc('hi')]), 0xff, 0xda, 0, 2, 9, 9, 0xff, 0xd9]);
  const sj = P.stripJpeg(jpeg);
  assert.deepEqual(sj.removed, ['EXIF', 'Comment']);
  assert.deepEqual([...sj.bytes], [0xff, 0xd8, ...seg(0xe0, [...enc('JFIF\0')]), ...seg(0xe2, [...enc('ICC_PROFILE\0')]), 0xff, 0xda, 0, 2, 9, 9, 0xff, 0xd9], 'APP0 and ICC kept, scan data intact');
  const chunk = (t: string, body: number[]) => [0, 0, 0, body.length, ...enc(t), ...body, 1, 2, 3, 4];
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', [1, 2]), ...chunk('tEXt', [...enc('a\0b')]), ...chunk('IDAT', [7]), ...chunk('IEND', [])]);
  const sp = P.stripPng(png);
  assert.deepEqual(sp.removed, ['tEXt']); assert.equal(sp.bytes.length, png.length - 15);

  // files.ts
  for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000]) { const b = Uint8Array.from({ length: n }, (_, i) => (i * 31 + 7) & 255); assert.equal(F.md5(b), createHash('md5').update(b).digest('hex'), `md5 of ${n} bytes`); }
  assert.equal(F.crc32(enc('123456789')), 'cbf43926');
  assert.equal(F.hexdump(enc('Hello, world!\n'), 16), '00000010  48 65 6c 6c 6f 2c 20 77  6f 72 6c 64 21 0a        |Hello, world!.|');
  const hs = await F.hashes(enc('abc'));
  assert.equal(hs.find((h) => h[0] === 'SHA-256')![1], 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(F.sniff(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0])).ext, 'png');
  assert.equal(F.sniff(Uint8Array.from([0, 0, 0, 24, ...enc('ftypheic'), 0, 0])).ext, 'heic');
  assert.equal(F.sniff(Uint8Array.from([0x50, 0x4b, 3, 4, 0])).ext, 'zip');
  assert.equal(F.sniff(enc('{"a": [1, 2]}')).ext, 'json');
  assert.equal(F.sniff(enc('<?xml version="1.0"?>\n<svg xmlns="x"/>')).ext, 'svg');
  assert.equal(F.sniff(enc('just some words')).ext, 'txt');
  assert.equal(F.sniff(Uint8Array.from([1, 0, 200, 3])).ext, 'bin');
  assert.equal(F.entropy(Uint8Array.from({ length: 256 }, (_, i) => i)), 8); assert.equal(F.entropy(enc('aaaa')), 0);
  const secret = enc('top secret ✓'), locked = await F.encryptBytes(secret, 'correct horse');
  assert.deepEqual([...locked.subarray(0, 5)], [0x44, 0x53, 0x54, 0x46, 1]);
  assert.deepEqual(await F.decryptBytes(locked, 'correct horse'), secret);
  await assert.rejects(F.decryptBytes(locked, 'wrong horse'), /Wrong password/);
  await assert.rejects(F.decryptBytes(secret, 'x'), /not encrypted with this tool/);
  const ra = ['{name}-{n}', '1', '3', '', '', 'Keep'];
  assert.equal(F.renameOne('Photo.JPG', 0, ra), 'Photo-001.JPG');
  assert.equal(F.renameOne('My Photo.JPG', 4, ['trip {n}', '10', '2', '', '', 'kebab-case']), 'trip-14.jpg');
  assert.equal(F.renameOne('a_b.txt', 0, ['{name}', '1', '1', '_', ' ', 'UPPERCASE']), 'A B.TXT');
  assert.equal(F.renameOne('x.tar', 0, ['{name}.{ext}.bak', '1', '1', '', '', 'Keep']), 'x.tar.bak', '{ext} in the pattern means no extension is added');
  assert.equal(F.renameOne('noext', 0, ['{name}-{date}', '1', '1', '', '', 'Keep'], Date.UTC(2024, 0, 2)), 'noext-2024-01-02');
  assert.deepEqual(F.compareBytes(enc('abcd'), enc('abXdY')), { first: 2, differing: 2 });
  assert.deepEqual(F.compareBytes(enc('ab'), enc('ab')), { first: -1, differing: 0 });
  const rep = F.sizeReport([{ path: 'root/a/x.png', size: 3000 }, { path: 'root/b.txt', size: 1000 }]);
  assert.match(rep, /^2 files · 3\.9 KB/); assert.match(rep, /2\.9 KB {2}75\.0%.*root\/a\//); assert.match(rep, /\.png/);
}
console.log('pixels.ts / image.ts / files.ts: exact checks passed');

// ---------- pdf.ts: pure helpers, then the pdf-lib tools run for real ----------
{
  const P = await import('./pdf.ts');
  const L = await import('@cantoo/pdf-lib');
  const { inflateSync } = await import('node:zlib');
  assert.deepEqual(P.pageList('1-3, 5, 8-end', 9), [0, 1, 2, 4, 7, 8]);
  assert.deepEqual(P.pageList('', 3), [0, 1, 2]); assert.deepEqual(P.pageList('odd', 5), [0, 2, 4]); assert.deepEqual(P.pageList('even', 5), [1, 3]);
  assert.deepEqual(P.pageList('3 - 1, last', 4), [2, 1, 0, 3]);
  assert.throws(() => P.pageList('0', 3), /no page 0/); assert.throws(() => P.pageList('4', 3), /has 3 pages/); assert.throws(() => P.pageList('x', 3), /not a page/);
  assert.deepEqual(P.program('2, blank, 1@90, 3@-90', 3), [{ page: 1, rot: 0 }, { page: -1, rot: 0 }, { page: 0, rot: 90 }, { page: 2, rot: 270 }]);
  assert.throws(() => P.program('1@45', 3), /90, 180 or 270/);
  const box = { x: 10, y: 20, width: 100, height: 200 };
  assert.deepEqual(P.frame(box, 0).at(5, 6), [15, 26]);
  const f90 = P.frame(box, 90); assert.deepEqual([f90.W, f90.H], [200, 100]);
  assert.deepEqual(f90.at(0, 0), [110, 20], 'shown bottom-left of a page turned 90° clockwise is its unrotated bottom-right');
  assert.deepEqual(P.frame(box, 180).at(0, 0), [110, 220]); assert.deepEqual(P.frame(box, 270).at(0, 0), [10, 220]); assert.deepEqual(P.frame(box, -90).at(0, 0), [10, 220]);
  assert.deepEqual(P.unrotate([1, 2, 3, 4], 0), [1, 2, 3, 4]); assert.deepEqual(P.unrotate([1, 2, 3, 4], 90), [2, 3, 4, 1]);
  assert.deepEqual(P.bookletOrder(4), [[3, 0], [1, 2]]);
  assert.deepEqual(P.bookletOrder(5), [[null, 0], [1, null], [null, 2], [3, 4]]);
  assert.equal(P.fmtDate(new Date(2026, 0, 5), 'D MMMM YYYY'), '5 January 2026'); assert.equal(P.fmtDate(new Date(2026, 11, 5), 'MM/DD/YYYY'), '12/05/2026');
  assert.equal(P.bates('ABC', 7, 6), 'ABC000007');
  assert.equal(P.paperName(595.28, 841.89), 'A4'); assert.equal(P.paperName(792, 612), 'Letter'); assert.equal(P.paperName(500, 500), 'Custom');
  // predictor: row 1 "Sub" (each byte adds the one to its left), row 2 "Up"
  assert.deepEqual([...P.unpredict(Uint8Array.from([1, 10, 5, 2, 1, 1]), 2, 1, 8)], [10, 15, 11, 16]);
  const pngB = await P.png(2, 1, Uint8Array.from([255, 0, 0, 255, 0, 0, 255, 128]));
  assert.deepEqual([...pngB.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = pngB.indexOf(0x49, 33); // "I" of IDAT
  assert.deepEqual([...inflateSync(pngB.subarray(idat + 4, pngB.length - 16))], [0, 255, 0, 0, 255, 0, 0, 255, 128]);

  // sample documents: each page says "P<n>" so the order of pages can be read back
  const make = async (n: number, opts: { size?: [number, number]; rot?: number; title?: string } = {}) => {
    const d = await L.PDFDocument.create(), font = await d.embedFont(L.StandardFonts.Helvetica);
    for (let i = 1; i <= n; i++) { const p = d.addPage(opts.size ?? [595.28, 841.89]); p.drawText(`P${i}`, { x: 50, y: 700, size: 30, font }); if (opts.rot) p.setRotation(L.degrees(opts.rot)); }
    if (opts.title) { d.setTitle(opts.title); d.setAuthor('Ann'); }
    return d;
  };
  const file = async (d: InstanceType<typeof L.PDFDocument>, name = 'doc.pdf') => new File([await d.save() as BlobPart], name, { type: 'application/pdf' });
  const load = async (b: Blob, password?: string) => L.PDFDocument.load(new Uint8Array(await b.arrayBuffer()), { password, updateMetadata: false });
  const streams = (d: InstanceType<typeof L.PDFDocument>) => d.context.enumerateIndirectObjects().filter(([, o]) => o instanceof L.PDFRawStream).map(([, o]) => { try { return new TextDecoder('latin1').decode(L.decodePDFRawStream(o as InstanceType<typeof L.PDFRawStream>).decode()); } catch { return ''; } });
  const hex = (s: string) => [...s].map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')).join('');
  const label = (d: InstanceType<typeof L.PDFDocument>, i: number) => {
    const c = d.getPage(i).node.Contents(), list = c instanceof L.PDFArray ? c.asArray().map((r) => d.context.lookup(r)) : [c];
    const src = list.map((s) => (s instanceof L.PDFRawStream ? new TextDecoder('latin1').decode(L.decodePDFRawStream(s).decode()) : '')).join('\n');
    for (const m of src.matchAll(/<([0-9A-F]+)> Tj/g)) { const t = m[1].match(/../g)!.map((h) => String.fromCharCode(parseInt(h, 16))).join(''); if (/^P\d+$/.test(t)) return t; }
    // n-up and booklet sheets draw embedded pages: read the labels from the Form XObjects they use
    const xo = d.getPage(i).node.Resources()?.lookup(L.PDFName.of('XObject'));
    return xo instanceof L.PDFDict ? xo.entries().map(([, r]) => streams({ context: { enumerateIndirectObjects: () => [[r, d.context.lookup(r)]] } } as never)[0].match(/<(50[0-9A-F]+)> Tj/)?.[1]).filter(Boolean).map((h) => h!.match(/../g)!.map((x) => String.fromCharCode(parseInt(x, 16))).join('')).join('+') : '';
  };
  const labels = (d: InstanceType<typeof L.PDFDocument>) => d.getPageIndices().map((i) => label(d, i));
  const T = MODULES.pdf as Record<string, import('./types.ts').FileTool>;
  const run = async (slug: string, files: File[], args: Record<number, string> = {}) => {
    const t = T[slug], a = (t.args ?? []).map(([, d], i) => args[i] ?? d);
    return t.run(files, { mode: t.modes?.[0] ?? '', args: a });
  };
  const one = async (slug: string, files: File[], args: Record<number, string> = {}, password?: string) => load((await run(slug, files, args)).files![0].blob, password);

  const five = await file(await make(5, { title: 'Plan' }), 'five.pdf'), two = await file(await make(2), 'two.pdf');
  assert.deepEqual(labels(await one('pdf-merge', [five, two])), ['P1', 'P2', 'P3', 'P4', 'P5', 'P1', 'P2']);
  assert.equal((await one('pdf-merge', [five, two])).getTitle(), 'Plan', 'merge keeps the first file\'s title');
  assert.deepEqual((await run('pdf-split', [five])).files!.map((f) => f.name), ['five-p1.pdf', 'five-p2.pdf', 'five-p3.pdf', 'five-p4.pdf', 'five-p5.pdf']);
  assert.deepEqual((await run('pdf-split', [five], { 0: 'Every N pages', 1: '2' })).files!.map((f) => f.name), ['five-p1-2.pdf', 'five-p3-4.pdf', 'five-p5.pdf']);
  assert.deepEqual((await run('pdf-split', [five], { 0: 'Custom ranges', 1: '1-2; 5-4' })).files!.map((f) => f.name), ['five-p1-2.pdf', 'five-p5-4.pdf']);
  assert.deepEqual(labels(await one('pdf-extract', [five], { 0: '4, 2' })), ['P4', 'P2']);
  assert.equal((await run('pdf-extract', [five], { 0: '1-3', 1: '1' })).files!.length, 3);
  const deleted = await one('pdf-delete-pages', [five], { 0: '2, 4' });
  assert.deepEqual(labels(deleted), ['P1', 'P3', 'P5']);
  assert.ok(!streams(deleted).some((s) => s.includes(`<${hex('P2')}>`) || s.includes(`<${hex('P4')}>`)), 'deleted pages must not linger in the file');
  await assert.rejects(run('pdf-delete-pages', [two], { 0: 'all' }), /every page/);
  assert.deepEqual(labels(await one('pdf-reorder', [five], { 0: '3, 1' })), ['P3', 'P1', 'P2', 'P4', 'P5']);
  assert.deepEqual(labels(await one('pdf-reorder', [five], { 0: '3, 1', 1: 'Drop them' })), ['P3', 'P1']);
  const org = await one('pdf-organizer', [five], { 0: '2, blank, 1@90, 2' });
  assert.deepEqual(labels(org), ['P2', '', 'P1', 'P2']); assert.equal(org.getPage(2).getRotation().angle, 90);
  assert.notEqual(org.getPage(0).ref.toString(), org.getPage(3).ref.toString(), 'a page used twice is copied twice');
  const rot = await one('pdf-rotate', [five], { 1: '2-3' });
  assert.deepEqual(rot.getPages().map((p) => p.getRotation().angle), [0, 90, 90, 0, 0]);
  assert.deepEqual(labels(await one('pdf-duplicate', [five], { 0: '2', 1: '2' })), ['P1', 'P2', 'P2', 'P2', 'P3', 'P4', 'P5']);
  assert.deepEqual(labels(await one('pdf-duplicate', [two], { 0: '1', 2: 'At the end' })), ['P1', 'P2', 'P1']);
  assert.deepEqual(labels(await one('pdf-reverse', [two])), ['P2', 'P1']);
  assert.deepEqual(labels(await one('pdf-extract-odd-even', [five], { 0: 'Even pages' })), ['P2', 'P4']);
  const backs = await file(await make(3), 'backs.pdf'), fronts = await file(await make(3), 'fronts.pdf');
  assert.deepEqual(labels(await one('pdf-interleave', [fronts, backs])), ['P1', 'P3', 'P2', 'P2', 'P3', 'P1']);
  assert.deepEqual(labels(await one('pdf-interleave', [fronts, backs], { 0: '' })), ['P1', 'P1', 'P2', 'P2', 'P3', 'P3']);
  const nup = await one('pdf-n-up', [five], { 0: '4' });
  assert.equal(nup.getPageCount(), 2); assert.deepEqual(labels(nup), ['P1+P2+P3+P4', 'P5']);
  const two2 = await one('pdf-n-up', [five]); const sz = two2.getPage(0).getSize(); assert.ok(sz.width > sz.height, '2-up of portrait pages is landscape');
  const book = await one('pdf-booklet', [five]);
  assert.equal(book.getPageCount(), 4); assert.equal(Math.round(book.getPage(0).getSize().width), 1191);
  const cropped = await one('pdf-crop', [two], { 0: '10, 20, 30, 40', 1: 'pt' });
  assert.deepEqual(cropped.getPage(0).getCropBox(), { x: 40, y: 30, width: 595.28 - 60, height: 841.89 - 40 });
  const rotTwo = await file(await make(1, { rot: 90 }));
  const rc = (await one('pdf-crop', [rotTwo], { 0: '10, 0, 0, 0', 1: 'pt' })).getPage(0).getCropBox();
  assert.deepEqual([rc.x, rc.width], [10, 595.28 - 10], 'on a page turned 90°, trimming the top trims the unrotated left');
  const mg = (await one('pdf-margins', [two], { 0: '10', 1: 'pt' })).getPage(0).getMediaBox();
  assert.deepEqual(mg, { x: -10, y: -10, width: 615.28, height: 861.89 });
  const letterIn = await file(await make(1, { size: [612, 792] }));
  const rs = (await one('pdf-resize', [letterIn])).getPage(0);
  assert.deepEqual([Math.round(rs.getWidth()), Math.round(rs.getHeight())], [595, 842]);
  for (const [slug, text, args] of [['pdf-watermark', 'CONFIDENTIAL', {}], ['pdf-page-numbers', 'Page 2 of 5', {}], ['pdf-header-footer', 'five.pdf', {}], ['pdf-bates', 'ABC000002', {}], ['pdf-add-date', 'Date: 5 December 2026', { 1: '2026-12-05' }]] as const) {
    const d = await one(slug, [five], args);
    assert.ok(streams(d).some((s) => s.includes(`<${hex(text)}>`)), `${slug} draws "${text}"`);
  }
  const b2 = await run('pdf-bates', [two, five], { 0: 'X', 2: '3' });
  assert.deepEqual(b2.files!.map((f) => f.note), ['2 pages · X001 to X002', '5 pages · X003 to X007'], 'Bates numbering continues across files');
  const nums = await one('pdf-page-numbers', [five], { 1: '{n}', 2: '10', 3: '1' });
  assert.ok(streams(nums).some((s) => s.includes(`<${hex('13')}>`)) && !streams(nums).some((s) => s.includes(`<${hex('14')}>`)), 'skip 1, start at 10: pages 2–5 get 10–13');

  // protection round trips
  const locked = (await run('pdf-protect', [two], { 0: 'open sesame', 1: 'boss' })).files![0].blob;
  await assert.rejects(load(locked), /password|encrypted/i);
  assert.equal((await load(locked, 'open sesame')).getPageCount(), 2);
  const lockedFile = new File([locked], 'locked.pdf', { type: 'application/pdf' });
  await assert.rejects(run('pdf-merge', [lockedFile, two]), /needs a password/);
  await assert.rejects(run('pdf-unlock', [lockedFile], { 0: 'nope' }), /Wrong password/);
  const unlocked = await one('pdf-unlock', [lockedFile], { 0: 'open sesame' });
  assert.equal(unlocked.isEncrypted, false); assert.deepEqual(labels(unlocked), ['P1', 'P2']);
  const changed = (await run('pdf-change-password', [lockedFile], { 0: 'boss', 1: 'new one' })).files![0].blob;
  assert.equal((await load(changed, 'new one')).getPageCount(), 2); await assert.rejects(load(changed, 'open sesame'), /password/i);
  const restricted = new File([(await run('pdf-restrict', [two], { 0: 'boss', 2: '' })).files![0].blob], 'r.pdf');
  await assert.rejects(L.PDFDocument.load(new Uint8Array(await restricted.arrayBuffer())), /encrypted/i, 'restricted PDFs are encrypted');
  assert.equal((await one('pdf-merge', [restricted, two])).getPageCount(), 4, 'opens without a password: owner-only restrictions');
  assert.match((await run('pdf-unlock', [restricted])).files![0].note!, /restrictions removed/);

  // forms, metadata, inspection
  const form = await L.PDFDocument.create(); const fp = form.addPage(); const tf = form.getForm().createTextField('name'); tf.setText('Ann'); tf.addToPage(fp, { x: 50, y: 50 });
  const flat = await one('pdf-flatten', [await file(form)]);
  assert.equal(flat.getForm().getFields().length, 0);
  const meta = await file(await make(1, { title: 'Secret plan' }));
  const clean = await one('pdf-remove-metadata', [meta]);
  assert.equal(clean.getTitle(), undefined); assert.equal(clean.getAuthor(), undefined);
  assert.ok(!streams(clean).join('').includes('Secret plan'));
  const ins = await run('pdf-inspector', [meta], { 0: 'New title' });
  assert.match(ins.text!, /Title\s+Secret plan/); assert.match(ins.text!, /Author\s+Ann/);
  assert.equal((await load(ins.files![0].blob)).getTitle(), 'New title');
  assert.match((await run('pdf-page-counter', [five, two])).text!, /Total\s+7/);
  const mixed = await L.PDFDocument.create(); mixed.addPage([595.28, 841.89]); mixed.addPage([595.28, 841.89]); mixed.addPage([612, 792]).setRotation(L.degrees(90));
  const dimText = (await run('pdf-page-dimensions', [await file(mixed)])).text!;
  assert.match(dimText, /1–2\s+A4\s+210\.0 × 297\.0/); assert.match(dimText, /3\s+Letter\s+279\.4 × 215\.9 .*Landscape \(rotated 90°\)/);
  assert.match((await run('pdf-version', [two])).text!, /PDF version\s+1\.7/);
  assert.match((await run('pdf-version', [lockedFile])).text!, /Encrypted\s+Yes · AES-256/);
  assert.match((await run('pdf-fonts', [two])).text!, /Helvetica\s+Type1\s+No\s+No\s+WinAnsiEncoding\s+1–2/);
  const att = await L.PDFDocument.create(); att.addPage(); await att.attach(new TextEncoder().encode('hello'), 'notes.txt', { mimeType: 'text/plain' });
  const ex = await run('pdf-attachments', [await file(att)]);
  assert.equal(ex.files![0].name, 'notes.txt'); assert.equal(await ex.files![0].blob.text(), 'hello');
  const colored = await L.PDFDocument.create(); colored.addPage().drawRectangle({ x: 0, y: 0, width: 10, height: 10, color: L.cmyk(0, 1, 0, 0) });
  assert.match((await run('pdf-color-space', [await file(colored)])).text!, /CMYK only/);
  assert.match((await run('pdf-structure', [five])).text!, /Pages\s+5/);
  assert.match((await run('pdf-size-analyzer', [five])).text!, /Page content/);

  // images: embed a PNG with transparency and get it back pixel for pixel
  const rgba = Uint8Array.from({ length: 40 * 40 * 4 }, (_, i) => (i % 4 === 3 ? (i >> 2) % 40 < 20 ? 255 : 100 : (i * 7) & 255));
  const pdoc = await L.PDFDocument.create(); const img = await pdoc.embedPng(await P.png(40, 40, rgba)); pdoc.addPage().drawImage(img, { x: 0, y: 0 });
  const got = await run('pdf-images', [await file(pdoc)]);
  assert.equal(got.files!.length, 1); assert.match(got.text!, /1 image extracted/);
  const back = new Uint8Array(await got.files![0].blob.arrayBuffer()), at2 = back.indexOf(0x49, 33);
  const raw2 = inflateSync(back.subarray(at2 + 4, back.length - 16)), px = new Uint8Array(40 * 40 * 4);
  for (let y = 0; y < 40; y++) px.set(raw2.subarray(y * 161 + 1, y * 161 + 161), y * 160);
  assert.deepEqual([...px], [...rgba], 'extracted image matches the embedded pixels, alpha included');
  const fromImgs = await one('images-to-pdf', [new File([await P.png(40, 20, rgba.subarray(0, 3200)) as BlobPart], 'a.png', { type: 'image/png' })], { 0: 'A4' });
  assert.ok(fromImgs.getPage(0).getWidth() > fromImgs.getPage(0).getHeight(), 'a wide image gets a landscape A4 page');

  // text → PDF: wraps, breaks pages, and swaps characters the standard fonts lack
  const long = new File([Array.from({ length: 200 }, (_, i) => `Line ${i} — café ✓ ${'word '.repeat(30)}`).join('\n')], 'long.txt', { type: 'text/plain' });
  const tp = await one('text-to-pdf', [long]);
  assert.ok(tp.getPageCount() > 5);
  assert.ok(streams(tp).some((s) => s.includes(hex('Line 0 ')) && s.includes(hex(' caf')) && s.includes(hex('? word'))), 'é is kept, ✓ becomes ?');
}
console.log('pdf.ts: exact checks passed');

// ---------- media.ts: WAV codec, DSP and the audio tools, run on WAV in Node ----------
{
  const M = await import('./media.ts');
  const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
  const crossings = (x: Float32Array) => { let n = 0; for (let i = 1; i < x.length; i++) if ((x[i - 1] < 0) !== (x[i] < 0)) n++; return n; };
  const hz = (a: { rate: number; ch: Float32Array[] }) => crossings(a.ch[0]) / 2 / (a.ch[0].length / a.rate);
  const t = M.tone(1000, 0.5, 'Sine', -6);
  // WAV: 16-bit round trip within one step, float32 and 24-bit read, junk rejected
  const back = M.parseWav(M.wav(t))!;
  assert.equal(back.rate, 44100); assert.equal(back.ch[0].length, t.ch[0].length);
  assert.ok(back.ch[0].every((v, i) => Math.abs(v - t.ch[0][i]) < 2 / 32768), 'wav 16-bit round trip');
  const fw = (bits: number, fmt: number, vals: number[], put: (v: DataView, o: number, x: number) => void) => {
    const bps = bits / 8, b = new Uint8Array(44 + vals.length * bps), v = new DataView(b.buffer), str = (o: number, x: string) => [...x].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + vals.length * bps, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, fmt, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint16(34, bits, true); str(36, 'data'); v.setUint32(40, vals.length * bps, true);
    vals.forEach((x, i) => put(v, 44 + i * bps, x)); return b;
  };
  assert.deepEqual([...M.parseWav(fw(32, 3, [0.25, -0.5], (v, o, x) => v.setFloat32(o, x, true)))!.ch[0]], [0.25, -0.5]);
  assert.deepEqual([...M.parseWav(fw(24, 1, [4194304, -8388608], (v, o, x) => { v.setUint8(o, x & 255); v.setUint8(o + 1, (x >> 8) & 255); v.setUint8(o + 2, (x >> 16) & 255); }))!.ch[0]], [0.5, -1]);
  assert.equal(M.parseWav(new TextEncoder().encode('RIFF....WAVEnope')), null); assert.equal(M.parseWav(new Uint8Array(3)), null);
  // levels
  near(M.peak(t), 10 ** (-6 / 20), 1e-3, 'tone level'); near(M.peak(M.gain(t, 6)) / M.peak(t), 10 ** (6 / 20), 1e-3, 'gain');
  near(M.peak(M.normalize(t, -1)), 10 ** (-1 / 20), 1e-4, 'normalize'); near(M.rms(t) / M.peak(t), Math.SQRT1_2, 0.01, 'sine rms');
  const f = M.fade(t, 0.1, 0.1); assert.equal(f.ch[0][0], 0); assert.equal(f.ch[0][22050], t.ch[0][22050]);
  assert.deepEqual([...M.reverse({ rate: 1, ch: [Float32Array.of(1, 2, 3)] }).ch[0]], [3, 2, 1]);
  assert.equal(M.slice(t, 0.1, 0.3).ch[0].length, 8820);
  // speed, tempo and pitch: frequency measured by zero crossings
  near(hz(t), 1000, 5, 'tone pitch');
  const fast = M.resample(t, 2); near(fast.ch[0].length, t.ch[0].length / 2, 1, 'speed length'); near(hz(fast), 2000, 10, 'speed raises pitch');
  const tempo = M.stretch(t, 1.5); near(tempo.ch[0].length, t.ch[0].length / 1.5, 50, 'tempo length'); near(hz(tempo), 1000, 30, 'tempo keeps pitch');
  const up = M.pitch(t, 12); near(up.ch[0].length, t.ch[0].length, t.ch[0].length * 0.03, 'pitch keeps length'); near(hz(up), 2000, 60, 'pitch +12 = octave');
  near(M.toRate(t, 22050).ch[0].length, 11025, 1, 'resample to 22.05 kHz');
  // silence: 0.5 s tone, 1 s silence, 0.5 s tone → 1 s minus the kept edges is cut
  const gap = M.join([M.tone(440, 0.5), M.tone(440, 0.5)], 1), rs = M.removeSilence(gap, -45, 0.5, 0.1);
  near(gap.ch[0].length, 2 * 44100, 1, 'join with gap'); near(rs.removed, 0.8, 0.03, 'silence removed');
  assert.equal(M.removeSilence(t, -45, 0.5, 0.1).removed, 0, 'no pause in a tone');
  // channels
  const st = { rate: 8000, ch: [Float32Array.of(1, 1), Float32Array.of(0, 0)] };
  assert.deepEqual([...M.channels(st, 'Mono (mix both channels)').ch[0]], [0.5, 0.5]);
  assert.deepEqual(M.channels(st, 'Swap left and right').ch.map((x) => [...x]), [[0, 0], [1, 1]]);
  assert.equal(M.channels({ rate: 8000, ch: [Float32Array.of(1)] }, 'Stereo (copy mono to both sides)').ch.length, 2);
  // generators: DTMF "5" holds 770 + 1336 Hz; binaural is two channels a beat apart; noise reaches its level
  const k5 = M.dtmf('5', 200, 0), re = new Float64Array(8192), im = new Float64Array(8192);
  k5.ch[0].subarray(0, 8192).forEach((v, i) => (re[i] = v)); M.fft(re, im);
  const mags = Array.from({ length: 4096 }, (_, i) => Math.hypot(re[i], im[i])), top = mags.map((m, i) => [m, (i * 44100) / 8192]).sort((a, b) => b[0] - a[0]);
  near(top[0][1], 770, 8, 'dtmf low'); assert.ok(top.slice(0, 4).some(([, f]) => Math.abs(f - 1336) < 8), 'dtmf high');
  assert.equal(M.dtmf('1,2', 100, 0).ch[0].length, 4410 + 22050 + 4410); assert.equal(M.dtmf('xyz').ch[0].length, 0);
  const bb = M.binaural(200, 10, 1); assert.equal(bb.ch.length, 2); near(hz({ rate: 44100, ch: [bb.ch[1]] }) - hz({ rate: 44100, ch: [bb.ch[0]] }), 10, 2, 'binaural beat');
  let seed = 1; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const c of ['White', 'Pink', 'Brown']) near(M.peak(M.noise(c, 0.5, -12, rand)), 10 ** (-12 / 20), 1e-3, `${c} noise level`);
  const sw = M.sweep(100, 1000, 1, false); near(crossings(sw.ch[0].subarray(0, 4410)) / 2 / 0.1, 145, 15, 'sweep starts low'); near(crossings(sw.ch[0].subarray(39690)) / 2 / 0.1, 955, 20, 'sweep ends high');
  // pictures: sizes, and a 1 kHz tone lights the 1 kHz row of the spectrogram
  assert.equal(M.waveform(t, 50, 20).length, 50 * 20 * 4);
  const sp = M.spectrogram(t, 4, 100, 2048), row = (y: number) => sp[(y * 4 + 1) * 4] + sp[(y * 4 + 1) * 4 + 1];
  const yOf = (fq: number) => Math.round((1 - Math.log(fq / 20) / Math.log(22050 / 20)) * 99);
  assert.ok(row(yOf(1000)) > row(yOf(5000)) + 100, 'spectrogram shows the tone');
  // MP4 box parser on a hand-built file
  const box = (type: string, ...parts: Uint8Array[]) => { const n = 8 + parts.reduce((s, p) => s + p.length, 0), b = new Uint8Array(n); new DataView(b.buffer).setUint32(0, n); b.set(new TextEncoder().encode(type), 4); let o = 8; for (const p of parts) { b.set(p, o); o += p.length; } return b; };
  const u32 = (...n: number[]) => { const b = new Uint8Array(n.length * 4), v = new DataView(b.buffer); n.forEach((x, i) => v.setUint32(i * 4, x)); return b; };
  const tk = (h: string, codec: string, w = 0, hh = 0) => box('trak', box('tkhd', new Uint8Array(76), u32(w * 65536, hh * 65536)), box('mdia', box('hdlr', u32(0, 0), new TextEncoder().encode(h), new Uint8Array(12)), box('minf', box('stbl', box('stsd', u32(0, 1, 16), new TextEncoder().encode(codec), new Uint8Array(4))))));
  const mp4 = new Uint8Array([...box('ftyp', new TextEncoder().encode('isom'), u32(0)), ...box('moov', box('mvhd', u32(0, 0, 0, 1000, 12500)), tk('vide', 'avc1', 1920, 1080), tk('soun', 'mp4a'))]);
  assert.deepEqual(M.mp4Info(mp4), { brand: 'isom', duration: 12.5, tracks: [{ kind: 'Video', codec: 'avc1', w: 1920, h: 1080 }, { kind: 'Audio', codec: 'mp4a', w: 0, h: 0 }] });
  assert.equal(M.mp4Info(new Uint8Array(4)), null);
  assert.doesNotThrow(() => M.mp4Info(mp4.subarray(0, 60)), 'truncated mp4');
  // the tools themselves, on WAV in and out
  const wavFile = (a: Parameters<typeof M.wav>[0], name = 'in.wav') => new File([M.wav(a) as BlobPart], name, { type: 'audio/wav' });
  const runA = async (slug: string, args: string[], files = [wavFile(t)]) => { const r = await M.TOOLS[slug].run(files, { mode: '', args }); return r.files ? M.parseWav(new Uint8Array(await r.files[0].blob.arrayBuffer()))! : r.text!; };
  const sec = (a: unknown) => (a as { ch: Float32Array[] }).ch[0].length / 44100;
  near(sec(await runA('audio-trimmer', ['0.1', '0:00.3', '0'])), 0.2, 1e-3, 'trimmer');
  await assert.rejects(runA('audio-trimmer', ['0.4', '0.2', '0']), /after the start/); await assert.rejects(runA('audio-trimmer', ['9', '', '0']), /only 0:00.50 long/);
  near(M.peak(await runA('audio-volume', ['20', '1']) as never), 10 ** (-0.1 / 20), 1e-3, 'volume limited');
  near(M.peak(await runA('normalize-audio', ['-3']) as never), 10 ** (-3 / 20), 1e-3, 'normalize tool');
  assert.equal((await runA('stereo-to-mono', ['Stereo (copy mono to both sides)']) as { ch: unknown[] }).ch.length, 2);
  near(sec(await runA('audio-joiner', ['0.5', '0'], [wavFile(t), wavFile(t)])), 1.5, 1e-3, 'joiner');
  near((await runA('audio-converter', ['16000', 'Keep']) as { rate: number }).rate, 16000, 0, 'converter rate');
  near(sec(await runA('tone-generator', ['440', 'Sine', '2', '-6'], [])), 2, 1e-3, 'tone tool');
  await assert.rejects(runA('tone-generator', ['0', 'Sine', '2', '-6'], []), /between 1 and 22,000/);
  await assert.rejects(runA('dtmf-generator', ['hello', '120', '80'], []), /Type some keys/);
  const rep = await runA('audio-inspector', []) as string;
  assert.match(rep, /Sample rate\s+44,100 Hz/); assert.match(rep, /Channels\s+1 \(mono\)/); assert.match(rep, /Peak level\s+-6\.0 dBFS/); assert.match(rep, /Clipped samples\s+None/);
  const wf = await M.TOOLS['audio-waveform'].run([wavFile(t)], { mode: '', args: ['200', '60', '#000000', '#ffffff'] });
  assert.deepEqual([...new Uint8Array(await wf.files![0].blob.arrayBuffer()).subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
}
console.log('media.ts: exact checks passed');

// ---------- everyday.ts: worked examples ----------
{
  const E = await import('./everyday.ts');
  const run = async (slug: string, args: string[], mode = '', input = '') => (E.TOOLS[slug] as Micro).run(input, { mode, args }) as string;
  const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
  // money
  near(E.payment(200000, 6, 360), 1199.10, 0.01, '30-year mortgage payment'); near(E.payment(1200, 0, 12), 100, 1e-9, 'zero-rate loan');
  near(E.compound(1000, 5, 10, 1), 1628.89, 0.01, 'yearly compounding'); near(E.compound(1000, 5, 10, 0), 1648.72, 0.01, 'continuous');
  near(E.compound(0, 0, 1, 12, 100), 1200, 1e-9, 'deposits only');
  assert.match(await run('percentage-calculator', ['15', '80'], 'What is X% of Y?'), /15% of 80\s+12\n/);
  assert.match(await run('percentage-calculator', ['12', '80'], 'X is what % of Y?'), /15%/);
  assert.match(await run('vat-calculator', ['120', '20'], 'Remove tax'), /Net \(before tax\)\s+100\.00/);
  assert.match(await run('split-bill', ['186.40', '15', '4', 'Cents']), /Each person pays\s+53\.59/);
  assert.match(await run('split-bill', ['100', '0', '3', '1']), /Each person pays\s+34\.00[\s\S]*Rounding extra\s+2\.00/);
  assert.match(await run('discount-calculator', ['100', '25', '10', '0']), /Final price\s+67\.50[\s\S]*32\.5%/);
  assert.match(await run('cagr-calculator', ['10000', '25000', '5']), /CAGR\s+20\.11/);
  assert.match(await run('loan-calculator', ['25000', '6.5', '5', '0']), /Monthly payment\s+489\.15/);
  const extra = await run('loan-calculator', ['25000', '6.5', '5', '200']); assert.match(extra, /Paid off in\s+4\d months/);
  assert.match(await run('salary-calculator', ['50', 'Hour', '40', '5', '52']), /Yearly\s+104,000\.00/);
  assert.match(await run('profit-margin', ['40', '60']), /Gross margin\s+33\.33%[\s\S]*Markup\s+50%/);
  assert.match(await run('break-even-calculator', ['12000', '49', '19']), /Break-even units\s+400\n/);
  await assert.rejects(async () => run('break-even-calculator', ['1', '10', '12']), /variable cost/);
  assert.match(await run('unit-price', [], '', 'Small box, 3.49, 250 g\nLarge box, 5.99, 500 g\nFamily pack, 10.49, 1 kg'), /Family pack: 10\.49 per kg  ← best value/);
  assert.match(await run('weighted-average', [], '', '80 1\n90 3'), /Weighted average\s+87\.5\n/);
  // health & life
  assert.match(await run('bmi-calculator', ['Metric (kg, cm)', '70', '175']), /BMI\s+22\.9\nCategory\s+Healthy weight/);
  near(E.heightCm("5'10", true), 177.8, 1e-9, 'ft/in'); near(E.heightCm('70', true), 177.8, 1e-9, 'inches'); near(E.heightCm('180', false), 180, 0, 'cm');
  assert.match(await run('calorie-calculator', ['Female', '30', 'Metric (kg, cm)', '65', '168', 'Moderate (3–5 days a week)']), /Maintenance \(TDEE\)\s+2,153 kcal[\s\S]*Resting \(BMR\)\s+1,389/);
  assert.deepEqual(E.ymd(new Date(Date.UTC(2000, 1, 29)), new Date(Date.UTC(2024, 1, 28))), [23, 11, 30]);
  assert.deepEqual(E.ymd(new Date(Date.UTC(1990, 5, 15)), new Date(Date.UTC(2025, 5, 15))), [35, 0, 0]);
  assert.match(await run('age-calculator', ['1990-06-15', '2025-06-14']), /Age\s+34 years, 11 months, 30 days[\s\S]*in 1 days/);
  await assert.rejects(async () => run('age-calculator', ['1990-02-30', '']), /YYYY-MM-DD/);
  assert.equal(E.hms('1:02:03'), 3723); assert.equal(E.hms('1h 5m'), 3900); assert.equal(E.hms('45:30'), 2730); assert.throws(() => E.hms('soon'), /not a time/);
  assert.match(await run('pace-calculator', ['10', 'km', '50:00'], 'Pace from time'), /Pace per km\s+5:00\n/);
  assert.match(await run('pace-calculator', ['', 'Marathon', '5:00'], 'Time from pace'), /Time\s+3:30:58/);
  // math
  assert.equal(E.isPrime(2147483647n), true); assert.equal(E.isPrime(561n), false); assert.equal(E.isPrime(1n), false); assert.equal(E.isPrime(1000000007n), true);
  assert.deepEqual(E.factor(600851475143n), [71n, 839n, 1471n, 6857n]); assert.deepEqual(E.factor(1000000007n * 998244353n), [998244353n, 1000000007n]); assert.deepEqual(E.factor(360n), [2n, 2n, 2n, 3n, 3n, 5n]);
  assert.match(await run('prime-checker', [], '', '1001\n97'), /1001: not prime = 7 × 11 × 13\n97: prime · next prime 101/);
  assert.match(await run('gcd-lcm', [], '', '12 18 30'), /GCD.*\s6\n.*LCM.*\s180/);
  assert.deepEqual(E.fraction('1/2 + 1/3'), [5n, 6n]); assert.deepEqual(E.fraction('2 1/3 × 3/7'), [1n, 1n]); assert.deepEqual(E.fraction('(5/6 - 1/4) ÷ 7/8'), [2n, 3n]);
  assert.deepEqual(E.fraction('0.25 - 1'), [-3n, 4n]); assert.deepEqual(E.fraction('-1/2 * 4'), [-2n, 1n]);
  assert.throws(() => E.fraction('1/0'), /Division by zero/); assert.throws(() => E.fraction('1 + x'), /Use numbers/); assert.throws(() => E.fraction('(1/2'), /not closed/);
  const ev = (s: string, deg = false) => E.evaluate(s, { ans: 0 }, deg);
  assert.equal(ev('2^3^2'), 512); assert.equal(ev('-2^2'), -4); assert.equal(ev('(1+2)(3+4)'), 21); assert.equal(ev('5!'), 120); assert.equal(ev('10 % 4'), 2);
  near(ev('sin(30)', true), 0.5, 1e-12, 'sin deg'); near(ev('2pi'), 2 * Math.PI, 1e-12, 'implicit pi'); near(ev('sqrt(2)^2'), 2, 1e-12, 'sqrt'); near(ev('log(1000) + ln(e)'), 4, 1e-12, 'logs');
  assert.throws(() => ev('foo(2)'), /Unknown name/); assert.throws(() => ev('2 +'), /ends too soon/); assert.throws(() => ev('sin 30'), /parentheses/); assert.throws(() => ev('1.5!'), /whole number/);
  assert.equal(await run('scientific-calculator', [], 'Degrees', 'r = 2\npi r^2\nans / pi'), 'r = 2\n12.566370614359\n4');
  assert.deepEqual(E.quadratic(1, -3, 2).slice(1, 3), ['x₁ = 1', 'x₂ = 2']); assert.deepEqual(E.quadratic(1, 2, 5).slice(1, 3), ['x₁ = -1 + 2i', 'x₂ = -1 − 2i']);
  assert.deepEqual(E.quadratic(1, -2e8, 1).slice(1, 2), ['x₁ = 0.000000005']); // the stable form keeps the small root
  assert.match(await run('modulo-calculator', ['-17', '5']), /never negative\)\s+3\n.*JS, Java\)\s+-2/);
  assert.equal(E.fact(20), 2432902008176640000n);
  assert.match(await run('factorial-calculator', ['25']), /Trailing zeros\s+6/);
  assert.match(await run('exponent-calculator', ['2', '100'], 'Power (xⁿ)'), /1267650600228229401496703205376/);
  assert.match(await run('exponent-calculator', ['-8', '3'], 'Root (ⁿ√x)'), /\s-2$/);
  assert.match(await run('ratio-calculator', ['1920', '1080', '']), /Simplest form\s+16 : 9/);
  // words
  assert.equal(E.words('1000001'), 'one million one'); assert.equal(E.words('115'), 'one hundred fifteen'); assert.equal(E.words('90'), 'ninety'); assert.equal(E.words('0'), 'zero');
  assert.equal(E.wordsIndian('12500000'), 'one crore twenty-five lakh'); assert.equal(E.wordsIndian('125430'), 'one lakh twenty-five thousand four hundred thirty');
  assert.equal(E.ordinal(E.words('22')), 'twenty-second'); assert.equal(E.ordinal('twelve'), 'twelfth'); assert.equal(E.ordinal('ninety'), 'ninetieth');
  assert.equal(E.amountWords('1250.50', 'US dollar'), 'One Thousand Two Hundred Fifty Dollars And Fifty Cents Only');
  assert.equal(E.amountWords('125430.75', 'Indian rupee'), 'Rupees One Lakh Twenty-Five Thousand Four Hundred Thirty And Seventy-Five Paise Only');
  assert.equal(E.amountWords('1', 'British pound', 'UPPER CASE'), 'ONE POUND ONLY');
  assert.match(await run('number-to-words', [], 'Words', '-7.25'), /minus seven point two five/);
  // fancy text round trip
  const styles = E.fancy('Hello World 2025');
  assert.equal(styles.find(([n]) => n === 'Bold')![1], '𝐇𝐞𝐥𝐥𝐨 𝐖𝐨𝐫𝐥𝐝 𝟐𝟎𝟐𝟓'); assert.equal([...styles.find(([n]) => n === 'Script')![1]][0], 'ℋ');
  for (const [n, v] of styles) { const back = E.plain(v); assert.equal(n === 'Squared' ? back.toLowerCase() : back, n === 'Squared' ? 'hello world 2025' : 'Hello World 2025', `plain(${n})`); }
  // social
  assert.equal(E.xLength('hi https://example.com/a/very/long/path'), 3 + 23); assert.equal(E.xLength('日本'), 4); assert.equal(E.graphemes('👍🏽 ok'), 4);
  const long = Array.from({ length: 60 }, (_, i) => `word${i}.`).join(' '), posts = E.thread(long, 50);
  assert.ok(posts.length > 5 && posts.every((p) => E.graphemes(p) <= 50), 'thread fits');
  assert.equal(posts.map((p) => p.replace(/ \d+\/\d+$/, '')).join(' '), long); assert.match(posts[0], / 1\/\d+$/);
  assert.equal(await run('caption-formatter', [], 'Keep blank lines', 'a  \n\nb'), 'a\n\u2800\nb');
  assert.equal(await run('hashtag-formatter', ['CamelCase', 'Space'], '', 'web development, open source'), '#WebDevelopment #OpenSource');
  assert.equal(await run('line-break-formatter', [], 'Join lines, keep paragraphs', 'one\ntwo exam-\nple\n\nthree'), 'one two example\n\nthree');
  // random
  let k = 0; const seq = (n: number) => [2, 5, 0][k++ % 3] % n;
  assert.deepEqual(E.rollDice('3d6+2', seq), { rolls: [3, 6, 1], total: 12 }); assert.throws(() => E.rollDice('banana'), /Write dice/);
  // barcodes
  assert.equal(E.eanCheck('590123412345'), '7'); assert.equal(E.ean13('590123412345').digits, '5901234123457'); assert.equal(E.ean13('5901234123457').bits.length, 95);
  assert.throws(() => E.ean13('5901234123458'), /should be 7/); assert.equal(E.upcA('03600029145').digits, '036000291452'); assert.equal(E.upcA('036000291452').bits, E.ean13('0036000291452').bits);
  const c128 = E.code128('ABC123456'), mods = [...c128].reduce((t, c) => t + +c, 0);
  assert.equal(mods, (1 + 3 + 1 + 3 + 1) * 11 + 13, 'Code 128: start B, A B C, switch to C, 3 digit pairs, check, stop');
  assert.equal(E.code128('ABC').length, 6 * 5 + 7); assert.throws(() => E.code128('é'), /printable ASCII/);
  // documents
  const rows = E.docRows('items', '"Design, logo", 2, 450\nHosting, 12, 15');
  assert.deepEqual(rows.rows[0], ['Design, logo', '2', '450.00', '900.00']); assert.deepEqual(rows.amounts, [900, 180]);
  assert.deepEqual(E.docRows('hours', '2025-03-03, 6.5, API work', 100).amounts, [650]);
  assert.throws(() => E.docRows('items', 'Widget, two, 5'), /quantity must be a number/);
  const L = await import('@cantoo/pdf-lib');
  for (const [slug, total] of [['invoice-generator', 'total $1,620.00'], ['credit-note', 'total -$45.00'], ['invoice-hours', 'total $1,686.25'], ['packing-slip', '3 items']] as const) {
    const t = E.TOOLS[slug] as import('./types.ts').FileTool, r = await t.run([], { mode: '', args: (t.args ?? []).map(([, d]) => d) });
    assert.ok(r.files![0].note!.includes(total), `${slug}: ${r.files![0].note}`);
    const pdf = await L.PDFDocument.load(new Uint8Array(await r.files![0].blob.arrayBuffer())); assert.equal(pdf.getPageCount(), 1, slug);
  }
}
// leftovers: UUID v7, unit converters, mock data, one-style aliases
{
  const E = await import('./everyday.ts'), M = await import('./micro.ts');
  const run = (slug: string, input: string, args: string[]) => (E.TOOLS[slug] as Micro).run(input, { mode: '', args }) as string;
  const u = M.uuidv7(0x0189abcdef01);
  assert.match(u, /^0189abcd-ef01-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, 'v7 layout: time, version 7, RFC variant');
  assert.ok(M.uuidv7(1) < M.uuidv7(2) && M.uuidv7(Date.now()) > M.uuidv7(Date.now() - 1000), 'v7 sorts by time');
  const conv = (c: string, v: number, f: string, to: string) => E.convertUnit(c, v, f).find(([n]) => n === to)![1];
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), `${a} vs ${b}`);
  near(conv('length', 1, 'mile (mi)', 'kilometre (km)'), 1.609344); near(conv('length', 1, 'foot (ft)', 'inch (in)'), 12);
  near(conv('weight', 1, 'stone (st)', 'pound (lb)'), 14); near(conv('volume', 1, 'gallon (US)', 'cup (US)'), 16);
  near(conv('temperature', 100, 'Celsius (°C)', 'Fahrenheit (°F)'), 212); near(conv('temperature', -40, 'Fahrenheit (°F)', 'Celsius (°C)'), -40); near(conv('temperature', 0, 'Kelvin (K)', 'Celsius (°C)'), -273.15);
  near(conv('bytes', 1e12, 'byte (B)', 'gibibyte (GiB)'), 1e12 / 2 ** 30); near(conv('area', 1, 'hectare (ha)', 'square metre (m²)'), 1e4); near(conv('speed', 36, 'kilometre per hour (km/h)', 'metre per second (m/s)'), 10);
  assert.match(run('temperature-converter', '100', ['Celsius (°C)']), /Fahrenheit \(°F\)\s+212\n/);
  assert.throws(() => run('temperature-converter', '-500', ['Celsius (°C)']), /absolute zero/); assert.throws(() => run('length-converter', 'ten', ['metre (m)']), /not a number/);
  const csv = (M.MICRO['mock-csv'].run('', { mode: '', args: ['5', 'id, name, email, active', 'Comma'] }) as string).split('\n');
  assert.equal(csv.length, 6); assert.equal(csv[0], 'id,name,email,active'); assert.match(csv[5], /^5,[^,]+ [^,]+,[a-z]+\.[a-z]+\d*@example\.com,(true|false)$/);
  assert.throws(() => M.MICRO['mock-csv'].run('', { mode: '', args: ['5', 'id, salary', 'Comma'] }), /Unknown column "salary"/);
  assert.match(M.MICRO['random-name'].run('', { mode: '', args: ['3', 'Email'] }) as string, /^([a-z]+\.[a-z]+\d*@example\.com\n?){3}$/);
  assert.equal(run('bold-text-generator', 'Hi 2', []), '𝐇𝐢 𝟐'); assert.equal(E.plain(run('bubble-text', 'Hi', [])), 'Hi');
}
console.log('everyday.ts: exact checks passed');

// ---------- guides: every catalogue tool needs intro, steps, good-for and FAQs ----------
{
  const { TOOL_GUIDES } = await import('../../data/tool-guides.ts');
  const { MODULE_GUIDES } = await import('../../data/guides/index.ts');
  for (const k of Object.keys(MODULE_GUIDES)) assert.ok(hrefs.includes(k), `guide for ${k} has no catalogue entry (typo in slug?)`);
  for (const [k, g] of Object.entries(TOOL_GUIDES)) assert.ok(g.intro.length > 60 && g.steps.length >= 2 && g.goodFor.length >= 1 && g.faqs.length >= 1, `guide ${k} is too thin`);
  const missing = SITE_TOOLS.filter((t) => !TOOL_GUIDES[t.href]).map((t) => t.href.slice(7));
  assert.deepEqual(missing, [], 'tools without a guide (add one under src/data/guides/)');
  console.log(`guides: all ${SITE_TOOLS.length} tools have a guide`);
}

// ---------- landing paste box: suggested tools exist, files are routed by kind and handed to the right drop zone ----------
{
  const { ROUTES, fileKind, isTextFile, textKind } = await import('../../data/paste-routes.ts');
  const { accepts, handoff, takeHandoff } = await import('./handoff.ts');
  for (const [k, slugs] of Object.entries(ROUTES)) for (const s of slugs) assert.ok(hrefs.includes(`/tools/${s}`), `paste route ${k} → ${s} is not in the catalogue`);
  assert.equal(fileKind({ name: 'a.PDF', type: '' }), 'pdf'); assert.equal(fileKind({ name: 'x', type: 'image/png' }), 'image');
  assert.equal(fileKind({ name: 'l.svg', type: 'image/svg+xml' }), 'svg'); assert.equal(fileKind({ name: 'c.mov', type: '' }), 'video');
  assert.equal(fileKind({ name: 'b.bin', type: 'application/octet-stream' }), 'file');
  // spreadsheets (and CSVs too big to paste) bring up the table tools, which take the dropped file as-is
  for (const name of ['big.csv', 'big.tsv']) assert.equal(fileKind({ name, type: '' }), 'csv', name);
  for (const name of ['r.xlsx', 'r.XLS', 'r.xlsm', 'r.ods']) assert.equal(fileKind({ name, type: '' }), 'excel', name);
  assert.equal(fileKind({ name: 'x', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'excel');
  { const { MODULES } = await import('./registry.ts');
    const table = new Set(Object.values(MODULES).flatMap((m) => Object.entries(m as Record<string, { table?: boolean }>)).filter(([, t]) => t.table).map(([s]) => s));
    // CSV Studio is a hand-built page whose drop zone takes the hand-off
    for (const s of [...ROUTES.csv, ...ROUTES.excel]) assert.ok(table.has(s) || s === 'csv-studio', `${s} is offered for a dropped spreadsheet but can't open files`);
    // Excel has its own catalogue group, listed apart from the CSV tools; its tools open on the Files tab
    const excel = TOOL_GROUPS.find((g) => g.id === 'excel');
    assert.ok(excel && excel.tools.length >= 5, 'an Excel group with its tools');
    const { MODULES: M } = await import('./registry.ts');
    for (const [, , href] of excel!.tools) { const s = href.slice(7); const t = Object.values(M).find((m) => m[s])?.[s] as { table?: boolean; filesFirst?: boolean } | undefined;
      assert.ok(t?.table, `${s} is a table tool`); if (s.startsWith('excel-')) assert.ok(t?.filesFirst, `${s} opens on the Files tab`); }
    assert.equal(ROUTES.excel[0], 'excel-viewer', 'a dropped workbook offers the Excel tools first'); }
  // a dropped file lists every catalogued tool that accepts it, hand-picked ones first
  { const { FILE_ACCEPT } = await import('./registry.ts');
    const { opensWith } = await import('../../data/paste-routes.ts');
    const { TOOL_GUIDES } = await import('../../data/tool-guides.ts');
    const tableSlugs = FILE_ACCEPT.filter(([, a]) => a.includes('.xlsx')).map(([s]) => s);
    assert.ok(tableSlugs.length >= 16, 'every table tool opens Excel files');
    const xlsx = opensWith([{ name: 'r.xlsx', type: '' }], 'excel', FILE_ACCEPT);
    assert.equal(xlsx[0], ROUTES.excel[0], 'hand-picked tools come first');
    for (const s of tableSlugs) if (hrefs.includes(`/tools/${s}`)) assert.ok(xlsx.includes(s), `${s} missing for a dropped .xlsx`);
    assert.equal(new Set(xlsx).size, xlsx.length, 'no tool listed twice');
    assert.ok(xlsx.every((s) => hrefs.includes(`/tools/${s}`)), 'only catalogued tools');
    const pdf = opensWith([{ name: 'a.pdf', type: 'application/pdf' }], 'pdf', FILE_ACCEPT);
    assert.ok(pdf.length > ROUTES.pdf.length, 'a PDF lists more than the shortlist');
    assert.ok(!pdf.includes('images-to-pdf') || ROUTES.pdf.includes('images-to-pdf'), 'tools that cannot open a PDF are not offered for one');
    // CSV and Excel are named where people look: search keywords and the tool guides
    for (const s of tableSlugs) {
      const t = SITE_TOOLS.find((x) => x.href === `/tools/${s}`); if (!t) continue;
      assert.ok(/excel/.test(t.hay), `${s}: search for "excel" should find it`);
      assert.ok(TOOL_GUIDES[t.href].faqs.some((f) => /excel/i.test(f.q)), `${s}: guide should say it opens Excel files`);
    } }
  assert.ok(isTextFile({ name: 'd.csv', type: '' }) && !isTextFile({ name: 'l.svg', type: 'image/svg+xml' }));
  assert.equal(textKind('1700000000'), 'timestamp'); assert.equal(textKind('#cc7c5e'), 'color'); assert.equal(textKind('hello world'), null);
  assert.ok(accepts('.pdf,application/pdf', { name: 'A.PDF', type: '' }) && accepts('image/*', { name: 'p', type: 'image/webp' }) && !accepts('image/*', { name: 'a.pdf', type: 'application/pdf' }) && accepts('', { name: 'z', type: '' }));
  // Regression: ISSUE-001..004 — dropped files that showed no tools or the wrong ones
  // Found by /qa on 2026-12-11 (test_files pack: docx, pptx, Dockerfile, .go, .ini, .css, .ts, .tar.gz…)
  {
    assert.ok(accepts('*/*', { name: 'Dockerfile', type: '' }) && accepts('*/*', { name: 'r.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), '*/* takes any file');
    const { FILE_ACCEPT } = await import('./registry.ts');
    const { opensWith, textHint } = await import('../../data/paste-routes.ts');
    for (const [name, type, kind] of [['r.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'doc'], ['d.pptx', '', 'doc'], ['b.epub', 'application/epub+zip', 'doc'], ['n.rtf', 'text/rtf', 'doc'],
      ['p.heic', '', 'heic'], ['a.tar.gz', 'application/gzip', 'archive'], ['a.bz2', '', 'archive'], ['s.aiff', '', 'audio'], ['Dockerfile', '', 'file']] as const) {
      const k = fileKind({ name, type }), tools = opensWith([{ name, type }], k, FILE_ACCEPT);
      assert.equal(k, kind, name); assert.ok(tools.length >= 3, `${name} gets tools, got ${tools.join()}`);
    }
    assert.equal(opensWith([{ name: 'r.docx', type: '' }], 'doc', FILE_ACCEPT)[0], 'document-to-text');
    assert.equal(opensWith([{ name: 'a.tar.gz', type: '' }], 'archive', FILE_ACCEPT)[0], 'zip-browser');
    for (const [name, kind, fmt] of [['s.ini', 'ini', 'text'], ['.env', 'ini', 'text'], ['s.toml', 'toml', 'text'], ['s.jsonl', 'jsonl', 'text'], ['s.tsv', 'tsv', 'csv'],
      ['s.json5', 'json', 'json5'], ['bad.yaml', 'yaml', 'yaml'], ['q.csv', 'csv', 'csv']] as const)
      assert.deepEqual(textHint(name), { kind, fmt }, name);
    // source files open in the code view, labelled with their language
    for (const [name, kind, lang] of [['s.css', 'css', 'CSS'], ['x.py', 'code', 'Python'], ['Dockerfile', 'code', 'Dockerfile'], ['main.tf', 'code', 'Terraform'], ['s.ts', 'code', 'TypeScript'], ['s.mjs', 'js', 'JavaScript'], ['a.cpp', 'code', 'C++']] as const)
      assert.deepEqual(textHint(name), { kind, fmt: 'code', lang }, name);
    const { kindOfFormat } = await import('../../data/paste-routes.ts');
    assert.equal(kindOfFormat('math'), 'math'); assert.equal(kindOfFormat('dates'), 'date'); assert.equal(kindOfFormat('code', 'JavaScript'), 'js'); assert.equal(kindOfFormat('code', 'Go'), 'code');
    assert.equal(textHint('notes.txt'), null, '.txt is left to the detector');
    assert.ok(isTextFile({ name: 's.ts', type: 'video/mp2t' }) && isTextFile({ name: 'sample.go', type: '' }) && !isTextFile({ name: 'n.rtf', type: 'text/rtf' }));
    for (const k of ['tsv', 'toml', 'ini', 'jsonl', 'css', 'js', 'code', 'math', 'heic', 'doc'] as const) assert.ok(ROUTES[k].length, k);
    // the new converters
    const { iniToObj, objToIni, jsonlToArray, arrayToJsonl } = await import('./dev.ts');
    assert.deepEqual(iniToObj('; c\nname = A ; note\nexport PORT=3000\n[db]\npass = "p;w#d"\non = TRUE\nzip = 007'), { name: 'A', PORT: 3000, db: { pass: 'p;w#d', on: true, zip: '007' } });
    assert.throws(() => iniToObj('[a]\njust words'), /Line 2/);
    assert.deepEqual(iniToObj(objToIni({ a: 1, s: { b: ' x ', c: { d: false } } })), { a: 1, s: { b: ' x ' }, 's.c': { d: false } });
    assert.deepEqual(jsonlToArray('{"a":1}\n\n[2]\n'), [{ a: 1 }, [2]]);
    assert.throws(() => jsonlToArray('{"a":1}\n{bad'), /Line 2/);
    assert.equal(arrayToJsonl([{ a: 1 }, 'x']), '{"a":1}\n"x"');
    // archives: tar, tar.gz and single .gz
    const { untar, gunzip, docText, rtfText } = await import('./files.ts');
    const { concat } = await import('./pixels.ts');
    const { gzipSync } = await import('node:zlib');
    const tarOf = (entries: [string, string][]) => {
      const blocks: Uint8Array[] = [];
      for (const [name, body] of entries) {
        const h = new Uint8Array(512), data = new TextEncoder().encode(body), put = (s: string, o: number) => h.set(new TextEncoder().encode(s), o);
        put(name, 0); put(data.length.toString(8).padStart(11, '0'), 124); put('0', 156); put('ustar', 257);
        const pad = new Uint8Array(Math.ceil(data.length / 512) * 512); pad.set(data);
        blocks.push(h, pad);
      }
      return concat([...blocks, new Uint8Array(1024)]);
    };
    const tar = tarOf([['./a.txt', 'hello'], ['dir/b.json', '{"x":1}']]);
    assert.deepEqual(untar(tar).map((e) => [e.name, new TextDecoder().decode(e.data)]), [['a.txt', 'hello'], ['dir/b.json', '{"x":1}']]);
    assert.throws(() => untar(tar.subarray(0, 515)), /truncated/);
    assert.deepEqual(await gunzip(new Uint8Array(gzipSync(tar))), tar);
    // documents: DOCX, PPTX, ODT, EPUB and RTF text in reading order
    const { zipSync, unzipSync, strToU8 } = await import('fflate');
    const z = (o: Record<string, string>) => unzipSync(zipSync(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, strToU8(v)]))));
    assert.deepEqual(docText(z({ 'word/document.xml': '<w:body><w:p><w:r><w:t>Hello</w:t></w:r><w:r><w:tab/><w:t xml:space="preserve">A &amp; B</w:t></w:r></w:p><w:p><w:r><w:t>Two</w:t></w:r></w:p></w:body>' })), { kind: 'Word document', text: 'Hello\tA & B\nTwo' });
    assert.equal(docText(z({ 'ppt/slides/slide10.xml': '<a:p><a:r><a:t>Ten</a:t></a:r></a:p>', 'ppt/slides/slide2.xml': '<a:p><a:r><a:t>Two</a:t></a:r></a:p>' }))!.text, '--- Slide 2 ---\nTwo\n\n--- Slide 10 ---\nTen');
    assert.equal(docText(z({ mimetype: 'application/vnd.oasis.opendocument.text', 'content.xml': '<text:h>Title</text:h><text:p>a<text:s text:c="2"/>b</text:p>' }))!.text, 'Title\na  b');
    assert.equal(docText(z({ 'META-INF/container.xml': '<rootfile full-path="OEBPS/c.opf"/>', 'OEBPS/c.opf': '<item id="b" href="t/2.xhtml"/><item id="a" href="t/1.xhtml"/><itemref idref="a"/><itemref idref="b"/>',
      'OEBPS/t/1.xhtml': '<html><head><title>x</title></head><body><h1>One</h1><p>first</p></body></html>', 'OEBPS/t/2.xhtml': '<p>second &#233;</p>' }))!.text, 'One\nfirst\n\nsecond é');
    assert.equal(docText(z({ 'a.txt': 'x' })), null);
    assert.equal(rtfText('{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}{\\*\\generator W;}\\f0 Hello \\b world\\b0\\par caf\\\'e9 \\u8364? end}'), 'Hello world\ncafé € end');
    console.log('paste box: dropped documents, archives, code and config files get their tools');
  }
  const f = (name: string, type: string) => ({ name, type }) as File;
  await handoff([f('a.pdf', 'application/pdf'), f('b.png', 'image/png'), f('c.pdf', 'application/pdf')]);
  assert.deepEqual((await takeHandoff('application/pdf', true)).map((x) => x.name), ['a.pdf', 'c.pdf']);
  const tick = () => new Promise((r) => setTimeout(r)); // taking empties the parcel a tick later (React dev runs effects twice)
  await tick();
  assert.deepEqual(await takeHandoff('', true), [], 'a hand-off is used up once taken');
  await takeHandoff(''); // a page with nothing waiting reads null…
  await handoff([f('d.pdf', 'application/pdf')]);
  assert.deepEqual((await takeHandoff('.pdf')).map((x) => x.name), ['d.pdf'], '…and a later hand-off is still read fresh');
  // pasted text reaches a file-only tool as a file in a format it takes, once; a tool taking no text format gets nothing
  const { handoffText } = await import('./handoff.ts');
  await handoffText('a,b\n1,2');
  assert.deepEqual(await takeHandoff('.pdf,application/pdf'), [], 'no text format: nothing');
  const [csv] = await takeHandoff('.csv,.tsv,text/csv');
  assert.equal(csv.name, 'pasted.csv'); assert.equal(await csv.text(), 'a,b\n1,2');
  await tick();
  assert.deepEqual(await takeHandoff('.csv'), [], 'pasted text is used up once taken');
  // a pasted data: URL arrives as the image itself; SVG markup becomes .svg, other text never does
  await handoffText('data:image/png;base64,iVBORw0KGgo=');
  const [png] = await takeHandoff('image/*,.svg'); assert.equal(png.name, 'pasted.png'); assert.equal(png.type, 'image/png'); assert.equal(png.size, 8);
  await tick(); await handoffText('just words');
  assert.deepEqual(await takeHandoff('image/*,.svg'), [], 'plain text is not an SVG');
  await tick(); await handoffText('<svg xmlns="http://www.w3.org/2000/svg"/>');
  assert.equal((await takeHandoff('image/*,.svg'))[0].name, 'pasted.svg');
  console.log('paste routes: all suggestions resolve, file routing ok');
}

// "Most used": the visitor's tools first (by count, then recency), then the fallback, no repeats, unknown hrefs dropped
{
  const { recordUse, mostUsed } = await import('../usage.ts');
  const mem: Record<string, string> = {};
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
  const known = (h: string) => h !== '/tools/gone';
  assert.deepEqual(mostUsed(['/a', '/b'], 5, known), ['/a', '/b'], 'no history: the fallback');
  recordUse('/c'); recordUse('/b'); recordUse('/b'); recordUse('/tools/gone');
  assert.deepEqual(mostUsed(['/a', '/b'], 3, known), ['/b', '/c', '/a']);
  mem['dst.usage.v1'] = 'not json';
  assert.deepEqual(mostUsed(['/a'], 3, known), ['/a'], 'a broken record falls back');
  // pinned tools come before everything, newest pin first; pinning twice unpins
  const { togglePin, pinned } = await import('../usage.ts');
  recordUse('/c');
  assert.equal(togglePin('/a'), true); togglePin('/d'); togglePin('/tools/gone');
  assert.deepEqual(pinned(), ['/tools/gone', '/d', '/a']);
  assert.deepEqual(mostUsed(['/b'], 4, known), ['/d', '/a', '/c', '/b'], 'pins, then usage, then the fallback');
  assert.equal(togglePin('/d'), false);
  assert.deepEqual(mostUsed(['/b'], 2, known), ['/a', '/c']);
  mem['dst.pins.v1'] = '{"no":1}';
  assert.deepEqual(pinned(), [], 'a broken pin list reads empty');
  console.log('usage: most used ok');
}
