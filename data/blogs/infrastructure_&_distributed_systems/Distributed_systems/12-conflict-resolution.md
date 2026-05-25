---
title: "Conflict Resolution in Distributed Systems"
description: "Handling write conflicts, CRDTs, last-write-wins, vector clocks, and merge strategies."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["conflict-resolution", "crdt", "eventual-consistency"]
date: "2024-02-12"
author: "DevSwiftTools"
readtime: "55"
---

# Module 12: Conflict Resolution in Distributed Systems

---

## 🔥 The Problem

Two users are editing a shared document. Alice, in New York, changes the title to "Q3 Marketing Strategy." Bob, in London, changes the same title to "Marketing Plan Q3." Both hit save at nearly the same time. The requests travel through different network paths, arriving at different replicas. When the system synchronizes these replicas, it finds two different values for the same field, written at overlapping times, neither clearly "before" or "after" the other.

What should the final title be?

This is the **conflict problem**. In any distributed system that allows writes to multiple replicas (for availability or latency reasons), concurrent modifications to the same data are not just possible they are inevitable. The question isn't whether conflicts will occur, but how we detect them, how we resolve them, and whether our resolution preserves user intent.

**Conflicts manifest in several painful ways:**

1. **Silent data loss**: Last-Write-Wins silently discards Alice's edit. She doesn't know. She references her title in an email. Confusion ensues.

2. **User-visible inconsistencies**: Different users see different versions of the same document depending on which replica they hit.

3. **Sibling explosion**: Systems that keep all conflicting versions can accumulate thousands of "siblings" concurrent versions that were never resolved.

4. **Application bugs**: Code that doesn't expect multiple versions crashes when it receives them.

5. **Audit and compliance failures**: Financial systems need to prove which value was authoritative at any given time. Unclear conflict resolution makes this impossible.

**Real conflict scenarios we've encountered:**

- **Shopping carts**: User adds item on phone, adds different item on laptop while offline. Both sync later. Did they want both items, or did one replace the other?

- **Counters**: Two servers increment a "views" counter. 100 + 1 and 100 + 1 both become 101. We just lost a view.

- **Configuration changes**: Two operators update the same config key in different datacenters. Which takes effect?

- **Collaborative editing**: Google Docs handles this with Operational Transformation. Figma uses CRDTs. Most systems... don't handle it well.

---

## 💡 Inspiration

The challenge of concurrent updates is as old as distributed systems themselves. Let's trace the evolution of solutions.

**Pessimistic locking (1970s-1980s)**: The first approach was simply to prevent conflicts. Before writing, acquire a lock. Other writers wait or fail. This works for single-database systems but falls apart in distributed settings a lock holder might crash, a network partition might isolate the lock, and waiting for locks across continents adds seconds of latency.

**Lamport's happens-before relation (1978)**: Leslie Lamport formalized when we can definitively say one event "happened before" another. If we can't establish happens-before, events are concurrent and concurrent writes to the same data are conflicts.

**Vector clocks (1988)**: Colin Fidge and Friedemann Mattern independently developed vector clocks to track causality across multiple processes. Unlike Lamport clocks (which give a total order but can't detect concurrency), vector clocks can identify when events are concurrent essential for detecting conflicts.

**Optimistic replication (1990s)**: Researchers realized that pessimistic locking doesn't scale. Better to allow conflicts and resolve them. This led to "optimistic" systems that assume conflicts are rare and handle them when they occur.

**Amazon Dynamo (2007)**: Dynamo's paper introduced the masses to eventual consistency with explicit conflict handling. It used vector clocks for conflict detection and returned "siblings" (multiple concurrent versions) to the application for resolution. This influenced Riak, Cassandra, and countless other systems.

**CRDTs (2011)**: Shapiro et al. formalized Conflict-free Replicated Data Types data structures mathematically guaranteed to merge without conflicts. If you design your data as a CRDT, conflicts literally cannot occur.

**Operational Transformation (2010s)**: Google Docs popularized OT for collaborative editing. Instead of storing values, store operations. Transform operations to account for concurrent edits. Complex to implement correctly, but enables real-time collaboration.

The evolution shows a shift in thinking: from "prevent conflicts at all costs" to "embrace conflicts as inevitable and resolve them intelligently."

---

## 🛠️ The Solution (Overview)

Conflict resolution strategies fall into two broad categories: **write-time resolution** (decide immediately when conflict is detected) and **read-time resolution** (defer decision until someone reads the data).

**Write-Time Resolution:**
- **Last-Write-Wins (LWW)**: Highest timestamp wins. Simple but loses data.
- **First-Write-Wins**: Lowest timestamp wins. Preserves original, ignores corrections.
- **Priority-based**: Some writers have higher priority (e.g., admin overwrites user).
- **Merge functions**: Automatically merge values (union for sets, max for counters).
- **CRDTs**: Data structures designed to always merge without conflict.

**Read-Time Resolution:**
- **Return siblings**: Give application all concurrent versions. Let it decide.
- **User intervention**: Show conflict to user, let them resolve manually.
- **Application logic**: Application implements custom merge based on data semantics.

**Conflict Detection:**
- **Vector clocks**: Track causal history, detect when events are concurrent.
- **Version vectors**: Like vector clocks but per-replica instead of per-client.
- **Dotted version vectors**: Optimized to prevent "sibling explosion."
- **Hybrid logical clocks**: Combine wall time and logical time for better ordering.

**The fundamental tradeoff:**

| Approach | Data Safety | Simplicity | Performance |
|----------|-------------|------------|-------------|
| LWW | Low (loses data) | High | High |
| Vector clocks + siblings | High | Low | Medium |
| CRDTs | High | Medium | High |
| Strong consistency | High | High | Low (coordination) |

---

## 🔍 Detailed Explanation

### Why Conflicts Actually Occur

Conflicts arise from three conditions occurring together:

1. **Multiple writers**: More than one actor can write to the same data
2. **Concurrent access**: Writes happen without seeing each other's effects
3. **No coordination**: No global lock or consensus protocol

```
┌─────────────────────────────────────────────────────────────────┐
│                 WHY CONFLICTS OCCUR                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Timeline:                                                      │
│                                                                 │
│  t=0    ─────────────────────────────────────────────►         │
│         │                                                       │
│         ▼                                                       │
│    Initial value: "Report"                                      │
│         │                                                       │
│  t=1    ├─────────────┬─────────────────────────────►          │
│         │             │                                         │
│         ▼             ▼                                         │
│     Alice reads   Bob reads                                     │
│     "Report"      "Report"                                      │
│         │             │                                         │
│  t=2    │             │                                         │
│         ▼             ▼                                         │
│     Alice writes  Bob writes                                    │
│     "Q3 Report"   "Marketing Report"                            │
│         │             │                                         │
│  t=3    │             │                                         │
│         └─────────────┴─────────────────────────────►          │
│                   │                                             │
│                   ▼                                             │
│            CONFLICT!                                            │
│         Both valid updates                                      │
│         Neither saw the other                                   │
│                                                                 │
│  Conflict Types:                                                │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Write-Write: Two concurrent writes to same key        │     │
│  │ Read-Modify-Write: Both read X, modify, write        │     │
│  │ Delete-Update: One deletes, one updates              │     │
│  │ Structural: Move + Edit in different branches        │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Concrete numbers from production systems:**

In a multi-region deployment with 100,000 writes/second spread across 3 regions:
- If 0.1% of writes target the same key within a 100ms window: 100 conflicts/second
- During a 10-second network partition: potentially thousands of conflicts accumulate
- Shopping cart updates during Black Friday: 5-10% conflict rate on popular items

### Last-Write-Wins (LWW)

LWW is the simplest resolution strategy: compare timestamps, highest wins.

```
┌─────────────────────────────────────────────────────────────────┐
│                    LAST-WRITE-WINS                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Write A: {key: "user", value: "Alice", ts: 1000}              │
│  Write B: {key: "user", value: "Bob",   ts: 1001}              │
│                                                                 │
│  Result: Bob wins (1001 > 1000)                                 │
│                                                                 │
│  Problems:                                                      │
│                                                                 │
│  1. CLOCK SKEW                                                  │
│     ┌─────────────────────────────────────────────────────┐    │
│     │ Server A clock: 10:00:00.000                        │    │
│     │ Server B clock: 10:00:00.500 (500ms ahead)          │    │
│     │                                                     │    │
│     │ User writes to A at actual time 10:00:00.100       │    │
│     │ ts_A = 10:00:00.100                                 │    │
│     │                                                     │    │
│     │ User writes to B at actual time 10:00:00.200       │    │
│     │ ts_B = 10:00:00.700 (skewed)                        │    │
│     │                                                     │    │
│     │ B wins despite A being the "real" last write!       │    │
│     └─────────────────────────────────────────────────────┘    │
│                                                                 │
│  2. SILENT DATA LOSS                                            │
│     ┌─────────────────────────────────────────────────────┐    │
│     │ Alice: Adds paragraph about budget                  │    │
│     │ Bob: Adds paragraph about timeline                  │    │
│     │ Result: Bob's wins. Alice's budget info = GONE     │    │
│     │ No error. No warning. Just... gone.                 │    │
│     └─────────────────────────────────────────────────────┘    │
│                                                                 │
│  3. NO CONFLICT VISIBILITY                                      │
│     ┌─────────────────────────────────────────────────────┐    │
│     │ From the outside, system looks fine                 │    │
│     │ No metrics show "conflicts resolved"                │    │
│     │ No logs indicate data was overwritten               │    │
│     │ You only find out when someone asks "where's X?"    │    │
│     └─────────────────────────────────────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**When LWW is appropriate:**

- Caches where latest value is inherently most useful
- Sensor readings where you genuinely want the most recent
- Session data that's frequently overwritten anyway
- Systems with single-writer-per-key guarantees

**LWW Implementation:**

```go
package lww

import (
    "sync"
    "time"
)

// LWWRegister implements a Last-Write-Wins register
type LWWRegister struct {
    mu        sync.RWMutex
    value     interface{}
    timestamp time.Time
    nodeID    string  // Tie-breaker for equal timestamps
}

// NewLWWRegister creates a new LWW register
func NewLWWRegister(nodeID string) *LWWRegister {
    return &LWWRegister{
        nodeID:    nodeID,
        timestamp: time.Time{}, // Zero time
    }
}

// Set updates the value if timestamp is newer
func (r *LWWRegister) Set(value interface{}, ts time.Time, fromNodeID string) bool {
    r.mu.Lock()
    defer r.mu.Unlock()

    // Check if this write should win
    if ts.After(r.timestamp) {
        r.value = value
        r.timestamp = ts
        return true
    }

    // Tie-breaker: higher node ID wins
    // This ensures deterministic resolution across all replicas
    if ts.Equal(r.timestamp) && fromNodeID > r.nodeID {
        r.value = value
        r.timestamp = ts
        return true
    }

    return false // Existing value wins
}

// Get returns the current value and its timestamp
func (r *LWWRegister) Get() (interface{}, time.Time) {
    r.mu.RLock()
    defer r.mu.RUnlock()
    return r.value, r.timestamp
}

// LWWMap implements a map where each key uses LWW semantics
type LWWMap struct {
    mu      sync.RWMutex
    entries map[string]*lwwEntry
    nodeID  string
}

type lwwEntry struct {
    value     interface{}
    timestamp time.Time
    nodeID    string
    deleted   bool  // Tombstone for deletions
}

// NewLWWMap creates a new LWW map
func NewLWWMap(nodeID string) *LWWMap {
    return &LWWMap{
        entries: make(map[string]*lwwEntry),
        nodeID:  nodeID,
    }
}

// Set a key-value pair
func (m *LWWMap) Set(key string, value interface{}, ts time.Time) {
    m.mu.Lock()
    defer m.mu.Unlock()

    existing, exists := m.entries[key]
    if !exists || m.shouldUpdate(existing.timestamp, existing.nodeID, ts, m.nodeID) {
        m.entries[key] = &lwwEntry{
            value:     value,
            timestamp: ts,
            nodeID:    m.nodeID,
            deleted:   false,
        }
    }
}

// Delete marks a key as deleted (tombstone)
func (m *LWWMap) Delete(key string, ts time.Time) {
    m.mu.Lock()
    defer m.mu.Unlock()

    existing, exists := m.entries[key]
    if !exists || m.shouldUpdate(existing.timestamp, existing.nodeID, ts, m.nodeID) {
        m.entries[key] = &lwwEntry{
            value:     nil,
            timestamp: ts,
            nodeID:    m.nodeID,
            deleted:   true,
        }
    }
}

// Get retrieves a value, returns (nil, false) if deleted or not found
func (m *LWWMap) Get(key string) (interface{}, bool) {
    m.mu.RLock()
    defer m.mu.RUnlock()

    entry, exists := m.entries[key]
    if !exists || entry.deleted {
        return nil, false
    }
    return entry.value, true
}

// shouldUpdate returns true if the new write should win
func (m *LWWMap) shouldUpdate(oldTS time.Time, oldNode string, newTS time.Time, newNode string) bool {
    if newTS.After(oldTS) {
        return true
    }
    if newTS.Equal(oldTS) && newNode > oldNode {
        return true
    }
    return false
}

// Merge combines another LWWMap into this one
func (m *LWWMap) Merge(other *LWWMap) {
    other.mu.RLock()
    snapshot := make(map[string]*lwwEntry)
    for k, v := range other.entries {
        entryCopy := *v
        snapshot[k] = &entryCopy
    }
    other.mu.RUnlock()

    m.mu.Lock()
    defer m.mu.Unlock()

    for key, otherEntry := range snapshot {
        existing, exists := m.entries[key]
        if !exists || m.shouldUpdate(existing.timestamp, existing.nodeID, otherEntry.timestamp, otherEntry.nodeID) {
            m.entries[key] = otherEntry
        }
    }
}
```

### Vector Clocks for Conflict Detection

Vector clocks don't resolve conflicts they detect them. Each write carries a vector of (nodeID, counter) pairs representing its causal history. By comparing vectors, we can determine if one event "happened before" another or if they're concurrent.

```
┌─────────────────────────────────────────────────────────────────┐
│                   VECTOR CLOCKS                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Each node maintains a vector: {nodeA: count, nodeB: count, ...}│
│                                                                 │
│  Operations:                                                    │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ LOCAL EVENT:  increment own counter                   │     │
│  │ SEND:         attach current vector to message        │     │
│  │ RECEIVE:      merge vectors (take max), then increment│     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Comparison Rules:                                              │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ V1 < V2:  ∀i: V1[i] ≤ V2[i] AND ∃i: V1[i] < V2[i]   │     │
│  │           "V1 happened before V2"                     │     │
│  │                                                       │     │
│  │ V1 > V2:  ∀i: V1[i] ≥ V2[i] AND ∃i: V1[i] > V2[i]   │     │
│  │           "V1 happened after V2"                      │     │
│  │                                                       │     │
│  │ V1 || V2: Neither V1 < V2 nor V1 > V2                │     │
│  │           "V1 and V2 are CONCURRENT"                  │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Example:                                                       │
│                                                                 │
│  Node A writes: V_A = {A:1, B:0, C:0}                          │
│  Node B reads A, then writes: V_B = {A:1, B:1, C:0}            │
│                                                                 │
│  Compare: V_A < V_B because:                                    │
│    A:1 ≤ A:1  ✓                                                │
│    B:0 < B:1  ✓  (strictly less in at least one)               │
│    C:0 ≤ C:0  ✓                                                │
│                                                                 │
│  Concurrent example:                                            │
│  V_X = {A:2, B:1}                                               │
│  V_Y = {A:1, B:2}                                               │
│                                                                 │
│  Neither dominates:                                             │
│    A:2 > A:1  but  B:1 < B:2                                   │
│                                                                 │
│  Result: CONCURRENT → These are conflicting writes!             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Vector Clock Implementation:**

```go
package vectorclock

import (
    "encoding/json"
    "sync"
)

// Comparison represents the relationship between two vector clocks
type Comparison int

const (
    Before     Comparison = -1  // This clock happened before the other
    Concurrent Comparison = 0   // Clocks are concurrent (conflict!)
    After      Comparison = 1   // This clock happened after the other
    Equal      Comparison = 2   // Clocks are identical
)

// VectorClock tracks causality across distributed nodes
type VectorClock struct {
    mu     sync.RWMutex
    clocks map[string]uint64
}

// New creates a new vector clock
func New() *VectorClock {
    return &VectorClock{
        clocks: make(map[string]uint64),
    }
}

// FromMap creates a vector clock from existing values
func FromMap(m map[string]uint64) *VectorClock {
    vc := New()
    for k, v := range m {
        vc.clocks[k] = v
    }
    return vc
}

// Increment bumps the clock for a node (call on local events)
func (vc *VectorClock) Increment(nodeID string) *VectorClock {
    vc.mu.Lock()
    defer vc.mu.Unlock()
    vc.clocks[nodeID]++
    return vc
}

// Get returns the clock value for a specific node
func (vc *VectorClock) Get(nodeID string) uint64 {
    vc.mu.RLock()
    defer vc.mu.RUnlock()
    return vc.clocks[nodeID]
}

// Merge combines two vector clocks, taking the max of each component
// Used when receiving a message: merge, then increment local
func (vc *VectorClock) Merge(other *VectorClock) *VectorClock {
    other.mu.RLock()
    otherClocks := make(map[string]uint64)
    for k, v := range other.clocks {
        otherClocks[k] = v
    }
    other.mu.RUnlock()

    vc.mu.Lock()
    defer vc.mu.Unlock()

    for nodeID, otherVal := range otherClocks {
        if otherVal > vc.clocks[nodeID] {
            vc.clocks[nodeID] = otherVal
        }
    }
    return vc
}

// Compare determines the relationship between this clock and another
func (vc *VectorClock) Compare(other *VectorClock) Comparison {
    vc.mu.RLock()
    defer vc.mu.RUnlock()
    other.mu.RLock()
    defer other.mu.RUnlock()

    // Collect all node IDs from both clocks
    allNodes := make(map[string]struct{})
    for k := range vc.clocks {
        allNodes[k] = struct{}{}
    }
    for k := range other.clocks {
        allNodes[k] = struct{}{}
    }

    hasLess := false
    hasGreater := false

    for nodeID := range allNodes {
        thisVal := vc.clocks[nodeID]
        otherVal := other.clocks[nodeID]

        if thisVal < otherVal {
            hasLess = true
        }
        if thisVal > otherVal {
            hasGreater = true
        }
    }

    switch {
    case !hasLess && !hasGreater:
        return Equal
    case hasLess && !hasGreater:
        return Before
    case !hasLess && hasGreater:
        return After
    default:
        return Concurrent  // hasLess && hasGreater
    }
}

// IsConcurrent returns true if the clocks represent concurrent events
func (vc *VectorClock) IsConcurrent(other *VectorClock) bool {
    return vc.Compare(other) == Concurrent
}

// Dominates returns true if this clock happened after the other
func (vc *VectorClock) Dominates(other *VectorClock) bool {
    return vc.Compare(other) == After
}

// Copy creates a deep copy of the vector clock
func (vc *VectorClock) Copy() *VectorClock {
    vc.mu.RLock()
    defer vc.mu.RUnlock()

    newVC := New()
    for k, v := range vc.clocks {
        newVC.clocks[k] = v
    }
    return newVC
}

// ToMap exports the clock as a map (for serialization)
func (vc *VectorClock) ToMap() map[string]uint64 {
    vc.mu.RLock()
    defer vc.mu.RUnlock()

    result := make(map[string]uint64)
    for k, v := range vc.clocks {
        result[k] = v
    }
    return result
}

// MarshalJSON implements JSON serialization
func (vc *VectorClock) MarshalJSON() ([]byte, error) {
    vc.mu.RLock()
    defer vc.mu.RUnlock()
    return json.Marshal(vc.clocks)
}

// UnmarshalJSON implements JSON deserialization
func (vc *VectorClock) UnmarshalJSON(data []byte) error {
    vc.mu.Lock()
    defer vc.mu.Unlock()
    if vc.clocks == nil {
        vc.clocks = make(map[string]uint64)
    }
    return json.Unmarshal(data, &vc.clocks)
}
```

**Key-Value Store with Conflict Detection:**

```go
package store

import (
    "sync"
)

// VersionedValue represents a value with its causal context
type VersionedValue struct {
    Value interface{}
    Clock *VectorClock
}

// SiblingStore stores values with sibling support
// Multiple concurrent versions (siblings) can exist for the same key
type SiblingStore struct {
    mu     sync.RWMutex
    data   map[string][]VersionedValue  // key -> list of siblings
    nodeID string
}

// NewSiblingStore creates a store with conflict detection
func NewSiblingStore(nodeID string) *SiblingStore {
    return &SiblingStore{
        data:   make(map[string][]VersionedValue),
        nodeID: nodeID,
    }
}

// Put stores a value with its causal context
// context is the vector clock from the previous read (nil for new keys)
func (s *SiblingStore) Put(key string, value interface{}, context *VectorClock) {
    s.mu.Lock()
    defer s.mu.Unlock()

    // Create new clock: merge context (what client saw), then increment
    newClock := New()
    if context != nil {
        newClock.Merge(context)
    }
    newClock.Increment(s.nodeID)

    newValue := VersionedValue{
        Value: value,
        Clock: newClock,
    }

    existing := s.data[key]

    // Filter out versions dominated by the new clock
    // Keep versions that are concurrent (they're siblings)
    var remaining []VersionedValue
    for _, ev := range existing {
        cmp := ev.Clock.Compare(newClock)
        if cmp == Concurrent {
            // Keep concurrent versions as siblings
            remaining = append(remaining, ev)
        }
        // Discard versions where ev.Clock < newClock (dominated)
        // Also discard if equal (shouldn't happen, but handle it)
    }

    remaining = append(remaining, newValue)
    s.data[key] = remaining
}

// Get returns all siblings for a key
// If len(result) > 1, there are conflicts that need resolution
func (s *SiblingStore) Get(key string) []VersionedValue {
    s.mu.RLock()
    defer s.mu.RUnlock()

    versions := s.data[key]
    if len(versions) == 0 {
        return nil
    }

    // Return deep copies
    result := make([]VersionedValue, len(versions))
    for i, v := range versions {
        result[i] = VersionedValue{
            Value: v.Value,
            Clock: v.Clock.Copy(),
        }
    }
    return result
}

// GetContext returns a merged clock for use as context in writes
// This allows a write to supersede all current siblings
func (s *SiblingStore) GetContext(key string) *VectorClock {
    s.mu.RLock()
    defer s.mu.RUnlock()

    versions := s.data[key]
    if len(versions) == 0 {
        return nil
    }

    context := New()
    for _, v := range versions {
        context.Merge(v.Clock)
    }
    return context
}

// HasConflict returns true if there are multiple siblings
func (s *SiblingStore) HasConflict(key string) bool {
    s.mu.RLock()
    defer s.mu.RUnlock()
    return len(s.data[key]) > 1
}

// Resolve replaces all siblings with a single resolved value
// Call after application-level merge
func (s *SiblingStore) Resolve(key string, resolvedValue interface{}) {
    s.mu.Lock()
    defer s.mu.Unlock()

    existing := s.data[key]
    if len(existing) <= 1 {
        return  // Nothing to resolve
    }

    // Merge all clocks and increment
    mergedClock := New()
    for _, v := range existing {
        mergedClock.Merge(v.Clock)
    }
    mergedClock.Increment(s.nodeID)

    // Replace all siblings with resolved value
    s.data[key] = []VersionedValue{{
        Value: resolvedValue,
        Clock: mergedClock,
    }}
}

// ConflictCount returns the number of keys with conflicts
func (s *SiblingStore) ConflictCount() int {
    s.mu.RLock()
    defer s.mu.RUnlock()

    count := 0
    for _, versions := range s.data {
        if len(versions) > 1 {
            count++
        }
    }
    return count
}
```

### Dotted Version Vectors

Standard version vectors suffer from "sibling explosion" siblings accumulate faster than they're resolved. Dotted Version Vectors (DVV) solve this by tracking exactly which event created each value.

```
┌─────────────────────────────────────────────────────────────────┐
│              DOTTED VERSION VECTORS                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Problem with basic version vectors:                            │
│                                                                 │
│  Scenario:                                                      │
│  1. Client reads key X with context [A:1]                       │
│  2. Client writes new value, server assigns [A:2]               │
│  3. Concurrent: another client also read [A:1], writes          │
│  4. Server also assigns [A:2] to the second write               │
│  5. Two different values, same version [A:2] - siblings!        │
│  6. A third client reads both siblings, context is [A:2]        │
│  7. Third client writes - but [A:2] doesn't distinguish        │
│     which sibling was seen!                                     │
│  8. Siblings accumulate...                                      │
│                                                                 │
│  Solution: Add a "dot" - the exact event that created a value   │
│                                                                 │
│  Value structure:                                               │
│  {                                                              │
│    data: "hello",                                               │
│    dot: (A, 2),          ← Event that created THIS value        │
│    context: [A:2, B:1]   ← Causal history (version vector)      │
│  }                                                              │
│                                                                 │
│  Now we can tell:                                               │
│  - Value X was created by event (A, 2)                          │
│  - Value Y was created by event (B, 2)                          │
│  - Even if both have context [A:2, B:2], they're distinguishable│
│                                                                 │
│  When client writes with context [A:2, B:2]:                    │
│  - Any sibling whose dot is covered by context gets pruned      │
│  - (A,2) ≤ context[A]=2 → sibling X is superseded              │
│  - (B,2) ≤ context[B]=2 → sibling Y is superseded              │
│  - New value becomes sole value                                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**DVV Implementation:**

```go
package dvv

import (
    "sync"
)

// Dot represents a single event - exactly one write operation
type Dot struct {
    NodeID  string
    Counter uint64
}

// DVV represents a Dotted Version Vector
type DVV struct {
    Dot     *Dot              // The event that created this value
    Context map[string]uint64 // Causal context (version vector)
}

// NewDVV creates a new DVV with just a context (for reads)
func NewDVV(context map[string]uint64) *DVV {
    ctx := make(map[string]uint64)
    for k, v := range context {
        ctx[k] = v
    }
    return &DVV{Context: ctx}
}

// NewDVVWithDot creates a DVV for a new value
func NewDVVWithDot(nodeID string, counter uint64, context map[string]uint64) *DVV {
    ctx := make(map[string]uint64)
    for k, v := range context {
        ctx[k] = v
    }
    return &DVV{
        Dot:     &Dot{NodeID: nodeID, Counter: counter},
        Context: ctx,
    }
}

// DVVSet manages values with dotted version vectors
type DVVSet struct {
    mu       sync.RWMutex
    nodeID   string
    counters map[string]uint64              // Per-key counters
    values   map[string][]dvvValue          // key -> list of (value, dvv) pairs
}

type dvvValue struct {
    Data interface{}
    DVV  *DVV
}

// NewDVVSet creates a new DVV set
func NewDVVSet(nodeID string) *DVVSet {
    return &DVVSet{
        nodeID:   nodeID,
        counters: make(map[string]uint64),
        values:   make(map[string][]dvvValue),
    }
}

// Update writes a new value, pruning siblings covered by the context
func (s *DVVSet) Update(key string, value interface{}, clientContext *DVV) {
    s.mu.Lock()
    defer s.mu.Unlock()

    // Increment our counter for this key
    s.counters[key]++
    counter := s.counters[key]

    // Build new context: merge client context with existing siblings
    newContext := make(map[string]uint64)
    if clientContext != nil {
        for k, v := range clientContext.Context {
            newContext[k] = v
        }
        // Include the client context's dot if present
        if clientContext.Dot != nil {
            if clientContext.Dot.Counter > newContext[clientContext.Dot.NodeID] {
                newContext[clientContext.Dot.NodeID] = clientContext.Dot.Counter
            }
        }
    }

    // Create DVV for new value
    newDVV := NewDVVWithDot(s.nodeID, counter, newContext)

    newValue := dvvValue{
        Data: value,
        DVV:  newDVV,
    }

    existing := s.values[key]

    // Filter: remove siblings whose dots are dominated by the new context
    var remaining []dvvValue
    for _, ev := range existing {
        if ev.DVV.Dot == nil {
            continue // Invalid entry
        }

        // Check if this sibling's dot is covered by the new context
        contextValue := newContext[ev.DVV.Dot.NodeID]
        if ev.DVV.Dot.Counter > contextValue {
            // This sibling is NOT covered - it's concurrent, keep it
            remaining = append(remaining, ev)
        }
        // Otherwise, the client saw this sibling and superseded it
    }

    remaining = append(remaining, newValue)
    s.values[key] = remaining
}

// Get returns all values for a key along with a merged context
func (s *DVVSet) Get(key string) ([]interface{}, *DVV) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    siblings := s.values[key]
    if len(siblings) == 0 {
        return nil, nil
    }

    // Extract values and merge contexts
    values := make([]interface{}, len(siblings))
    mergedContext := make(map[string]uint64)

    for i, sib := range siblings {
        values[i] = sib.Data

        // Merge sibling's context
        for k, v := range sib.DVV.Context {
            if v > mergedContext[k] {
                mergedContext[k] = v
            }
        }

        // Include sibling's dot in context
        if sib.DVV.Dot != nil {
            if sib.DVV.Dot.Counter > mergedContext[sib.DVV.Dot.NodeID] {
                mergedContext[sib.DVV.Dot.NodeID] = sib.DVV.Dot.Counter
            }
        }
    }

    return values, NewDVV(mergedContext)
}

// HasSiblings returns true if there are multiple concurrent values
func (s *DVVSet) HasSiblings(key string) bool {
    s.mu.RLock()
    defer s.mu.RUnlock()
    return len(s.values[key]) > 1
}
```

### Application-Level Merge Strategies

When the system detects conflicts, the application can implement custom merge logic based on data semantics.

```
┌─────────────────────────────────────────────────────────────────┐
│            APPLICATION-LEVEL MERGE STRATEGIES                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. UNION MERGE (Sets, Tags, Collections)                       │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Sibling A: {tags: ["urgent", "backend"]}              │     │
│  │ Sibling B: {tags: ["urgent", "frontend"]}             │     │
│  │ Merged:    {tags: ["urgent", "backend", "frontend"]}  │     │
│  │                                                       │     │
│  │ Use for: Tags, categories, permissions, followers     │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  2. MAX/MIN (Monotonic Values)                                  │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Sibling A: {high_score: 9500}                         │     │
│  │ Sibling B: {high_score: 9200}                         │     │
│  │ Merged:    {high_score: 9500}  (max wins)             │     │
│  │                                                       │     │
│  │ Use for: High scores, deadlines, price floors         │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  3. SUM (Counters Tracking Increments)                          │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ ⚠ CAREFUL: Only if values represent INCREMENTS        │     │
│  │                                                       │     │
│  │ Sibling A: {likes_delta: +5}                          │     │
│  │ Sibling B: {likes_delta: +3}                          │     │
│  │ Merged:    {likes_delta: +8}                          │     │
│  │                                                       │     │
│  │ For absolute counters, use CRDTs instead!             │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  4. FIELD-BY-FIELD (Documents with Independent Fields)          │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Sibling A: {name: "Alice", city: "NYC", age: 30}      │     │
│  │ Sibling B: {name: "Alice", city: "LA",  age: 31}      │     │
│  │                                                       │     │
│  │ Field 'name': same → "Alice"                          │     │
│  │ Field 'city': differs → need policy (LWW per field)   │     │
│  │ Field 'age': differs → take max (age only increases)  │     │
│  │                                                       │     │
│  │ Merged: {name: "Alice", city: "LA", age: 31}          │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  5. CUSTOM BUSINESS LOGIC                                       │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Shopping cart merge:                                  │     │
│  │ - Union of all items                                  │     │
│  │ - Max of each item's quantity                         │     │
│  │ - Keep most recent price per item                     │     │
│  │                                                       │     │
│  │ Calendar merge:                                       │     │
│  │ - Union of events                                     │     │
│  │ - Detect overlapping times                            │     │
│  │ - Flag conflicts for user resolution                  │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Merge Function Implementation:**

```go
package merge

import (
    "reflect"
    "sort"
)

// MergeFunc defines a function that merges conflicting values
type MergeFunc func(siblings []interface{}) interface{}

// UnionSlice merges slices by taking the union of all elements
func UnionSlice(siblings []interface{}) interface{} {
    seen := make(map[interface{}]struct{})
    var result []interface{}

    for _, sib := range siblings {
        val := reflect.ValueOf(sib)
        if val.Kind() != reflect.Slice {
            continue
        }

        for i := 0; i < val.Len(); i++ {
            item := val.Index(i).Interface()
            if _, exists := seen[item]; !exists {
                seen[item] = struct{}{}
                result = append(result, item)
            }
        }
    }

    return result
}

// MaxInt64 takes the maximum value
func MaxInt64(siblings []interface{}) interface{} {
    var max int64
    first := true

    for _, sib := range siblings {
        var val int64
        switch v := sib.(type) {
        case int:
            val = int64(v)
        case int64:
            val = v
        case float64:
            val = int64(v)
        default:
            continue
        }

        if first || val > max {
            max = val
            first = false
        }
    }

    return max
}

// MinInt64 takes the minimum value
func MinInt64(siblings []interface{}) interface{} {
    var min int64
    first := true

    for _, sib := range siblings {
        var val int64
        switch v := sib.(type) {
        case int:
            val = int64(v)
        case int64:
            val = v
        default:
            continue
        }

        if first || val < min {
            min = val
            first = false
        }
    }

    return min
}

// LatestByTimestamp picks the value with the highest timestamp
func LatestByTimestamp(siblings []TimestampedValue) interface{} {
    if len(siblings) == 0 {
        return nil
    }

    sort.Slice(siblings, func(i, j int) bool {
        return siblings[i].Timestamp > siblings[j].Timestamp
    })

    return siblings[0].Value
}

type TimestampedValue struct {
    Value     interface{}
    Timestamp int64
}

// DocumentMerger merges document-type values field by field
type DocumentMerger struct {
    fieldStrategies map[string]MergeFunc
    defaultStrategy MergeFunc
}

// NewDocumentMerger creates a document merger
func NewDocumentMerger() *DocumentMerger {
    return &DocumentMerger{
        fieldStrategies: make(map[string]MergeFunc),
        defaultStrategy: func(siblings []interface{}) interface{} {
            // Default: take first (LWW-like)
            if len(siblings) > 0 {
                return siblings[0]
            }
            return nil
        },
    }
}

// SetFieldStrategy sets the merge strategy for a specific field
func (dm *DocumentMerger) SetFieldStrategy(field string, strategy MergeFunc) {
    dm.fieldStrategies[field] = strategy
}

// Merge combines multiple document siblings
func (dm *DocumentMerger) Merge(siblings []map[string]interface{}) map[string]interface{} {
    if len(siblings) == 0 {
        return nil
    }
    if len(siblings) == 1 {
        return siblings[0]
    }

    // Collect all field names
    allFields := make(map[string]struct{})
    for _, doc := range siblings {
        for field := range doc {
            allFields[field] = struct{}{}
        }
    }

    result := make(map[string]interface{})

    for field := range allFields {
        // Collect all values for this field
        var fieldValues []interface{}
        for _, doc := range siblings {
            if val, ok := doc[field]; ok {
                fieldValues = append(fieldValues, val)
            }
        }

        // Apply field-specific strategy or default
        strategy := dm.fieldStrategies[field]
        if strategy == nil {
            strategy = dm.defaultStrategy
        }

        result[field] = strategy(fieldValues)
    }

    return result
}

// ShoppingCartMerger implements merge logic for shopping carts
type ShoppingCartMerger struct{}

type CartItem struct {
    ProductID string
    Quantity  int
    Price     float64
    AddedAt   int64
}

type Cart struct {
    Items map[string]CartItem // productID -> item
}

// Merge combines multiple cart siblings
func (m *ShoppingCartMerger) Merge(siblings []Cart) Cart {
    result := Cart{Items: make(map[string]CartItem)}

    for _, cart := range siblings {
        for productID, item := range cart.Items {
            existing, exists := result.Items[productID]
            if !exists {
                result.Items[productID] = item
                continue
            }

            // Merge strategy:
            // - Take maximum quantity (user added in multiple places)
            // - Take most recent price
            // - Take earliest added time
            merged := CartItem{
                ProductID: productID,
                Quantity:  max(existing.Quantity, item.Quantity),
                AddedAt:   min(existing.AddedAt, item.AddedAt),
            }

            // Most recent price
            if item.AddedAt > existing.AddedAt {
                merged.Price = item.Price
            } else {
                merged.Price = existing.Price
            }

            result.Items[productID] = merged
        }
    }

    return result
}

func max(a, b int) int {
    if a > b {
        return a
    }
    return b
}

func min(a, b int64) int64 {
    if a < b {
        return a
    }
    return b
}
```

### CRDTs: Conflict-Free by Design

CRDTs (Conflict-free Replicated Data Types) are data structures mathematically guaranteed to merge without conflicts. They achieve this through algebraic properties: **associativity**, **commutativity**, and **idempotence**.

```
┌─────────────────────────────────────────────────────────────────┐
│                     CRDT PROPERTIES                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  For a merge operation ⊕ to be conflict-free, it must be:       │
│                                                                 │
│  1. ASSOCIATIVE: (A ⊕ B) ⊕ C = A ⊕ (B ⊕ C)                     │
│     └─ Order of grouping doesn't matter                        │
│                                                                 │
│  2. COMMUTATIVE: A ⊕ B = B ⊕ A                                 │
│     └─ Order of merging doesn't matter                         │
│                                                                 │
│  3. IDEMPOTENT: A ⊕ A = A                                      │
│     └─ Duplicate merges are safe                               │
│                                                                 │
│  Result: All replicas converge to same state regardless of:     │
│  - Order in which updates arrive                                │
│  - Number of times updates are applied                          │
│  - Which replica you query                                      │
│                                                                 │
│  Two CRDT types:                                                │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ State-based (CvRDT):                                  │     │
│  │   - Replicas exchange full state                      │     │
│  │   - Merge by join operation                           │     │
│  │   - More bandwidth, simpler implementation            │     │
│  │                                                       │     │
│  │ Operation-based (CmRDT):                              │     │
│  │   - Replicas exchange operations                      │     │
│  │   - Requires reliable, exactly-once delivery          │     │
│  │   - Less bandwidth, complex delivery requirements     │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**G-Counter (Grow-only Counter):**

```go
package crdt

import "sync"

// GCounter is a grow-only counter
// Can only increment, never decrement
// Used as a building block for PN-Counter
type GCounter struct {
    mu     sync.RWMutex
    counts map[string]uint64  // nodeID -> local count
}

func NewGCounter() *GCounter {
    return &GCounter{
        counts: make(map[string]uint64),
    }
}

// Increment the counter for a specific node
func (g *GCounter) Increment(nodeID string) {
    g.mu.Lock()
    defer g.mu.Unlock()
    g.counts[nodeID]++
}

// IncrementBy adds a specific amount
func (g *GCounter) IncrementBy(nodeID string, delta uint64) {
    g.mu.Lock()
    defer g.mu.Unlock()
    g.counts[nodeID] += delta
}

// Value returns the total count across all nodes
func (g *GCounter) Value() uint64 {
    g.mu.RLock()
    defer g.mu.RUnlock()

    var total uint64
    for _, count := range g.counts {
        total += count
    }
    return total
}

// Merge combines two G-Counters by taking max of each node's count
func (g *GCounter) Merge(other *GCounter) {
    other.mu.RLock()
    otherCounts := make(map[string]uint64)
    for k, v := range other.counts {
        otherCounts[k] = v
    }
    other.mu.RUnlock()

    g.mu.Lock()
    defer g.mu.Unlock()

    for nodeID, count := range otherCounts {
        if count > g.counts[nodeID] {
            g.counts[nodeID] = count
        }
    }
}

// State returns a copy of internal state (for replication)
func (g *GCounter) State() map[string]uint64 {
    g.mu.RLock()
    defer g.mu.RUnlock()

    state := make(map[string]uint64)
    for k, v := range g.counts {
        state[k] = v
    }
    return state
}
```

**PN-Counter (Positive-Negative Counter):**

```go
// PNCounter supports both increment and decrement
// Implemented as two G-Counters: one for increments, one for decrements
type PNCounter struct {
    mu sync.RWMutex
    p  *GCounter  // Positive (increments)
    n  *GCounter  // Negative (decrements)
}

func NewPNCounter() *PNCounter {
    return &PNCounter{
        p: NewGCounter(),
        n: NewGCounter(),
    }
}

// Increment adds to the counter
func (pn *PNCounter) Increment(nodeID string) {
    pn.p.Increment(nodeID)
}

// Decrement subtracts from the counter
func (pn *PNCounter) Decrement(nodeID string) {
    pn.n.Increment(nodeID)
}

// Value returns the current count (increments - decrements)
func (pn *PNCounter) Value() int64 {
    return int64(pn.p.Value()) - int64(pn.n.Value())
}

// Merge combines two PN-Counters
func (pn *PNCounter) Merge(other *PNCounter) {
    pn.p.Merge(other.p)
    pn.n.Merge(other.n)
}
```

**OR-Set (Observed-Remove Set):**

```go
// ORSet allows adding and removing elements
// Each add generates a unique tag; remove only affects observed tags
// This avoids the "add wins" vs "remove wins" problem
type ORSet struct {
    mu       sync.RWMutex
    nodeID   string
    counter  uint64
    elements map[interface{}]map[string]struct{}  // element -> set of tags
}

func NewORSet(nodeID string) *ORSet {
    return &ORSet{
        nodeID:   nodeID,
        elements: make(map[interface{}]map[string]struct{}),
    }
}

// Add inserts an element with a unique tag
func (s *ORSet) Add(element interface{}) {
    s.mu.Lock()
    defer s.mu.Unlock()

    // Generate unique tag
    s.counter++
    tag := fmt.Sprintf("%s:%d", s.nodeID, s.counter)

    if s.elements[element] == nil {
        s.elements[element] = make(map[string]struct{})
    }
    s.elements[element][tag] = struct{}{}
}

// Remove deletes an element by removing all its tags
func (s *ORSet) Remove(element interface{}) {
    s.mu.Lock()
    defer s.mu.Unlock()

    // Remove all tags we can see
    delete(s.elements, element)
}

// Contains checks if an element exists
func (s *ORSet) Contains(element interface{}) bool {
    s.mu.RLock()
    defer s.mu.RUnlock()

    tags := s.elements[element]
    return len(tags) > 0
}

// Elements returns all elements in the set
func (s *ORSet) Elements() []interface{} {
    s.mu.RLock()
    defer s.mu.RUnlock()

    var result []interface{}
    for elem, tags := range s.elements {
        if len(tags) > 0 {
            result = append(result, elem)
        }
    }
    return result
}

// Merge combines two OR-Sets
func (s *ORSet) Merge(other *ORSet) {
    other.mu.RLock()
    otherElements := make(map[interface{}]map[string]struct{})
    for elem, tags := range other.elements {
        otherElements[elem] = make(map[string]struct{})
        for tag := range tags {
            otherElements[elem][tag] = struct{}{}
        }
    }
    other.mu.RUnlock()

    s.mu.Lock()
    defer s.mu.Unlock()

    for elem, otherTags := range otherElements {
        if s.elements[elem] == nil {
            s.elements[elem] = make(map[string]struct{})
        }
        for tag := range otherTags {
            s.elements[elem][tag] = struct{}{}
        }
    }
}
```

**LWW-Element-Set (Last-Writer-Wins Element Set):**

```go
// LWWSet uses timestamps to resolve add/remove conflicts
type LWWSet struct {
    mu      sync.RWMutex
    nodeID  string
    adds    map[interface{}]int64  // element -> timestamp of add
    removes map[interface{}]int64  // element -> timestamp of remove
    bias    string                 // "add" or "remove" for ties
}

func NewLWWSet(nodeID string, bias string) *LWWSet {
    if bias != "add" && bias != "remove" {
        bias = "add"  // Default: add wins ties
    }
    return &LWWSet{
        nodeID:  nodeID,
        adds:    make(map[interface{}]int64),
        removes: make(map[interface{}]int64),
        bias:    bias,
    }
}

// Add inserts an element with current timestamp
func (s *LWWSet) Add(element interface{}, timestamp int64) {
    s.mu.Lock()
    defer s.mu.Unlock()

    if timestamp > s.adds[element] {
        s.adds[element] = timestamp
    }
}

// Remove marks an element as removed with current timestamp
func (s *LWWSet) Remove(element interface{}, timestamp int64) {
    s.mu.Lock()
    defer s.mu.Unlock()

    if timestamp > s.removes[element] {
        s.removes[element] = timestamp
    }
}

// Contains checks if an element exists (add timestamp > remove timestamp)
func (s *LWWSet) Contains(element interface{}) bool {
    s.mu.RLock()
    defer s.mu.RUnlock()

    addTs := s.adds[element]
    removeTs := s.removes[element]

    if addTs > removeTs {
        return true
    }
    if removeTs > addTs {
        return false
    }
    // Tie: use bias
    return s.bias == "add"
}

// Elements returns all elements currently in the set
func (s *LWWSet) Elements() []interface{} {
    s.mu.RLock()
    defer s.mu.RUnlock()

    var result []interface{}
    for elem := range s.adds {
        addTs := s.adds[elem]
        removeTs := s.removes[elem]

        if addTs > removeTs || (addTs == removeTs && s.bias == "add") {
            result = append(result, elem)
        }
    }
    return result
}

// Merge combines two LWW-Sets
func (s *LWWSet) Merge(other *LWWSet) {
    other.mu.RLock()
    otherAdds := make(map[interface{}]int64)
    otherRemoves := make(map[interface{}]int64)
    for k, v := range other.adds {
        otherAdds[k] = v
    }
    for k, v := range other.removes {
        otherRemoves[k] = v
    }
    other.mu.RUnlock()

    s.mu.Lock()
    defer s.mu.Unlock()

    for elem, ts := range otherAdds {
        if ts > s.adds[elem] {
            s.adds[elem] = ts
        }
    }
    for elem, ts := range otherRemoves {
        if ts > s.removes[elem] {
            s.removes[elem] = ts
        }
    }
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│              CONFLICT RESOLUTION ARCHITECTURE                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    CLIENT LAYER                          │   │
│  │   • Tracks read context (vector clock / DVV)            │   │
│  │   • Sends context with writes                           │   │
│  │   • Handles sibling presentation/resolution             │   │
│  └───────────────────────────┬─────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                  COORDINATOR NODE                        │   │
│  │   • Routes requests to replicas                         │   │
│  │   • Collects responses                                  │   │
│  │   • May perform read-repair                             │   │
│  └───────────────────────────┬─────────────────────────────┘   │
│                              │                                  │
│              ┌───────────────┼───────────────┐                 │
│              ▼               ▼               ▼                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │  Replica A   │  │  Replica B   │  │  Replica C   │         │
│  │              │  │              │  │              │         │
│  │ ┌──────────┐ │  │ ┌──────────┐ │  │ ┌──────────┐ │         │
│  │ │  Store   │ │  │ │  Store   │ │  │ │  Store   │ │         │
│  │ │ + DVV/VC │ │  │ │ + DVV/VC │ │  │ │ + DVV/VC │ │         │
│  │ └──────────┘ │  │ └──────────┘ │  │ └──────────┘ │         │
│  └──────────────┘  └──────────────┘  └──────────────┘         │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              ANTI-ENTROPY / SYNC LAYER                   │   │
│  │   • Merkle tree comparison                              │   │
│  │   • Streaming state differences                         │   │
│  │   • Merge on sync                                       │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Write Flow:                                                    │
│  1. Client sends (key, value, context) to coordinator          │
│  2. Coordinator forwards to N replicas                         │
│  3. Each replica:                                               │
│     a. Compares context with existing value(s)                 │
│     b. Prunes dominated siblings                               │
│     c. Adds new value (may create sibling)                     │
│  4. Returns ACK after W replicas confirm                       │
│                                                                 │
│  Read Flow:                                                     │
│  1. Client requests key from coordinator                       │
│  2. Coordinator queries R replicas                             │
│  3. Coordinator merges responses:                              │
│     a. If values agree: return single value + context          │
│     b. If siblings exist: return all + merged context          │
│  4. Optional: trigger read-repair if replicas disagree         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Strategy | Data Safety | Read Complexity | Write Complexity | Storage | Best For |
|----------|-------------|-----------------|------------------|---------|----------|
| **LWW** | Low | Simple | Simple | Low | Caches, last-value-matters |
| **Vector Clocks** | High | Complex (siblings) | Moderate | Medium | Conflict detection |
| **DVV** | High | Complex (siblings) | Higher | Medium | High-write workloads |
| **CRDTs** | High | Simple | Simple | Varies | Specific data types |
| **App Merge** | High | Moderate | Simple | Low | Domain-specific logic |
| **Strong Consistency** | Perfect | Simple | High (coordination) | Low | Financial, inventory |

**Resolution timing tradeoffs:**

| When | Approach | Advantage | Disadvantage |
|------|----------|-----------|--------------|
| Write-time | LWW, CRDTs | Simple reads, no siblings | May lose data or limit operations |
| Read-time | Siblings + app merge | No data loss | Complex reads, app must handle |
| Background | Anti-entropy | Doesn't block requests | Temporary inconsistency |
| User intervention | Show conflict UI | Perfect resolution | Bad UX, may never resolve |

**Clock choice tradeoffs:**

| Clock Type | Conflict Detection | Size | Ordering Accuracy |
|------------|-------------------|------|-------------------|
| Wall clock (LWW) | No | 8 bytes | Depends on sync |
| Lamport clock | No (total order) | 8 bytes | Logical only |
| Vector clock | Yes | O(nodes) | Causal |
| HLC | Yes | 12 bytes | Causal + approximate wall |

---

## 📝 Summary

Conflicts are inevitable in distributed systems that prioritize availability. The key insights:

1. **Detection vs Resolution**: Vector clocks detect conflicts; LWW/CRDTs/app logic resolves them.

2. **No one-size-fits-all**: LWW works for caches; siblings work for shopping carts; CRDTs work for counters and sets.

3. **Design to minimize conflicts**: Partition by user, use unique IDs, prefer append-only operations.

4. **Make conflicts visible**: Log them, measure them, alert on high rates they may indicate design problems.

5. **CRDTs eliminate conflicts by design**: If your data fits a CRDT, use one.

6. **Strong consistency prevents conflicts entirely**: If you can afford the coordination cost, avoid the problem.

The best conflict resolution strategy depends on your data semantics, consistency requirements, and what "correct" means for your application. Often the answer is "design the system so conflicts are rare and their resolution is obvious."

---

## ❓ Questions to Think About

1. **Your e-commerce system uses LWW for product prices. Two operators update the same product's price at nearly the same time one meant to raise it (flash sale ended), one meant to lower it (competitor match). How could this go wrong, and what alternative would you propose?**

   *This question explores the danger of LWW for data where the semantic intent matters. LWW might pick the wrong price based on clock skew, not business intent. Alternatives include optimistic locking (version-based updates), operational approach (apply price changes as deltas), or requiring consensus for critical fields.*

2. **A collaborative document editor uses CRDTs for the text. Users can write simultaneously without conflicts. But how would you handle formatting (bold, italic) that overlaps with concurrent text insertions?**

   *This highlights that CRDTs solve merge convergence but not necessarily semantic correctness. Formatting ranges need special handling probably storing formatting as character-level attributes or using RGA (Replicated Growable Array) with formatting marks. The deeper question is what "correct" means for overlapping formats.*

3. **Your system uses vector clocks and returns siblings on conflict. In production, you discover some keys have accumulated hundreds of siblings over weeks. How did this happen, and how do you fix it?**

   *Sibling explosion often happens when applications read without context, or when read-repair is disabled, or when writes happen faster than resolution. Fixes include DVV (to track causality precisely), automatic resolution after N siblings, background compaction jobs, or identifying and fixing the application code that doesn't resolve conflicts.*

4. **You're building a distributed counter for website views. Why can't you just use a regular integer and resolve conflicts with MAX?**

   *MAX loses increments: if replica A has 100 and increments to 101, and replica B also has 100 and increments to 101, MAX gives 101 but correct answer is 102. This is why G-Counter exists it tracks increments per node and sums them, making concurrent increments additive.*

5. **A banking system needs to track account balances across multiple datacenters. Could you use a CRDT for this? What are the limitations?**

   *PN-Counter (increment/decrement CRDT) can track balance changes, but it can't enforce constraints like "balance >= 0" because that requires coordination. CRDTs guarantee convergence, not invariants. For banking, you typically need strong consistency for debits (to prevent overdraft) but could use CRDTs for incrementing operations like deposits or loyalty points.*

6. **In a geo-distributed system, you notice that conflicts are rare (0.01%) but their resolution is causing significant p99 latency spikes. Why might this be, and what would you investigate?**

   *Conflicts might trigger expensive operations: reading multiple siblings from disk, running merge logic, writing back resolved values, or triggering read-repair across regions. Investigate: sibling count distribution, merge function complexity, whether conflict resolution blocks reads, and whether anti-entropy is competing with foreground traffic.*

7. **Your team debates whether to implement conflict resolution in the database layer or the application layer. What factors would influence this decision?**

   *Database layer: uniform policy, simpler applications, but limited to generic strategies (LWW, siblings). Application layer: domain-specific merges (shopping cart union), but every application must implement correctly. Middle ground: database detects and stores conflicts, application provides resolution function. Consider: team expertise, data diversity, how critical correct resolution is, and how often conflicts occur.*

8. **Why do version vectors track replicas while vector clocks track clients? What problems does each approach solve?**

   *Client-based vector clocks: track every client's causality, can grow unbounded (millions of clients). Replica-based version vectors: fixed size (number of replicas), but lose fine-grained client causality. Version vectors work because what matters for conflict detection is which replica versions contributed to a value, not which client wrote it. Trade-off is precision vs. scalability.*

9. **An OR-Set allows adding and removing elements without conflict. But what happens if the same element is added, removed, and added again at different times? Trace through the semantics.**

   *Each add creates a unique tag. Remove deletes all observed tags. Second add creates a new tag. Final state: element present (with the new tag). This is "add-wins" semantics any add not yet observed by a remove survives. Trace through: (1) add creates tag T1, (2) remove at replica A deletes T1, (3) add at replica B creates T2, (4) merge: T2 survives → element present. The subtle part is if remove only saw T1, it doesn't affect T2.*

10. **You're designing a conflict resolution strategy for a distributed cache. The cache has a TTL of 5 minutes. Does this change your approach compared to persistent storage?**

    *Short TTL means conflicts resolve naturally through expiration. LWW becomes more acceptable worst case, stale data lives 5 minutes. You might skip vector clocks entirely and use wall-clock timestamps with NTP sync (typically <100ms error). For persistent storage, a 100ms ordering error matters; for a 5-minute cache, it's negligible. The question tests understanding that conflict resolution requirements depend on data semantics and lifetime.*

---

**Next Module: [Module 13 - Horizontal vs Vertical Scaling](/output/blogs/distributed-systems-course/13-horizontal-vertical-scaling.md)**

**Previous Module: [Module 11 - Apache Kafka Deep Dive](/output/blogs/distributed-systems-course/11-kafka-deep-dive.md)**
