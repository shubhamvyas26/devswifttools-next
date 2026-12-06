# Learn hub and interview map

Date: 2026-12-06 · Branch: `feat/learn-hub` (never merged into `main`) · Status: draft, awaiting approval
Supersedes: `2026-12-06-knowledge-hub-design.md` (the `/blogs` hub).

## Why

DevSwiftTools should hold everything a developer, student or curious learner needs to learn computer science, for free: no ads, no login, no user data. The owner is about to promote the site widely, and the current `/blogs` hub is a pile of posts in uneven tone. It needs to become two clear things:

- **`/interview`**: one road through everything interviews test, walked by a small mascot.
- **`/learn`**: a catalogue of 20 subjects. Each subject has our own written lessons first, then the best free resources on the web.

Tone matters more than volume. Nothing goes on show until it reads like an engineer explaining to a colleague (`docs/blog-style.md`).

## Goals

1. `/learn`: one search box over lessons and resources, then one shelf per subject (20), with filter chips for level and format.
2. `/learn/<subject>`: an intro, lessons grouped into modules in reading order, then "Go deeper" resources.
3. `/learn/<subject>/<lesson>`: a written lesson with diagrams, multi-language code tabs, and a credit box when it builds on an outside source.
4. `/interview`: the learning map. Byte the bot stands at the last subject you read and says one line about what's next.
5. Launch subjects with full lessons: **DSA, LLD, system design, Go, JavaScript, Node.js**. Each is rewritten to house style and checked against current language and runtime versions.
6. The other 14 subjects launch as reading lists built from the verified resource catalogue.
7. Every old URL (`/blogs/...`, `/interview/...`) keeps working through permanent redirects.

## Non-goals

- Interactive learning: step players, traces, quizzes, test runners. These move to a separate project. Their **text** (explanations, solutions, diagrams) may be copied into written lessons.
- Accounts, comments, voting, community Q&A.
- Moving content to a public GitHub repo, or hosting on Cloudflare. Both come later; the layout below should make the GitHub move easy.
- Lessons for the 14 reading-list subjects.

## Anti-goals (failures even if it works)

- Showing a post whose tone hasn't been reviewed.
- Copying text from a source whose licence doesn't allow edits (ND, unlicensed, or "link only" in the catalogue).
- Breaking an indexed URL. A 404 counts as a failure; a redirect chain longer than one hop also counts.
- Sending any user data anywhere. Progress stays in `localStorage`.
- Merging this branch into `main`.

## Decisions made with the owner

| Decision | Choice |
|---|---|
| Interview vs browse | Separate URLs: `/interview` (map) and `/learn` (catalogue). No first-visit question. |
| Catalogue style | Subject shelves (A) with one search box on top (from B). Goal-based entry (C) may come later. |
| Mascot | **Byte**, the little bot: antenna blinks green when a subject is finished; gently bobs; stands still with reduced motion. |
| Content model | **Approach B**: a new subject-first layout under `content/learn/`, a new loader and new routes. All 181 existing posts migrate into it. |
| Licences | Non-commercial forever. Reuse is allowed from MIT, CC0, CC BY, CC BY-SA, and CC BY-NC(-SA). Each lesson carries its source's licence and builds on at most one main source. |
| Code in lessons | Every code example in a language-neutral lesson ships in **Go, JavaScript, Python and Java** as adjacent fenced blocks (the renderer already turns adjacent blocks into `CodeTabs`). Lessons in a language subject (Go, JavaScript, Node.js) stay in that language: a goroutine post shows Go. Short snippets that aren't runnable logic (shell commands, config, SQL, pseudo-output) are exempt. |
| Name | "Learn" at `/learn` (owner picked between Learn and Guides; assistant chose Learn because it pairs with Interview in the nav). |
| Branch | `feat/learn-hub`. Anything on it may be replaced; it never goes into `main`. |

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | Keep `data/blogs/<topic>/<category>` and map folders onto subjects with a YAML file | Least code and no URL changes, but the 11 old folders don't match the 20 subjects, so the mapping carries exceptions forever. | Rejected |
| **B** | **New `content/learn/<subject>/` layout** | More work up front (loader, routes, redirects), but folders match what learners see and it lifts cleanly into a contributor repo. | **Chosen by owner** |
| C | CMS or MDX | Adds dependencies and friction for contributors. | Rejected |

## Content layout

```
content/learn/
  subjects.yaml              order of the 20 subjects: id, title, blurb, status (lessons | reading-list)
  interview.yaml             the map: ordered stops → subject ids; the language stop lists [go, javascript, nodejs]
  <subject>/
    path.yaml                modules in reading order: - id, title, lessons: [slug, ...]
    resources.yaml           this subject's slice of the 371-resource catalogue
    <slug>.md                one lesson
    diagrams/                that subject's images (moved from public/diagrams and data/diagrams)
```

**Lesson frontmatter:**
```yaml
title: Two sum
summary: One line for shelves, search and meta description.
status: published          # or draft: drafts are built nowhere and listed nowhere
updated: 2026-12-10
level: beginner            # beginner | intermediate | advanced
source:                    # omit for original posts
  title: javascript-algorithms
  url: https://github.com/trekhleb/javascript-algorithms
  author: Oleksii Trekhleb
  licence: MIT
```

**resources.yaml entry:**
```yaml
- title: VisuAlgo
  url: https://visualgo.net/
  format: interactive       # lesson | book | course | practice | docs | interactive | paper | list
  level: beginner           # beginner | intermediate | advanced (a range uses the lower bound)
  coverage: Visual algorithm and data-structure explanations
  licence: proprietary      # SPDX id where one exists, else proprietary | unknown
  reuse: link               # link | adapt
  checked: 2026-12-08       # date link and licence were last verified
```

`reuse: adapt` is set only after the licence has been read at the source. The pasted catalogue's licence column is a starting guess, not a verdict.

## Pages

- **`/learn`**: a search box (client-side over a build-time JSON index of lesson titles and summaries plus resource titles and coverage), then filter chips (level; format: lessons, books, courses, practice), then 20 shelves. Each shelf shows lessons first, then resources, with a "→" link to the subject page. Reading-list subjects show resources only. The shelf and filter pattern should reuse `src/components/home/CatalogueFilter.tsx` where it fits.
- **`/learn/<subject>`**: title, intro, read progress ("3 of 24 read"), modules from `path.yaml` with read ticks, then "Go deeper" resources ordered beginner → advanced.
- **`/learn/<subject>/<lesson>`**: existing markdown renderer (`BlogMarkdownRenderer`, `CodeTabs`, `TableOfContents`), a credit box when `source` is set, and previous/next links following `path.yaml`, crossing module boundaries.
- **`/interview`**: the map, rebuilt from `TopicMap.tsx` (keep the road and the stop popovers). Stops are interview subjects, not all 20. The language stop asks Go / JavaScript / Node.js once and remembers the choice. Byte is an inline SVG component positioned over the last-read stop. His line comes from read progress (e.g. "LLD next. SOLID first?").
- **Nav**: "Learn" and "Interview" replace the old hub link. The site's `PageFrame`/`PageHead`/`Footer` are used throughout.

Progress uses the existing `useRead` / `ReadMarker` (`localStorage`). No new storage.

## Interview map stops (proposed order)

| # | Stop | Status at launch |
|---|---|---|
| 1 | Your language: Go / JavaScript / Node.js (owner's order: language first) | Lessons |
| 2 | DSA | Lessons |
| 3 | LLD | Lessons |
| 4 | System design | Lessons |
| 5 | Databases | Reading list (dashed stop) |
| 6 | Networking basics | Reading list |
| 7 | OS and concurrency basics | Reading list |

## Migration

1. A one-off script moves all 181 posts from `data/blogs/` into `content/learn/<subject>/`, along with their diagrams. It writes `path.yaml` drafts from the current numbering and emits an old→new URL map. Posts already rewritten and scoring 0 on the content checker (distributed-systems foundations and data groups) migrate as `published`; everything else migrates as `draft`. A draft lesson's old URL redirects (temporary, 307) to its subject page until the lesson is published. After that it points at the lesson permanently, so no old URL ever 404s.
2. The interactive prep content in `content/interview/{dsa,lld,hld}` gets its explanation and solution text copied into written lessons. Steps, traces, quizzes and test files are dropped. The prep engine code (`src/lib/prep`, prep components, `scripts/prep`) is deleted on this branch; it stays in `main`'s history for the new project.
3. Redirects: `/blogs` → `/learn`. Every old post URL → its new lesson URL. Old `/interview/<section>/<slug>` → the matching lesson. Existing entries in `data/blog-redirects.json` are rewritten to point straight at the final URL (no chains). The `/interview` → `/blogs` redirect in `next.config.ts` is removed.
4. `sitemap.ts` lists only published lessons and the subject, catalogue and interview pages.
5. `data/blogs/`, `src/lib/blog-utils.ts` and the `/blogs` routes are removed once nothing imports them. The layout's `getArticleIndex()` call moves to the new loader. Reading at build time is fine.

## Content work (after the platform)

Owner's order: **languages** (Go, JavaScript, Node.js: rewrite and update the existing 83 posts) → **DSA** → **LLD** → **HLD / system design** → **distributed systems** → the remaining subjects. The owner doesn't need to keep existing content as is: posts may be cut, merged or rewritten freely. Unreviewed posts stay `draft` and hidden.

**DSA scope:**
- A foundations module: Big-O in plain words, reading complexity off code, amortised cost, space complexity, and the core structures (arrays, strings, hash maps, stacks, queues, linked lists, trees, heaps, graphs).
- Then **50 important interview problems**, grouped by pattern: arrays and hashing, two pointers, sliding window, stack, binary search, linked list, trees, heap, backtracking, graphs, dynamic programming, intervals, greedy.
- Each problem lesson has: the problem in our own words with an example, the brute-force idea and why it's slow, the key insight, the optimal solution in Go/JS/Python/Java, time and space complexity with the reasoning, edge cases, and related problems.
- The list of 50 goes to the owner for a yes before writing starts.
- Problem statements are written fresh. LeetCode's text isn't copied (it's copyrighted), but a "practise it on LeetCode" link is fine. One commit per subject, so work can stop at any point.

For each lesson:
- Rewrite to house style.
- Replace ASCII art with diagrams or tables.
- Fact-check dates, numbers and claims.
- Check code against the current stable release of the language or runtime at the time of rewriting (e.g. Go iterators and generics, Node's built-in test runner and `fetch`, modern ECMAScript), and correct outdated advice.
- Merge duplicates. Known example: Go has two `06-` posts, and both `06-go-interfaces-deep-dive.md` and `08-interfaces.md` exist.
- In language-neutral subjects, provide every code example in Go, JavaScript, Python and Java. Each version should be idiomatic in its language, not a line-by-line port, and must compile or run.
- Run the content checker (`scripts/blog-lint.mjs` plus the broken-link check). The checker gains one rule: outside language subjects, a group of code blocks in `go|js|javascript|ts|python|java` must contain all four of go, javascript, python and java. It must score 0 before the lesson's `status` becomes `published`.

DSA has little existing material (1 post plus 11 prep lessons). The launch DSA path is the prep `path.yaml` modules (Start here, Arrays & Hashing) turned into written lessons. More modules come later.

**Resource catalogue:** the 371 entries are split into the 20 `resources.yaml` files. Duplicates are merged (seen so far: Interdb, Twelve-Factor, OpenTelemetry, Missing Semester, Software Foundations, Nand2Tetris, distsys-class, Google Engineering Practices). Every link is checked. Wrong targets are fixed: for example, "Distributed Systems for Fun and Profit" points to aphyr's class rather than book.mixu.net, and "Awesome DevOps" points to awesome-sysadmin. A small script checks that every URL answers and every entry has the required fields. Licence for any `adapt` entry is read at the source by hand. Owner's instruction: the catalogue is already well curated, so trust it. Don't research or second-guess entries; only fix what the automated link check flags.

## Constraints

- Next.js 15 App Router, TypeScript strict, Tailwind 4 / `site.css`, and the existing design tokens in `DESIGN.md` (dark first, copper accent).
- All lesson and subject pages are built ahead of time (`generateStaticParams`). No file reads at request time, so the parked Cloudflare move stays possible.
- No new dependencies unless a step can't be done without one.
- Accessibility: map stops are keyboard reachable (already true in `TopicMap`). Byte is `aria-hidden`, and his line is also visible text. Reduced motion stops the bobbing.

## Left to the builder

- Exact visual design within `DESIGN.md`. Byte's final SVG follows the approved sketch.
- Search matching (simple substring or token match is enough at this size).
- Which posts map to which subject when a folder straddles two (e.g. `software-design/concurrency-patterns` → Concurrency or LLD). Decide by content and log it in the migration output.
- Wording of Byte's lines.
