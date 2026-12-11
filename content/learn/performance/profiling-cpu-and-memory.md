---
title: Profiling CPU and memory
summary: >-
  Finding where time and memory actually go: sampling profilers, reading
  flame graphs, CPU, allocation and off-CPU profiles, continuous profiling
  in production, and the tools for Go, Java, Python, Node and Linux.
status: published
updated: '2026-12-11'
level: intermediate
---

# Profiling CPU and memory

A team spends two weeks optimising their database queries because "the database is always the bottleneck". The API is no faster. A ten-minute CPU profile shows that 61% of request time goes into JSON encoding of a large response, mostly inside reflection. Switching to a generated encoder and trimming unused fields halves latency in an afternoon.

Intuition about performance is wrong surprisingly often. A **profiler** tells you where time and memory actually go, so you fix the part that matters. Profile first, then optimise.

## Sampling profilers and flame graphs

Most profilers **sample**: many times a second they record the current stack of each thread. Functions that appear in more samples used more time. Overhead is low, often a few percent, so it's safe to run on production.

![Flowchart: handleRequest appears in 100% of samples and is the bottom bar; it calls queryDB at 22% and json.Marshal at 61%, the widest box and the place to start; inside json.Marshal, reflect.Value.Field takes 38%](/diagrams/perf-profile/flame.svg)

A **flame graph** shows the samples as stacked boxes:

- The **width** of a box is the share of samples in that function *and everything it calls*. Width is what matters.
- **Vertical** stacking is the call chain: callers below, callees above.
- The x-axis is **not time**: boxes are sorted alphabetically to merge identical stacks.

Look for wide boxes, then for wide "plateaus" at the top: functions doing work themselves rather than calling others. Compare two profiles with a **differential** flame graph to see what changed between versions.

## Which profile answers which question?

![Flowchart: for a slow or expensive program, a CPU profile shows where CPU time is spent; an allocation or heap profile shows who allocates and what stays live; an off-CPU or block profile shows where the program waits on locks and I/O](/diagrams/perf-profile/kinds.svg)

- **CPU profile**: where computation goes. Useful when CPU is high.
- **Allocation profile**: which code allocates the most. High allocation rates cost garbage-collector time, as the concurrency lessons explained.
- **Heap (in-use) profile**: what is still live. Compare two snapshots minutes apart to find a **memory leak**: whatever grows is the suspect.
- **Off-CPU, block and mutex profiles**: where threads *wait*, on locks, I/O or channels. A slow request with low CPU is waiting, and a CPU profile won't show it. Use tracing or these profiles instead.

## Tools by language

- **Go**: `net/http/pprof` endpoints and `go tool pprof -http=:8080`. CPU, heap, allocs, block, mutex and goroutine profiles, plus `go tool trace` for scheduler detail. Profile-guided optimisation uses a production profile to compile faster binaries.
- **Java**: **async-profiler** and **JDK Flight Recorder**, both low overhead in production.
- **Python**: **py-spy** (attaches to a running process without code changes), Scalene for CPU and memory, `memray` for allocations.
- **Node.js**: `node --cpu-prof`, Chrome DevTools, and Clinic.js. Watch event-loop delay.
- **Native and whole-system**: Linux **perf**, and **eBPF** tools (bpftrace, Parca, Pyroscope's eBPF agent) that profile every process on a machine with no code changes.
- **Browser**: the Performance panel in DevTools, for long tasks that hurt INP.

## Continuous profiling

Production behaves differently from your laptop, and problems are often intermittent. **Continuous profiling** (Grafana Pyroscope, Parca, Datadog, Polar Signals) samples every service all the time at low overhead, so you can look at the CPU profile for "Tuesday 14:05 to 14:10" after an incident, and compare it with the day before. OpenTelemetry has added profiles as a fourth signal next to metrics, logs and traces, so profiles can link to the traces they belong to.

## Questions interviewers ask

- **How does a sampling profiler work?** It records stacks at regular intervals. Functions seen in more samples used more time.
- **How do you read a flame graph?** Width is time including callees, height is call depth, and the x-axis isn't time.
- **Why might a slow endpoint show low CPU in a profile?** It's waiting on I/O or locks. Use off-CPU profiles or tracing.
- **How do you find a memory leak?** Compare heap profiles taken over time and see which allocations keep growing.
- **What is continuous profiling?** Always-on, low-overhead profiling in production, queryable by time range.
