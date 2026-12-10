"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BH, BR, BW, H, PADH, PADY, ROWS, COLS, W, brickRect, launch, movePaddle, newBricks, step, type Bricks } from "@/lib/games/bricks";
import { GameFrame, palette, prep, useFrame, type Phase } from "./GameFrame";
import { TopTen, placeText, useTopTen } from "./TopTen";
import { banner, makeFeel } from "./feel";
import { sfx } from "./sfx";

const PAD_SPEED = 460, HOLD = 1.6;
// each row sounds its own note, high at the top, so clearing a column plays a run
const NOTES = [1046.5, 880, 784, 659.25, 587.33];

export default function BricksGame() {
  const cv = useRef<HTMLCanvasElement>(null);
  const g = useRef<Bricks>(newBricks());
  const fx = useRef(makeFeel());
  const pal = useRef<ReturnType<typeof palette> | null>(null);
  const held = useRef(0), clock = useRef(0), hold = useRef(0), squash = useRef(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState({ score: 0, lives: 3, level: 1 });
  const [msg, setMsg] = useState("");
  const top = useTopTen("bricks");

  const draw = useCallback(() => {
    const el = cv.current;
    if (!el) return;
    const b = g.current, f = fx.current, ctx = prep(el, W, H), p = (pal.current ??= palette(el));
    const rows = [p.err, p.acc, p.warn, p.ok, p.mute];
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    f.begin(ctx);
    ctx.fillStyle = p.line;
    for (let y = 12; y < H; y += 24) for (let x = 12; x < W; x += 24) ctx.fillRect(x, y, 1.5, 1.5);
    b.wall.forEach((hits, i) => {
      if (!hits) return;
      const r = brickRect(i);
      ctx.fillStyle = rows[Math.floor(i / COLS) % ROWS];
      ctx.beginPath(); ctx.roundRect(r.x, r.y, BW, BH, 3); ctx.fill();
      // a printed highlight, and a darker shell for each extra hit it needs
      ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.fillRect(r.x + 3, r.y + 2, BW - 6, 3);
      if (hits > 1) { ctx.strokeStyle = p.bg; ctx.lineWidth = hits; ctx.beginPath(); ctx.roundRect(r.x + 1.5, r.y + 1.5, BW - 3, BH - 3, 2); ctx.stroke(); }
    });
    f.drawTrail(ctx, p.ink, BR);
    const sq = squash.current, pw = b.padw * (1 + sq * 0.1), ph = PADH * (1 - sq * 0.3);
    ctx.fillStyle = p.ink; ctx.beginPath(); ctx.roundRect(b.px - pw / 2, PADY + (PADH - ph) / 2, pw, ph, 5); ctx.fill();
    ctx.fillStyle = sq > 0.3 ? p.warn : p.acc; ctx.beginPath(); ctx.roundRect(b.px - pw / 2 + 8, PADY + (PADH - ph) / 2 + ph * 0.3, pw - 16, ph * 0.35, 2); ctx.fill();
    if (!b.over) {
      ctx.save(); ctx.shadowColor = p.ink; ctx.shadowBlur = 10; ctx.fillStyle = p.ink;
      ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (b.stuck && !b.over && Math.floor(clock.current * 1.6) % 2 === 0) {
      ctx.fillStyle = p.mute; ctx.font = "600 13px 'JetBrains Mono', ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillText("CLICK OR PRESS SPACE TO LAUNCH", W / 2, PADY - 40);
    }
    f.end(ctx, W, H);
    banner(ctx, W, H, hold.current / HOLD, `Wall ${b.level}`, b.level > 1 ? "Tougher bricks, faster ball, shorter paddle" : "Break every brick", p.ink, p.warn);
  }, []);
  const redraw = useCallback(() => { pal.current = null; draw(); }, [draw]);
  useEffect(draw, [draw, phase]);

  const start = useCallback(() => {
    g.current = newBricks(); held.current = 0; hold.current = 0; fx.current.reset();
    setHud({ score: 0, lives: 3, level: 1 }); setPhase("playing");
  }, []);
  const pause = useCallback(() => setPhase((p) => (p === "playing" ? "paused" : p)), []);
  const resume = useCallback(() => setPhase("playing"), []);

  useFrame(phase !== "paused", (dt) => {
    const b = g.current, f = fx.current, p = pal.current;
    clock.current += dt; f.update(dt);
    hold.current = Math.max(0, hold.current - dt);
    squash.current = Math.max(0, squash.current - dt * 6);
    if (phase === "playing" && p) {
      if (held.current) movePaddle(b, b.px + held.current * PAD_SPEED * dt);
      if (f.hitstop > 0) f.hitstop -= dt;
      else {
        const was = { wall: b.wall.slice(), lives: b.lives, score: b.score, vx: b.vx, vy: b.vy, x: b.x, stuck: b.stuck };
        step(b, dt);
        if (b.cleared) {
          sfx.level(); f.blink(p.warn, 0.4); hold.current = HOLD;
          if (b.lives > was.lives) f.pop(W / 2, H / 2 + 80, "+1 ball", p.ok);
        } else {
          const i = was.wall.findIndex((h, k) => h !== b.wall[k]);
          if (i >= 0) {
            const r = brickRect(i), row = Math.floor(i / COLS), cx = r.x + BW / 2, cy = r.y + BH / 2;
            if (b.wall[i]) { sfx.crack(); f.kick(2); f.stop(0.025); f.burst(cx, cy, p.mute, 5); }
            else {
              sfx.brick(NOTES[row]); f.kick(3); f.stop(0.04); f.burst(cx, cy, [p.err, p.acc, p.warn, p.ok, p.mute][row], 14);
              f.pop(cx, cy, `+${b.score - was.score}`, p.ink);
            }
          } else if (!was.stuck && was.vy > 0 && b.vy < 0 && b.y > PADY - 30) { sfx.paddle(); squash.current = 1; f.kick(1.5); }
          else if (!was.stuck && (Math.sign(was.vx) !== Math.sign(b.vx) || (was.vy < 0 && b.vy > 0))) sfx.wall();
        }
        if (b.lives < was.lives || (b.over && was.lives)) {
          sfx.lose(); f.kick(14); f.blink(p.err, 0.5); f.burst(was.x, H - 6, p.err, 22, 300); f.trail.length = 0;
        }
        if (!b.stuck) f.mark(b.x, b.y);
      }
      setHud((h) => (h.score === b.score && h.lives === b.lives && h.level === b.level ? h : { score: b.score, lives: b.lives, level: b.level }));
      if (b.over) { setMsg(`Out of balls on wall ${b.level}. ${b.score} points. ${placeText(top.add(b.score, b.level))}`); setPhase("over"); }
    }
    draw();
  });

  const onKey = (k: string) => {
    if (phase !== "playing") return false;
    if (k === "ArrowLeft" || k === "a" || k === "A") held.current = -1;
    else if (k === "ArrowRight" || k === "d" || k === "D") held.current = 1;
    else if (k === " " || k === "ArrowUp") { if (g.current.stuck) sfx.flap(); launch(g.current); }
    else return false;
    return true;
  };
  const onKeyUp = (k: string) => {
    if ((["ArrowLeft", "a", "A"].includes(k) && held.current < 0) || (["ArrowRight", "d", "D"].includes(k) && held.current > 0)) held.current = 0;
  };
  const toWorld = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W; };

  return (
    <GameFrame slug="bricks" label="Bricks. Mouse, touch or arrow keys to move, Space to launch, P to pause, M for sound."
      phase={phase} score={hud.score} level={hud.level} hi={top.list?.[0]?.score} rank={top.last} message={msg}
      start={start} pause={pause} resume={resume} onKey={onKey} onKeyUp={onKeyUp} fit={`calc((100svh - var(--chrome)) * ${W / H})`} redraw={redraw}
      stats={[["Balls", <span key="b" className="gm-balls" aria-label={String(hud.lives)}>{"●".repeat(hud.lives)}</span>]]}
      board={<TopTen title="Your top 10" list={top.list} last={top.last} onClear={top.clear} />}>
      <canvas ref={cv} className="gm-canvas" style={{ aspectRatio: `${W} / ${H}` }}
        onPointerMove={(e) => { if (phase === "playing") movePaddle(g.current, toWorld(e)); }}
        onPointerDown={(e) => { if (phase !== "playing") return; movePaddle(g.current, toWorld(e)); if (g.current.stuck) sfx.flap(); launch(g.current); }} />
    </GameFrame>
  );
}
