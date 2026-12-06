---
title: "Performance Tuning: Making Distributed Systems Fast"
description: "A method for finding and fixing slowness across services: percentiles and tail latency, latency versus throughput, tracing then profiling, pools and queues, garbage collection, load testing, and the fixes that usually matter."
topic: "distributed-systems"
category: "system-design"
difficulty: "expert"
tags: ["performance", "latency", "optimization", "throughput", "profiling", "benchmarking"]
date: "2024-03-12"
author: "DevSwiftTools"
readtime: "15 min"
---

# Performance Tuning: Making Distributed Systems Fast

## Guessing is the slow part

The checkout API got slower, from a p99 of 300 ms last quarter to 1.2 seconds now. One engineer is sure it's the JSON library, another blames the new cache, a third wants bigger instances. Two weeks of fixes later, nothing has changed, because nobody measured where the time was actually going.

Performance work in distributed systems is mostly finding the right place to look. A request crosses several services, pools, queues and databases, and the slow part is rarely the code people suspect. The method:

1. **Define the target** in percentiles: "p99 under 400 ms at 2,000 requests a second".
2. **Find where the time goes** with tracing, then profile only that spot.
3. **Change one thing**, load test, and compare against the baseline.
4. **Keep it fixed** with regression checks.

## Measure percentiles, not averages

An average of 80 ms can hide a p99 of 2 seconds. Users feel the tail, and in distributed systems the tail compounds. If a page calls 10 services and each has a 1% chance of being slow, about 10% of page loads hit at least one slow call. Track p50, p95, p99 and p99.9, and use histograms, not averaged averages.

Two laws help reason about capacity:

- **Little's law**: requests in flight = throughput × latency. At 2,000 requests a second and 100 ms each, about 200 are in flight at any moment. That's the minimum worker, connection and thread capacity you need.
- **Latency rises sharply near saturation.** A resource at 50% utilisation queues little. At 90% the queue, and with it latency, grows several-fold. Run steady-state load well below saturation.

That's the tension between latency and throughput: batching, larger queues and higher utilisation raise throughput and slow individual requests. Decide which matters for each path.

## Find where the time goes

![Flowchart: when p99 is too slow, open a trace of a slow request and see where the time is: our code calls for a CPU or allocation profile, the database for the slow query log and EXPLAIN ANALYZE, another service for repeating the analysis there, a pool or lock for saturation metrics, and gaps between spans for GC pauses, CPU throttling or network retransmits; then fix one thing and load test](/diagrams/performance/investigate.svg)

**Start with a trace** of a slow request, not a fast one. Most tracing tools let you filter by duration. The trace shows which hop and which span hold the time. See [distributed tracing](/blogs/distributed-systems/operations/29-distributed-tracing).

**Then profile that service** under realistic load:

| Language | CPU and allocation profiling |
|---|---|
| Go | `net/http/pprof`, then `go tool pprof` and flame graphs; continuous profiling with Pyroscope or Parca |
| Java | async-profiler, Java Flight Recorder with JDK Mission Control |
| Python | py-spy (attaches to a running process), cProfile, Scalene |
| JavaScript (Node.js) | `--cpu-prof`, Clinic.js, Chrome DevTools |

Profile in production or a production-like environment. Laptops have different CPUs, data sizes and contention.

**Check saturation** for every resource the request touches: CPU (including container throttling), memory and GC, connection pools, thread pools, locks, disk I/O and network. The USE method (utilisation, saturation, errors) for each resource, and the RED method (rate, errors, duration) for each service, give a checklist.

## Where time usually hides

**Database queries.** Missing indexes, N+1 query patterns (one query per item in a loop), fetching columns or rows you don't use, and long transactions holding locks. Use the slow query log and `EXPLAIN ANALYZE` before anything else.

**Waiting for a pool.** A request that waits 400 ms for a database connection shows up as slow, while the database sits idle. Measure **pool wait time**, not just pool size. Size pools from Little's law and the database's real capacity. Bigger isn't better: a database with 8 cores often does best with a few dozen active connections, not hundreds.

**Chatty calls.** Ten sequential calls at 20 ms each cost 200 ms. Run independent calls in parallel, batch them (one call for 50 IDs, not 50 calls), or fetch the data once and cache it.

**Serialization.** Large JSON payloads cost CPU on both ends. Trim fields, paginate, compress, or use a binary format between services (see [serialization](/blogs/distributed-systems/foundations/03-serialization-data-exchange)).

**Garbage collection.** Pauses appear as gaps in traces and as p99 spikes. Reduce allocations in hot paths first (reuse buffers, avoid boxing, stream instead of loading everything), then tune the collector (G1 or ZGC in Java, `GOGC` and `GOMEMLIMIT` in Go).

**Containers.** CPU limits that are too tight cause throttling: the process is paused for the rest of each scheduling period, which looks like random latency. Check the throttling metrics.

**Connection setup.** New TCP and TLS connections on every call add round trips. Reuse connections with keep-alive and pools (see [network fundamentals](/blogs/distributed-systems/foundations/02-network-fundamentals)).

## Cutting the tail

- **Timeouts and deadlines** that match the budget, so slow calls are abandoned rather than holding resources.
- **Hedged requests**: after the p95 latency passes with no answer, send a second request to another replica and use whichever answers first. Use this only for idempotent reads, and cap the extra load.
- **Isolate slow work**: separate pools for slow endpoints or tenants, so they can't take capacity from fast ones (see [bulkheads](/blogs/distributed-systems/resilience/25-bulkhead-pattern)).
- **Cache** hot, slow reads, with stampede protection.
- **Do less while the user waits.** Move work that isn't needed for the response onto a queue.

## Load testing

Benchmarks of single functions rarely predict system behaviour. Load test the system with realistic traffic:

```javascript
// k6: ramp to 2,000 requests per second and fail the run if p99 goes over 400 ms
import http from "k6/http";
import { check } from "k6";

export const options = {
  scenarios: {
    checkout: {
      executor: "ramping-arrival-rate",
      startRate: 100, timeUnit: "1s",
      preAllocatedVUs: 500, maxVUs: 2000,
      stages: [{ target: 2000, duration: "10m" }, { target: 2000, duration: "20m" }],
    },
  },
  thresholds: { http_req_duration: ["p(99)<400"], http_req_failed: ["rate<0.01"] },
};

export default function () {
  const res = http.post("https://staging.example.com/checkout", JSON.stringify({ cartId: "c-123" }),
    { headers: { "Content-Type": "application/json" } });
  check(res, { "status is 200": (r) => r.status === 200 });
}
```

- **Generate load at a fixed arrival rate**, not with a fixed number of looping users. Closed loops slow down when the system slows down and hide the problem (coordinated omission).
- **Use production-like data volumes.** Queries that are fast on 1,000 rows may not be on 100 million.
- **Stub external dependencies** with realistic latency, or use their sandboxes, rather than hammering partners.
- **Run long enough** to see GC, cache expiry and connection churn, and find the saturation point: the load where latency starts climbing.
- **Run it in CI** on important paths, and fail the build on a significant regression.

## Key takeaways

- Set targets in percentiles, and measure p99 and beyond.
- Little's law sizes your concurrency. Latency explodes near saturation.
- Trace slow requests to find the slow hop, then profile only that.
- Usual suspects: queries, pool waits, chatty calls, serialization, GC, CPU throttling, connection setup.
- Cut tails with deadlines, hedging for idempotent reads, isolation and caching.
- Load test at fixed arrival rates with realistic data, and guard against regressions in CI.

## Questions to think about

1. **p99 creeps up a little every week. How would you catch it?** Track percentiles per endpoint over time, and alert on a trend against a baseline or SLO burn rate rather than on fixed thresholds.
2. **Raising the database pool from 50 to 500 made things slower. Why?** The database thrashes with too many concurrent queries. Reduce it, and queue in the application instead.
3. **A trace shows 300 ms of gaps between spans with no work recorded. What could that be?** GC pauses, CPU throttling, waiting for a thread or connection that isn't instrumented, or network retransmits.
4. **Hedging cut p99 in half. What could go wrong?** Extra load at the worst time, and duplicated writes if the request isn't idempotent. Cap hedges and use them only for reads.
5. **Your load test says 5,000 requests a second is fine, but production struggles at 3,000. Why might they differ?** Different data sizes, cold caches, closed-loop test clients, missing third-party latency, or different instance types and limits.
