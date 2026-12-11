---
title: Caching strategies
summary: >-
  Where caches sit and what each saves, cache-aside, write-through and
  write-behind, choosing TTLs and invalidation, stampedes on hot keys, and
  HTTP caching with CDNs.
status: published
updated: '2026-12-11'
level: intermediate
---

# Caching strategies

A product page cache has a 5-minute TTL. The homepage's featured product is requested 5,000 times a second. Every five minutes, its cache entry expires, all 5,000 requests in the next few milliseconds miss together, and each runs the same expensive query. The database's CPU spikes to 100% like clockwork, and occasionally falls over.

Caching is the most effective performance tool there is, and it brings two hard problems with it: keeping cached data correct enough, and surviving the moments the cache doesn't have what you need.

## Where caches sit

From closest to the user to furthest: the **browser** cache, a **CDN** at the edge, a **reverse proxy** (Varnish, nginx), an **application cache** (in-process memory, or Redis/Valkey and Memcached shared between instances), and the **database's** own buffer cache. Each layer you hit avoids the work of everything behind it. In-process caches are the fastest but aren't shared, so instances can disagree. Shared caches cost a network hop but stay consistent across instances.

## Cache-aside

![Sequence diagram: the app asks the cache for product:42 and gets a miss; it selects product 42 from the database; it sets product:42 in the cache with a TTL of 300 seconds; the next request is a hit](/diagrams/perf-cache/aside.svg)

**Cache-aside** (lazy loading) is the default: read from the cache, on a miss read from the source and fill the cache. Simple, and only requested data is cached. Alternatives:

- **Write-through**: write to the cache and the database together, so reads after writes are fresh.
- **Write-behind**: write to the cache and flush to the database later. Fast, but data can be lost if the cache fails.
- **Refresh-ahead**: reload popular entries before they expire.

## Invalidation and TTLs

There's no perfect invalidation, only trade-offs:

- **TTL**: every entry expires after a set time. Easy. Data can be stale for up to the TTL, so pick it per data type from how stale it may be: prices maybe seconds, a product description minutes, a country list a day.
- **Delete on write**: after updating the database, delete the cache key so the next read refills it. Delete rather than update, which avoids races where an older value overwrites a newer one. Keep a TTL as a safety net anyway.
- **Versioned keys**: include a version or content hash in the key (`product:42:v17`), so a change simply creates a new key.
- **Event-driven**: CDC or domain events invalidate caches in other services.

Never cache per-user data under a shared key, and include everything that changes the response (language, currency, permissions) in the key.

## When a hot key expires

![Flowchart: when a hot key expires, 5,000 requests miss at once and all query the database; fixes are single-flight, early refresh, TTL jitter and serving stale data](/diagrams/perf-cache/stampede.svg)

A **cache stampede** (thundering herd) happens when many requests miss the same key at once. Fixes:

- **Single-flight**: only one request recomputes the value, and the others wait for its result (Go's `singleflight`, or a short lock in Redis).
- **Stale-while-revalidate**: serve the expired value while one request refreshes it in the background.
- **Probabilistic early refresh**: occasionally refresh shortly before expiry.
- **TTL jitter**: add randomness so keys loaded together don't expire together.

Also plan for a **cold cache** after a restart or failover: warm critical keys, and make sure the database can survive the miss rate meanwhile.

## HTTP caching and CDNs

For HTTP, the response headers drive every cache in the path:

- `Cache-Control: public, max-age=31536000, immutable` for fingerprinted static assets (`app.3f9a1c.js`).
- `Cache-Control: s-maxage=60, stale-while-revalidate=300` lets a CDN serve a page for a minute, then serve stale while refreshing.
- `private` or `no-store` for personal data, so shared caches never keep it.
- `ETag` and `Last-Modified` let clients revalidate cheaply and get `304 Not Modified`.

## Questions interviewers ask

- **What is cache-aside?** The application checks the cache, and on a miss loads from the source and populates the cache.
- **Why delete a cache key on update instead of setting it?** It avoids races where a stale value is written after a fresh one.
- **What is a cache stampede and how do you prevent it?** Many concurrent misses on one key. Use single-flight, stale-while-revalidate, early refresh and TTL jitter.
- **How do you choose a TTL?** By how stale each kind of data is allowed to be.
- **How do you cache static assets forever safely?** Fingerprint file names and use a long max-age with immutable.
