---
title: "System Design Case Studies - Applying Distributed Systems Principles"
description: "Designing large-scale systems like URL shortener, rate limiter, distributed cache, payment systems, and real-time collaboration with complete implementations."
topic: "distributed-systems"
category: "system-design"
difficulty: "expert"
tags: ["system-design", "case-studies", "architecture", "interview-prep", "scalability"]
date: "2024-03-14"
author: "DevSwiftTools"
readtime: "65"
---

# Part 42: System Design Case Studies - Applying Principles to Real Problems

*"The true test of understanding is not reciting principles but applying them. In this chapter, we walk through real system designs, showing how the concepts we've explored come together to solve actual problems at scale."*

---

## 🔥 The Problem

System design interviews and real-world architecture challenges require us to combine multiple distributed systems concepts into coherent solutions. We've learned about consistency models, replication, sharding, caching, and more but how do these pieces fit together for specific use cases?

**The challenges we address in this chapter**:

1. **URL Shortener**: Generate 100M short URLs daily with sub-10ms redirect latency
2. **Distributed Rate Limiter**: Handle 1M requests/second across multiple data centers
3. **Real-Time Chat System**: Support 100M concurrent users with sub-100ms message delivery
4. **Payment Processing**: Process $1B daily with zero tolerance for data loss
5. **Collaborative Editor**: Enable 100 users editing the same document simultaneously

Each case study demonstrates how to apply the principles we've learned to solve real problems at scale.

---

## 💡 Inspiration

These case studies are inspired by real systems built by top technology companies:

- **URL Shorteners**: Bitly (processes 10B+ clicks monthly), TinyURL
- **Rate Limiters**: Cloudflare (handles 46M+ RPS), Stripe's API rate limiting
- **Chat Systems**: WhatsApp (100B+ messages daily), Discord, Slack
- **Payment Systems**: Stripe, Square, PayPal
- **Collaborative Editors**: Google Docs, Figma, Notion

Each system started simple and evolved to handle massive scale through careful application of distributed systems principles.

---

## 🛠️ Case Study 1: URL Shortener

### Requirements

| Aspect | Requirement |
|--------|-------------|
| **Scale** | 100M new URLs/day, 10B redirects/day |
| **Latency** | Create < 100ms, Redirect < 10ms |
| **Availability** | 99.99% uptime |
| **Durability** | Never lose a URL mapping |

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        URL SHORTENER ARCHITECTURE                           │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                         ┌─────────────────┐                                │
│                         │    CDN Edge     │                                │
│                         │   (CloudFlare)  │                                │
│                         └────────┬────────┘                                │
│                                  │                                          │
│         ┌────────────────────────┼────────────────────────┐                │
│         │                        │                        │                │
│         ▼                        ▼                        ▼                │
│  ┌─────────────┐         ┌─────────────┐         ┌─────────────┐          │
│  │    Read     │         │    Read     │         │   Write     │          │
│  │   Service   │         │   Service   │         │   Service   │          │
│  └──────┬──────┘         └──────┬──────┘         └──────┬──────┘          │
│         │                        │                        │                │
│         │    ┌──────────────────────────────────┐        │                │
│         └────▶        Redis Cluster             ◀────────┘                │
│              │    (Redirect Cache)              │                          │
│              └────────────────┬─────────────────┘                          │
│                               │                                            │
│                               │ Cache Miss                                 │
│                               ▼                                            │
│              ┌──────────────────────────────────┐                          │
│              │       PostgreSQL + Citus         │                          │
│              │      (Sharded by short_code)     │                          │
│              └──────────────────────────────────┘                          │
│                                                                             │
│   ┌─────────────────────────────────────────────────────────────────┐     │
│   │                    Analytics Pipeline                            │     │
│   │  ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐      │     │
│   │  │ Kafka   │───▶│ Flink   │───▶│ClickHse │───▶│ Grafana │      │     │
│   │  │ Topics  │    │ Stream  │    │ OLAP    │    │Dashboard│      │     │
│   │  └─────────┘    └─────────┘    └─────────┘    └─────────┘      │     │
│   └─────────────────────────────────────────────────────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Implementation

```go
package urlshortener

import (
    "context"
    "crypto/sha256"
    "encoding/base64"
    "fmt"
    "sync"
    "sync/atomic"
    "time"
)

// URLShortener handles URL shortening and redirection
type URLShortener struct {
    db         Database
    cache      Cache
    idGen      IDGenerator
    analytics  AnalyticsPublisher
    config     Config
}

// Config holds shortener configuration
type Config struct {
    CodeLength    int
    CustomAllowed bool
    DefaultTTL    time.Duration
    MaxURLLength  int
    RateLimitRPS  int
}

// URLMapping represents a short URL to long URL mapping
type URLMapping struct {
    ShortCode   string
    LongURL     string
    CreatedAt   time.Time
    ExpiresAt   *time.Time
    OwnerID     string
    ClickCount  int64
    Metadata    map[string]string
}

// Database interface for URL storage
type Database interface {
    Store(ctx context.Context, mapping *URLMapping) error
    Get(ctx context.Context, shortCode string) (*URLMapping, error)
    IncrementClicks(ctx context.Context, shortCode string) error
    Delete(ctx context.Context, shortCode string) error
}

// Cache interface for fast lookups
type Cache interface {
    Get(ctx context.Context, key string) (string, error)
    Set(ctx context.Context, key, value string, ttl time.Duration) error
    Delete(ctx context.Context, key string) error
}

// IDGenerator generates unique short codes
type IDGenerator interface {
    Generate() (string, error)
}

// AnalyticsPublisher publishes click events
type AnalyticsPublisher interface {
    PublishClick(ctx context.Context, event ClickEvent) error
}

// ClickEvent represents a click/redirect event
type ClickEvent struct {
    ShortCode  string
    Timestamp  time.Time
    UserAgent  string
    IPAddress  string
    Referrer   string
    Country    string
}

// NewURLShortener creates a new URL shortener
func NewURLShortener(db Database, cache Cache, idGen IDGenerator, analytics AnalyticsPublisher, config Config) *URLShortener {
    if config.CodeLength == 0 {
        config.CodeLength = 7
    }
    if config.MaxURLLength == 0 {
        config.MaxURLLength = 2048
    }

    return &URLShortener{
        db:        db,
        cache:     cache,
        idGen:     idGen,
        analytics: analytics,
        config:    config,
    }
}

// Shorten creates a short URL for the given long URL
func (s *URLShortener) Shorten(ctx context.Context, req ShortenRequest) (*URLMapping, error) {
    // Validate URL
    if len(req.LongURL) > s.config.MaxURLLength {
        return nil, fmt.Errorf("URL too long")
    }

    // Check for existing short URL (optional deduplication)
    if req.Deduplicate {
        existing, err := s.findByLongURL(ctx, req.LongURL)
        if err == nil && existing != nil {
            return existing, nil
        }
    }

    // Generate or use custom short code
    var shortCode string
    var err error

    if req.CustomCode != "" && s.config.CustomAllowed {
        // Validate custom code
        if !isValidCustomCode(req.CustomCode) {
            return nil, fmt.Errorf("invalid custom code")
        }
        // Check if custom code is available
        existing, _ := s.db.Get(ctx, req.CustomCode)
        if existing != nil {
            return nil, fmt.Errorf("custom code already taken")
        }
        shortCode = req.CustomCode
    } else {
        // Generate unique short code
        shortCode, err = s.generateUniqueCode(ctx)
        if err != nil {
            return nil, fmt.Errorf("failed to generate code: %w", err)
        }
    }

    // Create mapping
    mapping := &URLMapping{
        ShortCode: shortCode,
        LongURL:   req.LongURL,
        CreatedAt: time.Now(),
        OwnerID:   req.OwnerID,
        Metadata:  req.Metadata,
    }

    if req.TTL > 0 {
        expiresAt := time.Now().Add(req.TTL)
        mapping.ExpiresAt = &expiresAt
    }

    // Store in database
    if err := s.db.Store(ctx, mapping); err != nil {
        return nil, fmt.Errorf("failed to store mapping: %w", err)
    }

    // Warm cache
    if err := s.cache.Set(ctx, shortCode, req.LongURL, s.config.DefaultTTL); err != nil {
        // Log but don't fail - cache warming is optional
    }

    return mapping, nil
}

type ShortenRequest struct {
    LongURL     string
    CustomCode  string
    OwnerID     string
    TTL         time.Duration
    Metadata    map[string]string
    Deduplicate bool
}

// Redirect looks up the long URL for a short code
func (s *URLShortener) Redirect(ctx context.Context, shortCode string, clickInfo ClickEvent) (string, error) {
    // Try cache first
    longURL, err := s.cache.Get(ctx, shortCode)
    if err == nil && longURL != "" {
        // Async analytics and increment
        go s.recordClick(context.Background(), shortCode, clickInfo)
        return longURL, nil
    }

    // Cache miss - query database
    mapping, err := s.db.Get(ctx, shortCode)
    if err != nil {
        return "", fmt.Errorf("short code not found: %w", err)
    }

    // Check expiration
    if mapping.ExpiresAt != nil && time.Now().After(*mapping.ExpiresAt) {
        return "", fmt.Errorf("short URL has expired")
    }

    // Warm cache for next request
    _ = s.cache.Set(ctx, shortCode, mapping.LongURL, s.config.DefaultTTL)

    // Async analytics
    go s.recordClick(context.Background(), shortCode, clickInfo)

    return mapping.LongURL, nil
}

func (s *URLShortener) generateUniqueCode(ctx context.Context) (string, error) {
    const maxRetries = 5

    for i := 0; i < maxRetries; i++ {
        code, err := s.idGen.Generate()
        if err != nil {
            return "", err
        }

        // Check for collision
        existing, _ := s.db.Get(ctx, code)
        if existing == nil {
            return code, nil
        }
    }

    return "", fmt.Errorf("failed to generate unique code after %d retries", maxRetries)
}

func (s *URLShortener) recordClick(ctx context.Context, shortCode string, clickInfo ClickEvent) {
    clickInfo.ShortCode = shortCode
    clickInfo.Timestamp = time.Now()

    // Increment click count
    _ = s.db.IncrementClicks(ctx, shortCode)

    // Publish analytics event
    _ = s.analytics.PublishClick(ctx, clickInfo)
}

func (s *URLShortener) findByLongURL(ctx context.Context, longURL string) (*URLMapping, error) {
    // Hash-based lookup for deduplication
    // Would query database by hash of long URL
    return nil, nil
}

func isValidCustomCode(code string) bool {
    if len(code) < 3 || len(code) > 20 {
        return false
    }
    for _, c := range code {
        if !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_') {
            return false
        }
    }
    return true
}

// SnowflakeIDGenerator generates unique IDs using Snowflake algorithm
type SnowflakeIDGenerator struct {
    machineID     int64
    sequence      int64
    lastTimestamp int64
    mu            sync.Mutex
}

func NewSnowflakeIDGenerator(machineID int64) *SnowflakeIDGenerator {
    return &SnowflakeIDGenerator{
        machineID: machineID,
    }
}

func (g *SnowflakeIDGenerator) Generate() (string, error) {
    g.mu.Lock()
    defer g.mu.Unlock()

    timestamp := time.Now().UnixMilli()

    if timestamp == g.lastTimestamp {
        g.sequence = (g.sequence + 1) & 0xFFF
        if g.sequence == 0 {
            // Wait for next millisecond
            for timestamp <= g.lastTimestamp {
                timestamp = time.Now().UnixMilli()
            }
        }
    } else {
        g.sequence = 0
    }

    g.lastTimestamp = timestamp

    // Snowflake ID: timestamp (41 bits) | machine (10 bits) | sequence (12 bits)
    id := ((timestamp - 1288834974657) << 22) | (g.machineID << 12) | g.sequence

    return encodeBase62(uint64(id)), nil
}

func encodeBase62(num uint64) string {
    const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
    if num == 0 {
        return string(alphabet[0])
    }

    result := make([]byte, 0, 11)
    for num > 0 {
        result = append(result, alphabet[num%62])
        num /= 62
    }

    // Reverse
    for i, j := 0, len(result)-1; i < j; i, j = i+1, j-1 {
        result[i], result[j] = result[j], result[i]
    }

    return string(result)
}
```

---

## 🛠️ Case Study 2: Distributed Rate Limiter

### Requirements

| Aspect | Requirement |
|--------|-------------|
| **Scale** | 1M requests/second globally |
| **Accuracy** | Within 1% of limit |
| **Latency** | < 1ms decision time |
| **Algorithms** | Token bucket, sliding window |

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      DISTRIBUTED RATE LIMITER                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   API Request                                                               │
│       │                                                                     │
│       ▼                                                                     │
│   ┌─────────────────┐                                                       │
│   │ Rate Limit      │                                                       │
│   │ Middleware      │                                                       │
│   └────────┬────────┘                                                       │
│            │                                                                │
│            ▼                                                                │
│   ┌─────────────────────────────────────────────────────────────────┐      │
│   │                    Local Rate Limiter                            │      │
│   │           (Token Bucket per instance)                            │      │
│   │   ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐           │      │
│   │   │Bucket A │  │Bucket B │  │Bucket C │  │Bucket D │           │      │
│   │   │(user1)  │  │(user2)  │  │(api-key)│  │(IP)     │           │      │
│   │   └─────────┘  └─────────┘  └─────────┘  └─────────┘           │      │
│   └─────────────────────────────┬───────────────────────────────────┘      │
│                                 │                                          │
│                    ┌────────────┴────────────┐                             │
│                    │                         │                             │
│                    ▼                         ▼                             │
│   ┌─────────────────────────┐   ┌─────────────────────────┐               │
│   │    Global Sync          │   │    Redis Cluster        │               │
│   │    (Background)         │   │    (Sliding Window)     │               │
│   │                         │   │                         │               │
│   │  Periodic sync of       │   │  Lua scripts for        │               │
│   │  token consumption      │   │  atomic operations      │               │
│   └─────────────────────────┘   └─────────────────────────┘               │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Implementation

```go
package ratelimiter

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// RateLimiter provides rate limiting with multiple algorithms
type RateLimiter struct {
    localBuckets   map[string]*TokenBucket
    mu             sync.RWMutex
    redis          RedisClient
    config         RateLimitConfig
    syncInterval   time.Duration
    cleanupInterval time.Duration
}

// RateLimitConfig configures rate limiting
type RateLimitConfig struct {
    DefaultLimit    int           // Requests per window
    DefaultWindow   time.Duration // Window duration
    BurstMultiplier float64       // Allow burst up to limit * multiplier
}

// RateLimitRule defines a rate limit for a specific key pattern
type RateLimitRule struct {
    Pattern    string
    Limit      int
    Window     time.Duration
    Algorithm  Algorithm
    Scope      Scope
}

type Algorithm string

const (
    AlgorithmTokenBucket   Algorithm = "token_bucket"
    AlgorithmSlidingWindow Algorithm = "sliding_window"
    AlgorithmFixedWindow   Algorithm = "fixed_window"
    AlgorithmLeakyBucket   Algorithm = "leaky_bucket"
)

type Scope string

const (
    ScopeLocal  Scope = "local"  // Per-instance limit
    ScopeGlobal Scope = "global" // Distributed limit
)

// RateLimitResult contains the result of a rate limit check
type RateLimitResult struct {
    Allowed    bool
    Remaining  int
    Limit      int
    ResetAt    time.Time
    RetryAfter time.Duration
}

// RedisClient interface for distributed rate limiting
type RedisClient interface {
    EvalSha(ctx context.Context, sha string, keys []string, args ...interface{}) (interface{}, error)
    ScriptLoad(ctx context.Context, script string) (string, error)
}

// TokenBucket implements the token bucket algorithm
type TokenBucket struct {
    tokens     float64
    capacity   float64
    refillRate float64    // Tokens per second
    lastRefill time.Time
    mu         sync.Mutex
}

func NewTokenBucket(capacity float64, refillRate float64) *TokenBucket {
    return &TokenBucket{
        tokens:     capacity,
        capacity:   capacity,
        refillRate: refillRate,
        lastRefill: time.Now(),
    }
}

func (b *TokenBucket) Allow(tokens float64) bool {
    b.mu.Lock()
    defer b.mu.Unlock()

    b.refill()

    if b.tokens >= tokens {
        b.tokens -= tokens
        return true
    }

    return false
}

func (b *TokenBucket) refill() {
    now := time.Now()
    elapsed := now.Sub(b.lastRefill).Seconds()
    b.tokens += elapsed * b.refillRate

    if b.tokens > b.capacity {
        b.tokens = b.capacity
    }

    b.lastRefill = now
}

func (b *TokenBucket) Remaining() int {
    b.mu.Lock()
    defer b.mu.Unlock()
    b.refill()
    return int(b.tokens)
}

// SlidingWindowCounter implements sliding window rate limiting
type SlidingWindowCounter struct {
    redis          RedisClient
    scriptSHA      string
    windowDuration time.Duration
}

// Sliding window Lua script for atomic operations
const slidingWindowScript = `
local key = KEYS[1]
local window = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local increment = tonumber(ARGV[4])

-- Remove old entries
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)

-- Count current entries
local count = redis.call('ZCARD', key)

if count + increment <= limit then
    -- Add new entry
    redis.call('ZADD', key, now, now .. ':' .. math.random())
    redis.call('EXPIRE', key, window / 1000)
    return {1, limit - count - increment, limit}
else
    -- Rate limited
    local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
    local reset_at = oldest[2] + window
    return {0, 0, limit, reset_at}
end
`

func NewSlidingWindowCounter(redis RedisClient, window time.Duration) (*SlidingWindowCounter, error) {
    sha, err := redis.ScriptLoad(context.Background(), slidingWindowScript)
    if err != nil {
        return nil, err
    }

    return &SlidingWindowCounter{
        redis:          redis,
        scriptSHA:      sha,
        windowDuration: window,
    }, nil
}

func (s *SlidingWindowCounter) Allow(ctx context.Context, key string, limit int) (*RateLimitResult, error) {
    now := time.Now().UnixMilli()

    result, err := s.redis.EvalSha(
        ctx,
        s.scriptSHA,
        []string{key},
        s.windowDuration.Milliseconds(),
        limit,
        now,
        1, // increment
    )
    if err != nil {
        return nil, err
    }

    values := result.([]interface{})
    allowed := values[0].(int64) == 1
    remaining := int(values[1].(int64))

    res := &RateLimitResult{
        Allowed:   allowed,
        Remaining: remaining,
        Limit:     limit,
        ResetAt:   time.Now().Add(s.windowDuration),
    }

    if !allowed && len(values) > 3 {
        resetAt := values[3].(int64)
        res.ResetAt = time.UnixMilli(resetAt)
        res.RetryAfter = res.ResetAt.Sub(time.Now())
    }

    return res, nil
}

// DistributedRateLimiter combines local and global rate limiting
type DistributedRateLimiter struct {
    localLimiters  map[string]*TokenBucket
    globalLimiter  *SlidingWindowCounter
    rules          []RateLimitRule
    mu             sync.RWMutex
    syncChan       chan syncRequest
}

type syncRequest struct {
    key      string
    consumed float64
}

func NewDistributedRateLimiter(redis RedisClient, rules []RateLimitRule) (*DistributedRateLimiter, error) {
    globalLimiter, err := NewSlidingWindowCounter(redis, time.Minute)
    if err != nil {
        return nil, err
    }

    limiter := &DistributedRateLimiter{
        localLimiters: make(map[string]*TokenBucket),
        globalLimiter: globalLimiter,
        rules:         rules,
        syncChan:      make(chan syncRequest, 10000),
    }

    // Start background sync
    go limiter.runSync()

    return limiter, nil
}

func (d *DistributedRateLimiter) Allow(ctx context.Context, key string, cost int) (*RateLimitResult, error) {
    rule := d.findRule(key)
    if rule == nil {
        return &RateLimitResult{Allowed: true}, nil
    }

    switch rule.Scope {
    case ScopeLocal:
        return d.allowLocal(key, rule, cost)
    case ScopeGlobal:
        return d.allowGlobal(ctx, key, rule, cost)
    default:
        // Hybrid: check local first, then global
        localResult, err := d.allowLocal(key, rule, cost)
        if err != nil || !localResult.Allowed {
            return localResult, err
        }
        return d.allowGlobal(ctx, key, rule, cost)
    }
}

func (d *DistributedRateLimiter) allowLocal(key string, rule *RateLimitRule, cost int) (*RateLimitResult, error) {
    d.mu.Lock()
    bucket, ok := d.localLimiters[key]
    if !ok {
        refillRate := float64(rule.Limit) / rule.Window.Seconds()
        bucket = NewTokenBucket(float64(rule.Limit), refillRate)
        d.localLimiters[key] = bucket
    }
    d.mu.Unlock()

    allowed := bucket.Allow(float64(cost))

    return &RateLimitResult{
        Allowed:   allowed,
        Remaining: bucket.Remaining(),
        Limit:     rule.Limit,
        ResetAt:   time.Now().Add(rule.Window),
    }, nil
}

func (d *DistributedRateLimiter) allowGlobal(ctx context.Context, key string, rule *RateLimitRule, cost int) (*RateLimitResult, error) {
    return d.globalLimiter.Allow(ctx, key, rule.Limit)
}

func (d *DistributedRateLimiter) findRule(key string) *RateLimitRule {
    for i := range d.rules {
        // Simple prefix matching - could use regex
        if len(key) >= len(d.rules[i].Pattern) && key[:len(d.rules[i].Pattern)] == d.rules[i].Pattern {
            return &d.rules[i]
        }
    }
    return nil
}

func (d *DistributedRateLimiter) runSync() {
    batch := make([]syncRequest, 0, 100)
    ticker := time.NewTicker(100 * time.Millisecond)

    for {
        select {
        case req := <-d.syncChan:
            batch = append(batch, req)
            if len(batch) >= 100 {
                d.processBatch(batch)
                batch = batch[:0]
            }

        case <-ticker.C:
            if len(batch) > 0 {
                d.processBatch(batch)
                batch = batch[:0]
            }
        }
    }
}

func (d *DistributedRateLimiter) processBatch(batch []syncRequest) {
    // Aggregate by key and sync to Redis
    aggregated := make(map[string]float64)
    for _, req := range batch {
        aggregated[req.key] += req.consumed
    }

    // Would update Redis with aggregated consumption
    _ = aggregated
}

// RateLimitMiddleware creates HTTP middleware for rate limiting
type RateLimitMiddleware struct {
    limiter   *DistributedRateLimiter
    keyFunc   func(r interface{}) string
    costFunc  func(r interface{}) int
}

func NewRateLimitMiddleware(limiter *DistributedRateLimiter) *RateLimitMiddleware {
    return &RateLimitMiddleware{
        limiter: limiter,
        keyFunc: func(r interface{}) string {
            // Default: rate limit by IP
            return "ip:0.0.0.0" // Would extract from request
        },
        costFunc: func(r interface{}) int {
            return 1
        },
    }
}

func (m *RateLimitMiddleware) Check(ctx context.Context, request interface{}) (*RateLimitResult, error) {
    key := m.keyFunc(request)
    cost := m.costFunc(request)
    return m.limiter.Allow(ctx, key, cost)
}
```

---

## 🛠️ Case Study 3: Real-Time Chat System

### Requirements

| Aspect | Requirement |
|--------|-------------|
| **Users** | 100M concurrent connections |
| **Latency** | < 100ms message delivery |
| **Ordering** | Per-conversation ordering |
| **Durability** | Messages never lost |

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        REAL-TIME CHAT SYSTEM                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   Mobile/Web Clients                                                        │
│   ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐                                          │
│   │ iOS │ │ And │ │ Web │ │ Desktop                                       │
│   └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘                                          │
│      │       │       │       │                                              │
│      └───────┴───────┴───────┘                                              │
│                  │                                                          │
│                  ▼                                                          │
│   ┌──────────────────────────────────────────────────────────────┐         │
│   │              Load Balancer (L4)                               │         │
│   └─────────────────────────┬────────────────────────────────────┘         │
│                             │                                              │
│         ┌───────────────────┼───────────────────┐                          │
│         ▼                   ▼                   ▼                          │
│   ┌───────────┐       ┌───────────┐       ┌───────────┐                   │
│   │ WebSocket │       │ WebSocket │       │ WebSocket │                   │
│   │  Server   │       │  Server   │       │  Server   │                   │
│   │  (10K     │       │  (10K     │       │  (10K     │                   │
│   │   conns)  │       │   conns)  │       │   conns)  │                   │
│   └─────┬─────┘       └─────┬─────┘       └─────┬─────┘                   │
│         │                   │                   │                          │
│         └───────────────────┴───────────────────┘                          │
│                             │                                              │
│                ┌────────────┴────────────┐                                 │
│                ▼                         ▼                                 │
│   ┌──────────────────────┐   ┌──────────────────────┐                     │
│   │     Message Bus      │   │   Connection State   │                     │
│   │       (Kafka)        │   │   (Redis Cluster)    │                     │
│   └──────────┬───────────┘   └──────────────────────┘                     │
│              │                                                             │
│   ┌──────────┴───────────┐                                                │
│   ▼                      ▼                                                │
│   ┌───────────┐    ┌───────────┐    ┌───────────┐                         │
│   │ Message   │    │ Presence  │    │Notification                        │
│   │ Storage   │    │ Service   │    │ Service   │                         │
│   │(Cassandra)│    │           │    │           │                         │
│   └───────────┘    └───────────┘    └───────────┘                         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Implementation

```go
package chat

import (
    "context"
    "encoding/json"
    "fmt"
    "sync"
    "time"
)

// ChatServer handles WebSocket connections and message routing
type ChatServer struct {
    connections    map[string]*Connection
    rooms          map[string]*Room
    messageQueue   MessageQueue
    storage        MessageStorage
    presence       PresenceService
    mu             sync.RWMutex

    // Message routing
    router         *MessageRouter
    localUsers     map[string]*Connection
}

// Connection represents a WebSocket connection
type Connection struct {
    ID           string
    UserID       string
    ServerID     string
    Connected    time.Time
    LastActivity time.Time
    Send         chan []byte
    Subscriptions map[string]bool // Room IDs
}

// Room represents a chat room/conversation
type Room struct {
    ID           string
    Type         RoomType
    Participants []string
    CreatedAt    time.Time
    Metadata     map[string]string
}

type RoomType string

const (
    RoomDirect  RoomType = "direct"
    RoomGroup   RoomType = "group"
    RoomChannel RoomType = "channel"
)

// Message represents a chat message
type Message struct {
    ID           string
    RoomID       string
    SenderID     string
    Content      MessageContent
    Timestamp    time.Time
    DeliveredTo  []string
    ReadBy       []string
    ReplyTo      *string
    Edited       bool
    EditedAt     *time.Time
}

type MessageContent struct {
    Type    ContentType
    Text    string
    Media   *MediaAttachment
    Mention []string
}

type ContentType string

const (
    ContentText   ContentType = "text"
    ContentImage  ContentType = "image"
    ContentFile   ContentType = "file"
    ContentSystem ContentType = "system"
)

type MediaAttachment struct {
    URL      string
    MimeType string
    Size     int64
    Metadata map[string]string
}

// MessageQueue for inter-server message delivery
type MessageQueue interface {
    Publish(ctx context.Context, topic string, message []byte) error
    Subscribe(ctx context.Context, topic string, handler func([]byte)) error
}

// MessageStorage persists messages
type MessageStorage interface {
    Save(ctx context.Context, message *Message) error
    GetByRoom(ctx context.Context, roomID string, before time.Time, limit int) ([]*Message, error)
    GetByID(ctx context.Context, messageID string) (*Message, error)
    MarkDelivered(ctx context.Context, messageID, userID string) error
    MarkRead(ctx context.Context, messageID, userID string) error
}

// PresenceService tracks online users
type PresenceService interface {
    SetOnline(ctx context.Context, userID, serverID string) error
    SetOffline(ctx context.Context, userID string) error
    GetUserServer(ctx context.Context, userID string) (string, error)
    GetOnlineUsers(ctx context.Context, roomID string) ([]string, error)
}

// NewChatServer creates a new chat server
func NewChatServer(serverID string, mq MessageQueue, storage MessageStorage, presence PresenceService) *ChatServer {
    server := &ChatServer{
        connections:  make(map[string]*Connection),
        rooms:        make(map[string]*Room),
        messageQueue: mq,
        storage:      storage,
        presence:     presence,
        localUsers:   make(map[string]*Connection),
        router:       NewMessageRouter(mq, presence),
    }

    // Subscribe to messages for this server
    go server.subscribeToMessages(serverID)

    return server
}

// HandleConnection manages a WebSocket connection
func (s *ChatServer) HandleConnection(ctx context.Context, conn *Connection) error {
    s.mu.Lock()
    s.connections[conn.ID] = conn
    s.localUsers[conn.UserID] = conn
    s.mu.Unlock()

    // Set user online
    if err := s.presence.SetOnline(ctx, conn.UserID, conn.ServerID); err != nil {
        return err
    }

    // Clean up on disconnect
    defer func() {
        s.mu.Lock()
        delete(s.connections, conn.ID)
        delete(s.localUsers, conn.UserID)
        s.mu.Unlock()

        _ = s.presence.SetOffline(context.Background(), conn.UserID)
    }()

    // Message handling loop would be here
    return nil
}

// SendMessage sends a message to a room
func (s *ChatServer) SendMessage(ctx context.Context, msg *Message) error {
    // Generate message ID and timestamp
    msg.ID = generateMessageID()
    msg.Timestamp = time.Now()

    // Persist message
    if err := s.storage.Save(ctx, msg); err != nil {
        return fmt.Errorf("failed to save message: %w", err)
    }

    // Route to recipients
    return s.router.RouteMessage(ctx, msg)
}

// MessageRouter handles message delivery across servers
type MessageRouter struct {
    messageQueue MessageQueue
    presence     PresenceService
}

func NewMessageRouter(mq MessageQueue, presence PresenceService) *MessageRouter {
    return &MessageRouter{
        messageQueue: mq,
        presence:     presence,
    }
}

func (r *MessageRouter) RouteMessage(ctx context.Context, msg *Message) error {
    // Get online users in the room
    onlineUsers, err := r.presence.GetOnlineUsers(ctx, msg.RoomID)
    if err != nil {
        return err
    }

    // Group users by server
    serverUsers := make(map[string][]string)
    for _, userID := range onlineUsers {
        serverID, err := r.presence.GetUserServer(ctx, userID)
        if err != nil {
            continue
        }
        serverUsers[serverID] = append(serverUsers[serverID], userID)
    }

    // Send to each server
    messageBytes, _ := json.Marshal(msg)
    for serverID := range serverUsers {
        topic := fmt.Sprintf("chat.server.%s", serverID)
        if err := r.messageQueue.Publish(ctx, topic, messageBytes); err != nil {
            // Log error but continue
        }
    }

    return nil
}

func (s *ChatServer) subscribeToMessages(serverID string) {
    topic := fmt.Sprintf("chat.server.%s", serverID)

    _ = s.messageQueue.Subscribe(context.Background(), topic, func(data []byte) {
        var msg Message
        if err := json.Unmarshal(data, &msg); err != nil {
            return
        }

        s.deliverLocalMessage(&msg)
    })
}

func (s *ChatServer) deliverLocalMessage(msg *Message) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    // Get room to find participants
    room := s.rooms[msg.RoomID]
    if room == nil {
        return
    }

    // Deliver to local connections
    for _, participantID := range room.Participants {
        if conn, ok := s.localUsers[participantID]; ok {
            messageBytes, _ := json.Marshal(msg)
            select {
            case conn.Send <- messageBytes:
                // Mark delivered
                _ = s.storage.MarkDelivered(context.Background(), msg.ID, participantID)
            default:
                // Connection buffer full
            }
        }
    }
}

// TypingIndicator handles typing notifications
type TypingIndicator struct {
    RoomID    string
    UserID    string
    IsTyping  bool
    Timestamp time.Time
}

// ReadReceipt handles message read receipts
type ReadReceipt struct {
    MessageID string
    UserID    string
    ReadAt    time.Time
}

func (s *ChatServer) HandleTyping(ctx context.Context, indicator TypingIndicator) error {
    // Broadcast typing indicator to room participants
    s.mu.RLock()
    room := s.rooms[indicator.RoomID]
    s.mu.RUnlock()

    if room == nil {
        return nil
    }

    data, _ := json.Marshal(map[string]interface{}{
        "type": "typing",
        "data": indicator,
    })

    for _, participantID := range room.Participants {
        if participantID == indicator.UserID {
            continue // Don't send to self
        }

        s.mu.RLock()
        conn := s.localUsers[participantID]
        s.mu.RUnlock()

        if conn != nil {
            select {
            case conn.Send <- data:
            default:
            }
        }
    }

    return nil
}

func (s *ChatServer) HandleReadReceipt(ctx context.Context, receipt ReadReceipt) error {
    // Persist read receipt
    if err := s.storage.MarkRead(ctx, receipt.MessageID, receipt.UserID); err != nil {
        return err
    }

    // Notify sender
    msg, err := s.storage.GetByID(ctx, receipt.MessageID)
    if err != nil {
        return err
    }

    s.mu.RLock()
    senderConn := s.localUsers[msg.SenderID]
    s.mu.RUnlock()

    if senderConn != nil {
        data, _ := json.Marshal(map[string]interface{}{
            "type": "read_receipt",
            "data": receipt,
        })
        select {
        case senderConn.Send <- data:
        default:
        }
    }

    return nil
}

func generateMessageID() string {
    return fmt.Sprintf("%d", time.Now().UnixNano())
}
```

---

## 🛠️ Case Study 4: Payment Processing System

### Requirements

| Aspect | Requirement |
|--------|-------------|
| **Correctness** | Zero tolerance for lost/duplicate transactions |
| **Consistency** | Strong consistency for balances |
| **Scale** | 100K transactions/second |
| **Latency** | P99 < 200ms |

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      PAYMENT PROCESSING SYSTEM                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   ┌─────────────────────────────────────────────────────────────────┐      │
│   │                     API Gateway                                  │      │
│   │   (Idempotency Keys, Rate Limiting, Auth)                        │      │
│   └───────────────────────────┬─────────────────────────────────────┘      │
│                               │                                            │
│                               ▼                                            │
│   ┌─────────────────────────────────────────────────────────────────┐      │
│   │                   Payment Orchestrator                          │      │
│   │                   (Saga Coordinator)                            │      │
│   └───────────────────────────┬─────────────────────────────────────┘      │
│                               │                                            │
│         ┌─────────────────────┼─────────────────────┐                      │
│         │                     │                     │                      │
│         ▼                     ▼                     ▼                      │
│   ┌───────────┐        ┌───────────┐        ┌───────────┐                 │
│   │  Account  │        │  Payment  │        │   Fraud   │                 │
│   │  Service  │        │  Gateway  │        │  Detector │                 │
│   │           │        │  Adapter  │        │           │                 │
│   │ Balance,  │        │ Stripe,   │        │ ML Risk   │                 │
│   │ Ledger    │        │ PayPal    │        │ Scoring   │                 │
│   └─────┬─────┘        └─────┬─────┘        └───────────┘                 │
│         │                    │                                             │
│         ▼                    ▼                                             │
│   ┌───────────┐        ┌───────────┐                                      │
│   │PostgreSQL │        │ External  │                                      │
│   │  (ACID)   │        │ Providers │                                      │
│   └───────────┘        └───────────┘                                      │
│                                                                             │
│   ┌─────────────────────────────────────────────────────────────────┐      │
│   │                    Reconciliation                                │      │
│   │                                                                  │      │
│   │  ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐      │      │
│   │  │ Event   │───▶│ Recon   │───▶│  Alert  │───▶│ Manual  │      │      │
│   │  │ Stream  │    │ Engine  │    │ System  │    │ Review  │      │      │
│   │  └─────────┘    └─────────┘    └─────────┘    └─────────┘      │      │
│   └─────────────────────────────────────────────────────────────────┘      │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Implementation

```go
package payment

import (
    "context"
    "database/sql"
    "fmt"
    "sync"
    "time"
)

// PaymentService orchestrates payment processing
type PaymentService struct {
    db              *sql.DB
    ledger          *Ledger
    gatewayAdapter  PaymentGateway
    fraudDetector   FraudDetector
    idempotencyStore IdempotencyStore
    eventPublisher  EventPublisher

    // Saga coordinator
    sagaCoordinator *SagaCoordinator
}

// Payment represents a payment transaction
type Payment struct {
    ID               string
    IdempotencyKey   string
    Status           PaymentStatus
    Amount           Money
    SourceAccountID  string
    DestAccountID    string
    Method           PaymentMethod
    Description      string
    Metadata         map[string]string
    CreatedAt        time.Time
    UpdatedAt        time.Time
    CompletedAt      *time.Time
    FailedAt         *time.Time
    FailureReason    string
}

type PaymentStatus string

const (
    StatusPending     PaymentStatus = "pending"
    StatusProcessing  PaymentStatus = "processing"
    StatusCompleted   PaymentStatus = "completed"
    StatusFailed      PaymentStatus = "failed"
    StatusRefunded    PaymentStatus = "refunded"
    StatusDisputed    PaymentStatus = "disputed"
)

type PaymentMethod string

const (
    MethodCard     PaymentMethod = "card"
    MethodBank     PaymentMethod = "bank"
    MethodWallet   PaymentMethod = "wallet"
    MethodCrypto   PaymentMethod = "crypto"
)

// Money represents a monetary amount
type Money struct {
    Amount   int64  // In smallest currency unit (cents)
    Currency string // ISO 4217
}

// Ledger handles double-entry bookkeeping
type Ledger struct {
    db *sql.DB
}

// LedgerEntry represents a single ledger entry
type LedgerEntry struct {
    ID            string
    TransactionID string
    AccountID     string
    Type          EntryType
    Amount        Money
    Balance       Money
    Timestamp     time.Time
    Description   string
}

type EntryType string

const (
    EntryDebit  EntryType = "debit"
    EntryCredit EntryType = "credit"
)

// PaymentGateway interface for external payment providers
type PaymentGateway interface {
    Authorize(ctx context.Context, payment *Payment) (*AuthorizationResult, error)
    Capture(ctx context.Context, authorizationID string, amount Money) (*CaptureResult, error)
    Refund(ctx context.Context, paymentID string, amount Money) (*RefundResult, error)
    Void(ctx context.Context, authorizationID string) error
}

type AuthorizationResult struct {
    AuthorizationID string
    Approved        bool
    DeclineReason   string
    ResponseCode    string
}

type CaptureResult struct {
    CaptureID    string
    Success      bool
    ProviderRef  string
}

type RefundResult struct {
    RefundID     string
    Success      bool
    ProviderRef  string
}

// FraudDetector checks for fraudulent transactions
type FraudDetector interface {
    Assess(ctx context.Context, payment *Payment) (*FraudAssessment, error)
}

type FraudAssessment struct {
    RiskScore    float64 // 0-100
    Decision     FraudDecision
    Signals      []FraudSignal
    RequireReview bool
}

type FraudDecision string

const (
    FraudAccept  FraudDecision = "accept"
    FraudReject  FraudDecision = "reject"
    FraudReview  FraudDecision = "review"
)

type FraudSignal struct {
    Type        string
    Description string
    Score       float64
}

// IdempotencyStore prevents duplicate operations
type IdempotencyStore interface {
    Check(ctx context.Context, key string) (*IdempotentResult, bool, error)
    Store(ctx context.Context, key string, result *IdempotentResult, ttl time.Duration) error
}

type IdempotentResult struct {
    PaymentID string
    Status    PaymentStatus
    Response  interface{}
}

// EventPublisher publishes payment events
type EventPublisher interface {
    Publish(ctx context.Context, event PaymentEvent) error
}

type PaymentEvent struct {
    Type      string
    PaymentID string
    Timestamp time.Time
    Data      map[string]interface{}
}

// NewPaymentService creates a new payment service
func NewPaymentService(
    db *sql.DB,
    gateway PaymentGateway,
    fraud FraudDetector,
    idempotency IdempotencyStore,
    events EventPublisher,
) *PaymentService {
    return &PaymentService{
        db:               db,
        ledger:           &Ledger{db: db},
        gatewayAdapter:   gateway,
        fraudDetector:    fraud,
        idempotencyStore: idempotency,
        eventPublisher:   events,
        sagaCoordinator:  NewSagaCoordinator(db),
    }
}

// ProcessPayment processes a payment with full saga coordination
func (s *PaymentService) ProcessPayment(ctx context.Context, req PaymentRequest) (*Payment, error) {
    // Check idempotency
    if existing, found, err := s.idempotencyStore.Check(ctx, req.IdempotencyKey); err != nil {
        return nil, err
    } else if found {
        return s.getPayment(ctx, existing.PaymentID)
    }

    // Create payment record
    payment := &Payment{
        ID:              generatePaymentID(),
        IdempotencyKey:  req.IdempotencyKey,
        Status:          StatusPending,
        Amount:          req.Amount,
        SourceAccountID: req.SourceAccountID,
        DestAccountID:   req.DestAccountID,
        Method:          req.Method,
        Description:     req.Description,
        Metadata:        req.Metadata,
        CreatedAt:       time.Now(),
        UpdatedAt:       time.Now(),
    }

    // Start payment saga
    saga := s.sagaCoordinator.CreateSaga(payment.ID, []SagaStep{
        {Name: "fraud_check", Execute: s.fraudCheckStep, Compensate: nil},
        {Name: "authorize", Execute: s.authorizeStep, Compensate: s.voidAuthorizationStep},
        {Name: "debit_source", Execute: s.debitSourceStep, Compensate: s.creditSourceStep},
        {Name: "capture", Execute: s.captureStep, Compensate: s.refundStep},
        {Name: "credit_dest", Execute: s.creditDestStep, Compensate: s.debitDestStep},
    })

    // Execute saga
    if err := saga.Execute(ctx, payment); err != nil {
        payment.Status = StatusFailed
        payment.FailureReason = err.Error()
        now := time.Now()
        payment.FailedAt = &now
    } else {
        payment.Status = StatusCompleted
        now := time.Now()
        payment.CompletedAt = &now
    }

    // Update payment record
    payment.UpdatedAt = time.Now()
    if err := s.savePayment(ctx, payment); err != nil {
        return nil, err
    }

    // Store idempotency result
    _ = s.idempotencyStore.Store(ctx, req.IdempotencyKey, &IdempotentResult{
        PaymentID: payment.ID,
        Status:    payment.Status,
    }, 24*time.Hour)

    // Publish event
    s.eventPublisher.Publish(ctx, PaymentEvent{
        Type:      string(payment.Status),
        PaymentID: payment.ID,
        Timestamp: time.Now(),
    })

    return payment, nil
}

type PaymentRequest struct {
    IdempotencyKey  string
    Amount          Money
    SourceAccountID string
    DestAccountID   string
    Method          PaymentMethod
    Description     string
    Metadata        map[string]string
}

// Saga steps
func (s *PaymentService) fraudCheckStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)

    assessment, err := s.fraudDetector.Assess(ctx, payment)
    if err != nil {
        return err
    }

    if assessment.Decision == FraudReject {
        return fmt.Errorf("fraud check failed: high risk score %.2f", assessment.RiskScore)
    }

    payment.Metadata["fraud_score"] = fmt.Sprintf("%.2f", assessment.RiskScore)
    return nil
}

func (s *PaymentService) authorizeStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)

    result, err := s.gatewayAdapter.Authorize(ctx, payment)
    if err != nil {
        return err
    }

    if !result.Approved {
        return fmt.Errorf("authorization declined: %s", result.DeclineReason)
    }

    payment.Metadata["authorization_id"] = result.AuthorizationID
    return nil
}

func (s *PaymentService) voidAuthorizationStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)
    authID := payment.Metadata["authorization_id"]
    if authID == "" {
        return nil
    }
    return s.gatewayAdapter.Void(ctx, authID)
}

func (s *PaymentService) debitSourceStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)
    return s.ledger.Debit(ctx, payment.SourceAccountID, payment.Amount, payment.ID)
}

func (s *PaymentService) creditSourceStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)
    return s.ledger.Credit(ctx, payment.SourceAccountID, payment.Amount, payment.ID+"_reversal")
}

func (s *PaymentService) captureStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)
    authID := payment.Metadata["authorization_id"]

    result, err := s.gatewayAdapter.Capture(ctx, authID, payment.Amount)
    if err != nil {
        return err
    }

    if !result.Success {
        return fmt.Errorf("capture failed")
    }

    payment.Metadata["capture_id"] = result.CaptureID
    return nil
}

func (s *PaymentService) refundStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)
    _, err := s.gatewayAdapter.Refund(ctx, payment.ID, payment.Amount)
    return err
}

func (s *PaymentService) creditDestStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)
    return s.ledger.Credit(ctx, payment.DestAccountID, payment.Amount, payment.ID)
}

func (s *PaymentService) debitDestStep(ctx context.Context, data interface{}) error {
    payment := data.(*Payment)
    return s.ledger.Debit(ctx, payment.DestAccountID, payment.Amount, payment.ID+"_reversal")
}

// Ledger methods
func (l *Ledger) Debit(ctx context.Context, accountID string, amount Money, txnID string) error {
    return l.createEntry(ctx, accountID, EntryDebit, amount, txnID)
}

func (l *Ledger) Credit(ctx context.Context, accountID string, amount Money, txnID string) error {
    return l.createEntry(ctx, accountID, EntryCredit, amount, txnID)
}

func (l *Ledger) createEntry(ctx context.Context, accountID string, entryType EntryType, amount Money, txnID string) error {
    tx, err := l.db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelSerializable})
    if err != nil {
        return err
    }
    defer tx.Rollback()

    // Get current balance with lock
    var currentBalance int64
    err = tx.QueryRowContext(ctx,
        `SELECT balance FROM accounts WHERE id = $1 FOR UPDATE`,
        accountID,
    ).Scan(&currentBalance)
    if err != nil {
        return err
    }

    // Calculate new balance
    var newBalance int64
    if entryType == EntryDebit {
        newBalance = currentBalance - amount.Amount
        if newBalance < 0 {
            return fmt.Errorf("insufficient balance")
        }
    } else {
        newBalance = currentBalance + amount.Amount
    }

    // Insert ledger entry
    _, err = tx.ExecContext(ctx,
        `INSERT INTO ledger_entries (id, transaction_id, account_id, type, amount, currency, balance, timestamp)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        generateEntryID(), txnID, accountID, entryType, amount.Amount, amount.Currency, newBalance, time.Now(),
    )
    if err != nil {
        return err
    }

    // Update account balance
    _, err = tx.ExecContext(ctx,
        `UPDATE accounts SET balance = $1, updated_at = $2 WHERE id = $3`,
        newBalance, time.Now(), accountID,
    )
    if err != nil {
        return err
    }

    return tx.Commit()
}

// SagaCoordinator manages saga execution
type SagaCoordinator struct {
    db *sql.DB
}

type SagaStep struct {
    Name       string
    Execute    func(ctx context.Context, data interface{}) error
    Compensate func(ctx context.Context, data interface{}) error
}

type Saga struct {
    ID       string
    Steps    []SagaStep
    Current  int
    Status   SagaStatus
}

type SagaStatus string

const (
    SagaRunning      SagaStatus = "running"
    SagaCompleted    SagaStatus = "completed"
    SagaCompensating SagaStatus = "compensating"
    SagaFailed       SagaStatus = "failed"
)

func NewSagaCoordinator(db *sql.DB) *SagaCoordinator {
    return &SagaCoordinator{db: db}
}

func (c *SagaCoordinator) CreateSaga(id string, steps []SagaStep) *Saga {
    return &Saga{
        ID:     id,
        Steps:  steps,
        Status: SagaRunning,
    }
}

func (s *Saga) Execute(ctx context.Context, data interface{}) error {
    for i, step := range s.Steps {
        s.Current = i

        if err := step.Execute(ctx, data); err != nil {
            // Execute compensation
            s.Status = SagaCompensating
            s.compensate(ctx, data)
            s.Status = SagaFailed
            return err
        }
    }

    s.Status = SagaCompleted
    return nil
}

func (s *Saga) compensate(ctx context.Context, data interface{}) {
    // Execute compensations in reverse order
    for i := s.Current - 1; i >= 0; i-- {
        step := s.Steps[i]
        if step.Compensate != nil {
            // Best effort - log errors but continue
            _ = step.Compensate(ctx, data)
        }
    }
}

func (s *PaymentService) getPayment(ctx context.Context, id string) (*Payment, error) {
    // Query database
    return nil, nil
}

func (s *PaymentService) savePayment(ctx context.Context, payment *Payment) error {
    // Insert or update in database
    return nil
}

func generatePaymentID() string {
    return fmt.Sprintf("pay_%d", time.Now().UnixNano())
}

func generateEntryID() string {
    return fmt.Sprintf("entry_%d", time.Now().UnixNano())
}
```

---

## 🏗️ Summary Architecture Patterns

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    COMMON PATTERNS ACROSS CASE STUDIES                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  1. CACHING LAYER                                                    │   │
│  │     URL Shortener: Redis for redirect cache                         │   │
│  │     Rate Limiter: Local token buckets + Redis                       │   │
│  │     Chat: Redis for presence/connection state                       │   │
│  │     Payment: Idempotency cache                                      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  2. ASYNC PROCESSING                                                 │   │
│  │     URL Shortener: Kafka for analytics                              │   │
│  │     Chat: Message queue for cross-server delivery                   │   │
│  │     Payment: Event stream for reconciliation                        │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  3. IDEMPOTENCY                                                      │   │
│  │     URL Shortener: Deduplicate by long URL hash                     │   │
│  │     Rate Limiter: Dedup by request fingerprint                      │   │
│  │     Payment: Idempotency keys prevent double-charge                 │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  4. SHARDING/PARTITIONING                                            │   │
│  │     URL Shortener: By short code                                    │   │
│  │     Rate Limiter: By rate limit key                                 │   │
│  │     Chat: By room/conversation ID                                   │   │
│  │     Payment: By account ID                                          │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ❓ Questions to Think About

### 1. How do you handle hot keys in the URL shortener (e.g., a viral link)?

Hot keys can overwhelm single cache/database nodes.

**Solutions**:
- **Replicate hot keys**: Detect popular URLs and replicate to multiple cache nodes
- **Client-side caching**: Cache redirects at CDN edge, reducing origin load
- **Request coalescing**: If multiple requests for same URL arrive simultaneously, coalesce into single DB lookup
- **Adaptive routing**: Load balancer distributes hot key traffic across replica pool

### 2. How do you ensure exactly-once payment processing across failures?

Failures can occur at any step, making exactly-once challenging.

**Solutions**:
- **Idempotency keys**: Client provides unique key; server deduplicates
- **Saga pattern with compensation**: If failure occurs, run compensating transactions
- **Two-phase commit for critical operations**: Reserve funds, then commit
- **Reconciliation**: Periodic comparison of ledger with external systems detects discrepancies

### 3. How do you handle message ordering in a distributed chat system?

Messages from different users may arrive out of order due to network latency.

**Solutions**:
- **Per-sender ordering**: Sequence numbers per user, recipient reorders
- **Vector clocks**: Capture causal relationships between messages
- **Server-assigned timestamps**: Authoritative ordering at server receipt time
- **Hybrid logical clocks**: Combine physical and logical time for ordering

### 4. How do you scale the rate limiter to handle traffic spikes?

Sudden traffic spikes can overwhelm rate limiting infrastructure.

**Solutions**:
- **Local buckets with global sync**: Fast local decisions, eventual global consistency
- **Adaptive limits**: Temporarily increase limits during spikes, tighten after
- **Graceful degradation**: If rate limiter is overwhelmed, fail open with logging
- **Edge rate limiting**: CDN-level limiting before traffic reaches origin

### 5. How do you handle schema migrations in a payment system without downtime?

Payment systems can't afford downtime, but schemas must evolve.

**Solutions**:
- **Expand-contract migrations**: Add new columns first, migrate data, then remove old
- **Dual-write pattern**: Write to both old and new schema during transition
- **Feature flags**: Route traffic between old and new schemas gradually
- **Shadow tables**: New schema in parallel tables, switch when validated
