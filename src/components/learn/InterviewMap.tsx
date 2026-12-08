'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRead } from '@/components/blog/useRead';
import Link from '@/components/common/Link';
import { byteSpot, finished as isFinished, LANG_KEY, type MapStop } from '@/lib/learn/byte';
import { setRead, stopKey } from '@/lib/learn/read';
import { cell, colsFor, road, type Pt } from '@/lib/topic-map';
import type { Stop } from '@/lib/learn/types';
import Byte from './Byte';

export type MapSubject = { id: string; title: string; href: string; lessons: string[] };
export type LessonRef = { title: string; subject: string };

/** The interview path: numbered stops on a road, with Byte standing on the next one to do. */
export default function InterviewMap({ stops, subjects, lessons = {} }: { stops: Stop[]; subjects: Record<string, MapSubject>; lessons?: Record<string, LessonRef> }) {
  const read = useRead();
  const [lang, setLang] = useState<string | null>(null);
  useEffect(() => setLang(localStorage.getItem(LANG_KEY)), []);
  const pick = (id: string) => { localStorage.setItem(LANG_KEY, id); setLang(id); };

  const box = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(4);
  const [pts, setPts] = useState<Pt[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  const map: (MapStop & { subs: MapSubject[]; choose: MapSubject[]; next?: string })[] = useMemo(() => stops.map((s) => {
    const all = s.subjects.map((id) => subjects[id]).filter(Boolean);
    const choose = all.length > 1 ? all : [];
    const subs = choose.length ? all.filter((x) => x.id === lang) : all;
    const lessons = subs.flatMap((x) => x.lessons);
    // No published lessons yet: opening the subject page completes the stop.
    const hrefs = lessons.length ? lessons : subs.map((x) => x.href);
    const next = lessons.find((h) => !read[h]);
    return { ...s, subs, choose, next, status: lessons.length ? 'lessons' : 'reading-list', total: hrefs.length, read: hrefs.filter((h) => read[h]).length, done: !!read[stopKey(s.id)] };
  }), [stops, subjects, lang, read]);
  const spot = byteSpot(map, lang);
  const done = map.length > 0 && spot.line.startsWith('Path done');
  const [view, setView] = useState<number | null>(null);
  // After the opening sequence, Byte moving to a new stop should land at once, not wait out the entrance delay.
  const [settled, setSettled] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSettled(true), 2000); return () => clearTimeout(t); }, []);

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
      <div className="lp" ref={box} data-settled={settled || undefined} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, '--n': map.length } as React.CSSProperties} onMouseLeave={() => setOpen(null)}>
        {pts.length === map.length && (
          <svg className="lp-road" aria-hidden="true">
            {/* The road draws itself: a solid stroke along the same path, revealed by its dash offset, masks the dashed road. */}
            <mask id="lp-reveal" maskUnits="userSpaceOnUse" x="-10%" y="-10%" width="120%" height="120%">
              <path className="lp-reveal" d={road(pts, cols)} pathLength={1} />
            </mask>
            <path d={road(pts, cols)} mask="url(#lp-reveal)" />
            {/* The stretch already walked: solid, from the start to Byte's stop (or the whole road when done). */}
            {(done || spot.index > 0) && <path className="lp-road-done" d={road(pts.slice(0, done ? pts.length : spot.index + 1), cols)} mask="url(#lp-reveal)" />}
          </svg>
        )}
        {map.map((s, i) => {
          const { row, col } = cell(i, cols);
          const isOpen = open === s.id;
          const finished = isFinished(s);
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
      <StopPanel map={map} at={Math.min(view ?? spot.index, map.length - 1)} current={spot.index} lang={lang} lessons={lessons}
        go={setView} pick={pick} toggleDone={(id, on) => { setRead(stopKey(id), on); setView(null); }} />
      <Progress map={map} lessons={lessons} read={read} />
    </section>
  );
}

type Shown = MapStop & { subs: MapSubject[]; choose: MapSubject[]; next?: string };

/** One stop at a time: previous, current and next, with what to open and a way to mark it done. */
function StopPanel({ map, at, current, lang, lessons, go, pick, toggleDone }: {
  map: Shown[]; at: number; current: number; lang: string | null; lessons: Record<string, LessonRef>;
  go: (i: number | null) => void; pick: (id: string) => void; toggleDone: (id: string, on: boolean) => void;
}) {
  const s = map[at];
  const prev = map[at - 1];
  const next = map[at + 1];
  const where = at === current ? 'Current stop' : at < current ? 'Earlier stop' : 'Coming up';
  const progress = s.choose.length && !lang ? 'Choose your language' : s.status === 'lessons' ? `${s.read} of ${s.total} lessons read` : isFinished(s) ? 'Visited' : 'Reading list';
  return (
    <div className="lp-panel" aria-labelledby="lp-panel-h">
      <div className="lp-panel-nav">
        <button type="button" className="lp-step" disabled={!prev} onClick={() => go(at - 1)}>
          <small>Previous</small>{prev ? prev.title : 'Start of the path'}
        </button>
        <p><b>{where}</b> · {at + 1} of {map.length}</p>
        <button type="button" className="lp-step lp-step-next" disabled={!next} onClick={() => go(at + 1)}>
          <small>Next</small>{next ? next.title : 'End of the path'}
        </button>
      </div>
      <div className="lp-panel-body">
        <div>
          <h3 id="lp-panel-h">{s.title}{s.done && <span className="lp-done-tag">Marked done</span>}</h3>
          <p className="lp-panel-meta">{progress}</p>
          {s.choose.length > 0 && (
            <div className="lp-lang" role="group" aria-label="Your language">
              {s.choose.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={lang === x.id} onClick={() => pick(x.id)}>{x.title}</button>)}
            </div>
          )}
        </div>
        <div className="lp-panel-actions">
          {s.next && lessons[s.next] ? (
            <Link className="btn btn-primary" href={s.next}>{s.read ? 'Continue' : 'Start'}: {lessons[s.next].title}</Link>
          ) : s.subs[0] ? (
            <Link className="btn btn-primary" href={s.subs[0].href}>Open {s.subs[0].title}</Link>
          ) : null}
          <button type="button" className="btn btn-quiet" onClick={() => toggleDone(s.id, !s.done)}>{s.done ? 'Undo done' : 'Mark as done'}</button>
          {at !== current && <button type="button" className="btn btn-quiet" onClick={() => go(null)}>Back to current</button>}
        </div>
      </div>
    </div>
  );
}

const ago = (t: number) => {
  const d = Math.floor((Date.now() - t) / 86_400_000);
  return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;
};

/** What the reader has started and what they read last, from this browser's read state. */
function Progress({ map, lessons, read }: { map: Shown[]; lessons: Record<string, LessonRef>; read: Record<string, number> }) {
  const going = [...new Set(map.flatMap((s) => s.done ? [] : s.subs))]
    .map((x) => ({ x, n: x.lessons.filter((h) => read[h]).length, next: x.lessons.find((h) => !read[h]) }))
    .filter(({ x, n }) => n > 0 && n < x.lessons.length);
  const recent = Object.entries(read).filter(([h]) => lessons[h]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (!going.length && !recent.length) return null;
  return (
    <div className="lp-progress">
      {going.length > 0 && (
        <section aria-labelledby="going-h">
          <h3 id="going-h">In progress</h3>
          <ul>
            {going.map(({ x, n, next }) => (
              <li key={x.id}>
                <Link href={x.href}>{x.title}</Link>
                <span className="lp-bar" aria-hidden="true"><i style={{ width: `${(n / x.lessons.length) * 100}%` }} /></span>
                <small>{n} of {x.lessons.length} read</small>
                {next && lessons[next] && <Link className="lp-next" href={next}>Continue: {lessons[next].title}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {recent.length > 0 && (
        <section aria-labelledby="recent-h">
          <h3 id="recent-h">Recently read</h3>
          <ul>
            {recent.map(([h, t]) => (
              <li key={h}>
                <Link href={h}>{lessons[h].title}</Link>
                <small>{lessons[h].subject} · {ago(t)}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
