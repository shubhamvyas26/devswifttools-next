export type Pt = { x: number; y: number };
export type Dir = 'up' | 'down' | 'left' | 'right';
export type Snake = {
  cols: number; rows: number; body: Pt[]; dir: Dir; queue: Dir[]; food: Pt; score: number; over: boolean;
  /** the stage: each one adds walls and speed; the score carries on */
  level: number; eaten: number; walls: Pt[];
  /** set for one step when a level is cleared, so the screen can celebrate */
  cleared: boolean;
};

/** Bites to clear a level. */
export const PER_LEVEL = 5;

const V: Record<Dir, Pt> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPP: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Walls for a level: bars, then posts, then a box with doors, then extra blocks on top. The start lane stays clear. */
export function wallsFor(level: number, cols: number, rows: number, rand = Math.random): Pt[] {
  const out = new Map<number, Pt>();
  const add = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < cols && y < rows) out.set(y * cols + x, { x, y }); };
  const q1x = Math.floor(cols / 4), q3x = cols - 1 - q1x, q1y = Math.floor(rows / 4), q3y = rows - 1 - q1y;
  const shape = (level - 2) % 3;
  if (level >= 2 && shape !== 1) for (let x = q1x; x <= q3x; x++) { add(x, q1y); add(x, q3y); }
  if (level >= 2 && shape !== 0) for (let y = q1y; y <= q3y; y++) { add(q1x, y); add(q3x, y); }
  if (level >= 2 && shape === 2) { const mx = cols >> 1, my = rows >> 1; for (const [x, y] of [[mx, q1y], [mx - 1, q1y], [mx, q3y], [mx - 1, q3y], [q1x, my], [q3x, my]]) out.delete(y * cols + x); }
  for (let k = 0; k < Math.max(0, level - 4) * 3; k++) add(Math.floor(rand() * cols), Math.floor(rand() * rows));
  // the snake starts on the middle row heading right: keep that row and the one above and below clear
  const sy = rows >> 1;
  for (const [i, p] of out) if (Math.abs(p.y - sy) <= 1) out.delete(i);
  return [...out.values()];
}

function setUp(s: Snake, rand: () => number) {
  const y = s.rows >> 1, x = s.cols >> 2;
  s.body = [{ x: x + 2, y }, { x: x + 1, y }, { x, y }];
  s.dir = 'right'; s.queue = []; s.eaten = 0;
  s.walls = wallsFor(s.level, s.cols, s.rows, rand);
  s.food = placeFood(s, rand) ?? s.food;
}

export function newSnake(cols = 20, rows = 20, rand = Math.random): Snake {
  const s: Snake = { cols, rows, body: [], dir: 'right', queue: [], food: { x: 0, y: 0 }, score: 0, over: false, level: 1, eaten: 0, walls: [], cleared: false };
  setUp(s, rand);
  return s;
}

/** Queues a turn; two quick presses both count, and turning straight back is ignored. */
export function turn(s: Snake, d: Dir) {
  const last = s.queue.at(-1) ?? s.dir;
  if (d !== last && d !== OPP[last] && s.queue.length < 2) s.queue.push(d);
}

function placeFood(s: Snake, rand: () => number): Pt | null {
  const taken = new Set([...s.body, ...s.walls].map((p) => p.y * s.cols + p.x));
  const free: number[] = [];
  for (let i = 0; i < s.cols * s.rows; i++) if (!taken.has(i)) free.push(i);
  if (!free.length) return null;
  const i = free[Math.floor(rand() * free.length)];
  return { x: i % s.cols, y: Math.floor(i / s.cols) };
}

/** One move. Hitting a wall, a block or yourself ends the game. Every PER_LEVEL bites the next level starts. */
export function step(s: Snake, rand = Math.random) {
  s.cleared = false;
  if (s.over) return;
  s.dir = s.queue.shift() ?? s.dir;
  const head = { x: s.body[0].x + V[s.dir].x, y: s.body[0].y + V[s.dir].y };
  const eats = head.x === s.food.x && head.y === s.food.y;
  // the tail moves out of the way this tick unless the snake grows
  const body = eats ? s.body : s.body.slice(0, -1);
  const solid = (p: Pt) => p.x === head.x && p.y === head.y;
  if (head.x < 0 || head.y < 0 || head.x >= s.cols || head.y >= s.rows || body.some(solid) || s.walls.some(solid)) { s.over = true; return; }
  s.body = [head, ...body];
  if (!eats) return;
  s.score += s.level;
  s.eaten++;
  if (s.eaten >= PER_LEVEL) { s.level++; s.cleared = true; setUp(s, rand); return; }
  const f = placeFood(s, rand);
  if (f) s.food = f; else s.over = true;
}

/** Milliseconds per move: faster with every level and every bite. */
export const tickMs = (s: Pick<Snake, 'level' | 'eaten'>) => Math.max(55, 135 - (s.level - 1) * 12 - s.eaten * 3);
