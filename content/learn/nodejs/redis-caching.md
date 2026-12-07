---
title: Redis and caching
summary: >-
  Caching with Redis from Node: cache-aside, TTLs and invalidation, the
  cache stampede and request coalescing, what to cache and what not to,
  Redis data structures for counters, rate limits, queues and sessions,
  locks with SET NX, connection errors, and memory policies.
status: published
updated: '2026-12-06'
level: intermediate
---

# Redis and caching

A dashboard's report query takes two seconds, so it's cached in Redis for a minute. Every minute, exactly when the cache entry expires, the database CPU spikes to 100% and the dashboard times out for everyone.

When the entry expires, every request that arrives before it's refilled sees a miss and runs the expensive query itself. Tested with 100 concurrent requests against an empty key, the naive cache-aside code made **100** database calls. This is a **cache stampede**. Coalescing concurrent misses for the same key into one call fixed it: **1** database call, and the other 99 requests waited for that result.

```js
const inflight = new Map();

async function cached(key, ttlSeconds, load) {
  const hit = await redis.get(key);
  if (hit) return JSON.parse(hit);
  if (!inflight.has(key)) {
    inflight.set(key, load()
      .then(async value => {
        await redis.set(key, JSON.stringify(value), { EX: ttlSeconds });
        return value;
      })
      .finally(() => inflight.delete(key)));
  }
  return inflight.get(key);
}
```

This coalesces within one process. Across many instances, add a short Redis lock so only one instance refills, or refresh popular keys **before** they expire, in the background.

## Cache-aside

![Sequence diagram: the app asks Redis for product:42, gets a miss, reads the product from PostgreSQL, writes it to Redis with a 300-second expiry and returns it; the next request is served from Redis](/diagrams/nodejs/redis-caching.svg)

The pattern above is **cache-aside**: read from the cache, on a miss load from the source and store. Its companion is invalidation on writes:

```js
await db.updateProduct(id, changes);
await redis.del(`product:${id}`); // delete, don't update: avoids racing writers
```

Deleting rather than writing the new value avoids a race in which two updates write the cache in the opposite order to the database. Always set a **TTL** too, so a missed invalidation heals itself.

## What to cache

| Cache | Don't cache |
|---|---|
| Expensive, frequently read, rarely changing data | Data that must be exactly current (balances, stock at checkout) |
| Computed results: reports, rendered fragments, API responses | Per-user data in shared keys (one user's data served to another) |
| Lookups from slow third-party APIs | Everything "just in case": each cache is another source of stale bugs |

Put the user or tenant ID in the key for anything personal (`cart:user:42`), version keys when the format changes (`v2:product:7`), and measure the hit rate: a cache with a 5% hit rate is just overhead.

## Redis is more than a cache

| Need | Redis feature |
|---|---|
| Counters, rate limits | `INCR` plus `EXPIRE` (fixed window), or sorted sets (sliding window) |
| Sessions | Strings or hashes with a TTL |
| Leaderboards | Sorted sets: `ZADD`, `ZREVRANGE` |
| Locks | `SET lock value NX PX 5000` |
| Pub/sub between instances | `PUBLISH`/`SUBSCRIBE` ([WebSockets](/learn/nodejs/websockets-realtime)) |
| Job queues and event logs | Lists, or Streams (`XADD`, consumer groups); BullMQ builds on these ([queues](/learn/nodejs/message-queues)) |
| Deduplication | Sets, or `SET NX` with a TTL |

### Locks

`SET key value NX PX 5000` sets the key only if it doesn't exist: the first caller got `OK`, the second `null`. Use a unique value per holder and release only if the value still matches (with a small Lua script), or one holder can release another's lock after its own expired. These locks are fine for efficiency ("don't do the work twice"); for correctness ("never do it twice"), rely on database constraints or fencing tokens, because a paused process can outlive its lock.

## The client

```js
import { createClient } from "redis";

const redis = createClient({ url: process.env.REDIS_URL });
redis.on("error", err => logger.error(err, "redis"));
await redis.connect();
```

That `error` listener isn't optional. Without it, when the Redis server went away during testing, the client emitted `error` with no listener, and the whole Node process crashed with `SocketClosedUnexpectedlyError` ([events](/learn/nodejs/events-and-eventemitter)). With it, the client reconnects automatically. Decide what happens while Redis is down: for a cache, fall back to the database (with timeouts); for rate limiting, choose whether to fail open or closed.

`ioredis` is the other popular client, with good cluster and Sentinel support.

## Memory and persistence

Redis keeps everything in memory. Set `maxmemory` and an eviction policy: `allkeys-lru` (or `allkeys-lfu`) for a pure cache, `noeviction` when Redis holds data you can't lose, such as queues. A key without a TTL (`TTL` returns `-1`) lives forever; leaks of such keys are a common way to fill a cache. Persistence (RDB snapshots, AOF logs) and replication exist, but treat a cache as disposable: the application must work, more slowly, with an empty one.

Valkey, a fork maintained under the Linux Foundation, is protocol-compatible and works with the same clients.

## Questions interviewers ask

- **What is cache-aside?** Read the cache; on a miss, load from the source and store with a TTL; invalidate on writes.
- **What is a cache stampede, and how do you prevent it?** Many concurrent misses all hitting the source; coalesce requests, lock the refill, or refresh early.
- **Why delete a cache entry on update instead of writing the new value?** It avoids races where writes land in the cache in the wrong order.
- **How do you implement a simple rate limiter in Redis?** `INCR` a per-client key with an expiry, and reject above the limit.
- **How does `SET NX PX` work as a lock?** It sets the key only if absent, with an expiry; release only if you still hold it.
- **What should `maxmemory-policy` be for a cache?** An eviction policy such as `allkeys-lru`.
- **What happens to a Node app if Redis goes down?** Without an `error` listener it can crash; with one, it should degrade gracefully.
