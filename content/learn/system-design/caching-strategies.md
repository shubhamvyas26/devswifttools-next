---
title: Caching
summary: >-
  What a cache is and where caches live, hits and misses, how writes
  reach the cache (write-through, write-around, write-back), eviction
  policies with measured hit rates, distributed and shared caches, and
  the failures that take sites down: stampedes, cold caches and stale
  data.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: intermediate
---
## The day Slack's cache emptied

On 22 February 2022, Slack was upgrading the service-discovery agent on its servers, a quarter of the fleet at a time. Each time the agent restarted on a cache server, that server dropped out of the list of healthy cache nodes and was replaced by an empty spare. Slack's write-up describes what followed: "As cache nodes were removed sequentially from the fleet, Mcrib continued to update the mcrouter configuration, promoting spare nodes to serving state and flushing nodes that left and rejoined. This caused the cache hit rate to drop."

One query was normally almost always answered from the cache, so it didn't matter that, uncached, it had to ask every shard of a database. With the cache emptying at peak traffic, "the read load increased superlinearly in relation to the percentage of cache misses". The database queries started timing out, "which meant that the cache could not be filled" ([Slack's write-up](https://slack.engineering/slacks-incident-on-2-22-22/)). The cache couldn't recover because the database was overloaded, and the database was overloaded because the cache was empty.

The database had been sized for the traffic that got past the cache, not for all of it. That's true of most systems with a cache, and it's the thing to keep in mind through the rest of this lesson.

## What a cache is

> "There are only two hard things in Computer Science: cache invalidation and naming things." — Phil Karlton, as quoted by [Martin Fowler](https://martinfowler.com/bliki/TwoHardThings.html)

A cache is a small, fast store that keeps copies of data so you don't have to fetch it from a slower place every time. It trades capacity for speed: it holds a subset of the data, usually for a limited time, while the database behind it holds all of it, durably.

Caches work because of **locality**: data used recently is likely to be used again soon, and data near it is likely to be used too ([Drepper, on CPU caches](https://lwn.net/Articles/252125/)). Where requests rarely repeat, a cache does little.

The usual way an application uses a cache is called **cache-aside**, or lazy loading. The app checks the cache first; on a miss, it reads the database and puts the result in the cache, with an expiry time (TTL), for next time ([AWS](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html)). Facebook built its memcache system this way, as "a demand-filled look-aside cache" ([Facebook, NSDI 2013](https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala)).

![Sequence diagram of cache-aside: the app asks the cache for product 42, misses, reads the database, and stores the row in the cache with a five-minute TTL; on update it writes the database first and then deletes the cache key](/diagrams/prep/caching-strategies/cache-aside.svg)

### How much a cache saves

A cache only helps if reading it is cheaper than doing the work. This script measures three reads on one machine: a 1 KB value from Redis, a row from a SQLite table by its primary key, and a report query that adds up 500,000 orders. Then it has 100 clients ask for the report at the same moment, right after it has expired from the cache:

```bash
redis-server --port 6499 --save "" --daemonize yes
python3 bench.py
redis-cli -p 6499 shutdown nosave
```

```python
# Cache vs database read cost, and a cache stampede with and without a lock.
# Needs a Redis server on localhost:6499 (redis-server --port 6499 --save "") and Python 3 (stdlib only).
import os, socket, sqlite3, statistics, tempfile, threading, time

def redis(*args, _local=threading.local()):
    s = getattr(_local, "s", None)
    if s is None:
        s = _local.s = socket.create_connection(("127.0.0.1", 6499)); _local.f = s.makefile("rb")
    s.sendall(b"*%d\r\n" % len(args) + b"".join(b"$%d\r\n%s\r\n" % (len(a), a) for a in (x if isinstance(x, bytes) else str(x).encode() for x in args)))
    line = _local.f.readline()
    if line[:1] == b"-": raise RuntimeError(line.decode().strip())
    if line[:1] == b"$":
        n = int(line[1:]); return None if n < 0 else _local.f.read(n + 2)[:-2]
    return line[1:].strip()

db_path = os.path.join(tempfile.mkdtemp(), "shop.db")
db = sqlite3.connect(db_path)
db.execute("create table orders (id integer primary key, customer integer, total real)")
db.executemany("insert into orders values (?, ?, ?)", ((i, i % 1000, i % 97) for i in range(500_000)))
db.commit()
POINT = "select total from orders where id = ?"
REPORT = "select customer, sum(total) from orders group by customer order by 2 desc limit 10"

def median_us(fn, n):
    ts = []
    for _ in range(n):
        t = time.perf_counter(); fn(); ts.append((time.perf_counter() - t) * 1e6)
    return statistics.median(ts)

redis("SET", "report", "x" * 1024)
print(f"cache GET, 1 KB value         {median_us(lambda: redis('GET', 'report'), 5000):10.1f} us")
print(f"database read by primary key  {median_us(lambda: db.execute(POINT, (12345,)).fetchone(), 5000):10.1f} us")
print(f"database report query         {median_us(lambda: db.execute(REPORT).fetchall(), 20):10.1f} us")

def stampede(use_lock, clients=100):
    redis("DEL", "report", "report:lock")
    loads, lock = [0], threading.Lock()
    start = threading.Barrier(clients)
    def client():
        conn = sqlite3.connect(db_path)
        start.wait()
        while redis("GET", "report") is None:
            if not use_lock or redis("SET", "report:lock", "1", "NX", "PX", "5000") == b"OK":
                with lock: loads[0] += 1
                redis("SET", "report", repr(conn.execute(REPORT).fetchall()), "EX", "60")
                break
            time.sleep(0.005)  # someone else is loading it: wait, then look again
    t = time.perf_counter()
    ts = [threading.Thread(target=client) for _ in range(clients)]
    for x in ts: x.start()
    for x in ts: x.join()
    return loads[0], time.perf_counter() - t

for label, use_lock in (("no lock", False), ("lock (SET NX)", True)):
    n, secs = stampede(use_lock)
    print(f"stampede, 100 clients, {label:14s} database queries {n:3d}   all served in {secs*1000:7.0f} ms")
```

On a MacBook (Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3, SQLite from the Python standard library, Redis 8.6.1), 7 December 2026, three runs:

| Read | Median |
|---|---|
| Cache GET, 1 KB value | 58 to 63 µs |
| Database read by primary key | 3.7 to 3.8 µs |
| Database report query | 80 ms |

The cache was about 15 times *slower* than the primary-key read, because SQLite runs inside the program while Redis is a network round trip away, even on the same machine. And it was over 1,000 times faster than the report. Cache work that's expensive to repeat, not reads that are already cheap.

## Caches all the way down

Caching isn't only a server-side trick. Your processor has its own caches, in levels: L1 is the smallest and fastest, L2 is larger and slower, and many processors add a shared L3. Each cache entry is "tagged using the address of the data word in the main memory", so a read searches the caches for a matching tag, nearest level first ([Drepper](https://lwn.net/Articles/252125/)). Data that isn't in any of them comes from main memory, and it's copied into the cache on the way, ready for next time.

A system design usually stacks several caches the same way:

| Layer | Example | Good for |
|---|---|---|
| Browser | HTTP `Cache-Control` headers | static files, per-user pages |
| CDN | edge servers near users ([CDN](/learn/system-design/cdn)) | images, video, static pages, public API responses |
| App server memory | a map with LRU eviction | tiny, very hot data |
| Shared cache | Redis, Memcached | data all app servers use: sessions, objects, query results |
| DNS | resolver and OS caches ([DNS](/learn/system-design/dns)) | name lookups |
| Database | its own buffer pool | recently used pages of tables and indexes |

The closer a cache is to the user, the more it saves and the harder it is to clear.

## Cache hit and cache miss

A **cache hit** is a request answered from the cache. A **cache miss** is one the cache can't answer, so the data comes from the slower store and, usually, gets copied into the cache.

You'll also hear caches called **cold**, **warm** or **hot**. Some descriptions tie these to the processor's L1, L2 and L3, but in system design they describe how full the cache is. A cold cache is an empty one, after a restart or on a new server: almost every request misses. Facebook's paper describes a "cold cluster" as one "that has an empty cache", and gives the problem its own fix, letting the cold cluster read from a warm one rather than from the database ([Facebook, NSDI 2013](https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala)). A warm cache is filling up; a hot one holds most of what's being asked for.

The **hit rate**, the share of requests that hit, is the number to watch, because the database sees what's left. At a 95% hit rate the database gets 5% of reads; at 80% it gets 20%, four times as many. Slack's incident is that multiplication happening live.

## Cache invalidation

When the data changes, the cached copy is wrong until it's updated or removed. Invalidation is marking or removing those stale copies, and how writes reach the cache decides how stale they can get. The three classic patterns:

![Three write paths: in write-through, the app writes the cache, the cache writes the database, and the app gets an acknowledgement after both; in write-around, the app writes only the database and the cache is not updated, so the next read misses; in write-back, the app writes the cache and gets an acknowledgement at once, and the cache writes the database later in the background](/diagrams/prep/caching-strategies/writes.svg)

### Write-through

Every write goes to the cache and the database, and the write isn't complete until both have it. The Linux kernel's block cache, dm-cache, describes it exactly: a write "will not complete until it has hit both the origin and cache devices" ([kernel docs](https://docs.kernel.org/admin-guide/device-mapper/cache.html)).

- **Pro:** reads find fresh data in the cache. AWS puts it as "Data in the cache is never stale" ([AWS](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html)), as long as both writes succeed; if the database write succeeds and the cache write fails, they disagree until the next write.
- **Con:** every write pays for two writes, and data that's written but never read still takes cache space. A new or restarted cache node is also empty until data is written again, which AWS lists as "Missing data".

### Write-around

Writes go straight to the database and skip the cache; the cache only fills when someone reads. The Linux bcache driver offers it as a mode alongside writethrough and writeback, as `writearound` ([kernel docs](https://docs.kernel.org/admin-guide/bcache.html)).

- **Pro:** data that's written and rarely read never takes cache space, and writes cost only one write.
- **Con:** the first read after a write always misses and goes to the slower store, which hurts apps that write something and read it straight back.

With cache-aside, writes usually go around the cache too, and the app deletes the cache entry so the next read reloads it. More on why it deletes rather than updates, below.

### Write-back

Writes go only to the cache and are acknowledged at once; the cache writes them to the database later. In dm-cache's words, "a write to a block that is cached will go only to the cache and the block will be marked dirty" ([kernel docs](https://docs.kernel.org/admin-guide/device-mapper/cache.html)). Write-back is also called write-behind.

- **Pro:** fast writes, and many writes to the same data can be merged into one.
- **Con:** if the cache loses data before it's written back, those writes are gone. Replicating the cache, so that more than one copy acknowledges each write, narrows that window; it doesn't close it unless the replicas fail independently.

### Delete, don't update

With cache-aside, the app writes the database and then deletes the cache entry rather than writing the new value into it. Facebook's reason: "We choose to delete cached data instead of updating it because deletes are idempotent" ([Facebook, NSDI 2013](https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala)). Repeating a delete, or doing two deletes in either order, leaves the same result: no entry, and the next read loads the current value. Two updates landing in the wrong order leave the older value cached.

Deleting still leaves a race, which the same paper calls a "stale set": a reader misses, reads the old value from the database, and puts it in the cache just after a writer's delete. Facebook's fix is a lease, a token the cache hands to the client that missed, which the client must present when it fills the cache, so a late, stale fill can be refused. Without leases, a TTL on every entry bounds how long a stale value can last.

## Eviction policies

When the cache is full, something has to go. The policy decides what:

- **First in, first out (FIFO):** evict the entry that was added first, however much it's used.
- **Last in, first out (LIFO):** evict the entry that was added most recently.
- **Least recently used (LRU):** evict the entry untouched for longest.
- **Most recently used (MRU):** evict the entry used most recently.
- **Least frequently used (LFU):** evict the entry used least often.
- **Random replacement:** evict any entry, chosen at random.

Which is best depends on how your data is read, so here are two workloads against a 1,000-entry cache. In the first, a few keys out of 100,000 are very popular and most are rarely read, a common shape for real traffic. In the second, the same 1,200 keys are read in order, over and over, like a job scanning a table slightly too big for the cache:

```python
# Hit rate of six eviction policies on two workloads, cache of 1,000 entries.
import random, itertools
from collections import OrderedDict, Counter

def run(policy, requests, size=1000, seed=1):
    rng = random.Random(seed)
    cache, freq, hits = OrderedDict(), Counter(), 0   # OrderedDict keeps insertion or use order
    for key in requests:
        freq[key] += 1
        if key in cache:
            hits += 1
            if policy in ("LRU", "MRU"): cache.move_to_end(key)
            continue
        if len(cache) >= size:
            if policy in ("FIFO", "LRU"): cache.popitem(last=False)
            elif policy in ("LIFO", "MRU"): cache.popitem(last=True)
            elif policy == "LFU": del cache[min(cache, key=freq.__getitem__)]
            else: del cache[rng.choice(list(cache))]
        cache[key] = True
    return hits / len(requests) * 100

rng = random.Random(42)
keys = 100_000
weights = [1 / (k + 1) for k in range(keys)]                        # a few keys are very popular (Zipf)
skewed = rng.choices(range(keys), weights=weights, k=200_000)
loop = list(itertools.islice(itertools.cycle(range(1200)), 200_000))  # the same 1,200 keys read in order, over and over

print(f"{'policy':6s} {'skewed':>8s} {'loop':>8s}")
for p in ("FIFO", "LIFO", "LRU", "MRU", "LFU", "Random"):
    print(f"{p:6s} {run(p, skewed):7.1f}% {run(p, loop):7.1f}%")
```

Same machine and date as above, 200,000 requests per workload:

| Policy | Popular keys: hit rate | Repeated scan: hit rate |
|---|---|---|
| FIFO | 46.3% | 0.0% |
| LIFO | 50.5% | 82.8% |
| LRU | 50.4% | 0.0% |
| MRU | 4.0% | 82.9% |
| LFU | 60.6% | 0.0% |
| Random | 46.3% | 68.2% |

On popular keys, LFU wins because it holds on to the keys read most often, and MRU is close to useless because it throws away exactly what's in demand. On the repeated scan, LRU and FIFO get nothing: each key is evicted just before it's needed again. MRU and LIFO do well there, which is why they exist. Random is never the best and never the worst. (This LFU counts every read since the start; real ones, like Redis's, use approximate counters that fade over time.)

Redis offers LRU, LFU and random among its `maxmemory-policy` settings, and approximates LRU by sampling: it "samples a small number of keys at random and then evicts the ones with the longest time since last access" ([Redis docs](https://redis.io/docs/latest/develop/reference/eviction/)). The [LRU cache design](/learn/lld/lru-cache-design) shows how an exact LRU is built.

## Distributed cache

A distributed cache pools the memory of several machines into one cache, so it can grow beyond what one machine holds. Memcached describes itself as a "distributed memory object caching system" for "speeding up dynamic web applications by alleviating database load" ([Memcached](https://memcached.org/)). The client picks which node holds each key, usually with [consistent hashing](/learn/system-design/consistent-hashing), so adding a node only moves a share of the keys. Redis Cluster instead splits keys into 16,384 hash slots spread over its nodes ([Redis docs](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/)).

## Global cache

A global cache is a single cache that every application server shares, instead of each server keeping its own. In the classic description, when a request misses, the cache itself fetches the data from the database: a read-through cache. With a cache on each server, a value is fetched and stored once per server and each copy goes stale on its own schedule; with a shared cache it's fetched once, but every read is a network trip, and the cache is now something every server depends on.

![Two layouts: on the left, two app servers each keep their own cache and read the database directly; on the right, app servers use a cache client that picks one of three cache nodes by key, and on a miss a read-through cache loads the data from the database itself](/diagrams/prep/caching-strategies/shared.svg)

## Use cases

- **Database caching:** query results and objects, as above.
- **Content delivery networks:** copies of files on servers near users ([CDN](/learn/system-design/cdn)).
- **DNS caching:** answers kept for their TTL ([DNS](/learn/system-design/dns)).
- **API caching:** responses to repeated API calls, kept at a gateway or in the client.

### When not to cache

- **When reading the cache costs as much as the source.** The primary-key read above was faster than the cache.
- **When requests rarely repeat.** A cache's benefit comes from repeated reads; random access gets little.
- **When the data changes all the time,** so the cached copy is almost always out of date and most reads go to the source anyway.

And a cache isn't a place to keep data permanently. Caches are usually held in memory and can evict, restart or lose data at any time. Facebook's paper says it plainly: memcache "is not the authoritative source of the data and is therefore allowed to evict cached data".

## Advantages

- Better performance and lower latency for repeated reads.
- Less load on the database, as long as the hit rate holds.
- Less network traffic, when the cache is closer than the source.
- Higher read throughput than the database alone could give.

## Where caches take sites down

### Stampede

A popular entry expires, and every request that arrives before it's refilled misses and runs the same expensive query. In the benchmark above, 100 clients asking for the expired report at once ran it 100 times, and the last answer took about 2.5 seconds. With a lock, so that only the client that wins it runs the query and the others wait for its result, the query ran once and every client had its answer in under 100 ms.

![Sequence diagram: the report key has just expired; 100 clients all ask the cache at once and all miss; they send 100 copies of the same 80 ms query to the database, which compete with each other, and the last answer arrives after about 2.5 seconds; then all 100 clients write the same value back to the cache](/diagrams/prep/caching-strategies/stampede.svg)

| 100 clients, report just expired | Database queries | All clients answered in |
|---|---|---|
| No lock | 100 | 2,386 to 2,640 ms |
| Lock with Redis `SET NX` | 1 | 96 to 100 ms |

The lock uses Redis's `SET` with the `NX` option, which will "Only set the key if it does not already exist" ([Redis docs](https://redis.io/docs/latest/commands/set/)), plus an expiry so a crashed loader can't hold it forever. Facebook's leases do the same job at scale: for a set of keys prone to this problem, peak database queries went from 17,000 a second without leases to 1,300 a second with them ([Facebook, NSDI 2013](https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala)).

### Cold cache

An empty cache sends everything to the database, which is Slack's incident. Restart or replace cache nodes a few at a time, warm a new cache before it takes full traffic (Facebook reads from a warm cluster), and know what hit rate your database is sized for.

### Stale data

Every cached value is a second copy that can disagree with the first. Decide per kind of data how stale is acceptable: a product description can be minutes old; a bank balance usually shouldn't be cached at all. Put a TTL on every entry so mistakes expire on their own.

## Examples

- [Redis](https://redis.io/)
- [Memcached](https://memcached.org/)
- [Amazon ElastiCache](https://aws.amazon.com/elasticache/)
- [Aerospike](https://aerospike.com/)

## Questions interviewers ask

1. **What is cache-aside?** The app reads the cache; on a miss it reads the database and fills the cache. On writes it updates the database and deletes the cache entry.
2. **Why delete the cache entry on a write instead of updating it?** Deletes are idempotent; two updates can land in the wrong order and leave an old value cached.
3. **Write-through, write-around or write-back?** Write-through for data read soon after it's written; write-around for data written often and read rarely; write-back only where losing the latest writes on a crash is acceptable.
4. **What is a cache stampede, and how do you stop it?** Many requests missing on the same key at once and all hitting the database; let one load it, with a lock or lease, while the others wait.
5. **What happens if the cache goes down?** The database gets every read. Size for it, restart cache nodes gradually, and warm new ones before they take traffic.

## Sources

- Slack Engineering, [Slack's incident on 2-22-22](https://slack.engineering/slacks-incident-on-2-22-22/)
- Nishtala et al., [Scaling Memcache at Facebook](https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala), NSDI 2013
- AWS, [Caching strategies for ElastiCache](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html)
- Linux kernel docs, [dm-cache](https://docs.kernel.org/admin-guide/device-mapper/cache.html) and [bcache](https://docs.kernel.org/admin-guide/bcache.html)
- Ulrich Drepper, [Memory part 2: CPU caches](https://lwn.net/Articles/252125/), LWN
- Redis, [key eviction](https://redis.io/docs/latest/develop/reference/eviction/), [SET](https://redis.io/docs/latest/commands/set/) and [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/)
- [Memcached](https://memcached.org/)
- Martin Fowler, [TwoHardThings](https://martinfowler.com/bliki/TwoHardThings.html)
- Measurements: the two scripts above, Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3, Redis 8.6.1, 7 December 2026
