# Interview Prep — Design

Date: 2026-12-05 · Status: awaiting owner approval · Scope of this doc: the **platform** plus the **pilot content**. Later content batches (rest of DSA, LLD, HLD, migrating the other sections) each follow this doc and get their own plan.

## 1. Intent

The owner is not interested in a blog. The Knowledge Hub (`/blogs`, 184 Markdown articles, 516 hand-kept diagram files) becomes an **interview-prep platform** for everyone who prepares: kids, students, freshers and experienced engineers. Two ways in:

- **Freedom:** a catalogue where any article can be opened and read, always.
- **Guidance:** an opt-in, game-like roadmap per section that walks the reader through chapters in order and remembers progress in the browser.

Success: a reader with no background can open a DSA problem and understand it from the first sentence; a reader who opts into the game has a clear "where am I, what's next" on every visit; the content folder is tidy, checked by the build, and easy to add to.

## 2. Goals, non-goals, anti-goals

**Goals**
- Sections: DSA, LLD, HLD, Databases, Networking, Distributed systems & infra, API design, Security, Languages (Go, JavaScript/Node.js now; Java and Python later).
- DSA: the important problems, not a fixed count: every core pattern covered by the 4–6 problems that best teach it, about 90 in total (platform ships with "Start here" + one pilot chapter of 6–8 problems), each with 2–3 approaches, a line-by-line step player, a full written explanation per approach, code in 5 languages, and a check.
- LLD: problem breakdowns with solutions in Java, Python, C++, JavaScript and Go.
- HLD: **every core concept**, plus the most-asked problem breakdowns (not hundreds of scenarios).
- A catalogue of everything, and a winding-path roadmap game per section.
- A clean content system that replaces today's folders, PNG duplicates and ad-hoc rendering.

**Non-goals**
- No accounts or server-side progress: progress lives in `localStorage` only.
- No CMS or in-browser editor.
- No comments, voting or community features in this platform. The old DB-backed interview board (`src/app/interview/community`, `contribute`, `moderation`, `old_interview.tsx`, `src/app/api/interview`, and its Turso tables) **moves to `/community`, still hidden behind a redirect as it is today**; its code and data stay intact and untouched.
- No company "asked at" tags anywhere.

**Anti-goals (failure even if it works)**
- Explanations that read as AI-written: bullet-only sections, filler, hype, invented anecdotes ("our $2.3M Black Friday outage"), adjectives instead of numbers.
- Explanations that assume knowledge: any term used before it is explained.
- Copying text, diagrams or code from AlgoMaster, Hello Interview or anywhere else. Their pages are references for **structure, depth and tone only**; every word, diagram and solution here is original.
- Blocking reading. Nothing a reader asks to open is ever refused.
- Migrated articles that are the old text in a new folder. Every existing article is **rewritten** to this doc's style and format before it is published in a section; old text is source material, not output.

## 3. Constraints

- Next.js 15 App Router, TypeScript strict, the existing `.dst` design system in `src/app/site.css` (tokens `--bg`, `--raise`, `--line`, `--acc`…; light theme via `html.light .dst`), Manrope / JetBrains Mono.
- Render Markdown with the existing pipeline: `react-markdown` + `remark-gfm` + `rehype-raw` + `rehype-slug` + `rehype-highlight`, `gray-matter` for frontmatter. No MDX, no new Markdown compiler.
- Pages are static (built at build time) for speed and SEO.
- The production build must not need Python: step recordings are produced locally and committed.
- Privacy-first like the rest of the site: nothing about reading or progress leaves the browser.
- `prefers-reduced-motion`: the avatar does not bob or walk, the step player does not autoplay.

## 4. Approaches considered (decided: A)

- **A. Markdown + a few markers (chosen).** Article prose is plain Markdown in the existing renderer; short block markers place the structured parts (`::solution`, `::trace`, `::quiz`, `::diagram`). Structured data lives in real files next to the article, so code can be run and checked. Chosen because it keeps the current renderer, adds no dependency, and every structured part is testable.
- **B. MDX.** More flexible, but a new compiler, JSX mixed into writing, and it replaces a renderer that already works.
- **C. Database + admin editor.** Edits without redeploy, but loses git history and review, and means building an editor for content written by one author.

## 5. Decisions made with the owner

**Reading and the game**
- Every article is readable from the catalogue, search or a shared link, always.
- The first time someone visits `/interview`, we ask whether they are preparing for interviews. Yes → the roadmap game is on. No → catalogue only. The answer is saved in the browser and can be changed any time from **Settings** (`/settings`, a new "Interview prep game" switch).
- In the game, finished stops and the current stop are links. Stops ahead show their **title only**: no link, and their URLs are not in the roadmap's markup.
- A chapter finished outside the game (read via the catalogue) is recorded as done but stays locked on the path until the reader reaches it; when they do, it is already ticked.

**Roadmap look: B, the winding path with an avatar.** One road per section, one stop at a time; a small character stands on the current stop and walks to the next when it unlocks. No world map. Each section has its own path and its own progress; following one section never locks another.

**A stop is a chapter, not an article.** DSA chapters are patterns (Arrays & Hashing, Two Pointers, Sliding Window, Stack, …) with 6–12 problems; concept sections group 3–8 related articles per stop. The next stop unlocks when every article in the current stop is marked done. Each section's first stop is **Start here** (basics in the same voice: what an array is, what O(n) means; for LLD/HLD the equivalent foundations).

**Finishing an article (both options chosen):**
- Every article ends with a short **check** (2–3 multiple-choice questions). A wrong answer shows the explanation and allows another try.
- **Mark as done** becomes available once the check is answered correctly.
- DSA problems add a solve step: hints and solutions can be hidden behind a reveal, and the reader confirms **I solved it** before Mark as done.
- With the game off, the check and the button still appear and still record progress; nothing is locked.

**DSA problem page** (wireframe v3 approved), top to bottom:
1. Breadcrumb (Interview › DSA › chapter) and "problem k of n in this stop"; contents list on the left.
2. Title, difficulty, pattern. **No company tags.**
3. Understanding the problem: restated with a concrete example; constraints, each paired with what it means for the solution.
4. For each of 2–3 approaches, simplest first:
   - **Intuition** — an everyday picture before any term (see §6).
   - **Algorithm** — numbered steps.
   - **Step player** — code on the left with the current line lit; variables on the right with changed ones marked; a drawing of the data (array cells with pointers, hash map, stack/queue, linked list, tree, grid, graph); **a plain-words sentence for each step** under them; controls: back, play/pause, forward, scrub, speed, step count.
   - **Code tabs** — Python, Java, C++, JavaScript, Go.
   - **Walkthrough on the example** — the dry run told step by step in prose, plus a table where it helps.
   - **How the code works** — the important lines explained one by one, with why each is there.
   - **Why it's correct** — the short argument, in plain words.
   - **Edge cases.**
   - **Complexity** — time and space with variables defined, whether it's optimal, and why the next approach exists.
5. Check yourself → (hints/solution reveal) → I solved it → Mark as done.
6. Previous / next problem.

**Step player recordings.** Each solution's **Python** version is run on the page's example input with a line tracer (`sys.settrace`), recording for every executed line: line number, the variables in scope, which changed. The step sentence comes from **one sentence pattern per line**, filled with that step's real values (e.g. line 5: *Compare {s[i]} in "{s}" with {c}*), plus hand-written sentences for the moments that matter (a mismatch, a pointer jump). The recording is a committed JSON file; the browser only plays it back. Animation follows Python only; the written solutions have all five languages.

**HLD breakdown structure** (Hello Interview–style, original content): requirements (functional, non-functional with real targets such as latency, availability, read/write ratio, and an out-of-scope list with a one-line reason each) → core entities → API (one code block per endpoint) → high-level design, one step per requirement, each with a diagram and a numbered flow → deep dives headed by the hard question, each going bad → good → great with costs stated → final design → what's expected at mid, senior and staff level, in the interviewer's voice.

**LLD breakdown structure:** requirements → entities → class diagram → design patterns used and why → code in the five language tabs → extensions and follow-ups.

**Concept articles** (Start here, HLD concepts, Networking, Databases, Languages…): explain → example → diagram where it helps → pitfalls → check.

**URLs**
- Hub: `/interview`. Section: `/interview/<section>` (path + catalogue for that section). Article: `/interview/<section>/<slug>`.
- The app bar's "Interview" link points here; the current `/interview → /blogs` redirect in `next.config.ts` is removed.
- **Transition (owner's decision): the old Knowledge Hub stays online at `/blogs` until each article is rewritten.** An old article redirects to its new page the day its rewrite is published; until then it is served as today. Site search covers both new and not-yet-moved old articles. When the last article moves, `/blogs` itself redirects to `/interview` and the old code and `data/` folders are deleted.
- Once moved, `/blogs/<topic>/<category>/<slug>` redirects (permanent) to the matching new article, or to its section when the article was dropped or merged. A redirect map is part of the content system. Each rewritten article's frontmatter lists the old path(s) it replaces (`replaces:`); the redirect map is built from those.
- "Free downloads" (today on `/blogs#downloads`, data in `RESOURCE_COLLECTIONS`, component in `src/app/blogs/BlogsClient.tsx`) moves as-is to the `/interview` hub; `/resources` and `/blogs#downloads` point there.
- Footer "Knowledge Hub" becomes "Interview prep".

## 6. Writing standard (binds every article, now and in later batches)

- **Written for someone starting from zero:** a kid, a student, a fresher. Experienced readers must not feel talked down to.
- **Paragraphs, not bullet lists.** Each idea is told with its reason. Lists and tables only where they genuinely help (numbered algorithm, dry-run table, requirement lists, comparison).
- **An everyday picture before any term**; every term explained the first time it appears; short sentences; the "why" said out loud at each step.
- "You" for the reader, "we" while designing; "I" only in the interviewer's voice in HLD level expectations.
- Real numbers and back-of-envelope maths instead of adjectives; trade-offs stated with their cost.
- No filler, hype, invented stories or "In this article we will…".
- Reference voice (agreed sample, Longest Common Prefix intuition): *"Imagine you write each word on its own strip of paper and stack the strips neatly… slide your finger down the first column… the code just does what your finger did."*
- Every existing article is rewritten to this standard; duplicates and filler are dropped; the two banking articles become HLD case studies.

## 7. Content system

**Layout** (replaces `data/blogs` and `data/diagrams`):

```
content/interview/
  sections.yaml                 # section order, titles, blurbs
  <section>/
    path.yaml                   # ordered stops: {id, title, articles: [slug…]}
    <slug>/
      index.md                  # frontmatter + prose with markers
      quiz.yaml                 # 2–3 questions: prompt, options, answer, why
      diagrams/*.mmd            # Mermaid sources; SVG made at build
      images/*                  # only real images (screenshots, photos)
      solutions/<approach>.{py,java,cpp,js,go}   # DSA / LLD
      tests.yaml                # DSA: inputs → expected outputs
      traces/<approach>.json    # DSA: committed step recordings
      steps.yaml                # DSA: sentence pattern per line + key-moment sentences
content/redirects.yaml          # old /blogs path → new path or section
```

**Frontmatter** (validated): `title`, `description`, `section`, `kind` (`problem` | `design` | `concept`), `difficulty` (DSA/design), `pattern` (DSA), `updated`, `order` hint optional.

**Markers** in `index.md` (each on its own line):
- `::trace{approach=vertical}` — the step player for that approach.
- `::solution{approach=vertical}` — the five-language code tabs.
- `::diagram{name=flow}` — the SVG built from `diagrams/flow.mmd`.
- `::quiz` — the check (one per article, at the end).
Markers are turned into components by a small remark plugin feeding the existing renderer.

**Build-time content step** (a script run before `next build`, also runnable alone):
- Reads `content/interview`, validates frontmatter, `path.yaml` and `quiz.yaml`, and fails the build on: an unknown marker, a missing file a marker names, a slug listed in two stops or none, a broken internal link, an old `replaces:` path that doesn't exist in `data/blogs`, or one claimed by two articles.
- Renders Mermaid to SVG (dark and light), cached by content hash. *(Builder's call, recorded: rendering needs a headless browser that may not run on Vercel, so the SVGs are produced locally like traces and committed under `diagrams/`; the build only checks each `.mmd` has a current SVG.)*
- Writes a JSON index (sections, stops, articles, titles, descriptions) used by the catalogue, the path, search and the sitemap.
- For DSA: `npm run prep:verify` runs every language's solution against `tests.yaml`. *(Builder's call, recorded: all five languages must pass on the author's machine before an article is published; the Python, Java, C++, Node and Go toolchains are required locally. It is not part of the Vercel build.)*
- `npm run trace <section>/<slug>` (local only) re-records `traces/*.json` from the Python solution.

The old `src/lib/blog-utils.ts`, `/api/diagrams` and `data/` folders stay during the transition and are removed only after the last article has moved.

## 8. Pages and components

- `/interview` — hub: first-visit opt-in prompt; a row per section with progress dots and "continue" (game on) or the section list (game off); search into the catalogue; Free downloads.
- `/interview/<section>` — the winding path (game on) and the full catalogue of that section (always), filterable by difficulty/pattern for DSA.
- `/interview/<section>/<slug>` — article page per §5; contents list; check; done button; prev/next within the stop; "Back to the path" when the game is on.
- Site search (`Navbar` search) indexes interview articles in place of blog articles.
- Settings gains the "Interview prep game" switch and a "Reset interview progress" action.
- Progress store: `localStorage` key `dst.prep.v1` → `{ game: boolean | null, done: { [section/slug]: timestamp }, solved: {…}, quiz: {…} }`. Corrupt or unknown data is ignored without breaking pages.
- Reduced motion and keyboard: the step player is fully keyboard-driven (←/→ step, space play); the path is a list for screen readers.

## 9. Pilot content shipped with the platform

Writing this content is **in scope** for the platform plan, to the full standard of §5–§6 (not a template plus one example).


- DSA **Start here** (arrays, strings, hash maps, Big-O in plain words).
- One full DSA chapter of 6–8 problems (Arrays & Hashing), each with every part of §5, traces, five languages and checks.
- One HLD concept article and one LLD breakdown in the new format, to prove those page kinds.
- Redirects only for the old articles the pilot rewrites; every other old article stays live at `/blogs`.

The owner reviews the pilot pages before the remaining batches are written.

## 10. Left to the builder

- Exact component split, the remark plugin's shape, and the progress-store module API.
- The avatar's drawing (original, simple, on-palette; not a known game character) and the path's exact curve and spacing, within the approved wireframe.
- Mermaid rendering library choice for build-time SVG, provided it runs in Node at build and adds no client JS.
- Chapter list and order for DSA (standard pattern progression) and the exact problem list (about 90, chosen for coverage of each pattern rather than a target number), original wording throughout.
