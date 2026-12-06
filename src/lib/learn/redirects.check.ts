// Self-check: node --experimental-strip-types src/lib/learn/redirects.check.ts
import assert from 'node:assert';
import path from 'node:path';
import { learnRedirects } from './redirects.ts';

const FIX = path.join(import.meta.dirname, 'fixtures/learn');
const MAP = path.join(import.meta.dirname, 'fixtures/url-map.json');
const r = learnRedirects(FIX, MAP);
assert.deepEqual(r.find((x) => x.source === '/blogs/a/b/one'), { source: '/blogs/a/b/one', destination: '/learn/alpha/one', permanent: true });
assert.deepEqual(r.find((x) => x.source === '/blogs/a/b/two'), { source: '/blogs/a/b/two', destination: '/learn/alpha', permanent: false });
assert.deepEqual(r.find((x) => x.source === '/blogs'), { source: '/blogs', destination: '/learn', permanent: true });
const sources = new Set(r.map((x) => x.source));
assert.ok(r.every((x) => !sources.has(x.destination)));      // one hop
// Real map: every entry resolves to a page the build has.
assert.ok(learnRedirects().length > 300);
console.log('learn redirects ok');
