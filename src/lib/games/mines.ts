/** Mines: open every safe square. Numbers count the mines touching a square. The first square you open is always safe. */
export type Cell = { mine: boolean; open: boolean; flag: boolean; n: number };
export type Mines = { w: number; h: number; count: number; cells: Cell[]; started: boolean; over: boolean; won: boolean };

/** A run of boards: each cleared board leads to a bigger, denser one. Past the last, the mines keep coming. */
const BOARDS = [[9, 9, 10], [12, 10, 18], [16, 12, 32], [16, 16, 45], [20, 16, 62], [24, 16, 80], [30, 16, 99]] as const;
export function board(level: number) {
  const [w, h, count] = BOARDS[Math.min(level, BOARDS.length) - 1];
  return { w, h, count: Math.min(count + Math.max(0, level - BOARDS.length) * 8, Math.floor(w * h * 0.3)) };
}
/** A cleared board's bonus; each safe square opened is worth the level number. */
export const clearBonus = (level: number) => 100 * level;

export const newMines = (w: number, h: number, count: number): Mines =>
  ({ w, h, count, cells: Array.from({ length: w * h }, () => ({ mine: false, open: false, flag: false, n: 0 })), started: false, over: false, won: false });

export function around(m: Mines, i: number) {
  const x = i % m.w, y = Math.floor(i / m.w), out: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if ((dx || dy) && nx >= 0 && ny >= 0 && nx < m.w && ny < m.h) out.push(ny * m.w + nx);
  }
  return out;
}

/** Lays the mines away from the first click and its neighbours (or just the click, on a crowded board). */
function lay(m: Mines, first: number, rand: () => number) {
  const near = new Set([first, ...around(m, first)]);
  let pool = m.cells.map((_, i) => i).filter((i) => !near.has(i));
  if (pool.length < m.count) pool = m.cells.map((_, i) => i).filter((i) => i !== first);
  for (let k = 0; k < m.count && pool.length; k++) m.cells[pool.splice(Math.floor(rand() * pool.length), 1)[0]].mine = true;
  m.cells.forEach((c, i) => { c.n = around(m, i).filter((j) => m.cells[j].mine).length; });
  m.started = true;
}

export function reveal(m: Mines, i: number, rand = Math.random) {
  if (m.over || m.cells[i].flag || m.cells[i].open) return;
  if (!m.started) lay(m, i, rand);
  if (m.cells[i].mine) {
    m.over = true;
    m.cells.forEach((c) => { if (c.mine) c.open = true; });
    return;
  }
  // open the empty area around a zero, iteratively so a big board can't overflow the stack
  const todo = [i];
  while (todo.length) {
    const j = todo.pop()!, c = m.cells[j];
    if (c.open || c.flag) continue;
    c.open = true;
    if (c.n === 0) todo.push(...around(m, j));
  }
  if (m.cells.every((c) => c.mine || c.open)) { m.over = m.won = true; m.cells.forEach((c) => { if (c.mine) c.flag = true; }); }
}

/** On an open number with all its mines flagged, opens the rest of its neighbours. */
export function chord(m: Mines, i: number) {
  const c = m.cells[i];
  if (m.over || !c.open || !c.n) return;
  const ns = around(m, i);
  if (ns.filter((j) => m.cells[j].flag).length !== c.n) return;
  for (const j of ns) reveal(m, j);
}

export function toggleFlag(m: Mines, i: number) {
  const c = m.cells[i];
  if (!m.over && !c.open) c.flag = !c.flag;
}

export const flagsLeft = (m: Mines) => m.count - m.cells.filter((c) => c.flag).length;
