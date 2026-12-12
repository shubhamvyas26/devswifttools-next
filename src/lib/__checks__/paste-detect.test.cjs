// Self-check for paste-anything detection: node site/detect.test.cjs
const assert = require('node:assert');
const D = require('../paste-detect.js');
const cases = {
  json: '{"a":1,"b":[true,null]}',
  json5: "{a: 1, // note\n b: 'x',}",
  yaml: 'service: billing\nretries: 3\nregions:\n  - eu-west-1\n  - us-east-2',
  xml: '<?xml version="1.0"?><note><to>Ops</to></note>',
  html: '<div class="x"><p>Hi</p></div>',
  sql: 'select id, name from users where active = 1 order by name',
  csv: 'id,name,role\n1,Ada,admin\n2,Linus,dev',
  md: '# Release notes\n\n- Faster **diff**\n- New [docs](/docs)',
  b64: 'aGVsbG8gZnJvbSBEZXZTd2lmdFRvb2xz',
  b64img: 'data:image/png;base64,iVBORw0KGgo=',
  text: 'correct horse battery staple',
  empty: '   '
};
for (const [want, input] of Object.entries(cases)) assert.strictEqual(D.detect(input), want, `detect(${JSON.stringify(input)})`);
assert.deepStrictEqual(D.parseYAML(cases.yaml), { service: 'billing', retries: 3, regions: ['eu-west-1', 'us-east-2'] });
assert.deepStrictEqual(D.parseYAML('items:\n  - name: a\n    n: 1\n  - name: b\n    n: 2'), { items: [{ name: 'a', n: 1 }, { name: 'b', n: 2 }] });
assert.deepStrictEqual(JSON.parse(D.json5ToJSON(cases.json5)), { a: 1, b: 'x' });
assert.deepStrictEqual(D.parseCSV(cases.csv), [{ id: 1, name: 'Ada', role: 'admin' }, { id: 2, name: 'Linus', role: 'dev' }]);
assert.strictEqual(D.toCSV([{ a: 1, b: 'x,y' }]), 'a,b\n1,"x,y"');
assert.ok(D.formatSQL("select a, b from t left join u on t.id = u.id where x = 'from here'").includes("LEFT JOIN u\n  ON t.id = u.id\nWHERE x = 'from here'"));
// a pasted date or epoch time is a date, not plain text to hash
for (const d of ['2024-05-01', '2024-05-01T10:30:00Z', '2024-05-01 10:30:00+05:30', 'Mon, 01 Jan 2024 10:00:00 GMT', 'May 1, 2024', '1 May 2024 14:05', '12/31/2024', '2024/12/31', '1714559400', '1714559400000', 'Tue May 14 2024 09:12:44 GMT+0530 (India Standard Time)'])
  assert.strictEqual(D.detect(d), 'date', `detect(${JSON.stringify(d)})`);
// every offset style lands on the same instant (JS keeps milliseconds, so .134567 reads as .134)
for (const d of ["2026-12-11 07:11:18.134 UTC", "2026-12-11 07:11:18.134567 UTC", "2026-12-11T07:11:18.134Z", "2026-12-11T12:41:18.134+05:30", "2026-12-11T12:41:18.134+0530", "2026-12-11 12:41:18.134 +05:30", "2026-12-11T02:11:18.134-05:00", "2026-12-10 23:11:18.134 -08:00", "2026-12-11 10:41:18.134 +03:30", "2026-12-11 12:56:18.134 +05:45", "2026-12-11T12:41:18.134+05:30[Asia/Kolkata]", "1796973078134"]) {
  assert.strictEqual(D.detect(d), "date", d); assert.strictEqual(D.parseDate(d).toISOString(), "2026-12-11T07:11:18.134Z", d);
}
for (const d of ["2026-12-11T07:11:18Z", "Fri, 11 Dec 2026 07:11:18 GMT", "20261211T124118+0530"]) { assert.strictEqual(D.detect(d), "date", d); assert.strictEqual(D.parseDate(d).toISOString(), "2026-12-11T07:11:18.000Z", d); }
for (const t of ['2024', 'release 2024-05-01 went out', 'May the force be with you', '1.2.3', '123456', 'id,date\n1,2024-05-01'])
  assert.notStrictEqual(D.detect(t), 'date', `not a date: ${JSON.stringify(t)}`);
D.transform('date', '2024-05-01T10:30:00Z').then(r => {
  const v = Object.fromEntries(r.views.map(x => [x.id, x.text]));
  assert.strictEqual(v.iso, '2024-05-01T10:30:00.000Z');
  assert.strictEqual(v.unix, '1714559400');
  assert.strictEqual(v.ms, '1714559400000');
  assert.ok(v.utc.startsWith('Wed, 01 May 2024 10:30:00'));
  return D.transform('date', '1714559400');
}).then(r => assert.strictEqual(r.views.find(x => x.id === 'iso').text, '2024-05-01T10:30:00.000Z'));
// lists of dates, sums and pasted source code each get their own view
assert.strictEqual(D.detect('2024-05-01\nMay 1, 2024\n1714559400'), 'dates');
for (const q of ['"2026-12-11"', "'2026-12-11'", '`2026-12-11`', ' "May 1, 2024" ']) assert.strictEqual(D.detect(q), 'date', q);
assert.strictEqual(D.detect('"2026-12-11"\n\'2026-12-12\'\n`2026-12-13`'), 'dates');
assert.notStrictEqual(D.detect('"2026-12-11\''), 'date', 'unmatched quotes are not stripped');
D.transform('date', '"2026-12-11T10:00:00Z"').then(r => assert.strictEqual(r.views.find(v => v.id === 'iso').text, '2026-12-11T10:00:00.000Z'));
assert.strictEqual(D.detect('Due dates\n2024-05-01\nMay 1, 2024\n1714559400'), 'dates', 'a header line is fine');
assert.notStrictEqual(D.detect('Shipped on 2024-05-01\nfixed the bug\nwrote docs'), 'dates');
for (const m of ['2 * 4 * 9 - 10 / 14', '(3 + 4) ^ 2', 'sqrt(16) + 2', '10 % 3\n2 × 3']) assert.strictEqual(D.detect(m), 'math', m);
for (const m of ['1.2.3', '+44 20 7946 0958', '2024-05-01', '123456']) assert.notStrictEqual(D.detect(m), 'math', m);
assert.ok(Math.abs(D.calc('2 * 4 * 9 - 10 / 14') - 71.28571428571429) < 1e-9); assert.strictEqual(D.calc('2^3^2'), 512); assert.strictEqual(D.calc('-2^2'), -4);
assert.throws(() => D.calc('2 + alert(1)'));
for (const [src, lang] of [['#include <iostream>\nint main() { std::cout << "hi"; }', 'C++'], ['package main\n\nfunc main() {}', 'Go'], ['def f(x):\n    return x', 'Python'], ['public class A { public static void main(String[] a) {} }', 'Java'], ['fn main() { let mut x = 1; }', 'Rust'], ['FROM node:22\nRUN npm ci', 'Dockerfile']])
  { assert.strictEqual(D.detect(src), 'code', src); assert.strictEqual(D.codeLang(src), lang, src); }
assert.strictEqual(D.detect('# Title\n\n```js\nconst a = 1;\n```'), 'md', 'a fenced code block is Markdown');
D.transform('dates', '2024-05-01\nnope\n1714559400').then(r => { assert.match(r.views[0].html, /not a date/); assert.strictEqual(r.views.find(v => v.id === 'iso').text, '2024-05-01T00:00:00.000Z\n2024-05-01T10:30:00.000Z'); });
// dates follow the visitor's zone and format, ISO by default, and say so
{ const d = new Date('2026-12-11T10:00:00Z');
  assert.strictEqual(D.zoned(d, 'Asia/Kolkata', 'iso'), '2026-12-11T15:30:00+05:30');
  assert.strictEqual(D.zoned(d, 'UTC', 'iso'), '2026-12-11T10:00:00Z');
  assert.strictEqual(D.zoned(d, 'America/New_York', 'iso'), '2026-12-11T05:00:00-05:00');
  assert.strictEqual(D.zoned(d, 'Asia/Kolkata', 'rfc'), 'Fri, 11 Dec 2026 15:30:00 +0530');
  assert.strictEqual(D.zoned(d, 'Asia/Kolkata', 'unix'), '1796983200');
  assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(D.zoned(d, 'Not/AZone', 'iso')), 'a bad zone falls back to the device zone'); }
D.transform('date', '2026-12-11T10:00:00Z', { tz: 'Asia/Kolkata' }).then(r => { assert.strictEqual(r.views.find(v => v.id === 'mine').text, '2026-12-11T15:30:00+05:30'); assert.match(r.note, /Asia\/Kolkata as ISO 8601/); });
D.transform('dates', '2026-12-11T10:00:00Z\n2026-12-12', { tz: 'UTC', dateFmt: 'unix' }).then(r => { assert.match(r.views[0].html, /<th>UTC<\/th>/); assert.match(r.note, /Unix seconds/); });
D.transform('csv', 'a,b\n1,2').then(r => { assert.strictEqual(r.views[0].id, 'table'); assert.match(r.views[0].html, /<th>a<\/th>/); });
D.transform('csv', 'a\tb\n1\t2').then(r => assert.deepStrictEqual(JSON.parse(r.views[1].text), [{ a: 1, b: 2 }]));
D.transform('html', '<p>x</p>').then(r => assert.strictEqual(r.views[0].frame, '<p>x</p>'));
D.transform('text', 'abc', { file: true }).then(r => assert.deepStrictEqual(r.views.map(v => v.id), ['plain', 'stats', 'clean']));
D.transform('text', 'abc').then(r => {
  assert.strictEqual(r.views.find(v => v.id === 'sha').text, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.strictEqual(r.views[0].id, 'stats', 'pasted text leads with stats, not a hash');
  console.log('detect.js self-check: all passed');
});
