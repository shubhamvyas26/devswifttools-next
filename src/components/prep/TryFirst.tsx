'use client';
import { useState, type ReactNode } from 'react';
import { useProgress } from './useProgress';

/** Hints behind their own buttons, and the switch that hides solutions. */
export default function TryFirst({ hints }: { hints: string[] }) {
  const [p, write] = useProgress();
  const [shown, setShown] = useState<Record<number, boolean>>({});
  return (
    <section className="prep-try" aria-label="Try it yourself first">
      <h2>Try it yourself first</h2>
      <label className="pt-switch">
        <input type="checkbox" role="switch" checked={p.hideSolutions} onChange={(e) => write((s) => ({ ...s, hideSolutions: e.target.checked }))} />
        Hide solutions until I reveal them
      </label>
      {hints.map((h, k) => (
        <div key={k} className="pt-hint">
          {shown[k] ? <p><b>Hint {k + 1}.</b> {h}</p>
            : <button type="button" className="wb-btn" onClick={() => setShown({ ...shown, [k]: true })}>Show hint {k + 1}</button>}
        </div>
      ))}
    </section>
  );
}

/** Wraps a trace or solution block: behind a Reveal button while hide-solutions is on. Revealed state is per block and not remembered. */
export function Gate({ children }: { children: ReactNode }) {
  const [p] = useProgress();
  const [open, setOpen] = useState(false);
  if (!p.hideSolutions || open) return <>{children}</>;
  return <button type="button" className="wb-btn pt-reveal" onClick={() => setOpen(true)}>Reveal</button>;
}
