"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BX, GAP, H, PW, R, W, flap, newGlide, speedAt, step, type Glide } from "@/lib/games/glide";
import { GameFrame, palette, prep, useFrame, type Phase } from "./GameFrame";
import { TopTen, placeText, useTopTen } from "./TopTen";
import { banner, makeFeel } from "./feel";
import { sfx } from "./sfx";

const UP = new Set([" ", "ArrowUp", "w", "W"]);
const HOLD = 1.6;
// a fixed starfield and skyline, laid out once
const STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 137.5) % W, y: (i * 61.7) % (H - 120), r: i % 3 ? 1 : 1.6 }));
const TOWERS = Array.from({ length: 22 }, (_, i) => ({ w: 34 + ((i * 29) % 40), h: 40 + ((i * 53) % 110) }));
const SKY_W = TOWERS.reduce((a, t) => a + t.w + 6, 0);

export default function GlideGame() {
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef<Glide>(newGlide());
  const fx = useRef(makeFeel());
  const pal = useRef<ReturnType<typeof palette> | null>(null);
  const clock = useRef(0), scroll = useRef(0), hold = useRef(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState({ score: 0, level: 1 });
  const [msg, setMsg] = useState("");
  const top = useTopTen("glide");

  const draw = useCallback((idle = false) => {
    const el = cv.current;
    if (!el) return;
    const s = g.current, f = fx.current, ctx = prep(el, W, H), p = (pal.current ??= palette(el)), x0 = scroll.current;
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    f.begin(ctx);
    // parallax: stars barely move, the skyline drifts, the ground keeps pace with the columns
    ctx.fillStyle = p.mute; ctx.globalAlpha = 0.35;
    for (const st of STARS) ctx.fillRect((st.x - x0 * 0.05 + W * 4) % W, st.y, st.r, st.r);
    ctx.globalAlpha = 1; ctx.fillStyle = p.line;
    let tx = -((x0 * 0.25) % SKY_W);
    while (tx < W) for (const t of TOWERS) { ctx.fillRect(tx, H - 4 - t.h, t.w, t.h); tx += t.w + 6; if (tx > W) break; }
    for (const c of s.pipes) {
      const size = c.size ?? GAP;
      ctx.fillStyle = p.line2;
      ctx.beginPath(); ctx.roundRect(c.x, -8, PW, c.gap + 8, 8); ctx.roundRect(c.x, c.gap + size, PW, H - c.gap - size + 8, 8); ctx.fill();
      ctx.fillStyle = p.mute; ctx.globalAlpha = 0.25; ctx.fillRect(c.x + 6, -8, 5, c.gap); ctx.fillRect(c.x + 6, c.gap + size, 5, H); ctx.globalAlpha = 1;
      // a drifting gap wears a warning-coloured lip
      ctx.fillStyle = c.amp ? p.warn : p.mute;
      ctx.fillRect(c.x - 3, c.gap - 12, PW + 6, 12); ctx.fillRect(c.x - 3, c.gap + size, PW + 6, 12);
    }
    ctx.fillStyle = p.line2; ctx.fillRect(0, H - 4, W, 4);
    ctx.fillStyle = p.mute; ctx.globalAlpha = 0.4;
    for (let x = -(x0 % 24); x < W; x += 24) ctx.fillRect(x, H - 4, 10, 2);
    ctx.globalAlpha = 1;
    f.drawTrail(ctx, p.acc, R * 0.7);
    // the glider bobs on the title screen and tilts with its speed in play
    const y = idle ? H * 0.42 + Math.sin(clock.current * 3) * 8 : s.y;
    ctx.save(); ctx.translate(BX, y); ctx.rotate(idle ? 0 : Math.max(-0.5, Math.min(1.1, s.vy / 600)));
    ctx.shadowColor = p.acc; ctx.shadowBlur = 14;
    ctx.fillStyle = p.acc; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = p.ink; ctx.beginPath(); ctx.moveTo(-R - 6, 2); ctx.lineTo(-2, -3); ctx.lineTo(-2, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(R * 0.45, -R * 0.25, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (s.pipes.length) { ctx.fillStyle = p.ink; ctx.font = "800 44px Manrope, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText(String(s.score), W / 2, 66); }
    f.end(ctx, W, H);
    banner(ctx, W, H, hold.current / HOLD, `Level ${s.level}`, s.level >= 3 ? "Faster, tighter, and the gaps move" : "Faster and tighter", p.ink, p.warn);
  }, []);
  const redraw = useCallback(() => { pal.current = null; draw(phase === "ready"); }, [draw, phase]);
  useEffect(() => draw(phase === "ready"), [draw, phase]);

  const start = useCallback(() => {
    g.current = newGlide(); flap(g.current); hold.current = 0; fx.current.reset();
    setHud({ score: 0, level: 1 }); setPhase("playing");
  }, []);
  const pause = useCallback(() => setPhase((p) => (p === "playing" ? "paused" : p)), []);
  const resume = useCallback(() => setPhase("playing"), []);

  useFrame(phase !== "paused", (dt) => {
    const f = fx.current, p = pal.current, s = g.current;
    clock.current += dt; f.update(dt);
    hold.current = Math.max(0, hold.current - dt);
    if (phase === "ready") scroll.current += 60 * dt;
    if (phase === "playing" && p) {
      const before = s.score;
      step(s, dt);
      scroll.current += speedAt(s.level) * dt;
      f.mark(BX - R, s.y);
      if (s.score > before) {
        sfx.point(); f.pop(BX, s.y - 30, `+${s.score - before}`, p.warn);
        if (s.cleared) { sfx.level(); f.blink(p.warn, 0.3); hold.current = HOLD; }
      }
      if (s.over) {
        sfx.lose(); f.kick(15); f.blink(p.err, 0.55); f.burst(BX, s.y, p.acc, 28, 320);
        setMsg(`Level ${s.level}, ${s.gaps} gap${s.gaps === 1 ? "" : "s"}. ${placeText(top.add(s.score, s.level))}`);
        setPhase("over");
      }
      setHud((h) => (h.score === s.score && h.level === s.level ? h : { score: s.score, level: s.level }));
    }
    draw(phase === "ready");
  });

  const lift = () => {
    if (phase === "ready") { start(); return; }
    if (phase !== "playing") return;
    flap(g.current); sfx.flap();
    const p = pal.current; if (p) fx.current.burst(BX - R, g.current.y + R * 0.6, p.mute, 4, 90);
  };
  // after a crash only Enter or the button restarts, so a panicked tap doesn't skip the score
  const onKey = (k: string) => { if (!UP.has(k) || phase === "paused" || phase === "over") return false; lift(); return true; };

  return (
    <GameFrame slug="glide" label="Glide. Space or tap to rise, P to pause, M for sound."
      phase={phase} score={hud.score} level={hud.level} hi={top.list?.[0]?.score} rank={top.last} message={msg}
      start={start} pause={pause} resume={resume} onKey={onKey} fit={`calc((100svh - var(--chrome)) * ${W / H})`} redraw={redraw}
      board={<TopTen title="Your top 10" list={top.list} last={top.last} onClear={top.clear} />}>
      <canvas ref={cv} className="gm-canvas" style={{ aspectRatio: `${W} / ${H}` }} onPointerDown={(e) => { e.preventDefault(); lift(); }} />
    </GameFrame>
  );
}
