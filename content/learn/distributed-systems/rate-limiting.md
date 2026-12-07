---
title: Rate limiting across many servers
summary: >-
  Limit how often each client may call you when requests land on many
  servers: where to enforce limits, the sliding-window counter used at
  scale, a shared store like Redis, local approximations, and what to tell
  the client, with a runnable limiter in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## Ten servers, ten times the limit

An API allows each customer 100 requests a minute. The first version kept a counter in each server's memory. That worked on one server. After the service scaled to ten servers behind a load balancer, each server counted separately, and a customer whose requests were spread across all ten could make 1,000 a minute. A scraper found this within a week.

Rate limiting protects a service from overload and abuse, and enforces fair use between customers. The algorithms for one process, the token bucket and fixed window, are covered in the [LLD rate limiter](/learn/lld/rate-limiter). This lesson is about doing it **across many servers**.

## Where to enforce

| Place | Good for | Note |
|---|---|---|
| Edge or CDN (Cloudflare, AWS WAF) | floods and abusive IPs | stops traffic before it costs you anything; coarse |
| API gateway (Kong, Envoy, NGINX) | per-API-key and per-route limits | the usual home for customer quotas |
| Inside the service | limits that need business data | "5 OTP requests per phone number per hour" |
| Before a dependency | protecting a fragile downstream | for example, a partner API that allows 50 calls a second |

Most systems use more than one: a generous limit at the edge, precise customer quotas at the gateway, and a few business limits in the service.

## Sharing the count

To limit across servers, all of them must see the same count. The usual answer is a fast shared store, typically **Redis**: each request does one or two operations on a key like `rl:{customer}:{window}`, which costs well under a millisecond on the same network.

The check and the increment must happen **atomically**. If two servers each read "99", both allow, and both write 100, the limit is broken. In Redis, put the logic in a Lua script (Redis runs each script without interleaving) or use `INCR`, which returns the new value atomically. Give keys a TTL so old windows disappear by themselves.

![Flowchart: customer 42's requests are spread by a load balancer across ten servers; each server atomically increments the same Redis key for that customer and window, so all servers see one count and request 101 is refused when the limit is 100](/diagrams/rate-limiting/shared-count.svg)

## The sliding-window counter

A **fixed window** (count per calendar minute) is cheap but lets through double the limit at a boundary: 100 requests at 12:00:59 and 100 more at 12:01:00. Keeping every request's timestamp (a sliding log) is exact but stores one entry per request.

The **sliding-window counter**, used by Cloudflare and many gateways, keeps just two counters: this minute's and last minute's. It estimates the count over the last 60 seconds by assuming last minute's requests were spread evenly:

```text
estimate = previous × (time left of the previous window that's still inside the last 60 s) / 60 s
         + current
allow if estimate < limit
```

At 15 seconds into this minute, 45 of last minute's 60 seconds are still inside the sliding window, so last minute's count is weighted by 45/60. Cloudflare reported this estimate was wrong for only a tiny fraction of requests across their traffic, at the cost of two integers per client.

## A sliding-window limiter

The code uses a map as the shared store, with a lock standing in for Redis running the check-and-increment as one script. It uses integer arithmetic (multiplying through by the window length) so no floating-point rounding can let an extra request in. The tests allow 10 requests a minute: the 11th in the first minute is refused; one second into the next minute, last minute's 10 still count almost fully, so only one more is allowed; at 30 seconds in, they count half, and four more fit.


```go
package main

import (
	"fmt"
	"sync"
)

type Limiter struct {
	mu       sync.Mutex
	counts   map[string]int64 // "client:window" -> requests; Redis keys with a TTL in production
	limit    int64
	windowMs int64
}

// Allow checks and counts one request atomically, like a Redis Lua script.
func (l *Limiter) Allow(client string, nowMs int64) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	w := nowMs / l.windowMs
	cur := fmt.Sprint(client, ":", w)
	prev := l.counts[fmt.Sprint(client, ":", w-1)]
	elapsed := nowMs % l.windowMs
	// estimate × window = prev × (window − elapsed) + current × window
	if prev*(l.windowMs-elapsed)+l.counts[cur]*l.windowMs >= l.limit*l.windowMs {
		return false
	}
	l.counts[cur]++
	return true
}

// --- tests ---
func main() {
	l := &Limiter{counts: map[string]int64{}, limit: 10, windowMs: 60_000}
	for i := range int64(10) {
		if !l.Allow("acme", i*1_000) {
			panic("the first 10 fit")
		}
	}
	if l.Allow("acme", 10_000) {
		panic("the 11th in the window is refused")
	}
	if !l.Allow("globex", 10_000) {
		panic("other clients are unaffected")
	}
	if !l.Allow("acme", 61_000) || l.Allow("acme", 61_000) {
		panic("1 s into the next window, only one more fits")
	}
	allowed := 0
	for range 10 {
		if l.Allow("acme", 90_000) {
			allowed++
		}
	}
	if allowed != 4 {
		panic(fmt.Sprint("at 30 s, last minute counts half: ", allowed))
	}
	fmt.Println("ok")
}
```

```java
import java.util.HashMap;
import java.util.Map;

class Limiter {
    private final Map<String, Long> counts = new HashMap<>(); // Redis keys with a TTL in production
    private final long limit, windowMs;

    Limiter(long limit, long windowMs) { this.limit = limit; this.windowMs = windowMs; }

    /** Checks and counts one request atomically, like a Redis Lua script. */
    synchronized boolean allow(String client, long nowMs) {
        long w = nowMs / windowMs, elapsed = nowMs % windowMs;
        String cur = client + ":" + w;
        long prev = counts.getOrDefault(client + ":" + (w - 1), 0L);
        // estimate × window = prev × (window − elapsed) + current × window
        if (prev * (windowMs - elapsed) + counts.getOrDefault(cur, 0L) * windowMs >= limit * windowMs) return false;
        counts.merge(cur, 1L, Long::sum);
        return true;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Limiter l = new Limiter(10, 60_000);
        for (int i = 0; i < 10; i++) if (!l.allow("acme", i * 1_000L)) throw new RuntimeException("the first 10 fit");
        if (l.allow("acme", 10_000)) throw new RuntimeException("the 11th is refused");
        if (!l.allow("globex", 10_000)) throw new RuntimeException("other clients are unaffected");
        if (!l.allow("acme", 61_000) || l.allow("acme", 61_000)) throw new RuntimeException("only one more at 61 s");
        int allowed = 0;
        for (int i = 0; i < 10; i++) if (l.allow("acme", 90_000)) allowed++;
        if (allowed != 4) throw new RuntimeException("at 30 s: " + allowed);
        System.out.println("ok");
    }
}
```

```python
import threading


class Limiter:
    def __init__(self, limit, window_ms):
        self.counts = {}  # "client:window" -> requests; Redis keys with a TTL in production
        self.limit, self.window_ms = limit, window_ms
        self._lock = threading.Lock()

    def allow(self, client, now_ms):
        """Checks and counts one request atomically, like a Redis Lua script."""
        with self._lock:
            w, elapsed = divmod(now_ms, self.window_ms)
            cur = f"{client}:{w}"
            prev = self.counts.get(f"{client}:{w - 1}", 0)
            # estimate × window = prev × (window − elapsed) + current × window
            if prev * (self.window_ms - elapsed) + self.counts.get(cur, 0) * self.window_ms >= self.limit * self.window_ms:
                return False
            self.counts[cur] = self.counts.get(cur, 0) + 1
            return True

# --- tests ---
l = Limiter(10, 60_000)
assert all(l.allow("acme", i * 1_000) for i in range(10)), "the first 10 fit"
assert not l.allow("acme", 10_000), "the 11th is refused"
assert l.allow("globex", 10_000), "other clients are unaffected"
assert l.allow("acme", 61_000) and not l.allow("acme", 61_000), "only one more at 61 s"
assert sum(l.allow("acme", 90_000) for _ in range(10)) == 4, "at 30 s, last minute counts half"
print("ok")
```

```javascript
class Limiter {
  #counts = new Map(); // "client:window" -> requests; Redis keys with a TTL in production
  constructor(limit, windowMs) {
    Object.assign(this, { limit, windowMs });
  }

  // Checks and counts one request; no await inside, so it runs as one step, like a Redis Lua script.
  allow(client, nowMs) {
    const w = Math.floor(nowMs / this.windowMs), elapsed = nowMs % this.windowMs;
    const cur = `${client}:${w}`;
    const prev = this.#counts.get(`${client}:${w - 1}`) ?? 0;
    const current = this.#counts.get(cur) ?? 0;
    // estimate × window = prev × (window − elapsed) + current × window
    if (prev * (this.windowMs - elapsed) + current * this.windowMs >= this.limit * this.windowMs) return false;
    this.#counts.set(cur, current + 1);
    return true;
  }
}

// --- tests ---
const l = new Limiter(10, 60_000);
for (let i = 0; i < 10; i++) if (!l.allow('acme', i * 1_000)) throw new Error('the first 10 fit');
if (l.allow('acme', 10_000)) throw new Error('the 11th is refused');
if (!l.allow('globex', 10_000)) throw new Error('other clients are unaffected');
if (!l.allow('acme', 61_000) || l.allow('acme', 61_000)) throw new Error('only one more at 61 s');
let allowed = 0;
for (let i = 0; i < 10; i++) if (l.allow('acme', 90_000)) allowed++;
if (allowed !== 4) throw new Error(`at 30 s: ${allowed}`);
console.log('ok');
```

## When the shared store is slow or down

A call to Redis on every request adds latency and a dependency. Options:

- **Fail open**: if Redis is unreachable, allow the request. Right for most customer quotas, where a few minutes of over-limit traffic is better than an outage. **Fail closed** only where over-limit is dangerous, like OTP sends or login attempts.
- **Local limits plus sync**: each of N servers enforces limit ÷ N locally and syncs counts to the shared store every second or so. Faster and resilient, slightly less precise. Envoy pairs a local limiter with a global rate-limit service this way.
- **Shard the store** by client key when one Redis can't keep up; one client's counters always land on one shard.

## Telling the client

Return **HTTP 429 Too Many Requests** with a `Retry-After` header, and publish the current state so good clients can slow down before hitting the limit. An IETF draft defines standard `RateLimit` headers; many APIs, GitHub among them, send `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset`. Clients should back off with jitter on 429; see [retry strategies](/learn/distributed-systems/retry-strategies).

## Key takeaways

- Per-server counters multiply the limit by the number of servers; share the count.
- Use a shared store such as Redis, with atomic check-and-increment and TTLs.
- The sliding-window counter gives near-exact limits with two counters per client.
- Decide fail-open or fail-closed per limit; use local limits when the store is a bottleneck.
- Answer with 429, `Retry-After` and remaining-quota headers.

## Questions interviewers ask

- **Why doesn't an in-memory limiter work with ten servers?** Each server counts separately, so a client spread across all ten gets ten times the limit.
- **Why must the check and increment be atomic?** Otherwise two servers can both read a count below the limit and both allow.
- **What's wrong with a fixed window?** A burst at the end of one window and the start of the next lets through twice the limit.
- **How does the sliding-window counter work?** It weights last window's count by how much of it overlaps the last full window length, and adds the current count.
- **What happens if Redis goes down?** Usually fail open for quotas and fail closed for security limits such as login attempts.
- **What should the API return when a client is limited?** 429 with `Retry-After`, plus headers showing the limit and what remains.
