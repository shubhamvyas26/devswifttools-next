'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { py } from '@/lib/prep/narrate.ts';
import type { Step, ViewSpec } from '@/lib/prep/types.ts';
import DataView from './DataView';

const SPEEDS = [0.5, 1, 2];
const MS = 900; // one step at 1×

/** Plays back a recorded Python trace: lit line, variables, data drawings, and the step's sentence. Never autoplays. */
export default function StepPlayer({ code, steps, say, view }: { code: string; steps: Step[]; say: string[]; view: ViewSpec[] }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const n = steps.length;
  const last = n - 1;

  useEffect(() => {
    if (!playing) return;
    if (i >= last) return void setPlaying(false);
    const t = setTimeout(() => setI(i + 1), MS / speed);
    return () => clearTimeout(t);
  }, [playing, i, speed, last]);

  if (n === 0) return null;
  const st = steps[i];
  const go = (k: number) => { setPlaying(false); setI(Math.max(0, Math.min(last, k))); };
  const toggle = () => {
    if (playing) return setPlaying(false);
    if (i >= last) setI(0);
    setPlaying(true);
  };
  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    const tag = t.tagName;
    if (tag === 'INPUT' || t.getAttribute('role') === 'radio' || (e.key === ' ' && tag === 'BUTTON')) return; // the control handles it natively
    if (e.key === 'ArrowLeft') go(i - 1);
    else if (e.key === 'ArrowRight') go(i + 1);
    else if (e.key === ' ') toggle();
    else return;
    e.preventDefault();
  };

  return (
    <div className="sp" role="group" tabIndex={0} aria-label="Step player. Left and right arrows step, space plays or pauses." onKeyDown={onKey}>
      <div className="sp-top">
        <pre className="sp-code">
          {code.split('\n').map((text, k) => (
            <span key={k} className="sp-line" data-on={k + 1 === st.line ? '' : undefined}>
              <span className="sp-ln" aria-hidden="true">{k + 1}</span>{text || ' '}
            </span>
          ))}
        </pre>
        <div className="sp-state">
          <dl className="sp-vars">
            {Object.entries(st.vars).map(([name, v]) => (
              <div key={name} data-ch={st.changed.includes(name) ? '' : undefined}>
                <dt>{name}</dt><dd>= {py(v)}</dd>
                {st.changed.includes(name) && <span className="sp-tag">changed</span>}
              </div>
            ))}
            {st.ret !== undefined && (
              <div data-ch=""><dt>return</dt><dd>{py(st.ret)}</dd></div>
            )}
          </dl>
          {view.map((spec, k) => <DataView key={k} spec={spec} vars={st.vars} />)}
        </div>
      </div>
      <p className="sp-say" aria-live="polite">
        <small>Step {i + 1} · line {st.line}</small>
        {say[i]}
      </p>
      <div className="sp-ctl">
        <button type="button" className="wb-btn" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step">◀</button>
        <button type="button" className="wb-btn sp-play" onClick={toggle} aria-pressed={playing}>{playing ? 'Pause' : 'Play'}</button>
        <button type="button" className="wb-btn" onClick={() => go(i + 1)} disabled={i === last} aria-label="Next step">▶</button>
        <input type="range" min={1} max={n} value={i + 1} onChange={(e) => go(Number(e.target.value) - 1)} aria-label="Step" aria-valuetext={`Step ${i + 1} of ${n}`} />
        <span className="sp-count">step {i + 1} / {n}</span>
        <span className="seg" role="radiogroup" aria-label="Speed">
          {SPEEDS.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={speed === s} onClick={() => setSpeed(s)}>{s}×</button>
          ))}
        </span>
      </div>
    </div>
  );
}
