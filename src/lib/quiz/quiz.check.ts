// Run: node --no-warnings --experimental-strip-types src/lib/quiz/quiz.check.ts
import assert from 'node:assert/strict';
import type { Difficulty, Question } from './types.ts';
import { pickRound, shuffleOptions, scoreOf, tierOf } from './pick.ts';
import { richParts } from './rich.ts';
import { readBoard, recordRound, seenIds, markSeen, clearBoard, EMPTY } from './store.ts';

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

// Board: kept in the browser; anything unreadable counts as empty
{ const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  const st = mem();
  assert.deepEqual(readBoard(st), EMPTY);
  for (const bad of ['{bad', '{"v":2}', '[]', 'null', '{"v":1,"cats":5}']) { st.setItem('dst.quiz.v1', bad); assert.deepEqual(readBoard(st), EMPTY, bad); }
  clearBoard(st);
  const day = (d: number) => new Date(2026, 0, d, 12);
  recordRound('go', 6, day(1), st); let b = recordRound('go', 9, day(1), st);
  assert.deepEqual([b.cats.go.best, b.cats.go.played, b.streak.days], [9, 2, 1]);
  b = recordRound('js', 3, day(2), st); assert.equal(b.streak.days, 2);
  b = recordRound('js', 3, day(4), st); assert.equal(b.streak.days, 1);
  for (let i = 0; i < 25; i++) b = recordRound('go', i % 10, day(5), st);
  assert.equal(b.recent.length, 20); assert.equal(b.recent[0].score, 4); // newest first
  markSeen('go', ['a', 'b'], 3, st); assert.deepEqual([...seenIds('go', st)].sort(), ['a', 'b']);
  markSeen('go', ['c', 'd'], 3, st); assert.deepEqual([...seenIds('go', st)].sort(), ['c', 'd']); // pool used up: start over
  st.setItem('dst.quiz.seen.v1', '{"go":"oops"}'); assert.equal(seenIds('go', st).size, 0);
  clearBoard(st); assert.deepEqual(readBoard(st), EMPTY); assert.equal(seenIds('go', st).size, 0); }

// Contributed text is only ever text: HTML stays literal
assert.deepEqual(richParts('<img src=x onerror=alert(1)> and `a<b`'), [{ kind: 'para', parts: [{ kind: 'text', text: '<img src=x onerror=alert(1)> and ' }, { kind: 'code', text: 'a<b' }] }]);
assert.deepEqual(richParts('A **close** call.\nNext line'), [
  { kind: 'para', parts: [{ kind: 'text', text: 'A ' }, { kind: 'bold', text: 'close' }, { kind: 'text', text: ' call.' }] },
  { kind: 'para', parts: [{ kind: 'text', text: 'Next line' }] }]);
assert.deepEqual(richParts('Run:\n```go\nfmt.Println(1)\n```\nDone'), [
  { kind: 'para', parts: [{ kind: 'text', text: 'Run:' }] }, { kind: 'block', lang: 'go', text: 'fmt.Println(1)' }, { kind: 'para', parts: [{ kind: 'text', text: 'Done' }] }]);
assert.deepEqual(richParts('a ** b and ` c'), [{ kind: 'para', parts: [{ kind: 'text', text: 'a ** b and ` c' }] }]); // unclosed marks stay text

console.log('quiz ok');
