---
title: "Load Balancing Strategies - Distributing Traffic Effectively"
description: "Advanced load balancing algorithms, global routing, health checks, and minimizing latency."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["load-balancing", "traffic-routing", "high-availability"]
date: "2024-02-27"
author: "DevSwiftTools"
readtime: "55"
---

# Module 27: Load Balancing — Distributing Traffic Effectively

---

## 🔥 The Problem

It's Monday morning, 9:03 AM. Our e-commerce platform has three identical servers behind a simple round-robin load balancer. Traffic is light—everything looks fine. Then the morning rush hits.

By 9:15 AM, we notice something strange. Server 1 is at 95% CPU. Server 2 is at 92%. But Server 3 is at 12%. Round-robin is distributing requests evenly, so what's happening?

Looking deeper, we find the issue: Server 3's disk is failing. Every database query takes 15 seconds instead of 15 milliseconds. The load balancer keeps sending traffic to it because the server is "up." But requests pile up, time out, and users see errors. Meanwhile, Servers 1 and 2 are overwhelmed handling all the successful requests.

**The load balancer doesn't know that Server 3 is effectively dead.** It's just counting requests, not measuring reality.

### Beyond Simple Distribution

Basic load balancing seems easy: divide requests among servers. But real-world challenges include:

| Challenge | What Goes Wrong |
|-----------|-----------------|
| **Unequal capacity** | New server with 64GB RAM gets same traffic as old one with 16GB |
| **Slow backends** | One server becomes slow, queues grow, timeouts cascade |
| **Stateful workloads** | User session on Server 1, but subsequent request goes to Server 2 |
| **Hot spots** | Celebrity user's data causes one server to be overwhelmed |
| **Geographic spread** | User in Tokyo routed to server in Virginia—200ms latency |
| **Deployment changes** | New version deployed to 1/3 of servers, traffic splits oddly |

**The math that fails:**

```
Simple round-robin with 3 servers:

Request 1 → Server A (responds in 10ms)
Request 2 → Server B (responds in 10ms)
Request 3 → Server C (slow disk: 10,000ms)
Request 4 → Server A (10ms)
Request 5 → Server B (10ms)
Request 6 → Server C (queued behind Request 3...)

Average latency: (10+10+10000+10+10+waiting...)/6 = disaster

User experience: 33% of requests fail or timeout
```

### Real Load Balancing Failures

**Knight Capital (2012)**: A software deployment reached only 7 of 8 servers. The load balancer kept routing traffic to the server running old code. This caused $440 million in losses in 45 minutes—the company went bankrupt.

**Amazon Prime Day 2018**: A cascading failure started when one database server became slow. The load balancer kept routing traffic to it, causing timeouts. The retry storms amplified the problem, eventually taking down the entire shopping cart service.

**GitHub 2018**: A network partition caused the load balancer to mark the primary database as unhealthy while it was actually fine. Traffic was routed away, causing data inconsistency issues that took weeks to fully resolve.

---

## 💡 Inspiration

### Origins: Telephone Exchanges

Load balancing originated in **telephone networks of the 1950s**. When you made a long-distance call, it could be routed through multiple exchanges. The network needed to distribute calls to avoid overloading any single exchange.

Early solutions were simple: **round-robin** (next call goes to next exchange) and **random selection**. These worked when all exchanges were identical and equally capable.

### The Web Era

The World Wide Web in the 1990s brought new challenges. Web servers weren't identical—they ran different applications, had different amounts of RAM, and experienced different loads based on which users hit which pages.

**Cisco's LocalDirector (1996)** was one of the first commercial load balancers. It introduced:
- Health checks (is the server responding?)
- Weighted distribution (bigger servers get more traffic)
- Connection tracking (keep session on same server)

### The Cloud Revolution

Cloud computing changed load balancing fundamentally:
- **Ephemeral servers**: Instances come and go constantly
- **Heterogeneous capacity**: Mix of instance types
- **Global distribution**: Servers across continents
- **Service mesh**: Hundreds of microservices calling each other

Modern load balancers (Envoy, Nginx, HAProxy) implement sophisticated algorithms:
- **Least connections**: Route to server with fewest active requests
- **Weighted least connections**: Factor in server capacity
- **P2C (Power of Two Choices)**: Probabilistically pick the better of two random choices
- **Adaptive algorithms**: Adjust based on measured latency and error rates

### The Two-Level Problem

Today's systems often have two load balancing layers:

| Layer | Scope | Examples |
|-------|-------|----------|
| **Global (DNS/Anycast)** | Route to nearest data center | Cloudflare, Route53, Google Cloud LB |
| **Local (L4/L7)** | Route to servers within data center | Envoy, Nginx, HAProxy, F5 |

Global load balancing solves latency (route to nearest server). Local load balancing solves capacity (distribute within a cluster).

---

## 🛠️ The Solution

We need a load balancing system that:
- **Distributes load fairly** based on actual capacity
- **Detects unhealthy backends** quickly and stops routing to them
- **Respects affinity** when needed (sessions, caches)
- **Minimizes latency** by considering response times
- **Adapts** to changing conditions

### Solution Overview

| Algorithm | Best For | Key Property |
|-----------|----------|--------------|
| **Round Robin** | Homogeneous servers | Simple, equal distribution |
| **Weighted Round Robin** | Heterogeneous capacity | Respects server differences |
| **Least Connections** | Variable request duration | Routes to least busy server |
| **Least Response Time** | Latency-sensitive apps | Routes to fastest server |
| **Consistent Hashing** | Session affinity, caching | Same key → same server |
| **Power of Two Choices** | Large server pools | Near-optimal with O(1) selection |
| **Adaptive** | Unknown workloads | Learns from actual performance |

---

## 🔍 Detailed Explanation

### Part 1: Core Abstractions

First, let's define the building blocks for our load balancer:

```go
package loadbalancer

import (
    "context"
    "errors"
    "sync"
    "sync/atomic"
    "time"
)

// Common errors
var (
    ErrNoBackends      = errors.New("no backends available")
    ErrAllBackendsDown = errors.New("all backends are unhealthy")
)

// Backend represents a server instance that can handle requests.
// In practice, this could be a pod, container, VM, or physical server.
type Backend struct {
    // Identity
    ID      string            // Unique identifier
    Address string            // Network address (host:port)
    Weight  int               // Relative capacity (higher = more traffic)
    Tags    map[string]string // Metadata for routing decisions

    // Health status
    healthy     bool
    healthMu    sync.RWMutex
    lastChecked time.Time

    // Statistics (atomic for concurrent access)
    activeConns   int64         // Currently in-flight requests
    totalConns    int64         // Total requests ever sent
    totalErrors   int64         // Total errors
    totalLatency  int64         // Sum of all latencies (nanoseconds)
    lastUsed      int64         // Unix timestamp of last use
}

// NewBackend creates a new backend with the given address.
func NewBackend(id, address string, weight int) *Backend {
    if weight <= 0 {
        weight = 1
    }
    return &Backend{
        ID:      id,
        Address: address,
        Weight:  weight,
        Tags:    make(map[string]string),
        healthy: true, // Assume healthy until proven otherwise
    }
}

// IsHealthy returns whether the backend is considered healthy.
func (b *Backend) IsHealthy() bool {
    b.healthMu.RLock()
    defer b.healthMu.RUnlock()
    return b.healthy
}

// SetHealthy updates the backend's health status.
func (b *Backend) SetHealthy(healthy bool) {
    b.healthMu.Lock()
    b.healthy = healthy
    b.lastChecked = time.Now()
    b.healthMu.Unlock()
}

// ActiveConnections returns the number of in-flight requests.
func (b *Backend) ActiveConnections() int64 {
    return atomic.LoadInt64(&b.activeConns)
}

// AverageLatency returns the average latency per request.
func (b *Backend) AverageLatency() time.Duration {
    total := atomic.LoadInt64(&b.totalConns)
    if total == 0 {
        return 0
    }
    avgNanos := atomic.LoadInt64(&b.totalLatency) / total
    return time.Duration(avgNanos)
}

// ErrorRate returns the error rate (0.0-1.0).
func (b *Backend) ErrorRate() float64 {
    total := atomic.LoadInt64(&b.totalConns)
    if total == 0 {
        return 0
    }
    errors := atomic.LoadInt64(&b.totalErrors)
    return float64(errors) / float64(total)
}

// RecordStart is called when a request begins.
func (b *Backend) RecordStart() {
    atomic.AddInt64(&b.activeConns, 1)
    atomic.AddInt64(&b.totalConns, 1)
    atomic.StoreInt64(&b.lastUsed, time.Now().UnixNano())
}

// RecordEnd is called when a request completes.
func (b *Backend) RecordEnd(latency time.Duration, err error) {
    atomic.AddInt64(&b.activeConns, -1)
    atomic.AddInt64(&b.totalLatency, int64(latency))
    if err != nil {
        atomic.AddInt64(&b.totalErrors, 1)
    }
}

// LoadBalancer defines the interface for load balancing algorithms.
type LoadBalancer interface {
    // Select chooses a backend for the next request.
    // The context can carry routing hints (e.g., session ID for affinity).
    Select(ctx context.Context) (*Backend, error)

    // Release signals that a request to a backend has completed.
    // This allows the balancer to update its internal state.
    Release(backend *Backend, latency time.Duration, err error)

    // AddBackend adds a new backend to the pool.
    AddBackend(backend *Backend)

    // RemoveBackend removes a backend from the pool.
    RemoveBackend(id string)

    // Backends returns all registered backends.
    Backends() []*Backend

    // HealthyBackends returns only healthy backends.
    HealthyBackends() []*Backend
}

// BaseBalancer provides common functionality for load balancers.
type BaseBalancer struct {
    backends []*Backend
    mu       sync.RWMutex
}

// AddBackend adds or updates a backend.
func (b *BaseBalancer) AddBackend(backend *Backend) {
    b.mu.Lock()
    defer b.mu.Unlock()

    // Update if exists
    for i, existing := range b.backends {
        if existing.ID == backend.ID {
            b.backends[i] = backend
            return
        }
    }

    // Add new
    b.backends = append(b.backends, backend)
}

// RemoveBackend removes a backend by ID.
func (b *BaseBalancer) RemoveBackend(id string) {
    b.mu.Lock()
    defer b.mu.Unlock()

    for i, backend := range b.backends {
        if backend.ID == id {
            b.backends = append(b.backends[:i], b.backends[i+1:]...)
            return
        }
    }
}

// Backends returns all backends.
func (b *BaseBalancer) Backends() []*Backend {
    b.mu.RLock()
    defer b.mu.RUnlock()

    result := make([]*Backend, len(b.backends))
    copy(result, b.backends)
    return result
}

// HealthyBackends returns only healthy backends.
func (b *BaseBalancer) HealthyBackends() []*Backend {
    b.mu.RLock()
    defer b.mu.RUnlock()

    var healthy []*Backend
    for _, backend := range b.backends {
        if backend.IsHealthy() {
            healthy = append(healthy, backend)
        }
    }
    return healthy
}

// Release updates backend stats (default implementation).
func (b *BaseBalancer) Release(backend *Backend, latency time.Duration, err error) {
    backend.RecordEnd(latency, err)
}
```

### Part 2: Round Robin — Simple and Equal

Round robin distributes requests evenly across all backends. It's simple but assumes all backends have equal capacity.

```go
package loadbalancer

import (
    "context"
    "sync/atomic"
)

// RoundRobinBalancer distributes requests evenly using round-robin.
//
// How it works:
// - Maintains a counter that increments with each request
// - Selects backend at position (counter % numBackends)
// - All healthy backends get approximately equal traffic
//
// Best for:
// - Homogeneous backend servers
// - Stateless requests
// - Roughly equal request costs
//
// Limitations:
// - Doesn't account for server capacity differences
// - Doesn't consider current load
// - Slow backends still get full traffic share
type RoundRobinBalancer struct {
    BaseBalancer
    counter uint64
}

// NewRoundRobin creates a round-robin load balancer.
func NewRoundRobin() *RoundRobinBalancer {
    return &RoundRobinBalancer{}
}

// Select returns the next backend in round-robin order.
func (rr *RoundRobinBalancer) Select(ctx context.Context) (*Backend, error) {
    healthy := rr.HealthyBackends()
    if len(healthy) == 0 {
        return nil, ErrNoBackends
    }

    // Atomic increment ensures correct counting even under concurrency.
    // We use modulo to wrap around the backend list.
    count := atomic.AddUint64(&rr.counter, 1)
    idx := int(count % uint64(len(healthy)))

    backend := healthy[idx]
    backend.RecordStart()

    return backend, nil
}

// -------------------------------------------------------------------
// Weighted Round Robin
// -------------------------------------------------------------------

// WeightedRoundRobinBalancer distributes requests proportional to weights.
//
// How it works (using Smooth Weighted Round-Robin):
// - Each backend has a "current weight" that starts at its configured weight
// - On each selection, pick the backend with highest current weight
// - Add all weights to the selected backend's current weight
// - Subtract total weight from selected backend's current weight
//
// This produces a smooth distribution like:
// Weights: A=5, B=3, C=2 (total=10)
// Sequence: A, A, B, A, C, A, B, A, C, B (then repeats)
// Not: A, A, A, A, A, B, B, B, C, C (which would be clumpy)
//
// Best for:
// - Servers with different capacities
// - Canary deployments (new version gets weight=1, old gets weight=9)
type WeightedRoundRobinBalancer struct {
    BaseBalancer

    mu             sync.Mutex
    currentWeights map[string]int
}

// NewWeightedRoundRobin creates a weighted round-robin balancer.
func NewWeightedRoundRobin() *WeightedRoundRobinBalancer {
    return &WeightedRoundRobinBalancer{
        currentWeights: make(map[string]int),
    }
}

// Select returns the next backend based on weights.
func (wrr *WeightedRoundRobinBalancer) Select(ctx context.Context) (*Backend, error) {
    wrr.mu.Lock()
    defer wrr.mu.Unlock()

    healthy := wrr.HealthyBackends()
    if len(healthy) == 0 {
        return nil, ErrNoBackends
    }

    // Initialize weights for new backends
    for _, b := range healthy {
        if _, exists := wrr.currentWeights[b.ID]; !exists {
            wrr.currentWeights[b.ID] = 0
        }
    }

    // Calculate total weight
    totalWeight := 0
    for _, b := range healthy {
        totalWeight += b.Weight
    }

    // Find backend with highest current weight
    var selected *Backend
    maxWeight := -1

    for _, b := range healthy {
        // Add original weight to current weight
        wrr.currentWeights[b.ID] += b.Weight

        if wrr.currentWeights[b.ID] > maxWeight {
            maxWeight = wrr.currentWeights[b.ID]
            selected = b
        }
    }

    if selected == nil {
        return nil, ErrNoBackends
    }

    // Subtract total weight from selected (smooth distribution)
    wrr.currentWeights[selected.ID] -= totalWeight

    selected.RecordStart()
    return selected, nil
}

// AddBackend adds a backend and initializes its weight.
func (wrr *WeightedRoundRobinBalancer) AddBackend(backend *Backend) {
    wrr.BaseBalancer.AddBackend(backend)

    wrr.mu.Lock()
    wrr.currentWeights[backend.ID] = 0
    wrr.mu.Unlock()
}

// RemoveBackend removes a backend and cleans up its weight.
func (wrr *WeightedRoundRobinBalancer) RemoveBackend(id string) {
    wrr.BaseBalancer.RemoveBackend(id)

    wrr.mu.Lock()
    delete(wrr.currentWeights, id)
    wrr.mu.Unlock()
}
```

### Part 3: Least Connections — Route to Least Busy

Least connections routes to the server with the fewest active requests. This naturally balances load even when request durations vary.

```go
package loadbalancer

import (
    "context"
)

// LeastConnectionsBalancer routes to the backend with fewest active connections.
//
// How it works:
// - Tracks active connections per backend (incremented on Select, decremented on Release)
// - Selects the backend with the lowest count
//
// Why it works:
// - If Server A is slow, requests pile up → more active connections
// - New requests naturally route to faster servers
// - Self-balancing without explicit latency measurement
//
// Best for:
// - Variable request durations (some requests take 10ms, some take 10s)
// - Long-lived connections (WebSockets, gRPC streams)
// - When server speed varies under load
type LeastConnectionsBalancer struct {
    BaseBalancer
}

// NewLeastConnections creates a least-connections balancer.
func NewLeastConnections() *LeastConnectionsBalancer {
    return &LeastConnectionsBalancer{}
}

// Select returns the backend with the fewest active connections.
func (lc *LeastConnectionsBalancer) Select(ctx context.Context) (*Backend, error) {
    healthy := lc.HealthyBackends()
    if len(healthy) == 0 {
        return nil, ErrNoBackends
    }

    // Find backend with minimum connections
    var selected *Backend
    minConns := int64(1<<62 - 1) // Large number

    for _, b := range healthy {
        conns := b.ActiveConnections()
        if conns < minConns {
            minConns = conns
            selected = b
        }
    }

    if selected == nil {
        return nil, ErrNoBackends
    }

    selected.RecordStart()
    return selected, nil
}

// -------------------------------------------------------------------
// Weighted Least Connections
// -------------------------------------------------------------------

// WeightedLeastConnectionsBalancer considers both connections and weight.
//
// Selection criteria: connections / weight (lower is better)
//
// Example:
// - Backend A: 10 connections, weight 5 → score = 10/5 = 2.0
// - Backend B: 8 connections, weight 2 → score = 8/2 = 4.0
// - Select A (lower score)
//
// This ensures a backend with 2x weight gets ~2x traffic even when
// comparing connection counts.
type WeightedLeastConnectionsBalancer struct {
    BaseBalancer
}

// NewWeightedLeastConnections creates a weighted least-connections balancer.
func NewWeightedLeastConnections() *WeightedLeastConnectionsBalancer {
    return &WeightedLeastConnectionsBalancer{}
}

// Select returns the backend with the lowest connections/weight ratio.
func (wlc *WeightedLeastConnectionsBalancer) Select(ctx context.Context) (*Backend, error) {
    healthy := wlc.HealthyBackends()
    if len(healthy) == 0 {
        return nil, ErrNoBackends
    }

    var selected *Backend
    minScore := float64(1e18)

    for _, b := range healthy {
        conns := b.ActiveConnections()
        weight := float64(b.Weight)
        if weight <= 0 {
            weight = 1
        }

        // Score = connections / weight (lower is better)
        score := float64(conns) / weight

        // Tie-breaker: prefer backend with higher weight
        if score < minScore || (score == minScore && selected != nil && b.Weight > selected.Weight) {
            minScore = score
            selected = b
        }
    }

    if selected == nil {
        return nil, ErrNoBackends
    }

    selected.RecordStart()
    return selected, nil
}
```

### Part 4: Least Response Time — Route to Fastest

Least response time routes to the server that responds fastest, directly optimizing for latency.

```go
package loadbalancer

import (
    "context"
    "sync"
    "time"
)

// LeastResponseTimeBalancer routes to the backend with lowest average latency.
//
// How it works:
// - Tracks average response time per backend (exponential moving average)
// - Selects backend with lowest average latency
//
// Why exponential moving average:
// - Recent measurements matter more than old ones
// - Adapts to changing server performance
// - Formula: new_avg = old_avg * 0.8 + new_sample * 0.2
//
// Best for:
// - Latency-sensitive applications
// - When backend performance varies significantly
// - Heterogeneous backends (different hardware, different loads)
type LeastResponseTimeBalancer struct {
    BaseBalancer

    // Track latency with exponential moving average
    latencies map[string]time.Duration
    mu        sync.RWMutex
}

// NewLeastResponseTime creates a least-response-time balancer.
func NewLeastResponseTime() *LeastResponseTimeBalancer {
    return &LeastResponseTimeBalancer{
        latencies: make(map[string]time.Duration),
    }
}

// Select returns the backend with lowest average latency.
func (lrt *LeastResponseTimeBalancer) Select(ctx context.Context) (*Backend, error) {
    healthy := lrt.HealthyBackends()
    if len(healthy) == 0 {
        return nil, ErrNoBackends
    }

    lrt.mu.RLock()
    defer lrt.mu.RUnlock()

    var selected *Backend
    minLatency := time.Duration(1<<62 - 1)

    for _, b := range healthy {
        latency, exists := lrt.latencies[b.ID]

        // New backends get priority (assume they might be fast)
        if !exists || latency == 0 {
            selected = b
            break
        }

        if latency < minLatency {
            minLatency = latency
            selected = b
        }
    }

    if selected == nil {
        // Fall back to first healthy
        selected = healthy[0]
    }

    selected.RecordStart()
    return selected, nil
}

// Release updates the backend's average latency.
func (lrt *LeastResponseTimeBalancer) Release(backend *Backend, latency time.Duration, err error) {
    backend.RecordEnd(latency, err)

    // Don't count errors in latency (might be 0 or misleading)
    if err != nil {
        return
    }

    lrt.mu.Lock()
    defer lrt.mu.Unlock()

    current, exists := lrt.latencies[backend.ID]
    if !exists || current == 0 {
        lrt.latencies[backend.ID] = latency
    } else {
        // Exponential moving average: 80% old, 20% new
        // This smooths out spikes while adapting to trends
        lrt.latencies[backend.ID] = time.Duration(
            float64(current)*0.8 + float64(latency)*0.2,
        )
    }
}

// -------------------------------------------------------------------
// Peak EWMA (Exponentially Weighted Moving Average)
// -------------------------------------------------------------------

// PeakEWMABalancer uses peak-sensitive EWMA for latency tracking.
//
// Unlike simple EWMA, this is more sensitive to latency spikes.
// It's used by Twitter's Finagle library.
//
// The idea: we care more about worst-case latency than average.
// A server that's usually fast but occasionally very slow is worse
// than one that's consistently moderately fast.
type PeakEWMABalancer struct {
    BaseBalancer

    // Per-backend EWMA state
    ewmaState map[string]*ewmaState
    mu        sync.RWMutex
}

type ewmaState struct {
    ewma       float64   // Current EWMA value
    lastUpdate time.Time // When last updated
}

// NewPeakEWMA creates a Peak EWMA balancer.
func NewPeakEWMA() *PeakEWMABalancer {
    return &PeakEWMABalancer{
        ewmaState: make(map[string]*ewmaState),
    }
}

// Select returns the backend with lowest Peak EWMA score.
func (pe *PeakEWMABalancer) Select(ctx context.Context) (*Backend, error) {
    healthy := pe.HealthyBackends()
    if len(healthy) == 0 {
        return nil, ErrNoBackends
    }

    pe.mu.RLock()
    defer pe.mu.RUnlock()

    var selected *Backend
    minScore := float64(1e18)

    for _, b := range healthy {
        state, exists := pe.ewmaState[b.ID]

        if !exists {
            // New backend—give it a chance
            selected = b
            break
        }

        // Decay EWMA based on time since last update
        // This means if a backend hasn't been used recently,
        // its score decays toward 0 (giving it another chance)
        elapsed := time.Since(state.lastUpdate).Seconds()
        decay := math.Exp(-elapsed / 60) // Decay with 60-second half-life
        score := state.ewma * decay

        // Factor in active connections (peak EWMA considers both)
        activeConns := float64(b.ActiveConnections())
        score = score * (activeConns + 1)

        if score < minScore {
            minScore = score
            selected = b
        }
    }

    if selected == nil {
        selected = healthy[0]
    }

    selected.RecordStart()
    return selected, nil
}

// Release updates the EWMA state.
func (pe *PeakEWMABalancer) Release(backend *Backend, latency time.Duration, err error) {
    backend.RecordEnd(latency, err)

    pe.mu.Lock()
    defer pe.mu.Unlock()

    state, exists := pe.ewmaState[backend.ID]
    if !exists {
        state = &ewmaState{}
        pe.ewmaState[backend.ID] = state
    }

    // Peak-sensitive update: take max of current and new
    latencyMs := float64(latency.Milliseconds())
    if state.ewma == 0 {
        state.ewma = latencyMs
    } else {
        // Update with peak sensitivity
        // If new latency is higher, weight it more heavily
        if latencyMs > state.ewma {
            state.ewma = state.ewma*0.5 + latencyMs*0.5 // 50/50 for peaks
        } else {
            state.ewma = state.ewma*0.9 + latencyMs*0.1 // 90/10 normally
        }
    }
    state.lastUpdate = time.Now()
}
```

### Part 5: Consistent Hashing — Session Affinity

Consistent hashing ensures the same key always maps to the same backend, crucial for caching and session stickiness.

```go
package loadbalancer

import (
    "context"
    "hash/crc32"
    "sort"
    "sync"
)

// ConsistentHashBalancer uses consistent hashing for backend selection.
//
// How it works:
// - Each backend is placed at multiple points on a hash ring
// - A request key is hashed to a point on the ring
// - The request goes to the next backend clockwise on the ring
//
// Why consistent hashing:
// - Adding/removing backends only moves ~1/N of keys (N = backends)
// - Same key always goes to same backend (unless that backend is gone)
// - Great for caching: maximizes cache hit rate across changes
//
// Virtual nodes (replicas):
// - Each physical backend gets multiple positions on the ring
// - Improves distribution uniformity
// - Typical: 100-150 virtual nodes per physical backend
type ConsistentHashBalancer struct {
    BaseBalancer

    // Hash ring: sorted list of hash values
    ring []uint32
    // Map from hash value to backend
    ringMap map[uint32]*Backend
    // Number of virtual nodes per backend
    replicas int

    mu sync.RWMutex
}

// NewConsistentHash creates a consistent hash balancer.
// replicas is the number of virtual nodes per backend (100-150 recommended).
func NewConsistentHash(replicas int) *ConsistentHashBalancer {
    if replicas <= 0 {
        replicas = 150
    }
    return &ConsistentHashBalancer{
        ringMap:  make(map[uint32]*Backend),
        replicas: replicas,
    }
}

// hash computes the hash of a key.
func (ch *ConsistentHashBalancer) hash(key string) uint32 {
    return crc32.ChecksumIEEE([]byte(key))
}

// rebuildRing rebuilds the hash ring from current backends.
func (ch *ConsistentHashBalancer) rebuildRing() {
    ch.mu.Lock()
    defer ch.mu.Unlock()

    ch.ring = nil
    ch.ringMap = make(map[uint32]*Backend)

    backends := ch.Backends()

    for _, backend := range backends {
        // Add virtual nodes
        for i := 0; i < ch.replicas; i++ {
            key := fmt.Sprintf("%s-%d", backend.ID, i)
            hash := ch.hash(key)
            ch.ring = append(ch.ring, hash)
            ch.ringMap[hash] = backend
        }
    }

    // Sort the ring
    sort.Slice(ch.ring, func(i, j int) bool {
        return ch.ring[i] < ch.ring[j]
    })
}

// AddBackend adds a backend and rebuilds the ring.
func (ch *ConsistentHashBalancer) AddBackend(backend *Backend) {
    ch.BaseBalancer.AddBackend(backend)
    ch.rebuildRing()
}

// RemoveBackend removes a backend and rebuilds the ring.
func (ch *ConsistentHashBalancer) RemoveBackend(id string) {
    ch.BaseBalancer.RemoveBackend(id)
    ch.rebuildRing()
}

// SelectWithKey selects a backend based on a key.
// The same key will always select the same backend (if healthy).
func (ch *ConsistentHashBalancer) SelectWithKey(ctx context.Context, key string) (*Backend, error) {
    ch.mu.RLock()
    defer ch.mu.RUnlock()

    if len(ch.ring) == 0 {
        return nil, ErrNoBackends
    }

    hash := ch.hash(key)

    // Binary search for first hash >= target
    idx := sort.Search(len(ch.ring), func(i int) bool {
        return ch.ring[i] >= hash
    })

    // Wrap around if necessary
    if idx >= len(ch.ring) {
        idx = 0
    }

    // Find a healthy backend starting from this position
    startIdx := idx
    for {
        backend := ch.ringMap[ch.ring[idx]]

        if backend.IsHealthy() {
            backend.RecordStart()
            return backend, nil
        }

        // Move to next position on ring
        idx = (idx + 1) % len(ch.ring)

        // Check if we've gone full circle
        if idx == startIdx {
            return nil, ErrAllBackendsDown
        }
    }
}

// Select selects a backend with a random key (for non-affinity use).
func (ch *ConsistentHashBalancer) Select(ctx context.Context) (*Backend, error) {
    // Use timestamp as random key
    key := fmt.Sprintf("%d", time.Now().UnixNano())
    return ch.SelectWithKey(ctx, key)
}

// KeyContext is a context key for passing the hash key.
type keyContextKey struct{}

// WithKey returns a context with the given hash key.
func WithKey(ctx context.Context, key string) context.Context {
    return context.WithValue(ctx, keyContextKey{}, key)
}

// GetKey extracts the hash key from context.
func GetKey(ctx context.Context) (string, bool) {
    key, ok := ctx.Value(keyContextKey{}).(string)
    return key, ok
}
```

### Part 6: Power of Two Choices — Near-Optimal Efficiency

Power of Two Choices (P2C) achieves near-optimal load distribution with O(1) selection time. It's used by Envoy, Linkerd, and other modern load balancers.

```go
package loadbalancer

import (
    "context"
    "math/rand"
    "sync"
    "time"
)

// P2CBalancer implements the "Power of Two Choices" algorithm.
//
// How it works:
// - Pick two random backends
// - Compare their load (active connections)
// - Select the one with lower load
//
// Why it works (mathematically):
// - Pure random: expected max load = O(log N / log log N)
// - P2C: expected max load = O(log log N)
//
// This is an exponential improvement! With 1000 backends:
// - Random: ~10 requests difference between most/least loaded
// - P2C: ~3 requests difference
//
// The "power" is that just one more comparison (2 instead of 1)
// makes a huge difference in load distribution.
//
// Best for:
// - Large backend pools (where examining all is expensive)
// - High-throughput systems (O(1) selection time)
// - When you can't afford to track global state
type P2CBalancer struct {
    BaseBalancer

    rng *rand.Rand
    mu  sync.Mutex
}

// NewP2C creates a Power of Two Choices balancer.
func NewP2C() *P2CBalancer {
    return &P2CBalancer{
        rng: rand.New(rand.NewSource(time.Now().UnixNano())),
    }
}

// Select picks two random backends and returns the less loaded one.
func (p *P2CBalancer) Select(ctx context.Context) (*Backend, error) {
    healthy := p.HealthyBackends()

    switch len(healthy) {
    case 0:
        return nil, ErrNoBackends
    case 1:
        // Only one choice
        backend := healthy[0]
        backend.RecordStart()
        return backend, nil
    }

    // Pick two random backends
    p.mu.Lock()
    idx1 := p.rng.Intn(len(healthy))
    idx2 := p.rng.Intn(len(healthy))
    p.mu.Unlock()

    // Ensure they're different
    if idx2 == idx1 {
        idx2 = (idx1 + 1) % len(healthy)
    }

    b1 := healthy[idx1]
    b2 := healthy[idx2]

    // Compare load (active connections)
    load1 := b1.ActiveConnections()
    load2 := b2.ActiveConnections()

    var selected *Backend
    if load1 <= load2 {
        selected = b1
    } else {
        selected = b2
    }

    selected.RecordStart()
    return selected, nil
}

// -------------------------------------------------------------------
// Weighted P2C (used by Envoy)
// -------------------------------------------------------------------

// WeightedP2CBalancer extends P2C with weighted selection.
//
// Instead of comparing raw connections, it compares:
// score = (active_connections + 1) / weight
//
// This ensures higher-weight backends get proportionally more traffic
// while still benefiting from P2C's load distribution properties.
type WeightedP2CBalancer struct {
    BaseBalancer

    rng *rand.Rand
    mu  sync.Mutex
}

// NewWeightedP2C creates a weighted P2C balancer.
func NewWeightedP2C() *WeightedP2CBalancer {
    return &WeightedP2CBalancer{
        rng: rand.New(rand.NewSource(time.Now().UnixNano())),
    }
}

// Select picks two random backends and returns the one with better score.
func (wp *WeightedP2CBalancer) Select(ctx context.Context) (*Backend, error) {
    healthy := wp.HealthyBackends()

    switch len(healthy) {
    case 0:
        return nil, ErrNoBackends
    case 1:
        backend := healthy[0]
        backend.RecordStart()
        return backend, nil
    }

    wp.mu.Lock()
    idx1 := wp.rng.Intn(len(healthy))
    idx2 := wp.rng.Intn(len(healthy))
    wp.mu.Unlock()

    if idx2 == idx1 {
        idx2 = (idx1 + 1) % len(healthy)
    }

    b1 := healthy[idx1]
    b2 := healthy[idx2]

    // Calculate weighted scores (lower is better)
    // +1 prevents division issues and ensures idle servers get picked
    score1 := float64(b1.ActiveConnections()+1) / float64(b1.Weight)
    score2 := float64(b2.ActiveConnections()+1) / float64(b2.Weight)

    var selected *Backend
    if score1 <= score2 {
        selected = b1
    } else {
        selected = b2
    }

    selected.RecordStart()
    return selected, nil
}
```

### Part 7: Health Checking — Detecting Failed Backends

Health checking is critical: we must detect unhealthy backends before users experience failures.

```go
package loadbalancer

import (
    "context"
    "fmt"
    "net"
    "net/http"
    "sync"
    "time"
)

// HealthChecker periodically checks backend health.
type HealthChecker struct {
    balancer LoadBalancer
    check    HealthCheckFunc

    interval time.Duration // How often to check
    timeout  time.Duration // Timeout for each check

    // Threshold for marking unhealthy/healthy
    unhealthyThreshold int // Consecutive failures to mark unhealthy
    healthyThreshold   int // Consecutive successes to mark healthy

    // Track consecutive results per backend
    failCounts    map[string]int
    successCounts map[string]int
    mu            sync.Mutex

    stopCh chan struct{}
    wg     sync.WaitGroup
}

// HealthCheckFunc defines a health check function.
// Returns nil if healthy, error if unhealthy.
type HealthCheckFunc func(ctx context.Context, backend *Backend) error

// HealthCheckerConfig configures the health checker.
type HealthCheckerConfig struct {
    Interval           time.Duration
    Timeout            time.Duration
    UnhealthyThreshold int // Default: 3
    HealthyThreshold   int // Default: 2
}

// DefaultHealthCheckerConfig returns sensible defaults.
func DefaultHealthCheckerConfig() HealthCheckerConfig {
    return HealthCheckerConfig{
        Interval:           10 * time.Second,
        Timeout:            5 * time.Second,
        UnhealthyThreshold: 3, // 3 failures → unhealthy
        HealthyThreshold:   2, // 2 successes → healthy again
    }
}

// NewHealthChecker creates a health checker.
func NewHealthChecker(
    balancer LoadBalancer,
    check HealthCheckFunc,
    cfg HealthCheckerConfig,
) *HealthChecker {
    if cfg.UnhealthyThreshold <= 0 {
        cfg.UnhealthyThreshold = 3
    }
    if cfg.HealthyThreshold <= 0 {
        cfg.HealthyThreshold = 2
    }

    return &HealthChecker{
        balancer:           balancer,
        check:              check,
        interval:           cfg.Interval,
        timeout:            cfg.Timeout,
        unhealthyThreshold: cfg.UnhealthyThreshold,
        healthyThreshold:   cfg.HealthyThreshold,
        failCounts:         make(map[string]int),
        successCounts:      make(map[string]int),
        stopCh:             make(chan struct{}),
    }
}

// Start begins periodic health checking.
func (hc *HealthChecker) Start() {
    hc.wg.Add(1)
    go func() {
        defer hc.wg.Done()
        hc.run()
    }()
}

// Stop stops health checking.
func (hc *HealthChecker) Stop() {
    close(hc.stopCh)
    hc.wg.Wait()
}

func (hc *HealthChecker) run() {
    // Initial check
    hc.checkAll()

    ticker := time.NewTicker(hc.interval)
    defer ticker.Stop()

    for {
        select {
        case <-ticker.C:
            hc.checkAll()
        case <-hc.stopCh:
            return
        }
    }
}

func (hc *HealthChecker) checkAll() {
    backends := hc.balancer.Backends()

    var wg sync.WaitGroup
    for _, b := range backends {
        wg.Add(1)
        go func(backend *Backend) {
            defer wg.Done()
            hc.checkOne(backend)
        }(b)
    }
    wg.Wait()
}

func (hc *HealthChecker) checkOne(backend *Backend) {
    ctx, cancel := context.WithTimeout(context.Background(), hc.timeout)
    defer cancel()

    err := hc.check(ctx, backend)

    hc.mu.Lock()
    defer hc.mu.Unlock()

    if err != nil {
        // Failed
        hc.failCounts[backend.ID]++
        hc.successCounts[backend.ID] = 0

        if hc.failCounts[backend.ID] >= hc.unhealthyThreshold {
            if backend.IsHealthy() {
                backend.SetHealthy(false)
                // Log state change
            }
        }
    } else {
        // Succeeded
        hc.successCounts[backend.ID]++
        hc.failCounts[backend.ID] = 0

        if hc.successCounts[backend.ID] >= hc.healthyThreshold {
            if !backend.IsHealthy() {
                backend.SetHealthy(true)
                // Log state change
            }
        }
    }
}

// -------------------------------------------------------------------
// Common Health Check Functions
// -------------------------------------------------------------------

// HTTPHealthCheck checks an HTTP endpoint.
func HTTPHealthCheck(path string) HealthCheckFunc {
    return func(ctx context.Context, backend *Backend) error {
        url := fmt.Sprintf("http://%s%s", backend.Address, path)

        req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
        if err != nil {
            return err
        }

        client := &http.Client{
            Timeout: 5 * time.Second,
            // Don't follow redirects for health checks
            CheckRedirect: func(req *http.Request, via []*http.Request) error {
                return http.ErrUseLastResponse
            },
        }

        resp, err := client.Do(req)
        if err != nil {
            return err
        }
        defer resp.Body.Close()

        if resp.StatusCode < 200 || resp.StatusCode >= 300 {
            return fmt.Errorf("unhealthy: status %d", resp.StatusCode)
        }

        return nil
    }
}

// TCPHealthCheck checks TCP connectivity.
func TCPHealthCheck() HealthCheckFunc {
    return func(ctx context.Context, backend *Backend) error {
        var d net.Dialer
        conn, err := d.DialContext(ctx, "tcp", backend.Address)
        if err != nil {
            return err
        }
        conn.Close()
        return nil
    }
}

// GRPCHealthCheck checks gRPC health (using grpc-health-probe protocol).
func GRPCHealthCheck() HealthCheckFunc {
    return func(ctx context.Context, backend *Backend) error {
        // In production, use grpc.health.v1.Health service
        // This is a simplified TCP check
        return TCPHealthCheck()(ctx, backend)
    }
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     LOAD BALANCING ARCHITECTURE                          │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                         INTERNET                                   │ │
│  │                            │                                       │ │
│  │                            ▼                                       │ │
│  │               ┌────────────────────────┐                          │ │
│  │               │    DNS / GLOBAL LB     │                          │ │
│  │               │  (Route to nearest DC) │                          │ │
│  │               └───────────┬────────────┘                          │ │
│  │                           │                                        │ │
│  │           ┌───────────────┼───────────────┐                       │ │
│  │           ▼               ▼               ▼                        │ │
│  │      US-EAST        US-WEST          EU-WEST                       │ │
│  │                                                                    │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  WITHIN DATA CENTER (US-EAST):                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                                                                    │ │
│  │  ┌─────────────────────────────────────────────────────────────┐  │ │
│  │  │                     L7 LOAD BALANCER                        │  │ │
│  │  │                   (Envoy / Nginx / HAProxy)                 │  │ │
│  │  │                                                             │  │ │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │  │ │
│  │  │  │   Health    │  │  Algorithm  │  │    Connection       │ │  │ │
│  │  │  │   Checker   │  │   Engine    │  │    Tracking         │ │  │ │
│  │  │  │             │  │             │  │                     │ │  │ │
│  │  │  │ • HTTP      │  │ • RoundRobin│  │ • Active conns      │ │  │ │
│  │  │  │ • TCP       │  │ • LeastConn │  │ • Latency           │ │  │ │
│  │  │  │ • gRPC      │  │ • P2C       │  │ • Error rate        │ │  │ │
│  │  │  └─────────────┘  └─────────────┘  └─────────────────────┘ │  │ │
│  │  │                                                             │  │ │
│  │  └─────────────────────────┬───────────────────────────────────┘  │ │
│  │                            │                                      │ │
│  │              ┌─────────────┼─────────────┐                       │ │
│  │              ▼             ▼             ▼                        │ │
│  │  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐           │ │
│  │  │   Backend 1   │ │   Backend 2   │ │   Backend 3   │           │ │
│  │  │               │ │               │ │               │           │ │
│  │  │ Weight: 10    │ │ Weight: 10    │ │ Weight: 5     │           │ │
│  │  │ Conns: 45     │ │ Conns: 42     │ │ Conns: 23     │           │ │
│  │  │ Latency: 12ms │ │ Latency: 15ms │ │ Latency: 18ms │           │ │
│  │  │ Status: ✓     │ │ Status: ✓     │ │ Status: ✓     │           │ │
│  │  └───────────────┘ └───────────────┘ └───────────────┘           │ │
│  │                                                                    │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘


ALGORITHM COMPARISON
====================

Request distribution over time (10 requests to 3 backends):

Round Robin:
  Backend 1: ███ (requests 1, 4, 7, 10)
  Backend 2: ███ (requests 2, 5, 8)
  Backend 3: ███ (requests 3, 6, 9)

Weighted Round Robin (weights: A=5, B=3, C=2):
  Backend A: █████ (requests 1, 2, 4, 6, 8)
  Backend B: ███   (requests 3, 7, 9)
  Backend C: ██    (requests 5, 10)

Least Connections (when Backend 2 is slow):
  Backend 1: █████████ (gets more because 2 is busy)
  Backend 2: █ (slow, queues build up, gets fewer new requests)
  Backend 3: █████ (gets more because 2 is busy)


CONSISTENT HASHING VISUALIZATION
================================

Hash Ring (simplified):
         0
        /  \
     A-0    A-1      A = Backend A virtual nodes
      |      |       B = Backend B virtual nodes
    B-1      B-0     C = Backend C virtual nodes
      |      |
     C-0    C-1
        \  /
        180

Key "user123" hashes to position 45 → routes to A-0 → Backend A
Key "user456" hashes to position 120 → routes to B-0 → Backend B

If Backend A fails:
- Keys that went to A now go to next node (B or C)
- Keys for B and C unchanged (minimal disruption)
```

---

## ⚖️ Tradeoffs

| Algorithm | Time Complexity | Pros | Cons | Best For |
|-----------|-----------------|------|------|----------|
| Round Robin | O(1) | Simple, predictable | Ignores capacity | Homogeneous servers |
| Weighted RR | O(N) | Respects capacity | Static weights | Different server sizes |
| Least Conn | O(N) | Adapts to load | Overhead tracking | Variable request duration |
| Least RT | O(N) | Optimizes latency | Needs measurements | Latency-sensitive |
| Consistent Hash | O(log N) | Session affinity | Complex setup | Caching, sessions |
| P2C | O(1) | Near-optimal, fast | Probabilistic | Large pools |

| Health Check Type | Pros | Cons |
|-------------------|------|------|
| TCP | Fast, simple | Only checks connectivity |
| HTTP | Tests application | Slower, requires endpoint |
| gRPC Health | Standard protocol | Requires implementation |
| Active | Proactive detection | Extra load |
| Passive | No extra load | Slower detection |

---

## 📝 Summary

Load balancing distributes traffic across servers to maximize throughput, minimize latency, and ensure availability. The right algorithm depends on your specific requirements.

**Core principles:**
1. **Know your backends**: Homogeneous → Round Robin; Heterogeneous → Weighted
2. **Consider request patterns**: Variable duration → Least Connections
3. **Optimize for latency**: Use Least Response Time or P2C
4. **Handle affinity**: Consistent hashing for sessions/caches
5. **Check health**: Unhealthy backends should never receive traffic

**Implementation checklist:**
- [ ] Choose algorithm based on workload characteristics
- [ ] Implement health checking with appropriate thresholds
- [ ] Add connection tracking for load-aware algorithms
- [ ] Configure weights based on actual capacity
- [ ] Monitor distribution and adjust as needed
- [ ] Plan for backend failures and additions

---

## ❓ Questions to Think About

### 1. How do you determine the right weights for weighted load balancing?

Weights should reflect actual capacity differences. Approaches:

**CPU/Memory based:**
- Backend with 4 cores gets weight 4
- Backend with 8GB RAM gets weight 8
- Simple but ignores other factors

**Benchmark based:**
- Run load tests on each backend
- Measure requests/second at acceptable latency
- Set weight proportional to measured capacity

**Dynamic adjustment:**
- Start with equal weights
- Measure actual performance
- Increase weight for backends handling more traffic without degradation

**Example:**
```
Server A: 4 cores, 16GB RAM → baseline test: 500 req/s → weight 5
Server B: 8 cores, 32GB RAM → baseline test: 1100 req/s → weight 11
Server C: 2 cores, 8GB RAM → baseline test: 250 req/s → weight 2.5 (round to 3)
```

### 2. How do you handle sticky sessions without hurting load distribution?

Sticky sessions (session affinity) conflict with even distribution. Solutions:

**Cookie-based routing:**
- First request: load balance normally, set cookie with backend ID
- Subsequent requests: route to backend in cookie
- Fallback: if backend unhealthy, re-balance and set new cookie

**Consistent hashing on session ID:**
- Hash session ID to select backend
- Same session always goes to same backend
- Automatic redistribution when backends change

**Session replication:**
- Store sessions in shared store (Redis)
- Any backend can handle any session
- No affinity needed, perfect distribution

**Trade-off considerations:**
```
                   Session Stickiness
                  Low ◄──────────────► High
                   │                    │
Perfect balance ───┼────────────────────┤ Session locality
No session state   │                    │ Maximum cache hit rate
                   │                    │
                   │                    │
                   ▼                    ▼
          Best for stateless    Best for stateful
```

### 3. When should you use P2C vs. Least Connections?

**Use P2C when:**
- Large number of backends (>10)
- Very high throughput (selection speed matters)
- Backends are relatively homogeneous
- You can tolerate probabilistic distribution

**Use Least Connections when:**
- Small number of backends
- Request durations vary significantly
- You need deterministic distribution
- Backends have different capacities (weighted)

**Hybrid approach:**
- Use P2C for initial selection
- Compare connection counts (like P2C does)
- But also factor in latency (like Least Response Time)

### 4. How do you load balance WebSocket connections?

WebSockets are long-lived, so initial placement matters more:

**Initial routing:**
- Use weighted least connections
- Consider expected connection duration
- Factor in server's WebSocket capacity

**Rebalancing:**
- Can't easily move existing connections
- Graceful drain: stop new connections to overloaded servers
- Connection limits: reject new connections beyond threshold

**Sticky routing:**
- Often needed for reconnection scenarios
- Store connection → server mapping
- Route reconnects to same server if possible

### 5. How do you test load balancing algorithms?

**Unit tests:**
- Verify distribution matches expected pattern
- Test edge cases (single backend, all unhealthy)
- Verify weight calculations

**Load tests:**
- Generate realistic traffic patterns
- Measure actual distribution
- Check for hotspots

**Chaos tests:**
- Kill backends during test
- Verify traffic moves to healthy backends
- Measure failover time

**Monitoring in production:**
- Track connections per backend
- Measure distribution skew
- Alert on imbalance

### 6. How do you handle load balancing across multiple data centers?

**DNS-based (GeoDNS):**
- Route users to nearest data center
- Simple but coarse-grained
- TTL limits responsiveness to failures

**Anycast:**
- Same IP announced from multiple locations
- Network routes to nearest
- Very fast failover

**Global load balancer:**
- Dedicated global LB (Cloudflare, AWS Global Accelerator)
- Health-aware routing
- Can consider latency, not just geography

**Hybrid:**
```
User → DNS (GeoDNS) → Nearest Data Center
                      ↓
                 Local L7 LB → Backend Servers
```

### 7. How do you prevent thundering herd on backend recovery?

When a backend recovers, it might get overwhelmed:

**Gradual reintroduction:**
- Start with low weight
- Gradually increase over time
- Monitor health during ramp-up

**Connection limits:**
- Cap new connections to recently-recovered backends
- Increase limit as it proves stable

**Circuit breaker integration:**
- Half-open state limits traffic to recovering backend
- Full open only after confirmed healthy

### 8. How do you load balance stateful protocols like database connections?

**Connection pooling:**
- Maintain pool of connections per backend
- Load balancer distributes pool connections
- Affinity within transaction

**Read/Write splitting:**
- Writes → Primary
- Reads → Replicas (load balanced)
- Consistent routing for read-your-writes

**Shard-aware routing:**
- Hash on shard key
- Route to appropriate shard
- Consistent hashing for shard changes

### 9. What's the relationship between load balancing and rate limiting?

They're complementary:

**Load balancing**: Distribute allowed requests
**Rate limiting**: Decide which requests are allowed

**Order matters:**
1. Rate limit first (reject excess)
2. Then load balance (distribute allowed)

**Integration:**
- Load balancer can enforce rate limits
- Or separate rate limiter in front
- Per-backend limits possible (capacity-based)

### 10. How do you debug load balancing issues?

**Common symptoms and causes:**

| Symptom | Possible Cause |
|---------|----------------|
| Uneven distribution | Weighted algorithm misconfigured |
| Some servers overloaded | Health check too permissive |
| Session errors | Affinity broken |
| High latency | Routing to slow backends |
| Intermittent failures | Flapping health status |

**Debugging tools:**
- Request tracing (which backend handled it?)
- Metrics per backend (connections, latency, errors)
- Health check logs
- Load balancer decision logs

**Metrics to track:**
```
Per backend:
- Active connections
- Requests/second
- Error rate
- P50/P95/P99 latency
- Health status changes

Aggregate:
- Distribution skew (max - min)
- Unhealthy backend count
- Failover events
```

---

**Next Module: [Module 28 - Service Mesh](/output/blogs/distributed-systems-course/28-service-mesh.md)**

**Previous Module: [Module 26 - Rate Limiting](/output/blogs/distributed-systems-course/26-rate-limiting.md)**
