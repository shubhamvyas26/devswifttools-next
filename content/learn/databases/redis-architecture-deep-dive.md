---
title: Redis and Valkey in production
summary: >-
  How Redis really works: one thread executing every command, the data
  structures that make it useful, persistence and replication trade-offs,
  eviction, clustering, and the commands that take production down.
status: published
updated: '2026-12-11'
level: intermediate
---

# Redis and Valkey in production

At 2 p.m. every Redis-backed endpoint in a company times out for six seconds at once. CPU on the Redis server spikes, then everything recovers. It happens again the next day at the same time. A cron job runs `KEYS session:*` to count active sessions, across 20 million keys.

Redis is extremely fast because it executes commands one at a time on a single thread, in memory. The same design means one slow command blocks every client. Using Redis well is mostly knowing which commands are cheap, which aren't, and what it does with your data when things fail.

## One thread runs every command

![Flowchart: 10,000 clients send commands to an event loop that runs one command at a time, each atomic; GET, SET and INCR take microseconds each, but KEYS * on 20 million keys blocks everyone for seconds](/diagrams/db-redis/loop.svg)

Redis keeps the whole dataset in memory and runs commands on one main thread with an event loop. Since Redis 6, network I/O can use extra threads, and Valkey 8 pushed that further, but command execution is still sequential. That gives two properties:

- **Every command is atomic.** `INCR`, `SETNX` and `LPUSH` need no locks, and `MULTI`/`EXEC` transactions and Lua scripts or functions run without interleaving.
- **A slow command stalls everyone.** O(n) commands on big keys block all clients: `KEYS`, `SMEMBERS` or `HGETALL` on huge collections, `DEL` of a million-element key, `FLUSHALL`. Use `SCAN`, `SSCAN` and `HSCAN` to iterate in small batches, `UNLINK` to delete in the background, and check `SLOWLOG GET` and `redis-cli --bigkeys`.

**Redis and Valkey.** After Redis changed its licence in 2024, the Linux Foundation forked it as **Valkey**, now the default in many clouds. Redis 8 (2025) added an AGPL licence option and bundled JSON, search and time-series features into the core. For the basics here, they behave the same.

## The data structures

Redis is a server for data structures, not just strings:

- **Strings and counters**: caching, `INCR` for counters and rate limits, `SET key val NX PX 30000` for simple locks.
- **Hashes**: objects with fields, such as a session or user profile.
- **Lists**: simple queues (`LPUSH` and `BRPOP`).
- **Sets**: unique members, tags, "who's online".
- **Sorted sets**: members ordered by score, for leaderboards, priority queues and sliding-window rate limiters.
- **Streams**: an append-only log with consumer groups and acknowledgements, for durable-ish event queues.
- **HyperLogLog** for approximate unique counts, **bitmaps** for daily-active flags, and **geo** indexes.

## How Redis keeps data

![Flowchart: the whole dataset lives in memory; RDB snapshots can lose minutes on a crash; the AOF write log loses about 1 second; an asynchronous replica may lose writes on failover](/diagrams/db-redis/persist.svg)

- **RDB** snapshots fork the process and write the dataset periodically. Fast restarts, but you lose writes since the last snapshot.
- **AOF** logs every write. With `appendfsync everysec` you lose about one second on a crash.
- **Replication** is asynchronous, so a failover (Sentinel or a managed service) can lose recently acknowledged writes. `WAIT` reduces but doesn't remove that risk.

So treat Redis as a cache or a fast secondary store. Keep the source of truth for money and orders in a database.

## Memory, eviction and expiry

Set `maxmemory` and an eviction policy. The default, `noeviction`, makes writes fail when memory is full. For caches, use `allkeys-lru` or `allkeys-lfu`. Give cache keys a TTL, and add random jitter to TTLs so thousands of keys don't expire at the same instant and stampede the database.

## Scaling out

**Redis Cluster** splits the keyspace into 16,384 hash slots spread across primaries, each with replicas. Multi-key commands only work when all keys are in one slot, so use **hash tags**: `cart:{user42}` and `wishlist:{user42}` land together. Watch for **hot keys**: one popular key lives on one node, however many nodes you add. Spread it with local caching or by splitting the key.

## Questions interviewers ask

- **Why is Redis fast?** Data in memory, simple data structures, and a single-threaded event loop with no locking.
- **Why is KEYS dangerous in production?** It's O(n) and blocks the single thread. Use SCAN.
- **RDB versus AOF?** Periodic snapshots versus a log of writes. AOF loses less data on a crash.
- **Can Redis lose acknowledged writes?** Yes: through asynchronous replication on failover, or the fsync window.
- **How does Redis Cluster place keys?** Hashing each key to one of 16,384 slots. Hash tags force related keys into the same slot.
- **Which eviction policy for a cache?** `allkeys-lru` or `allkeys-lfu`, with TTLs and jitter.
