'use client';

/** Typing test: 30, 60 or 120 seconds over built-in passages. Every key is read from a real input, so phone keyboards work. Nothing leaves the tab. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { PASSAGES, typingStats } from '@/lib/tools/play';

const DURATIONS = [30, 60, 120];
const CHARS_PER_SEC = 10; // enough text that a fast typist does not run out

function buildText(secs: number) {
  const pool = [...PASSAGES].sort(() => Math.random() - 0.5);
  let out = '';
  for (let i = 0; out.length < secs * CHARS_PER_SEC; i++) out += (out ? ' ' : '') + pool[i % pool.length];
  return out;
}

export default function Tool() {
  const [secs, setSecs] = useState(60);
  const [target, setTarget] = useState('');
  const [typed, setTyped] = useState('');
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle');
  const [ms, setMs] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const cur = useRef<HTMLSpanElement>(null);
  const t0 = useRef(0);
  const timer = useRef(0);

  const stopTimer = () => { clearInterval(timer.current); timer.current = 0; };
  const fresh = useCallback((s: number, text?: string) => {
    stopTimer();
    setTarget(text ?? buildText(s)); setTyped(''); setPhase('idle'); setMs(0);
    if (input.current) input.current.value = '';
    if (box.current) box.current.scrollTop = 0;
  }, []);
  useEffect(() => { fresh(60); return stopTimer; }, [fresh]); // random text only after mount, so server and client markup match

  // keep the current line in view inside the passage box
  useEffect(() => {
    const b = box.current, c = cur.current;
    if (b && c) b.scrollTop = Math.max(0, c.offsetTop - b.clientHeight / 3);
  }, [typed]);

  const finish = (elapsed: number) => { stopTimer(); setMs(elapsed); setPhase('done'); input.current?.blur(); };
  const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (phase === 'done') return;
    const v = e.target.value.slice(0, target.length);
    if (v !== e.target.value) e.target.value = v;
    setTyped(v);
    if (phase === 'idle' && v) {
      setPhase('run'); t0.current = performance.now();
      timer.current = window.setInterval(() => {
        const el = performance.now() - t0.current;
        if (el >= secs * 1000) finish(secs * 1000); else setMs(el);
      }, 200);
    }
    if (v.length >= target.length) finish(Math.min(performance.now() - t0.current, secs * 1000));
  };
  const noPaste = (e: React.SyntheticEvent) => e.preventDefault();
  const beforeInput = (e: React.FormEvent<HTMLInputElement>) => {
    const t = (e.nativeEvent as InputEvent).inputType;
    if (t === 'insertFromPaste' || t === 'insertFromDrop' || t === 'insertFromYank') e.preventDefault();
  };

  const live = useMemo(() => typingStats(target, typed, Math.max(ms, 1000)), [target, typed, ms]);
  const final = useMemo(() => typingStats(target, typed, ms), [target, typed, ms]);
  const left = Math.max(0, Math.ceil(secs - ms / 1000));

  return (
    <>
      <ToolHeader title="Typing Test" description="Type a passage against the clock and see your speed and accuracy." />
      <Workbench
        layout="free"
        bar={<>
          <StateChip state={phase === 'idle' ? 'empty' : 'ready'} label={phase === 'done' ? (typed.length >= target.length ? 'Finished' : 'Time is up') : phase === 'run' ? `${left} s left` : 'Start typing to begin'} />
          <div className="seg" role="radiogroup" aria-label="Test length">
            {DURATIONS.map((d) => (
              <button key={d} type="button" role="radio" aria-checked={secs === d} onClick={() => { setSecs(d); fresh(d); }}>{d} s</button>
            ))}
          </div>
          <button type="button" className="wb-btn ghost" onClick={() => { fresh(secs); input.current?.focus(); }}>New passage</button>
          <button type="button" className="wb-btn ghost" onClick={() => { fresh(secs, target); input.current?.focus(); }}>Restart</button>
        </>}
        status="Your text stays in this tab; nothing is saved"
      >
        <div className="pl-type">
          <div className="pl-read" aria-live="off">
            <span><b>{ms < 3000 ? '–' : live.wpm}</b> WPM</span>
            <span><b>{typed ? live.accuracy : 100}%</b> accuracy</span>
            <span><b>{left}</b> s</span>
          </div>
          <div className="pl-stage" data-done={phase === 'done' || undefined} onClick={() => input.current?.focus()}>
            <div className="pl-text" ref={box} id="pl-passage">
              {target.split('').map((c, i) => {
                const st = i < typed.length ? (typed[i] === c ? 'ok' : 'bad') : i === typed.length ? 'cur' : undefined;
                return <span key={i} data-s={st} ref={st === 'cur' ? cur : undefined}>{c}</span>;
              })}
            </div>
            <input
              ref={input} className="pl-input" type="text" aria-label="Type the passage here" aria-describedby="pl-passage"
              autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} disabled={phase === 'done'}
              onChange={onInput} onPaste={noPaste} onDrop={noPaste} onBeforeInput={beforeInput}
            />
          </div>
          {phase === 'idle' && <p className="pl-hint">Click the text and start typing. The clock starts with your first key.</p>}
          {phase === 'done' && (
            <div className="pl-result" role="status">
              <p>Your result</p>
              <dl>
                <div><dt>Speed</dt><dd>{final.wpm} WPM</dd></div>
                <div><dt>Accuracy</dt><dd>{final.accuracy}%</dd></div>
                <div><dt>Mistakes</dt><dd>{final.errors}</dd></div>
                <div><dt>Characters</dt><dd>{typed.length}</dd></div>
              </dl>
              <button type="button" className="wb-btn primary" onClick={() => { fresh(secs); input.current?.focus(); }}>Try a new passage</button>
            </div>
          )}
        </div>
      </Workbench>
    </>
  );
}
