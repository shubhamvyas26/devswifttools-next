---
title: The bulkhead pattern
summary: >-
  Keep one failing dependency from taking everything down by giving each
  its own limited share of threads, connections or instances: where to put
  bulkheads, how to size them, and what to do when one is full, with a
  runnable bulkhead in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## One slow partner, whole site down

A travel site's search page calls a dozen airline APIs. One airline's API starts taking 40 seconds per call. All calls share one pool of 200 worker threads, so within a minute every thread is waiting on that one airline. Hotel search, login and the home page, none of which touch that airline, stop responding too.

A ship's hull is divided into watertight compartments, **bulkheads**, so a breach floods one compartment and the ship stays afloat. The software pattern does the same: give each dependency, or each kind of work, **its own limited share** of a resource, so exhausting one share can't starve the rest.

![Flowchart: with one shared pool of 200 threads, all threads end up waiting on an airline taking 40 seconds per call, so hotel search, login and the home page get no threads; with bulkheads, airline X may have at most 20 calls in flight and fails fast to a fallback when full, while other airlines and the rest of the site keep their own limits and respond normally](/diagrams/bulkheads/shared-vs-bulkheads.svg)

## What gets partitioned

| Resource | Bulkhead | Example |
|---|---|---|
| Threads or concurrent calls | a separate pool or a concurrency limit per dependency | at most 20 calls to airline X in flight |
| Connections | a separate connection pool per database or service | reporting queries get their own 5 connections |
| Queues | a separate queue per priority or tenant | password-reset emails never wait behind a marketing blast |
| Instances | separate deployments for different traffic | a dedicated cluster for checkout, another for browsing |
| Tenants | cells or shards per group of customers | one noisy customer can only overload their own cell |

The lightest form, and usually the first to add, is a **concurrency limit per dependency**: a counter (a semaphore) that allows at most N calls in flight. When it's full, new calls **fail immediately** instead of queuing behind the slow ones. That fast failure is the point: it keeps threads free and gives the caller a chance to use a fallback.

## A bulkhead

The code below gives each dependency a fixed number of slots. `TryAcquire` returns a release function if a slot is free, or fails at once if not. The tests fill the airline's 2 slots with slow calls, show a third airline call is refused while hotel calls still get through, and show a released slot is usable again.


```go
package main

import "fmt"

// Bulkhead allows at most cap calls in flight; extra calls are refused, not queued.
type Bulkhead struct{ slots chan struct{} }

func NewBulkhead(n int) *Bulkhead { return &Bulkhead{slots: make(chan struct{}, n)} }

// TryAcquire takes a slot if one is free; call release when the work ends.
func (b *Bulkhead) TryAcquire() (release func(), ok bool) {
	select {
	case b.slots <- struct{}{}:
		return func() { <-b.slots }, true
	default:
		return nil, false // full: fail fast so the caller can use a fallback
	}
}

// --- tests ---
func main() {
	airline, hotels := NewBulkhead(2), NewBulkhead(5)

	r1, _ := airline.TryAcquire() // two slow airline calls hold both slots
	_, _ = airline.TryAcquire()
	if _, ok := airline.TryAcquire(); ok {
		panic("a third airline call must be refused")
	}
	for range 5 {
		if _, ok := hotels.TryAcquire(); !ok {
			panic("hotel calls are unaffected")
		}
	}
	r1()
	if _, ok := airline.TryAcquire(); !ok {
		panic("a released slot is free again")
	}
	fmt.Println("ok")
}
```

```java
import java.util.concurrent.Semaphore;

/** Allows at most n calls in flight; extra calls are refused, not queued. */
class Bulkhead {
    private final Semaphore slots;

    Bulkhead(int n) { slots = new Semaphore(n); }

    /** Takes a slot if one is free; returns a release action, or null when full. */
    Runnable tryAcquire() {
        return slots.tryAcquire() ? slots::release : null; // full: fail fast so the caller can use a fallback
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Bulkhead airline = new Bulkhead(2), hotels = new Bulkhead(5);
        Runnable r1 = airline.tryAcquire(); // two slow airline calls hold both slots
        airline.tryAcquire();
        if (airline.tryAcquire() != null) throw new RuntimeException("a third airline call must be refused");
        for (int i = 0; i < 5; i++) {
            if (hotels.tryAcquire() == null) throw new RuntimeException("hotel calls are unaffected");
        }
        r1.run();
        if (airline.tryAcquire() == null) throw new RuntimeException("a released slot is free again");
        System.out.println("ok");
    }
}
```

```python
import threading


class Bulkhead:
    """Allows at most n calls in flight; extra calls are refused, not queued."""

    def __init__(self, n):
        self._slots = threading.BoundedSemaphore(n)

    def try_acquire(self):
        """Takes a slot if one is free; returns a release function, or None when full."""
        if self._slots.acquire(blocking=False):
            return self._slots.release
        return None  # full: fail fast so the caller can use a fallback

# --- tests ---
airline, hotels = Bulkhead(2), Bulkhead(5)
r1 = airline.try_acquire()  # two slow airline calls hold both slots
airline.try_acquire()
assert airline.try_acquire() is None, "a third airline call must be refused"
assert all(hotels.try_acquire() for _ in range(5)), "hotel calls are unaffected"
r1()
assert airline.try_acquire() is not None, "a released slot is free again"
print("ok")
```

```javascript
// Allows at most n calls in flight; extra calls are refused, not queued.
class Bulkhead {
  #free;
  constructor(n) {
    this.#free = n;
  }

  // Takes a slot if one is free; returns a release function, or null when full.
  tryAcquire() {
    if (this.#free === 0) return null; // full: fail fast so the caller can use a fallback
    this.#free--;
    let released = false;
    return () => {
      if (!released) [released, this.#free] = [true, this.#free + 1];
    };
  }
}

// --- tests ---
const airline = new Bulkhead(2), hotels = new Bulkhead(5);
const r1 = airline.tryAcquire(); // two slow airline calls hold both slots
airline.tryAcquire();
if (airline.tryAcquire() !== null) throw new Error('a third airline call must be refused');
for (let i = 0; i < 5; i++) if (!hotels.tryAcquire()) throw new Error('hotel calls are unaffected');
r1();
if (!airline.tryAcquire()) throw new Error('a released slot is free again');
console.log('ok');
```

In real code, wrap the call: acquire, run the call with a timeout, and release in a `finally` (or `defer`) so a failed call still gives its slot back. JavaScript has one thread, but the same limit matters there: it caps how many outstanding requests and sockets one slow dependency can hold.

## Sizing a bulkhead

Use **Little's law**: calls in flight = arrival rate × time per call. If the airline gets 50 calls a second at 200 ms each, about 10 are in flight normally. Set the limit a bit above that, say 15–20. Too small, and normal bursts are refused; too large, and a slowdown can still eat most of your threads. Revisit the numbers when traffic changes, and alert when a bulkhead is rejecting calls.

## When a bulkhead is full

Refusing the call is only useful if the caller does something sensible:

- Return a **fallback**: cached results, results from the other airlines, or "prices from this airline are unavailable right now".
- Return **503 with `Retry-After`** so well-behaved clients back off.
- Shed **low-priority work** first: keep checkout's slots, refuse recommendations.

## Bulkheads with other patterns

- **Timeouts** bound how long a slot is held. Without them, a hung call holds its slot forever.
- **[Circuit breakers](/learn/distributed-systems/circuit-breakers)** stop calling a dependency that is clearly failing; bulkheads limit the damage while the breaker is still deciding.
- **[Retries](/learn/distributed-systems/retry-strategies)** should go inside the bulkhead, so retries count against the same limit.
- **[Rate limiting](/learn/distributed-systems/rate-limiting)** limits how often callers may call you; bulkheads limit how much of *your* capacity one dependency may use.

At a larger scale, **cell-based architecture** is the same idea for whole deployments: customers are split across independent copies of the stack (cells), so a bad deploy or a noisy customer affects one cell, not everyone. AWS uses cells across many of its services.

## Key takeaways

- Shared pools let one slow dependency exhaust everything; bulkheads give each a limited share.
- The simplest bulkhead is a concurrency limit per dependency that refuses calls when full.
- Size it with Little's law, pair it with timeouts, and have a fallback for refusals.
- Cells apply the same idea to whole copies of the system.

## Questions interviewers ask

- **What problem does a bulkhead solve?** One slow dependency using up shared threads or connections and taking down unrelated features.
- **Why refuse calls instead of queuing them?** Queued calls still wait on the slow dependency; refusing frees the caller to use a fallback.
- **How do you size one?** Little's law: arrival rate times latency, plus headroom for bursts.
- **How is it different from a circuit breaker?** A bulkhead caps concurrent use of a dependency; a breaker stops calling it after failures.
- **What is a cell-based architecture?** Independent copies of the whole stack, each serving a subset of customers, so failures stay inside one cell.
