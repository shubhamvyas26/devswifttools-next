export type Pt = { x: number; y: number };
export type Dir = 'up' | 'down' | 'left' | 'right';
export type Snake = { cols: number; rows: number; body: Pt[]; dir: Dir; queue: Dir[]; food: Pt; score: number; over: boolean };

const V: Record<Dir, Pt> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPP: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function newSnake(cols = 20, rows = 20, rand = Math.random): Snake {
  const y = rows >> 1, x = cols >> 2;
  const s: Snake = { cols, rows, body: [{ x: x + 2, y }, { x: x + 1, y }, { x, y }], dir: 'right', queue: [], food: { x: 0, y: 0 }, score: 0, over: false };
  s.food = placeFood(s, rand) ?? s.food;
  return s;
}

/** Queues a turn; two quick presses both count, and turning straight back is ignored. */
export function turn(s: Snake, d: Dir) {
  const last = s.queue.at(-1) ?? s.dir;
  if (d !== last && d !== OPP[last] && s.queue.length < 2) s.queue.push(d);
}

function placeFood(s: Snake, rand: () => number): Pt | null {
  const taken = new Set(s.body.map((p) => p.y * s.cols + p.x));
  const free: number[] = [];
  for (let i = 0; i < s.cols * s.rows; i++) if (!taken.has(i)) free.push(i);
  if (!free.length) return null;
  const i = free[Math.floor(rand() * free.length)];
  return { x: i % s.cols, y: Math.floor(i / s.cols) };
}

/** One move. Hitting a wall or yourself ends the game; filling the board does too. */
export function step(s: Snake, rand = Math.random) {
  if (s.over) return;
  s.dir = s.queue.shift() ?? s.dir;
  const head = { x: s.body[0].x + V[s.dir].x, y: s.body[0].y + V[s.dir].y };
  const eats = head.x === s.food.x && head.y === s.food.y;
  // the tail moves out of the way this tick unless the snake grows
  const body = eats ? s.body : s.body.slice(0, -1);
  if (head.x < 0 || head.y < 0 || head.x >= s.cols || head.y >= s.rows || body.some((p) => p.x === head.x && p.y === head.y)) { s.over = true; return; }
  s.body = [head, ...body];
  if (!eats) return;
  s.score++;
  const f = placeFood(s, rand);
  if (f) s.food = f; else s.over = true;
}

/** Milliseconds per move: faster as the snake grows. */
export const tickMs = (score: number) => Math.max(60, 130 - score * 3);
