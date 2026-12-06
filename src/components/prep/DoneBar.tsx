'use client';
import Link from 'next/link';
import type { Kind } from '@/lib/prep/types.ts';
import { canMarkDone } from '@/lib/prep/progress.ts';
import { useProgress } from './useProgress';

/** Finishing an article: solved toggle for problems, then Mark as done, then the way on. */
export default function DoneBar({ kind, pkey, next, back, sectionTitle }: { kind: Kind; pkey: string; next?: { title: string; href: string }; back: string; sectionTitle: string }) {
  const [p, write] = useProgress();
  const done = !!p.done[pkey];
  const ok = canMarkDone(kind, pkey, p);
  const reason = !p.quiz[pkey] ? 'Answer the check first' : 'Confirm you solved it first';
  const solve = () => write((s) => {
    const solved = { ...s.solved };
    if (solved[pkey]) delete solved[pkey]; else solved[pkey] = Date.now();
    return { ...s, solved };
  });
  const finish = () => write((s) => ({ ...s, done: { ...s.done, [pkey]: Date.now() } }));

  return (
    <div className="prep-done">
      {kind === 'problem' && !done && (
        <button type="button" className="wb-btn" aria-pressed={!!p.solved[pkey]} onClick={solve}>
          {p.solved[pkey] ? 'I solved it ✓' : 'I solved it'}
        </button>
      )}
      {done ? (
        <>
          <span className="pd-ok" role="status">Done ✓</span>
          {next ? <Link className="wb-btn" href={next.href}>Next: {next.title} →</Link>
            : <Link className="wb-btn" href={back}>{p.game ? 'Back to the path' : `All ${sectionTitle} articles`}</Link>}
        </>
      ) : (
        <>
          <button type="button" className="wb-btn" disabled={!ok} onClick={finish}>Mark as done</button>
          {!ok && <span className="pd-why" role="status">{reason}</span>}
        </>
      )}
    </div>
  );
}
