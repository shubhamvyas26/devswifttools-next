// Run: node --no-warnings --experimental-strip-types src/lib/quiz/quiz.check.ts
import assert from 'node:assert/strict';
import type { Difficulty, Question } from './types.ts';
import { pickRound, shuffleOptions, scoreOf, tierOf } from './pick.ts';

const seeded = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const q = (id: string, difficulty: Difficulty): Question => ({ id, category: 'c', difficulty, type: 'choice', question: id, options: ['a', 'b', 'c', 'd'], answer: 2, hint: 'h', explanation: 'e', author: 'x' });
const pool = (e: number, m: number, h: number) => [
  ...Array.from({ length: e }, (_, i) => q(`e${i}`, 'easy')), ...Array.from({ length: m }, (_, i) => q(`m${i}`, 'medium')), ...Array.from({ length: h }, (_, i) => q(`h${i}`, 'hard'))];
const RANK = { easy: 0, medium: 1, hard: 2 };
const ordered = (r: Question[]) => r.every((x, i) => i === 0 || RANK[r[i - 1].difficulty] <= RANK[x.difficulty]);

// a full pool: 3 easy, 4 medium, 3 hard, no repeats
{ const r = pickRound(pool(10, 10, 10), new Set(), seeded(1));
  assert.deepEqual(r.map((x) => x.difficulty[0]).join(''), 'eeemmmmhhh');
  assert.equal(new Set(r.map((x) => x.id)).size, 10); }
// a level missing: still 10, still easy → hard, no repeats
{ const r = pickRound(pool(12, 0, 0), new Set(), seeded(2));
  assert.equal(r.length, 10); assert.equal(new Set(r.map((x) => x.id)).size, 10); assert.ok(ordered(r)); }
{ const r = pickRound(pool(2, 3, 9), new Set(), seeded(3));
  assert.equal(r.length, 10); assert.ok(ordered(r)); assert.equal(new Set(r.map((x) => x.id)).size, 10); }
// unseen questions come first
{ const p = pool(12, 0, 0); const seen = new Set(p.slice(0, 8).map((x) => x.id));
  const r = pickRound(p, seen, seeded(4));
  for (const x of p.slice(8)) assert.ok(r.includes(x), `${x.id} unseen but not picked`); }
// a small pool plays whole
assert.equal(pickRound(pool(3, 2, 2), new Set(), seeded(5)).length, 7);
// shuffled options keep the right answer
for (let s = 0; s < 50; s++) {
  const x = shuffleOptions(q('z', 'easy'), seeded(s));
  assert.deepEqual([...x.options].sort(), ['a', 'b', 'c', 'd']);
  assert.equal(x.options[x.answer], 'c');
}
// half a point after a hint; tiers on whole points
assert.equal(scoreOf([{ correct: true, hinted: false }, { correct: true, hinted: true }, { correct: false, hinted: true }]), 1.5);
assert.equal(tierOf(8), 'won'); assert.equal(tierOf(7.5), 'close'); assert.equal(tierOf(5), 'close'); assert.equal(tierOf(4.5), 'lost');

console.log('quiz ok');
