// Layout maths for the Knowledge Hub learning path (pure; see topic-map.check.ts).
export type Pt = { x: number; y: number };

/** Stops per row for a map this wide. */
export const colsFor = (w: number) => (w >= 1100 ? 4 : w >= 820 ? 3 : w >= 560 ? 2 : 1);

/** Grid cell for stop i: even rows run left to right, odd rows right to left, so the path snakes. */
export function cell(i: number, cols: number) {
  const row = Math.floor(i / cols);
  const pos = i % cols;
  return { row, col: row % 2 ? cols - 1 - pos : pos };
}

/** SVG path through stop centres: straight along a row, a U-turn outside the edge between rows. */
export function road(pts: Pt[], cols: number) {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (cols > 1 && Math.floor(i / cols) !== Math.floor((i - 1) / cols)) {
      const out = cell(i - 1, cols).col === cols - 1 ? 70 : -70; // bulge on the side the row ended
      d += ` C${a.x + out} ${a.y} ${b.x + out} ${b.y} ${b.x} ${b.y}`;
    } else {
      d += ` L${b.x} ${b.y}`;
    }
  }
  return d;
}
