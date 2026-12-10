/** Bricks: keep the ball up with the paddle and clear the wall. Clearing it builds a faster one. */
export const W = 800, H = 450, COLS = 12, ROWS = 5, PADW = 110, PADH = 10, PADY = H - 28, BR = 7;
const SIDE = 20, GUT = 6, TOP = 50;
export const BW = (W - SIDE * 2 - GUT * (COLS - 1)) / COLS, BH = 18;
const SPEED = 340, MAX_ANGLE = Math.PI / 3;

export type Bricks = { px: number; x: number; y: number; vx: number; vy: number; speed: number; stuck: boolean; wall: boolean[]; lives: number; score: number; level: number; over: boolean };

export const brickRect = (i: number) => ({ x: SIDE + (i % COLS) * (BW + GUT), y: TOP + Math.floor(i / COLS) * (BH + GUT) });
const fullWall = () => Array<boolean>(COLS * ROWS).fill(true);

export function newBricks(): Bricks {
  const b: Bricks = { px: W / 2, x: 0, y: 0, vx: 0, vy: 0, speed: SPEED, stuck: true, wall: fullWall(), lives: 3, score: 0, level: 1, over: false };
  rest(b);
  return b;
}

/** Puts the ball back on the paddle. */
function rest(b: Bricks) { b.stuck = true; b.x = b.px; b.y = PADY - BR - 1; b.vx = 0; b.vy = 0; }

export function movePaddle(b: Bricks, x: number) {
  b.px = Math.min(W - PADW / 2, Math.max(PADW / 2, x));
  if (b.stuck) b.x = b.px;
}

export function launch(b: Bricks) {
  if (!b.stuck || b.over) return;
  b.stuck = false;
  b.vx = b.speed * Math.sin(0.35);
  b.vy = -b.speed * Math.cos(0.35);
}

export function step(b: Bricks, dt: number) {
  if (b.over || b.stuck) return;
  // small substeps so a fast ball can't pass through a brick or the paddle
  const n = Math.ceil(dt / (1 / 240));
  for (let k = 0; k < n && !b.stuck && !b.over; k++) move(b, dt / n);
}

function move(b: Bricks, dt: number) {
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); }
  if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); }
  if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy); }

  // the paddle: where the ball lands sets the angle it leaves at
  if (b.vy > 0 && b.y + BR >= PADY && b.y - BR <= PADY + PADH && Math.abs(b.x - b.px) <= PADW / 2 + BR) {
    const off = Math.max(-1, Math.min(1, (b.x - b.px) / (PADW / 2)));
    b.vx = b.speed * Math.sin(off * MAX_ANGLE);
    b.vy = -b.speed * Math.cos(off * MAX_ANGLE);
    b.y = PADY - BR;
  }

  for (let i = 0; i < b.wall.length; i++) {
    if (!b.wall[i]) continue;
    const r = brickRect(i);
    const ox = Math.min(b.x + BR, r.x + BW) - Math.max(b.x - BR, r.x);
    const oy = Math.min(b.y + BR, r.y + BH) - Math.max(b.y - BR, r.y);
    if (ox <= 0 || oy <= 0) continue;
    b.wall[i] = false;
    b.score += (ROWS - Math.floor(i / COLS)) * 10;
    // bounce off the side it went in least
    if (ox < oy) b.vx = b.x < r.x + BW / 2 ? -Math.abs(b.vx) : Math.abs(b.vx);
    else b.vy = b.y < r.y + BH / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
    break;
  }

  if (!b.wall.some(Boolean)) { b.level++; b.speed *= 1.12; b.wall = fullWall(); rest(b); return; }
  if (b.y - BR > H) { b.lives--; if (b.lives <= 0) b.over = true; else rest(b); }
}
