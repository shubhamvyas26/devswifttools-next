"use client";

import { useEffect, useRef, type ReactNode } from "react";

export type Phase = "ready" | "playing" | "paused" | "over";

/** Calls tick(dt seconds) every animation frame while run is true. dt is capped so a stalled tab doesn't teleport anything. */
export function useFrame(run: boolean, tick: (dt: number) => void) {
  const cb = useRef(tick);
  useEffect(() => { cb.current = tick; });
  useEffect(() => {
    if (!run) return;
    let id = 0, last = performance.now();
    const f = (t: number) => { cb.current(Math.min(0.05, (t - last) / 1000)); last = t; id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, [run]);
}

/** Sizes a canvas for the screen's pixel density and returns a context that draws in world units. */
export function prep(cv: HTMLCanvasElement, w: number, h: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
  const ctx = cv.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** The site's colours, read live so light and dark themes both work. */
export function palette(el: Element) {
  const s = getComputedStyle(el), v = (n: string) => s.getPropertyValue(n).trim();
  return { bg: v("--well"), line: v("--line"), line2: v("--line-2"), ink: v("--ink"), mute: v("--mute"), acc: v("--acc"), ok: v("--ok"), warn: v("--warn"), err: v("--err") };
}

type Props = {
  label: string;
  phase: Phase;
  score: ReactNode;
  stats?: ReactNode;
  /** Shown over the board when not playing; also announced. */
  message: string;
  start(): void;
  pause(): void;
  resume(): void;
  /** Game keys; return true when handled. */
  onKey(key: string): boolean;
  onKeyUp?(key: string): void;
  /** CSS max-width for the stage, so the whole board fits on screen. */
  fit: string;
  board: ReactNode;
  children: ReactNode;
};

/** A canvas game's frame: score bar, focusable stage with keys and pause, the overlay, and the top-10 board beside it. */
export function GameFrame({ label, phase, score, stats, message, start, pause, resume, onKey, onKeyUp, fit, board, children }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const go = (f: () => void) => () => { f(); stage.current?.focus({ preventScroll: true }); };

  // leaving the tab pauses the game
  useEffect(() => {
    if (phase !== "playing") return;
    const h = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, [phase, pause]);

  const keyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // let the overlay's own button handle its Enter/Space
    const onStage = e.target === e.currentTarget;
    if (onStage && onKey(e.key)) { e.preventDefault(); return; }
    if (e.key === "p" || e.key === "P" || e.key === "Escape") {
      if (phase === "playing") pause(); else if (phase === "paused") resume(); else return;
      e.preventDefault();
    // Space doesn't restart after a game over: a last frantic press would skip the score
    } else if (onStage && (e.key === "Enter" || (e.key === " " && phase !== "over")) && phase !== "playing") {
      e.preventDefault();
      if (phase === "paused") resume(); else start();
    }
  };

  return (
    <div className="gm-play">
      <div className="gm-main">
        <div className="gm-bar" style={{ maxWidth: fit }}>
          <span>Score <b>{score}</b></span>
          {stats}
          <span className="gm-actions">
            {phase === "playing" && <button type="button" className="btn btn-quiet" onClick={go(pause)}>Pause</button>}
            {phase === "paused" && <button type="button" className="btn btn-quiet" onClick={go(resume)}>Resume</button>}
            {(phase === "playing" || phase === "paused") && <button type="button" className="btn btn-quiet" onClick={go(start)}>Restart</button>}
          </span>
        </div>
        <div ref={stage} className="gm-stage" style={{ maxWidth: fit }} tabIndex={0} role="application" aria-label={label} onKeyDown={keyDown} onKeyUp={(e) => onKeyUp?.(e.key)}>
          {children}
          {phase !== "playing" && (
            <div className="gm-overlay">
              <p>{message}</p>
              <button type="button" className="btn btn-primary" onClick={go(phase === "paused" ? resume : start)}>
                {phase === "paused" ? "Resume" : phase === "over" ? "Play again" : "Start"}
              </button>
            </div>
          )}
        </div>
        <p className="sr-only" aria-live="polite">{phase === "playing" ? "" : message}</p>
      </div>
      {board}
    </div>
  );
}
