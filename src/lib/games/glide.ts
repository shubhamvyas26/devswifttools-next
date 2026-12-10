/** Glide: tap to rise, fall otherwise, slip through the gaps. World units are canvas pixels at 1x. */
export const W = 800, H = 450, BX = 150, R = 13, GAP = 140, PW = 58, SPACING = 250;
const G = 1500, FLAP = -430, MARGIN = 50;
/** Gaps to clear a level. Each level narrows the gaps and speeds up the scroll; from level 3 the gaps drift. */
export const PER_LEVEL = 10;

/** gap: the top of the opening now; size: its height; base/amp/ph: where it drifts around */
export type Pipe = { x: number; gap: number; passed: boolean; size?: number; base?: number; amp?: number; ph?: number };
export type Glide = { y: number; vy: number; pipes: Pipe[]; score: number; over: boolean; level: number; gaps: number; t: number; cleared: boolean };

export const newGlide = (): Glide => ({ y: H * 0.42, vy: 0, pipes: [], score: 0, over: false, level: 1, gaps: 0, t: 0, cleared: false });
export const flap = (g: Glide) => { if (!g.over) g.vy = FLAP; };

export const gapSize = (level: number) => Math.max(100, GAP - (level - 1) * 7);
export const speedAt = (level: number) => Math.min(290, 170 + (level - 1) * 14);
const driftAt = (level: number) => (level < 3 ? 0 : Math.min(70, (level - 2) * 14));

function spawn(g: Glide, x: number, rand: () => number): Pipe {
  const size = gapSize(g.level), amp = driftAt(g.level);
  const base = MARGIN + amp + rand() * Math.max(0, H - MARGIN * 2 - size - amp * 2);
  return { x, gap: base, passed: false, size, base, amp, ph: rand() * Math.PI * 2 };
}

export function hit(g: Glide) {
  if (g.y + R >= H) return true;
  return g.pipes.some((p) => BX + R > p.x && BX - R < p.x + PW && (g.y - R < p.gap || g.y + R > p.gap + (p.size ?? GAP)));
}

export function step(g: Glide, dt: number, rand = Math.random) {
  g.cleared = false;
  if (g.over) return;
  g.t += dt;
  g.vy += G * dt;
  g.y = Math.max(R, g.y + g.vy * dt); // the sky is a ceiling, not a death
  const speed = speedAt(g.level);
  for (const p of g.pipes) {
    p.x -= speed * dt;
    if (p.amp) p.gap = p.base! + Math.sin(g.t * 1.6 + p.ph!) * p.amp;
    if (!p.passed && p.x + PW < BX - R) {
      p.passed = true; g.score += g.level; g.gaps++;
      if (g.gaps % PER_LEVEL === 0) { g.level++; g.cleared = true; }
    }
  }
  g.pipes = g.pipes.filter((p) => p.x + PW > 0);
  const last = g.pipes.at(-1);
  if (!last || last.x < W - SPACING) g.pipes.push(spawn(g, last ? last.x + SPACING : W + 60, rand));
  if (hit(g)) g.over = true;
}
