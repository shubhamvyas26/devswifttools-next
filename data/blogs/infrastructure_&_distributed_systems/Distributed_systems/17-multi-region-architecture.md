---
title: "Multi-Region Architecture in Distributed Systems"
description: "Designing geo-distributed systems with replication, latency optimization, failover strategies, global consistency trade-offs, and disaster recovery patterns."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["multi-region", "geo-replication", "global-systems", "failover", "high-availability", "disaster-recovery"]
date: "2024-02-17"
author: "DevSwiftTools"
readtime: "55"
---

# Module 17: Multi-Region Architecture

---

## 🔥 The Problem

Your startup has grown globally. Users in Singapore report 400ms page loads while users in Virginia see 50ms. Your database in Virginia handles 50,000 writes per second, but a single AWS outage would take down your entire business. GDPR requires European user data to stay in Europe, but your infrastructure is entirely US-based.

**The latency reality:**

| User Location | Distance to Virginia | Speed of Light (Fiber) | Actual RTT | With Processing |
|---------------|---------------------|------------------------|------------|-----------------|
| Virginia | 0 km | 0ms | 1ms | 50ms |
| London | 5,900 km | 30ms | 85ms | 180ms |
| Singapore | 15,500 km | 78ms | 250ms | 400ms |
| Sydney | 15,800 km | 79ms | 280ms | 450ms |
| São Paulo | 7,600 km | 38ms | 140ms | 280ms |

**Availability math for single region:**
- AWS region availability: 99.99% (52 minutes downtime/year)
- But regional failures happen: US-East-1 had 5 major outages (2017-2023)
- During outage: 100% of traffic affected, zero redundancy

**Cost of downtime:**
- Average enterprise: $5,600 per minute
- E-commerce during peak: $100,000+ per minute
- Financial services: $6+ million per hour
- Reputation damage: Immeasurable

---

## 💡 Inspiration

The evolution of geo-distributed architecture follows business growth:

| Stage | Architecture | Availability | Global Latency | Complexity |
|-------|--------------|--------------|----------------|------------|
| **Startup** | Single region | 99.9% | 50-500ms | Low |
| **Growth** | Single region + CDN | 99.9% | 50-100ms (static) | Low |
| **Scale** | Active-Passive DR | 99.95% | 50-500ms | Medium |
| **Global** | Active-Active (2 regions) | 99.99% | 50-150ms | High |
| **Hyperscale** | Active-Active (3+ regions) | 99.999% | 50-80ms | Very High |

**Key insight from Google's Spanner paper**: The physics of latency cannot be overcome—we can only move computation closer to users. True global consistency requires either accepting latency (synchronous replication) or complexity (conflict resolution).

**Evolution of Netflix's architecture:**
- 2008: Single datacenter, 2 hours to recover from failure
- 2012: Moved to AWS, single region
- 2015: Active-active across 3 regions
- 2023: Serves 230M subscribers from 200+ edge locations

---

## 🛠️ The Solution

Multi-region architecture distributes applications across geographic regions to improve latency, availability, and compliance. The key decisions are: how many regions, active vs. passive, and how to handle data consistency.

**Multi-region pattern summary:**

| Pattern | Regions Active | Write Handling | Consistency | RTO | Complexity | Cost |
|---------|---------------|----------------|-------------|-----|------------|------|
| **Active-Passive** | 1 | Single primary | Strong | 5-30 min | Low | 1.5x |
| **Active-Active (2)** | 2 | Both write locally | Eventual | <1 min | High | 2x |
| **Active-Active (3+)** | 3+ | All write locally | Eventual | ~0 | Very High | 3x+ |
| **Follow-the-Sun** | 1 at a time | Rotates | Strong | Scheduled | Medium | 1.5x |

**Data replication options:**

| Strategy | Latency Impact | Consistency | Failure Tolerance | Use Case |
|----------|---------------|-------------|-------------------|----------|
| **Synchronous** | +100-300ms per write | Strong | Any minority | Financial transactions |
| **Semi-synchronous** | +50-100ms per write | Bounded | Some replicas | Critical writes |
| **Asynchronous** | None | Eventual | Reads may be stale | Most workloads |

---

## 🔍 Detailed Explanation

### Global Traffic Routing

The first challenge: routing users to the optimal region. We use a combination of GeoDNS, anycast, and application-level routing.

```go
package routing

import (
    "context"
    "encoding/json"
    "fmt"
    "math"
    "net"
    "net/http"
    "sort"
    "sync"
    "sync/atomic"
    "time"
)

// Region represents a deployment region with health and capacity info
type Region struct {
    ID          string
    Name        string
    Endpoint    string
    IP          string
    Countries   []string  // Countries this region serves
    Priority    int       // Lower = higher priority (for failover order)
    Weight      int       // Traffic weight (for weighted routing)

    // Health state (updated by health checker)
    Healthy     atomic.Bool
    Latency     atomic.Int64 // milliseconds
    ErrorRate   atomic.Int64 // per 10000 (basis points)
    Capacity    atomic.Int64 // percentage available (0-100)

    // Metadata
    Provider    string    // AWS, GCP, Azure
    Zone        string    // us-east-1, europe-west1
}

func (r *Region) IsHealthy() bool {
    return r.Healthy.Load() &&
           r.ErrorRate.Load() < 500 && // <5% error rate
           r.Capacity.Load() > 10      // >10% capacity
}

func (r *Region) GetLatency() time.Duration {
    return time.Duration(r.Latency.Load()) * time.Millisecond
}

// GlobalRouter routes requests to optimal regions
type GlobalRouter struct {
    regions       []*Region
    geoIPDB       GeoIPDatabase
    healthChecker *HealthChecker
    metrics       *RouterMetrics

    mu            sync.RWMutex
    countryMap    map[string]*Region // country code -> preferred region
}

type GeoIPDatabase interface {
    LookupCountry(ip string) (string, error)
    LookupLatLong(ip string) (float64, float64, error)
}

type RouterMetrics struct {
    RouteDecisions  map[string]int64 // region -> count
    FailoverEvents  int64
    mu              sync.RWMutex
}

func NewGlobalRouter(regions []*Region, geoDB GeoIPDatabase) *GlobalRouter {
    gr := &GlobalRouter{
        regions:    regions,
        geoIPDB:    geoDB,
        countryMap: make(map[string]*Region),
        metrics:    &RouterMetrics{RouteDecisions: make(map[string]int64)},
    }

    // Build country -> region mapping
    for _, region := range regions {
        for _, country := range region.Countries {
            gr.countryMap[country] = region
        }
    }

    // Start health checker
    gr.healthChecker = NewHealthChecker(regions, gr.onHealthChange)
    go gr.healthChecker.Start()

    return gr
}

// Route determines the best region for a request
func (gr *GlobalRouter) Route(ctx context.Context, r *http.Request) (*Region, error) {
    // 1. Check for explicit region override (testing, debugging)
    if override := r.Header.Get("X-Region-Override"); override != "" {
        if region := gr.getRegionByID(override); region != nil && region.IsHealthy() {
            return region, nil
        }
    }

    // 2. Check for session affinity (sticky sessions)
    if cookie, err := r.Cookie("preferred_region"); err == nil {
        if region := gr.getRegionByID(cookie.Value); region != nil && region.IsHealthy() {
            return region, nil
        }
    }

    // 3. Get client IP and determine location
    clientIP := gr.getClientIP(r)
    country, err := gr.geoIPDB.LookupCountry(clientIP)
    if err != nil {
        country = "US" // Default
    }

    // 4. Route based on strategy
    region := gr.routeByStrategy(ctx, country, clientIP, r)

    if region == nil {
        return nil, fmt.Errorf("no healthy regions available")
    }

    // Record metrics
    gr.metrics.mu.Lock()
    gr.metrics.RouteDecisions[region.ID]++
    gr.metrics.mu.Unlock()

    return region, nil
}

func (gr *GlobalRouter) routeByStrategy(ctx context.Context, country, clientIP string, r *http.Request) *Region {
    gr.mu.RLock()
    defer gr.mu.RUnlock()

    // Strategy 1: Geolocation - check country mapping
    if region, ok := gr.countryMap[country]; ok && region.IsHealthy() {
        return region
    }

    // Strategy 2: Latency-based - find lowest latency healthy region
    var bestRegion *Region
    var bestLatency time.Duration = time.Hour

    for _, region := range gr.regions {
        if !region.IsHealthy() {
            continue
        }

        latency := region.GetLatency()
        if latency < bestLatency {
            bestLatency = latency
            bestRegion = region
        }
    }

    if bestRegion != nil {
        return bestRegion
    }

    // Strategy 3: Failover - return first healthy by priority
    sorted := make([]*Region, len(gr.regions))
    copy(sorted, gr.regions)
    sort.Slice(sorted, func(i, j int) bool {
        return sorted[i].Priority < sorted[j].Priority
    })

    for _, region := range sorted {
        if region.IsHealthy() {
            return region
        }
    }

    return nil
}

func (gr *GlobalRouter) getRegionByID(id string) *Region {
    for _, r := range gr.regions {
        if r.ID == id {
            return r
        }
    }
    return nil
}

func (gr *GlobalRouter) getClientIP(r *http.Request) string {
    // Check CDN/proxy headers
    if ip := r.Header.Get("CF-Connecting-IP"); ip != "" {
        return ip
    }
    if ip := r.Header.Get("X-Real-IP"); ip != "" {
        return ip
    }
    if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
        // Take first IP
        if idx := strings.Index(xff, ","); idx != -1 {
            return strings.TrimSpace(xff[:idx])
        }
        return strings.TrimSpace(xff)
    }

    // Fall back to remote address
    ip, _, _ := net.SplitHostPort(r.RemoteAddr)
    return ip
}

func (gr *GlobalRouter) onHealthChange(region *Region, healthy bool) {
    if !healthy {
        atomic.AddInt64(&gr.metrics.FailoverEvents, 1)
    }
}

// HealthChecker monitors region health
type HealthChecker struct {
    regions    []*Region
    onChange   func(*Region, bool)
    client     *http.Client
    interval   time.Duration

    stopCh     chan struct{}
}

func NewHealthChecker(regions []*Region, onChange func(*Region, bool)) *HealthChecker {
    return &HealthChecker{
        regions:  regions,
        onChange: onChange,
        client: &http.Client{
            Timeout: 5 * time.Second,
            Transport: &http.Transport{
                MaxIdleConnsPerHost: 10,
            },
        },
        interval: 10 * time.Second,
        stopCh:   make(chan struct{}),
    }
}

func (hc *HealthChecker) Start() {
    ticker := time.NewTicker(hc.interval)
    defer ticker.Stop()

    // Initial check
    hc.checkAll()

    for {
        select {
        case <-ticker.C:
            hc.checkAll()
        case <-hc.stopCh:
            return
        }
    }
}

func (hc *HealthChecker) Stop() {
    close(hc.stopCh)
}

func (hc *HealthChecker) checkAll() {
    var wg sync.WaitGroup

    for _, region := range hc.regions {
        wg.Add(1)
        go func(r *Region) {
            defer wg.Done()
            hc.checkRegion(r)
        }(region)
    }

    wg.Wait()
}

func (hc *HealthChecker) checkRegion(region *Region) {
    ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
    defer cancel()

    url := region.Endpoint + "/health"
    req, _ := http.NewRequestWithContext(ctx, "GET", url, nil)

    start := time.Now()
    resp, err := hc.client.Do(req)
    latency := time.Since(start)

    wasHealthy := region.Healthy.Load()

    if err != nil {
        region.Healthy.Store(false)
        region.ErrorRate.Store(10000) // 100% error
    } else {
        defer resp.Body.Close()

        region.Latency.Store(latency.Milliseconds())

        if resp.StatusCode == http.StatusOK {
            region.Healthy.Store(true)

            // Parse health response for detailed info
            var health struct {
                ErrorRate float64 `json:"error_rate"`
                Capacity  float64 `json:"capacity_pct"`
            }
            if json.NewDecoder(resp.Body).Decode(&health) == nil {
                region.ErrorRate.Store(int64(health.ErrorRate * 100))
                region.Capacity.Store(int64(health.Capacity))
            }
        } else {
            region.Healthy.Store(false)
        }
    }

    // Notify on state change
    isHealthy := region.Healthy.Load()
    if wasHealthy != isHealthy && hc.onChange != nil {
        hc.onChange(region, isHealthy)
    }
}

// RegionProxy proxies requests to the selected region
type RegionProxy struct {
    router  *GlobalRouter
    client  *http.Client
}

func NewRegionProxy(router *GlobalRouter) *RegionProxy {
    return &RegionProxy{
        router: router,
        client: &http.Client{
            Timeout: 30 * time.Second,
            Transport: &http.Transport{
                MaxIdleConnsPerHost: 100,
                IdleConnTimeout:     90 * time.Second,
            },
        },
    }
}

func (rp *RegionProxy) ServeHTTP(w http.ResponseWriter, r *http.Request) {
    ctx := r.Context()

    // Select region
    region, err := rp.router.Route(ctx, r)
    if err != nil {
        http.Error(w, "Service unavailable", http.StatusServiceUnavailable)
        return
    }

    // Create proxied request
    targetURL := region.Endpoint + r.URL.Path
    if r.URL.RawQuery != "" {
        targetURL += "?" + r.URL.RawQuery
    }

    proxyReq, err := http.NewRequestWithContext(ctx, r.Method, targetURL, r.Body)
    if err != nil {
        http.Error(w, "Bad request", http.StatusBadRequest)
        return
    }

    // Copy headers
    for key, values := range r.Header {
        for _, value := range values {
            proxyReq.Header.Add(key, value)
        }
    }

    // Add routing metadata
    proxyReq.Header.Set("X-Forwarded-For", rp.router.getClientIP(r))
    proxyReq.Header.Set("X-Routed-To-Region", region.ID)

    // Execute request
    start := time.Now()
    resp, err := rp.client.Do(proxyReq)
    latency := time.Since(start)

    if err != nil {
        // Retry with different region
        http.Error(w, "Upstream error", http.StatusBadGateway)
        return
    }
    defer resp.Body.Close()

    // Copy response headers
    for key, values := range resp.Header {
        for _, value := range values {
            w.Header().Add(key, value)
        }
    }

    // Add metadata headers
    w.Header().Set("X-Served-By-Region", region.ID)
    w.Header().Set("X-Region-Latency", latency.String())

    // Set session affinity cookie
    http.SetCookie(w, &http.Cookie{
        Name:     "preferred_region",
        Value:    region.ID,
        Path:     "/",
        MaxAge:   3600, // 1 hour
        HttpOnly: true,
        Secure:   true,
        SameSite: http.SameSiteLaxMode,
    })

    // Copy response body
    w.WriteHeader(resp.StatusCode)
    io.Copy(w, resp.Body)
}
```

### Data Replication and Consistency

The hardest part of multi-region: keeping data consistent across geographic boundaries.

```go
package replication

import (
    "context"
    "encoding/json"
    "fmt"
    "sync"
    "time"
)

// ReplicationMode defines how data is replicated
type ReplicationMode int

const (
    // Synchronous waits for all replicas before returning
    Synchronous ReplicationMode = iota
    // SemiSynchronous waits for at least one replica
    SemiSynchronous
    // Asynchronous returns immediately, replicates in background
    Asynchronous
)

// RegionalDatabase manages data with cross-region replication
type RegionalDatabase struct {
    regionID      string
    isPrimary     bool
    mode          ReplicationMode

    local         LocalStore
    replicas      map[string]*ReplicaConnection
    replicationQ  chan ReplicationEvent

    versionClock  *HybridLogicalClock
    conflictRes   ConflictResolver

    mu            sync.RWMutex
}

type LocalStore interface {
    Get(ctx context.Context, key string) (*Record, error)
    Put(ctx context.Context, record *Record) error
    Delete(ctx context.Context, key string, version int64) error
    GetVersion(ctx context.Context, key string) (int64, error)
}

type Record struct {
    Key       string
    Value     []byte
    Version   int64
    Timestamp time.Time
    Region    string
    Deleted   bool
}

type ReplicationEvent struct {
    Type      string // "put", "delete"
    Record    *Record
    SourceID  string
    Timestamp time.Time
}

type ReplicaConnection struct {
    RegionID  string
    Endpoint  string
    Client    *http.Client
    Healthy   bool
    Lag       time.Duration // Replication lag
}

type ConflictResolver interface {
    Resolve(local, remote *Record) *Record
}

func NewRegionalDatabase(regionID string, isPrimary bool, mode ReplicationMode) *RegionalDatabase {
    db := &RegionalDatabase{
        regionID:     regionID,
        isPrimary:    isPrimary,
        mode:         mode,
        replicas:     make(map[string]*ReplicaConnection),
        replicationQ: make(chan ReplicationEvent, 10000),
        versionClock: NewHybridLogicalClock(regionID),
        conflictRes:  &LastWriteWinsResolver{},
    }

    // Start background replication for async mode
    if mode == Asynchronous {
        go db.replicationWorker()
    }

    return db
}

// Write stores data and replicates to other regions
func (db *RegionalDatabase) Write(ctx context.Context, key string, value []byte) (*WriteResult, error) {
    db.mu.Lock()
    defer db.mu.Unlock()

    // Generate version using hybrid logical clock
    version := db.versionClock.Now()

    record := &Record{
        Key:       key,
        Value:     value,
        Version:   version,
        Timestamp: time.Now(),
        Region:    db.regionID,
    }

    // Write locally
    if err := db.local.Put(ctx, record); err != nil {
        return nil, fmt.Errorf("local write failed: %w", err)
    }

    // Replicate based on mode
    var replicationErr error
    switch db.mode {
    case Synchronous:
        replicationErr = db.replicateSync(ctx, record)
    case SemiSynchronous:
        replicationErr = db.replicateSemiSync(ctx, record)
    case Asynchronous:
        db.replicationQ <- ReplicationEvent{
            Type:     "put",
            Record:   record,
            SourceID: db.regionID,
        }
    }

    return &WriteResult{
        Version:    version,
        Region:     db.regionID,
        Replicated: replicationErr == nil,
    }, replicationErr
}

type WriteResult struct {
    Version    int64
    Region     string
    Replicated bool
}

// replicateSync waits for ALL replicas to acknowledge
func (db *RegionalDatabase) replicateSync(ctx context.Context, record *Record) error {
    var wg sync.WaitGroup
    errors := make(chan error, len(db.replicas))

    for _, replica := range db.replicas {
        if !replica.Healthy {
            continue
        }

        wg.Add(1)
        go func(r *ReplicaConnection) {
            defer wg.Done()
            if err := db.sendToReplica(ctx, r, record); err != nil {
                errors <- fmt.Errorf("replica %s: %w", r.RegionID, err)
            }
        }(replica)
    }

    wg.Wait()
    close(errors)

    // Collect all errors
    var errs []error
    for err := range errors {
        errs = append(errs, err)
    }

    if len(errs) > 0 {
        return fmt.Errorf("replication failed: %v", errs)
    }

    return nil
}

// replicateSemiSync waits for at least one replica to acknowledge
func (db *RegionalDatabase) replicateSemiSync(ctx context.Context, record *Record) error {
    ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
    defer cancel()

    success := make(chan string, len(db.replicas))

    for _, replica := range db.replicas {
        if !replica.Healthy {
            continue
        }

        go func(r *ReplicaConnection) {
            if err := db.sendToReplica(ctx, r, record); err == nil {
                success <- r.RegionID
            }
        }(replica)
    }

    select {
    case region := <-success:
        // At least one replica acknowledged
        _ = region // Log which replica
        return nil
    case <-ctx.Done():
        return fmt.Errorf("semi-sync timeout: no replica acknowledged")
    }
}

// replicationWorker processes async replication queue
func (db *RegionalDatabase) replicationWorker() {
    batch := make([]ReplicationEvent, 0, 100)
    ticker := time.NewTicker(100 * time.Millisecond)
    defer ticker.Stop()

    for {
        select {
        case event := <-db.replicationQ:
            batch = append(batch, event)
            if len(batch) >= 100 {
                db.flushReplicationBatch(batch)
                batch = batch[:0]
            }

        case <-ticker.C:
            if len(batch) > 0 {
                db.flushReplicationBatch(batch)
                batch = batch[:0]
            }
        }
    }
}

func (db *RegionalDatabase) flushReplicationBatch(batch []ReplicationEvent) {
    for _, replica := range db.replicas {
        if !replica.Healthy {
            continue
        }

        go func(r *ReplicaConnection) {
            ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
            defer cancel()

            for _, event := range batch {
                if err := db.sendToReplica(ctx, r, event.Record); err != nil {
                    // Log error, will be retried or caught by WAL replay
                }
            }
        }(replica)
    }
}

func (db *RegionalDatabase) sendToReplica(ctx context.Context, replica *ReplicaConnection, record *Record) error {
    body, _ := json.Marshal(record)

    req, err := http.NewRequestWithContext(ctx, "POST",
        replica.Endpoint+"/replicate", bytes.NewReader(body))
    if err != nil {
        return err
    }

    req.Header.Set("Content-Type", "application/json")
    req.Header.Set("X-Source-Region", db.regionID)

    resp, err := replica.Client.Do(req)
    if err != nil {
        return err
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusOK {
        return fmt.Errorf("replication failed: %d", resp.StatusCode)
    }

    return nil
}

// Read with consistency options
func (db *RegionalDatabase) Read(ctx context.Context, key string, opts ReadOptions) (*Record, error) {
    // Check if we need strong consistency
    if opts.MinVersion > 0 {
        return db.readWithMinVersion(ctx, key, opts.MinVersion)
    }

    if opts.ReadFromPrimary && !db.isPrimary {
        return db.readFromPrimary(ctx, key)
    }

    // Local read (eventual consistency)
    return db.local.Get(ctx, key)
}

type ReadOptions struct {
    MinVersion      int64  // Minimum version required
    ReadFromPrimary bool   // Force read from primary region
    MaxStaleness    time.Duration // Maximum acceptable staleness
}

func (db *RegionalDatabase) readWithMinVersion(ctx context.Context, key string, minVersion int64) (*Record, error) {
    // Check local version
    localVersion, err := db.local.GetVersion(ctx, key)
    if err != nil {
        return nil, err
    }

    if localVersion >= minVersion {
        return db.local.Get(ctx, key)
    }

    // Wait for replication with timeout
    deadline := time.Now().Add(5 * time.Second)
    for time.Now().Before(deadline) {
        localVersion, _ = db.local.GetVersion(ctx, key)
        if localVersion >= minVersion {
            return db.local.Get(ctx, key)
        }
        time.Sleep(50 * time.Millisecond)
    }

    // Fallback to primary
    return db.readFromPrimary(ctx, key)
}

func (db *RegionalDatabase) readFromPrimary(ctx context.Context, key string) (*Record, error) {
    // Find primary replica
    for _, replica := range db.replicas {
        if replica.RegionID == "primary" { // Simplified
            req, _ := http.NewRequestWithContext(ctx, "GET",
                replica.Endpoint+"/read?key="+key, nil)

            resp, err := replica.Client.Do(req)
            if err != nil {
                return nil, err
            }
            defer resp.Body.Close()

            var record Record
            json.NewDecoder(resp.Body).Decode(&record)
            return &record, nil
        }
    }

    return nil, fmt.Errorf("primary not found")
}

// HandleReplication receives replicated data from other regions
func (db *RegionalDatabase) HandleReplication(ctx context.Context, record *Record) error {
    db.mu.Lock()
    defer db.mu.Unlock()

    // Get local record
    local, err := db.local.Get(ctx, record.Key)
    if err != nil && !isNotFound(err) {
        return err
    }

    // Resolve conflict if exists
    if local != nil && local.Version != record.Version {
        record = db.conflictRes.Resolve(local, record)
    }

    // Update local store
    return db.local.Put(ctx, record)
}

// LastWriteWinsResolver uses timestamp to resolve conflicts
type LastWriteWinsResolver struct{}

func (r *LastWriteWinsResolver) Resolve(local, remote *Record) *Record {
    if remote.Timestamp.After(local.Timestamp) {
        return remote
    }
    if local.Timestamp.After(remote.Timestamp) {
        return local
    }
    // Same timestamp: use region ID as tiebreaker
    if remote.Region > local.Region {
        return remote
    }
    return local
}

// HybridLogicalClock generates globally unique, ordered versions
type HybridLogicalClock struct {
    mu       sync.Mutex
    regionID string
    physical int64 // milliseconds since epoch
    logical  int64 // counter for same millisecond
}

func NewHybridLogicalClock(regionID string) *HybridLogicalClock {
    return &HybridLogicalClock{
        regionID: regionID,
        physical: time.Now().UnixMilli(),
    }
}

func (hlc *HybridLogicalClock) Now() int64 {
    hlc.mu.Lock()
    defer hlc.mu.Unlock()

    now := time.Now().UnixMilli()

    if now > hlc.physical {
        hlc.physical = now
        hlc.logical = 0
    } else {
        hlc.logical++
    }

    // Combine physical and logical: high 48 bits physical, low 16 bits logical
    return (hlc.physical << 16) | (hlc.logical & 0xFFFF)
}

func (hlc *HybridLogicalClock) Update(received int64) {
    hlc.mu.Lock()
    defer hlc.mu.Unlock()

    receivedPhysical := received >> 16
    receivedLogical := received & 0xFFFF
    now := time.Now().UnixMilli()

    if now > hlc.physical && now > receivedPhysical {
        hlc.physical = now
        hlc.logical = 0
    } else if hlc.physical > receivedPhysical {
        hlc.logical++
    } else if receivedPhysical > hlc.physical {
        hlc.physical = receivedPhysical
        hlc.logical = receivedLogical + 1
    } else {
        if receivedLogical > hlc.logical {
            hlc.logical = receivedLogical + 1
        } else {
            hlc.logical++
        }
    }
}
```

### Read-After-Write Consistency

Users expect to see their own writes immediately, even when routed to different regions.

```go
package consistency

import (
    "context"
    "encoding/json"
    "net/http"
    "strconv"
    "time"
)

// ConsistencyTracker tracks user writes for read-after-write consistency
type ConsistencyTracker struct {
    cookieName    string
    maxAge        time.Duration
    replicationLag time.Duration
}

type WriteToken struct {
    UserID      string            `json:"u"`
    WriteRegion string            `json:"r"`
    WriteTime   int64             `json:"t"` // Unix millis
    Versions    map[string]int64  `json:"v"` // key -> version
}

func NewConsistencyTracker() *ConsistencyTracker {
    return &ConsistencyTracker{
        cookieName:     "ct", // Short name for cookie size
        maxAge:         30 * time.Second,
        replicationLag: 5 * time.Second,
    }
}

// RecordWrite updates the consistency token after a write
func (ct *ConsistencyTracker) RecordWrite(w http.ResponseWriter, r *http.Request,
    userID, region, key string, version int64) {

    token := ct.getToken(r)
    if token == nil {
        token = &WriteToken{
            UserID:   userID,
            Versions: make(map[string]int64),
        }
    }

    token.WriteRegion = region
    token.WriteTime = time.Now().UnixMilli()
    token.Versions[key] = version

    // Clean old versions
    ct.cleanOldVersions(token)

    // Set cookie
    tokenJSON, _ := json.Marshal(token)
    http.SetCookie(w, &http.Cookie{
        Name:     ct.cookieName,
        Value:    base64.StdEncoding.EncodeToString(tokenJSON),
        Path:     "/",
        MaxAge:   int(ct.maxAge.Seconds()),
        HttpOnly: true,
        Secure:   true,
        SameSite: http.SameSiteLaxMode,
    })

    // Also set headers for API clients
    w.Header().Set("X-Write-Version", strconv.FormatInt(version, 10))
    w.Header().Set("X-Write-Region", region)
}

// CheckConsistency determines if request needs special routing
func (ct *ConsistencyTracker) CheckConsistency(r *http.Request, currentRegion string) *ConsistencyCheck {
    token := ct.getToken(r)
    if token == nil {
        return &ConsistencyCheck{NeedsConsistency: false}
    }

    // Check if write was recent enough to matter
    writeAge := time.Since(time.UnixMilli(token.WriteTime))
    if writeAge > ct.maxAge {
        return &ConsistencyCheck{NeedsConsistency: false}
    }

    // Check if we're in the write region
    if token.WriteRegion == currentRegion {
        return &ConsistencyCheck{
            NeedsConsistency: false,
            WriteRegion:      token.WriteRegion,
        }
    }

    // Within replication window - need special handling
    if writeAge < ct.replicationLag {
        return &ConsistencyCheck{
            NeedsConsistency: true,
            WriteRegion:      token.WriteRegion,
            MinVersions:      token.Versions,
            RouteToWrite:     true,
        }
    }

    // Past replication window but within max age - try local first
    return &ConsistencyCheck{
        NeedsConsistency: true,
        WriteRegion:      token.WriteRegion,
        MinVersions:      token.Versions,
        RouteToWrite:     false,
    }
}

type ConsistencyCheck struct {
    NeedsConsistency bool
    WriteRegion      string
    MinVersions      map[string]int64
    RouteToWrite     bool
}

func (ct *ConsistencyTracker) getToken(r *http.Request) *WriteToken {
    cookie, err := r.Cookie(ct.cookieName)
    if err != nil {
        return nil
    }

    tokenJSON, err := base64.StdEncoding.DecodeString(cookie.Value)
    if err != nil {
        return nil
    }

    var token WriteToken
    if json.Unmarshal(tokenJSON, &token) != nil {
        return nil
    }

    return &token
}

func (ct *ConsistencyTracker) cleanOldVersions(token *WriteToken) {
    // Keep only last 10 versions
    if len(token.Versions) > 10 {
        // Remove oldest (this is simplified - would need timestamps per key)
        count := 0
        for key := range token.Versions {
            if count >= 5 {
                delete(token.Versions, key)
            }
            count++
        }
    }
}

// ConsistentReadMiddleware ensures read-after-write consistency
func ConsistentReadMiddleware(tracker *ConsistencyTracker, currentRegion string, db *RegionalDatabase) func(http.Handler) http.Handler {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            check := tracker.CheckConsistency(r, currentRegion)

            if !check.NeedsConsistency {
                next.ServeHTTP(w, r)
                return
            }

            if check.RouteToWrite {
                // Add header for global router to route to write region
                r.Header.Set("X-Route-To-Region", check.WriteRegion)
            } else {
                // Add context for handlers to check local version
                ctx := context.WithValue(r.Context(), "min_versions", check.MinVersions)
                r = r.WithContext(ctx)
            }

            next.ServeHTTP(w, r)
        })
    }
}

// Example handler using consistency context
func GetUserHandler(db *RegionalDatabase) http.HandlerFunc {
    return func(w http.ResponseWriter, r *http.Request) {
        userID := r.URL.Query().Get("id")
        key := "user:" + userID

        // Check for minimum version requirement
        opts := ReadOptions{}
        if minVersions, ok := r.Context().Value("min_versions").(map[string]int64); ok {
            if minVer, exists := minVersions[key]; exists {
                opts.MinVersion = minVer
            }
        }

        record, err := db.Read(r.Context(), key, opts)
        if err != nil {
            http.Error(w, err.Error(), http.StatusInternalServerError)
            return
        }

        w.Header().Set("X-Read-Version", strconv.FormatInt(record.Version, 10))
        json.NewEncoder(w).Encode(record)
    }
}
```

### Automatic Failover

Detecting failures and switching traffic requires careful orchestration.

```go
package failover

import (
    "context"
    "fmt"
    "log"
    "sync"
    "sync/atomic"
    "time"
)

// FailoverOrchestrator manages regional failover
type FailoverOrchestrator struct {
    regions         []*Region
    primaryRegion   *Region

    dns             DNSManager
    lb              LoadBalancerManager
    alerter         AlertManager

    config          FailoverConfig
    state           atomic.Value // *FailoverState

    mu              sync.Mutex
}

type FailoverConfig struct {
    HealthCheckInterval  time.Duration
    UnhealthyThreshold   int           // Consecutive failures before failover
    HealthyThreshold     int           // Consecutive successes before recovery
    CooldownPeriod       time.Duration // Minimum time between failovers
    AutoFailover         bool          // Enable automatic failover
    AutoFailback         bool          // Enable automatic failback
}

type FailoverState struct {
    ActiveRegion    string
    LastFailover    time.Time
    FailoverReason  string
    ManualOverride  bool
}

type DNSManager interface {
    UpdateRecord(ctx context.Context, name, value string, ttl int) error
    GetRecord(ctx context.Context, name string) (string, error)
}

type LoadBalancerManager interface {
    SetPrimaryBackend(ctx context.Context, regionID string) error
    DrainBackend(ctx context.Context, regionID string, timeout time.Duration) error
}

type AlertManager interface {
    SendAlert(ctx context.Context, severity, message string) error
}

func NewFailoverOrchestrator(regions []*Region, config FailoverConfig) *FailoverOrchestrator {
    fo := &FailoverOrchestrator{
        regions: regions,
        config:  config,
    }

    // Find initial primary
    for _, r := range regions {
        if r.Priority == 0 {
            fo.primaryRegion = r
            break
        }
    }

    fo.state.Store(&FailoverState{
        ActiveRegion: fo.primaryRegion.ID,
    })

    return fo
}

func (fo *FailoverOrchestrator) Start(ctx context.Context) {
    // Start health checking
    go fo.healthCheckLoop(ctx)

    // Start metrics collection
    go fo.metricsLoop(ctx)
}

func (fo *FailoverOrchestrator) healthCheckLoop(ctx context.Context) {
    ticker := time.NewTicker(fo.config.HealthCheckInterval)
    defer ticker.Stop()

    failureCounts := make(map[string]int)
    successCounts := make(map[string]int)

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            for _, region := range fo.regions {
                healthy := fo.checkRegionHealth(ctx, region)

                if healthy {
                    successCounts[region.ID]++
                    failureCounts[region.ID] = 0

                    if !region.Healthy.Load() && successCounts[region.ID] >= fo.config.HealthyThreshold {
                        fo.markHealthy(region)
                    }
                } else {
                    failureCounts[region.ID]++
                    successCounts[region.ID] = 0

                    if region.Healthy.Load() && failureCounts[region.ID] >= fo.config.UnhealthyThreshold {
                        fo.markUnhealthy(region)
                    }
                }
            }
        }
    }
}

func (fo *FailoverOrchestrator) checkRegionHealth(ctx context.Context, region *Region) bool {
    // Multiple health check endpoints
    checks := []string{
        region.Endpoint + "/health",
        region.Endpoint + "/ready",
        region.Endpoint + "/db-health",
    }

    healthyCount := 0
    for _, url := range checks {
        ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
        resp, err := http.Get(url)
        cancel()

        if err == nil && resp.StatusCode == http.StatusOK {
            healthyCount++
            resp.Body.Close()
        }
    }

    // Require majority of checks to pass
    return healthyCount > len(checks)/2
}

func (fo *FailoverOrchestrator) markUnhealthy(region *Region) {
    region.Healthy.Store(false)

    log.Printf("Region %s marked unhealthy", region.ID)
    fo.alerter.SendAlert(context.Background(), "warning",
        fmt.Sprintf("Region %s is unhealthy", region.ID))

    // Check if this is the active region
    state := fo.state.Load().(*FailoverState)
    if state.ActiveRegion == region.ID && fo.config.AutoFailover {
        fo.initiateFailover(region, "health check failure")
    }
}

func (fo *FailoverOrchestrator) markHealthy(region *Region) {
    region.Healthy.Store(true)

    log.Printf("Region %s marked healthy", region.ID)
    fo.alerter.SendAlert(context.Background(), "info",
        fmt.Sprintf("Region %s is healthy again", region.ID))

    // Check for automatic failback
    state := fo.state.Load().(*FailoverState)
    if region.ID == fo.primaryRegion.ID &&
       state.ActiveRegion != region.ID &&
       fo.config.AutoFailback &&
       !state.ManualOverride {
        fo.initiateFailback()
    }
}

func (fo *FailoverOrchestrator) initiateFailover(failedRegion *Region, reason string) error {
    fo.mu.Lock()
    defer fo.mu.Unlock()

    state := fo.state.Load().(*FailoverState)

    // Check cooldown
    if time.Since(state.LastFailover) < fo.config.CooldownPeriod {
        log.Printf("Failover blocked: in cooldown period")
        return fmt.Errorf("in cooldown period")
    }

    // Find best failover target
    var targetRegion *Region
    for _, r := range fo.regions {
        if r.ID != failedRegion.ID && r.Healthy.Load() {
            if targetRegion == nil || r.Priority < targetRegion.Priority {
                targetRegion = r
            }
        }
    }

    if targetRegion == nil {
        fo.alerter.SendAlert(context.Background(), "critical",
            "FAILOVER FAILED: No healthy regions available")
        return fmt.Errorf("no healthy regions available")
    }

    return fo.performFailover(failedRegion, targetRegion, reason)
}

func (fo *FailoverOrchestrator) performFailover(from, to *Region, reason string) error {
    ctx := context.Background()

    log.Printf("Starting failover: %s -> %s (reason: %s)", from.ID, to.ID, reason)
    fo.alerter.SendAlert(ctx, "critical",
        fmt.Sprintf("FAILOVER: %s -> %s (%s)", from.ID, to.ID, reason))

    // Step 1: Drain connections from failed region (with timeout)
    log.Printf("Draining connections from %s", from.ID)
    drainCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
    if err := fo.lb.DrainBackend(drainCtx, from.ID, 30*time.Second); err != nil {
        log.Printf("Drain failed (continuing): %v", err)
    }
    cancel()

    // Step 2: Update load balancer to send traffic to new region
    log.Printf("Updating load balancer to %s", to.ID)
    if err := fo.lb.SetPrimaryBackend(ctx, to.ID); err != nil {
        return fmt.Errorf("load balancer update failed: %w", err)
    }

    // Step 3: Update DNS (for clients bypassing LB)
    log.Printf("Updating DNS to %s", to.ID)
    if err := fo.dns.UpdateRecord(ctx, "api.example.com", to.IP, 60); err != nil {
        log.Printf("DNS update failed (continuing): %v", err)
    }

    // Step 4: Update state
    newState := &FailoverState{
        ActiveRegion:   to.ID,
        LastFailover:   time.Now(),
        FailoverReason: reason,
    }
    fo.state.Store(newState)

    log.Printf("Failover complete: %s is now active", to.ID)
    fo.alerter.SendAlert(ctx, "info",
        fmt.Sprintf("Failover complete: %s is now active", to.ID))

    return nil
}

func (fo *FailoverOrchestrator) initiateFailback() error {
    fo.mu.Lock()
    defer fo.mu.Unlock()

    state := fo.state.Load().(*FailoverState)

    // Verify primary is healthy
    if !fo.primaryRegion.Healthy.Load() {
        return fmt.Errorf("primary region not healthy")
    }

    // Check cooldown
    if time.Since(state.LastFailover) < fo.config.CooldownPeriod {
        return fmt.Errorf("in cooldown period")
    }

    // Find current active region
    var currentRegion *Region
    for _, r := range fo.regions {
        if r.ID == state.ActiveRegion {
            currentRegion = r
            break
        }
    }

    log.Printf("Starting failback to primary: %s", fo.primaryRegion.ID)
    fo.alerter.SendAlert(context.Background(), "info",
        fmt.Sprintf("FAILBACK: returning to primary %s", fo.primaryRegion.ID))

    return fo.performFailover(currentRegion, fo.primaryRegion, "automatic failback")
}

// ManualFailover allows operators to trigger failover
func (fo *FailoverOrchestrator) ManualFailover(targetRegionID string) error {
    fo.mu.Lock()
    defer fo.mu.Unlock()

    var targetRegion *Region
    for _, r := range fo.regions {
        if r.ID == targetRegionID {
            targetRegion = r
            break
        }
    }

    if targetRegion == nil {
        return fmt.Errorf("region %s not found", targetRegionID)
    }

    if !targetRegion.Healthy.Load() {
        return fmt.Errorf("target region %s is not healthy", targetRegionID)
    }

    state := fo.state.Load().(*FailoverState)

    var currentRegion *Region
    for _, r := range fo.regions {
        if r.ID == state.ActiveRegion {
            currentRegion = r
            break
        }
    }

    err := fo.performFailover(currentRegion, targetRegion, "manual failover")
    if err == nil {
        // Mark as manual override to prevent auto-failback
        newState := fo.state.Load().(*FailoverState)
        newState.ManualOverride = true
        fo.state.Store(newState)
    }

    return err
}

// Status returns current failover state
func (fo *FailoverOrchestrator) Status() *FailoverStatus {
    state := fo.state.Load().(*FailoverState)

    regions := make([]RegionStatus, len(fo.regions))
    for i, r := range fo.regions {
        regions[i] = RegionStatus{
            ID:       r.ID,
            Name:     r.Name,
            Healthy:  r.Healthy.Load(),
            IsActive: r.ID == state.ActiveRegion,
            Latency:  time.Duration(r.Latency.Load()) * time.Millisecond,
        }
    }

    return &FailoverStatus{
        ActiveRegion:    state.ActiveRegion,
        LastFailover:    state.LastFailover,
        FailoverReason:  state.FailoverReason,
        ManualOverride:  state.ManualOverride,
        Regions:         regions,
    }
}

type FailoverStatus struct {
    ActiveRegion    string
    LastFailover    time.Time
    FailoverReason  string
    ManualOverride  bool
    Regions         []RegionStatus
}

type RegionStatus struct {
    ID       string
    Name     string
    Healthy  bool
    IsActive bool
    Latency  time.Duration
}
```

---

## 🏗️ Architecture

### Multi-Region Deployment Topology

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    MULTI-REGION ARCHITECTURE                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                           ┌───────────────────┐                             │
│                           │     Global DNS    │                             │
│                           │   (Route 53/CF)   │                             │
│                           └─────────┬─────────┘                             │
│                                     │                                       │
│                           ┌─────────▼─────────┐                             │
│                           │   Global Load     │                             │
│                           │    Balancer       │                             │
│                           └─────────┬─────────┘                             │
│                                     │                                       │
│     ┌───────────────────────────────┼───────────────────────────────┐      │
│     │                               │                               │      │
│     ▼                               ▼                               ▼      │
│ ┌───────────────────┐     ┌───────────────────┐     ┌───────────────────┐ │
│ │   US-EAST         │     │   EU-WEST         │     │   APAC            │ │
│ │   (Primary)       │     │   (Secondary)     │     │   (Secondary)     │ │
│ │                   │     │                   │     │                   │ │
│ │ ┌───────────────┐ │     │ ┌───────────────┐ │     │ ┌───────────────┐ │ │
│ │ │  API Servers  │ │     │ │  API Servers  │ │     │ │  API Servers  │ │ │
│ │ │  (3 AZs)      │ │     │ │  (3 AZs)      │ │     │ │  (3 AZs)      │ │ │
│ │ └───────┬───────┘ │     │ └───────┬───────┘ │     │ └───────┬───────┘ │ │
│ │         │         │     │         │         │     │         │         │ │
│ │ ┌───────▼───────┐ │     │ ┌───────▼───────┐ │     │ ┌───────▼───────┐ │ │
│ │ │   Database    │◄┼─────┼─┤   Database    │◄┼─────┼─┤   Database    │ │ │
│ │ │   (Primary)   │─┼─────┼►│   (Replica)   │─┼─────┼►│   (Replica)   │ │ │
│ │ └───────────────┘ │     │ └───────────────┘ │     │ └───────────────┘ │ │
│ │         │         │     │         │         │     │         │         │ │
│ │ ┌───────▼───────┐ │     │ ┌───────▼───────┐ │     │ ┌───────▼───────┐ │ │
│ │ │ Redis Cluster │◄┼─────┼─┤ Redis Cluster │◄┼─────┼─┤ Redis Cluster │ │ │
│ │ │   (Primary)   │─┼─────┼►│   (Replica)   │─┼─────┼►│   (Replica)   │ │ │
│ │ └───────────────┘ │     │ └───────────────┘ │     │ └───────────────┘ │ │
│ │                   │     │                   │     │                   │ │
│ │ ┌───────────────┐ │     │ ┌───────────────┐ │     │ ┌───────────────┐ │ │
│ │ │ Object Store  │◄┼─────┼─┤ Object Store  │◄┼─────┼─┤ Object Store  │ │ │
│ │ │   (S3)        │─┼─────┼►│   (S3)        │─┼─────┼►│   (S3)        │ │ │
│ │ └───────────────┘ │     │ └───────────────┘ │     │ └───────────────┘ │ │
│ └───────────────────┘     └───────────────────┘     └───────────────────┘ │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  TRAFFIC FLOW:                                                              │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ 1. DNS resolves to global LB                                       │    │
│  │ 2. Global LB routes by geo/latency/health                          │    │
│  │ 3. Regional LB distributes across AZs                              │    │
│  │ 4. API servers process request                                     │    │
│  │ 5. Writes go to primary DB region, replicate async                 │    │
│  │ 6. Reads served locally from replica                               │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  REPLICATION:                                                               │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ Database: Async replication, ~50-200ms lag cross-region            │    │
│  │ Cache: Invalidation via pub/sub, ~20-100ms propagation             │    │
│  │ Object Storage: CRR enabled, ~15 min replication (eventual)        │    │
│  │ Config: Real-time sync via distributed config service              │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Failover Decision Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      FAILOVER DECISION FLOW                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                     ┌─────────────────────────┐                             │
│                     │ Health Check Fails (1x) │                             │
│                     └───────────┬─────────────┘                             │
│                                 │                                           │
│                                 ▼                                           │
│                     ┌─────────────────────────┐                             │
│                     │ Consecutive Failures?   │                             │
│                     │ (threshold: 3)          │                             │
│                     └───────────┬─────────────┘                             │
│                        No ▲     │ Yes                                       │
│                           │     ▼                                           │
│                     ┌─────┴─────────────────────┐                           │
│                     │ Mark Region Unhealthy     │                           │
│                     └───────────┬───────────────┘                           │
│                                 │                                           │
│                                 ▼                                           │
│                     ┌─────────────────────────┐                             │
│                     │ Is This Active Region?  │──── No ──► Log & Monitor   │
│                     └───────────┬─────────────┘                             │
│                                 │ Yes                                       │
│                                 ▼                                           │
│                     ┌─────────────────────────┐                             │
│                     │ Auto Failover Enabled?  │──── No ──► Alert On-Call   │
│                     └───────────┬─────────────┘                             │
│                                 │ Yes                                       │
│                                 ▼                                           │
│                     ┌─────────────────────────┐                             │
│                     │ Cooldown Period Active? │──── Yes ─► Skip Failover   │
│                     └───────────┬─────────────┘            (prevent flap)   │
│                                 │ No                                        │
│                                 ▼                                           │
│                     ┌─────────────────────────┐                             │
│                     │ Find Healthy Target     │                             │
│                     │ (lowest priority)       │                             │
│                     └───────────┬─────────────┘                             │
│                                 │                                           │
│                     ┌───────────┴───────────┐                               │
│                     │ Target Found?          │──── No ──► CRITICAL ALERT   │
│                     └───────────┬────────────┘            No healthy region │
│                                 │ Yes                                       │
│                                 ▼                                           │
│                     ┌─────────────────────────┐                             │
│                     │ EXECUTE FAILOVER        │                             │
│                     │ 1. Alert on-call        │                             │
│                     │ 2. Drain old region     │                             │
│                     │ 3. Update load balancer │                             │
│                     │ 4. Update DNS           │                             │
│                     │ 5. Update state         │                             │
│                     │ 6. Confirm success      │                             │
│                     └───────────┬─────────────┘                             │
│                                 │                                           │
│                                 ▼                                           │
│                     ┌─────────────────────────┐                             │
│                     │ Start Cooldown Timer    │                             │
│                     │ (default: 5 minutes)    │                             │
│                     └─────────────────────────┘                             │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  FAILOVER TIMELINE (typical):                                               │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │  t=0s     Region failure begins                                    │    │
│  │  t=10s    First health check fails                                 │    │
│  │  t=30s    Third consecutive failure (threshold met)                │    │
│  │  t=31s    Failover initiated                                       │    │
│  │  t=35s    Load balancer updated (new traffic to backup)            │    │
│  │  t=40s    DNS updated (TTL 60s starts)                             │    │
│  │  t=100s   ~50% of clients using new region                         │    │
│  │  t=160s   ~95% of clients using new region                         │    │
│  │                                                                    │    │
│  │  RTO: 35 seconds (load balancer) to 160 seconds (DNS propagation)  │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Active-Passive vs Active-Active

| Aspect | Active-Passive | Active-Active |
|--------|----------------|---------------|
| **Complexity** | Low | High |
| **Cost** | 1.3-1.5x (standby resources) | 2x (full capacity each) |
| **RTO** | 5-30 minutes | <1 minute |
| **RPO** | Replication lag (seconds) | Near-zero (local writes) |
| **Latency** | High for distant users | Low everywhere |
| **Conflict handling** | None needed | Required (CRDTs, LWW) |
| **Testing effort** | Monthly drills | Continuous |
| **Best for** | DR compliance, simple apps | Global users, <100ms SLA |

### Replication Mode Tradeoffs

| Mode | Write Latency | Consistency | Failure Impact | Use Case |
|------|---------------|-------------|----------------|----------|
| **Synchronous** | +100-300ms | Strong | Blocked writes if replica down | Financial data |
| **Semi-sync** | +50-100ms | Bounded | Degraded if all replicas down | Important data |
| **Asynchronous** | +0ms | Eventual | Potential data loss window | Most workloads |

### Region Count Considerations

| Regions | Availability | Latency Coverage | Complexity | Cost Multiplier |
|---------|--------------|------------------|------------|-----------------|
| **1** | 99.9% | Single continent | Baseline | 1x |
| **2** | 99.99% | 2 continents | +50% | 1.5-2x |
| **3** | 99.999% | Global | +150% | 2.5-3x |
| **5+** | 99.9999% | Hyperlocal | +300% | 4-5x |

---

## 📝 Summary

Multi-region architecture provides latency reduction, high availability, and compliance capabilities—but at the cost of significant complexity.

**Key concepts:**

1. **Start simple**: Active-passive provides DR without conflict resolution complexity

2. **Latency math**: You cannot beat physics—50-200ms cross-region is unavoidable

3. **Replication lag**: All multi-region systems deal with eventual consistency; design for it

4. **Read-after-write**: Use session tokens to track writes and route reads appropriately

5. **Failover automation**: Automate detection, but consider manual approval for failover

6. **Testing is critical**: Untested failover is no failover—run regular drills

**When to go multi-region:**
- Global user base with latency requirements
- Availability SLA >99.9%
- Regulatory data residency requirements
- Disaster recovery mandates

**When NOT to:**
- Single-region users
- Early-stage startup (complexity kills velocity)
- Cost-sensitive workloads
- Simple CRUD applications

---

## ❓ Questions to Think About

### 1. Your primary region experiences a network partition that makes it unreachable to your global load balancer but the region itself is still serving local traffic. How do you handle this "split brain" scenario?

**Answer:** This is the classic split-brain problem. Solutions:
- **Fencing**: Use an external witness (third region or cloud service) to determine who is "right"
- **Quorum**: Require majority of regions to agree on primary (odd number of regions)
- **Lease-based**: Primary holds a lease that expires; if it can't renew, it steps down
- **Prefer availability**: Accept split-brain temporarily, resolve conflicts on heal
- **DNS TTL matters**: Low TTL (60s) limits damage window

In practice, most systems prefer availability over perfect consistency during partitions. Design conflict resolution strategies upfront.

### 2. You have a global e-commerce site with users who frequently travel internationally. A user adds items to cart in New York, flies to London, and tries to checkout. How do you ensure they see their cart?

**Answer:** Multiple approaches:
- **Session pinning**: Route user to original region based on session cookie (increases cross-region traffic)
- **Follow-the-write**: Track last write region in cookie, route reads there for consistency window
- **Global primary for carts**: All cart operations go to single region (higher latency)
- **CRDTs for carts**: Use add-wins set CRDT, carts merge naturally across regions
- **Read repair**: On read, query multiple regions and merge results

Best approach: CRDTs for carts (union of items), with version vectors to detect conflicts.

### 3. Your cross-region replication lag spikes from 100ms to 5 minutes during a traffic surge. What are the implications and how do you handle it?

**Answer:** Implications:
- Read-after-write consistency breaks for 5 minutes instead of 100ms
- Failover would lose up to 5 minutes of data
- User experience degrades (stale reads)

Mitigations:
- **Increase consistency window**: Extend session affinity period dynamically
- **Backpressure**: Rate limit writes if replication can't keep up
- **Priority replication**: Replicate critical data first
- **Alert and investigate**: 5 min lag usually indicates infrastructure issue
- **Adjust RPO expectations**: Update stakeholders on actual RPO during surge

### 4. You need to add a new region in South America. What's your deployment and cutover strategy to minimize risk?

**Answer:** Phased approach:
1. **Deploy infrastructure**: Stand up all services in shadow mode (receives replication, doesn't serve traffic)
2. **Verify replication**: Confirm data sync is working, measure lag
3. **Canary traffic**: Route 1% of SA traffic to new region, monitor errors/latency
4. **Gradual rollout**: 10% → 25% → 50% → 100% over days/weeks
5. **Rollback ready**: Keep old routing active, can revert in minutes
6. **DR testing**: Verify failover works both directions

Key metrics to watch: error rate, latency percentiles, replication lag, database connections.

### 5. Your compliance team says EU user data must never leave EU, but you have active-active with US. How do you architect data residency compliance?

**Answer:** Data sovereignty architecture:
- **Partition by user home region**: EU users' data stays in EU, routed there regardless of location
- **Selective replication**: Replicate non-PII globally, keep PII regional
- **Encryption with regional keys**: Even if data leaks, can't decrypt outside region
- **Metadata separation**: Store identifiers globally, PII regionally
- **Access logging**: Audit all cross-region data access

Implementation:
- User table includes `home_region` field
- Global router checks home_region, routes appropriately
- APIs enforce region boundaries, reject cross-region PII access

### 6. How do you test multi-region failover in production without actually failing a region?

**Answer:** Chaos engineering approaches:
- **Synthetic traffic shadow**: Route test traffic through failover path
- **Dark launch**: Deploy to backup, mirror real traffic, discard responses
- **Partial failover**: Move one service's traffic, not entire region
- **Scheduled drills**: Pre-announced failover during low traffic
- **GameDays**: Full failover with entire team prepared
- **Individual component failure**: Kill database replica, not whole region

Netflix approach: Random service failures constantly (Chaos Monkey), regional failures quarterly (Chaos Kong).

### 7. Your CDN caches API responses at the edge. After a write, how do you ensure users see fresh data when they might hit a different edge PoP?

**Answer:** CDN consistency strategies:
- **Short TTL**: Cache for 60s, accept brief staleness
- **Purge on write**: Invalidate CDN cache when data changes
- **Cache tags**: Tag responses by entity, purge by tag
- **Stale-while-revalidate**: Serve stale, fetch fresh in background
- **Bypass for recent writers**: Set cookie after write, CDN checks cookie and bypasses cache
- **Client-side version**: Include version in request, CDN varies cache by version

Best practice: Combine short TTL + stale-while-revalidate + bypass cookie for writers.

### 8. You're migrating from single-region to multi-region. How do you approach the database replication setup without downtime?

**Answer:** Zero-downtime migration:
1. **Set up replication first**: Configure replica in new region, let it catch up
2. **Verify sync**: Automated comparison of data between regions
3. **Test reads**: Shadow read traffic to replica, compare results
4. **Enable read traffic**: Route some reads to replica
5. **Prepare writes**: Implement dual-write capability or change capture
6. **Cutover writes**: Brief maintenance window or graceful cutover
7. **Verify and rollback plan**: Keep old setup ready for 1-2 weeks

Tools: AWS DMS, Debezium for CDC, custom verification scripts.

### 9. Your multi-region system uses CRDTs for conflict resolution. A developer introduces a bug that corrupts CRDT state in one region. How do you recover?

**Answer:** CRDT corruption recovery:
- **Detect**: Monitor for impossible states (negative counters, invalid merges)
- **Isolate**: Stop replication from corrupted region
- **Assess**: Determine scope—how many records affected?
- **Options**:
  - **Reset from replica**: If one region is clean, rebuild from there
  - **Point-in-time recovery**: Restore from backup before corruption
  - **Manual repair**: For limited corruption, fix specific records
  - **Compensating transactions**: Add operations that cancel out corruption
- **Prevent**: Add validation on CRDT operations, reject invalid state transitions

Key: CRDTs are designed to converge, so corruption will propagate. Catch early.

### 10. How do you decide between synchronous and asynchronous replication for different data types in a multi-region payment system?

**Answer:** Data classification approach:

| Data Type | Replication | Reason |
|-----------|-------------|--------|
| Account balances | Synchronous | Cannot lose money updates |
| Transaction logs | Semi-sync | Need durability, some latency OK |
| User profiles | Async | Eventual consistency acceptable |
| Session data | Async | Can recreate, performance critical |
| Analytics events | Async | Loss acceptable, high volume |
| Audit logs | Semi-sync | Compliance requires durability |

Implementation:
- Use different database tables/clusters for different replication needs
- Or: Write all to sync path, read from async replicas for non-critical

Trade-off: More sync = higher latency + lower availability. Reserve for truly critical data.

---

**Next Module: [Module 18 - Message Queues](/output/blogs/distributed-systems-course/18-message-queues.md)**

**Previous Module: [Module 16 - CDN and Edge Computing](/output/blogs/distributed-systems-course/16-cdn-edge-computing.md)**
