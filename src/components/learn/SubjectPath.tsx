'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { markRead } from '@/lib/learn/read';
import { useRead } from '@/components/blog/useRead';
import type { Module } from '@/lib/learn/types';

const Tick = () => (
  <svg className="toc-tick" viewBox="0 0 16 16" width="14" height="14" aria-label="read" role="img">
    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Modules in reading order with read ticks. Opening the page counts as visiting the subject (reading-list stops on the map). */
export default function SubjectPath({ href, modules }: { href: string; modules: Module[] }) {
  const read = useRead();
  useEffect(() => markRead(href), [href]);
  const all = modules.flatMap((m) => m.lessons);
  if (!all.length) return null;
  const done = all.filter((l) => read[l.href]).length;
  const next = all.find((l) => !read[l.href]);
  let n = 0;
  return (
    <section aria-labelledby="path-h">
      <div className="section-h">
        <h2 id="path-h">Lessons</h2>
        <small>
          {done} of {all.length} read
          {next ? <> · <Link href={next.href}>{done ? 'Continue' : 'Start'}: {next.title}</Link></> : null}
        </small>
      </div>
      <div className="toc">
        {modules.map((m) => (
          <div key={m.id} className="toc-row">
            <div className="toc-head">
              <h3>{m.title}</h3>
              <small>{m.lessons.length} {m.lessons.length === 1 ? 'lesson' : 'lessons'}</small>
            </div>
            <ol className="toc-list">
              {m.lessons.map((l) => {
                n += 1;
                return (
                  <li key={l.slug} className={read[l.href] ? 'is-read' : undefined}>
                    <span className="toc-n">{String(n).padStart(2, '0')}</span>
                    <Link href={l.href}>{l.title}</Link>
                    {read[l.href] ? <Tick /> : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
