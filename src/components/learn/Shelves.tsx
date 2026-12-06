'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { shelves, type Filter, type Item } from '@/lib/learn/filter';
import type { Resource, Subject } from '@/lib/learn/types';

const LEVELS: [Filter['level'], string][] = [['all', 'All levels'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const FORMATS: [Filter['format'], string][] = [['all', 'Everything'], ['lessons', 'Lessons'], ['books', 'Books'], ['courses', 'Courses'], ['practice', 'Practice']];

function Card({ item }: { item: Item }) {
  if (item.kind === 'lesson')
    return (
      <Link href={item.lesson.href} className="learn-card ours">
        <b>{item.lesson.title}</b>
        <small>Lesson · {item.lesson.level}</small>
      </Link>
    );
  const r = item.resource;
  return (
    <a href={r.url} target="_blank" rel="noopener noreferrer" className="learn-card">
      <b>{r.title}</b>
      <small>{r.format} · {r.level}</small>
    </a>
  );
}

/** /learn: one search box, level and format chips, then a shelf per subject. */
export default function Shelves({ subjects, directories }: { subjects: Subject[]; directories: Resource[] }) {
  const [f, setF] = useState<Filter>({ q: '', level: 'all', format: 'all' });
  const list = useMemo(() => shelves(subjects, f), [subjects, f]);
  const q = f.q.trim().toLowerCase();
  const dirs = f.format === 'all' && f.level === 'all' ? directories.filter((d) => !q || `${d.title} ${d.coverage}`.toLowerCase().includes(q)) : [];
  return (
    <div className="learn">
      <input
        type="search"
        className="learn-search"
        placeholder="Search lessons and resources"
        aria-label="Search lessons and resources"
        value={f.q}
        onChange={(e) => setF({ ...f, q: e.target.value })}
      />
      <div className="learn-chips" role="group" aria-label="Filter">
        {LEVELS.map(([v, t]) => (
          <button key={v} type="button" className="chip" aria-pressed={f.level === v} onClick={() => setF({ ...f, level: v })}>{t}</button>
        ))}
        <span className="learn-sep" aria-hidden="true" />
        {FORMATS.map(([v, t]) => (
          <button key={v} type="button" className="chip" aria-pressed={f.format === v} onClick={() => setF({ ...f, format: v })}>{t}</button>
        ))}
      </div>
      {!list.length && !dirs.length && <p className="learn-empty">Nothing matches that. Try a shorter word.</p>}
      {list.map(({ subject, items }) => (
        <section key={subject.id} className="learn-shelf" aria-labelledby={`shelf-${subject.id}`}>
          <div className="learn-shelf-h">
            <h2 id={`shelf-${subject.id}`}><Link href={subject.href}>{subject.title} →</Link></h2>
            <small>{subject.status === 'lessons' ? 'Lessons and resources' : 'Reading list'} · {items.length}</small>
          </div>
          <div className="learn-row">{items.map((it) => <Card key={it.kind === 'lesson' ? it.lesson.href : it.resource.url} item={it} />)}</div>
        </section>
      ))}
      {dirs.length > 0 && (
        <section className="learn-shelf" aria-labelledby="shelf-directories">
          <div className="learn-shelf-h"><h2 id="shelf-directories">Directories</h2><small>Big lists that link to even more</small></div>
          <div className="learn-row">{dirs.map((r) => <Card key={r.url} item={{ kind: 'resource', resource: r }} />)}</div>
        </section>
      )}
    </div>
  );
}
