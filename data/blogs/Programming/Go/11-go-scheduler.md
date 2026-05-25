---
title: "Chapter 11: Go Scheduler - The Engine Behind Your Goroutines"
description: "Understand how Go schedules goroutines with the GMP model. Learn work stealing, preemption, and how to write scheduler-friendly code."
topic: "golang"
category: "internals"
difficulty: "advanced"
tags: ["golang", "scheduler", "goroutines", "runtime", "performance"]
date: "2024-01-25"
author: "DevSwiftTools Team"
readtime: "30"
---

# Chapter 11: Go Scheduler - The Engine Behind Your Goroutines

---

## Introduction

You launch a million goroutines on an 8-core machine. Each runs. None blocks the others excessively. The system stays responsive. How does Go achieve this feat that would cripple traditional threading?

Operating systems can't handle a million threads. Context switching would consume all CPU time. Memory would explode each thread needs a megabyte or more of stack space. Yet Go makes a million goroutines feel effortless.

The secret is Go's scheduler a sophisticated piece of runtime software that maps potentially millions of goroutines onto a handful of OS threads. Understanding this scheduler transforms you from someone who uses goroutines to someone who writes goroutine-optimal code.

**Why scheduler knowledge matters:**

- **Performance debugging**: Explain why adding goroutines didn't speed things up
- **Contention understanding**: Recognize when your code is scheduler-bound
- **Resource planning**: Estimate goroutine capacity for your workload
- **Interview readiness**: Scheduler internals are a common advanced topic

---

## Core Concepts

![Go blog diagram 1](/diagrams/go-blogs/go-scheduler/diagram-01.png)

### The Fundamental Problem

Operating system threads are expensive:

| Resource | OS Thread | Goroutine |
|----------|-----------|-----------|
| Stack memory | 1-8 MB (fixed) | ~2 KB (grows) |
| Creation cost | Kernel system call | User-space allocation |
| Context switch | 1-10 μs (kernel) | ~200 ns (user-space) |
| Max practical count | Thousands | Millions |

Creating a million OS threads is physically impossible on most systems the memory alone would require terabytes. Even thousands of threads cause severe performance degradation from context switching overhead.

### Go's Solution: User-Space Scheduling

![Go blog diagram 2](/diagrams/go-blogs/go-scheduler/diagram-02.png)

Go implements its own scheduler that runs in **user space**, not the kernel. The Go runtime:

1. Creates a small pool of OS threads (typically one per CPU core)
2. Manages goroutines as lightweight structures (~2 KB)
3. Multiplexes goroutines onto available threads
4. Handles blocking operations by parking goroutines, not threads

This design means goroutine operations (create, switch, destroy) happen without kernel involvement orders of magnitude faster than thread operations.

### The Air Traffic Controller Analogy

Think of Go's scheduler as an air traffic controller managing a busy airport:

- **Runways** (OS threads): Limited, expensive, shared infrastructure
- **Planes** (goroutines): Many aircraft needing runway access
- **Controller** (scheduler): Decides which planes take off when

The controller doesn't give each plane its own runway. Instead:
- Planes wait in queues
- When one plane finishes, another takes its slot
- If a plane is waiting for fuel (blocking), another goes instead
- Load is balanced across all runways

Go's scheduler implements exactly this for your goroutines.

---

## Detailed Explanation: The GMP Model

![Go blog diagram 3](/diagrams/go-blogs/go-scheduler/diagram-03.png)

### The Three Components

Go's scheduler uses three main entities, known as the **GMP model**:

**G (Goroutine)**: The work unit your function, its stack, instruction pointer, and state.

**M (Machine)**: An OS thread. Actually executes code on a CPU core.

**P (Processor)**: A logical processor a scheduling context with a local run queue. Required for an M to execute a G.

### How They Interact

```
   ┌──────────────────────────────────────────────────┐
   │                   Go Runtime                      │
   │                                                   │
   │  ┌─────────┐ ┌─────────┐ ┌─────────┐             │
   │  │   P1    │ │   P2    │ │   P3    │   Processors│
   │  │ Queue:  │ │ Queue:  │ │ Queue:  │             │
   │  │ G1,G2,G3│ │ G4,G5   │ │ G6      │             │
   │  └────┬────┘ └────┬────┘ └────┬────┘             │
   │       │           │           │                   │
   │       ▼           ▼           ▼                   │
   │  ┌────────┐  ┌────────┐  ┌────────┐              │
   │  │  M1    │  │  M2    │  │  M3    │  OS Threads  │
   │  │ runs G1│  │ runs G4│  │ runs G6│              │
   │  └────────┘  └────────┘  └────────┘              │
   └──────────────────────────────────────────────────┘
                        │
                        ▼
   ┌──────────────────────────────────────────────────┐
   │              Operating System                     │
   │        (schedules M1, M2, M3 on CPUs)            │
   └──────────────────────────────────────────────────┘
```

**Key relationships:**
- Each P has a local run queue of runnable Gs
- An M must be attached to a P to execute goroutines
- The number of Ps equals GOMAXPROCS (default: number of CPU cores)

### GOMAXPROCS: Controlling Parallelism

```go
// Filename: gomaxprocs.go
package main

import (
    "fmt"
    "runtime"
)

func main() {
    // Default: number of CPU cores
    fmt.Println("GOMAXPROCS:", runtime.GOMAXPROCS(0))
    fmt.Println("NumCPU:", runtime.NumCPU())

    // You can change it (rarely needed)
    previous := runtime.GOMAXPROCS(4)
    fmt.Println("Changed from", previous, "to", runtime.GOMAXPROCS(0))
}
```

**Important:** GOMAXPROCS limits **parallel** execution, not **concurrent** goroutines. You can have millions of goroutines with GOMAXPROCS=1; they just won't run simultaneously.

---

## Detailed Explanation: Scheduling Mechanics

![Go blog diagram 4](/diagrams/go-blogs/go-scheduler/diagram-04.png)

### Goroutine Lifecycle

**Step 1: Creation**
When you write `go someFunction()`:
1. Runtime allocates a G structure (~2 KB stack)
2. G is placed in the current P's local run queue
3. Calling goroutine continues immediately

**Step 2: Running**
When a P's current G finishes or yields:
1. M (via P) picks next G from P's local queue
2. M starts executing G
3. G runs until it yields

**Step 3: Yielding**
Goroutines yield at specific points:
- Channel operations (send/receive)
- System calls
- Function calls (stack growth check)
- `runtime.Gosched()` (explicit yield)
- Blocking operations

**Step 4: Completion**
When a goroutine's function returns:
1. Runtime cleans up G's resources
2. G is recycled for future use
3. M picks next G from queue

### Work Stealing

![Go blog diagram 5](/diagrams/go-blogs/go-scheduler/diagram-05.png)

What if one P has many goroutines and another has none? The idle P **steals** work:

```
Before stealing:
P1: [G1, G2, G3, G4, G5]    (overloaded)
P2: []                       (idle)

Work stealing:
P1: [G1, G2, G3]
P2: [G4, G5]                 (stole half)
```

The stealing algorithm:
1. P runs out of work
2. Check global run queue
3. Check network poller for ready goroutines
4. Steal half from another P's local queue

This ensures load balances automatically across processors.

### System Call Handling

When a goroutine makes a blocking system call (file I/O, certain network ops):

```
Before syscall:
P1 ←→ M1 (running G1 which will syscall)

During syscall:
P1 ←→ M2 (new M, runs other Gs)
M1 (blocked in syscall, no P)

After syscall:
M1 tries to acquire a P
- Gets one: continues
- Doesn't: G1 goes to global queue, M1 parks
```

This **handoff** mechanism prevents blocking syscalls from blocking scheduling. The P continues serving other goroutines while M1 waits in the kernel.

---

## Detailed Explanation: Preemption

### The Infinite Loop Problem (Pre-Go 1.14)

Before Go 1.14, tight loops could starve other goroutines:

```go
// Could block other goroutines indefinitely
go func() {
    for {
        // No function calls = no yield points
        x++
    }
}()
```

Without function calls, the scheduler had no opportunity to preempt this goroutine. The loop ran forever on its P.

### Asynchronous Preemption (Go 1.14+)

Go 1.14 introduced signal-based preemption:

1. A background goroutine (sysmon) monitors execution times
2. If a goroutine runs >10ms without yielding, sysmon sends a signal
3. The signal handler interrupts the goroutine
4. The scheduler can now switch to another goroutine

This prevents any single goroutine from monopolizing a processor.

```go
// Even this can be preempted in Go 1.14+
go func() {
    for {
        // After ~10ms, will be preempted
    }
}()
```

---

## Detailed Explanation: Network Poller

### Efficient I/O

Network I/O is special. Rather than blocking an M in a syscall, Go uses non-blocking I/O with epoll (Linux) or kqueue (macOS):

```go
// When you write:
conn.Read(buffer)

// Go's runtime:
// 1. Attempts non-blocking read
// 2. If data available: return immediately
// 3. If would block: register with network poller
// 4. Park the goroutine (remove from run queue)
// 5. Network poller wakes goroutine when data arrives
```

This allows thousands of goroutines to wait on network I/O efficiently no threads blocked, no spinning.

### The Network Poller's Role

```
Goroutine G1: conn.Read() → would block → parked
Goroutine G2: conn.Read() → would block → parked
Goroutine G3: conn.Read() → would block → parked
...
Network Poller: watching all connections
...
Data arrives on G2's connection
Network Poller: marks G2 as runnable
Scheduler: picks up G2, runs it
```

This is why Go handles 10,000+ concurrent connections efficiently they're not threads, just parked goroutines waiting on the network poller.

---

## Observing the Scheduler

### Runtime Statistics

```go
// Filename: scheduler_stats.go
package main

import (
    "fmt"
    "runtime"
)

func main() {
    fmt.Println("NumCPU:", runtime.NumCPU())
    fmt.Println("GOMAXPROCS:", runtime.GOMAXPROCS(0))
    fmt.Println("NumGoroutine:", runtime.NumGoroutine())

    var stats runtime.MemStats
    runtime.ReadMemStats(&stats)
    fmt.Println("Num GC:", stats.NumGC)
}
```

### GODEBUG Scheduler Tracing

```bash
GODEBUG=schedtrace=1000 ./myapp
```

Output every 1000ms:
```
SCHED 1000ms: gomaxprocs=8 idleprocs=6 threads=9 spinningthreads=1 idlethreads=2 runqueue=0 [1 0 0 0 0 0 0 0]
```

**Fields explained:**
- `gomaxprocs=8`: Number of Ps
- `idleprocs=6`: Ps without work
- `threads=9`: Total Ms (OS threads)
- `runqueue=0`: Global run queue size
- `[1 0 0...]`: Each P's local queue size

![Go blog diagram 6](/diagrams/go-blogs/go-scheduler/diagram-06.png)

### Execution Tracer

```go
// Filename: trace_example.go
package main

import (
    "os"
    "runtime/trace"
    "sync"
)

func main() {
    f, _ := os.Create("trace.out")
    trace.Start(f)
    defer trace.Stop()

    var wg sync.WaitGroup
    for i := 0; i < 10; i++ {
        wg.Add(1)
        go func(id int) {
            defer wg.Done()
            // Work here
        }(i)
    }
    wg.Wait()
}
```

```bash
go run trace_example.go
go tool trace trace.out  # Opens browser with visualization
```

The trace tool shows:
- When each goroutine ran
- Which P/M it ran on
- When it blocked and why
- Work stealing events

---

## Writing Scheduler-Friendly Code

### Batch Small Tasks

```go
// INEFFICIENT: Goroutine per tiny task
for i := 0; i < 1000000; i++ {
    go process(items[i])  // Million goroutines!
}

// BETTER: Batch into workers
workers := runtime.GOMAXPROCS(0)
batch := len(items) / workers
for w := 0; w < workers; w++ {
    go func(start, end int) {
        for i := start; i < end; i++ {
            process(items[i])
        }
    }(w*batch, (w+1)*batch)
}
```

### Use Buffered Channels

```go
// Can cause excessive scheduling
unbuffered := make(chan int)

// Reduces scheduling overhead
buffered := make(chan int, 100)
```

### Reduce Lock Contention

```go
// BAD: All goroutines fight for one lock
var globalMu sync.Mutex
var globalCounter int

// BETTER: Sharded counters
type ShardedCounter struct {
    shards [16]struct {
        mu    sync.Mutex
        count int
    }
}

func (c *ShardedCounter) Inc(id int) {
    shard := &c.shards[id%16]
    shard.mu.Lock()
    shard.count++
    shard.mu.Unlock()
}
```

---

## Common Misconceptions

### "More GOMAXPROCS = Faster"

Not always:
- I/O-bound work: More Ps won't help (goroutines wait on I/O, not CPUs)
- CPU-bound: GOMAXPROCS > cores causes overhead
- Contention: More parallel execution can increase lock contention

### "Goroutines Are Free"

They're cheap, not free:
- ~2 KB memory each (can grow)
- Scheduling overhead exists
- A million goroutines still uses memory

### "Execution Order Is Predictable"

Scheduling is non-deterministic. Never assume:
- Which goroutine runs first
- That goroutines run in creation order
- Consistent timing between runs

---

## Summary

**Key takeaways from this chapter:**

- **GMP model**: Goroutines, Machines (OS threads), Processors (scheduling contexts)

- **GOMAXPROCS = parallelism limit**: Number of Ps, typically equals CPU cores

- **Work stealing balances load**: Idle Ps steal from busy ones

- **Preemption prevents starvation**: Signals interrupt long-running goroutines

- **Syscall handoff keeps scheduling responsive**: P detaches during blocking calls

- **Network poller enables efficient I/O**: Thousands of connections, no threads blocked

- **Write scheduler-friendly code**: Batch work, use buffered channels, reduce contention

---

## Interview Questions

1. Explain the GMP model. What does each letter represent, and how do they interact?

2. What is GOMAXPROCS? How does it affect goroutine execution?

3. Describe the work stealing algorithm. Why is it important?

4. How does Go handle blocking system calls without blocking the scheduler?

5. Explain asynchronous preemption introduced in Go 1.14. What problem did it solve?

6. What is the network poller? How does it enable efficient I/O multiplexing?

7. A goroutine runs an infinite loop with no function calls. What happens in Go 1.13 vs Go 1.14+?

8. How would you diagnose scheduler-related performance issues?

9. Explain the relationship between goroutines and OS threads.

10. When would increasing GOMAXPROCS actually hurt performance?

11. What causes a goroutine to yield execution to the scheduler?

12. How does the scheduler handle goroutine creation? Where does the new goroutine go?

13. Explain local run queues vs the global run queue.

14. What is the sysmon goroutine? What responsibilities does it have?

15. How would you write code that's "scheduler-friendly"?
