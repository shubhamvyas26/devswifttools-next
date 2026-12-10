"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BH, BR, BW, H, PADH, PADW, PADY, ROWS, COLS, W, brickRect, launch, movePaddle, newBricks, step, type Bricks } from "@/lib/games/bricks";
import { GameFrame, palette, prep, useFrame, type Phase } from "./GameFrame";
import { TopTen, placeText, useTopTen } from "./TopTen";

const PAD_SPEED = 420;

export default function BricksGame() {
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef<Bricks>(newBricks());
  const held = useRef(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState({ score: 0, lives: 3, level: 1 });
  const [msg, setMsg] = useState("Keep the ball up. Break the wall.");
  const top = useTopTen("bricks");

  const draw = useCallback(() => {
    const el = cv.current;
    if (!el) return;
    const b = g.current, ctx = prep(el, W, H), p = palette(el);
    const rows = [p.err, p.acc, p.warn, p.ok, p.mute];
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    b.wall.forEach((on, i) => {
      if (!on) return;
      const r = brickRect(i);
      ctx.fillStyle = rows[Math.floor(i / COLS) % ROWS];
      ctx.beginPath(); ctx.roundRect(r.x, r.y, BW, BH, 3); ctx.fill();
    });
    ctx.fillStyle = p.ink;
    ctx.beginPath(); ctx.roundRect(b.px - PADW / 2, PADY, PADW, PADH, 5); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, Math.PI * 2); ctx.fill();
    if (b.stuck && !b.over) { ctx.fillStyle = p.mute; ctx.font = "500 13px Manrope, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Click or press Space to launch", W / 2, PADY - 40); }
  }, []);
  useEffect(draw, [draw, phase]);

  const sync = () => { const b = g.current; setHud((h) => (h.score === b.score && h.lives === b.lives && h.level === b.level ? h : { score: b.score, lives: b.lives, level: b.level })); };
  const start = useCallback(() => { g.current = newBricks(); held.current = 0; setHud({ score: 0, lives: 3, level: 1 }); setPhase("playing"); }, []);
  const pause = useCallback(() => setPhase((p) => (p === "playing" ? "paused" : p)), []);
  const resume = useCallback(() => setPhase("playing"), []);

  useFrame(phase === "playing", (dt) => {
    const b = g.current;
    if (held.current) movePaddle(b, b.px + held.current * PAD_SPEED * dt);
    step(b, dt);
    sync(); draw();
    if (b.over) { setMsg(`Out of balls. ${b.score} points, wall ${b.level}. ${placeText(top.add(b.score))}`); setPhase("over"); }
  });

  const onKey = (k: string) => {
    if (phase !== "playing") return false;
    if (k === "ArrowLeft" || k === "a" || k === "A") held.current = -1;
    else if (k === "ArrowRight" || k === "d" || k === "D") held.current = 1;
    else if (k === " " || k === "ArrowUp") launch(g.current);
    else return false;
    return true;
  };
  const onKeyUp = (k: string) => {
    if ((["ArrowLeft", "a", "A"].includes(k) && held.current < 0) || (["ArrowRight", "d", "D"].includes(k) && held.current > 0)) held.current = 0;
  };
  const toWorld = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W; };

  return (
    <GameFrame label="Bricks. Mouse, touch or arrow keys to move, Space to launch, P to pause." phase={phase} score={hud.score} message={msg} start={start} pause={pause} resume={resume} onKey={onKey} onKeyUp={onKeyUp} fit={`min(900px, calc((100svh - 250px) * ${W / H}))`} redraw={draw}
      stats={<><span>Balls <b>{hud.lives}</b></span><span>Wall <b>{hud.level}</b></span></>}
      board={<TopTen title="Your top 10" list={top.list} last={top.last} onClear={top.clear} />}>
      <canvas ref={cv} className="gm-canvas" style={{ aspectRatio: `${W} / ${H}` }}
        onPointerMove={(e) => { if (phase === "playing") movePaddle(g.current, toWorld(e)); }}
        onPointerDown={(e) => { if (phase !== "playing") return; movePaddle(g.current, toWorld(e)); launch(g.current); }} />
    </GameFrame>
  );
}
