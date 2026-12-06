# Learn Hub Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/blogs` hub with `/learn` (subject catalogue: search, filter chips, shelves, subject pages, lessons) and `/interview` (map with Byte), backed by a new `content/learn/` layout. All old URLs keep working.

**Architecture:** Markdown and YAML under `content/learn/` are read only at build time by one loader (`src/lib/learn/load.ts`). Every page is static (`generateStaticParams`). Client components only filter and show progress from `localStorage`. Old URLs come from a generated URL map that `next.config.ts` turns into redirects.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, `gray-matter`, `yaml` (both already installed), existing `BlogMarkdownRenderer` / `CodeTabs` / `TableOfContents` / `PageHead` / `PageFrame` / `Footer`. Checks are assert scripts run with `node --experimental-strip-types` (house pattern: `src/lib/blog-nav.check.ts`).

**Spec:** `docs/superpowers/specs/2026-12-06-learn-hub-design.md` (this plan supersedes `docs/superpowers/plans/2026-12-06-knowledge-hub.md`)

**Scope:** platform only. Content writing (languages → DSA 50 → LLD → HLD → distributed systems) gets one short plan per subject later.

## Global Constraints

- Branch `feat/learn-hub`. Never merge, rebase onto, or open a PR into `main`.
- No file reads at request time. Every `/learn` and `/interview` page is prebuilt.
- No new dependencies.
- No user data leaves the browser. Progress uses the existing `useRead`/`markRead` (`localStorage`, keyed by page path).
- Lesson `status: draft` is never built, listed, searched or put in the sitemap.
- Every old URL resolves in one hop. Published lesson: 308 to the lesson. Draft: 307 to `/learn/<subject>`.
- Lesson licence rule: at most one `source`; text copied only from `reuse: adapt` resources.
- Code rule: outside the subjects `go`, `javascript`, `nodejs`, each group of adjacent code blocks in a code language contains go, javascript, python and java.
- Owner: trust the pasted catalogue. Only fix what the link check flags.

**Deviations from the spec (executor's calls, kept small):**
- Diagrams stay at their current `/diagrams/...` URLs in `public/diagrams/`, instead of per-subject folders. `data/diagrams/*` moves into `public/diagrams/` (no name clashes), so no image link in any post changes.
- Subjects: the catalogue's single "Programming languages" section becomes four subjects: `go`, `javascript`, `nodejs` (lessons) and `languages` (a reading list for Python, Rust, C++, Java, TypeScript and others). That makes 23 subjects.

## Review Focus

1. **An old `/blogs/...` URL bookmarked by a reader** must land on a real page in one hop, whether its lesson is a draft or published. Tasks 2 and 6 assert every map entry's destination exists, and that no destination is itself a redirect source.
2. **`path.yaml` naming a slug with no file, or a draft lesson.** A missing file fails the build with the subject and slug named. A draft is silently skipped in lists, and in prev/next. Task 1 tests both.
3. **Search input like `c++`, `(`, or empty.** Plain substring match, case-insensitive, never a regex. Empty input shows everything. Task 4 tests it.
4. **A subject with no published lessons and no resources** must not render an empty shelf or a stop. A subject with resources only shows as a reading list. Tasks 1 and 4 test it.
5. **First visit to `/interview` (nothing read, no language picked).** Byte stands at stop 1 with the opening line, and the language stop asks for a choice. Task 5 tests it.

---

### Task 1: Content loader

**Files:**
- Create: `src/lib/learn/types.ts`, `src/lib/learn/load.ts`, `src/lib/learn/load.check.ts`
- Create fixtures: `src/lib/learn/fixtures/learn/{subjects.yaml,interview.yaml,alpha/path.yaml,alpha/resources.yaml,alpha/one.md,alpha/two.md,alpha/three.md,beta/resources.yaml}`

**Interfaces (Produces):**
```ts
// types.ts
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Format = 'lesson' | 'book' | 'course' | 'practice' | 'docs' | 'interactive' | 'paper' | 'list';
export type Source = { title: string; url: string; author?: string; licence: string };
export type LessonMeta = { subject: string; slug: string; title: string; summary: string; level: Level; updated: string; source?: Source; href: string };
export type Lesson = LessonMeta & { body: string };            // body = markdown without frontmatter and without a leading "# title" line
export type Module = { id: string; title: string; lessons: LessonMeta[] };   // published only, in path order
export type Resource = { title: string; url: string; format: Format; level: Level; coverage: string; licence: string; reuse: 'link' | 'adapt'; checked: string };
export type Subject = { id: string; title: string; blurb: string; status: 'lessons' | 'reading-list'; modules: Module[]; resources: Resource[]; href: string };
export type Stop = { id: string; title: string; subjects: string[] };   // subjects.length > 1 only for the language stop
// load.ts: root defaults to path.join(process.cwd(), 'content/learn')
export function loadSubjects(root?: string): Subject[];        // subjects.yaml order; drops subjects with no published lessons AND no resources
export function loadLesson(subject: string, slug: string, root?: string): Lesson | null;   // null for draft or missing
export function lessonParams(root?: string): { subject: string; lesson: string }[];
export function neighbors(subject: Subject, slug: string): { prev: LessonMeta | null; next: LessonMeta | null };   // crosses module boundaries
export function interviewStops(root?: string): Stop[];
export function siteIndex(root?: string): [title: string, href: string, topic: string][];   // same shape as old getArticleIndex, for Navbar search
```
Hrefs: subject `/learn/<id>`, lesson `/learn/<subject>/<slug>`. Results are memoised per root, like `getArticleIndex`.

- [ ] **Step 1:** Write fixtures and `load.check.ts`. Fixtures:
  - `alpha` has 3 lessons; `two.md` is `status: draft`.
  - `alpha/path.yaml` has modules `m1: [one, two]` and `m2: [three]`.
  - `beta` has only `resources.yaml` with 1 entry.
  - `subjects.yaml` lists `alpha`, `beta`, `gamma` (`gamma` has no folder).
  - `interview.yaml` has 2 stops, the second with subjects `[alpha, beta]`.

  Assertions:
```ts
const s = loadSubjects(FIX);
assert.deepEqual(s.map((x) => x.id), ['alpha', 'beta']);                       // gamma dropped
assert.deepEqual(s[0].modules.map((m) => m.lessons.map((l) => l.slug)), [['one'], ['three']]);   // draft skipped
assert.equal(s[1].modules.length, 0); assert.equal(s[1].resources.length, 1);
assert.equal(loadLesson('alpha', 'two', FIX), null);
assert.equal(loadLesson('alpha', 'one', FIX)!.body.startsWith('# '), false);
assert.equal(neighbors(s[0], 'one').next?.slug, 'three');                      // skips draft, crosses module
assert.equal(neighbors(s[0], 'three').next, null);
assert.deepEqual(lessonParams(FIX), [{ subject: 'alpha', lesson: 'one' }, { subject: 'alpha', lesson: 'three' }]);
assert.equal(interviewStops(FIX)[1].subjects.length, 2);
assert.throws(() => loadSubjects(BROKEN), /alpha.*missing-slug/);              // BROKEN = fixture copy whose path.yaml names missing-slug
assert.throws(() => loadSubjects(BADRES), /format/);                            // resource with format: video
```
- [ ] **Step 2:** Run `node --experimental-strip-types src/lib/learn/load.check.ts`. Expect: FAIL (module not found).
- [ ] **Step 3:** Implement `types.ts` and `load.ts`, using `gray-matter` and `yaml`'s `parse`. Validate enums and required fields, and throw with `<subject>/<file>: <problem>`. A lesson file on disk but missing from `path.yaml` is an error too, so nothing gets orphaned.
- [ ] **Step 4:** Run the check. Expect: `learn load ok`.
- [ ] **Step 5:** Add `"learn:test": "node --experimental-strip-types src/lib/learn/load.check.ts"` to `package.json`, and extend it as later tasks add checks. Commit `feat(learn): content loader`.

### Task 2: Migration of existing posts, prep text and diagrams

**Files:**
- Create: `scripts/learn/migrate.ts` (one-off; kept in the repo for the record), `scripts/learn/migrate.check.ts`
- Output: `content/learn/<subject>/*.md`, `content/learn/<subject>/path.yaml`, `content/learn/subjects.yaml`, `content/learn/interview.yaml`, `data/learn-url-map.json`
- Move: `data/diagrams/*` → `public/diagrams/`; `content/interview/*/<slug>/diagrams/*` → `public/diagrams/prep/<slug>/`

**Interfaces (Produces):** `data/learn-url-map.json`: `{ "<old path>": { "subject": string, "slug": string } }`. Keys cover every `/blogs/...` post path, every `/interview/<section>/<slug>` prep path, and every `source` in `data/blog-redirects.json` (pointed through to its final post).

Rules the script applies (exported pure functions, tested in Step 1):
- `subjectFor(oldPath: string): string`. Mapping table: `data-structures-and-algorithms→dsa`, `software-design/principles→lld`, `software-design/concurrency-patterns→concurrency`, `system-design→system-design`, `banking-and-payments→system-design`, `distributed-systems→distributed-systems`, `databases→databases`, `networking→networking`, `apis→web`, `security→security`, `containers-and-cloud→devops`, `programming-languages/go→go`, `programming-languages/javascript→javascript`, `programming-languages/nodejs→nodejs`, prep `dsa→dsa`, `lld→lld`, `hld→system-design`. Anything unmatched throws.
- `newSlug(file: string): string` strips a leading `NN-` number. On a clash within a subject, it appends `-2` and logs the clash.
- Frontmatter written: `title`, `summary` (old `description`, else the first sentence), `status`, `updated: 2026-12-06`, `level: intermediate`. Status is `published` only for paths under `distributed-systems/foundations/` and `distributed-systems/data/` (already rewritten). Everything else is `draft`.
- Prep `index.md` conversion `prepToMarkdown(body: string, dir: string, slug: string): string`:
  - `::solution{approach=X}` becomes four adjacent fenced blocks read from `<dir>/solutions/X.{go,js,py,java}` (languages `go`, `javascript`, `python`, `java`).
  - `::diagram{name=N}` becomes `![N](/diagrams/prep/<slug>/N.svg)`.
  - `::trace` and `::quiz` lines are dropped.
- `path.yaml`: one module per old category folder, titled with `label()` (copied from `src/lib/blog-labels.ts` into the script). Lessons are ordered by old number, then name. The prep DSA modules come from `content/interview/dsa/path.yaml`.
- `subjects.yaml`: the 23 subjects in catalogue order, with `go`, `javascript`, `nodejs` right after `languages`. Status is `lessons` for `go, javascript, nodejs, dsa, lld, system-design, distributed-systems`, and `reading-list` otherwise.
- `interview.yaml` stops: `language: [go, javascript, nodejs]`, `dsa`, `lld`, `system-design`, `databases`, `networking`, `concurrency` (title "OS and concurrency basics").

- [ ] **Step 1:** Write `migrate.check.ts`:
```ts
assert.equal(subjectFor('/blogs/programming-languages/go/01-go-concurrency'), 'go');
assert.equal(subjectFor('/blogs/software-design/principles/x'), 'lld');
assert.throws(() => subjectFor('/blogs/nowhere/x/y'));
assert.equal(newSlug('06-go-interfaces-deep-dive.md'), 'go-interfaces-deep-dive');
const md = prepToMarkdown('Intro\n::solution{approach=hashmap}\n::trace{approach=hashmap}\nEnd', FIXDIR, 'two-sum');   // FIXDIR has solutions/hashmap.{go,js,py,java}
assert.match(md, /```go[\s\S]*```\n\n```javascript[\s\S]*```\n\n```python[\s\S]*```\n\n```java/);
assert.doesNotMatch(md, /::trace/);
```
- [ ] **Step 2:** Run it. Expect: FAIL.
- [ ] **Step 3:** Implement `scripts/learn/migrate.ts`. Its `main()` runs only when the file is executed directly (`import.meta.url === pathToFileURL(process.argv[1]).href`). Use `git mv` for diagrams, so history follows the files.
- [ ] **Step 4:** Run the check (expect `migrate ok`). Then run `node --experimental-strip-types scripts/learn/migrate.ts` and `npm run learn:test`. Expect: no throw.
- [ ] **Step 5:** Append to `migrate.check.ts`, run against the real output: every map entry's `{subject, slug}` has a file under `content/learn`, and no destination path appears as a key. Run it, then commit `feat(learn): migrate posts, prep text and diagrams`.

### Task 3: Resource catalogue

**Files:**
- Create: `docs/learn/catalogue.md` (the owner's pasted catalogue, saved verbatim; the executor copies it from the conversation), `scripts/learn/catalogue.ts`, `scripts/learn/catalogue.check.ts`, `scripts/learn/check-links.ts`
- Output: `content/learn/<subject>/resources.yaml` for all 23 subjects, plus `content/learn/directories.yaml` (the 10 "Cross-cutting resource directories" rows, shown as one last "Directories" shelf on `/learn`)

**Interfaces (Produces):** `parseCatalogue(md: string): { subjects: Record<string, Resource[]>; directories: Resource[] }`, using the `Resource` type from Task 1.

Mapping rules:
- Section heading → subject id, in catalogue order: `dsa, lld, system-design, networking, os, databases, distributed-systems, compilers, languages, concurrency, security, performance, testing, devops, math, web, data-engineering, tooling, embedded, ai`.
- In the languages section, rows 1–8 go to `go` and rows 19–22 to `javascript`; the rest stay in `languages`. `nodejs` gets copies of the web section's Node.js rows (documentation and source).
- Level `A–B` → the lower bound, lowercased.
- Format text → `Format`: GitHub list/curated → `list`; textbook/book/guide/handbook → `book`; course/video/lectures → `course`; exercises/problem set/challenges/labs → `practice`; interactive/visualization/game → `interactive`; paper/standard/specification/RFC → `paper`; anything else → `docs`.
- Licence: the first SPDX-like token (`MIT`, `CC BY-SA 4.0` → `CC-BY-SA-4.0`, `Apache-2.0`, `CC0`, …), else `unknown`.
- Reuse: `adapt` when the "Suggested reuse" text starts with `Adapt` or `Redistribute` and the licence has no `ND`; else `link`.
- Dedupe by URL within a subject. Set `checked: 2026-12-06`. Directory rows get `format: list`, `level: beginner`, `licence: unknown`, `reuse: link`, and the "Why it is useful" text as `coverage`.

- [ ] **Step 1:** Write `catalogue.check.ts` with a fixture table of 4 rows, where one URL repeats:
```ts
const { subjects: r } = parseCatalogue(FIX);
assert.equal(r.dsa[0].level, 'beginner');            // "Beginner–Advanced"
assert.equal(r.dsa[0].reuse, 'adapt');               // "Redistribute with notice", MIT
assert.equal(r.dsa[1].reuse, 'link');                // "Link only"
assert.equal(r.dsa[2].licence, 'unknown');
assert.equal(r.dsa.length, 3);                       // duplicate URL dropped
```
- [ ] **Step 2:** Run it. Expect: FAIL.
- [ ] **Step 3:** Implement `catalogue.ts`: split markdown table rows on `|`, and take the URL from `[...](url)`. Its `main()` writes all the YAML files. Implement `check-links.ts`: GET each URL with a 10 s timeout, 4 at a time, with a generic `User-Agent: devswifttools-link-check`. It prints only failures (`status url file`) and exits 0.
- [ ] **Step 4:** Run the check (expect `catalogue ok`). Run `catalogue.ts`, then `check-links.ts`. Fix or remove only the flagged entries in `docs/learn/catalogue.md` and re-run `catalogue.ts`. Run `npm run learn:test`; the loader must accept every file.
- [ ] **Step 5:** Commit `feat(learn): resource catalogue`.

### Task 4: `/learn` catalogue, subject page and lesson page

**Files:**
- Create: `src/lib/learn/filter.ts`, `src/lib/learn/filter.check.ts`, `src/components/learn/Shelves.tsx` (client), `src/components/learn/LessonCredit.tsx`, `src/components/learn/SubjectProgress.tsx` (client), `src/app/learn/page.tsx`, `src/app/learn/[subject]/page.tsx`, `src/app/learn/[subject]/[lesson]/page.tsx`
- Modify: `src/app/site.css` (new `.learn-*` rules, using existing tokens only)

**Interfaces:**
- Consumes: `loadSubjects`, `loadLesson`, `lessonParams`, `neighbors`, and the types from Task 1. Add `loadDirectories(root?: string): Resource[]` to `load.ts`.
- Produces:
```ts
export type Item = { kind: 'lesson'; lesson: LessonMeta } | { kind: 'resource'; resource: Resource };
export type Filter = { q: string; level: Level | 'all'; format: 'all' | 'lessons' | 'books' | 'courses' | 'practice' };
export function shelves(subjects: Subject[], f: Filter): { subject: Subject; items: Item[] }[];   // lessons first, then resources beginner→advanced; drops empty shelves
```
Chip mapping: `books` = book; `courses` = course; `practice` = practice + interactive; `lessons` = our lessons only. Search matches title plus summary (lessons) or coverage (resources), case-insensitive, with `includes`.

- [ ] **Step 1:** Write `filter.check.ts` with inline fixture subjects:
```ts
assert.equal(shelves(S, { q: '', level: 'all', format: 'all' }).length, 2);
assert.equal(shelves(S, { q: 'C++', level: 'all', format: 'all' })[0].items[0].kind, 'resource');   // literal "+", no regex
assert.doesNotThrow(() => shelves(S, { q: '(', level: 'all', format: 'all' }));
assert.equal(shelves(S, { q: 'zzz', level: 'all', format: 'all' }).length, 0);
assert.ok(shelves(S, { q: '', level: 'all', format: 'lessons' }).every((s) => s.items.every((i) => i.kind === 'lesson')));
```
- [ ] **Step 2:** Run it. Expect: FAIL.
- [ ] **Step 3:** Implement `filter.ts`, then the pages:
  - **`/learn`:** `PageFrame` + `PageHead` (title "Learn"; claim "Free lessons and the best free resources on the web, by subject."), then `<Shelves subjects={...} directories={...} />`. Shelves holds the state: a search input (`aria-label="Search lessons and resources"`), level and format chips as `<button aria-pressed>`, then one horizontally scrolling row of cards per shelf. Lesson cards use the copper edge; each shelf title links to its subject page.
  - **`/learn/[subject]`:** `generateStaticParams` from `loadSubjects`. Shows the blurb, then `SubjectProgress` ("N of M read" via `useRead`; keys are lesson hrefs), then modules as ordered lists with a read tick, then "Go deeper": resources with format and level, opening in a new tab with `rel="noopener noreferrer"`.
  - **`/learn/[subject]/[lesson]`:** mirrors today's `src/app/blogs/[topic]/[category]/[slug]/page.tsx` (`ReadMarker`, `TableOfContents` when there are more than 2 h2s, reading time, `BlogMarkdownRenderer`). It adds `LessonCredit` when `source` is set ("Based on {title link}{author ? ` by ${author}` : ''}, {licence}. Rewritten for DevSwiftTools.") and prev/next from `neighbors`. `generateMetadata` uses `title` and `summary`.
- [ ] **Step 4:** Run `npm run learn:test` and `npm run type-check`, both green. Then run `npm run dev` and open `/learn`, a reading-list subject, `/learn/distributed-systems`, and one published lesson. Expect: shelves render; typing `c++` filters without errors; a lesson shows code tabs and a working prev/next.
- [ ] **Step 5:** Commit `feat(learn): catalogue, subject and lesson pages`.

### Task 5: `/interview` map with Byte

**Files:**
- Create: `src/lib/learn/byte.ts`, `src/lib/learn/byte.check.ts`, `src/components/learn/Byte.tsx`, `src/components/learn/InterviewMap.tsx` (client; built from `src/components/blog/TopicMap.tsx`, keeping its road, `topic-map.ts` layout helpers and popover behaviour), `src/app/interview/page.tsx` (replaces the prep page)
- Delete: `src/app/interview/[section]/`

**Interfaces:**
- Consumes: `interviewStops`, `loadSubjects`.
- Produces:
```ts
export const LANG_KEY = 'dst-learn-lang';
export type MapStop = Stop & { total: number; read: number; status: 'lessons' | 'reading-list' };
export function byteSpot(stops: MapStop[], lang: string | null): { index: number; line: string };
```
`byteSpot` rules:
- With no lang and nothing read: index 0, "Pick your language to start."
- Otherwise, the index is the first stop that isn't finished, with the line `"<title> next."`. A stop is finished when `total > 0 && read >= total`. A reading-list stop is finished once its subject page has been opened (its href is in the read map).
- When every stop is finished: the last index, "Path done. Go deeper in Learn."

The language stop counts only the chosen language's subject.

- [ ] **Step 1:** Write `byte.check.ts`:
```ts
assert.deepEqual(byteSpot(STOPS_FRESH, null), { index: 0, line: 'Pick your language to start.' });
assert.equal(byteSpot(STOPS_LANG_DONE, 'go').index, 1);
assert.equal(byteSpot(STOPS_LANG_DONE, 'go').line, 'DSA next.');
assert.equal(byteSpot(STOPS_ALL_DONE, 'go').line, 'Path done. Go deeper in Learn.');
```
- [ ] **Step 2:** Run it. Expect: FAIL.
- [ ] **Step 3:** Implement `byte.ts`, then the components:
  - **`Byte.tsx`:** an inline SVG following the approved sketch (antenna, green eyes, copper body), `aria-hidden`. It has a `done` prop that makes the antenna blink, and `@media (prefers-reduced-motion: reduce)` stops both the bob and the blink. Its line renders beside it as visible text.
  - **`InterviewMap`:** stops link to `/learn/<subject>`. Reading-list stops get a dashed node. The language stop opens a three-button chooser that writes `LANG_KEY`. The subject page calls `markRead` on its own href, so reading-list stops can complete.
  - **`/interview` page:** `PageHead` (title "Interview path"; claim "Everything interviews test, in the order to learn it.").
- [ ] **Step 4:** Run `npm run learn:test`. In a fresh browser profile, open `/interview` in dev and check:
  - Byte sits on stop 1 and asks for a language.
  - After picking Go and opening one Go lesson, the count goes up.
  - Keyboard Tab reaches every stop.
  - With reduced motion on in DevTools, Byte stops moving.
- [ ] **Step 5:** Commit `feat(learn): interview map with Byte`.

### Task 6: Wire-up, redirects, removal of the old hub and prep engine

**Files:**
- Create: `src/lib/learn/redirects.ts`, `src/lib/learn/redirects.check.ts`, `src/lib/learn/read.ts` (moved from `blog-nav.ts`: `READ_KEY`, `READ_EVENT`, `loadRead`, `markRead`)
- Modify:
  - `next.config.ts`: remove the `/interview`, `/interview/:path*` and `/community` redirects, the read of `data/blog-redirects.json`, and the `/diagrams` rewrite; spread `learnRedirects()`; add `/tools → /` from `vercel.json`.
  - `src/app/layout.tsx`: `getArticleIndex()` → `siteIndex()`; remove `@vercel/analytics` and `@vercel/speed-insights`.
  - `src/components/common/Navbar.tsx`: line 34 becomes "Learn" `/learn` (sub "Lessons and free resources"), a new entry "Interview" `/interview` (sub "The interview path"), and the `/blogs` links at lines 153 and 170 become `/learn`.
  - `src/components/common/Footer.tsx:14`: "Learn" `/learn`, "Interview" `/interview`.
  - `src/app/sitemap.ts`: published lessons, subjects, `/learn`, `/interview`.
  - `src/components/blog/useRead.ts`, `src/components/blog/ReadMarker.tsx`: import from `@/lib/learn/read`.
  - `scripts/blog-lint.mjs`: scan `content/learn`, and add the four-language rule.
  - `package.json`: remove `prebuild`, `prep:*` and `blog:test`; `learn:test` runs every `src/lib/learn/*.check.ts`, `scripts/learn/*.check.ts` and `scripts/blog-lint.check.mjs`.
- Delete: `src/app/blogs/`, `src/lib/blog-utils.ts`, `src/lib/blog-nav*.ts`, `src/lib/blog-labels*`, `src/components/blog/TopicMap.tsx`, `src/components/common/InterviewPrepSection.tsx` (if no importer remains), `src/lib/prep/`, `src/components/prep/`, `scripts/prep/`, `content/interview/`, `data/blogs/`, `data/blog-redirects.json`, `src/app/api/diagrams/`, `vercel.json`, `src/app/community/`, and `src/app/api/interview/` with their prep or community-only components (all already redirected away; this branch has no login features).

**Interfaces:**
- Consumes: `data/learn-url-map.json`, `loadLesson`.
- Produces: `learnRedirects(root?: string, mapFile?: string): { source: string; destination: string; permanent: boolean }[]`. A published lesson gives `permanent: true` to the lesson href; a draft gives `permanent: false` to `/learn/<subject>`. It also emits `{ source: '/blogs', destination: '/learn', permanent: true }`.

- [ ] **Step 1:** Write `redirects.check.ts` against the Task 1 fixtures plus a 2-entry map (one published, one draft):
```ts
const r = learnRedirects(FIX, MAP);
assert.deepEqual(r.find((x) => x.source === '/blogs/a/b/one'), { source: '/blogs/a/b/one', destination: '/learn/alpha/one', permanent: true });
assert.deepEqual(r.find((x) => x.source === '/blogs/a/b/two'), { source: '/blogs/a/b/two', destination: '/learn/alpha', permanent: false });
const sources = new Set(r.map((x) => x.source));
assert.ok(r.every((x) => !sources.has(x.destination)));      // one hop
```
  In `scripts/blog-lint.check.mjs`, add a pass case (a group with go/javascript/python/java under `dsa/`), a fail case (go + python only under `dsa/`), and a pass case (go only under `go/`).
- [ ] **Step 2:** Run both. Expect: FAIL.
- [ ] **Step 3:** Implement `redirects.ts` and the lint rule. Adjacent fences with only whitespace between them form a group. A group containing any of `go|js|javascript|ts|typescript|python|py|java` must contain go, javascript-or-js, python-or-py and java. Files under `content/learn/{go,javascript,nodejs}/` are skipped. Then make all the modifications and deletions listed above. Confirm with `grep -rn "blog-utils\|blog-nav\|blog-labels\|lib/prep\|components/prep\|\"/blogs" src` that nothing remains.
- [ ] **Step 4:** Run `npm run learn:test`, `npm run type-check`, `npm run lint` and `npm run build`. All must be green, and the build output must list `/learn`, `/learn/[subject]`, `/learn/[subject]/[lesson]` and `/interview` as static (○ or ●). Then run `npm run start` and check:
  - `curl -sI localhost:3000/blogs` gives 308 to `/learn`.
  - `curl -sI` on one published old post URL gives 308 to its lesson.
  - `curl -sI` on one draft old URL gives 307 to its subject page.
  - `curl -sI localhost:3000/interview/dsa/two-sum` gives 307 to `/learn/dsa`.
  - `curl -s localhost:3000/sitemap.xml | grep -c /learn/` returns a non-zero count.
- [ ] **Step 5:** Commit `feat(learn): wire up nav, redirects and sitemap; remove /blogs and prep engine`.

## Done when

`npm run build` is green on `feat/learn-hub`. `/learn` shows the subject shelves with working search and chips. `/interview` shows the map with Byte. The already-rewritten distributed-systems lessons are live, and every old URL resolves in one hop. Then the content plans start with Go.
