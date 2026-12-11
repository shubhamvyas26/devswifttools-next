# DevSwiftTools vs Jellykit: tool page design and layout (2026-12-11)

**How this was made.** I opened jellykit.site and localhost:3000 side by side at 1440×900 and 390×844. I used the same pages on both: the home page, JSON Formatter, Image Compressor (empty, then with the same 1.1 MB PNG loaded) and Merge PDF. I counted Jellykit's catalogue from its sidebar and ours from `TOOL_GROUPS`. The theme (colours, type, warm accent, light default) stays as it is. Everything below is about layout and behaviour.

The question asked was: *would a person using this tool enjoy the layout, and is fullscreen a good idea?*

---

## 1. The one-paragraph verdict

Jellykit feels like an **app**. Each tool fills the screen: header, workspace, settings panel and status bar, with no page scroll while you work. Ours feels like a **web page with a tool in it**. You see the site nav, breadcrumb, a large H1, a row of buttons, the tool card, then the guide, so the tool gets about 70% of the first screen on desktop and about 40% on a phone. Our tools often do as much work as theirs. We lose on **space, settings placement, the state after a file is loaded, and good defaults**. We win on **trust, depth beyond tools, and character**. Most of the fix is in three shared files, because about 520 tools render through `src/app/tools/[slug]/Tool.tsx`, `Workbench.tsx` and `ToolBits.tsx`.

---

## 2. What I saw, side by side

| | Jellykit | DevSwiftTools |
|---|---|---|
| Shell | App shell: fixed left sidebar (≈400px at 1440), compact tool header, full-height workspace, status bar. The guide scrolls below the workspace. | Site shell: top nav, centred container (~1140px), breadcrumb, large H1 + description, Load sample / Pin / Docs buttons, then the Workbench card, then the guide. |
| Space for the tool, first screen, desktop | ~100% of the area right of the sidebar | ~70% of the viewport height, and we don't use the full width |
| Space for the tool, first screen, phone | ~85% (title truncated to one line; settings hidden behind a "Details" button) | ~40% (header, H1, three full-width buttons and two rows of chips come first, and output is pushed below the fold) |
| Settings | Right **inspector panel** with segmented buttons and toggles (Indentation: 2 / 4 / Tab; Sort keys; JSON Lines; Beautify / Minify) | A **chip row** above the panes. On image tools this becomes slider + select + a raw number box labelled "Max width px (0 = keep)" |
| Views of the result | JSON: **Raw · Tree · Table · Schema · YAML · CSV** tabs over the same document | JSON: Formatted · Minified · Keys A→Z · Keys Z→A (all text) |
| File tool, empty | One large centred drop zone: "Drop an image to compress", Choose file, "or paste ⌘V", "Your files stay on this device" | Split panes: a dashed drop zone on the left, an empty "Results appear here" pane on the right |
| File tool, file loaded | **Before/after slider** filling the workspace. Inspector shows ORIGINAL 1.0 MB → OUTPUT 92 KB → **SAVINGS 91%**. Status bar: "1.0 MB → 92.0 KB (−91%)". Download sits in the header. | File list on the left (mostly empty space). Small result card on the right with 9 lines of wrapping mono text: "kept the original: re-encoding made it larger (PNG is lossless; choose WebP or JPEG…)". The status bar says "Ready". |
| Default output | JPEG 75%, so a PNG shrank 91% | "Same as original", so the same PNG shrank **0%** and the user has to read a paragraph to learn why |
| Primary action | Always in the top-right of the tool header (Export / Download / Merge) | Inside the output pane header. Scrolls away. |
| Getting started | "Open" and "Sample" sit beside the editor. The placeholder says "or press ⌘O". | "Load sample" is up in the page header, away from the editor |
| Finding another tool | Sidebar with category counts, **Related** popover beside the title, ⌘K | Mega-menu, ⌘K, sibling list at the bottom of the page |
| Home page | A dashboard for returning visitors (Quick actions, Recent files, Your tools, Most used, Common tasks) **next to a column of 12 sponsor ads** | A 13,800px marketing page: hero, paste box, demos, catalogue, privacy, learn, contribute |
| Fullscreen | No browser fullscreen. The layout fills the viewport. | Real fullscreen only in the PDF presentation and games |

---

## 3. Fullscreen: when it helps

**Short answer: don't put a fullscreen button on every tool.** What users want is **room**. They don't want the browser chrome gone. Jellykit never calls the Fullscreen API: its workspace simply takes the whole viewport. Browser fullscreen hides the tab bar, address bar and dock, so the user can't paste from another tab or drag in a file from Finder. Those are the two things they came to do.

So use three levels, picked by tool type:

| Tool type | Examples | What the user wants | Give them |
|---|---|---|---|
| **Editors**: text in, text out, often long | JSON / XML / YAML / SQL / HTML formatters, Diffchecker, regex tester, Markdown, Mermaid, CSV studio, json-to-* converters | Many lines of input and output at once, side by side | **Full window width and height by default** (edge to edge, panes scroll inside, the page doesn't) + an Edit · Split · Output view switch. The site nav bar is replaced by the compact tool header (focused by default, item 6). *This is the biggest win in this doc.* |
| **Visual file tools**: the result is a picture | Image compress / resize / crop / convert, PDF editor / viewer / annotate, photo tools | A big, zoomable look at the result | Full window width and height by default. Add **browser fullscreen on the preview only** (double-click or ⤢ on the canvas) to inspect detail. |
| **Glanceable / timed** | Timer, stopwatch, Pomodoro, metronome, clocks, PDF presentation, typing test, games | Readable from across the room, nothing else on screen | **Real browser fullscreen** button (we already do this in `PdfViewer` and `GameFrame`). Extend it to the timers and the typing test. |
| **Small forms** | Calculators, unit / currency converters, UUID / password generators, hashes, case converter, counters | A clear answer in two seconds | **No fullscreen; keeps the normal site nav.** A compact centred card. A full-height workspace would make a 3-field calculator look empty and broken. Results appear beside or under the inputs, large. |

**User's-eye check.** A developer pastes a 2,000-line JSON response. Today they see about 25 lines on a laptop and scroll the page *and* the editor. With a full-window workspace they see about 40–45 lines in two panes that are each ~700px wide, not ~560px, with nothing else to scroll. Long lines stop wrapping, and the output sits next to the input, not below it. A user converting °F to °C would be annoyed by a full-screen empty canvas, which is why small forms are excluded.

---

## 4. What to change, in priority order

Effort is S (an hour or two), M (a day) or L (several days). "Shared" means one edit reaches most tools.

### P0: fix what makes a tool feel broken or cramped

**Status (2026-12-12, branch feat/tool-shell):** done: items 1–7 and 6b. Focused tool shell with a tools sidebar (rail, phone drawer), compact sticky header with Related, full-window workbench with an Input · Split · Output switch, folding options panel, file tools with one drop zone, then an Add files / Replace file dialog and a before/after view with Original · Output · Saved, and Image Compressor defaulting to WebP with size presets. All 32 hand-built tools checked at 1440 and 390. Deferred: AVIF output (browsers cannot encode it from canvas), and table-view (CSV) tools keep their own option bar.

1. **Smart output default for image compression** (S). "Same as original" on a PNG gives a 0% saving and a paragraph of apology. Default to WebP. Keep PNG only when the image has transparency *and* the user picked it. Always show a saving. *A user who drops a PNG and gets "kept the original" decides the tool doesn't work and leaves.*
2. **After a file loads, the result takes the workspace** (M, shared: `FileResults` in `ToolBits.tsx`). Single-file image results: a before/after slider filling the pane. Show **Original → Output → Savings** as three large numbers, not wrapped mono text. Multi-file: a grid of result tiles with a "Download all (.zip)" button. Hide the file list once files are in (a small "+ Add files" link is enough).
3. **One centred drop zone when empty** (S, shared: `FileDrop` + `Workbench layout`). Before any input, file tools show a single large drop zone with "or paste ⌘V" and the privacy line, not two half-empty panes. Split only once there is something to show.
4. **Workbench fills the window by default: full width and full height** (M, shared: `Workbench.tsx` + the tool page container). On editor and file tools the workspace leaves the centred ~1140px container and runs edge to edge (about 16–24px gutters), and the panes take `calc(100dvh − site header − tool header − status bar)` with a minimum of about 420px. A 1440 laptop gets about 1400px of tool instead of 1140, and a 27" screen gets everything instead of half. The panes scroll inside themselves, so the page never scrolls while you work. Only the tool goes full width. The guide below goes back to the centred reading column, because 2,000px lines of prose are unreadable. Small-form tools keep the compact centred card (§3).
   - **View switch for two-pane tools** (Jellykit: ✎ | ◫ | 👁): Edit only · Split · Output only, as a segmented control in the tool header. One pane can take the whole width when that is what you need, such as a long diff or reading a preview. On phones this same switch *is* the Input / Output tab (item 11).
5. **Compact tool header** (M, shared: `ToolHeader.tsx`). Replace breadcrumb + 60px H1 + description + button row with one ~64px row: category label above the tool name (Jellykit's pattern), Pin ☆, Related, and on the right the **primary action** (Copy / Download / Export / Merge) and the privacy badge. Keep the H1 text (smaller) for SEO. Move the long description into the guide. When the page scrolls, the row sticks so Download stays reachable.
6. **Focused by default, no toggle** (M, shared). On editor and visual file tools the site nav bar is **not shown**. The compact tool header (item 5) is the only bar at the top: our `>_` logo mark (links home), category + tool name, Pin, Related, then the view switch, primary actions, the privacy badge, a ⌘K search button and a ☰ menu that opens the full site nav as a drawer. Nothing is lost, because every site link is one click away in ☰ or ⌘K, and the tool gets the whole window. Every `/tools/*` page uses this shell, small-form tools included (they keep a compact card instead of the full-height workspace). Non-tool pages (home, learn, blog, interview) keep the normal site nav. Mockups: `docs/mockups/tool-json-formatter.png`, `docs/mockups/tool-image-compressor.png`. With the sidebar (item 6b), the logo, ⌘K and the site links move into it, and ☰ is only needed on phones.

6b. **Tools sidebar on every tool page, small forms included** (M, shared, new component). The aim is to show people our other tools without taking the room the tool needs. Mockups: `docs/mockups/tool-sidebar-open.png`, `docs/mockups/tool-sidebar-collapsed.png`.
   - **Open: 248px.** From the top: logo + wordmark + « collapse; "Find a tool ⌘K" (opens the palette); **Pinned**; **Recent** (localStorage, 5 max); **All tools**, with the 8 sections, their counts and coloured icons. The current tool's section is expanded to show its first ~6 tools plus "All N →", with the current tool highlighted and scrolled into view. The other sections expand on click. At the bottom: Learn · Interview · Blog · ☰ More.
   - **Collapsed: 56px rail.** Logo, ⌘K, and the 8 section icons. Hover or click a section icon to get a flyout of its tools. » expands the rail again.
   - **Default state: open on screens ≥1280px wide, collapsed to the rail below that.** The user's own choice is saved in localStorage and wins after that. This works because the right options panel folds away on editor tools (item 7): with sidebar open and options folded, each JSON pane is still ~860px at 1440. Below 1280 the rail keeps the tools one hover away.
   - **Phones:** no rail. ☰ in the tool header opens the same sidebar as a drawer.
   - **Small-form tools** (calculators, converters) have spare width, so the sidebar is *always open* there. These are also the tools most people arrive at from Google, so that's where discovery matters most.
   - **Cost:** zero Worker requests. The catalogue (`SITE_TOOLS`) is already in the ⌘K palette bundle. Links use the house `Link` (no prefetch). Don't preload anything on hover.
   - Keeps the "Related" popover and the inspector's "Next step" chips. The sidebar is for browsing; those two are for the next action.

### P1: settings and views

7. **Settings move to a right panel that folds into a 48px strip** (M, shared: `FormPane` / `ArgField` already describe every option). Mockups: `docs/mockups/tool-options-collapsed.png`, `docs/mockups/tool-options-open.png`.
   - **Folded (strip):** ⚙ Options · ✓ Validation · → Next step icons, plus « to unfold. Clicking an icon opens that section as a **floating card over the output** (it doesn't push the panes). Esc or a click outside closes it.
   - **Unfolded:** the full 300px panel, as in `tool-json-formatter.png`.
   - **Default:** *folded* on editor tools, because their options are set once and rarely touched, and every pixel goes to the text. With the sidebar open, each JSON pane is ~860px at 1440, against ~575px with a full panel. *Unfolded* on file tools (image, PDF), where the settings drive the result (format, quality, Original → Output → Saved) and the user tweaks them while watching the preview. The user's choice is remembered per tool type in localStorage.
   - The validation result is always visible without the panel, in the status bar ("● Valid · 58 lines").
   - Panel layout when unfolded: grouped under small headings ("Format", "Quality", "Size"). Use **segmented buttons for choices with 5 or fewer options**, toggles for booleans, and presets in place of raw numbers. Example: "Max width px (0 = keep)" becomes `Original · 4096 · 2560 · 1920 · 1280 · Custom`. Narrower screens: keep the chip row for tools with 3 or fewer options and use a **"Settings" bottom sheet** for the rest. Avoid Jellykit's bug: its Max dimension buttons overflow the panel at 1440px. Let segmented rows wrap.
8. **Status bar states the outcome** (S, shared). Use "1.0 MB → 92 KB (−91%)", "Valid JSON · 214 lines · 6.1 KB", "3 PDFs · 42 pages". Avoid "Ready" and "0 B in". Keep `NetCount` on the right; it is our proof of privacy.
9. **Start actions inside the editor** (S, shared). Put Open file and Sample in the editor's own tab row, and show the shortcut in the placeholder: "Paste JSON here, drop a .json file, or press ⌘O". Remove "Load sample" from the page header.
10. **Views, not variants, for data tools** (M per tool). The JSON Formatter output becomes Formatted · Minified · **Tree** · **Table** · YAML · CSV. The converter logic already exists in json-to-yaml and others, and `components/tools/table/TableOutput` can render Table. Keep "Sort keys" as an inspector toggle, not two tabs. Do the same for CSV (Table · Raw · JSON) and YAML (Formatted · JSON · Tree).
11. **Phone layout** (M, shared). One-line tool header (title truncates, actions become icons). Input and Output become **tabs** in one pane, not stacked, so the result is never below the fold. Settings go in a bottom sheet behind a "Settings" button. Target: the tool gets ≥80% of the first screen (now ~40%).
12. **Related popover** (S). A "Related" button beside the title opens the sibling tools now buried at the bottom (`ToolSiblings`). One click to the next step, for example compress → resize → convert.

### P2: returning users

13. **"Your tools" on the home page** (M). If localStorage has pins or recents, show one row of them right under the hero, before the paste box. First-time visitors see today's page. Zero Worker requests: it is all client storage (see the Cloudflare budget note).
14. **Keyboard shortcuts** (S, shared). ⌘O open, ⌘↵ run (tools with a Run step), ⌘S download, ⌘⇧C copy. List them in a "?" popover.
15. **Recent / Pinned in ⌘K** (S). When the palette opens empty, show pinned and recent tools before search results.

### Deliberately not copied

- **Jellykit's sidebar as it is.** It is ~400px and always open, which costs about 28% of a 1440 screen, and it appears on every page. We take the idea in a narrower form (item 6b): 248px, collapsing to a 56px rail on laptops, and only on tool pages. Learn, blog and interview keep their own layouts.
- **Dark-by-default, the generic dashboard look, and the sponsor wall.** We keep our theme.
- **Language switcher (i18n).** High cost and a separate project. Not a layout issue.

---

## 5. Where we are stronger

1. **Privacy is shown, not just claimed.** Jellykit shows a green "Local" pill. We *count* network requests since your last edit and show the number (`NetCount`), and "Runs in this tab" links to how to check it in DevTools. Jellykit needs a banner warning that "sites with similar names aren't affiliated", so trust is clearly a live issue in this space. Our proof is the better answer.
2. **No ads.** Half of Jellykit's home page at 1440px is 12 sponsor cards ("Your brand here"). Our home page has none. This is part of the brand and a reason to keep it that way.
3. **More than tools.** Learn hub (Go, JS, Node, DSA, system design, DevOps…), interview prep with shared answers and voting, quiz, blog, resume builder, Diffchecker, arcade. Jellykit has tools and a blog. We give a developer a reason to come back that isn't "I need to convert a file".
4. **Universal paste on the home page.** Paste *anywhere* on the page or drop a file, and it is detected (JSON, SQL, CSV, JWT, Excel, PDF, image, video) and routed to the tools that fit. Jellykit has a "Universal drop" box. Ours also takes typed or pasted text with auto-detect, and it sits right on the landing page.
5. **Character.** The editorial hero type, warm accent and light default read as a product with a point of view. Jellykit's dark shadcn-style shell looks like many tool sites.
6. **Guides on every tool.** Both sites have intro, steps and FAQs. Ours are enforced: `micro.check.ts` fails if a tool lacks a guide. Ours also explain *why* (for example, why re-encoding a PNG can grow it), not just *what*.
7. **Request budget discipline.** No prefetch, no polling, about 3 Worker requests a visit. Any change in this doc must keep that (all of it is client-side).

## 6. Where Jellykit is weak, and we should not copy it

- Its sidebar eats ~400px of every tool page at 1440. Collapsing it is manual.
- The inspector's segmented control overflows its panel (Max dimension `…1280 | 8…` is cut off at 1440×900).
- On phones the tool title truncates ("JSON Format…").
- The home page is half advertising, and the "only official site" banner up top makes visitors worry about scams before they use anything.
- The tool pages carry no learning path: you format JSON and there is no next step.

## 7. Tool coverage (brief; details in `docs/tool-gaps-2026-12.md`)

| Area | Jellykit | Us (unique tools, aliases excluded) |
|---|---|---|
| Developer + security | 134 + 36 | Code & data 121 + Web & security 58 |
| Images + files | 100 + 17 | Images & files 86 |
| PDF | 64 | 65 |
| Text | **69** | **37** ← biggest gap |
| Design | 45 | 35 |
| Media | 41 | 41 |
| Utilities + business + social | 91 + 32 + 33 | 76 (calculators & everyday) |
| **Total** | 551 | ~519 (624 pages with aliases) |

The counts are close. The real gaps are **text tools** (extractors, line tools, cleaners), **social / business** (post makers, invoice variants) and **design**. `tool-gaps-2026-12.md` already lists the candidates.

---

## 8. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | **Rebuild as a Jellykit-style app shell** (permanent sidebar, every page full-height) | Most "app-like". Rewrites the site shell, hurts learn and blog, costs width, and in practice it is a reskin. Rejected. |
| **B** | **Keep the site shell; upgrade the shared tool frame** (compact header, viewport-height Workbench, inspector / bottom sheet, results that take the workspace, focused (no site nav) by default, fullscreen only where §3 says) | Three shared files reach ~520 tools. The theme stays. Hand-built tools (Diffchecker, PDF, resume) opt in one at a time. **Recommended.** |
| C | Polish tools one by one | Low risk, but 500+ pages never get there and they drift apart. Rejected. |

Recommended order: P0 items 1–6 as one branch (shared frame + image defaults), check on 3 tools (JSON Formatter, Image Compressor, Merge PDF) at 1440 and 390, then roll out. After that, P1, then P2.

## 9. Left to the builder

- Exact breakpoints for inspector vs chip row vs sheet (suggested: ≥1200 / 768–1199 / <768).
- Which hand-built tools (`src/app/tools/*/`) adopt the new header first: suggested Diffchecker, then the PDF tools.
- The guide stays below the workspace: scroll past the status bar to reach it, in the centred reading column.
- Before/after slider: build it on the canvas or with two stacked `<img>`s and a clip path (the clip path is simpler).
