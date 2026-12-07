---
title: Circuit breakers
summary: >-
  How one slow dependency takes down its callers, how a circuit breaker
  fails fast instead (closed, open and half-open states), what to tune,
  what to return while it's open, and how it fits with timeouts, retries
  and bulkheads.
status: published
updated: '2026-12-07'
level: intermediate
---
## The recommendations box that took down checkout

An online shop's product page called a recommendations service to fill a "you may also like" box. One evening, the recommendations database slowed down and calls started taking 30 seconds instead of 30 milliseconds. The product page's server threads all ended up waiting on recommendations. The page stopped responding, then checkout, which ran on the same servers, stopped too. A decorative box had taken down the shop.

The problem isn't that the dependency failed; dependencies fail. It's that every caller kept waiting on it, using up its own threads and connections, until the failure spread. A **circuit breaker** stops that.

## How it works

The breaker wraps calls to a dependency and tracks how they go. It has three states:

![State diagram of a circuit breaker: in Closed, calls pass through and failures are counted; when failures cross the threshold it moves to Open, where calls fail immediately without reaching the dependency; after a cool-down it moves to Half-open, letting a few trial calls through; if they succeed it returns to Closed, and if any fails it goes back to Open](/diagrams/system-design/breaker-states.svg)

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

In the story, a 300 ms timeout, a bulkhead of 20 concurrent calls, and a breaker that served bestsellers while open would each have kept checkout up.

## Where it runs

In application libraries (Resilience4j for Java, Polly for .NET, `sony/gobreaker` for Go, `opossum` for Node.js) or in the infrastructure: service meshes and proxies like Envoy and Istio provide outlier detection and circuit breaking without code changes. Alert when a breaker opens, since it means something is wrong. The [circuit breaker deep dive](/learn/distributed-systems/circuit-breakers) has a runnable implementation.

## Questions interviewers ask

1. **What problem does a circuit breaker solve?** It stops callers from exhausting their own resources waiting on a failing dependency, and gives the dependency room to recover.
2. **Explain the three states.** Closed passes calls and counts failures, open fails immediately, half-open lets a few trial calls decide whether to close.
3. **What should the caller do while the breaker is open?** Return a fallback, a degraded response, or a fast, clear error.
4. **Why have a minimum number of calls before opening?** So a couple of failures at low traffic don't open the breaker.
5. **How do circuit breakers and retries interact?** Retries should back off with jitter and stop entirely while the breaker is open.
