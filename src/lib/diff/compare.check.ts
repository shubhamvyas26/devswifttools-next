// Self-check: node --experimental-strip-types src/lib/diff/compare.check.ts
import assert from 'node:assert';
import { compare } from './compare.ts';
import { DEFAULT_OPTS as O } from './types.ts';

{ // brokenJsonFallsBack
  const r = compare('{"a":1', '{"a":2}', O, 'json');
  assert.equal(r.mode, 'lines');
  assert.match(r.error ?? '', /line \d+/);
}
assert.equal(compare('id,name\n1,Ann', 'id,name\n1,Ann', O).label, 'CSV (rows by "id")'); // labels
{ // autoJson
  const r = compare('{"a":1,"b":2}', '{"b":2,"a":1}', O);
  assert.equal(r.mode, 'json');
  assert.deepEqual(r.stats, { changed: 0, added: 0, removed: 0, moved: 0 });
  assert.ok(r.rows && r.changes);
}
assert.equal(compare('a\nb', 'a\nc', O).label, 'Lines');
console.log('compare ok');
