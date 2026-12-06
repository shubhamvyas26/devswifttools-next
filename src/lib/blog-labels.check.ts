// Self-check: node --experimental-strip-types src/lib/blog-labels.check.ts
import assert from 'node:assert';
import { label, topicStops, TOPIC_ORDER } from './blog-labels.ts';

assert.equal(label('programming-languages'), 'Programming languages');
assert.equal(label('nodejs'), 'Node.js');
assert.equal(label('apis'), 'APIs');
assert.equal(label('sql'), 'SQL');
assert.equal(label('data-structures-and-algorithms'), 'Data structures and algorithms');
assert.equal(label('in-memory-stores'), 'In-memory stores');
assert.equal(label('some-new-thing'), 'Some new thing'); // fallback: sentence case
const stops = topicStops({ 'system-design': { s: [{ slug: 'a', title: 'A' }] }, empty: { x: [] }, 'programming-languages': { go: [{ slug: 'b', title: 'B' }] } });
assert.deepEqual(stops.map((s) => s.id), ['programming-languages', 'system-design']); // learning order, empty dropped
assert.equal(TOPIC_ORDER[0], 'programming-languages');
const ds = topicStops({ 'distributed-systems': { data: [{ slug: 'x', title: 'X' }], foundations: [{ slug: 'y', title: 'Y' }] } });
assert.deepEqual(ds[0].categories.map((c) => c.id), ['foundations', 'data']);
console.log('blog-labels ok');
