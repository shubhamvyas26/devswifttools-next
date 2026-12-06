// Self-check: node scripts/blog-lint.check.mjs
import assert from 'node:assert';
import { fixText, fourLangs, score, svgLinks } from './blog-lint.mjs';

const fence = '```';
assert.equal(fixText(`## 🚀 Intro\n${fence}\n## 🚀 kept\n${fence}\n`), `## Intro\n${fence}\n## 🚀 kept\n${fence}\n`);
assert.equal(fixText('---\nreadTime: "5"\n---\nx'), '---\nreadtime: "5"\n---\nx');
// In-post TOC that is only a list is dropped; the next section stays.
assert.equal(fixText('# T\n\n## Table of Contents\n\n1. [A](#a)\n2. [B](#b)\n\n---\n\n## A\nbody'), '# T\n\n## A\nbody');
// A TOC heading followed by prose is left alone.
assert.ok(fixText('## Table of Contents\nSome prose.\n## A').includes('Table of Contents'));
const s = score(`Let's dive in.\n${fence}\n┌──┐\n${fence}\n![](x.png)\n✅ done`);
assert.ok(s.phrases >= 1);
assert.equal(s.ascii, 1);
assert.equal(s.noAlt, 1);
assert.equal(score('Plain text.').total, 0);
console.log('blog-lint ok');
assert.equal(score(`a\n${fence}go\n1\n2\n3\n${fence}\n`).codeHeavy, 1);
assert.equal(score(`a\nb\nc\nd\n${fence}go\n1\n${fence}\n`).codeHeavy, 0);
console.log('blog-lint codeHeavy ok');
assert.equal(svgLinks('![a](/diagrams/x/d1.png) ![b](/diagrams/x/d2.png)', (p) => p === 'x/d1.svg'), '![a](/diagrams/x/d1.svg) ![b](/diagrams/x/d2.png)');
console.log('blog-lint svgLinks ok');
// Adjacent fences render as one tabbed example; only the first counts.
const tabs = `a\nb\nc\nd\ne\n${fence}go\n1\n2\n${fence}\n\n${fence}java\n1\n2\n${fence}\n${fence}python\n1\n2\n${fence}\n`;
assert.equal(score(tabs).codeHeavy, 0);
console.log('blog-lint tabs ok');
// Code examples come in Go, JavaScript, Python and Java, except in the language subjects.
const ex = (...langs) => langs.map((l) => `${fence}${l}\nx\n${fence}`).join('\n\n');
assert.deepEqual(fourLangs(`Intro\n${ex('go', 'javascript', 'python', 'java')}\nOutro`, 'dsa/two-sum.md'), []);
assert.equal(fourLangs(`Intro\n${ex('go', 'python')}\n`, 'dsa/two-sum.md').length, 1);
assert.deepEqual(fourLangs(`Intro\n${ex('go')}\n`, 'go/slices.md'), []);
assert.deepEqual(fourLangs(`Intro\n${ex('bash')}\n\n${ex('sql')}\n`, 'dsa/x.md'), []);
console.log('blog-lint fourLangs ok');
