/** A short confetti burst from the middle of a canvas. Returns a function that stops it early. */
export function confetti(cv: HTMLCanvasElement, colors: string[], ms = 2200) {
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bits = Array.from({ length: 140 }, (_, i) => {
    const a = Math.random() * Math.PI * 2, v = 260 + Math.random() * 420;
    return { x: w / 2, y: h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 260, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: 5 + Math.random() * 6, c: colors[i % colors.length] };
  });
  let id = 0, last = performance.now();
  const t0 = last;
  const frame = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000), p = (t - t0) / ms;
    last = t;
    g.clearRect(0, 0, w, h);
    if (p >= 1) return;
    g.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    for (const b of bits) {
      b.vy += 900 * dt; b.vx *= 0.99; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r);
      g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
      g.restore();
    }
    id = requestAnimationFrame(frame);
  };
  id = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(id); g.clearRect(0, 0, w, h); };
}
