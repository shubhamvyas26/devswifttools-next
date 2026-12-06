// Self-check: node --experimental-strip-types src/lib/learn/filter.check.ts
import assert from 'node:assert';
import { shelves, type Filter } from './filter.ts';
import type { Subject } from './types.ts';

const lesson = (slug: string, level: 'beginner' | 'advanced') => ({ subject: 'a', slug, title: `Lesson ${slug}`, summary: 'about hashing', level, updated: '2026-12-06', href: `/learn/a/${slug}` });
const res = (title: string, format: 'book' | 'course' | 'interactive', level: 'beginner' | 'advanced', coverage = '') =>
  ({ title, url: `https://x/${title}`, format, level, coverage, licence: 'MIT', reuse: 'link' as const, checked: '2026-12-06' });
const S: Subject[] = [
  { id: 'a', title: 'A', blurb: '', status: 'lessons', href: '/learn/a', modules: [{ id: 'm', title: 'M', lessons: [lessonFix('one', 'beginner'), lessonFix('two', 'advanced')] }], resources: [res('Adv book', 'book', 'advanced'), res('Intro course', 'course', 'beginner')] },
  { id: 'b', title: 'B', blurb: '', status: 'reading-list', href: '/learn/b', modules: [], resources: [res('C++ primer', 'book', 'beginner', 'modern C++'), res('Visual', 'interactive', 'beginner')] },
];
function lessonFix(s: string, l: 'beginner' | 'advanced') { return lesson(s, l); }
const all: Filter = { q: '', level: 'all', format: 'all' };

assert.equal(shelves(S, all).length, 2);
assert.deepEqual(shelves(S, all)[0].items.map((i) => (i.kind === 'lesson' ? i.lesson.slug : i.resource.title)), ['one', 'two', 'Intro course', 'Adv book']);
assert.equal(shelves(S, { ...all, q: 'C++' })[0].subject.id, 'b');
assert.equal(shelves(S, { ...all, q: 'c++' })[0].items.length, 1);
assert.doesNotThrow(() => shelves(S, { ...all, q: '(' }));
assert.equal(shelves(S, { ...all, q: 'zzz' }).length, 0);
assert.equal(shelves(S, { ...all, q: 'HASHING' })[0].items.length, 2);
assert.ok(shelves(S, { ...all, format: 'lessons' }).every((s) => s.items.every((i) => i.kind === 'lesson')));
assert.equal(shelves(S, { ...all, format: 'lessons' }).length, 1);
assert.equal(shelves(S, { ...all, format: 'practice' })[0].items[0].kind === 'resource' && shelves(S, { ...all, format: 'practice' })[0].items[0].resource.title, 'Visual');
assert.equal(shelves(S, { ...all, level: 'advanced' })[0].items.length, 2);
console.log('learn filter ok');
