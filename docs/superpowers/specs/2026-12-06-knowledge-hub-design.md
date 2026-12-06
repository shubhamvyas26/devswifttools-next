# Knowledge Hub: map, layout, content cleanup

## Why
The interview-prep engine moves to PrepKiln (paid product). DevSwiftTools keeps the free
Knowledge Hub (184 detailed posts in `data/blogs/`). The posts are inconsistent, diagrams
are off, many read as AI-written, and they carry too much code. Length is intentional and must not shrink.
Token budget is tight: spend model effort only where a script can't do the job.

## Goals
1. A roadmap map page for Knowledge Hub topics; `/interview` points to it.
2. Blog list, category and article pages restyled to the site's `dst` look.
3. Every post follows one house style; diagrams are consistent and work in light/dark.
4. AI-sounding posts rewritten in a human voice, same depth.
5. Code only where it teaches; kept examples shown in Go, Java, Python, JavaScript tabs (user pick A, 2026-12-06). SQL/bash/YAML/config stay single. Language-specific series keep their language as first tab.

## Non-goals
- Shortening posts, adding new posts, changing URLs of existing posts.
- Deleting the prep engine code (it stays in the repo; PrepKiln reuses it).

## Anti-goals
- Posts that lose technical depth in the prose. (Trimming boilerplate code is wanted.)
- Breaking existing `/blogs/...` URLs (SEO).

## Approach (picked: A)
- **A. Style guide + script + targeted rewrite** (picked): a script fixes the mechanical
  things across all posts; the model rewrites only flagged posts, batched by topic.
- B. Hand-rewrite all 184: most even, far too many tokens, redoes posts already fine.
- C. Script only: cheap, leaves tone and diagrams broken.

## Design
### Phase 1: Map + redirect (small)
- Reuse `src/components/prep/Path.tsx` (winding path, option B of the earlier roadmap mockup).
  Stops = blog topics (`data/blogs/<topic>`), each listing its categories/posts.
  If `Path` is too coupled to prep progress, copy it to `src/components/blog/TopicMap.tsx`
  and drop progress (*my call*).
- Map renders at the top of `/blogs`, above the existing list.
- `/interview` and `/interview/*` → permanent redirect to `/blogs` in `next.config`
  (*my call*: all prep pages, since the engine leaves this site). Navbar "Interview prep"
  entries removed or pointed at `/blogs`; prep sitemap entries removed.
- Clean topic/category display names via one label map (e.g. `aPI_design_&_application_protocols`
  → "API design & protocols", `concurreny_patterns` → "Concurrency patterns").
  Folder names and URLs unchanged.

### Phase 2: Layout (small)
- `/blogs`, `[topic]`, `[category]`, `[slug]` pages use `PageFrame`/`PageHead`/`Footer`
  like the rest of the site. Article page: readable measure, TOC sidebar on wide screens,
  consistent figure, callout, table and code styles in `BlogMarkdownRenderer`.

### Phase 3: Content (batched)
- `docs/blog-style.md`: voice (plain, direct, first-person plural sparingly), no emoji,
  heading pattern, callout syntax, frontmatter fields, diagram rules, banned phrases list.
- `scripts/blog-lint.mjs`: auto-fix emoji in headings and frontmatter normalisation;
  report per post: banned-phrase hits, ASCII-diagram count, missing alt text.
  Output a ranked list → that list is the rewrite queue.
- Diagrams: one style. 136 Mermaid sources already exist in `public/diagrams/**/*.mmd` (also served via `/api/diagrams` from `data/diagrams`; builder confirms which is live)
  with PNGs. Render all `.mmd` to SVG with one site theme (mermaid-cli, dev-only, run
  offline, commit SVGs); ASCII diagrams in flagged posts become new `.mmd` files.
  Mermaid is not shipped to the browser.
- Rewrite flagged posts topic by topic, one commit per topic, so work can stop at any point.

## Left to the builder
- Exact map styling, label wording, lint thresholds, batch order (suggest HLD, LLD, Database first).

## Note
Branch `feat/knowledge-hub` is cut from `feat/interview-prep` (needs `Path.tsx`).
