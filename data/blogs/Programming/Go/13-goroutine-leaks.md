---
title: "Chapter 13: Goroutine Leaks - Finding and Fixing the Silent Memory Killer"
description: "Learn to identify, prevent, and fix goroutine leaks in Go. Understand common causes, detection tools, and production-ready solutions."
topic: "golang"
category: "debugging"
difficulty: "advanced"
tags: ["golang", "goroutines", "memory-leaks", "debugging", "performance"]
date: "2024-01-27"
author: "DevSwiftTools Team"
readtime: "28"
---

# Chapter 13: Goroutine Leaks - Finding and Fixing the Silent Memory Killer

---

## Introduction

Your Go service starts with 50MB of memory. A week later, it's using 2GB. No obvious allocations. Memory profiling shows minimal heap usage. Yet memory grows steadily. Eventually, Kubernetes kills your pod. OOM Killed.

The culprit? Goroutine leaks. Thousands of goroutines stuck forever, each holding a small stack. They never complete. They never get garbage collected. They accumulate silently until your service dies.

Unlike typical memory leaks where you lose reference to allocated memory, goroutine leaks are insidious because the runtime still tracks the goroutines—they're reachable, they just never finish.

**Why goroutine leaks are particularly dangerous:**

- **No errors**: Program continues running while leaking
- **Gradual degradation**: Problems build slowly, hard to correlate
- **Resource exhaustion**: Memory, CPU scheduling, and file descriptors
- **Production manifestation**: Often only appears under real load

---

## Core Concepts

![Go blog diagram 1](/diagrams/go-blogs/goroutine-leaks/diagram-01.png)

### What Is a Goroutine Leak?

A goroutine leak occurs when a goroutine is created but never terminates. It sits there, waiting forever for something that will never happen—a channel send that never has a receiver, a receive from a channel that never gets data or closes.

Unlike garbage collection where unreachable memory is reclaimed, leaked goroutines remain reachable. The runtime tracks them. They consume resources indefinitely.

### The Abandoned Worker Analogy

Imagine hiring workers to complete tasks. Each worker waits for instructions. But you forget about some workers. They stand in the corner, waiting forever. They still get paid (memory). They still count as employees (goroutines). But they do nothing useful.

Eventually, you can't afford new workers because all your budget goes to idle ones. Your service OOMs because all memory goes to leaked goroutines.

### Why Goroutine Leaks Happen

Goroutines leak when they block forever on:
- Channel sends with no receiver
- Channel receives from channels that never close or send
- Select statements with no termination case
- Infinite loops without exit conditions
- Waiting on locks that never release

---

## Common Causes

### Cause 1: Blocked Channel Send

```go
// Filename: leak_send.go
package main

import (
    "fmt"
    "runtime"
    "time"
)

func leakySend() {
    ch := make(chan int)  // Unbuffered!

    go func() {
        ch <- 42  // Blocks forever—no receiver!
        fmt.Println("This never prints")
    }()

    // We never receive from ch
}

func main() {
    for i := 0; i < 10; i++ {
        leakySend()
    }

    time.Sleep(time.Second)
    fmt.Println("Goroutines:", runtime.NumGoroutine())
    // Output: Goroutines: 11 (1 main + 10 leaked)
}
```

**The problem**: Unbuffered channel requires a receiver. No receiver means the goroutine blocks forever on the send.

### Cause 2: Blocked Channel Receive

```go
func leakyReceive() {
    ch := make(chan int)

    go func() {
        <-ch  // Blocks forever—no sender, never closed!
        fmt.Println("This never prints")
    }()

    // We never send or close
}
```

**The problem**: The channel is never sent to and never closed. The receiver waits forever.

### Cause 3: Missing Context Cancellation

```go
func fetchForever(url string) <-chan []byte {
    ch := make(chan []byte)

    go func() {
        for {
            // No way to stop this loop!
            data := fetchData(url)
            ch <- data
            time.Sleep(time.Second)
        }
    }()

    return ch
}

// If caller stops reading, goroutine keeps running forever
```

**The problem**: No cancellation mechanism. If the caller loses interest, the goroutine continues indefinitely.

### Cause 4: Forgotten Goroutines in HTTP Handlers

```go
func handleRequest(w http.ResponseWriter, r *http.Request) {
    go func() {
        // If this hangs, goroutine leaks
        result := callSlowExternalAPI(r.Context())
        processResult(result)
    }()

    w.WriteHeader(http.StatusAccepted)
}
```

**The problem**: The request completes and returns, but the goroutine continues. If the external call hangs, the goroutine leaks.

---

## Detection Methods

### Method 1: Runtime.NumGoroutine

```go
// Filename: detect_runtime.go
package main

import (
    "fmt"
    "runtime"
    "time"
)

func main() {
    initial := runtime.NumGoroutine()
    fmt.Println("Initial goroutines:", initial)

    // Do work that might leak
    doSomeWork()

    // Allow goroutines to finish
    runtime.GC()
    time.Sleep(100 * time.Millisecond)

    final := runtime.NumGoroutine()
    fmt.Println("Final goroutines:", final)

    if final > initial {
        fmt.Printf("WARNING: %d goroutines may be leaked\n", final-initial)
    }
}

func doSomeWork() {
    // Your code here
}
```

### Method 2: pprof Goroutine Profile

```go
import _ "net/http/pprof"

func main() {
    go func() {
        http.ListenAndServe("localhost:6060", nil)
    }()
    // ... your application
}
```

```bash
# View goroutine stacks
go tool pprof http://localhost:6060/debug/pprof/goroutine

# Full stack dump
curl http://localhost:6060/debug/pprof/goroutine?debug=2
```

### Method 3: goleak Package (Testing)

```go
// Filename: leak_test.go
package main

import (
    "testing"
    "go.uber.org/goleak"
)

func TestMain(m *testing.M) {
    goleak.VerifyTestMain(m)
}

func TestNoLeak(t *testing.T) {
    defer goleak.VerifyNone(t)

    // Your test code
    // goleak fails if goroutines leak
}
```

---

## Fixing Goroutine Leaks

### Fix 1: Use Buffered Channels

```go
// LEAKY: Unbuffered, blocks if no receiver
ch := make(chan int)
go func() {
    ch <- result  // Blocks forever
}()

// FIXED: Buffer of 1, send succeeds even without receiver
ch := make(chan int, 1)
go func() {
    ch <- result  // Succeeds immediately
}()
```

Use buffered channels when the sender doesn't need to wait for a receiver.

### Fix 2: Use Context for Cancellation

```go
// Filename: fix_context.go
package main

import (
    "context"
    "fmt"
    "time"
)

func fetchWithContext(ctx context.Context, url string) <-chan string {
    ch := make(chan string)

    go func() {
        defer close(ch)

        for {
            select {
            case <-ctx.Done():
                fmt.Println("Fetch cancelled, exiting")
                return
            default:
                time.Sleep(100 * time.Millisecond)

                select {
                case ch <- "data from " + url:
                case <-ctx.Done():
                    return
                }
            }
        }
    }()

    return ch
}

func main() {
    ctx, cancel := context.WithTimeout(context.Background(), 500*time.Millisecond)
    defer cancel()

    ch := fetchWithContext(ctx, "http://example.com")

    for data := range ch {
        fmt.Println("Received:", data)
    }

    fmt.Println("Done - no leak!")
}
```

### Fix 3: Done Channel Pattern

```go
// Filename: fix_done.go
package main

import (
    "fmt"
    "time"
)

func worker(done <-chan struct{}, jobs <-chan int) {
    for {
        select {
        case <-done:
            fmt.Println("Worker shutting down")
            return
        case job := <-jobs:
            fmt.Println("Processing:", job)
            time.Sleep(100 * time.Millisecond)
        }
    }
}

func main() {
    done := make(chan struct{})
    jobs := make(chan int)

    go worker(done, jobs)

    jobs <- 1
    jobs <- 2
    jobs <- 3

    close(done)  // Signal shutdown
    time.Sleep(200 * time.Millisecond)
}
```

### Fix 4: Timeout Pattern

```go
func fetchWithTimeout(url string) (string, error) {
    resultCh := make(chan string, 1)
    errCh := make(chan error, 1)

    go func() {
        // Even if this goroutine continues, buffered channels
        // prevent it from blocking forever
        time.Sleep(2 * time.Second)
        resultCh <- "data"
    }()

    select {
    case result := <-resultCh:
        return result, nil
    case err := <-errCh:
        return "", err
    case <-time.After(1 * time.Second):
        return "", fmt.Errorf("timeout")
    }
}
```

---

## Production Patterns

### Pattern 1: Graceful Shutdown

```go
// Filename: graceful_shutdown.go
package main

import (
    "context"
    "fmt"
    "os"
    "os/signal"
    "sync"
    "syscall"
    "time"
)

type Server struct {
    wg     sync.WaitGroup
    ctx    context.Context
    cancel context.CancelFunc
}

func NewServer() *Server {
    ctx, cancel := context.WithCancel(context.Background())
    return &Server{ctx: ctx, cancel: cancel}
}

func (s *Server) StartWorker(id int) {
    s.wg.Add(1)
    go func() {
        defer s.wg.Done()
        for {
            select {
            case <-s.ctx.Done():
                fmt.Printf("Worker %d: shutting down\n", id)
                return
            default:
                fmt.Printf("Worker %d: working\n", id)
                time.Sleep(500 * time.Millisecond)
            }
        }
    }()
}

func (s *Server) Shutdown() {
    s.cancel()
    s.wg.Wait()
    fmt.Println("All workers stopped")
}

func main() {
    server := NewServer()

    for i := 1; i <= 3; i++ {
        server.StartWorker(i)
    }

    sigCh := make(chan os.Signal, 1)
    signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

    <-sigCh
    fmt.Println("\nReceived shutdown signal")
    server.Shutdown()
}
```

### Pattern 2: Worker Pool with Cleanup

```go
type Pool struct {
    workers int
    jobs    chan func()
    wg      sync.WaitGroup
    ctx     context.Context
    cancel  context.CancelFunc
}

func NewPool(workers int) *Pool {
    ctx, cancel := context.WithCancel(context.Background())
    p := &Pool{
        workers: workers,
        jobs:    make(chan func(), 100),
        ctx:     ctx,
        cancel:  cancel,
    }
    p.start()
    return p
}

func (p *Pool) start() {
    for i := 0; i < p.workers; i++ {
        p.wg.Add(1)
        go func() {
            defer p.wg.Done()
            for {
                select {
                case <-p.ctx.Done():
                    return
                case job, ok := <-p.jobs:
                    if !ok {
                        return
                    }
                    job()
                }
            }
        }()
    }
}

func (p *Pool) Submit(job func()) {
    select {
    case p.jobs <- job:
    case <-p.ctx.Done():
    }
}

func (p *Pool) Stop() {
    p.cancel()
    close(p.jobs)
    p.wg.Wait()
}
```

---

## Prevention Checklist

| Symptom | Likely Cause | Fix |
|---------|--------------|-----|
| Goroutine blocked on `chan send` | No receiver | Buffer channel or ensure receiver |
| Goroutine blocked on `chan receive` | No sender, not closed | Close channel when done |
| Goroutine in `select {}` | No exit case | Add context or done channel |
| Goroutine in infinite loop | No stop condition | Add done channel check |
| Growing goroutine count | Any of above | Profile with pprof |

![Go blog diagram 2](/diagrams/go-blogs/goroutine-leaks/diagram-02.png)

---

## Summary

**Key takeaways from this chapter:**

- **Goroutine leaks are silent**: No errors, gradual degradation

- **Common causes**: Blocked channel operations, missing cancellation

- **Detection tools**: runtime.NumGoroutine, pprof, goleak

- **Context enables cancellation**: Propagate context everywhere

- **Done channels signal shutdown**: Close to broadcast termination

- **Buffered channels prevent some leaks**: Send succeeds without receiver

- **Always have exit paths**: Every goroutine must be able to terminate

---

## Interview Questions

1. What is a goroutine leak? How is it different from a traditional memory leak?

2. Explain three common causes of goroutine leaks.

3. How would you detect goroutine leaks in a running production service?

4. What is the goleak package? How would you use it in tests?

5. Explain how context.Context helps prevent goroutine leaks.

6. What is the "done channel" pattern? When would you use it?

7. Why doesn't the garbage collector clean up leaked goroutines?

8. How do buffered channels help prevent certain types of leaks?

9. A service's goroutine count keeps growing. Walk through your debugging process.

10. Explain the graceful shutdown pattern for a service with multiple worker goroutines.

11. What's wrong with this code: `go func() { ch <- data }()` where ch is unbuffered?

12. How would you implement a worker pool that can be cleanly shut down?

13. Explain how an HTTP handler can cause goroutine leaks.

14. What does pprof show in the goroutine profile? How do you interpret it?

15. Design a system that prevents goroutine leaks from the start.
