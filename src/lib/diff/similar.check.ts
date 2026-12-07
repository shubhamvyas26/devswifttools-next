// Self-check: node --experimental-strip-types src/lib/diff/similar.check.ts
import assert from 'node:assert';
import { similarity, editRatio, inline } from './similar.ts';

assert.equal(similarity('', ''), 1);
assert.ok(similarity('const a = getUser(id);', 'const a = getUsers(id);') >= 0.5);
assert.ok(similarity('return total * rate;', 'throw new Error("no");') < 0.5);
assert.ok(editRatio('getUser', 'getUsers') >= 0.6);
const t = inline('call getUser now', 'call getUsers now');
assert.deepEqual(t.b.filter((x) => x.t === 'add').map((x) => x.s), ['s']);
const w = inline('the cat sat', 'the dog sat');
assert.deepEqual(w.b.filter((x) => x.t === 'add').map((x) => x.s), ['dog']);
console.log('similar ok');
