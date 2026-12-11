'use client';

/** Spin the wheel: one name per line on a canvas wheel. The winner comes from crypto.getRandomValues and the wheel stops on it, then its slice lifts out and confetti bursts. Nothing leaves the tab. */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { wheelPick } from '@/lib/tools/play';
import { confetti } from '@/components/games/confetti';

const COLORS = ['#cc7c5e', '#6f9fd6', '#80bf8d', '#d4ae58', '#a58ad6', '#62bcc6', '#d4809f'];
const SAMPLE = 'Alice\nBen\nChitra\nDev\nEmma\nFarid';
const TAU = Math.PI * 2;
const SPIN_MS = 5000;

/** uniform in [0, 1): a 32-bit integer over 2^32, so there is no modulo bias */
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const parse = (t: string) => t.split('\n').map((s) => s.trim()).filter(Boolean);

export default function Tool() {
  const [text, setText] = useState(SAMPLE);
  const [remove, setRemove] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [size, setSize] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const rot = useRef(0);
  const raf = useRef(0);
  const fx = useRef<HTMLCanvasElement>(null);
  const stopFx = useRef<() => void>(undefined);
  // the winning slice, drawn lifted out until the next spin or edit
  const win = useRef(-1);
  const names = parse(text);
  const namesRef = useRef(names);
  namesRef.current = names;

  const draw = useCallback(() => {
    const c = cv.current, s = size;
    if (!c || !s) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(s * dpr); c.height = Math.round(s * dpr);
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    const cs = getComputedStyle(c);
    const ink = cs.getPropertyValue('--ink').trim() || '#eceef1', edge = cs.getPropertyValue('--line-2').trim() || '#333';
    const n = namesRef.current, cx = s / 2, r = s / 2 - 14;
    g.clearRect(0, 0, s, s);
    if (!n.length) {
      g.beginPath(); g.arc(cx, cx, r, 0, TAU); g.strokeStyle = edge; g.lineWidth = 2; g.setLineDash([6, 6]); g.stroke(); g.setLineDash([]);
      g.fillStyle = cs.getPropertyValue('--dim').trim() || '#888'; g.font = '600 15px Manrope, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Add names to fill the wheel', cx, cx);
    } else {
      const a = TAU / n.length;
      n.forEach((name, i) => {
        const a0 = rot.current + i * a;
        g.beginPath(); g.moveTo(cx, cx); g.arc(cx, cx, r, a0, a0 + a); g.closePath();
        // the last slice never takes the first slice's colour
        g.fillStyle = COLORS[i === n.length - 1 && i % COLORS.length === 0 && i > 0 ? 6 : i % COLORS.length];
        g.fill(); g.strokeStyle = cs.getPropertyValue('--bg').trim() || '#0a0b0d'; if (n.length > 1 && a * r > 8) { g.lineWidth = 2; g.stroke(); }
        const fs = Math.min(18, (2 * r * 0.65 * Math.sin(Math.min(a, Math.PI) / 2)) * 0.6);
        if (fs < 8) return;
        g.save(); g.translate(cx, cx); g.rotate(a0 + a / 2);
        g.fillStyle = '#1a0d07'; g.font = `700 ${fs}px Manrope, system-ui, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle';
        const maxW = r * 0.82 - 10;
        let label = name;
        while (label.length > 1 && g.measureText(label).width > maxW) label = label.slice(0, -1);
        g.fillText(label === name ? label : label.trimEnd() + '…', r - 14, 0);
        g.restore();
      });
      g.beginPath(); g.arc(cx, cx, r, 0, TAU); g.strokeStyle = edge; g.lineWidth = 2; g.stroke();
      const w = win.current;
      if (w >= 0 && w < n.length && n.length > 1) {
        const a0 = rot.current + w * a;
        g.beginPath(); g.moveTo(cx, cx); g.arc(cx, cx, r + 8, a0, a0 + a); g.closePath();
        g.strokeStyle = ink; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
      }
    }
    g.beginPath(); g.arc(cx, cx, 9, 0, TAU); g.fillStyle = ink; g.fill();
    // pointer at the top, pointing in
    g.beginPath(); g.moveTo(cx - 11, 2); g.lineTo(cx + 11, 2); g.lineTo(cx, 26); g.closePath(); g.fillStyle = ink; g.fill();
  }, [size]);

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize(Math.min(460, Math.floor(el.clientWidth))));
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(raf.current); stopFx.current?.(); };
  }, []);
  useEffect(() => { draw(); }, [draw, text]);

  const spin = () => {
    const n = namesRef.current;
    if (!n.length || spinning) return;
    const i = wheelPick(n.length, rand()), a = TAU / n.length;
    // aim at a random point inside slice i (not just its centre) so the stop looks natural but is always inside it
    const inside = (0.1 + 0.8 * rand()) * a;
    const norm = (x: number) => ((x % TAU) + TAU) % TAU;
    const delta = norm(-Math.PI / 2 - (i * a + inside) - rot.current);
    const from = rot.current, to = from + (5 + Math.floor(rand() * 3)) * TAU + delta;
    setWinner(''); setSpinning(true); win.current = -1; stopFx.current?.();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const done = () => {
      rot.current = to;
      // a removed winner leaves the wheel, so there is no slice to lift
      if (!remove) win.current = i;
      draw(); setSpinning(false);
      if (!calm && fx.current) stopFx.current = confetti(fx.current, COLORS);
      setWinner(n[i]); setHistory((h) => [n[i], ...h].slice(0, 8));
      if (remove) { const k = parse(text); k.splice(i, 1); setText(k.join('\n')); }
    };
    if (calm) { done(); return; }
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / SPIN_MS);
      rot.current = from + (to - from) * (1 - Math.pow(1 - p, 4)); // ease-out quartic
      draw();
      if (p < 1) raf.current = requestAnimationFrame(step); else done();
    };
    raf.current = requestAnimationFrame(step);
  };

  const label = names.length ? `Wheel with ${names.length} name${names.length === 1 ? '' : 's'}: ${names.slice(0, 12).join(', ')}${names.length > 12 ? ', and more' : ''}` : 'Empty wheel';
  return (
    <>
      <Workbench
        autoHeight
        bar={<>
          <StateChip state={names.length ? 'ready' : 'empty'} label={names.length ? `${names.length} name${names.length === 1 ? '' : 's'} on the wheel` : 'Add names to start'} />
          <button type="button" className="wb-btn primary" onClick={spin} disabled={!names.length || spinning}>{spinning ? 'Spinning…' : 'Spin'}</button>
          <label className="pl-check"><input type="checkbox" className="chk" checked={remove} onChange={(e) => setRemove(e.target.checked)} /> Remove winner</label>
        </>}
        status="The pick uses your browser's secure random numbers"
      >
        <div className="pane">
          <div className="pane-head"><b>Names, one per line</b><span className="meta">{names.length}</span></div>
          <div className="pane-body">
            <textarea value={text} onChange={(e) => { win.current = -1; setText(e.target.value); }} placeholder={'Alice\nBen\nChitra'} spellCheck={false} aria-label="Names, one per line" disabled={spinning} />
          </div>
        </div>
        <div className="pane">
          <div className="pane-head"><b>Wheel</b></div>
          <div className="pane-body pl-wheelbody">
            <div className="pl-wheel" ref={wrap}>
              <canvas ref={cv} role="img" aria-label={label} style={{ width: size, height: size }} />
              <canvas ref={fx} className="pl-fx" aria-hidden="true" />
            </div>
            <p className="pl-win" role="status" aria-live="polite">{winner ? <>Winner: <b key={history.length}>{winner}</b></> : spinning ? 'Spinning…' : names.length ? 'Press Spin' : ''}</p>
            {history.length > 0 && <ol className="pl-hist" aria-label="Recent winners">{history.map((h, i) => <li key={i}>{h}</li>)}</ol>}
          </div>
        </div>
      </Workbench>
    </>
  );
}
