'use client';
import Link from 'next/link';
import type { Stop } from '@/lib/prep/types.ts';
import { stopStates } from '@/lib/prep/progress.ts';
import { useProgress } from './useProgress';

type Row = { id: string; title: string; blurb: string; stops: Stop[]; count: number };

/** One row per section: progress dots and Continue with the game on, the article count otherwise. */
export default function HubSections({ sections }: { sections: Row[] }) {
  const [p] = useProgress();
  return (
    <ul className="list hub-rows">
      {sections.map((s) => {
        const states = stopStates(s.stops, s.id, p);
        const done = states.filter((x) => x === 'done').length;
        return (
          <li key={s.id}>
            <Link href={`/interview/${s.id}`}>
              <h3>{s.title}</h3>
              <p>{s.blurb}</p>
              {p.game === true ? (
                <span className="meta-line hub-prog">
                  <span className="dots" aria-hidden="true">{states.map((x, i) => <i key={i} data-state={x} />)}</span>
                  <span className="sr">{done} of {s.stops.length} stops done.</span>
                  <b>Continue →</b>
                </span>
              ) : (
                <span className="meta-line">{s.count} {s.count === 1 ? 'article' : 'articles'}</span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
