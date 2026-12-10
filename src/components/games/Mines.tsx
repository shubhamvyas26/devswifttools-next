"use client";

import { useEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { board, chord, clearBonus, flagsLeft, newMines, reveal, toggleFlag, type Mines } from "@/lib/games/mines";
import { TopTen, placeText, useTopTen } from "./TopTen";
import { Frame, GameShell, Overlay, pad, type Phase, type Shell, type Stat } from "./GameFrame";
import { sfx } from "./sfx";

type Stage = "ready" | "playing" | "paused" | "cleared" | "over";
// the shell plays full screen only while a board is under way; a cleared board waits wherever it is
const AS: Record<Stage, Phase> = { ready: "ready", playing: "playing", paused: "paused", cleared: "over", over: "over" };
const fresh = (level: number) => { const b = board(level); return newMines(b.w, b.h, b.count); };
const still = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function MinesGame() {
  const m = useRef<Mines>(fresh(1));
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  const [stage, setStage] = useState<Stage>("ready");
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [focus, setFocus] = useState(0);
  const [origin, setOrigin] = useState(0);
  const [t0, setT0] = useState(0);
  const [now, setNow] = useState(0);
  const [msg, setMsg] = useState("");
  const press = useRef<{ i: number; timer: number; flagged: boolean } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const cab = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLSpanElement>(null);
  const top = useTopTen("mines-run");
  const g = m.current;
  const running = stage === "playing" && g.started && !g.over;
  const time = t0 ? Math.floor((now - t0) / 1000) : 0;
  const hi = top.list?.[0]?.score ?? 0;

  // the clock ticks only while a board is under way
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  const board_ = (l: number) => { m.current = fresh(l); setT0(0); setNow(0); setFocus(0); redraw(); };
  const start = () => { board_(1); setLevel(1); setScore(0); setMsg(""); setStage("playing"); sfx.start(); grid.current?.querySelector<HTMLElement>("button")?.focus(); };
  const next = () => { const l = level + 1; board_(l); setLevel(l); setStage("playing"); sfx.start(); };
  // pausing stops the clock; resuming carries on from the same second
  const paused = useRef(0);
  const pause = () => setStage((st) => { if (st !== "playing") return st; paused.current = t0 ? Date.now() - t0 : 0; return "paused"; });
  const resume = () => { if (paused.current) { const t = Date.now() - paused.current; setT0(t); setNow(Date.now()); } setStage("playing"); grid.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus(); };

  // the boom: the cabinet jolts and the screen flashes
  const jolt = (color: string) => {
    if (flash.current) { flash.current.style.background = color; flash.current.animate([{ opacity: still() ? 0.2 : 0.6 }, { opacity: 0 }], { duration: 600, easing: "ease-out" }); }
    if (!still()) cab.current?.animate([0, -10, 9, -7, 5, -3, 0].map((x, k) => ({ transform: `translate(${x}px, ${k % 2 ? 3 : -2}px)` })), { duration: 480 });
  };

  const open = (i: number) => {
    if (stage !== "playing" || g.over) return;
    const began = t0 || Date.now();
    if (!g.started) { setT0(began); setNow(began); }
    const was = g.cells.filter((c) => c.open && !c.mine).length;
    if (g.cells[i].open) chord(g, i); else reveal(g, i);
    const opened = g.cells.filter((c) => c.open && !c.mine).length - was;
    setOrigin(i);
    let total = score + opened * level;
    if (opened) sfx.open(Math.min(opened, 12));
    if (g.over && g.won) {
      const b = clearBonus(level);
      total += b; setBonus(b); setNow(Date.now());
      sfx.level(); jolt("#e8c268"); setStage("cleared");
    } else if (g.over) {
      sfx.boom(); jolt("#ff8a8a");
      const rank = top.add(total, level);
      setMsg(`Board ${level}, ${total} points. ${placeText(rank)}`);
      setTimeout(rank === 0 ? sfx.best : sfx.over, 900);
      setStage("over");
    }
    setScore(total);
    redraw();
  };
  const flag = (i: number) => { if (stage !== "playing") return; const c = g.cells[i]; if (!c.open) sfx.flag(); toggleFlag(g, i); redraw(); };

  const keyDown = (e: React.KeyboardEvent, shell: Shell) => {
    if (e.key === "m" || e.key === "M") { e.preventDefault(); shell.sound.toggle(); return; }
    const x = focus % g.w, y = Math.floor(focus / g.w);
    const to = { ArrowLeft: x > 0 ? focus - 1 : focus, ArrowRight: x < g.w - 1 ? focus + 1 : focus, ArrowUp: y > 0 ? focus - g.w : focus, ArrowDown: y < g.h - 1 ? focus + g.w : focus }[e.key];
    if (to !== undefined) {
      e.preventDefault(); setFocus(to);
      (grid.current?.children[to] as HTMLElement | undefined)?.focus();
    } else if (e.key === "f" || e.key === "F") { e.preventDefault(); flag(focus); }
  };

  const label = (i: number) => {
    const c = g.cells[i], where = `Row ${Math.floor(i / g.w) + 1}, column ${(i % g.w) + 1}`;
    if (c.flag && !c.open) return `${where}: flagged`;
    if (!c.open) return `${where}: hidden`;
    if (c.mine) return `${where}: mine`;
    return `${where}: ${c.n ? `${c.n} mine${c.n === 1 ? "" : "s"} nearby` : "empty"}`;
  };
  // squares open in a wave from the one you pressed
  const delay = (i: number) => `${Math.min(700, Math.hypot((i % g.w) - (origin % g.w), Math.floor(i / g.w) - Math.floor(origin / g.w)) * 28)}ms`;

  const cabinet = (shell: Shell) => {
    const stats: Stat[] = shell.full
      ? [["Score", pad(score), score], ["Hi", pad(Math.max(hi, score))], ["Board", level, level > 1 ? level : undefined], ["Mines", flagsLeft(g)], ["Time", `${time}s`]]
      : [["Score", score, score], ["Board", level, level > 1 ? level : undefined], ["Mines", flagsLeft(g)], ["Time", `${time}s`]];
    return (
          <Frame slug="mines" shell={shell} phase={AS[stage]} stats={stats} frameRef={cab} className="gm-mines-cab" style={{ ["--w" as string]: g.w, ["--h" as string]: g.h }}
            actions={stage === "playing" && <button type="button" className="btn btn-quiet" onClick={pause}>Pause</button>}>
            <div className="gm-stage gm-mines-stage">
              <div className="gm-mines-wrap">
                <div ref={grid} className="gm-mines" role="group" aria-label={`Minefield, board ${level}, ${g.w} by ${g.h}. Arrow keys to move, Enter to open, F to flag, M for sound.`}
                  style={{ gridTemplateColumns: `repeat(${g.w}, var(--cell))` }} onKeyDown={(e) => keyDown(e, shell)} onContextMenu={(e) => e.preventDefault()}>
                  {g.cells.map((c, i) => (
                    <button key={`${level}-${i}`} type="button" tabIndex={i === focus ? 0 : -1} aria-label={label(i)}
                      className={c.open ? (c.mine ? "boom" : `gm-o n${c.n}`) : c.flag ? "flag" : undefined}
                      style={c.open ? ({ "--d": delay(i) } as CSSProperties) : undefined}
                      onFocus={() => setFocus(i)}
                      onClick={() => { if (press.current?.flagged) { press.current = null; return; } open(i); }}
                      onContextMenu={(e) => { e.preventDefault(); flag(i); }}
                      // long-press flags on touch screens
                      onPointerDown={(e) => {
                        if (e.pointerType !== "touch") return;
                        const p = { i, flagged: false, timer: 0 };
                        p.timer = window.setTimeout(() => { p.flagged = true; flag(i); navigator.vibrate?.(15); }, 400);
                        press.current = p;
                      }}
                      onPointerUp={() => { if (press.current && !press.current.flagged) { clearTimeout(press.current.timer); press.current = null; } }}
                      onPointerLeave={() => { if (press.current && !press.current.flagged) { clearTimeout(press.current.timer); press.current = null; } }}>
                      {c.open ? (c.mine ? "✹" : c.n || "") : c.flag ? "⚑" : ""}
                    </button>
                  ))}
                </div>
              </div>
              <span ref={flash} className="gm-flash" aria-hidden />
              {stage !== "cleared" && <Overlay full={shell.full} phase={AS[stage]} name="Mines" score={score} hi={hi} rank={top.last} message={msg} start={start} resume={resume} exit={shell.exit} late={stage === "over"} />}
              {stage === "cleared" && (
                <div className="gm-overlay gm-clear">
                  <p className="gm-logo">Board clear</p>
                  <p className="gm-final">+{bonus}</p>
                  <p className="gm-hint">{time}s. Next: {board(level + 1).w}×{board(level + 1).h} with {board(level + 1).count} mines.</p>
                  <button type="button" className="btn btn-primary gm-press" onClick={next} autoFocus>Next board</button>
                </div>
              )}
            </div>
          </Frame>
    );
  };

  return (
    <GameShell slug="mines" phase={AS[stage]} pause={pause} board={<TopTen title="Your top 10" list={top.list} last={top.last} onClear={top.clear} />}>
      {(shell) => <>{cabinet(shell)}
        <p className="sr-only" aria-live="polite">{stage === "over" ? msg : stage === "cleared" ? `Board ${level} clear. ${bonus} bonus points.` : ""}</p></>}
    </GameShell>
  );
}
