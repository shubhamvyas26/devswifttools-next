---
title: "Caching Strategies for High Performance Systems"
description: "Cache-aside, write-through, write-back, distributed caching, invalidation, and cache stampede prevention."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["caching", "redis", "performance", "cache-invalidation"]
date: "2024-02-15"
author: "DevSwiftTools"
readtime: "55"
---

# Module 15: Caching Strategies

---

## 🔥 The Problem

Your database is on fire. The product listing page makes 50 queries per request. Each query takes 10ms. That's 500ms just for database round-trips—before any rendering or network latency. Users are abandoning your site. The database CPU is at 95%. You're already on the largest RDS instance available.

You add a cache. Cache hit: 0.5ms. You're now 1000x faster for cached data. But now you have new problems:

**User updates their profile. The old profile shows for 5 minutes.** Your TTL is 5 minutes, and the cache has stale data.

**You deploy a new version. The cache is cold. Database melts.** 10,000 concurrent requests all miss the cache simultaneously. Your database receives 10,000 queries for the same product page in the same second.

**You invalidate a cache key. Five servers see stale data because they have local copies.** You forgot about the multi-layer caching architecture.

**A developer caches user permissions. Users can access resources they shouldn't.** Security-sensitive data was cached without considering authorization.

Caching is one of the most powerful techniques in computing—and one of the most dangerous. It's a tradeoff between performance and correctness. Get it right, and you can serve millions of users with modest hardware. Get it wrong, and you have stale data, inconsistent behavior, and the infamous "two hard problems in computer science."

**The numbers that matter:**

| Operation | Latency |
|-----------|---------|
| L1 cache access | 0.5ns |
| L2 cache access | 7ns |
| Main memory access | 100ns |
| SSD read | 150μs |
| Network round-trip (same DC) | 500μs |
| Network round-trip (cross-region) | 150ms |
| HDD seek | 10ms |

The difference between memory (100ns) and disk (10ms) is **100,000x**. This is why caching works. But it also shows why cache misses are so expensive—going from 0.5ms (Redis) to 100ms (database under load) is a 200x slowdown.

---

## 💡 Inspiration

Caching is as old as computing itself. CPUs have had caches since the 1960s. But distributed caching at web scale is a more recent development.

**Memcached (2003)**: Brad Fitzpatrick created Memcached at LiveJournal to reduce database load. The design was brilliant in its simplicity: a distributed hash table in memory with a simple get/set API. It became the standard caching layer for web applications.

**"There are only two hard things in Computer Science: cache invalidation and naming things." - Phil Karlton**: This quote, attributed to a Netscape engineer, captures the fundamental challenge. Caching is easy. Knowing when your cache is wrong is hard.

**Redis (2009)**: Salvatore Sanfilippo created Redis with richer data structures (lists, sets, sorted sets, hashes) beyond Memcached's simple key-value model. Redis became the Swiss Army knife of caching—also used for sessions, queues, rate limiting, and leaderboards.

**CDN evolution (2000s-2010s)**: Content Delivery Networks like Akamai, CloudFlare, and Fastly moved caching to the edge—geographically distributed points close to users. This reduced latency for static content from hundreds of milliseconds to single digits.

**Facebook's Memcached scaling (2013)**: Facebook published their famous paper on scaling Memcached to handle billions of requests per second. They introduced techniques like lease-based invalidation, thundering herd prevention, and regional pools that influenced the industry.

**Look-aside vs Inline caching**: Two fundamental architectures emerged. Look-aside (cache-aside): application checks cache, falls back to database. Inline (read-through, write-through): cache sits between application and database, handling all requests. Each has tradeoffs.

**Multi-tier caching**: Modern systems use multiple cache layers: browser cache → CDN → application-level cache (in-process) → distributed cache (Redis) → database query cache. Each layer handles different latency/consistency tradeoffs.

---

## 🛠️ The Solution (Overview)

Caching strategies divide into how you read and how you write:

**Read Strategies:**

| Pattern | How It Works | Use Case |
|---------|--------------|----------|
| Cache-Aside | App checks cache, loads from DB on miss | Most common, flexible |
| Read-Through | Cache loads from DB automatically | Simpler app code |

**Write Strategies:**

| Pattern | How It Works | Use Case |
|---------|--------------|----------|
| Write-Through | Write to cache, cache writes to DB (sync) | Strong consistency |
| Write-Behind | Write to cache, async batch to DB | High write throughput |
| Write-Around | Write to DB only, invalidate cache | Read-heavy workloads |

**Invalidation Strategies:**

| Strategy | How It Works | Trade-off |
|----------|--------------|-----------|
| TTL | Expire after time | Simple but stale |
| Explicit | Delete on update | Consistent but complex |
| Event-based | Pub/sub invalidation | Scalable but async |
| Version-based | New version = new key | No deletion needed |

**Cache Placement:**

```
Client → Browser Cache → CDN → App Server Cache → Redis → Database
        [fastest]                                        [slowest]
        [most stale]                                     [authoritative]
```

---

## 🔍 Detailed Explanation

### Cache Placement: Where to Cache

Understanding where to cache determines what problems you'll have.

```
┌─────────────────────────────────────────────────────────────────┐
│                 WHERE TO CACHE                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. CLIENT-SIDE (Browser/Mobile App)                           │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Latency: 0ms (no network)                             │     │
│  │ Size: Limited (5MB localStorage, more in IndexedDB)   │     │
│  │ Control: Least (user can clear, multiple devices)     │     │
│  │                                                       │     │
│  │ Good for: Static assets, user preferences             │     │
│  │ Bad for: Security-sensitive, frequently changing      │     │
│  │                                                       │     │
│  │ HTTP headers: Cache-Control, ETag, Last-Modified      │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  2. CDN (Edge)                                                  │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Latency: 5-50ms (geographically distributed)          │     │
│  │ Size: Huge (CDN provider's infrastructure)            │     │
│  │ Control: Moderate (purge APIs, cache headers)         │     │
│  │                                                       │     │
│  │ Good for: Static files, API responses, images         │     │
│  │ Bad for: Personalized content, real-time data         │     │
│  │                                                       │     │
│  │ Note: Vary header for user-specific caching           │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  3. APPLICATION CACHE (In-Process)                              │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Latency: ~100ns (same process memory)                 │     │
│  │ Size: Limited by app memory (100MB-1GB typical)       │     │
│  │ Control: Full (your code)                             │     │
│  │                                                       │     │
│  │ Good for: Hot data, computed results                  │     │
│  │ Bad for: Large datasets, need for shared state        │     │
│  │                                                       │     │
│  │ Warning: Each app instance has its own copy!          │     │
│  │          Invalidation is per-instance                 │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  4. DISTRIBUTED CACHE (Redis/Memcached)                         │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Latency: 0.5-2ms (network + memory)                   │     │
│  │ Size: Large (10GB-1TB per cluster)                    │     │
│  │ Control: Full (your code, shared across instances)    │     │
│  │                                                       │     │
│  │ Good for: Session data, computed results, hot data    │     │
│  │ Bad for: Data that must never be stale                │     │
│  │                                                       │     │
│  │ This is the most common "application cache"           │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  5. DATABASE CACHE                                              │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Latency: 1-10ms (depending on hit/miss)               │     │
│  │ Size: Configured (InnoDB buffer pool, etc.)           │     │
│  │ Control: Limited (database configuration)             │     │
│  │                                                       │     │
│  │ Automatic but not application-aware                   │     │
│  │ Query cache often disabled (invalidation overhead)    │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Cache-Aside (Lazy Loading)

Cache-aside is the most common pattern. The application manages the cache explicitly.

```
┌─────────────────────────────────────────────────────────────────┐
│                 CACHE-ASIDE PATTERN                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  READ PATH (Cache Miss):                                        │
│                                                                 │
│     App                Cache              Database              │
│      │                   │                   │                  │
│      │──── GET key ─────►│                   │                  │
│      │◄──── nil (MISS)───│                   │                  │
│      │                   │                   │                  │
│      │───────────────────────── SELECT ─────►│                  │
│      │◄──────────────────────── data ────────│                  │
│      │                   │                   │                  │
│      │──── SET key ─────►│                   │                  │
│      │◄──── OK ──────────│                   │                  │
│      │                   │                   │                  │
│      ├──── return data to caller                               │
│                                                                 │
│  READ PATH (Cache Hit):                                         │
│                                                                 │
│     App                Cache                                    │
│      │                   │                                      │
│      │──── GET key ─────►│                                      │
│      │◄──── data (HIT)───│                                      │
│      │                   │                                      │
│      ├──── return data to caller                               │
│                                                                 │
│  WRITE PATH:                                                    │
│                                                                 │
│     App                Cache              Database              │
│      │                   │                   │                  │
│      │───────────────────────── UPDATE ─────►│                  │
│      │◄──────────────────────── OK ──────────│                  │
│      │                   │                   │                  │
│      │──── DEL key ─────►│                   │                  │
│      │◄──── OK ──────────│                   │                  │
│                                                                 │
│  Why DELETE instead of SET?                                     │
│  • Simpler: don't need to reconstruct cached value              │
│  • Safer: next read gets fresh data                             │
│  • Avoids race: concurrent read can't see partial update        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Cache-Aside Implementation:**

```go
package cache

import (
    "context"
    "encoding/json"
    "fmt"
    "time"

    "github.com/redis/go-redis/v9"
)

// CacheAside implements the cache-aside pattern
type CacheAside[T any] struct {
    cache  *redis.Client
    prefix string
    ttl    time.Duration
}

func NewCacheAside[T any](cache *redis.Client, prefix string, ttl time.Duration) *CacheAside[T] {
    return &CacheAside[T]{
        cache:  cache,
        prefix: prefix,
        ttl:    ttl,
    }
}

func (c *CacheAside[T]) key(id string) string {
    return fmt.Sprintf("%s:%s", c.prefix, id)
}

// Get retrieves from cache, calls loader on miss
func (c *CacheAside[T]) Get(ctx context.Context, id string, loader func(context.Context, string) (T, error)) (T, error) {
    var result T
    key := c.key(id)

    // Step 1: Check cache
    data, err := c.cache.Get(ctx, key).Bytes()
    if err == nil {
        // Cache HIT
        if err := json.Unmarshal(data, &result); err == nil {
            return result, nil
        }
        // Corrupted data - fall through to reload
    }

    // Step 2: Cache MISS - load from source
    result, err = loader(ctx, id)
    if err != nil {
        return result, err
    }

    // Step 3: Store in cache (fire-and-forget, don't fail on cache error)
    if data, err := json.Marshal(result); err == nil {
        c.cache.Set(ctx, key, data, c.ttl)
    }

    return result, nil
}

// Invalidate removes a key from cache
func (c *CacheAside[T]) Invalidate(ctx context.Context, id string) error {
    return c.cache.Del(ctx, c.key(id)).Err()
}

// InvalidateMulti removes multiple keys
func (c *CacheAside[T]) InvalidateMulti(ctx context.Context, ids []string) error {
    if len(ids) == 0 {
        return nil
    }

    keys := make([]string, len(ids))
    for i, id := range ids {
        keys[i] = c.key(id)
    }
    return c.cache.Del(ctx, keys...).Err()
}

// GetMulti retrieves multiple items efficiently
func (c *CacheAside[T]) GetMulti(
    ctx context.Context,
    ids []string,
    loader func(context.Context, []string) (map[string]T, error),
) (map[string]T, error) {
    if len(ids) == 0 {
        return make(map[string]T), nil
    }

    results := make(map[string]T)
    keys := make([]string, len(ids))
    idToKey := make(map[string]string)

    for i, id := range ids {
        key := c.key(id)
        keys[i] = key
        idToKey[id] = key
    }

    // Step 1: Batch get from cache
    cached, err := c.cache.MGet(ctx, keys...).Result()
    if err != nil {
        // Cache error - load everything from source
        return loader(ctx, ids)
    }

    var missingIDs []string
    for i, val := range cached {
        if val == nil {
            missingIDs = append(missingIDs, ids[i])
            continue
        }

        var item T
        if err := json.Unmarshal([]byte(val.(string)), &item); err == nil {
            results[ids[i]] = item
        } else {
            missingIDs = append(missingIDs, ids[i])
        }
    }

    // Step 2: Load missing from source
    if len(missingIDs) > 0 {
        loaded, err := loader(ctx, missingIDs)
        if err != nil {
            return results, err // Return partial results
        }

        // Step 3: Cache loaded items
        pipe := c.cache.Pipeline()
        for id, item := range loaded {
            results[id] = item
            if data, err := json.Marshal(item); err == nil {
                pipe.Set(ctx, c.key(id), data, c.ttl)
            }
        }
        pipe.Exec(ctx) // Fire-and-forget
    }

    return results, nil
}

// Example usage
type User struct {
    ID    string `json:"id"`
    Name  string `json:"name"`
    Email string `json:"email"`
}

func ExampleCacheAside() {
    ctx := context.Background()
    redis := redis.NewClient(&redis.Options{Addr: "localhost:6379"})

    userCache := NewCacheAside[User](redis, "user", 15*time.Minute)

    // Get user (checks cache, loads from DB on miss)
    user, err := userCache.Get(ctx, "123", func(ctx context.Context, id string) (User, error) {
        // This is called only on cache miss
        return db.GetUser(ctx, id)
    })

    // On user update, invalidate cache
    userCache.Invalidate(ctx, "123")
}
```

### Write-Through Cache

In write-through, writes go to both cache and database synchronously. The cache is always consistent with the database.

```
┌─────────────────────────────────────────────────────────────────┐
│               WRITE-THROUGH PATTERN                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  WRITE PATH:                                                    │
│                                                                 │
│     App                Cache              Database              │
│      │                   │                   │                  │
│      │──── SET key ─────►│                   │                  │
│      │                   │──── INSERT ──────►│                  │
│      │                   │◄──── OK ──────────│                  │
│      │◄──── OK ──────────│                   │                  │
│                                                                 │
│  Cache handles the database write!                              │
│  App doesn't talk to database directly.                         │
│                                                                 │
│  Pros:                                                          │
│  • Cache is always consistent                                   │
│  • Simple application code                                      │
│  • No stale data (cache = source of truth during write)         │
│                                                                 │
│  Cons:                                                          │
│  • Higher write latency (must wait for DB)                      │
│  • Cache becomes critical path                                  │
│  • May cache data that's never read                             │
│                                                                 │
│  Use when:                                                      │
│  • Data must be consistent                                      │
│  • Write volume is moderate                                     │
│  • Read-after-write consistency is required                     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Write-Through Implementation:**

```go
package cache

import (
    "context"
    "encoding/json"
    "fmt"
    "time"

    "github.com/redis/go-redis/v9"
)

// WriteThrough implements write-through caching
type WriteThrough[T any] struct {
    cache   *redis.Client
    writer  func(context.Context, string, T) error
    reader  func(context.Context, string) (T, error)
    prefix  string
    ttl     time.Duration
}

func NewWriteThrough[T any](
    cache *redis.Client,
    writer func(context.Context, string, T) error,
    reader func(context.Context, string) (T, error),
    prefix string,
    ttl time.Duration,
) *WriteThrough[T] {
    return &WriteThrough[T]{
        cache:  cache,
        writer: writer,
        reader: reader,
        prefix: prefix,
        ttl:    ttl,
    }
}

func (w *WriteThrough[T]) key(id string) string {
    return fmt.Sprintf("%s:%s", w.prefix, id)
}

// Set writes to both cache and database synchronously
func (w *WriteThrough[T]) Set(ctx context.Context, id string, value T) error {
    key := w.key(id)

    // Serialize value
    data, err := json.Marshal(value)
    if err != nil {
        return fmt.Errorf("marshal error: %w", err)
    }

    // Write to cache first
    if err := w.cache.Set(ctx, key, data, w.ttl).Err(); err != nil {
        return fmt.Errorf("cache write failed: %w", err)
    }

    // Then write to database
    if err := w.writer(ctx, id, value); err != nil {
        // Rollback cache on DB failure
        w.cache.Del(ctx, key)
        return fmt.Errorf("database write failed: %w", err)
    }

    return nil
}

// Get reads from cache, falls back to database
func (w *WriteThrough[T]) Get(ctx context.Context, id string) (T, error) {
    var result T
    key := w.key(id)

    // Try cache first
    data, err := w.cache.Get(ctx, key).Bytes()
    if err == nil {
        if err := json.Unmarshal(data, &result); err == nil {
            return result, nil
        }
    }

    // Cache miss - read from database
    result, err = w.reader(ctx, id)
    if err != nil {
        return result, err
    }

    // Populate cache
    if data, err := json.Marshal(result); err == nil {
        w.cache.Set(ctx, key, data, w.ttl)
    }

    return result, nil
}

// Delete removes from both cache and database
func (w *WriteThrough[T]) Delete(ctx context.Context, id string) error {
    // Delete from cache first
    w.cache.Del(ctx, w.key(id))

    // Then delete from database
    var zero T
    return w.writer(ctx, id, zero) // Or have a separate deleter
}
```

### Write-Behind (Write-Back) Cache

Write-behind trades consistency for performance. Writes go to cache immediately; database writes happen asynchronously in batches.

```
┌─────────────────────────────────────────────────────────────────┐
│               WRITE-BEHIND PATTERN                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  WRITE PATH:                                                    │
│                                                                 │
│     App                Cache           Background Worker         │
│      │                   │                   │     Database     │
│      │──── SET key ─────►│                   │        │         │
│      │◄──── OK ──────────│                   │        │         │
│      │                   │                   │        │         │
│      │     (App continues immediately)       │        │         │
│      │                   │                   │        │         │
│      │                   │   (later, batch)  │        │         │
│      │                   │──► dirty keys ───►│        │         │
│      │                   │                   │─ BATCH INSERT ──►│
│      │                   │                   │◄─── OK ──────────│
│                                                                 │
│  Pros:                                                          │
│  • Very fast writes (just memory)                               │
│  • Batching reduces DB load                                     │
│  • Great for high write volume                                  │
│                                                                 │
│  Cons:                                                          │
│  • DATA LOSS RISK (cache failure before flush)                  │
│  • Eventually consistent                                        │
│  • Complex implementation                                       │
│  • Harder to debug                                              │
│                                                                 │
│  Use when:                                                      │
│  • Write volume is very high                                    │
│  • Some data loss is acceptable                                 │
│  • Eventual consistency is OK                                   │
│                                                                 │
│  Examples:                                                      │
│  • Analytics counters (view counts)                             │
│  • Rate limiting                                                │
│  • Gaming leaderboards                                          │
│  • Activity feeds                                               │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Write-Behind Implementation:**

```go
package cache

import (
    "context"
    "encoding/json"
    "log"
    "sync"
    "time"

    "github.com/redis/go-redis/v9"
)

// WriteBehind implements write-behind (write-back) caching
type WriteBehind[T any] struct {
    cache     *redis.Client
    writer    func(context.Context, map[string]T) error
    prefix    string
    ttl       time.Duration

    // Write coalescing
    pending   map[string]T
    mu        sync.Mutex

    // Flush control
    batchSize    int
    flushInterval time.Duration
    stopCh       chan struct{}
    wg           sync.WaitGroup
}

func NewWriteBehind[T any](
    cache *redis.Client,
    writer func(context.Context, map[string]T) error,
    prefix string,
    ttl time.Duration,
    batchSize int,
    flushInterval time.Duration,
) *WriteBehind[T] {
    wb := &WriteBehind[T]{
        cache:         cache,
        writer:        writer,
        prefix:        prefix,
        ttl:           ttl,
        pending:       make(map[string]T),
        batchSize:     batchSize,
        flushInterval: flushInterval,
        stopCh:        make(chan struct{}),
    }
    wb.startFlusher()
    return wb
}

func (w *WriteBehind[T]) key(id string) string {
    return fmt.Sprintf("%s:%s", w.prefix, id)
}

// Set writes to cache immediately and queues for async DB write
func (w *WriteBehind[T]) Set(ctx context.Context, id string, value T) error {
    key := w.key(id)

    // Write to cache immediately
    data, err := json.Marshal(value)
    if err != nil {
        return err
    }

    if err := w.cache.Set(ctx, key, data, w.ttl).Err(); err != nil {
        return err
    }

    // Queue for async database write
    w.mu.Lock()
    w.pending[id] = value
    shouldFlush := len(w.pending) >= w.batchSize
    w.mu.Unlock()

    // Trigger immediate flush if batch is full
    if shouldFlush {
        go w.flush(context.Background())
    }

    return nil
}

// Get reads from cache
func (w *WriteBehind[T]) Get(ctx context.Context, id string) (T, error) {
    var result T
    key := w.key(id)

    data, err := w.cache.Get(ctx, key).Bytes()
    if err != nil {
        return result, err
    }

    err = json.Unmarshal(data, &result)
    return result, err
}

// startFlusher runs the background flush goroutine
func (w *WriteBehind[T]) startFlusher() {
    w.wg.Add(1)
    go func() {
        defer w.wg.Done()
        ticker := time.NewTicker(w.flushInterval)
        defer ticker.Stop()

        for {
            select {
            case <-ticker.C:
                w.flush(context.Background())
            case <-w.stopCh:
                // Final flush on shutdown
                w.flush(context.Background())
                return
            }
        }
    }()
}

// flush writes pending items to database
func (w *WriteBehind[T]) flush(ctx context.Context) {
    w.mu.Lock()
    if len(w.pending) == 0 {
        w.mu.Unlock()
        return
    }

    // Take ownership of pending items
    toWrite := w.pending
    w.pending = make(map[string]T)
    w.mu.Unlock()

    // Batch write to database
    start := time.Now()
    if err := w.writer(ctx, toWrite); err != nil {
        log.Printf("Write-behind flush failed: %v", err)

        // Re-queue failed items
        w.mu.Lock()
        for id, value := range toWrite {
            if _, exists := w.pending[id]; !exists {
                w.pending[id] = value
            }
        }
        w.mu.Unlock()
        return
    }

    log.Printf("Write-behind flushed %d items in %v", len(toWrite), time.Since(start))
}

// Shutdown gracefully stops the flusher
func (w *WriteBehind[T]) Shutdown(ctx context.Context) error {
    close(w.stopCh)

    done := make(chan struct{})
    go func() {
        w.wg.Wait()
        close(done)
    }()

    select {
    case <-done:
        return nil
    case <-ctx.Done():
        return ctx.Err()
    }
}

// PendingCount returns number of unflushed items (for monitoring)
func (w *WriteBehind[T]) PendingCount() int {
    w.mu.Lock()
    defer w.mu.Unlock()
    return len(w.pending)
}
```

### Cache Stampede Prevention

A cache stampede (thundering herd) occurs when many requests simultaneously miss the cache and all try to reload from the database.

```
┌─────────────────────────────────────────────────────────────────┐
│               CACHE STAMPEDE PROBLEM                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Scenario: Popular item expires, 1000 concurrent requests       │
│                                                                 │
│  WITHOUT protection:                                            │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Request 1 → Cache MISS → DB query                     │     │
│  │ Request 2 → Cache MISS → DB query                     │     │
│  │ Request 3 → Cache MISS → DB query                     │     │
│  │ ...                                                   │     │
│  │ Request 1000 → Cache MISS → DB query                  │     │
│  │                                                       │     │
│  │ Result: 1000 identical DB queries!                    │     │
│  │         Database CPU: 100%                            │     │
│  │         Response time: 10 seconds                     │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  WITH singleflight:                                             │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Request 1 → Cache MISS → Acquire lock → DB query     │     │
│  │ Request 2 → Cache MISS → Lock held → WAIT            │     │
│  │ Request 3 → Cache MISS → Lock held → WAIT            │     │
│  │ ...                                                   │     │
│  │ Request 1 completes → Updates cache → Releases lock  │     │
│  │ Requests 2-1000 → Get cached value → Return          │     │
│  │                                                       │     │
│  │ Result: 1 DB query, 999 cache hits!                   │     │
│  │         Database CPU: 1%                              │     │
│  │         Response time: Normal                         │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Singleflight Implementation:**

```go
package cache

import (
    "context"
    "sync"
)

// Singleflight ensures only one execution per key at a time
type Singleflight[T any] struct {
    mu     sync.Mutex
    calls  map[string]*call[T]
}

type call[T any] struct {
    wg    sync.WaitGroup
    val   T
    err   error
}

func NewSingleflight[T any]() *Singleflight[T] {
    return &Singleflight[T]{
        calls: make(map[string]*call[T]),
    }
}

// Do executes fn only once per key, other callers wait for result
func (sf *Singleflight[T]) Do(ctx context.Context, key string, fn func(context.Context) (T, error)) (T, error) {
    sf.mu.Lock()

    // Check if already in-flight
    if c, ok := sf.calls[key]; ok {
        sf.mu.Unlock()
        c.wg.Wait()
        return c.val, c.err
    }

    // First caller - create call entry
    c := &call[T]{}
    c.wg.Add(1)
    sf.calls[key] = c
    sf.mu.Unlock()

    // Execute function
    c.val, c.err = fn(ctx)
    c.wg.Done()

    // Cleanup
    sf.mu.Lock()
    delete(sf.calls, key)
    sf.mu.Unlock()

    return c.val, c.err
}

// CacheWithSingleflight wraps cache operations with stampede prevention
type CacheWithSingleflight[T any] struct {
    cache   *CacheAside[T]
    sf      *Singleflight[T]
}

func NewCacheWithSingleflight[T any](cache *CacheAside[T]) *CacheWithSingleflight[T] {
    return &CacheWithSingleflight[T]{
        cache: cache,
        sf:    NewSingleflight[T](),
    }
}

// Get with stampede prevention
func (c *CacheWithSingleflight[T]) Get(
    ctx context.Context,
    id string,
    loader func(context.Context, string) (T, error),
) (T, error) {
    // Try cache first (no lock needed for reads)
    result, err := c.cache.Get(ctx, id, func(ctx context.Context, id string) (T, error) {
        // This loader is called on cache miss
        // Wrap it with singleflight to prevent stampede
        return c.sf.Do(ctx, id, func(ctx context.Context) (T, error) {
            return loader(ctx, id)
        })
    })
    return result, err
}
```

**Probabilistic Early Refresh:**

Another approach is to refresh cache entries before they expire, randomly:

```go
package cache

import (
    "context"
    "math/rand"
    "time"
)

// ProbabilisticRefresh refreshes cache entries before expiration
type ProbabilisticRefresh[T any] struct {
    cache      *redis.Client
    loader     func(context.Context, string) (T, error)
    ttl        time.Duration
    prefix     string

    // Refresh window: start considering refresh this much before expiry
    refreshWindow time.Duration
}

// Get retrieves value, potentially refreshing early
func (p *ProbabilisticRefresh[T]) Get(ctx context.Context, id string) (T, error) {
    key := p.key(id)
    var result T

    // Get value and TTL
    pipe := p.cache.Pipeline()
    getCmd := pipe.Get(ctx, key)
    ttlCmd := pipe.TTL(ctx, key)
    pipe.Exec(ctx)

    data, err := getCmd.Bytes()
    if err != nil {
        // Cache miss - load synchronously
        return p.load(ctx, id)
    }

    // Unmarshal
    if err := json.Unmarshal(data, &result); err != nil {
        return p.load(ctx, id)
    }

    // Check if we should refresh early
    remainingTTL := ttlCmd.Val()
    if p.shouldRefresh(remainingTTL) {
        // Refresh in background
        go func() {
            ctx := context.Background()
            newValue, err := p.loader(ctx, id)
            if err == nil {
                data, _ := json.Marshal(newValue)
                p.cache.Set(ctx, key, data, p.ttl)
            }
        }()
    }

    return result, nil
}

// shouldRefresh uses probabilistic early refresh
func (p *ProbabilisticRefresh[T]) shouldRefresh(remainingTTL time.Duration) bool {
    if remainingTTL < 0 || remainingTTL > p.refreshWindow {
        return false
    }

    // Probability increases as TTL decreases
    // At refreshWindow: 0% chance
    // At 0 TTL: 100% chance
    probability := 1.0 - float64(remainingTTL)/float64(p.refreshWindow)
    return rand.Float64() < probability
}

func (p *ProbabilisticRefresh[T]) load(ctx context.Context, id string) (T, error) {
    result, err := p.loader(ctx, id)
    if err != nil {
        return result, err
    }

    data, _ := json.Marshal(result)
    p.cache.Set(ctx, p.key(id), data, p.ttl)
    return result, nil
}

func (p *ProbabilisticRefresh[T]) key(id string) string {
    return fmt.Sprintf("%s:%s", p.prefix, id)
}
```

### Cache Invalidation Strategies

Invalidation is the hard part of caching. Here are the main strategies:

```
┌─────────────────────────────────────────────────────────────────┐
│               CACHE INVALIDATION STRATEGIES                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. TTL-BASED (Time-To-Live)                                   │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ SET user:123 '{"name":"Alice"}' EX 300                │     │
│  │                                                       │     │
│  │ • Simple: set TTL when caching                        │     │
│  │ • Automatic: no explicit invalidation needed          │     │
│  │ • Trade-off: stale data until expiry                  │     │
│  │                                                       │     │
│  │ Best for: Data that can be slightly stale             │     │
│  │   - Product listings                                  │     │
│  │   - Blog posts                                        │     │
│  │   - Search results                                    │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  2. EXPLICIT INVALIDATION (Delete on Write)                    │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ On UPDATE users SET name='Bob' WHERE id=123:          │     │
│  │   DEL user:123                                        │     │
│  │                                                       │     │
│  │ • Immediate consistency                               │     │
│  │ • Must track all cache keys for each data change     │     │
│  │ • Risk: forget to invalidate somewhere               │     │
│  │                                                       │     │
│  │ Best for: Data that must be fresh                     │     │
│  │   - User profiles (after edit)                        │     │
│  │   - Inventory counts                                  │     │
│  │   - Permissions                                       │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  3. EVENT-BASED (Pub/Sub)                                       │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Database → Event Bus → Cache Invalidator Services    │     │
│  │                                                       │     │
│  │ On DB change:                                         │     │
│  │   PUBLISH user_updated '{"id":123}'                  │     │
│  │                                                       │     │
│  │ Subscribers:                                          │     │
│  │   DEL user:123                                        │     │
│  │   DEL user:123:permissions                           │     │
│  │   DEL user:123:dashboard                             │     │
│  │                                                       │     │
│  │ • Decoupled: writers don't know about caches         │     │
│  │ • Scalable: many subscribers can react               │     │
│  │ • Eventually consistent: event delivery takes time   │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  4. VERSION-BASED (Cache Key Versioning)                        │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Store: user:123:v5                                    │     │
│  │ Version counter: user:123:version = 5                │     │
│  │                                                       │     │
│  │ On read:                                              │     │
│  │   version = GET user:123:version                     │     │
│  │   data = GET user:123:v{version}                     │     │
│  │                                                       │     │
│  │ On write:                                             │     │
│  │   INCR user:123:version                              │     │
│  │   (Old versions expire via TTL)                      │     │
│  │                                                       │     │
│  │ • No deletion needed                                  │     │
│  │ • Old data naturally expires                          │     │
│  │ • Extra read for version                              │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Tag-Based Invalidation:**

```go
package cache

import (
    "context"
    "fmt"
    "time"

    "github.com/redis/go-redis/v9"
)

// TaggedCache allows invalidating groups of related keys
type TaggedCache struct {
    client *redis.Client
}

func NewTaggedCache(client *redis.Client) *TaggedCache {
    return &TaggedCache{client: client}
}

// Set stores a value with associated tags
func (t *TaggedCache) Set(ctx context.Context, key string, value interface{}, tags []string, ttl time.Duration) error {
    data, err := json.Marshal(value)
    if err != nil {
        return err
    }

    pipe := t.client.Pipeline()

    // Set the value
    pipe.Set(ctx, key, data, ttl)

    // Associate key with each tag
    for _, tag := range tags {
        tagKey := fmt.Sprintf("tag:%s", tag)
        pipe.SAdd(ctx, tagKey, key)
        // Tag set lives longer than values to handle cleanup
        pipe.Expire(ctx, tagKey, ttl+24*time.Hour)
    }

    _, err = pipe.Exec(ctx)
    return err
}

// InvalidateTag removes all keys associated with a tag
func (t *TaggedCache) InvalidateTag(ctx context.Context, tag string) (int64, error) {
    tagKey := fmt.Sprintf("tag:%s", tag)

    // Get all keys for this tag
    keys, err := t.client.SMembers(ctx, tagKey).Result()
    if err != nil {
        return 0, err
    }

    if len(keys) == 0 {
        return 0, nil
    }

    // Delete all keys and the tag set
    pipe := t.client.Pipeline()
    pipe.Del(ctx, keys...)
    pipe.Del(ctx, tagKey)
    _, err = pipe.Exec(ctx)

    return int64(len(keys)), err
}

// Example: E-commerce caching with tags
func ExampleTaggedCache() {
    ctx := context.Background()
    cache := NewTaggedCache(redis.NewClient(&redis.Options{Addr: "localhost:6379"}))

    // Cache a product with multiple tags
    product := map[string]interface{}{
        "id":    123,
        "name":  "Widget",
        "price": 29.99,
    }
    cache.Set(ctx, "product:123", product, []string{
        "products",           // All products
        "category:electronics", // Category
        "brand:acme",          // Brand
        "featured",            // Featured products
    }, time.Hour)

    // Later: Brand "acme" changes logo, invalidate all their products
    cache.InvalidateTag(ctx, "brand:acme")

    // Or: Clear all featured products for new campaign
    cache.InvalidateTag(ctx, "featured")
}
```

### Cache Eviction Policies

When the cache is full, which items do we remove?

```
┌─────────────────────────────────────────────────────────────────┐
│               EVICTION POLICIES                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  LRU (Least Recently Used):                                     │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Evict: Item that hasn't been accessed longest         │     │
│  │                                                       │     │
│  │ Access order: A, B, C, D, A, B, E                    │     │
│  │ Evict order: C, D, A, B...                           │     │
│  │                                                       │     │
│  │ Best for: Most workloads (recency = relevance)        │     │
│  │ Used by: Redis (default), Memcached                   │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  LFU (Least Frequently Used):                                   │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Evict: Item with lowest access count                  │     │
│  │                                                       │     │
│  │ Counts: A:100, B:50, C:5, D:1                        │     │
│  │ Evict first: D, then C, then B...                    │     │
│  │                                                       │     │
│  │ Best for: Stable popularity (trending items)          │     │
│  │ Problem: New items have low count, evicted quickly   │     │
│  │ Solution: Time-decayed counts                         │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  FIFO (First In First Out):                                     │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Evict: Oldest item regardless of access               │     │
│  │                                                       │     │
│  │ Simple but ignores access patterns                    │     │
│  │ Best for: Time-series data                            │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Random:                                                        │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Evict: Random item                                    │     │
│  │                                                       │     │
│  │ Surprisingly effective in practice                    │     │
│  │ O(1) selection, no tracking needed                   │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Redis maxmemory-policy options:                                │
│  • noeviction    - Return error when full                      │
│  • allkeys-lru   - LRU across all keys                         │
│  • volatile-lru  - LRU only among keys with TTL                │
│  • allkeys-lfu   - LFU across all keys (Redis 4.0+)           │
│  • volatile-lfu  - LFU only among keys with TTL                │
│  • allkeys-random- Random eviction                             │
│  • volatile-ttl  - Evict shortest TTL first                    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**LRU Cache Implementation:**

```go
package cache

import (
    "container/list"
    "sync"
)

// LRUCache implements a thread-safe LRU cache
type LRUCache[K comparable, V any] struct {
    capacity int
    cache    map[K]*list.Element
    list     *list.List
    mu       sync.RWMutex

    // Metrics
    hits   int64
    misses int64
}

type entry[K comparable, V any] struct {
    key   K
    value V
}

func NewLRUCache[K comparable, V any](capacity int) *LRUCache[K, V] {
    return &LRUCache[K, V]{
        capacity: capacity,
        cache:    make(map[K]*list.Element),
        list:     list.New(),
    }
}

// Get retrieves a value and marks it as recently used
func (c *LRUCache[K, V]) Get(key K) (V, bool) {
    c.mu.Lock()
    defer c.mu.Unlock()

    if elem, ok := c.cache[key]; ok {
        c.list.MoveToFront(elem)
        c.hits++
        return elem.Value.(*entry[K, V]).value, true
    }

    c.misses++
    var zero V
    return zero, false
}

// Set adds or updates a value
func (c *LRUCache[K, V]) Set(key K, value V) {
    c.mu.Lock()
    defer c.mu.Unlock()

    if elem, ok := c.cache[key]; ok {
        // Update existing
        c.list.MoveToFront(elem)
        elem.Value.(*entry[K, V]).value = value
        return
    }

    // Add new
    if c.list.Len() >= c.capacity {
        c.evict()
    }

    elem := c.list.PushFront(&entry[K, V]{key: key, value: value})
    c.cache[key] = elem
}

// evict removes the least recently used item
func (c *LRUCache[K, V]) evict() {
    oldest := c.list.Back()
    if oldest != nil {
        c.list.Remove(oldest)
        delete(c.cache, oldest.Value.(*entry[K, V]).key)
    }
}

// Delete removes a key
func (c *LRUCache[K, V]) Delete(key K) {
    c.mu.Lock()
    defer c.mu.Unlock()

    if elem, ok := c.cache[key]; ok {
        c.list.Remove(elem)
        delete(c.cache, key)
    }
}

// Stats returns cache statistics
func (c *LRUCache[K, V]) Stats() (hits, misses int64, hitRate float64) {
    c.mu.RLock()
    defer c.mu.RUnlock()

    hits = c.hits
    misses = c.misses
    total := hits + misses
    if total > 0 {
        hitRate = float64(hits) / float64(total)
    }
    return
}

// Len returns the number of items
func (c *LRUCache[K, V]) Len() int {
    c.mu.RLock()
    defer c.mu.RUnlock()
    return c.list.Len()
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│              MULTI-TIER CACHING ARCHITECTURE                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│                        ┌─────────────┐                         │
│                        │   Browser   │                         │
│                        │   Cache     │  ← HTTP Cache-Control   │
│                        └──────┬──────┘                         │
│                               │                                 │
│                        ┌──────▼──────┐                         │
│                        │     CDN     │  ← Static + API cache   │
│                        │  (Edge)     │    Cloudflare/Fastly    │
│                        └──────┬──────┘                         │
│                               │                                 │
│  ┌────────────────────────────┼────────────────────────────┐   │
│  │                    DATACENTER                            │   │
│  │                            │                             │   │
│  │                     ┌──────▼──────┐                     │   │
│  │                     │    Load     │                     │   │
│  │                     │  Balancer   │                     │   │
│  │                     └──────┬──────┘                     │   │
│  │            ┌───────────────┼───────────────┐            │   │
│  │            │               │               │            │   │
│  │     ┌──────▼──────┐ ┌──────▼──────┐ ┌──────▼──────┐    │   │
│  │     │   App       │ │   App       │ │   App       │    │   │
│  │     │   Server    │ │   Server    │ │   Server    │    │   │
│  │     │ ┌─────────┐ │ │ ┌─────────┐ │ │ ┌─────────┐ │    │   │
│  │     │ │ L1 Cache│ │ │ │ L1 Cache│ │ │ │ L1 Cache│ │    │   │
│  │     │ │(in-proc)│ │ │ │(in-proc)│ │ │ │(in-proc)│ │    │   │
│  │     │ └─────────┘ │ │ └─────────┘ │ │ └─────────┘ │    │   │
│  │     └──────┬──────┘ └──────┬──────┘ └──────┬──────┘    │   │
│  │            │               │               │            │   │
│  │            └───────────────┼───────────────┘            │   │
│  │                     ┌──────▼──────┐                     │   │
│  │                     │   L2 Cache  │  ← Redis Cluster    │   │
│  │                     │ (Distributed)│    Shared state    │   │
│  │                     └──────┬──────┘                     │   │
│  │                            │                             │   │
│  │                     ┌──────▼──────┐                     │   │
│  │                     │  Database   │  ← PostgreSQL/MySQL │   │
│  │                     │  (Primary)  │    Source of truth  │   │
│  │                     └─────────────┘                     │   │
│  │                                                          │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                 │
│  L1 (In-Process):   ~100ns, per-instance, hot data only        │
│  L2 (Redis):        ~0.5ms, shared, larger dataset              │
│  Database:          ~10ms,  source of truth                     │
│                                                                 │
│  Read Flow:                                                     │
│  1. Check L1 (in-process LRU)                                   │
│  2. Check L2 (Redis)                                            │
│  3. Query Database                                              │
│  4. Populate L2, then L1                                        │
│                                                                 │
│  Invalidation Flow:                                             │
│  1. Write to Database                                           │
│  2. Publish invalidation event                                  │
│  3. All app servers receive event                               │
│  4. Each clears L1 and L2                                       │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Pattern | Consistency | Latency | Complexity | Use Case |
|---------|-------------|---------|------------|----------|
| Cache-Aside | Eventual | Medium (miss penalty) | Low | General purpose |
| Write-Through | Strong | Higher (sync write) | Medium | Critical data |
| Write-Behind | Eventual | Lowest | High | High write volume |
| Read-Through | Eventual | Medium | Medium | Simpler app code |

| Invalidation | Staleness | Complexity | Best For |
|--------------|-----------|------------|----------|
| TTL only | Up to TTL | Lowest | Data that can be stale |
| Explicit delete | None (if perfect) | Medium | Frequently updated data |
| Event-based | Event delay | Higher | Distributed systems |
| Versioning | None | Medium | High-read data |

| Eviction | Best For | Implementation |
|----------|----------|----------------|
| LRU | Most workloads | Doubly-linked list + hash map |
| LFU | Stable popularity | Min-heap or count-based |
| TTL | Time-sensitive | Expiration timestamps |
| Random | Simplicity | Random selection |

---

## 📝 Summary

Caching is a trade-off between **performance** and **correctness**. The key insights:

1. **Cache what matters**: Expensive computations, frequently accessed data, slow I/O.

2. **Invalidation is the hard part**: Choose a strategy (TTL, explicit, event-based) based on how much staleness you can tolerate.

3. **Prevent stampedes**: Use singleflight or probabilistic refresh to avoid overwhelming your database.

4. **Multiple layers serve different needs**: In-process for hot data, distributed for shared state, CDN for static content.

5. **Monitor hit rates**: Target >90% hit rate. Low hit rate means your cache isn't helping.

6. **Handle failures gracefully**: Cache should be optional. Fall back to source on cache errors.

---

## ❓ Questions to Think About

1. **You cache user permissions with a 5-minute TTL. A user is removed from an admin group. For 5 minutes, they can still access admin features. How do you fix this?**

   *This is a security-critical cache. Options: (1) Don't cache permissions—accept the latency. (2) Very short TTL (seconds). (3) Explicit invalidation when permissions change—but you need to track all affected users. (4) Event-based invalidation with pub/sub. (5) Version-based tokens that invalidate when permissions change. The right answer depends on how critical the security is vs. performance needs.*

2. **Your product page caches 50 database queries. After deployment, all caches are cold. The first 1000 users all cause cache misses. How do you prevent the database from being overwhelmed?**

   *This is cold cache / cache stampede. Solutions: (1) Cache warming on deployment—preload popular items before receiving traffic. (2) Gradual traffic ramp—start with 1% traffic, increase as cache warms. (3) Singleflight—only one request loads each key, others wait. (4) Staggered TTLs with jitter—prevent synchronized expiration. (5) Persistent cache (Redis RDB/AOF)—cache survives restarts.*

3. **You have 10 app servers, each with an in-process cache. User updates their profile. 9 servers still serve stale data. How do you solve this?**

   *In-process caches are per-instance. Solutions: (1) Pub/sub invalidation—on update, publish event, all servers clear their cache. (2) Very short TTL for in-process cache (seconds). (3) Two-tier caching—L1 (in-process, short TTL) + L2 (Redis, longer TTL), invalidate both. (4) Skip in-process cache for frequently updated data. The key insight is that in-process caching trades consistency for speed.*

4. **A flash sale starts at noon. At 11:59 AM, you have 10 requests/second. At 12:00, you have 100,000 requests/second. All for the same product page. Your cache TTL is 60 seconds. What happens?**

   *At 12:00, the cache is probably still warm from 11:59. The problem is when it expires—100,000 requests all try to reload simultaneously. Solutions: (1) Pre-warm the cache before noon. (2) Extend TTL during the sale. (3) Singleflight for cache population. (4) Background refresh before expiry (probabilistic early refresh). (5) Multiple cache keys with staggered TTLs.*

5. **You're caching API responses from a third-party service that charges per request. How do you minimize costs while keeping data fresh?**

   *This is about optimizing for cost. Strategies: (1) Long TTL with background refresh—cache for hours, refresh periodically. (2) Conditional requests (ETag/If-Modified-Since)—only fetch if changed. (3) Webhook-based invalidation—if the service supports it. (4) Batch requests—cache entire datasets, not individual items. (5) Predict freshness—some data changes rarely, cache longer.*

6. **Your cache hit rate is 60%. Is this good or bad? What would you investigate?**

   *60% is often not great for a cache (target 90%+). Investigation: (1) Key distribution—are you caching the right things? (2) TTL too short—items expire before being reused. (3) Working set too large—cache can't hold enough data. (4) Access pattern—long tail where most items are accessed once. (5) Invalidation too aggressive—are you deleting more than needed? Solutions depend on findings: cache more, longer TTL, larger cache, or accept that caching doesn't help this workload.*

7. **You're using write-behind caching for analytics counters. The cache server crashes with 10,000 pending writes. What data was lost? How do you prevent this?**

   *Write-behind risks data loss. Prevention: (1) Shorter flush intervals—reduce pending data. (2) Redis persistence (AOF with fsync every second). (3) Replica for redundancy—write to primary and replica. (4) Write-ahead log—log to disk before acknowledging. (5) Accept some loss—if analytics can tolerate missing data. (6) Hybrid approach—write-through for critical, write-behind for non-critical.*

8. **Two requests arrive simultaneously: Request A reads user, Request B updates user and invalidates cache. What orderings are possible, and which cause stale data?**

   *Race conditions! Possible orderings: (1) A reads from cache, B updates DB, B invalidates cache → A serves stale (but cache is now consistent). (2) B updates DB, A reads cache (miss), A loads from DB, B invalidates cache, A writes to cache → Stale data in cache! (3) B updates DB, B invalidates cache, A reads cache (miss), A loads from DB, A writes to cache → Consistent. Solutions: Distributed locks, read-through cache, or accept brief staleness.*

9. **Your microservice architecture has 20 services, each with its own cache. Service A updates data that Service B caches. How do you keep B's cache consistent?**

   *Cross-service cache invalidation is hard. Options: (1) Event-driven architecture—A publishes "data changed" event, B subscribes and invalidates. (2) Short TTLs everywhere—accept eventual consistency. (3) Centralized cache—both services use the same Redis, invalidation is shared. (4) API versioning—A's API includes version number, B caches with version. (5) Cache tags—A's update event includes tags that B uses to invalidate. The event-driven approach is most common in microservices.*

10. **You implement LRU caching but notice the cache keeps evicting items that are accessed frequently but in bursts (e.g., items popular during certain hours). What eviction policy might work better?**

    *LRU doesn't account for frequency, only recency. Better options: (1) LFU (Least Frequently Used)—keeps frequently accessed items. (2) LRU-K (LRU with K accesses)—only cache after K accesses. (3) SLRU (Segmented LRU)—probationary and protected segments. (4) ARC (Adaptive Replacement Cache)—balances recency and frequency. (5) Time-aware LFU—decay counts over time. Redis 4.0+ supports LFU with `volatile-lfu` or `allkeys-lfu` policies. The right choice depends on your access pattern.*

---

**Next Module: [Module 16 - CDN and Edge Computing](/output/blogs/distributed-systems-course/16-cdn-edge-computing.md)**

**Previous Module: [Module 14 - Load Balancing](/output/blogs/distributed-systems-course/14-load-balancing.md)**
