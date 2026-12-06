'use client';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { label, type TopicStop } from '@/lib/blog-labels';
import type { BlogStructure } from '@/lib/blog-utils';
import { readCount } from '@/lib/blog-nav';
import { cell, colsFor, road, type Pt } from '@/lib/topic-map';

export default function TopicMap({ stops, blogs, read }: { stops: TopicStop[]; blogs: BlogStructure; read: Record<string, number> }) {
  const box = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(4);
  const [pts, setPts] = useState<Pt[]>([]);
  const [open, setOpen] = useState<string | null>(null);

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
  }, [stops, cols]);

  if (!stops.length) return null;
  return (
    <section className="lp-wrap" aria-labelledby="map-h">
      <div className="section-h"><h2 id="map-h">Learning path</h2><small>{stops.length} topics, in the order to learn them</small></div>
      <div className="lp" ref={box} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} onMouseLeave={() => setOpen(null)}>
        {pts.length === stops.length && (
          <svg className="lp-road" aria-hidden="true"><path d={road(pts, cols)} /></svg>
        )}
        {stops.map((s, i) => {
          const { row, col } = cell(i, cols);
          const n = readCount(blogs[s.id], s.id, read);
          const isOpen = open === s.id;
          return (
            <div
              key={s.id}
              className="lp-stop"
              data-open={isOpen || undefined}
              data-side={cols > 1 && col >= cols / 2 ? 'left' : 'right'}
              style={{ gridRow: row + 1, gridColumn: col + 1 }}
              onMouseEnter={() => setOpen(s.id)}
              onFocus={() => setOpen(s.id)}
              onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(null); }}
              onKeyDown={(e) => { if (e.key === 'Escape') setOpen(null); }}
            >
              <button type="button" className="lp-head" aria-expanded={isOpen} aria-controls={`lp-${s.id}`} onClick={() => setOpen(isOpen ? null : s.id)}>
                <span className="lp-node" aria-hidden="true">{i + 1}</span>
                <span className="lp-title">{s.title}</span>
                <span className="lp-meta">{s.count} {s.count === 1 ? 'article' : 'articles'}{n ? ` · ${n} read` : ''}</span>
              </button>
              <div className="lp-pop" id={`lp-${s.id}`} hidden={!isOpen}>
                {s.categories.map((c) => (
                  <div key={c.id}>
                    <h4>{label(c.id)}</h4>
                    <ul>
                      {blogs[s.id][c.id].map((p) => {
                        const href = `/blogs/${s.id}/${c.id}/${p.slug}`;
                        return <li key={p.slug}><Link href={href}>{p.title}</Link>{read[href] ? <span className="lp-tick"> ✓<span className="sr"> read</span></span> : null}</li>;
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
