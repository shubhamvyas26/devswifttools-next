---
title: "The Bulkhead Pattern - Isolating Failures in Distributed Systems"
description: "Limiting failure impact by isolating resources and preventing cascading system-wide breakdowns."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["bulkhead-pattern", "resilience", "isolation", "fault-tolerance"]
date: "2024-02-25"
author: "DevSwiftTools"
readtime: "45"
---

# Module 25: The Bulkhead Pattern — Isolating Failures in Distributed Systems

---

## 🔥 The Problem

It's 11:47 PM on a Friday. Our e-commerce platform is humming along nicely—until someone in analytics decides to run an "urgent" report. The report query is massive: it joins five tables and scans 180 million rows. It needs database connections. Lots of them.

The report grabs 15 of our 20 database connections. It holds them for 4 minutes. Meanwhile, checkout requests are piling up. They need database connections too—but only 5 are available. The checkout queue grows. Timeouts start firing. By 11:52 PM, checkout is completely dead. Customers are abandoning carts. We're losing $47,000 per minute.

The report finally finishes at 11:51 PM. But the damage is done. The connection pool is still recovering. The checkout queue is 12,000 requests deep. It takes another 8 minutes to clear. Total damage: $520,000 in lost sales, plus the PR nightmare of social media posts about our "broken checkout."

**The report wasn't malicious. It wasn't even wrong.** It was a legitimate business request that happened to share resources with a critical path. And that sharing created a catastrophic cascade.

### Resource Exhaustion: The Silent Killer

This pattern repeats endlessly in distributed systems:

| Scenario | Shared Resource | Impact |
|----------|-----------------|--------|
| Slow API call | Thread pool | All requests blocked |
| Large file upload | Memory | OOM kills service |
| Heavy query | DB connections | Checkout fails |
| Chatty microservice | HTTP connections | Dashboard unresponsive |
| Log flood | Disk I/O | Database commits stall |

The common thread: **one operation consuming resources needed by another**. Without isolation, every part of your system can affect every other part.

### The Ship That Doesn't Sink

Ships solved this problem centuries ago. A ship's hull is divided into watertight compartments called **bulkheads**. If the hull is breached in one compartment, water floods that compartment—but the bulkheads prevent it from spreading. The ship stays afloat because the damage is **isolated**.

```
Ship without bulkheads:
┌─────────────────────────────────────────────┐
│             SINGLE COMPARTMENT              │
│   💧💧💧💧💧💧💧💧💧💧💧💧💧💧💧💧💧💧   │ ← One breach = total flood
│   💧💧💧💧💧💧💧💧💧💧💧💧💧💧💧💧💧💧   │
└─────────────────────────────────────────────┘
Result: Ship sinks

Ship with bulkheads:
┌─────────┬─────────┬─────────┬─────────┬─────────┐
│         │ 💧💧💧💧│         │         │         │
│   OK    │ 💧💧💧💧│   OK    │   OK    │   OK    │ ← Breach contained
│         │ FLOODED │         │         │         │
└─────────┴─────────┴─────────┴─────────┴─────────┘
Result: Ship stays afloat (at 80% capacity)
```

Your services need the same protection. **The bulkhead pattern isolates resources so that problems in one area can't sink the entire system.**

---

## 💡 Inspiration

### From Physical Engineering to Software

The bulkhead concept in software emerged from observing how physical systems achieve resilience:

**Ships (15th century onwards)**: Watertight compartments prevent total flooding. The Titanic actually had bulkheads—but they didn't extend high enough. Modern ships have bulkheads that reach the deck.

**Aircraft (1930s)**: Hydraulic systems are duplicated and isolated. If one hydraulic system fails, others continue operating. The Boeing 777 has three independent hydraulic systems.

**Nuclear power plants (1950s)**: Multiple containment barriers isolate radioactive materials. If one barrier fails, others prevent release. Fukushima's disaster was partly due to shared backup power.

**Electrical grids (1960s)**: Circuit breakers and load shedding isolate faults. When a line fails, others continue operating. The 2003 Northeast blackout showed what happens when isolation fails.

### The Netflix Contribution

Netflix pioneered the software bulkhead pattern in the early 2010s. Their API gateway served thousands of requests per second, calling dozens of backend services. They discovered a critical problem:

When one backend service slowed down, it consumed threads waiting for responses. Those threads were no longer available for other requests. Soon, the entire gateway was stuck waiting for one slow service, unable to serve anything.

Their solution: **Hystrix** (now in maintenance mode, succeeded by Resilience4j). Hystrix implemented:
- **Thread pool isolation**: Each service call gets its own limited thread pool
- **Semaphore isolation**: Lighter-weight concurrency limits
- **Circuit breakers**: Stop calling failing services

The key insight: **isolation must be explicit**. Shared-by-default resource pools are time bombs.

### Evolution of Isolation Patterns

| Era | Pattern | Isolation Boundary |
|-----|---------|-------------------|
| 2000s | Connection pools | Database connections |
| 2010s | Thread pool bulkheads | Service call threads |
| 2012 | Semaphore bulkheads | Concurrent execution permits |
| 2015 | Container isolation | CPU, memory, network |
| 2018 | Service mesh sidecar | Per-service resource limits |
| 2020s | Cell-based architecture | Entire customer cohorts |

---

## 🛠️ The Solution

We need a bulkhead system that:
- **Limits concurrent access** to shared resources
- **Fails fast** when capacity is exhausted (don't queue forever)
- **Provides visibility** into utilization and rejections
- **Adapts** to changing conditions
- **Prioritizes** critical operations over non-critical ones

### Solution Overview

| Component | Purpose | Key Insight |
|-----------|---------|-------------|
| **Semaphore Bulkhead** | Limits concurrent executions | Lightweight, no thread overhead |
| **Thread Pool Bulkhead** | Isolates work into dedicated threads | True isolation, higher overhead |
| **Connection Pool Bulkhead** | Separate pools per workload | Prevents connection exhaustion |
| **HTTP Client Bulkhead** | Per-service connection limits | Prevents slow services from consuming all connections |
| **Priority Bulkhead** | Prefers important work | Critical path survives under load |
| **Adaptive Bulkhead** | Adjusts capacity dynamically | Responds to performance changes |

---

## 🔍 Detailed Explanation

### Part 1: Semaphore Bulkhead — The Foundation

A semaphore bulkhead limits how many operations can execute concurrently. It's like a nightclub bouncer: only N people inside at once, everyone else waits or leaves.

```go
package bulkhead

import (
    "context"
    "errors"
    "sync"
    "sync/atomic"
    "time"
)

// Common errors returned by bulkheads.
var (
    // ErrBulkheadFull indicates the bulkhead has no capacity available.
    // The caller should either retry later or fail the operation.
    ErrBulkheadFull = errors.New("bulkhead: capacity exhausted")

    // ErrBulkheadTimeout indicates the caller waited too long for capacity.
    ErrBulkheadTimeout = errors.New("bulkhead: timeout waiting for capacity")
)

// Bulkhead limits concurrent access to a resource or operation.
// It uses a semaphore pattern: acquire a permit before executing,
// release it afterward. If no permits are available, callers either
// wait (up to a timeout) or receive an error.
//
// Why use a bulkhead?
// - Prevent one slow operation from consuming all available resources
// - Isolate failures so they don't cascade to other operations
// - Provide back-pressure when downstream systems are overloaded
// - Protect shared resources (connections, threads, memory) from exhaustion
type Bulkhead struct {
    name string

    // maxConcurrent is the maximum number of concurrent executions allowed.
    // This is the "size" of the bulkhead compartment.
    maxConcurrent int

    // waitTimeout is how long a caller will wait for capacity before
    // giving up. Set to 0 for "fail fast" behavior (no waiting).
    waitTimeout time.Duration

    // semaphore is a buffered channel used as a counting semaphore.
    // Sending to it "acquires" a permit; receiving "releases" it.
    // The buffer size equals maxConcurrent.
    semaphore chan struct{}

    // Metrics
    activeCount   int64 // Currently executing operations
    waitingCount  int64 // Operations waiting for capacity
    successCount  int64 // Successfully executed operations
    rejectedCount int64 // Operations rejected due to capacity
    timeoutCount  int64 // Operations that timed out waiting

    // State tracking
    mu       sync.RWMutex
    isClosed bool
}

// Config configures a bulkhead's behavior.
type Config struct {
    // Name identifies this bulkhead in logs and metrics.
    Name string

    // MaxConcurrent is the maximum simultaneous executions.
    // Choose based on:
    // - Downstream service capacity
    // - Resource consumption per operation
    // - Acceptable queue depth during bursts
    MaxConcurrent int

    // WaitTimeout is how long to wait for capacity.
    // 0 means fail immediately if at capacity.
    // Set based on acceptable latency for the operation.
    WaitTimeout time.Duration
}

// DefaultConfig returns a reasonable default configuration.
// You should adjust MaxConcurrent based on your specific resource.
func DefaultConfig(name string) Config {
    return Config{
        Name:          name,
        MaxConcurrent: 25,
        WaitTimeout:   100 * time.Millisecond,
    }
}

// New creates a new bulkhead with the given configuration.
func New(cfg Config) *Bulkhead {
    if cfg.MaxConcurrent <= 0 {
        cfg.MaxConcurrent = 25
    }

    return &Bulkhead{
        name:          cfg.Name,
        maxConcurrent: cfg.MaxConcurrent,
        waitTimeout:   cfg.WaitTimeout,
        semaphore:     make(chan struct{}, cfg.MaxConcurrent),
    }
}

// Execute runs the given function within the bulkhead's limits.
// If the bulkhead is at capacity, it either waits (up to WaitTimeout)
// or returns ErrBulkheadFull/ErrBulkheadTimeout.
//
// The context can be used to cancel the wait or the execution.
// If ctx is canceled while waiting, the context error is returned.
// If ctx is canceled during execution, that's handled by fn.
func (b *Bulkhead) Execute(ctx context.Context, fn func() error) error {
    // Check if bulkhead is closed
    b.mu.RLock()
    if b.isClosed {
        b.mu.RUnlock()
        return errors.New("bulkhead: closed")
    }
    b.mu.RUnlock()

    // Try to acquire capacity
    if err := b.acquire(ctx); err != nil {
        return err
    }
    // Ensure we release capacity even if fn panics
    defer b.release()

    // Execute the function
    err := fn()

    if err == nil {
        atomic.AddInt64(&b.successCount, 1)
    }

    return err
}

// acquire attempts to get a permit from the semaphore.
// It respects both the bulkhead's wait timeout and the context.
func (b *Bulkhead) acquire(ctx context.Context) error {
    // Track waiting
    atomic.AddInt64(&b.waitingCount, 1)
    defer atomic.AddInt64(&b.waitingCount, -1)

    // Determine timeout
    var timeoutCh <-chan time.Time
    if b.waitTimeout > 0 {
        timer := time.NewTimer(b.waitTimeout)
        defer timer.Stop()
        timeoutCh = timer.C
    }

    // Try to acquire immediately (non-blocking check)
    select {
    case b.semaphore <- struct{}{}:
        // Got capacity immediately
        atomic.AddInt64(&b.activeCount, 1)
        return nil
    default:
        // At capacity, need to wait
    }

    // Fail fast if no wait timeout configured
    if b.waitTimeout == 0 {
        atomic.AddInt64(&b.rejectedCount, 1)
        return ErrBulkheadFull
    }

    // Wait for capacity with timeout
    select {
    case b.semaphore <- struct{}{}:
        // Got capacity
        atomic.AddInt64(&b.activeCount, 1)
        return nil

    case <-timeoutCh:
        // Timeout waiting for capacity
        atomic.AddInt64(&b.timeoutCount, 1)
        return ErrBulkheadTimeout

    case <-ctx.Done():
        // Context canceled
        atomic.AddInt64(&b.rejectedCount, 1)
        return ctx.Err()
    }
}

// release returns a permit to the semaphore.
func (b *Bulkhead) release() {
    atomic.AddInt64(&b.activeCount, -1)
    <-b.semaphore
}

// TryExecute attempts to execute immediately without waiting.
// Returns ErrBulkheadFull if no capacity is available.
// Use this for "fail fast" scenarios where waiting is not acceptable.
func (b *Bulkhead) TryExecute(ctx context.Context, fn func() error) error {
    // Check if bulkhead is closed
    b.mu.RLock()
    if b.isClosed {
        b.mu.RUnlock()
        return errors.New("bulkhead: closed")
    }
    b.mu.RUnlock()

    // Try to acquire without waiting
    select {
    case b.semaphore <- struct{}{}:
        atomic.AddInt64(&b.activeCount, 1)
        defer b.release()

        err := fn()
        if err == nil {
            atomic.AddInt64(&b.successCount, 1)
        }
        return err

    default:
        atomic.AddInt64(&b.rejectedCount, 1)
        return ErrBulkheadFull
    }
}

// Stats contains bulkhead statistics for monitoring.
type Stats struct {
    Name          string
    MaxConcurrent int
    Active        int64   // Currently executing
    Waiting       int64   // Waiting for capacity
    Successful    int64   // Total successful executions
    Rejected      int64   // Rejected due to capacity
    Timedout      int64   // Timed out waiting
    Utilization   float64 // Active / MaxConcurrent
}

// Stats returns current bulkhead statistics.
func (b *Bulkhead) Stats() Stats {
    active := atomic.LoadInt64(&b.activeCount)
    return Stats{
        Name:          b.name,
        MaxConcurrent: b.maxConcurrent,
        Active:        active,
        Waiting:       atomic.LoadInt64(&b.waitingCount),
        Successful:    atomic.LoadInt64(&b.successCount),
        Rejected:      atomic.LoadInt64(&b.rejectedCount),
        Timedout:      atomic.LoadInt64(&b.timeoutCount),
        Utilization:   float64(active) / float64(b.maxConcurrent),
    }
}

// Close shuts down the bulkhead. Subsequent Execute calls will fail.
// Already-executing operations are allowed to complete.
func (b *Bulkhead) Close() {
    b.mu.Lock()
    b.isClosed = true
    b.mu.Unlock()
}

// AvailableCapacity returns the number of permits currently available.
func (b *Bulkhead) AvailableCapacity() int {
    return b.maxConcurrent - int(atomic.LoadInt64(&b.activeCount))
}
```

### Part 2: Thread Pool Bulkhead — True Isolation

Semaphore bulkheads limit concurrency but execute work on the caller's goroutine. Thread pool bulkheads provide **true isolation** by executing work on dedicated goroutines:

```go
package bulkhead

import (
    "context"
    "errors"
    "sync"
    "sync/atomic"
    "time"
)

// ThreadPoolBulkhead provides isolation using a dedicated pool of worker
// goroutines. Unlike semaphore bulkheads, work executes on pool-owned
// goroutines, providing true isolation from the caller.
//
// Benefits over semaphore bulkheads:
// - Caller's goroutine isn't tied up during execution
// - Easier to implement timeouts (cancel the context)
// - Can set goroutine-local state (though rarely needed in Go)
//
// Drawbacks:
// - Higher overhead (goroutine scheduling, channel communication)
// - Queue can grow large if work is slow
// - More complex shutdown semantics
type ThreadPoolBulkhead struct {
    name       string
    numWorkers int
    queueSize  int

    // workQueue holds pending work items.
    // Workers pull from this queue.
    workQueue chan *workItem

    // workerWg tracks active workers for graceful shutdown.
    workerWg sync.WaitGroup

    // Metrics
    activeCount    int64
    queuedCount    int64
    completedCount int64
    rejectedCount  int64

    // State
    mu       sync.RWMutex
    running  bool
    closeCh  chan struct{}
}

// workItem represents a unit of work submitted to the pool.
type workItem struct {
    ctx      context.Context
    fn       func() error
    resultCh chan error
}

// ThreadPoolConfig configures a thread pool bulkhead.
type ThreadPoolConfig struct {
    Name string

    // NumWorkers is the number of worker goroutines.
    // This is the maximum parallelism for this bulkhead.
    NumWorkers int

    // QueueSize is the maximum pending work items.
    // When the queue is full, new submissions are rejected.
    // Set to 0 for "fail fast" (no queueing beyond workers).
    QueueSize int
}

// NewThreadPool creates a thread pool bulkhead and starts workers.
func NewThreadPool(cfg ThreadPoolConfig) *ThreadPoolBulkhead {
    if cfg.NumWorkers <= 0 {
        cfg.NumWorkers = 10
    }
    if cfg.QueueSize < 0 {
        cfg.QueueSize = 0
    }

    tp := &ThreadPoolBulkhead{
        name:       cfg.Name,
        numWorkers: cfg.NumWorkers,
        queueSize:  cfg.QueueSize,
        workQueue:  make(chan *workItem, cfg.NumWorkers+cfg.QueueSize),
        running:    true,
        closeCh:    make(chan struct{}),
    }

    // Start workers
    for i := 0; i < cfg.NumWorkers; i++ {
        tp.workerWg.Add(1)
        go tp.worker(i)
    }

    return tp
}

// worker is the main loop for a pool worker.
// It pulls work from the queue and executes it.
func (tp *ThreadPoolBulkhead) worker(id int) {
    defer tp.workerWg.Done()

    for {
        select {
        case <-tp.closeCh:
            // Pool is shutting down
            return

        case item, ok := <-tp.workQueue:
            if !ok {
                // Queue closed
                return
            }

            // Decrement queued, increment active
            atomic.AddInt64(&tp.queuedCount, -1)
            atomic.AddInt64(&tp.activeCount, 1)

            // Execute the work
            var err error

            // Check if context is already canceled
            select {
            case <-item.ctx.Done():
                err = item.ctx.Err()
            default:
                err = item.fn()
            }

            // Send result (non-blocking in case caller gave up)
            select {
            case item.resultCh <- err:
            default:
            }

            atomic.AddInt64(&tp.activeCount, -1)
            atomic.AddInt64(&tp.completedCount, 1)
        }
    }
}

// Execute submits work to the pool and waits for completion.
// Returns ErrBulkheadFull if the queue is full.
// Returns ctx.Err() if the context is canceled before completion.
func (tp *ThreadPoolBulkhead) Execute(ctx context.Context, fn func() error) error {
    tp.mu.RLock()
    if !tp.running {
        tp.mu.RUnlock()
        return errors.New("thread pool: closed")
    }
    tp.mu.RUnlock()

    item := &workItem{
        ctx:      ctx,
        fn:       fn,
        resultCh: make(chan error, 1),
    }

    // Try to submit to queue
    select {
    case tp.workQueue <- item:
        atomic.AddInt64(&tp.queuedCount, 1)

    default:
        // Queue is full
        atomic.AddInt64(&tp.rejectedCount, 1)
        return ErrBulkheadFull
    }

    // Wait for result or context cancellation
    select {
    case err := <-item.resultCh:
        return err

    case <-ctx.Done():
        // We can't remove the item from the queue, but we can
        // return immediately. The worker will see the canceled
        // context when it processes the item.
        return ctx.Err()
    }
}

// Submit submits work without waiting for completion.
// Returns a channel that will receive the result.
// Returns nil and ErrBulkheadFull if the queue is full.
func (tp *ThreadPoolBulkhead) Submit(ctx context.Context, fn func() error) (<-chan error, error) {
    tp.mu.RLock()
    if !tp.running {
        tp.mu.RUnlock()
        return nil, errors.New("thread pool: closed")
    }
    tp.mu.RUnlock()

    item := &workItem{
        ctx:      ctx,
        fn:       fn,
        resultCh: make(chan error, 1),
    }

    select {
    case tp.workQueue <- item:
        atomic.AddInt64(&tp.queuedCount, 1)
        return item.resultCh, nil

    default:
        atomic.AddInt64(&tp.rejectedCount, 1)
        return nil, ErrBulkheadFull
    }
}

// ThreadPoolStats contains thread pool statistics.
type ThreadPoolStats struct {
    Name       string
    NumWorkers int
    QueueSize  int
    Active     int64   // Currently executing
    Queued     int64   // Waiting in queue
    Completed  int64   // Total completed
    Rejected   int64   // Rejected (queue full)
    QueueUtil  float64 // Queued / QueueSize
}

// Stats returns current pool statistics.
func (tp *ThreadPoolBulkhead) Stats() ThreadPoolStats {
    queued := atomic.LoadInt64(&tp.queuedCount)
    queueUtil := float64(0)
    if tp.queueSize > 0 {
        queueUtil = float64(queued) / float64(tp.queueSize)
    }

    return ThreadPoolStats{
        Name:       tp.name,
        NumWorkers: tp.numWorkers,
        QueueSize:  tp.queueSize,
        Active:     atomic.LoadInt64(&tp.activeCount),
        Queued:     queued,
        Completed:  atomic.LoadInt64(&tp.completedCount),
        Rejected:   atomic.LoadInt64(&tp.rejectedCount),
        QueueUtil:  queueUtil,
    }
}

// Shutdown gracefully stops the pool.
// It stops accepting new work and waits for existing work to complete.
// The timeout limits how long to wait for workers to finish.
func (tp *ThreadPoolBulkhead) Shutdown(timeout time.Duration) error {
    tp.mu.Lock()
    if !tp.running {
        tp.mu.Unlock()
        return nil
    }
    tp.running = false
    tp.mu.Unlock()

    // Signal workers to stop
    close(tp.closeCh)

    // Wait for workers with timeout
    done := make(chan struct{})
    go func() {
        tp.workerWg.Wait()
        close(done)
    }()

    select {
    case <-done:
        return nil
    case <-time.After(timeout):
        return errors.New("thread pool: shutdown timeout")
    }
}
```

### Part 3: Service-Level Bulkheads — Organizing Isolation

In real systems, you need multiple bulkheads for different operations. A registry manages them:

```go
package bulkhead

import (
    "context"
    "fmt"
    "sync"
)

// Registry manages multiple named bulkheads.
// Use this to organize bulkheads by operation type, downstream service,
// or any other logical grouping that makes sense for your system.
type Registry struct {
    bulkheads     map[string]*Bulkhead
    threadPools   map[string]*ThreadPoolBulkhead

    mu sync.RWMutex
}

// NewRegistry creates an empty bulkhead registry.
func NewRegistry() *Registry {
    return &Registry{
        bulkheads:   make(map[string]*Bulkhead),
        threadPools: make(map[string]*ThreadPoolBulkhead),
    }
}

// RegisterBulkhead registers a semaphore bulkhead.
// Overwrites any existing bulkhead with the same name.
func (r *Registry) RegisterBulkhead(name string, cfg Config) *Bulkhead {
    cfg.Name = name
    b := New(cfg)

    r.mu.Lock()
    r.bulkheads[name] = b
    r.mu.Unlock()

    return b
}

// RegisterThreadPool registers a thread pool bulkhead.
func (r *Registry) RegisterThreadPool(name string, cfg ThreadPoolConfig) *ThreadPoolBulkhead {
    cfg.Name = name
    tp := NewThreadPool(cfg)

    r.mu.Lock()
    r.threadPools[name] = tp
    r.mu.Unlock()

    return tp
}

// Execute runs a function in the named semaphore bulkhead.
// If the bulkhead doesn't exist, executes without isolation.
func (r *Registry) Execute(ctx context.Context, name string, fn func() error) error {
    r.mu.RLock()
    b, exists := r.bulkheads[name]
    r.mu.RUnlock()

    if !exists {
        // No bulkhead registered—execute directly
        // Consider logging a warning here
        return fn()
    }

    return b.Execute(ctx, fn)
}

// ExecuteInPool runs a function in the named thread pool.
func (r *Registry) ExecuteInPool(ctx context.Context, name string, fn func() error) error {
    r.mu.RLock()
    tp, exists := r.threadPools[name]
    r.mu.RUnlock()

    if !exists {
        return fn()
    }

    return tp.Execute(ctx, fn)
}

// AllStats returns statistics for all registered bulkheads.
func (r *Registry) AllStats() map[string]interface{} {
    r.mu.RLock()
    defer r.mu.RUnlock()

    stats := make(map[string]interface{})

    for name, b := range r.bulkheads {
        stats[name] = b.Stats()
    }

    for name, tp := range r.threadPools {
        stats[name] = tp.Stats()
    }

    return stats
}

// Close shuts down all bulkheads.
func (r *Registry) Close() {
    r.mu.Lock()
    defer r.mu.Unlock()

    for _, b := range r.bulkheads {
        b.Close()
    }

    for _, tp := range r.threadPools {
        tp.Shutdown(5 * time.Second)
    }
}

// -------------------------------------------------------------------
// Example: Service with organized bulkheads
// -------------------------------------------------------------------

// OrderService demonstrates bulkhead organization by operation type.
type OrderService struct {
    registry *Registry
    db       Database // Placeholder for actual DB
}

func NewOrderService(db Database) *OrderService {
    svc := &OrderService{
        registry: NewRegistry(),
        db:       db,
    }

    // Critical path: high concurrency for checkout
    svc.registry.RegisterBulkhead("checkout", Config{
        MaxConcurrent: 100,
        WaitTimeout:   50 * time.Millisecond, // Fail fast for checkout
    })

    // Order lookup: medium concurrency
    svc.registry.RegisterBulkhead("order-lookup", Config{
        MaxConcurrent: 50,
        WaitTimeout:   200 * time.Millisecond,
    })

    // Bulk operations: limited concurrency
    svc.registry.RegisterBulkhead("bulk-export", Config{
        MaxConcurrent: 5,
        WaitTimeout:   5 * time.Second, // Willing to wait for bulk ops
    })

    // Background processing: thread pool for true isolation
    svc.registry.RegisterThreadPool("background-jobs", ThreadPoolConfig{
        NumWorkers: 10,
        QueueSize:  1000,
    })

    return svc
}

// ProcessCheckout is the critical path—high priority, fail fast.
func (svc *OrderService) ProcessCheckout(ctx context.Context, order *Order) error {
    return svc.registry.Execute(ctx, "checkout", func() error {
        // Validate inventory
        // Process payment
        // Create order
        return svc.db.CreateOrder(ctx, order)
    })
}

// GetOrder is a read operation—medium priority.
func (svc *OrderService) GetOrder(ctx context.Context, orderID string) (*Order, error) {
    var order *Order
    err := svc.registry.Execute(ctx, "order-lookup", func() error {
        var err error
        order, err = svc.db.GetOrder(ctx, orderID)
        return err
    })
    return order, err
}

// ExportOrders is a bulk operation—low priority, limited concurrency.
func (svc *OrderService) ExportOrders(ctx context.Context, filter ExportFilter) ([]Order, error) {
    var orders []Order
    err := svc.registry.Execute(ctx, "bulk-export", func() error {
        var err error
        orders, err = svc.db.ExportOrders(ctx, filter)
        return err
    })
    return orders, err
}

// ProcessRefundAsync queues background work.
func (svc *OrderService) ProcessRefundAsync(ctx context.Context, orderID string) error {
    resultCh, err := svc.registry.threadPools["background-jobs"].Submit(ctx, func() error {
        return svc.processRefund(context.Background(), orderID)
    })

    if err != nil {
        return fmt.Errorf("failed to queue refund: %w", err)
    }

    // Don't wait for result—it's async
    _ = resultCh
    return nil
}

// Placeholder types
type Database interface {
    CreateOrder(context.Context, *Order) error
    GetOrder(context.Context, string) (*Order, error)
    ExportOrders(context.Context, ExportFilter) ([]Order, error)
}
type Order struct{}
type ExportFilter struct{}
```

### Part 4: Connection Pool Bulkheads — Isolating Database Access

Database connections are precious. Isolate them by workload type:

```go
package bulkhead

import (
    "context"
    "database/sql"
    "fmt"
    "sync"
    "time"
)

// ConnectionPoolManager manages isolated database connection pools.
// Each pool serves a specific workload type, preventing one workload
// from exhausting connections needed by another.
type ConnectionPoolManager struct {
    pools map[string]*ManagedPool
    mu    sync.RWMutex
}

// ManagedPool wraps a database connection pool with monitoring.
type ManagedPool struct {
    Name   string
    DB     *sql.DB
    config PoolConfig
}

// PoolConfig configures a connection pool.
type PoolConfig struct {
    // DSN is the database connection string.
    DSN string

    // MaxOpen is the maximum number of open connections.
    // This is the primary isolation boundary.
    MaxOpen int

    // MaxIdle is the maximum number of idle connections to keep.
    MaxIdle int

    // MaxLifetime is the maximum time a connection can be reused.
    MaxLifetime time.Duration

    // MaxIdleTime is the maximum time a connection can be idle.
    MaxIdleTime time.Duration
}

// NewConnectionPoolManager creates a connection pool manager.
func NewConnectionPoolManager() *ConnectionPoolManager {
    return &ConnectionPoolManager{
        pools: make(map[string]*ManagedPool),
    }
}

// RegisterPool creates and registers a named connection pool.
func (cpm *ConnectionPoolManager) RegisterPool(name string, cfg PoolConfig) error {
    db, err := sql.Open("postgres", cfg.DSN)
    if err != nil {
        return fmt.Errorf("failed to open database: %w", err)
    }

    // Configure the pool
    db.SetMaxOpenConns(cfg.MaxOpen)
    db.SetMaxIdleConns(cfg.MaxIdle)
    db.SetConnMaxLifetime(cfg.MaxLifetime)
    db.SetConnMaxIdleTime(cfg.MaxIdleTime)

    // Verify connectivity
    ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
    defer cancel()

    if err := db.PingContext(ctx); err != nil {
        db.Close()
        return fmt.Errorf("failed to ping database: %w", err)
    }

    pool := &ManagedPool{
        Name:   name,
        DB:     db,
        config: cfg,
    }

    cpm.mu.Lock()
    cpm.pools[name] = pool
    cpm.mu.Unlock()

    return nil
}

// GetPool returns the named connection pool.
func (cpm *ConnectionPoolManager) GetPool(name string) (*sql.DB, error) {
    cpm.mu.RLock()
    pool, exists := cpm.pools[name]
    cpm.mu.RUnlock()

    if !exists {
        return nil, fmt.Errorf("pool %q not found", name)
    }

    return pool.DB, nil
}

// PoolStats contains connection pool statistics.
type PoolStats struct {
    Name        string
    MaxOpen     int
    Open        int   // Current open connections
    InUse       int   // Connections currently in use
    Idle        int   // Idle connections
    WaitCount   int64 // Total waits for a connection
    WaitTime    time.Duration // Total time spent waiting
    MaxIdleClosed int64 // Connections closed due to MaxIdleConns
    MaxLifetimeClosed int64 // Connections closed due to MaxLifetime
}

// Stats returns statistics for the named pool.
func (cpm *ConnectionPoolManager) Stats(name string) (PoolStats, error) {
    cpm.mu.RLock()
    pool, exists := cpm.pools[name]
    cpm.mu.RUnlock()

    if !exists {
        return PoolStats{}, fmt.Errorf("pool %q not found", name)
    }

    dbStats := pool.DB.Stats()
    return PoolStats{
        Name:              name,
        MaxOpen:           dbStats.MaxOpenConnections,
        Open:              dbStats.OpenConnections,
        InUse:             dbStats.InUse,
        Idle:              dbStats.Idle,
        WaitCount:         dbStats.WaitCount,
        WaitTime:          dbStats.WaitDuration,
        MaxIdleClosed:     dbStats.MaxIdleClosed,
        MaxLifetimeClosed: dbStats.MaxLifetimeClosed,
    }, nil
}

// AllStats returns statistics for all pools.
func (cpm *ConnectionPoolManager) AllStats() map[string]PoolStats {
    cpm.mu.RLock()
    defer cpm.mu.RUnlock()

    stats := make(map[string]PoolStats)
    for name, pool := range cpm.pools {
        dbStats := pool.DB.Stats()
        stats[name] = PoolStats{
            Name:              name,
            MaxOpen:           dbStats.MaxOpenConnections,
            Open:              dbStats.OpenConnections,
            InUse:             dbStats.InUse,
            Idle:              dbStats.Idle,
            WaitCount:         dbStats.WaitCount,
            WaitTime:          dbStats.WaitDuration,
            MaxIdleClosed:     dbStats.MaxIdleClosed,
            MaxLifetimeClosed: dbStats.MaxLifetimeClosed,
        }
    }
    return stats
}

// Close closes all connection pools.
func (cpm *ConnectionPoolManager) Close() error {
    cpm.mu.Lock()
    defer cpm.mu.Unlock()

    var errs []error
    for name, pool := range cpm.pools {
        if err := pool.DB.Close(); err != nil {
            errs = append(errs, fmt.Errorf("failed to close pool %q: %w", name, err))
        }
    }

    if len(errs) > 0 {
        return fmt.Errorf("errors closing pools: %v", errs)
    }
    return nil
}

// -------------------------------------------------------------------
// Example: E-commerce service with isolated database pools
// -------------------------------------------------------------------

func SetupDatabasePools() (*ConnectionPoolManager, error) {
    cpm := NewConnectionPoolManager()

    // Critical operations: high capacity, short connections
    err := cpm.RegisterPool("critical", PoolConfig{
        DSN:         "postgres://user:pass@primary:5432/shop",
        MaxOpen:     50, // High capacity for checkout, cart, etc.
        MaxIdle:     25,
        MaxLifetime: 5 * time.Minute,
        MaxIdleTime: 1 * time.Minute,
    })
    if err != nil {
        return nil, fmt.Errorf("critical pool: %w", err)
    }

    // Read replicas for queries
    err = cpm.RegisterPool("read-replica", PoolConfig{
        DSN:         "postgres://user:pass@replica:5432/shop",
        MaxOpen:     30, // For product listings, search, etc.
        MaxIdle:     15,
        MaxLifetime: 10 * time.Minute,
        MaxIdleTime: 2 * time.Minute,
    })
    if err != nil {
        return nil, fmt.Errorf("read-replica pool: %w", err)
    }

    // Analytics: low capacity, long-running queries
    err = cpm.RegisterPool("analytics", PoolConfig{
        DSN:         "postgres://user:pass@analytics:5432/shop",
        MaxOpen:     5, // Very limited—analytics shouldn't affect operations
        MaxIdle:     2,
        MaxLifetime: 30 * time.Minute,
        MaxIdleTime: 5 * time.Minute,
    })
    if err != nil {
        return nil, fmt.Errorf("analytics pool: %w", err)
    }

    // Bulk operations: limited capacity
    err = cpm.RegisterPool("bulk", PoolConfig{
        DSN:         "postgres://user:pass@primary:5432/shop",
        MaxOpen:     3, // Prevent bulk ops from affecting critical path
        MaxIdle:     1,
        MaxLifetime: 15 * time.Minute,
        MaxIdleTime: 2 * time.Minute,
    })
    if err != nil {
        return nil, fmt.Errorf("bulk pool: %w", err)
    }

    return cpm, nil
}
```

### Part 5: Priority Bulkhead — Protecting Critical Operations

When under pressure, we want to prioritize important work over less important work:

```go
package bulkhead

import (
    "container/heap"
    "context"
    "errors"
    "sync"
    "sync/atomic"
    "time"
)

// Priority levels for work items.
type Priority int

const (
    PriorityLow Priority = iota
    PriorityNormal
    PriorityHigh
    PriorityCritical
)

func (p Priority) String() string {
    switch p {
    case PriorityLow:
        return "low"
    case PriorityNormal:
        return "normal"
    case PriorityHigh:
        return "high"
    case PriorityCritical:
        return "critical"
    default:
        return "unknown"
    }
}

// PriorityBulkhead processes work by priority.
// Higher priority work is processed before lower priority work.
// This ensures critical operations succeed even under heavy load.
type PriorityBulkhead struct {
    name          string
    maxConcurrent int

    // Work queues by priority
    queues     [4]chan *priorityWorkItem // One channel per priority level
    queueSizes [4]int

    // Semaphore for concurrent execution limit
    semaphore chan struct{}

    // Workers
    workerWg  sync.WaitGroup
    closeCh   chan struct{}
    running   bool
    mu        sync.Mutex

    // Metrics
    metrics [4]*priorityMetrics // Per-priority metrics
}

type priorityWorkItem struct {
    priority  Priority
    ctx       context.Context
    fn        func() error
    resultCh  chan error
    queuedAt  time.Time
}

type priorityMetrics struct {
    completed int64
    rejected  int64
    totalWait int64 // Total wait time in milliseconds
}

// PriorityConfig configures a priority bulkhead.
type PriorityConfig struct {
    Name          string
    MaxConcurrent int

    // Queue sizes per priority level.
    // Higher priority queues can be smaller (processed quickly).
    CriticalQueueSize int
    HighQueueSize     int
    NormalQueueSize   int
    LowQueueSize      int
}

// NewPriorityBulkhead creates a priority bulkhead.
func NewPriorityBulkhead(cfg PriorityConfig) *PriorityBulkhead {
    if cfg.MaxConcurrent <= 0 {
        cfg.MaxConcurrent = 25
    }
    if cfg.CriticalQueueSize <= 0 {
        cfg.CriticalQueueSize = 10
    }
    if cfg.HighQueueSize <= 0 {
        cfg.HighQueueSize = 25
    }
    if cfg.NormalQueueSize <= 0 {
        cfg.NormalQueueSize = 50
    }
    if cfg.LowQueueSize <= 0 {
        cfg.LowQueueSize = 100
    }

    pb := &PriorityBulkhead{
        name:          cfg.Name,
        maxConcurrent: cfg.MaxConcurrent,
        semaphore:     make(chan struct{}, cfg.MaxConcurrent),
        closeCh:       make(chan struct{}),
        running:       true,
        queueSizes:    [4]int{cfg.LowQueueSize, cfg.NormalQueueSize, cfg.HighQueueSize, cfg.CriticalQueueSize},
    }

    // Initialize queues and metrics
    for i := 0; i < 4; i++ {
        pb.queues[i] = make(chan *priorityWorkItem, pb.queueSizes[i])
        pb.metrics[i] = &priorityMetrics{}
    }

    // Start workers
    for i := 0; i < cfg.MaxConcurrent; i++ {
        pb.workerWg.Add(1)
        go pb.worker()
    }

    return pb
}

// worker processes work from the priority queues.
// It always checks higher priority queues first.
func (pb *PriorityBulkhead) worker() {
    defer pb.workerWg.Done()

    for {
        // Priority order: Critical > High > Normal > Low
        var item *priorityWorkItem

        // Try each priority level, highest first
        select {
        case <-pb.closeCh:
            return
        case item = <-pb.queues[PriorityCritical]:
        default:
            select {
            case <-pb.closeCh:
                return
            case item = <-pb.queues[PriorityCritical]:
            case item = <-pb.queues[PriorityHigh]:
            default:
                select {
                case <-pb.closeCh:
                    return
                case item = <-pb.queues[PriorityCritical]:
                case item = <-pb.queues[PriorityHigh]:
                case item = <-pb.queues[PriorityNormal]:
                default:
                    select {
                    case <-pb.closeCh:
                        return
                    case item = <-pb.queues[PriorityCritical]:
                    case item = <-pb.queues[PriorityHigh]:
                    case item = <-pb.queues[PriorityNormal]:
                    case item = <-pb.queues[PriorityLow]:
                    }
                }
            }
        }

        if item == nil {
            continue
        }

        // Track queue wait time
        waitTime := time.Since(item.queuedAt)
        atomic.AddInt64(&pb.metrics[item.priority].totalWait, waitTime.Milliseconds())

        // Acquire execution slot
        pb.semaphore <- struct{}{}

        // Execute
        var err error
        select {
        case <-item.ctx.Done():
            err = item.ctx.Err()
        default:
            err = item.fn()
        }

        // Release slot
        <-pb.semaphore

        // Send result
        select {
        case item.resultCh <- err:
        default:
        }

        atomic.AddInt64(&pb.metrics[item.priority].completed, 1)
    }
}

// Execute submits work at the given priority and waits for completion.
func (pb *PriorityBulkhead) Execute(ctx context.Context, priority Priority, fn func() error) error {
    pb.mu.Lock()
    if !pb.running {
        pb.mu.Unlock()
        return errors.New("priority bulkhead: closed")
    }
    pb.mu.Unlock()

    item := &priorityWorkItem{
        priority:  priority,
        ctx:       ctx,
        fn:        fn,
        resultCh:  make(chan error, 1),
        queuedAt:  time.Now(),
    }

    // Try to queue
    select {
    case pb.queues[priority] <- item:
        // Queued successfully

    default:
        // Queue full
        atomic.AddInt64(&pb.metrics[priority].rejected, 1)
        return ErrBulkheadFull
    }

    // Wait for result
    select {
    case err := <-item.resultCh:
        return err
    case <-ctx.Done():
        return ctx.Err()
    }
}

// PriorityStats contains per-priority statistics.
type PriorityStats struct {
    Priority    string
    Completed   int64
    Rejected    int64
    Queued      int
    QueueSize   int
    AvgWaitMs   float64
}

// Stats returns statistics for all priority levels.
func (pb *PriorityBulkhead) Stats() []PriorityStats {
    stats := make([]PriorityStats, 4)

    for i := 0; i < 4; i++ {
        completed := atomic.LoadInt64(&pb.metrics[i].completed)
        totalWait := atomic.LoadInt64(&pb.metrics[i].totalWait)

        avgWait := float64(0)
        if completed > 0 {
            avgWait = float64(totalWait) / float64(completed)
        }

        stats[i] = PriorityStats{
            Priority:  Priority(i).String(),
            Completed: completed,
            Rejected:  atomic.LoadInt64(&pb.metrics[i].rejected),
            Queued:    len(pb.queues[i]),
            QueueSize: pb.queueSizes[i],
            AvgWaitMs: avgWait,
        }
    }

    return stats
}

// Shutdown gracefully stops the bulkhead.
func (pb *PriorityBulkhead) Shutdown(timeout time.Duration) error {
    pb.mu.Lock()
    if !pb.running {
        pb.mu.Unlock()
        return nil
    }
    pb.running = false
    pb.mu.Unlock()

    close(pb.closeCh)

    done := make(chan struct{})
    go func() {
        pb.workerWg.Wait()
        close(done)
    }()

    select {
    case <-done:
        return nil
    case <-time.After(timeout):
        return errors.New("priority bulkhead: shutdown timeout")
    }
}
```

### Part 6: Adaptive Bulkhead — Dynamic Capacity

Static bulkhead sizes are guesses. Adaptive bulkheads adjust based on actual performance:

```go
package bulkhead

import (
    "context"
    "math"
    "sync"
    "sync/atomic"
    "time"
)

// AdaptiveBulkhead dynamically adjusts its capacity based on
// measured latency and error rates. When performance degrades,
// it reduces capacity to prevent overload. When performance
// improves, it increases capacity to maximize throughput.
type AdaptiveBulkhead struct {
    name string

    // Capacity bounds
    minCapacity int
    maxCapacity int

    // Current effective bulkhead
    current     *Bulkhead
    currentCap  int
    mu          sync.RWMutex

    // Performance targets
    targetLatencyP99 time.Duration
    maxErrorRate     float64

    // Measurements
    latencyWindow *SlidingWindowDuration
    errorWindow   *SlidingWindowFloat

    // Adjustment parameters
    adjustInterval time.Duration
    increaseRatio  float64 // e.g., 1.1 for 10% increase
    decreaseRatio  float64 // e.g., 0.8 for 20% decrease

    // Control
    closeCh chan struct{}
    closed  bool
}

// SlidingWindowDuration tracks duration values over a sliding window.
type SlidingWindowDuration struct {
    values []time.Duration
    times  []time.Time
    window time.Duration
    mu     sync.Mutex
}

func NewSlidingWindowDuration(window time.Duration, capacity int) *SlidingWindowDuration {
    return &SlidingWindowDuration{
        values: make([]time.Duration, 0, capacity),
        times:  make([]time.Time, 0, capacity),
        window: window,
    }
}

func (sw *SlidingWindowDuration) Add(d time.Duration) {
    sw.mu.Lock()
    defer sw.mu.Unlock()

    now := time.Now()
    sw.values = append(sw.values, d)
    sw.times = append(sw.times, now)

    // Remove old entries
    cutoff := now.Add(-sw.window)
    for len(sw.times) > 0 && sw.times[0].Before(cutoff) {
        sw.values = sw.values[1:]
        sw.times = sw.times[1:]
    }
}

func (sw *SlidingWindowDuration) Percentile(p float64) time.Duration {
    sw.mu.Lock()
    defer sw.mu.Unlock()

    if len(sw.values) == 0 {
        return 0
    }

    // Copy and sort
    sorted := make([]time.Duration, len(sw.values))
    copy(sorted, sw.values)

    // Simple sort for percentile
    for i := 0; i < len(sorted); i++ {
        for j := i + 1; j < len(sorted); j++ {
            if sorted[j] < sorted[i] {
                sorted[i], sorted[j] = sorted[j], sorted[i]
            }
        }
    }

    idx := int(float64(len(sorted)-1) * p)
    return sorted[idx]
}

// SlidingWindowFloat tracks float values (for error rates).
type SlidingWindowFloat struct {
    values []float64
    times  []time.Time
    window time.Duration
    mu     sync.Mutex
}

func NewSlidingWindowFloat(window time.Duration, capacity int) *SlidingWindowFloat {
    return &SlidingWindowFloat{
        values: make([]float64, 0, capacity),
        times:  make([]time.Time, 0, capacity),
        window: window,
    }
}

func (sw *SlidingWindowFloat) Add(v float64) {
    sw.mu.Lock()
    defer sw.mu.Unlock()

    now := time.Now()
    sw.values = append(sw.values, v)
    sw.times = append(sw.times, now)

    cutoff := now.Add(-sw.window)
    for len(sw.times) > 0 && sw.times[0].Before(cutoff) {
        sw.values = sw.values[1:]
        sw.times = sw.times[1:]
    }
}

func (sw *SlidingWindowFloat) Average() float64 {
    sw.mu.Lock()
    defer sw.mu.Unlock()

    if len(sw.values) == 0 {
        return 0
    }

    sum := float64(0)
    for _, v := range sw.values {
        sum += v
    }
    return sum / float64(len(sw.values))
}

// AdaptiveConfig configures an adaptive bulkhead.
type AdaptiveConfig struct {
    Name string

    // Capacity bounds
    MinCapacity int
    MaxCapacity int
    InitialCapacity int

    // Performance targets
    TargetLatencyP99 time.Duration // Target P99 latency
    MaxErrorRate     float64       // Maximum acceptable error rate (0.0-1.0)

    // Adjustment behavior
    AdjustInterval time.Duration // How often to check and adjust
    IncreaseRatio  float64       // Multiplier when increasing (e.g., 1.1)
    DecreaseRatio  float64       // Multiplier when decreasing (e.g., 0.8)

    // Wait timeout for the underlying bulkhead
    WaitTimeout time.Duration
}

// DefaultAdaptiveConfig returns reasonable defaults.
func DefaultAdaptiveConfig(name string) AdaptiveConfig {
    return AdaptiveConfig{
        Name:             name,
        MinCapacity:      5,
        MaxCapacity:      100,
        InitialCapacity:  25,
        TargetLatencyP99: 100 * time.Millisecond,
        MaxErrorRate:     0.05, // 5%
        AdjustInterval:   10 * time.Second,
        IncreaseRatio:    1.1,
        DecreaseRatio:    0.8,
        WaitTimeout:      100 * time.Millisecond,
    }
}

// NewAdaptiveBulkhead creates an adaptive bulkhead.
func NewAdaptiveBulkhead(cfg AdaptiveConfig) *AdaptiveBulkhead {
    if cfg.InitialCapacity <= 0 {
        cfg.InitialCapacity = cfg.MinCapacity
    }
    if cfg.InitialCapacity > cfg.MaxCapacity {
        cfg.InitialCapacity = cfg.MaxCapacity
    }

    ab := &AdaptiveBulkhead{
        name:             cfg.Name,
        minCapacity:      cfg.MinCapacity,
        maxCapacity:      cfg.MaxCapacity,
        currentCap:       cfg.InitialCapacity,
        targetLatencyP99: cfg.TargetLatencyP99,
        maxErrorRate:     cfg.MaxErrorRate,
        adjustInterval:   cfg.AdjustInterval,
        increaseRatio:    cfg.IncreaseRatio,
        decreaseRatio:    cfg.DecreaseRatio,
        latencyWindow:    NewSlidingWindowDuration(time.Minute, 10000),
        errorWindow:      NewSlidingWindowFloat(time.Minute, 10000),
        closeCh:          make(chan struct{}),
    }

    // Create initial bulkhead
    ab.current = New(Config{
        Name:          cfg.Name,
        MaxConcurrent: cfg.InitialCapacity,
        WaitTimeout:   cfg.WaitTimeout,
    })

    // Start adjustment loop
    go ab.adjustLoop()

    return ab
}

// Execute runs a function within the adaptive bulkhead.
func (ab *AdaptiveBulkhead) Execute(ctx context.Context, fn func() error) error {
    ab.mu.RLock()
    b := ab.current
    ab.mu.RUnlock()

    start := time.Now()
    err := b.Execute(ctx, fn)
    latency := time.Since(start)

    // Record metrics
    ab.latencyWindow.Add(latency)
    if err != nil && err != ErrBulkheadFull && err != ErrBulkheadTimeout {
        ab.errorWindow.Add(1.0)
    } else {
        ab.errorWindow.Add(0.0)
    }

    return err
}

// adjustLoop periodically checks performance and adjusts capacity.
func (ab *AdaptiveBulkhead) adjustLoop() {
    ticker := time.NewTicker(ab.adjustInterval)
    defer ticker.Stop()

    for {
        select {
        case <-ab.closeCh:
            return
        case <-ticker.C:
            ab.adjust()
        }
    }
}

// adjust checks metrics and adjusts capacity if needed.
func (ab *AdaptiveBulkhead) adjust() {
    p99 := ab.latencyWindow.Percentile(0.99)
    errorRate := ab.errorWindow.Average()

    ab.mu.Lock()
    defer ab.mu.Unlock()

    var newCapacity int

    if errorRate > ab.maxErrorRate {
        // High error rate—reduce capacity significantly
        newCapacity = int(float64(ab.currentCap) * ab.decreaseRatio)
    } else if p99 > ab.targetLatencyP99 {
        // High latency—reduce capacity
        newCapacity = int(float64(ab.currentCap) * ab.decreaseRatio)
    } else if p99 < ab.targetLatencyP99/2 && errorRate < ab.maxErrorRate/2 {
        // Good performance—try increasing capacity
        newCapacity = int(float64(ab.currentCap) * ab.increaseRatio)
    } else {
        // Performance is acceptable—no change
        return
    }

    // Clamp to bounds
    if newCapacity < ab.minCapacity {
        newCapacity = ab.minCapacity
    }
    if newCapacity > ab.maxCapacity {
        newCapacity = ab.maxCapacity
    }

    // Only adjust if changed
    if newCapacity != ab.currentCap {
        ab.current = New(Config{
            Name:          ab.name,
            MaxConcurrent: newCapacity,
            WaitTimeout:   ab.current.waitTimeout,
        })
        ab.currentCap = newCapacity
    }
}

// AdaptiveStats contains adaptive bulkhead statistics.
type AdaptiveStats struct {
    Name         string
    Capacity     int
    MinCapacity  int
    MaxCapacity  int
    LatencyP99   time.Duration
    ErrorRate    float64
    TargetP99    time.Duration
    MaxErrorRate float64
}

// Stats returns current adaptive bulkhead statistics.
func (ab *AdaptiveBulkhead) Stats() AdaptiveStats {
    ab.mu.RLock()
    defer ab.mu.RUnlock()

    return AdaptiveStats{
        Name:         ab.name,
        Capacity:     ab.currentCap,
        MinCapacity:  ab.minCapacity,
        MaxCapacity:  ab.maxCapacity,
        LatencyP99:   ab.latencyWindow.Percentile(0.99),
        ErrorRate:    ab.errorWindow.Average(),
        TargetP99:    ab.targetLatencyP99,
        MaxErrorRate: ab.maxErrorRate,
    }
}

// Close shuts down the adaptive bulkhead.
func (ab *AdaptiveBulkhead) Close() {
    ab.mu.Lock()
    if ab.closed {
        ab.mu.Unlock()
        return
    }
    ab.closed = true
    ab.mu.Unlock()

    close(ab.closeCh)
    ab.current.Close()
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        BULKHEAD ARCHITECTURE                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                         INCOMING REQUESTS                          │ │
│  │  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐  │ │
│  │  │ R1  │ │ R2  │ │ R3  │ │ R4  │ │ R5  │ │ R6  │ │ R7  │ │ R8  │  │ │
│  │  └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘  │ │
│  └─────┼──────┼──────┼──────┼──────┼──────┼──────┼──────┼──────────┘ │
│        │      │      │      │      │      │      │      │            │
│        ▼      ▼      ▼      ▼      ▼      ▼      ▼      ▼            │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                    REQUEST CLASSIFIER                           │ │
│  │  Determines which bulkhead should handle each request           │ │
│  │  (based on endpoint, priority, customer tier, etc.)             │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│        │      │      │      │      │      │      │      │            │
│        ▼      ▼      ▼      ▼      ▼      ▼      ▼      ▼            │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                        BULKHEAD LAYER                           │ │
│  │                                                                 │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │ │
│  │  │  CHECKOUT   │  │   BROWSE    │  │  ANALYTICS  │             │ │
│  │  │ Capacity:50 │  │ Capacity:30 │  │ Capacity:5  │             │ │
│  │  │             │  │             │  │             │             │ │
│  │  │ ░░░░░██████ │  │ ░░░░░░░███ │  │ ░███░░░░░░ │             │ │
│  │  │  Active:30  │  │  Active:15 │  │  Active:2  │             │ │
│  │  │  Queue:5    │  │  Queue:3   │  │  Queue:0   │             │ │
│  │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │ │
│  │         │                │                │                    │ │
│  └─────────┼────────────────┼────────────────┼────────────────────┘ │
│            │                │                │                      │
│            ▼                ▼                ▼                      │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                    RESOURCE LAYER                               │ │
│  │                                                                 │ │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │ │
│  │  │  DB Pool:       │  │  Redis Pool:    │  │  HTTP Clients:  │ │ │
│  │  │  Critical       │  │  Sessions       │  │  Payment        │ │ │
│  │  │  ████████░░     │  │  ██████░░░░     │  │  ████░░░░░░     │ │ │
│  │  │  40/50 conns    │  │  30/50 conns    │  │  20/50 conns    │ │ │
│  │  └─────────────────┘  └─────────────────┘  └─────────────────┘ │ │
│  │                                                                 │ │
│  │  ┌─────────────────┐  ┌─────────────────┐                      │ │
│  │  │  DB Pool:       │  │  HTTP Clients:  │                      │ │
│  │  │  Analytics      │  │  Shipping       │                      │ │
│  │  │  ██░░░░░░░░     │  │  █████░░░░░     │                      │ │
│  │  │  5/25 conns     │  │  25/50 conns    │                      │ │
│  │  └─────────────────┘  └─────────────────┘                      │ │
│  │                                                                 │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘


WITHOUT BULKHEADS:
==================

All requests share single pool:
┌────────────────────────────────────────────────────────────┐
│                    SHARED RESOURCE POOL                     │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  ████████████████████████████████████████████████   │   │
│  │             50/50 connections (FULL!)               │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                            │
│  Analytics query (45 conns) ─────────────────────────────► │
│  Checkout request (5 conns available) ──────► BLOCKED!     │
│  More checkout requests ──────────────────► TIMEOUT!       │
│                                                            │
└────────────────────────────────────────────────────────────┘

Result: Analytics blocks checkout = revenue loss!


WITH BULKHEADS:
===============

Requests routed to isolated pools:
┌──────────────────────┐  ┌──────────────────────┐
│  CRITICAL POOL (40)  │  │  ANALYTICS POOL (10) │
│  ████████████████░░  │  │  ██████████          │
│  35/40 (checkout OK) │  │  10/10 (analytics    │
│                      │  │  limited but isolated)│
└──────────────────────┘  └──────────────────────┘

Result: Analytics can't affect checkout = revenue protected!
```

---

## ⚖️ Tradeoffs

| Bulkhead Type | Pros | Cons | Best For |
|---------------|------|------|----------|
| **Semaphore** | Lightweight, simple | Caller's goroutine blocked | Most cases |
| **Thread Pool** | True isolation | Higher overhead, queue growth | CPU-bound work |
| **Connection Pool** | Dedicated DB resources | More connections total | Database isolation |
| **Priority** | Critical path protected | More complex logic | Mixed workloads |
| **Adaptive** | Self-tuning | May oscillate | Unknown load patterns |

| Decision | Static Sizing | Dynamic Sizing |
|----------|---------------|----------------|
| Predictability | High | Lower |
| Efficiency | May over/under provision | Matches actual demand |
| Complexity | Simple | More moving parts |
| When to use | Known, stable workloads | Variable, unknown workloads |

---

## 📝 Summary

Bulkheads prevent cascading failures by isolating resources. When one component fails or becomes overloaded, the damage is contained to that compartment—the rest of the system continues operating.

**Core principles:**
1. **Identify isolation boundaries**: Group operations by criticality, resource usage, or downstream dependency
2. **Size appropriately**: Too small = unnecessary rejections; too large = defeats the purpose
3. **Fail fast**: When capacity is exhausted, reject quickly rather than queueing forever
4. **Monitor utilization**: Track active, waiting, and rejected counts
5. **Combine with other patterns**: Use bulkheads alongside circuit breakers and retries

**Implementation checklist:**
- [ ] Identify critical vs. non-critical operations
- [ ] Create separate bulkheads for each category
- [ ] Size based on expected load and acceptable rejection rate
- [ ] Configure appropriate wait timeouts
- [ ] Add monitoring for utilization and rejection rates
- [ ] Test behavior under overload conditions
- [ ] Consider adaptive sizing for variable workloads

---

## ❓ Questions to Think About

### 1. How do you determine the right size for a bulkhead?

Sizing is both art and science. Here's a systematic approach:

**Start with capacity analysis:**
- What's the downstream capacity? (DB connections, API rate limits)
- What's the expected concurrent load? (based on traffic patterns)
- What's the acceptable rejection rate during peak? (usually <1% for critical)

**Formula for initial size:**
```
BulkheadSize = min(
    DownstreamCapacity * ShareForThisOperation,
    ExpectedPeakConcurrency * SafetyMargin,
    AcceptableQueueDepth
)
```

**Example for checkout:**
- DB has 100 connections
- Checkout should get 50% = 50 connections
- Peak concurrent checkouts: ~40
- Safety margin: 1.25
- Initial size: min(50, 40*1.25, 60) = 50

**Then iterate:**
1. Start with calculated size
2. Monitor rejection rate and utilization
3. If rejections > 1%: increase size (if downstream permits)
4. If utilization < 50%: decrease size (free resources for others)

### 2. Should bulkheads queue work or reject immediately?

It depends on the operation type:

**Queue (with timeout) when:**
- User is waiting and expects a response
- Brief spikes are common
- Downstream can catch up quickly
- Example: Checkout requests during flash sale

**Reject immediately when:**
- Request has strict latency SLA
- Queueing would exceed user's patience
- Work is retriable by the client
- Example: Real-time search suggestions

**Hybrid approach:**
- Accept immediately if capacity available
- Queue for a short time (100-500ms) if at capacity
- Reject if queue timeout exceeded

The key insight: **queued requests consume memory and increase latency**. A 5-second queue doesn't help if the user already gave up at 2 seconds.

### 3. How do bulkheads interact with circuit breakers?

Bulkheads and circuit breakers are complementary:

| Pattern | Protects Against | Mechanism |
|---------|------------------|-----------|
| Bulkhead | Resource exhaustion | Limits concurrent access |
| Circuit Breaker | Cascade from failing dependency | Stops calling failing service |

**Layering them:**
```
Request → Bulkhead → Circuit Breaker → Downstream

1. Bulkhead checks: "Do we have capacity?"
   - No → Reject immediately (don't even try circuit breaker)
   - Yes → Proceed

2. Circuit Breaker checks: "Is downstream healthy?"
   - Open → Reject immediately (don't consume bulkhead slot)
   - Closed/Half-Open → Proceed

3. Execute request
```

**The nuance:** When circuit breaker opens, bulkhead releases its slot. But if you check circuit breaker first, you save even the bulkhead acquisition overhead.

### 4. How do you handle bulkheads in a microservices architecture?

In microservices, bulkheads exist at multiple levels:

**Service boundary bulkheads:**
- Each service has its own resource limits
- Container limits (CPU, memory) act as bulkheads
- Kubernetes pod limits enforce isolation

**Inter-service bulkheads:**
- HTTP client pools per downstream service
- Prevents slow Service B from consuming all connections to Service C

**Intra-service bulkheads:**
- Operation-specific limits within a service
- Checkout vs. reporting within Order Service

**Service mesh integration:**
- Istio/Envoy provide bulkheads at sidecar level
- Configuration: `maxConnections`, `maxPendingRequests`
- Benefit: Consistent across all services without code changes

**Challenge: Cascading limits:**
If Service A → B → C, and each has bulkheads, total capacity is the minimum of the chain. Size accordingly.

### 5. How do priority bulkheads prevent starvation of low-priority work?

Without care, high-priority work can starve low-priority work indefinitely. Solutions:

**Fair share scheduling:**
- Reserve a portion of capacity for each priority
- Critical: guaranteed 30%
- High: guaranteed 25%
- Normal: guaranteed 25%
- Low: guaranteed 10%
- Remaining 10%: first-come-first-served

**Aging:**
- Increase priority of waiting work over time
- After 10s, Low becomes Normal
- After 20s, Normal becomes High
- Prevents indefinite starvation

**Deadline-based:**
- Each request has a deadline
- Process by deadline, not just priority
- A low-priority request with 100ms deadline beats a high-priority request with 5s deadline

**Monitoring:**
- Track wait time by priority
- Alert if low-priority avg wait exceeds threshold
- May indicate priority inflation or misconfiguration

### 6. What metrics should you track for bulkhead health?

**Core metrics (must have):**

1. **Utilization**: Active / Capacity
   - > 80% sustained: Consider increasing capacity
   - < 30% sustained: Consider decreasing capacity

2. **Rejection rate**: Rejected / (Rejected + Completed)
   - > 1% for critical: Capacity too low
   - > 5% for non-critical: Worth investigating

3. **Queue time**: Time from submission to execution start
   - High queue time = either capacity too low or execution too slow

4. **Throughput**: Completed / second
   - Should track load patterns

**Advanced metrics:**

5. **Wait timeout rate**: How often requests timeout waiting
6. **Capacity over time**: If using adaptive bulkheads
7. **Per-priority metrics**: If using priority bulkheads
8. **Downstream correlation**: Bulkhead rejections vs. downstream health

**Dashboard example:**
```
┌─────────────────────────────────────────────────┐
│ Checkout Bulkhead Health                        │
├─────────────────────────────────────────────────┤
│ Utilization:    ████████░░ 78%                  │
│ Rejection Rate: ░░░░░░░░░░ 0.3% ✓              │
│ Avg Queue Time: 12ms (< 50ms target) ✓         │
│ Throughput:     1,234 req/s                     │
└─────────────────────────────────────────────────┘
```

### 7. How do you test bulkhead behavior?

**Load testing:**
- Generate load exceeding capacity
- Verify rejections occur (not hangs)
- Verify rejection rate matches expected

**Chaos testing:**
- Introduce slow downstream
- Verify bulkhead contains impact
- Verify other bulkheads unaffected

**Integration testing:**
- Verify bulkhead acquisition/release is correct
- Check for leaks (permits not released on error)
- Test context cancellation handling

**Example test:**
```go
func TestBulkheadRejectsWhenFull(t *testing.T) {
    b := New(Config{MaxConcurrent: 2, WaitTimeout: 0})

    // Fill capacity
    started := make(chan struct{}, 2)
    done := make(chan struct{})

    for i := 0; i < 2; i++ {
        go func() {
            b.Execute(context.Background(), func() error {
                started <- struct{}{}
                <-done // Block until test releases
                return nil
            })
        }()
    }

    // Wait for both to start
    <-started
    <-started

    // Third request should be rejected
    err := b.TryExecute(context.Background(), func() error {
        return nil
    })

    if !errors.Is(err, ErrBulkheadFull) {
        t.Errorf("expected ErrBulkheadFull, got %v", err)
    }

    close(done)
}
```

### 8. When should you use thread pool bulkheads vs. semaphore bulkheads?

**Use semaphore bulkheads (default choice) when:**
- Work is I/O-bound (waiting on network, database)
- You want minimal overhead
- Caller can be blocked during execution
- Go's goroutine model handles concurrency well

**Use thread pool bulkheads when:**
- Work is CPU-bound (computation, serialization)
- You need strict isolation from caller
- You want to enforce queue depth limits
- Work should continue even if caller cancels

**In Go specifically:** The semaphore pattern is usually sufficient because goroutines are cheap and the scheduler handles blocking well. Thread pools make more sense in languages with expensive threads (Java, C#).

### 9. How do you handle bulkhead configuration changes at runtime?

**Static configuration:**
- Load at startup
- Requires restart to change
- Simple but inflexible

**Dynamic configuration:**
- Store in config service (etcd, Consul, environment variables)
- Poll for changes periodically
- Apply atomically (create new bulkhead, swap, drain old)

**Graceful reconfiguration:**
```go
func (b *Bulkhead) Reconfigure(newCapacity int) {
    // Create new bulkhead
    newBulkhead := New(Config{
        Name:          b.name,
        MaxConcurrent: newCapacity,
        WaitTimeout:   b.waitTimeout,
    })

    // Swap (atomic)
    b.mu.Lock()
    old := b.current
    b.current = newBulkhead
    b.mu.Unlock()

    // Old bulkhead drains naturally
    // (existing work completes, new work goes to new bulkhead)
}
```

### 10. How do bulkheads relate to rate limiting?

Both control load, but differently:

| Aspect | Bulkhead | Rate Limiter |
|--------|----------|--------------|
| What it limits | Concurrent requests | Requests per time unit |
| Time sensitivity | Instantaneous | Over window |
| Handles bursts | Queues or rejects excess | May allow bursts |
| Resource protected | Connections, threads | Throughput capacity |

**Use together:**
- Rate limit incoming requests (protect from abuse)
- Bulkhead internal operations (protect from cascade)

**Example:**
```
Request → Rate Limiter (1000/s) → Bulkhead (50 concurrent) → Service

Rate limiter: "We accept 1000 requests per second"
Bulkhead: "But only 50 can execute simultaneously"
```

This combination handles both sustained high load (rate limiter) and burst patterns (bulkhead).

---

**Next Module: [Module 26 - Rate Limiting](/output/blogs/distributed-systems-course/26-rate-limiting.md)**

**Previous Module: [Module 24 - Retry Strategies](/output/blogs/distributed-systems-course/24-retry-strategies.md)**
