---
title: Chaos engineering
summary: >-
  Find weaknesses before customers do by injecting failures on purpose:
  the experiment loop, steady-state metrics, blast radius and abort
  conditions, what to break first, game days, and a runnable fault
  injector with a kill switch in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## The fallback nobody had tested

A food-delivery app had a fallback for its recommendations service: if it failed, show the most popular restaurants instead. The code had been reviewed and unit-tested. The first time recommendations actually went down, the home page hung for 30 seconds before failing, because the client's timeout was 30 seconds, and the fallback only ran after the timeout. Nobody had ever watched the real system lose that dependency.

**Chaos engineering** is running controlled experiments that inject real failures (killed instances, slow dependencies, lost network links) to check that the system behaves the way you believe it does. Netflix popularised it with Chaos Monkey around 2011, which randomly terminated production instances during working hours so that engineers built services that survived it. The aim isn't breaking things; it's learning about weaknesses while people are watching and ready, instead of at 3 a.m.

## The experiment loop

1. **Define steady state** as a business metric you can watch: orders per minute, successful logins, p99 latency of checkout. Not "CPU is fine".
2. **State a hypothesis**: "If one of three payment instances is killed, orders per minute stay within 5% and p99 stays under 800 ms."
3. **Inject the failure** in a limited scope: one instance, 1% of traffic, internal users only.
4. **Compare** the metric against a control group or the baseline.
5. **Stop** immediately if the metric breaks the abort condition, then fix what you found and run the experiment again.

A failed hypothesis is a success for the experiment: you found the weakness on your schedule.

![Flowchart: define steady state as a business metric, state a hypothesis, inject the failure in a limited scope and compare against a control; if the metric breaks the abort condition, stop at once; if the hypothesis held, widen the scope; if not, fix the weakness and run the experiment again](/diagrams/chaos/experiment-loop.svg)

## What to break

| Fault | Finds |
|---|---|
| Kill an instance or pod | missing redundancy, slow restarts, sessions held in memory |
| Add latency to a dependency | missing or too-long timeouts, threads exhausted, fallbacks that never trigger |
| Return errors from a dependency | retry storms, missing circuit breakers, error pages instead of fallbacks |
| Drop network between zones | split-brain, quorum settings, cross-zone dependencies you didn't know about |
| Fill a disk, exhaust memory or CPU | missing alerts, log rotation, noisy neighbours |
| Fail over a database or a region | failover time, replication lag, stale DNS and connection pools |
| Expire a certificate or a credential | missing renewal alerts, hard-coded secrets |

Start with the failures that happen anyway: instance loss and slow dependencies. Latency injection is usually the most revealing, because slow is harder to handle than down; see [circuit breakers](/learn/distributed-systems/circuit-breakers) and [bulkheads](/learn/distributed-systems/bulkhead-pattern).

## Blast radius and safety

- **Start small**: a staging environment, then a single instance or a small share of production traffic, then widen.
- **Target precisely**: inject faults only for chosen users, a header such as `x-chaos: payments-latency`, or one cell.
- **Abort conditions**: an automatic stop when the steady-state metric degrades past a threshold.
- **A kill switch** that turns all injection off at once, tested before the experiment.
- **Run in working hours**, with the owning team watching and on-call aware.

## A fault injector

The code wraps a dependency call. A rule says which fault to inject (an error or added latency), for what share of requests, and for which users. Whether a request is selected is decided by hashing its ID, so the same request is always treated the same way and the share is predictable; random selection would make results hard to reproduce. A kill switch turns everything off. The tests check that only targeted users are affected, that about 10% of 1,000 requests are selected, and that the kill switch stops injection.


```go
package main

import (
	"errors"
	"fmt"
	"hash/fnv"
	"slices"
	"time"
)

var ErrInjected = errors.New("chaos: injected failure")

type Rule struct {
	Percent int           // share of matching requests, 0–100
	Users   []string      // blast radius: only these users
	Delay   time.Duration // latency to add; zero means fail instead
}

type Injector struct {
	Rule    Rule
	Enabled bool                // the kill switch
	Sleep   func(time.Duration) // time.Sleep in real code
}

// selected decides by hash, so a request ID is always treated the same way.
func selected(requestID string, percent int) bool {
	h := fnv.New32a()
	h.Write([]byte(requestID))
	return int(h.Sum32()%100) < percent
}

// Call runs fn, perhaps after injecting the rule's fault.
func (in *Injector) Call(user, requestID string, fn func() error) error {
	if in.Enabled && slices.Contains(in.Rule.Users, user) && selected(requestID, in.Rule.Percent) {
		if in.Rule.Delay == 0 {
			return ErrInjected
		}
		in.Sleep(in.Rule.Delay)
	}
	return fn()
}

// --- tests ---
func main() {
	in := &Injector{Rule: Rule{Percent: 10, Users: []string{"tester-1"}}, Enabled: true, Sleep: func(time.Duration) {}}
	ok := func() error { return nil }

	failed := 0
	for i := range 1000 {
		if in.Call("tester-1", fmt.Sprint("req-", i), ok) != nil {
			failed++
		}
		if in.Call("customer-9", fmt.Sprint("req-", i), ok) != nil {
			panic("users outside the blast radius are never affected")
		}
	}
	if failed < 70 || failed > 130 {
		panic(fmt.Sprint("about 10% should fail: ", failed))
	}
	if (in.Call("tester-1", "req-7", ok) != nil) != (in.Call("tester-1", "req-7", ok) != nil) {
		panic("the same request is treated the same way")
	}

	var slept time.Duration
	in.Rule.Delay, in.Sleep = 2*time.Second, func(d time.Duration) { slept += d }
	for i := range 1000 {
		in.Call("tester-1", fmt.Sprint("req-", i), ok)
	}
	if slept != time.Duration(failed)*2*time.Second {
		panic("latency rules delay the same requests instead of failing them")
	}

	in.Enabled = false
	for i := range 1000 {
		if in.Call("tester-1", fmt.Sprint("req-", i), ok) != nil {
			panic("the kill switch stops all injection")
		}
	}
	fmt.Println("ok")
}
```

```java
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.function.LongConsumer;
import java.util.function.Supplier;

class InjectedFailure extends RuntimeException {}

class Injector {
    record Rule(int percent, Set<String> users, long delayMs) {} // delayMs 0 means fail instead

    Rule rule;
    volatile boolean enabled = true; // the kill switch
    LongConsumer sleep;              // Thread.sleep in real code

    Injector(Rule rule, LongConsumer sleep) { this.rule = rule; this.sleep = sleep; }

    /** Decides by hash (FNV-1a), so a request ID is always treated the same way. */
    static boolean selected(String requestId, int percent) {
        int h = 0x811c9dc5;
        for (byte b : requestId.getBytes(StandardCharsets.UTF_8)) {
            h ^= b & 0xff;
            h *= 0x01000193;
        }
        return Integer.toUnsignedLong(h) % 100 < percent;
    }

    /** Runs fn, perhaps after injecting the rule's fault. */
    <T> T call(String user, String requestId, Supplier<T> fn) {
        if (enabled && rule.users().contains(user) && selected(requestId, rule.percent())) {
            if (rule.delayMs() == 0) throw new InjectedFailure();
            sleep.accept(rule.delayMs());
        }
        return fn.get();
    }
}

// --- tests ---
class Main {
    static boolean fails(Injector in, String user, String id) {
        try {
            in.call(user, id, () -> "ok");
            return false;
        } catch (InjectedFailure e) {
            return true;
        }
    }

    public static void main(String[] args) {
        long[] slept = {0};
        Injector in = new Injector(new Injector.Rule(10, Set.of("tester-1"), 0), ms -> slept[0] += ms);
        int failed = 0;
        for (int i = 0; i < 1000; i++) {
            if (fails(in, "tester-1", "req-" + i)) failed++;
            if (fails(in, "customer-9", "req-" + i)) throw new RuntimeException("outside the blast radius");
        }
        if (failed < 70 || failed > 130) throw new RuntimeException("about 10% should fail: " + failed);

        in.rule = new Injector.Rule(10, Set.of("tester-1"), 2_000);
        for (int i = 0; i < 1000; i++) in.call("tester-1", "req-" + i, () -> "ok");
        if (slept[0] != failed * 2_000L) throw new RuntimeException("latency instead of failure");

        in.enabled = false;
        in.rule = new Injector.Rule(10, Set.of("tester-1"), 0);
        for (int i = 0; i < 1000; i++) if (fails(in, "tester-1", "req-" + i)) throw new RuntimeException("kill switch");
        System.out.println("ok");
    }
}
```

```python
from dataclasses import dataclass, field


class InjectedFailure(Exception):
    pass


@dataclass
class Rule:
    percent: int                              # share of matching requests, 0–100
    users: set = field(default_factory=set)   # blast radius: only these users
    delay_ms: int = 0                         # latency to add; 0 means fail instead


def selected(request_id, percent):
    """Decides by hash (FNV-1a), so a request ID is always treated the same way."""
    h = 0x811C9DC5
    for b in request_id.encode():
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h % 100 < percent


class Injector:
    def __init__(self, rule, sleep):
        self.rule, self.sleep, self.enabled = rule, sleep, True  # enabled is the kill switch

    def call(self, user, request_id, fn):
        """Runs fn, perhaps after injecting the rule's fault."""
        if self.enabled and user in self.rule.users and selected(request_id, self.rule.percent):
            if self.rule.delay_ms == 0:
                raise InjectedFailure
            self.sleep(self.rule.delay_ms)
        return fn()

# --- tests ---
def fails(inj, user, rid):
    try:
        inj.call(user, rid, lambda: "ok")
        return False
    except InjectedFailure:
        return True

slept = []
inj = Injector(Rule(10, {"tester-1"}), slept.append)
failed = sum(fails(inj, "tester-1", f"req-{i}") for i in range(1000))
assert not any(fails(inj, "customer-9", f"req-{i}") for i in range(1000)), "outside the blast radius"
assert 70 <= failed <= 130, failed

inj.rule = Rule(10, {"tester-1"}, delay_ms=2_000)
for i in range(1000):
    inj.call("tester-1", f"req-{i}", lambda: "ok")
assert sum(slept) == failed * 2_000, "latency instead of failure"

inj.enabled = False
inj.rule = Rule(10, {"tester-1"})
assert not any(fails(inj, "tester-1", f"req-{i}") for i in range(1000)), "the kill switch stops injection"
print("ok")
```

```javascript
class InjectedFailure extends Error {}

// Decides by hash (FNV-1a), so a request ID is always treated the same way.
function selected(requestId, percent) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(requestId)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h % 100 < percent;
}

class Injector {
  enabled = true; // the kill switch
  // rule: { percent, users: Set, delayMs } where delayMs 0 means fail instead
  constructor(rule, sleep) {
    Object.assign(this, { rule, sleep });
  }

  // Runs fn, perhaps after injecting the rule's fault.
  async call(user, requestId, fn) {
    const { percent, users, delayMs } = this.rule;
    if (this.enabled && users.has(user) && selected(requestId, percent)) {
      if (delayMs === 0) throw new InjectedFailure();
      await this.sleep(delayMs);
    }
    return fn();
  }
}

// --- tests ---
const fails = (inj, user, id) => inj.call(user, id, () => 'ok').then(() => false, () => true);
let slept = 0;
const inj = new Injector({ percent: 10, users: new Set(['tester-1']), delayMs: 0 }, async (ms) => (slept += ms));

let failed = 0;
for (let i = 0; i < 1000; i++) {
  if (await fails(inj, 'tester-1', `req-${i}`)) failed++;
  if (await fails(inj, 'customer-9', `req-${i}`)) throw new Error('outside the blast radius');
}
if (failed < 70 || failed > 130) throw new Error(`about 10% should fail: ${failed}`);

inj.rule = { ...inj.rule, delayMs: 2_000 };
for (let i = 0; i < 1000; i++) await inj.call('tester-1', `req-${i}`, () => 'ok');
if (slept !== failed * 2_000) throw new Error('latency instead of failure');

inj.enabled = false;
inj.rule = { ...inj.rule, delayMs: 0 };
for (let i = 0; i < 1000; i++) if (await fails(inj, 'tester-1', `req-${i}`)) throw new Error('kill switch');
console.log('ok');
```

All four languages hash the same way, so they select exactly the same requests. In practice, you rarely write this yourself: service meshes such as Istio and Envoy inject delays and errors by header or percentage, and tools such as AWS Fault Injection Service, Gremlin, LitmusChaos and Chaos Mesh kill instances, cut networks and stress resources with built-in stop conditions.

## Game days

A **game day** is a scheduled exercise where a team runs a larger scenario together: "the primary database fails over at 11:00", or "us-east loses a zone". It tests people and runbooks as much as software. Did the alert fire? Did the right person get paged? Was the runbook correct? Write down every surprise and turn each into a fix. Once an experiment passes reliably, automate it to run continuously, so later changes can't quietly reintroduce the weakness.

## Key takeaways

- Chaos engineering tests the beliefs you have about failure, using real faults in a controlled way.
- Define steady state as a business metric, state a hypothesis, start small, and abort automatically.
- Latency and dependency failures find the most problems; instance loss is the easy first step.
- Limit the blast radius, keep a tested kill switch, and run with the team watching.
- Game days exercise people and runbooks; automate experiments that pass.

## Questions interviewers ask

- **What is chaos engineering?** Injecting real failures in controlled experiments to check the system behaves as expected under them.
- **What is a steady-state hypothesis?** A prediction about a business metric, such as orders per minute, while a failure is injected.
- **How do you run chaos in production safely?** Small blast radius, precise targeting, automatic abort conditions, a kill switch, and people watching.
- **Why is latency injection so useful?** Slow dependencies reveal missing timeouts and exhausted pools that a clean failure doesn't.
- **What is a game day?** A planned team exercise running a failure scenario to test systems, alerts and runbooks together.
