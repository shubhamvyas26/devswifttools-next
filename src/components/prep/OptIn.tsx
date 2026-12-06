'use client';
import { EMPTY } from '@/lib/prep/progress.ts';
import { useProgress } from './useProgress';

/** First-visit question on the hub. Hidden until progress is read (p is still EMPTY), so returning readers never see it flash. */
export default function OptIn() {
  const [p, write] = useProgress();
  if (p === EMPTY || p.game !== null) return null;
  const pick = (game: boolean) => write((s) => ({ ...s, game }));
  return (
    <div className="prep-optin" role="region" aria-label="Guided path">
      <p>Preparing for interviews? Turn on the guided path and we&apos;ll take you chapter by chapter. Your progress stays in this browser.</p>
      <div className="cta">
        <button type="button" className="btn btn-primary" onClick={() => pick(true)}>Yes, guide me</button>
        <button type="button" className="btn btn-quiet" onClick={() => pick(false)}>No, I&apos;ll browse</button>
      </div>
    </div>
  );
}
