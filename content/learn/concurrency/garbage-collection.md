---
title: Garbage collection
summary: >-
  How a tracing garbage collector finds and frees memory, generations,
  concurrent collectors in Go, Java and .NET, what GC pauses and CPU really
  cost, and how to tune the few knobs that matter.
status: published
updated: '2026-12-11'
level: intermediate
---

# Garbage collection

A Go service's p99 latency is fine most of the time, but CPU sits at 60% when the traffic suggests 20%. A profile shows a third of all CPU time in the garbage collector. The service allocates a fresh 64 KB buffer for every request, millions per minute, and throws each one away a moment later.

Garbage collection makes memory safe and easy, but it isn't free. Its cost grows with how fast you allocate and how much live data you keep. Once you know how a collector works, the fixes are usually small: allocate less in hot paths, and give the collector the right memory target.

## Mark and sweep

![Flowchart: from the roots, stacks, globals and registers, the collector reaches object A, which is kept, and object B through A, also kept; object C, which nothing points to, is freed, and object D, pointed to only by C, is freed too](/diagrams/con-gc/mark.svg)

A **tracing collector** starts from the **roots**, the pointers on goroutine and thread stacks, in globals and in registers, and follows every pointer, **marking** each object it reaches. Anything not marked is garbage and is **swept**: its memory is reused. Cycles are no problem: two objects that only point to each other are unreachable from the roots, so both are freed.

**Reference counting** is the main alternative: each object counts the references to it and is freed when the count hits zero. Swift, Python (with a backup collector for cycles) and Rust's `Rc` and `Arc` use it. It frees memory immediately and predictably, but every pointer copy updates a counter, and cycles need extra handling.

## Concurrent collectors

Early collectors **stopped the world**: every thread paused during marking. Modern ones mark **concurrently**, while your code keeps running, using a **write barrier** to keep track of pointers changed during the cycle. Only short phases still pause all threads:

- **Go**: a concurrent, non-moving mark-and-sweep collector with pauses well under a millisecond. Go 1.25 added an experimental new design, **Green Tea**, that scans memory in larger, cache-friendly chunks and cuts GC CPU, and Go 1.26 turned it on by default.
- **Java**: G1 (the default) balances throughput and pauses. **Generational ZGC** keeps pauses under a millisecond even on terabyte heaps. Parallel GC maximises throughput for batch jobs.
- **.NET**: generational, with workstation and server modes, and concurrent background collection.
- **JavaScript (V8)**: generational, with a fast "scavenger" for young objects and a concurrent mark-compact collector for old ones.

Concurrent doesn't mean free. The collector still uses CPU on other cores, and when allocation outruns it, Go makes your goroutines help with marking (**mark assist**), which shows up as latency.

## Generations

![Flowchart: a new object goes into the young generation, which is collected often and cheaply; if it survives a few collections it moves to the old generation, which is collected rarely; most objects die young and are freed, such as request buffers and temporary strings](/diagrams/con-gc/gen.svg)

Most objects die young: request buffers, temporary strings, intermediate results. **Generational** collectors exploit that by collecting a small young area often and the large old area rarely. Java, .NET and V8 are generational. Go historically wasn't, and relies instead on **escape analysis** to keep many short-lived values on the stack, where they cost the collector nothing.

## Tuning

Start by allocating less, then use the knobs:

- **Find the allocations.** Go: `go test -bench . -benchmem` and the heap profile in `pprof`. Java: JFR's allocation profiling. Reuse buffers in hot paths (`sync.Pool` in Go), avoid needless conversions between `[]byte` and `string`, and preallocate slices and maps when you know the size.
- **Go**: `GOGC` (default 100) sets how much the heap may grow between collections. Higher means fewer collections and more memory. `GOMEMLIMIT` (Go 1.19+) sets a soft memory ceiling, so in a container with a 1 GiB limit, set it to around 900 MiB. The GC then works harder as you approach the limit instead of getting OOM-killed.
- **Java**: choose the collector, set the heap as a percentage of the container (`-XX:MaxRAMPercentage`), and leave most other flags at their defaults. Modern collectors tune themselves.
- **Watch GC metrics**: time spent in GC, pause times and heap after GC. A heap that keeps growing after each collection is a leak. A big heap that drops after each collection is just garbage.

## Questions interviewers ask

- **How does mark and sweep work?** Mark everything reachable from the roots, then free everything else.
- **Tracing GC versus reference counting?** Tracing finds live objects from roots and handles cycles. Reference counting frees on the last reference but costs a counter update per copy and needs help with cycles.
- **What is a generational collector?** One that collects young objects often and old ones rarely, because most objects die young.
- **What is a write barrier?** Code the runtime runs on pointer writes during concurrent marking, so the collector doesn't miss changed pointers.
- **What do GOGC and GOMEMLIMIT do?** GOGC sets heap growth between collections. GOMEMLIMIT sets a soft overall memory target.
- **How do you reduce GC pressure?** Allocate less in hot paths: reuse buffers, preallocate, and keep values on the stack.
