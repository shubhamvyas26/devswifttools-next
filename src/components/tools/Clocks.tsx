'use client';

/**
 * Live clocks: stopwatch with laps, countdown timer with an alarm, pomodoro cycles, and a metronome. Time is read
 * from performance.now(), so a throttled background tab still shows the right time when you come back; sounds are
 * Web Audio beeps scheduled ahead, so the metronome keeps steady time. Shared by stopwatch, timer, pomodoro-timer
 * and metronome.
 */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';

type Kind = 'stopwatch' | 'timer' | 'pomodoro' | 'metronome';
const TITLE: Record<Kind, string> = { stopwatch: 'Stopwatch', timer: 'Countdown Timer', pomodoro: 'Pomodoro Timer', metronome: 'Metronome' };
const pad = (n: number) => String(n).padStart(2, '0');
/** 3725.4 s → "1:02:05.4" (tenths when asked). */
const show = (s: number, tenths = false) => { const t = Math.max(0, s), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), r = t % 60; return `${h ? `${h}:` : ''}${pad(m)}:${pad(Math.floor(r))}${tenths ? `.${Math.floor((r % 1) * 10)}` : ''}`; };

let ac: AudioContext | null = null;
const audio = () => (ac ??= new AudioContext());
/** A short beep at time `at` (AudioContext seconds). */
function beep(at: number, freq = 880, len = 0.08, vol = 0.4) {
  const c = audio(), o = c.createOscillator(), g = c.createGain();
  o.frequency.value = freq; o.connect(g); g.connect(c.destination);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.005); g.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.start(at); o.stop(at + len + 0.02);
}
const alarm = () => { const t = audio().currentTime; for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) beep(t + i * 0.8 + k * 0.12, 1046, 0.09); };
const notify = (msg: string) => { try { if (Notification.permission === 'granted' && document.hidden) new Notification(msg); } catch { /* no notifications here */ } };

/** Re-render every frame while `on`. */
function useFrame(on: boolean) {
  const [, set] = useState(0);
  useEffect(() => { if (!on) return; let r = 0; const f = () => { set((x) => x + 1); r = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(r); }, [on]);
}

function useStopwatch() {
  const [base, setBase] = useState(0); // ms banked before the current run
  const [from, setFrom] = useState<number | null>(null);
  const [laps, setLaps] = useState<number[]>([]);
  useFrame(from !== null);
  const now = base + (from !== null ? performance.now() - from : 0);
  const toggle = () => (from === null ? setFrom(performance.now()) : (setBase(now), setFrom(null)));
  const lap = () => setLaps((l) => [now, ...l]);
  const reset = () => { setBase(0); setFrom(null); setLaps([]); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.closest?.('input,textarea,select,button')) return; if (e.key === ' ') { e.preventDefault(); toggle(); } else if (e.key.toLowerCase() === 'l' && from !== null) lap(); else if (e.key.toLowerCase() === 'r' && from === null) reset(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const splits = laps.map((t, i) => t - (laps[i + 1] ?? 0)), best = Math.min(...splits), worst = Math.max(...splits);
  return { chip: from !== null ? 'Running' : now ? 'Paused' : 'Ready', on: from !== null,
    controls: <>
      <button type="button" className="wb-btn primary" onClick={toggle}>{from !== null ? 'Pause' : now ? 'Resume' : 'Start'}</button>
      <button type="button" className="wb-btn" onClick={lap} disabled={from === null}>Lap</button>
      <button type="button" className="wb-btn ghost" onClick={reset} disabled={from !== null || !now}>Reset</button>
    </>,
    face: <time className="clk-face">{show(now / 1000, true)}</time>,
    extra: laps.length ? <ol className="clk-laps" reversed>{laps.map((t, i) => <li key={laps.length - i} data-tag={laps.length > 2 ? (splits[i] === best ? 'best' : splits[i] === worst ? 'slow' : undefined) : undefined}><span>Lap {laps.length - i}</span><span>{show(splits[i] / 1000, true)}</span><span>{show(t / 1000, true)}</span></li>)}</ol> : null,
    status: 'Space starts and pauses · L adds a lap · R resets' };
}

function useTimer() {
  const [set, setSet] = useState('5:00');
  const [left, setLeft] = useState<number | null>(null); // ms left when paused
  const [end, setEnd] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  useFrame(end !== null);
  const parse = (s: string) => { const p = s.trim().split(':').map(Number); return p.some((x) => !Number.isFinite(x) || x < 0) || p.length > 3 ? NaN : p.reduce((a, b) => a * 60 + b, 0) * 1000; };
  const total = parse(set), rem = end !== null ? end - performance.now() : left ?? total;
  useEffect(() => { if (end !== null && rem <= 0) { setEnd(null); setLeft(0); setDone(true); alarm(); notify('Time is up'); document.title = '⏰ Time is up'; } }, [end, rem]);
  useEffect(() => { if (end !== null) document.title = `${show(rem / 1000)} · Timer`; else if (!done) document.title = 'Countdown Timer'; });
  const start = () => { audio().resume(); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); setDone(false); setEnd(performance.now() + (left && left > 0 ? left : total)); };
  const pause = () => { setLeft(rem); setEnd(null); };
  const reset = () => { setLeft(null); setEnd(null); setDone(false); };
  return { chip: done ? 'Time is up' : end !== null ? 'Running' : left ? 'Paused' : 'Ready', on: end !== null || done,
    controls: <>
      <label className="bar-arg"><span className="wb-label">Time (h:mm:ss)</span><input className="ctl" value={set} disabled={end !== null} onChange={(e) => { setSet(e.target.value); setLeft(null); setDone(false); }} size={8} aria-invalid={Number.isNaN(total)} /></label>
      {[1, 5, 10, 25].map((m) => <button key={m} type="button" className="wb-btn ghost" disabled={end !== null} onClick={() => { setSet(`${m}:00`); setLeft(null); setDone(false); }}>{m} min</button>)}
      {end !== null ? <button type="button" className="wb-btn primary" onClick={pause}>Pause</button> : <button type="button" className="wb-btn primary" onClick={start} disabled={!(total > 0) && !(left && left > 0)}>{left ? 'Resume' : 'Start'}</button>}
      <button type="button" className="wb-btn ghost" onClick={reset}>Reset</button>
    </>,
    face: <time className={`clk-face${done ? ' ring' : ''}`}>{Number.isNaN(total) && end === null ? '—' : show(Math.ceil(rem / 1000))}</time>,
    extra: total > 0 ? <progress className="clk-bar" value={Math.max(0, total - rem)} max={total} /> : null,
    status: Number.isNaN(total) ? 'Write the time as minutes:seconds (5:00) or hours:minutes:seconds' : 'An alarm sounds at zero; the tab title shows the time left' };
}

function usePomodoro() {
  const [len, setLen] = useState({ focus: 25, short: 5, long: 15, every: 4 });
  const [phase, setPhase] = useState<'focus' | 'short' | 'long'>('focus');
  const [count, setCount] = useState(0); // focus sessions finished
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [auto, setAuto] = useState(true);
  useFrame(end !== null);
  const dur = len[phase] * 60000, rem = end !== null ? end - performance.now() : left ?? dur;
  const next = (finished: boolean) => {
    const c = phase === 'focus' && finished ? count + 1 : count, p = phase === 'focus' ? (c % len.every === 0 && c ? 'long' : 'short') : 'focus';
    setCount(c); setPhase(p); setLeft(null);
    setEnd(finished && auto ? performance.now() + len[p] * 60000 : null);
  };
  useEffect(() => { if (end !== null && rem <= 0) { alarm(); notify(phase === 'focus' ? 'Focus done: take a break' : 'Break over: back to it'); next(true); } });
  useEffect(() => { document.title = end !== null ? `${show(rem / 1000)} · ${phase === 'focus' ? 'Focus' : 'Break'}` : 'Pomodoro Timer'; });
  const start = () => { audio().resume(); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); setEnd(performance.now() + (left ?? dur)); };
  const num = (k: keyof typeof len, label: string, max: number) => <label className="bar-arg"><span className="wb-label">{label}</span><input className="ctl num" type="number" min={1} max={max} value={len[k]} disabled={end !== null} onChange={(e) => setLen((l) => ({ ...l, [k]: Math.max(1, Math.min(max, +e.target.value || 1)) }))} /></label>;
  return { chip: `${phase === 'focus' ? 'Focus' : phase === 'short' ? 'Short break' : 'Long break'} · ${count} done`, on: end !== null,
    controls: <>
      {end !== null ? <button type="button" className="wb-btn primary" onClick={() => { setLeft(rem); setEnd(null); }}>Pause</button> : <button type="button" className="wb-btn primary" onClick={start}>{left ? 'Resume' : 'Start'}</button>}
      <button type="button" className="wb-btn ghost" onClick={() => next(false)}>Skip</button>
      <button type="button" className="wb-btn ghost" onClick={() => { setEnd(null); setLeft(null); setPhase('focus'); setCount(0); }}>Reset</button>
      {num('focus', 'Focus (min)', 120)}{num('short', 'Break', 60)}{num('long', 'Long break', 120)}{num('every', 'Long every', 12)}
      <label className="bar-arg"><input type="checkbox" className="chk" checked={auto} onChange={(e) => setAuto(e.target.checked)} /><span className="wb-label">Start the next one automatically</span></label>
    </>,
    face: <><span className="clk-phase" data-phase={phase}>{phase === 'focus' ? 'Focus' : phase === 'short' ? 'Short break' : 'Long break'}</span><time className="clk-face">{show(Math.ceil(rem / 1000))}</time></>,
    extra: <progress className="clk-bar" value={dur - rem} max={dur} />,
    status: `Session ${count + (phase === 'focus' ? 1 : 0)} · a long break after every ${len.every}` };
}

function useMetronome() {
  const [bpm, setBpm] = useState(100);
  const [beats, setBeats] = useState(4);
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const taps = useRef<number[]>([]);
  useEffect(() => {
    if (!on) { setBeat(-1); return; }
    const c = audio(); c.resume();
    let next = c.currentTime + 0.05, n = 0;
    const timers: number[] = [];
    // look-ahead scheduler: queue clicks 100 ms ahead so a busy main thread can't make them late
    const tick = () => {
      while (next < c.currentTime + 0.1) {
        const k = n % beats; beep(next, k === 0 ? 1500 : 1000, 0.03, k === 0 ? 0.6 : 0.4);
        timers.push(window.setTimeout(() => setBeat(k), Math.max(0, (next - c.currentTime) * 1000)));
        next += 60 / bpm; n++;
      }
    };
    tick(); const iv = window.setInterval(tick, 25);
    return () => { clearInterval(iv); timers.forEach(clearTimeout); };
  }, [on, bpm, beats]);
  const tap = () => {
    const t = performance.now(); taps.current = [...taps.current.filter((x) => t - x < 3000), t];
    if (taps.current.length > 1) { const d = (taps.current[taps.current.length - 1] - taps.current[0]) / (taps.current.length - 1); setBpm(Math.round(Math.min(300, Math.max(20, 60000 / d)))); }
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.closest?.('input,textarea,select,button')) return; if (e.key === ' ') { e.preventDefault(); setOn((x) => !x); } else if (e.key.toLowerCase() === 't') tap(); else if (e.key === 'ArrowUp') setBpm((b) => Math.min(300, b + 1)); else if (e.key === 'ArrowDown') setBpm((b) => Math.max(20, b - 1)); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const name = bpm < 60 ? 'Largo' : bpm < 76 ? 'Adagio' : bpm < 108 ? 'Andante' : bpm < 120 ? 'Moderato' : bpm < 168 ? 'Allegro' : bpm < 200 ? 'Presto' : 'Prestissimo';
  return { chip: on ? 'Playing' : 'Stopped', on,
    controls: <>
      <button type="button" className="wb-btn primary" onClick={() => setOn((x) => !x)}>{on ? 'Stop' : 'Start'}</button>
      <label className="bar-arg range"><span className="wb-label">Tempo</span><input type="range" min={20} max={300} value={bpm} onChange={(e) => setBpm(+e.target.value)} aria-label="Beats per minute" /><output>{bpm}</output></label>
      <label className="bar-arg"><span className="wb-label">Beats per bar</span><select className="ctl" value={beats} onChange={(e) => setBeats(+e.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 12].map((b) => <option key={b} value={b}>{b}</option>)}</select></label>
      <button type="button" className="wb-btn" onClick={tap}>Tap tempo</button>
    </>,
    face: <><time className="clk-face">{bpm} <small>BPM</small></time><span className="clk-phase">{name}</span><span className="clk-beats" aria-hidden="true">{Array.from({ length: beats }, (_, i) => <i key={i} data-on={beat === i || undefined} data-first={i === 0 || undefined} />)}</span></>,
    extra: null, status: 'Space starts and stops · T taps the tempo · ↑ ↓ change it by 1' };
}

const VIEWS: Record<Kind, () => { chip: string; on: boolean; controls: React.ReactNode; face: React.ReactNode; extra: React.ReactNode; status: string }> = { stopwatch: useStopwatch, timer: useTimer, pomodoro: usePomodoro, metronome: useMetronome };

export default function Clocks({ kind }: { kind: Kind }) {
  const v = VIEWS[kind](); // kind is fixed for a page, so the same hooks run on every render
  return (
    <>
      <ToolHeader title={TITLE[kind]} description="" />
      <Workbench layout="free" bar={<><StateChip state={v.on ? 'ready' : 'empty'} label={v.chip} />{v.controls}</>} status={v.status}>
        <div className="clk" aria-live="off">{v.face}{v.extra}</div>
      </Workbench>
    </>
  );
}
