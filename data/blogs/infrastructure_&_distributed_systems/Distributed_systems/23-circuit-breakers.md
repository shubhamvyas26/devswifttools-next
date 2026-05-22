---
title: "Circuit Breakers for Resilient Systems"
description: "Preventing cascading failures using circuit breakers, fallback strategies, and resilience engineering."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate-to-advanced"
tags: ["circuit-breaker", "resilience", "fault-tolerance", "microservices"]
date: "2024-02-23"
author: "DevSwiftTools"
readtime: "40"
---

# Module 23: Circuit Breakers

---

## 🔥 The Problem

We're running an e-commerce platform during Black Friday. Our checkout service depends on the payment gateway, which starts responding slowly—5 seconds per request instead of the usual 200ms. Every checkout request now holds a thread for 5 seconds waiting for payment.

**The cascade begins:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     CASCADING FAILURE SCENARIO                           │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│   Timeline of disaster:                                                 │
│                                                                          │
│   T+0s:   Payment gateway starts responding slowly (5s instead of 200ms)│
│                                                                          │
│   T+10s:  Checkout service thread pool (100 threads) fills up           │
│           • 100 threads × 5s = 500 req/s max (was 500 req/s × 200ms)   │
│           • New requests queue up                                        │
│                                                                          │
│   T+30s:  Request queue grows, checkout timeout starts                  │
│           • Users see "loading..." for 30+ seconds                       │
│           • Users retry, making it worse                                 │
│                                                                          │
│   T+60s:  Cart service waiting for checkout times out                   │
│           • Cart service thread pool fills up                            │
│           • Users can't add items to cart                                │
│                                                                          │
│   T+90s:  API gateway waiting for cart times out                        │
│           • API gateway connection pool exhausted                        │
│           • Health checks start failing                                  │
│                                                                          │
│   T+120s: Load balancer marks all instances unhealthy                   │
│           • Site goes completely down                                    │
│           • Revenue loss: $50,000/minute                                 │
│                                                                          │
│   Root cause: Payment gateway slow                                       │
│   Impact: Entire platform down                                           │
│   Duration: Until manual intervention                                    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

**The core problem:**

One slow dependency consumed all our resources waiting for responses that would never come (or come too late to matter). We had no protection against this.

| Without circuit breaker | With circuit breaker |
|------------------------|---------------------|
| 100% of requests wait for timeout | Failing requests detected early |
| Thread pools exhausted | Limited requests to failing service |
| Cascade to all dependencies | Failure isolated |
| Manual intervention required | Automatic recovery when service improves |
| 30+ minutes downtime | Seconds of degraded service |

**Real-world outage examples:**

| Company | Cause | Cascade result |
|---------|-------|----------------|
| Amazon (2012) | ELB config error | Multiple AWS services down |
| Netflix (2012) | Database overload | Cascaded to all microservices |
| GitHub (2018) | Database failover | Webhooks backed up, CI/CD broke |
| Slack (2022) | Database connection pool | All features degraded |

---

## 💡 Inspiration

The circuit breaker pattern was popularized by Michael Nygard in his book "Release It!" (2007), borrowing from electrical engineering.

**The electrical analogy:**

In your home, a circuit breaker protects against electrical overload. When too much current flows (short circuit, overloaded outlet), the breaker "trips" and cuts power to that circuit. This prevents:
- Wires overheating and starting fires
- Damage spreading to other circuits
- The entire electrical system failing

The breaker stays open until manually reset (you've fixed the problem) or automatically resets after a cooling period.

**Software adaptation:**

| Electrical | Software |
|------------|----------|
| Current overload | Too many failures |
| Trip the breaker | Stop sending requests |
| Protect wiring | Protect thread pools, connections |
| Prevent fire | Prevent cascade failure |
| Manual reset | Half-open state test |
| Cooling period | Timeout before retry |

**Evolution of the pattern:**

| Year | Development |
|------|-------------|
| 2007 | Michael Nygard describes pattern in "Release It!" |
| 2011 | Netflix open-sources Hystrix library |
| 2014 | Hystrix becomes industry standard |
| 2018 | Hystrix enters maintenance mode |
| 2019 | Resilience4j, Sentinel emerge as successors |
| 2020s | Built into service meshes (Istio, Linkerd) |

**Key insight from Netflix:**

Netflix found that in their microservices architecture, a single slow dependency could take down dozens of services. They mandated circuit breakers on all inter-service calls. Their rule: "Every call to another service must be wrapped in a circuit breaker."

---

## 🛠️ The Solution

A circuit breaker wraps calls to external services and monitors failures. When failures exceed a threshold, it "opens" and fails requests immediately without calling the downstream service.

### Overview

| State | Behavior | Transitions |
|-------|----------|-------------|
| Closed | Normal operation, requests pass through | Opens after N failures |
| Open | Fail fast, don't call downstream | Half-opens after timeout |
| Half-Open | Test with limited requests | Closes on success, opens on failure |

### Key Parameters

| Parameter | Description | Typical value |
|-----------|-------------|---------------|
| Failure threshold | Failures before opening | 5-10 failures |
| Success threshold | Successes to close from half-open | 2-5 successes |
| Timeout | Time before half-open test | 30-60 seconds |
| Half-open max | Requests allowed in half-open | 1-10 requests |
| Window size | Time window for counting failures | 10-60 seconds |
| Failure rate | Percentage of failures to open | 50-80% |

### Failure Classification

| Type | Count as failure? | Example |
|------|-------------------|---------|
| Timeout | Yes | Response took too long |
| 5xx error | Yes | Server error |
| Connection refused | Yes | Service down |
| 4xx error | Usually no | Client error (bad request) |
| Network error | Yes | DNS failure, connection reset |
| Exception | Depends | Business logic vs infrastructure |

---

## 🔍 Detailed Explanation

### Basic Circuit Breaker Implementation

```go
package circuitbreaker

import (
    "context"
    "errors"
    "fmt"
    "sync"
    "sync/atomic"
    "time"
)

// State represents the circuit breaker state.
type State int32

const (
    StateClosed   State = iota // Normal operation
    StateOpen                  // Failing fast
    StateHalfOpen              // Testing recovery
)

func (s State) String() string {
    switch s {
    case StateClosed:
        return "CLOSED"
    case StateOpen:
        return "OPEN"
    case StateHalfOpen:
        return "HALF-OPEN"
    default:
        return "UNKNOWN"
    }
}

var (
    ErrCircuitOpen     = errors.New("circuit breaker is open")
    ErrTooManyRequests = errors.New("too many requests in half-open state")
)

// CircuitBreaker implements the circuit breaker pattern.
type CircuitBreaker struct {
    name string

    // State (atomic for lock-free reads)
    state int32

    // Configuration
    failureThreshold    int
    successThreshold    int
    timeout             time.Duration
    halfOpenMaxRequests int

    // Counters (protected by mutex)
    mu               sync.Mutex
    consecutiveFails int
    consecutiveSuccs int
    halfOpenReqs     int
    totalRequests    int64
    totalFailures    int64
    totalSuccesses   int64

    // Timing
    openedAt  time.Time
    lastError error

    // Callbacks
    onStateChange func(name string, from, to State)
    isFailure     func(error) bool // Custom failure classification
}

// Config holds circuit breaker configuration.
type Config struct {
    Name                string
    FailureThreshold    int           // Failures to trip open (default: 5)
    SuccessThreshold    int           // Successes to close (default: 2)
    Timeout             time.Duration // Time in open state (default: 30s)
    HalfOpenMaxRequests int           // Max requests in half-open (default: 1)
    OnStateChange       func(name string, from, to State)
    IsFailure           func(error) bool
}

// DefaultConfig returns sensible defaults.
func DefaultConfig(name string) Config {
    return Config{
        Name:                name,
        FailureThreshold:    5,
        SuccessThreshold:    2,
        Timeout:             30 * time.Second,
        HalfOpenMaxRequests: 1,
        IsFailure:           defaultIsFailure,
    }
}

// defaultIsFailure treats all non-nil errors as failures.
func defaultIsFailure(err error) bool {
    return err != nil
}

// New creates a new circuit breaker.
func New(cfg Config) *CircuitBreaker {
    if cfg.FailureThreshold <= 0 {
        cfg.FailureThreshold = 5
    }
    if cfg.SuccessThreshold <= 0 {
        cfg.SuccessThreshold = 2
    }
    if cfg.Timeout <= 0 {
        cfg.Timeout = 30 * time.Second
    }
    if cfg.HalfOpenMaxRequests <= 0 {
        cfg.HalfOpenMaxRequests = 1
    }
    if cfg.IsFailure == nil {
        cfg.IsFailure = defaultIsFailure
    }

    return &CircuitBreaker{
        name:                cfg.Name,
        state:               int32(StateClosed),
        failureThreshold:    cfg.FailureThreshold,
        successThreshold:    cfg.SuccessThreshold,
        timeout:             cfg.Timeout,
        halfOpenMaxRequests: cfg.HalfOpenMaxRequests,
        onStateChange:       cfg.OnStateChange,
        isFailure:           cfg.IsFailure,
    }
}

// Execute runs the given function with circuit breaker protection.
func (cb *CircuitBreaker) Execute(fn func() (interface{}, error)) (interface{}, error) {
    // Check if request is allowed
    if err := cb.beforeRequest(); err != nil {
        return nil, err
    }

    // Execute the protected function
    result, err := fn()

    // Record the result
    cb.afterRequest(err)

    return result, err
}

// ExecuteWithContext runs with context support and timeout.
func (cb *CircuitBreaker) ExecuteWithContext(
    ctx context.Context,
    fn func(context.Context) (interface{}, error),
) (interface{}, error) {
    if err := cb.beforeRequest(); err != nil {
        return nil, err
    }

    result, err := fn(ctx)
    cb.afterRequest(err)

    return result, err
}

// beforeRequest checks if a request should be allowed.
func (cb *CircuitBreaker) beforeRequest() error {
    state := State(atomic.LoadInt32(&cb.state))

    switch state {
    case StateClosed:
        return nil

    case StateOpen:
        // Check if timeout has elapsed
        cb.mu.Lock()
        elapsed := time.Since(cb.openedAt)
        cb.mu.Unlock()

        if elapsed < cb.timeout {
            return ErrCircuitOpen
        }

        // Timeout elapsed, try to transition to half-open
        if cb.tryTransitionTo(StateOpen, StateHalfOpen) {
            cb.mu.Lock()
            cb.halfOpenReqs = 1
            cb.mu.Unlock()
            return nil
        }

        // Another goroutine already transitioned
        return cb.beforeRequest()

    case StateHalfOpen:
        cb.mu.Lock()
        if cb.halfOpenReqs >= cb.halfOpenMaxRequests {
            cb.mu.Unlock()
            return ErrTooManyRequests
        }
        cb.halfOpenReqs++
        cb.mu.Unlock()
        return nil
    }

    return nil
}

// afterRequest records the result of a request.
func (cb *CircuitBreaker) afterRequest(err error) {
    isFailure := cb.isFailure(err)

    cb.mu.Lock()
    defer cb.mu.Unlock()

    cb.totalRequests++
    if isFailure {
        cb.totalFailures++
        cb.lastError = err
        cb.onFailure()
    } else {
        cb.totalSuccesses++
        cb.onSuccess()
    }
}

// onSuccess handles a successful request.
func (cb *CircuitBreaker) onSuccess() {
    state := State(atomic.LoadInt32(&cb.state))

    switch state {
    case StateClosed:
        cb.consecutiveFails = 0

    case StateHalfOpen:
        cb.consecutiveSuccs++
        if cb.consecutiveSuccs >= cb.successThreshold {
            cb.transitionTo(StateClosed)
        }
    }
}

// onFailure handles a failed request.
func (cb *CircuitBreaker) onFailure() {
    state := State(atomic.LoadInt32(&cb.state))

    switch state {
    case StateClosed:
        cb.consecutiveFails++
        if cb.consecutiveFails >= cb.failureThreshold {
            cb.transitionTo(StateOpen)
        }

    case StateHalfOpen:
        // Any failure in half-open immediately opens
        cb.transitionTo(StateOpen)
    }
}

// transitionTo changes state. Caller must hold the mutex.
func (cb *CircuitBreaker) transitionTo(to State) {
    from := State(atomic.LoadInt32(&cb.state))
    if from == to {
        return
    }

    atomic.StoreInt32(&cb.state, int32(to))

    // Reset counters
    cb.consecutiveFails = 0
    cb.consecutiveSuccs = 0
    cb.halfOpenReqs = 0

    if to == StateOpen {
        cb.openedAt = time.Now()
    }

    if cb.onStateChange != nil {
        go cb.onStateChange(cb.name, from, to)
    }
}

// tryTransitionTo atomically transitions from expected to new state.
func (cb *CircuitBreaker) tryTransitionTo(from, to State) bool {
    return atomic.CompareAndSwapInt32(&cb.state, int32(from), int32(to))
}

// State returns the current state.
func (cb *CircuitBreaker) State() State {
    return State(atomic.LoadInt32(&cb.state))
}

// Stats holds circuit breaker statistics.
type Stats struct {
    State              State
    TotalRequests      int64
    TotalFailures      int64
    TotalSuccesses     int64
    ConsecutiveFailures int
    ConsecutiveSuccesses int
    LastError          error
}

// Stats returns current statistics.
func (cb *CircuitBreaker) Stats() Stats {
    cb.mu.Lock()
    defer cb.mu.Unlock()

    return Stats{
        State:              State(atomic.LoadInt32(&cb.state)),
        TotalRequests:      cb.totalRequests,
        TotalFailures:      cb.totalFailures,
        TotalSuccesses:     cb.totalSuccesses,
        ConsecutiveFailures: cb.consecutiveFails,
        ConsecutiveSuccesses: cb.consecutiveSuccs,
        LastError:          cb.lastError,
    }
}

// Reset manually closes the circuit breaker.
func (cb *CircuitBreaker) Reset() {
    cb.mu.Lock()
    defer cb.mu.Unlock()
    cb.transitionTo(StateClosed)
}
```

### Advanced Circuit Breaker with Sliding Window

Instead of consecutive failures, track failure rate over a time window.

```go
package circuitbreaker

import (
    "sync"
    "time"
)

// SlidingWindowCircuitBreaker uses failure rate over a time window.
type SlidingWindowCircuitBreaker struct {
    name string

    // State
    state     State
    mu        sync.Mutex
    openedAt  time.Time

    // Configuration
    windowSize           time.Duration
    bucketCount          int
    failureRateThreshold float64 // e.g., 0.5 = 50%
    minimumRequests      int     // Min requests before checking rate
    timeout              time.Duration
    halfOpenMaxRequests  int
    successThreshold     int

    // Sliding window
    window *SlidingWindow

    // Half-open state
    halfOpenRequests  int
    halfOpenSuccesses int

    // Fallback
    fallback func() (interface{}, error)

    // Callbacks
    onStateChange func(name string, from, to State)
}

// SlidingWindow tracks requests in time-based buckets.
type SlidingWindow struct {
    mu          sync.Mutex
    buckets     []Bucket
    bucketCount int
    bucketSize  time.Duration
    totalSize   time.Duration
}

// Bucket holds counts for a time period.
type Bucket struct {
    StartTime time.Time
    Successes int64
    Failures  int64
}

// NewSlidingWindow creates a sliding window with the given parameters.
func NewSlidingWindow(windowSize time.Duration, bucketCount int) *SlidingWindow {
    bucketSize := windowSize / time.Duration(bucketCount)
    buckets := make([]Bucket, bucketCount)
    now := time.Now()

    for i := range buckets {
        buckets[i] = Bucket{
            StartTime: now.Add(-windowSize).Add(time.Duration(i) * bucketSize),
        }
    }

    return &SlidingWindow{
        buckets:     buckets,
        bucketCount: bucketCount,
        bucketSize:  bucketSize,
        totalSize:   windowSize,
    }
}

// RecordSuccess records a successful request.
func (w *SlidingWindow) RecordSuccess() {
    w.mu.Lock()
    defer w.mu.Unlock()
    w.rotate()
    w.buckets[len(w.buckets)-1].Successes++
}

// RecordFailure records a failed request.
func (w *SlidingWindow) RecordFailure() {
    w.mu.Lock()
    defer w.mu.Unlock()
    w.rotate()
    w.buckets[len(w.buckets)-1].Failures++
}

// rotate shifts buckets to make room for new data.
func (w *SlidingWindow) rotate() {
    now := time.Now()
    lastBucket := &w.buckets[len(w.buckets)-1]
    elapsed := now.Sub(lastBucket.StartTime)

    // How many buckets need to rotate?
    rotations := int(elapsed / w.bucketSize)
    if rotations == 0 {
        return
    }
    if rotations > w.bucketCount {
        rotations = w.bucketCount
    }

    // Shift buckets left
    for i := 0; i < rotations; i++ {
        copy(w.buckets, w.buckets[1:])
        w.buckets[len(w.buckets)-1] = Bucket{
            StartTime: lastBucket.StartTime.Add(w.bucketSize * time.Duration(i+1)),
        }
    }
}

// Metrics returns aggregated metrics over the window.
type WindowMetrics struct {
    TotalRequests int64
    Successes     int64
    Failures      int64
    FailureRate   float64
}

func (w *SlidingWindow) Metrics() WindowMetrics {
    w.mu.Lock()
    defer w.mu.Unlock()
    w.rotate()

    var successes, failures int64
    for _, b := range w.buckets {
        successes += b.Successes
        failures += b.Failures
    }

    total := successes + failures
    var failureRate float64
    if total > 0 {
        failureRate = float64(failures) / float64(total)
    }

    return WindowMetrics{
        TotalRequests: total,
        Successes:     successes,
        Failures:      failures,
        FailureRate:   failureRate,
    }
}

// Reset clears all buckets.
func (w *SlidingWindow) Reset() {
    w.mu.Lock()
    defer w.mu.Unlock()

    now := time.Now()
    for i := range w.buckets {
        w.buckets[i] = Bucket{
            StartTime: now.Add(-w.totalSize).Add(time.Duration(i) * w.bucketSize),
        }
    }
}

// SlidingWindowConfig holds configuration for sliding window circuit breaker.
type SlidingWindowConfig struct {
    Name                 string
    WindowSize           time.Duration // e.g., 10 seconds
    BucketCount          int           // e.g., 10 (1-second buckets)
    FailureRateThreshold float64       // e.g., 0.5 (50%)
    MinimumRequests      int           // e.g., 10
    Timeout              time.Duration // e.g., 30 seconds
    HalfOpenMaxRequests  int           // e.g., 3
    SuccessThreshold     int           // e.g., 2
    Fallback             func() (interface{}, error)
    OnStateChange        func(name string, from, to State)
}

func DefaultSlidingWindowConfig(name string) SlidingWindowConfig {
    return SlidingWindowConfig{
        Name:                 name,
        WindowSize:           10 * time.Second,
        BucketCount:          10,
        FailureRateThreshold: 0.5,
        MinimumRequests:      10,
        Timeout:              30 * time.Second,
        HalfOpenMaxRequests:  3,
        SuccessThreshold:     2,
    }
}

func NewSlidingWindowCircuitBreaker(cfg SlidingWindowConfig) *SlidingWindowCircuitBreaker {
    return &SlidingWindowCircuitBreaker{
        name:                 cfg.Name,
        state:                StateClosed,
        windowSize:           cfg.WindowSize,
        bucketCount:          cfg.BucketCount,
        failureRateThreshold: cfg.FailureRateThreshold,
        minimumRequests:      cfg.MinimumRequests,
        timeout:              cfg.Timeout,
        halfOpenMaxRequests:  cfg.HalfOpenMaxRequests,
        successThreshold:     cfg.SuccessThreshold,
        window:               NewSlidingWindow(cfg.WindowSize, cfg.BucketCount),
        fallback:             cfg.Fallback,
        onStateChange:        cfg.OnStateChange,
    }
}

func (cb *SlidingWindowCircuitBreaker) Execute(fn func() (interface{}, error)) (interface{}, error) {
    // Check if request allowed
    allowed, err := cb.allowRequest()
    if !allowed {
        if cb.fallback != nil {
            return cb.fallback()
        }
        return nil, err
    }

    // Execute
    result, err := fn()

    // Record result
    cb.recordResult(err)

    return result, err
}

func (cb *SlidingWindowCircuitBreaker) allowRequest() (bool, error) {
    cb.mu.Lock()
    defer cb.mu.Unlock()

    switch cb.state {
    case StateClosed:
        return true, nil

    case StateOpen:
        if time.Since(cb.openedAt) >= cb.timeout {
            cb.transitionTo(StateHalfOpen)
            cb.halfOpenRequests = 1
            cb.halfOpenSuccesses = 0
            return true, nil
        }
        return false, ErrCircuitOpen

    case StateHalfOpen:
        if cb.halfOpenRequests >= cb.halfOpenMaxRequests {
            return false, ErrTooManyRequests
        }
        cb.halfOpenRequests++
        return true, nil
    }

    return true, nil
}

func (cb *SlidingWindowCircuitBreaker) recordResult(err error) {
    cb.mu.Lock()
    defer cb.mu.Unlock()

    isFailure := err != nil

    switch cb.state {
    case StateClosed:
        if isFailure {
            cb.window.RecordFailure()
        } else {
            cb.window.RecordSuccess()
        }

        // Check if we should open
        metrics := cb.window.Metrics()
        if metrics.TotalRequests >= int64(cb.minimumRequests) {
            if metrics.FailureRate >= cb.failureRateThreshold {
                cb.transitionTo(StateOpen)
            }
        }

    case StateHalfOpen:
        if isFailure {
            // Any failure in half-open immediately opens
            cb.transitionTo(StateOpen)
        } else {
            cb.halfOpenSuccesses++
            if cb.halfOpenSuccesses >= cb.successThreshold {
                cb.transitionTo(StateClosed)
            }
        }
    }
}

func (cb *SlidingWindowCircuitBreaker) transitionTo(to State) {
    from := cb.state
    if from == to {
        return
    }

    cb.state = to

    switch to {
    case StateOpen:
        cb.openedAt = time.Now()
    case StateClosed:
        cb.window.Reset()
    case StateHalfOpen:
        cb.halfOpenRequests = 0
        cb.halfOpenSuccesses = 0
    }

    if cb.onStateChange != nil {
        go cb.onStateChange(cb.name, from, to)
    }
}

func (cb *SlidingWindowCircuitBreaker) State() State {
    cb.mu.Lock()
    defer cb.mu.Unlock()
    return cb.state
}
```

### Circuit Breaker with Fallback Strategies

```go
package circuitbreaker

import (
    "context"
    "encoding/json"
    "sync"
    "time"
)

// FallbackCircuitBreaker supports various fallback strategies.
type FallbackCircuitBreaker struct {
    *CircuitBreaker
    strategies []FallbackStrategy
}

// FallbackStrategy defines how to handle failures.
type FallbackStrategy interface {
    // Execute returns a fallback result when the circuit is open or call fails.
    Execute(ctx context.Context, err error) (interface{}, error)
    // Name returns the strategy name for logging.
    Name() string
}

// CacheFallback returns cached data.
type CacheFallback struct {
    cache     sync.Map
    ttl       time.Duration
}

type cacheEntry struct {
    value     interface{}
    expiresAt time.Time
}

func NewCacheFallback(ttl time.Duration) *CacheFallback {
    return &CacheFallback{ttl: ttl}
}

func (f *CacheFallback) Name() string { return "cache" }

func (f *CacheFallback) Set(key string, value interface{}) {
    f.cache.Store(key, cacheEntry{
        value:     value,
        expiresAt: time.Now().Add(f.ttl),
    })
}

func (f *CacheFallback) Execute(ctx context.Context, err error) (interface{}, error) {
    // Get key from context
    key, ok := ctx.Value("cache_key").(string)
    if !ok {
        return nil, err
    }

    entry, ok := f.cache.Load(key)
    if !ok {
        return nil, err
    }

    cached := entry.(cacheEntry)
    if time.Now().After(cached.expiresAt) {
        f.cache.Delete(key)
        return nil, err
    }

    return cached.value, nil
}

// DefaultValueFallback returns a default value.
type DefaultValueFallback struct {
    defaultValue interface{}
}

func NewDefaultValueFallback(defaultValue interface{}) *DefaultValueFallback {
    return &DefaultValueFallback{defaultValue: defaultValue}
}

func (f *DefaultValueFallback) Name() string { return "default" }

func (f *DefaultValueFallback) Execute(ctx context.Context, err error) (interface{}, error) {
    return f.defaultValue, nil
}

// DegradedFallback calls a simpler/faster service.
type DegradedFallback struct {
    degradedFn func(context.Context) (interface{}, error)
}

func NewDegradedFallback(fn func(context.Context) (interface{}, error)) *DegradedFallback {
    return &DegradedFallback{degradedFn: fn}
}

func (f *DegradedFallback) Name() string { return "degraded" }

func (f *DegradedFallback) Execute(ctx context.Context, err error) (interface{}, error) {
    return f.degradedFn(ctx)
}

// QueueFallback queues the request for later retry.
type QueueFallback struct {
    queue chan FallbackRequest
}

type FallbackRequest struct {
    Ctx       context.Context
    Request   interface{}
    Timestamp time.Time
}

func NewQueueFallback(queueSize int) *QueueFallback {
    return &QueueFallback{
        queue: make(chan FallbackRequest, queueSize),
    }
}

func (f *QueueFallback) Name() string { return "queue" }

func (f *QueueFallback) Execute(ctx context.Context, err error) (interface{}, error) {
    req, ok := ctx.Value("request").(interface{})
    if !ok {
        return nil, err
    }

    select {
    case f.queue <- FallbackRequest{
        Ctx:       ctx,
        Request:   req,
        Timestamp: time.Now(),
    }:
        return map[string]string{"status": "queued"}, nil
    default:
        return nil, errors.New("queue full")
    }
}

func (f *QueueFallback) Drain() <-chan FallbackRequest {
    return f.queue
}

// NewFallbackCircuitBreaker creates a circuit breaker with fallback strategies.
func NewFallbackCircuitBreaker(cfg Config, strategies ...FallbackStrategy) *FallbackCircuitBreaker {
    return &FallbackCircuitBreaker{
        CircuitBreaker: New(cfg),
        strategies:     strategies,
    }
}

// ExecuteWithFallback tries the primary function, then fallbacks on failure.
func (cb *FallbackCircuitBreaker) ExecuteWithFallback(
    ctx context.Context,
    fn func(context.Context) (interface{}, error),
) (interface{}, error) {
    // Try primary
    result, err := cb.ExecuteWithContext(ctx, fn)
    if err == nil {
        // Success—update cache if using cache fallback
        for _, strategy := range cb.strategies {
            if cache, ok := strategy.(*CacheFallback); ok {
                if key, ok := ctx.Value("cache_key").(string); ok {
                    cache.Set(key, result)
                }
            }
        }
        return result, nil
    }

    // Try fallbacks in order
    for _, strategy := range cb.strategies {
        result, fallbackErr := strategy.Execute(ctx, err)
        if fallbackErr == nil {
            return result, nil
        }
    }

    // All fallbacks failed
    return nil, err
}

// Example: Product service with multiple fallbacks
type ProductService struct {
    cb     *FallbackCircuitBreaker
    client HTTPClient
}

func NewProductService(client HTTPClient) *ProductService {
    cache := NewCacheFallback(5 * time.Minute)

    cb := NewFallbackCircuitBreaker(
        Config{
            Name:             "product-service",
            FailureThreshold: 5,
            Timeout:          30 * time.Second,
        },
        cache,
        NewDefaultValueFallback(map[string]interface{}{
            "id":    "unknown",
            "name":  "Product unavailable",
            "price": 0,
        }),
    )

    return &ProductService{cb: cb, client: client}
}

func (s *ProductService) GetProduct(ctx context.Context, productID string) (map[string]interface{}, error) {
    ctx = context.WithValue(ctx, "cache_key", "product:"+productID)

    result, err := s.cb.ExecuteWithFallback(ctx, func(ctx context.Context) (interface{}, error) {
        // Call actual product service
        return s.client.Get(ctx, "/products/"+productID)
    })

    if err != nil {
        return nil, err
    }

    return result.(map[string]interface{}), nil
}

type HTTPClient interface {
    Get(ctx context.Context, path string) (map[string]interface{}, error)
}
```

### Circuit Breaker Registry

Manage multiple circuit breakers across your application.

```go
package circuitbreaker

import (
    "encoding/json"
    "net/http"
    "sync"
)

// Registry manages multiple circuit breakers.
type Registry struct {
    mu       sync.RWMutex
    breakers map[string]*CircuitBreaker
    defaults Config
}

func NewRegistry(defaults Config) *Registry {
    return &Registry{
        breakers: make(map[string]*CircuitBreaker),
        defaults: defaults,
    }
}

// Get returns a circuit breaker by name, creating it if needed.
func (r *Registry) Get(name string) *CircuitBreaker {
    r.mu.RLock()
    cb, exists := r.breakers[name]
    r.mu.RUnlock()

    if exists {
        return cb
    }

    r.mu.Lock()
    defer r.mu.Unlock()

    // Double-check after acquiring write lock
    if cb, exists := r.breakers[name]; exists {
        return cb
    }

    cfg := r.defaults
    cfg.Name = name
    cb = New(cfg)
    r.breakers[name] = cb

    return cb
}

// GetWithConfig returns a circuit breaker with custom config.
func (r *Registry) GetWithConfig(name string, cfg Config) *CircuitBreaker {
    r.mu.Lock()
    defer r.mu.Unlock()

    if cb, exists := r.breakers[name]; exists {
        return cb
    }

    cfg.Name = name
    cb := New(cfg)
    r.breakers[name] = cb

    return cb
}

// All returns all registered circuit breakers.
func (r *Registry) All() map[string]*CircuitBreaker {
    r.mu.RLock()
    defer r.mu.RUnlock()

    result := make(map[string]*CircuitBreaker, len(r.breakers))
    for name, cb := range r.breakers {
        result[name] = cb
    }
    return result
}

// Stats returns stats for all circuit breakers.
func (r *Registry) Stats() map[string]Stats {
    r.mu.RLock()
    defer r.mu.RUnlock()

    result := make(map[string]Stats, len(r.breakers))
    for name, cb := range r.breakers {
        result[name] = cb.Stats()
    }
    return result
}

// HealthHandler returns an HTTP handler for circuit breaker health.
func (r *Registry) HealthHandler() http.HandlerFunc {
    return func(w http.ResponseWriter, req *http.Request) {
        stats := r.Stats()

        // Check if any circuit is open
        anyOpen := false
        for _, s := range stats {
            if s.State == StateOpen {
                anyOpen = true
                break
            }
        }

        response := struct {
            Healthy  bool           `json:"healthy"`
            Circuits map[string]Stats `json:"circuits"`
        }{
            Healthy:  !anyOpen,
            Circuits: stats,
        }

        w.Header().Set("Content-Type", "application/json")
        if anyOpen {
            w.WriteHeader(http.StatusServiceUnavailable)
        }
        json.NewEncoder(w).Encode(response)
    }
}

// ResetAll resets all circuit breakers.
func (r *Registry) ResetAll() {
    r.mu.RLock()
    defer r.mu.RUnlock()

    for _, cb := range r.breakers {
        cb.Reset()
    }
}

// Global registry instance
var globalRegistry = NewRegistry(DefaultConfig("default"))

// GlobalRegistry returns the global registry.
func GlobalRegistry() *Registry {
    return globalRegistry
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    CIRCUIT BREAKER ARCHITECTURE                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                         REQUEST FLOW                                 │   │
│   │                                                                      │   │
│   │   Client Request                                                     │   │
│   │         │                                                            │   │
│   │         ▼                                                            │   │
│   │   ┌───────────────────────────────────────────────────────────┐     │   │
│   │   │              CIRCUIT BREAKER                               │     │   │
│   │   │                                                            │     │   │
│   │   │   ┌─────────────┐                                          │     │   │
│   │   │   │ Check State │                                          │     │   │
│   │   │   └──────┬──────┘                                          │     │   │
│   │   │          │                                                 │     │   │
│   │   │   ┌──────┼──────────────────────────┐                     │     │   │
│   │   │   │      │                          │                     │     │   │
│   │   │   ▼      ▼                          ▼                     │     │   │
│   │   │ CLOSED  HALF-OPEN                  OPEN                   │     │   │
│   │   │   │      │                          │                     │     │   │
│   │   │   │  Allow limited             Fail fast                  │     │   │
│   │   │   │  requests                       │                     │     │   │
│   │   │   │      │                          ▼                     │     │   │
│   │   │   │      │                    ┌──────────┐               │     │   │
│   │   │   │      │                    │ Fallback │               │     │   │
│   │   │   │      │                    └────┬─────┘               │     │   │
│   │   │   │      │                         │                     │     │   │
│   │   │   ▼      ▼                         │                     │     │   │
│   │   │ ┌────────────────┐                 │                     │     │   │
│   │   │ │ Call Service   │                 │                     │     │   │
│   │   │ └───────┬────────┘                 │                     │     │   │
│   │   │         │                          │                     │     │   │
│   │   │   ┌─────┴─────┐                    │                     │     │   │
│   │   │   │           │                    │                     │     │   │
│   │   │   ▼           ▼                    │                     │     │   │
│   │   │ Success    Failure                 │                     │     │   │
│   │   │   │           │                    │                     │     │   │
│   │   │   │     Record failure             │                     │     │   │
│   │   │   │     (may trip open)            │                     │     │   │
│   │   │   │           │                    │                     │     │   │
│   │   │   └─────┬─────┘                    │                     │     │   │
│   │   │         │                          │                     │     │   │
│   │   │         ▼                          │                     │     │   │
│   │   │   ┌──────────┐                     │                     │     │   │
│   │   │   │ Response │◄────────────────────┘                     │     │   │
│   │   │   └────┬─────┘                                           │     │   │
│   │   │        │                                                 │     │   │
│   │   └────────┼─────────────────────────────────────────────────┘     │   │
│   │            │                                                        │   │
│   │            ▼                                                        │   │
│   │      Client Response                                               │   │
│   │                                                                      │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

**State Transition Diagram:**

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                    CIRCUIT BREAKER STATE MACHINE                              │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│                        ┌─────────────────────┐                               │
│                        │                     │                               │
│      ┌─────────────────│       CLOSED        │◄────────────────┐             │
│      │                 │   (Normal traffic)  │                 │             │
│      │                 │                     │                 │             │
│      │                 └──────────┬──────────┘                 │             │
│      │                            │                            │             │
│      │                  Failure rate >= threshold              │             │
│      │                  (e.g., 5 consecutive failures)         │             │
│      │                            │                            │             │
│      │                            ▼                            │             │
│      │                 ┌─────────────────────┐                 │             │
│      │                 │                     │                 │             │
│      │                 │        OPEN         │                 │             │
│      │                 │   (Fail immediately)│                 │             │
│      │                 │                     │                 │             │
│      │                 └──────────┬──────────┘                 │             │
│      │                            │                            │             │
│      │              Timeout expires (e.g., 30s)                │             │
│      │                            │                            │             │
│      │                            ▼                            │             │
│      │                 ┌─────────────────────┐                 │             │
│      │                 │                     │        Success  │             │
│      │        Failure  │     HALF-OPEN       │─────────────────┘             │
│      └─────────────────│  (Test with limited │                               │
│                        │      requests)      │                               │
│                        │                     │                               │
│                        └─────────────────────┘                               │
│                                                                               │
│   Metrics tracked:                                                           │
│   ┌────────────────────────────────────────────────────────────────────────┐│
│   │ • failure_count: Consecutive failures in CLOSED state                  ││
│   │ • success_count: Consecutive successes in HALF-OPEN state              ││
│   │ • opened_at: Timestamp when circuit opened                             ││
│   │ • total_requests, total_failures, total_successes: For monitoring      ││
│   └────────────────────────────────────────────────────────────────────────┘│
│                                                                               │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Aspect | Without circuit breaker | With circuit breaker |
|--------|------------------------|---------------------|
| Failure isolation | Cascades | Contained |
| Resource usage | Threads blocked waiting | Resources freed |
| Recovery | Manual intervention | Automatic testing |
| User experience | Long waits, then errors | Fast failures, fallbacks |
| Complexity | Simple | More code, state management |
| Debugging | Clear call chain | Hidden failures |

**Threshold tradeoffs:**

| Setting | Too low | Too high |
|---------|---------|----------|
| Failure threshold | Opens on transient errors | Doesn't protect quickly enough |
| Success threshold | Premature recovery | Slow recovery |
| Timeout | Hammers recovering service | Slow recovery |
| Half-open max | Doesn't test properly | Overloads recovering service |

**When circuit breakers help most:**

| Scenario | Benefit |
|----------|---------|
| Slow dependencies | Frees blocked threads |
| Intermittent failures | Allows recovery time |
| Cascading risks | Stops propagation |
| High load situations | Sheds load to struggling services |

---

## 📝 Summary

Circuit breakers prevent cascading failures by failing fast when dependencies are unhealthy.

**Key concepts:**
1. **Three states**: Closed (normal), Open (fail fast), Half-Open (test recovery)
2. **Thresholds**: Configure when to open and when to close
3. **Fallbacks**: Return cached data, defaults, or degraded responses
4. **Per-dependency**: Each service call gets its own circuit breaker

**Implementation considerations:**
- Track failures over sliding windows, not just consecutive
- Classify what counts as a failure (5xx yes, 4xx usually no)
- Monitor state changes and alert on opens
- Combine with timeouts, retries, and bulkheads

---

## ❓ Questions to Think About

### 1. Your circuit breaker opens after 5 failures, but you have 10 instances of your service calling the same dependency. Each instance has its own circuit breaker. How does this affect failure detection?

**Answer:** With 10 instances, total traffic to the dependency is 10x, but each circuit breaker only sees 1/10th of the traffic. If the dependency starts failing 50% of requests, each instance sees ~50% failure rate, and they'll each take time to accumulate 5 failures. However, they might open at different times due to traffic distribution. Solutions: (1) Use failure rate (50%) instead of absolute count (5). (2) Share circuit breaker state via Redis or distributed cache—when one instance opens, all instances see it. (3) Use service mesh (Istio) where circuit breaking is infrastructure-level and aggregated. (4) Accept the distributed behavior—it actually provides a softer degradation since not all instances open at once.

### 2. A circuit breaker is in HALF-OPEN state. You allow 1 test request, and it succeeds. The next real request fails. What state should you be in? What if you allowed 5 test requests and 4 succeeded, 1 failed?

**Answer:** Design choice: (1) **Strict approach**: Any failure in half-open immediately reopens. Even 4/5 successes means the service isn't stable. This is Netflix Hystrix's behavior. (2) **Percentage approach**: Require >50% success rate in half-open. 4/5 (80%) would close the circuit. (3) **Consecutive approach**: Require N consecutive successes. 4 successes then 1 failure resets the counter. The right choice depends on your tolerance for failures. Critical payment services might use strict approach. Less critical services might accept 80% success. Most implementations use the strict approach because a failure during recovery testing suggests the service isn't actually recovered.

### 3. Your checkout service has circuit breakers on payment, inventory, and shipping services. All three are failing. Users see "checkout unavailable." How do you provide partial functionality?

**Answer:** Implement graceful degradation: (1) **Payment fails**: Queue the order, charge later. Show "order received, payment processing." (2) **Inventory fails**: Accept order optimistically, reconcile later. Or show "inventory check unavailable, order may be delayed." (3) **Shipping fails**: Accept order, calculate shipping later. Show "shipping cost TBD." (4) **All fail**: Queue the entire order for processing when services recover. Show "high demand, order queued." The key is designing your business logic to handle partial information. Not everything needs to be synchronous—many operations can be eventually consistent. Each fallback should provide appropriate user feedback.

### 4. You set a 30-second timeout before testing recovery. The downstream service recovers in 5 seconds. Users wait 25 seconds unnecessarily. How can you detect faster recovery?

**Answer:** Several approaches: (1) **Adaptive timeout**: Start at 30s, but if service has been historically reliable, reduce timeout. Use exponential backoff with jitter. (2) **Probe periodically**: While open, send health check probes every 5 seconds (not to user traffic). If probe succeeds, move to half-open early. (3) **External health signal**: Subscribe to health status from the dependency (e.g., Kubernetes readiness). When it reports healthy, test immediately. (4) **Graduated half-open**: Instead of binary open/half-open, gradually increase traffic—1%, 5%, 25%, 100%—testing at each level. (5) **Circuit breaker as observer**: Don't block requests when open, just monitor. When you see successes (from other callers), close.

### 5. Your circuit breaker has a 50% failure threshold. Traffic is 1000 req/s. Normally 1% fail. Suddenly 10% fail. When does the circuit open?

**Answer:** With sliding window implementation tracking failure rate: at 10% failure rate, you're well below the 50% threshold, so the circuit never opens. This is correct behavior—10% failures might be acceptable. The question is whether 10% (10x normal) should trigger protection. Options: (1) Lower threshold to 5% (but then normal 1% variance might trip it). (2) Use anomaly detection—alert on significant change from baseline. (3) Track error rate derivative—if failures are accelerating, open preemptively. (4) Different thresholds for different error types—connection refused vs timeout vs 500. (5) Separate circuit breakers with different sensitivities for different operations.

### 6. A circuit breaker protects calls to a database. The database accepts connections but queries hang indefinitely. Your timeout is 5 seconds. What happens?

**Answer:** Each request waits 5 seconds, then times out and counts as a failure. After enough timeouts, the circuit opens. But during those timeouts: (1) Threads are blocked for 5 seconds each. (2) At 1000 req/s, you exhaust 5000 threads just waiting. (3) Thread pool saturation causes upstream failures. Solution: (1) Set aggressive connection timeout (500ms) separate from query timeout (5s). (2) Use async/non-blocking I/O—no thread blocking. (3) Use bulkhead—limit concurrent database calls to N (e.g., 100). (4) Database health check—if connection works but queries hang, that's a health check failure. (5) Combine circuit breaker with semaphore—if too many pending requests, reject new ones before they even try.

### 7. You're using circuit breakers in a service mesh (Istio). The mesh provides its own circuit breaking. Should you also have application-level circuit breakers?

**Answer:** Both have value: **Service mesh advantages**: Infrastructure-level, language-agnostic, centralized configuration, can aggregate across instances. **Application advantages**: Business logic awareness (which errors matter), custom fallbacks (return cached data), finer-grained control (per-operation not just per-service). Recommendation: Use both. Let the mesh handle infrastructure-level circuit breaking (connection failures, 5xx errors, latency). Use application-level for business logic (specific error codes, custom fallbacks, request-specific behavior). Coordinate thresholds—if mesh opens at 50%, application might open at 30% to fail fast before mesh does. Monitor both and understand their interaction.

### 8. Your circuit breaker's half-open state lets 1 request through every 30 seconds. During an outage lasting 10 minutes, how many requests hit the failing service?

**Answer:** In 10 minutes: (1) First 5 failures (to open) + (2) 10 minutes / 30 seconds = 20 half-open tests = 25 total requests to failing service. Compare to without circuit breaker at 1000 req/s: 600,000 requests over 10 minutes. The circuit breaker reduced load by 99.996%. However, consider: those 20 test requests during outage might be user requests that fail. To minimize user impact: (1) Use synthetic health check probes instead of real traffic for testing. (2) Longer timeout during extended outages (exponential backoff). (3) External recovery signal instead of periodic testing.

### 9. Your service has 50 downstream dependencies, each with a circuit breaker. How do you monitor and manage them?

**Answer:** At scale, you need: (1) **Registry**: Central registry of all circuit breakers with consistent naming. (2) **Dashboard**: Visualize all circuits—state, failure rate, request count. Color-code by state (green/yellow/red). (3) **Alerting**: Alert on state changes, especially opens. Group alerts to avoid noise. (4) **Correlation**: When multiple circuits open simultaneously, correlate to find root cause (shared dependency, network issue). (5) **Configuration management**: Centralize threshold config, allow runtime adjustment. (6) **Health endpoint**: Expose circuit breaker health in application health check. (7) **Testing**: Chaos engineering to verify circuits open correctly. (8) **Runbooks**: Document what to do when specific circuits open.

### 10. A junior developer asks: "Why not just use longer timeouts instead of circuit breakers?" How do you explain the difference?

**Answer:** Timeouts and circuit breakers solve different problems: **Timeouts** say "give up waiting after X seconds"—but you still waited X seconds, blocking a thread. With 1000 req/s and 5s timeout, you need 5000 threads just for waiting. **Circuit breakers** say "don't even try if it's probably going to fail"—you fail in microseconds, no waiting. Key differences: (1) **Resource usage**: Timeout blocks resources; circuit breaker frees them. (2) **Recovery**: Timeout retries every request; circuit breaker prevents hammering. (3) **Speed**: Timeout waits; circuit breaker fails instantly. (4) **Adaptation**: Timeout is static; circuit breaker learns from failures. (5) **Fallbacks**: Circuit breaker naturally integrates fallback logic. You need both: timeout prevents infinite waits, circuit breaker prevents wasted waits. Use together: 5s timeout + circuit breaker that opens after 5 timeouts.

---

**Next Module: [Module 24 - Retry Strategies](/output/blogs/distributed-systems-course/24-retry-strategies.md)**

**Previous Module: [Module 22 - Failure Detection](/output/blogs/distributed-systems-course/22-failure-detection.md)**
