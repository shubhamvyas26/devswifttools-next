---
title: The Go scheduler
summary: >-
  How the runtime runs millions of goroutines on a few threads: the G-M-P
  model, local run queues and work stealing, preemption since Go 1.14,
  syscall handoff, and container-aware GOMAXPROCS since Go 1.25.
status: published
updated: '2026-12-06'
level: advanced
---

# The Go scheduler

A Go service runs in a Kubernetes pod with a CPU limit of 2, on a 64-core node. Its p99 latency has regular 100 ms spikes, though average CPU use looks low. Before Go 1.25, `GOMAXPROCS` defaulted to the node's 64 cores. The service ran up to 64 threads in parallel, burned through its 2-CPU quota early in each 100 ms accounting period, and the kernel froze it until the next period began.

Since Go 1.25, the runtime reads the container's CPU limit and sets `GOMAXPROCS` to 2 on its own. To see why that one number matters so much, you need the model the scheduler is built on.

## G, M and P

![Goroutines wait in per-processor local run queues and a global run queue; each processor P is attached to an OS thread M that runs one goroutine at a time.](/diagrams/go-blogs/go-scheduler/diagram-02.svg)

| Letter | Stands for | What it is |
|---|---|---|
| **G** | Goroutine | The work: a stack, saved registers and a state. |
| **M** | Machine | An OS thread. It executes code. |
| **P** | Processor | A licence to run Go code, with a local run queue and an allocation cache. There are exactly `GOMAXPROCS` of them. |

The rule that holds it together: **an M must hold a P to run a G.** However many threads exist, at most `GOMAXPROCS` goroutines execute Go code at the same instant. The scheduler is "M:N": many goroutines over a few threads. Switching between goroutines happens in user space and costs tens of nanoseconds, far cheaper than an OS thread switch.

## Finding the next goroutine

When a goroutine blocks or finishes, its M calls `schedule()`, which looks for the next G in this order:

1. The P's `runnext` slot: the goroutine most recently made runnable by the current one. It keeps a sender and receiver ping-ponging on the same core.
2. The P's local run queue, a lock-free ring of 256 slots.
3. The global run queue, which is also checked first on every 61st round so it can't starve.
4. The network poller, for goroutines whose I/O is ready.
5. Work stealing: pick another P at random and take half of its queue.

![An idle processor P1 with an empty queue checks the global queue, then steals half of the goroutines from busy processor P2's local queue and resumes work.](/diagrams/go-blogs/go-scheduler/diagram-03.svg)

If nothing turns up, the M may spin for a moment (at most `GOMAXPROCS/2` Ms spin at once), because spinning is cheaper than putting a thread to sleep and waking it again. Then it releases its P and parks.

Local queues are mostly touched by their own thread, so they need no lock. That's why scheduling scales with cores. A new goroutine goes into its creator's `runnext`; when a local queue fills, half of it moves to the global queue.

## Preemption

A background thread called `sysmon` watches for goroutines that have run longer than 10 ms and asks them to stop.

- **Cooperative preemption**, the original mechanism: `sysmon` sets a flag, and the goroutine yields at its next function call, where the stack-growth check doubles as a preemption check. A loop with no function calls never reached such a check, so it could hold its P forever and delay the garbage collector's stop-the-world phases for everyone.
- **Asynchronous preemption**, since Go 1.14: `sysmon` also sends the thread a signal (`SIGURG` on Unix). The handler pauses the goroutine at the nearest safe point, where the runtime knows which registers hold pointers. A tight loop can no longer starve other goroutines or stall a GC.

![Before Go 1.14, a goroutine in a tight loop never yields and others are blocked. After 1.14, a signal preempts it and other goroutines run.](/diagrams/go-blogs/go-scheduler/diagram-04.svg)

Cooperative preemption still handles almost every case; the signal is the backstop. One side effect: programs receive more signals, so slow system calls can fail with `EINTR` more often. The standard library retries for you; your own `syscall` wrappers must too.

`runtime.Gosched()` yields voluntarily. Since asynchronous preemption, you almost never need it.

## System calls and handoff

A goroutine entering a system call marks its P as "in syscall". If the call returns quickly, it carries on with the same P. If it's still running after about 20 µs, `sysmon` takes the P away and hands it to another M, so the goroutines queued on that P keep running.

![M1 is blocked in a kernel system call. Its P is handed to M2, which keeps running the queued goroutines; when the call returns, the goroutine looks for a free P.](/diagrams/go-blogs/go-scheduler/diagram-05.svg)

When the call returns, the goroutine tries to get a P back; failing that, it goes on the global queue and its M parks. This is why a Go program can have many more threads than `GOMAXPROCS`. Network I/O is different: sockets are non-blocking, and a goroutine waiting on one is parked and registered with the network poller, using no thread at all.

## GOMAXPROCS

`GOMAXPROCS` is the number of Ps: how many threads can run Go code at once.

Since Go 1.25:

- On Linux, the default is the lower of the logical CPU count and the cgroup CPU *limit*. A pod with `limits.cpu: 2` gets 2. A pod with only a CPU *request* and no limit gets every core on the node, which is right: without a limit there's no quota to exceed.
- On every platform, the runtime re-checks periodically and adjusts if the CPU count or limit changes while the program runs.
- Setting `GOMAXPROCS` yourself, by environment variable or `runtime.GOMAXPROCS(n)`, turns both behaviours off. `runtime.SetDefaultGOMAXPROCS()` turns them back on.

So delete the `go.uber.org/automaxprocs` import from Go 1.25 services, and delete any `runtime.GOMAXPROCS(runtime.NumCPU())` line in `main`. It used to do nothing; now it sets the value to the node's core count and disables container awareness.

Raising `GOMAXPROCS` *in tests* is still a good trick: `GOMAXPROCS=32 go test -race ./...` runs more goroutines truly in parallel, so races show up more often.

## Watching it

```bash
GODEBUG=schedtrace=1000 ./app
# SCHED 1004ms: gomaxprocs=8 idleprocs=6 threads=11 spinningthreads=0 ... runqueue=0 [0 0 1 0 0 0 0 0]
```

Every second: the number of Ps, how many are idle, threads, the global queue length, and each P's local queue. Add `scheddetail=1` for per-goroutine detail. For the full picture, `go tool trace` shows every scheduling decision on a timeline, and the `/sched/latencies:seconds` metric tells you how long goroutines sit runnable before they get a P: the number that rises when you're CPU-starved or throttled.

## Questions interviewers ask

- **What are G, M and P?** A goroutine, an OS thread, and a processor: the licence to run Go code, with its own run queue. An M needs a P to run a G.
- **How does the scheduler balance work across cores?** Each P has a local queue; an idle P steals half of another P's queue, and the global queue catches overflow.
- **How does preemption work since Go 1.14?** `sysmon` notices goroutines running over 10 ms and, besides setting a flag, sends a signal that stops them at a safe point.
- **What happens when a goroutine makes a blocking system call?** After about 20 µs its P is handed to another thread so other goroutines keep running.
- **Why can a Go process have more threads than `GOMAXPROCS`?** Threads blocked in system calls don't hold a P, so new threads take over the Ps.
- **What changed about `GOMAXPROCS` in Go 1.25?** It follows the container's CPU limit on Linux and updates when the limit changes, unless you set it explicitly.
- **Why is network I/O cheap for goroutines?** Waiting goroutines are parked on the network poller and use no thread.
