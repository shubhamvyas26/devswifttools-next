'use client';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { stopStates, type Progress } from '@/lib/prep/progress.ts';
import { useProgress } from './useProgress';
import Avatar from './Avatar';

type PathStop = { id: string; title: string; articles: { slug: string; title: string }[] };
type Pt = { x: number; y: number };

// Last stop the avatar was shown on, per section, for this tab's lifetime.
// shortcut: a full reload forgets it, so then we only walk if the stop was finished in the last 5 minutes; persist it if that proves too loose.
const seen: Record<string, number> = {};
const RECENT = 5 * 60_000;

/** One S-curve between two stop centres, leaving and arriving vertically so it clears the labels beside each node; the walk follows the same curve. */
const seg = (a: Pt, b: Pt) => [a, { x: a.x, y: b.y }, { x: b.x, y: a.y }, b];
const bez = ([p0, p1, p2, p3]: Pt[], t: number): Pt => {
  const u = 1 - t;
  const f = (k: 'x' | 'y') => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
  return { x: f('x'), y: f('y') };
};
const finishedAt = (s: PathStop, section: string, p: Progress) => Math.max(0, ...s.articles.map((a) => p.done[`${section}/${a.slug}`] ?? 0));

/** The winding path (game on only): done and current stops link to their articles, stops ahead show their title only. */
export default function Path({ section, stops }: { section: string; stops: PathStop[] }) {
  const [p] = useProgress();
  const on = p.game === true;
  const states = stopStates(stops.map((s) => ({ id: s.id, title: s.title, articles: s.articles.map((a) => a.slug) })), section, p);
  const cur = states.indexOf('current');
  const at = cur < 0 ? stops.length - 1 : cur; // everything done: the avatar rests on the last stop
  const box = useRef<HTMLDivElement>(null);
  const [pts, setPts] = useState<Pt[]>([]);
  const [walk, setWalk] = useState<Pt | null>(null);
  const href = (slug: string) => `/interview/${section}/${slug}`;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const o = el.getBoundingClientRect();
      setPts([...el.querySelectorAll<HTMLElement>('.stop-node')].map((n) => {
        const r = n.getBoundingClientRect();
        return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 };
      }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [on, stops, at]);

  // Arriving from an article's "Back to the path" or its stop crumb: bring that stop into view once the path exists.
  useEffect(() => {
    if (on && location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: 'center' });
  }, [on]);

  const ready = pts.length === stops.length;
  useEffect(() => {
    if (!on || !ready || cur < 1) return;
    const before = seen[section];
    seen[section] = cur;
    const fresh = before !== undefined ? before < cur : finishedAt(stops[cur - 1], section, p) > Date.now() - RECENT;
    if (!fresh || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const curve = seg(pts[cur - 1], pts[cur]);
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 600);
      setWalk(t < 1 ? bez(curve, t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) : null);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); seen[section] = before as number; setWalk(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- walk once per new current stop, not on every re-measure
  }, [on, ready, cur, section]);

  if (!on || !stops.length) return null;
  const pos = walk ?? pts[at];
  const label = { done: 'Done', current: 'You are here', locked: 'Locked' };

  return (
    <section className="path-wrap" aria-labelledby="path-h">
      <div className="section-h"><h2 id="path-h">Your path</h2><small>{states.filter((s) => s === 'done').length} of {stops.length} stops done</small></div>
      <div className="path" ref={box}>
        {ready && (
          <svg className="path-road" aria-hidden="true">
            {pts.slice(1).map((b, i) => {
              const [a, c1, c2] = seg(pts[i], b);
              return <path key={i} data-on={states[i + 1] !== 'locked' || undefined} d={`M${a.x} ${a.y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`} />;
            })}
          </svg>
        )}
        <ol>
        {stops.map((s, i) => {
          const st = states[i];
          return (
            <li key={s.id} id={s.id} className="stop" data-state={st}>
              <span className="stop-node" aria-hidden="true">{st === 'done' ? '✓' : i + 1}</span>
              <div className="stop-body">
                <h3>{s.title}</h3>
                <span className="stop-state">{label[st]}</span>
                {st === 'current' && (
                  <ul className="stop-list">
                    {s.articles.map((a) => (
                      <li key={a.slug}><Link href={href(a.slug)}>{a.title}</Link>{p.done[`${section}/${a.slug}`] ? <span className="stop-tick"> ✓<span className="sr"> done</span></span> : null}</li>
                    ))}
                  </ul>
                )}
                {st === 'done' && (
                  <details className="stop-more">
                    <summary>{s.articles.length} {s.articles.length === 1 ? 'article' : 'articles'}</summary>
                    <ul className="stop-list">
                      {s.articles.map((a) => <li key={a.slug}><Link href={href(a.slug)}>{a.title}</Link></li>)}
                    </ul>
                  </details>
                )}
              </div>
            </li>
          );
        })}
        </ol>
        {pos && <div className="path-av" style={{ transform: `translate(${pos.x - 20}px, ${pos.y - 66}px)` }}><Avatar /></div>}
      </div>
    </section>
  );
}
