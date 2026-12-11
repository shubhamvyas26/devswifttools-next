'use client';
import Link from '@/components/common/Link';
import { useMemo, useState } from 'react';
import { useRead } from '@/components/blog/useRead';
import { shelves, type Filter, type Item } from '@/lib/learn/filter';
import type { Resource, Subject } from '@/lib/learn/types';

const LEVELS: [Filter['level'], string][] = [['all', 'All levels'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const FORMATS: [Filter['format'], string][] = [['all', 'Everything'], ['lessons', 'Lessons'], ['books', 'Books'], ['courses', 'Courses'], ['practice', 'Practice']];

const External = ({ r }: { r: Resource }) => (
  <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}<span className="sr-only"> (opens in a new tab)</span></a>
);

function ItemLink({ item }: { item: Item }) {
  if (item.kind === 'lesson')
    return <li><Link href={item.lesson.href}>{item.lesson.title}</Link><p><small>Lesson</small> · {item.lesson.summary}</p></li>;
  const r = item.resource;
  return <li><External r={r} /><p><small>{r.format}</small> · {r.coverage}</p></li>;
}

/** /learn: search and filters over a table of contents. Subjects with our lessons are courses; the rest are reading lists. */
export default function Shelves({ subjects, directories }: { subjects: Subject[]; directories: Resource[] }) {
  const read = useRead();
  const [f, setF] = useState<Filter>({ q: '', level: 'all', format: 'all' });
  const list = useMemo(() => shelves(subjects, f), [subjects, f]);
  const q = f.q.trim().toLowerCase();
  const narrowed = !!q || f.level !== 'all' || f.format !== 'all';
  const dirs = f.format === 'all' && f.level === 'all' ? directories.filter((d) => !q || `${d.title} ${d.coverage}`.toLowerCase().includes(q)) : [];
  const courses = subjects.filter((s) => s.status === 'lessons');
  // Reading lists sit under their area (subjects.yaml `group`), in file order.
  const groups = subjects.filter((s) => s.status !== 'lessons').reduce((m, s) => {
    const g = s.group ?? 'More reading lists';
    m.set(g, [...(m.get(g) ?? []), s]);
    return m;
  }, new Map<string, Subject[]>());

  const entry = (s: Subject, i: number) => {
    const lessons = s.modules.flatMap((m) => m.lessons);
    const done = lessons.filter((l) => read[l.href]).length;
    return (
      <li key={s.id} style={{ '--i': i } as React.CSSProperties}>
        <Link href={s.href}>{s.title}</Link>
        <p>{s.blurb}</p>
        {s.status === 'lessons' && <>
          {/* one segment per module, as wide as its share of the lessons, filled by how much of it you've read */}
          <span className="toc-rail" aria-hidden="true">
            {s.modules.map((m) => <i key={m.id} style={{ flexGrow: m.lessons.length, '--f': m.lessons.filter((l) => read[l.href]).length / (m.lessons.length || 1) } as React.CSSProperties} />)}
          </span>
          <span className="toc-count">{done ? `${done} of ${lessons.length} read` : `${lessons.length} lessons · ${s.modules.length} modules`}</span>
        </>}
      </li>
    );
  };

  return (
    <div className="learn">
      <div className="learn-find">
        <input
          type="search"
          className="learn-search" name="learn-q"
          placeholder="Search lessons, books and courses"
          aria-label="Search lessons, books and courses"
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
      </div>

      {narrowed ? (
        <section aria-label="Results">
          {!list.length && !dirs.length && <p className="learn-empty">Nothing matches that. Try a shorter word, or clear the filters.</p>}
          <div className="toc">
            {list.map(({ subject, items }) => (
              <div key={subject.id} className="toc-row">
                <div className="toc-head">
                  <h3><Link href={subject.href}>{subject.title}</Link></h3>
                  <small>{items.length} {items.length === 1 ? 'match' : 'matches'}</small>
                </div>
                <ul className="toc-res">
                  {items.map((it) => <ItemLink key={it.kind === 'lesson' ? it.lesson.href : it.resource.url} item={it} />)}
                </ul>
              </div>
            ))}
            {dirs.length > 0 && (
              <div className="toc-row">
                <div className="toc-head"><h3>Directories</h3><small>{dirs.length} {dirs.length === 1 ? 'match' : 'matches'}</small></div>
                <ul className="toc-res">{dirs.map((r) => <ItemLink key={r.url} item={{ kind: 'resource', resource: r }} />)}</ul>
              </div>
            )}
          </div>
        </section>
      ) : (
        <div className="toc learn-toc">
          <section className="toc-row" aria-labelledby="courses-h" style={{ '--r': 0 } as React.CSSProperties}>
            <div className="toc-head">
              <h2 id="courses-h">Courses</h2>
              <p>Lessons we wrote, in order, with diagrams and runnable code.</p>
            </div>
            <ul className="toc-res toc-subjects">{courses.map(entry)}</ul>
          </section>
          {[...groups].map(([g, list], gi) => (
            <section key={g} className="toc-row" aria-label={g} style={{ '--r': gi + 1 } as React.CSSProperties}>
              <div className="toc-head">
                <h2>{g}</h2>
                <p>{gi === 0 ? 'Reading lists: the best free books, courses and docs, easiest first.' : 'Reading lists, easiest first.'}</p>
              </div>
              <ul className="toc-res toc-subjects">{list.map(entry)}</ul>
            </section>
          ))}
          {dirs.length > 0 && (
            <section className="toc-row" aria-labelledby="dirs-h" style={{ '--r': groups.size + 1 } as React.CSSProperties}>
              <div className="toc-head">
                <h2 id="dirs-h">Directories</h2>
                <p>Big lists that link to even more.</p>
              </div>
              <ul className="toc-res">{dirs.map((r) => <ItemLink key={r.url} item={{ kind: 'resource', resource: r }} />)}</ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
