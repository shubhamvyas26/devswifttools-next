// Run: node --no-warnings --experimental-strip-types src/lib/mock/generate.check.ts
import assert from 'node:assert/strict';
import { createGenerator, toCsv, Seen } from './generate.ts';
import { writer, sheetRows } from './formats.ts';
import { generators } from './tokens.ts';
import { scanSchema } from './check.ts';
import { schemaFields } from '../../data/schemaFields.ts';

const take = (schema: unknown, n: number, seed?: number) => {
  const g = createGenerator(schema, { seed });
  return Array.from({ length: n }, () => g.next());
};

// The original bug: every record was identical.
const names = take({ n: '{{first_name}}' }, 20).map((r: any) => r.n);
assert.ok(new Set(names).size > 5, 'first_name varies between records');

// A string that is exactly one token keeps the value's type; mixed text stays a string.
const [r] = take({ age: '{{age}}', ok: true, hi: 'Hi {{first_name}}!' }, 1) as any[];
assert.equal(typeof r.age, 'number');
assert.equal(r.ok, true);
assert.match(r.hi, /^Hi \S+!$/);

// Every token in the sidebar has a generator, and the template-only aliases work.
for (const f of schemaFields) assert.ok(generators[f.key], `generator for ${f.key}`);
const [a] = take({ p: '{{phone_number}}', z: '{{zip_code}}', t: '{{iso_timestamp}}' }, 1) as any[];
assert.ok(a.p && a.z && !Number.isNaN(Date.parse(a.t)), 'aliases filled');

// Unknown tokens are reported, not left in the output.
assert.throws(() => createGenerator({ x: '{{nope}}', y: ['{{also_nope}}'] }), /Unknown tokens: \{\{nope\}\}, \{\{also_nope\}\}/);

// Same seed, same data.
assert.deepEqual(take({ e: '{{email}}', c: '{{city}}' }, 5, 42), take({ e: '{{email}}', c: '{{city}}' }, 5, 42));

// |unique on a small space stops with a clear error.
assert.throws(() => take({ g: '{{gender_short|unique}}' }, 50), /\{\{gender_short\|unique\}\} ran out of distinct values after \d+/);

// 100,000 records: identity tokens never repeat.
const t0 = Date.now();
const big = take({ id: '{{uuid}}', email: '{{email}}', user: '{{username}}', phone: '{{phone}}', order: '{{order_id}}', city: '{{city}}' }, 100_000) as any[];
const ms = Date.now() - t0;
for (const k of ['id', 'email', 'user', 'phone', 'order']) assert.equal(new Set(big.map((x) => x[k])).size, 100_000, `${k} unique`);
assert.ok(ms < 20_000, `100k records in ${ms} ms`);

// CSV flattens nested keys with dots and JSON-encodes arrays.
assert.equal(toCsv([{ a: 1, b: { c: 'x,y' }, d: [1, 2] }]), 'a,b.c,d\n1,"x,y","[1,2]"\n');

// Live check while typing: counts placeholders, names unknown ones, points at JSON errors.
assert.deepEqual(scanSchema('{"a":"{{uuid}}","b":["{{city|unique}} {{age}}"]}'), { ok: true, placeholders: 3 });
assert.deepEqual(scanSchema('{"a":"{{nope}}","b":"{{nope}} {{zip}}"}'), { ok: false, error: 'Unknown placeholders: {{nope}}, {{zip}}' });
const bad = scanSchema('{\n  "a": 1,\n}');
assert.equal(bad.ok, false);
assert.match((bad as { error: string }).error, /^Invalid JSON at line 3/);
assert.deepEqual(scanSchema('  '), { ok: false, error: 'Write a JSON record to generate from.' });

// Seen: repeats are refused across growth, values of different types don't clash.
{
  const seen = new Seen();
  for (let i = 0; i < 200_000; i++) assert.equal(seen.add(`v${i}`), true);
  assert.equal(seen.add('v123'), false);
  assert.equal(seen.add(7), true);
  assert.equal(seen.add('7'), true);
  assert.equal(seen.add(7), false);
}

// Every file format, from the same two records.
{
  const recs = [{ id: 1, name: 'Ann "A" <x>', ok: true, at: { city: "O'Hare" } }, { id: 2, name: 'Bo\tB', ok: false, at: { city: null } }];
  const file = (f: Parameters<typeof writer>[0], n = recs.length) => { const w = writer(f, recs, n, 't'); return w.head + recs.slice(0, n).map(w.row).join('') + w.tail; };
  assert.equal(file('csv'), 'id,name,ok,at.city\n1,"Ann ""A"" <x>",true,O\'Hare\n2,Bo\tB,false,\n');
  assert.equal(file('tsv'), 'id\tname\tok\tat.city\n1\tAnn "A" <x>\ttrue\tO\'Hare\n2\tBo B\tfalse\t\n');
  assert.deepEqual(JSON.parse(file('json')), recs);
  assert.equal(file('json', 0), '[]\n');
  assert.deepEqual(file('ndjson').trim().split('\n').map((l) => JSON.parse(l)), recs);
  assert.equal(file('xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<records>\n  <record><id>1</id><name>Ann "A" &lt;x&gt;</name><ok>true</ok><at.city>O\'Hare</at.city></record>\n  <record><id>2</id><name>Bo\tB</name><ok>false</ok><at.city></at.city></record>\n</records>\n');
  assert.equal(file('sql'), 'INSERT INTO "t" ("id", "name", "ok", "at.city") VALUES\n(1, \'Ann "A" <x>\', TRUE, \'O\'\'Hare\'),\n(2, \'Bo\tB\', FALSE, NULL);\n');
  // SQL starts a new INSERT every 1,000 rows and ends each with a semicolon
  const many = Array.from({ length: 2500 }, (_, i) => ({ i }));
  const w = writer('sql', many, many.length);
  const sql = many.map(w.row).join('');
  assert.equal(sql.match(/INSERT INTO/g)?.length, 3);
  assert.equal(sql.match(/;\n/g)?.length, 3);
  assert.deepEqual(sheetRows(recs), [['id', 'name', 'ok', 'at.city'], [1, 'Ann "A" <x>', true, "O'Hare"], [2, 'Bo\tB', false, null]]);
}

console.log(`mock ok (100k in ${ms} ms)`);
