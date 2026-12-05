"use client";

import { useEffect, useRef } from "react";

/**
 * The hero's one authored moment: fragments of the things people paste (JSON keys, SQL, tags, file names, hex)
 * travel along faint lanes into the paste box and dissolve at its edge. Nothing flows back out.
 * Canvas, neutral ink only (terracotta stays reserved for state), pauses off-screen and in hidden tabs,
 * and draws one still frame under prefers-reduced-motion.
 */
const TOKENS = ['{"id":', 'SELECT', '<xml>', 'report.pdf', '0x1f', 'base64', 'eyJhbGci', 'id,email', '---', 'rgb()', 'photo.jpg', '"retries"', '1700000000', 'WHERE', '</div>', 'uuid', 'sha256', '.csv', 'GET /api', 'null', 'invoice.pdf', 'true', 'clip.mp4', '[ ]', 'utf-8', 'FROM', 'lat,lng', '%20'];

type Lane = { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; depth: number };
type Bit = { lane: number; t: number; speed: number; text: string };

const bez = (l: Lane, t: number) => {
  const u = 1 - t;
  return [u * u * l.x0 + 2 * u * t * l.cx + t * t * l.x1, u * u * l.y0 + 2 * u * t * l.cy + t * t * l.y1];
};

export function HeroFlow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!, hero = cv.parentElement!, ctx = cv.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, lanes: Lane[] = [], bits: Bit[] = [], ink = "#8a919b", line = "#30343c", raf = 0, last = 0, visible = true;
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

    const colors = () => { const cs = getComputedStyle(hero); ink = cs.getPropertyValue("--dim").trim() || ink; line = cs.getPropertyValue("--line-2").trim() || line; };

    // lanes start at the left and right edges and swing in along the top of the paste box, spreading across it
    function layout() {
      const dpr = Math.min(2, devicePixelRatio || 1), r = hero.getBoundingClientRect(), box = hero.querySelector(".paste")?.getBoundingClientRect();
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bx = box ? box.left - r.left : W * 0.1, bw = box ? box.width : W * 0.8, by = box ? box.top - r.top : H * 0.6;
      const per = W < 720 ? 4 : 7;
      lanes = [];
      for (let side = 0; side < 2; side++) for (let i = 0; i < per; i++) {
        const k = (i + 0.5) / per, left = side === 0;
        const x0 = left ? -20 : W + 20, y0 = by * (0.08 + 0.86 * k);
        // each lane ends inside the box, so the opaque panel takes the token in rather than piling it at the edge
        const x1 = bx + bw * (left ? 0.06 + 0.4 * k : 0.94 - 0.4 * k), y1 = by + 48;
        lanes.push({ x0, y0, cx: left ? bx * 0.5 + bw * 0.1 * k : W - (W - bx - bw) * 0.5 - bw * 0.1 * k, cy: by - 24 - 70 * (1 - k), x1, y1, depth: 0.45 + 0.55 * k });
      }
      // one token per lane, at a random point along it, so tokens never overlap on a lane
      bits = lanes.map((_, i) => ({ lane: i, t: Math.random(), speed: 0.06 + Math.random() * 0.05, text: pick(TOKENS) }));
    }

    function draw(dt: number) {
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;
      for (const l of lanes) { // the lanes: faint, fading out at both ends
        const g = ctx.createLinearGradient(l.x0, l.y0, l.x1, l.y1);
        g.addColorStop(0, "transparent"); g.addColorStop(0.35, line); g.addColorStop(1, "transparent");
        ctx.strokeStyle = g; ctx.globalAlpha = 0.55 * l.depth;
        ctx.beginPath(); ctx.moveTo(l.x0, l.y0); ctx.quadraticCurveTo(l.cx, l.cy, l.x1, l.y1); ctx.stroke();
      }
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = ink;
      for (const b of bits) {
        b.t += b.speed * dt;
        if (b.t >= 1) { b.t = 0; b.text = pick(TOKENS); b.speed = 0.06 + Math.random() * 0.05; }
        const l = lanes[b.lane]; if (!l) continue;
        const [x, y] = bez(l, b.t), fadeIn = Math.min(1, b.t / 0.18), fadeOut = Math.min(1, (1 - b.t) / 0.1);
        const size = 11 + 2.5 * l.depth * (1 - 0.45 * b.t); // shrinks as the box takes it in
        ctx.globalAlpha = 0.7 * l.depth * fadeIn * fadeOut;
        ctx.font = `500 ${size.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillText(b.text, x, y);
      }
      ctx.globalAlpha = 1;
    }

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
      draw(dt); raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
    };
    const start = () => { if (!raf && !still && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };

    colors(); layout(); draw(0); start();
    const ro = new ResizeObserver(() => { layout(); draw(0); }); ro.observe(hero);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }); io.observe(hero);
    const mo = new MutationObserver(() => { colors(); if (still || !raf) draw(0); }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    const vis = () => start(); document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); document.removeEventListener("visibilitychange", vis); };
  }, []);

  return <canvas ref={ref} className="hero-flow" aria-hidden="true" />;
}
