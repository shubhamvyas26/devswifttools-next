import assert from 'node:assert/strict';
import { EMPTY, parse, stopStates, canMarkDone, read, write, reset } from './progress.ts';

assert.deepEqual(parse('not json'), EMPTY);
assert.deepEqual(parse('{"game":"yes","done":{"dsa/a":5,"dsa/b":"x"},"quiz":[]}').done, { 'dsa/a': 5 });
const stops = [{ id: 's1', title: 'A', articles: ['a', 'b'] }, { id: 's2', title: 'B', articles: ['c'] }, { id: 's3', title: 'C', articles: ['d'] }];
const p = { ...EMPTY, done: { 'dsa/a': 1, 'dsa/b': 1, 'dsa/d': 1, 'dsa/gone': 1 } };
assert.deepEqual(stopStates(stops, 'dsa', p), ['done', 'current', 'locked']);
stops[0].articles.push('new');
assert.deepEqual(stopStates(stops, 'dsa', p), ['current', 'locked', 'locked']);
assert.equal(canMarkDone('problem', 'dsa/a', { ...EMPTY, quiz: { 'dsa/a': true } }), false);
assert.equal(canMarkDone('concept', 'dsa/a', { ...EMPTY, quiz: { 'dsa/a': true } }), true);
// storage that throws
globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() {} } as any;
globalThis.window = { dispatchEvent() { return true; } } as any;
assert.equal(write((x) => ({ ...x, game: true })).game, true);
assert.equal(read().game, true);
// only setItem throws
globalThis.localStorage = { getItem() { return null; }, setItem() { throw new Error('quota'); }, removeItem() {} } as any;
reset();
write((x) => ({ ...x, game: true }));
write((x) => ({ ...x, done: { ...x.done, 'dsa/a': 1 } }));
assert.equal(read().game, true);
assert.equal(read().done['dsa/a'], 1);
console.log('prep: progress ok');
