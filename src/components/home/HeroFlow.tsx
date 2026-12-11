"use client";

import { useEffect, useRef } from "react";

/**
 * The hero's one authored moment: fragments of the things people paste (JSON keys, SQL, tags, file names, hex)
 * travel along faint lanes into the paste box; as each one goes in, the box's edge briefly names what it was (JSON, SQL, PDF).
 * Fragments that would overlap fade out of the way, so the text never piles up.
 * Canvas, neutral ink only (terracotta stays reserved for state), pauses off-screen and in hidden tabs,
 * and draws one still frame under prefers-reduced-motion.
 */
// each fragment and what the box would recognize it as
const TOKENS: [string, string][] = [['{"id":', 'JSON'], ['SELECT', 'SQL'], ['<xml>', 'XML'], ['report.pdf', 'PDF'], ['0x1f', 'Hex'], ['base64', 'Base64'], ['eyJhbGci', 'JWT'], ['id,email', 'CSV'], ['---', 'YAML'], ['rgb()', 'Color'], ['photo.jpg', 'Image'], ['"retries"', 'JSON'], ['1700000000', 'Timestamp'], ['WHERE', 'SQL'], ['</div>', 'HTML'], ['uuid', 'UUID'], ['sha256', 'Hash'], ['.csv', 'CSV'], ['GET /api', 'URL'], ['invoice.pdf', 'PDF'], ['clip.mp4', 'Video'], ['[ ]', 'JSON'], ['FROM', 'SQL'], ['%20', 'URL']];

type Lane = { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; depth: number };
type Bit = { lane: number; t: number; speed: number; tok: [string, string]; a: number };
type Stamp = { x: number; y: number; label: string; age: number };
const LIFE = 1.8; // seconds a recognized tag stays on the box edge

const bez = (l: Lane, t: number) => {
  const u = 1 - t;
  return [u * u * l.x0 + 2 * u * t * l.cx + t * t * l.x1, u * u * l.y0 + 2 * u * t * l.cy + t * t * l.y1];
};

/** target: the box the fragments flow into (the landing paste box by default, a catalogue's featured panel). */
export function HeroFlow({ target = ".paste" }: { target?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!, hero = cv.parentElement!, ctx = cv.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, by = 0, lanes: Lane[] = [], bits: Bit[] = [], stamps: Stamp[] = [], ink = "#8a919b", line = "#30343c", acc = "#cc7c5e", wash = "#fff", raf = 0, last = 0, visible = true;
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    const speed = () => 0.05 + Math.random() * 0.04;
    const hit = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

    const colors = () => { const cs = getComputedStyle(hero); ink = cs.getPropertyValue("--dim").trim() || ink; line = cs.getPropertyValue("--line-2").trim() || line; acc = cs.getPropertyValue("--acc").trim() || acc; wash = cs.getPropertyValue("--raise").trim() || wash; };

    // lanes start at the left and right edges and swing in along the top of the paste box, spreading across it
    function layout() {
      const dpr = Math.min(2, devicePixelRatio || 1), r = hero.getBoundingClientRect(), box = hero.querySelector(target)?.getBoundingClientRect();
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bx = box ? box.left - r.left : W * 0.1, bw = box ? box.width : W * 0.8;
      by = box ? box.top - r.top : H * 0.6;
      const per = W < 720 ? 3 : 5;
      lanes = [];
      for (let side = 0; side < 2; side++) for (let i = 0; i < per; i++) {
        const k = (i + 0.5) / per, left = side === 0;
        const x0 = left ? -20 : W + 20, y0 = by * (0.08 + 0.86 * k);
        // each lane ends inside the box, so the opaque panel takes the token in rather than piling it at the edge
        const x1 = bx + bw * (left ? 0.06 + 0.4 * k : 0.94 - 0.4 * k), y1 = by + 48;
        lanes.push({ x0, y0, cx: left ? bx * 0.5 + bw * 0.1 * k : W - (W - bx - bw) * 0.5 - bw * 0.1 * k, cy: by - 24 - 70 * (1 - k), x1, y1, depth: 0.45 + 0.55 * k });
      }
      // one token per lane, at a random point along it, so tokens never overlap on a lane
      bits = lanes.map((_, i) => ({ lane: i, t: Math.random(), speed: speed(), tok: pick(TOKENS), a: 0 }));
      stamps = [];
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
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      // the fragment nearest the box keeps its place; any other that would touch it fades out until clear
      const taken: number[][] = [];
      for (const b of [...bits].sort((p, q) => q.t - p.t)) {
        b.t += b.speed * dt;
        const l = lanes[b.lane]; if (!l) continue;
        if (b.t >= 1) {
          const box = [l.x1 - 40, by - 30, l.x1 + 40, by - 6];
          if (b.a > 0.5 && !stamps.some((m) => hit(box, [m.x - 40, m.y - 12, m.x + 40, m.y + 12]))) stamps.push({ x: l.x1, y: by - 18, label: b.tok[1], age: 0 });
          b.t = 0; b.tok = pick(TOKENS); b.speed = speed(); b.a = 0;
        }
        const [x, y] = bez(l, b.t), size = 11 + 2.5 * l.depth * (1 - 0.45 * b.t); // shrinks as the box takes it in
        const w = b.tok[0].length * size * 0.62 + 12, r = [x - w / 2, y - size, x + w / 2, y + size];
        const clear = !taken.some((o) => hit(r, o));
        if (clear) taken.push(r);
        b.a += ((clear ? 1 : 0) - b.a) * Math.min(1, dt * 6);
        const fadeIn = Math.min(1, b.t / 0.18), fadeOut = Math.min(1, (1 - b.t) / 0.1);
        ctx.globalAlpha = 0.7 * l.depth * fadeIn * fadeOut * b.a;
        ctx.fillStyle = ink;
        ctx.font = `500 ${size.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillText(b.tok[0], x, y);
      }
      // what the box recognized: a small tag on its top edge that holds, then rises and fades
      ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
      stamps = stamps.filter((m) => (m.age += dt) < LIFE);
      for (const m of stamps) {
        const k = m.age / LIFE, out = Math.max(0, (k - 0.55) / 0.45), w = ctx.measureText(m.label).width + 16, y = m.y - 8 * out;
        ctx.globalAlpha = Math.min(1, m.age / 0.15) * (1 - out * out);
        ctx.strokeStyle = acc; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(m.x - w / 2, y - 10, w, 20, 10); ctx.fillStyle = wash; ctx.fill(); ctx.stroke();
        ctx.fillStyle = acc; ctx.fillText(m.label, m.x, y + 0.5);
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
  }, [target]);

  return <canvas ref={ref} className="hero-flow" aria-hidden="true" />;
}
