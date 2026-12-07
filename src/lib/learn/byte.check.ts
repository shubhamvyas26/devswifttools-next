// Self-check: node --experimental-strip-types src/lib/learn/byte.check.ts
import assert from 'node:assert';
import { byteSpot, type MapStop } from './byte.ts';

const stop = (id: string, title: string, total: number, read: number, status: MapStop['status'] = 'lessons'): MapStop =>
  ({ id, title, subjects: [id], total, read, status });
const STOPS_FRESH = [stop('language', 'Your language', 5, 0), stop('dsa', 'DSA', 3, 0), stop('networking', 'Networking basics', 0, 0, 'reading-list')];
const STOPS_LANG_DONE = [stop('language', 'Your language', 5, 5), stop('dsa', 'DSA', 3, 1), stop('networking', 'Networking basics', 0, 0, 'reading-list')];
const STOPS_ALL_DONE = [stop('language', 'Your language', 5, 5), stop('dsa', 'DSA', 3, 3), stop('networking', 'Networking basics', 1, 1, 'reading-list')];

assert.deepEqual(byteSpot(STOPS_FRESH, null), { index: 0, line: 'Pick your language to start.' });
assert.equal(byteSpot(STOPS_LANG_DONE, 'go').index, 1);
assert.equal(byteSpot(STOPS_LANG_DONE, 'go').line, 'DSA next.');
assert.equal(byteSpot(STOPS_ALL_DONE, 'go').line, 'Path done. Go deeper in Learn.');
assert.equal(byteSpot(STOPS_ALL_DONE, 'go').index, 2);
// A language picked but nothing read yet: point at the language stop.
assert.deepEqual(byteSpot(STOPS_FRESH, 'go'), { index: 0, line: 'Your language next.' });
// An empty lessons stop (total 0) is never "finished"; Byte waits there.
assert.equal(byteSpot([stop('language', 'Your language', 1, 1), stop('lld', 'LLD', 0, 0)], 'go').index, 1);
assert.deepEqual(byteSpot([], null), { index: 0, line: 'Pick your language to start.' });
// Marked done by hand: the stop counts as finished even with lessons unread, so Byte moves on.
assert.equal(byteSpot([{ ...stop('language', 'Your language', 5, 5) }, { ...stop('dsa', 'DSA', 3, 0), done: true }, stop('lld', 'LLD', 4, 0)], 'go').index, 2);
console.log('byte ok');
