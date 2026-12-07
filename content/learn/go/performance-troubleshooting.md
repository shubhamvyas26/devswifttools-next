---
title: Troubleshooting performance
summary: >-
  A symptom-first guide for when a Go service misbehaves in production:
  high CPU, growing memory, GC pressure, leaks, deadlocks, contention, slow
  queries, exhausted connections and threads, and tail latency, with the
  tool that finds each one.
status: published
updated: '2026-12-06'
level: advanced
---

# Troubleshooting performance

The dashboard says average latency is 40 ms, comfortably inside the target. Customers say checkout is slow. Both are right. The median request takes 40 ms; one in a hundred takes 2 seconds, and a checkout makes 30 requests, so a quarter of all checkouts hit at least one slow one.

Averages hide exactly the problems users feel. Troubleshooting starts with the right symptom, measured the right way, and then goes to the one tool that can explain it. This lesson is a field guide: symptom, likely causes, and where to look.

## First, measure the right thing

- **Percentiles, not averages.** Track p50, p95, p99 and the maximum. A healthy p50 with a bad p99 is a different problem from a slow p50.
- **Per stage.** Time spent waiting for a DB connection, in the query, in serialisation, in the handler. A total tells you something is slow; stages tell you what.
- **Saturation as well as utilisation.** A pool at 100% use with nobody waiting is fine; the same pool with a queue of waiters is the bottleneck. This is the USE method: for every resource, check utilisation, saturation and errors.

## Symptoms and where to look

| Symptom | Likely causes | Investigate with |
|---|---|---|
| **High CPU** | A hot loop, too much allocation (so GC), JSON, regexps, a spinning retry loop | CPU profile. If `mallocgc` and GC workers are large, treat it as an allocation problem. |
| **Memory keeps growing** | Leaked goroutines, caches without eviction, maps that never shrink, sub-slices pinning big buffers, oversized pooled objects | Heap `inuse_space`, diffing two snapshots taken minutes apart; goroutine count. |
| **Memory high but stable** | Simply `GOGC` headroom: the heap may be twice the live data | Compare live heap with RSS; set `GOMEMLIMIT` in containers. |
| **GC pressure** | High allocation rate, a large pointer-rich heap, a memory limit too close to the live heap | `GODEBUG=gctrace=1`, GC CPU metrics, heap `alloc_space`. |
| **Goroutine count only rises** | Blocked sends or receives, missing `cancel`, missing timeouts | Goroutine profile grouped by stack; the `goroutineleak` profile (Go 1.27). |
| **Requests hang forever** | Deadlock: inconsistent lock order, a lock held across a channel operation, a forgotten `Unlock` | Dump every goroutine (`SIGQUIT`, or `/debug/pprof/goroutine?debug=2`) and look for waits lasting minutes. |
| **Throughput flat as cores are added** | One global lock, a single channel, I/O under a lock | Mutex and block profiles; `RunParallel` benchmarks with `-cpu=1,2,4,8`. |
| **Slow database calls** | Missing index, N+1 queries, big result sets, lock waits, pool starvation | Slow-query log, `EXPLAIN ANALYZE`, `db.Stats()` wait counts, query spans in traces. |
| **Slow outbound calls** | No connection reuse, DNS, TLS handshakes, cross-region round trips | `net/http/httptrace` timings per phase, distributed traces. |
| **`too many open files`, pool timeouts** | Unclosed `rows` or response bodies, `MaxIdleConnsPerHost` of 2, file-descriptor limit, ephemeral ports | Pool wait metrics, `ss -s`, `ulimit -n`. |
| **Thread count climbing** | Many goroutines in blocking syscalls or cgo, each holding a thread. The runtime aborts at 10,000 threads. | `threadcreate` profile, `/sched/threads` metric. Bound concurrency around blocking file I/O and cgo. |
| **Runnable but not running** | More runnable goroutines than Ps; container CPU throttling | Execution trace, `/sched/latencies:seconds`, the cgroup's `cpu.stat` throttling counters. |
| **Heap in use far above live data** | Fragmentation: a few long-lived objects pinning mostly empty spans | `HeapInuse` much larger than `HeapAlloc`. |

![Flowchart: high CPU points to a CPU profile, treating large mallocgc and GC worker time as an allocation problem; memory that keeps growing points to diffing two heap snapshots and watching the goroutine count; memory that is high but stable is usually GOGC headroom, checked by comparing the live heap with RSS and setting GOMEMLIMIT](/diagrams/go/performance-troubleshooting.svg)

## Tail latency

When p99 is far above p50, the usual suspects are:

- **GC mark assists** landing on unlucky requests. Allocate less, or give the GC more room with `GOMEMLIMIT` and `GOGC`.
- **Lock convoys**: one slow holder makes everyone queue.
- **Queueing**: a pool or worker set running near capacity, so small bursts create long waits.
- **CPU throttling** in containers. Fixed for `GOMAXPROCS` by Go 1.25's container awareness; still possible if the limit is simply too low.
- **A slow dependency**, or retries that double the work during an incident.

The slow requests are rare, so you need to catch one in the act: traces of the slowest requests, or the [flight recorder](/learn/go/profiling-optimization), triggered when a request goes over budget. Mitigations that help directly: tight timeouts so a slow call fails fast, and hedged requests (send a second copy after the p95 time and use whichever answers first) for idempotent reads.

## Throughput bottlenecks

A system runs at the speed of its slowest stage: a single-threaded section, one lock, a pool that's too small, a downstream rate limit. Load-test while watching every stage's queue and wait time; the stage whose queue grows first is the bottleneck. Making anything else faster won't help.

## Finding a leak from a live dump

A goroutine dump groups goroutines stuck at the same place. A large group that never shrinks is the leak, and its stack points at the line:

```bash
curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -20
```

```text
goroutine profile: total 18342
18310 @ 0x43c8f6 0x40a0ac 0x409b78 0x6a1c3d 0x471b21
#	0x6a1c3c	main.fetch.func1+0x3c	/app/fetch.go:14
```

18,310 goroutines parked at `fetch.go:14`: an unbuffered send nobody receives after a timeout. The [goroutine leaks lesson](/learn/go/goroutine-leaks) covers the fix and how to catch it in tests.

## A habit that saves incidents

Most of these investigations are much easier if the data already exists when you need it. Export runtime metrics (goroutines, heap, GC CPU, scheduler latency), pool statistics and per-stage latency percentiles from day one; keep `net/http/pprof` on an internal port; and run continuous profiling if you can. The [observability lesson](/learn/go/observability) covers the setup.

## Questions interviewers ask

- **Why look at percentiles instead of averages?** Averages hide the slow minority that users actually notice, especially when one page makes many requests.
- **A service's memory keeps growing. How do you investigate?** Check the goroutine count, then diff two heap profiles taken some minutes apart to see what grows.
- **CPU is high and the profile shows `mallocgc` on top. What next?** It's an allocation problem: use the `alloc_space` profile to find what allocates.
- **How do you find a deadlock in a running process?** Dump all goroutine stacks and look for goroutines waiting on locks or channels for a long time.
- **What causes "runnable but not running" delays?** Too few processors for the runnable goroutines, or container CPU throttling.
- **What are common causes of tail latency?** GC assists, lock convoys, queueing near capacity, throttling and slow dependencies.
- **What is the USE method?** For each resource, check utilisation, saturation and errors.
