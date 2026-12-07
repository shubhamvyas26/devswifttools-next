---
title: Design a rate limiter
summary: >-
  An in-process rate limiter that caps how often each client may call an
  API: requirements, a token bucket and a fixed window behind one
  interface, a per-client registry, thread safety, working code in four
  languages and the follow-up questions interviewers ask.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

A public API lets each customer call it with an API key. One customer's script got stuck in a loop and sent 4,000 requests a second. The servers slowed down for everybody, and other customers' requests started timing out. The fix is a **rate limiter**: before handling a request, check whether this client has used up its allowance, and if so answer `429 Too Many Requests` straight away.

This lesson designs the limiter **inside one program**: the classes, the algorithms and the locking. Sharing limits across many servers, usually with Redis, is a [system design](/learn/system-design) question; the extension at the end shows where this design changes for it.

## Requirements

### What it must do

1. `allow(client_id)` answers yes or no for one request, right now.
2. Each client has its own allowance; one client using theirs up doesn't affect others.
3. The default rule is **10 requests per second, with bursts of up to 10**.
4. The limiting rule must be swappable: we expect to try at least two algorithms.
5. It must be correct when many requests for the same client arrive at the same time on different threads.

### What it must be good at

- **Fast:** it runs before every request, so each check must be O(1).
- **Testable:** tests must not sleep; time is passed in.
- **Memory-bounded per client:** each client costs a few numbers, not a list of every request.

### Out of scope

Sharing counts across servers, persistence across restarts, and removing clients that have gone quiet (covered under extensions).

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `Limiter` (interface) | its own counters for one client | `allow(now_ms)` → true or false |
| `TokenBucket` | capacity, refill interval, tokens left, last refill time | refills by elapsed time, spends one token |
| `FixedWindow` | limit, window length, current window start, count | resets the count when a new window starts |
| `RateLimiter` | a map from client id to that client's `Limiter`, and a factory that makes new ones | finds or creates the client's limiter and asks it |

## Class diagram

![Class diagram: RateLimiter holds one Limiter per key, created by make_limiter; Limiter is an interface with allow(now_ms), implemented by TokenBucket and FixedWindow](/diagrams/lld/rate-limiter.svg)

`RateLimiter` doesn't know which algorithm it uses. It's given a function that makes a new `Limiter`, and calls it the first time it sees a client. That's the [strategy pattern](/learn/lld/strategy-pattern) for the algorithm, plus a small [factory](/learn/lld/factory-method-pattern) for creating one per client.

### The two algorithms

**Token bucket.** Each client has a bucket that holds up to `capacity` tokens and gains one token every `interval_ms`. A request takes a token; with no tokens, it's refused. A full bucket allows a burst of `capacity` requests at once, then a steady rate of one per interval. It doesn't need a timer: when a request arrives, it works out how many tokens were earned since the last refill.

**Fixed window.** Time is cut into windows (for example each whole second). Each client may make `limit` requests per window; the count resets when a new window starts. It's simpler, but a client can send `limit` requests at the end of one window and `limit` more at the start of the next: twice the rate, for a moment, across the boundary.

| | Token bucket | Fixed window |
|---|---|---|
| State per client | 2 numbers | 2 numbers |
| Bursts | up to `capacity`, then steady | up to `2 × limit` across a window boundary |
| Easy to explain to customers | "10 per second, bursts of 10" | "10 per calendar second" |

### Why the time is passed in

`allow` takes `now_ms` instead of reading the clock. Tests can then say "at 0 ms, then at 250 ms" and get exact, repeatable results without sleeping. Production passes the real clock.

## Design patterns used, and why

- **Strategy:** `TokenBucket` and `FixedWindow` share the `Limiter` interface, so the algorithm can change without touching `RateLimiter` (requirement 4).
- **Factory function:** `RateLimiter` receives `make_limiter`, so each client gets its own fresh limiter with the same settings, and premium clients could get a bigger one.

## The code

The tests use the token bucket for a burst and a refill, check that one client can't use another's allowance, show the fixed-window boundary burst, and fire 1,000 concurrent requests at one client to check that exactly `capacity` get through.


```go
package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

// Limiter decides for one client. Implementations are not thread-safe on their own;
// RateLimiter locks around them.
type Limiter interface {
	Allow(nowMs int64) bool
}

type TokenBucket struct {
	capacity, tokens   int64
	intervalMs, lastMs int64
}

func NewTokenBucket(capacity, intervalMs, nowMs int64) *TokenBucket {
	return &TokenBucket{capacity: capacity, tokens: capacity, intervalMs: intervalMs, lastMs: nowMs}
}

func (b *TokenBucket) Allow(nowMs int64) bool {
	if earned := (nowMs - b.lastMs) / b.intervalMs; earned > 0 {
		b.tokens = min(b.capacity, b.tokens+earned)
		b.lastMs += earned * b.intervalMs // keep the unfinished part of an interval
	}
	if b.tokens == 0 {
		return false
	}
	b.tokens--
	return true
}

type FixedWindow struct {
	limit, windowMs, start, count int64
}

func (w *FixedWindow) Allow(nowMs int64) bool {
	if s := nowMs - nowMs%w.windowMs; s != w.start {
		w.start, w.count = s, 0
	}
	if w.count == w.limit {
		return false
	}
	w.count++
	return true
}

type entry struct {
	mu sync.Mutex
	l  Limiter
}

// RateLimiter keeps one Limiter per client.
type RateLimiter struct {
	mu      sync.Mutex
	clients map[string]*entry
	newLim  func(nowMs int64) Limiter
}

func NewRateLimiter(newLim func(nowMs int64) Limiter) *RateLimiter {
	return &RateLimiter{clients: map[string]*entry{}, newLim: newLim}
}

func (r *RateLimiter) Allow(client string, nowMs int64) bool {
	r.mu.Lock()
	e, ok := r.clients[client]
	if !ok {
		e = &entry{l: r.newLim(nowMs)}
		r.clients[client] = e
	}
	r.mu.Unlock()

	e.mu.Lock() // one lock per client: different clients don't wait for each other
	defer e.mu.Unlock()
	return e.l.Allow(nowMs)
}

// --- tests ---
func main() {
	rl := NewRateLimiter(func(now int64) Limiter { return NewTokenBucket(10, 100, now) })
	got := 0
	for range 15 {
		if rl.Allow("a", 0) {
			got++
		}
	}
	if got != 10 {
		panic(fmt.Sprint("burst: ", got))
	}
	if !rl.Allow("b", 0) {
		panic("client b has its own bucket")
	}
	if rl.Allow("a", 99) || !rl.Allow("a", 100) || rl.Allow("a", 150) {
		panic("one token per 100 ms")
	}
	ok := 0
	for range 5 {
		if rl.Allow("a", 450) { // 350 ms since the last refill: 3 tokens
			ok++
		}
	}
	if ok != 3 {
		panic(fmt.Sprint("refill: ", ok))
	}

	fw := NewRateLimiter(func(int64) Limiter { return &FixedWindow{limit: 10, windowMs: 1000} })
	edge := 0
	for _, t := range []int64{999, 1000} { // the end of one window and the start of the next
		for range 10 {
			if fw.Allow("c", t) {
				edge++
			}
		}
	}
	if edge != 20 {
		panic(fmt.Sprint("fixed window boundary: ", edge))
	}

	conc := NewRateLimiter(func(now int64) Limiter { return NewTokenBucket(50, 1000, now) })
	var allowed atomic.Int32
	var wg sync.WaitGroup
	for range 1000 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if conc.Allow("d", 0) {
				allowed.Add(1)
			}
		}()
	}
	wg.Wait()
	if allowed.Load() != 50 {
		panic(fmt.Sprint("concurrent: ", allowed.Load()))
	}
	fmt.Println("ok")
}
```

```javascript
class TokenBucket {
  constructor(capacity, intervalMs, nowMs) {
    Object.assign(this, { capacity, tokens: capacity, intervalMs, lastMs: nowMs });
  }
  allow(nowMs) {
    const earned = Math.floor((nowMs - this.lastMs) / this.intervalMs);
    if (earned > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + earned);
      this.lastMs += earned * this.intervalMs; // keep the unfinished part of an interval
    }
    if (this.tokens === 0) return false;
    this.tokens--;
    return true;
  }
}

class FixedWindow {
  constructor(limit, windowMs) {
    Object.assign(this, { limit, windowMs, start: 0, count: 0 });
  }
  allow(nowMs) {
    const start = nowMs - (nowMs % this.windowMs);
    if (start !== this.start) [this.start, this.count] = [start, 0];
    if (this.count === this.limit) return false;
    this.count++;
    return true;
  }
}

// One limiter per client. JavaScript runs one piece of code at a time on a thread,
// and allow() never awaits, so no lock is needed.
class RateLimiter {
  #clients = new Map();
  constructor(makeLimiter) {
    this.makeLimiter = makeLimiter;
  }
  allow(client, nowMs) {
    let limiter = this.#clients.get(client);
    if (!limiter) this.#clients.set(client, (limiter = this.makeLimiter(nowMs)));
    return limiter.allow(nowMs);
  }
}

// --- tests ---
const count = (n, fn) => Array.from({ length: n }, fn).filter(Boolean).length;
const rl = new RateLimiter((now) => new TokenBucket(10, 100, now));
if (count(15, () => rl.allow('a', 0)) !== 10) throw new Error('burst');
if (!rl.allow('b', 0)) throw new Error('client b has its own bucket');
if (rl.allow('a', 99) || !rl.allow('a', 100) || rl.allow('a', 150)) throw new Error('one token per 100 ms');
if (count(5, () => rl.allow('a', 450)) !== 3) throw new Error('refill');

const fw = new RateLimiter(() => new FixedWindow(10, 1000));
const edge = count(10, () => fw.allow('c', 999)) + count(10, () => fw.allow('c', 1000));
if (edge !== 20) throw new Error(`fixed window boundary: ${edge}`);

const conc = new RateLimiter((now) => new TokenBucket(50, 1000, now));
const results = await Promise.all(Array.from({ length: 1000 }, async () => conc.allow('d', 0)));
if (results.filter(Boolean).length !== 50) throw new Error('concurrent');
console.log('ok');
```

```python
import threading


class TokenBucket:
    def __init__(self, capacity, interval_ms, now_ms):
        self.capacity, self.tokens = capacity, capacity
        self.interval_ms, self.last_ms = interval_ms, now_ms

    def allow(self, now_ms):
        earned = (now_ms - self.last_ms) // self.interval_ms
        if earned > 0:
            self.tokens = min(self.capacity, self.tokens + earned)
            self.last_ms += earned * self.interval_ms  # keep the unfinished part of an interval
        if self.tokens == 0:
            return False
        self.tokens -= 1
        return True


class FixedWindow:
    def __init__(self, limit, window_ms):
        self.limit, self.window_ms = limit, window_ms
        self.start, self.count = 0, 0

    def allow(self, now_ms):
        start = now_ms - now_ms % self.window_ms
        if start != self.start:
            self.start, self.count = start, 0
        if self.count == self.limit:
            return False
        self.count += 1
        return True


class RateLimiter:
    def __init__(self, make_limiter):
        self._make = make_limiter
        self._clients = {}            # client id -> (lock, limiter)
        self._lock = threading.Lock()

    def allow(self, client, now_ms):
        with self._lock:
            if client not in self._clients:
                self._clients[client] = (threading.Lock(), self._make(now_ms))
            lock, limiter = self._clients[client]
        with lock:  # one lock per client: different clients don't wait for each other
            return limiter.allow(now_ms)

# --- tests ---
from concurrent.futures import ThreadPoolExecutor

rl = RateLimiter(lambda now: TokenBucket(10, 100, now))
assert sum(rl.allow("a", 0) for _ in range(15)) == 10
assert rl.allow("b", 0), "client b has its own bucket"
assert not rl.allow("a", 99) and rl.allow("a", 100) and not rl.allow("a", 150)
assert sum(rl.allow("a", 450) for _ in range(5)) == 3  # 350 ms since the last refill

fw = RateLimiter(lambda now: FixedWindow(10, 1000))
edge = sum(fw.allow("c", 999) for _ in range(10)) + sum(fw.allow("c", 1000) for _ in range(10))
assert edge == 20, edge  # twice the limit across a window boundary

conc = RateLimiter(lambda now: TokenBucket(50, 1000, now))
with ThreadPoolExecutor(32) as ex:
    allowed = sum(ex.map(lambda _: conc.allow("d", 0), range(1000)))
assert allowed == 50, allowed
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.LongFunction;

interface Limiter {
    boolean allow(long nowMs);
}

class TokenBucket implements Limiter {
    private final long capacity, intervalMs;
    private long tokens, lastMs;

    TokenBucket(long capacity, long intervalMs, long nowMs) {
        this.capacity = capacity;
        this.tokens = capacity;
        this.intervalMs = intervalMs;
        this.lastMs = nowMs;
    }

    public synchronized boolean allow(long nowMs) {
        long earned = (nowMs - lastMs) / intervalMs;
        if (earned > 0) {
            tokens = Math.min(capacity, tokens + earned);
            lastMs += earned * intervalMs; // keep the unfinished part of an interval
        }
        if (tokens == 0) return false;
        tokens--;
        return true;
    }
}

class FixedWindow implements Limiter {
    private final long limit, windowMs;
    private long start, count;

    FixedWindow(long limit, long windowMs) { this.limit = limit; this.windowMs = windowMs; }

    public synchronized boolean allow(long nowMs) {
        long s = nowMs - nowMs % windowMs;
        if (s != start) {
            start = s;
            count = 0;
        }
        if (count == limit) return false;
        count++;
        return true;
    }
}

class RateLimiter {
    private final ConcurrentHashMap<String, Limiter> clients = new ConcurrentHashMap<>();
    private final LongFunction<Limiter> makeLimiter;

    RateLimiter(LongFunction<Limiter> makeLimiter) { this.makeLimiter = makeLimiter; }

    boolean allow(String client, long nowMs) {
        // computeIfAbsent creates at most one limiter per client, even under races
        return clients.computeIfAbsent(client, k -> makeLimiter.apply(nowMs)).allow(nowMs);
    }
}

// --- tests ---
class Main {
    static int count(int n, java.util.function.BooleanSupplier f) {
        int c = 0;
        for (int i = 0; i < n; i++) if (f.getAsBoolean()) c++;
        return c;
    }

    public static void main(String[] args) throws Exception {
        RateLimiter rl = new RateLimiter(now -> new TokenBucket(10, 100, now));
        if (count(15, () -> rl.allow("a", 0)) != 10) throw new RuntimeException("burst");
        if (!rl.allow("b", 0)) throw new RuntimeException("client b has its own bucket");
        if (rl.allow("a", 99) || !rl.allow("a", 100) || rl.allow("a", 150)) throw new RuntimeException("one per 100 ms");
        if (count(5, () -> rl.allow("a", 450)) != 3) throw new RuntimeException("refill");

        RateLimiter fw = new RateLimiter(now -> new FixedWindow(10, 1000));
        int edge = count(10, () -> fw.allow("c", 999)) + count(10, () -> fw.allow("c", 1000));
        if (edge != 20) throw new RuntimeException("fixed window boundary: " + edge);

        RateLimiter conc = new RateLimiter(now -> new TokenBucket(50, 1000, now));
        AtomicInteger allowed = new AtomicInteger();
        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            threads.add(Thread.ofVirtual().start(() -> {
                if (conc.allow("d", 0)) allowed.incrementAndGet();
            }));
        }
        for (Thread t : threads) t.join();
        if (allowed.get() != 50) throw new RuntimeException("concurrent: " + allowed.get());
        System.out.println("ok");
    }
}
```

## How the code works

**Refilling without a timer.** `TokenBucket.allow` divides the time since `last_ms` by the interval to get whole tokens earned. It moves `last_ms` forward by exactly that many intervals, not to `now`, so a partly finished interval isn't thrown away: at 450 ms after a refill at 100 ms, three intervals have passed (300 ms) and `last_ms` becomes 400, so the next token arrives at 500, not 550. The bucket never holds more than `capacity`, which is what limits bursts after a quiet spell.

**The check and the spend are one step.** "Is there a token?" and "take it" must not be split by another thread, or two requests could both see the last token. Go and Python take a **per-client lock**, Java marks `allow` as `synchronized` on the limiter, and JavaScript needs nothing because `allow` never awaits, so nothing else can run between the check and the spend. The concurrency test fires 1,000 requests at one client and checks that exactly 50 succeed.

**Creating each client's limiter once.** Two first requests from the same new client could race to create its limiter, and one of them would be thrown away along with its count. Go and Python guard the map with a lock; Java uses `ConcurrentHashMap.computeIfAbsent`, which runs the factory at most once per key. Holding the map lock only while finding the entry, and the client's lock while deciding, means different clients never wait for each other.

## A walk through one second

Token bucket with capacity 10 and one token per 100 ms, as in the tests:

| Time (ms) | Request | Tokens before | Result | Tokens after |
|---|---|---|---|---|
| 0 | 15 at once | 10 | first 10 allowed, 5 refused | 0 |
| 99 | 1 | 0 (less than one interval) | refused | 0 |
| 100 | 1 | 1 | allowed | 0 |
| 150 | 1 | 0 | refused | 0 |
| 450 | 5 at once | 3 (300 ms earned) | 3 allowed, 2 refused | 0 |

## Complexity

`allow` does a hash-map lookup (O(1) on average) and a few arithmetic steps, so it's **O(1) time**. Each client costs **O(1) memory**, two or four numbers, regardless of how many requests it sends. A sliding-window *log*, which stores a timestamp per request, would cost O(limit) per client, which is why it's rarely used at scale.

## Extensions and follow-ups

### "Return when the client may try again"

Add a `retry_after_ms` to the answer: for the token bucket it's `interval_ms - (now - last_ms)` when the bucket is empty. Send it in the `Retry-After` header so well-behaved clients wait instead of hammering.

### "Paying customers get more"

The factory decides: `make_limiter(client)` returns a bigger bucket for premium keys. `RateLimiter` doesn't change.

### "Memory grows with every client ever seen"

Remove entries that have been idle long enough to have a full bucket again, since a full bucket behaves exactly like a new one. A periodic sweep, or an [LRU cache](/learn/dsa/lru-cache) of limiters with a size cap, keeps memory bounded.

### "Count across all our servers"

With ten servers, each in-process limiter allows 10 per second, so the client gets 100. Move the bucket's two numbers into a shared store such as Redis, and make the refill-and-spend one atomic step there (a Lua script or a transaction). The algorithm is the same; only where the state lives and how it's locked change.

### "Smooth out the fixed window's boundary burst"

A **sliding window counter** keeps the previous window's count too and weights it by how much of it overlaps the last second: `estimate = current + previous × (1 − elapsed_fraction)`. It's still two numbers per client and removes most of the double-burst.

## Questions interviewers ask

- **Token bucket or fixed window?** Token bucket allows controlled bursts and a steady rate; fixed window is simpler but can let through twice the limit across a boundary.
- **How do you avoid two threads spending the last token?** Make check-and-spend one locked or atomic step, per client.
- **How do you refill without a background timer?** Compute tokens earned from the time since the last refill, when a request arrives.
- **Why pass the time in?** Tests can check exact times without sleeping.
- **How does this change across many servers?** Keep each client's counters in a shared store and update them atomically there.
- **What do you return when a request is refused?** HTTP 429 with a `Retry-After` header.
