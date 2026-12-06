'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { markRead } from '@/lib/learn/read';
import { useRead } from '@/components/blog/useRead';
import type { Module } from '@/lib/learn/types';

/** Modules in reading order with read ticks. Opening the page counts as visiting the subject (reading-list stops on the map). */
export default function SubjectPath({ href, modules }: { href: string; modules: Module[] }) {
  const read = useRead();
  useEffect(() => markRead(href), [href]);
  const all = modules.flatMap((m) => m.lessons);
  const done = all.filter((l) => read[l.href]).length;
  if (!all.length) return null;
  return (
    <section className="learn-path" aria-labelledby="path-h">
      <div className="section-h"><h2 id="path-h">Lessons</h2><small>{done} of {all.length} read</small></div>
      {modules.map((m, i) => (
        <div key={m.id} className="learn-module">
          <h3>{i + 1}. {m.title}</h3>
          <ol>
            {m.lessons.map((l) => (
              <li key={l.slug}>
                <Link href={l.href}>{l.title}</Link>
                {read[l.href] ? <span className="hub-read" aria-label="read"> ✓</span> : null}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
