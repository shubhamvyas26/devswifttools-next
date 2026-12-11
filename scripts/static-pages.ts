/**
 * Copies every prerendered page into the Worker's static assets, so Cloudflare serves page views as files
 * and never runs (or bills) the Worker for them. Also writes `_headers` and `_redirects` from next.config.ts,
 * since static files skip Next's headers() and redirects().
 *
 * Runs as wrangler's build command (wrangler.jsonc → build.command), after `opennextjs-cloudflare build`
 * and before the assets upload. Fails loudly rather than ship half the pages.
 * Why: docs/cloudflare-worker-requests.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import nextConfig from '../next.config.ts';

const APP = '.next/server/app';
const OUT = '.open-next/assets';

const fail = (msg: string): never => {
  console.error(`static-pages: ${msg}`);
  process.exit(1);
};

// The middleware guards these; a static copy would skip its auth check. `/_not-found` etc. aren't pages.
/** Pages that promise zero Worker requests (the quiz loads its data from jsDelivr): a deploy fails if one stops being prerendered. */
export const MUST_BE_STATIC = ['/quiz', '/contribute', '/arcade', '/arcade/snake', '/arcade/glide', '/arcade/bricks', '/arcade/mines', '/arcade/spin-the-wheel'];
export const missingStatic = (routes: string[]) => MUST_BE_STATIC.filter((r) => !routes.includes(r));

export const isPrivate = (route: string) => /^\/(admin|profile|api)(\/|$)|^\/_/.test(route);

type Redirect = { source: string; destination: string; permanent?: boolean; statusCode?: number; has?: unknown };

/** One `_redirects` line, or undefined for a rule only the Worker can apply (host or header conditions). */
export function redirectLine(r: Redirect): string | undefined {
  if (r.has) return undefined; // apex → www is a Cloudflare Redirect Rule
  const from = r.source.replace(/\/:path\*$/, '/*');
  const to = r.destination.replace(/\/:path\*$/, '/:splat');
  if (/[:()]/.test(from)) fail(`can't express redirect ${r.source} in _redirects`);
  return `${from} ${to} ${r.statusCode ?? (r.permanent ? 308 : 307)}`;
}

/**
 * Exact paths first, splats last: Cloudflare counts every line after the first splat as dynamic and caps those at 100.
 * Next applies rules in order, so fail if moving an exact path up would take it from a splat that matched first.
 */
export function orderRedirects(lines: string[]): string[] {
  const isSplat = (l: string) => l.split(' ')[0].includes('*');
  lines.forEach((l, i) => {
    const from = l.split(' ')[0];
    if (isSplat(l)) return;
    const shadow = lines.slice(0, i).find((d) => isSplat(d) && from.startsWith(d.split(' ')[0].slice(0, -1)));
    if (shadow) fail(`redirect ${from} comes after ${shadow.split(' ')[0]}, which already matches it`);
  });
  return [...lines.filter((l) => !isSplat(l)), ...lines.filter(isSplat)];
}

/** `_headers` rules from next.config headers(); only `/:path*` sources are used today. */
export function headerBlock(rules: { source: string; headers: { key: string; value: string }[] }[]): string {
  return rules.map(({ source, headers }) => {
    if (source !== '/:path*') fail(`can't express header source ${source} in _headers`);
    return ['/*', ...headers.map((h) => `  ${h.key}: ${h.value}`)].join('\n');
  }).join('\n\n');
}

function copyPages() {
  const manifest = path.join('.next', 'prerender-manifest.json');
  if (!fs.existsSync(manifest)) fail(`${manifest} is missing: run opennextjs-cloudflare build first`);
  if (!fs.existsSync(OUT)) fail(`${OUT} is missing: run opennextjs-cloudflare build first`);
  const id = (f: string) => fs.readFileSync(f, 'utf8').trim();
  if (id('.next/BUILD_ID') !== id(path.join(OUT, 'BUILD_ID'))) fail('.next and .open-next come from different builds: rebuild');

  const routes = Object.keys(JSON.parse(fs.readFileSync(manifest, 'utf8')).routes as Record<string, unknown>);
  const missing = missingStatic(routes);
  if (missing.length) fail(`must be prerendered: ${missing.join(', ')} (something made them dynamic)`);
  let pages = 0, files = 0;
  for (const route of routes) {
    if (isPrivate(route)) continue;
    const base = route === '/' ? '/index' : route;
    const html = path.join(APP, `${base}.html`), body = path.join(APP, `${base}.body`);
    // a page is served at /x from x.html (Cloudflare's default html_handling); a route handler keeps its own name
    const [from, to] = fs.existsSync(html) ? [html, path.join(OUT, `${base}.html`)]
      : fs.existsSync(body) ? [body, path.join(OUT, route)]
      : fail(`no prerendered file for ${route}`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    if (from === html) pages++; else files++;
  }
  return { pages, files };
}

async function main() {
  const { pages, files } = copyPages();

  const own = fs.readFileSync('public/_headers', 'utf8').trim(); // read from public/ so a rerun doesn't stack
  fs.writeFileSync(path.join(OUT, '_headers'), `${own}\n\n${headerBlock(await nextConfig.headers!())}\n`);

  const lines = orderRedirects((await nextConfig.redirects!()).map(redirectLine).filter((l): l is string => !!l));
  const dynamic = lines.filter((l) => l.includes('*')).length;
  if (lines.length - dynamic > 2000 || dynamic > 100) fail(`${lines.length} redirects is over Cloudflare's _redirects limits`);
  fs.writeFileSync(path.join(OUT, '_redirects'), `${lines.join('\n')}\n`);

  console.log(`static-pages: ${pages} pages, ${files} route files, ${lines.length} redirects → ${OUT}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
