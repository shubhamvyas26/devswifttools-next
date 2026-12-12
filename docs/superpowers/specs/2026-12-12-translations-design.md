# DevSwiftTools in many languages: design

Date: 2026-12-12. Status: draft, awaiting owner approval. Related: `docs/research/2026-12-11-learn-ideas.md` (an idea for translating Learn lessons; out of scope here).

## Intent

The goal is to offer DevSwiftTools in 10 to 20 languages, for two reasons the owner gave equal weight:

1. **To be found in search:** a developer searching "formatear JSON" or "JSON整形" should land on our tool in their language.
2. **To serve existing visitors:** someone who reads more comfortably in Korean picks Korean in Settings, and the site follows.

The work has to stay inside the free Cloudflare plan: no new Worker requests per page view (100k/day budget), and the deploy has to stay under the static-asset file limit (about 20,000 files on Workers Free; confirm the current figure).

## Decisions made with the owner

- **Two tiers of languages.**
  - **Pre-built (indexed by search engines):** Spanish (`es`), Portuguese, Brazil (`pt-BR`), German (`de`), French (`fr`), Japanese (`ja`). Each gets its own URLs as static files.
  - **Swapped in the browser (not indexed):** Chinese, Simplified (`zh-CN`), Hindi (`hi`), Korean (`ko`), Russian (`ru`), Italian (`it`), Indonesian (`id`), Turkish (`tr`), Vietnamese (`vi`), Polish (`pl`), Dutch (`nl`). Pages stay English HTML, and the browser replaces the text from a word list.
  - Moving a language between tiers must be a config change, not new code.
- **English stays at today's URLs.** No English URL changes, so rankings and links stay where they are.
- **Lesson content is not translated.** Confirmed by the owner: "blogs" means the lesson markdown files in `content/learn` (337 pages, 5.2 MB), and they stay English. Learn's navigation, buttons and index text are translated.
- **Right-to-left languages (Arabic, Urdu, Hebrew) come later.** They need a mirrored layout, which is separate work.
- **The language is chosen in Settings.** It's a new "Language" row in the settings dialog.

## Goals

- Every piece of interface text, outside article bodies, comes from translation files rather than being hard-coded.
- Pre-built languages have real URLs (`/es/tools/json-formatter`), translated `<title>`, description and `lang`, `hreflang` links between translations, and sitemap entries.
- Browser-swapped languages switch without an English flash and without any Worker request.
- Translations are written by the owner in plain JSON files. A coverage report shows what's left, and a check catches broken placeholders or terms.

## Non-goals

- Translating Learn lesson bodies, code samples, tool sample inputs, tool output, file names, or brand names (DevSwiftTools, JSON, YAML, SHA-256 and so on).
- **Phase 1 leaves out text generated inside tool `run()` functions** (results and error lines such as "not valid SemVer 2.0"). It's my call, as it is scattered through tool logic; it becomes a later phase.
- Right-to-left layout.
- Detecting a language from the browser and redirecting automatically. Search engines and shared links must always get the URL's own language. A saved choice is honoured (section 4), but `Accept-Language` is never used.

## Anti-goals (what would count as failure even if it works)

- English pages lose rankings, or English URLs change.
- Any page view starts costing a Worker request.
- Visitors on swapped languages see English flash before the translation appears.
- A translation mangles technical terms, placeholders or code, for example by translating "hash" as a food word or breaking `{count}`.
- The site gets heavier for English visitors: no word list is downloaded when English is selected.

## Constraints from the codebase

- **Every page is a pre-built static file** (`scripts/static-pages.ts` copies prerendered HTML to `.open-next/assets`). Links are plain `<a>` tags (`src/components/common/Link.tsx`), so every click is a full page load. That makes separate layouts per language cheap.
- **The last build had about 3,400 files, of which about 1,080 are HTML:** 668 under `/tools`, 337 under `/learn`, 45 under `/docs`, and the rest single pages.
- **Interface text is hard-coded in components and data files:** `src/data/site-tools.ts` (624 tool names and descriptions, about 98 KB), `src/data/tool-guides.ts` (about 35 KB), the tool definitions in `src/lib/tools/*.ts` (option labels, `outLabel`, placeholders), and many components.
- **The root layout hard-codes `<html lang="en">`** (`src/app/layout.tsx`).
- **Settings is a dialog** (`src/components/settings/SettingsDialog.tsx`) that renders `SettingsSections`. Preferences live in localStorage.
- Lock files must be written with npm 10.9.2 (Cloudflare `npm ci`).

## Approaches considered

| Approach | Search benefit | Build size | Worker cost | Verdict |
|---|---|---|---|---|
| Pre-build every language | Full | About 1,100 to 2,000 files per language; 20 languages goes past the free plan | None | Rejected: doesn't fit 10 to 20 languages on Free |
| Translate on the server for each visit | Full | None | One Worker request per view | Rejected: breaks the request budget |
| Swap text in the browser only | None | One small word list per language | None | Rejected alone: gives up search |
| **Two tiers: pre-build the search languages, swap the rest** | Full for 5 languages | About 3.7k extra files (about 7k total) | None | **Chosen by the owner** |

The groundwork is the same in every approach (text moved into translation files, components looking words up). Pre-built pages are a build-time layer on top of it.

## Design

### 1. Translation files

- `src/i18n/locales.ts` holds one list: each locale's code, its English and native name, `tier: 'built' | 'swap'`, and its `Intl` locale tag.
- English source text lives in `src/i18n/en/<namespace>.json`. Namespaces are split so a page only needs part of the text:
  - `common`: the sidebar, header, footer, settings, buttons and status strip
  - `catalogue`: tool names and short descriptions
  - `guides-<category>`: tool guides, one file per catalogue category
  - `tools-<category>`: option labels, placeholders and output labels
  - `learn-ui`: Learn navigation and index text, not lesson bodies
- Keys are stable and readable, for example `tool.json-formatter.name` and `common.settings.title`. Placeholders look like `{count}`.
- Each translated locale has `src/i18n/<locale>/<namespace>.json` with the same keys. A missing key falls back to English silently at runtime, but the check script below flags it.
- **File budget:** about 15 namespace files per locale, about 240 files for 16 locales. That fits easily.

### 2. Looking text up in components

- `I18nProvider` (a client component) holds the locale and its loaded dictionaries. It exposes `useT()` for client components and a tiny `<T k="…">English fallback</T>` client component that server components can drop in.
  - In pre-built routes, the provider gets the locale's dictionaries at build time, so the HTML is already translated.
  - On English URLs it starts with English and may switch locale on the client (section 4).
- Data files (`site-tools.ts`, `tool-guides.ts`, the tool definitions) keep English as the source of truth. A build step (`scripts/i18n-extract.ts`) writes them out to `src/i18n/en/*.json`, so nobody edits English in two places. Components read the translated value by key, with the English data as the fallback.
- **Numbers and dates** use `Intl` with the locale's tag. The existing date and time-zone settings still apply.

### 3. Pre-built languages (es, pt-BR, de, fr, ja)

- **Routing:** one root layout stays; `src/app/[lang]/…` mirrors the pre-built pages, with `generateStaticParams` limited to built-ready locales and `dynamicParams = false`.
  - The page content (titles, catalogue, tool guides, labels) is rendered translated at build time inside a nested provider.
  - The site chrome (sidebar, navbar, footer) lives in the root layout, outside `[lang]`, so it swaps on the client from the `common` word list, in the same way as swapped locales.
  - The `[lang]` layout sets `document.documentElement.lang` from an inline script.
  - (Changed from two root layouts during planning, 2026-12-12. Moving every route into a group breaks the root `not-found.tsx`, and 33 tool pages don't follow the shared page pattern. Search ranking rests on page content and `hreflang`, both of which stay server-rendered.)
- **Pages pre-built per language:** home, `/tools` and its category pages, all `/tools/[slug]` pages, `/docs`, and the other single pages (about, privacy, settings and so on).
  - Learn and the arcade stay English-only URLs for now: lesson bodies are English, so translated copies would be near duplicates.
  - About 735 pages per locale, about 3.7k for 5 locales.
- **SEO:**
  - `generateMetadata` translates the title and description.
  - `alternates.languages` lists English plus the 5 built locales, with `x-default` pointing to English, on both English pages and translated ones.
  - `sitemap.ts` lists every translated URL.
- **Links:** inside `/es/…`, internal links stay in `/es/…` when the target page exists in that locale, and fall back to the English URL when it doesn't (Learn). A small `localHref()` helper handles this and is used by the house `Link`.

### 4. Choosing a language, and swapped languages

- Settings gets a "Language" row: a select listing every locale by its native name. The choice is saved in localStorage as `dst.lang`.
- **Picking a built locale** goes to the same page under `/<lang>/` (or to its English URL when the page isn't pre-built). **Picking English** from a localised URL goes to the English URL.
- **Picking a swapped locale** keeps the URL. The provider fetches `/i18n/<locale>/common.json` plus the namespaces the page needs. These are static assets, so no Worker request is made. It then re-renders text and sets `document.documentElement.lang`.
- **No English flash:**
  - A tiny inline script in `<head>`, next to the existing theme script, reads `dst.lang`.
  - For a swapped locale, it adds `i18n-wait` to `<html>`. That hides text-bearing regions with `visibility:hidden` (layout stays put) until the dictionaries are applied, with a 1.5-second timeout that shows English rather than a blank page.
  - For a built locale on an English URL, it calls `location.replace` to the localised URL before paint. This happens only when the visitor chose the locale themselves, never from browser detection.
- **The word list is cached:** dictionary files get long-cache headers (via `_headers`) and a version hash in their path, so repeat page loads don't download them again.

### 5. Making the translations

The owner writes the translations by hand (decided 2026-12-12). There is no machine-translation script.

- The build ships every non-English locale file as `{}`. Missing keys fall back to English at runtime.
- `scripts/i18n-check.ts` (`npm run i18n:check`, also run in CI):
  - **Fails** on a broken translation: placeholders that don't match English, a glossary term that got translated, or a key that doesn't exist in English.
  - **Reports** missing keys per locale and namespace as a coverage list, so the owner knows what's left. It doesn't fail on them.
- `npm run i18n:todo -- <locale> [namespace]` prints the missing keys with their English text as JSON, ready to translate and paste into the locale file.
- `src/i18n/glossary.json` lists terms that stay verbatim (JSON, YAML, CSV, SQL, Base64, JWT, UUID and so on), and the check enforces it.
- **A locale goes live only when it's ready,** to avoid English duplicates under `/es/` and a language picker that changes nothing:
  - It appears in Settings only once its `common` namespace is complete.
  - A built-tier locale is pre-built (and gets `hreflang` and sitemap entries) only once `common` and `catalogue` are complete.
  - The check script works out both from coverage, so no flag needs flipping by hand.

### 6. Typography and layout

- **Scripts Manrope doesn't cover:** Japanese, Chinese, Korean and Hindi (Devanagari) fall back to system fonts via the font stack. Add `"Hiragino Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR", "Noto Sans Devanagari"` and similar fallbacks; no new webfont downloads.
- The builder should check whether Manrope's self-hosted files include Cyrillic and Vietnamese, and add those subsets if they're missing.
- **Text grows in translation** (German runs about 30% longer). Check the tool header, chips bar, sidebar and settings rows in `de` at phone and desktop widths. Fix overflow with wrapping, not smaller type.

## Phases (the builder plans the detail)

1. The provider, locale config, `<T>`/`useT`, the head script, the Settings language row, and the `common` namespace (site chrome), plus the check and todo scripts. Every locale file starts empty, so English pages stay exactly as they are until translations land.
2. Catalogue names and descriptions, and tool guides.
3. Tool option labels, placeholders and output labels.
4. Pre-built routes for the 5 built locales: route groups, metadata, `hreflang`, sitemap and `localHref`.
5. Learn interface text.
6. Later, outside this design: text inside tool `run()` output, and right-to-left languages.

## Left to the builder

- Exact namespace boundaries, and how `site-tools.ts` keys map to dictionary keys.
- How to scope `i18n-wait` (which regions hide), as long as there's no English flash and no layout shift.
- Whether `<T>` or a DOM pass is cheaper for large static server-rendered blocks (for example the home page catalogue), as long as the built-tier HTML comes out translated at build time.

## Verification

- `npm run i18n:check` passes with empty locale files, and fails on a planted bad placeholder.
- With empty files: Settings lists only English, and the build produces no `/es/` pages. After filling `common` and `catalogue` for `es` in a test: `/es/` pages appear and Spanish shows up in Settings.
- Build: count the files in `.open-next/assets` and confirm the total stays under the free-plan limit. Record the number.
- `/es/tools/json-formatter` HTML comes out translated, with `lang="es"`, the right `hreflang` set, and a matching sitemap entry.
- Pick Korean in Settings and load three pages: no English flash, the network tab shows only static `i18n/*.json` fetches, and there are zero Worker routes.
- English pages: no change in HTML other than the added `hreflang` links, and no dictionary download.
- Run the German overflow pass at 390px and 1440px.
