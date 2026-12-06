'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useProgress } from './useProgress';

/** Hints behind their own buttons, and the switch that hides solutions. */
export default function TryFirst({ hints }: { hints: string[] }) {
  const [p, write] = useProgress();
  const [shown, setShown] = useState<Record<number, boolean>>({});
  const [focusK, setFocusK] = useState<number | null>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (focusK !== null) hintRef.current?.focus(); }, [focusK]);
  return (
    <section className="prep-try" aria-label="Try it yourself first">
      <h2>Try it yourself first</h2>
      <label className="pt-switch">
        <input type="checkbox" role="switch" checked={p.hideSolutions} onChange={(e) => write((s) => ({ ...s, hideSolutions: e.target.checked }))} />
        Hide solutions until I reveal them
      </label>
      {hints.map((h, k) => (
        <div key={k} className="pt-hint">
          {shown[k] ? <p ref={k === focusK ? hintRef : undefined} tabIndex={-1}><b>Hint {k + 1}.</b> {h}</p>
            : <button type="button" className="wb-btn" onClick={() => { setShown({ ...shown, [k]: true }); setFocusK(k); }}>Show hint {k + 1}</button>}
        </div>
      ))}
    </section>
  );
}

/** Wraps a trace or solution block: behind a Reveal button while hide-solutions is on. Revealed state is per block and not remembered. */
export function Gate({ label, children }: { label: string; children: ReactNode }) {
  const [p] = useProgress();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  // The server HTML holds the block; keep it invisible (same size) until the saved setting has been read.
  if (!ready) return <div style={{ visibility: 'hidden' }} aria-hidden>{children}</div>;
  if (!p.hideSolutions || open) return <>{children}</>;
  return <button type="button" className="wb-btn pt-reveal" aria-label={`Reveal the ${label}`} onClick={() => setOpen(true)}>Reveal</button>;
}
