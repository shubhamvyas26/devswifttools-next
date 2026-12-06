// Self-check: node --experimental-strip-types src/lib/code-tabs.check.ts
import assert from 'node:assert';
import { parseTabs } from './code-tabs.ts';

const f = '```';
assert.deepEqual(parseTabs(`${f}go\nfmt.Println(1)\n${f}\n${f}python\nprint(1)\n\nprint(2)\n${f}\n`), [
  { language: 'go', code: 'fmt.Println(1)' },
  { language: 'python', code: 'print(1)\n\nprint(2)' },
]);
assert.deepEqual(parseTabs('[{"language":"js","code":"x"}]'), [{ language: 'js', code: 'x' }]);
assert.deepEqual(parseTabs('no fences'), []);
console.log('code-tabs ok');
