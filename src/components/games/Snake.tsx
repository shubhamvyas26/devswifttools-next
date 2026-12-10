"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { newSnake, step, tickMs, turn, type Dir, type Snake } from "@/lib/games/snake";
import { GameFrame, palette, prep, useFrame, type Phase } from "./GameFrame";
import { TopTen, placeText, useTopTen } from "./TopTen";

const N = 24, C = 20, S = N * C;
const KEYS: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };

export default function SnakeGame() {
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef<Snake | null>(null);
  const acc = useRef(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState("Eat the dots. Avoid the walls and your own tail.");
  const top = useTopTen("snake");

  const draw = useCallback(() => {
    const el = cv.current;
    if (!el) return;
    const s = (g.current ??= newSnake(N, N));
    const ctx = prep(el, S, S), p = palette(el);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = p.line;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) ctx.fillRect(x * C + C / 2 - 1, y * C + C / 2 - 1, 2, 2);
    ctx.fillStyle = p.ok;
    ctx.beginPath(); ctx.arc(s.food.x * C + C / 2, s.food.y * C + C / 2, C * 0.32, 0, Math.PI * 2); ctx.fill();
    s.body.forEach((b, i) => {
      ctx.fillStyle = i === 0 ? p.ink : p.acc;
      ctx.beginPath(); ctx.roundRect(b.x * C + 1.5, b.y * C + 1.5, C - 3, C - 3, i === 0 ? 6 : 4); ctx.fill();
    });
  }, []);
  useEffect(draw, [draw, phase]);

  const start = useCallback(() => { g.current = newSnake(N, N); acc.current = 0; setScore(0); setPhase("playing"); }, []);
  const pause = useCallback(() => setPhase((p) => (p === "playing" ? "paused" : p)), []);
  const resume = useCallback(() => setPhase("playing"), []);

  useFrame(phase === "playing", (dt) => {
    const s = g.current!;
    acc.current += dt * 1000;
    let moved = false;
    while (acc.current >= tickMs(s.score) && !s.over) { acc.current -= tickMs(s.score); step(s); moved = true; }
    if (!moved) return;
    setScore(s.score); draw();
    if (s.over) {
      const full = s.body.length === N * N;
      setMsg(`${full ? "You filled the board!" : "Game over."} ${s.score} point${s.score === 1 ? "" : "s"}. ${placeText(top.add(s.score))}`);
      setPhase("over");
    }
  });

  // a key starts the first game; after a game over only Enter or the button does, so the score stays readable
  const steer = (d: Dir) => { if (phase === "ready") start(); if (phase === "ready" || phase === "playing") turn(g.current!, d); };
  const onKey = (k: string) => { const d = KEYS[k]; if (!d || phase === "over" || phase === "paused") return false; steer(d); return true; };

  return (
    <GameFrame label="Snake. Arrow keys or WASD to steer, P to pause." phase={phase} score={score} message={msg} start={start} pause={pause} resume={resume} onKey={onKey} fit="min(720px, calc(100svh - var(--chrome)))" redraw={draw}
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
