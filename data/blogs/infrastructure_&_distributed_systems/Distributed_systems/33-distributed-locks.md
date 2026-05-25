---
title: "Distributed Locks - Coordination Across Boundaries"
description: "Implementing distributed locking with Redis, ZooKeeper, and etcd. Understanding lease-based systems, Redlock debates, fencing tokens, and failure handling."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["distributed-locks", "coordination", "redis", "consensus", "zookeeper", "etcd"]
date: "2024-03-05"
author: "DevSwiftTools"
readtime: "50"
---

# Part 33: Distributed Locks - Coordination Across Boundaries

---

## 🔥 The Problem

We built a payment processing system with five instances behind a load balancer. Each instance could handle any payment request, and we used database transactions to ensure consistency. Life was good.

Then we added a scheduled job: every hour, consolidate pending transactions and send them to our banking partner in a single batch. We set up a cron job on each instance and immediately created a monster.

At 2:00 AM on the first night, all five instances woke up simultaneously and began processing the batch. The first instance sent the batch successfully. The second instance, milliseconds behind, sent the same batch again. By the time the third instance started, the banking partner had flagged our account for duplicate submissions.

"Just put a lock around it," someone suggested. A mutex? A file lock? Those work on a single machine, but our five instances were spread across three servers. There was no shared file system, no shared memory, no operating system to coordinate for us.

We needed a distributed lock a mechanism for multiple processes across multiple machines to agree that exactly one of them holds exclusive access to a resource.

**The challenges we faced:**
- Network partitions can isolate a lock holder from the lock service
- Process crashes leave locks orphaned forever without expiration
- Clock skew makes time-based expiration unreliable
- GC pauses can make a client think it holds a lock that has already expired
- Split-brain scenarios can grant the same lock to multiple clients

**The real cost of getting it wrong:**
- Payment processor sent duplicate batches worth $2.3 million
- Two "primary" database nodes accepted conflicting writes
- Race condition in inventory system oversold 847 items
- Leader election failed, leaving cluster with zero leaders for 23 minutes

---

## 💡 Inspiration

### The Single-Machine Foundation

On a single machine, locking is straightforward. The operating system provides mutexes, semaphores, and file locks. The kernel acts as a trusted arbiter when process A holds a lock, the kernel guarantees process B cannot also hold it.

But there is no kernel spanning multiple machines. Each machine is an island, connected only by unreliable network links. The coordination we take for granted on a single machine must be explicitly constructed across the network.

### The Chubby Lock Service (2006)

Google's Chubby, described in their 2006 paper, was one of the first widely-known distributed lock services. Chubby provided a small file-like interface backed by Paxos consensus.

The key insight was that distributed locks require consensus. For all clients to agree on who holds a lock, they need a mechanism for agreement that survives failures. Paxos (and later Raft) provides this foundation.

Chubby introduced the concept of **sequencers** (later called fencing tokens) monotonically increasing values that clients include with their requests. Even if a lock expires while a client thinks it's still held, the sequencer allows the protected resource to reject stale requests.

### ZooKeeper (2010)

Apache ZooKeeper emerged from Yahoo's need for coordination in their distributed systems. Rather than providing locks directly, ZooKeeper offered lower-level primitives: ephemeral nodes (automatically deleted when the session dies), sequential nodes (with monotonically increasing suffixes), and watches (notifications when nodes change).

These primitives could be composed to build locks, leader election, barriers, queues, and more. The recipe for distributed locks became a classic example of ZooKeeper's power.

### The Redlock Controversy (2014-2016)

Redis creator Salvatore Sanfilippo proposed Redlock in 2014 an algorithm for distributed locking using multiple independent Redis instances. The algorithm seemed elegant: acquire locks on a majority of instances, and if you succeed fast enough, you hold the lock.

In 2016, Martin Kleppmann published a critique arguing that Redlock couldn't provide the safety guarantees it claimed. The ensuing debate illuminated fundamental issues with distributed locks: the problem of process pauses, the unreliability of clocks, and the importance of fencing tokens.

This debate remains essential reading for anyone implementing distributed locks. It shows that even experts can disagree about subtle correctness issues.

### etcd and Modern Consensus (2014+)

etcd brought Raft-based consensus to the container orchestration world. Used by Kubernetes for all cluster state, etcd provides distributed locking through leases time-limited grants that must be periodically renewed.

The lease model acknowledges that distributed locks are fundamentally time-based: they must eventually expire to handle failures. etcd makes this explicit rather than hiding it behind abstractions.

---

## 🛠️ The Solution

A distributed lock is a mechanism that ensures only one client across a distributed system holds exclusive access to a resource at any given time.

### Distributed Lock Implementation Approaches

| Approach | Consistency | Performance | Complexity | Best For |
|----------|-------------|-------------|------------|----------|
| **Single Redis** | Weak (async replication) | Very High | Low | Non-critical coordination |
| **Redlock** | Debated | High | Medium | When single Redis is not enough |
| **ZooKeeper** | Strong (ZAB) | Medium | High | Mission-critical systems |
| **etcd** | Strong (Raft) | Medium | Medium | Kubernetes environments |
| **Database** | Depends on DB | Low-Medium | Low | When already using DB |

### Key Concepts

| Concept | Description | Purpose |
|---------|-------------|---------|
| **TTL/Lease** | Lock expires after time limit | Prevents orphaned locks from dead clients |
| **Fencing Token** | Monotonically increasing value | Detects stale lock holders |
| **Ephemeral Node** | Deleted when session ends | Automatic cleanup on client death |
| **Watch** | Notification on change | Efficient waiting without polling |
| **Quorum** | Majority agreement | Survives minority failures |

---

## 🔍 Detailed Explanation

### Building a Complete Distributed Lock Library

Let's build a comprehensive distributed lock library in Go that supports multiple backends and implements all the safety features we've discussed.

```go
// Filename: distlock/lock.go
package distlock

import (
    "context"
    "errors"
    "fmt"
    "sync"
    "time"
)

// Common errors
var (
    ErrLockNotHeld      = errors.New("lock not held")
    ErrLockAcquireFailed = errors.New("failed to acquire lock")
    ErrLockExpired      = errors.New("lock has expired")
    ErrFencingTokenStale = errors.New("fencing token is stale")
)

// Lock represents a distributed lock
type Lock interface {
    // Acquire attempts to acquire the lock with the given options
    Acquire(ctx context.Context, opts AcquireOptions) error

    // Release releases the lock if held
    Release(ctx context.Context) error

    // Extend extends the lock's TTL if held
    Extend(ctx context.Context, ttl time.Duration) error

    // IsHeld returns true if this client believes it holds the lock
    IsHeld() bool

    // FencingToken returns the fencing token for this lock acquisition
    FencingToken() uint64

    // TTLRemaining returns the approximate time until the lock expires
    TTLRemaining() time.Duration
}

// AcquireOptions configures lock acquisition
type AcquireOptions struct {
    // TTL is how long the lock is held before automatic expiration
    TTL time.Duration

    // WaitTimeout is how long to wait when the lock is held by another client
    // Zero means don't wait, return immediately if lock is unavailable
    WaitTimeout time.Duration

    // RetryInterval is how often to retry acquisition when waiting
    RetryInterval time.Duration

    // Metadata is optional data stored with the lock
    Metadata map[string]string
}

// DefaultAcquireOptions returns sensible defaults
func DefaultAcquireOptions() AcquireOptions {
    return AcquireOptions{
        TTL:           30 * time.Second,
        WaitTimeout:   0,
        RetryInterval: 100 * time.Millisecond,
    }
}

// LockFactory creates locks for different resources
type LockFactory interface {
    // NewLock creates a lock for the given resource
    NewLock(resource string) Lock

    // Close releases all resources
    Close() error
}

// LockInfo contains information about a held lock
type LockInfo struct {
    Resource     string
    Holder       string
    FencingToken uint64
    AcquiredAt   time.Time
    ExpiresAt    time.Time
    Metadata     map[string]string
}
```

### Redis-Based Lock Implementation

Let's implement a Redis-based distributed lock with all the safety features.

```go
// Filename: distlock/redis_lock.go
package distlock

import (
    "context"
    "crypto/rand"
    "encoding/hex"
    "fmt"
    "sync"
    "sync/atomic"
    "time"

    "github.com/redis/go-redis/v9"
)

// RedisLockFactory creates Redis-based locks
type RedisLockFactory struct {
    client   *redis.Client
    clientID string
    counter  uint64 // For generating unique lock values
}

// NewRedisLockFactory creates a new Redis lock factory
func NewRedisLockFactory(client *redis.Client) *RedisLockFactory {
    // Generate a unique client ID
    b := make([]byte, 16)
    rand.Read(b)
    clientID := hex.EncodeToString(b)

    return &RedisLockFactory{
        client:   client,
        clientID: clientID,
    }
}

func (f *RedisLockFactory) NewLock(resource string) Lock {
    return &RedisLock{
        factory:  f,
        resource: resource,
        key:      fmt.Sprintf("lock:%s", resource),
    }
}

func (f *RedisLockFactory) Close() error {
    return f.client.Close()
}

// RedisLock implements Lock using Redis
type RedisLock struct {
    factory  *RedisLockFactory
    resource string
    key      string

    mu           sync.RWMutex
    held         bool
    value        string // Unique value for this acquisition
    fencingToken uint64
    expiresAt    time.Time
    stopRenewal  chan struct{}
}

// Lua script for acquiring lock
// KEYS[1] = lock key
// KEYS[2] = fencing token key
// ARGV[1] = lock value (client identifier)
// ARGV[2] = TTL in milliseconds
var acquireScript = redis.NewScript(`
    local lock_key = KEYS[1]
    local token_key = KEYS[2]
    local value = ARGV[1]
    local ttl = tonumber(ARGV[2])

    -- Try to acquire the lock
    local acquired = redis.call('SET', lock_key, value, 'NX', 'PX', ttl)
    if not acquired then
        return {0, 0}
    end

    -- Increment and get fencing token
    local token = redis.call('INCR', token_key)

    return {1, token}
`)

// Lua script for releasing lock
// Only releases if we still hold it (value matches)
var releaseScript = redis.NewScript(`
    local lock_key = KEYS[1]
    local value = ARGV[1]

    if redis.call('GET', lock_key) == value then
        return redis.call('DEL', lock_key)
    end
    return 0
`)

// Lua script for extending lock
var extendScript = redis.NewScript(`
    local lock_key = KEYS[1]
    local value = ARGV[1]
    local ttl = tonumber(ARGV[2])

    if redis.call('GET', lock_key) == value then
        return redis.call('PEXPIRE', lock_key, ttl)
    end
    return 0
`)

func (l *RedisLock) Acquire(ctx context.Context, opts AcquireOptions) error {
    if opts.TTL == 0 {
        opts.TTL = 30 * time.Second
    }
    if opts.RetryInterval == 0 {
        opts.RetryInterval = 100 * time.Millisecond
    }

    // Generate unique value for this acquisition
    counter := atomic.AddUint64(&l.factory.counter, 1)
    value := fmt.Sprintf("%s:%d:%d", l.factory.clientID, time.Now().UnixNano(), counter)

    deadline := time.Now().Add(opts.WaitTimeout)
    tokenKey := l.key + ":token"

    for {
        // Try to acquire
        result, err := acquireScript.Run(ctx, l.factory.client,
            []string{l.key, tokenKey},
            value,
            opts.TTL.Milliseconds(),
        ).Slice()

        if err != nil {
            return fmt.Errorf("acquire script failed: %w", err)
        }

        acquired := result[0].(int64) == 1
        if acquired {
            l.mu.Lock()
            l.held = true
            l.value = value
            l.fencingToken = uint64(result[1].(int64))
            l.expiresAt = time.Now().Add(opts.TTL)
            l.stopRenewal = make(chan struct{})
            l.mu.Unlock()

            // Start automatic renewal
            go l.autoRenew(opts.TTL)

            return nil
        }

        // Check if we should keep waiting
        if opts.WaitTimeout == 0 || time.Now().After(deadline) {
            return ErrLockAcquireFailed
        }

        // Wait before retrying
        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-time.After(opts.RetryInterval):
            // Continue to retry
        }
    }
}

func (l *RedisLock) autoRenew(ttl time.Duration) {
    // Renew at 1/3 of TTL to have margin for failures
    interval := ttl / 3
    ticker := time.NewTicker(interval)
    defer ticker.Stop()

    for {
        select {
        case <-l.stopRenewal:
            return
        case <-ticker.C:
            ctx, cancel := context.WithTimeout(context.Background(), interval)
            err := l.Extend(ctx, ttl)
            cancel()

            if err != nil {
                // Lock lost, stop renewal
                l.mu.Lock()
                l.held = false
                l.mu.Unlock()
                return
            }
        }
    }
}

func (l *RedisLock) Release(ctx context.Context) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    if !l.held {
        return ErrLockNotHeld
    }

    // Stop auto-renewal
    if l.stopRenewal != nil {
        close(l.stopRenewal)
        l.stopRenewal = nil
    }

    // Release the lock
    result, err := releaseScript.Run(ctx, l.factory.client,
        []string{l.key},
        l.value,
    ).Int64()

    l.held = false

    if err != nil {
        return fmt.Errorf("release script failed: %w", err)
    }

    if result == 0 {
        // Lock was already released or held by someone else
        return ErrLockNotHeld
    }

    return nil
}

func (l *RedisLock) Extend(ctx context.Context, ttl time.Duration) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    if !l.held {
        return ErrLockNotHeld
    }

    result, err := extendScript.Run(ctx, l.factory.client,
        []string{l.key},
        l.value,
        ttl.Milliseconds(),
    ).Int64()

    if err != nil {
        return fmt.Errorf("extend script failed: %w", err)
    }

    if result == 0 {
        l.held = false
        return ErrLockExpired
    }

    l.expiresAt = time.Now().Add(ttl)
    return nil
}

func (l *RedisLock) IsHeld() bool {
    l.mu.RLock()
    defer l.mu.RUnlock()
    return l.held && time.Now().Before(l.expiresAt)
}

func (l *RedisLock) FencingToken() uint64 {
    l.mu.RLock()
    defer l.mu.RUnlock()
    return l.fencingToken
}

func (l *RedisLock) TTLRemaining() time.Duration {
    l.mu.RLock()
    defer l.mu.RUnlock()
    remaining := time.Until(l.expiresAt)
    if remaining < 0 {
        return 0
    }
    return remaining
}
```

### Redlock Implementation

Now let's implement the Redlock algorithm for stronger guarantees using multiple Redis instances.

```go
// Filename: distlock/redlock.go
package distlock

import (
    "context"
    "crypto/rand"
    "encoding/hex"
    "fmt"
    "sync"
    "sync/atomic"
    "time"

    "github.com/redis/go-redis/v9"
)

// RedlockFactory creates Redlock-based locks using multiple Redis instances
type RedlockFactory struct {
    clients  []*redis.Client
    clientID string
    counter  uint64
    quorum   int
}

// NewRedlockFactory creates a new Redlock factory
// Requires an odd number of clients (typically 5) for proper quorum
func NewRedlockFactory(clients []*redis.Client) (*RedlockFactory, error) {
    if len(clients) < 3 {
        return nil, fmt.Errorf("redlock requires at least 3 Redis instances")
    }

    b := make([]byte, 16)
    rand.Read(b)
    clientID := hex.EncodeToString(b)

    return &RedlockFactory{
        clients:  clients,
        clientID: clientID,
        quorum:   len(clients)/2 + 1,
    }, nil
}

func (f *RedlockFactory) NewLock(resource string) Lock {
    return &RedlockLock{
        factory:  f,
        resource: resource,
        key:      fmt.Sprintf("lock:%s", resource),
    }
}

func (f *RedlockFactory) Close() error {
    var lastErr error
    for _, client := range f.clients {
        if err := client.Close(); err != nil {
            lastErr = err
        }
    }
    return lastErr
}

// RedlockLock implements Lock using the Redlock algorithm
type RedlockLock struct {
    factory  *RedlockFactory
    resource string
    key      string

    mu           sync.RWMutex
    held         bool
    value        string
    fencingToken uint64
    expiresAt    time.Time
    stopRenewal  chan struct{}
}

func (l *RedlockLock) Acquire(ctx context.Context, opts AcquireOptions) error {
    if opts.TTL == 0 {
        opts.TTL = 30 * time.Second
    }
    if opts.RetryInterval == 0 {
        opts.RetryInterval = 100 * time.Millisecond
    }

    counter := atomic.AddUint64(&l.factory.counter, 1)
    value := fmt.Sprintf("%s:%d:%d", l.factory.clientID, time.Now().UnixNano(), counter)

    deadline := time.Now().Add(opts.WaitTimeout)

    // Clock drift factor: we assume clocks can drift by this much
    // Typically 0.01 (1%) is used
    clockDriftFactor := 0.01

    for {
        startTime := time.Now()

        // Try to acquire on all instances in parallel
        acquired := l.tryAcquireAll(ctx, value, opts.TTL)

        // Calculate elapsed time
        elapsed := time.Since(startTime)

        // Calculate validity time
        // Lock is valid for TTL minus elapsed time minus clock drift allowance
        drift := time.Duration(float64(opts.TTL) * clockDriftFactor)
        validity := opts.TTL - elapsed - drift

        if acquired >= l.factory.quorum && validity > 0 {
            l.mu.Lock()
            l.held = true
            l.value = value
            l.fencingToken = uint64(time.Now().UnixNano()) // Simple fencing token
            l.expiresAt = time.Now().Add(validity)
            l.stopRenewal = make(chan struct{})
            l.mu.Unlock()

            // Start auto-renewal
            go l.autoRenew(opts.TTL)

            return nil
        }

        // Failed to acquire quorum, release any locks we did acquire
        l.releaseAll(ctx, value)

        // Check if we should keep waiting
        if opts.WaitTimeout == 0 || time.Now().After(deadline) {
            return ErrLockAcquireFailed
        }

        // Wait before retrying with random jitter
        jitter := time.Duration(rand.Int63n(int64(opts.RetryInterval)))
        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-time.After(opts.RetryInterval + jitter):
            // Continue to retry
        }
    }
}

func (l *RedlockLock) tryAcquireAll(ctx context.Context, value string, ttl time.Duration) int {
    var wg sync.WaitGroup
    var acquired int32

    for _, client := range l.factory.clients {
        wg.Add(1)
        go func(c *redis.Client) {
            defer wg.Done()

            // Individual instance timeout: small fraction of TTL
            instanceCtx, cancel := context.WithTimeout(ctx, ttl/10)
            defer cancel()

            ok, err := c.SetNX(instanceCtx, l.key, value, ttl).Result()
            if err == nil && ok {
                atomic.AddInt32(&acquired, 1)
            }
        }(client)
    }

    wg.Wait()
    return int(acquired)
}

func (l *RedlockLock) releaseAll(ctx context.Context, value string) {
    var wg sync.WaitGroup

    for _, client := range l.factory.clients {
        wg.Add(1)
        go func(c *redis.Client) {
            defer wg.Done()
            releaseScript.Run(ctx, c, []string{l.key}, value)
        }(client)
    }

    wg.Wait()
}

func (l *RedlockLock) autoRenew(ttl time.Duration) {
    interval := ttl / 3
    ticker := time.NewTicker(interval)
    defer ticker.Stop()

    for {
        select {
        case <-l.stopRenewal:
            return
        case <-ticker.C:
            ctx, cancel := context.WithTimeout(context.Background(), interval)
            err := l.Extend(ctx, ttl)
            cancel()

            if err != nil {
                l.mu.Lock()
                l.held = false
                l.mu.Unlock()
                return
            }
        }
    }
}

func (l *RedlockLock) Release(ctx context.Context) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    if !l.held {
        return ErrLockNotHeld
    }

    if l.stopRenewal != nil {
        close(l.stopRenewal)
        l.stopRenewal = nil
    }

    l.releaseAll(ctx, l.value)
    l.held = false

    return nil
}

func (l *RedlockLock) Extend(ctx context.Context, ttl time.Duration) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    if !l.held {
        return ErrLockNotHeld
    }

    var wg sync.WaitGroup
    var extended int32

    for _, client := range l.factory.clients {
        wg.Add(1)
        go func(c *redis.Client) {
            defer wg.Done()

            result, err := extendScript.Run(ctx, c, []string{l.key}, l.value, ttl.Milliseconds()).Int64()
            if err == nil && result == 1 {
                atomic.AddInt32(&extended, 1)
            }
        }(client)
    }

    wg.Wait()

    if int(extended) < l.factory.quorum {
        l.held = false
        return ErrLockExpired
    }

    l.expiresAt = time.Now().Add(ttl)
    return nil
}

func (l *RedlockLock) IsHeld() bool {
    l.mu.RLock()
    defer l.mu.RUnlock()
    return l.held && time.Now().Before(l.expiresAt)
}

func (l *RedlockLock) FencingToken() uint64 {
    l.mu.RLock()
    defer l.mu.RUnlock()
    return l.fencingToken
}

func (l *RedlockLock) TTLRemaining() time.Duration {
    l.mu.RLock()
    defer l.mu.RUnlock()
    remaining := time.Until(l.expiresAt)
    if remaining < 0 {
        return 0
    }
    return remaining
}
```

### etcd-Based Lock Implementation

Now let's implement distributed locking using etcd with its lease mechanism.

```go
// Filename: distlock/etcd_lock.go
package distlock

import (
    "context"
    "fmt"
    "sync"
    "time"

    clientv3 "go.etcd.io/etcd/client/v3"
    "go.etcd.io/etcd/client/v3/concurrency"
)

// EtcdLockFactory creates etcd-based locks
type EtcdLockFactory struct {
    client *clientv3.Client
}

// NewEtcdLockFactory creates a new etcd lock factory
func NewEtcdLockFactory(endpoints []string) (*EtcdLockFactory, error) {
    client, err := clientv3.New(clientv3.Config{
        Endpoints:   endpoints,
        DialTimeout: 5 * time.Second,
    })
    if err != nil {
        return nil, fmt.Errorf("failed to connect to etcd: %w", err)
    }

    return &EtcdLockFactory{client: client}, nil
}

func (f *EtcdLockFactory) NewLock(resource string) Lock {
    return &EtcdLock{
        factory:  f,
        resource: resource,
        prefix:   fmt.Sprintf("/locks/%s/", resource),
    }
}

func (f *EtcdLockFactory) Close() error {
    return f.client.Close()
}

// EtcdLock implements Lock using etcd
type EtcdLock struct {
    factory  *EtcdLockFactory
    resource string
    prefix   string

    mu           sync.RWMutex
    held         bool
    session      *concurrency.Session
    mutex        *concurrency.Mutex
    fencingToken uint64
    expiresAt    time.Time
}

func (l *EtcdLock) Acquire(ctx context.Context, opts AcquireOptions) error {
    if opts.TTL == 0 {
        opts.TTL = 30 * time.Second
    }

    // Create a session with the specified TTL
    // The session acts as a lease - if the client dies, the session expires
    session, err := concurrency.NewSession(
        l.factory.client,
        concurrency.WithTTL(int(opts.TTL.Seconds())),
    )
    if err != nil {
        return fmt.Errorf("failed to create session: %w", err)
    }

    // Create a mutex on the resource
    mutex := concurrency.NewMutex(session, l.prefix)

    // Set up timeout context
    lockCtx := ctx
    if opts.WaitTimeout > 0 {
        var cancel context.CancelFunc
        lockCtx, cancel = context.WithTimeout(ctx, opts.WaitTimeout)
        defer cancel()
    }

    // Try to acquire the lock
    if err := mutex.Lock(lockCtx); err != nil {
        session.Close()
        if err == context.DeadlineExceeded {
            return ErrLockAcquireFailed
        }
        return fmt.Errorf("failed to acquire lock: %w", err)
    }

    // Get the revision as fencing token
    // etcd's revision is monotonically increasing across the cluster
    resp, err := l.factory.client.Get(ctx, mutex.Key())
    if err != nil {
        mutex.Unlock(ctx)
        session.Close()
        return fmt.Errorf("failed to get lock revision: %w", err)
    }

    var fencingToken uint64
    if len(resp.Kvs) > 0 {
        fencingToken = uint64(resp.Kvs[0].CreateRevision)
    }

    l.mu.Lock()
    l.held = true
    l.session = session
    l.mutex = mutex
    l.fencingToken = fencingToken
    l.expiresAt = time.Now().Add(opts.TTL)
    l.mu.Unlock()

    return nil
}

func (l *EtcdLock) Release(ctx context.Context) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    if !l.held {
        return ErrLockNotHeld
    }

    // Unlock the mutex
    if err := l.mutex.Unlock(ctx); err != nil {
        return fmt.Errorf("failed to unlock: %w", err)
    }

    // Close the session
    if err := l.session.Close(); err != nil {
        return fmt.Errorf("failed to close session: %w", err)
    }

    l.held = false
    l.session = nil
    l.mutex = nil

    return nil
}

func (l *EtcdLock) Extend(ctx context.Context, ttl time.Duration) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    if !l.held {
        return ErrLockNotHeld
    }

    // etcd sessions automatically renew via keepalive
    // Check if session is still alive
    select {
    case <-l.session.Done():
        l.held = false
        return ErrLockExpired
    default:
        l.expiresAt = time.Now().Add(ttl)
        return nil
    }
}

func (l *EtcdLock) IsHeld() bool {
    l.mu.RLock()
    defer l.mu.RUnlock()

    if !l.held {
        return false
    }

    // Check if session is still alive
    select {
    case <-l.session.Done():
        return false
    default:
        return true
    }
}

func (l *EtcdLock) FencingToken() uint64 {
    l.mu.RLock()
    defer l.mu.RUnlock()
    return l.fencingToken
}

func (l *EtcdLock) TTLRemaining() time.Duration {
    l.mu.RLock()
    defer l.mu.RUnlock()
    remaining := time.Until(l.expiresAt)
    if remaining < 0 {
        return 0
    }
    return remaining
}
```

### ZooKeeper-Based Lock Implementation

Let's implement the classic ZooKeeper lock recipe.

```go
// Filename: distlock/zk_lock.go
package distlock

import (
    "context"
    "fmt"
    "path"
    "sort"
    "strings"
    "sync"
    "time"

    "github.com/go-zookeeper/zk"
)

// ZKLockFactory creates ZooKeeper-based locks
type ZKLockFactory struct {
    conn    *zk.Conn
    basePath string
}

// NewZKLockFactory creates a new ZooKeeper lock factory
func NewZKLockFactory(servers []string, basePath string) (*ZKLockFactory, error) {
    conn, _, err := zk.Connect(servers, 10*time.Second)
    if err != nil {
        return nil, fmt.Errorf("failed to connect to ZooKeeper: %w", err)
    }

    // Ensure base path exists
    if err := ensurePath(conn, basePath); err != nil {
        conn.Close()
        return nil, fmt.Errorf("failed to create base path: %w", err)
    }

    return &ZKLockFactory{
        conn:     conn,
        basePath: basePath,
    }, nil
}

func ensurePath(conn *zk.Conn, p string) error {
    if p == "/" {
        return nil
    }

    exists, _, err := conn.Exists(p)
    if err != nil {
        return err
    }
    if exists {
        return nil
    }

    // Ensure parent exists
    if err := ensurePath(conn, path.Dir(p)); err != nil {
        return err
    }

    // Create this node
    _, err = conn.Create(p, nil, 0, zk.WorldACL(zk.PermAll))
    if err != nil && err != zk.ErrNodeExists {
        return err
    }

    return nil
}

func (f *ZKLockFactory) NewLock(resource string) Lock {
    return &ZKLock{
        factory:  f,
        resource: resource,
        lockPath: path.Join(f.basePath, resource),
    }
}

func (f *ZKLockFactory) Close() error {
    f.conn.Close()
    return nil
}

// ZKLock implements Lock using ZooKeeper ephemeral sequential nodes
type ZKLock struct {
    factory  *ZKLockFactory
    resource string
    lockPath string

    mu           sync.RWMutex
    held         bool
    nodePath     string // The actual node we created
    fencingToken uint64
}

func (l *ZKLock) Acquire(ctx context.Context, opts AcquireOptions) error {
    // Ensure lock directory exists
    if err := ensurePath(l.factory.conn, l.lockPath); err != nil {
        return fmt.Errorf("failed to create lock path: %w", err)
    }

    // Create ephemeral sequential node
    prefix := path.Join(l.lockPath, "lock-")
    nodePath, err := l.factory.conn.CreateProtectedEphemeralSequential(
        prefix,
        nil,
        zk.WorldACL(zk.PermAll),
    )
    if err != nil {
        return fmt.Errorf("failed to create lock node: %w", err)
    }

    l.mu.Lock()
    l.nodePath = nodePath
    l.mu.Unlock()

    // Extract our sequence number from the node name
    _, nodeName := path.Split(nodePath)

    deadline := time.Time{}
    if opts.WaitTimeout > 0 {
        deadline = time.Now().Add(opts.WaitTimeout)
    }

    for {
        // Get all children and sort them
        children, _, err := l.factory.conn.Children(l.lockPath)
        if err != nil {
            l.cleanup()
            return fmt.Errorf("failed to get children: %w", err)
        }

        sort.Strings(children)

        // Find our position
        ourIndex := -1
        for i, child := range children {
            if strings.HasSuffix(nodePath, child) || child == nodeName {
                ourIndex = i
                break
            }
        }

        if ourIndex == -1 {
            l.cleanup()
            return fmt.Errorf("our node disappeared")
        }

        // If we're first, we have the lock
        if ourIndex == 0 {
            l.mu.Lock()
            l.held = true
            // Use the sequence number as fencing token
            l.fencingToken = extractSequence(nodeName)
            l.mu.Unlock()
            return nil
        }

        // Check timeout
        if !deadline.IsZero() && time.Now().After(deadline) {
            l.cleanup()
            return ErrLockAcquireFailed
        }

        // Watch the node ahead of us
        prevNode := path.Join(l.lockPath, children[ourIndex-1])
        exists, _, watch, err := l.factory.conn.ExistsW(prevNode)
        if err != nil {
            l.cleanup()
            return fmt.Errorf("failed to watch predecessor: %w", err)
        }

        if !exists {
            // Predecessor already gone, recheck
            continue
        }

        // Wait for predecessor to be deleted
        select {
        case <-ctx.Done():
            l.cleanup()
            return ctx.Err()
        case event := <-watch:
            if event.Type == zk.EventNodeDeleted {
                // Recheck our position
                continue
            }
        case <-time.After(time.Second):
            // Periodic recheck in case we missed an event
            continue
        }
    }
}

func extractSequence(nodeName string) uint64 {
    // Node names look like "lock-0000000042" or "_c_guid-lock-0000000042"
    parts := strings.Split(nodeName, "-")
    if len(parts) > 0 {
        var seq uint64
        fmt.Sscanf(parts[len(parts)-1], "%d", &seq)
        return seq
    }
    return 0
}

func (l *ZKLock) cleanup() {
    l.mu.Lock()
    nodePath := l.nodePath
    l.held = false
    l.nodePath = ""
    l.mu.Unlock()

    if nodePath != "" {
        l.factory.conn.Delete(nodePath, -1)
    }
}

func (l *ZKLock) Release(ctx context.Context) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    if !l.held {
        return ErrLockNotHeld
    }

    if err := l.factory.conn.Delete(l.nodePath, -1); err != nil && err != zk.ErrNoNode {
        return fmt.Errorf("failed to delete lock node: %w", err)
    }

    l.held = false
    l.nodePath = ""

    return nil
}

func (l *ZKLock) Extend(ctx context.Context, ttl time.Duration) error {
    // ZooKeeper ephemeral nodes don't have explicit TTL
    // They exist as long as the session is alive
    // Just verify we still hold the lock
    l.mu.RLock()
    defer l.mu.RUnlock()

    if !l.held {
        return ErrLockNotHeld
    }

    // Verify our node still exists
    exists, _, err := l.factory.conn.Exists(l.nodePath)
    if err != nil {
        return fmt.Errorf("failed to check node: %w", err)
    }

    if !exists {
        return ErrLockExpired
    }

    return nil
}

func (l *ZKLock) IsHeld() bool {
    l.mu.RLock()
    defer l.mu.RUnlock()
    return l.held
}

func (l *ZKLock) FencingToken() uint64 {
    l.mu.RLock()
    defer l.mu.RUnlock()
    return l.fencingToken
}

func (l *ZKLock) TTLRemaining() time.Duration {
    // ZooKeeper ephemeral nodes don't have explicit TTL
    // Return a large value if held
    l.mu.RLock()
    defer l.mu.RUnlock()

    if l.held {
        return 24 * time.Hour // Session-based, effectively infinite while connected
    }
    return 0
}
```

### Fencing Token Validation

Let's implement a fencing token validator that protected resources can use.

```go
// Filename: distlock/fencing.go
package distlock

import (
    "context"
    "fmt"
    "sync"
)

// FencingValidator validates fencing tokens to prevent stale operations
type FencingValidator struct {
    highestTokens map[string]uint64
    mu            sync.RWMutex
}

// NewFencingValidator creates a new fencing validator
func NewFencingValidator() *FencingValidator {
    return &FencingValidator{
        highestTokens: make(map[string]uint64),
    }
}

// Validate checks if the token is valid for the resource
// Returns error if the token is stale (lower than a previously seen token)
func (v *FencingValidator) Validate(resource string, token uint64) error {
    v.mu.Lock()
    defer v.mu.Unlock()

    highest, exists := v.highestTokens[resource]
    if exists && token < highest {
        return fmt.Errorf("%w: token %d < highest %d", ErrFencingTokenStale, token, highest)
    }

    if token > highest {
        v.highestTokens[resource] = token
    }

    return nil
}

// ValidateAndExecute validates the token and executes the function if valid
func (v *FencingValidator) ValidateAndExecute(resource string, token uint64, fn func() error) error {
    if err := v.Validate(resource, token); err != nil {
        return err
    }
    return fn()
}

// Reset clears the token history for a resource
func (v *FencingValidator) Reset(resource string) {
    v.mu.Lock()
    defer v.mu.Unlock()
    delete(v.highestTokens, resource)
}

// FencedResource wraps a resource with fencing token validation
type FencedResource struct {
    validator *FencingValidator
    resource  string
}

// NewFencedResource creates a new fenced resource
func NewFencedResource(validator *FencingValidator, resource string) *FencedResource {
    return &FencedResource{
        validator: validator,
        resource:  resource,
    }
}

// Execute runs an operation with fencing token validation
func (r *FencedResource) Execute(token uint64, operation func() error) error {
    return r.validator.ValidateAndExecute(r.resource, token, operation)
}

// Example: FencedStorage wraps a storage backend with fencing
type FencedStorage struct {
    validator *FencingValidator
    storage   Storage
}

// Storage interface for the underlying storage
type Storage interface {
    Get(ctx context.Context, key string) ([]byte, error)
    Put(ctx context.Context, key string, value []byte) error
    Delete(ctx context.Context, key string) error
}

// NewFencedStorage creates a fenced storage wrapper
func NewFencedStorage(storage Storage) *FencedStorage {
    return &FencedStorage{
        validator: NewFencingValidator(),
        storage:   storage,
    }
}

// Put stores a value with fencing token validation
func (s *FencedStorage) Put(ctx context.Context, key string, value []byte, token uint64) error {
    if err := s.validator.Validate(key, token); err != nil {
        return err
    }
    return s.storage.Put(ctx, key, value)
}

// Delete removes a value with fencing token validation
func (s *FencedStorage) Delete(ctx context.Context, key string, token uint64) error {
    if err := s.validator.Validate(key, token); err != nil {
        return err
    }
    return s.storage.Delete(ctx, key)
}

// Get reads a value (no fencing needed for reads)
func (s *FencedStorage) Get(ctx context.Context, key string) ([]byte, error) {
    return s.storage.Get(ctx, key)
}
```

### Lock-Protected Operations

Let's create utilities for safely executing operations under a lock.

```go
// Filename: distlock/protected.go
package distlock

import (
    "context"
    "fmt"
    "time"
)

// ProtectedOperation executes an operation while holding a lock
type ProtectedOperation struct {
    factory LockFactory
    options AcquireOptions
}

// NewProtectedOperation creates a new protected operation executor
func NewProtectedOperation(factory LockFactory, opts AcquireOptions) *ProtectedOperation {
    return &ProtectedOperation{
        factory: factory,
        options: opts,
    }
}

// Execute runs the operation while holding the lock for the specified resource
func (p *ProtectedOperation) Execute(ctx context.Context, resource string, op func(ctx context.Context, token uint64) error) error {
    lock := p.factory.NewLock(resource)

    // Acquire the lock
    if err := lock.Acquire(ctx, p.options); err != nil {
        return fmt.Errorf("failed to acquire lock for %s: %w", resource, err)
    }

    // Ensure we release the lock when done
    defer func() {
        releaseCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        lock.Release(releaseCtx)
    }()

    // Execute the operation with the fencing token
    return op(ctx, lock.FencingToken())
}

// ExecuteWithRetry executes the operation with automatic retry on lock acquisition failure
func (p *ProtectedOperation) ExecuteWithRetry(ctx context.Context, resource string, maxRetries int, op func(ctx context.Context, token uint64) error) error {
    var lastErr error

    for i := 0; i <= maxRetries; i++ {
        err := p.Execute(ctx, resource, op)
        if err == nil {
            return nil
        }

        lastErr = err

        // Don't retry if it's not a lock acquisition error
        if err != ErrLockAcquireFailed {
            return err
        }

        // Wait before retrying with exponential backoff
        backoff := time.Duration(1<<uint(i)) * 100 * time.Millisecond
        if backoff > 5*time.Second {
            backoff = 5 * time.Second
        }

        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-time.After(backoff):
            // Continue to retry
        }
    }

    return fmt.Errorf("exhausted retries: %w", lastErr)
}

// OncePerInterval executes an operation at most once per interval across all instances
type OncePerInterval struct {
    factory   LockFactory
    interval  time.Duration
    ttl       time.Duration
}

// NewOncePerInterval creates a new once-per-interval executor
func NewOncePerInterval(factory LockFactory, interval, ttl time.Duration) *OncePerInterval {
    return &OncePerInterval{
        factory:  factory,
        interval: interval,
        ttl:      ttl,
    }
}

// Execute tries to execute the operation if it hasn't been run in the current interval
func (o *OncePerInterval) Execute(ctx context.Context, name string, op func(ctx context.Context) error) (bool, error) {
    // Use interval-based resource name to ensure only one execution per interval
    intervalStart := time.Now().Truncate(o.interval)
    resource := fmt.Sprintf("%s:%d", name, intervalStart.Unix())

    lock := o.factory.NewLock(resource)

    // Try to acquire without waiting
    err := lock.Acquire(ctx, AcquireOptions{
        TTL:         o.ttl,
        WaitTimeout: 0, // Don't wait if someone else is running
    })

    if err == ErrLockAcquireFailed {
        // Someone else got it this interval
        return false, nil
    }
    if err != nil {
        return false, err
    }

    // We got the lock, execute the operation
    defer func() {
        releaseCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        lock.Release(releaseCtx)
    }()

    if err := op(ctx); err != nil {
        return true, err
    }

    return true, nil
}

// LeaderElection implements leader election using distributed locks
type LeaderElection struct {
    factory    LockFactory
    resource   string
    ttl        time.Duration
    onElected  func(ctx context.Context)
    onDemoted  func()
}

// NewLeaderElection creates a new leader election coordinator
func NewLeaderElection(factory LockFactory, resource string, ttl time.Duration) *LeaderElection {
    return &LeaderElection{
        factory:  factory,
        resource: resource,
        ttl:      ttl,
    }
}

// OnElected sets the callback when this instance becomes leader
func (l *LeaderElection) OnElected(fn func(ctx context.Context)) *LeaderElection {
    l.onElected = fn
    return l
}

// OnDemoted sets the callback when this instance loses leadership
func (l *LeaderElection) OnDemoted(fn func()) *LeaderElection {
    l.onDemoted = fn
    return l
}

// Run starts the leader election loop
func (l *LeaderElection) Run(ctx context.Context) error {
    lock := l.factory.NewLock(l.resource)

    for {
        select {
        case <-ctx.Done():
            return ctx.Err()
        default:
        }

        // Try to become leader
        err := lock.Acquire(ctx, AcquireOptions{
            TTL:         l.ttl,
            WaitTimeout: l.ttl, // Wait up to TTL before retrying
        })

        if err == ErrLockAcquireFailed {
            // Someone else is leader, wait and retry
            continue
        }
        if err != nil {
            return fmt.Errorf("leader election failed: %w", err)
        }

        // We're the leader!
        if l.onElected != nil {
            // Run leader duties in a goroutine so we can monitor lock status
            leaderCtx, cancelLeader := context.WithCancel(ctx)
            go l.onElected(leaderCtx)

            // Monitor lock status
            for lock.IsHeld() {
                select {
                case <-ctx.Done():
                    cancelLeader()
                    lock.Release(context.Background())
                    return ctx.Err()
                case <-time.After(l.ttl / 4):
                    // Check lock status periodically
                }
            }

            // We lost leadership
            cancelLeader()
            if l.onDemoted != nil {
                l.onDemoted()
            }
        }
    }
}
```

### Complete Usage Example

Let's put it all together with a practical example.

```go
// Filename: distlock/example_test.go
package distlock

import (
    "context"
    "fmt"
    "log"
    "time"

    "github.com/redis/go-redis/v9"
)

func ExampleDistributedLock() {
    // Create Redis client
    redisClient := redis.NewClient(&redis.Options{
        Addr: "localhost:6379",
    })
    defer redisClient.Close()

    // Create lock factory
    factory := NewRedisLockFactory(redisClient)
    defer factory.Close()

    // Example 1: Simple lock usage
    lock := factory.NewLock("my-resource")

    ctx := context.Background()
    err := lock.Acquire(ctx, AcquireOptions{
        TTL:         30 * time.Second,
        WaitTimeout: 5 * time.Second,
    })
    if err != nil {
        log.Fatalf("Failed to acquire lock: %v", err)
    }

    fmt.Printf("Acquired lock with fencing token: %d\n", lock.FencingToken())

    // Do protected work...
    time.Sleep(time.Second)

    // Release the lock
    if err := lock.Release(ctx); err != nil {
        log.Printf("Failed to release lock: %v", err)
    }

    // Example 2: Protected operation
    protected := NewProtectedOperation(factory, AcquireOptions{
        TTL:         30 * time.Second,
        WaitTimeout: 10 * time.Second,
    })

    err = protected.Execute(ctx, "payment-processing", func(ctx context.Context, token uint64) error {
        fmt.Printf("Processing payment with fencing token %d\n", token)
        // Process payment...
        return nil
    })
    if err != nil {
        log.Fatalf("Protected operation failed: %v", err)
    }

    // Example 3: Once per hour execution (e.g., for batch jobs)
    oncePerHour := NewOncePerInterval(factory, time.Hour, 10*time.Minute)

    executed, err := oncePerHour.Execute(ctx, "hourly-batch", func(ctx context.Context) error {
        fmt.Println("Running hourly batch job...")
        // Process batch...
        return nil
    })
    if err != nil {
        log.Fatalf("Batch job failed: %v", err)
    }
    if executed {
        fmt.Println("Batch job executed")
    } else {
        fmt.Println("Batch job already running/ran this hour")
    }

    // Example 4: Leader election
    election := NewLeaderElection(factory, "worker-leader", 30*time.Second)

    election.OnElected(func(ctx context.Context) {
        fmt.Println("I am the leader! Starting leader duties...")
        // Run leader-only tasks...
        <-ctx.Done()
        fmt.Println("Leadership context cancelled")
    })

    election.OnDemoted(func() {
        fmt.Println("I am no longer the leader")
    })

    // Run election (this blocks)
    // go election.Run(ctx)

    fmt.Println("Distributed lock examples completed")
}

func ExampleFencingTokens() {
    // Create a fencing validator
    validator := NewFencingValidator()

    // Simulate two clients trying to write
    resource := "account-12345"

    // Client A acquires lock with token 100
    if err := validator.Validate(resource, 100); err != nil {
        fmt.Println("Client A rejected:", err)
    } else {
        fmt.Println("Client A write accepted with token 100")
    }

    // Client B acquires lock with token 101 (while A was paused)
    if err := validator.Validate(resource, 101); err != nil {
        fmt.Println("Client B rejected:", err)
    } else {
        fmt.Println("Client B write accepted with token 101")
    }

    // Client A wakes up and tries to write with stale token 100
    if err := validator.Validate(resource, 100); err != nil {
        fmt.Println("Client A rejected:", err)
    } else {
        fmt.Println("Client A write accepted with token 100")
    }

    // Output:
    // Client A write accepted with token 100
    // Client B write accepted with token 101
    // Client A rejected: fencing token is stale: token 100 < highest 101
}
```

---

## 🏗️ Architecture

### Distributed Lock Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      CLIENT APPLICATIONS                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   Client A   │  │   Client B   │  │   Client C   │          │
│  │              │  │              │  │              │          │
│  │ Token: 42    │  │ Token: 43    │  │ Waiting...   │          │
│  │ Status: HELD │  │ Status: WAIT │  │              │          │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘          │
│         │                 │                 │                   │
└─────────┼─────────────────┼─────────────────┼───────────────────┘
          │                 │                 │
          ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                    LOCK SERVICE LAYER                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   ┌────────────────────────────────────────────────────────┐    │
│   │                   LOCK MANAGER                          │    │
│   │                                                         │    │
│   │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │    │
│   │  │   Acquire   │  │   Release   │  │   Extend    │    │    │
│   │  │   Handler   │  │   Handler   │  │   Handler   │    │    │
│   │  └─────────────┘  └─────────────┘  └─────────────┘    │    │
│   │                                                         │    │
│   │  ┌─────────────────────────────────────────────────┐   │    │
│   │  │            Fencing Token Generator               │   │    │
│   │  │            (Monotonically Increasing)            │   │    │
│   │  └─────────────────────────────────────────────────┘   │    │
│   └────────────────────────────────────────────────────────┘    │
│                              │                                   │
└──────────────────────────────┼───────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                    COORDINATION BACKEND                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Option A: Single Redis          Option B: Redis Cluster        │
│  ┌─────────────────┐             ┌─────┐ ┌─────┐ ┌─────┐       │
│  │     Redis       │             │ R1  │ │ R2  │ │ R3  │       │
│  │   (Primary)     │             │     │ │     │ │     │       │
│  └────────┬────────┘             └──┬──┘ └──┬──┘ └──┬──┘       │
│           │                         │      │      │            │
│  ┌────────┴────────┐                └──────┼──────┘            │
│  │     Redis       │                   Quorum                   │
│  │   (Replica)     │                   (3 of 5)                 │
│  └─────────────────┘                                            │
│                                                                  │
│  Option C: ZooKeeper             Option D: etcd                 │
│  ┌─────┐ ┌─────┐ ┌─────┐        ┌─────┐ ┌─────┐ ┌─────┐       │
│  │ ZK1 │ │ ZK2 │ │ ZK3 │        │etcd1│ │etcd2│ │etcd3│       │
│  │(Ldr)│ │     │ │     │        │(Ldr)│ │     │ │     │       │
│  └──┬──┘ └──┬──┘ └──┬──┘        └──┬──┘ └──┬──┘ └──┬──┘       │
│     │      │      │                │      │      │            │
│     └──────┼──────┘                └──────┼──────┘            │
│        ZAB Consensus                  Raft Consensus          │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### ZooKeeper Lock Sequence

```
┌─────────────────────────────────────────────────────────────────┐
│                 ZOOKEEPER LOCK ACQUISITION                       │
└─────────────────────────────────────────────────────────────────┘

1. Create Sequential Ephemeral Node
   ─────────────────────────────────

   /locks/my-resource/
   ├── lock-0000000001  (Client A) ◄── Created first, holds lock
   ├── lock-0000000002  (Client B) ◄── Watching 0001
   └── lock-0000000003  (Client C) ◄── Watching 0002


2. Lock State After Client A Finishes
   ────────────────────────────────────

   Client A deletes its node:

   /locks/my-resource/
   ├── lock-0000000002  (Client B) ◄── Now holds lock!
   │                                   (Notified via watch)
   └── lock-0000000003  (Client C) ◄── Still watching 0002


3. Herd Effect Prevention
   ───────────────────────

   WITHOUT sequential watching:            WITH sequential watching:
   ┌───────┐                               ┌───────┐
   │   A   │ ◄── Lock holder              │   A   │ ◄── Lock holder
   └───────┘                               └───┬───┘
       │                                       │ watch
       │ A releases                            ▼
       ▼                                   ┌───────┐
   ╔═══════════════════╗                   │   B   │ ◄── Only B notified
   ║ ALL waiting       ║                   └───┬───┘
   ║ clients notified! ║                       │ watch
   ║ ┌───┐ ┌───┐ ┌───┐ ║                       ▼
   ║ │ B │ │ C │ │ D │ ║                   ┌───────┐
   ║ └───┘ └───┘ └───┘ ║                   │   C   │
   ╚═══════════════════╝                   └───┬───┘
   (Thundering herd!)                          │ watch
                                               ▼
                                           ┌───────┐
                                           │   D   │
                                           └───────┘
                                           (No stampede)
```

### Fencing Token Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    FENCING TOKEN PROTECTION                      │
└─────────────────────────────────────────────────────────────────┘

Timeline:
─────────────────────────────────────────────────────────────────►

T1: Client A acquires lock                    T4: Client A wakes up
    Token = 42                                    (still thinks it
    │                                            holds lock with
    │                                            token 42)
    ▼                                                │
┌─────────┐                                         │
│Client A │                                         │
│Token:42 │─────────────────────────────────────────┼────►
│  HELD   │    T2: GC Pause                         │
└─────────┘    (Client A frozen)                    │
                    │                               │
                    │  T3: Lock expires             │
                    │      Client B acquires        │
                    │      Token = 43               │
                    │          │                    │
                    │          ▼                    │
               ┌─────────┐                          │
               │Client B │                          │
               │Token:43 │──────────────────────────┼────►
               │  HELD   │                          │
               └─────────┘                          │
                                                    │
                                                    ▼
                              ┌────────────────────────────────┐
                              │     PROTECTED RESOURCE         │
                              │                                │
                              │  Highest Token Seen: 43        │
                              │                                │
                              │  Client B (Token 43): ✓ OK     │
                              │  Client A (Token 42): ✗ REJECT │
                              │                                │
                              │  "Token 42 < 43, operation     │
                              │   rejected as stale"           │
                              └────────────────────────────────┘
```

### Redlock Algorithm

```
┌─────────────────────────────────────────────────────────────────┐
│                     REDLOCK ACQUISITION                          │
└─────────────────────────────────────────────────────────────────┘

Step 1: Try to acquire on all instances (in parallel)
        TTL = 10 seconds
────────────────────────────────────────────────────────────────────

     Start Time: T0
     │
     ▼
  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐
  │Redis1│  │Redis2│  │Redis3│  │Redis4│  │Redis5│
  │  ✓   │  │  ✓   │  │  ✗   │  │  ✓   │  │  ✗   │
  └──────┘  └──────┘  └──────┘  └──────┘  └──────┘
     │         │                    │
     └─────────┼────────────────────┘
               │
               ▼
        Acquired: 3/5 (quorum = 3) ✓


Step 2: Calculate validity time
────────────────────────────────────────────────────────────────────

  Elapsed Time = T_now - T0 = 150ms
  Clock Drift  = TTL × 0.01 = 100ms

  Validity = TTL - Elapsed - Drift
           = 10000ms - 150ms - 100ms
           = 9750ms

  If Validity > 0 AND Acquired >= Quorum:
      LOCK ACQUIRED ✓


Step 3: If acquisition fails, release all
────────────────────────────────────────────────────────────────────

  If Failed (validity <= 0 OR acquired < quorum):

  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐
  │Redis1│  │Redis2│  │Redis3│  │Redis4│  │Redis5│
  │ DEL  │  │ DEL  │  │ DEL  │  │ DEL  │  │ DEL  │
  └──────┘  └──────┘  └──────┘  └──────┘  └──────┘

  (Release from ALL instances, even those that failed)
```

---

## ⚖️ Tradeoffs

### Lock Implementation Comparison

| Feature | Single Redis | Redlock | ZooKeeper | etcd |
|---------|--------------|---------|-----------|------|
| **Consistency** | Weak | Disputed | Strong | Strong |
| **Performance** | ~0.1ms | ~5-10ms | ~10-50ms | ~5-20ms |
| **Failure Handling** | Poor | Better | Excellent | Excellent |
| **Clock Dependency** | Yes | Yes | Session-based | Lease-based |
| **Built-in Fencing** | No | No | Sequence numbers | Revision numbers |
| **Complexity** | Low | Medium | High | Medium |
| **Ops Overhead** | Low | Medium | High | Medium |

### When to Use Each Approach

| Scenario | Recommendation | Reason |
|----------|----------------|--------|
| Non-critical deduplication | Single Redis | Simple, fast, good enough |
| Background job coordination | Single Redis + TTL | Occasional double-execution acceptable |
| Financial transactions | ZooKeeper/etcd | Strong consistency required |
| Kubernetes environment | etcd | Already available, well-integrated |
| Rate limiting | Single Redis | Performance critical, approximation OK |
| Leader election | ZooKeeper/etcd | Built-in primitives, session management |
| Multi-region | Custom with fencing | No single solution works well |

### Safety vs Liveness Tradeoffs

| Priority | Approach | Consequence |
|----------|----------|-------------|
| **Safety First** | Long TTL, strict fencing | May block if lock holder dies |
| **Liveness First** | Short TTL, no fencing | May have brief overlaps |
| **Balanced** | Medium TTL, fencing tokens | Best for most use cases |

---

## 📝 Summary

Distributed locks are deceptively simple in concept but treacherously difficult in practice. The fundamental challenges network partitions, process failures, clock skew conspire to break any guarantees we try to provide.

**Key principles:**
1. **Always use TTL/leases** - Locks must eventually expire to handle client failures
2. **Always use unique identifiers** - To release only your own lock
3. **Always use fencing tokens** - To detect stale lock holders at the resource
4. **Never assume your lock is still held** - Check before critical operations
5. **Plan for failures** - What happens when the lock service is unavailable?

**Implementation hierarchy:**
1. **Single Redis** - For non-critical coordination where occasional duplicates are acceptable
2. **Redlock** - For improved fault tolerance (though guarantees are debated)
3. **ZooKeeper/etcd** - For strong consistency requirements backed by consensus

**Alternatives to consider:**
- Database transactions and row-level locks
- Idempotent operations that don't need locks
- Queue-based processing with acknowledgments
- Optimistic concurrency control

The safest distributed lock is the one you don't need. Before reaching for distributed locking, ask whether your problem can be solved through idempotency, database guarantees, or queue-based coordination.

---

## ❓ Questions to Think About

### 1. The Redlock controversy centers on whether the algorithm provides safety under all conditions. What specific failure scenarios could cause Redlock to grant the same lock to two clients simultaneously?

The Redlock controversy illuminates fundamental challenges in distributed lock design. Several scenarios can violate Redlock's safety guarantees.

**Clock jumps** present the most direct vulnerability. Redlock's safety depends on the assumption that clocks only drift slowly. If a Redis instance experiences a clock jump forward (due to NTP correction, VM migration, or operator error), it might expire a lock before the validity period that the client calculated. Another client could then acquire the lock while the first client still believes it holds it.

**Process pauses** are particularly insidious. Imagine Client A acquires the lock, then experiences a long garbage collection pause. During this pause, the lock expires on all Redis instances. Client B acquires the lock. Client A's GC completes, and it continues executing, believing it still holds the lock. Both clients now think they have exclusive access.

The calculation `validity = TTL - elapsed - drift` assumes elapsed time accounts for all delays. But the delay might happen after the acquisition completes Client A calculates positive validity, then pauses. The validity calculation doesn't protect against future pauses.

**Network partitions during release** can leave locks in inconsistent states. If Client A can reach 3/5 instances to acquire, then a partition makes 2 of those unreachable, Client A might fail to release all locks. If those 2 instances later become reachable to Client B while Client A's locks are still valid on them, quorum arithmetic becomes complicated.

**Split-brain during acquisition** is another edge case. If the network is partitioned such that Client A can reach instances 1,2,3 and Client B can reach instances 3,4,5, both might achieve quorum simultaneously if timing aligns perfectly with lock expiration on the overlapping instance.

The fundamental issue is that Redlock attempts to provide safety using time-based mechanisms, but time in distributed systems cannot be trusted. True safety requires consensus protocols that don't depend on synchronized clocks.

### 2. Fencing tokens protect against stale lock holders, but they require the protected resource to check tokens. What do you do when the resource (like a third-party API) can't be modified to check tokens?

When you can't modify the protected resource, you need alternative strategies to achieve safety.

**Proxy layer insertion** puts a fencing-aware component in front of the unmodifiable resource. All access goes through the proxy, which validates fencing tokens. The proxy maintains the highest-seen-token state and rejects stale requests before they reach the actual resource. This works well for APIs but adds latency and another failure point.

**Idempotency keys** shift the protection to the request level. Include the fencing token in an idempotency key. If the resource supports idempotency (many payment APIs do), duplicate requests with the same idempotency key will be rejected. The fencing token ensures each lock acquisition generates unique idempotency keys.

**Pre-commit verification** checks lock status immediately before the final irreversible action. Acquire lock, do all preparatory work, verify lock still held, then execute the final action. This minimizes the window for races but doesn't eliminate it the lock could expire between verification and execution.

**Lease-based ordering** uses the lock service to sequence operations rather than just mutual exclusion. Before each operation, write an intent record to the lock service with a sequence number. The operation includes this sequence number. A separate reconciliation process detects and resolves operations that arrived out of order.

**Compensation and reconciliation** accepts that duplicates might occur and implements detection and correction after the fact. Monitor for duplicate operations, alert when detected, and have procedures to reverse or reconcile them. This is often the practical approach for truly unmodifiable resources.

**Rate limiting as a safety net** can reduce the blast radius. If the protected operation can only happen once per minute per client, duplicate execution within that window is impossible regardless of lock behavior.

The appropriate strategy depends on the consequences of duplicate execution. For idempotent or low-stakes operations, simple retries with monitoring might suffice. For financial operations, layered defenses combining multiple techniques provide defense in depth.

### 3. ZooKeeper's ephemeral nodes delete automatically when the session dies, but session expiration can take 10-30 seconds. How do you handle this delay in systems requiring faster failover?

Session timeout creates a tension between reliability and responsiveness. Shorter timeouts mean faster failover but more false positives from transient network issues. Longer timeouts mean higher reliability but slower failover.

**Tuning session timeout** is the first lever. ZooKeeper allows session timeouts as low as 2× the tick time (typically 2-4 seconds minimum). Setting aggressive timeouts reduces failover time but increases the risk of session expiration during temporary network blips.

**Application-level health checking** supplements session-based detection. The lock holder periodically writes a heartbeat to a separate node. Watchers monitor this heartbeat; if it stops updating before the session expires, they can begin preparing for takeover even before the ephemeral node disappears.

**Voluntary release before death** helps when the holder knows it's becoming unhealthy. Monitor local health indicators (memory pressure, disk space, network latency) and proactively release the lock when problems are detected, rather than waiting for session timeout.

**Dual-layer leadership** separates the roles of "lock holder" and "active leader." The lock holder position uses standard session-based locks. But the actual leadership duties are delegated to a separate component that the lock holder controls. When preparing for failover, the lock holder can transfer active duties before releasing the lock.

**Read replicas for availability** can serve read requests without holding the lock. If the primary purpose of leadership is to process writes while reads are served separately, the impact of slow failover is limited to write availability.

**Predictive failover** uses historical patterns to anticipate failures. If a node typically fails after showing certain symptoms, begin warming up a standby when those symptoms appear, reducing effective failover time.

**Accept temporary unavailability** is sometimes the right answer. If the operation protected by the lock isn't latency-sensitive, 10-30 seconds of unavailability during failover might be acceptable. The reliability of session-based detection is worth the delay.

The choice depends on your availability requirements and tolerance for split-brain risk. Faster failover often means higher risk of false positives, which could lead to split-brain if not handled carefully.

### 4. Database row-level locks are often suggested as an alternative to distributed locks. When do database locks work well, and when do they fall short?

Database locks work well when the coordination need aligns with database transaction boundaries.

**Good fit: Coordinating access to database records.** If you're protecting updates to a specific row, SELECT FOR UPDATE provides exactly the semantics you need. The lock is held for the transaction duration, automatically released on commit/rollback, and managed by the database's robust ACID machinery.

**Good fit: Distributed job claiming.** Workers can claim jobs by UPDATE jobs SET worker = 'me', started_at = NOW() WHERE id = X AND worker IS NULL. The database ensures exactly one worker claims each job. This is often simpler and more robust than external locking.

**Good fit: Sequence generation.** Database sequences or auto-increment columns provide coordination for ID generation without external locks.

**Poor fit: Operations spanning multiple systems.** If you need to coordinate between a database and an external API, database locks don't help. You can't hold a database transaction open while making an HTTP call timeouts and connection limits make this impractical.

**Poor fit: Long-running operations.** Database transactions should be short. Locks held for minutes or hours block other transactions, cause connection pool exhaustion, and increase the risk of deadlocks. External locks with explicit TTLs handle long operations better.

**Poor fit: High-contention hot spots.** If many processes frequently need the same lock, database row locking creates connection bottlenecks. An external lock service designed for high-frequency locking scales better.

**Poor fit: Cross-database coordination.** Distributed databases or multi-database architectures can't use row locks for cross-database coordination. You need an external coordination mechanism.

**Hybrid approach:** Use database locks for database-scoped coordination and external locks for cross-system coordination. For example, use database locks for claiming work items but external locks for coordinating batch processing that involves external APIs.

### 5. Automatic lock renewal keeps locks from expiring during long operations, but it can also prevent failover when a client becomes unhealthy but not dead. How do you balance these concerns?

Automatic renewal creates a tension: renewing too aggressively masks unhealthy clients; renewing too conservatively causes premature expiration during healthy operations.

**Health-conditional renewal** only renews if the client is healthy. Before each renewal, check local health indicators: can we reach our dependencies? Is memory pressure acceptable? Are we making progress on our operation? If health checks fail, don't renew let the lock expire and allow failover.

**Progress-based renewal** ties renewal to actual progress. For a batch job, only renew if we've processed items since the last renewal. For a long computation, only renew if we've made measurable progress. Stalled operations let their locks expire.

**Bounded total hold time** sets a maximum regardless of renewals. Even with continuous renewal, the lock is released after N minutes. This prevents indefinitely stuck operations from blocking others forever. The operation must complete within the bounded time or release and re-acquire.

**Renewal with decreasing TTL** reduces the TTL each time you renew. First acquisition: 30s TTL. First renewal: 25s TTL. Second renewal: 20s TTL. Eventually, the lock expires unless the operation completes. This provides flexibility for variable-length operations while bounding worst-case hold time.

**External health monitoring** has a separate process monitor lock holders. If a holder becomes unresponsive to health probes but keeps renewing its lock, the monitor can forcibly invalidate the lock through administrative override.

**Two-phase locking** separates "intention" from "execution." Acquire an intention lock with short TTL, do setup work, then upgrade to an execution lock with longer TTL only after confirming everything is ready. Problems during setup cause quick failover; problems during execution have longer tolerance.

**Circuit breaker for renewals** trips if renewals fail repeatedly. After N consecutive renewal failures, stop retrying and assume the lock is lost. This prevents a client with intermittent connectivity from endlessly attempting renewals while blocking others.

The key insight is that automatic renewal should be conditional on the client's ability to actually use the lock productively, not just its ability to send renewal requests.

### 6. In multi-region deployments, should you have a global lock service or regional lock services with coordination? What are the latency and availability tradeoffs?

Multi-region locking presents fundamental tradeoffs between consistency, availability, and latency. There's no perfect solution only choices aligned with your requirements.

**Global lock service** provides true mutual exclusion but at the cost of latency. Every lock operation requires cross-region round trips. For a 3-region deployment with 50ms inter-region latency, lock acquisition takes 100-300ms minimum. This is acceptable for infrequent operations but prohibitive for high-frequency locking.

Availability is also affected: if the leader region becomes unreachable, locking is unavailable until failover completes typically seconds to minutes depending on the consensus protocol.

**Regional lock services with global coordination** allow fast regional operations with eventual cross-region synchronization. Each region has its own lock service for regional resources. Cross-region resources require coordination between regional services.

This approach has lower latency for regional operations but complex semantics for global resources. How do you handle a resource that should be globally unique? Either designate a "home region" for each resource or implement a multi-region consensus protocol.

**Region-scoped resources** avoid the problem by ensuring resources don't span regions. Each region operates independently with its own lock service. Cross-region coordination happens at the application level through eventual consistency or explicit synchronization points.

**Optimistic regional locking with global arbitration** allows fast optimistic operations within a region. Operations execute regionally without global coordination. A global arbitration service periodically checks for conflicts and resolves them. This works well for operations where conflicts are rare and can be resolved after the fact.

**Hierarchical locking** uses regional locks for most operations with global locks for region-spanning operations. Acquire a regional lock for most work; promote to global lock only when touching global state. This minimizes cross-region latency for common operations.

The choice depends on:
- How often operations span regions
- Acceptable latency for lock acquisition
- Tolerance for regional unavailability
- Whether conflicts can be detected and resolved after the fact

Most systems use regional locking with application-level coordination rather than true global locking due to the latency and availability costs.

### 7. The "check-then-act" race condition affects all distributed locks. Between checking if you hold the lock and acting on that assumption, the lock might expire. How do you minimize this window?

The check-then-act problem is fundamental: any verification of lock status describes the past, not the present. Several strategies minimize but cannot eliminate this window.

**Minimize the gap** by performing verification as close to the action as possible. Don't check the lock at the beginning of a function, do lots of work, then act. Check immediately before the atomic operation you're protecting.

**Include the check in the action** where possible. Instead of checking then acting, make the action conditional on the check within a single atomic operation. Database operations can include WHERE lock_holder = 'me' conditions. Some APIs support conditional updates.

**Use fencing tokens** to shift verification to the resource. The resource checks the token during the action, eliminating the client-side check entirely. The token either was valid when the request arrived or it wasn't no gap.

**Refresh before acting** extends the lock immediately before critical operations. If the refresh succeeds, you have a full TTL to complete the operation. If it fails, you know the lock is lost before acting.

**Pessimistic timing** assumes the lock will expire at the earliest possible moment. Calculate your "safe window" as TTL minus clock drift minus maximum network latency minus maximum processing time. Only proceed if you're within the safe window.

**Break operations into smaller pieces** with checks between each piece. Instead of one large operation, perform many small operations, each checking lock status. If the lock is lost mid-way, you've made partial progress rather than violating consistency.

**Transactional resources** can help by rejecting operations from stale lock holders. If the resource supports optimistic concurrency control (version numbers, ETags), combine lock-based coordination with resource-level verification.

**Accept the fundamental limitation** and design for it. Sometimes duplicate operations will occur. Make operations idempotent where possible and implement detection and reconciliation for cases where they're not.

The check-then-act race cannot be fully eliminated without atomic primitives on the protected resource itself. Distributed locks provide coordination, not perfect mutual exclusion.

### 8. Lock contention can become a bottleneck as systems scale. What strategies reduce contention while maintaining coordination guarantees?

High contention indicates that the lock is protecting too broad a resource or that too many processes need coordination simultaneously.

**Finer-grained locking** reduces contention by narrowing lock scope. Instead of locking "all user accounts," lock individual accounts. Instead of locking "the payment system," lock individual payment requests. More locks mean fewer processes competing for each one.

**Sharding or partitioning** extends fine-grained locking systematically. Partition resources by hash, range, or natural boundaries. Each partition has its own lock. Processes only contend with others in the same partition.

**Read-write locks** allow multiple readers but exclusive writers. If most operations are reads, this dramatically reduces contention. Readers don't block each other; only writers need exclusive access.

**Optimistic locking** eliminates locks for read-modify-write cycles. Read the current version, do your modification, write back only if the version hasn't changed. Retry if it has. Under low contention, this succeeds on the first try without any lock acquisition.

**Batching** reduces lock frequency. Instead of acquiring a lock for each item, acquire once and process a batch. This works well for queues and event processing claim 100 items at once instead of 1.

**Local caching** with periodic synchronization reduces coordination frequency. Cache data locally, operate on the cache, periodically synchronize with the authoritative source under lock. This works for eventually consistent use cases.

**Queue-based coordination** replaces locks with ordered message processing. Instead of competing for locks, processes enqueue work and a single consumer processes it. No contention because there's no competition work is serialized through the queue.

**Lease pools** pre-acquire locks and lease them to operations. A pool of N locks is acquired at startup. Operations lease from the pool rather than competing for individual acquisitions. This smooths out bursty demand.

**Probabilistic de-duplication** accepts occasional duplicates in exchange for reduced coordination. Use techniques like HyperLogLog or Bloom filters to probabilistically detect duplicates without locking.

The best strategy depends on access patterns. Analyze your contention: is it many processes hitting the same resource, or many resources creating aggregate lock service load? Different problems need different solutions.

### 9. When a distributed lock service becomes unavailable, what should applications do? Fail open (proceed without locks) or fail closed (stop processing)?

The fail-open vs fail-closed decision depends on the consequences of operating without coordination versus the consequences of stopping.

**Fail closed (stop processing)** when uncoordinated operation causes unrecoverable harm. Financial transactions, inventory management, data integrity operations these should stop rather than risk double-execution or conflicts. The cost of waiting exceeds the cost of errors.

**Fail open (proceed without locks)** when stopping is worse than potential coordination failures. Health monitoring, alerting systems, real-time data processing these provide value even imperfectly. Degraded operation is better than no operation.

**Graceful degradation** operates in a reduced mode when locks are unavailable. Disable features requiring coordination while maintaining core functionality. An e-commerce site might disable inventory holds while continuing to display products.

**Circuit breaker pattern** prevents repeated failed lock attempts from overwhelming the system. After N failures, stop trying locks for a cool-down period. This prevents cascading failures where lock service overload worsens due to retry storms.

**Local fallback** uses local coordination when distributed coordination fails. If the lock service is down, fall back to process-local mutexes. This doesn't provide cross-process coordination but prevents local race conditions.

**Cached lock state** continues operating based on the last known lock state, with bounded duration. If I held the lock before the service went down and I'm within my TTL, continue cautiously. This is risky but sometimes appropriate.

**Queue and retry** buffers operations that need locks. When the lock service recovers, process the queue with proper coordination. This works for asynchronous operations but not for interactive requests.

**Alarm and human escalation** is always appropriate. Lock service unavailability is a significant event warranting human attention, regardless of the automatic response.

The decision should be made deliberately during system design, not discovered during an outage. Document the failure mode for each lock-protected operation and ensure the team understands the tradeoffs.

### 10. Debugging distributed lock issues is notoriously difficult because problems are often transient and involve timing. What observability do you need to diagnose lock-related problems?

Effective distributed lock debugging requires comprehensive observability across multiple dimensions.

**Lock lifecycle events** must be logged with sufficient detail. Every acquire attempt (success and failure), every release (explicit and expiration), every renewal. Include timestamps, client identifiers, lock names, and outcome. Store these in a searchable, time-indexed system.

**Timing information** reveals races and timeouts. Record how long acquisition took, how long the lock was held, time remaining when released. Histograms of these values over time reveal patterns sudden increases in acquisition time might indicate contention.

**Fencing token tracking** shows the progression of lock ownership. For each resource, maintain a timeline of fencing tokens with their holders. This reveals whether tokens are monotonically increasing and whether the same token appeared in multiple clients.

**Client health correlation** connects lock behavior to client state. When a lock expires unexpectedly, what was the client doing? GC logs, CPU profiles, network metrics correlating these with lock events reveals root causes.

**Lock service metrics** show system-level behavior. Connection counts, operation latency, replication lag, election events. A sudden spike in lock service latency affects all clients.

**Distributed tracing** follows requests across lock boundaries. Include lock acquisition in trace spans. When a request fails, the trace shows whether locks were involved and how long they took.

**Testing in staging** with chaos injection reveals failure modes before production. Inject lock service failures, client pauses, network delays. Observe how the system responds and what observability captures.

**Lock holder identification** enables manual investigation. Every lock should include enough metadata to identify who holds it: client ID, hostname, process ID, stack trace of acquisition. When a lock is unexpectedly held, you can identify and investigate the holder.

**Alerting on anomalies** catches problems early. Alert on: locks held longer than expected, high acquisition failure rates, lock service latency increases, fencing token regressions (a token lower than previously seen).

**Post-mortem analysis tools** help after incidents. The ability to reconstruct lock state at any historical moment enables root cause analysis. Store enough data to answer: "Who held this lock at 3:47 AM yesterday?"

Investing in observability before you need it pays dividends when debugging the inevitable timing-related issues that distributed locks create.
