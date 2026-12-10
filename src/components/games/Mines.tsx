"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { LEVELS, chord, flagsLeft, newMines, reveal, toggleFlag, type Level, type Mines } from "@/lib/games/mines";
import { TopTen, placeText, useTopTen } from "./TopTen";
import { FullscreenButton, useFullscreen } from "./GameFrame";

const fresh = (l: Level) => newMines(LEVELS[l].w, LEVELS[l].h, LEVELS[l].count);
const secs = (n: number) => `${n}s`;

export default function MinesGame() {
  const [level, setLevel] = useState<Level>("easy");
  const m = useRef<Mines>(fresh("easy"));
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  const [focus, setFocus] = useState(0);
  const [t0, setT0] = useState(0);
  const [now, setNow] = useState(0);
  const [msg, setMsg] = useState("");
  const press = useRef<{ i: number; timer: number; flagged: boolean } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const fs = useFullscreen();
  const top = useTopTen(`mines-${level}`, true);
  const g = m.current, L = LEVELS[level];
  const running = g.started && !g.over;
  const time = t0 ? Math.floor((now - t0) / 1000) : 0;

  // the clock ticks only while a game is under way
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  const restart = (l = level) => { m.current = fresh(l); setLevel(l); setT0(0); setNow(0); setMsg(""); setFocus(0); redraw(); };

  const after = (began: number) => {
    if (g.over) {
      const t = Math.max(1, Math.round((Date.now() - began) / 1000));
      setNow(Date.now());
      setMsg(g.won ? `Cleared in ${t}s. ${placeText(top.add(t))}` : "Boom. That was a mine.");
    }
    redraw();
  };
  const open = (i: number) => {
    if (g.over) return;
    const began = t0 || Date.now();
    if (!g.started) { setT0(began); setNow(began); }
    if (g.cells[i].open) chord(g, i); else reveal(g, i);
    after(began);
  };
  const flag = (i: number) => { toggleFlag(g, i); redraw(); };

  const keyDown = (e: React.KeyboardEvent) => {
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

  return (
    <div ref={fs.ref} className="gm-play">
      <div className="gm-main">
        <div className="gm-bar">
          <span className="gm-levels" role="group" aria-label="Difficulty">
            {(Object.keys(LEVELS) as Level[]).map((l) => (
              <button key={l} type="button" aria-pressed={l === level} onClick={() => restart(l)}>{LEVELS[l].label}</button>
            ))}
          </span>
          <span>Mines <b>{flagsLeft(g)}</b></span>
          <span>Time <b>{time}s</b></span>
          <span className="gm-actions"><button type="button" className="btn btn-quiet" onClick={() => restart()}>New game</button><FullscreenButton fs={fs} /></span>
        </div>
        <div className="gm-mines-wrap">
          <div ref={grid} className="gm-mines" role="group" aria-label={`Minefield, ${L.w} by ${L.h}. Arrow keys to move, Enter to open, F to flag.`}
            style={{ gridTemplateColumns: `repeat(${g.w}, var(--cell))`, ["--w" as string]: g.w, ["--h" as string]: g.h }} onKeyDown={keyDown} onContextMenu={(e) => e.preventDefault()}>
            {g.cells.map((c, i) => (
              <button key={i} type="button" tabIndex={i === focus ? 0 : -1} aria-label={label(i)}
                className={c.open ? (c.mine ? "boom" : `gm-o n${c.n}`) : c.flag ? "flag" : undefined}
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
          <TopTen title={`Your best ${L.label.toLowerCase()} times`} list={top.list} last={top.last} unit={secs} onClear={top.clear} />
        </div>
        {g.over && (
          <div className="gm-result" role="status">
            <p>{msg}</p>
            <button type="button" className="btn btn-primary" onClick={() => restart()}>Play again</button>
          </div>
        )}
      </div>
    </div>
  );
}
