---
title: Atomics and memory models
summary: >-
  Why one thread can see another's writes in the wrong order, what a memory
  model promises, happens-before, acquire and release, and when atomics are
  the right tool instead of a lock.
status: published
updated: '2026-12-11'
level: advanced
---

# Atomics and memory models

A config reloader builds a new config, then sets a boolean `ready = true`. Worker threads spin until `ready` is true, then read the config. It works for months. Then, on a new ARM server, a worker occasionally reads a config that's half empty.

The code assumed that because `config` was written before `ready` in the source, every other thread would see them in that order. Neither the compiler nor the CPU promises that. x86 processors happen to reorder very little, so the bug stayed hidden. ARM processors reorder more, and the bug appeared. What a thread is guaranteed to see is defined by the language's **memory model**, and plain variables promise almost nothing.

## Why the flag can arrive first

![Sequence diagram: the writer stores data = 42 and then ready = true, but ready may become visible first; the reader sees ready == true and reads data, which could still be 0. The compiler or CPU may reorder independent writes; publishing with an atomic store and loading with an atomic load forbids it](/diagrams/con-atomic/reorder.svg)

To run fast, compilers reorder and cache values in registers, and CPUs buffer writes and run instructions out of order. Inside one thread you never notice, because everything is arranged to look sequential to that thread. Another thread, watching memory, can see writes in a different order, or not at all: a loop `for !ready {}` on a plain variable may be compiled into an infinite loop that never re-reads memory.

## Happens-before

![Flowchart: a plain write data = 42 is followed by an atomic release store ready.Store(true), which synchronises with the reader's atomic acquire load ready.Load() == true; after that, reading data is guaranteed to see 42](/diagrams/con-atomic/hb.svg)

Memory models (Go's, Java's, and the C++ model that Rust and others share) are built on **happens-before**: if A happens-before B, then B sees A's effects. Within one goroutine, each statement happens-before the next. Between goroutines you only get happens-before through **synchronisation**:

- unlocking a mutex happens-before the next lock of it
- a send on a channel happens-before the matching receive completes
- an atomic store happens-before an atomic load that sees its value

So the fix for the config bug is to publish through an atomic (or a mutex, or a channel):

```go
var cfg atomic.Pointer[Config]

func reload() { c := build(); cfg.Store(c) }   // publish a fully built config
func use()    { c := cfg.Load(); _ = c.Port }   // always sees a complete one
```

In C++ and Rust you choose the ordering explicitly: a **release** store paired with an **acquire** load gives exactly this guarantee. `SeqCst` (sequentially consistent) is the strongest and simplest. Use it unless profiling says otherwise. Go's atomics and Java's `volatile` and `VarHandle` defaults are sequentially consistent.

## When to use atomics

Atomics make single operations on single values indivisible: load, store, add, swap, and **compare-and-swap** (CAS: "set to B only if it's still A").

Good uses:

- counters and statistics: `atomic.Int64.Add`
- publishing an immutable snapshot, as above: readers never block
- flags such as "shutting down"
- the building blocks of lock-free data structures, inside well-tested libraries

Poor uses: anything involving more than one value. Two atomics updated one after the other aren't atomic together. If an invariant covers several fields, use a mutex. Lock-free algorithms are hard to get right (look up the **ABA problem**), so prefer a library's concurrent queue or map to writing your own.

Atomics also aren't free: under heavy contention, many cores hammering one atomic counter all fight over one cache line. Sharded counters (one per core, summed when read) scale much better. Java's `LongAdder` does exactly that.

## Questions interviewers ask

- **What is a memory model?** The rules for what values one thread may see from another's writes.
- **Why can threads see writes out of order?** Compilers and CPUs reorder and cache memory operations for speed. Only synchronisation constrains that.
- **What is happens-before?** An ordering guarantee: if A happens-before B, B sees A's effects. Locks, channels and atomics create it between threads.
- **What do acquire and release mean?** A release store publishes all earlier writes. An acquire load that sees it is guaranteed to see them too.
- **What is compare-and-swap?** An atomic "set to new if still equal to old", the basis of lock-free algorithms.
- **Atomic or mutex?** An atomic for one independent value. A mutex when an invariant covers several values.
