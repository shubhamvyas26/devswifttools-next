// Self-check: node --experimental-strip-types src/lib/diff/lines.check.ts
import assert from 'node:assert';
import { diffLinesMode } from './lines.ts';
import { DEFAULT_OPTS } from './types.ts';

const O = DEFAULT_OPTS;
{ // typo
  const r = diffLinesMode('a\nconst x = getUser();\nb', 'a\nconst x = getUsers();\nb', O);
  const ch = r.rows.filter((x) => x.kind === 'changed');
  assert.equal(ch.length, 1);
  assert.equal(ch[0].segB!.filter((s) => s.t === 'add').map((s) => s.s).join(''), 's');
}
{ // rewrite
  const r = diffLinesMode('return total * rate;', 'throw new Error("no");', O);
  assert.deepEqual(r.rows.map((x) => x.kind).sort(), ['add', 'del']);
}
{ // moved
  const r = diffLinesMode('alpha line one\nbeta line two\ngamma line three', 'beta line two\ngamma line three\nalpha line one', O);
  assert.deepEqual([r.stats.moved, r.stats.added, r.stats.removed], [1, 0, 0]);
}
{ // emptySide
  const r = diffLinesMode('', 'x\ny', O);
  assert.deepEqual([r.stats.added, r.stats.removed], [2, 0]);
}
{ // crlfOnly
  assert.ok(diffLinesMode('a\r\nb', 'a\nb', O).rows.every((x) => x.kind === 'same'));
}
{ // ignoreCase
  assert.ok(diffLinesMode('Hello', 'hello', { ...O, ignoreCase: true }).rows.every((x) => x.kind === 'same'));
}
{ // hugeLine
  const t = performance.now();
  const r = diffLinesMode('x'.repeat(5000), 'x'.repeat(4999) + 'y', O);
  const ch = r.rows.filter((x) => x.kind === 'changed');
  assert.equal(ch.length, 1);
  assert.equal(ch[0].segA, undefined);
  assert.ok(performance.now() - t < 200, 'hugeLine too slow');
}
console.log('lines ok');
