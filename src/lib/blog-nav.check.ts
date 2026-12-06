// Self-check: node --experimental-strip-types src/lib/blog-nav.check.ts
import assert from 'node:assert';
import { neighbors, readCount } from './blog-nav.ts';

const s = { t: { c: [{ slug: 'a', title: 'A' }, { slug: 'b', title: 'B' }, { slug: 'c', title: 'C' }], d: [{ slug: 'x', title: 'X' }] } };
assert.deepEqual(neighbors(s, 't', 'c', 'b'), { prev: { href: '/blogs/t/c/a', title: 'A' }, next: { href: '/blogs/t/c/c', title: 'C' } });
assert.deepEqual(neighbors(s, 't', 'c', 'a').prev, null);
assert.deepEqual(neighbors(s, 't', 'c', 'c').next, null);
assert.deepEqual(neighbors(s, 't', 'd', 'x'), { prev: null, next: null });
assert.deepEqual(neighbors(s, 'nope', 'c', 'a'), { prev: null, next: null });
assert.equal(readCount(s.t, 't', { '/blogs/t/c/a': 1, '/blogs/t/d/x': 1, '/blogs/z/c/a': 1 }), 2);
console.log('blog-nav ok');
