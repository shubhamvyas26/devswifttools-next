// Self-check: node --experimental-strip-types src/lib/blog-labels.check.ts
import assert from 'node:assert';
import { label, topicStops } from './blog-labels.ts';

assert.equal(label('aPI_design_&_application_protocols'), 'API design & protocols');
assert.equal(label('concurreny_patterns'), 'Concurrency patterns');
assert.equal(label('sQL'), 'SQL');
assert.equal(label('dSA'), 'DSA');
assert.equal(label('HLD'), 'HLD');
assert.equal(label('some_new_thing'), 'Some New Thing');
const stops = topicStops({ a: { x: [] }, b: { y: [{ slug: 's', title: 't' }] } });
assert.equal(stops.length, 1);
assert.equal(stops[0].id, 'b');
assert.equal(stops[0].count, 1);
console.log('blog-labels ok');
