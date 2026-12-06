---
title: "Circuit Breakers for Resilient Systems"
description: "Stopping one slow dependency from taking down everything that calls it: how circuit breakers work, choosing thresholds, slow calls, half-open probing, useful fallbacks, and how breakers fit with timeouts, retries and bulkheads."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate-to-advanced"
tags: ["circuit-breaker", "resilience", "fault-tolerance", "microservices"]
date: "2024-02-23"
author: "DevSwiftTools"
readtime: "15 min"
---

# Circuit Breakers for Resilient Systems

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

You'll almost always use a library rather than write a breaker. A typical setup: open when at least half of the last 50 calls failed or took over 2 seconds, but only once at least 20 calls have been seen.

```go
// github.com/sony/gobreaker
cb := gobreaker.NewCircuitBreaker(gobreaker.Settings{
    Name:    "payments",
    Timeout: 30 * time.Second, // how long to stay open
    ReadyToTrip: func(c gobreaker.Counts) bool {
        return c.Requests >= 20 && float64(c.TotalFailures)/float64(c.Requests) >= 0.5
    },
})

receipt, err := cb.Execute(func() (any, error) { return client.Charge(ctx, req) })
if errors.Is(err, gobreaker.ErrOpenState) {
    return queueForLater(req) // fallback
}
```

```java
// resilience4j
CircuitBreakerConfig config = CircuitBreakerConfig.custom()
        .slidingWindowSize(50)
        .minimumNumberOfCalls(20)
        .failureRateThreshold(50)
        .slowCallDurationThreshold(Duration.ofSeconds(2))
        .slowCallRateThreshold(50)
        .waitDurationInOpenState(Duration.ofSeconds(30))
        .permittedNumberOfCallsInHalfOpenState(5)
        .build();
CircuitBreaker cb = CircuitBreaker.of("payments", config);

try {
    return cb.executeSupplier(() -> client.charge(req));
} catch (CallNotPermittedException open) {
    return queueForLater(req); // fallback
}
```

```python
# pybreaker: opens after 5 consecutive failures
breaker = pybreaker.CircuitBreaker(fail_max=5, reset_timeout=30)

try:
    receipt = breaker.call(client.charge, req)
except pybreaker.CircuitBreakerError:
    receipt = queue_for_later(req)  # fallback
```

```javascript
// opossum
const breaker = new CircuitBreaker((req) => client.charge(req), {
  timeout: 2000,                 // calls slower than this count as failures
  errorThresholdPercentage: 50,
  volumeThreshold: 20,
  resetTimeout: 30000,
});
breaker.fallback((req) => queueForLater(req));

const receipt = await breaker.fire(req);
```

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
2. **Retries** with backoff for transient failures, but few of them, and not when the breaker is open. See [retry strategies](/blogs/distributed-systems/resilience/24-retry-strategies).
3. **Circuit breaker** to stop calling a dependency that's clearly unhealthy.
4. **Bulkhead** so even a slow dependency can only take its own share of threads or connections. See [bulkheads](/blogs/distributed-systems/resilience/25-bulkhead-pattern).
5. **Fallback** for what the user sees.

Retries belong inside the breaker, so the breaker sees one outcome per logical call and retries stop once the circuit is open.

## Operating breakers

- Export breaker state and transitions as metrics, and alert when a breaker opens. It's an early warning about a dependency.
- Log the reason (failure rate or slow-call rate) when it opens.
- Test it: inject latency and errors in staging or with chaos experiments, and check that the circuit opens, the fallback works and recovery closes it again. See [chaos engineering](/blogs/distributed-systems/resilience/32-chaos-engineering).

## Key takeaways

- Slow dependencies exhaust callers' resources and cascade. Breakers fail fast to stop that.
- Closed, open and half-open: count failures in a window, stop calling, then probe carefully.
- Trip on failure rate with a minimum volume, and count slow calls as failures.
- Only count failures that indicate an unhealthy dependency, not bad requests.
- Plan real fallbacks, and never fake success for anything that matters.
- Combine with timeouts, limited retries and bulkheads, and monitor breaker state.

## Questions to think about

1. **The breaker trips at 50% failures. Normally 1% of calls fail, and now 10% do. Does it open?** No. Breakers catch outages, not partial degradation. Alerting on error rate catches that, and slow-call thresholds help.
2. **A half-open trial call succeeds, then the next real call fails. What should happen?** Use several trial calls and their combined result, and back off the open-state wait if recovery keeps failing.
3. **The breaker opens on a flood of 400 errors from a client bug. What's wrong?** Client errors shouldn't count. Count only timeouts, connection failures and 5xx responses.
4. **Payments, inventory and shipping are all failing. What can checkout still do?** Accept the order as pending with stock checked from cache, and confirm later, or clearly say checkout is unavailable while browsing and carts keep working.
5. **Why put retries inside the breaker rather than around it?** So an open circuit stops retries immediately, and the breaker counts one result per user request.
