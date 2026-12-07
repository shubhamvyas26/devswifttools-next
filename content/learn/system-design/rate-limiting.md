---
title: Rate limiting
summary: >-
  Why systems cap how often a client can call them, the five common
  algorithms (token bucket, leaky bucket, fixed window, sliding log,
  sliding window) and their trade-offs, a runnable token bucket in four
  languages, and rate limiting across many servers.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Staying up for everyone else

Stripe's engineers described why their API limits request rates. Rate limiters help "in the following scenarios: One of your users is responsible for a spike in traffic, and you need to stay up for everyone else. One of your users has a misbehaving script which is accidentally sending you a lot of requests. Or, even worse, one of your users is intentionally trying to overwhelm your servers" ([Stripe, *Scaling your API with rate limiters*](https://stripe.com/blog/rate-limiters)).

Rate limiting stops an operation happening more often than a set limit. In large systems it protects the services and resources behind an API, and it's usually a defensive measure, so that shared resources stay available to everyone.

## Why we need it

- **To avoid running out of resources** because of a denial-of-service attack, deliberate or accidental.
- **To control costs**, by capping how far resources autoscale; without a cap, a traffic surge becomes a surprise bill.
- **To defend against common attacks**, such as password guessing and abuse of costly operations like sending SMS codes.
- **To control the flow of data** through APIs that process large volumes.
- **To keep one noisy customer from starving the others.**

## Where to limit, and on what

- **At the edge** ([API gateway](/learn/system-design/api-gateway), load balancer or CDN) to drop abuse cheaply, before it reaches services.
- **In a service**, for limits that need business knowledge: codes per phone number, transfers per account.
- **On a key that matches the risk:** API key or user id first; IP address only as a fallback, since many users share one IP behind NAT and attackers rotate theirs.

When a request is limited, answer `429 Too Many Requests` with a `Retry-After` header, and tell well-behaved clients their budget with `RateLimit` headers so they can slow down before hitting it.

## The algorithms

![Five small diagrams: a token bucket refills at a steady rate and each request spends a token, allowing bursts up to its size; a leaky bucket queues requests and lets them out at a fixed rate; a fixed window counts requests per clock minute and resets; a sliding log keeps a timestamp per request and counts those in the last minute; a sliding window counter blends the current and previous minutes' counts by how far into the minute you are](/diagrams/prep/rate-limiting/rate-algorithms.svg)

| Algorithm | How | Good | Bad |
|---|---|---|---|
| Token bucket | Tokens refill at a steady rate up to a capacity; each request spends one | Allows short bursts, smooth average; tiny state | Bursts may still hit the backend |
| Leaky bucket | Requests join a queue that drains at a fixed rate | Perfectly smooth output | Adds delay; bursts queue or drop |
| Fixed window | Count per clock window (12:00:00–12:00:59) | Simplest | Double bursts at window edges: 100 at 12:00:59 and 100 at 12:01:00 |
| Sliding log | Keep a timestamp per request; count those in the last window | Exact | Memory per request |
| Sliding window counter | Weight the previous window's count by how much of it overlaps | Close to exact, tiny state | Approximate |

Token bucket is the usual default: AWS, Stripe and most gateways use it or a variant.

## A token bucket

The clock is passed in, so tests are exact. Tokens are kept in thousandths so every language does integer arithmetic. The bucket below holds 10 tokens and refills 5 per second.

```go
package main

import "fmt"

type Bucket struct {
	capacityMilli, ratePerSec, tokensMilli, lastMs int64
}

func NewBucket(capacity, ratePerSec, nowMs int64) *Bucket {
	return &Bucket{capacity * 1000, ratePerSec, capacity * 1000, nowMs}
}

func (b *Bucket) Allow(nowMs int64) bool {
	if nowMs > b.lastMs {
		b.tokensMilli = min(b.capacityMilli, b.tokensMilli+(nowMs-b.lastMs)*b.ratePerSec)
		b.lastMs = nowMs
	}
	if b.tokensMilli >= 1000 {
		b.tokensMilli -= 1000
		return true
	}
	return false
}

func main() {
	b := NewBucket(10, 5, 0)
	for i := 0; i < 10; i++ {
		if !b.Allow(0) {
			panic(fmt.Sprint("burst request ", i))
		}
	}
	if b.Allow(0) {
		panic("11th request at t=0 should be refused")
	}
	if !b.Allow(200) || b.Allow(200) { // 200 ms refills exactly one token
		panic("refill")
	}
	allowed := 0
	for i := 0; i < 20; i++ {
		if b.Allow(60_000) { // a minute later: full, but never above capacity
			allowed++
		}
	}
	if allowed != 10 {
		panic(fmt.Sprint("after idle ", allowed))
	}
	fmt.Println("ok")
}
```

```java
public class Main {
    static class Bucket {
        final long capacityMilli, ratePerSec;
        long tokensMilli, lastMs;

        Bucket(long capacity, long ratePerSec, long nowMs) {
            this.capacityMilli = capacity * 1000;
            this.ratePerSec = ratePerSec;
            this.tokensMilli = capacityMilli;
            this.lastMs = nowMs;
        }

        boolean allow(long nowMs) {
            if (nowMs > lastMs) {
                tokensMilli = Math.min(capacityMilli, tokensMilli + (nowMs - lastMs) * ratePerSec);
                lastMs = nowMs;
            }
            if (tokensMilli >= 1000) {
                tokensMilli -= 1000;
                return true;
            }
            return false;
        }
    }

    static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError(what);
    }

    public static void main(String[] args) {
        Bucket b = new Bucket(10, 5, 0);
        for (int i = 0; i < 10; i++) check(b.allow(0), "burst request " + i);
        check(!b.allow(0), "11th request at t=0 should be refused");
        check(b.allow(200) && !b.allow(200), "refill");
        int allowed = 0;
        for (int i = 0; i < 20; i++) if (b.allow(60_000)) allowed++;
        check(allowed == 10, "after idle " + allowed);
        System.out.println("ok");
    }
}
```

```python
class Bucket:
    def __init__(self, capacity: int, rate_per_sec: int, now_ms: int) -> None:
        self.capacity_milli = capacity * 1000
        self.rate_per_sec = rate_per_sec
        self.tokens_milli = self.capacity_milli
        self.last_ms = now_ms

    def allow(self, now_ms: int) -> bool:
        if now_ms > self.last_ms:
            refill = (now_ms - self.last_ms) * self.rate_per_sec
            self.tokens_milli = min(self.capacity_milli, self.tokens_milli + refill)
            self.last_ms = now_ms
        if self.tokens_milli >= 1000:
            self.tokens_milli -= 1000
            return True
        return False


b = Bucket(10, 5, 0)
assert all(b.allow(0) for _ in range(10)), "burst"
assert not b.allow(0), "11th request at t=0 should be refused"
assert b.allow(200) and not b.allow(200), "200 ms refills exactly one token"
assert sum(b.allow(60_000) for _ in range(20)) == 10, "never above capacity"
print("ok")
```

```javascript
class Bucket {
  constructor(capacity, ratePerSec, nowMs) {
    this.capacityMilli = capacity * 1000;
    this.ratePerSec = ratePerSec;
    this.tokensMilli = this.capacityMilli;
    this.lastMs = nowMs;
  }
  allow(nowMs) {
    if (nowMs > this.lastMs) {
      this.tokensMilli = Math.min(this.capacityMilli, this.tokensMilli + (nowMs - this.lastMs) * this.ratePerSec);
      this.lastMs = nowMs;
    }
    if (this.tokensMilli >= 1000) {
      this.tokensMilli -= 1000;
      return true;
    }
    return false;
  }
}

const check = (ok, what) => { if (!ok) throw new Error(what); };
const b = new Bucket(10, 5, 0);
for (let i = 0; i < 10; i++) check(b.allow(0), `burst request ${i}`);
check(!b.allow(0), '11th request at t=0 should be refused');
check(b.allow(200) && !b.allow(200), '200 ms refills exactly one token');
let allowed = 0;
for (let i = 0; i < 20; i++) if (b.allow(60_000)) allowed++;
check(allowed === 10, `after idle ${allowed}`);
console.log('ok');
```

A real limiter keeps one bucket per key (user, API key, phone number) and evicts idle buckets.

## Across many servers

With 20 API servers each keeping their own counts, a client spread across them gets 20 times the limit. Options:

- **A shared store**, usually Redis. The check and the update must be **one atomic step**, or two servers read "4 of 5 used" at the same moment and both allow. Use `INCR` with an expiry for windows, or a Lua script for a token bucket, never get-then-set from the app.
- **Local limits with a share of the budget** (each of 20 servers allows 1/20), resynced periodically. No network call per request, approximate.
- **Sticky routing** so each client always hits the same server. Simple, but uneven and fragile when servers change.

Decide what happens if Redis is unreachable. Usually **fail open** (allow) for general traffic, so the limiter doesn't cause an outage, and **fail closed** for expensive or dangerous actions like the SMS endpoint. The [rate limiting deep dive](/learn/distributed-systems/rate-limiting) has a runnable distributed sliding-window limiter.

## Questions interviewers ask

1. **Token bucket or fixed window?** Token bucket: it allows controlled bursts without the double burst at window edges.
2. **What key would you rate limit on?** The identity that matches the risk, such as API key, user or phone number, with IP only as a fallback.
3. **How do you rate limit across many servers?** A shared counter in Redis updated atomically, or local limits that each hold a share of the budget.
4. **What should a limited client receive?** `429 Too Many Requests` with `Retry-After`, and ideally remaining-budget headers on every response.
5. **The rate limit store is down. Allow or block?** Allow for ordinary traffic so the limiter isn't an outage; block for costly or abusable actions.

## Sources

- Stripe, [Scaling your API with rate limiters](https://stripe.com/blog/rate-limiters), 2017
