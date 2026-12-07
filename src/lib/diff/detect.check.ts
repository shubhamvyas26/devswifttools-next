// Self-check: node --experimental-strip-types src/lib/diff/detect.check.ts
import assert from 'node:assert';
import { detect, detectOne } from './detect.ts';

assert.equal(detectOne('{"a":1}'), 'json');
assert.equal(detectOne('a: 1\nb: [2]'), 'yaml');
assert.equal(detectOne('hello there'), 'lines');
assert.equal(detectOne('a,b\n1,2\n3,4'), 'csv');
const s = 'This sentence is long enough to count as prose, and it keeps going with more words so that it passes the length bar easily.';
assert.equal(detectOne([s, s, s].join('\n')), 'prose');
const js = 'function add(a, b) {\n  const sum = a + b;\n  if (sum > 10) {\n    return 10;\n  }\n  return sum;\n}\n\nconst x = add(1, 2);\nconsole.log(x);';
assert.equal(detectOne(js), 'lines');
assert.equal(detect('{"a":1}', 'a: 1'), 'lines');
assert.equal(detectOne('', 'x.docx'), 'prose');
assert.equal(detect('', '{"a":1}'), 'json');
assert.equal(detectOne('anything', 'data.csv'), 'csv');
assert.equal(detectOne('key: value', 'notes.txt'), 'lines'); // .txt never becomes YAML
assert.equal(detectOne('const x = getUser();\nreturn total * rate;'), 'lines'); // code ending in ; is not CSV
assert.equal(detectOne('a;b;c\n1;2;3'), 'csv');
console.log('detect ok');
