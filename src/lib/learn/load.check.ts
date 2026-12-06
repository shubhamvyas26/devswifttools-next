// Self-check: node --experimental-strip-types src/lib/learn/load.check.ts
import assert from 'node:assert';
import path from 'node:path';
import { loadSubjects, loadLesson, lessonParams, neighbors, interviewStops, siteIndex } from './load.ts';

const here = path.dirname(new URL(import.meta.url).pathname);
const FIX = path.join(here, 'fixtures/learn');
const BROKEN = path.join(here, 'fixtures/broken');
const BADRES = path.join(here, 'fixtures/badres');

const s = loadSubjects(FIX);
assert.deepEqual(s.map((x) => x.id), ['alpha', 'beta']);
assert.deepEqual(s[0].modules.map((m) => m.lessons.map((l) => l.slug)), [['one'], ['three']]);
assert.equal(s[0].modules[0].lessons[0].href, '/learn/alpha/one');
assert.equal(s[1].modules.length, 0);
assert.equal(s[1].resources.length, 1);
assert.equal(loadLesson('alpha', 'two', FIX), null);
assert.equal(loadLesson('alpha', 'nope', FIX), null);
assert.equal(loadLesson('alpha', 'one', FIX)!.body.trimStart().startsWith('# '), false);
assert.equal(neighbors(s[0], 'one').next?.slug, 'three');
assert.equal(neighbors(s[0], 'one').prev, null);
assert.equal(neighbors(s[0], 'three').next, null);
assert.deepEqual(lessonParams(FIX), [{ subject: 'alpha', lesson: 'one' }, { subject: 'alpha', lesson: 'three' }]);
assert.equal(interviewStops(FIX)[1].subjects.length, 2);
assert.deepEqual(siteIndex(FIX)[0], ['Lesson one', '/learn/alpha/one', 'Alpha']);
assert.throws(() => loadSubjects(BROKEN), /alpha.*missing-slug/);
assert.throws(() => loadSubjects(BADRES), /format/);
console.log('learn load ok');
