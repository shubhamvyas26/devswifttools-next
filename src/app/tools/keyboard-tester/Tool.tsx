'use client';

/** Keyboard inspector: every key event's key, code and modifiers, plus a keyboard map that marks each key once it has worked. */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { CopyButton } from '@/components/formatters/EditorLayout';

// [code, label, width in key units]
type K = [string, string, number?];
const ROWS: K[][] = [
  [['Escape', 'Esc', 1.5], ['F1', 'F1'], ['F2', 'F2'], ['F3', 'F3'], ['F4', 'F4'], ['F5', 'F5'], ['F6', 'F6'], ['F7', 'F7'], ['F8', 'F8'], ['F9', 'F9'], ['F10', 'F10'], ['F11', 'F11'], ['F12', 'F12']],
  [['Backquote', '`'], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫', 2]],
  [['Tab', 'Tab', 1.5], ...'QWERTYUIOP'.split('').map((c): K => [`Key${c}`, c]), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5]],
  [['CapsLock', 'Caps', 1.8], ...'ASDFGHJKL'.split('').map((c): K => [`Key${c}`, c]), ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2.2]],
  [['ShiftLeft', 'Shift', 2.3], ...'ZXCVBNM'.split('').map((c): K => [`Key${c}`, c]), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 2.7]],
  [['ControlLeft', 'Ctrl', 1.4], ['MetaLeft', 'Meta', 1.4], ['AltLeft', 'Alt', 1.4], ['Space', 'Space', 6.2], ['AltRight', 'Alt', 1.4], ['MetaRight', 'Meta', 1.4], ['ArrowLeft', '←'], ['ArrowUp', '↑'], ['ArrowDown', '↓'], ['ArrowRight', '→']],
];
const LOCATION = ['standard', 'left', 'right', 'numpad'];

interface Ev { type: string; key: string; code: string; keyCode: number; location: number; repeat: boolean; mods: string; t: number }

export default function Tool() {
  const [last, setLast] = useState<Ev | null>(null);
  const [log, setLog] = useState<Ev[]>([]);
  const [down, setDown] = useState<Set<string>>(new Set());
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [capture, setCapture] = useState(true);
  const t0 = useRef(0);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // let people still type in form fields and use the page's own shortcuts
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')) return;
      if (capture && !(e.metaKey && ['KeyR', 'KeyW', 'KeyT', 'KeyQ', 'KeyL'].includes(e.code))) e.preventDefault();
      const ev: Ev = {
        type: e.type, key: e.key, code: e.code, keyCode: e.keyCode, location: e.location, repeat: e.repeat,
        mods: [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', e.getModifierState?.('CapsLock') && 'CapsLock'].filter(Boolean).join(' + '),
        t: Math.round(e.timeStamp - (t0.current ||= e.timeStamp)),
      };
      if (e.type === 'keydown') { setLast(ev); setSeen((s) => new Set(s).add(e.code)); setDown((s) => new Set(s).add(e.code)); }
      else setDown((s) => { const n = new Set(s); n.delete(e.code); return n; });
      setLog((l) => [ev, ...l].slice(0, 200));
    };
    const clear = () => setDown(new Set());
    addEventListener('keydown', on); addEventListener('keyup', on); addEventListener('blur', clear);
    return () => { removeEventListener('keydown', on); removeEventListener('keyup', on); removeEventListener('blur', clear); };
  }, [capture]);

  const total = ROWS.flat().length, ok = ROWS.flat().filter(([c]) => seen.has(c)).length;
  const logText = log.map((e) => `${String(e.t).padStart(7)}ms  ${e.type.padEnd(7)} ${JSON.stringify(e.key).padEnd(14)} ${e.code.padEnd(14)} ${String(e.keyCode).padEnd(4)}${e.repeat ? ' repeat' : ''}${e.mods ? `  [${e.mods}]` : ''}`).join('\n');

  return (
    <>
      <ToolHeader title="Keyboard Tester" description="Press any key: see key, code and modifiers, and check every key on your keyboard works." />
      <Workbench
        layout="free"
        bar={<>
          <StateChip state={last ? 'ready' : 'empty'} label={last ? `${ok} of ${total} keys tested` : 'Press any key'} />
          <label className="bar-arg"><input type="checkbox" className="chk" checked={capture} onChange={(e) => setCapture(e.target.checked)} /> <span className="wb-label">Block browser shortcuts</span></label>
          <button type="button" className="wb-btn ghost" onClick={() => { setSeen(new Set()); setLog([]); setLast(null); t0.current = 0; }}>Reset</button>
        </>}
      >
        <div className="kb-wrap">
          <dl className="kb-now" aria-live="polite">
            {([['event.key', last ? JSON.stringify(last.key) : '–'], ['event.code', last?.code || '–'], ['keyCode', last ? String(last.keyCode) : '–'], ['location', last ? LOCATION[last.location] ?? String(last.location) : '–'], ['modifiers', last?.mods || 'none'], ['repeat', last ? String(last.repeat) : '–']] as const).map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <div className="kb" role="img" aria-label={`Keyboard map: ${ok} of ${total} keys have been pressed`}>
            {ROWS.map((row, i) => (
              <div className="kb-row" key={i}>
                {row.map(([code, label, w = 1]) => (
                  <span key={code} className={`kb-key${down.has(code) ? ' down' : seen.has(code) ? ' seen' : ''}`} style={{ flexGrow: w }} title={code}>{label}</span>
                ))}
              </div>
            ))}
          </div>
          <div className="pane kb-log">
            <div className="pane-head"><b>Event log</b><span className="meta"><CopyButton text={logText} /></span></div>
            <div className="pane-body">{log.length ? <pre>{logText}</pre> : <div className="pane-empty">keydown and keyup events appear here, newest first.</div>}</div>
          </div>
        </div>
      </Workbench>
    </>
  );
}
