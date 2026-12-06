---
title: "Caching"
date: "2026-02-23"
author: "DevSwiftTools"
category: "Backend Engineering"
description: "Where to cache, the four read and write patterns, invalidation, stampedes, cache attacks, Redis deployment choices and the metrics that tell you a cache is working."
tags:
  - caching
  - redis
  - system-design
  - performance
difficulty: "Advanced"
readtime: "28 min"
series: "System Design Mastery"
part: 5
---

# Caching

Phil Karlton's line about cache invalidation being one of the two hard problems in computer science gets quoted so often that people stop hearing it. You start hearing it again the first time support forwards a screenshot of a customer paying yesterday's price.

This post covers where caches sit, how reads and writes flow through them, why invalidation goes wrong, how a cache can take your database down instead of protecting it, how attackers use caches, and how to tell whether yours is doing its job.

## Why the database stops keeping up

Take an online sale. Every product page runs this query:

```sql
SELECT p.*, c.name AS category, s.quantity AS stock,
       AVG(r.rating) AS avg_rating, COUNT(r.id) AS review_count
FROM products p
JOIN categories c ON p.category_id = c.id
JOIN stock s ON p.id = s.product_id
LEFT JOIN reviews r ON p.id = r.product_id
WHERE p.id = 12345
GROUP BY p.id;
```

It takes 50 ms. That sounds fine until you multiply it out:

| Traffic | Requests per second | Database work per second |
|---|---|---|
| Normal day | 1,000 | 50 seconds of query time |
| Sale day | 50,000 | 2,500 seconds of query time |

On a normal day, 50 seconds of work a second is spread over a pool of connections and cores and the database copes. On sale day, no database does 2,500 seconds of work in one second. Queries queue, connections run out, pages time out.

Almost all of those queries ask the same question about the same few hundred popular products. A cache stores the answer the first time and hands it back for the next 49,999 requests. It costs memory and buys time.

## How much faster a cache is

| Where the answer comes from | Typical latency | Compared with in-process memory |
|---|---|---|
| In-process memory (L1) | about 1 µs | 1× |
| Redis on the same network (L2) | about 1 ms | 1,000× slower |
| Database query | about 50 ms | 50,000× slower |
| Database under heavy load | 500 ms and up | 500,000× slower |

The jump from "cached" to "not cached" is three to five orders of magnitude, which is why a cache with a 95% hit rate changes how the whole system behaves.

## Where caching happens

When a team hears "performance problem", the reflex is to add Redis. But a request passes several places where an answer can be kept, and each one suits different data.

A request travels from the browser to a CDN, through the load balancer to an application server (which can hold an in-process cache), on to Redis, and finally to the database. Every hop can cache. The question is what belongs where.

### The browser and the CDN

Static files (images, CSS, JavaScript bundles) can be cached on the user's device:

```http
Cache-Control: public, max-age=31536000, immutable
```

This tells the browser to keep the file for a year and never ask again. It works because build tools put a content hash in the filename, so a changed file gets a new URL.

A CDN such as Cloudflare or CloudFront keeps copies on servers near users. A visitor in Chennai gets the homepage from a Chennai edge server instead of your Mumbai data centre.

Cache here anything that is identical for every user: static assets, public pages, API responses that don't depend on who is asking. Never cache personalised content here. "Hi Rahul, your cart has 3 items" served from a shared CDN cache would show Rahul's cart to everyone.

### In-process memory (L1)

Each application server keeps hot data in its own memory. Reads take a microsecond: no network, no serialisation.

The catch is that ten servers hold ten separate copies. Update a value through server 1 and servers 2 to 10 keep serving the old one until their copies expire. That makes L1 a good fit for data that changes rarely: configuration, feature flags, currency lists, the top 100 products.

### A shared cache (L2)

Redis or Memcached runs as its own service, shared by every application server. Reads take about a millisecond because they cross the network, but every server sees the same value. Session data, user profiles, product details and expensive API responses usually live here.

### Using both

Most production systems put a small L1 with a short TTL in front of Redis:

![Flowchart: check the in-process cache, then Redis, then the database, filling the faster layers on the way back](/diagrams/system-design-part5/02-multi-level-cache.svg)

The L1 copy absorbs repeated reads on the same server, and with hot data that cuts Redis traffic by 80 to 90%. Keep the L1 TTL short (seconds to a few minutes) because that TTL is how long servers can disagree with each other.

## Four ways to read and write through a cache

### Cache-aside

The application owns the logic. It checks the cache; on a miss it reads the database, stores the result and returns it. This is the default pattern, and the one you should reach for unless you have a reason not to.

![Sequence diagram: a miss loads from the database and fills the cache, and the next read is a hit](/diagrams/system-design-part5/22-cache-aside.svg)

```go
func (s *Users) Get(ctx context.Context, id string) (*User, error) {
    key := "user:" + id
    if u, err := s.cache.Get(ctx, key); err == nil {
        return u, nil // hit
    }
    u, err := s.db.FindUser(ctx, id)
    if err != nil {
        return nil, err
    }
    s.cache.Set(ctx, key, u, time.Hour) // a failed cache write is not a failed request
    return u, nil
}
```

```java
public User get(String id) {
    String key = "user:" + id;
    User cached = cache.get(key);
    if (cached != null) return cached; // hit

    User user = db.findUser(id);
    cache.set(key, user, Duration.ofHours(1));
    return user;
}
```

```python
def get_user(user_id: str) -> User:
    key = f"user:{user_id}"
    cached = cache.get(key)
    if cached is not None:
        return cached  # hit

    user = db.find_user(user_id)
    cache.set(key, user, ttl=3600)
    return user
```

```javascript
async function getUser(id) {
  const key = `user:${id}`;
  const cached = await cache.get(key);
  if (cached !== null) return cached; // hit

  const user = await db.findUser(id);
  await cache.set(key, user, { ttlSeconds: 3600 });
  return user;
}
```

Only data someone actually asked for gets cached, and if Redis goes down the code still works, just slower. The costs: the first read of every key is slow, and nothing stops the cache and database from drifting apart. The rest of this post deals with that.

### Read-through

The cache library does the loading. You configure it once with a loader function, and application code just calls `cache.Get(key)`; on a miss, the library calls the loader, stores the result and returns it. Caffeine in Java and many Redis client wrappers work this way.

Business code gets shorter and the caching rules live in one place. The trade-off is that the cache becomes infrastructure everything depends on, and it's harder to treat one query differently from the rest.

### Write-through

Every write updates the database and the cache before the caller gets a response, so a read straight after a write sees the new value.

![Sequence diagram: the service writes the database, then the cache, then confirms to the client](/diagrams/system-design-part5/07-write-through.svg)

Writes get slower because they do two things, and the cache fills up with values nobody may read. Use it where reading your own write matters: profile settings, permissions, anything a user changes and then immediately looks at.

### Write-behind

Writes go to the cache only and return at once. A background job flushes them to the database in batches.

![Sequence diagram: writes land in the cache and are flushed to the database later in one batch](/diagrams/system-design-part5/08-write-behind.svg)

This suits counters. A thousand page-view increments become one `UPDATE ... SET views = views + 1000` a minute later. The price is real: if the cache node dies before a flush, those writes are gone. Use it only for data you can afford to lose, such as view counts, rough analytics and rate counters, and never for money.

## Invalidation

You cached a product at ₹999. The pricing team changes it to ₹899 in the database. Until the cache learns about it, every request gets the old price.

![Sequence diagram: the database changes, a user reads the stale price from the cache, then the invalidation arrives](/diagrams/system-design-part5/23-invalidation-race.svg)

The gap between the database write and the cache catching up might be a millisecond or ten minutes, depending on the strategy. No strategy closes it completely. Each one picks a different balance of staleness, complexity and load.

### Expire after a fixed time (TTL)

Every entry carries a time-to-live, and once it passes the next read goes to the database.

![Sequence diagram: a read within the TTL is served from cache; after expiry the read goes to the database and resets the TTL](/diagrams/system-design-part5/05-ttl-strategy.svg)

The TTL is the worst-case staleness, and choosing it is a direct trade:

| | Short TTL (1 minute) | Long TTL (1 hour) |
|---|---|---|
| Worst-case staleness | 1 minute | 1 hour |
| Typical hit rate | 60–70% | 95% and up |
| Database load | Higher | Lower |

Give each kind of data its own TTL. Product descriptions can live for ten minutes, user settings for an hour, feature flags for five minutes. One TTL for everything is always wrong for something.

### Invalidate on change

When data changes, publish an event, and listeners delete the affected keys.

![Flowchart: a price write reaches the database, change data capture publishes it to Kafka, and invalidators on each server clear Redis and the in-process copy](/diagrams/system-design-part5/06-event-based.svg)

Staleness drops to however long the event takes to arrive, usually milliseconds. You pay for it with a message bus, consumers to run, and a new failure mode: a lost or delayed event leaves a stale entry in place until its TTL expires. That's why event-based invalidation still keeps a TTL as a backstop.

Capturing changes from the database's own log (change data capture, with a tool like Debezium) is safer than publishing from application code. A code path that writes the database but forgets to publish will happen eventually; the database log never forgets.

Remember the keys derived from the one you changed. A price change invalidates `product:123`, but also the category listing that shows it, the search result page and any "deals under ₹1,000" list. Missing a derived key is the most common invalidation bug.

### Change the key instead of deleting it

Put a version number in the key: `product:123:v7`. When the product changes, bump the version in the database to 8. Readers build the key from the current version, so they never find the old entry; it just sits there until its TTL removes it.

There's no delete to lose and no race between delete and reload, because a reader sees version 7 or version 8, never half of each. The price is memory spent on orphaned entries and one extra lookup to fetch the current version. Many teams keep that version in L1 so the lookup is nearly free.

## Cache stampede

Your most popular product has ten thousand people looking at it, and its cache entry expires.

![Sequence diagram: thousands of requests miss the cache at the same moment and all send the same query to the database](/diagrams/system-design-part5/10-stampede-problem.svg)

Every request misses at the same instant, and every one runs the same query. The cache was meant to protect the database, and the moment it expires the database takes a bigger spike than it would without any cache. This is a cache stampede, also called a thundering herd. There are three standard defences, and they combine well.

### Let one request do the work

Concurrent misses for the same key share a single load: the first caller runs the query, and the rest wait for its result.

![Sequence diagram: three requests ask for the same key, one query runs, and all three receive the result](/diagrams/system-design-part5/11-singleflight.svg)

Go ships this as `golang.org/x/sync/singleflight`. In other languages you keep a map from key to the in-flight load and hand latecomers the same future or promise.

```go
var group singleflight.Group

func (s *Products) Get(ctx context.Context, id string) (*Product, error) {
    if p, err := s.cache.Get(ctx, id); err == nil {
        return p, nil
    }
    v, err, _ := group.Do(id, func() (any, error) {
        p, err := s.db.FindProduct(ctx, id)
        if err == nil {
            s.cache.Set(ctx, id, p, time.Hour)
        }
        return p, err
    })
    if err != nil {
        return nil, err
    }
    return v.(*Product), nil
}
```

```java
private final ConcurrentHashMap<String, CompletableFuture<Product>> inFlight = new ConcurrentHashMap<>();

public Product get(String id) {
    Product cached = cache.get(id);
    if (cached != null) return cached;

    CompletableFuture<Product> load = inFlight.computeIfAbsent(id, k ->
        CompletableFuture.supplyAsync(() -> {
            Product p = db.findProduct(k);
            cache.set(k, p, Duration.ofHours(1));
            return p;
        }).whenComplete((p, e) -> inFlight.remove(k)));
    return load.join();
}
```

```python
in_flight: dict[str, asyncio.Task] = {}

async def get_product(product_id: str) -> Product:
    if (cached := await cache.get(product_id)) is not None:
        return cached

    if product_id not in in_flight:
        async def load():
            try:
                product = await db.find_product(product_id)
                await cache.set(product_id, product, ttl=3600)
                return product
            finally:
                in_flight.pop(product_id, None)
        in_flight[product_id] = asyncio.create_task(load())
    return await in_flight[product_id]
```

```javascript
const inFlight = new Map();

async function getProduct(id) {
  const cached = await cache.get(id);
  if (cached !== null) return cached;

  if (!inFlight.has(id)) {
    const load = db.findProduct(id)
      .then(async (product) => { await cache.set(id, product, { ttlSeconds: 3600 }); return product; })
      .finally(() => inFlight.delete(id));
    inFlight.set(id, load);
  }
  return inFlight.get(id);
}
```

Ten thousand requests become one query per server. Across 20 servers that's 20 queries, which any database can handle. If even that's too many, a short Redis lock (`SET key:lock 1 NX PX 5000`) makes it one query across the whole fleet, with the others briefly serving stale data or retrying.

### Refresh before it expires

Don't wait for the entry to expire. When a read finds an entry in the last stretch of its life, it occasionally starts a background refresh.

![Flowchart: if little time remains on the entry, a small random share of reads trigger a background refresh; every read returns the cached value](/diagrams/system-design-part5/12-probabilistic-refresh.svg)

With a one-hour TTL, refreshing in the last six minutes with a 10% chance per read means a hot key gets refreshed long before it expires, while a cold key, read rarely, just expires normally. Paired with single-flight, only one of those refreshes actually hits the database.

### Serve stale data while refreshing

Keep the old value past its expiry. A read that finds an expired entry returns it at once and starts a refresh in the background.

![Sequence diagram: the client gets the stale value immediately while a background job reloads the fresh one](/diagrams/system-design-part5/13-stale-while-revalidate.svg)

For most screens, a price from thirty seconds ago shown instantly beats the current price after a spinner. HTTP has the same idea built in: `Cache-Control: max-age=60, stale-while-revalidate=300` lets a CDN do exactly this for you.

## How attackers use a cache

A cache is part of your attack surface. Each attack below has an accidental twin that causes the same outage with no attacker involved.

| Attack | What happens | Main defence |
|---|---|---|
| Penetration | Requests for keys that don't exist skip the cache every time | Cache "not found" results; a Bloom filter in front |
| Avalanche | Many keys expire together and the database takes the whole load | Random jitter on TTLs; a circuit breaker on the database |
| Poisoning | A bad response is cached and served to everyone | Validate keys; keep request headers out of cached responses |
| Hot key | One key gets more traffic than one Redis node can serve | Rate limits; copy hot keys into L1 |
| Data exposure | Someone reaches Redis and reads everything in it | Private network, authentication, TLS, no secrets in the cache |

### Penetration

An attacker requests `/user/99999999999` a hundred thousand times a second. The user doesn't exist, so nothing gets cached, so every request reaches the database. Your miss path becomes the weapon.

The fix is to cache the absence too. Store a "not found" marker under the key with a short TTL (a few minutes), and the second request for a missing user never reaches the database. Keep the TTL short so a user who signs up a minute later isn't stuck as "not found".

For key spaces you know in advance, put a Bloom filter in front. It answers "definitely not present" or "maybe present" from a small bit array: about 1.2 GB covers a billion IDs at a 1% false-positive rate. Requests for IDs that were never issued are rejected without touching the cache or the database.

### Avalanche

You bulk-load a million products at midnight, all with a one-hour TTL. At 1 a.m. they all expire together and the database receives a million queries. The usual cause is a deploy or warm-up script; an attacker who learns your TTLs can trigger the same thing on purpose.

Never give a batch of keys the same TTL. Add random jitter so the expiries spread out:

```go
func jitter(base time.Duration) time.Duration {
    return base + time.Duration((rand.Float64()*0.4-0.2)*float64(base)) // ±20%
}
```

```java
static Duration jitter(Duration base) {
    double factor = 0.8 + ThreadLocalRandom.current().nextDouble() * 0.4; // ±20%
    return Duration.ofMillis((long) (base.toMillis() * factor));
}
```

```python
def jitter(base_seconds: int) -> int:
    return int(base_seconds * random.uniform(0.8, 1.2))  # ±20%
```

```javascript
const jitter = (baseSeconds) => Math.round(baseSeconds * (0.8 + Math.random() * 0.4)); // ±20%
```

A one-hour TTL now expires anywhere between 48 and 72 minutes, spreading the reloads over 24 minutes instead of one second.

As a second line, put a circuit breaker in front of the database. When errors and latency pass a threshold, it stops sending queries for a while and the service returns stale data or a degraded response instead of piling more load onto a struggling database.

### Poisoning

The attacker gets a harmful response into the cache, and the cache faithfully serves it to everyone. The classic web version abuses headers the cache ignores but the application uses:

```http
GET /product/123 HTTP/1.1
Host: shop.example.com
X-Forwarded-Host: evil.example
```

If the page builds links from `X-Forwarded-Host` and a CDN caches it under `/product/123`, every visitor gets links pointing to the attacker's site. Researchers found this class of bug in several major CDNs in 2018–2020.

Defences:

- Build cache keys only from validated values. If a product ID must be numeric, check that it is before it goes anywhere near a key.
- Make sure every request header that changes the response is either part of the cache key (through `Vary`) or ignored by the application.
- For high-value data in a shared cache, store it with an HMAC signature and check the signature on read. A mismatch means tampering: delete the entry and raise an alert.

### Hot keys

One Redis node handles roughly 100,000 operations per second, and every request for a given key goes to the same node. Point a botnet (or a celebrity's tweet) at `/api/trending` and that node's CPU hits 100%, slowing every other key on it.

Rate-limit the endpoint per client. Then detect keys read more than, say, a thousand times a minute and copy them into each server's L1 for a few seconds. Load spreads across the whole application fleet instead of landing on one Redis node. Some teams also store a few copies of the hottest keys (`trending:0` to `trending:7`) and pick one at random on read.

### Data exposure

Redis exposed to the internet with no password is still common enough that scanners look for it all day. Anyone who connects can run `KEYS *` and read every session token you cached.

Bind Redis to the private network only and require authentication:

```text
bind 10.0.1.15
protected-mode yes
requirepass <a long random secret from your secret store>
```

On Redis 6 and later, give each client only the commands and key patterns it needs:

```text
ACL SETUSER app on >app-secret ~cache:* +get +set +del +expire
ACL SETUSER ops on >ops-secret ~* +@all
```

Turn on TLS so cached data doesn't cross the network in plain text:

```text
port 0
tls-port 6379
tls-cert-file /etc/redis/tls/redis.crt
tls-key-file /etc/redis/tls/redis.key
tls-ca-cert-file /etc/redis/tls/ca.crt
```

Finally, keep secrets out of the cache entirely. Store a hash of a session token instead of the token itself, and never cache card numbers or passwords, encrypted or not.

### Before going live

- [ ] Redis listens only on a private network
- [ ] Authentication and per-client ACLs are on
- [ ] TLS is on between applications and Redis
- [ ] No secrets in cached values; sensitive fields hashed or left out
- [ ] Cache keys are built only from validated input
- [ ] "Not found" results are cached with a short TTL
- [ ] TTLs have jitter
- [ ] Hot endpoints are rate-limited
- [ ] Alerts exist for hit rate, evictions and unusual key patterns

## An incident: users seeing other users' avatars

A bug that took three days to find.

Users reported that sometimes, on someone else's profile, they saw a third person's picture. It was rare and impossible to reproduce on demand. The database rows were right, the API responses we sampled were right, and the frontend rendered whatever the API gave it.

There turned out to be two separate problems.

First, the app read from two Redis clusters (a primary and a secondary, for load) and wrote only to the primary. Replication to the secondary usually lagged by milliseconds, but at peak it lagged by seconds. A user who changed their picture and reloaded would sometimes get their old one back. That explained stale avatars, but not other people's.

Second, the cross-user bug. The cache key was built as `user:<id>:avatar` from a request object that came from our HTTP framework's object pool. Under heavy concurrency, the pool sometimes handed out an object before its fields were fully reset, so for a moment `userID` held the previous request's value. We cached user B's avatar under user A's key, and everyone viewing A saw B until the TTL ran out.

The fix:

1. Fixed the object pool's reset so a reused object is cleared before it's handed out.
2. Added a check that the user ID in the key matches the ID in the stored value; a mismatch is dropped and logged.
3. Moved to one Redis primary with Sentinel failover and stopped reading from a lagging cluster.

Cache bugs are intermittent by nature, because they depend on timing and on which server and which entry a request happens to hit. Trace cache reads and writes (OpenTelemetry spans with the key and hit or miss as attributes) before you need them, not after.

## Choosing a Redis deployment

"Add Redis" names a product, not a design. The deployment you choose decides what happens when a node dies.

### Single instance

One Redis server handles roughly 100,000 operations per second, and about 25 GB of data is a practical ceiling. If it dies, the cache is empty and every request goes to the database until it's back and refilled. That's fine for development, small apps, or data the database can serve at full load for a few minutes.

### Primary and replicas with Sentinel

Writes go to a primary, which copies them to replicas. Separate Sentinel processes watch the primary and run a failover when it disappears:

![Flowchart: Sentinels notice the primary is down, agree by majority, promote a replica and redirect clients](/diagrams/system-design-part5/24-sentinel-failover.svg)

You get high availability, but no extra capacity: all the data still has to fit on one node. Run at least three Sentinels on separate machines so a majority can still agree when one machine fails. Writes acknowledged just before a failover can be lost, because replication is asynchronous.

### Redis Cluster

Cluster splits the key space into 16,384 hash slots and spreads them across several primaries, each with its own replicas. A key's slot is `CRC16(key) mod 16384`:

| Key | Slot | Node |
|---|---|---|
| `user:123` | 7842 | Node 2 |
| `product:456` | 2103 | Node 1 |

Capacity grows with the number of nodes. The catch is that a multi-key command (`MGET`, a transaction, a Lua script) only works when every key is in the same slot. Hash tags handle that: only the part inside braces is hashed, so these three keys always land together:

```text
cache:{user:123}:profile
cache:{user:123}:settings
cache:{user:123}:permissions
```

### Which one

![Decision flowchart: a cluster when data or traffic outgrows one node; otherwise Sentinel if the app cannot survive a cold cache, or a single instance if it can](/diagrams/system-design-part5/15-redis-decision.svg)

## Knowing whether the cache works

A cache nobody measures turns into a liability: it might be serving stale data, evicting everything, or doing nothing at all. Track four numbers.

**Hit rate**: hits divided by hits plus misses. Most read-heavy workloads should stay above 95%. When it drops, work through the likely causes in order:

![Decision flowchart for a low hit rate: rising evictions mean the cache is too small, early expiry means the TTL is too short, many single reads mean long-tail traffic](/diagrams/system-design-part5/19-hit-rate-analysis.svg)

**Latency**: track p50 and p99 for cache calls. On a healthy Redis, p99 stays under about 5 ms. A rising p99 with a flat p50 usually means hot keys or network trouble; a rising p50 means Redis itself is overloaded.

**Memory and evictions**: Redis evicts keys when it reaches `maxmemory`. Keep usage under about 80% and evictions near zero. A steady eviction rate means the cache is too small for its working set, and the hit rate will show it soon.

When memory is full, the eviction policy decides what goes. Set it deliberately, because Redis's default (`noeviction`) rejects writes instead:

| Policy | Evicts | Suits |
|---|---|---|
| `allkeys-lru` | The least recently used key | Most caches: recent data is likely to be read again |
| `allkeys-lfu` | The least frequently used key | Stable popular items, where a one-off scan shouldn't push them out |
| `volatile-ttl` | Keys closest to expiry, among those with a TTL | Mixing cached data with keys that must never be evicted |
| `noeviction` | Nothing; writes fail | Redis used as a primary store, not a cache |

**Errors**: timeouts and connection failures to the cache. Every one is a request that fell through to the database.

Measure in the one wrapper every cache call goes through, not at each call site. Count hits, misses and errors, record latency, and label by key prefix (`user`, `product`, `session`) rather than full key, or your metrics system will drown in millions of labels.

## Talking about caching in an interview

When caching comes up in a system design interview, cover these in order:

1. **What to cache, and how stale it can be.** "Product pages are read 1,000 times for each write and can be 30 seconds stale, so they're a good fit. The stock count at checkout is not; we read that from the database."
2. **Where.** "A small in-process cache with a 30-second TTL for the hottest products, in front of Redis with a 10-minute TTL."
3. **How it stays fresh.** "Change data capture from the products table deletes the Redis key on change; the TTL is the backstop if an event is lost."
4. **What happens at the edges.** "Single-flight for concurrent misses, jittered TTLs, hot keys copied into L1. If Redis is down we fall back to the database behind a rate limit."
5. **Security.** "Redis on a private network with authentication and TLS, 'not found' results cached, keys built only from validated IDs."
6. **How you'd know.** "Alert when the hit rate drops below 90%, when p99 passes 5 ms, or when evictions climb."

Interviewers mostly want to hear that you know a cache is a trade-off: speed in exchange for staleness, more moving parts, and new ways for the system to fail.

## Key takeaways

1. A cache trades memory and freshness for speed. Decide how stale each kind of data may be before you pick a TTL.
2. In-process L1 in front of a shared L2 gives microsecond reads for hot data. Keep the L1 TTL short, because servers disagree for that long.
3. Cache-aside is the default. Write-through when users must read their own writes; write-behind only for data you can lose.
4. Invalidation never fully closes the staleness window. Events get it to milliseconds, and TTLs catch what events miss.
5. An expiring hot key can hit the database harder than having no cache. Single-flight, early refresh and serving stale data prevent it.
6. Cache misses, mass expiry, poisoned entries, hot keys and an open Redis port are all real attacks. Each has a cheap defence.
7. Pick a Redis deployment by what must survive a node failure, and measure hit rate, latency, evictions and errors from day one.
