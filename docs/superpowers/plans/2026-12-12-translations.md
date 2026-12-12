# DevSwiftTools Translations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every interface string (except lesson markdown) can be shown in 15 extra languages. Five of them (es, pt-BR, de, fr, ja) get pre-built, indexed URLs once translated; the other ten swap in the browser. All locale files start empty.

**Architecture:**
- English stays the source of truth: `common`/`learn-ui` live in committed JSON, while `catalogue`/`guides-*`/`tools-*` are derived from the existing data files.
- A client `I18nProvider` in the root layout loads per-namespace word lists from hashed static files and swaps text, with a head script that prevents an English flash.
- `src/app/[lang]/…` mirrors the search-worthy pages for built-ready locales and renders their content translated at build time inside a nested provider.

**Tech Stack:** Next.js 15 App Router, TypeScript, plain JSON dictionaries (no i18n library), node `--experimental-strip-types` self-check files, Cloudflare static assets via OpenNext.

**Spec:** `docs/superpowers/specs/2026-12-12-translations-design.md`

## Global Constraints

- **Locales.** Built tier: `es`, `pt-BR`, `de`, `fr`, `ja`. Swap tier: `zh-CN`, `hi`, `ko`, `ru`, `it`, `id`, `tr`, `vi`, `pl`, `nl`.
- **No English URL changes.** No page view may start costing a Worker request.
- **No downloads for English visitors.** Nothing i18n-related is downloaded when the locale is English.
- **Out of scope:** lesson markdown in `content/learn`, code, tool samples and tool output text are never translation keys. Text produced inside tool `run()` functions is out of scope.
- **Placeholders are `{name}`.** A missing var leaves `{name}` as is.
- **Glossary terms stay verbatim:** JSON, YAML, CSV, SQL, XML, HTML, CSS, Base64, JWT, UUID, regex, SHA-256, PDF, DevSwiftTools.
- **A locale is "listed"** (shown in Settings) only when `common` is 100% covered. It is **"built"** (pre-rendered, `hreflang`, sitemap) only when it is a built-tier locale with `common` and `catalogue` both 100% covered.
- **Browser language is never used.** `Accept-Language` and `navigator.language` are never read. Only `localStorage['dst.lang']` (set by the user) or the URL prefix decides the locale.
- **Missing translations fall back to English:** a missing key renders English, and a failed or slow fetch shows English after 1500 ms.
- **Lock files:** if `package-lock.json` changes, use `npx npm@10.9.2`. No new dependencies are planned.
- **Commits:** in the owner's name only, with no Claude co-author or session trailers. Work on branch `feat/i18n` (create it from `main` first; uncommitted earlier work on `main` must be committed or stashed by the owner before branching).
- **Self-checks** use the repo pattern: `*.check.ts` files with `node:assert/strict`, run with `node --no-warnings --experimental-strip-types <file>`.

## Review Focus

1. **Malformed locale JSON** (a trailing comma in `es/common.json`): `i18n:check` fails naming the file, the dictionary build treats that locale as not listed instead of crashing, and the site shows English. Test in Tasks 3 and 4.
2. **The dictionary fetch fails or the visitor is offline** on a swapped locale: text becomes visible in English after 1500 ms and is never stuck hidden. Test in Task 5.
3. **The saved locale is no longer listed** (its file was emptied, or the code was removed): it's treated as English, with no redirect and no `i18n-wait`. Test in Tasks 1 and 5.
4. **The saved locale is built but the current page isn't pre-built** (a `/learn/...` URL with `dst.lang=es`): no redirect loop. The page stays at the English URL with the chrome swapped. Test in Tasks 1 and 5.
5. **The URL prefix and the saved choice disagree** (`/es/tools/x` with `dst.lang=ko`): the URL wins for the whole page, and the saved choice is not overwritten. Test in Tasks 1 and 5.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/i18n/locales.ts` | The locale list, tiers, native names, and `Intl` tags |
| `src/i18n/core.ts` | Pure functions: `translate`, `coverage`, `readiness`, `resolveLocale`, `redirectTarget`, `localHref`, `prebuiltPath` |
| `src/i18n/source.ts` | Node-only: English namespaces from the data files and the committed English JSON, and locale file reading |
| `src/i18n/source-client.ts` | Client-safe: `sectionOf`, `toolText` |
| `src/i18n/en/common.json`, `src/i18n/en/learn-ui.json` | Hand-maintained English for the chrome and Learn interface |
| `src/i18n/<code>/*.json` | Translations, all starting as `{}` |
| `src/i18n/glossary.json` | Terms that stay verbatim |
| `src/i18n/i18n.check.ts` | Self-checks |
| `scripts/i18n-check.ts`, `scripts/i18n-todo.ts` | The validation and coverage report, and the missing-keys export |
| `scripts/i18n-build.ts` | Hashed `public/i18n/<code>/<ns>.<hash>.json` and `src/i18n/manifest.generated.ts` |
| `src/components/i18n/I18nProvider.tsx` | The context, loading, `useT`, `<T>`, `useLocale` and `useNamespaces` |
| `src/components/i18n/headScript.ts` | The inline head script source |
| `src/i18n/hand-built.ts` | Lazy imports of the hand-built tool pages, for `[lang]` |
| `src/app/[lang]/…` | Mirrored pre-built routes |

---

### Task 1: Locale config and pure core

**Files:**
- Create: `src/i18n/locales.ts`, `src/i18n/core.ts`, `src/i18n/i18n.check.ts`
- Modify: `package.json` (add `"i18n:test": "node --no-warnings --experimental-strip-types src/i18n/i18n.check.ts"`)

**Interfaces:**
- Produces:
  - `type Locale = { code: string; name: string; native: string; tier: 'built' | 'swap'; intl: string }`
  - `LOCALES: Locale[]` (15 entries, no `en`)
  - `type Dict = Record<string, string>`
  - `translate(dicts: Dict[], key: string, fallback: string, vars?: Record<string, string | number>): string`: the first dict with the key wins, otherwise `fallback`. `{name}` is replaced from `vars`, and unknown vars are left as is.
  - `coverage(en: Dict, loc: Dict): { total: number; done: number; missing: string[] }`
  - `readiness(code: string, cov: Record<string, { total: number; done: number }>): { listed: boolean; built: boolean }`
  - `resolveLocale(pathname: string, saved: string | null, listed: string[], built: string[]): { code: string; from: 'url' | 'saved' | 'default' }`
  - `redirectTarget(pathname: string, saved: string | null, built: string[], prebuilt: (enPath: string) => boolean): string | null`
  - `localHref(href: string, code: string, built: string[], prebuilt: (enPath: string) => boolean): string`: keeps `?query` and `#hash`; `/` maps to `/<code>`; external and English-only paths are unchanged
  - `prebuiltPath(enPath: string): boolean`: true for `/`, `/tools`, `/tools/*`, `/docs`, `/docs/*`, `/converters`, `/formatters`, `/generators`, `/about`, `/privacy`, `/terms`, `/settings`

- [ ] **Step 1: Write the failing checks in `src/i18n/i18n.check.ts`**

```ts
assert.equal(LOCALES.length, 15);
assert.deepEqual(LOCALES.filter((l) => l.tier === 'built').map((l) => l.code), ['es', 'pt-BR', 'de', 'fr', 'ja']);
assert.equal(translate([{ a: 'Hola {n}' }, { a: 'Hi {n}' }], 'a', 'x', { n: 3 }), 'Hola 3');
assert.equal(translate([{}], 'a', 'Hi {n}'), 'Hi {n}');
assert.deepEqual(coverage({ a: '1', b: '2' }, { a: 'x' }), { total: 2, done: 1, missing: ['b'] });
assert.deepEqual(readiness('es', { common: { total: 2, done: 2 }, catalogue: { total: 3, done: 3 } }), { listed: true, built: true });
assert.deepEqual(readiness('ko', { common: { total: 2, done: 2 }, catalogue: { total: 3, done: 3 } }), { listed: true, built: false });
assert.deepEqual(readiness('es', { common: { total: 2, done: 1 }, catalogue: { total: 3, done: 3 } }), { listed: false, built: false });
assert.deepEqual(resolveLocale('/tools/x', 'ko', [], []), { code: 'en', from: 'default' });            // RF3
assert.deepEqual(resolveLocale('/es/tools/x', 'ko', ['es', 'ko'], ['es']), { code: 'es', from: 'url' }); // RF5
assert.deepEqual(resolveLocale('/tools/x', 'ko', ['ko'], []), { code: 'ko', from: 'saved' });
const pre = (p: string) => p.startsWith('/tools');
assert.equal(redirectTarget('/tools/x', 'es', ['es'], pre), '/es/tools/x');
assert.equal(redirectTarget('/learn/go', 'es', ['es'], pre), null);                                    // RF4
assert.equal(redirectTarget('/es/tools/x', 'es', ['es'], pre), null);
assert.equal(redirectTarget('/tools/x', 'es', [], pre), null);
assert.equal(localHref('/tools/x?a=1#f', 'es', ['es'], pre), '/es/tools/x?a=1#f');
assert.equal(localHref('/learn/go', 'es', ['es'], pre), '/learn/go');
assert.equal(localHref('https://x.com/a', 'es', ['es'], pre), 'https://x.com/a');
assert.equal(localHref('/', 'es', ['es'], () => true), '/es');
assert.ok(prebuiltPath('/tools/json-formatter') && prebuiltPath('/') && !prebuiltPath('/learn/go'));
```

- [ ] **Step 2: Run `npm run i18n:test`.** Expected: FAIL (cannot find module).
- [ ] **Step 3: Implement `locales.ts` and `core.ts`** with the signatures above. `readiness` reads the tier from `LOCALES`.
- [ ] **Step 4: Run `npm run i18n:test`.** Expected: PASS, no output.
- [ ] **Step 5: Commit** `feat(i18n): locale list and core lookup, coverage and routing rules`

---

### Task 2: English sources and empty locale files

**Files:**
- Create: `src/i18n/source.ts`, `src/i18n/en/common.json`, `src/i18n/en/learn-ui.json` (both `{}` for now; component tasks add keys), and `src/i18n/<code>/{common,learn-ui,catalogue}.json` as `{}` for all 15 codes, plus `src/i18n/glossary.json` (the Global Constraints list)
- Modify: `src/i18n/i18n.check.ts`

**Interfaces:**
- Consumes: `Dict`, `LOCALES` (Task 1)
- Produces:
  - `NAMESPACES: string[]`: `common`, `learn-ui`, `catalogue`, then `guides-<id>` and `tools-<id>` for each `SECTIONS` id, in `SECTIONS` order
  - `englishDicts(): Record<string, Dict>`
  - `localeDicts(code: string): Record<string, Dict>`: reads `src/i18n/<code>/<ns>.json`; a missing file means `{}`
- **Key scheme (fixed):**
  - `catalogue`:
    - `tool.<slug>.name`, `tool.<slug>.desc` (slug = href without `/tools/`)
    - `group.<id>.label`, `group.<id>.blurb`
    - `section.<id>.label`, `section.<id>.blurb`
    - `kind.dev`, `kind.everyday`
  - `guides-<sec>`:
    - `<slug>.intro`
    - `<slug>.step.<i>`
    - `<slug>.good.<i>`
    - `<slug>.faq.<i>.q`, `<slug>.faq.<i>.a`
  - `tools-<sec>`:
    - `<slug>.in`, `<slug>.out`, `<slug>.placeholder`
    - `<slug>.arg.<i>`: label only; option lists stay English
    - `<slug>.mode.<i>`
  - The section is that of the tool's group in `TOOL_GROUPS`.

- [ ] **Step 1: Add the failing checks**

```ts
const en = englishDicts();
assert.equal(en.catalogue['tool.json-formatter.name'], 'JSON Formatter');
assert.ok(en['guides-code']['json-formatter.intro'].startsWith('Paste JSON'));
assert.equal(en['tools-data']['csv-to-json.out'], 'JSON');
assert.equal(NAMESPACES.length, 3 + 2 * 9);
for (const l of LOCALES) assert.deepEqual(localeDicts(l.code).common, {});
assert.ok(Object.keys(en.catalogue).length > 1200);
```

- [ ] **Step 2: Run `npm run i18n:test`.** Expected: FAIL.
- [ ] **Step 3: Implement `source.ts`.** It imports `TOOL_GROUPS`/`SECTIONS` from `src/data/site-tools.ts`, `TOOL_GUIDES` from `src/data/tool-guides.ts` and `MODULES` from `src/lib/tools/registry.ts`, using `.ts` extensions as `src/lib/tools/micro.check.ts` does, and reads JSON with `fs`. It's node-only: never import it from client code.
- [ ] **Step 4: Run `npm run i18n:test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(i18n): English namespaces from site data, empty locale files`

---

### Task 3: Check and todo scripts

**Files:**
- Create: `scripts/i18n-check.ts`, `scripts/i18n-todo.ts`
- Modify: `package.json`:
  - `"i18n:check": "node --no-warnings --experimental-strip-types scripts/i18n-check.ts"`
  - `"i18n:todo": "node --no-warnings --experimental-strip-types scripts/i18n-todo.ts"`
  - append `&& npm run -s i18n:test && npm run -s i18n:check` to `tools:test`
- Modify: `src/i18n/i18n.check.ts`

**Interfaces:**
- Consumes: `englishDicts`, `NAMESPACES`, `coverage`, `readiness`
- Produces:
  - `checkLocale(code: string, en: Record<string, Dict>, files: Record<string, string | null>): { errors: string[]; coverage: Record<string, { total: number; done: number; missing: string[] }> }`, exported from `scripts/i18n-check.ts`. Error kinds: `parse` (names `<ns>.json` and includes the JSON error), `unknown key`, `placeholder mismatch` (the `{x}` sets differ), and `glossary` (a term present in English, matched case-sensitively on word boundaries, is absent from the translation).
  - The CLI prints a table (locale × namespace as `done/total`, plus `listed` and `built` columns) and exits 1 only when some locale has errors.
  - `i18n:todo <code> [ns]` prints `{ "<ns>": { "<key>": "<English>" } }` for the missing keys.

- [ ] **Step 1: Add the failing checks (RF1)**

```ts
const en1 = { common: { a: 'Copy {n} JSON' } };
assert.match(checkLocale('es', en1, { common: '{"a": "x",}' }).errors[0], /common\.json/);
assert.match(checkLocale('es', en1, { common: '{"a": "Copiar {m} JSON"}' }).errors.join(), /placeholder/);
assert.match(checkLocale('es', en1, { common: '{"a": "Copiar {n} datos"}' }).errors.join(), /glossary/);
assert.match(checkLocale('es', en1, { common: '{"zz": "x"}' }).errors.join(), /unknown key/);
assert.deepEqual(checkLocale('es', en1, { common: '{}' }).errors, []);
assert.deepEqual(checkLocale('es', en1, { common: null }).errors, []);
```

- [ ] **Step 2: Run `npm run i18n:test`.** Expected: FAIL.
- [ ] **Step 3: Implement both scripts.**
- [ ] **Step 4: Run `npm run i18n:test && npm run i18n:check`.** Expected: PASS. The table shows 15 locales with every namespace at `0/N`, `listed`/`built` no, and exit 0.
- [ ] **Step 5: Commit** `feat(i18n): coverage report, translation checks and todo export`

---

### Task 4: Static dictionary build

**Files:**
- Create: `scripts/i18n-build.ts`
- Modify:
  - `package.json`: `"prebuild"`, `"predev"` and `"predev:slow"`, each `node --no-warnings --experimental-strip-types scripts/i18n-build.ts`
  - `.gitignore`: `public/i18n/` and `src/i18n/manifest.generated.ts`
  - `next.config.ts`: a `headers()` entry for `/i18n/:path*` with `Cache-Control: public, max-age=31536000, immutable`. `scripts/static-pages.ts` already turns `headers()` into `_headers`.
  - `src/i18n/i18n.check.ts`

**Interfaces:**
- Consumes: `checkLocale`, `readiness`, `englishDicts`, `localeDicts`
- Produces:
  - `buildDicts(opts: { outDir: string; manifest?: string; pseudo: boolean }): { listed: string[]; built: string[] }`, exported
  - the generated `src/i18n/manifest.generated.ts`, exporting `LISTED: string[]`, `BUILT: string[]` and `FILES: Record<string, Record<string, string>>` (listed locales only; url = `/i18n/<code>/<ns>.<sha1 first 8>.json`)
- **Invalid locales:** a locale with errors is skipped as not listed, with a console warning, and the build does not fail (RF1).
- **Pseudo-locale `en-XA`:** written only when `pseudo` is true. The CLI passes `process.env.I18N_PSEUDO === '1' && process.env.NODE_ENV !== 'production'`. Every English value becomes `⟦value⟧` (placeholders intact), and `en-XA` is listed, never built.
- **Check that `prebuild` runs** under `opennextjs-cloudflare build`: after Step 4, run `npx opennextjs-cloudflare build` once and confirm `public/i18n/` existed before `next build` started (look for the script's log line). If it didn't run, prepend the script to `build.command` in `wrangler.jsonc` instead.

- [ ] **Step 1: Add the failing checks**

```ts
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-'));
assert.deepEqual(buildDicts({ outDir: tmp, pseudo: false }), { listed: [], built: [] });
assert.deepEqual(fs.readdirSync(tmp), []);
const p = buildDicts({ outDir: tmp, pseudo: true });
assert.deepEqual(p, { listed: ['en-XA'], built: [] });
const f = fs.readdirSync(path.join(tmp, 'en-XA')).find((n) => n.startsWith('catalogue.'))!;
assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'en-XA', f), 'utf8'))['tool.json-formatter.name'], '⟦JSON Formatter⟧');
```

- [ ] **Step 2: Run `npm run i18n:test`.** Expected: FAIL.
- [ ] **Step 3: Implement `buildDicts` and the CLI wrapper.** The CLI writes to `public/i18n` and `src/i18n/manifest.generated.ts`.
- [ ] **Step 4: Run `npm run i18n:test && node --no-warnings --experimental-strip-types scripts/i18n-build.ts && cat src/i18n/manifest.generated.ts`.** Expected: PASS, and the manifest has `LISTED = []` and `BUILT = []`.
- [ ] **Step 5: Commit** `feat(i18n): hashed static word lists and build manifest`

---

### Task 5: Runtime provider and head script

**Files:**
- Create: `src/components/i18n/I18nProvider.tsx`, `src/components/i18n/headScript.ts`
- Modify:
  - `src/app/layout.tsx`: wrap the children of `<Providers>` in `<I18nProvider>`, and add `<script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />` after the font-size script
  - `src/app/site.css`: `.i18n-wait [data-i18n]{visibility:hidden}`
  - `src/i18n/i18n.check.ts`

**Interfaces:**
- Consumes: `resolveLocale`, `redirectTarget`, `translate`, `localHref`, `prebuiltPath` (Task 1); `LISTED`, `BUILT`, `FILES` (Task 4)
- Produces:
  - `I18nProvider({ children, locale?, dicts? }: { children: ReactNode; locale?: string; dicts?: Record<string, Dict> })`. Without props it resolves the locale from `location.pathname` and `localStorage['dst.lang']`, and fetches `common` plus the namespaces registered via `useNamespaces`. With props (from `[lang]` routes) it serves the given dicts to its subtree and doesn't fetch them.
  - `useT(): (key: string, fallback: string, vars?: Record<string, string | number>) => string`
  - `useLocale(): { code: string; intl: string; setLocale(code: string): void }`. `setLocale` writes `dst.lang` (or removes it for `en`), then navigates:
    - to a built locale: `location.assign(localHref(englishPath, code, BUILT, prebuiltPath))`
    - from a built URL to English or a swap locale: assigns the English path
    - otherwise: `location.reload()`
  - `useNamespaces(...ns: string[]): void`
  - `T({ k, children, vars }: { k: string; children: string; vars?: Record<string, string | number> })`: renders `<span data-i18n>`
  - `HEAD_SCRIPT: string`: self-contained, with `LISTED`/`BUILT` embedded as JSON literals. It re-implements `resolveLocale`, `redirectTarget` and `prebuiltPath` inline, so keep those three functions small in `core.ts`.
- **Head script behaviour:**
  1. It reads `dst.lang`.
  2. If `redirectTarget` is non-null, it calls `location.replace(target)`.
  3. Else, if the resolved code is not `en`, it adds class `i18n-wait` and sets `documentElement.lang`, then calls `setTimeout(() => remove i18n-wait, 1500)`.
- **Removing `i18n-wait`:** the provider removes it after the first dicts are applied, or on any fetch error (RF2).
- **Fetching:** the provider never fetches when the code is `en`, and caches fetched namespaces in a module-level Map.

- [ ] **Step 1: Add the failing checks (RF2 to RF5).** Run `HEAD_SCRIPT` in `node:vm` with a stub `localStorage`, `location` (`pathname`, `replace`), `document.documentElement` (`classList` add/remove/contains, `lang`) and a manual `setTimeout` queue. Pass `LISTED=['ko','es']` and `BUILT=['es']` via a `buildHeadScript(listed, built)` factory: `HEAD_SCRIPT` = `buildHeadScript(LISTED, BUILT)`.
  - (a) no `dst.lang`: no class, no replace
  - (b) `dst.lang='ko'` on `/tools/x`: class added and `lang` is `'ko'`; after the timers flush, the class is removed
  - (c) `dst.lang='it'` (not listed): no class
  - (d) `dst.lang='es'` on `/tools/x`: `replace('/es/tools/x')`
  - (e) `dst.lang='es'` on `/learn/go`: no replace, class added
  - (f) `/es/tools/x` with `dst.lang='ko'`: no replace, `lang` is `'es'`, and `dst.lang` is still `'ko'`
- [ ] **Step 2: Run `npm run i18n:test`.** Expected: FAIL.
- [ ] **Step 3: Implement the provider, the head script factory and the CSS.**
- [ ] **Step 4: Run `npm run i18n:test && npm run type-check`.** Expected: PASS.
- [ ] **Step 5: Browser check.** Run `I18N_PSEUDO=1 npm run dev`, set `localStorage['dst.lang']='en-XA'` and reload `/`. In the network tab there's exactly one `/i18n/en-XA/common.*.json` request. Remove `dst.lang` and reload: zero `/i18n/` requests. Stop the dev server.
- [ ] **Step 6: Commit** `feat(i18n): provider, useT/<T>, flash-free head script`

---

### Task 6: Language row in Settings

**Files:**
- Modify: `src/components/settings/SettingsPanel.tsx` (a new first section, `id="language"`), `src/i18n/en/common.json`

**Interfaces:**
- Consumes: `useLocale`, `useT` (Task 5); `LISTED` (Task 4); `LOCALES` (Task 1)
- Produces the keys `common.settings.language.title` ("Language") and `common.settings.language.desc` ("The language for menus, tools and guides. Lessons stay in English.")

- [ ] **Step 1: Implement the section.** It's a `<select className="ctl">` with `English` plus the listed locales by `native` name (`en-XA` shown as "Pseudo (dev)"). Its value is `useLocale().code` and `onChange` calls `setLocale`. The row shows even when only English is listed.
- [ ] **Step 2: Browser check.** With `I18N_PSEUDO=1`, open Settings from the sidebar and pick `en-XA`. After the reload, open Settings again: the Language title and desc are wrapped in `⟦⟧`. Pick English: no `/i18n/` requests after the reload. Stop the dev server.
- [ ] **Step 3: Commit** `feat(i18n): language picker in Settings`

---

### Task 7: Site chrome on `common`

**Files:**
- Modify:
  - `src/components/tools/ToolSidebar.tsx`
  - `src/components/common/Navbar.tsx`
  - `src/components/common/Footer.tsx`
  - `src/components/tools/ToolHeader.tsx` (buttons only)
  - `src/components/tools/Workbench.tsx`
  - `src/components/tools/ToolBits.tsx` (Copy/Download/Preview/PNG/empty placeholders)
  - `src/components/formatters/EditorLayout.tsx` (CopyButton)
  - `src/components/settings/SettingsPanel.tsx`
  - `src/components/settings/SettingsDialog.tsx`
  - `src/components/home/YourTools.tsx`
  - `src/components/home/PasteBox.tsx` (visible chrome only)
  - `src/i18n/en/common.json`
- **Keys:** `common.<component>.<what>` (`common.sidebar.allTools`, `common.header.pin`). Recurring verbs live once under `common.action.<verb>` (copy, download, loadSample, clear, close).

- [ ] **Step 1: Replace each visible string with `t('<key>', '<current English>')`** (or `<T k>` in server components), and add the key and its English to `en/common.json`. Counts use `vars` (`'{n} tools'`), never concatenation.
- [ ] **Step 1b: Numbers, dates and fonts.**
  - Relative times and dates in `YourTools.tsx`, and pasted dates in `PasteBox.tsx`, format with `useLocale().intl` (for example `Intl.RelativeTimeFormat`), and keep the user's time zone and date-format settings.
  - In `site.css`, append `"Hiragino Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR", "Noto Sans Devanagari", system-ui` to the Manrope font stack.
  - Check whether the self-hosted Manrope files cover Cyrillic and Vietnamese, and add those subset files if they're missing (no other new webfonts).
- [ ] **Step 2: Run `npm run i18n:check`.** Expected: exit 0, and `common` total equals the number of keys in `en/common.json`.
- [ ] **Step 3: Pseudo sweep.** With `I18N_PSEUDO=1` and `dst.lang=en-XA`, visit `/`, `/tools/json-formatter`, `/tools/csv-to-json`, `/tools/pdf-editor` and `/learn` at 1440px and 390px. Every chrome string is wrapped. Fix any that aren't, and fix overflow by wrapping, not smaller type.
- [ ] **Step 4: Check English is unchanged.** Remove `dst.lang`: the visible text on those five pages matches `main`, with zero `/i18n/` requests.
- [ ] **Step 5: Run `npm run type-check && npm run lint`.** Expected: no new errors. Stop the dev server.
- [ ] **Step 6: Commit** `feat(i18n): translate site chrome`

---

### Task 8: Catalogue and guides

**Files:**
- Create: `src/i18n/source-client.ts`
- Modify:
  - `src/app/page.tsx` (catalogue and section headers)
  - `src/app/tools/page.tsx`
  - `src/app/converters/page.tsx`, `src/app/formatters/page.tsx`, `src/app/generators/page.tsx`
  - the category pages that `categoryHref` points at
  - `src/components/tools/ToolHeader.tsx` (title, description, group link)
  - `src/lib/seo/tool-page.tsx` (`ToolGuide`)
  - the palette results in `src/components/common/Navbar.tsx`
  - `src/components/tools/ToolSiblings.tsx`
  - `src/i18n/i18n.check.ts`

**Interfaces:**
- Consumes: the `catalogue` and `guides-<sec>` keys (Task 2); `useT`, `<T>`, `useNamespaces` (Task 5)
- Produces:
  - `sectionOf(href: string): string` (imports only `TOOL_GROUPS`)
  - `toolText(t: ReturnType<typeof useT>, href: string, field: 'name' | 'desc', english: string): string`
- **Palette search:** it keeps matching the English `hay` and also matches the translated name when loaded.

- [ ] **Step 1: Add the failing check:** `assert.equal(sectionOf('/tools/csv-to-json'), 'data'); assert.equal(sectionOf('/tools/json-formatter'), 'code');`
- [ ] **Step 2: Run `npm run i18n:test`.** Expected: FAIL.
- [ ] **Step 3: Implement `source-client.ts`.**
- [ ] **Step 4: Run `npm run i18n:test`.** Expected: PASS.
- [ ] **Step 5: Convert the listed files.** Tool pages call `useNamespaces('catalogue', 'guides-' + sectionOf(href))`. The home page and category pages call `useNamespaces('catalogue')`.
- [ ] **Step 6: Pseudo sweep.** Check `/`, `/tools`, one category page, `/tools/json-formatter` (guide steps and FAQs wrapped) and the palette (type "json": names wrapped and still found). English is unchanged, with zero `/i18n/` requests.
- [ ] **Step 7: Run `npm run i18n:check && npm run type-check && npm run lint`.** Stop the dev server.
- [ ] **Step 8: Commit** `feat(i18n): translate catalogue and tool guides`

---

### Task 9: Tool option labels

**Files:**
- Modify: `src/app/tools/[slug]/Tool.tsx` (`Bar`, arg labels, `inLabel`/`outLabel`/`placeholder`, modes), `src/components/tools/ToolBits.tsx` (`ArgField` label, `OutputPane` label)

- [ ] **Step 1: Look labels up** with `t('<slug>.arg.<i>', english)`, `t('<slug>.out', english)` and so on, in namespace `tools-<sectionOf(href)>` registered via `useNamespaces`. Select option values stay as they are. `outLang()` in `ToolBits.tsx` must keep receiving the **English** label, so pass it separately from the display label.
- [ ] **Step 2: Pseudo sweep.**
  - `/tools/csv-to-json`: arg labels and the "JSON" header are wrapped, and the output is still syntax-highlighted.
  - `/tools/css-grid-generator`: the CSS tab is still highlighted.
  - `/tools/semver-parser`: labels are wrapped.
- [ ] **Step 3: Run `npm run i18n:check && npm run tools:test && npm run type-check`.** Stop the dev server.
- [ ] **Step 4: Commit** `feat(i18n): translate tool options and pane labels`

---

### Task 10: Pre-built routes, metadata, `hreflang`, sitemap

**Files:**
- Create:
  - `src/i18n/hand-built.ts`
  - `src/app/[lang]/layout.tsx`
  - `src/app/[lang]/page.tsx`
  - `src/app/[lang]/tools/page.tsx`
  - `src/app/[lang]/tools/[slug]/page.tsx`
  - `src/app/[lang]/docs/page.tsx`
  - `src/app/[lang]/docs/[group]/page.tsx`
  - `src/app/[lang]/{converters,formatters,generators,about,privacy,terms,settings}/page.tsx`
- Modify:
  - `src/lib/seo/tool-page.tsx`
  - `src/app/sitemap.ts`
  - `src/components/common/Link.tsx`
  - `src/i18n/i18n.check.ts`

**Interfaces:**
- Consumes: `BUILT` (Task 4); `localeDicts`, `englishDicts` (Task 2); `I18nProvider` with props, `useLocale` (Task 5); `localHref`, `prebuiltPath` (Task 1); `sectionOf` (Task 8)
- Produces:
  - `HAND_BUILT: Record<string, () => Promise<{ default: () => unknown }>>`: one `() => import('@/app/tools/<slug>/page')` per folder in `src/app/tools` except `[slug]` and `not-found`
  - `toolPageMetadata(href: string, locale = 'en', built: string[] = BUILT): Metadata`:
    - title and description from `catalogue`, with an English fallback
    - `alternates.canonical` is the locale's own URL
    - when `built` is non-empty, `alternates.languages = { en, ...each built code, 'x-default': englishUrl }`, on English pages too
- **`[lang]/layout.tsx`:**
  - `dynamicParams = false` and `generateStaticParams = () => BUILT.map((lang) => ({ lang }))`
  - It renders `<script>` setting `document.documentElement.lang`, then `<I18nProvider locale={lang} dicts={...}>`, passing `common` and `catalogue` only. Pages that need `guides-*`/`tools-*` wrap their own subtree in a second `I18nProvider` with just those namespaces.
- **`[lang]/tools/[slug]/page.tsx`:**
  - `generateStaticParams` returns, for each `lang` in `BUILT`, the `MODULE_OF` slugs plus the `HAND_BUILT` keys.
  - It renders the same tree as `src/app/tools/[slug]/page.tsx` for registry tools, or `(await HAND_BUILT[slug]()).default` for hand-built ones.
  - Its metadata is `toolPageMetadata(href, lang)`.
- **Single pages:** render the English page's default export inside the provider. Metadata comes from the new keys `common.page.<route>.title` and `.desc`, with an English fallback copied from the English page's metadata.
- **`Link.tsx`:** stays a plain `<a>`. A client wrapper applies `localHref` only when `useLocale().code` is a built locale, so English pages render exactly as before.
- **`sitemap.ts`:** adds `/<code>` versions of every `prebuiltPath` URL for each code in `BUILT`.

- [ ] **Step 1: Add the failing checks**

```ts
const folders = fs.readdirSync('src/app/tools', { withFileTypes: true }).filter((d) => d.isDirectory() && !['[slug]', 'not-found'].includes(d.name)).map((d) => d.name).sort();
assert.deepEqual(Object.keys(HAND_BUILT).sort(), folders);
const m = toolPageMetadata('/tools/json-formatter', 'es', ['es']);
assert.equal((m.alternates!.languages as Record<string, string>).es, 'https://www.devswifttools.com/es/tools/json-formatter');
assert.equal((m.alternates!.languages as Record<string, string>)['x-default'], 'https://www.devswifttools.com/tools/json-formatter');
assert.equal(toolPageMetadata('/tools/json-formatter', 'en', []).alternates?.languages, undefined);
```

- [ ] **Step 2: Run `npm run i18n:test`.** Expected: FAIL.
- [ ] **Step 3: Implement the routes, `HAND_BUILT`, the metadata, the sitemap and `Link`.**
- [ ] **Step 4: Run `npm run i18n:test`.** Expected: PASS.
- [ ] **Step 5: Readiness gate, end to end.**
  - Temporarily paste the English output of `npm run i18n:todo -- es common` and `-- es catalogue` into `src/i18n/es/common.json` and `catalogue.json`, then run `npm run build`.
  - `.next/server/app/es/tools/json-formatter.html` should exist and contain `hreflang="es"` and `hreflang="x-default"`.
  - Restore both files to `{}`, rebuild, and confirm no `.next/server/app/es/` exists.
  - Never commit the filled files.
- [ ] **Step 6: Check the file budget.** With `es` filled temporarily, run `npx opennextjs-cloudflare build` and `find .open-next/assets -type f | wc -l`. Record that number minus the empty-files baseline as the per-locale cost, and the 5-locale projection. The projection must stay under 20000. Restore the files.
- [ ] **Step 7: Run `npm run type-check && npm run lint && npm run tools:test`.**
- [ ] **Step 8: Commit** `feat(i18n): pre-built locale routes with hreflang and sitemap`, putting the measured file counts in the commit body.

---

### Task 11: Learn interface text

**Files:**
- Modify:
  - `src/components/learn/*`
  - `src/app/learn/page.tsx`
  - `src/app/learn/[subject]/page.tsx`
  - the chrome in `src/app/learn/[subject]/[lesson]/page.tsx` (never the markdown body)
  - `src/i18n/en/learn-ui.json`
- **Keys:** `learn.<component>.<what>`. Subject and module titles that come from `content/learn` are lesson content, so they stay English.

- [ ] **Step 1: Convert the visible interface strings** with `useNamespaces('learn-ui')`.
- [ ] **Step 2: Pseudo sweep.** On `/learn`, one subject page and one lesson page, the interface is wrapped, while the lesson body and subject titles are not.
- [ ] **Step 3: Run `npm run i18n:check && npm run learn:test && npm run type-check`.** Stop the dev server.
- [ ] **Step 4: Commit** `feat(i18n): translate Learn interface`

---

### Task 12: Final verification and translator guide

**Files:**
- Create: `docs/i18n.md`

- [ ] **Step 1: Run** `npm run i18n:test && npm run i18n:check && npm run tools:test && npm run learn:test && npm run type-check && npm run lint`. Expected: all pass.
- [ ] **Step 2: Run** `npx opennextjs-cloudflare build`. The asset count should be within a few files of the pre-feature build (3,406 when measured on 2026-12-12), and `find .open-next/assets -path '*/es/*' | wc -l` should print 0.
- [ ] **Step 3: Browser check with empty files.** Settings lists only English. English pages show no visible change and make zero `/i18n/` requests.
- [ ] **Step 4: Swap check with Korean.** Fill `src/i18n/ko/common.json` temporarily with copied English and run the dev server with `dst.lang=ko`.
  - Load three pages: the text appears once with no visible swap, and the only fetches are static `/i18n/ko/*.json`.
  - Block `/i18n/` in devtools and reload: English is visible within 1.5 s.
  - Restore the file and stop the dev server.
- [ ] **Step 5: Write `docs/i18n.md`** (under 60 lines, for the owner). Cover the translation loop (`npm run i18n:todo -- <code> <ns>`, paste into `src/i18n/<code>/<ns>.json`, then `npm run i18n:check`), when a language appears (listed and built rules), the glossary, and the `I18N_PSEUDO=1` pseudo-locale for spotting untranslated strings.
- [ ] **Step 6: Commit** `docs(i18n): translator guide`
