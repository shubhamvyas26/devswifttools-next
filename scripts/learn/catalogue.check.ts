// Self-check: node --experimental-strip-types scripts/learn/catalogue.check.ts
import assert from 'node:assert';
import fs from 'node:fs';
import { parseCatalogue } from './catalogue.ts';

const FIX = `### DSA and problem solving

| # | Resource | Official / source link | Format | Licence note | Suggested reuse | Level | Estimated coverage |
|---:|---|---|---|---|---|---|---|
| 1 | JS Algorithms | [Open resource](https://a.example/js) | GitHub Markdown/code | MIT (verify current) | Redistribute with notice | Beginner–Advanced | Data structures |
| 2 | VisuAlgo | [Open resource](https://a.example/v) | Interactive visualizations | Check terms | Link only | Intermediate | Visual algorithms |
| 3 | Notes | [Open resource](https://a.example/n) | Lecture notes/PDF | Check individual notes | Link only | Advanced | Design |
| 4 | Dup | [Open resource](https://a.example/v) | Online book | Check | Link only | Beginner | Same URL |
| 5 | SRE | [Open resource](https://a.example/s) | Online books | CC BY-NC-ND (verify) | Adapt with attribution | Beginner | ND blocks adapt |

## Cross-cutting resource directories

| Directory | Link | Why it is useful |
|---|---|---|
| OSSU | [Open](https://a.example/o) | A curriculum. |
`;
const { subjects: r, directories } = parseCatalogue(FIX);
assert.equal(r.dsa.length, 4);                       // duplicate URL dropped
assert.equal(r.dsa[0].level, 'beginner');
assert.equal(r.dsa[0].reuse, 'adapt');
assert.equal(r.dsa[0].licence, 'MIT');
assert.equal(r.dsa[1].reuse, 'link');
assert.equal(r.dsa[1].format, 'interactive');
assert.equal(r.dsa[2].licence, 'unknown');
assert.equal(r.dsa[3].reuse, 'link');                // ND never adapts
assert.equal(r.dsa[3].licence, 'CC-BY-NC-ND');
assert.deepEqual(directories.map((d) => [d.title, d.format, d.coverage]), [['OSSU', 'list', 'A curriculum.']]);

// Against the real catalogue.
const real = parseCatalogue(fs.readFileSync('docs/learn/catalogue.md', 'utf8'));
assert.equal(Object.keys(real.subjects).length, 23);
assert.ok(real.subjects.go.some((x) => x.title === 'Effective Go'));
assert.ok(real.subjects.javascript.some((x) => x.title === 'JavaScript.info'));
assert.ok(real.subjects.nodejs.some((x) => x.title === 'Node.js documentation'));
assert.equal(real.directories.length, 10);
console.log('catalogue ok');
