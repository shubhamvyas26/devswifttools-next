// Self-check: node --experimental-strip-types src/lib/diff/prose.check.ts
import assert from 'node:assert';
import { diffProse, sentences } from './prose.ts';
import { DEFAULT_OPTS as O } from './types.ts';

{ // rewrap
  const a = 'Caches keep hot data close to the reader. They trade memory for speed. Stale entries are the price you pay.';
  const b = 'Caches keep hot data close\nto the reader. They trade memory\nfor speed. Stale entries are\nthe price you pay.';
  assert.equal(sentences(a).length, 3);
  assert.ok(diffProse(a, b, O).rows.every((r) => r.kind === 'same'));
}
{ // oneWord
  const r = diffProse('The cache is warm. It serves reads.', 'The cache is cold. It serves reads.', O);
  const ch = r.rows.filter((x) => x.kind === 'changed');
  assert.equal(ch.length, 1);
  assert.ok(ch[0].segB!.some((s) => s.t === 'add' && s.s === 'cold'));
}
{ // newSentence
  const r = diffProse('The cache is warm. It serves reads.', 'The cache is warm. It serves reads. It also expires.', O);
  assert.deepEqual([r.stats.added, r.stats.changed, r.stats.removed], [1, 0, 0]);
}
console.log('prose ok');
