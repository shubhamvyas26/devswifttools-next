'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useProgress } from './useProgress';

type Item = { slug: string; href: string; title: string; description: string; difficulty?: 'Easy' | 'Medium' | 'Hard' };
type Group = { id: string; title: string; articles: Item[] };
const LEVELS = ['Easy', 'Medium', 'Hard'] as const;

/** Every article of a section, grouped by stop, always linked. DSA adds difficulty chips. */
export default function SectionCatalogue({ section, stops, filter }: { section: string; stops: Group[]; filter?: boolean }) {
  const [p] = useProgress();
  const [level, setLevel] = useState<string | null>(null);
  const shown = stops.map((s) => ({ ...s, articles: s.articles.filter((a) => !level || a.difficulty === level) })).filter((s) => s.articles.length);
  const total = stops.reduce((n, s) => n + s.articles.length, 0);

  return (
    <section aria-labelledby="cat-h">
      <div className="section-h"><h2 id="cat-h">All articles</h2><small>{total} {total === 1 ? 'article' : 'articles'}</small></div>
      {filter && (
        <div className="wb-group" role="group" aria-label="Filter by difficulty" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="chip" aria-pressed={level === null} onClick={() => setLevel(null)}>All</button>
          {LEVELS.map((l) => <button key={l} type="button" className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>)}
        </div>
      )}
      {!shown.length && <div className="box empty" style={{ marginTop: 28 }}>No {level} problems here yet.</div>}
      {shown.map((s) => (
        // With the game on the path owns the stop's anchor, so ids stay unique.
        <div key={s.id} id={p.game === true ? undefined : s.id} className="hub-cat">
          <h3>{s.title} <small>{s.articles.length}</small></h3>
          <ul className="list cols">
            {s.articles.map((a) => (
              <li key={a.slug}>
                <Link href={a.href}>
                  <h3>{a.title}{p.done[`${section}/${a.slug}`] ? <span className="cat-tick"> ✓<span className="sr"> done</span></span> : null}</h3>
                  <p className="clamp2">{a.description}</p>
                  {a.difficulty && <span className="meta-line prep-d" data-d={a.difficulty}>{a.difficulty}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
