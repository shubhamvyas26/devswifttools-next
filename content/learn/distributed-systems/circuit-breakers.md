---
title: Circuit Breakers for Resilient Systems
summary: >-
  Stopping one slow dependency from taking down everything that calls it: how
  circuit breakers work, choosing thresholds, slow calls, half-open probing,
  useful fallbacks, and how breakers fit with timeouts, retries and bulkheads.
status: published
updated: '2026-12-07'
level: intermediate
---
## A slow dependency is worse than a dead one

The payment provider doesn't go down. It just gets slow: 30 seconds per call instead of 300 ms. Checkout keeps calling it, and each call holds a thread (or connection, or goroutine and memory) while it waits. Within seconds every thread is waiting on payments, and the service can't serve anything, including pages that never touch payments.

![Sequence diagram: checkout with 200 threads sends 100 requests a second to a payments service that now takes 30 seconds; within two seconds every thread is waiting on payments, so browse, cart and login requests are rejected and checkout is down too; with a breaker, after 20 slow or failed calls checkout fails fast and offers to pay later, keeping its threads free](/diagrams/circuit-breakers/cascade.svg)

A dead dependency fails fast with "connection refused". A slow one ties up your resources, which is how one struggling service spreads failure to everything upstream.

A **circuit breaker**, named after the electrical kind and popularised by Michael Nygard's book *Release It!* (2007), watches calls to a dependency. When too many fail or run slow, it **opens**, and further calls fail immediately without being attempted. That frees your resources and gives the dependency room to recover. Netflix's Hystrix made the pattern widespread in microservices. Today it's built into resilience4j, Polly, Envoy, Istio and most service meshes.

## Three states

![State diagram: a circuit starts closed; when failures pass the threshold it opens; when a cool-down timer ends it becomes half-open; if trial requests succeed it closes, and if a trial request fails it opens again](/diagrams/interview-preparation/04-circuit-breaker.svg)

- **Closed**: calls go through, and the breaker records outcomes over a sliding window (the last 50 calls, or the last 30 seconds).
- **Open**: calls fail immediately with a "not permitted" error, and your code runs a fallback. After a wait (say 30 seconds), the breaker moves to half-open.
- **Half-open**: a few trial calls are let through. If they succeed, close. If any fails, open again and wait.

## Using one

You'll almost always use a library (resilience4j in Java, Polly in .NET, `gobreaker` in Go, `opossum` in Node, `pybreaker` in Python) or let a service mesh do it. A typical setup: open when at least half of the recent calls failed, but only once enough calls have been seen to judge.

The breaker itself is small, and writing one shows exactly what those libraries do. This one keeps the outcomes of the last 10 calls, opens when at least 5 have been recorded and half or more failed, rejects calls for 30 seconds, then lets one trial call through. The clock is passed in so the tests can move time forward.


```go
package main

import (
	"errors"
	"fmt"
)

var ErrOpen = errors.New("circuit open")

type state int

const (
	closed state = iota
	open
	halfOpen
)

type Breaker struct {
	window     []bool // recent outcomes, true = failure
	size, min  int
	threshold  float64
	coolMs     int64
	st         state
	openedAt   int64
	trialInUse bool
}

func NewBreaker() *Breaker {
	return &Breaker{size: 10, min: 5, threshold: 0.5, coolMs: 30_000}
}

// Call runs fn unless the circuit is open; failures and successes are recorded.
func (b *Breaker) Call(now int64, fn func() error) error {
	switch b.st {
	case open:
		if now-b.openedAt < b.coolMs {
			return ErrOpen // fail fast: fn is never called
		}
		b.st = halfOpen
		fallthrough
	case halfOpen:
		if b.trialInUse {
			return ErrOpen // only one trial at a time
		}
		b.trialInUse = true
		err := fn()
		b.trialInUse = false
		if err != nil {
			b.st, b.openedAt = open, now
		} else {
			b.st, b.window = closed, nil
		}
		return err
	}
	err := fn()
	b.window = append(b.window, err != nil)
	if len(b.window) > b.size {
		b.window = b.window[1:]
	}
	fails := 0
	for _, f := range b.window {
		if f {
			fails++
		}
	}
	if len(b.window) >= b.min && float64(fails)/float64(len(b.window)) >= b.threshold {
		b.st, b.openedAt = open, now
	}
	return err
}

// --- tests ---
func main() {
	b := NewBreaker()
	down := errors.New("timeout")
	calls := 0
	fail := func() error { calls++; return down }
	ok := func() error { calls++; return nil }

	for range 4 {
		b.Call(0, fail) // 4 failures: below the minimum of 5 calls
	}
	if b.st != closed {
		panic("too few calls to judge")
	}
	b.Call(0, fail) // 5 of 5 failed: open
	if b.st != open {
		panic("should open")
	}
	calls = 0
	if err := b.Call(1_000, ok); !errors.Is(err, ErrOpen) || calls != 0 {
		panic("open: fail fast without calling")
	}
	if err := b.Call(30_000, fail); !errors.Is(err, down) || b.st != open || calls != 1 {
		panic("a failed trial reopens")
	}
	if b.Call(40_000, ok) == nil {
		panic("still cooling down after the failed trial")
	}
	if err := b.Call(60_000, ok); err != nil || b.st != closed {
		panic("a successful trial closes")
	}

	healthy := NewBreaker()
	for i := range 20 {
		if i%4 == 0 {
			healthy.Call(0, fail) // 25% failures: stays closed
		} else {
			healthy.Call(0, ok)
		}
	}
	if healthy.st != closed {
		panic("25% failures should not open a 50% breaker")
	}
	fmt.Println("ok")
}
```

```java
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.function.Supplier;

class CircuitOpen extends RuntimeException {}

class Breaker {
    enum State { CLOSED, OPEN, HALF_OPEN }

    private final Deque<Boolean> window = new ArrayDeque<>(); // recent outcomes, true = failure
    private final int size = 10, min = 5;
    private final double threshold = 0.5;
    private final long coolMs = 30_000;
    State state = State.CLOSED;
    private long openedAt;
    private boolean trialInUse;

    /** Runs fn unless the circuit is open; failures and successes are recorded. */
    synchronized <T> T call(long now, Supplier<T> fn) {
        if (state == State.OPEN) {
            if (now - openedAt < coolMs) throw new CircuitOpen(); // fail fast: fn is never called
            state = State.HALF_OPEN;
        }
        if (state == State.HALF_OPEN) {
            if (trialInUse) throw new CircuitOpen(); // only one trial at a time
            trialInUse = true;
            try {
                T result = fn.get();
                state = State.CLOSED;
                window.clear();
                return result;
            } catch (RuntimeException e) {
                state = State.OPEN;
                openedAt = now;
                throw e;
            } finally {
                trialInUse = false;
            }
        }
        try {
            T result = fn.get();
            record(false, now);
            return result;
        } catch (RuntimeException e) {
            record(true, now);
            throw e;
        }
    }

    private void record(boolean failed, long now) {
        window.addLast(failed);
        if (window.size() > size) window.removeFirst();
        long fails = window.stream().filter(f -> f).count();
        if (window.size() >= min && (double) fails / window.size() >= threshold) {
            state = State.OPEN;
            openedAt = now;
        }
    }
}

// --- tests ---
class Main {
    static int calls;

    static String fail() { calls++; throw new IllegalStateException("timeout"); }
    static String ok() { calls++; return "ok"; }

    static boolean throwsOpen(Runnable r) {
        try {
            r.run();
            return false;
        } catch (CircuitOpen e) {
            return true;
        } catch (IllegalStateException e) {
            return false;
        }
    }

    static void check(boolean c, String what) { if (!c) throw new RuntimeException(what); }

    public static void main(String[] args) {
        Breaker b = new Breaker();
        for (int i = 0; i < 4; i++) throwsOpen(() -> b.call(0, Main::fail));
        check(b.state == Breaker.State.CLOSED, "too few calls to judge");
        throwsOpen(() -> b.call(0, Main::fail));
        check(b.state == Breaker.State.OPEN, "should open");
        calls = 0;
        check(throwsOpen(() -> b.call(1_000, Main::ok)) && calls == 0, "open: fail fast without calling");
        check(!throwsOpen(() -> b.call(30_000, Main::fail)) && b.state == Breaker.State.OPEN, "a failed trial reopens");
        check(throwsOpen(() -> b.call(40_000, Main::ok)), "still cooling down");
        check(b.call(60_000, Main::ok).equals("ok") && b.state == Breaker.State.CLOSED, "a successful trial closes");

        Breaker healthy = new Breaker();
        for (int i = 0; i < 20; i++) {
            int k = i;
            throwsOpen(() -> healthy.call(0, k % 4 == 0 ? Main::fail : Main::ok)); // 25% failures
        }
        check(healthy.state == Breaker.State.CLOSED, "25% failures should not open a 50% breaker");
        System.out.println("ok");
    }
}
```

```python
from collections import deque


class CircuitOpen(Exception):
    pass


class Breaker:
    def __init__(self, size=10, min_calls=5, threshold=0.5, cool_ms=30_000):
        self.window = deque(maxlen=size)  # recent outcomes, True = failure
        self.min_calls, self.threshold, self.cool_ms = min_calls, threshold, cool_ms
        self.state, self.opened_at, self.trial_in_use = "closed", 0, False

    def call(self, now, fn):
        """Runs fn unless the circuit is open; failures and successes are recorded."""
        if self.state == "open":
            if now - self.opened_at < self.cool_ms:
                raise CircuitOpen  # fail fast: fn is never called
            self.state = "half_open"
        if self.state == "half_open":
            if self.trial_in_use:
                raise CircuitOpen  # only one trial at a time
            self.trial_in_use = True
            try:
                result = fn()
            except Exception:
                self.state, self.opened_at = "open", now
                raise
            finally:
                self.trial_in_use = False
            self.state = "closed"
            self.window.clear()
            return result
        try:
            result = fn()
        except Exception:
            self._record(True, now)
            raise
        self._record(False, now)
        return result

    def _record(self, failed, now):
        self.window.append(failed)
        if len(self.window) >= self.min_calls and sum(self.window) / len(self.window) >= self.threshold:
            self.state, self.opened_at = "open", now

# --- tests ---
calls = 0

def fail():
    global calls
    calls += 1
    raise TimeoutError

def ok():
    global calls
    calls += 1
    return "ok"

def attempt(b, now, fn):
    try:
        return b.call(now, fn)
    except CircuitOpen:
        return "open"
    except TimeoutError:
        return "failed"

b = Breaker()
for _ in range(4):
    attempt(b, 0, fail)
assert b.state == "closed", "too few calls to judge"
attempt(b, 0, fail)
assert b.state == "open"
calls = 0
assert attempt(b, 1_000, ok) == "open" and calls == 0, "fail fast without calling"
assert attempt(b, 30_000, fail) == "failed" and b.state == "open", "a failed trial reopens"
assert attempt(b, 40_000, ok) == "open", "still cooling down"
assert attempt(b, 60_000, ok) == "ok" and b.state == "closed", "a successful trial closes"

healthy = Breaker()
for i in range(20):
    attempt(healthy, 0, fail if i % 4 == 0 else ok)  # 25% failures
assert healthy.state == "closed"
print("ok")
```

```javascript
class CircuitOpen extends Error {}

class Breaker {
  window = []; // recent outcomes, true = failure
  state = 'closed';
  openedAt = 0;
  trialInUse = false;

  constructor({ size = 10, min = 5, threshold = 0.5, coolMs = 30_000 } = {}) {
    Object.assign(this, { size, min, threshold, coolMs });
  }

  // Runs fn unless the circuit is open; failures and successes are recorded.
  async call(now, fn) {
    if (this.state === 'open') {
      if (now - this.openedAt < this.coolMs) throw new CircuitOpen(); // fail fast: fn is never called
      this.state = 'half_open';
    }
    if (this.state === 'half_open') {
      if (this.trialInUse) throw new CircuitOpen(); // only one trial at a time
      this.trialInUse = true;
      try {
        const result = await fn();
        this.state = 'closed';
        this.window = [];
        return result;
      } catch (e) {
        [this.state, this.openedAt] = ['open', now];
        throw e;
      } finally {
        this.trialInUse = false;
      }
    }
    try {
      const result = await fn();
      this.#record(false, now);
      return result;
    } catch (e) {
      this.#record(true, now);
      throw e;
    }
  }

  #record(failed, now) {
    this.window.push(failed);
    if (this.window.length > this.size) this.window.shift();
    const fails = this.window.filter(Boolean).length;
    if (this.window.length >= this.min && fails / this.window.length >= this.threshold) {
      [this.state, this.openedAt] = ['open', now];
    }
  }
}

// --- tests ---
let calls = 0;
const fail = async () => {
  calls++;
  throw new Error('timeout');
};
const ok = async () => {
  calls++;
  return 'ok';
};
const attempt = (b, now, fn) => b.call(now, fn).catch((e) => (e instanceof CircuitOpen ? 'open' : 'failed'));

const b = new Breaker();
for (let i = 0; i < 4; i++) await attempt(b, 0, fail);
if (b.state !== 'closed') throw new Error('too few calls to judge');
await attempt(b, 0, fail);
if (b.state !== 'open') throw new Error('should open');
calls = 0;
if ((await attempt(b, 1_000, ok)) !== 'open' || calls !== 0) throw new Error('fail fast without calling');
if ((await attempt(b, 30_000, fail)) !== 'failed' || b.state !== 'open') throw new Error('a failed trial reopens');
if ((await attempt(b, 40_000, ok)) !== 'open') throw new Error('still cooling down');
if ((await attempt(b, 60_000, ok)) !== 'ok' || b.state !== 'closed') throw new Error('a successful trial closes');

const healthy = new Breaker();
for (let i = 0; i < 20; i++) await attempt(healthy, 0, i % 4 === 0 ? fail : ok); // 25% failures
if (healthy.state !== 'closed') throw new Error('25% failures should not open a 50% breaker');
console.log('ok');
```

In the tests, four failures don't open the breaker because four calls are too few to judge; the fifth does. While open, calls are refused without running at all, which is the whole point: no thread waits on a dead dependency. At 30 seconds one trial is allowed; it fails, so the breaker reopens for another 30 seconds. The next trial succeeds and the breaker closes. A dependency failing a quarter of the time never opens a breaker set at 50%, which is why breakers catch outages, not partial degradation. Real libraries add slow-call counting, time-based windows and several trial calls, but the states are the same.

## Choosing thresholds

- **Use a failure rate over a window, with a minimum volume.** "5 failures" means very different things at 10 and 10,000 requests a second. Without a minimum, two failures out of three calls at 3 a.m. opens the circuit.
- **Count slow calls.** The dangerous failure is slowness. Treat calls over a latency limit as failures (resilience4j's slow-call threshold, or a timeout inside the breaker).
- **Count the right errors.** Timeouts, connection errors and 5xx responses indicate the dependency is unhealthy. A 400 or 404 means the request was bad, and it shouldn't open the circuit.
- **Wait long enough in the open state** for typical recoveries, often 10 to 60 seconds. Some libraries back off the wait if half-open trials keep failing.
- **Let several trial calls through in half-open** and decide on their combined result, so one lucky or unlucky call doesn't decide.
- **One breaker per dependency, and per endpoint if they fail independently.** A slow report endpoint shouldn't block fast lookups on the same service.

Each instance usually keeps its own breaker. That's fine: each sees the same dependency and opens at roughly the same time. Shared breaker state adds a dependency to protect against dependencies, and rarely pays off.

## Fallbacks that help

An open circuit is only as good as what happens next:

| Fallback | Example |
|---|---|
| Cached or stale data | Show yesterday's recommendations, or the last known exchange rate with its timestamp |
| A sensible default | Generic recommendations; standard shipping estimate |
| Degrade the feature | Hide reviews; disable "save card" |
| Accept now, finish later | Queue the order and confirm payment by email |
| Fail clearly and fast | "Payments are temporarily unavailable, try again in a few minutes" |

Avoid fallbacks that call another fragile service, which just moves the problem. Never fake success for something that matters, such as telling a user a payment succeeded.

## How it fits with other patterns

A breaker is one layer. From the inside out:

1. **Timeout** on every call, so no single call can wait forever.
2. **Retries** with backoff for transient failures, but few of them, and not when the breaker is open. See [retry strategies](/learn/distributed-systems/retry-strategies).
3. **Circuit breaker** to stop calling a dependency that's clearly unhealthy.
4. **Bulkhead** so even a slow dependency can only take its own share of threads or connections. See [bulkheads](/learn/distributed-systems/bulkhead-pattern).
5. **Fallback** for what the user sees.

Retries belong inside the breaker, so the breaker sees one outcome per logical call and retries stop once the circuit is open.

## Operating breakers

- Export breaker state and transitions as metrics, and alert when a breaker opens. It's an early warning about a dependency.
- Log the reason (failure rate or slow-call rate) when it opens.
- Test it: inject latency and errors in staging or with chaos experiments, and check that the circuit opens, the fallback works and recovery closes it again. See [chaos engineering](/learn/distributed-systems/chaos-engineering).

## Key takeaways

- Slow dependencies exhaust callers' resources and cascade. Breakers fail fast to stop that.
- Closed, open and half-open: count failures in a window, stop calling, then probe carefully.
- Trip on failure rate with a minimum volume, and count slow calls as failures.
- Only count failures that indicate an unhealthy dependency, not bad requests.
- Plan real fallbacks, and never fake success for anything that matters.
- Combine with timeouts, limited retries and bulkheads, and monitor breaker state.

## Questions interviewers ask

1. **The breaker trips at 50% failures. Normally 1% of calls fail, and now 10% do. Does it open?** No. Breakers catch outages, not partial degradation. Alerting on error rate catches that, and slow-call thresholds help.
2. **A half-open trial call succeeds, then the next real call fails. What should happen?** Use several trial calls and their combined result, and back off the open-state wait if recovery keeps failing.
3. **The breaker opens on a flood of 400 errors from a client bug. What's wrong?** Client errors shouldn't count. Count only timeouts, connection failures and 5xx responses.
4. **Payments, inventory and shipping are all failing. What can checkout still do?** Accept the order as pending with stock checked from cache, and confirm later, or clearly say checkout is unavailable while browsing and carts keep working.
5. **Why put retries inside the breaker rather than around it?** So an open circuit stops retries immediately, and the breaker counts one result per user request.
