// Self-check for markers.ts. Run: node --experimental-strip-types src/lib/prep/markers.check.ts
import assert from 'node:assert/strict';
import { splitBody } from './markers.ts';

assert.deepEqual(splitBody('a\n::trace{approach=vertical}\nb\n```\n::quiz\n```\n::quiz'), [{ md: 'a' }, { marker: 'trace', attrs: { approach: 'vertical' }, line: 2 }, { md: 'b\n```\n::quiz\n```' }, { marker: 'quiz', attrs: {}, line: 7 }]);
assert.deepEqual(splitBody('::diagram{a=1 b=two}\n\n::quiz'), [{ marker: 'diagram', attrs: { a: '1', b: 'two' }, line: 1 }, { marker: 'quiz', attrs: {}, line: 3 }]);
console.log('prep: markers ok');
