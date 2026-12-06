// Self-check: node --experimental-strip-types scripts/learn/migrate.check.ts
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { subjectFor, newSlug, prepToMarkdown } from './migrate.ts';

const here = path.dirname(new URL(import.meta.url).pathname);
const FIXDIR = path.join(here, 'fixtures/prep');

assert.equal(subjectFor('/blogs/programming-languages/go/01-go-concurrency'), 'go');
assert.equal(subjectFor('/blogs/software-design/principles/x'), 'lld');
assert.equal(subjectFor('/blogs/software-design/concurrency-patterns/x'), 'concurrency');
assert.equal(subjectFor('/interview/hld/how-a-request-travels'), 'system-design');
assert.throws(() => subjectFor('/blogs/nowhere/x/y'));
assert.equal(newSlug('06-go-interfaces-deep-dive.md'), 'go-interfaces-deep-dive');
assert.equal(newSlug('two-sum'), 'two-sum');
const md = prepToMarkdown('Intro\n::solution{approach=hashmap}\n::trace{approach=hashmap}\n::quiz\n::diagram{name=flow}\nEnd', FIXDIR, 'two-sum');
assert.match(md, /```go\n\/\/ hashmap go\n```\n\n```javascript\n[\s\S]*```\n\n```python\n[\s\S]*```\n\n```java\n/);
assert.doesNotMatch(md, /::(trace|quiz)/);
assert.match(md, /!\[flow\]\(\/diagrams\/prep\/two-sum\/flow\.svg\)/);

// Against the real migration output, once it exists.
const MAP = path.join(process.cwd(), 'data/learn-url-map.json');
if (fs.existsSync(MAP)) {
  const map: Record<string, { subject: string; slug: string }> = JSON.parse(fs.readFileSync(MAP, 'utf8'));
  for (const [from, to] of Object.entries(map))
    // An empty slug means the lesson was retired: the old URL lands on the subject page.
    assert.ok(to.slug === "" || fs.existsSync(path.join(process.cwd(), "content/learn", to.subject, `${to.slug}.md`)), `${from} -> ${to.subject}/${to.slug} has no file`);
  assert.ok(Object.keys(map).every((k) => k.startsWith('/blogs/') || k.startsWith('/interview/')));
}
console.log('migrate ok');
