---
title: Circuit breakers
summary: >-
  How one slow dependency takes down its callers, how a circuit breaker
  fails fast instead (closed, open and half-open states), what to tune,
  what to return while it's open, and how it fits with timeouts, retries
  and bulkheads.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Why remote calls need a breaker

Martin Fowler's description of the pattern starts with the problem: "One of the big differences between in-memory calls and remote calls is that remote calls can fail, or hang without a response until some timeout limit is reached. What's worse if you have many callers on a unresponsive supplier, then you can run out of critical resources leading to cascading failures across multiple systems" ([Fowler, *CircuitBreaker*](https://martinfowler.com/bliki/CircuitBreaker.html)). Michael Nygard popularised the circuit breaker in his book *Release It!* to stop that cascade.

Picture a product page that calls a recommendations service. If recommendations slows from 30 milliseconds to 30 seconds, every server thread on the product page ends up waiting on it. The page stops responding, and so does anything else on the same servers. The dependency failing isn't the problem; dependencies fail. The problem is every caller waiting on it, using up its own threads and connections, until the failure spreads.

A circuit breaker is a design pattern that detects failures and stops them recurring, whether the cause is maintenance, a temporary outage or an unexpected problem. You wrap a call to a dependency in a circuit breaker object, which watches for failures. Once failures reach a threshold, the breaker trips, and further calls return an error straight away, without the call being made at all.

## How it works

The breaker wraps calls to a dependency and tracks how they go. It has three states:

![State diagram of a circuit breaker: in Closed, calls pass through and failures are counted; when failures cross the threshold it moves to Open, where calls fail immediately without reaching the dependency; after a cool-down it moves to Half-open, letting a few trial calls through; if they succeed it returns to Closed, and if any fails it goes back to Open](/diagrams/prep/circuit-breakers/breaker-states.svg)

- **Closed:** normal. Calls go through; failures and timeouts are counted over a recent window.
- **Open:** too many failures (for example, more than 50% of at least 20 calls in the last 10 seconds). Calls **fail immediately** without touching the dependency, for a cool-down period, say 30 seconds.
- **Half-open:** after the cool-down, let a few trial calls through. If they succeed, close the breaker; if not, open it again.

Failing fast frees the caller's threads, and stopping traffic gives the struggling dependency room to recover instead of being buried under retries.

## What to return while it's open

Decide this per dependency, because it's a product decision:

- **A fallback:** show bestsellers instead of personalised recommendations, a cached price, a default setting.
- **A degraded response:** hide the box, mark the field "unavailable".
- **A clear error** when there's no safe fallback, such as a payment authorisation; fail fast with "try again" rather than hanging.

## Tuning

| Setting | Too low | Too high |
|---|---|---|
| Failure threshold | Opens on normal blips | Stays closed while callers drown |
| Minimum calls in the window | Opens on 2 failures out of 3 calls at night | Slow to react at low traffic |
| Cool-down | Hammers a dependency that's still down | Stays open long after recovery |
| Trial calls in half-open | Recovery decided on too little evidence | A big surge on a fragile service |

Count **timeouts as failures**, and count slow calls too if latency is the real problem. Keep one breaker per dependency (and per endpoint if they fail independently), not one global breaker.

## Working with timeouts, retries and bulkheads

- **Timeouts** come first: no call should wait without limit. The breaker can't open on calls that never finish.
- **Retries** must stop when the breaker is open, and use backoff with jitter otherwise; see the [retry strategies deep dive](/learn/distributed-systems/retry-strategies).
- **Bulkheads** give each dependency its own limited pool of threads or connections, so even before the breaker opens, one slow dependency can use only its share; see the [bulkhead deep dive](/learn/distributed-systems/bulkhead-pattern).

In the product-page example, a 300 ms timeout, a bulkhead of 20 concurrent calls, or a breaker that served bestsellers while open would each have kept the rest of the page up.

## Where it runs

In application libraries: Resilience4j for Java, Polly for .NET, `sony/gobreaker` for Go, `opossum` for Node.js. (Netflix's Hystrix, once the best known, "is no longer in active development", per its [README](https://github.com/Netflix/Hystrix).) Or in the infrastructure: service meshes and proxies like Envoy and Istio provide outlier detection and circuit breaking without code changes. Alert when a breaker opens, since it means something is wrong. The [circuit breaker deep dive](/learn/distributed-systems/circuit-breakers) has a runnable implementation.

## Questions interviewers ask

1. **What problem does a circuit breaker solve?** It stops callers from exhausting their own resources waiting on a failing dependency, and gives the dependency room to recover.
2. **Explain the three states.** Closed passes calls and counts failures, open fails immediately, half-open lets a few trial calls decide whether to close.
3. **What should the caller do while the breaker is open?** Return a fallback, a degraded response, or a fast, clear error.
4. **Why have a minimum number of calls before opening?** So a couple of failures at low traffic don't open the breaker.
5. **How do circuit breakers and retries interact?** Retries should back off with jitter and stop entirely while the breaker is open.

## Sources

- Martin Fowler, [CircuitBreaker](https://martinfowler.com/bliki/CircuitBreaker.html), 2014
- Netflix, [Hystrix](https://github.com/Netflix/Hystrix)
