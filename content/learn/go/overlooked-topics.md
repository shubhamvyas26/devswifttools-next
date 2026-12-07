---
title: Forty topics most Go developers overlook
summary: >-
  A revision sheet of the deeper Go topics that separate using Go from
  understanding it: the memory model, scheduler and GC details, maps,
  interfaces, compiler optimisations, the ABI, the netpoller, cgo, and the
  race detector, fuzzer and tracer. One line each, with links to the full
  lessons.
status: published
updated: '2026-12-06'
level: advanced
---

# Forty topics most Go developers overlook

This program prints `finished true` every time it runs:

```go
var done bool

func main() {
	go func() {
		time.Sleep(10 * time.Millisecond)
		done = true
	}()
	for !done {
	}
	fmt.Println("finished true")
}
```

`go run -race` says otherwise:

```text
WARNING: DATA RACE
...
Found 1 data race(s)
```

The Go memory model gives no guarantee that the loop *ever* sees `done = true`, because nothing synchronises the write with the read. It works today because of how this compiler and this CPU happen to behave. A future compiler is entitled to read `done` once and loop forever. "It works" and "it's correct" are different claims, and the difference lives in topics like this one.

This page is a revision sheet: forty topics, one line each, with a link to the lesson that explains it properly. Use it before an interview, or to find the gaps in what you know.

## Concurrency and the memory model

| # | Topic | In one line |
|---|---|---|
| 1 | **Happens-before** | A goroutine sees another's write only if a sync event orders them: channel op, mutex, `Once`, `WaitGroup`, atomic, or goroutine start. See [goroutine communication](/learn/go/goroutine-communication). |
| 2 | **Atomic ordering** | All `sync/atomic` operations are sequentially consistent; there are no relaxed variants. |
| 3 | **Mutex starvation mode** | After a waiter waits over 1 ms, the mutex hands ownership directly to waiters in FIFO order until the queue drains. See [sync](/learn/go/sync-package). |
| 4 | **RWMutex writer preference** | A waiting writer blocks new readers, so a stream of readers can't starve it, and a recursive `RLock` can deadlock. |
| 5 | **Preemption** | Since Go 1.14, tight loops are preempted asynchronously by a signal, not only at function calls. See [scheduler](/learn/go/go-scheduler). |
| 6 | **Work stealing** | An idle P takes half of a random victim's run queue, after checking its own, the global queue and the netpoller. |
| 7 | **Scheduler latency** | Time from runnable to running; visible in `/sched/latencies:seconds` and execution traces. |
| 8 | **Channel internals** | With a receiver waiting, an unbuffered send copies the value straight into its stack. See [channel internals](/learn/go/channel-internals). |
| 9 | **sync.Pool and the GC** | Each GC moves pooled objects to a victim cache and drops the previous victims, so pools are emptied within two cycles. |
| 10 | **Timers** | A 4-ary heap per P, run by the scheduler; since Go 1.23, unreferenced timers are collected and timer channels are unbuffered. |

![Sequence diagram: goroutine A writes x = 1 and then sends on a channel; goroutine B receives from the channel and then reads x; the send happens before the receive completes, so B is guaranteed to see 1](/diagrams/go/overlooked-topics.svg)

## Memory and the garbage collector

| # | Topic | In one line |
|---|---|---|
| 11 | **Escape analysis** | A value goes to the heap if the compiler can't prove it doesn't outlive its function; `-gcflags=-m` shows why. See [memory management](/learn/go/memory-management). |
| 12 | **Allocation fast path** | Small objects come from the P's `mcache` without locks. See [allocator](/learn/go/allocator-internals). |
| 13 | **Write barriers** | During marking, pointer stores to the heap go through a barrier so the concurrent GC misses nothing. See [GC](/learn/go/garbage-collector). |
| 14 | **GC pacing** | A feedback controller starts each cycle early enough to finish before the heap reaches its goal. |
| 15 | **GOMEMLIMIT** | A soft limit on all runtime-managed memory; the GC runs more often as it nears it. |
| 16 | **Stack copying** | Growing a stack copies it and rewrites pointers into it, so stacks can move. See [stacks](/learn/go/stack-internals). |
| 17 | **Finalizers and weak pointers** | `SetFinalizer` is fragile; prefer `runtime.AddCleanup` and `weak.Pointer` (Go 1.24). |
| 18 | **Interface layout** | Two words: an itab (or type) pointer and a data pointer. See [interfaces in depth](/learn/go/interfaces-internals). |
| 19 | **Boxing** | Storing a non-pointer value in an interface usually allocates, except for small values and constants the runtime special-cases. |
| 20 | **False sharing** | Variables written by different cores on one cache line slow each other down. See [optimisation](/learn/go/optimization). |
| 21 | **Cache locality** | A cache miss costs around 100 ns; contiguous `[]T` beats pointer chasing. |

## Maps

| # | Topic | In one line |
|---|---|---|
| 22 | **Hash seeds** | Every map gets a random seed, which defeats hash-flooding attacks and randomises iteration order. See [maps in depth](/learn/go/maps-internals). |
| 23 | **Collisions** | Swiss Tables (Go 1.24) store 7 hash bits per slot in a control word and probe 8 slots at a time. |

## The compiler and linker

| # | Topic | In one line |
|---|---|---|
| 24 | **Devirtualisation** | If an interface always holds one concrete type, the call becomes direct and inlinable; PGO extends this to hot call sites. See [compiler](/learn/go/compiler-internals). |
| 25 | **Inlining** | Functions under a cost budget of 80 nodes are inlined; `-gcflags=-m` shows decisions. |
| 26 | **Bounds-check elimination** | The prove pass removes checks it can show are unnecessary; one early `_ = s[n]` can remove many. |
| 27 | **Defer** | Open-coded defers (Go 1.14) make most defers nearly free. |
| 28 | **Panic and recover** | `recover` works only when called directly by a deferred function. See [error handling](/learn/go/error-handling). |
| 29 | **ABI** | ABIInternal passes arguments in registers (Go 1.17+); ABI0, stack-based, remains for assembly. |
| 30 | **Assembly** | Go's Plan 9-style assembler, with pseudo-registers `FP`, `SP`, `SB`; used for crypto and runtime hot paths. |
| 31 | **Linker** | Dead-code elimination from `main`, then pclntab, DWARF and the executable format. |
| 32 | **PGO** | A production CPU profile in `default.pgo` guides inlining and devirtualisation: 2–14% for free. See [profiling](/learn/go/profiling-optimization). |

## The runtime and the OS

| # | Topic | In one line |
|---|---|---|
| 33 | **Netpoller** | One epoll or kqueue instance per process parks goroutines on sockets; blocking code, non-blocking I/O. See [networking internals](/learn/go/networking-internals). |
| 34 | **epoll** | Edge-triggered registration once per descriptor; the scheduler polls for ready goroutines. |
| 35 | **Syscalls** | A blocking syscall hands its P to another thread so other goroutines keep running. |
| 36 | **cgo** | A C call switches to the thread's system stack and costs far more than a Go call. See [build and deployment](/learn/go/build-and-deployment). |
| 37 | **Plugins** | `plugin.Open` loads Go code built with `-buildmode=plugin`; fragile, rarely the right tool. |

## Tools

| # | Topic | In one line |
|---|---|---|
| 38 | **Race detector** | `-race` uses ThreadSanitizer; finds races only on paths that run. See [advanced testing](/learn/go/advanced-testing). |
| 39 | **Fuzzing** | Coverage-guided: inputs reaching new code are kept, failures saved under `testdata/fuzz/`. |
| 40 | **Execution tracing** | Records scheduling, GC and syscall events; the Go 1.25 flight recorder keeps the last seconds in memory. |

## How to turn this into skill

1. **Build something real**: an HTTP service with a database, a message consumer, graceful shutdown, metrics and tracing.
2. **Profile it**: load-test it, read CPU and heap profiles and a trace, and remove the top three allocations.
3. **Break it on purpose**: add a data race and catch it with `-race`; leak a goroutine and find it with the leak profile; deadlock two mutexes and read the dump.
4. **Read the source**: `chan.go` first, then the scheduler ([runtime tour](/learn/go/runtime-tour)).
5. **Read the release notes** every February and August at go.dev/doc/devel/release. The runtime keeps changing: maps in 1.24, the GC in 1.26, generic methods and JSON in 1.27.

## Questions interviewers ask

- **When is one goroutine guaranteed to see another's write?** Only when a synchronisation event orders them; otherwise it's a data race.
- **Why might a program with a data race seem to work?** The current compiler and CPU happen to behave; the memory model promises nothing.
- **What is mutex starvation mode?** After a waiter has waited over 1 ms, ownership passes directly to waiters in order.
- **How are tight loops preempted?** Asynchronously, by signal, since Go 1.14.
- **Why is map iteration order random?** Each map has a random hash seed, and iteration starts at a random point.
- **What does `recover` need to work?** To be called directly by a deferred function in the panicking goroutine.
- **What happens to a P when its goroutine enters a blocking syscall?** It's handed to another thread so other goroutines keep running.
