---
title: "Rate Limiting, Fraud Checks and Sagas: Distributed Systems in Payments"
date: "2026-02-02"
author: "DevSwiftTools"
category: "Interview Preparation"
description: "Five distributed systems problems from payments: rate limiting across servers, notifications at 50M scale, 100 ms fraud checks, reconciliation and sagas."
tags:
  - system-design
  - distributed-systems
  - rate-limiting
  - fraud-detection
  - sagas
  - kafka
  - interview-prep
difficulty: "Advanced"
readtime: "35 min"
series: "System Design Mastery"
part: 2
---

# Distributed Systems: When One Computer Isn't Enough

> *"A distributed system is one where the failure of a computer you didn't even know existed can render your own computer unusable."* — Leslie Lamport

It's 2:37 AM. Your phone buzzes. PagerDuty alert: "Payment success rate dropped to 34%."

You SSH into the dashboard. Everything looks green. All servers healthy. Database responding. Redis humming along.

But payments are failing.

After 45 minutes of debugging, you find it: a single Redis node in your rate limiting cluster had its clock drift by 3 seconds. This caused token bucket refills to happen at the wrong time, which triggered cascading rate limit failures across 47 API endpoints.

A 3-second clock drift on a server nobody remembered had taken down the payment system.

That is what distributed systems work looks like.

---

## Why This is Hard

When you have one computer, debugging is straightforward. Add a log, reproduce the bug, fix it.

When you have 100 computers, things get weird:
- Events happen simultaneously (sort of)
- Messages arrive out of order
- Servers lie (Byzantine faults)
- Networks partition at the worst possible time
- Clocks disagree about what time it is

This post works through five problems that show up in almost every payments or fintech design round:
- **Rate limiting** across 100 servers without a bottleneck
- **Notifications** to 10 million users without melting
- **Fraud detection** in 100 milliseconds
- **Reconciliation** when systems disagree about what happened
- **Sagas** for undoing distributed transactions

---

## Building a Distributed Rate Limiter

### The Problem

You're running an API gateway for a fintech app. Traffic: 50,000 requests per second. You need to enforce limits:
- 100 requests/minute per user
- 10,000 requests/minute per partner app
- 1,000,000 requests/minute total

Here's the catch: you have 20 gateway servers. Each request might land on any of them.

**Naive approach:** Each server tracks its own counts.

```
Server 1: "User X made 50 requests to me. Under limit!"
Server 2: "User X made 50 requests to me. Under limit!"
...
Server 20: "User X made 50 requests to me. Under limit!"

Total: 1,000 requests. Limit was 100. Oops.
```

![Distributed Problem](/diagrams/system-design-part2/06-distributed-problem.svg)

### The Algorithms

Before solving distribution, let's understand the rate limiting algorithms.

**Token Bucket:**

Imagine a bucket that holds 100 tokens. Tokens refill at 10/second. Each request takes one token. No tokens? Request rejected.

![Token Bucket Algorithm](/diagrams/system-design-part2/04-token-bucket.svg)

The whole algorithm is "refill by elapsed time, capped at the maximum, then try to take one":

```go
func (b *TokenBucket) Allow() bool {
    b.mu.Lock()
    defer b.mu.Unlock()
    now := time.Now()
    b.tokens = math.Min(b.max, b.tokens+now.Sub(b.last).Seconds()*b.rate)
    b.last = now
    if b.tokens < 1 {
        return false
    }
    b.tokens--
    return true
}
```
```java
public synchronized boolean allow() {
    long now = System.nanoTime();
    tokens = Math.min(max, tokens + (now - last) / 1e9 * rate);
    last = now;
    if (tokens < 1) return false;
    tokens--;
    return true;
}
```
```python
def allow(self) -> bool:
    with self.lock:
        now = time.monotonic()
        self.tokens = min(self.max, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens < 1:
            return False
        self.tokens -= 1
        return True
```
```javascript
allow() {
  const now = performance.now() / 1000;
  this.tokens = Math.min(this.max, this.tokens + (now - this.last) * this.rate);
  this.last = now;
  if (this.tokens < 1) return false;
  this.tokens--;
  return true;
}
```

**Why token bucket?** It allows bursts. A user who's been quiet can suddenly make 100 requests, then must wait for refill. Good for real-world traffic patterns.

**Sliding Window:**

Count requests in a moving time window.

![Sliding Window](/diagrams/system-design-part2/05-sliding-window.svg)

The naive "fixed window" has a problem:
- 11:00:59 → 100 requests (allowed, resets at 11:01:00)
- 11:01:01 → 100 requests (allowed, new window)
- Result: 200 requests in 2 seconds!

Sliding window fixes this by blending the previous window's count into the current one, weighted by how much of the previous window still overlaps the last 60 seconds:

```
estimate = current_count + previous_count × (1 − elapsed_in_current / window_size)
allow if estimate < limit
```

Twenty seconds into a minute, two thirds of the previous minute still counts. You only store two counters per key, and the burst at the boundary disappears.

### Going Distributed: The Redis Solution

For distributed rate limiting, we need a shared counter. Redis is the obvious choice.

![Redis Solution](/diagrams/system-design-part2/07-redis-solution.svg)

But there's a race condition:

```
Server A: GET user:123:count → 99
Server B: GET user:123:count → 99
Server A: SET user:123:count 100 → "Under limit, allow"
Server B: SET user:123:count 100 → "Under limit, allow"
Both requests allowed! But limit was 100.
```

**The fix: Lua scripts**

Redis executes Lua scripts atomically. No race conditions.

```lua
-- rate_limit.lua
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])

local current = redis.call('INCR', key)

if current == 1 then
    redis.call('EXPIRE', key, window)
end

if current > limit then
    return 0  -- Rejected
end

return 1  -- Allowed
```

Each gateway calls the script with a key like `ratelimit:<user>:<minute>`. The one real decision is what to do when Redis is unreachable. **Fail open** (allow the request) keeps good users working but drops protection; **fail closed** (reject) protects the backend but blocks everyone. Payment APIs usually fail closed; read-only APIs usually fail open.

### Scaling Beyond Redis

At 1 million requests/second, even Redis becomes a bottleneck. Every request requires a network round-trip.

**The solution: Hybrid rate limiting**

![Hybrid Rate Limiting](/diagrams/system-design-part2/08-hybrid-rate-limit.svg)

Each gateway keeps a small local bucket, sized at about 10% of the user's limit. Requests spend local tokens first with no network call. When the local bucket is empty, the gateway asks Redis for the next batch of tokens, and only that request pays the round-trip.

**Trade-off:** You might allow 10-20% more requests than the limit during sync gaps. For most applications, this is acceptable. For payment systems, stick with Redis-only.

### A Real Incident: The Token Bucket Overflow

We had a bug in production that took us a week to find.

**The symptom:** Random users getting rate limited despite being way under their limits.

**The investigation:**

Our token bucket implementation looked fine. Tests passed. Code review approved.

But we'd made a subtle mistake:

```go
// The bug
b.tokens = b.tokens + elapsed*b.refillRate
// Should have been:
b.tokens = math.Min(b.maxTokens, b.tokens + elapsed*b.refillRate)
```

When a server was idle for hours, tokens would accumulate to millions. This seemed harmless—users could make lots of requests!

But our counter was a float64. After enough accumulation, we hit floating-point precision issues. Comparisons started failing randomly.

**The fix:** Always cap tokens at maxTokens. And add monitoring for token values that seem too high.

**The lesson:** Simple algorithms have subtle edge cases. Test with extreme values, not just normal traffic.

---

## Notification System at Scale

### The Challenge

Your app has 50 million users. You need to send a notification to all of them about a new feature.

Do the math:
- 50 million push notifications
- FCM (Firebase Cloud Messaging) allows 500 requests/second per project
- Time to send all: 50,000,000 / 500 = 100,000 seconds ≈ 28 hours

That's too slow for a "real-time" notification.

### The Architecture

![Notification Architecture](/diagrams/system-design-part2/10-notification-arch.svg)

**The fan-out pattern:**

1. **Notification Service** receives request: "Send to all users"
2. **Segmenter** breaks this into batches: 1000 users per batch
3. **Queue** (Kafka) holds 50,000 batch jobs
4. **Workers** (100 instances) each process batches in parallel
5. **Provider Clients** (FCM, APNs, SMS) handle delivery

With 100 workers, each processing 500 notifications/second, you can send 50,000/second. 50 million notifications in ~17 minutes.

### The Journey of a Single Notification

Let's trace one notification through the system.

![Notification Journey](/diagrams/system-design-part2/11-notification-journey.svg)

The API call itself does very little: validate the payload, drop it if the user has opted out of that channel, write it to the queue with status `pending`, and return. Everything slow (provider calls, retries) happens in workers, so the caller never waits on FCM or an SMS gateway. Each notification record carries its channel, priority, attempt count and last error, which is what the retry logic below needs.

### Handling Failures

FCM goes down. APNs is slow. SMS provider is rate limiting you.

![Retry Strategy](/diagrams/system-design-part2/12-retry-strategy.svg)

**Exponential backoff with jitter:**

Two rules matter. Permanent errors (invalid device token, invalid phone number, user blocked notifications) are never retried. Transient errors wait 1s, 2s, 4s, 8s, 16s, each with ±25% random jitter so thousands of workers don't retry at the same instant:

```go
for attempt := 0; attempt < 5; attempt++ {
    err := deliver(n)
    if err == nil || isPermanent(err) {
        return err
    }
    delay := time.Second << attempt                        // 1s, 2s, 4s, 8s, 16s
    delay += time.Duration((rand.Float64()*0.5 - 0.25) * float64(delay)) // ±25%
    time.Sleep(delay)
}
return moveToDLQ(n)
```
```java
for (int attempt = 0; attempt < 5; attempt++) {
    try { deliver(n); return; }
    catch (PermanentException e) { throw e; }
    catch (Exception e) {
        long delay = 1000L << attempt;                          // 1s, 2s, 4s, 8s, 16s
        delay += (long) ((Math.random() * 0.5 - 0.25) * delay); // ±25%
        Thread.sleep(delay);
    }
}
moveToDlq(n);
```
```python
for attempt in range(5):
    try:
        return deliver(n)
    except PermanentError:
        raise
    except Exception:
        delay = 2 ** attempt                       # 1s, 2s, 4s, 8s, 16s
        delay += delay * random.uniform(-0.25, 0.25)  # ±25%
        time.sleep(delay)
move_to_dlq(n)
```
```javascript
for (let attempt = 0; attempt < 5; attempt++) {
  try { return await deliver(n); }
  catch (err) {
    if (isPermanent(err)) throw err;
    let delay = 1000 * 2 ** attempt;              // 1s, 2s, 4s, 8s, 16s
    delay += delay * (Math.random() * 0.5 - 0.25); // ±25%
    await new Promise((r) => setTimeout(r, delay));
  }
}
await moveToDlq(n);
```

In a real worker the sleep also listens for shutdown (a `context` in Go, an interrupt in Java), so a deploy doesn't wait 16 seconds for a retry.

**The dead letter queue (DLQ):**

After max retries, notifications go to DLQ for manual review. Common reasons:
- Provider outage lasting longer than retry window
- Bug in notification payload
- Rate limit exceeded

Monitor DLQ size. If it's growing, something's wrong.

### Priority Queues

Not all notifications are equal.

- **High priority:** Payment alerts, security warnings
- **Normal priority:** Order updates, delivery status
- **Low priority:** Marketing, feature announcements

Kafka has no priority inside a topic, so use one topic per level: `notifications.high`, `notifications.normal`, `notifications.low`. Each worker loop polls high with a short timeout (10 ms), falls through to normal, and only touches low when both are empty. A marketing blast of 50 million messages then can't delay a single fraud alert. If low priority starves for too long, give it a small dedicated worker pool instead of sharing.

---

## Fraud Detection in 100ms

### The Challenge

A payment request comes in. You have 100 milliseconds to decide: legitimate or fraud?

For context:
- Human blink: 300ms
- Your fraud check: 100ms
- User patience: ~3 seconds total

If fraud detection is slow, either users get frustrated or you skip the check and lose money.

![Fraud Detection Timeline](/diagrams/system-design-part2/14-fraud-timeline.svg)

### The Three-Layer Defense

![Fraud Detection Layers](/diagrams/system-design-part2/15-fraud-layers.svg)

**Layer 1: Rules Engine (5-10ms)**

Fast, deterministic checks. No ML, just logic. Each rule is a small object with one method, `evaluate(txn) → {blocked, reason}`, reading pre-aggregated counters from a cache rather than the database. The engine runs every rule in parallel and waits for all of them, so the layer costs as much as the slowest rule, not the sum.

Common rules:
- **Velocity:** >10 transactions in 1 minute
- **Amount:** Transaction >5x user's average
- **Time:** Transaction at 3 AM in user's timezone
- **Location:** Transaction from new country

**Layer 2: ML Model (20-40ms)**

For patterns too complex for rules. The service builds a feature vector and calls a model server (TensorFlow Serving, SageMaker or similar), which returns a fraud probability. Typical features:

- account age in days
- this amount vs. the user's average amount
- transactions in the last 24 hours
- new device? new location? distance from the usual location
- minutes since the previous transaction

Production models use 50 or more. The important design choice is the fallback: if the model times out, return a neutral score (0.5) and let the rules decide. A slow model must never block payments.

**Layer 3: Graph Analysis (50-80ms)**

Fraud rings involve multiple accounts. Graph analysis catches them.

```
User A → paid → User B → paid → User C → paid → User A
                    ↑
              Circular flow! Suspicious.
```

Graph databases like Neo4j or Amazon Neptune help here, but they're too slow for real-time. Solution: pre-compute risk scores nightly, cache them for real-time lookup.

### The Impossible Travel Rule

This rule deserves special attention because it's elegant and effective.

![Impossible Travel Detection](/diagrams/system-design-part2/17-impossible-travel.svg)

Take the user's previous transaction, compute the great-circle distance to this one (the haversine formula), divide by the time between them, and block if the required speed beats a commercial jet (about 900 km/h):

```go
func impossibleTravel(prev, cur Txn) bool {
    km := haversine(prev.Lat, prev.Lng, cur.Lat, cur.Lng)
    hours := cur.Time.Sub(prev.Time).Hours()
    return hours > 0 && km/hours > 900
}

func haversine(lat1, lng1, lat2, lng2 float64) float64 {
    rad := math.Pi / 180
    dLat, dLng := (lat2-lat1)*rad, (lng2-lng1)*rad
    h := math.Pow(math.Sin(dLat/2), 2) +
        math.Cos(lat1*rad)*math.Cos(lat2*rad)*math.Pow(math.Sin(dLng/2), 2)
    return 2 * 6371 * math.Asin(math.Sqrt(h)) // Earth radius 6371 km
}
```
```java
static boolean impossibleTravel(Txn prev, Txn cur) {
    double km = haversine(prev.lat(), prev.lng(), cur.lat(), cur.lng());
    double hours = Duration.between(prev.time(), cur.time()).toMillis() / 3_600_000.0;
    return hours > 0 && km / hours > 900;
}

static double haversine(double lat1, double lng1, double lat2, double lng2) {
    double dLat = Math.toRadians(lat2 - lat1), dLng = Math.toRadians(lng2 - lng1);
    double h = Math.pow(Math.sin(dLat / 2), 2)
        + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.pow(Math.sin(dLng / 2), 2);
    return 2 * 6371 * Math.asin(Math.sqrt(h)); // Earth radius 6371 km
}
```
```python
def impossible_travel(prev, cur) -> bool:
    km = haversine(prev.lat, prev.lng, cur.lat, cur.lng)
    hours = (cur.time - prev.time).total_seconds() / 3600
    return hours > 0 and km / hours > 900

def haversine(lat1, lng1, lat2, lng2) -> float:
    d_lat, d_lng = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    h = (math.sin(d_lat / 2) ** 2
         + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lng / 2) ** 2)
    return 2 * 6371 * math.asin(math.sqrt(h))  # Earth radius 6371 km
```
```javascript
function impossibleTravel(prev, cur) {
  const km = haversine(prev.lat, prev.lng, cur.lat, cur.lng);
  const hours = (cur.time - prev.time) / 3_600_000;
  return hours > 0 && km / hours > 900;
}

function haversine(lat1, lng1, lat2, lng2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)); // Earth radius 6371 km
}
```

**Real example:** User made a purchase in Mumbai at 10:00 AM. At 10:30 AM, same card used in London. Mumbai to London is 7,200 km. Required speed: 14,400 km/h. Commercial jets max out at 900 km/h.

Blocked.

---

## Transaction Reconciliation

### Why Reconciliation Exists

In a perfect world, every system agrees on what happened. In the real world:

- Your database says you debited the user
- The bank says they never received the request
- NPCI says the transaction timed out
- The user says they were charged twice

Every night, financial systems run reconciliation to answer: "What actually happened?"

![Reconciliation Sources](/diagrams/system-design-part2/18-reconciliation-sources.svg)

### The Three-Way Match

![Three sources feed one nightly job, which splits transactions into matched and exceptions](/diagrams/system-design-part2/19-three-way-match.svg)

### Exception Types

![Exception Types](/diagrams/system-design-part2/20-exceptions.svg)

**1. Missing at bank:**
- You debited, bank has no record
- Usually: network failure during transmission
- Resolution: Refund the user

**2. Missing at you:**
- Bank debited, you have no record
- Usually: your system crashed before logging
- Resolution: Investigate, possibly refund

**3. Amount mismatch:**
- You say ₹100, bank says ₹1000
- Usually: data corruption or bug
- Resolution: Manual investigation

**4. Status mismatch:**
- You say success, bank says failed
- Usually: timeout handling bug
- Resolution: Trust the bank, refund if needed

### The Reconciliation Flow

The job loads the day's transactions from all three sources into maps keyed by transaction ID, then makes two passes. The first walks our records and compares each with the bank's and NPCI's; the second walks the bank's records to find anything we never logged. Each transaction lands in exactly one bucket, checked in this order:

| Check | Result |
|---|---|
| Bank has no record of it | Missing at bank |
| Bank has it, we don't (second pass) | Missing at us |
| Amounts differ | Amount mismatch |
| Statuses differ | Status mismatch |
| Everything agrees | Matched |

### Resolution Workflows

![Resolution Flow](/diagrams/system-design-part2/21-resolution-flow.svg)

Not every exception needs a person. Two cases are safe to automate:

- **Missing at bank, and we debited the user:** refund automatically.
- **We say success, the bank says failed:** the bank is the source of truth for money movement, so mark it failed and refund.

Everything else (amount mismatches especially) goes to a manual queue, because an automatic fix for a bug you don't understand usually makes it worse.

---

## The Saga Pattern: Undoing Distributed Transactions

### The Problem

You're processing an e-commerce order:

1. Reserve inventory ✅
2. Charge payment ✅
3. Create order ❌ (database crashed)
4. Send confirmation ❌

Now you have:
- Inventory reserved (but no order)
- Money charged (but no order)
- Customer confused

**Traditional solution:** Distributed transactions (2PC).

**Problem with 2PC:** It's slow, it doesn't scale, and if the coordinator crashes mid-transaction, everything locks up.

**Better solution:** Sagas.

### What's a Saga?

A saga is a sequence of local transactions. Each transaction has a compensating action that can undo it.

![Saga Pattern](/diagrams/system-design-part2/28-saga-pattern.svg)

```
Forward actions:          Compensating actions:
1. Reserve inventory  →   1. Release inventory
2. Charge payment     →   2. Refund payment
3. Create order       →   3. Cancel order
4. Send confirmation  →   4. (no compensation needed)
```

### Saga in Action

![Saga in Action](/diagrams/system-design-part2/29-saga-action.svg)

An orchestrator holds the steps as `(execute, compensate)` pairs. It runs them in order, saves its state before each step, and on the first failure runs the compensations of the completed steps in reverse. "Send confirmation" has no compensation: you can't unsend an email, which is why it goes last.

```go
func (s *Saga) Run(ctx context.Context) error {
    for i, step := range s.Steps {
        s.save("running", step.Name)
        if err := step.Execute(ctx); err != nil {
            s.save("compensating", step.Name)
            for j := i - 1; j >= 0; j-- {
                if c := s.Steps[j].Compensate; c != nil {
                    c(ctx)
                }
            }
            s.save("compensated", step.Name)
            return err
        }
    }
    s.save("completed", "")
    return nil
}
```
```java
public void run() {
    for (int i = 0; i < steps.size(); i++) {
        save("running", steps.get(i).name());
        try {
            steps.get(i).execute();
        } catch (Exception e) {
            save("compensating", steps.get(i).name());
            for (int j = i - 1; j >= 0; j--) steps.get(j).compensate().ifPresent(Runnable::run);
            save("compensated", steps.get(i).name());
            throw e;
        }
    }
    save("completed", null);
}
```
```python
def run(self):
    for i, step in enumerate(self.steps):
        self.save("running", step.name)
        try:
            step.execute()
        except Exception:
            self.save("compensating", step.name)
            for done in reversed(self.steps[:i]):
                if done.compensate:
                    done.compensate()
            self.save("compensated", step.name)
            raise
    self.save("completed", None)
```
```javascript
async run() {
  for (const [i, step] of this.steps.entries()) {
    await this.save("running", step.name);
    try {
      await step.execute();
    } catch (err) {
      await this.save("compensating", step.name);
      for (const done of this.steps.slice(0, i).reverse()) await done.compensate?.();
      await this.save("compensated", step.name);
      throw err;
    }
  }
  await this.save("completed", null);
}
```

Compensations must be idempotent. The orchestrator can crash halfway through undoing, and the recovery worker below will run them again.

### Persisted Saga: Surviving Crashes

What if your saga orchestrator crashes mid-execution?

![Persisted Saga](/diagrams/system-design-part2/30-persisted-saga.svg)

```sql
CREATE TABLE saga_states (
    saga_id      UUID PRIMARY KEY,
    saga_type    VARCHAR(50) NOT NULL,
    status       VARCHAR(20) NOT NULL,  -- running, compensating, completed, failed
    current_step VARCHAR(50),
    failed_at    VARCHAR(50),
    state_data   JSONB,
    created_at   TIMESTAMP DEFAULT NOW(),
    updated_at   TIMESTAMP DEFAULT NOW()
);

-- Index for recovery queries
CREATE INDEX idx_stuck_sagas ON saga_states(status, updated_at)
WHERE status IN ('running', 'compensating');
```

A recovery worker runs every minute and picks up sagas that haven't moved in five minutes. `SKIP LOCKED` lets several recovery workers run side by side without grabbing the same saga:

```sql
SELECT * FROM saga_states
WHERE status IN ('running', 'compensating')
  AND updated_at < NOW() - INTERVAL '5 minutes'
FOR UPDATE SKIP LOCKED;
```

For each one:
- **`running`:** ask the downstream service whether the current step actually finished (this is why every step needs a lookup by order ID). If it did, continue forward; if not, start compensating.
- **`compensating`:** keep compensating from where it stopped.

---

## Security Considerations

Distributed systems have unique security challenges.

### Clock Skew Attacks

If servers' clocks disagree, attackers can exploit this:

```
Server A clock: 10:00:00
Server B clock: 10:00:05 (5 seconds ahead)

Attacker:
1. Gets rate limit token from Server A (valid 10:00:00 - 10:01:00)
2. Token expires on Server A
3. Server B still thinks token is valid for 5 more seconds
4. Attacker uses expired token on Server B
```

**Defense:** Use NTP on all servers. Monitor clock drift. Design systems to tolerate small drift.

### Replay Attacks on Messages

In distributed systems, attackers can capture and replay messages.

**Defense:**
- Include timestamp in messages, reject if too old
- Include nonce (one-time random value), track seen nonces
- Sign messages with HMAC

### Distributed Denial of Service

With 20 servers, an attacker needs to overwhelm all 20 to succeed. But if all 20 share a Redis instance for rate limiting, attacking Redis takes down all 20.

**Defense:**
- Local rate limiting as first line
- Multiple Redis clusters for redundancy
- Geographic distribution

---

## Interview Tips

When distributed systems come up:

### 1. Identify the Hard Problems

> "The main challenges here are: consistency across nodes, handling partial failures, and dealing with network partitions."

### 2. Start with the Happy Path

> "Let me first walk through what happens when everything works, then we'll discuss failure modes."

### 3. Discuss Trade-offs

> "We could use strong consistency with 2PC, but that's slow and doesn't scale. Saga pattern gives us eventual consistency with better fault tolerance."

### 4. Mention Specific Technologies

> "For distributed rate limiting, Redis with Lua scripts gives us atomic operations. At higher scale, we'd add local token buckets to reduce Redis traffic."

### 5. Address Monitoring

> "We'd need metrics on: request latency per service, error rates, saga completion times, and reconciliation exception rates."

---

## Key Takeaways

![Distributed Systems Mindmap](/diagrams/system-design-part2/31-mindmap.svg)

**Rate limiting:**
1. Token bucket for bursty traffic, sliding window for strict limits
2. Redis + Lua for distributed atomicity
3. Hybrid (local + Redis) for extreme scale

**Notifications:**
4. Fan-out pattern with parallel workers
5. Priority queues for different urgency levels
6. Exponential backoff with jitter for retries

**Fraud detection:**
7. Three layers: rules, ML, graph analysis
8. Parallel evaluation to meet 100ms budget
9. Impossible travel: cheap to compute and hard for fraudsters to get around

**Reconciliation:**
10. Three-way match: your records, bank, NPCI
11. Auto-resolve common exceptions
12. Manual review for ambiguous cases

**Sagas:**
13. Local transactions with compensating actions
14. Persist state for crash recovery
15. Recovery workers find and resume stuck sagas

---

## What's Next?

In **Part 3: Go Concurrency Patterns**, we'll explore:
- Worker pools that actually work
- Context cancellation done right
- Finding and fixing race conditions
- Performance optimization with profiling
