---
title: Retry strategies and exponential backoff
summary: >-
  When to retry and when not to, exponential backoff with jitter, retry
  budgets and deadlines, idempotency for writes, and how retries amplify
  an outage if done naively, with a runnable retry helper in four
  languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## Eight seconds became twenty minutes

A payment service restarts during a deploy and is unreachable for 8 seconds. Every client has the same retry code: on failure, retry immediately, up to 3 times. In those 8 seconds, each failed request turns into four, all sent within milliseconds of each other. When the service comes back, it faces several times its normal traffic at once, its connection pool fills, requests time out, and the timeouts trigger more retries. The service never gets a quiet moment to recover until someone turns the clients off.

Retries are the cheapest fix for brief failures: a dropped connection, a leader election, a pod being replaced. But every retry is extra load on something that's already struggling. A good retry policy makes the failure invisible when it's brief, and gets out of the way when it isn't.

## What to retry

Retry only failures that a second attempt might fix, and only operations that are safe to repeat.

| Failure | Retry? | Why |
|---|---|---|
| Connection refused or reset, DNS hiccup | yes | the next attempt may reach a healthy instance |
| Timeout | yes, if the operation is idempotent | the first attempt may have succeeded; repeating must be harmless |
| HTTP 502, 503, 504 | yes | the server or a proxy is temporarily unable |
| HTTP 429 Too Many Requests | yes, after `Retry-After` | the server told you when |
| HTTP 400, 401, 403, 404, 422 | no | the request itself is wrong; it will fail again |
| HTTP 500 | carefully | could be transient or a bug; retry once or twice at most |

**Reads** are safe to repeat. **Writes** are safe only when they're idempotent: setting a value, or a create call carrying an **idempotency key** the server uses to recognise a repeat and return the first result. See [API design](/learn/system-design/api-design) and the [payment system](/learn/system-design/payment-system) for how the key is stored. Without one, a retried "charge ₹500" after a timeout can charge twice.

## Backoff and jitter

Waiting between attempts gives the dependency time to recover. **Exponential backoff** doubles the wait each time: 100 ms, 200 ms, 400 ms, 800 ms, capped at some maximum so waits don't grow forever.

Backoff alone isn't enough. If ten thousand clients failed at the same instant, they all retry at 100 ms, then all at 300 ms: synchronised waves. **Jitter** spreads them out by randomising each wait. The common choice, called **full jitter**, waits a random time between zero and the backoff value:

```text
attempt n (from 0):   ceiling = min(cap, base × 2ⁿ)
                      wait    = random(0, ceiling)
```

AWS's analysis of the options ("Exponential Backoff and Jitter", 2015) found full jitter does the least total work while finishing about as fast as the alternatives, which is why most SDKs use it.

## Limits that keep retries safe

- **Maximum attempts.** Three or four in total is typical. More rarely helps and always adds load.
- **A deadline.** The caller has a time budget (say 2 seconds for an API request). Stop retrying when the next wait would overrun it, and pass the remaining budget downstream so lower services don't keep working on a request nobody is waiting for. gRPC does this with deadlines; HTTP services pass a header.
- **Retry at one layer.** If the browser, the gateway, the API and the database client each retry 3 times, one failure at the bottom becomes 4 × 4 × 4 × 4 = 256 attempts. Retry close to the failure, usually in the client nearest it, and let other layers fail fast.
- **A retry budget.** Allow retries to be at most, say, 10% of a client's requests over the last minute. During a real outage almost every request fails, the budget runs out, and the client stops adding load. Envoy and Finagle support this directly.
- **A circuit breaker.** When failure is sustained, stop calling entirely for a while; see [circuit breakers](/learn/distributed-systems/circuit-breakers). Put retries inside the breaker, so an open circuit stops them too.

![Flowchart: the browser, gateway, API and database client each make up to 4 attempts, so one failure at the database becomes 4 times 4 times 4 times 4, 256 attempts](/diagrams/retries/amplification.svg)

## A retry helper

The helper below retries a function with full-jitter backoff. It stops on success, on an error that isn't retryable, after the maximum attempts, or when the next wait would pass the deadline. The random source and the sleep are passed in, so the tests run instantly and give the same result every time: with random fixed at 0.5, the waits are half the ceiling, 50, 100 and 200 ms.


```go
package main

import (
	"errors"
	"fmt"
	"time"
)

type Policy struct {
	Attempts  int
	Base, Cap time.Duration
	Deadline  time.Duration       // total time allowed, including waits
	Rand      func() float64      // in [0, 1)
	Sleep     func(time.Duration) // time.Sleep in real code
	Retryable func(error) bool    // which errors are worth another try
}

// Retry runs fn until it succeeds or the policy says stop; it returns the last error.
func Retry(p Policy, fn func() error) error {
	var waited time.Duration
	for n := 0; ; n++ {
		err := fn()
		if err == nil || !p.Retryable(err) || n+1 >= p.Attempts {
			return err
		}
		ceiling := min(p.Cap, p.Base<<n)
		wait := time.Duration(p.Rand() * float64(ceiling)) // full jitter
		if waited+wait > p.Deadline {
			return err // the caller can't wait that long
		}
		p.Sleep(wait)
		waited += wait
	}
}

// --- tests ---
var errUnavailable = errors.New("503 service unavailable")
var errBadRequest = errors.New("400 bad request")

func main() {
	var waits []time.Duration
	p := Policy{
		Attempts: 4, Base: 100 * time.Millisecond, Cap: time.Second, Deadline: 2 * time.Second,
		Rand:      func() float64 { return 0.5 },
		Sleep:     func(d time.Duration) { waits = append(waits, d) },
		Retryable: func(err error) bool { return errors.Is(err, errUnavailable) },
	}

	calls := 0
	err := Retry(p, func() error {
		if calls++; calls < 3 {
			return errUnavailable
		}
		return nil
	})
	if err != nil || calls != 3 || fmt.Sprint(waits) != "[50ms 100ms]" {
		panic(fmt.Sprint(err, calls, waits))
	}

	calls, waits = 0, nil
	if Retry(p, func() error { calls++; return errBadRequest }) != errBadRequest || calls != 1 {
		panic("a 400 is never retried")
	}

	calls, waits = 0, nil
	if Retry(p, func() error { calls++; return errUnavailable }) != errUnavailable || calls != 4 || fmt.Sprint(waits) != "[50ms 100ms 200ms]" {
		panic(fmt.Sprint("gives up after 4 attempts ", calls, waits))
	}

	calls, waits = 0, nil
	p.Deadline = 120 * time.Millisecond
	Retry(p, func() error { calls++; return errUnavailable })
	if calls != 2 {
		panic(fmt.Sprint("stops when the next wait passes the deadline ", calls))
	}
	fmt.Println("ok")
}
```

```java
import java.util.ArrayList;
import java.util.List;
import java.util.function.DoubleSupplier;
import java.util.function.LongConsumer;
import java.util.function.Predicate;

class Retry {
    record Policy(int attempts, long baseMs, long capMs, long deadlineMs,
                  DoubleSupplier rand, LongConsumer sleep, Predicate<RuntimeException> retryable) {}

    /** Runs fn until it succeeds or the policy says stop; rethrows the last error. */
    static <T> T run(Policy p, java.util.function.Supplier<T> fn) {
        long waited = 0;
        for (int n = 0; ; n++) {
            try {
                return fn.get();
            } catch (RuntimeException e) {
                if (!p.retryable().test(e) || n + 1 >= p.attempts()) throw e;
                long ceiling = Math.min(p.capMs(), p.baseMs() << n);
                long wait = (long) (p.rand().getAsDouble() * ceiling); // full jitter
                if (waited + wait > p.deadlineMs()) throw e; // the caller can't wait that long
                p.sleep().accept(wait);
                waited += wait;
            }
        }
    }
}

class Unavailable extends RuntimeException {}
class BadRequest extends RuntimeException {}

// --- tests ---
class Main {
    static int calls;

    static int attempts(Retry.Policy p, java.util.function.Supplier<String> fn) {
        calls = 0;
        try {
            Retry.run(p, fn);
        } catch (RuntimeException ignored) {
            // the last error
        }
        return calls;
    }

    public static void main(String[] args) {
        List<Long> waits = new ArrayList<>();
        Retry.Policy p = new Retry.Policy(4, 100, 1_000, 2_000, () -> 0.5, waits::add, e -> e instanceof Unavailable);

        calls = 0;
        String r = Retry.run(p, () -> { if (++calls < 3) throw new Unavailable(); return "paid"; });
        if (!r.equals("paid") || calls != 3 || !waits.equals(List.of(50L, 100L))) throw new RuntimeException("succeeds on the third try " + waits);

        waits.clear();
        if (attempts(p, () -> { calls++; throw new BadRequest(); }) != 1) throw new RuntimeException("a 400 is never retried");

        waits.clear();
        if (attempts(p, () -> { calls++; throw new Unavailable(); }) != 4 || !waits.equals(List.of(50L, 100L, 200L))) {
            throw new RuntimeException("gives up after 4 attempts " + waits);
        }

        Retry.Policy tight = new Retry.Policy(4, 100, 1_000, 120, () -> 0.5, w -> {}, e -> e instanceof Unavailable);
        if (attempts(tight, () -> { calls++; throw new Unavailable(); }) != 2) throw new RuntimeException("deadline");
        System.out.println("ok");
    }
}
```

```python
from dataclasses import dataclass
from typing import Callable


class Unavailable(Exception):
    pass


class BadRequest(Exception):
    pass


@dataclass
class Policy:
    attempts: int
    base_ms: int
    cap_ms: int
    deadline_ms: int
    rand: Callable[[], float]        # in [0, 1)
    sleep: Callable[[float], None]   # time.sleep(ms / 1000) in real code
    retryable: Callable[[Exception], bool]


def retry(p, fn):
    """Runs fn until it succeeds or the policy says stop; re-raises the last error."""
    waited = 0
    for n in range(p.attempts):
        try:
            return fn()
        except Exception as e:
            if not p.retryable(e) or n + 1 >= p.attempts:
                raise
            ceiling = min(p.cap_ms, p.base_ms * 2**n)
            wait = int(p.rand() * ceiling)  # full jitter
            if waited + wait > p.deadline_ms:
                raise  # the caller can't wait that long
            p.sleep(wait)
            waited += wait

# --- tests ---
waits = []
p = Policy(4, 100, 1_000, 2_000, lambda: 0.5, waits.append, lambda e: isinstance(e, Unavailable))
calls = 0

def flaky():
    global calls
    calls += 1
    if calls < 3:
        raise Unavailable
    return "paid"

assert retry(p, flaky) == "paid" and calls == 3 and waits == [50, 100]

def attempts(policy, exc):
    global calls
    calls = 0

    def always():
        global calls
        calls += 1
        raise exc

    try:
        retry(policy, always)
    except Exception:
        pass
    return calls

waits.clear()
assert attempts(p, BadRequest()) == 1, "a 400 is never retried"
waits.clear()
assert attempts(p, Unavailable()) == 4 and waits == [50, 100, 200], waits
p.deadline_ms = 120
assert attempts(p, Unavailable()) == 2, "stops when the next wait passes the deadline"
print("ok")
```

```javascript
class Unavailable extends Error {}
class BadRequest extends Error {}

// Runs fn until it succeeds or the policy says stop; rethrows the last error.
async function retry({ attempts, baseMs, capMs, deadlineMs, rand, sleep, retryable }, fn) {
  let waited = 0;
  for (let n = 0; ; n++) {
    try {
      return await fn();
    } catch (err) {
      if (!retryable(err) || n + 1 >= attempts) throw err;
      const ceiling = Math.min(capMs, baseMs * 2 ** n);
      const wait = Math.floor(rand() * ceiling); // full jitter
      if (waited + wait > deadlineMs) throw err; // the caller can't wait that long
      await sleep(wait);
      waited += wait;
    }
  }
}

// --- tests ---
const waits = [];
const policy = {
  attempts: 4, baseMs: 100, capMs: 1_000, deadlineMs: 2_000,
  rand: () => 0.5,
  sleep: async (ms) => waits.push(ms), // in real code: new Promise((r) => setTimeout(r, ms))
  retryable: (e) => e instanceof Unavailable,
};

let calls = 0;
const r = await retry(policy, async () => {
  if (++calls < 3) throw new Unavailable();
  return 'paid';
});
if (r !== 'paid' || calls !== 3 || waits.join() !== '50,100') throw new Error('third try');

async function attempts(p, Err) {
  calls = 0;
  await retry(p, async () => {
    calls++;
    throw new Err();
  }).catch(() => {});
  return calls;
}
waits.length = 0;
if ((await attempts(policy, BadRequest)) !== 1) throw new Error('a 400 is never retried');
waits.length = 0;
if ((await attempts(policy, Unavailable)) !== 4 || waits.join() !== '50,100,200') throw new Error('gives up after 4');
if ((await attempts({ ...policy, deadlineMs: 120 }, Unavailable)) !== 2) throw new Error('deadline');
console.log('ok');
```

In the deadline test, the budget is 120 ms: the first wait (50 ms) fits, the second (100 ms) would take the total to 150 ms, so the helper gives up after two attempts instead of making the caller wait past the point anyone cares about the answer.

## Hedged requests

For reads where tail latency matters, a **hedged request** sends a second copy to another replica if the first hasn't answered within, say, the 95th-percentile latency, and takes whichever answers first. It costs a few percent extra load and cuts the slowest responses dramatically. Google's "The Tail at Scale" (2013) describes it. Use it only for idempotent reads, and cap it like any retry.

## Retries and queues

Message consumers retry differently: the broker redelivers. Retry a few times with backoff (a delay queue or a retry topic), then move the message to a **dead-letter queue** for a person to inspect, so one bad message can't block or loop forever. The consumer must be idempotent because redelivery is guaranteed to happen; see [message queues](/learn/distributed-systems/message-queues).

## Key takeaways

- Retry transient failures only, and only operations that are safe to repeat; use idempotency keys for writes.
- Use exponential backoff with full jitter, a small attempt limit and a deadline.
- Retry at one layer, cap retries with a budget, and pair them with a circuit breaker.
- Hedge reads for tail latency; dead-letter messages that keep failing.

## Questions interviewers ask

- **Why add jitter to backoff?** Without it, clients that failed together retry together, in synchronised waves that hit the recovering service at once.
- **Which errors should you not retry?** Client errors like 400, 401, 403, 404 and 422: the same request will fail again.
- **Is it safe to retry a timed-out payment?** Only with an idempotency key, because the first attempt may have succeeded.
- **What goes wrong when every layer retries?** Attempts multiply: 3 retries at 4 layers turns one failure into 256 calls.
- **What is a retry budget?** A cap on retries as a share of recent requests, so retries stop adding load during a real outage.
- **What is a hedged request?** A duplicate read sent to another replica after a short delay, taking whichever answer comes first, to cut tail latency.
