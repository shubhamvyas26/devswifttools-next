---
title: A tour of the runtime source
summary: >-
  A guide to reading the Go runtime yourself: where each component lives
  in Go 1.27's source, one goroutine followed through makechan, newproc,
  gopark and goready, and a reading order that starts with the files that
  reward it most.
status: published
updated: '2026-12-06'
level: advanced
---

# A tour of the runtime source

An engineer preparing for an interview reads a well-known article about Go maps: `hmap`, buckets of eight, overflow buckets, evacuation during growth. To see it for real, they open `runtime/map.go`. There's no `hmap` and no `bmap`, just a thin layer that imports `internal/runtime/maps`. The article wasn't wrong; it described Go 1.23 and earlier. Since Go 1.24, maps are Swiss Tables in a different package.

The runtime changes in nearly every release, and much of what's written about it describes an older Go. The source is the one description that's always current, and it's more readable than its reputation suggests: plain Go with good comments, plus a little assembly. This lesson is a map of where things live in Go 1.27 and how to start reading. All paths are under `$(go env GOROOT)/src`.

## Where things live

| Component | Files | Start with |
|---|---|---|
| **Startup** | `runtime/asm_<arch>.s` (`rt0_go`), `proc.go` | `schedinit` sets up the allocator, GC and Ps; `runtime.main` starts `sysmon`, runs every package's `init`, then calls `main.main`. |
| **Scheduler** | `proc.go`, `runtime2.go` | `schedule` → `findRunnable` → `execute`. `runtime2.go` defines `g`, `m`, `p` and `schedt`. |
| **Goroutines** | `proc.go`: `newproc`, `gopark`, `goready`, `goexit` | `go f()` compiles to `newproc`. Dead goroutines go on a free list and are reused. |
| **Threads** | `proc.go`: `newm`, `startm`, `stopm` | Each `m` has a `g0` with a large stack, used only for scheduler code. |
| **Channels** | `chan.go`, `select.go` | `chansend`, `chanrecv`, `closechan`, `selectgo`. |
| **Maps** | `internal/runtime/maps/`: `map.go`, `table.go`, `group.go` | Swiss Tables: groups of 8 slots with a control word, a directory of tables, growth by splitting. |
| **GC** | `mgc.go`, `mgcmark.go`, `mgcmark_greenteagc.go`, `mgcpacer.go`, `mgcsweep.go`, `mbarrier.go` | `gcStart` → `gcBgMarkWorker` / `gcDrain` → mark termination → sweep. Green Tea's span-based marking has its own file. |
| **Allocator** | `malloc.go`, `mcache.go`, `mcentral.go`, `mheap.go`, `sizeclasses.go` | `mallocgc`: the fast path through `mcache`, refills from `mcentral`, pages from `mheap`. |
| **Stacks** | `stack.go`, `asm_<arch>.s` (`morestack`) | `newstack` → `copystack`. New goroutines start with `startingStackSize`, which adapts to average stack use. |
| **Mutex** | `internal/sync/mutex.go`, `runtime/sema.go` | Fast path one CAS; slow path spins, then sleeps; starvation mode after 1 ms. `sync.Mutex` wraps it. |
| **Defer, panic** | `panic.go` | `gopanic`, `gorecover`, `deferreturn`. Most defers are open-coded by the compiler and nearly free. |
| **Interfaces** | `iface.go`, `internal/abi` | `getitab` builds and caches method tables; `convT*` boxes values. |
| **Network poller** | `netpoll.go`, `netpoll_epoll.go`, `netpoll_kqueue.go`, `internal/poll` | `netpoll()` returns goroutines whose file descriptors are ready. |
| **Timers** | `time.go` | A 4-ary min-heap per P, checked by the scheduler. |
| **Compiler** | `cmd/compile/README.md`, `cmd/compile/internal/ssa` | Pass list in `ssa/compile.go`; `GOSSAFUNC=fn go build` shows every pass for your own function. |

The lessons in this course explain each of these: [scheduler](/learn/go/go-scheduler), [channels](/learn/go/channel-internals), [maps](/learn/go/maps-internals), [GC](/learn/go/garbage-collector), [allocator](/learn/go/allocator-internals), [stacks](/learn/go/stack-internals), [compiler](/learn/go/compiler-internals). This page tells you where to check them against the code.

## Following one goroutine

Reading is easier with a story. Take three lines:

```go
ch := make(chan int)    // 1
go func() { ch <- 1 }() // 2
v := <-ch               // 3
```

1. `make(chan int)` calls `runtime.makechan`, which allocates an `hchan` with no buffer.
2. `go func(){…}` calls `runtime.newproc`. It takes a dead `g` from the free list, or allocates one with a fresh stack, points its saved program counter at the closure, marks it `_Grunnable`, and puts it in the current P's `runnext` slot (`runqput(pp, newg, true)`). If another P is idle, a thread is woken to look for work.
3. `<-ch` calls `runtime.chanrecv`. No sender is waiting and there's no buffer, so the main goroutine wraps itself in a `sudog`, joins the channel's receive queue, and calls `gopark`. Its status becomes `_Gwaiting`, and the thread switches to its `g0` stack to run `schedule()`.
4. `schedule()` finds the new goroutine in `runnext` and calls `execute`; `gogo` restores its registers and jumps into the closure.
5. `ch <- 1` calls `runtime.chansend`, which finds a receiver waiting. It copies the value straight into the receiver's stack slot (`sendDirect`), then calls `goready` on the main goroutine, which goes back into `runnext`.
6. The closure returns. `goexit` marks the `g` dead and returns it to the free list; `schedule()` resumes the main goroutine, which finds `v == 1`.

No OS thread blocked, and no system call was made. Every name in that story is a function you can open in `chan.go` and `proc.go`.

![Sequence diagram: main calls makechan, then newproc puts the new goroutine in the P's runnext slot; main's receive finds no sender, so it parks on the channel's receive queue; schedule runs the new goroutine, whose send finds main waiting, copies the value straight to it and makes main runnable again](/diagrams/go/runtime-tour.svg)

## A reading order

| Step | Read | Why |
|---|---|---|
| 1 | The Go memory model, go.dev/ref/mem | Short, and the basis for reasoning about everything concurrent |
| 2 | `runtime/HACKING.md`, then the header comments of `proc.go`, `malloc.go`, `mgc.go` | The runtime's own explanation of its rules and vocabulary |
| 3 | `chan.go` | Under a thousand lines; the best first file to read completely |
| 4 | `runtime2.go` | The core data structures everything else uses |
| 5 | `schedule`, `findRunnable`, `gopark`, `goready`, `sysmon` in `proc.go` | The scheduler's heart |
| 6 | The Go blog posts on Swiss Table maps and the Green Tea GC; the GC guide at go.dev/doc/gc-guide | The design reasoning behind the newest code |
| 7 | `cmd/compile/README.md` and `cmd/compile/internal/ssa/README.md` | How your code becomes machine code |
| 8 | Design documents in the `golang/proposal` repository | Each large runtime change has one: preemption, the pacer, the register ABI |

Two tips. Read with a tool that jumps to definitions: `gopls` in your editor works on the standard library like any other code. And check the version: when an article and the source disagree, the article is usually describing an older Go.

## Questions interviewers ask

- **Where do Go maps live in the source since 1.24?** `internal/runtime/maps`, as Swiss Tables; `runtime/map.go` is now a thin layer over it.
- **What does `go f()` compile to?** A call to `runtime.newproc`, which puts a runnable goroutine in the current P's `runnext` slot.
- **What happens when a goroutine blocks on a channel receive?** It joins the channel's wait queue as a `sudog` and calls `gopark`; the thread runs `schedule()` to pick other work.
- **How does an unbuffered send hand over its value?** If a receiver is waiting, `sendDirect` copies the value into the receiver's stack and `goready` makes it runnable.
- **What is `g0`?** A per-thread goroutine with a large stack, used to run scheduler and runtime code.
- **How can you see what the compiler does to one function?** `GOSSAFUNC=name go build`, which writes every SSA pass to an HTML file.
