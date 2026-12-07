// Self-check: node --experimental-strip-types src/lib/diff/tree.check.ts
import assert from 'node:assert';
import { diffTree, parseTree } from './tree.ts';
import { DEFAULT_OPTS as O } from './types.ts';

const j = (s: string) => { const r = parseTree(s, 'json'); assert.ok(r.ok); return r.value; };
{ // keyOrder
  assert.equal(diffTree(j('{"a":1,"b":2}'), j('{"b":2,"a":1}'), O).changes.length, 0);
}
{ // byId
  const r = diffTree(j('[{"id":1,"v":"x"},{"id":2,"v":"y"}]'), j('[{"id":2,"v":"y"},{"id":1,"v":"x"}]'), O);
  assert.equal(r.changes.filter((c) => c.kind === 'moved').length, 1); // a swap of two is one move
  assert.equal(r.stats.added + r.stats.removed, 0);
}
{ // nested
  const r = diffTree(j('{"spec":{"containers":[{"name":"api","image":"a:1"}]}}'), j('{"spec":{"containers":[{"name":"api","image":"a:2"}]}}'), O);
  assert.equal(r.changes.length, 1);
  assert.equal(r.changes[0].path, 'spec.containers[name=api].image');
  assert.equal(r.changes[0].kind, 'changed');
}
{ // typeChange
  assert.equal(diffTree(j('{"a":1}'), j('{"a":"1"}'), O).changes[0].kind, 'type');
}
{ // yamlError
  const r = parseTree('a: [1, 2', 'yaml');
  assert.equal(r.ok, false);
  assert.match((r as { error: string }).error, /line \d+, column \d+/);
}
{ // jsonError
  const r = parseTree('{"a":1', 'json');
  assert.equal(r.ok, false);
  assert.match((r as { error: string }).error, /line \d+, column \d+/);
}
{ // yaml ok + plain list without ids by content
  const r = parseTree('a: 1\nb: [x, y]', 'yaml');
  assert.ok(r.ok);
  const d = diffTree(r.value, (parseTree('a: 1\nb: [x, y, z]', 'yaml') as { value: unknown }).value, O);
  assert.deepEqual(d.changes.map((c) => [c.path, c.kind]), [['b[2]', 'added']]);
}
console.log('tree ok');
