# Deployment (Cloudflare Workers)

The site runs on Cloudflare Workers through the OpenNext adapter (`@opennextjs/cloudflare`).
Worker: `devswifttools-next`. Domains: `www.devswifttools.com` (main) and `devswifttools.com`, which redirects to www in `next.config.ts`.

## Deploy

```bash
npx wrangler login   # once per machine
npm run deploy       # opennextjs-cloudflare build && deploy
npm run preview      # same build, run locally in workerd
```

Roll back to the previous version with `npx wrangler rollback`. List versions with `npx wrangler deployments list`.

### Deploy on every push to main (Workers Builds)

Cloudflare dashboard → Workers & Pages → `devswifttools-next` → Settings → Build → connect the GitHub repo:

- Production branch: `main`
- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx opennextjs-cloudflare deploy`
- Build variables: none needed. Pages are built from `content/`, not from the database.

## Config files

| File | What it does |
|---|---|
| `wrangler.jsonc` | Worker name, custom domains, static assets, observability. |
| `open-next.config.ts` | Serves prerendered pages from Worker static assets. The cache is read-only, so pages can't use ISR (`revalidate`). Prefer `force-static` (data refreshes on each deploy, see `src/app/feedback/page.tsx`): `scripts/static-pages.ts` copies every prerendered page into the assets so a page view never runs the Worker. `force-dynamic` pages cost one Worker request per view. |
| `public/_headers` | Long-lived cache for hashed files in `/_next/static`. |
| `next.config.ts` | Redirects, security headers, `images.unoptimized` (Cloudflare bills image resizing per transformation). |

## Secrets

Set as Worker secrets, never in `wrangler.jsonc`:

```
TURSO_DATABASE_URL  TURSO_AUTH_TOKEN
NEXTAUTH_URL        (https://www.devswifttools.com)
NEXTAUTH_SECRET
GOOGLE_CLIENT_ID    GOOGLE_CLIENT_SECRET
GITHUB_ID           GITHUB_SECRET
```

```bash
npx wrangler secret put NAME          # one at a time
npx wrangler secret bulk secrets.json # many at once; delete the file afterwards
npx wrangler secret list
```

Optional: `GITHUB_TOKEN` (read-only, public repos) raises the GitHub API limit for `/feedback`.

OAuth callback URLs (Google Cloud console, GitHub OAuth app):
`https://www.devswifttools.com/api/auth/callback/google` and `.../callback/github`.

## Platform rules to keep in mind

Worker request usage (what is billed, what still reaches the Worker, and the plan to serve pages as static files): see [docs/cloudflare-worker-requests.md](docs/cloudflare-worker-requests.md).

- **No file system at request time.** Anything read with `fs` must happen at build time, in a page that is prerendered.
- **Worker startup limit.** Browser-only libraries are aliased away on the server in `next.config.ts`. Add new heavy client-only libraries there too.
- **Rate limiting:** `src/lib/api-security.ts` keeps counts in memory, which on Workers is per isolate. No route uses it today; if a new API route needs real limits, add a Cloudflare `ratelimits` binding.
- **Database:** Turso over HTTP (`@libsql/client/web`).

## Security checklist

- [ ] New API routes call `secureApiRoute` (origin check, rate limit, auth).
- [ ] SQL uses parameterized queries only.
- [ ] Secrets only in Worker secrets and `.env.local` (gitignored).
- [ ] Cloudflare dashboard → Notifications: usage alert for Workers requests.
