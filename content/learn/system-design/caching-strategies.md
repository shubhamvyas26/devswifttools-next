---
title: Caching strategies
summary: >-
  Where to put a cache, how data gets into it (cache-aside, read-through,
  write-through, write-behind), how to keep it from serving stale data,
  and the failure modes that take sites down: stampedes, hot keys and
  cold starts.
status: published
updated: '2026-12-07'
level: intermediate
---
## The incident

An online shop cached product pages in Redis for 10 minutes. On sale day, the cache cluster restarted for an upgrade. Every request now missed, and 40,000 requests a second went straight to a database sized for 2,000. It fell over, and the shop was down for 25 minutes. The same week, customers complained that a price drop didn't appear for ten minutes after the shop changed it.

Both problems come from treating a cache as "a faster copy that's always there". A cache is a **second copy of data**, so every design needs answers to three questions: how data gets in, how it stays correct, and what happens when the cache is empty or gone.

## Where caches live

| Layer | Example | Good for |
|---|---|---|
| Browser | HTTP `Cache-Control` | static files, per-user pages |
| CDN | edge servers near users | images, video, static pages, public API responses |
| App server memory | a map with LRU eviction | tiny, very hot data; config |
| Shared cache | Redis, Memcached | data shared by all app servers: sessions, objects, query results |
| Database | its own buffer pool | recent pages of tables and indexes |

The closer to the user, the faster and the harder to invalidate. A CDN copy saves a trip across the ocean; it also can't be cleared with one `DELETE`. The [CDN lesson](/learn/distributed-systems/cdn-edge-computing) covers edge caching in depth.

## How data gets in, and how writes are handled

![Sequence diagram of cache-aside: the app asks the cache for product 42, misses, reads the database, and stores the row in the cache with a five-minute TTL; on update it writes the database first and then deletes the cache key](/diagrams/system-design/cache-aside.svg)

| Pattern | Reads | Writes | Trade-off |
|---|---|---|---|
| **Cache-aside** (lazy loading) | app checks cache; on a miss reads DB and fills the cache | app writes DB, then **deletes** the cache key | simple, most common; first read after a change is a miss |
| **Read-through** | cache library loads from DB on a miss | as cache-aside | same as cache-aside, with the loading logic in one place |
| **Write-through** | from cache | app writes cache and DB together | cache always fresh; every write pays twice, and cached data may never be read |
| **Write-behind** (write-back) | from cache | app writes cache; cache writes DB later, in batches | very fast writes; data lost if the cache dies first |
| **Write-around** | as cache-aside | app writes DB only; the cache fills on the next read miss | no cache churn from data that's written but rarely read; recent writes always miss first |

Cache-aside is the default answer in interviews:

```text
read(key):
    value = cache.get(key)
    if value is missing:
        value = db.read(key)
        cache.set(key, value, ttl)
    return value

write(key, value):
    db.write(key, value)
    cache.delete(key)          # delete, don't update
```

### Why delete instead of update

If two writers update the database and then the cache, they can finish in different orders: writer A writes the DB first, writer B writes the DB second, but B's cache update lands before A's, and the cache keeps A's older value **forever** (until the TTL runs out). Deleting avoids that: whichever order the deletes land in, the next read loads the current value from the database.

A smaller race remains: a reader misses, reads the old value from the DB, a writer updates the DB and deletes the key, then the reader puts its old value in the cache. A **TTL** bounds how long that can last, which is why even cache-aside entries should have one. Where it matters, delete again a moment after the write ("delayed double delete"), or update the cache from the database's change stream instead of from the app.

## How stale is acceptable?

Decide per kind of data, and say it out loud in the interview:

| Data | Acceptable staleness | Approach |
|---|---|---|
| Product description | minutes | cache-aside, TTL 10 min |
| Price, stock count | seconds | delete on write, short TTL |
| Account balance, seat availability | none | read from the database (or the cache is the source of truth) |
| Static assets | until the file changes | long TTL, new URL per version (`app.3f9c.js`) |

**Versioned keys** remove invalidation altogether for data that changes as a whole: store `catalogue:v42`, and bump to `v43` when it changes. Old entries simply age out.

## Eviction

When the cache is full, something must go. The policy decides what:

| Policy | Evicts | Good for |
|---|---|---|
| **LRU** (least recently used) | The key untouched for longest | The usual default: recent data is likely to be read again |
| **LFU** (least frequently used) | The key read least often | Steady popular keys that a burst of one-off reads shouldn't push out |
| **FIFO** | The oldest inserted key | Simple caches where age matters more than use |
| **Random** | Any key | Very cheap; surprisingly close to LRU on large caches |
| **TTL expiry** | Keys past their lifetime | Bounding staleness, used alongside one of the above |

Redis approximates LRU or LFU by sampling a few keys instead of tracking exact order (`maxmemory-policy allkeys-lru`). Watch the **eviction rate**: if popular keys are being evicted, the cache is too small. The [in-memory cache design](/learn/lld/lru-cache-design) shows how a cache implements LRU.

## How caches take sites down

### Stampede (thundering herd)

A hot key expires, and thousands of requests miss at the same moment and all hit the database for the same row.

- **Single flight:** one request loads the value; the others wait for it (a per-key lock or a shared promise).
- **Early refresh:** refresh popular keys shortly *before* they expire, in the background.
- **Jitter:** add a random few seconds to TTLs so keys written together don't expire together.

### Hot keys

One key (a celebrity's profile, a viral product) gets so much traffic that the one cache node holding it is overloaded. Copy hot keys to several nodes (`key#1` … `key#10`, read one at random), or keep a tiny in-process cache on each app server for the hottest few.

### Cold start and cache failure

An empty cache sends every request to the database, which is what happened in the incident. Protect the database:

- **Warm the cache** before taking traffic, from a list of the most-read keys.
- **Rate-limit or queue** database reads during recovery, and serve slightly stale data if you have it.
- **Replicate the cache** so one node restarting doesn't empty it.
- Size the database to survive at least a partial cache outage; know the hit rate you depend on.

### Caching misses

Requests for keys that don't exist (a mistyped id, or an attack) miss every time and always reach the database. Cache "not found" for a short time too, or check a [Bloom filter](/learn/distributed-systems/bloom-filters) of existing keys first.

## Measuring it

Track **hit rate**, latency at the cache and at the database, evictions, and memory. A 95% hit rate means the database sees 5% of reads; a fall to 80% quadruples database load. That multiplier is why a cache problem so often shows up as a database outage.

## Questions interviewers ask

- **What is cache-aside?** The app reads the cache, loads from the database on a miss and fills the cache; on writes it updates the database and deletes the key.
- **Why delete the key on write instead of updating it?** Concurrent updates can land in the wrong order and leave an old value cached; deleting forces a fresh load.
- **What is a cache stampede and how do you prevent it?** Many requests missing on the same key at once; use single-flight loading, early refresh and TTL jitter.
- **When would you use write-behind?** When writes must be very fast and losing the last few on a crash is acceptable, such as counters or analytics.
- **What happens if the cache cluster goes down?** All reads hit the database; protect it with replication, warming, rate limiting and capacity planning.
- **How do you cache data that must never be stale?** Usually you don't; read it from the source of truth, or make the cache the source of truth with its own durability.
