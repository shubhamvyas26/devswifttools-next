"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { ArrowUp, Circle, Compass, Crosshair, Flag, Grid3x3, Heart, Keyboard, List, MoveHorizontal, Play, RotateCcw, RotateCw, ShieldAlert, TrendingUp, UserMinus, Volume2, VolumeX, Zap, type LucideIcon } from "lucide-react";
import { gameBySlug } from "@/lib/games/registry";
import { setSound, sfx, soundOn } from "./sfx";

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

/** Sizes a canvas to its on-screen size and pixel density, and returns a context that draws in world units (w × h), so it stays sharp at any size. */
export function prep(cv: HTMLCanvasElement, w: number, h: number) {
  const k = ((cv.clientWidth || w) / w) * Math.min(window.devicePixelRatio || 1, 2);
  const pw = Math.round(w * k), ph = Math.round(h * k);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  const ctx = cv.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  return ctx;
}

/** The site's colours, read live so light and dark themes both work. */
export function palette(el: Element) {
  const s = getComputedStyle(el), v = (n: string) => s.getPropertyValue(n).trim();
  return { bg: v("--well"), line: v("--line"), line2: v("--line-2"), ink: v("--ink"), mute: v("--mute"), acc: v("--acc"), ok: v("--ok"), warn: v("--warn"), err: v("--err") };
}

/** Sound on/off, remembered in this browser; off until the player turns it on. M toggles it while a game has focus. */
function useSound() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(soundOn()), []);
  const toggle = useCallback(() => setOn((v) => { setSound(!v); return !v; }), []);
  return { on, toggle };
}
type Sound = ReturnType<typeof useSound>;

function SoundButton({ s }: { s: Sound }) {
  const I = s.on ? Volume2 : VolumeX;
  return <button type="button" className="btn btn-quiet" aria-pressed={s.on} onClick={s.toggle}><I size={15} aria-hidden /> {s.on ? "Sound on" : "Sound off"}</button>;
}

const RULE_ICONS: Record<string, LucideIcon> = {
  steer: Compass, level: TrendingUp, fast: Zap, hazard: ShieldAlert, rise: ArrowUp, target: Crosshair, paddle: MoveHorizontal,
  life: Heart, grid: Grid3x3, flag: Flag, list: List, spin: RotateCw, remove: UserMinus,
};

export type Shell = { full: boolean; exit(): void; sound: Sound };

/**
 * The game's room. Play always happens full screen: when the game starts or resumes (always from a click or a key,
 * so the browser allows it) the shell takes over the screen, with the Fullscreen API where there is one and a
 * fixed layer over the page everywhere (iPhone Safari has no element full screen). Esc, or leaving full screen any
 * other way, pauses and brings back the page: the paused game beside how to play, the controls and the top 10.
 * All of it runs in the browser; nothing here asks the server for anything.
 */
export function GameShell({ slug, phase, pause, board, children }: { slug: string; phase: Phase; pause(): void; board: ReactNode; children: (s: Shell) => ReactNode }) {
  const g = gameBySlug(slug);
  const ref = useRef<HTMLDivElement>(null);
  const sound = useSound();
  const [full, setFull] = useState(false);
  const live = useRef({ full, pause });
  useEffect(() => { live.current = { full, pause }; });

  useEffect(() => {
    if (phase !== "playing" || full) return;
    setFull(true);
    const el = ref.current;
    if (el && document.fullscreenEnabled && !document.fullscreenElement) el.requestFullscreen({ navigationUI: "hide" }).catch(() => { /* refused: the fixed layer still covers the page */ });
  }, [phase, full]);

  const exit = useCallback(() => {
    live.current.pause(); setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement && live.current.full) { live.current.pause(); setFull(false); } };
    // with no Fullscreen API, Esc reaches the page: treat it the same
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && live.current.full && !document.fullscreenElement) { e.preventDefault(); live.current.pause(); setFull(false); } };
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("fullscreenchange", onFs); window.removeEventListener("keydown", onKey); };
  }, []);

  // the page doesn't scroll behind the game
  useEffect(() => {
    document.documentElement.classList.toggle("gm-locked", full);
    return () => document.documentElement.classList.remove("gm-locked");
  }, [full]);

  return (
    <div ref={ref} className={full ? "gm-play gm-full" : "gm-play"}>
      <div className="gm-main">{children({ full, exit, sound })}</div>
      {!full && g && (
        <div className="gm-lobby">
          <section className="gm-panel" aria-labelledby="gm-how">
            <div className="gm-panel-head"><h2 id="gm-how">How to play</h2><span className="gm-chip">Rules &amp; controls</span></div>
            <ul className="gm-rules">
              {g.how.map(([icon, t, text]) => {
                const I = RULE_ICONS[icon] ?? Circle;
                return <li key={t}><span className="gm-ico"><I size={15} aria-hidden /></span><p><b>{t}</b>{text}</p></li>;
              })}
            </ul>
            <div className="gm-ctl">
              <div className="gm-ctl-head"><span><Keyboard size={15} aria-hidden /> Controls</span>{g.touch && <small>{g.touch}</small>}</div>
              <dl>
                {g.keys?.map(([a, ks]) => <div key={a}><dt>{a}</dt><dd>{ks.map((k, i) => <Fragment key={k}>{i > 0 && <span>/</span>}<kbd>{k}</kbd></Fragment>)}</dd></div>)}
                <div><dt>Pause and leave full screen</dt><dd><kbd>Esc</kbd></dd></div>
                <div><dt>Sound <span className="gm-chip">{sound.on ? "On" : "Off"}</span></dt>
                  <dd><button type="button" className="gm-kbd" aria-pressed={sound.on} aria-label={sound.on ? "Turn sound off (M)" : "Turn sound on (M)"} onClick={sound.toggle}>{sound.on ? <Volume2 size={13} aria-hidden /> : <VolumeX size={13} aria-hidden />} M</button></dd></div>
              </dl>
            </div>
          </section>
          {board}
        </div>
      )}
    </div>
  );
}

/** One readout: a label and its value; change pop to replay the bump animation. */
export type Stat = [label: string, value: ReactNode, pop?: number];
const CHIP: Record<Phase, string> = { ready: "Ready", playing: "Playing", paused: "Paused", over: "Game over" };

/** The game's frame: on the page a card in the site's style; full screen the dark arcade cabinet with its HUD. */
export function Frame({ slug, shell, phase, stats, actions, frameRef, width, className = "", style, children }: {
  slug: string; shell: Shell; phase: Phase; stats: Stat[]; actions?: ReactNode; frameRef?: Ref<HTMLDivElement>; width?: string; className?: string; style?: CSSProperties; children: ReactNode;
}) {
  const g = gameBySlug(slug);
  return (
    <div ref={frameRef} className={`${shell.full ? "gm-cab" : "gm-card"} ${className}`} style={{ ...style, ...(shell.full && width ? { width } : {}) }}>
      <div className="gm-bar">
        {!shell.full && <div className="gm-title"><h2>{g?.name ?? slug} <span className={`gm-chip gm-chip-${phase}`}>{CHIP[phase]}</span></h2>{g && <p>{g.blurb}</p>}</div>}
        <div className="gm-stats">{stats.map(([l, v, pop]) => <span key={l} className="gm-stat"><small>{l}</small><b key={pop} className={pop ? "gm-pop" : undefined}>{v}</b></span>)}</div>
        {shell.full && <div className="gm-actions">{actions}<SoundButton s={shell.sound} /><button type="button" className="btn btn-quiet" onClick={shell.exit}>Exit</button></div>}
      </div>
      {children}
      {!shell.full && <div className="gm-foot"><SoundButton s={shell.sound} /><p>Plays full screen · <kbd>Esc</kbd> pauses · <kbd>M</kbd> sound</p></div>}
    </div>
  );
}

/** The screens over the board: ready, paused and game over. Arcade-loud full screen, quiet on the page. */
export function Overlay({ full, phase, name, score, hi = 0, rank = -1, message, start, resume, exit, late }: {
  full: boolean; phase: Phase; name: string; score: number; hi?: number; rank?: number; message: string; start(): void; resume(): void; exit(): void; late?: boolean;
}) {
  if (phase === "playing") return null;
  if (!full) {
    const text = phase === "ready" ? "Plays full screen. Press Esc any time to pause and come back here."
      : phase === "paused" ? `Score ${score}. Resume to carry on full screen.`
      : rank === 0 ? `New high score: ${score}!` : message;
    return (
      <div className={`gm-overlay gm-soft${phase === "over" ? " gm-over" : ""}${late ? " gm-over-late" : ""}`}>
        <span className={`gm-chip gm-chip-${phase}`}>{CHIP[phase]}</span>
        <p>{text}</p>
        <div className="gm-btns">
          {phase === "ready" && <button type="button" className="btn btn-primary" onClick={start}><Play size={16} aria-hidden /> Start game</button>}
          {phase === "paused" && <><button type="button" className="btn btn-primary" onClick={resume}><Play size={16} aria-hidden /> Resume</button>
            <button type="button" className="btn btn-quiet" onClick={start}><RotateCcw size={15} aria-hidden /> Restart</button></>}
          {phase === "over" && <button type="button" className="btn btn-primary" onClick={start}><RotateCcw size={15} aria-hidden /> Play again</button>}
        </div>
      </div>
    );
  }
  return (
    <div className={`gm-overlay${phase === "over" ? " gm-over" : ""}${late ? " gm-over-late" : ""}`}>
      {phase === "ready" && <><p className="gm-kick">devswifttools arcade</p><p className="gm-logo">{name}</p>
        <button type="button" className="btn btn-primary gm-press" onClick={start}>Press start</button>
        {hi > 0 && <p className="gm-hint">Hi-score {pad(hi)}</p>}</>}
      {phase === "paused" && <><p className="gm-logo">Paused</p><p className="gm-final">{pad(score)}</p>
        <div className="gm-btns"><button type="button" className="btn btn-primary gm-press" onClick={resume}>Resume</button>
          <button type="button" className="btn btn-quiet" onClick={start}>Restart</button></div></>}
      {phase === "over" && <><p className="gm-logo">Game over</p><p className="gm-final">{pad(score)}</p>
        {rank === 0 ? <p className="gm-best">New high score</p> : <p className="gm-hint">{message}</p>}
        <div className="gm-btns"><button type="button" className="btn btn-primary" onClick={start}>Play again</button>
          <button type="button" className="btn btn-quiet" onClick={exit}>Leave</button></div></>}
    </div>
  );
}

type Props = {
  slug: string;
  label: string;
  phase: Phase;
  score: number;
  /** best score in this browser, for the HI readout */
  hi?: number;
  /** place of the last finished game in the top 10 (0 = new best) */
  rank?: number;
  level?: number;
  stats?: Stat[];
  /** Shown over the board after a game; also announced. */
  message: string;
  start(): void;
  pause(): void;
  resume(): void;
  /** Game keys; return true when handled. */
  onKey(key: string): boolean;
  onKeyUp?(key: string): void;
  /** Draws the current frame; called again whenever the stage changes size or look. */
  redraw(): void;
  /** CSS max-width for the stage, so the whole board fits on screen. */
  fit: string;
  board: ReactNode;
  children: ReactNode;
};

export const pad = (n: number) => String(n).padStart(6, "0");

/** A canvas game: the shell, its frame, a focusable screen with keys and pause, and the overlays. */
export function GameFrame(props: Props) {
  return (
    <GameShell slug={props.slug} phase={props.phase} pause={props.pause} board={props.board}>
      {(shell) => <Cabinet {...props} shell={shell} />}
    </GameShell>
  );
}

function Cabinet({ slug, label, phase, score, hi = 0, rank = -1, level, stats = [], message, start, pause, resume, onKey, onKeyUp, redraw, fit, children, shell }: Props & { shell: Shell }) {
  const stage = useRef<HTMLDivElement>(null);
  const prev = useRef<Phase>(phase);
  const [go, setGo] = useState(0);
  const name = gameBySlug(slug)?.name ?? slug;
  const act = (f: () => void) => () => { f(); stage.current?.focus({ preventScroll: true }); };

  // the board follows the screen size, so repaint at the new size (a resize clears a canvas)
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => redraw());
    ro.observe(el);
    return () => ro.disconnect();
  }, [redraw]);

  // full screen swaps the page's colours for the cabinet's: repaint, and keep the keys going to the screen
  useEffect(() => { redraw(); stage.current?.focus({ preventScroll: true }); }, [shell.full, redraw]);

  // leaving the tab pauses the game
  useEffect(() => {
    if (phase !== "playing") return;
    const h = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, [phase, pause]);

  // the start jingle and GO! on a new game; the game-over tune (or the high-score one) after the crash has landed
  useEffect(() => {
    const was = prev.current;
    prev.current = phase;
    if (phase === "playing" && was !== "paused") { sfx.start(); setGo((n) => n + 1); }
    if (phase === "over" && was !== "over") { const t = setTimeout(rank === 0 ? sfx.best : sfx.over, 450); return () => clearTimeout(t); }
  }, [phase, rank]);

  const keyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // let the overlay's own button handle its Enter/Space
    const onStage = e.target === e.currentTarget;
    if (onStage && onKey(e.key)) { e.preventDefault(); return; }
    if (e.key === "m" || e.key === "M") { shell.sound.toggle(); e.preventDefault(); return; }
    if (e.key === "p" || e.key === "P") {
      if (phase === "playing") pause(); else if (phase === "paused") resume(); else return;
      e.preventDefault();
    // Space doesn't restart after a game over: a last frantic press would skip the score
    } else if (onStage && (e.key === "Enter" || (e.key === " " && phase !== "over")) && phase !== "playing") {
      e.preventDefault();
      if (phase === "paused") resume(); else start();
    }
  };

  const shown: Stat[] = shell.full
    ? [["Score", pad(score), score], ["Hi", pad(Math.max(hi, score))], ...(level !== undefined ? [["Level", level, level > 1 ? level : undefined] as Stat] : []), ...stats]
    : [["Score", score, score], ...(level !== undefined ? [["Level", level, level > 1 ? level : undefined] as Stat] : []), ...stats];

  return (
    <Frame slug={slug} shell={shell} phase={phase} stats={shown} width={`min(100%, calc(${fit} + 22px))`}
      actions={phase === "playing" && <button type="button" className="btn btn-quiet" onClick={act(pause)}>Pause</button>}>
      <div ref={stage} className="gm-stage" style={shell.full ? undefined : { maxWidth: fit }} tabIndex={0} role="application" aria-label={label} onKeyDown={keyDown} onKeyUp={(e) => onKeyUp?.(e.key)}>
        {children}
        {go > 0 && phase === "playing" && <span key={go} className="gm-go" aria-hidden>GO!</span>}
        <Overlay full={shell.full} phase={phase} name={name} score={score} hi={hi} rank={rank} message={message} start={act(start)} resume={act(resume)} exit={shell.exit} />
      </div>
    </Frame>
  );
}
