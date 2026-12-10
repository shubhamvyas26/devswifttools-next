/** Glide: tap to rise, fall otherwise, slip through the gaps. World units are canvas pixels at 1x. */
export const W = 800, H = 450, BX = 150, R = 13, GAP = 140, PW = 58, SPACING = 250;
const G = 1500, FLAP = -430, SPEED = 170, MARGIN = 50;

export type Pipe = { x: number; gap: number; passed: boolean };
export type Glide = { y: number; vy: number; pipes: Pipe[]; score: number; over: boolean };

export const newGlide = (): Glide => ({ y: H * 0.42, vy: 0, pipes: [], score: 0, over: false });
export const flap = (g: Glide) => { if (!g.over) g.vy = FLAP; };
const gapAt = (rand: () => number) => MARGIN + rand() * (H - MARGIN * 2 - GAP);

export function hit(g: Glide) {
  if (g.y + R >= H) return true;
  return g.pipes.some((p) => BX + R > p.x && BX - R < p.x + PW && (g.y - R < p.gap || g.y + R > p.gap + GAP));
}

export function step(g: Glide, dt: number, rand = Math.random) {
  if (g.over) return;
  g.vy += G * dt;
  g.y = Math.max(R, g.y + g.vy * dt); // the sky is a ceiling, not a death
  for (const p of g.pipes) {
    p.x -= SPEED * dt;
    if (!p.passed && p.x + PW < BX - R) { p.passed = true; g.score++; }
  }
  g.pipes = g.pipes.filter((p) => p.x + PW > 0);
  const last = g.pipes.at(-1);
  if (!last || last.x < W - SPACING) g.pipes.push({ x: last ? last.x + SPACING : W + 60, gap: gapAt(rand), passed: false });
  if (hit(g)) g.over = true;
}
