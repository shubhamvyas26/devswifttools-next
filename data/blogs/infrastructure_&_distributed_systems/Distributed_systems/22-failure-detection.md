---
title: "Failure Detection in Distributed Systems"
description: "Heartbeat mechanisms, timeouts, gossip-based detection, and designing for partial failures."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["failure-detection", "fault-tolerance", "gossip-protocol", "availability"]
date: "2024-02-22"
author: "DevSwiftTools"
readtime: "40"
---

# Module 22: Failure Detection

---

## 🔥 The Problem

We're running a distributed database cluster with 50 nodes. Node 17 stops responding. The cluster needs to decide: Is node 17 dead (crashed, power failure, hardware issue)? Or is it just slow (garbage collection pause, CPU overload)? Or is it unreachable (network switch failure, cable unplugged)?

**The decision matters:**

If we declare node 17 dead prematurely (false positive):
- We trigger expensive data rebalancing moving 200GB across the network
- We reduce cluster capacity while rebalancing
- Node 17 comes back 3 seconds later, now we have split-brain potential
- We've wasted resources and possibly caused an outage

If we fail to detect that node 17 is actually dead (false negative):
- Client requests to node 17's data timeout for minutes
- Replication falls behind, risking data loss
- Other nodes keep waiting for acknowledgments that never come
- Users experience degraded service

**The fundamental impossibility:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│                THE DETECTION IMPOSSIBILITY                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│   Node A sends request to Node B, gets no response.                     │
│                                                                          │
│   Possible reasons (we cannot distinguish):                             │
│                                                                          │
│   1. Node B crashed                                                      │
│      ┌────────┐         ┌────────┐                                      │
│      │ Node A │────────►│ Node B │ ✗                                    │
│      └────────┘         └────────┘                                      │
│                                                                          │
│   2. Network partition (A→B path broken)                                │
│      ┌────────┐    X    ┌────────┐                                      │
│      │ Node A │────X───►│ Node B │ ✓ (B is fine, just can't reach)     │
│      └────────┘    X    └────────┘                                      │
│                                                                          │
│   3. Node B is slow (GC pause, high load)                               │
│      ┌────────┐         ┌────────┐                                      │
│      │ Node A │────────►│ Node B │ ⏳ (will respond eventually)         │
│      └────────┘         └────────┘                                      │
│                                                                          │
│   4. Response lost on the way back                                      │
│      ┌────────┐    X    ┌────────┐                                      │
│      │ Node A │◄───X────│ Node B │ ✓ (B processed it, A doesn't know)  │
│      └────────┘    X    └────────┘                                      │
│                                                                          │
│   5. Request was never received                                          │
│      ┌────────┐    X    ┌────────┐                                      │
│      │ Node A │───X────►│ Node B │ ✓ (B is waiting, didn't get request)│
│      └────────┘    X    └────────┘                                      │
│                                                                          │
│   All five scenarios look identical from A's perspective:               │
│   "I sent something, I got nothing back."                               │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

**Real-world failure scenarios we've encountered:**

| Scenario | Duration | Detection challenge |
|----------|----------|---------------------|
| JVM GC pause | 2-30 seconds | Looks like crash, but node recovers |
| Network switch reboot | 30-90 seconds | Partial connectivity during reboot |
| Kernel panic | Instant | Clean failure, but no graceful shutdown |
| Disk I/O stall | 1-300 seconds | Node "alive" but can't serve requests |
| CPU throttling | Varies | Responds, but 10x slower |
| Memory pressure | Minutes | OOM killer may or may not kill process |

---

## 💡 Inspiration

Failure detection has been studied since the early days of distributed computing.

**1982: Fischer, Lynch, Paterson (FLP Impossibility)**
Proved that in an asynchronous system where messages can be delayed indefinitely, it's impossible to distinguish a slow process from a crashed one. This fundamental result shaped all subsequent failure detection research.

**1996: Unreliable Failure Detectors (Chandra & Toueg)**
Introduced the concept of failure detector abstractions with two properties:
- **Completeness**: Eventually every crashed process is detected
- **Accuracy**: No alive process is falsely detected as crashed

They proved you can't have both perfectly in an asynchronous system, but you can build useful systems with imperfect detectors.

**1998: Phi Accrual Failure Detector (Hayashibara et al.)**
Instead of binary alive/dead decisions, outputs a "suspicion level" (phi value). Application chooses its threshold based on tolerance for false positives.

**2002: SWIM Protocol**
Scalable Weakly-consistent Infection-style Membership protocol. Combines failure detection with membership propagation using gossip, achieving O(1) per-node message overhead.

**Evolution of detection strategies:**

| Era | Approach | Limitation |
|-----|----------|------------|
| 1980s | Fixed timeouts | One size doesn't fit all |
| 1990s | Adaptive timeouts | Still binary decision |
| 2000s | Phi accrual | Requires calibration |
| 2010s | SWIM/gossip | Eventually consistent membership |
| 2020s | ML-based | Requires training data, black box |

**Key insight from this history**: There is no perfect failure detector. We must choose our tradeoffs fast detection with more false positives, or slow detection with more false negatives.

---

## 🛠️ The Solution

Failure detection mechanisms range from simple heartbeats to sophisticated probabilistic protocols.

### Overview

| Approach | How it works | Tradeoff |
|----------|--------------|----------|
| Fixed timeout | Declare dead after N seconds of silence | Simple but inflexible |
| Heartbeat + threshold | Dead after K missed heartbeats | More robust, still fixed |
| Phi accrual | Suspicion level based on statistics | Adaptive, more complex |
| SWIM | Peer-to-peer probing with gossip | Scalable, eventually consistent |
| Hierarchical | Monitors organized in tree | Single points of failure |

### Detection Properties

| Property | Description |
|----------|-------------|
| Strong completeness | Every crashed node is eventually detected by every alive node |
| Weak completeness | Every crashed node is eventually detected by at least one alive node |
| Strong accuracy | No alive node is ever suspected |
| Weak accuracy | At least one alive node is never suspected |
| Eventual strong accuracy | After some time, no alive node is suspected |

Perfect failure detectors (strong completeness + strong accuracy) are impossible in asynchronous systems. Practical systems use eventually perfect detectors.

---

## 🔍 Detailed Explanation

### Basic Heartbeat Detection

The simplest approach: nodes send periodic "I'm alive" messages.

```go
package failuredetection

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// NodeStatus represents the health state of a monitored node.
type NodeStatus int

const (
    StatusUnknown NodeStatus = iota
    StatusAlive
    StatusSuspect  // Haven't heard recently, but not yet declared dead
    StatusDead
)

func (s NodeStatus) String() string {
    switch s {
    case StatusAlive:
        return "ALIVE"
    case StatusSuspect:
        return "SUSPECT"
    case StatusDead:
        return "DEAD"
    default:
        return "UNKNOWN"
    }
}

// Node represents a monitored node in the cluster.
type Node struct {
    ID            string
    Address       string
    Status        NodeStatus
    LastHeartbeat time.Time
    MissedCount   int

    // Metadata for smarter decisions
    AverageLatency time.Duration
    JoinedAt       time.Time
}

// HeartbeatDetector implements basic heartbeat-based failure detection.
type HeartbeatDetector struct {
    mu sync.RWMutex

    nodes map[string]*Node

    // Configuration
    heartbeatInterval time.Duration // How often nodes should send heartbeats
    suspectThreshold  int           // Missed heartbeats before suspect
    deadThreshold     int           // Missed heartbeats before dead

    // Callbacks
    onStatusChange func(nodeID string, oldStatus, newStatus NodeStatus)

    // Control
    stopCh chan struct{}
    wg     sync.WaitGroup
}

type HeartbeatConfig struct {
    HeartbeatInterval time.Duration
    SuspectThreshold  int // e.g., 3 missed heartbeats = suspect
    DeadThreshold     int // e.g., 5 missed heartbeats = dead
}

func DefaultHeartbeatConfig() HeartbeatConfig {
    return HeartbeatConfig{
        HeartbeatInterval: 1 * time.Second,
        SuspectThreshold:  3,
        DeadThreshold:     5,
    }
}

func NewHeartbeatDetector(config HeartbeatConfig) *HeartbeatDetector {
    return &HeartbeatDetector{
        nodes:             make(map[string]*Node),
        heartbeatInterval: config.HeartbeatInterval,
        suspectThreshold:  config.SuspectThreshold,
        deadThreshold:     config.DeadThreshold,
        stopCh:            make(chan struct{}),
    }
}

// RegisterNode adds a node to be monitored.
func (d *HeartbeatDetector) RegisterNode(id, address string) {
    d.mu.Lock()
    defer d.mu.Unlock()

    d.nodes[id] = &Node{
        ID:            id,
        Address:       address,
        Status:        StatusAlive,
        LastHeartbeat: time.Now(),
        JoinedAt:      time.Now(),
    }
}

// UnregisterNode removes a node from monitoring.
func (d *HeartbeatDetector) UnregisterNode(id string) {
    d.mu.Lock()
    defer d.mu.Unlock()
    delete(d.nodes, id)
}

// RecordHeartbeat records a heartbeat from a node.
// Called when we receive a heartbeat message.
func (d *HeartbeatDetector) RecordHeartbeat(nodeID string, latency time.Duration) {
    d.mu.Lock()
    defer d.mu.Unlock()

    node, exists := d.nodes[nodeID]
    if !exists {
        return
    }

    oldStatus := node.Status
    node.LastHeartbeat = time.Now()
    node.MissedCount = 0

    // Update running average latency (exponential moving average)
    if node.AverageLatency == 0 {
        node.AverageLatency = latency
    } else {
        alpha := 0.2 // Weight for new observation
        node.AverageLatency = time.Duration(
            float64(node.AverageLatency)*(1-alpha) + float64(latency)*alpha,
        )
    }

    // Revive if was suspect/dead
    if node.Status != StatusAlive {
        node.Status = StatusAlive
        if d.onStatusChange != nil {
            go d.onStatusChange(nodeID, oldStatus, StatusAlive)
        }
    }
}

// Start begins the failure detection check loop.
func (d *HeartbeatDetector) Start(ctx context.Context) {
    d.wg.Add(1)
    go func() {
        defer d.wg.Done()
        d.checkLoop(ctx)
    }()
}

func (d *HeartbeatDetector) checkLoop(ctx context.Context) {
    // Check more frequently than heartbeat interval
    ticker := time.NewTicker(d.heartbeatInterval / 2)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-d.stopCh:
            return
        case <-ticker.C:
            d.checkAllNodes()
        }
    }
}

func (d *HeartbeatDetector) checkAllNodes() {
    d.mu.Lock()
    defer d.mu.Unlock()

    now := time.Now()

    for _, node := range d.nodes {
        elapsed := now.Sub(node.LastHeartbeat)
        missedIntervals := int(elapsed / d.heartbeatInterval)

        oldStatus := node.Status

        if missedIntervals >= d.deadThreshold {
            if node.Status != StatusDead {
                node.Status = StatusDead
                node.MissedCount = missedIntervals
                if d.onStatusChange != nil {
                    go d.onStatusChange(node.ID, oldStatus, StatusDead)
                }
            }
        } else if missedIntervals >= d.suspectThreshold {
            if node.Status == StatusAlive {
                node.Status = StatusSuspect
                node.MissedCount = missedIntervals
                if d.onStatusChange != nil {
                    go d.onStatusChange(node.ID, oldStatus, StatusSuspect)
                }
            }
        }
    }
}

// GetStatus returns the current status of a node.
func (d *HeartbeatDetector) GetStatus(nodeID string) NodeStatus {
    d.mu.RLock()
    defer d.mu.RUnlock()

    if node, exists := d.nodes[nodeID]; exists {
        return node.Status
    }
    return StatusUnknown
}

// GetAliveNodes returns IDs of all nodes considered alive.
func (d *HeartbeatDetector) GetAliveNodes() []string {
    d.mu.RLock()
    defer d.mu.RUnlock()

    var alive []string
    for id, node := range d.nodes {
        if node.Status == StatusAlive {
            alive = append(alive, id)
        }
    }
    return alive
}

// GetAllNodes returns status of all monitored nodes.
func (d *HeartbeatDetector) GetAllNodes() map[string]NodeStatus {
    d.mu.RLock()
    defer d.mu.RUnlock()

    result := make(map[string]NodeStatus)
    for id, node := range d.nodes {
        result[id] = node.Status
    }
    return result
}

// OnStatusChange registers a callback for status changes.
func (d *HeartbeatDetector) OnStatusChange(fn func(nodeID string, old, new NodeStatus)) {
    d.onStatusChange = fn
}

// Stop halts the detector.
func (d *HeartbeatDetector) Stop() {
    close(d.stopCh)
    d.wg.Wait()
}

// HeartbeatSender sends heartbeats to a monitor.
type HeartbeatSender struct {
    nodeID   string
    interval time.Duration
    sendFn   func() error
    stopCh   chan struct{}
}

func NewHeartbeatSender(nodeID string, interval time.Duration, sendFn func() error) *HeartbeatSender {
    return &HeartbeatSender{
        nodeID:   nodeID,
        interval: interval,
        sendFn:   sendFn,
        stopCh:   make(chan struct{}),
    }
}

func (s *HeartbeatSender) Start(ctx context.Context) {
    ticker := time.NewTicker(s.interval)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-s.stopCh:
            return
        case <-ticker.C:
            if err := s.sendFn(); err != nil {
                // Log error but keep trying
                fmt.Printf("heartbeat send failed: %v\n", err)
            }
        }
    }
}

func (s *HeartbeatSender) Stop() {
    close(s.stopCh)
}
```

### Phi Accrual Failure Detector

Instead of binary alive/dead, compute a continuous "suspicion level" based on heartbeat arrival statistics.

```go
package failuredetection

import (
    "math"
    "sync"
    "time"
)

// PhiAccrualDetector implements the Phi Accrual failure detector algorithm.
// Instead of "alive/dead", it outputs phi a suspicion level.
//
// phi = -log10(P(we're wrong to suspect failure))
//
// phi = 1  → 10% chance we're wrong (probably alive)
// phi = 3  → 0.1% chance we're wrong (suspicious)
// phi = 8  → 0.000001% chance we're wrong (almost certainly dead)
//
// Application chooses threshold based on tolerance for false positives.
type PhiAccrualDetector struct {
    mu sync.RWMutex

    // Per-node state
    nodes map[string]*PhiNodeState

    // Configuration
    threshold          float64       // Phi threshold to consider node dead
    minSamples         int           // Minimum samples before using statistics
    maxSamples         int           // Maximum samples to keep (sliding window)
    minStdDevMs        float64       // Minimum standard deviation in milliseconds
    firstHeartbeatMs   float64       // Assumed interval for first heartbeat
    acceptablePauseMs  float64       // Extra time to allow for pauses
}

// PhiNodeState tracks heartbeat history for a single node.
type PhiNodeState struct {
    // Heartbeat inter-arrival times (milliseconds)
    intervals []float64

    // Cached statistics
    mean   float64
    stdDev float64

    // Last heartbeat time
    lastHeartbeat time.Time
}

type PhiConfig struct {
    Threshold         float64 // e.g., 8.0 for conservative, 3.0 for aggressive
    MinSamples        int     // e.g., 5
    MaxSamples        int     // e.g., 200
    MinStdDevMs       float64 // e.g., 100ms
    FirstHeartbeatMs  float64 // e.g., 1000ms (expected first interval)
    AcceptablePauseMs float64 // e.g., 0 (extra allowance)
}

func DefaultPhiConfig() PhiConfig {
    return PhiConfig{
        Threshold:         8.0,
        MinSamples:        5,
        MaxSamples:        200,
        MinStdDevMs:       100,
        FirstHeartbeatMs:  1000,
        AcceptablePauseMs: 0,
    }
}

func NewPhiAccrualDetector(config PhiConfig) *PhiAccrualDetector {
    return &PhiAccrualDetector{
        nodes:             make(map[string]*PhiNodeState),
        threshold:         config.Threshold,
        minSamples:        config.MinSamples,
        maxSamples:        config.MaxSamples,
        minStdDevMs:       config.MinStdDevMs,
        firstHeartbeatMs:  config.FirstHeartbeatMs,
        acceptablePauseMs: config.AcceptablePauseMs,
    }
}

// RecordHeartbeat records a heartbeat arrival from a node.
func (d *PhiAccrualDetector) RecordHeartbeat(nodeID string) {
    d.mu.Lock()
    defer d.mu.Unlock()

    now := time.Now()

    state, exists := d.nodes[nodeID]
    if !exists {
        // First heartbeat from this node
        state = &PhiNodeState{
            lastHeartbeat: now,
        }
        d.nodes[nodeID] = state
        return
    }

    // Calculate interval since last heartbeat
    intervalMs := float64(now.Sub(state.lastHeartbeat).Milliseconds())
    state.lastHeartbeat = now

    // Add to sliding window
    state.intervals = append(state.intervals, intervalMs)
    if len(state.intervals) > d.maxSamples {
        state.intervals = state.intervals[1:]
    }

    // Recalculate statistics
    state.mean, state.stdDev = d.calculateStats(state.intervals)
}

func (d *PhiAccrualDetector) calculateStats(intervals []float64) (mean, stdDev float64) {
    n := len(intervals)
    if n == 0 {
        return d.firstHeartbeatMs, d.minStdDevMs
    }

    // Calculate mean
    var sum float64
    for _, v := range intervals {
        sum += v
    }
    mean = sum / float64(n)

    // Calculate standard deviation
    var sumSquaredDiff float64
    for _, v := range intervals {
        diff := v - mean
        sumSquaredDiff += diff * diff
    }
    stdDev = math.Sqrt(sumSquaredDiff / float64(n))

    // Enforce minimum stdDev to avoid division issues
    if stdDev < d.minStdDevMs {
        stdDev = d.minStdDevMs
    }

    return mean, stdDev
}

// Phi returns the current phi (suspicion level) for a node.
// Higher phi = more suspicious = more likely dead.
func (d *PhiAccrualDetector) Phi(nodeID string) float64 {
    d.mu.RLock()
    defer d.mu.RUnlock()

    state, exists := d.nodes[nodeID]
    if !exists {
        return 0 // Unknown node, no opinion
    }

    // Time since last heartbeat
    timeSinceMs := float64(time.Since(state.lastHeartbeat).Milliseconds())
    timeSinceMs -= d.acceptablePauseMs // Allow for acceptable pause

    if timeSinceMs < 0 {
        return 0 // Within acceptable pause
    }

    // Get distribution parameters
    mean := state.mean
    stdDev := state.stdDev

    // Use defaults if not enough samples
    if len(state.intervals) < d.minSamples {
        mean = d.firstHeartbeatMs
        stdDev = d.minStdDevMs
    }

    // Calculate phi using normal distribution
    return d.calculatePhi(timeSinceMs, mean, stdDev)
}

// calculatePhi computes phi value using normal distribution CDF.
//
// phi = -log10(1 - F((t - mean) / stdDev))
//
// where F is the standard normal CDF.
func (d *PhiAccrualDetector) calculatePhi(timeSinceMs, mean, stdDev float64) float64 {
    // Normalize: how many standard deviations above mean?
    y := (timeSinceMs - mean) / stdDev

    // P(delay > timeSinceMs) = 1 - CDF(y)
    // This is the probability that a healthy node would be this late
    p := 1.0 - normalCDF(y)

    // Clamp to avoid log(0)
    if p < 1e-16 {
        p = 1e-16
    }
    if p > 1.0 {
        p = 1.0
    }

    // phi = -log10(p)
    // Higher phi = lower probability of being alive
    return -math.Log10(p)
}

// normalCDF computes the cumulative distribution function
// for the standard normal distribution.
func normalCDF(x float64) float64 {
    // Using the complementary error function
    return 0.5 * math.Erfc(-x/math.Sqrt2)
}

// IsAlive returns true if phi is below the configured threshold.
func (d *PhiAccrualDetector) IsAlive(nodeID string) bool {
    return d.Phi(nodeID) < d.threshold
}

// GetSuspicionLevel returns a human-readable description of the suspicion level.
func (d *PhiAccrualDetector) GetSuspicionLevel(nodeID string) string {
    phi := d.Phi(nodeID)
    switch {
    case phi < 0.5:
        return "healthy"
    case phi < 1:
        return "slightly delayed"
    case phi < 2:
        return "mildly suspicious"
    case phi < 4:
        return "suspicious"
    case phi < 8:
        return "very suspicious"
    case phi < 12:
        return "probably dead"
    default:
        return "almost certainly dead"
    }
}

// GetAliveNodes returns all nodes with phi below threshold.
func (d *PhiAccrualDetector) GetAliveNodes() []string {
    d.mu.RLock()
    defer d.mu.RUnlock()

    var alive []string
    for nodeID := range d.nodes {
        if d.Phi(nodeID) < d.threshold {
            alive = append(alive, nodeID)
        }
    }
    return alive
}

// GetNodeStats returns statistics about a node's heartbeat pattern.
func (d *PhiAccrualDetector) GetNodeStats(nodeID string) (phi, mean, stdDev float64, samples int) {
    d.mu.RLock()
    defer d.mu.RUnlock()

    state, exists := d.nodes[nodeID]
    if !exists {
        return 0, 0, 0, 0
    }

    return d.Phi(nodeID), state.mean, state.stdDev, len(state.intervals)
}

// SetThreshold adjusts the phi threshold dynamically.
// Lower threshold = more aggressive (faster detection, more false positives).
// Higher threshold = more conservative (slower detection, fewer false positives).
func (d *PhiAccrualDetector) SetThreshold(threshold float64) {
    d.mu.Lock()
    defer d.mu.Unlock()
    d.threshold = threshold
}
```

### SWIM Protocol Implementation

Scalable membership with O(1) per-node message overhead.

```go
package failuredetection

import (
    "context"
    "encoding/json"
    "fmt"
    "math/rand"
    "sync"
    "time"
)

// SWIMDetector implements the SWIM (Scalable Weakly-consistent Infection-style Membership) protocol.
//
// Key ideas:
// 1. Each node periodically probes a random member with PING
// 2. If no ACK, ask K other members to probe (indirect ping)
// 3. If still no ACK, mark as suspect
// 4. Piggyback membership updates on all messages (gossip)
type SWIMDetector struct {
    mu sync.RWMutex

    // This node's identity
    localID   string
    localAddr string

    // Membership
    members     map[string]*SWIMMember
    incarnation uint64 // Our incarnation number for refuting suspicion

    // Configuration
    pingInterval   time.Duration // How often to probe
    pingTimeout    time.Duration // How long to wait for ACK
    indirectCount  int           // Number of indirect probes (K)
    suspectTimeout time.Duration // How long before suspect becomes dead

    // Communication
    transport SWIMTransport

    // Gossip dissemination
    gossipQueue []GossipEntry
    maxGossipQueue int

    // Callbacks
    onMemberJoin   func(memberID string)
    onMemberLeave  func(memberID string)
    onMemberUpdate func(memberID string, status MemberStatus)

    // Control
    stopCh chan struct{}
    wg     sync.WaitGroup
}

type SWIMMember struct {
    ID          string
    Address     string
    Status      MemberStatus
    Incarnation uint64    // Used to order updates
    SuspectTime time.Time // When suspicion started
    LastUpdated time.Time
}

type MemberStatus int

const (
    MemberAlive MemberStatus = iota
    MemberSuspect
    MemberDead
    MemberLeft // Graceful departure
)

func (s MemberStatus) String() string {
    switch s {
    case MemberAlive:
        return "ALIVE"
    case MemberSuspect:
        return "SUSPECT"
    case MemberDead:
        return "DEAD"
    case MemberLeft:
        return "LEFT"
    default:
        return "UNKNOWN"
    }
}

// GossipEntry represents membership information to disseminate.
type GossipEntry struct {
    MemberID    string
    Status      MemberStatus
    Incarnation uint64
    Address     string
    TTL         int // How many more times to gossip this
}

// SWIMTransport handles network communication.
type SWIMTransport interface {
    // Send sends a message and waits for response (with timeout).
    SendWithResponse(ctx context.Context, addr string, msg SWIMMessage) (*SWIMMessage, error)

    // SendAsync sends a message without waiting for response.
    SendAsync(addr string, msg SWIMMessage) error

    // Listen starts receiving messages, calls handler for each.
    Listen(handler func(msg SWIMMessage, from string) *SWIMMessage)

    // LocalAddr returns this node's address.
    LocalAddr() string
}

type SWIMMessage struct {
    Type        SWIMMessageType `json:"type"`
    FromID      string          `json:"from_id"`
    Incarnation uint64          `json:"incarnation"`
    TargetID    string          `json:"target_id,omitempty"`
    Gossip      []GossipEntry   `json:"gossip,omitempty"`
}

type SWIMMessageType int

const (
    MsgPing SWIMMessageType = iota
    MsgAck
    MsgPingReq // Indirect ping request
    MsgIndirectAck
)

type SWIMConfig struct {
    PingInterval   time.Duration
    PingTimeout    time.Duration
    IndirectCount  int
    SuspectTimeout time.Duration
    MaxGossipQueue int
}

func DefaultSWIMConfig() SWIMConfig {
    return SWIMConfig{
        PingInterval:   1 * time.Second,
        PingTimeout:    500 * time.Millisecond,
        IndirectCount:  3,
        SuspectTimeout: 5 * time.Second,
        MaxGossipQueue: 100,
    }
}

func NewSWIMDetector(localID string, transport SWIMTransport, config SWIMConfig) *SWIMDetector {
    return &SWIMDetector{
        localID:        localID,
        localAddr:      transport.LocalAddr(),
        members:        make(map[string]*SWIMMember),
        pingInterval:   config.PingInterval,
        pingTimeout:    config.PingTimeout,
        indirectCount:  config.IndirectCount,
        suspectTimeout: config.SuspectTimeout,
        maxGossipQueue: config.MaxGossipQueue,
        transport:      transport,
        stopCh:         make(chan struct{}),
    }
}

// Start begins the SWIM protocol.
func (d *SWIMDetector) Start(ctx context.Context) {
    // Start listening for messages
    d.transport.Listen(d.handleMessage)

    // Start probe loop
    d.wg.Add(1)
    go func() {
        defer d.wg.Done()
        d.probeLoop(ctx)
    }()

    // Start suspect timeout checker
    d.wg.Add(1)
    go func() {
        defer d.wg.Done()
        d.suspectChecker(ctx)
    }()
}

// Join adds seed members to bootstrap the cluster.
func (d *SWIMDetector) Join(seeds []string) error {
    for _, addr := range seeds {
        // Send ping to learn about the cluster
        ctx, cancel := context.WithTimeout(context.Background(), d.pingTimeout)
        msg := SWIMMessage{
            Type:        MsgPing,
            FromID:      d.localID,
            Incarnation: d.incarnation,
        }

        resp, err := d.transport.SendWithResponse(ctx, addr, msg)
        cancel()

        if err != nil {
            continue // Try next seed
        }

        // Add responding node
        d.mu.Lock()
        d.members[resp.FromID] = &SWIMMember{
            ID:          resp.FromID,
            Address:     addr,
            Status:      MemberAlive,
            Incarnation: resp.Incarnation,
            LastUpdated: time.Now(),
        }
        d.mu.Unlock()

        // Process any gossip in response
        d.processGossip(resp.Gossip)
    }

    return nil
}

func (d *SWIMDetector) probeLoop(ctx context.Context) {
    ticker := time.NewTicker(d.pingInterval)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-d.stopCh:
            return
        case <-ticker.C:
            d.probeRandomMember(ctx)
        }
    }
}

func (d *SWIMDetector) probeRandomMember(ctx context.Context) {
    // Get list of alive/suspect members to probe
    d.mu.RLock()
    var candidates []*SWIMMember
    for _, m := range d.members {
        if m.Status != MemberDead && m.Status != MemberLeft {
            candidates = append(candidates, m)
        }
    }
    d.mu.RUnlock()

    if len(candidates) == 0 {
        return
    }

    // Pick random member
    target := candidates[rand.Intn(len(candidates))]

    // Direct ping
    d.mu.RLock()
    gossip := d.getGossipEntries(5) // Piggyback up to 5 gossip entries
    d.mu.RUnlock()

    msg := SWIMMessage{
        Type:        MsgPing,
        FromID:      d.localID,
        Incarnation: d.incarnation,
        Gossip:      gossip,
    }

    pingCtx, cancel := context.WithTimeout(ctx, d.pingTimeout)
    resp, err := d.transport.SendWithResponse(pingCtx, target.Address, msg)
    cancel()

    if err == nil {
        // Got ACK, process and return
        d.processGossip(resp.Gossip)
        d.markAlive(target.ID, resp.Incarnation)
        return
    }

    // Direct ping failed, try indirect
    d.indirectProbe(ctx, target)
}

func (d *SWIMDetector) indirectProbe(ctx context.Context, target *SWIMMember) {
    d.mu.RLock()
    var helpers []*SWIMMember
    for _, m := range d.members {
        if m.ID != target.ID && m.ID != d.localID &&
            m.Status == MemberAlive {
            helpers = append(helpers, m)
        }
    }
    d.mu.RUnlock()

    // Shuffle and take up to K helpers
    rand.Shuffle(len(helpers), func(i, j int) {
        helpers[i], helpers[j] = helpers[j], helpers[i]
    })
    if len(helpers) > d.indirectCount {
        helpers = helpers[:d.indirectCount]
    }

    if len(helpers) == 0 {
        d.markSuspect(target.ID)
        return
    }

    // Ask helpers to ping target
    resultCh := make(chan bool, len(helpers))
    var wg sync.WaitGroup

    for _, helper := range helpers {
        wg.Add(1)
        go func(h *SWIMMember) {
            defer wg.Done()

            msg := SWIMMessage{
                Type:     MsgPingReq,
                FromID:   d.localID,
                TargetID: target.ID,
            }

            reqCtx, cancel := context.WithTimeout(ctx, d.pingTimeout*2)
            resp, err := d.transport.SendWithResponse(reqCtx, h.Address, msg)
            cancel()

            if err == nil && resp.Type == MsgIndirectAck {
                resultCh <- true
            }
        }(helper)
    }

    // Wait for results or timeout
    go func() {
        wg.Wait()
        close(resultCh)
    }()

    // If any helper got a response, target is alive
    select {
    case gotAck := <-resultCh:
        if gotAck {
            d.markAlive(target.ID, 0) // We don't know new incarnation
            return
        }
    case <-time.After(d.pingTimeout * 2):
        // Timeout
    }

    // No indirect ACKs received, mark suspect
    d.markSuspect(target.ID)
}

func (d *SWIMDetector) markAlive(memberID string, incarnation uint64) {
    d.mu.Lock()
    defer d.mu.Unlock()

    member, exists := d.members[memberID]
    if !exists {
        return
    }

    // Only update if newer incarnation or currently suspect/dead
    if incarnation > member.Incarnation ||
        (incarnation == member.Incarnation && member.Status != MemberAlive) {

        oldStatus := member.Status
        member.Status = MemberAlive
        if incarnation > 0 {
            member.Incarnation = incarnation
        }
        member.LastUpdated = time.Now()

        if oldStatus != MemberAlive {
            d.queueGossip(GossipEntry{
                MemberID:    memberID,
                Status:      MemberAlive,
                Incarnation: member.Incarnation,
                Address:     member.Address,
                TTL:         3,
            })

            if d.onMemberUpdate != nil {
                go d.onMemberUpdate(memberID, MemberAlive)
            }
        }
    }
}

func (d *SWIMDetector) markSuspect(memberID string) {
    d.mu.Lock()
    defer d.mu.Unlock()

    member, exists := d.members[memberID]
    if !exists || member.Status != MemberAlive {
        return
    }

    member.Status = MemberSuspect
    member.SuspectTime = time.Now()
    member.LastUpdated = time.Now()

    d.queueGossip(GossipEntry{
        MemberID:    memberID,
        Status:      MemberSuspect,
        Incarnation: member.Incarnation,
        Address:     member.Address,
        TTL:         3,
    })

    if d.onMemberUpdate != nil {
        go d.onMemberUpdate(memberID, MemberSuspect)
    }
}

func (d *SWIMDetector) markDead(memberID string) {
    d.mu.Lock()
    defer d.mu.Unlock()

    member, exists := d.members[memberID]
    if !exists || member.Status == MemberDead {
        return
    }

    member.Status = MemberDead
    member.LastUpdated = time.Now()

    d.queueGossip(GossipEntry{
        MemberID:    memberID,
        Status:      MemberDead,
        Incarnation: member.Incarnation,
        Address:     member.Address,
        TTL:         3,
    })

    if d.onMemberLeave != nil {
        go d.onMemberLeave(memberID)
    }
}

func (d *SWIMDetector) suspectChecker(ctx context.Context) {
    ticker := time.NewTicker(d.suspectTimeout / 2)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-d.stopCh:
            return
        case <-ticker.C:
            d.checkSuspects()
        }
    }
}

func (d *SWIMDetector) checkSuspects() {
    d.mu.RLock()
    var toKill []string
    for id, m := range d.members {
        if m.Status == MemberSuspect &&
            time.Since(m.SuspectTime) > d.suspectTimeout {
            toKill = append(toKill, id)
        }
    }
    d.mu.RUnlock()

    for _, id := range toKill {
        d.markDead(id)
    }
}

func (d *SWIMDetector) handleMessage(msg SWIMMessage, from string) *SWIMMessage {
    // Process any piggybacked gossip
    d.processGossip(msg.Gossip)

    switch msg.Type {
    case MsgPing:
        // Reply with ACK
        d.mu.RLock()
        gossip := d.getGossipEntries(5)
        d.mu.RUnlock()

        return &SWIMMessage{
            Type:        MsgAck,
            FromID:      d.localID,
            Incarnation: d.incarnation,
            Gossip:      gossip,
        }

    case MsgPingReq:
        // Forward ping to target
        go func() {
            d.mu.RLock()
            target, exists := d.members[msg.TargetID]
            d.mu.RUnlock()

            if !exists {
                return
            }

            ctx, cancel := context.WithTimeout(context.Background(), d.pingTimeout)
            pingMsg := SWIMMessage{
                Type:   MsgPing,
                FromID: d.localID,
            }

            resp, err := d.transport.SendWithResponse(ctx, target.Address, pingMsg)
            cancel()

            if err == nil {
                // Send indirect ACK back to requester
                d.transport.SendAsync(from, SWIMMessage{
                    Type:        MsgIndirectAck,
                    FromID:      d.localID,
                    TargetID:    msg.TargetID,
                    Incarnation: resp.Incarnation,
                })
            }
        }()
        return nil

    default:
        return nil
    }
}

func (d *SWIMDetector) processGossip(entries []GossipEntry) {
    for _, entry := range entries {
        d.mu.Lock()
        member, exists := d.members[entry.MemberID]

        if !exists && entry.Status != MemberDead && entry.Status != MemberLeft {
            // New member
            d.members[entry.MemberID] = &SWIMMember{
                ID:          entry.MemberID,
                Address:     entry.Address,
                Status:      entry.Status,
                Incarnation: entry.Incarnation,
                LastUpdated: time.Now(),
            }
            d.mu.Unlock()

            if d.onMemberJoin != nil {
                go d.onMemberJoin(entry.MemberID)
            }
            continue
        }

        if !exists {
            d.mu.Unlock()
            continue
        }

        // Update existing member if gossip is newer
        if entry.Incarnation > member.Incarnation ||
            (entry.Incarnation == member.Incarnation && entry.Status > member.Status) {
            // Status ordering: Alive < Suspect < Dead
            oldStatus := member.Status
            member.Status = entry.Status
            member.Incarnation = entry.Incarnation
            member.LastUpdated = time.Now()

            if entry.Status == MemberSuspect {
                member.SuspectTime = time.Now()
            }

            d.mu.Unlock()

            if oldStatus != entry.Status {
                if entry.Status == MemberDead && d.onMemberLeave != nil {
                    go d.onMemberLeave(entry.MemberID)
                } else if d.onMemberUpdate != nil {
                    go d.onMemberUpdate(entry.MemberID, entry.Status)
                }
            }
        } else {
            d.mu.Unlock()
        }
    }
}

func (d *SWIMDetector) queueGossip(entry GossipEntry) {
    d.gossipQueue = append(d.gossipQueue, entry)
    if len(d.gossipQueue) > d.maxGossipQueue {
        d.gossipQueue = d.gossipQueue[1:]
    }
}

func (d *SWIMDetector) getGossipEntries(count int) []GossipEntry {
    if len(d.gossipQueue) == 0 {
        return nil
    }

    if count > len(d.gossipQueue) {
        count = len(d.gossipQueue)
    }

    result := make([]GossipEntry, count)
    copy(result, d.gossipQueue[:count])

    // Decrement TTL
    var remaining []GossipEntry
    for _, e := range d.gossipQueue {
        e.TTL--
        if e.TTL > 0 {
            remaining = append(remaining, e)
        }
    }
    d.gossipQueue = remaining

    return result
}

// RefuteSuspicion increments our incarnation to refute being suspected.
func (d *SWIMDetector) RefuteSuspicion() {
    d.mu.Lock()
    d.incarnation++
    d.queueGossip(GossipEntry{
        MemberID:    d.localID,
        Status:      MemberAlive,
        Incarnation: d.incarnation,
        Address:     d.localAddr,
        TTL:         5, // More aggressive propagation
    })
    d.mu.Unlock()
}

// GetMembers returns current membership.
func (d *SWIMDetector) GetMembers() []SWIMMember {
    d.mu.RLock()
    defer d.mu.RUnlock()

    result := make([]SWIMMember, 0, len(d.members))
    for _, m := range d.members {
        result = append(result, *m)
    }
    return result
}

// GetAliveMembers returns only alive members.
func (d *SWIMDetector) GetAliveMembers() []string {
    d.mu.RLock()
    defer d.mu.RUnlock()

    var alive []string
    for id, m := range d.members {
        if m.Status == MemberAlive {
            alive = append(alive, id)
        }
    }
    return alive
}

// Stop halts the SWIM protocol.
func (d *SWIMDetector) Stop() {
    close(d.stopCh)
    d.wg.Wait()
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    FAILURE DETECTION ARCHITECTURE                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                    HEARTBEAT MODEL (Centralized)                     │   │
│   │                                                                      │   │
│   │       ┌────────┐ heartbeat  ┌────────────┐                          │   │
│   │       │ Node A │───────────►│            │                          │   │
│   │       └────────┘            │            │                          │   │
│   │       ┌────────┐ heartbeat  │  Monitor   │                          │   │
│   │       │ Node B │───────────►│  Service   │─── Status Updates ───►   │   │
│   │       └────────┘            │            │                          │   │
│   │       ┌────────┐ heartbeat  │            │                          │   │
│   │       │ Node C │───────────►│            │                          │   │
│   │       └────────┘            └────────────┘                          │   │
│   │                                                                      │   │
│   │   Pros: Simple, centralized view                                    │   │
│   │   Cons: Single point of failure, O(n) messages                      │   │
│   │                                                                      │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                    SWIM MODEL (Decentralized)                        │   │
│   │                                                                      │   │
│   │       ┌────────┐                    ┌────────┐                      │   │
│   │       │ Node A │◄───── ping ────────│ Node D │                      │   │
│   │       └───┬────┘                    └────────┘                      │   │
│   │           │ ack                          │                          │   │
│   │           ▼                              │                          │   │
│   │       ┌────────┐                         │ ping-req(B)              │   │
│   │       │ Node B │◄────────────────────────┘                          │   │
│   │       └────────┘         │                                          │   │
│   │           │              │                                          │   │
│   │           │         ┌────▼───┐                                      │   │
│   │           └────────►│ Node C │                                      │   │
│   │             gossip  └────────┘                                      │   │
│   │                                                                      │   │
│   │   Pros: Scalable O(1), no SPOF, peer-to-peer                        │   │
│   │   Cons: Eventually consistent, more complex                         │   │
│   │                                                                      │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                    SWIM PROTOCOL FLOW                                │   │
│   │                                                                      │   │
│   │   Normal case (target responds):                                    │   │
│   │   ┌────────┐  ping   ┌────────┐                                     │   │
│   │   │   A    │────────►│   B    │                                     │   │
│   │   │        │◄────────│        │                                     │   │
│   │   └────────┘   ack   └────────┘                                     │   │
│   │                                                                      │   │
│   │   Direct ping fails, try indirect:                                  │   │
│   │   ┌────────┐  ping   ┌────────┐                                     │   │
│   │   │   A    │────────►│   B    │ (no response)                       │   │
│   │   └───┬────┘         └────────┘                                     │   │
│   │       │                   ▲                                         │   │
│   │       │ ping-req(B)       │ ping                                    │   │
│   │       ▼                   │                                         │   │
│   │   ┌────────┐         ┌────┴───┐                                     │   │
│   │   │   C    │────────►│   B    │                                     │   │
│   │   │        │◄────────│        │                                     │   │
│   │   └───┬────┘   ack   └────────┘                                     │   │
│   │       │                                                             │   │
│   │       │ indirect-ack(B alive)                                       │   │
│   │       ▼                                                             │   │
│   │   ┌────────┐                                                        │   │
│   │   │   A    │ "B is alive (via C)"                                   │   │
│   │   └────────┘                                                        │   │
│   │                                                                      │   │
│   │   All indirect pings fail → mark B as SUSPECT                       │   │
│   │   After suspect timeout → mark B as DEAD                            │   │
│   │                                                                      │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Phi Accrual Visualization:**

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                     PHI ACCRUAL FAILURE DETECTOR                              │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│   Heartbeat arrival times (node B to monitor):                               │
│                                                                               │
│   ──●──●──●──●──●──●──●───────────────────────────────────────► time         │
│     │  │  │  │  │  │  │                      │                                │
│   1.0s 1.1s 0.9s 1.0s 1.2s 0.8s 1.0s        now                              │
│                                                                               │
│   Statistics:                                                                 │
│   • Mean interval: 1.0s                                                       │
│   • Standard deviation: 0.14s                                                 │
│   • Time since last heartbeat: 3.0s                                          │
│                                                                               │
│   Calculation:                                                                │
│   • z-score = (3.0 - 1.0) / 0.14 = 14.3                                      │
│   • P(delay this long if alive) ≈ 0.00000000001                              │
│   • phi = -log10(P) ≈ 11                                                      │
│                                                                               │
│   Interpretation:                                                             │
│   ┌─────────────────────────────────────────────────────────────────────────┐│
│   │ phi │ P(wrong) │ Interpretation                                         ││
│   │─────│──────────│────────────────────────────────────────────────────────││
│   │  1  │   10%    │ Slightly delayed, probably fine                        ││
│   │  3  │   0.1%   │ Suspicious, might be slow                              ││
│   │  8  │   10⁻⁸   │ Almost certainly failed                                ││
│   │ 11  │   10⁻¹¹  │ Node is dead                                           ││
│   └─────────────────────────────────────────────────────────────────────────┘│
│                                                                               │
│   Application chooses threshold based on cost tradeoffs:                     │
│   • Banking (expensive false positive): threshold = 12                        │
│   • Gaming (need fast detection): threshold = 4                               │
│                                                                               │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Approach | Detection speed | False positive rate | Scalability | Complexity |
|----------|-----------------|---------------------|-------------|------------|
| Fixed timeout | Fixed | Depends on timeout | O(n) | Low |
| Heartbeat + threshold | Fixed | Lower | O(n) | Low |
| Phi accrual | Adaptive | Configurable | O(n) | Medium |
| SWIM | Configurable | Low | O(1) | High |

**Speed vs Accuracy tradeoff:**

| Setting | Detection time | False positive risk |
|---------|----------------|---------------------|
| Aggressive (short timeout) | 1-2 seconds | High (GC pauses trigger) |
| Moderate | 5-10 seconds | Medium |
| Conservative (long timeout) | 30-60 seconds | Low (missed real failures) |

**When to use each approach:**

| Scenario | Recommended approach |
|----------|---------------------|
| Small cluster (<10 nodes) | Simple heartbeat |
| Variable network latency | Phi accrual |
| Large cluster (>100 nodes) | SWIM |
| Cloud environment | Phi accrual with cloud-tuned params |
| Cross-datacenter | SWIM with higher timeouts |

---

## 📝 Summary

Failure detection in distributed systems cannot be perfect we trade off speed against accuracy.

**Key principles:**
1. **We can't distinguish slow from dead** design for uncertainty
2. **Use suspicion states** don't jump straight to dead
3. **Allow refutation** nodes should be able to prove they're alive
4. **Gossip membership changes** don't rely on single observer
5. **Tune for your environment** LAN vs WAN, GC behavior, etc.

**Detection strategies:**
- **Heartbeat**: Simple, effective for small clusters
- **Phi accrual**: Adaptive to network conditions
- **SWIM**: Scalable for large clusters

---

## ❓ Questions to Think About

### 1. Your heartbeat timeout is 5 seconds, but your JVM has GC pauses up to 10 seconds. What happens? How do you fix it?

**Answer:** Every GC pause triggers a false positive the node appears dead for 10 seconds but is actually just paused. Fixes: (1) Increase timeout to 15+ seconds (but slower real failure detection). (2) Use phi accrual detector it learns the node's behavior including GC pauses and adjusts expectations. (3) Tune GC to reduce pause times (G1GC with max pause targets, ZGC for sub-10ms pauses). (4) Send heartbeats from a dedicated low-priority thread that's less affected by GC. (5) Add application-level health checks that distinguish "paused" from "crashed." The best solution combines shorter GC pauses with adaptive detection.

### 2. Node A declares Node B dead. Node C still sees Node B as alive. How do you reach consensus on B's status?

**Answer:** This is where gossip helps. In SWIM: (1) A gossips "B is suspect/dead" to peers. (2) C, which can reach B, pings B successfully. (3) B receives the gossip that it's suspected and refutes by incrementing its incarnation number. (4) B's "alive" message with higher incarnation supersedes A's "dead" message. (5) Eventually, all nodes converge on B being alive. The incarnation number is key it orders messages and prevents stale "dead" declarations from winning. If B truly is partitioned from A but reachable from C, that's a network partition consensus systems (Raft, Paxos) might form a quorum without B depending on topology.

### 3. You're running a 1000-node cluster. With direct heartbeats, you'd have 1M messages/second. How does SWIM achieve O(1)?

**Answer:** Each SWIM node only sends O(1) messages per protocol period: one ping (plus possible indirect pings). With 1000 nodes and 1-second intervals, the cluster generates ~1000 pings/second total, not 1M. Information about failures spreads via gossip piggybacked on these pings each ping carries a few membership updates. Within O(log N) protocol periods, information reaches all nodes with high probability (epidemic/gossip dissemination). The tradeoff: detection isn't instant. If node 1 detects node 500 is dead, it might take several seconds for node 999 to learn this. But the message overhead stays constant regardless of cluster size.

### 4. A network partition splits your cluster: nodes 1-5 on one side, nodes 6-10 on the other. What does each side think happened?

**Answer:** Each side sees the other as failed. Nodes 1-5 mark nodes 6-10 as suspect (then dead after timeout). Nodes 6-10 do the same for 1-5. This is "split-brain." Both sides might try to act as the "real" cluster dangerous for stateful systems. Solutions: (1) **Quorum**: Require majority (>5) for operations. Side with 5 nodes can't form quorum, knows it's partitioned. (2) **External witness**: Third-party service both sides can reach arbitrates. (3) **Fencing**: When you suspect partition, check if you're the "winning" side before taking action. (4) **Self-fencing**: Smaller partition shuts itself down. The key insight: failure detection tells you "something is wrong" but not "what is wrong."

### 5. Your phi accrual detector shows phi=2.5 for a node. The default threshold is 8. Should you treat this node as alive? What if it's been at phi=2.5 for 10 minutes?

**Answer:** Phi=2.5 with threshold=8 means the node is officially "alive" but exhibiting unusual behavior heartbeats are arriving later than historical norm. Short-term phi=2.5: probably fine, network jitter or temporary load. But 10 minutes of sustained phi=2.5 suggests: (1) The node is consistently slower than before (hardware degradation, resource contention). (2) Network path has changed (routing update, different latency). (3) Node is partially failing (disk I/O issues causing delays). Action: Don't mark it dead, but investigate. Route traffic away gradually (health check weighting), alert operators, check node metrics. The phi value is a signal, not just a threshold sustained elevation warrants attention even if below threshold.

### 6. A node's disk fills up. It's still sending heartbeats but can't process requests. How do you detect this kind of failure?

**Answer:** Heartbeats only prove the process is running and can send UDP/TCP packets. They don't prove the node can do useful work. Solutions: (1) **Application-level health checks**: Periodically query the node's application endpoint, verify it returns valid response within time limit. (2) **Deep health checks**: The health endpoint actually tests critical paths can write to disk, can query database, can reach dependencies. (3) **Request-level detection**: Track error rates and latencies per node. If node starts returning errors or timing out, route traffic away even if heartbeats are fine. (4) **Resource monitoring**: The node itself monitors disk space, memory, etc., and reports "unhealthy" in heartbeats when resources are critical. Heartbeats should include status, not just "I'm alive."

### 7. SWIM uses "incarnation numbers" for refutation. A malicious node could set incarnation to MAX_INT and never be declared dead. How do you prevent this?

**Answer:** This is a Byzantine failure scenario. Standard SWIM assumes crash failures (nodes fail by stopping), not Byzantine (nodes lie). Defenses: (1) **Rate limit incarnation increments**: A node can only increment incarnation once per protocol period. Sudden jump to MAX_INT is suspicious. (2) **Signed messages**: Nodes sign their messages. Can't forge other nodes' incarnation updates. (3) **Incarnation bounds**: Cap incarnation at reasonable value. Periodic "epoch resets" with new bounds. (4) **Peer validation**: If node claims high incarnation but doesn't respond to pings, something's wrong. (5) **Byzantine failure detectors**: More complex protocols exist for Byzantine environments, but add significant overhead. For most systems, authentication + rate limiting suffices.

### 8. Your cluster runs in AWS. Instances sometimes enter "impaired" status not terminated but not responsive. How do you detect this?

**Answer:** Cloud "impaired" states are tricky the instance exists but is degraded. Strategies: (1) **AWS health checks**: Subscribe to EC2 status events. AWS knows about impaired instances before you do. (2) **Multiple detection layers**: Combine heartbeats with application checks. Impaired instance might send heartbeats (network works) but fail app checks (compute broken). (3) **Spot instance handling**: Spot instances get 2-minute termination warnings. Handle gracefully rather than wait for detection. (4) **Cross-AZ probing**: If all probes from one AZ fail but others succeed, the prober's AZ might be impaired, not the target. (5) **Cloud metadata**: Instance can query its own health status and proactively report degradation. The lesson: cloud environments need cloud-aware failure detection.

### 9. You want to detect failures within 1 second, but your 99th percentile network latency is 800ms. Is this possible? What are the risks?

**Answer:** Mathematically possible but extremely risky. If timeout is 1000ms and p99 latency is 800ms, then 1% of normal requests take >800ms and might approach 1000ms. You'll have ~1% false positive rate just from normal latency variation. On a 100-node cluster, that's roughly 1 false positive per second. Risks: (1) **Cascade failure**: Node marked dead, traffic shifts, other nodes overload, they appear slow, get marked dead, cascade. (2) **Flapping**: Node oscillates between alive and dead. (3) **Wasted work**: Constant failover/failback. Solutions: require multiple missed heartbeats, use phi accrual (which learns the p99), or accept slower detection. Sometimes the right answer is "you can't detect failures that fast given your network."

### 10. Two nodes both declare themselves as "leader" after a failure detection disagreement. How do you resolve split-brain without data loss?

**Answer:** Split-brain resolution requires external coordination or fencing: (1) **Consensus before action**: Before claiming leadership, node must get acknowledgment from quorum (Raft, Paxos). If two nodes think they're leader but can't reach quorum, neither acts. (2) **Lease-based leadership**: Leader holds a time-limited lease. Old leader's lease expires before new leader can claim. Clock synchronization (NTP) keeps leases bounded. (3) **STONITH (Shoot The Other Node In The Head)**: When claiming leadership, fence the old leader power off, network isolate. Harsh but definitive. (4) **Write fencing**: Storage layer rejects writes from old leader. Storage has single view of who's leader (e.g., etcd-backed). (5) **Accept temporary unavailability**: If split-brain detected, stop serving rather than risk inconsistency. Humans investigate. The key: failure detection triggers action, but the action must be safe even if detection was wrong.

---

**Next Module: [Module 23 - Circuit Breakers](/output/blogs/distributed-systems-course/23-circuit-breakers.md)**

**Previous Module: [Module 21 - Stream Processing](/output/blogs/distributed-systems-course/21-stream-processing.md)**
