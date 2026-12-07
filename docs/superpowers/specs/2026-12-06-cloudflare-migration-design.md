# Move hosting from Vercel to Cloudflare Workers

Date: 2026-12-06 · Status: draft, awaiting approval

## Why

DevSwiftTools is a free, open-source app. The owner is about to promote it widely (dev comments, tweets) and cannot afford a Vercel bill that grows with traffic. Cloudflare charges no bandwidth and has a cheap, flat request price, so a traffic spike stays affordable.

This is step 1 of 2. Step 2 (blogs moved to a public content repo that rebuilds the site on merge) gets its own design after this ships. Nothing here should make step 2 harder.

## Goals

- The whole app runs on Cloudflare Workers through the OpenNext adapter (`@opennextjs/cloudflare`).
- Every page that can be built ahead of time is built ahead of time.
- Monthly cost stays at $0 (free plan) or $5 (Workers Paid) for any traffic we expect, with usage alerts on.
- All current URLs, redirects and security headers keep working.

## Non-goals

- Moving blogs to GitHub (step 2).
- Redesigns, new features, or upgrading Next/React/NextAuth beyond what the adapter needs.
- Replacing Turso or Upstash.

## Anti-goals (a failure even if it deploys)

- A cost feature that bills per use without a cap, such as Cloudflare Images transformations left on by default.
- Any page reading the file system while a visitor waits. Workers have no file system, so this breaks on Cloudflare.
- Losing the Vercel deploy before Cloudflare is proven. Keep Vercel live until DNS is switched and checked.

## Cost model (correction to earlier chat)

With OpenNext, pre-built pages are still served by the Worker, so each page view counts as one Worker request. Only files under `public/` and `/_next/static` skip the Worker and are free.

- Free plan: about 100k Worker requests a day. Past that, requests fail (they are not billed).
- Workers Paid, $5/month: 10M requests a month included, then about $0.30 per extra million. Pre-built pages use little CPU.
- Bandwidth: free.

Check these figures against Cloudflare's pricing page during implementation. Start on the free plan. Move to Paid only if the daily cap is hit.

## What blocks the move today (found in the code)

1. **`src/app/layout.tsx` calls `getArticleIndex()`**, which uses `fs`. The layout renders on every dynamic page (login, profile, admin, community question pages), so those pages would crash on Workers. **Fix:** a prebuild script writes the article index to a JSON file, and the layout imports the JSON instead. `sitemap.ts` and `blogs/page.tsx` also use `fs` but are built ahead of time, which is fine as long as they stay static. Verify that they do.
2. **`/diagrams/*` is rewritten to `src/app/api/diagrams/[...path]/route.ts`**, which reads `data/diagrams/` (676 files) with `fs` on every request. **Fix:** move `data/diagrams/*` into `public/diagrams/` (no file names collide; checked), then delete the route and the rewrite. Diagrams become free static files.
3. **`@vercel/analytics` and `@vercel/speed-insights`** in the layout. **Fix:** remove both. Optionally add Cloudflare Web Analytics, which is free and needs one script tag (builder's call).
4. **`vercel.json`** holds the `/tools → /` redirect, cache headers, and stale `sitemap`/`robots` rewrites (the app already has `sitemap.ts`/`robots.ts`). **Fix:** move the redirect and the cache headers into `next.config.ts`, drop the stale rewrites, and delete `vercel.json`. Where the two files' headers conflict, keep the stricter value (`X-Frame-Options: DENY`).

## Other things to handle

- **Images:** `next/image` is used in 6 files. Set `images.unoptimized: true` so no paid image-resizing binding is used. The remote images (avatars, logos) are small.
- **Turso (`@libsql/client`):** confirm that it resolves to its web/fetch build under workerd. If it doesn't, import `@libsql/client/web` in `src/lib/db/turso.ts`.
- **NextAuth v4:** needs the `nodejs_compat` flag. Test Google and GitHub sign-in on a preview deploy. Update the OAuth callback URLs in both provider consoles for the new domain or preview URL.
- **Middleware:** its matcher only covers `/admin`, `/profile` and a few APIs, so it doesn't add a Worker cost to normal page views. No change needed.
- **Worker size cap:** 3 MiB compressed on free, 10 MiB on paid. Measure it after the first build. If it's over the free cap, the fallback is Workers Paid, not code surgery.
- **Secrets:** the `.env.local` variables become Worker secrets (`wrangler secret put`). `NEXTAUTH_URL` changes to the Cloudflare URL.
- **Build:** add `wrangler.jsonc`, `open-next.config.ts`, and `preview`/`deploy` scripts as the OpenNext docs describe. Keep `prebuild` (prep:check) running before the build.
- **Redirects from `data/blog-redirects.json`:** these are read at build time inside `next.config.ts`, which is fine.

## Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **OpenNext on Cloudflare Workers** | Runs the full app (auth, APIs, Turso). Each page view is one cheap Worker request. | **Chosen.** It's the only option that keeps every feature. |
| `next-on-pages` on Cloudflare Pages | Every route must use the edge runtime. Deprecated in favour of OpenNext. | Rejected. |
| Full static export to Cloudflare Pages | Truly free and unlimited, but drops login, community, admin and all APIs. | Rejected. It would remove features. |
| Stay on Vercel Hobby | $0 and safe (pauses instead of billing), but the site goes down when limits are hit and Hobby is meant for non-commercial use. | Kept as the fallback during the move only. |

## Rollout

1. Fix blockers 1 to 4 on a branch and confirm the app still builds and runs on Vercel and locally.
2. Add OpenNext, run `npm run preview` (local workerd), and click through: home, a tool, a blog post with diagrams, sitemap, login, a community page, an API call.
3. Deploy to a `*.workers.dev` URL with secrets set and repeat the checks there, including OAuth.
4. Turn on usage notifications in the Cloudflare dashboard.
5. Point the domain's DNS at the Worker. Keep the Vercel project for a week, then remove it.

## Left to the builder

- The exact OpenNext config, wrangler compatibility date, and cache setup (static assets incremental cache is enough because there is no ISR today).
- Whether to add Cloudflare Web Analytics.
- How the prebuild writes the article index (extend `scripts/prep/check.ts` or add a small script).
