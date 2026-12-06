'use client';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import type { TopicStop } from '@/lib/blog-labels';
import type { BlogStructure } from '@/lib/blog-utils';
import { readCount } from '@/lib/blog-nav';

type Pt = { x: number; y: number };
// Same S-curve as the prep path (src/components/prep/Path.tsx), without progress or avatar.
const seg = (a: Pt, b: Pt) => [a, { x: a.x, y: b.y }, { x: b.x, y: a.y }, b];

export default function TopicMap({ stops, blogs, read }: { stops: TopicStop[]; blogs: BlogStructure; read: Record<string, number> }) {
  const box = useRef<HTMLDivElement>(null);
  const [pts, setPts] = useState<Pt[]>([]);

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
  }, [stops]);

  if (!stops.length) return null;
  return (
    <section className="path-wrap" aria-labelledby="map-h">
      <div className="section-h"><h2 id="map-h">Topic map</h2><small>{stops.length} topics</small></div>
      <div className="path" ref={box}>
        {pts.length === stops.length && (
          <svg className="path-road" aria-hidden="true">
            {pts.slice(1).map((b, i) => {
              const [a, c1, c2] = seg(pts[i], b);
              return <path key={i} data-on d={`M${a.x} ${a.y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`} />;
            })}
          </svg>
        )}
        <ol>
          {stops.map((s, i) => (
            <li key={s.id} className="stop" data-state="done">
              <span className="stop-node" aria-hidden="true">{i + 1}</span>
              <div className="stop-body">
                <h3><Link href={`/blogs#topic-${s.id.replace(/[^\w-]/g, "-")}`}>{s.title}</Link></h3>
                <span className="stop-state">{s.count} {s.count === 1 ? 'article' : 'articles'}{(() => { const n = readCount(blogs[s.id], s.id, read); return n ? ` · ${n} read` : ''; })()}</span>
                <p className="stop-cats">{s.categories.map((c) => c.title).join(' · ')}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
