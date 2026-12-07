'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { shelves, type Filter, type Item } from '@/lib/learn/filter';
import type { Resource, Subject } from '@/lib/learn/types';

const LEVELS: [Filter['level'], string][] = [['all', 'All levels'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const FORMATS: [Filter['format'], string][] = [['all', 'Everything'], ['lessons', 'Lessons'], ['books', 'Books'], ['courses', 'Courses'], ['practice', 'Practice']];

function ItemLink({ item }: { item: Item }) {
  if (item.kind === 'lesson')
    return <li><Link href={item.lesson.href}>{item.lesson.title}</Link><small>Lesson · {item.lesson.level}</small></li>;
  const r = item.resource;
  return <li><a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a><small>{r.format} · {r.level}</small></li>;
}

/** /learn: one search box, level and format chips, then one link per subject. Items are listed only while searching or filtering. */
export default function Shelves({ subjects, directories }: { subjects: Subject[]; directories: Resource[] }) {
  const [f, setF] = useState<Filter>({ q: '', level: 'all', format: 'all' });
  const list = useMemo(() => shelves(subjects, f), [subjects, f]);
  const q = f.q.trim().toLowerCase();
  const narrowed = !!q || f.level !== 'all' || f.format !== 'all';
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
      <ul className="learn-subjects">
        {list.map(({ subject, items }) => (
          <li key={subject.id}>
            <Link href={subject.href} className="learn-subject">
              <b>{subject.title}</b>
              <small>{subject.status === 'lessons' ? `${subject.modules.reduce((n, m) => n + m.lessons.length, 0)} lessons` : 'Reading list'}{subject.resources.length ? ` · ${subject.resources.length} resources` : ''}</small>
              <span>{subject.blurb}</span>
            </Link>
            {narrowed && <ul className="learn-links">{items.map((it) => <ItemLink key={it.kind === 'lesson' ? it.lesson.href : it.resource.url} item={it} />)}</ul>}
          </li>
        ))}
      </ul>
      {dirs.length > 0 && (
        <section className="learn-shelf" aria-labelledby="shelf-directories">
          <div className="learn-shelf-h"><h2 id="shelf-directories">Directories</h2><small>Big lists that link to even more</small></div>
          <ul className="learn-links">{dirs.map((r) => <ItemLink key={r.url} item={{ kind: 'resource', resource: r }} />)}</ul>
        </section>
      )}
    </div>
  );
}
