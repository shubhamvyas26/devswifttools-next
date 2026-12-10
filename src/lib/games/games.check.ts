// Run: node --no-warnings --experimental-strip-types src/lib/games/games.check.ts
import assert from 'node:assert/strict';
import { addScore, readScores, clearScores, TOP } from './scores.ts';
import { newSnake, step as snakeStep, turn } from './snake.ts';
import * as glide from './glide.ts';
import * as bricks from './bricks.ts';
import { newMines, reveal, toggleFlag, chord, around, flagsLeft, board } from './mines.ts';
import { PER_LEVEL, wallsFor, tickMs } from './snake.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const seeded = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// scores: top 10 kept, best first, rank reported, junk ignored
{ const s = mem();
  for (let i = 1; i <= 12; i++) addScore('snake', i, false, new Date(2026, 0, i), s);
  const list = readScores('snake', s);
  assert.equal(list.length, TOP); assert.equal(list[0].score, 12); assert.equal(list.at(-1)!.score, 3);
  assert.equal(addScore('snake', 1, false, new Date(), s).rank, -1);
  assert.equal(addScore('snake', 50, false, new Date(), s).rank, 0);
  // ties: the newer score goes below the older one
  assert.equal(addScore('snake', 12, false, new Date(), s).rank, 2);
  // lower is better (times)
  addScore('mines-easy', 40, true, new Date(), s); assert.equal(addScore('mines-easy', 20, true, new Date(), s).rank, 0);
  clearScores('snake', s); assert.deepEqual(readScores('snake', s), []); assert.equal(readScores('mines-easy', s).length, 2);
  s.setItem('dst.games.v1', '{"snake":[{"score":"x"},null,{"score":3,"at":"t"}]}'); assert.deepEqual(readScores('snake', s), [{ score: 3, at: 't' }]);
  s.setItem('dst.games.v1', 'not json'); assert.deepEqual(readScores('snake', s), []); }

// snake: moves, eats and grows, can't reverse, dies on walls and itself
{ const s = newSnake(10, 10, seeded(1));
  const head = { ...s.body[0] };
  s.food = { x: head.x + 1, y: head.y };
  snakeStep(s, seeded(2));
  assert.equal(s.score, 1); assert.equal(s.body.length, 4); assert.deepEqual(s.body[0], { x: head.x + 1, y: head.y });
  assert.ok(!s.body.some((p) => p.x === s.food.x && p.y === s.food.y), 'food lands on a free square');
  turn(s, 'left'); assert.deepEqual(s.queue, [], 'no turning back on yourself');
  turn(s, 'up'); turn(s, 'left'); assert.deepEqual(s.queue, ['up', 'left'], 'two quick turns both count');
  const w = newSnake(10, 10, seeded(1)); w.food = { x: 0, y: 0 };
  for (let i = 0; i < 20 && !w.over; i++) snakeStep(w);
  assert.ok(w.over, 'the wall ends it'); }
{ const s = newSnake(10, 10, seeded(1)); s.food = { x: 0, y: 0 };
  s.body = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }];
  s.dir = 'right'; turn(s, 'down'); snakeStep(s); assert.ok(s.over, 'biting your body ends it'); }
{ const s = newSnake(10, 10, seeded(1)); s.food = { x: 0, y: 0 };
  s.body = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }];
  s.dir = 'right'; turn(s, 'down'); snakeStep(s); assert.ok(!s.over, 'chasing your own tail is fine: it moves away'); }

// snake levels: every PER_LEVEL bites a new level with walls, a fresh snake and the score kept
{ const s = newSnake(24, 24, seeded(7));
  for (let k = 0; k < PER_LEVEL; k++) { const h = s.body[0]; s.food = { x: h.x + 1, y: h.y }; snakeStep(s, seeded(k)); }
  assert.equal(s.level, 2); assert.ok(s.cleared); assert.equal(s.score, PER_LEVEL); assert.equal(s.body.length, 3);
  assert.ok(s.walls.length > 0, 'level 2 has walls'); assert.ok(tickMs(s) < tickMs({ level: 1, eaten: 0 }), 'and is faster');
  assert.ok(!s.walls.some((w) => w.x === s.food.x && w.y === s.food.y), 'food never in a wall');
  const h = s.body[0]; s.food = { x: h.x + 1, y: h.y }; snakeStep(s); assert.equal(s.score, PER_LEVEL + 2, 'a bite is worth the level'); }
for (let lv = 1; lv < 12; lv++) { const w = wallsFor(lv, 24, 24, seeded(lv)); assert.ok(!w.some((p) => Math.abs(p.y - 12) <= 1), 'the start lane stays clear'); }
{ const s = newSnake(10, 10, seeded(1)); s.walls = [{ x: s.body[0].x + 1, y: s.body[0].y }]; snakeStep(s); assert.ok(s.over, 'a wall block ends it'); }

// glide: falls, flaps up, scores a gap, dies on the ground and on a column
{ const g = glide.newGlide(); const y0 = g.y;
  glide.step(g, 0.1); assert.ok(g.y > y0, 'gravity pulls down');
  glide.flap(g); glide.step(g, 0.05); assert.ok(g.vy < 0, 'a flap lifts');
  assert.ok(g.pipes.length > 0, 'columns appear'); }
{ const g = glide.newGlide(); g.pipes = [{ x: glide.BX - glide.R - glide.PW - 1, gap: g.y - glide.GAP / 2, passed: false }];
  glide.step(g, 0.001); assert.equal(g.score, 1); }
{ const g = glide.newGlide(); for (let i = 0; i < 400 && !g.over; i++) glide.step(g, 1 / 60, () => 0.5); assert.ok(g.over, 'falling ends on the ground'); }
{ const g = glide.newGlide(); g.pipes = [{ x: glide.BX - 10, gap: g.y + 40, passed: false }]; assert.ok(glide.hit(g), 'the column above the gap is solid'); }

// glide levels: every PER_LEVEL gaps the gaps narrow and the score per gap goes up
{ const g = glide.newGlide();
  for (let k = 0; k < glide.PER_LEVEL; k++) { g.pipes = [{ x: glide.BX - glide.R - glide.PW - 1, gap: g.y - glide.GAP / 2, passed: false }]; g.vy = 0; glide.step(g, 0.001); }
  assert.equal(g.level, 2); assert.equal(g.score, glide.PER_LEVEL);
  assert.ok(glide.gapSize(2) < glide.GAP && glide.speedAt(2) > glide.speedAt(1)); }

// bricks: ball stays on the paddle until launch, breaks a brick, loses a life below the paddle
{ const b = bricks.newBricks(); bricks.movePaddle(b, 100); assert.equal(b.x, 100);
  bricks.step(b, 1); assert.ok(b.stuck);
  bricks.movePaddle(b, -50); assert.equal(b.px, bricks.PADW / 2, 'the paddle stays on screen');
  bricks.launch(b); assert.ok(!b.stuck && b.vy < 0);
  for (let i = 0; i < 600 && b.score === 0; i++) bricks.step(b, 1 / 60);
  assert.ok(b.score > 0 && b.wall.filter(Boolean).length === bricks.COLS * bricks.ROWS - 1, 'one brick per hit');
  assert.ok(b.vy > 0, 'and it bounces back down'); }
{ const b = bricks.newBricks(); bricks.launch(b); b.x = 10; b.y = bricks.H - 2; b.vx = 0; b.vy = 300; b.px = bricks.W - 50;
  bricks.step(b, 0.1); assert.equal(b.lives, 2); assert.ok(b.stuck); }
{ const b = bricks.newBricks(); bricks.launch(b); b.wall = b.wall.map((_, i) => (i === 0 ? 1 : 0));
  const r = bricks.brickRect(0); b.x = r.x + bricks.BW / 2; b.y = r.y + bricks.BH + bricks.BR + 1; b.vx = 0; b.vy = -300;
  bricks.step(b, 0.05); assert.equal(b.level, 2, 'a cleared wall comes back'); assert.ok(b.wall.some(Boolean) && b.stuck && b.cleared);
  assert.equal(b.score, bricks.ROWS * 10, 'score carries on');
  assert.ok(b.wall.slice(0, bricks.COLS).some((h) => h === 2), 'level 2 has tougher bricks'); assert.ok(b.padw < bricks.PADW, 'and a shorter paddle'); }
{ const b = bricks.newBricks(); bricks.launch(b); b.wall = b.wall.map((_, i) => (i === 0 ? 2 : i === 1 ? 1 : 0));
  const r = bricks.brickRect(0); b.x = r.x + bricks.BW / 2; b.y = r.y + bricks.BH + bricks.BR + 1; b.vx = 0; b.vy = -300;
  bricks.step(b, 0.05); assert.equal(b.wall[0], 1, 'a tough brick cracks first'); assert.equal(b.score, 0); }
{ const b = bricks.newBricks(); const v = Math.hypot(...[b.speed, 0]);
  bricks.launch(b); b.x = b.px + bricks.PADW / 2; b.y = bricks.PADY - bricks.BR - 1; b.vx = 0; b.vy = 300; bricks.step(b, 0.02);
  assert.ok(b.vx > 0 && b.vy < 0, 'an edge hit sends it out wide'); assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - v) < 1e-6); }

// mines: first click safe and opens an area, numbers right, flags block, win and loss
for (let seed = 0; seed < 30; seed++) {
  const m = newMines(9, 9, 10); reveal(m, 40, seeded(seed));
  assert.equal(m.cells.filter((c) => c.mine).length, 10);
  assert.ok(!m.cells[40].mine && m.cells[40].n === 0, 'first click is safe and opens');
  m.cells.forEach((c, i) => assert.equal(c.n, around(m, i).filter((j) => m.cells[j].mine).length));
}
{ const m = newMines(2, 2, 3); reveal(m, 0, seeded(1)); assert.ok(m.won, 'crowded board: still safe, and opening the one free square wins'); }
{ const m = newMines(9, 9, 10); reveal(m, 0, seeded(3));
  const mine = m.cells.findIndex((c) => c.mine);
  toggleFlag(m, mine); assert.equal(flagsLeft(m), 9); reveal(m, mine); assert.ok(!m.over, 'a flag protects');
  toggleFlag(m, mine); reveal(m, mine); assert.ok(m.over && !m.won); }
{ const m = newMines(9, 9, 10); reveal(m, 0, seeded(4));
  m.cells.forEach((c, i) => { if (!c.mine) reveal(m, i); }); assert.ok(m.won && m.cells.filter((c) => c.flag).length === 10); }
{ const m = newMines(9, 9, 10); reveal(m, 40, seeded(5));
  const num = m.cells.findIndex((c) => c.open && c.n > 0);
  for (const j of around(m, num)) if (m.cells[j].mine) toggleFlag(m, j);
  chord(m, num); assert.ok(around(m, num).every((j) => m.cells[j].mine || m.cells[j].open) && !m.over, 'chord opens the rest'); }

// mines run: boards grow, density never passes 30%
{ let last = 0; for (let lv = 1; lv < 20; lv++) { const b = board(lv); assert.ok(b.count >= last && b.count <= b.w * b.h * 0.3); last = b.count; }
  assert.deepEqual(board(1), { w: 9, h: 9, count: 10 }); }

console.log('games checks passed');
