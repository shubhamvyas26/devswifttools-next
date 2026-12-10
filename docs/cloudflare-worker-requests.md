# Cloudflare Worker requests: findings and plan

Status as of 2026-12-10. Goal: a page view on devswifttools.com should cost **zero** Worker requests.

**Update 2026-12-10: section 4 is implemented**, along with fixes #2 and #4–#8. Run `scripts/static-pages.ts` through wrangler's `build.command`. Checked with `wrangler dev`: pages, `robots.txt`, `sitemap.xml`, `og-image.png`, `/favicon.ico` and all 394 redirects are answered by static assets. The Worker still answers `/api/auth/*`, `/admin`, `/profile`, non-prerendered routes and unknown URLs (404). One finding: Cloudflare counts every `_redirects` line after the first splat as dynamic (limit 100), so the script writes exact paths first. Still to do in the dashboard: #10 (WAF rule) and #11.

Background: the migration design (`docs/superpowers/specs/2026-12-06-cloudflare-migration-design.md`, line 32) already noted that with OpenNext every page view is one Worker request, and that only `public/` and `/_next/static` are free. This doc is the full inventory of what the Worker still answers, and the plan to take page views off it.

## 1. How Cloudflare bills this site

| Served from | Billed? | What |
|---|---|---|
| Static assets (`.open-next/assets`: `public/`, `_next/static/`) | **Free, unlimited** | JS, CSS, fonts, images, `favicon.svg`, `manifest.webmanifest`, diagrams |
| The Worker (`.open-next/worker.js`) | **1 request each** | Every HTML page, every `?_rsc=` navigation fetch, every `/api/*` call, every route handler, every 404, every Next.js redirect |

- Free plan: **100,000 Worker requests a day**. Past that, Worker routes fail with error 1027 until 00:00 UTC; static assets keep serving.
- Workers Paid: $5/month with 10 million requests a month included, then $0.30 per extra million. There is no daily cutoff.
- A request matching a file in the assets directory is served **without running the Worker**. Anything else runs the Worker.

## 2. Already fixed (merged to main and deployed)

| Fix | Commit | Effect |
|---|---|---|
| House `Link` (`src/components/common/Link.tsx`) with `prefetch={false}`; lint bans `next/link` | f2d0753 | The landing page made ~174 `?_rsc=` prefetches per scroll; now 0 |
| `SessionProvider refetchOnWindowFocus={false}` | f2d0753 | No session call on every tab switch |
| Session fetched only by browsers that signed in (`dst-signed-in` mark in localStorage, set on login, cleared on sign-out or a signed-out answer) | 8cf27d4 | Anonymous visitors make no `/api/auth/session` call |
| `src/app/manifest.ts` → `public/manifest.webmanifest` | 8cf27d4 | Manifest is a free asset |
| Landing → tool hand-off in IndexedDB (`src/lib/tools/handoff.ts`): saved before leaving, taken and deleted on arrival, ignored after 2 minutes | 8cf27d4 | Dropped files and pasted text survive a full page load. Required before pages can be static (section 4) |
| Pre-push lock check (`npm run lock:check`, `.githooks/pre-push`) | 13ba486 | A lock file Cloudflare's npm 10.9.2 would reject can't be pushed |

Measured on a production build, landing visit scrolled to the bottom: **~178 Worker requests → 1** (the HTML page itself).

Known side effect: people signed in before 8cf27d4 appear signed out until they sign in once more.

## 3. What still invokes the Worker (checked against production)

Read-only `curl` against https://www.devswifttools.com. `x-nextjs-prerender` or `rsc` in the response means the Worker answered it.

| URL | Status | Served by |
|---|---|---|
| `/`, `/tools/json-formatter` (every page) | 200 | **Worker** |
| `/robots.txt`, `/sitemap.xml`, `/og-image.png` | 200 | **Worker** |
| `/favicon.ico`, `/favicon-192.png` | 404 | **Worker** |
| `/api/auth/session` | 200 | **Worker** |
| `/favicon.svg`, `/manifest.webmanifest` | 200 | Static asset (free) |

### Full inventory, biggest first

| # | Source | Where in code | Fix |
|---|---|---|---|
| 1 | **Every HTML page view.** OpenNext serves all 1,057 prerendered routes through the Worker, even though none revalidate | `open-next.config.ts` (static-assets incremental cache is read by the Worker) | Copy the prerendered HTML into the assets folder at deploy (section 4) |
| 2 | **In-app navigation:** each click on a `Link`, and each `router.push`, fetches `?_rsc=` from the Worker | `src/components/common/Link.tsx`; `router.push` in `src/components/home/PasteBox.tsx:95` and `src/components/common/Navbar.tsx:211` (Settings, About); `go()` in `Navbar.tsx:171` (search palette) | Render `Link` as a plain `<a>`; replace `router.push` with `location.assign`. Once pages are static, a `?_rsc=` request would get HTML and Next would reload the page anyway, downloading it twice |
| 3 | `robots.txt`, `sitemap.xml`, `og-image.png`, `twitter-image.png` route handlers (crawlers, link previews) | `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/og-image.png/route.tsx`, `src/app/twitter-image.png/route.ts` | Covered by #1: they are prerendered too (`.next/server/app/robots.txt.body` etc.) |
| 4 | **404: manifest icons.** The manifest lists `/favicon-192.png` and `/favicon-512.png`, which don't exist | `public/manifest.webmanifest` | Point them at existing files in `public/images/` (or add the PNGs) |
| 5 | **404: `/favicon.ico` at the root.** Browsers and bots request it regardless of `<link rel=icon>` | `public/` has only `public/images/favicon.ico` | Copy it to `public/favicon.ico` |
| 6 | **404 and broken images: `/api/diagrams/...`.** The route doesn't exist | `resolveImagePath` in `src/components/blog/BlogMarkdownRenderer.tsx` maps `../diagrams/x` to `/api/diagrams/x`; 1 content file uses that form | Map it to `/diagrams/x` (`public/diagrams/` exists) |
| 7 | **Next.js redirects:** `/tools`, `/community/*`, `/resume-builder*`, `/resources` | `redirects()` in `next.config.ts` | Generate `_redirects` in the assets folder (Cloudflare applies it before the Worker). The apex → www redirect is already a free Cloudflare Redirect Rule |
| 8 | **`/feedback` is `force-dynamic`:** the Worker calls the GitHub API on every visit | `src/app/feedback/page.tsx` | `force-static`: the issue list is fetched at build time and refreshes on each deploy. Also update `DEPLOYMENT_GUIDE.md` line 30, which recommends this `force-dynamic` pattern |
| 9 | `/api/auth/*` (sign-in, session for signed-in browsers) | NextAuth | Needs a server. Only people who sign in pay for it |
| 10 | Bots and scanners probing unknown URLs (`/wp-login.php`, `/.env`, …) all end in a Worker 404 | n/a | Dashboard: Security → WAF custom rule to block common probe paths, and Bot Fight Mode (both free) |
| 11 | `workers.dev` and preview URLs are public, so crawlers can find a second copy of the site | `"workers_dev": true`, `"preview_urls": true` in `wrangler.jsonc` | Keep them for previews, but send `X-Robots-Tag: noindex` there, or turn `workers_dev` off |

### Not causing Worker requests (checked)

- `_next/static/*` (JS, CSS, fonts, web workers for the diff, table and PDF tools): assets.
- `next/image`: `images.unoptimized: true`, so there's no `/_next/image` route.
- Outside `fetch` calls go to other hosts, not the Worker: `currency-converter` (exchange rates), `dns-lookup` (cloudflare-dns.com). `src/lib/resume/fonts.ts` loads `/fonts/...` assets.
- No server actions and no analytics beacons (`web-vitals` is imported but unused).

## 4. Plan: serve the prerendered pages as static assets

### Steps

1. **`scripts/static-pages.ts`**, run as `node --no-warnings --experimental-strip-types scripts/static-pages.ts`:
   - Read `.next/prerender-manifest.json` → `routes` (1,057 entries, all `initialRevalidateSeconds: false`).
   - Pages: copy `.next/server/app/<route>.html` (`/` → `index.html`) to `.open-next/assets/<route>.html`. Cloudflare's default `html_handling` (`auto-trailing-slash`) serves `/tools/json-formatter` from `tools/json-formatter.html`.
   - Route handlers: copy `.next/server/app/<route>.body` to `.open-next/assets/<route>` (`robots.txt`, `sitemap.xml`, `og-image.png`, `twitter-image.png`). The content type follows the extension.
   - **Exclude** `/_not-found`, `/_global-error`, and the middleware-protected prefixes `/admin`, `/profile` and `/api/`. Copying those would bypass the auth check. Match by path prefix: a learn page such as `/learn/go/http-apis` must stay included.
   - Write `.open-next/assets/_headers`: keep the existing `/_next/static/*` cache rule (from `public/_headers`), and add the security headers from `headers()` in `next.config.ts` for `/*`. Static files don't get Next's headers otherwise. Read them from `next.config.ts` (it can be imported with `--experimental-strip-types`) so there's one source of truth.
   - Write `.open-next/assets/_redirects` from `redirects()` in `next.config.ts`. Skip rules with `has` (the apex host rule is a dashboard Redirect Rule). Convert `:path*` → `*` / `:splat`, and permanent → 308.
   - Fail loudly if the manifest or an expected file is missing, so a deploy never ships half the pages.
2. **Hook it into the deploy Cloudflare already runs**, with no dashboard change: in `wrangler.jsonc` add `"build": { "command": "node --no-warnings --experimental-strip-types scripts/static-pages.ts" }`. Wrangler runs it on `wrangler deploy`, and `opennextjs-cloudflare deploy` calls `wrangler deploy` (`node_modules/@opennextjs/cloudflare/dist/cli/commands/deploy.js:31`), as does `wrangler dev` for `npm run preview`. **Check that the hook runs before the assets upload.** If it doesn't, chain it into the dashboard's build command instead: `npx opennextjs-cloudflare build && node … scripts/static-pages.ts`.
3. **Navigation:** `Link` → plain `<a>`; `router.push` / `go()` → `location.assign` (#2 above). The route loader still starts on click. The page then reloads, so it never "finishes", which is fine.
4. **Small fixes** #4–#8 from the table.

### Verify before pushing

- `npm run preview` (workerd, local, no login). In the browser's Network panel, pages, `robots.txt` and the social images should not reach the Worker. `wrangler dev` logs only Worker invocations.
- Landing page: drop a PDF, open Merge PDF, and the file is there. Paste JSON, open the JSON Formatter, and the text is there. This was already verified for full page loads.
- Response headers on a page include `Strict-Transport-Security`, `X-Frame-Options` and `Permissions-Policy`.
- `/tools` and `/community/x` redirect (308).
- `/feedback` renders its issue list.
- `npm run tools:test`, `npx tsc --noEmit`, `npm run build`, `npm run lock:check`.

### Verify after deploy

Re-run the `curl` check in section 3. Pages, `robots.txt`, `sitemap.xml` and `og-image.png` should have **no** `x-nextjs-prerender` or `rsc` headers. Then watch the Workers dashboard: requests should fall to roughly sign-ins plus bot 404s.

### Trade-offs

- Clicking between pages becomes a full page load instead of Next.js's in-app navigation. JS and CSS come from the browser cache, so it stays fast. The hand-off already works across full loads.
- `/feedback` shows issues as of the last deploy.
- Security headers live in `_headers` for static files and in `next.config.ts` for the Worker. The script generates the first from the second, so they can't drift.
- Cloudflare's build image must run Node 22.6 or newer for `--experimental-strip-types` (`engines.node` is already `>=22.6.0`).

## 5. Expected cost after section 4

| Traffic | Worker requests |
|---|---|
| Anonymous page view, any page | 0 |
| Click to another page | 0 |
| Sign-in, plus session calls for signed-in users | a few per signed-in visit |
| Bot probes of unknown URLs | 1 each (reduce with a WAF rule) |

At that point the free plan's 100,000 a day covers sign-ins and bot noise, not page views. Even so, switch to Workers Paid ($5/month) before a big launch: it removes the daily cutoff.
