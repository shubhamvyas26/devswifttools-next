// Self-check for narrate.ts. Run: node --experimental-strip-types src/lib/prep/narrate.check.ts
import assert from 'node:assert/strict';
import { fill, fillStep } from './narrate.ts';

const v = { s: 'flow', i: 2, strs: ['flower', 'flow'], seen: { $set: [3, 1] }, ok: true };
assert.equal(fill('Compare {s[i]} in {s} ({len(strs)} words, {strs[-1]}) {s[:i]} {ok} {seen}', v), 'Compare "o" in "flow" (2 words, "flow") "fl" True {1, 3}');
assert.equal(fill('{strs[1:]} {m} {n}', { ...v, m: { a: 1 }, n: null }), '["flow"] {"a": 1} None');
assert.throws(() => fill('{nope}', v), /unknown name nope/);
assert.equal(fillStep({ lines: { '3': 'line {i}' }, moments: { '2': 'special' }, view: [] }, { line: 3, depth: 0, vars: v, changed: [] }, 1), 'special');
assert.equal(fillStep({ lines: { '3': 'got {ret}' }, view: [] }, { line: 3, depth: 0, vars: v, changed: [], ret: 'x' }, 0), 'got "x"');
assert.throws(() => fillStep({ lines: {}, view: [] }, { line: 9, depth: 0, vars: v, changed: [] }, 0), /no line pattern for line 9/);
assert.equal(fill('{len(seen)} {len(m)}', { seen: { $set: [1, 2, 3] }, m: { a: 1, b: 2 } }), '3 2');
assert.throws(() => fill('{toString}', {}), /unknown name toString/);
assert.equal(fill('{s[i - 1]} {strs[i - 1]} {i + 1} {i - i} {strs[i - 2:i - 1]}', v), '"l" "flow" 3 0 ["flower"]');
assert.throws(() => fill('{i + nope}', v), /unknown name nope/);
assert.throws(() => fill('{i + s}', v), /s is not a number/);
assert.throws(() => fill('{strs[s]}', v), /s is not a number/);
console.log('prep: narrate ok');
