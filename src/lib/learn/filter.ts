import type { Format, LessonMeta, Level, Resource, Subject } from './types.ts';

export type Item = { kind: 'lesson'; lesson: LessonMeta } | { kind: 'resource'; resource: Resource };
export type Filter = { q: string; level: Level | 'all'; format: 'all' | 'lessons' | 'books' | 'courses' | 'practice' };

const CHIP: Record<Exclude<Filter['format'], 'all' | 'lessons'>, Format[]> = { books: ['book'], courses: ['course'], practice: ['practice', 'interactive'] };
const RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };

/** One shelf per subject: lessons first, then resources beginner→advanced. Empty shelves are dropped. Search is a plain substring match. */
export function shelves(subjects: Subject[], f: Filter): { subject: Subject; items: Item[] }[] {
  const q = f.q.trim().toLowerCase();
  const hit = (...text: string[]) => !q || text.join(' ').toLowerCase().includes(q);
  const lvl = (l: Level) => f.level === 'all' || l === f.level;
  return subjects
    .map((subject) => {
      const lessons: Item[] = f.format === 'all' || f.format === 'lessons'
        ? subject.modules.flatMap((m) => m.lessons).filter((l) => lvl(l.level) && hit(l.title, l.summary)).map((lesson) => ({ kind: 'lesson', lesson }))
        : [];
      const resources: Item[] = f.format === 'lessons'
        ? []
        : subject.resources
            .filter((r) => (f.format === 'all' || CHIP[f.format].includes(r.format)) && lvl(r.level) && hit(r.title, r.coverage))
            .sort((a, b) => RANK[a.level] - RANK[b.level])
            .map((resource) => ({ kind: 'resource', resource }));
      return { subject, items: [...lessons, ...resources] };
    })
    .filter((s) => s.items.length);
}
