---
title: Performance in Node services
summary: >-
  Finding and fixing what makes a Node service slow: measuring latency
  percentiles and event-loop delay, CPU profiles and flame graphs, the
  usual culprits (oversized payloads, blocking work, N+1 queries,
  missing caches), load testing with autocannon or k6, and memory.
status: published
updated: '2026-12-06'
level: advanced
---

# Performance in Node services

An admin endpoint returns every user, 50,000 rows, so the front end can filter them. On Node 26, just turning that array into JSON took **36 ms** of main-thread time and produced **16.7 MB**, before compression and sending. While one admin loads the page, every other request on that process waits behind it; ten admins refreshing at once stall the service for a third of a second at a time.

The page shows 50 rows. Returning one page of 50 rows with three fields took **0.04 ms** to serialise. The fastest code is the work you don't do: paginate, select only the fields needed, and filter in the database.

Most Node performance problems look like this. Not slow JavaScript, but too much work on the one thread, or waiting on things that could have been avoided.

## Measure first

![Flowchart: measure the slow path under realistic load, profile it to find the hottest function, fix only that, and measure again to confirm the gain before looking for the next one](/diagrams/nodejs/performance-optimization.svg)

- **Latency percentiles**, not averages: p50 tells you the typical request, p99 the worst 1% (which, with many calls per page, most users eventually hit).
- **Throughput** (requests per second) at a target latency.
- **Event-loop delay and utilisation**: the clearest sign the main thread is overloaded ([event loop](/learn/nodejs/event-loop-internals)).
- **Where time goes per request**: database, external calls, CPU. Distributed tracing shows this ([logging and monitoring](/learn/nodejs/logging-monitoring)).

## Profiling

| Tool | Shows |
|---|---|
| `node --cpu-prof app.js` | A `.cpuprofile` to open in Chrome DevTools: which functions use CPU |
| `node --inspect` + DevTools Performance panel | Live profiling and flame graphs |
| `0x`, Clinic.js flame | Flame graphs from a load test |
| `--heap-prof`, heap snapshots | Where memory is allocated and retained |

Profile **under load**, with realistic data. A flame graph's widest bars are where time goes; look for your own functions, and for surprises like `JSON.stringify`, regexes or sorting.

## Load testing

```bash
npx autocannon -c 100 -d 30 http://localhost:3000/orders
```

`autocannon` is quick for a single endpoint; **k6** scripts realistic multi-step scenarios. Test against production-like data volumes and a production-like database, increase load until latency degrades, and note where: that's your capacity per instance.

## The usual culprits

| Culprit | Fix |
|---|---|
| Oversized responses | Paginate, select fields, compress (ideally at the proxy) |
| CPU work on the main thread (big JSON, image work, crypto with `*Sync`) | Async APIs, worker threads, or another service ([workers](/learn/nodejs/child-processes-workers)) |
| N+1 queries, missing indexes | Joins, batching, `EXPLAIN` ([PostgreSQL](/learn/nodejs/postgresql-integration)) |
| Sequential awaits on independent calls | `Promise.all` |
| Repeated expensive reads | Caching, with stampede protection ([Redis](/learn/nodejs/redis-caching)) |
| Outgoing calls without connection reuse or timeouts | Keep-alive (default in modern Node) and deadlines |
| Synchronous logging to files | An async logger such as pino ([logging](/learn/nodejs/logging-monitoring)) |
| Saturated thread pool (fs, DNS, crypto) | `UV_THREADPOOL_SIZE`, less concurrent fs work |

## Framework and runtime choices

- **Fastify** has much lower per-request overhead than Express, mostly through schema-based serialisation; it matters for high-throughput APIs, not for handlers that wait 50 ms on a database.
- **Keep Node current**: each major release brings V8 and runtime speedups.
- **Use all cores**: one Node process uses one core for JavaScript ([clustering](/learn/nodejs/clustering-load-balancing)).

## Memory

High memory use slows a service through garbage collection long before it crashes it. Watch heap used after GC over time: a steady climb is a leak ([JavaScript memory](/learn/javascript/memory-management)). Stream large data instead of buffering it ([streams](/learn/nodejs/streams-and-buffers)). In containers, Node sizes its heap from the container's memory limit; leave headroom for buffers and native memory outside the heap.

## Questions interviewers ask

- **Why track p99 rather than average latency?** Averages hide the slow tail that many users actually experience.
- **How do you find what's slow in a Node service?** Measure, then profile under load with `--cpu-prof` or flame graphs.
- **Why can one large JSON response slow down other requests?** Serialisation runs on the single main thread and blocks everyone else.
- **How do you load-test a Node API?** `autocannon` for single endpoints, k6 for scenarios, against production-like data.
- **When do worker threads help performance?** For CPU-bound work on the main thread; not for I/O waits.
- **Express or Fastify for performance?** Fastify has lower overhead, which matters when handlers themselves are fast.
