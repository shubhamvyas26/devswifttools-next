---
title: "The System Design Interview: A Framework and Two Worked Examples"
description: "How to spend 45 minutes on a system design question: clarifying, estimating, drawing, going deep and handling failure, worked through a Twitter feed and a distributed rate limiter, plus the concept questions that come up most."
topic: "distributed-systems"
category: "system-design"
difficulty: "expert"
tags: ["interview-prep", "system-design", "distributed-systems", "architecture"]
date: "2024-03-15"
author: "DevSwiftTools"
readtime: "35 min"
---

# The System Design Interview: A Framework and Two Worked Examples

"Design Twitter. 500 million users, 500 million tweets a day, feeds in under a second. You have 45 minutes."

There's no single right answer to that, and the interviewer knows it. They're watching how you handle a vague problem: whether you pin down what matters, put numbers on it, pick a reasonable design, explain the trade-offs, and notice where it breaks. Knowing every technology helps less than having a steady way to work through the question.

This post gives you that method, walks it through two common problems, and ends with the concept questions that come up most, each linked to a post that goes deeper.

## What the interviewer is scoring

| What they look for | What it looks like in the room |
|---|---|
| Scoping | You ask questions before drawing, and you write the answers down |
| Estimation | You turn "500 million users" into requests per second and terabytes |
| A working design | Boxes and arrows that would actually serve the core use case |
| Depth | You can explain how one component works inside, not just name it |
| Trade-offs | For each choice you say what it costs and what you'd pick instead |
| Communication | You think out loud and check in, rather than going silent for five minutes |

Senior candidates are mostly separated by the last three rows.

## A 45-minute plan

| Minutes | Phase | Output |
|---|---|---|
| 0–7 | Clarify requirements | Feature list, scale numbers, latency and consistency targets |
| 7–12 | Estimate | Requests per second, storage, bandwidth |
| 12–22 | High-level design | Main components and how data flows between them |
| 22–37 | Deep dive | Two or three components in detail, chosen with the interviewer |
| 37–45 | Failures and operations | Bottlenecks, failure modes, monitoring |

The times are a guide. If the interviewer pulls you into a deep dive at minute 15, go with it. They're telling you what they want to see.

### Clarify before you draw

Split requirements into what the system does and how well it must do it.

**Functional:** the core features, which ones are must-haves, and what the main API calls look like.

**Non-functional:** users and requests per second, latency targets (p50 and p99), availability (99.9% allows about 8.8 hours of downtime a year; 99.99% allows 53 minutes), the consistency required, and how much data loss is tolerable.

For the Twitter question, a useful round of questions and plausible answers:

| Question | Answer |
|---|---|
| Daily active users? | 200 million |
| How many tweets per user per day? | Highly skewed: most people read, a few post a lot |
| Read to write ratio? | About 100 to 1 |
| Feed latency target? | p99 under 500 ms |
| How fresh must the feed be? | 5 to 10 seconds behind is fine |
| Search and trends in scope? | Mention them, but focus on posting and reading the feed |

Write these on the board. They decide the design: a 100-to-1 read ratio with 10 seconds of acceptable staleness points straight at precomputed, cached feeds.

### Estimate

Round hard. You need the order of magnitude, not the third digit.

| Quantity | Working | Result |
|---|---|---|
| Tweets per second | 500 M ÷ 86,400 | ≈ 6,000 writes/s |
| Feed reads per second | 200 M users × 100 tweets read ÷ 86,400 | ≈ 230,000 reads/s |
| Storage per day | 500 M × 500 bytes | ≈ 250 GB/day |
| Storage for 5 years | 250 GB × 1,825 | ≈ 450 TB (before replication) |
| Feed bandwidth | 230,000 × 20 tweets × 500 bytes | ≈ 2.3 GB/s out |

The numbers tell you the design is read-dominated. Writes are modest; reads need caching and probably precomputation. The data outgrows one machine, so tweets are sharded.

### Draw the high-level design

![Flowchart: clients reach an API gateway, which routes to tweet, feed and search services; new tweets go to sharded storage and to Kafka, where fan-out workers fill a Redis feed cache and the search index is updated](/diagrams/interview-preparation/01-feed-architecture.svg)

Walk through the two main paths out loud. **Posting:** the tweet service stores the tweet in its shard and publishes an event, then fan-out workers add the tweet ID to followers' cached feeds. **Reading:** the feed service reads the cached list of IDs, fetches the tweets, and returns the page.

Keep it to this level for now. Name the stores, but don't argue about which database yet.

### Go deep

Pick the part with the most interesting trade-off. For Twitter it's always feed generation, because there are two obvious approaches and both break.

**Fan-out on read (pull).** When a user opens the app, fetch everyone they follow, get each account's recent tweets, and merge them. Nothing is wasted on inactive users, but every feed load is hundreds of queries, which is far too slow at 230,000 reads a second.

**Fan-out on write (push).** When someone tweets, insert the tweet ID into every follower's feed list. Reads become a single cache lookup. But an account with 50 million followers turns one tweet into 50 million writes, and the feeds lag by minutes.

**Hybrid.** Push for ordinary accounts, pull for the few with huge followings, and merge the two at read time:

![Flowchart: tweets from accounts under 10,000 followers are pushed into follower feeds; larger accounts are stored once and merged in when a follower reads their feed](/diagrams/interview-preparation/02-hybrid-fanout.svg)

The 10,000-follower cut-off is a tuning knob, not a law. Say so, and say what you'd measure to set it: fan-out queue lag, and the read latency added by each pulled account.

Other good deep dives for this problem: how to shard tweets (by user ID keeps a user's tweets together, but hot users become hot shards), how to generate IDs that sort by time (Snowflake-style IDs: timestamp, then machine, then sequence), and how to cache feeds without storing every user's (only active users get a precomputed feed).

### Find the weak points

Don't wait to be asked. List what breaks first and what you'd do about it:

| Weak point | What you'd do |
|---|---|
| A celebrity tweet causes a fan-out storm | Hybrid pull for large accounts; rate-limit fan-out workers |
| A viral tweet becomes a hot key | Replicate it across cache nodes; serve media from a CDN |
| The feed cache is lost | Rebuild on demand from the follow graph; degrade to pull for a while |
| A shard fills up or runs hot | Split it; route by a lookup table instead of a fixed hash |
| A dependency is slow | Timeouts, circuit breakers, serving stale feeds rather than errors |

### Operations

A minute or two here goes a long way. Track feed latency at p50 and p99, fan-out lag, cache hit rate and error rate per service. Roll out with canaries (1%, then 10%, then everyone) behind feature flags. Decide in advance what degrades first under load: search and trends go before the home feed.

## Worked example: a distributed rate limiter

> "Design a rate limiter that handles a million requests per second across several data centres."

### Clarify

"Is the limit per user, per API key or per IP? Over what window, and fixed or sliding? What happens when someone goes over: reject or queue? How exact does it need to be? How many keys?"

Say the answers are: per API key, 100 requests per sliding minute, reject with 429, within about 5% accuracy, and 10 million keys.

### Estimate

10 million keys at about 100 bytes of state each is roughly 1 GB, so the state fits in memory on one machine. A million checks a second does not fit on one Redis node (about 100,000 operations a second each), so the counts are spread across a Redis cluster, and most checks must avoid the network altogether.

### Design

Two tiers. Each application server keeps a small token bucket per key and answers most checks from memory. When a local bucket runs dry, the server asks Redis for the shared count, which is the source of truth.

![Flowchart: a request is allowed from the local token bucket if possible; otherwise Redis checks the sliding-window count and either refills the bucket or rejects with 429; if Redis is unreachable the server falls back to local limits](/diagrams/interview-preparation/03-rate-limiter.svg)

Keys are spread over the Redis cluster by hash slot, so each key's count always lives on one node and needs no coordination.

### Deep dive: the sliding window in Redis

A sorted set per key holds one entry per request, scored by timestamp. A Lua script runs atomically on the Redis node, so two servers can't both read "99" and both allow request 100:

```lua
local key    = KEYS[1]
local window = tonumber(ARGV[1])  -- milliseconds
local limit  = tonumber(ARGV[2])
local now    = tonumber(ARGV[3])

redis.call('ZREMRANGEBYSCORE', key, 0, now - window)  -- drop requests older than the window
local count = redis.call('ZCARD', key)
if count >= limit then
  return {0, 0}                                       -- denied
end
redis.call('ZADD', key, now, now .. ':' .. ARGV[4])   -- ARGV[4]: a unique request ID
redis.call('PEXPIRE', key, window)
return {1, limit - count - 1}                         -- allowed, remaining
```

A sorted set stores every request, which is exact but costs memory: 100 entries per active key. If that's too much, a sliding-window counter keeps just two numbers (this minute's count and last minute's) and weights them. It's within a few percent of exact, which meets the 5% requirement.

The local tier is a token bucket: it holds up to `capacity` tokens, refills continuously at `rate` per second, and each request spends one.

```go
type Bucket struct {
    mu       sync.Mutex
    tokens   float64
    capacity float64
    rate     float64 // tokens per second
    last     time.Time
}

func (b *Bucket) Allow() bool {
    b.mu.Lock()
    defer b.mu.Unlock()
    now := time.Now()
    b.tokens = math.Min(b.capacity, b.tokens+now.Sub(b.last).Seconds()*b.rate)
    b.last = now
    if b.tokens < 1 {
        return false
    }
    b.tokens--
    return true
}
```

```java
final class Bucket {
    private final double capacity, ratePerSec;
    private double tokens;
    private long lastNanos = System.nanoTime();

    Bucket(double capacity, double ratePerSec) { this.capacity = capacity; this.ratePerSec = ratePerSec; this.tokens = capacity; }

    synchronized boolean allow() {
        long now = System.nanoTime();
        tokens = Math.min(capacity, tokens + (now - lastNanos) / 1e9 * ratePerSec);
        lastNanos = now;
        if (tokens < 1) return false;
        tokens--;
        return true;
    }
}
```

```python
class Bucket:
    def __init__(self, capacity: float, rate: float):
        self.capacity, self.rate = capacity, rate
        self.tokens, self.last = capacity, time.monotonic()
        self.lock = threading.Lock()

    def allow(self) -> bool:
        with self.lock:
            now = time.monotonic()
            self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
            self.last = now
            if self.tokens < 1:
                return False
            self.tokens -= 1
            return True
```

```javascript
class Bucket {
  constructor(capacity, ratePerSec) {
    this.capacity = capacity;
    this.rate = ratePerSec;
    this.tokens = capacity;
    this.last = performance.now();
  }

  allow() {
    const now = performance.now();
    this.tokens = Math.min(this.capacity, this.tokens + ((now - this.last) / 1000) * this.rate);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}
```

Give each server's local bucket only a slice of the key's limit (for example, the limit divided by the number of servers handling that key), so the local tier can't let a key far past its global limit.

### The follow-up questions

**"What happens if Redis is unreachable?"** You choose between failing open and failing closed. Failing open (local limits only) keeps the API up but can let a key through at up to N times its limit across N servers. Failing closed protects the backend but turns a Redis outage into an API outage. For most public APIs, failing open with tighter local limits for a few minutes is the better trade. Put a circuit breaker on the Redis calls so a slow Redis doesn't add latency to every request.

**"One customer sends millions of requests. Now what?"** Their key becomes a hot key on one Redis node. Answer more of their traffic locally (they're over the limit anyway), cache the "denied" decision for a second, and if needed split their counter across several sub-keys and add them up.

**"How do you rate-limit across data centres?"** Usually you don't synchronise exactly. Give each region a share of the limit, or let regions count locally and exchange totals every second or so. Exact global limits mean a cross-region round trip on every request, and no one wants to pay 80 ms for that.

## Concept questions that come up often

Short answers you should be able to give in a minute or two, each with a link to the full post.

### What makes a system distributed, and why is it hard?

Its parts run on separate machines and coordinate only by sending messages over a network. That brings partial failure (one part dies while the rest keep going), unreliable messaging (lost, delayed, duplicated or reordered), no shared clock, and real concurrency. Peter Deutsch's "fallacies of distributed computing" list the assumptions that break: that the network is reliable, latency is zero, bandwidth is infinite, the network is secure, topology doesn't change, there's one administrator, transport is free and the network is uniform. See [Introduction to distributed systems](/blogs/distributed-systems/foundations/01-introduction-to-distributed-systems).

### What does the CAP theorem actually say?

When the network partitions, a system must choose between consistency (every read sees the latest write) and availability (every request gets an answer). Partitions happen whether you like it or not, so the real choice is what to give up while one lasts. PACELC adds the everyday case: even with no partition, you trade latency against consistency. See [CAP theorem and PACELC](/blogs/distributed-systems/data/06-cap-theorem).

### Which consistency model would you use where?

| Model | Guarantee | Typical use |
|---|---|---|
| Linearizable | Every read sees the latest completed write | Balances, stock counts, locks, leader election |
| Sequential | Everyone sees the same order, matching each client's own order | Replicated logs |
| Causal | Effects never appear before their causes | Comment threads, chat |
| Read-your-writes | You always see your own updates | Profile edits, settings |
| Eventual | Replicas converge once writes stop | Like counts, view counts, recommendations |

Stronger models cost latency and availability. Use the weakest one the feature can tolerate. See [Consistency models](/blogs/distributed-systems/data/05-consistency-models).

### Synchronous or asynchronous replication?

| | Synchronous | Asynchronous |
|---|---|---|
| Durability | Write is on the replicas before it's acknowledged | Recent writes can be lost if the leader dies |
| Write latency | Higher: waits for the replicas | Lower: acknowledged at once |
| Availability | A slow replica slows every write | Replicas can fall behind without blocking writes |

Most databases default to asynchronous, or to "semi-synchronous": wait for one replica, not all. See [Replication strategies](/blogs/distributed-systems/data/07-replication-strategies).

### What's a quorum?

With N replicas, a write waits for W of them to acknowledge, and a read asks R of them. If W + R > N, every read overlaps at least one replica that saw the latest write. With N = 5, W = 3 and R = 3, reads see the latest write and the system survives two failures. With W = 1 and R = 1, it's fast but only eventually consistent.

### How does Raft work?

Nodes elect a leader by majority vote, and a follower that hears no heartbeat for a randomised timeout starts an election. The leader appends each write to its log and sends it to the followers. An entry is committed once a majority has stored it, and committed entries are never lost, because any future leader must have them to win a majority. See [Consensus algorithms](/blogs/distributed-systems/data/09-consensus-algorithms).

### How would you shard user data?

Hashing the user ID spreads load evenly, but range queries have to ask every shard. Range sharding keeps ranges together but creates hot spots when keys are skewed. Consistent hashing means adding a node moves only about 1/N of the keys instead of nearly all of them. Whatever you pick, choose a key that keeps each request's data on one shard. See [Partitioning and sharding](/blogs/distributed-systems/data/08-partitioning-sharding) and [Consistent hashing](/blogs/distributed-systems/data/36-consistent-hashing).

### LSM tree or B-tree?

| | LSM tree | B-tree |
|---|---|---|
| Writes | Fast: sequential appends, sorted and merged later | Slower: updates in place, random I/O |
| Reads | May check several levels; Bloom filters help | One tree walk |
| Background cost | Compaction rewrites data repeatedly | Page splits; fragmentation over time |
| Examples | Cassandra, RocksDB, ScyllaDB | PostgreSQL, MySQL InnoDB |

### How do you update a database and publish an event without losing either?

Use the outbox pattern. Write the event to an `outbox` table in the same transaction as the business change, and have a separate process publish rows from that table and mark them sent. If the process crashes, it publishes again on restart, so consumers must be idempotent.

```sql
BEGIN;
INSERT INTO orders (id, user_id, total) VALUES ('o-981', 'u-42', 1499);
INSERT INTO outbox (event_type, payload) VALUES ('OrderCreated', '{"orderId":"o-981"}');
COMMIT;
```

See [Event-driven architecture](/blogs/system-design/scenarios/system-design-part6-event-driven-architecture).

### At-most-once, at-least-once, exactly-once?

At-most-once sends and forgets, so messages can be lost. At-least-once retries until acknowledged, so messages can arrive twice. "Exactly-once" in practice means at-least-once delivery plus idempotent processing or deduplication. Kafka gets there inside its own system with idempotent producers (sequence numbers per partition), transactions across partitions, and consumers that read only committed messages. See [Kafka deep dive](/blogs/distributed-systems/messaging/11-kafka-deep-dive).

### Event sourcing and CQRS?

Event sourcing stores the list of changes (account created, ₹150 deposited, ₹50 withdrawn) instead of the current state, and derives the state by replaying them. You get a full audit trail and can rebuild any past state, at the cost of storage growth and snapshotting. CQRS separates the write model from one or more read models built for specific queries, and the two are often used together. See [Event sourcing](/blogs/distributed-systems/messaging/19-event-sourcing) and [CQRS](/blogs/distributed-systems/messaging/20-cqrs-pattern).

### Two-phase commit or a saga?

Two-phase commit locks resources across services until a coordinator says commit, which gives atomicity but blocks if the coordinator dies. A saga runs a chain of local transactions, each with a compensating action that undoes it on failure. It never blocks, but other services can see intermediate states. Microservices almost always use sagas. See [Distributed transactions](/blogs/distributed-systems/data/10-distributed-transactions) and [The saga pattern](/blogs/distributed-systems/messaging/31-saga-pattern).

### What does a circuit breaker do?

It stops calling a dependency that's failing, so callers fail fast instead of tying up threads waiting on timeouts.

![State diagram: closed until failures pass a threshold, then open; after a cool-down, half-open lets trial requests through and closes on success or reopens on failure](/diagrams/interview-preparation/04-circuit-breaker.svg)

See [Circuit breakers](/blogs/distributed-systems/resilience/23-circuit-breakers).

### Blue-green or canary deployment?

Blue-green runs two full environments and switches all traffic at once. Rolling back is instant, but you pay for double the infrastructure. A canary sends a small share of traffic to the new version and widens it while the metrics stay healthy. Fewer users see a bad release, but you need traffic-splitting and good metrics. See [Deployment strategies](/blogs/distributed-systems/operations/38-deployment-strategies).

### What is chaos engineering?

Deliberately injecting failures (killed instances, added latency, cut network links) in a controlled way, to check that the system behaves as you believe it does. Start with a hypothesis about normal behaviour, keep the blast radius small, and widen it as confidence grows. See [Chaos engineering](/blogs/distributed-systems/resilience/32-chaos-engineering).

## How to practise

- **Do problems out loud, on a timer.** Thinking a design through silently and explaining it in 45 minutes are different skills.
- **Repeat the classics until the first 15 minutes are automatic:** URL shortener, chat, news feed, rate limiter, notification system, ride matching, file storage, web crawler.
- **Read how real companies did it.** Engineering blogs from Netflix, Uber, Stripe, Discord and Cloudflare describe real trade-offs and real outages, which beats any summary.
- **Read the source papers for the systems you mention:** Dynamo, Bigtable, Spanner, Kafka, Facebook's Memcache and TAO. If you say "like Dynamo", be ready for "how does Dynamo handle a conflict?"
- **One book, read properly:** Martin Kleppmann's *Designing Data-Intensive Applications* covers most of what these interviews draw on.
