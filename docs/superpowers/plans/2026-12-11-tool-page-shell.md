# Tool Page Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every `/tools/*` page becomes a full-window workspace: tools sidebar on the left (folds to a rail), a compact tool header and no site nav bar, the work area filling the window, and a right options panel that folds to a strip. File tools get one big drop zone and a result view that takes the workspace (before/after for images), and the image compressor defaults to WebP.

**Architecture:** The shell lives in the shared files every tool already renders through: `src/app/tools/layout.tsx` (sidebar + hiding the site nav), `ToolHeader.tsx` (compact header), `Workbench.tsx` (fill, view switch, options panel) and `ToolBits.tsx` (drop zone, results). The ~520 registry tools come through `src/app/tools/[slug]/Tool.tsx`. The 33 hand-built tools inherit most of this through `Workbench`/`ToolHeader`. Pure decisions (sidebar tree, default open states, saved prefs) go in one node-testable module, `src/lib/tools/shell.ts`.

**Tech Stack:** Next.js 15 App Router, React, TypeScript strict, plain CSS in `src/app/site.css` (scoped under `.dst`), node `--experimental-strip-types` checks with `node:assert/strict`.

**Spec:** `docs/jellykit-design-comparison-2026-12.md`: P0 items 1–7, including 6b. Mockups in `docs/mockups/` (`tool-options-collapsed.png` is the target look, `tool-image-compressor.png` is the file-tool target).

## Global Constraints

- Theme unchanged: use existing tokens (`--bg --raise --raise-2 --line --line-2 --ink --mute --dim --acc --ok`), Manrope and JetBrains Mono. No new colours except the 8 section icon tints from the mockup.
- Cloudflare budget: **zero new Worker requests**. No fetches, no polling, no hover preloads. Links use `@/components/common/Link` (lint bans `next/link`). The catalogue comes from `SITE_TOOLS`, already in the bundle.
- Privacy-first: nothing is sent anywhere. Prefs live in localStorage only.
- Sidebar: 248px open, 56px rail. Open by default at viewport ≥1280px, rail below that. Drawer below 768px. The saved user choice wins.
- Options panel: 300px open, 48px strip. Folded by default on text/editor tools, open by default on file tools. The saved choice is per kind (`text` / `file`).
- Workspace (fill mode): height `calc(100dvh - 60px header - 32px status)` with a 420px minimum. Edge to edge, 12px gaps and 16px side gutters. The guide below stays in the centred `.wrap` reading column.
- Small-form tools (`fill={false}`) keep a compact card of natural height.
- Commits carry the owner's name only: no Claude co-author trailers.
- Do not merge into main without the owner's say-so. Work on branch `feat/tool-shell`.

## Review Focus

1. **localStorage blocked or throwing** (Safari private mode, full quota): the shell must fall back to defaults with no crash. Pinned in Task 1 (`shell.check.ts`, a throwing storage stub).
2. **Alias and uncatalogued routes** (`/tools/json-validator` is an alias; `/tools/category/x` and hand-built pages may not be in `SITE_TOOLS`): the sidebar still renders, alias pages open their group, unknown paths open nothing. Pinned in Task 1.
3. **Hydration mismatch** from width- or storage-dependent open states: the server markup must not depend on either. Pinned in Task 3 (the console shows no hydration warning).
4. **Keyboard users:** the rail flyouts, the options card and the drawer must open with Enter, close with Esc and give focus back. Pinned in Tasks 3 and 5.
5. **Big images in the before/after view:** object URLs revoked, nothing re-encoded while dragging the slider. Pinned in Task 6.

---

### Task 1: Shell model and prefs (pure, tested)

**Files:**
- Create: `src/lib/tools/shell.ts`
- Create: `src/lib/tools/shell.check.ts`
- Modify: `src/lib/usage.ts` (add `recent`)
- Modify: `package.json` (append the check to `tools:test`)

**Interfaces:**
- Produces:
  - `export const SIDEBAR_W = 248, RAIL_W = 56, OPTIONS_W = 300, STRIP_W = 48, WIDE = 1280, PHONE = 768`
  - `export interface SideTool { name: string; href: string; current: boolean }`
  - `export interface SideGroup { id: string; label: string; href: string; count: number; open: boolean; tools: SideTool[] }`: `tools` is filled only when `open`. Aliases are excluded.
  - `export interface SideSection { id: SectionId; label: string; count: number; open: boolean; groups: SideGroup[] }`
  - `export function sidebarModel(pathname: string): SideSection[]`
  - `export function toolsByHref(hrefs: string[], limit: number): { name: string; href: string }[]`: keeps catalogue order of the input, skips unknown hrefs, caps at `limit`.
  - `export type Pane = 'sidebar' | 'options-text' | 'options-file'`
  - `export function readPref(p: Pane, store?: Pick<Storage, 'getItem'>): boolean | null`: key `dst.shell.v1` holds a JSON object `{ sidebar?: boolean, 'options-text'?: boolean, 'options-file'?: boolean }`. Returns null when unset or when storage throws.
  - `export function writePref(p: Pane, open: boolean, store?: Pick<Storage, 'getItem' | 'setItem'>): void`: swallows storage errors.
  - `export function defaultOpen(p: Pane, width: number): boolean`: sidebar → `width >= WIDE`; options-text → `false`; options-file → `width >= WIDE`.
- In `usage.ts`: `export function recent(limit: number): string[]` returns the hrefs from `dst.usage.v1`, newest `t` first.

- [ ] **Step 1: Write the failing check** `src/lib/tools/shell.check.ts`

```ts
import assert from 'node:assert/strict';
import { sidebarModel, toolsByHref, readPref, writePref, defaultOpen } from './shell.ts';

const m = sidebarModel('/tools/json-formatter');
assert.equal(m.length, 8, 'one entry per SECTIONS row');
const code = m.find((s) => s.id === 'code')!;
assert.equal(code.open, true); assert.equal(m.filter((s) => s.open).length, 1);
assert.equal(code.count, 121, 'section count excludes aliases');
const fmt = code.groups.find((g) => g.id === 'formatters')!;
assert.equal(fmt.open, true); assert.equal(fmt.href, '/tools/category/formatters');
assert.ok(fmt.tools.some((t) => t.href === '/tools/json-formatter' && t.current));
assert.ok(!fmt.tools.some((t) => t.href === '/tools/json-validator'), 'aliases left out of lists');
assert.ok(code.groups.filter((g) => !g.open).every((g) => g.tools.length === 0));
// alias page opens its group, nothing marked current in the list
const alias = sidebarModel('/tools/json-validator').find((s) => s.open)!;
assert.equal(alias.groups.find((g) => g.open)!.id, 'formatters');
// unknown routes: nothing open, no throw
assert.equal(sidebarModel('/tools/category/formatters').filter((s) => s.open).length, 0);
assert.equal(sidebarModel('/tools/not-a-tool').filter((s) => s.open).length, 0);

assert.deepEqual(toolsByHref(['/tools/nope', '/tools/json-formatter'], 5).map((t) => t.href), ['/tools/json-formatter']);

const mem = new Map<string, string>();
const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
assert.equal(readPref('sidebar', store), null);
writePref('sidebar', false, store); assert.equal(readPref('sidebar', store), false);
assert.equal(readPref('options-file', store), null, 'prefs are per pane');
const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
assert.equal(readPref('sidebar', broken), null); writePref('sidebar', true, broken); // no throw
mem.set('dst.shell.v1', '{not json'); assert.equal(readPref('sidebar', store), null);

assert.equal(defaultOpen('sidebar', 1440), true); assert.equal(defaultOpen('sidebar', 1100), false);
assert.equal(defaultOpen('options-text', 1920), false); assert.equal(defaultOpen('options-file', 1440), true);
console.log('shell.ts: checks passed');
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --no-warnings --experimental-strip-types src/lib/tools/shell.check.ts`
Expected: FAIL, `Cannot find module './shell.ts'`.

- [ ] **Step 3: Implement `shell.ts` with the signatures above, and `recent(limit)` in `usage.ts`**

`sidebarModel`: walk `SECTIONS` → `TOOL_GROUPS` filtered by `section` → non-alias rows. The current group is the one whose rows (aliases included) contain `pathname`. Import from `@/data/site-tools` with a relative `.ts` path, as the other checks do. `readPref`/`writePref` default `store` to `globalThis.localStorage` and guard with try/catch.

- [ ] **Step 4: Run it to see it pass**

Run: `node --no-warnings --experimental-strip-types src/lib/tools/shell.check.ts`
Expected: `shell.ts: checks passed`.

- [ ] **Step 5: Add the check to `tools:test`, then run `npm run tools:test && npm run type-check`.** Expected: all pass.

- [ ] **Step 6: Commit** `feat(tools): shell model and saved prefs for sidebar and options panel`

---

### Task 2: Image compressor defaults

**Files:**
- Modify: `src/lib/tools/image.ts:170-182` (`compress`)
- Test: `src/lib/tools/micro.check.ts` (in the `pixels.ts / image.ts / files.ts` block, after `const I = await import('./image.ts')`)

- [ ] **Step 1: Write the failing assertions**

```ts
const cz = I.TOOLS['image-compress'] as import('./types.ts').FileTool;
assert.deepEqual(cz.args![1], ['Format', 'WebP', 'select:WebP|JPEG|AVIF|PNG|Same as original']);
assert.deepEqual(cz.args![2], ['Max size', 'Original', 'select:Original|4096|2560|1920|1280|800']);
```

- [ ] **Step 2: Run it** with `node --no-warnings --experimental-strip-types src/lib/tools/micro.check.ts`. Expected: FAIL on the Format default.

- [ ] **Step 3: Change `compress.args` to the values above.** `num('Original', 0)` already yields 0 (keep size), so `fitMax` needs no change. Add `AVIF: 'image/avif'` to `MIME` if it's missing. Where the browser can't encode AVIF (the encoded blob's type isn't `image/avif`), fall back to WebP and add the note "AVIF not supported by this browser, saved as WebP". Keep the "kept the original" branch for files that can't shrink.

- [ ] **Step 4: Run** `npm run tools:test`. Expected: pass. Also confirm the guide for `image-compress` in `src/data/guides/` no longer says "Same as original" is the default (`grep -rn "Same as original" src/data/guides src/data/tool-guides.ts`), and update the wording if it does.

- [ ] **Step 5: Commit** `fix(image-compress): default to WebP and offer size presets so a PNG actually shrinks`

---

### Task 3: Tools layout with sidebar; site nav hidden on tool pages

**Files:**
- Create: `src/components/tools/ToolSidebar.tsx`
- Modify: `src/app/tools/layout.tsx`
- Modify: `src/app/site.css` (new `.tool-shell`, `.tside*` rules next to the `.tool-page` block at ~line 462)

**Interfaces:**
- Consumes: Task 1's `sidebarModel`, `toolsByHref`, `readPref`, `writePref`, `defaultOpen`, `SIDEBAR_W`, `RAIL_W`, `WIDE`, `PHONE`; `pinned()` and `recent()` from `@/lib/usage`.
- Produces:
  - `export function ToolSidebar(): JSX.Element` (client)
  - Window event `'dst:sidebar'` (no detail): toggles the drawer below 768px, or open/rail above that. Task 4's ☰ button dispatches it.
  - Layout markup: `<div className="dst tool-shell" data-side="open|rail">` wrapping `<ToolSidebar/>` and `<div className="tool-main">`.

- [ ] **Step 1: Layout.** `tools/layout.tsx` renders `.tool-shell` → `ToolSidebar` + `.tool-main` (holds `.tool-page`, children, `ToolSiblings`, the spacer and `Footer`, as today). CSS: `body:has(.tool-shell) header.top{display:none}` hides the site nav. Keep the Navbar mounted, because the ⌘K palette and `recordUse` live there. Update the layout's comment (it says "no sidebar").

- [ ] **Step 2: Sidebar markup** per `docs/mockups/tool-sidebar-open.png`, top to bottom:
  - logo + `devswift<b>tools</b>` linking `/`, and a « button;
  - "Find a tool ⌘K" button that runs `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))` (the Navbar listener opens the palette);
  - **Pinned** (`toolsByHref(pinned(), 5)`) and **Recent** (`toolsByHref(recent(6).filter(h => h !== pathname), 5)`), each hidden when empty;
  - **All tools**: sections with icon, label, count. The open section lists its groups; the open group lists its tools, the current one with `aria-current="page"` and scrolled into view on mount;
  - footer links Learn `/learn`, Interview `/interview`, Blog `/blog`, ☰ More (opens the palette).
  - Section icons and tints: code `{}` `#f3e3da/#a8532f`, web `⌁` `#dfe9f5/#2f5f9e`, design `◐` `#efe3f3/#7a3f8e`, text `T` `#fbf0d6/#8a6200`, pdf `▤` `#f7dfdf/#a33`, files `▣` `#dff1e7/#1d7a4c`, av `♪` `#e3e7f7/#3d4fa0`, utility `±` `#eee/#555`. Dark theme: reuse `--raise-2` backgrounds with the same glyph colours.
  - Pinned, Recent and the open state are read in a `useEffect` after mount, never during render.

- [ ] **Step 3: Rail and drawer.**
  - **Rail** (`data-side="rail"`, 56px): logo, ⌘K, the 8 section icons, ». A section icon opens a flyout (absolute, 248px) listing that section's groups. It opens on click or Enter and closes on Esc, outside click or route change, and returns focus to the icon. Use `aria-expanded` and `aria-controls`.
  - **Drawer** (<768px): the sidebar is off-canvas, and `'dst:sidebar'` slides it in over a backdrop. Esc or a backdrop click closes it.
  - **Small-form pages** (`.tool-main:has(.wb:not(.fill))`, which exists after Task 5) show the sidebar open at ≥768px whatever the pref says. Do this with a CSS rule, because those tools have spare width and get the most search traffic (spec item 6b).
  - **Defaults:** the server renders `data-side` absent. CSS media queries decide the default (`@media (min-width:1280px)` open, else rail, `<768px` hidden). After mount, apply `readPref('sidebar')` if it's not null. « and » set `data-side` and call `writePref`.

- [ ] **Step 4: Verify in the browser** (`npm run dev`, Chrome DevTools at 1440×900, 1100×800 and 390×844, on `/tools/json-formatter`, `/tools/json-validator` and `/tools/category/formatters`):
  - `getComputedStyle(document.querySelector('header.top')).display === 'none'`;
  - the sidebar width is 248 at 1440 and 56 at 1100, and hidden at 390;
  - ⌘K from the sidebar opens the palette;
  - clicking « then reloading keeps the rail; clearing `dst.shell.v1` brings the default back;
  - Tab reaches the rail icons, Enter opens the flyout, Esc closes it and focus returns to the icon;
  - the console has no hydration warning;
  - the Network panel shows no requests on hover or sidebar clicks other than the navigation itself.

- [ ] **Step 5: Run** `npm run lint && npm run type-check`. Expected: clean.

- [ ] **Step 6: Commit** `feat(tools): tools sidebar with rail and drawer; tool pages drop the site nav bar`

---

### Task 4: Compact tool header

**Files:**
- Modify: `src/components/tools/ToolHeader.tsx`
- Modify: `src/app/site.css` (`.tool-head` rules ~lines 469–475)

**Interfaces:**
- Consumes: the `'dst:sidebar'` event (Task 3); `SITE_TOOLS`, `categoryHref`, `docsHref`.
- Produces: the same `ToolHeaderProps` as today (no caller changes). `description` and `tail` stay accepted but are rendered only as the `title` attribute of the `h1`. Only the header shows the privacy badge (Task 5 turns off the Workbench copy).

- [ ] **Step 1: Markup.** One 60px row, sticky at top, full width of `.tool-main`:
  - left: a ☰ button (shown <768px only, dispatches `'dst:sidebar'`); then `<small>` with the group label linking `categoryHref(groupId)`, above `<h1>` with the title (17px/800);
  - then Pin (existing `PinButton`) and **Related** (popover listing `ToolSiblings`' list: same group, non-alias, max 12, plus "All N →" to the category; Esc or outside click closes);
  - right: `actions`, Load sample (when `onSample`), Docs, then `<LocalBadge/>` (import from `Workbench.tsx`).
  - The breadcrumb and the `.claim` paragraph are removed. The full description already appears in the guide section below.

- [ ] **Step 2: CSS.** `.tool-page:has(.tool-head)` loses its 20px top padding and its decorative `::before` glow on tool pages. `.tool-head` becomes `position:sticky; top:0; z-index:20; height:60px; background:var(--raise); border-bottom:1px solid var(--line)`. On phones the title truncates with an ellipsis and the Pin/Related/Docs labels become icon-only (`aria-label` kept).

- [ ] **Step 3: Verify** at 1440 and 390 on `/tools/json-formatter`, `/tools/image-compress` and `/tools/diffchecker`: the header is 60px, the title is one line, Related opens and closes with the keyboard, and ☰ opens the drawer on a phone. `document.querySelectorAll('h1').length === 1`.

- [ ] **Step 4: Run** `npm run lint && npm run type-check`.

- [ ] **Step 5: Commit** `feat(tools): compact sticky tool header with Related popover`

---

### Task 5: Workbench fills the window, Input · Split · Output switch, options panel

**Files:**
- Modify: `src/components/tools/Workbench.tsx`
- Create: `src/components/tools/OptionsPanel.tsx`
- Modify: `src/app/site.css` (`.wb` block ~line 478)
- Modify (one-line `fill={false}`): `src/app/tools/{currency-converter,unit-converter,uuid-generator,password-generator,timestamp-converter,unix-timestamp,timezone-converter,cron-expression,color-converter}/Tool.tsx` (only those that render `<Workbench`; check with `grep -l "<Workbench" src/app/tools/<name>/Tool.tsx`)

**Interfaces:**
- Consumes: Task 1's `readPref`, `writePref`, `defaultOpen`, `Pane`.
- Produces, new optional `WorkbenchProps` (existing callers unaffected):
  - `fill?: boolean` (default `true`): full-window workspace. `false` keeps today's card.
  - `options?: React.ReactNode`: rendered in the right `OptionsPanel`. Absent → no panel.
  - `optionsKind?: 'text' | 'file'` (default `'text'`): picks the pref `options-text` / `options-file`.
  - `badge` now defaults to `false` (the header shows it).
- `export function OptionsPanel({ kind, children }: { kind: 'text' | 'file'; children: React.ReactNode }): JSX.Element`. Strip state: a 48px column with ⚙ (`aria-expanded`) and ». Clicking ⚙ opens the content as a floating card (`.opt-card`, 300px, positioned over the right pane, not pushing panes). Esc or an outside click closes it and focus returns to ⚙. » unfolds it into a 300px docked column, « folds it back, and both call `writePref`. The server render is the strip. After mount, apply `readPref(...) ?? defaultOpen(..., innerWidth)`.

- [ ] **Step 1: Fill layout.** With `fill` and `layout !== 'free'`: `.wb.fill` breaks out of `.wrap`, full `.tool-main` width with 16px side gutters and no outer border/radius. `.wb-panes` height is `calc(100dvh - 60px - 32px - var(--wb-bar, 0px))` with `min-height:420px`, panes scroll internally, and the page doesn't scroll until the guide. Measure the bar's real height into `--wb-bar` with a ResizeObserver, or keep the bar a fixed 52px; the second is simpler, so pick it if the bar never wraps at ≥1280.

- [ ] **Step 2: View switch.** When `layout === 'split'` and `fill`, append a segmented control to the bar: `Input · Split · Output` (`role="radiogroup"`). It sets `data-view` on `.wb-panes`, and CSS hides the first or second pane child. Default `split`. Below 768px the default is `output` when the output pane has content, else `input`, and the control is always shown. This replaces stacking on phones.

- [ ] **Step 3: OptionsPanel** as specified, and Workbench renders it after `.wb-panes` content when `options` is given (`.wb-body{display:flex}` holding panes + panel).

- [ ] **Step 4: Small forms.** Add `fill={false}` to the hand-built small tools listed above. In `[slug]/Tool.tsx`, TextView passes `fill={!form && !t.noInput}` (generators and form tools stay compact). Those pages also cap the card at `max-width: 880px`, centred.

- [ ] **Step 5: Verify** at 1440×900:
  - `/tools/json-formatter`: `.wb` bottom equals `innerHeight` minus the status bar ±2px, and `document.scrollingElement.scrollTop === 0` while typing;
  - each pane is ≥800px with the sidebar open and the options folded (`tool-options-collapsed.png`);
  - the view switch hides the right pane;
  - `/tools/uuid-generator` keeps a compact card;
  - at 390×844 the view switch shows Input/Output and the editor fills ≥80% of the first screen.

- [ ] **Step 6: Run** `npm run lint && npm run type-check && npm run tools:test`.

- [ ] **Step 7: Commit** `feat(tools): full-window workbench with view switch and folding options panel`

---

### Task 6: Registry tools: options into the panel; file tools get a drop zone and a big result

**Files:**
- Modify: `src/app/tools/[slug]/Tool.tsx` (`Bar`, `TextView`, `FileView`)
- Modify: `src/components/tools/ToolBits.tsx` (`FileDrop`, `FileResults`, new `Compare`)
- Modify: `src/app/site.css` (`.drop`, `.results`, new `.compare`, `.stat3`)

**Interfaces:**
- Consumes: `Workbench` `options` / `optionsKind` / `fill` (Task 5).
- Produces:
  - `FileDrop` gains `compact?: boolean`: a single row with file chips (name, size, ✕), `+ Add files` and Clear. No list, no drop-empty block. The whole workspace is still a drop target (`onDragOver` on `.wb`).
  - `FileResults` gains `sources?: File[]`. When `files.length === 1`, both blobs are images and `sources?.length === 1`, it renders `<Compare before={sources[0]} after={files[0]} />` filling the pane, otherwise today's grid.
  - `export function Compare({ before, after }: { before: Blob; after: FileOut }): JSX.Element`: two stacked `<img>`s, the after image clipped with `clip-path: inset(0 0 0 X%)`. The handle is a draggable divider (pointer events, plus ←/→ keys at 2% steps, `role="slider"`, `aria-valuenow`), with corner labels "Original · {TYPE} {size}" and "{TYPE} · {size}" and a ⤢ button calling `requestFullscreen` on the stage. Object URLs are made in `useMemo` and revoked on unmount or change. Dragging changes only CSS.
  - `export function Stat3({ before, after }: { before: number; after: number })`: ORIGINAL / OUTPUT / SAVED (or GREW, in `--err`) in large type, using `fmtBytes`.

- [ ] **Step 1: TextView options.** When `!form` and the tool has `args`, `Bar` no longer renders `ArgField`s (`inBar` false). TextView passes `options={<div className="fields">{args.map(ArgField…)}</div>}` with `optionsKind="text"`. Modes (`Tabs`) and the state chip stay in the bar.

- [ ] **Step 2: FileView.** Let `roomy = !!t.accept && !t.paste && !form`. When `roomy`:
  - no files: `layout="one"` with a single large `FileDrop` (title "Drop {files|a file} here", Choose button, "or paste ⌘V", "Opened in this tab, never uploaded");
  - with files: `layout="one"`, the pane head holds `<FileDrop compact …/>`, and the body is `<FileResults sources={files} …/>`;
  - args go to `options` with `optionsKind="file"`. A single-image result also puts `<Stat3/>` at the top of the options content.
  Non-roomy file tools (paste, form) keep today's split.

- [ ] **Step 3: Paste an image anywhere on a roomy image tool.** A `paste` listener on `document` takes `clipboardData.files` when the focus isn't in a text field, and adds them via `setFiles`.

- [ ] **Step 4: Verify** on `/tools/image-compress` with a generated 1600×1000 PNG (the script from the comparison session: canvas → `toBlob` → `DataTransfer` → `input.change`):
  - the empty state is one drop zone;
  - after load the Compare view fills the pane;
  - the options panel is open with ORIGINAL/OUTPUT/SAVED, and SAVED is >50% with WebP;
  - dragging the slider triggers no new `run` (add a temporary `console.count` and remove it after);
  - ←/→ move the handle;
  - two files show the grid with "Download all (.zip)";
  - `/tools/pdf-merge`, `/tools/image-resize` and `/tools/csv-to-json` (table view) still work.
  Run `npm run tools:test && npm run lint && npm run type-check`.

- [ ] **Step 5: Commit** `feat(tools): options in the side panel; file tools get one drop zone and a before/after result`

---

### Task 7: Hand-built and formatter tools pass, build check

**Files:**
- Modify as needed: `src/components/formatters/FormatterView.tsx`, `src/app/tools/diffchecker/Tool.tsx`, `src/app/tools/{json-to-typescript,json-to-yaml,yaml-to-json,regex-tester,mermaid-editor,md-to-html}/Tool.tsx`
- Modify: `docs/jellykit-design-comparison-2026-12.md` (add a "Status" line under P0: done items and anything deferred)

- [ ] **Step 1: Formatter options.** Move each formatter's chip-row options (indent stepper, Auto, Smart) into `options` on its `Workbench` (`optionsKind="text"`). Keep the state chip in the bar.

- [ ] **Step 2: Sweep.** Open every hand-built tool listed by `grep -rl "<Workbench" src/app/tools src/components/formatters` at 1440 and 390. Fix only layout breakage: overflowing bars, panes that rely on the old fixed height, double privacy badges. Diffchecker has its own layout, so check that it fills the window and its toolbar fits. Write any tool you defer into the doc's Status line.

- [ ] **Step 3: Production build.** `npm run build`, expected success. Then `npm run start` and, on `/tools/json-formatter`, confirm the Network panel shows one document request plus static assets per visit, with no `?_rsc=` prefetches from the sidebar (per the Cloudflare budget memory: ~3 Worker requests per visit).

- [ ] **Step 4: Commit** `fix(tools): fit formatter and hand-built tools to the new shell`
