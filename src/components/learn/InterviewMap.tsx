'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRead } from '@/components/blog/useRead';
import { byteSpot, LANG_KEY, type MapStop } from '@/lib/learn/byte';
import { cell, colsFor, road, type Pt } from '@/lib/topic-map';
import type { Stop } from '@/lib/learn/types';
import Byte from './Byte';

export type MapSubject = { id: string; title: string; href: string; lessons: string[] };

/** The interview path: numbered stops on a road, with Byte standing on the next one to do. */
export default function InterviewMap({ stops, subjects }: { stops: Stop[]; subjects: Record<string, MapSubject> }) {
  const read = useRead();
  const [lang, setLang] = useState<string | null>(null);
  useEffect(() => setLang(localStorage.getItem(LANG_KEY)), []);
  const pick = (id: string) => { localStorage.setItem(LANG_KEY, id); setLang(id); };

  const box = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(4);
  const [pts, setPts] = useState<Pt[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  const map: (MapStop & { subs: MapSubject[]; choose: MapSubject[] })[] = useMemo(() => stops.map((s) => {
    const all = s.subjects.map((id) => subjects[id]).filter(Boolean);
    const choose = all.length > 1 ? all : [];
    const subs = choose.length ? all.filter((x) => x.id === lang) : all;
    const lessons = subs.flatMap((x) => x.lessons);
    // No published lessons yet: opening the subject page completes the stop.
    const hrefs = lessons.length ? lessons : subs.map((x) => x.href);
    return { ...s, subs, choose, status: lessons.length ? 'lessons' : 'reading-list', total: hrefs.length, read: hrefs.filter((h) => read[h]).length };
  }), [stops, subjects, lang, read]);
  const spot = byteSpot(map, lang);
  const done = map.length > 0 && spot.line.startsWith('Path done');

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      setCols(colsFor(el.clientWidth));
      const o = el.getBoundingClientRect();
      setPts([...el.querySelectorAll<HTMLElement>('.lp-node')].map((n) => {
        const r = n.getBoundingClientRect();
        return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 };
      }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [map.length, cols]);

  if (!map.length) return null;
  return (
    <section className="lp-wrap" aria-labelledby="map-h">
      <div className="section-h"><h2 id="map-h">Your path</h2><small>{map.length} stops, in the order to learn them</small></div>
      <div className="lp" ref={box} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, '--n': map.length } as React.CSSProperties} onMouseLeave={() => setOpen(null)}>
        {pts.length === map.length && (
          <svg className="lp-road" aria-hidden="true">
            {/* The road draws itself: a solid stroke along the same path, revealed by its dash offset, masks the dashed road. */}
            <mask id="lp-reveal" maskUnits="userSpaceOnUse" x="-10%" y="-10%" width="120%" height="120%">
              <path className="lp-reveal" d={road(pts, cols)} pathLength={1} />
            </mask>
            <path d={road(pts, cols)} mask="url(#lp-reveal)" />
          </svg>
        )}
        {map.map((s, i) => {
          const { row, col } = cell(i, cols);
          const isOpen = open === s.id;
          const finished = s.total > 0 && s.read >= s.total;
          const head = (
            <>
              <span className="lp-node" aria-hidden="true">{finished ? '✓' : i + 1}</span>
              <span className="lp-title">{s.title}</span>
              <span className="lp-meta">
                {s.choose.length && !lang ? 'Choose one' : s.status === 'lessons' ? `${s.read} of ${s.total} read` : finished ? 'Visited' : 'Reading list'}
              </span>
            </>
          );
          return (
            <div
              key={s.id}
              className="lp-stop"
              data-open={isOpen || undefined}
              data-kind={s.status}
              data-done={finished || undefined}
              data-side={cols > 1 && col >= cols / 2 ? 'left' : 'right'}
              style={{ gridRow: row + 1, gridColumn: col + 1, '--i': i } as React.CSSProperties}
              onMouseEnter={() => setOpen(s.id)}
              onFocus={() => setOpen(s.id)}
              onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(null); }}
              onKeyDown={(e) => { if (e.key === 'Escape') setOpen(null); }}
            >
              {spot.index === i && <Byte line={spot.line} done={done} />}
              {s.subs.length === 1 ? (
                <a className="lp-head" href={s.subs[0].href} target="_blank" rel="noopener">
                  {head}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <button type="button" className="lp-head" aria-expanded={isOpen} aria-controls={`lp-${s.id}`} onClick={() => setOpen(isOpen ? null : s.id)}>
                  {head}
                </button>
              )}
              {s.choose.length > 0 && (
                <div className="lp-pop" id={`lp-${s.id}`} hidden={!isOpen}>
                  <div className="lp-lang" role="group" aria-label="Your language">
                    {s.choose.map((x) => (
                      <button key={x.id} type="button" className="chip" aria-pressed={lang === x.id} onClick={() => pick(x.id)}>{x.title}</button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
