---
title: "Chapter 10: Go Concurrency Patterns - Battle-Tested Solutions for Real Problems"
description: "Master essential Go concurrency patterns including worker pools, fan-in/fan-out, pipelines, and semaphores with production-ready examples."
topic: "golang"
category: "concurrency"
difficulty: "advanced"
tags: ["golang", "concurrency", "patterns", "goroutines", "channels"]
date: "2024-01-24"
author: "DevSwiftTools Team"
readtime: "32"
---

# Chapter 10: Go Concurrency Patterns - Battle-Tested Solutions for Real Problems

---

## Introduction

You've mastered goroutines and channels. You can spin up concurrent tasks. But real problems need more structure.

How do you limit concurrent database connections to avoid overwhelming the server? How do you process a million items without exhausting memory? How do you gracefully handle partial failures? How do you coordinate completion of multiple concurrent tasks?

These questions arise in every production concurrent system. Fortunately, experienced Go developers have solved them repeatedly, refining solutions into reusable **patterns** proven approaches to common problems.

This chapter presents the essential concurrency patterns you'll reach for daily.

**When you need these patterns:**

- **Worker Pool**: Processing jobs with limited resources
- **Fan-Out/Fan-In**: Distributing work across workers, collecting results
- **Pipeline**: Multi-stage data processing
- **Semaphore**: Limiting concurrent access to a resource
- **Or Channel**: Waiting for the first of multiple events

---

## Core Concepts

![Go blog diagram 1](/diagrams/go-blogs/concurrency-patterns/diagram-01.svg)

### Why Patterns Matter

Patterns aren't about memorization they're about recognition. When you encounter a problem like "I need to process 10,000 URLs but can only have 50 concurrent connections," you recognize it as a bounded concurrency problem and reach for a worker pool.

Without patterns, you'd reinvent solutions repeatedly. With patterns, you apply proven solutions that others have battle-tested.

### The Assembly Line Vision

Think of a car factory. It doesn't have one worker building entire cars. It's an assembly line:
- Station 1: Install engine
- Station 2: Add electronics
- Station 3: Paint
- Station 4: Quality check

Work flows through stages, each optimized for its task. Workers at each station work concurrently they don't wait for the entire previous car to finish.

Go concurrency patterns create similar assembly lines for data, maximizing throughput while maintaining order and correctness.

---

## Pattern 1: Worker Pool

### The Problem

You have many tasks but limited resources. Maybe it's database connections, API rate limits, or memory constraints. Spawning a goroutine per task would overwhelm the system.

### The Solution

A fixed number of workers pull from a shared job queue:

```go
// Filename: worker_pool.go
package main

import (
    "fmt"
    "sync"
    "time"
)

// Job represents work to be done
type Job struct {
    ID   int
    Data string
}

// Result represents completed work
type Result struct {
    JobID  int
    Output string
}

// worker processes jobs from the jobs channel and sends results
func worker(id int, jobs <-chan Job, results chan<- Result, wg *sync.WaitGroup) {
    defer wg.Done()

    for job := range jobs {
        // Simulate processing time
        time.Sleep(100 * time.Millisecond)

        results <- Result{
            JobID:  job.ID,
            Output: fmt.Sprintf("Worker %d processed: %s", id, job.Data),
        }
    }
}

func main() {
    const numWorkers = 3
    const numJobs = 10

    jobs := make(chan Job, numJobs)
    results := make(chan Result, numJobs)

    // Start worker pool
    var wg sync.WaitGroup
    for w := 1; w <= numWorkers; w++ {
        wg.Add(1)
        go worker(w, jobs, results, &wg)
    }

    // Send jobs
    for j := 1; j <= numJobs; j++ {
        jobs <- Job{ID: j, Data: fmt.Sprintf("Task-%d", j)}
    }
    close(jobs)  // Signal no more jobs

    // Wait for workers and close results
    go func() {
        wg.Wait()
        close(results)
    }()

    // Collect results
    for result := range results {
        fmt.Println(result.Output)
    }
}
```

### How It Works

1. **Fixed workers**: Exactly `numWorkers` goroutines, regardless of job count
2. **Buffered job channel**: Jobs queue up without blocking the sender
3. **Range over channel**: Workers exit when channel closes
4. **WaitGroup**: Main waits for all workers to finish

### When to Use

- Database connection pools
- HTTP client with rate limits
- CPU-intensive work on fixed cores
- Any bounded-resource scenario

---

## Pattern 2: Fan-Out/Fan-In

![Go blog diagram 2](/diagrams/go-blogs/concurrency-patterns/diagram-02.svg)

### The Problem

You have work that can be parallelized across multiple workers (fan out), and you need to combine results (fan in).

### The Solution

```go
// Filename: fan_out_fan_in.go
package main

import (
    "fmt"
    "sync"
)

// Generator produces work items
func Generator(nums ...int) <-chan int {
    out := make(chan int)
    go func() {
        for _, n := range nums {
            out <- n
        }
        close(out)
    }()
    return out
}

// Square computes squares the work we're distributing
func Square(in <-chan int) <-chan int {
    out := make(chan int)
    go func() {
        for n := range in {
            out <- n * n
        }
        close(out)
    }()
    return out
}

// Merge combines multiple channels into one (fan-in)
func Merge(channels ...<-chan int) <-chan int {
    out := make(chan int)
    var wg sync.WaitGroup

    // Start a goroutine for each input channel
    for _, ch := range channels {
        wg.Add(1)
        go func(c <-chan int) {
            defer wg.Done()
            for n := range c {
                out <- n
            }
        }(ch)
    }

    // Close output when all inputs are done
    go func() {
        wg.Wait()
        close(out)
    }()

    return out
}

func main() {
    // Generate numbers
    numbers := Generator(1, 2, 3, 4, 5, 6, 7, 8)

    // Fan out: distribute to multiple workers
    sq1 := Square(numbers)
    sq2 := Square(numbers)
    sq3 := Square(numbers)

    // Fan in: merge results
    for result := range Merge(sq1, sq2, sq3) {
        fmt.Println("Squared:", result)
    }
}
```

### Understanding the Flow

```
Generator → [1, 2, 3, 4, 5, 6, 7, 8]
              |
        ┌─────┼─────┐
        ↓     ↓     ↓
      sq1   sq2   sq3   ← Fan Out (parallel workers)
        ↓     ↓     ↓
        └─────┴─────┘
              ↓
            Merge         ← Fan In (combine results)
              ↓
          [Results]
```

### When to Use

- CPU-bound parallel computation
- Aggregating data from multiple sources
- MapReduce-style operations

---

## Pattern 3: Pipeline

![Go blog diagram 3](/diagrams/go-blogs/concurrency-patterns/diagram-03.svg)

### The Problem

Data needs to flow through multiple processing stages. Each stage transforms the data and passes it to the next.

### The Solution

```go
// Filename: pipeline.go
package main

import "fmt"

// Stage 1: Generate numbers
func Generate(start, end int) <-chan int {
    out := make(chan int)
    go func() {
        for i := start; i <= end; i++ {
            out <- i
        }
        close(out)
    }()
    return out
}

// Stage 2: Double each number
func Double(in <-chan int) <-chan int {
    out := make(chan int)
    go func() {
        for n := range in {
            out <- n * 2
        }
        close(out)
    }()
    return out
}

// Stage 3: Filter (keep multiples of 4)
func FilterMultiplesOf4(in <-chan int) <-chan int {
    out := make(chan int)
    go func() {
        for n := range in {
            if n%4 == 0 {
                out <- n
            }
        }
        close(out)
    }()
    return out
}

// Stage 4: Format as strings
func Format(in <-chan int) <-chan string {
    out := make(chan string)
    go func() {
        for n := range in {
            out <- fmt.Sprintf("Result: %d", n)
        }
        close(out)
    }()
    return out
}

func main() {
    // Build pipeline: Generate → Double → Filter → Format
    numbers := Generate(1, 20)
    doubled := Double(numbers)
    filtered := FilterMultiplesOf4(doubled)
    formatted := Format(filtered)

    // Consume final output
    for result := range formatted {
        fmt.Println(result)
    }
}
```

### Pipeline Characteristics

- **Each stage runs concurrently**: While stage 3 processes item N, stage 2 processes item N+1
- **Backpressure**: If a stage is slow, earlier stages block, preventing unbounded memory growth
- **Composable**: Add, remove, or reorder stages easily

### When to Use

- ETL (Extract, Transform, Load) processes
- Image/video processing
- Log processing
- Any multi-step data transformation

---

## Pattern 4: Semaphore

### The Problem

You need to limit concurrent access to a resource, but a worker pool is too structured. You want dynamic limiting.

### The Solution

A buffered channel acts as a semaphore:

```go
// Filename: semaphore.go
package main

import (
    "fmt"
    "sync"
    "time"
)

// Semaphore limits concurrent operations
type Semaphore struct {
    ch chan struct{}
}

func NewSemaphore(max int) *Semaphore {
    return &Semaphore{
        ch: make(chan struct{}, max),
    }
}

func (s *Semaphore) Acquire() {
    s.ch <- struct{}{}  // Block if channel full
}

func (s *Semaphore) Release() {
    <-s.ch  // Free one slot
}

func main() {
    sem := NewSemaphore(3)  // Max 3 concurrent
    var wg sync.WaitGroup

    // Launch 10 tasks, but only 3 run at a time
    for i := 1; i <= 10; i++ {
        wg.Add(1)
        go func(id int) {
            defer wg.Done()

            sem.Acquire()
            defer sem.Release()

            fmt.Printf("Task %d starting\n", id)
            time.Sleep(500 * time.Millisecond)
            fmt.Printf("Task %d done\n", id)
        }(i)
    }

    wg.Wait()
    fmt.Println("All tasks completed")
}
```

### How It Works

- `Acquire`: Send to channel. If buffer full, block.
- `Release`: Receive from channel. Opens a slot.
- Buffer size = max concurrent operations

### Semaphore vs Worker Pool

| Semaphore | Worker Pool |
|-----------|-------------|
| Dynamic task creation | Fixed worker count |
| Simple limiting | Structured job processing |
| Ad-hoc concurrency control | Defined workflow |

---

## Pattern 5: Or Channel (First Response Wins)

### The Problem

You're waiting for multiple events. You want to act on the first one that fires.

### The Solution

```go
// Filename: or_channel.go
package main

import (
    "fmt"
    "time"
)

// Or returns a channel that closes when any input channel closes
func Or(channels ...<-chan struct{}) <-chan struct{} {
    switch len(channels) {
    case 0:
        return nil
    case 1:
        return channels[0]
    }

    orDone := make(chan struct{})

    go func() {
        defer close(orDone)

        switch len(channels) {
        case 2:
            select {
            case <-channels[0]:
            case <-channels[1]:
            }
        default:
            select {
            case <-channels[0]:
            case <-channels[1]:
            case <-channels[2]:
            case <-Or(append(channels[3:], orDone)...):
            }
        }
    }()

    return orDone
}

// After creates a channel that closes after duration
func After(d time.Duration) <-chan struct{} {
    done := make(chan struct{})
    go func() {
        time.Sleep(d)
        close(done)
    }()
    return done
}

func main() {
    start := time.Now()

    // First one wins
    <-Or(
        After(2*time.Second),
        After(3*time.Second),
        After(500*time.Millisecond),  // Winner
        After(1*time.Second),
    )

    fmt.Printf("Done after: %v\n", time.Since(start))
}
```

### Use Cases

- Timeout with multiple operations
- Cancellation from multiple sources
- Racing requests to multiple servers

---

## Pattern 6: Error Handling in Pipelines

### The Problem

Pipeline stages can fail. You need to propagate errors without stopping the entire pipeline.

### The Solution

Wrap results with errors:

```go
// Filename: error_pipeline.go
package main

import (
    "errors"
    "fmt"
)

type Result struct {
    Value int
    Err   error
}

func Process(in <-chan int) <-chan Result {
    out := make(chan Result)

    go func() {
        defer close(out)
        for n := range in {
            if n == 5 {
                out <- Result{Err: errors.New("unlucky number 5")}
                continue
            }
            out <- Result{Value: n * 2}
        }
    }()

    return out
}

func main() {
    input := make(chan int)
    go func() {
        for i := 1; i <= 10; i++ {
            input <- i
        }
        close(input)
    }()

    for result := range Process(input) {
        if result.Err != nil {
            fmt.Printf("Error: %v\n", result.Err)
            continue
        }
        fmt.Printf("Success: %d\n", result.Value)
    }
}
```

---

![Go blog diagram 4](/diagrams/go-blogs/concurrency-patterns/diagram-04.svg)

## Common Mistakes

### Mistake 1: Forgetting to Close Channels

```go
// BROKEN: Range never ends
results := make(chan int)
go func() {
    results <- 1
    results <- 2
    // Missing close(results)!
}()

for r := range results {  // Blocks forever
    fmt.Println(r)
}
```

### Mistake 2: Goroutine Leaks in Pipelines

```go
// BROKEN: No way to stop if consumer quits early
func Generate() <-chan int {
    out := make(chan int)
    go func() {
        for i := 0; ; i++ {
            out <- i  // Blocks forever if no consumer
        }
    }()
    return out
}

// CORRECT: Accept done channel for cancellation
func Generate(done <-chan struct{}) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for i := 0; ; i++ {
            select {
            case <-done:
                return
            case out <- i:
            }
        }
    }()
    return out
}
```

---

## Pattern Comparison

| Pattern | Use Case | Characteristics |
|---------|----------|-----------------|
| Worker Pool | Bounded resources | Fixed workers, job queue |
| Fan-Out/Fan-In | Parallel + aggregate | Multiple workers, merged results |
| Pipeline | Multi-stage processing | Sequential stages, concurrent execution |
| Semaphore | Dynamic limiting | Flexible, ad-hoc limiting |
| Or Channel | First response | Race multiple operations |

---

## Summary

**Key takeaways from this chapter:**

- **Worker pools bound concurrency**: Fixed workers, controlled resources

- **Fan-out/fan-in maximizes parallelism**: Distribute work, merge results

- **Pipelines chain stages**: Each stage runs concurrently, data flows through

- **Semaphores limit flexibly**: No predefined workers needed

- **Or channel races operations**: First completion wins

- **Error handling needs structure**: Wrap results with errors

- **Always close channels**: Prevents range loops from blocking

---

## Interview Questions

1. Explain the worker pool pattern. When would you use it over simply spawning a goroutine per task?

2. What is the fan-out/fan-in pattern? Draw the flow of data through such a system.

3. How do pipeline stages communicate? What happens if one stage is much slower than others?

4. Implement a semaphore using channels. Explain how it limits concurrency.

5. What is the or-channel pattern? Give a practical use case.

6. How do you handle errors in pipeline stages without stopping the entire pipeline?

7. What causes goroutine leaks in pipelines? How do you prevent them?

8. Compare semaphores and worker pools. When would you choose each?

9. How would you implement a timeout for a pipeline operation?

10. Describe how backpressure works in a pipeline system.

11. You need to fetch data from 1000 URLs with a maximum of 50 concurrent requests. Which pattern would you use?

12. How do you gracefully shut down a pipeline system with multiple stages?

13. What role does channel closing play in pipeline patterns?

14. How would you implement a rate limiter using these patterns?

15. Explain how context.Context integrates with these concurrency patterns.
