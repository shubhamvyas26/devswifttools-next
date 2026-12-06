# Knowledge Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Topic map on `/blogs` with `/interview/*` redirected to it, site-consistent blog layout, and a style-guided cleanup of the 184 posts.

**Architecture:** Server components read `data/blogs` via `src/lib/blog-utils.ts`. A pure label helper feeds both the map and the pages. Content cleanup = a Node lint/fix script plus model rewrites of the posts it ranks worst, one commit per topic.

**Tech Stack:** Next.js 15 App Router, TypeScript, react-markdown, mermaid-cli (dev, run once via `npx`).

**Spec:** `docs/superpowers/specs/2026-12-06-knowledge-hub-design.md`

## Global Constraints
- Do not cut technical depth from prose. Code: keep only teaching snippets (≈10–30 lines); kept examples become `code-tabs` in Go, Java, Python, JavaScript; SQL/bash/YAML/config stay single.
- No `/blogs/...` URL changes; folder names stay as they are.
- Prep engine code and `content/interview` stay in the repo (`prebuild` still runs `prep:check`).
- Mermaid is never shipped to the browser; diagrams are committed SVGs.
- Checks follow repo style: `node --experimental-strip-types <file>.check.ts` with `node:assert`.
- Token budget: no whole-file dumps; read files with offsets; rewrite only lint-flagged posts.

## Review Focus
- A topic folder with no posts must not render an empty map stop (Task 1 test).
- Unknown folder names fall back to `formatName`, never `undefined` (Task 1 test).
- `/interview/<section>/<slug>` deep links redirect too, not just `/interview` (Task 2 verify).
- Emoji stripping must not touch code blocks or inline code (Task 4 test).
- An SVG-swapped image must fall back to PNG if the SVG is missing (Task 5 verify).

---

## Phase 1: Map + redirect

### Task 1: Labels + topic map
**Files:**
- Create: `src/lib/blog-labels.ts`, `src/lib/blog-labels.check.ts`, `src/components/blog/TopicMap.tsx`
- Modify: `src/app/blogs/page.tsx`, `src/app/blogs/BlogsClient.tsx` (use `label()` instead of `formatName`), `package.json` (`"blog:test"` script)

**Interfaces:**
- Produces: `label(folder: string): string` — explicit map first, else `formatName(folder)`.
- Produces: `topicStops(s: BlogStructure): { id: string; title: string; count: number; categories: { id: string; title: string }[] }[]` — drops topics with 0 posts.
- Produces: `<TopicMap stops={...} />` server component; each stop links to `/blogs/<topic>`.

- [ ] Step 1: write `blog-labels.check.ts`: `label('aPI_design_&_application_protocols') === 'API design & protocols'`; `label('concurreny_patterns') === 'Concurrency patterns'`; `label('sQL') === 'SQL'`; `label('dSA') === 'DSA'`; `label('HLD') === 'HLD'`; `label('some_new_thing') === 'Some New Thing'`; `topicStops({a:{x:[]}, b:{y:[{slug:'s',title:'t'}]}})` has length 1, id `'b'`, count 1.
- [ ] Step 2: run `node --experimental-strip-types src/lib/blog-labels.check.ts` → fails (module missing).
- [ ] Step 3: implement `blog-labels.ts`. Label map covers every folder from `find data/blogs -mindepth 1 -maxdepth 2 -type d`.
- [ ] Step 4: rerun → passes. Add `"blog:test"` script.
- [ ] Step 5: `TopicMap.tsx`: copy the winding-path SVG geometry from `src/components/prep/Path.tsx`; drop `useProgress`/`stopStates` and the avatar; static stops with label + post count. Render it at the top of `/blogs`.
- [ ] Step 6: `npm run type-check` clean; `/blogs` shows the map in light and dark mode (dev server). Commit `feat(blogs): topic map and clean labels`.

### Task 2: Redirect interview → blogs
**Files:** Modify `next.config.ts` (redirects), `src/components/common/Navbar.tsx:35,154,171`, `src/app/sitemap.ts:22-26`, `src/app/page.tsx` (any `/interview` link).

- [ ] Step 1: replace the `/interview/*` and `/community*` entries with `{ source: '/interview', destination: '/blogs', permanent: true }` and `{ source: '/interview/:path*', destination: '/blogs', permanent: true }`; `/community` and `/community/:path*` → `/blogs`. Remove the `prepRedirects` spread if it targets `/interview` paths.
- [ ] Step 2: remove Interview entries from the navbar (3 places) and the prep block from the sitemap (drop the `getPrep` import if unused).
- [ ] Step 3: verify: `npm run build` passes; `curl -sI localhost:3000/interview/dsa/two-sum | grep -i location` → `/blogs`; `grep -rn '"/interview' src/components src/app/page.tsx` → nothing. Commit `feat: send interview traffic to knowledge hub`.

## Phase 2: Layout

### Task 3: Blog pages on the site frame
**Files:** Modify `src/app/blogs/page.tsx`, `src/app/blogs/[topic]/page.tsx`, `src/app/blogs/[topic]/[category]/page.tsx`, `src/app/blogs/[topic]/[category]/[slug]/page.tsx`, `src/components/blog/BlogMarkdownRenderer.tsx`, `src/components/blog/TableOfContents.tsx`, `src/app/site.css` (blog rules under `.dst .post`).

**Interfaces:** Consumes `label()` (Task 1), `PageFrame`/`PageHead` from `@/components/common/PageHead`, `Footer`.

- [ ] Step 1: wrap all four pages in `<div className="dst"><PageFrame>…</PageFrame><Footer/></div>` like `src/app/interview/page.tsx`; titles via `label()`.
- [ ] Step 2: article: text column `max-width: 72ch`; TOC sticky right column ≥1100px, hidden below; one style each for figure+caption, table (scroll on overflow), callout (`> **Note:**` blockquote), code block. Reuse site CSS variables only, no new colours.
- [ ] Step 3: verify on dev server, 375px and 1440px, light and dark, on one HLD and one Database post: no horizontal page scroll, TOC links jump. `npm run type-check`. Commit `feat(blogs): site layout for knowledge hub`.

## Phase 3: Content

### Task 4: Style guide + lint script
**Files:** Create `docs/blog-style.md`, `scripts/blog-lint.mjs`, `scripts/blog-lint.check.mjs`.

**Interfaces:**
- Produces: `fixText(md: string): string` (exported) — strips emoji from headings and prose outside fenced/inline code; normalises frontmatter keys to `title, description, date, readtime, tags`.
- Produces: `score(md: string): { phrases: number; ascii: number; noAlt: number; codeHeavy: number; total: number }` — `codeHeavy` = 1 when code lines exceed prose lines.
- Produces: `parseTabs(src: string): { language: string; code: string }[]` in `src/lib/code-tabs.ts` — JSON array (legacy) or nested ``` fences; renderer uses it for `code-tabs` blocks.
- CLI: `node scripts/blog-lint.mjs --fix` rewrites files with `fixText`; `node scripts/blog-lint.mjs --report` writes `total<TAB>path`, worst first, to `docs/blog-queue.tsv`.

- [ ] Step 1: write `docs/blog-style.md` (≤1 page): voice, heading pattern, callout syntax, frontmatter, diagram rule (Mermaid `.mmd` → SVG, never ASCII), banned phrases in a fenced `banned` block (e.g. "Let's dive in", "In conclusion", "In today's fast-paced", "delve", "game-changer", "It's worth noting", "Whether you're", "seamless", "robust"). The script reads that block.
- [ ] Step 2: write check: `fixText('## 🚀 Intro\n```\n🚀\n```')` returns `## Intro` heading and keeps the emoji inside the fence; `score("Let's dive in\n┌──┐")` → `phrases ≥ 1, ascii ≥ 1`; `score('![](x.png)').noAlt === 1`.
- [ ] Step 3: run check → fails; implement; run → passes.
- [ ] Step 4: `--fix` on all posts; `git diff --stat` touches only frontmatter/emoji lines (spot-check 3 diffs). `--report` writes queue. Commit `chore(blogs): style guide, lint, mechanical fixes`.

### Task 5: Diagram SVGs
**Files:** Create `scripts/render-diagrams.sh`, `scripts/mermaid-theme.json`; output `*.svg` next to each `.mmd`; Modify `src/components/blog/BlogMarkdownRenderer.tsx` img handler.

- [ ] Step 1: confirm which tree the renderer serves (`resolveImagePath` in `src/lib/blog-utils.ts:266`): `public/diagrams` or `data/diagrams` via `/api/diagrams`. Render only that tree.
- [ ] Step 2: script runs `npx -y @mermaid-js/mermaid-cli -i X.mmd -o X.svg -b transparent -c scripts/mermaid-theme.json` per `.mmd`; theme uses neutral greys readable on both backgrounds.
- [ ] Step 3: img handler prefers `.svg` when `diagramExists(svgPath)`, else original `.png`.
- [ ] Step 4: verify 3 diagram-heavy posts in light and dark. Commit `feat(blogs): themed svg diagrams`.

### Task 6..N: Rewrite batches (one task per topic: HLD, LLD, database, then the rest)
**Files:** posts in that topic listed in `docs/blog-queue.tsv` with `total > 0`; new `.mmd`/`.svg` for replaced ASCII diagrams.

- [ ] Step 1: for each queued post: rewrite prose to `docs/blog-style.md`; keep every heading's substance, prose word count within ±10% (`wc -w` outside fences); trim code to teaching snippets and convert each to a `code-tabs` block (Go, Java, Python, JavaScript).
- [ ] Step 2: replace each ASCII diagram with a `.mmd` + rendered `.svg` and an image with alt text.
- [ ] Step 3: `node scripts/blog-lint.mjs --report` shows the topic's posts at `total 0` (or listed exceptions). Dev server renders each changed post.
- [ ] Step 4: commit `content(<topic>): rewrite to house style`. Stop and report token use after each topic.
