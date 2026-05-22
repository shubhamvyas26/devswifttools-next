---
title: "Rate Limiting - Protecting Systems from Overload"
description: "Token bucket, leaky bucket, sliding window algorithms, and distributed rate limiting strategies."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["rate-limiting", "token-bucket", "traffic-control", "scalability"]
date: "2024-02-26"
author: "DevSwiftTools"
readtime: "50"
---

# Module 26: Rate Limiting — Protecting Systems from Overload

---

## 🔥 The Problem

It's 3:17 AM when the alert fires: our API latency just spiked to 45 seconds. We're receiving 280,000 requests per second—roughly 50x our normal traffic. A viral tweet linked to our service, and now millions of curious users are hammering our API simultaneously.

Our database connections are exhausted. The CPU is pegged at 100%. Response times are climbing. And worse—our legitimate customers, the ones paying us money, can't access the service because they're competing with this traffic flood.

Within 12 minutes, we're completely down. The database has stopped accepting connections. The application servers are in a restart loop. Recovery takes 47 minutes. We estimate $340,000 in lost revenue and immeasurable reputation damage.

**The solution was simple: rate limiting.** If we had rejected the excess traffic at the door instead of trying to process it all, our paying customers would have been fine. The viral traffic would have received "slow down" responses, but that's far better than everyone getting nothing.

### Why Systems Get Overwhelmed

Systems have finite capacity. When demand exceeds capacity, bad things happen:

| Resource | What Happens When Exhausted |
|----------|----------------------------|
| CPU | Requests queue indefinitely, timeouts cascade |
| Memory | OOM kills, process restarts, lost state |
| Database connections | All requests block waiting for connections |
| Disk I/O | Write buffers fill, fsync stalls, database crashes |
| Network bandwidth | Packet loss, TCP retransmits, congestion collapse |

**The math is brutal:**

```
Capacity: 1,000 requests/second
Incoming: 5,000 requests/second
Queue growth: 4,000 requests/second

After 10 seconds: 40,000 requests queued
Average latency: 40 seconds (queue time alone)
Timeout set to: 30 seconds
Result: Everything times out, 100% failure rate

With rate limiting (reject at 1,000/s):
  - 1,000 succeed (20%)
  - 4,000 get "429 Too Many Requests" instantly (80%)
  - System stays healthy
  - Legitimate users still served
```

The key insight: **it's better to reject excess traffic immediately than to accept it and fail slowly**.

### Real Rate Limiting Failures

**Twitter's 2022 API Incident**: A misconfiguration removed rate limits from internal endpoints. Automated scripts flooded the API, causing a 3-hour partial outage.

**GitHub's 2018 DDoS**: GitHub received 1.35 Tbps of traffic—the largest DDoS ever recorded at the time. Their rate limiting (via Akamai) helped, but the scale still caused 10 minutes of intermittent availability.

**Cloudflare's 2020 Outage**: A software bug in router rules caused a global 27-minute outage. The recovery was complicated by internal rate limits blocking deployment traffic.

---

## 💡 Inspiration

### Origins: Telephone Networks

Rate limiting concepts emerged from **telephone networks in the 1960s**. The Bell System faced a problem: during popular events (like the debut of a hit TV show with a call-in number), everyone tried to call at once. The network couldn't handle it.

Their solution was **call admission control**: if the network was overloaded, new calls would get a busy signal immediately rather than connecting and then failing. This protected callers who were already connected.

The key metrics they developed:
- **Call attempts per second** (arrival rate)
- **Calls in progress** (concurrent load)
- **Busy signals issued** (rejection rate)

### From Networks to Computers

**Token Bucket (1990s)**: Originally designed for ATM networks (the networking kind, not cash machines), the token bucket algorithm allowed bursts while enforcing average rates. It became the de facto standard for network traffic shaping.

**Leaky Bucket**: A complementary algorithm that smooths traffic into a constant rate. Where token bucket allows bursts, leaky bucket creates steady output—useful when downstream systems can't handle bursts.

**Sliding Window**: Emerged from web APIs in the 2000s as a more intuitive "X requests per Y seconds" model. Twitter's API was an early adopter, popularizing the pattern.

### The API Economy Era

The rise of public APIs in the 2010s made rate limiting essential for business:

| API | Rate Limit (2020s) | Business Reason |
|-----|-------------------|-----------------|
| Twitter | 450 requests/15min | Infrastructure protection |
| GitHub | 5,000 requests/hour | Fair usage |
| Stripe | 100 requests/second | Fraud prevention |
| OpenAI | Tokens/minute | Cost control |
| Google Maps | 50 requests/second | Quota enforcement |

Modern rate limiting serves multiple purposes:
- **Technical**: Protect infrastructure
- **Business**: Enforce pricing tiers
- **Security**: Prevent abuse
- **Fairness**: Ensure equitable access

---

## 🛠️ The Solution

We need a rate limiting system that:
- **Enforces limits accurately** at high throughput
- **Handles bursts** appropriately for the use case
- **Works across instances** in distributed deployments
- **Provides feedback** so clients can adapt
- **Supports multiple dimensions** (per-user, per-IP, per-endpoint)
- **Adapts** to system health

### Solution Overview

| Algorithm | Best For | Key Property |
|-----------|----------|--------------|
| **Token Bucket** | APIs with bursting | Allows bursts up to bucket size |
| **Leaky Bucket** | Smooth output rate | Constant output regardless of input |
| **Fixed Window** | Simple quotas | Easy to understand, boundary issues |
| **Sliding Window Log** | Accurate counting | Memory-intensive |
| **Sliding Window Counter** | Balanced accuracy/efficiency | Good approximation |

| Component | Purpose |
|-----------|---------|
| **Rate Limiter** | Core algorithm implementation |
| **Distributed Coordination** | Shared state across instances |
| **Multi-tier Limits** | Different limits per dimension |
| **Adaptive Limiting** | Adjust based on system health |
| **Response Headers** | Client feedback |

---

## 🔍 Detailed Explanation

### Part 1: Token Bucket — The Versatile Standard

The token bucket is the most widely used rate limiting algorithm. It models a bucket that holds tokens:
- Tokens are added at a constant rate (the "refill rate")
- Each request consumes one or more tokens
- If the bucket has enough tokens, the request proceeds
- If not, the request is rejected (or waits)
- The bucket has a maximum capacity (allowing bursts)

```go
package ratelimit

import (
    "context"
    "errors"
    "sync"
    "sync/atomic"
    "time"
)

// Common errors for rate limiting
var (
    ErrRateLimitExceeded = errors.New("rate limit exceeded")
    ErrRateLimitTimeout  = errors.New("rate limit wait timeout")
)

// TokenBucket implements the token bucket algorithm.
//
// The token bucket allows bursting: if the bucket has accumulated tokens
// (up to capacity), a burst of requests can proceed immediately.
// After the burst, requests proceed at the refill rate.
//
// Example: capacity=100, refillRate=10/s
//   - At t=0: bucket is full (100 tokens)
//   - 50 requests arrive: all succeed, 50 tokens remain
//   - At t=1: 60 tokens (50 + 10 refilled)
//   - 100 requests arrive: 60 succeed, 40 rejected
//   - At t=2: 10 tokens (0 + 10 refilled)
type TokenBucket struct {
    // capacity is the maximum tokens the bucket can hold.
    // This controls burst size: larger capacity = larger allowed bursts.
    capacity float64

    // refillRate is tokens added per second.
    // This controls sustained throughput: steady-state rate = refillRate.
    refillRate float64

    // Current state (protected by mutex)
    mu         sync.Mutex
    tokens     float64
    lastRefill time.Time

    // Metrics (atomic for lock-free reads)
    allowed  int64
    rejected int64
}

// TokenBucketConfig configures a token bucket.
type TokenBucketConfig struct {
    // Capacity is the maximum tokens (burst size).
    // Set to desired burst size.
    // Example: Allow 100 requests instantly, then rate-limit.
    Capacity float64

    // RefillRate is tokens per second (sustained rate).
    // Set to desired steady-state throughput.
    // Example: 10 means 10 requests/second sustained.
    RefillRate float64
}

// NewTokenBucket creates a token bucket starting at full capacity.
func NewTokenBucket(cfg TokenBucketConfig) *TokenBucket {
    return &TokenBucket{
        capacity:   cfg.Capacity,
        refillRate: cfg.RefillRate,
        tokens:     cfg.Capacity, // Start full
        lastRefill: time.Now(),
    }
}

// Allow checks if one token is available and consumes it.
// Returns true if allowed, false if rate limited.
// This is the hot path—should be fast.
func (tb *TokenBucket) Allow() bool {
    return tb.AllowN(1)
}

// AllowN checks if n tokens are available and consumes them.
// Useful when operations have different "costs."
func (tb *TokenBucket) AllowN(n float64) bool {
    tb.mu.Lock()
    defer tb.mu.Unlock()

    // Refill tokens based on elapsed time
    tb.refill()

    // Check if we have enough tokens
    if tb.tokens >= n {
        tb.tokens -= n
        atomic.AddInt64(&tb.allowed, 1)
        return true
    }

    atomic.AddInt64(&tb.rejected, 1)
    return false
}

// Wait blocks until a token is available or context is canceled.
// Returns nil if allowed, error if context canceled or deadline exceeded.
func (tb *TokenBucket) Wait(ctx context.Context) error {
    return tb.WaitN(ctx, 1)
}

// WaitN blocks until n tokens are available.
func (tb *TokenBucket) WaitN(ctx context.Context, n float64) error {
    tb.mu.Lock()
    tb.refill()

    // Fast path: tokens available now
    if tb.tokens >= n {
        tb.tokens -= n
        tb.mu.Unlock()
        atomic.AddInt64(&tb.allowed, 1)
        return nil
    }

    // Calculate wait time
    deficit := n - tb.tokens
    waitDuration := time.Duration(deficit / tb.refillRate * float64(time.Second))
    tb.mu.Unlock()

    // Wait for tokens
    timer := time.NewTimer(waitDuration)
    defer timer.Stop()

    select {
    case <-timer.C:
        // Try again after waiting
        return tb.WaitN(ctx, n)

    case <-ctx.Done():
        atomic.AddInt64(&tb.rejected, 1)
        return ctx.Err()
    }
}

// Reserve reserves tokens and returns when they'll be available.
// The caller must wait until the reservation's delay has passed.
// This allows callers to decide whether to wait or give up.
type Reservation struct {
    OK        bool          // Whether reservation was successful
    Tokens    float64       // Number of tokens reserved
    TimeToAct time.Time     // When the tokens will be available
    bucket    *TokenBucket  // Reference back to bucket
    canceled  bool          // Whether reservation was canceled
}

// Reserve reserves n tokens and returns a reservation.
// Unlike Wait, this returns immediately with information about
// when the tokens will be available.
func (tb *TokenBucket) Reserve(n float64) *Reservation {
    tb.mu.Lock()
    defer tb.mu.Unlock()

    tb.refill()

    now := time.Now()

    // Tokens available immediately
    if tb.tokens >= n {
        tb.tokens -= n
        return &Reservation{
            OK:        true,
            Tokens:    n,
            TimeToAct: now,
            bucket:    tb,
        }
    }

    // Calculate when tokens will be available
    deficit := n - tb.tokens
    waitDuration := time.Duration(deficit / tb.refillRate * float64(time.Second))

    // Reserve all current tokens plus future tokens
    tb.tokens = 0

    return &Reservation{
        OK:        true,
        Tokens:    n,
        TimeToAct: now.Add(waitDuration),
        bucket:    tb,
    }
}

// Delay returns how long to wait before the reservation is ready.
func (r *Reservation) Delay() time.Duration {
    if r.canceled {
        return 0
    }
    delay := time.Until(r.TimeToAct)
    if delay < 0 {
        return 0
    }
    return delay
}

// Cancel cancels the reservation and returns tokens to the bucket.
// Call this if you decide not to proceed with the reserved action.
func (r *Reservation) Cancel() {
    if r.canceled || !r.OK {
        return
    }
    r.canceled = true

    r.bucket.mu.Lock()
    defer r.bucket.mu.Unlock()

    // Return tokens (but don't exceed capacity)
    r.bucket.tokens += r.Tokens
    if r.bucket.tokens > r.bucket.capacity {
        r.bucket.tokens = r.bucket.capacity
    }
}

// refill adds tokens based on elapsed time.
// Caller must hold the mutex.
func (tb *TokenBucket) refill() {
    now := time.Now()
    elapsed := now.Sub(tb.lastRefill).Seconds()

    // Add tokens (capped at capacity)
    tb.tokens += elapsed * tb.refillRate
    if tb.tokens > tb.capacity {
        tb.tokens = tb.capacity
    }

    tb.lastRefill = now
}

// Status returns current bucket state.
type TokenBucketStatus struct {
    Tokens     float64 // Current tokens available
    Capacity   float64 // Maximum tokens
    RefillRate float64 // Tokens per second
    Allowed    int64   // Total requests allowed
    Rejected   int64   // Total requests rejected
}

func (tb *TokenBucket) Status() TokenBucketStatus {
    tb.mu.Lock()
    tb.refill()
    tokens := tb.tokens
    tb.mu.Unlock()

    return TokenBucketStatus{
        Tokens:     tokens,
        Capacity:   tb.capacity,
        RefillRate: tb.refillRate,
        Allowed:    atomic.LoadInt64(&tb.allowed),
        Rejected:   atomic.LoadInt64(&tb.rejected),
    }
}

// TokensAvailable returns the current number of tokens without consuming any.
func (tb *TokenBucket) TokensAvailable() float64 {
    tb.mu.Lock()
    defer tb.mu.Unlock()
    tb.refill()
    return tb.tokens
}
```

### Part 2: Sliding Window — Accurate Request Counting

The sliding window algorithm counts requests in a moving time window. It's more intuitive than token bucket ("100 requests per minute") and doesn't have fixed window boundary issues.

```go
package ratelimit

import (
    "sync"
    "time"
)

// SlidingWindowLog implements sliding window using a log of timestamps.
// It's the most accurate approach but uses memory proportional to
// the request rate (one entry per request in the window).
//
// Use when:
// - Accuracy is critical
// - Request rate is relatively low
// - You need to know exact request times
type SlidingWindowLog struct {
    limit       int           // Maximum requests per window
    window      time.Duration // Window size
    timestamps  []time.Time   // Request timestamps

    mu sync.Mutex

    // Metrics
    allowed  int64
    rejected int64
}

// NewSlidingWindowLog creates a sliding window log limiter.
func NewSlidingWindowLog(limit int, window time.Duration) *SlidingWindowLog {
    return &SlidingWindowLog{
        limit:      limit,
        window:     window,
        timestamps: make([]time.Time, 0, limit),
    }
}

// Allow checks if a request is allowed and records it if so.
func (swl *SlidingWindowLog) Allow() bool {
    swl.mu.Lock()
    defer swl.mu.Unlock()

    now := time.Now()
    windowStart := now.Add(-swl.window)

    // Remove timestamps outside the window
    // This is O(n) but n is bounded by limit
    valid := 0
    for _, ts := range swl.timestamps {
        if ts.After(windowStart) {
            swl.timestamps[valid] = ts
            valid++
        }
    }
    swl.timestamps = swl.timestamps[:valid]

    // Check if under limit
    if len(swl.timestamps) >= swl.limit {
        swl.rejected++
        return false
    }

    // Record this request
    swl.timestamps = append(swl.timestamps, now)
    swl.allowed++
    return true
}

// Count returns current request count in the window.
func (swl *SlidingWindowLog) Count() int {
    swl.mu.Lock()
    defer swl.mu.Unlock()

    now := time.Now()
    windowStart := now.Add(-swl.window)

    count := 0
    for _, ts := range swl.timestamps {
        if ts.After(windowStart) {
            count++
        }
    }
    return count
}

// ResetTime returns when the oldest request will expire.
func (swl *SlidingWindowLog) ResetTime() time.Time {
    swl.mu.Lock()
    defer swl.mu.Unlock()

    if len(swl.timestamps) == 0 {
        return time.Now()
    }

    return swl.timestamps[0].Add(swl.window)
}

// -------------------------------------------------------------------
// Sliding Window Counter - Memory Efficient
// -------------------------------------------------------------------

// SlidingWindowCounter implements sliding window using counters.
// It divides the window into sub-windows (buckets) and counts requests
// per bucket. Less accurate than the log but uses constant memory.
//
// Use when:
// - High request rates make log storage impractical
// - Approximate counting is acceptable
// - Memory efficiency is important
type SlidingWindowCounter struct {
    limit     int           // Maximum requests per window
    window    time.Duration // Window size
    precision time.Duration // Bucket size (sub-window)

    buckets map[int64]int // bucket timestamp -> count
    mu      sync.Mutex

    allowed  int64
    rejected int64
}

// NewSlidingWindowCounter creates a counter-based sliding window.
// precision determines the granularity: smaller = more accurate but more buckets.
// A good default is window/10 (e.g., 6-second buckets for 60-second window).
func NewSlidingWindowCounter(limit int, window, precision time.Duration) *SlidingWindowCounter {
    return &SlidingWindowCounter{
        limit:     limit,
        window:    window,
        precision: precision,
        buckets:   make(map[int64]int),
    }
}

// Allow checks if a request is allowed.
func (swc *SlidingWindowCounter) Allow() bool {
    swc.mu.Lock()
    defer swc.mu.Unlock()

    now := time.Now()
    currentBucket := now.UnixNano() / int64(swc.precision)
    windowStart := now.Add(-swc.window).UnixNano() / int64(swc.precision)

    // Clean old buckets
    for bucket := range swc.buckets {
        if bucket < windowStart {
            delete(swc.buckets, bucket)
        }
    }

    // Count requests in window
    count := 0
    for bucket, n := range swc.buckets {
        if bucket >= windowStart {
            count += n
        }
    }

    // Check limit
    if count >= swc.limit {
        swc.rejected++
        return false
    }

    // Record request
    swc.buckets[currentBucket]++
    swc.allowed++
    return true
}

// Count returns approximate request count in the window.
func (swc *SlidingWindowCounter) Count() int {
    swc.mu.Lock()
    defer swc.mu.Unlock()

    now := time.Now()
    windowStart := now.Add(-swc.window).UnixNano() / int64(swc.precision)

    count := 0
    for bucket, n := range swc.buckets {
        if bucket >= windowStart {
            count += n
        }
    }
    return count
}

// -------------------------------------------------------------------
// Fixed Window Counter - Simplest but boundary issues
// -------------------------------------------------------------------

// FixedWindowCounter implements fixed-window rate limiting.
// Simple and efficient but has a boundary problem: 2x the limit
// can pass if requests cluster around window boundaries.
//
// Example: limit=100 per minute
// - 99 requests at 0:59
// - 99 requests at 1:01
// - 198 requests in 2 seconds, but neither window exceeded
//
// Use when:
// - Simplicity is paramount
// - Boundary issues are acceptable
// - You want the fastest possible implementation
type FixedWindowCounter struct {
    limit  int
    window time.Duration

    mu         sync.Mutex
    count      int
    windowStart time.Time

    allowed  int64
    rejected int64
}

func NewFixedWindowCounter(limit int, window time.Duration) *FixedWindowCounter {
    return &FixedWindowCounter{
        limit:       limit,
        window:      window,
        windowStart: time.Now(),
    }
}

func (fwc *FixedWindowCounter) Allow() bool {
    fwc.mu.Lock()
    defer fwc.mu.Unlock()

    now := time.Now()

    // Reset window if expired
    if now.Sub(fwc.windowStart) >= fwc.window {
        fwc.windowStart = now
        fwc.count = 0
    }

    // Check limit
    if fwc.count >= fwc.limit {
        fwc.rejected++
        return false
    }

    fwc.count++
    fwc.allowed++
    return true
}

func (fwc *FixedWindowCounter) Count() int {
    fwc.mu.Lock()
    defer fwc.mu.Unlock()
    return fwc.count
}

func (fwc *FixedWindowCounter) ResetTime() time.Time {
    fwc.mu.Lock()
    defer fwc.mu.Unlock()
    return fwc.windowStart.Add(fwc.window)
}
```

### Part 3: Leaky Bucket — Smooth Output Rate

The leaky bucket produces a constant output rate regardless of input burstiness. It's like a bucket with a hole: water (requests) flows in, but drains out at a constant rate.

```go
package ratelimit

import (
    "context"
    "sync"
    "sync/atomic"
    "time"
)

// LeakyBucket implements the leaky bucket algorithm.
// Unlike token bucket, leaky bucket smooths output: even if 100 requests
// arrive instantly, they're processed at a constant rate.
//
// This is useful when the downstream system can't handle bursts.
// For example, sending emails: even if 1000 users sign up at once,
// you might want to send welcome emails at a constant rate to avoid
// overwhelming the email provider.
//
// Trade-off: Higher latency (requests queue), but smoother output.
type LeakyBucket struct {
    // capacity is the maximum queue size.
    // If the queue is full, new requests are rejected.
    capacity int

    // leakInterval is the time between processing each request.
    // leak rate = 1 / leakInterval
    leakInterval time.Duration

    // queue holds pending requests
    queue chan *leakyRequest

    // Control
    stopCh chan struct{}
    wg     sync.WaitGroup

    // Metrics
    processed int64
    dropped   int64
    queueLen  int64
}

type leakyRequest struct {
    doneCh chan struct{}
}

// LeakyBucketConfig configures a leaky bucket.
type LeakyBucketConfig struct {
    // Capacity is the maximum queue size.
    Capacity int

    // LeakRate is requests processed per second.
    LeakRate float64
}

// NewLeakyBucket creates a leaky bucket and starts the leak goroutine.
func NewLeakyBucket(cfg LeakyBucketConfig) *LeakyBucket {
    leakInterval := time.Duration(float64(time.Second) / cfg.LeakRate)

    lb := &LeakyBucket{
        capacity:     cfg.Capacity,
        leakInterval: leakInterval,
        queue:        make(chan *leakyRequest, cfg.Capacity),
        stopCh:       make(chan struct{}),
    }

    lb.wg.Add(1)
    go lb.leak()

    return lb
}

// leak processes requests at a constant rate.
func (lb *LeakyBucket) leak() {
    defer lb.wg.Done()

    ticker := time.NewTicker(lb.leakInterval)
    defer ticker.Stop()

    for {
        select {
        case <-ticker.C:
            select {
            case req := <-lb.queue:
                atomic.AddInt64(&lb.queueLen, -1)
                atomic.AddInt64(&lb.processed, 1)
                close(req.doneCh) // Signal completion
            default:
                // Queue empty, nothing to process
            }

        case <-lb.stopCh:
            return
        }
    }
}

// Submit adds a request to the bucket.
// Returns true if queued, false if bucket is full.
// This returns immediately—use Wait if you want to block.
func (lb *LeakyBucket) Submit() bool {
    req := &leakyRequest{
        doneCh: make(chan struct{}),
    }

    select {
    case lb.queue <- req:
        atomic.AddInt64(&lb.queueLen, 1)
        return true
    default:
        atomic.AddInt64(&lb.dropped, 1)
        return false
    }
}

// Wait adds a request and waits for it to be processed.
// Returns nil when processed, error if context canceled or bucket full.
func (lb *LeakyBucket) Wait(ctx context.Context) error {
    req := &leakyRequest{
        doneCh: make(chan struct{}),
    }

    // Try to queue
    select {
    case lb.queue <- req:
        atomic.AddInt64(&lb.queueLen, 1)
    default:
        atomic.AddInt64(&lb.dropped, 1)
        return ErrRateLimitExceeded
    }

    // Wait for processing
    select {
    case <-req.doneCh:
        return nil
    case <-ctx.Done():
        // We're already queued, can't remove it.
        // The request will still be processed, but we won't wait.
        return ctx.Err()
    }
}

// QueueLength returns the current queue length.
func (lb *LeakyBucket) QueueLength() int {
    return int(atomic.LoadInt64(&lb.queueLen))
}

// Stop stops the leaky bucket.
// Pending requests in the queue will not be processed.
func (lb *LeakyBucket) Stop() {
    close(lb.stopCh)
    lb.wg.Wait()
}

// Stats returns bucket statistics.
type LeakyBucketStats struct {
    Capacity    int
    QueueLength int
    Processed   int64
    Dropped     int64
    LeakRate    float64
}

func (lb *LeakyBucket) Stats() LeakyBucketStats {
    return LeakyBucketStats{
        Capacity:    lb.capacity,
        QueueLength: int(atomic.LoadInt64(&lb.queueLen)),
        Processed:   atomic.LoadInt64(&lb.processed),
        Dropped:     atomic.LoadInt64(&lb.dropped),
        LeakRate:    float64(time.Second) / float64(lb.leakInterval),
    }
}
```

### Part 4: Distributed Rate Limiting with Redis

In multi-instance deployments, each instance needs to see the same rate limit state. Redis provides atomic operations and shared state.

```go
package ratelimit

import (
    "context"
    "fmt"
    "time"

    "github.com/redis/go-redis/v9"
)

// RedisRateLimiter provides distributed rate limiting backed by Redis.
// All instances share the same state, ensuring accurate global limits.
type RedisRateLimiter struct {
    client *redis.Client
    prefix string
}

// NewRedisRateLimiter creates a Redis-backed rate limiter.
func NewRedisRateLimiter(client *redis.Client, prefix string) *RedisRateLimiter {
    return &RedisRateLimiter{
        client: client,
        prefix: prefix,
    }
}

// -------------------------------------------------------------------
// Sliding Window Log (Redis Sorted Set)
// -------------------------------------------------------------------

// slidingWindowScript is a Lua script for atomic sliding window operations.
// Using Lua ensures the check-and-update is atomic.
var slidingWindowScript = redis.NewScript(`
    local key = KEYS[1]
    local now = tonumber(ARGV[1])
    local window_start = tonumber(ARGV[2])
    local limit = tonumber(ARGV[3])
    local window_ms = tonumber(ARGV[4])
    local request_id = ARGV[5]

    -- Remove expired entries
    redis.call('ZREMRANGEBYSCORE', key, '-inf', window_start)

    -- Count current entries
    local count = redis.call('ZCARD', key)

    if count < limit then
        -- Add new entry (score = timestamp, member = unique ID)
        redis.call('ZADD', key, now, request_id)
        -- Set expiration on the key
        redis.call('PEXPIRE', key, window_ms)
        return {1, limit - count - 1}  -- allowed, remaining
    end

    return {0, 0}  -- rejected, remaining
`)

// SlidingWindowAllow checks rate limit using sliding window log.
// Returns: allowed bool, remaining int, error
func (rl *RedisRateLimiter) SlidingWindowAllow(
    ctx context.Context,
    key string,
    limit int,
    window time.Duration,
) (bool, int, error) {
    now := time.Now()
    redisKey := fmt.Sprintf("%s:sw:%s", rl.prefix, key)
    requestID := fmt.Sprintf("%d-%d", now.UnixNano(), randInt())

    result, err := slidingWindowScript.Run(ctx, rl.client, []string{redisKey},
        now.UnixMilli(),
        now.Add(-window).UnixMilli(),
        limit,
        window.Milliseconds(),
        requestID,
    ).Slice()

    if err != nil {
        return false, 0, fmt.Errorf("redis script error: %w", err)
    }

    allowed := result[0].(int64) == 1
    remaining := int(result[1].(int64))

    return allowed, remaining, nil
}

// -------------------------------------------------------------------
// Token Bucket (Redis Hash)
// -------------------------------------------------------------------

var tokenBucketScript = redis.NewScript(`
    local key = KEYS[1]
    local capacity = tonumber(ARGV[1])
    local refill_rate = tonumber(ARGV[2])
    local now = tonumber(ARGV[3])
    local requested = tonumber(ARGV[4])

    -- Get current state
    local bucket = redis.call('HMGET', key, 'tokens', 'last_refill')
    local tokens = tonumber(bucket[1])
    local last_refill = tonumber(bucket[2])

    -- Initialize if new
    if tokens == nil then
        tokens = capacity
        last_refill = now
    end

    -- Refill tokens
    local elapsed = (now - last_refill) / 1000  -- Convert ms to seconds
    tokens = math.min(capacity, tokens + elapsed * refill_rate)

    -- Check and consume
    if tokens >= requested then
        tokens = tokens - requested
        redis.call('HMSET', key, 'tokens', tokens, 'last_refill', now)
        -- Expire key after bucket would be full
        local ttl = math.ceil(capacity / refill_rate) + 1
        redis.call('EXPIRE', key, ttl)
        return {1, math.floor(tokens)}  -- allowed, remaining
    end

    -- Update state even on rejection (for accurate token count)
    redis.call('HMSET', key, 'tokens', tokens, 'last_refill', now)
    return {0, math.floor(tokens)}  -- rejected, remaining
`)

// TokenBucketAllow checks rate limit using token bucket.
func (rl *RedisRateLimiter) TokenBucketAllow(
    ctx context.Context,
    key string,
    capacity float64,
    refillRate float64,
    tokens float64,
) (bool, int, error) {
    now := time.Now()
    redisKey := fmt.Sprintf("%s:tb:%s", rl.prefix, key)

    result, err := tokenBucketScript.Run(ctx, rl.client, []string{redisKey},
        capacity,
        refillRate,
        now.UnixMilli(),
        tokens,
    ).Slice()

    if err != nil {
        return false, 0, fmt.Errorf("redis script error: %w", err)
    }

    allowed := result[0].(int64) == 1
    remaining := int(result[1].(int64))

    return allowed, remaining, nil
}

// -------------------------------------------------------------------
// Fixed Window Counter (Simple Redis INCR)
// -------------------------------------------------------------------

// FixedWindowAllow checks rate limit using fixed window.
// Simple but has boundary issues.
func (rl *RedisRateLimiter) FixedWindowAllow(
    ctx context.Context,
    key string,
    limit int,
    window time.Duration,
) (bool, int, time.Duration, error) {
    now := time.Now()
    windowKey := fmt.Sprintf("%s:fw:%s:%d",
        rl.prefix, key, now.Unix()/int64(window.Seconds()))

    // Use pipeline for atomicity
    pipe := rl.client.Pipeline()
    incrCmd := pipe.Incr(ctx, windowKey)
    pipe.Expire(ctx, windowKey, window)
    ttlCmd := pipe.TTL(ctx, windowKey)

    _, err := pipe.Exec(ctx)
    if err != nil {
        return false, 0, 0, fmt.Errorf("redis pipeline error: %w", err)
    }

    count := int(incrCmd.Val())
    ttl := ttlCmd.Val()

    remaining := limit - count
    if remaining < 0 {
        remaining = 0
    }

    return count <= limit, remaining, ttl, nil
}

// randInt generates a random int for unique request IDs.
func randInt() int64 {
    return time.Now().UnixNano() % 1000000
}
```

### Part 5: Multi-Dimensional Rate Limiting

Real systems need limits on multiple dimensions: per user, per IP, per API key, globally.

```go
package ratelimit

import (
    "context"
    "fmt"
    "sync"
)

// MultiDimensionLimiter applies rate limits across multiple dimensions.
// A request must pass ALL dimension checks to be allowed.
//
// Example dimensions:
// - Global: 10,000 requests/second total
// - Per IP: 100 requests/second
// - Per User: 50 requests/second
// - Per Endpoint: 1,000 requests/second
type MultiDimensionLimiter struct {
    dimensions map[string]*DimensionConfig
    limiters   sync.Map // dimension:key -> *TokenBucket

    mu sync.RWMutex
}

// DimensionConfig configures a rate limit dimension.
type DimensionConfig struct {
    Name        string
    Capacity    float64
    RefillRate  float64
    KeyExtractor func(ctx context.Context) string
}

// NewMultiDimensionLimiter creates a multi-dimension limiter.
func NewMultiDimensionLimiter() *MultiDimensionLimiter {
    return &MultiDimensionLimiter{
        dimensions: make(map[string]*DimensionConfig),
    }
}

// AddDimension adds a rate limit dimension.
func (mdl *MultiDimensionLimiter) AddDimension(cfg DimensionConfig) {
    mdl.mu.Lock()
    defer mdl.mu.Unlock()
    mdl.dimensions[cfg.Name] = &cfg
}

// Allow checks all dimensions and returns whether the request is allowed.
// Returns the name of the first dimension that rejected, or empty if allowed.
func (mdl *MultiDimensionLimiter) Allow(ctx context.Context) (bool, string) {
    mdl.mu.RLock()
    dims := make([]*DimensionConfig, 0, len(mdl.dimensions))
    for _, dim := range mdl.dimensions {
        dims = append(dims, dim)
    }
    mdl.mu.RUnlock()

    // Check each dimension
    for _, dim := range dims {
        key := dim.KeyExtractor(ctx)
        limiterKey := fmt.Sprintf("%s:%s", dim.Name, key)

        limiter := mdl.getOrCreateLimiter(limiterKey, dim)

        if !limiter.Allow() {
            return false, dim.Name
        }
    }

    return true, ""
}

func (mdl *MultiDimensionLimiter) getOrCreateLimiter(key string, cfg *DimensionConfig) *TokenBucket {
    if val, ok := mdl.limiters.Load(key); ok {
        return val.(*TokenBucket)
    }

    limiter := NewTokenBucket(TokenBucketConfig{
        Capacity:   cfg.Capacity,
        RefillRate: cfg.RefillRate,
    })

    actual, _ := mdl.limiters.LoadOrStore(key, limiter)
    return actual.(*TokenBucket)
}

// -------------------------------------------------------------------
// API Rate Limiter with Common Dimensions
// -------------------------------------------------------------------

// APIRateLimiter provides standard rate limiting for HTTP APIs.
type APIRateLimiter struct {
    global      *TokenBucket
    perIP       sync.Map // IP -> *TokenBucket
    perUser     sync.Map // UserID -> *TokenBucket
    perAPIKey   sync.Map // APIKey -> *TokenBucket

    ipConfig     TokenBucketConfig
    userConfig   TokenBucketConfig
    apiKeyConfig TokenBucketConfig
}

// APIRateLimiterConfig configures the API rate limiter.
type APIRateLimiterConfig struct {
    // Global limits (applies to all requests)
    GlobalCapacity   float64
    GlobalRefillRate float64

    // Per-IP limits
    IPCapacity   float64
    IPRefillRate float64

    // Per-user limits
    UserCapacity   float64
    UserRefillRate float64

    // Per-API-key limits
    APIKeyCapacity   float64
    APIKeyRefillRate float64
}

// DefaultAPIRateLimiterConfig returns reasonable defaults.
func DefaultAPIRateLimiterConfig() APIRateLimiterConfig {
    return APIRateLimiterConfig{
        GlobalCapacity:   10000,
        GlobalRefillRate: 1000,   // 1000/s global

        IPCapacity:   200,
        IPRefillRate: 20,         // 20/s per IP

        UserCapacity:   100,
        UserRefillRate: 10,       // 10/s per user

        APIKeyCapacity:   1000,
        APIKeyRefillRate: 100,    // 100/s per API key
    }
}

// NewAPIRateLimiter creates an API rate limiter.
func NewAPIRateLimiter(cfg APIRateLimiterConfig) *APIRateLimiter {
    return &APIRateLimiter{
        global: NewTokenBucket(TokenBucketConfig{
            Capacity:   cfg.GlobalCapacity,
            RefillRate: cfg.GlobalRefillRate,
        }),
        ipConfig: TokenBucketConfig{
            Capacity:   cfg.IPCapacity,
            RefillRate: cfg.IPRefillRate,
        },
        userConfig: TokenBucketConfig{
            Capacity:   cfg.UserCapacity,
            RefillRate: cfg.UserRefillRate,
        },
        apiKeyConfig: TokenBucketConfig{
            Capacity:   cfg.APIKeyCapacity,
            RefillRate: cfg.APIKeyRefillRate,
        },
    }
}

// RateLimitResult contains the result of a rate limit check.
type RateLimitResult struct {
    Allowed       bool
    LimitedBy     string // Which dimension caused rejection
    Remaining     int    // Tokens remaining in the limiting dimension
    RetryAfter    time.Duration
}

// Check checks all rate limits for a request.
func (arl *APIRateLimiter) Check(ip, userID, apiKey string) RateLimitResult {
    // Check global first (cheapest)
    if !arl.global.Allow() {
        return RateLimitResult{
            Allowed:   false,
            LimitedBy: "global",
        }
    }

    // Check per-IP
    if ip != "" {
        ipLimiter := arl.getOrCreateIPLimiter(ip)
        if !ipLimiter.Allow() {
            return RateLimitResult{
                Allowed:   false,
                LimitedBy: "ip",
            }
        }
    }

    // Check per-user
    if userID != "" {
        userLimiter := arl.getOrCreateUserLimiter(userID)
        if !userLimiter.Allow() {
            return RateLimitResult{
                Allowed:   false,
                LimitedBy: "user",
            }
        }
    }

    // Check per-API-key
    if apiKey != "" {
        keyLimiter := arl.getOrCreateAPIKeyLimiter(apiKey)
        if !keyLimiter.Allow() {
            return RateLimitResult{
                Allowed:   false,
                LimitedBy: "apikey",
            }
        }
    }

    return RateLimitResult{
        Allowed: true,
    }
}

func (arl *APIRateLimiter) getOrCreateIPLimiter(ip string) *TokenBucket {
    if val, ok := arl.perIP.Load(ip); ok {
        return val.(*TokenBucket)
    }
    limiter := NewTokenBucket(arl.ipConfig)
    actual, _ := arl.perIP.LoadOrStore(ip, limiter)
    return actual.(*TokenBucket)
}

func (arl *APIRateLimiter) getOrCreateUserLimiter(userID string) *TokenBucket {
    if val, ok := arl.perUser.Load(userID); ok {
        return val.(*TokenBucket)
    }
    limiter := NewTokenBucket(arl.userConfig)
    actual, _ := arl.perUser.LoadOrStore(userID, limiter)
    return actual.(*TokenBucket)
}

func (arl *APIRateLimiter) getOrCreateAPIKeyLimiter(apiKey string) *TokenBucket {
    if val, ok := arl.perAPIKey.Load(apiKey); ok {
        return val.(*TokenBucket)
    }
    limiter := NewTokenBucket(arl.apiKeyConfig)
    actual, _ := arl.perAPIKey.LoadOrStore(apiKey, limiter)
    return actual.(*TokenBucket)
}

// Cleanup removes limiters that haven't been used recently.
// Call this periodically to prevent memory growth.
func (arl *APIRateLimiter) Cleanup() {
    // In production, track last access time and remove stale entries
    // This is a simplified version
}
```

### Part 6: Adaptive Rate Limiting

Static limits are guesses. Adaptive limits respond to actual system health:

```go
package ratelimit

import (
    "sync"
    "sync/atomic"
    "time"
)

// AdaptiveRateLimiter adjusts limits based on system health metrics.
// When the system is healthy, limits can increase.
// When the system is struggling, limits decrease to protect it.
type AdaptiveRateLimiter struct {
    baseLimiter *TokenBucket

    // Current effective rate
    currentRate float64
    baseRate    float64
    minRate     float64
    maxRate     float64

    // Health metrics
    latencyWindow    *PercentileWindow
    errorWindow      *RateWindow

    // Thresholds
    targetLatencyP99 time.Duration
    maxErrorRate     float64

    // Adjustment
    adjustInterval time.Duration
    increaseFactor float64 // e.g., 1.1 for 10% increase
    decreaseFactor float64 // e.g., 0.8 for 20% decrease

    mu      sync.Mutex
    closeCh chan struct{}
}

// PercentileWindow tracks latencies for percentile calculation.
type PercentileWindow struct {
    values []time.Duration
    index  int
    size   int
    count  int
    mu     sync.Mutex
}

func NewPercentileWindow(size int) *PercentileWindow {
    return &PercentileWindow{
        values: make([]time.Duration, size),
        size:   size,
    }
}

func (pw *PercentileWindow) Add(d time.Duration) {
    pw.mu.Lock()
    defer pw.mu.Unlock()

    pw.values[pw.index] = d
    pw.index = (pw.index + 1) % pw.size
    if pw.count < pw.size {
        pw.count++
    }
}

func (pw *PercentileWindow) Percentile(p float64) time.Duration {
    pw.mu.Lock()
    defer pw.mu.Unlock()

    if pw.count == 0 {
        return 0
    }

    // Copy and sort
    sorted := make([]time.Duration, pw.count)
    copy(sorted, pw.values[:pw.count])

    // Simple insertion sort (fine for small windows)
    for i := 1; i < len(sorted); i++ {
        for j := i; j > 0 && sorted[j-1] > sorted[j]; j-- {
            sorted[j-1], sorted[j] = sorted[j], sorted[j-1]
        }
    }

    idx := int(float64(len(sorted)-1) * p)
    return sorted[idx]
}

// RateWindow tracks success/failure rate.
type RateWindow struct {
    successes int64
    failures  int64
    window    time.Duration
    buckets   []rateBucket
    bucketIdx int
    mu        sync.Mutex
}

type rateBucket struct {
    successes int64
    failures  int64
    timestamp time.Time
}

func NewRateWindow(window time.Duration, numBuckets int) *RateWindow {
    return &RateWindow{
        window:  window,
        buckets: make([]rateBucket, numBuckets),
    }
}

func (rw *RateWindow) RecordSuccess() {
    atomic.AddInt64(&rw.successes, 1)
}

func (rw *RateWindow) RecordFailure() {
    atomic.AddInt64(&rw.failures, 1)
}

func (rw *RateWindow) ErrorRate() float64 {
    s := atomic.LoadInt64(&rw.successes)
    f := atomic.LoadInt64(&rw.failures)
    total := s + f
    if total == 0 {
        return 0
    }
    return float64(f) / float64(total)
}

// AdaptiveConfig configures adaptive rate limiting.
type AdaptiveConfig struct {
    // Base configuration
    BaseRate     float64 // Starting rate
    BaseCapacity float64 // Bucket capacity

    // Rate bounds
    MinRate float64
    MaxRate float64

    // Health thresholds
    TargetLatencyP99 time.Duration // Target P99 latency
    MaxErrorRate     float64       // Maximum acceptable error rate (0.0-1.0)

    // Adjustment behavior
    AdjustInterval time.Duration
    IncreaseFactor float64 // How much to increase when healthy
    DecreaseFactor float64 // How much to decrease when unhealthy
}

// DefaultAdaptiveConfig returns reasonable defaults.
func DefaultAdaptiveConfig() AdaptiveConfig {
    return AdaptiveConfig{
        BaseRate:         100,
        BaseCapacity:     200,
        MinRate:          10,
        MaxRate:          1000,
        TargetLatencyP99: 100 * time.Millisecond,
        MaxErrorRate:     0.05,
        AdjustInterval:   10 * time.Second,
        IncreaseFactor:   1.1,
        DecreaseFactor:   0.8,
    }
}

// NewAdaptiveRateLimiter creates an adaptive rate limiter.
func NewAdaptiveRateLimiter(cfg AdaptiveConfig) *AdaptiveRateLimiter {
    arl := &AdaptiveRateLimiter{
        baseLimiter: NewTokenBucket(TokenBucketConfig{
            Capacity:   cfg.BaseCapacity,
            RefillRate: cfg.BaseRate,
        }),
        currentRate:      cfg.BaseRate,
        baseRate:         cfg.BaseRate,
        minRate:          cfg.MinRate,
        maxRate:          cfg.MaxRate,
        latencyWindow:    NewPercentileWindow(1000),
        errorWindow:      NewRateWindow(time.Minute, 6),
        targetLatencyP99: cfg.TargetLatencyP99,
        maxErrorRate:     cfg.MaxErrorRate,
        adjustInterval:   cfg.AdjustInterval,
        increaseFactor:   cfg.IncreaseFactor,
        decreaseFactor:   cfg.DecreaseFactor,
        closeCh:          make(chan struct{}),
    }

    go arl.adjustLoop()

    return arl
}

// Allow checks if a request is allowed.
func (arl *AdaptiveRateLimiter) Allow() bool {
    return arl.baseLimiter.Allow()
}

// RecordLatency records a request's latency for adaptive adjustment.
func (arl *AdaptiveRateLimiter) RecordLatency(d time.Duration) {
    arl.latencyWindow.Add(d)
}

// RecordSuccess records a successful request.
func (arl *AdaptiveRateLimiter) RecordSuccess() {
    arl.errorWindow.RecordSuccess()
}

// RecordFailure records a failed request.
func (arl *AdaptiveRateLimiter) RecordFailure() {
    arl.errorWindow.RecordFailure()
}

func (arl *AdaptiveRateLimiter) adjustLoop() {
    ticker := time.NewTicker(arl.adjustInterval)
    defer ticker.Stop()

    for {
        select {
        case <-ticker.C:
            arl.adjust()
        case <-arl.closeCh:
            return
        }
    }
}

func (arl *AdaptiveRateLimiter) adjust() {
    arl.mu.Lock()
    defer arl.mu.Unlock()

    p99 := arl.latencyWindow.Percentile(0.99)
    errorRate := arl.errorWindow.ErrorRate()

    newRate := arl.currentRate

    // Check health conditions
    isUnhealthy := false

    if errorRate > arl.maxErrorRate {
        // High error rate - decrease significantly
        newRate *= arl.decreaseFactor
        isUnhealthy = true
    }

    if p99 > arl.targetLatencyP99 {
        // High latency - decrease
        newRate *= arl.decreaseFactor
        isUnhealthy = true
    }

    // If healthy, try to increase
    if !isUnhealthy && p99 < arl.targetLatencyP99/2 && errorRate < arl.maxErrorRate/2 {
        newRate *= arl.increaseFactor
    }

    // Clamp to bounds
    if newRate < arl.minRate {
        newRate = arl.minRate
    }
    if newRate > arl.maxRate {
        newRate = arl.maxRate
    }

    // Apply new rate
    if newRate != arl.currentRate {
        arl.currentRate = newRate
        arl.baseLimiter.mu.Lock()
        arl.baseLimiter.refillRate = newRate
        arl.baseLimiter.mu.Unlock()
    }
}

// CurrentRate returns the current effective rate.
func (arl *AdaptiveRateLimiter) CurrentRate() float64 {
    arl.mu.Lock()
    defer arl.mu.Unlock()
    return arl.currentRate
}

// Close stops the adaptive limiter.
func (arl *AdaptiveRateLimiter) Close() {
    close(arl.closeCh)
}
```

### Part 7: HTTP Middleware

Apply rate limiting to HTTP handlers:

```go
package ratelimit

import (
    "fmt"
    "net"
    "net/http"
    "strconv"
    "strings"
    "time"
)

// HTTPRateLimitMiddleware creates HTTP middleware for rate limiting.
func HTTPRateLimitMiddleware(limiter *APIRateLimiter) func(http.Handler) http.Handler {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            // Extract identifiers
            ip := extractClientIP(r)
            userID := r.Header.Get("X-User-ID")
            apiKey := r.Header.Get("X-API-Key")

            // Check rate limit
            result := limiter.Check(ip, userID, apiKey)

            // Add rate limit headers
            addRateLimitHeaders(w, result)

            if !result.Allowed {
                // Return 429 Too Many Requests
                w.Header().Set("Retry-After", "1")
                http.Error(w, fmt.Sprintf("Rate limit exceeded: %s", result.LimitedBy),
                    http.StatusTooManyRequests)
                return
            }

            next.ServeHTTP(w, r)
        })
    }
}

// extractClientIP gets the client IP from the request.
// Handles X-Forwarded-For and X-Real-IP headers.
func extractClientIP(r *http.Request) string {
    // Check X-Forwarded-For (may contain multiple IPs)
    xff := r.Header.Get("X-Forwarded-For")
    if xff != "" {
        // Take the first IP (original client)
        ips := strings.Split(xff, ",")
        ip := strings.TrimSpace(ips[0])
        if ip != "" {
            return ip
        }
    }

    // Check X-Real-IP
    xri := r.Header.Get("X-Real-IP")
    if xri != "" {
        return xri
    }

    // Fall back to RemoteAddr
    ip, _, err := net.SplitHostPort(r.RemoteAddr)
    if err != nil {
        return r.RemoteAddr
    }
    return ip
}

// addRateLimitHeaders adds standard rate limit headers to the response.
// These headers help clients understand and respect rate limits.
func addRateLimitHeaders(w http.ResponseWriter, result RateLimitResult) {
    // RateLimit headers (draft standard)
    // https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/
    w.Header().Set("RateLimit-Remaining", strconv.Itoa(result.Remaining))

    if result.RetryAfter > 0 {
        w.Header().Set("RateLimit-Reset", strconv.FormatInt(
            time.Now().Add(result.RetryAfter).Unix(), 10))
    }

    // Legacy X-RateLimit headers (still widely used)
    w.Header().Set("X-RateLimit-Remaining", strconv.Itoa(result.Remaining))
}

// RateLimitedHandler wraps a handler with rate limiting.
type RateLimitedHandler struct {
    limiter *TokenBucket
    handler http.Handler
    keyFunc func(*http.Request) string
}

// NewRateLimitedHandler creates a handler with per-key rate limiting.
func NewRateLimitedHandler(
    handler http.Handler,
    capacity, refillRate float64,
    keyFunc func(*http.Request) string,
) *RateLimitedHandler {
    return &RateLimitedHandler{
        limiter: NewTokenBucket(TokenBucketConfig{
            Capacity:   capacity,
            RefillRate: refillRate,
        }),
        handler: handler,
        keyFunc: keyFunc,
    }
}

func (rlh *RateLimitedHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
    if !rlh.limiter.Allow() {
        w.Header().Set("Retry-After", "1")
        http.Error(w, "Rate limit exceeded", http.StatusTooManyRequests)
        return
    }

    rlh.handler.ServeHTTP(w, r)
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      RATE LIMITING ARCHITECTURE                          │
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
│  │                    RATE LIMITER MIDDLEWARE                       │ │
│  │                                                                  │ │
│  │   ┌─────────────────────────────────────────────────────────┐   │ │
│  │   │                  DIMENSION EXTRACTION                    │   │ │
│  │   │  IP: 192.168.1.1  User: user-123  APIKey: key-abc       │   │ │
│  │   └─────────────────────────────────────────────────────────┘   │ │
│  │                              │                                   │ │
│  │                              ▼                                   │ │
│  │   ┌─────────────────────────────────────────────────────────┐   │ │
│  │   │                  MULTI-TIER CHECKING                     │   │ │
│  │   │                                                          │   │ │
│  │   │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐ │   │ │
│  │   │  │  GLOBAL  │  │  PER-IP  │  │ PER-USER │  │ PER-KEY  │ │   │ │
│  │   │  │ 1000/s   │→ │  20/s    │→ │  10/s    │→ │  100/s   │ │   │ │
│  │   │  └──────────┘  └──────────┘  └──────────┘  └──────────┘ │   │ │
│  │   │       │             │             │             │        │   │ │
│  │   │       ▼             ▼             ▼             ▼        │   │ │
│  │   │  ┌────────────────────────────────────────────────────┐ │   │ │
│  │   │  │              ALL CHECKS PASS?                      │ │   │ │
│  │   │  └─────────────┬────────────────────┬─────────────────┘ │   │ │
│  │   │                │                    │                    │   │ │
│  │   └────────────────┼────────────────────┼────────────────────┘   │ │
│  │                    │                    │                        │ │
│  └────────────────────┼────────────────────┼────────────────────────┘ │
│                       │                    │                          │
│              ┌────────┴───────┐   ┌────────┴───────┐                 │
│              ▼                │   ▼                │                 │
│  ┌───────────────────┐        │   ┌───────────────────┐              │
│  │   429 TOO MANY    │        │   │   PROCESS         │              │
│  │   REQUESTS        │        │   │   REQUEST         │              │
│  │                   │        │   │                   │              │
│  │ Retry-After: 1    │        │   │   ┌───────────┐   │              │
│  │ RateLimit-Limit   │        │   │   │  Handler  │   │              │
│  │ RateLimit-Remain  │        │   │   └───────────┘   │              │
│  └───────────────────┘        │   └───────────────────┘              │
│                               │                                      │
└───────────────────────────────┴──────────────────────────────────────┘


TOKEN BUCKET VISUALIZATION
===========================

Bucket: capacity=10, refill=2/s

t=0.0s: ██████████ (10 tokens, full)
        5 requests arrive
t=0.0s: █████░░░░░ (5 tokens remain)

t=0.5s: ██████░░░░ (6 tokens, +1 refilled)

t=1.0s: ███████░░░ (7 tokens, +1 refilled)
        10 requests arrive
t=1.0s: ░░░░░░░░░░ (0 tokens, 7 allowed, 3 rejected)

t=2.0s: ██░░░░░░░░ (2 tokens, +2 refilled)


SLIDING WINDOW VS FIXED WINDOW
==============================

Fixed Window (Limit: 100/minute):
┌────────────────────────────────────────────────────────────────┐
│  Window 1 (0:00-1:00)    │     Window 2 (1:00-2:00)            │
│  ░░░░░░░░░░░░░░░░░░░99██ │ ██99░░░░░░░░░░░░░░░░░░░░            │
│                      ↑   │ ↑                                   │
│                   0:59   │ 1:01                                │
└────────────────────────────────────────────────────────────────┘
Problem: 198 requests in 2 seconds, but neither window exceeded!

Sliding Window (Limit: 100/minute):
┌────────────────────────────────────────────────────────────────┐
│        ◄─────────── 60 second window ──────────────►          │
│  ░░░░░░░░░░░░░░░░░░░99██│██99░░░░░░░░░░░░░░░░░░░░             │
│                         │                                      │
│              At 1:01, window contains 198 requests = REJECTED  │
└────────────────────────────────────────────────────────────────┘
Sliding window counts correctly across boundaries!
```

---

## ⚖️ Tradeoffs

| Algorithm | Pros | Cons | Best For |
|-----------|------|------|----------|
| **Token Bucket** | Allows bursts, simple | Burst can overwhelm downstream | APIs with natural bursts |
| **Leaky Bucket** | Smooth output | Higher latency, no bursts | Backend processing |
| **Fixed Window** | Simple, fast | Boundary issues | Simple quotas |
| **Sliding Log** | Most accurate | Memory-intensive | Low-volume, accuracy-critical |
| **Sliding Counter** | Good balance | Approximate | High-volume APIs |

| Approach | Local Rate Limiting | Distributed (Redis) |
|----------|--------------------|--------------------|
| Latency | ~1μs | ~1ms |
| Accuracy | Per-instance | Global |
| Complexity | Simple | Requires Redis |
| Failure mode | Fails open | Can fail closed |

---

## 📝 Summary

Rate limiting protects systems from overload by rejecting excess traffic. It's better to reject some requests quickly than to accept all requests and fail slowly.

**Core principles:**
1. **Choose the right algorithm**: Token bucket for APIs, leaky bucket for smoothing, sliding window for accuracy
2. **Multi-dimensional limits**: Per-user, per-IP, global—layer them appropriately
3. **Distributed coordination**: Use Redis for consistent limits across instances
4. **Provide feedback**: Return rate limit headers so clients can adapt
5. **Adapt to health**: Adjust limits based on latency and error rates

**Implementation checklist:**
- [ ] Choose algorithm based on use case (bursts vs. smooth)
- [ ] Implement multi-tier limits (global → per-user)
- [ ] Use Redis for distributed deployments
- [ ] Return standard rate limit headers
- [ ] Monitor rejection rates and adjust limits
- [ ] Consider adaptive limiting for variable load
- [ ] Test behavior under overload

---

## ❓ Questions to Think About

### 1. How do you set appropriate rate limits?

Setting limits involves balancing multiple concerns:

**Capacity analysis:**
- What's your system's maximum sustainable throughput?
- Leave headroom (typically 20-30%) for spikes
- Consider downstream dependencies (database, APIs)

**Business requirements:**
- What SLA do you offer customers?
- What's the expected usage pattern?
- What's the cost per request?

**Iterative approach:**
1. Start conservative (lower limits)
2. Monitor actual usage patterns
3. Identify the 99th percentile users
4. Set limits above normal usage but below abuse
5. Adjust based on data

**Example process:**
```
Observed data:
- 95% of users: < 10 requests/minute
- 99% of users: < 50 requests/minute
- Max legitimate: 200 requests/minute
- Abuse attempts: 1000+ requests/minute

Limits:
- Standard tier: 100/minute (allows 99% normal use)
- Premium tier: 500/minute (allows power users)
- Global: 10,000/minute (infrastructure protection)
```

### 2. Should you rate limit by IP or by user?

Both, but they serve different purposes:

**Per-IP limits:**
- Protects against DDoS and scrapers
- Works for anonymous users
- Problems: Shared IPs (NAT, offices, VPNs), IP rotation

**Per-user limits:**
- More fair (each user gets their allocation)
- Works across IPs
- Problems: Requires authentication, account sharing

**Best practice: Layer both:**
```
Request comes in:
1. Check global limit (infrastructure protection)
2. Check IP limit (DDoS protection)
3. Check user limit (fair usage)
4. Check API key limit (plan enforcement)
```

### 3. How do you handle rate limiting in a multi-region deployment?

**Options:**

1. **Global limits (single source of truth):**
   - Use a global Redis cluster
   - Pro: Accurate
   - Con: Cross-region latency, single point of failure

2. **Per-region limits:**
   - Each region has independent limits
   - Pro: Low latency, no cross-region dependency
   - Con: User can get N× limits by hitting N regions

3. **Hybrid:**
   - Local limits for immediate protection
   - Async sync for global enforcement
   - Pro: Low latency, eventually accurate
   - Con: Complex, temporary over-allowance

**Most common:** Per-region with global limits being a multiplier. If global limit is 1000/s and you have 3 regions, each gets 333/s.

### 4. What happens when Redis is unavailable?

Rate limiting Redis being down creates a policy decision:

**Fail open (allow requests):**
- Service stays available
- Risk: Overload during Redis outage
- Mitigation: Fall back to local rate limiting

**Fail closed (reject requests):**
- Protects infrastructure
- Risk: Service unavailable during Redis outage
- Rarely used (availability > protection)

**Best practice: Graceful degradation:**
```go
func Check(key string) bool {
    allowed, err := redisLimiter.Check(key)
    if err != nil {
        // Redis unavailable - fall back to local limiter
        return localLimiter.Check(key)
    }
    return allowed
}
```

Local limits should be more conservative (per-instance limits add up).

### 5. How do you rate limit WebSocket connections?

WebSocket rate limiting is different because:
- Connections are long-lived
- Messages flow both directions
- State persists across messages

**Strategies:**

1. **Connection rate limiting:**
   - Limit new connections per user/IP
   - Prevents connection flooding

2. **Message rate limiting:**
   - Limit messages per second per connection
   - Buffer or drop excess messages

3. **Bandwidth limiting:**
   - Limit bytes per second
   - More fair for varying message sizes

```go
type WSRateLimiter struct {
    connectLimiter  *TokenBucket // Connections per minute
    messageLimiter  *TokenBucket // Messages per second per connection
    bytesLimiter    *TokenBucket // Bytes per second per connection
}

func (ws *WSRateLimiter) OnMessage(conn *Connection, msg []byte) bool {
    if !ws.messageLimiter.Allow() {
        return false
    }
    if !ws.bytesLimiter.AllowN(float64(len(msg))) {
        return false
    }
    return true
}
```

### 6. How do you handle retry storms after rate limiting?

When you reject requests with 429, clients often retry immediately, creating a storm. Solutions:

**Retry-After header:**
- Tell clients how long to wait
- Good clients respect this
- Bad clients ignore it

**Jittered Retry-After:**
- Return slightly different values to spread retries
- `Retry-After: 1 + random(0, 1)`

**Exponential backoff on 429:**
- First 429: wait 1s
- Second 429: wait 2s
- Third 429: wait 4s

**Client-side best practice:**
```go
func callWithRetry(fn func() error) error {
    backoff := 1 * time.Second
    for attempt := 0; attempt < 5; attempt++ {
        err := fn()
        if err == nil {
            return nil
        }
        if !isRateLimited(err) {
            return err
        }

        // Add jitter
        jitter := time.Duration(rand.Float64() * float64(backoff))
        time.Sleep(backoff + jitter)
        backoff *= 2
    }
    return errors.New("max retries exceeded")
}
```

### 7. How do you implement "burst then rate limit" (like Twitter API)?

Many APIs allow a burst of requests, then enforce a sustained rate. This is exactly what token bucket provides:

```go
// Allow 150 requests burst, then 15/minute sustained
limiter := NewTokenBucket(TokenBucketConfig{
    Capacity:   150,           // Burst size
    RefillRate: 15.0 / 60.0,   // 15 per minute = 0.25 per second
})

// At start: 150 tokens
// Immediately: Can do 150 requests
// After that: 15 requests per minute
```

**Key insight:** Capacity = burst size, RefillRate = sustained rate.

### 8. How do you rate limit by request cost (like GraphQL)?

Different requests have different costs. A simple GET is cheap; a complex query is expensive.

**Cost-based limiting:**
```go
type CostBasedLimiter struct {
    limiter *TokenBucket
    costs   map[string]float64
}

func (cbl *CostBasedLimiter) Allow(operation string) bool {
    cost := cbl.costs[operation]
    if cost == 0 {
        cost = 1 // Default cost
    }
    return cbl.limiter.AllowN(cost)
}
```

**GraphQL-specific:** Calculate cost based on query complexity:
- Each field: 1 point
- Each connection (list): 10 points
- Nested connections: multiply
- Mutations: higher base cost

**Example:**
```graphql
# Cost: 1 (user) + 10 (posts) + 1*100 (title*posts) = 111
query {
    user {
        posts(first: 100) {
            title
        }
    }
}
```

### 9. Should rate limits apply to health checks?

**Generally, no.** Health checks are used by load balancers to determine service health. Rate limiting them can cause:
- False unhealthy status
- Traffic shifted away unnecessarily
- Cascading failures

**Best practices:**
- Exempt `/health` and `/ready` from rate limiting
- Use a separate lightweight health endpoint
- If concerned about abuse, rate limit by source IP but with very high limits

### 10. How do you test rate limiting?

**Unit tests:**
```go
func TestTokenBucket(t *testing.T) {
    limiter := NewTokenBucket(TokenBucketConfig{
        Capacity:   10,
        RefillRate: 1,
    })

    // Should allow 10 immediately
    for i := 0; i < 10; i++ {
        if !limiter.Allow() {
            t.Errorf("Request %d should be allowed", i)
        }
    }

    // 11th should be rejected
    if limiter.Allow() {
        t.Error("11th request should be rejected")
    }

    // After 1 second, should allow 1 more
    time.Sleep(time.Second)
    if !limiter.Allow() {
        t.Error("Should allow after refill")
    }
}
```

**Load testing:**
- Generate traffic above limits
- Verify rejection rate matches expected
- Measure latency overhead

**Chaos testing:**
- Kill Redis, verify graceful degradation
- Verify rate limit headers are correct
- Test client behavior on 429

---

**Next Module: [Module 27 - Load Balancing](/output/blogs/distributed-systems-course/27-load-balancing.md)**

**Previous Module: [Module 25 - Bulkhead Pattern](/output/blogs/distributed-systems-course/25-bulkhead-pattern.md)**
