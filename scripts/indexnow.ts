/**
 * Tells Bing (and the other IndexNow engines: Yandex, Seznam, Naver) which URLs changed, so they recrawl
 * within minutes instead of waiting for the next sitemap fetch. Google does not use IndexNow.
 *
 * Run AFTER a deploy is live:  npm run indexnow            (URLs whose sitemap lastmod is in the last 2 days)
 *                              npm run indexnow -- --all   (every sitemap URL; use once, e.g. after the www switch)
 *                              npm run indexnow -- /tools/json-formatter /learn/go   (specific paths)
 * The key file public/<KEY>.txt must be live at the site root first; the engines fetch it to prove ownership.
 */
const SITE = 'https://www.devswifttools.com';
const KEY = '25b6335989be5e465bd87e38446e8883';
const DAYS = 2;

export function pickUrls(xml: string, args: string[], now = Date.now()): string[] {
  const paths = args.filter((a) => a.startsWith('/'));
  if (paths.length) return paths.map((p) => `${SITE}${p}`);
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, u]) => ({
    loc: /<loc>(.*?)<\/loc>/.exec(u)?.[1] ?? '',
    lastmod: /<lastmod>(.*?)<\/lastmod>/.exec(u)?.[1],
  }));
  const fresh = (d?: string) => !!d && now - Date.parse(d) <= DAYS * 86_400_000;
  return entries.filter((e) => e.loc.startsWith(SITE) && (args.includes('--all') || fresh(e.lastmod))).map((e) => e.loc);
}

async function main() {
  const args = process.argv.slice(2);
  const key = await fetch(`${SITE}/${KEY}.txt`);
  if (!key.ok || (await key.text()).trim() !== KEY) throw new Error(`key file ${SITE}/${KEY}.txt is not live yet: deploy first`);
  const urls = pickUrls(await (await fetch(`${SITE}/sitemap.xml`)).text(), args);
  if (!urls.length) return console.log('indexnow: nothing changed in the last 2 days (pass --all or paths)');
  for (let i = 0; i < urls.length; i += 10_000) {
    const urlList = urls.slice(i, i + 10_000);
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
    });
    // 200 = accepted, 202 = accepted while the key is being verified; anything else is a real error
    if (res.status !== 200 && res.status !== 202) throw new Error(`indexnow: HTTP ${res.status} ${await res.text()}`);
    console.log(`indexnow: submitted ${urlList.length} URLs (HTTP ${res.status})`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
