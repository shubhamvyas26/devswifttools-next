---
title: The Go runtime
summary: >-
  What the runtime linked into every Go binary does: startup, the
  scheduler, allocator and garbage collector, panics and defer, timers, the
  network poller, and the packages that let you ask it what's going on.
status: published
updated: '2026-12-06'
level: advanced
---

# The Go runtime

Your HTTP server has a `recover` in `main`, so you assume one bad request can't crash it. Then a handler starts a background goroutine, that goroutine hits a nil map, and the whole process exits with status 2:

```text
panic: assignment to entry in nil map

goroutine 41 [running]:
main.refreshCache.func1()
	/app/cache.go:22 +0x2c
created by main.refreshCache in goroutine 7
```

A panic unwinds only the goroutine it happens in. `recover` in `main` can't catch a panic in another goroutine, and an unrecovered panic in *any* goroutine ends the program. That behaviour isn't part of your code or the language syntax; it's the runtime. Every Go binary carries one, and knowing what it does explains a lot of Go's behaviour.

## Not a virtual machine

The runtime is a library, written mostly in Go with a little assembly, linked into every executable. Your code is native machine code; there's no interpreter and no bytecode. The runtime runs alongside your code and provides what the language promises: goroutines, channels, garbage collection, maps, stack growth, panics. Its source is in `src/runtime`.

| Component | What it does | Covered in |
|---|---|---|
| Scheduler | Runs many goroutines on few OS threads (the G-M-P model). | [Scheduler](/learn/go/go-scheduler) |
| Memory allocator | Serves heap allocations from per-processor caches of fixed-size slots. | [Allocator](/learn/go/allocator-internals) |
| Garbage collector | Concurrent mark and sweep; frees unreachable heap objects. | [GC](/learn/go/garbage-collector) |
| Stacks | Grows, copies and shrinks goroutine stacks. | [Stacks](/learn/go/stack-internals) |
| Channels | A locked struct with a ring buffer and two queues of waiting goroutines. | [Channel internals](/learn/go/channel-internals) |
| Maps | Swiss tables since Go 1.24. | [Maps](/learn/go/maps-internals) |
| Network poller | Parks goroutines waiting on sockets, wakes them through epoll, kqueue or IOCP. | [Networking internals](/learn/go/networking-internals) |

## Startup

The operating system jumps to an assembly entry point, which sets up the first thread and stack, reads the arguments, and calls `schedinit` to initialise the allocator, the garbage collector and the processors. It then creates the main goroutine running `runtime.main`, which starts background workers, runs every package's `init` functions, and finally calls your `main.main`. When `main.main` returns, the program exits, whatever other goroutines are still doing.

## Panics

`panic` creates a record and walks the current goroutine's deferred calls, running each one. If a deferred function calls `recover`, the panic stops and execution resumes as if that deferred function's caller had returned normally. If nothing recovers, the runtime prints the panic value and the stack of every goroutine, and exits with status 2.

![Flowchart: panic walks the goroutine's deferred calls; if one of them calls recover, the panic stops and the function returns normally to its caller; if none does, the runtime prints the panic value and every goroutine's stack and exits with status 2](/diagrams/go/runtime-internals.svg)

So `recover` has to live in the goroutine that might panic. Servers put it at the top of each request handler (`net/http` does this for you) and in any long-lived goroutine they start themselves:

```go
go func() {
	defer func() {
		if r := recover(); r != nil {
			slog.Error("worker panicked", "panic", r, "stack", string(debug.Stack()))
		}
	}()
	work()
}()
```

Some failures aren't panics at all and can't be recovered: `fatal error: concurrent map writes`, running out of memory, or a deadlock where every goroutine is asleep. The runtime stops the program on the spot.

## Defer, timers and system calls

- **Defer** uses one of three strategies: open-coded at each return point (the common, nearly free case), a record on the stack, or a record on the heap for defers in loops.
- **Timers** behind `time.Sleep`, `time.After`, `Ticker` and deadlines live in a heap per processor, checked whenever the scheduler looks for work. Since Go 1.23, timers nobody references are garbage-collected even if never stopped, and timer channels are unbuffered, so `Reset` and `Stop` never deliver a stale value.
- **System calls**: before a blocking call, a goroutine tells the scheduler. If the call is slow, its processor is handed to another thread so other goroutines keep running. That's why a Go program can have more threads than `GOMAXPROCS`.
- **Locks**: `sync.Mutex` spins briefly, then parks the goroutine on a runtime semaphore, with a starvation mode for fairness. Atomics compile straight to CPU instructions.

## Asking the runtime questions

| Package | What it tells you |
|---|---|
| `runtime` | `NumGoroutine`, `GOMAXPROCS`, `NumCPU`, `GC`, `Stack`, `Caller`, `KeepAlive`, `AddCleanup`. |
| `runtime/metrics` | The stable, documented set of runtime metrics. Prefer it to `ReadMemStats`, which stops the world briefly. |
| `runtime/debug` | `SetGCPercent`, `SetMemoryLimit`, `ReadBuildInfo`, `Stack`, `SetTraceback`. |
| `runtime/pprof` | CPU, heap, goroutine, mutex, block and (Go 1.27) goroutine-leak profiles. |
| `runtime/trace` | An execution trace of every scheduling decision; the flight recorder (1.25) keeps the last few seconds in memory. |

```go
samples := []metrics.Sample{
	{Name: "/sched/goroutines:goroutines"},
	{Name: "/gc/cycles/total:gc-cycles"},
	{Name: "/memory/classes/heap/objects:bytes"},
}
metrics.Read(samples)
for _, s := range samples {
	fmt.Println(s.Name, s.Value.Uint64())
}
```

Export a few of these as service metrics. A goroutine count that only rises is a leak; heap bytes climbing with flat traffic is a retention problem.

`GODEBUG` switches change runtime behaviour without recompiling: `GODEBUG=gctrace=1` prints a line per GC cycle, `schedtrace=1000` a scheduler summary every second.

Everything in this lesson describes the current implementation, not the language. Names, thresholds and algorithms change between releases: maps were rewritten in 1.24 and the garbage collector replaced in 1.26. Interviewers want the shape and the reasons; quote specifics with their version.

## Questions interviewers ask

- **Is the Go runtime a virtual machine?** No. It's a library linked into the native binary that manages goroutines, memory and other language services.
- **What happens between program start and `main.main`?** Runtime setup (`schedinit`), the main goroutine starts, package `init` functions run, then `main`.
- **Can `recover` in `main` catch a panic from another goroutine?** No. A panic only unwinds its own goroutine, and an unrecovered one ends the program.
- **What exit status does an unrecovered panic produce?** 2, after printing every goroutine's stack.
- **Which failures can't be recovered?** Fatal runtime errors: concurrent map writes, out of memory, all goroutines asleep.
- **Why can a Go program have more threads than `GOMAXPROCS`?** Goroutines blocked in system calls hold threads, and the scheduler hands their processors to new threads.
- **How do you read runtime statistics without stopping the world?** `runtime/metrics`.
