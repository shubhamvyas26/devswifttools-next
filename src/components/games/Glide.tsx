"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BX, GAP, H, PW, R, W, flap, newGlide, step, type Glide } from "@/lib/games/glide";
import { GameFrame, palette, prep, useFrame, type Phase } from "./GameFrame";
import { TopTen, placeText, useTopTen } from "./TopTen";

const UP = new Set([" ", "ArrowUp", "w", "W"]);

export default function GlideGame() {
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef<Glide>(newGlide());
  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("Tap to rise. Slip through the gaps.");
  const top = useTopTen("glide");

  const draw = useCallback(() => {
    const el = cv.current;
    if (!el) return;
    const s = g.current, ctx = prep(el, W, H), p = palette(el);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    for (const c of s.pipes) {
      ctx.fillStyle = p.line2;
      ctx.beginPath(); ctx.roundRect(c.x, -8, PW, c.gap + 8, 8); ctx.roundRect(c.x, c.gap + GAP, PW, H - c.gap - GAP + 8, 8); ctx.fill();
      ctx.fillStyle = p.mute;
      ctx.fillRect(c.x - 3, c.gap - 12, PW + 6, 12); ctx.fillRect(c.x - 3, c.gap + GAP, PW + 6, 12);
    }
    ctx.fillStyle = p.line; ctx.fillRect(0, H - 4, W, 4);
    // the glider tilts with its speed
    ctx.save(); ctx.translate(BX, s.y); ctx.rotate(Math.max(-0.5, Math.min(1.1, s.vy / 600)));
    ctx.fillStyle = p.acc; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.ink; ctx.beginPath(); ctx.moveTo(-R - 6, 2); ctx.lineTo(-2, -3); ctx.lineTo(-2, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(R * 0.45, -R * 0.25, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = p.ink; ctx.font = "700 40px Manrope, system-ui, sans-serif"; ctx.textAlign = "center";
    if (s.pipes.length) ctx.fillText(String(s.score), W / 2, 64);
  }, []);
  useEffect(draw, [draw, phase]);

  const start = useCallback(() => { g.current = newGlide(); flap(g.current); setScore(0); setPhase("playing"); }, []);
  const pause = useCallback(() => setPhase((p) => (p === "playing" ? "paused" : p)), []);
  const resume = useCallback(() => setPhase("playing"), []);

  useFrame(phase === "playing", (dt) => {
    const s = g.current;
    step(s, dt);
    setScore(s.score); draw();
    if (s.over) { setMsg(`Down after ${s.score} gap${s.score === 1 ? "" : "s"}. ${placeText(top.add(s.score))}`); setPhase("over"); }
  });

  const lift = () => { if (phase === "playing") flap(g.current); else if (phase === "ready") start(); };
  // after a crash only Enter or the button restarts, so a panicked tap doesn't skip the score
  const onKey = (k: string) => { if (!UP.has(k) || phase === "paused" || phase === "over") return false; lift(); return true; };

  return (
    <GameFrame label="Glide. Space or tap to rise, P to pause." phase={phase} score={score} message={msg} start={start} pause={pause} resume={resume} onKey={onKey} fit={`min(480px, calc((100svh - 250px) * ${W / H}))`} redraw={draw}
      board={<TopTen title="Your top 10" list={top.list} last={top.last} onClear={top.clear} />}>
      <canvas ref={cv} className="gm-canvas" style={{ aspectRatio: `${W} / ${H}` }} onPointerDown={(e) => { e.preventDefault(); lift(); }} />
    </GameFrame>
  );
}
