---
title: CDN and Edge Computing
summary: >-
  How CDNs cut latency and origin load: edge and shield caches, Cache-Control
  and cache keys, versioned assets and purging, caching personalised pages, and
  what edge functions are good and bad at.
status: published
updated: '2026-12-07'
level: intermediate
---
## Distance is latency

The servers are in Virginia. A user in Chennai is about 14,000 km away, and light in fibre covers that in roughly 70 ms one way, so one round trip is about 140 ms before any work happens. Loading a page takes several round trips: DNS, TCP, TLS, the HTML, then dozens of scripts, styles and images. The user waits seconds for a page that renders in milliseconds on the server.

You can't make light faster. You can move the content closer. A **content delivery network (CDN)** runs caches in hundreds of locations (points of presence, PoPs) near users. The user's connection ends at a nearby PoP, which serves what it has cached and fetches the rest from your origin over a fast, already-open connection.

Benefits:

- **Lower latency**, often from hundreds of milliseconds to tens.
- **Less origin load.** With a 95% hit rate, the origin sees one request in twenty.
- **Absorbing attacks and spikes.** A CDN's capacity dwarfs yours, so DDoS traffic and viral surges hit its edge first.
- **Faster TLS and HTTP/2 or HTTP/3** handshakes, terminated close to users.

## How a request flows

![Sequence diagram: a browser in Chennai asks the Chennai edge for a versioned logo; if cached it returns in about 10 ms; on a miss the edge asks a Mumbai shield cache, and only if that misses too does the shield fetch from the Virginia origin once on behalf of all edges, with a one-year immutable Cache-Control header](/diagrams/cdn/request-flow.svg)

The **shield** (also called origin shield or tiered cache) is a middle layer. Without it, a popular object that's new or expired is fetched from the origin by every PoP separately. With it, edges ask the shield, and the origin sees one request.

## Telling the CDN what to cache

Caches follow the response headers your origin sends:

```http
# Fingerprinted assets: the URL changes whenever the content does
Cache-Control: public, max-age=31536000, immutable

# Pages and API responses that change: short at the edge, short in browsers, serve stale while refreshing
Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=600, stale-if-error=86400

# Per-user responses
Cache-Control: private, no-store
```

- `max-age` applies to browsers and CDNs. `s-maxage` overrides it for shared caches such as CDNs.
- `stale-while-revalidate` lets the cache serve the old copy while fetching a new one in the background, so users never wait for a refresh.
- `stale-if-error` serves the old copy if the origin is down, a cheap form of resilience.
- `ETag` or `Last-Modified` let caches revalidate with a conditional request and get a small `304 Not Modified` instead of the full body.

![Flowchart: if a response is the same for every user and its file name changes with its content, cache it for a year as immutable; if it's shared but the URL is stable, use a short TTL with stale-while-revalidate and purge on change; if it varies by a few values like language or country, put only those in the cache key; if it's per user, mark it private or no-store and cache the page shell instead](/diagrams/cdn/what-to-cache.svg)

### Cache keys

The cache key decides what counts as "the same" response. By default it's the URL, often including the query string. Common causes of a low hit rate:

- **Junk in the key.** Tracking parameters such as `?utm_source=…` and `?fbclid=…` make every visit unique. Strip them from the key.
- **`Vary` on high-variety headers.** `Vary: User-Agent` creates a copy per browser version. Vary on a normalised value instead, such as a device class.
- **Cookies.** Many CDNs won't cache responses to requests carrying cookies unless you tell them to ignore cookies for that path.

## Changing cached content

There are two ways to make users see new content.

- **Versioned URLs (preferred).** Put a content hash in the file name (`app.3f9c2.js`), cache it forever, and have the HTML point to the new name on each deploy. Nothing needs purging, and old and new versions can coexist during a rollout. Build tools do this for you.
- **Purging.** For stable URLs (`/products/42`), ask the CDN to remove the object. Purge by **tag** (surrogate keys) rather than URL where your CDN supports it: tag every page that shows product 42 with `product-42` and purge the tag once, instead of hunting down 50,000 URLs. Purges take from under a second to minutes to reach every PoP, and browsers may still hold copies for their own `max-age`. Keep browser TTLs short on anything you might need to purge.

## Personalised pages

"Every user sees something different" usually means "most of the page is the same":

- **Cache the shell, fetch the personal parts** from the browser with an uncached API call, such as cart count, recommendations or the signed-in name.
- **Vary by segment, not by user.** Cache per country, language or plan tier: a handful of variants rather than millions.
- **Edge-side includes, or an edge function**, can assemble a cached page with a small personalised fragment at the PoP.

Never cache responses that depend on authentication under a shared key. One misconfigured rule can show one user's account page to everyone who requests that URL afterwards.

## Edge computing

CDNs now run your code at their PoPs: Cloudflare Workers, Fastly Compute, AWS CloudFront Functions and Lambda@Edge, and Vercel and Netlify edge functions. Good uses are small, fast decisions that benefit from running near the user:

- redirects, rewrites, A/B test bucketing, geolocation-based routing;
- verifying a JWT signature before a request reaches the origin;
- adding security headers, blocking bots, basic rate limiting;
- assembling or lightly personalising cached pages;
- resizing images on the fly.

A small Cloudflare Worker that routes by country and adds a header:

```javascript
const worker = {
  async fetch(request) {
    const country = request.cf?.country ?? "US";
    const url = new URL(request.url);
    if (url.pathname === "/") {
      url.pathname = country === "IN" ? "/in/" : "/global/";
    }
    const response = await fetch(url.toString(), request);
    const out = new Response(response.body, response);
    out.headers.set("Strict-Transport-Security", "max-age=63072000");
    return out;
  },
};
export default worker;

// --- tests: Node has fetch, Request and Response built in, so stub the upstream fetch ---
const seen = [];
globalThis.fetch = async (url) => (seen.push(url), new Response('page'));
const indian = Object.assign(new Request('https://shop.example/'), { cf: { country: 'IN' } });
const res = await worker.fetch(indian);
if (seen[0] !== 'https://shop.example/in/') throw new Error(seen[0]);
if (res.headers.get('Strict-Transport-Security') !== 'max-age=63072000') throw new Error('header');
await worker.fetch(new Request('https://shop.example/'));
if (seen[1] !== 'https://shop.example/global/') throw new Error('no country means global');
await worker.fetch(new Request('https://shop.example/cart'));
if (seen[2] !== 'https://shop.example/cart') throw new Error('other paths pass through');
console.log('ok');
```

Poor uses are anything that needs your main database. An edge function in Chennai calling a database in Virginia pays the full round trip anyway, so you've moved the code without moving the data. Edge runtimes also limit CPU time, memory and available libraries. State at the edge exists (Workers KV, Durable Objects, globally replicated databases) but brings consistency trade-offs. A global rate limit counted separately in 300 PoPs is approximate unless you centralise the count.

## Choosing a CDN

The major providers (Cloudflare, Akamai, Fastly, Amazon CloudFront, Google Cloud CDN) all do the basics well. Choose on:

- coverage where your users actually are, including any regions you specifically serve;
- purge speed and tag-based purging;
- how programmable the edge is;
- integration with your cloud and pricing for your traffic pattern (egress costs differ a lot);
- DDoS and web application firewall features.

## Key takeaways

- Latency is mostly distance. CDNs move content, and increasingly logic, close to users.
- An origin shield collapses misses from many PoPs into one origin request.
- Fingerprint static assets and cache them forever. Use short TTLs with `stale-while-revalidate` for content that changes.
- Keep cache keys clean, purge by tag, and keep browser TTLs short on purgeable content.
- Cache shared shells and fetch per-user parts separately. Never cache authenticated responses under shared keys.
- Edge functions suit fast decisions near the user, not work that needs the origin database.

## Questions interviewers ask

1. **The CDN hit rate is 40% despite long TTLs. What do you check?** Query strings and cookies in the cache key, `Vary` headers, and `private` or `no-store` responses from the origin.
2. **You need to update 50,000 product pages after a price change. How?** Purge by tag, not URL by URL, and keep TTLs short enough that a missed purge doesn't last long.
3. **Users still see old JavaScript after a deploy. Why?** Unversioned file names cached in browsers. Fingerprint the assets and keep HTML short-lived.
4. **An edge function verifies JWTs, but you need to revoke a token now. How?** Short token lifetimes, plus a small revocation list replicated to the edge (in KV, for example) and checked by the function.
5. **Why might moving an API endpoint to the edge make it slower?** If it calls the central database, each call still crosses the ocean, now from many PoPs with fewer reused connections.
