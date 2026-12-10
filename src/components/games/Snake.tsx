"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PER_LEVEL, newSnake, step, tickMs, turn, type Dir, type Snake } from "@/lib/games/snake";
import { GameFrame, palette, prep, useFrame, type Phase } from "./GameFrame";
import { TopTen, placeText, useTopTen } from "./TopTen";
import { banner, makeFeel } from "./feel";
import { sfx } from "./sfx";

const N = 24, C = 20, S = N * C, HOLD = 1.6;
const KEYS: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
const EYE: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export default function SnakeGame() {
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef<Snake | null>(null);
  const fx = useRef(makeFeel());
  const pal = useRef<ReturnType<typeof palette> | null>(null);
  const acc = useRef(0), clock = useRef(0), hold = useRef(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState({ score: 0, level: 1 });
  const [msg, setMsg] = useState("");
  const top = useTopTen("snake");

  const draw = useCallback(() => {
    const el = cv.current;
    if (!el) return;
    const s = (g.current ??= newSnake(N, N)), f = fx.current, t = clock.current;
    const ctx = prep(el, S, S), p = (pal.current ??= palette(el));
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, S, S);
    f.begin(ctx);
    ctx.fillStyle = p.line;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) ctx.fillRect(x * C + C / 2 - 1, y * C + C / 2 - 1, 2, 2);
    for (const w of s.walls) {
      ctx.fillStyle = p.line2; ctx.beginPath(); ctx.roundRect(w.x * C + 1, w.y * C + 1, C - 2, C - 2, 3); ctx.fill();
      ctx.fillStyle = p.mute; ctx.globalAlpha = 0.35; ctx.fillRect(w.x * C + 3, w.y * C + 3, C - 6, 2); ctx.globalAlpha = 1;
    }
    // the food breathes and glows
    ctx.save(); ctx.shadowColor = p.ok; ctx.shadowBlur = 16; ctx.fillStyle = p.ok;
    ctx.beginPath(); ctx.arc(s.food.x * C + C / 2, s.food.y * C + C / 2, C * (0.3 + 0.06 * Math.sin(t * 8)), 0, Math.PI * 2); ctx.fill(); ctx.restore();
    const len = s.body.length;
    for (let i = len - 1; i >= 0; i--) {
      const b = s.body[i];
      ctx.globalAlpha = 1 - (i / len) * 0.55;
      ctx.fillStyle = i === 0 ? p.ink : p.acc;
      ctx.beginPath(); ctx.roundRect(b.x * C + 1.5, b.y * C + 1.5, C - 3, C - 3, i === 0 ? 6 : 4); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const h = s.body[0], [ex, ey] = EYE[s.dir];
    ctx.fillStyle = p.bg;
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(h.x * C + C / 2 + ex * 4 + ey * side * 4, h.y * C + C / 2 + ey * 4 + ex * side * 4, 2.2, 0, 7); ctx.fill(); }
    f.end(ctx, S, S);
    banner(ctx, S, S, hold.current / HOLD, `Level ${s.level}`, s.level > 1 ? `Score ${s.score} · new walls` : `${PER_LEVEL} bites to clear`, p.ink, p.warn);
  }, []);
  const redraw = useCallback(() => { pal.current = null; draw(); }, [draw]);
  useEffect(draw, [draw, phase]);

  const start = useCallback(() => {
    g.current = newSnake(N, N); acc.current = 0; hold.current = 0; fx.current.reset();
    setHud({ score: 0, level: 1 }); setPhase("playing");
  }, []);
  const pause = useCallback(() => setPhase((p) => (p === "playing" ? "paused" : p)), []);
  const resume = useCallback(() => setPhase("playing"), []);

  // runs on the title and game-over screens too, so the food breathes and the crash debris settles
  useFrame(phase !== "paused", (dt) => {
    const f = fx.current, p = pal.current;
    clock.current += dt; f.update(dt);
    if (phase === "playing" && p) {
      const s = g.current!;
      if (hold.current > 0) hold.current = Math.max(0, hold.current - dt);
      else {
        acc.current += dt * 1000;
        while (acc.current >= tickMs(s) && !s.over) {
          acc.current -= tickMs(s);
          const food = { x: s.food.x * C + C / 2, y: s.food.y * C + C / 2 }, head = { ...s.body[0] }, before = s.score;
          step(s);
          if (s.score > before) {
            f.burst(food.x, food.y, p.ok, 14); f.pop(food.x, food.y - 12, `+${s.score - before}`, p.warn); f.kick(2.5);
            if (s.cleared) { sfx.level(); f.blink(p.warn, 0.35); hold.current = HOLD; acc.current = 0; break; }
            sfx.eat(s.eaten);
          }
          if (s.over) {
            sfx.lose(); f.kick(14); f.blink(p.err, 0.5);
            f.burst(head.x * C + C / 2, head.y * C + C / 2, p.acc, 26, 300);
            setMsg(`Level ${s.level}, ${s.score} point${s.score === 1 ? "" : "s"}. ${placeText(top.add(s.score, s.level))}`);
            setPhase("over");
          }
        }
      }
      setHud((h) => (h.score === s.score && h.level === s.level ? h : { score: s.score, level: s.level }));
    }
    draw();
  });

  // a key starts the first game; after a game over only Enter or the button does, so the score stays readable
  const steer = (d: Dir) => { if (phase === "ready") start(); if (phase === "ready" || phase === "playing") turn(g.current!, d); };
  const onKey = (k: string) => { const d = KEYS[k]; if (!d || phase === "over" || phase === "paused") return false; steer(d); return true; };

  return (
    <GameFrame slug="snake" label="Snake. Arrow keys or WASD to steer, P to pause, M for sound."
      phase={phase} score={hud.score} level={hud.level} hi={top.list?.[0]?.score} rank={top.last} message={msg}
      start={start} pause={pause} resume={resume} onKey={onKey} fit="min(720px, calc(100svh - var(--chrome)))" redraw={redraw}
      board={<TopTen title="Your top 10" list={top.list} last={top.last} onClear={top.clear} />}>
      <canvas ref={cv} className="gm-canvas" style={{ aspectRatio: "1" }}
        onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const o = swipe.current; swipe.current = null;
          if (!o || phase !== "playing") return;
          const dx = e.clientX - o.x, dy = e.clientY - o.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
          steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
        }} />
    </GameFrame>
  );
}
