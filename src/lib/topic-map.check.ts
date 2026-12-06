// Self-check: node --experimental-strip-types src/lib/topic-map.check.ts
import assert from 'node:assert';
import { cell, colsFor, road } from './topic-map.ts';

// Snake: row 0 left→right, row 1 right→left.
assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => cell(i, 3)), [
  { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 },
  { row: 1, col: 2 }, { row: 1, col: 1 }, { row: 1, col: 0 },
]);
assert.equal(colsFor(1200), 4);
assert.equal(colsFor(400), 1);
const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
const d = road(pts, 2);
assert.ok(d.startsWith('M0 0 L100 0 C170 0 170 100 100 100'), d); // turn bulges right after a row ending on the right
console.log('topic-map ok');
