// Self-check for load.ts. Run: node --experimental-strip-types src/lib/prep/load.check.ts
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadPrep } from './load.ts';
import { shownCode } from './code.ts';

const fx = (n: string) => fileURLToPath(new URL(`./fixtures/${n}`, import.meta.url));

const good = loadPrep(fx('good'), fx('blogs'));
assert.deepEqual(good.errors, []);
assert.equal(good.sections[0].articles['two-sum'].href, '/interview/demo/two-sum');
assert.equal(good.redirects[0].destination, '/interview/demo/two-sum');
assert.equal(good.sections[1].stops.length, 0);
assert.equal(good.sections[0].articles['two-sum'].approaches.hash.trace?.say[4], 'Look at 7 at index 1.');
assert.equal(good.sections[0].articles['two-sum'].diagrams.flow.dark.includes('<svg'), true);

const bad = loadPrep(fx('bad'), fx('blogs'));
for (const needle of ['unknown marker', 'quiz must be last', 'missing solutions/', 'no line pattern for line', 'not in any stop', 'more than one stop', 'no folder', 'stale diagram', 'images are not supported', 'claimed twice', 'does not exist', 'unknown link', 'answer out of range', 'description', 'kind', 'not valid JSON', 'must be a mapping'])
  assert.ok(bad.errors.some((e) => e.includes(needle)), needle);
assert.ok(bad.errors.every((e) => /^\w[\w-]*(\/[\w-]+)?: /.test(e)), 'prefixed');

assert.equal(shownCode('def f():\n  pass\n\n# --- tests ---\nprint("ok")\n', 'py'), 'def f():\n  pass');
assert.equal(shownCode('int f() {}\n// --- tests ---\nmain', 'go'), 'int f() {}');
assert.equal(shownCode('x = 1\n\n', 'py'), 'x = 1');
console.log('prep: load ok');
