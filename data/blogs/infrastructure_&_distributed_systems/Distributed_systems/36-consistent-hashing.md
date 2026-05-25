---
title: "Consistent Hashing - Distributing Data with Minimal Disruption"
description: "Implementing consistent hashing with virtual nodes, jump hash, rendezvous hashing, and bounded-load algorithms for scalable distributed systems."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["consistent-hashing", "partitioning", "scalability", "load-balancing"]
date: "2024-03-08"
author: "DevSwiftTools"
readtime: "50"
---

# Part 36: Consistent Hashing - Distributing Data with Minimal Disruption

---

## 🔥 The Problem

We built a distributed cache with 10 servers. Each key was assigned to a server using simple modular hashing: `server = hash(key) % 10`. With a billion cached items evenly distributed, each server held 100 million items. Performance was excellent.

Then we needed to add a server to handle growth.

The moment we switched to `hash(key) % 11`, disaster struck. Keys that previously hashed to server 7 now mapped to server 5. Keys from server 2 went to server 9. We calculated the impact: with 11 servers, only 1/11 (9%) of keys stayed on their original server. **91% of our cache was instantly invalidated.**

The cascade was immediate:
- Cache hit rate dropped from 98% to 9%
- Backend database received 10x normal load
- Database connection pools exhausted
- Response times increased from 5ms to 2000ms
- Users experienced timeouts and errors

Recovery took 45 minutes as the cache slowly warmed. We had to coordinate the migration during a maintenance window at 3 AM but even then, the impact was severe.

**The mathematics of modular hashing:**
- Adding 1 server to N servers: (N)/(N+1) of keys move
- 10 → 11 servers: 91% of keys move
- 100 → 101 servers: 99% of keys move
- Removing 1 server: Same problem in reverse

**The requirements we needed:**
- Adding a server should move only ~1/N of keys (the new server's share)
- Removing a server should move only ~1/N of keys (the removed server's share)
- Lookups should be fast: O(log N) or better
- Load should be balanced across servers

---

## 💡 Inspiration

### The Original Paper (1997)

Consistent hashing was introduced by Karger et al. at MIT in their 1997 paper "Consistent Hashing and Random Trees." The original motivation was web caching specifically, how to distribute cached web pages across a cluster of cache servers.

The key insight was geometric: arrange both servers and keys on a circular ring of hash values. Each key is assigned to the first server encountered when walking clockwise around the ring. Adding or removing servers only affects keys in adjacent regions of the ring.

### Chord and DHTs (2001)

The Chord paper from MIT built a complete distributed hash table using consistent hashing. Each node in Chord maintained a "finger table" enabling O(log N) lookups across the network. Chord showed that consistent hashing could scale to large peer-to-peer networks.

### Amazon Dynamo (2007)

Amazon's Dynamo paper brought consistent hashing to production distributed databases. Dynamo used virtual nodes (vnodes) to ensure even distribution and introduced the concept of preference lists for replication.

Key innovations:
- Virtual nodes for load balancing
- Partitions as the unit of data transfer
- Gossip-based membership for ring state
- Sloppy quorums with hinted handoff

### Modern Implementations

Today, consistent hashing powers:
- **Cassandra/ScyllaDB**: Token ring with virtual nodes
- **DynamoDB**: Partition-based consistent hashing
- **Memcached**: libketama consistent hashing library
- **Redis Cluster**: Hash slots (16384 fixed slots)
- **HAProxy/Nginx**: Consistent hashing load balancing
- **Envoy**: Ring hash and Maglev load balancers

---

## 🛠️ The Solution

Consistent hashing distributes data across nodes such that adding or removing nodes moves only a minimal fraction of data approximately 1/N of the total.

### Consistent Hashing Approaches

| Approach | Lookup | Balance | Remove Node | Use Case |
|----------|--------|---------|-------------|----------|
| **Ring + Virtual Nodes** | O(log N×V) | Good with many vnodes | Move to neighbors | General purpose |
| **Jump Hash** | O(1) | Perfect | Not supported | Sequential numbering |
| **Rendezvous Hash** | O(N) | Perfect | Natural | Small clusters |
| **Maglev Hash** | O(1) | Good | Rebuild table | High-performance LB |
| **Hash Slots** | O(1) | Manual | Reshard slots | Redis Cluster |

### Key Properties Comparison

| Property | Modular Hash | Consistent Hash |
|----------|--------------|-----------------|
| Keys moved on +1 node | N/(N+1) ≈ 100% | 1/(N+1) ≈ 0% |
| Keys moved on -1 node | N/(N-1) ≈ 100% | 1/N ≈ 0% |
| Lookup complexity | O(1) | O(log N) to O(N) |
| Load balance | Perfect | Depends on vnodes |
| Implementation | Trivial | Moderate |

---

## 🔍 Detailed Explanation

### Classic Consistent Hashing with Virtual Nodes

Let's implement a production-ready consistent hashing ring in Go.

```go
// Filename: consistenthash/ring.go
package consistenthash

import (
    "crypto/sha256"
    "encoding/binary"
    "fmt"
    "sort"
    "sync"
)

// HashRing implements consistent hashing with virtual nodes
type HashRing struct {
    // Sorted list of hash positions on the ring
    ring []uint64

    // Map from hash position to node
    hashToNode map[uint64]string

    // Map from node to its virtual node hashes
    nodeToHashes map[string][]uint64

    // Number of virtual nodes per physical node
    virtualNodes int

    // Optional: node weights for weighted distribution
    weights map[string]int

    mu sync.RWMutex
}

// NewHashRing creates a new consistent hash ring
func NewHashRing(virtualNodes int) *HashRing {
    return &HashRing{
        ring:         make([]uint64, 0),
        hashToNode:   make(map[uint64]string),
        nodeToHashes: make(map[string][]uint64),
        virtualNodes: virtualNodes,
        weights:      make(map[string]int),
    }
}

// hash computes a 64-bit hash for a key
func hash(key string) uint64 {
    h := sha256.Sum256([]byte(key))
    return binary.BigEndian.Uint64(h[:8])
}

// AddNode adds a node to the ring with default weight
func (r *HashRing) AddNode(node string) {
    r.AddWeightedNode(node, 1)
}

// AddWeightedNode adds a node with a specific weight
// Weight multiplies the number of virtual nodes
func (r *HashRing) AddWeightedNode(node string, weight int) {
    r.mu.Lock()
    defer r.mu.Unlock()

    if _, exists := r.nodeToHashes[node]; exists {
        return // Node already exists
    }

    r.weights[node] = weight
    numVnodes := r.virtualNodes * weight
    hashes := make([]uint64, numVnodes)

    for i := 0; i < numVnodes; i++ {
        // Create unique key for each virtual node
        vkey := fmt.Sprintf("%s#%d", node, i)
        h := hash(vkey)

        // Handle hash collisions (rare with 64-bit hashes)
        for r.hashToNode[h] != "" {
            h++
        }

        hashes[i] = h
        r.hashToNode[h] = node
        r.ring = append(r.ring, h)
    }

    r.nodeToHashes[node] = hashes

    // Keep ring sorted for binary search
    sort.Slice(r.ring, func(i, j int) bool {
        return r.ring[i] < r.ring[j]
    })
}

// RemoveNode removes a node from the ring
func (r *HashRing) RemoveNode(node string) {
    r.mu.Lock()
    defer r.mu.Unlock()

    hashes, exists := r.nodeToHashes[node]
    if !exists {
        return
    }

    // Remove all virtual nodes
    for _, h := range hashes {
        delete(r.hashToNode, h)
    }

    // Rebuild ring without removed hashes
    hashSet := make(map[uint64]bool)
    for _, h := range hashes {
        hashSet[h] = true
    }

    newRing := make([]uint64, 0, len(r.ring)-len(hashes))
    for _, h := range r.ring {
        if !hashSet[h] {
            newRing = append(newRing, h)
        }
    }
    r.ring = newRing

    delete(r.nodeToHashes, node)
    delete(r.weights, node)
}

// GetNode returns the node responsible for the given key
func (r *HashRing) GetNode(key string) string {
    r.mu.RLock()
    defer r.mu.RUnlock()

    if len(r.ring) == 0 {
        return ""
    }

    h := hash(key)
    return r.getNodeForHash(h)
}

// getNodeForHash finds the node for a given hash value
func (r *HashRing) getNodeForHash(h uint64) string {
    // Binary search for first hash >= h
    idx := sort.Search(len(r.ring), func(i int) bool {
        return r.ring[i] >= h
    })

    // Wrap around if necessary
    if idx == len(r.ring) {
        idx = 0
    }

    return r.hashToNode[r.ring[idx]]
}

// GetNodes returns N distinct nodes responsible for the key (for replication)
func (r *HashRing) GetNodes(key string, n int) []string {
    r.mu.RLock()
    defer r.mu.RUnlock()

    if len(r.ring) == 0 {
        return nil
    }

    h := hash(key)
    nodes := make([]string, 0, n)
    seen := make(map[string]bool)

    // Binary search for starting position
    idx := sort.Search(len(r.ring), func(i int) bool {
        return r.ring[i] >= h
    })

    // Walk clockwise collecting distinct nodes
    for i := 0; i < len(r.ring) && len(nodes) < n; i++ {
        pos := (idx + i) % len(r.ring)
        node := r.hashToNode[r.ring[pos]]

        if !seen[node] {
            seen[node] = true
            nodes = append(nodes, node)
        }
    }

    return nodes
}

// GetNodeCount returns the number of physical nodes
func (r *HashRing) GetNodeCount() int {
    r.mu.RLock()
    defer r.mu.RUnlock()
    return len(r.nodeToHashes)
}

// GetNodes returns all physical nodes
func (r *HashRing) GetAllNodes() []string {
    r.mu.RLock()
    defer r.mu.RUnlock()

    nodes := make([]string, 0, len(r.nodeToHashes))
    for node := range r.nodeToHashes {
        nodes = append(nodes, node)
    }
    return nodes
}

// GetKeyDistribution returns approximate key distribution
// based on the arc lengths each node owns
func (r *HashRing) GetKeyDistribution() map[string]float64 {
    r.mu.RLock()
    defer r.mu.RUnlock()

    if len(r.ring) == 0 {
        return nil
    }

    distribution := make(map[string]float64)
    totalArc := float64(1 << 64) // Full 64-bit space

    for i := 0; i < len(r.ring); i++ {
        node := r.hashToNode[r.ring[i]]

        // Calculate arc length from this position to next
        var arcLength uint64
        if i == len(r.ring)-1 {
            // Wrap around
            arcLength = (1<<64 - r.ring[i]) + r.ring[0]
        } else {
            arcLength = r.ring[i+1] - r.ring[i]
        }

        distribution[node] += float64(arcLength) / totalArc
    }

    return distribution
}
```

### Jump Hash Implementation

Jump hash is a fast, memory-efficient consistent hashing algorithm for sequentially numbered buckets.

```go
// Filename: consistenthash/jumphash.go
package consistenthash

// JumpHash implements the jump consistent hashing algorithm
// Reference: "A Fast, Minimal Memory, Consistent Hash Algorithm" (Google)
//
// Properties:
// - O(1) computation (actually O(log n) but very fast)
// - No memory required for bucket mapping
// - Perfect balance
// - Only 1/n keys move when n changes by 1
//
// Limitation: Only works with buckets numbered 0 to n-1
// Cannot remove arbitrary buckets
func JumpHash(key uint64, numBuckets int) int {
    var b int64 = -1
    var j int64 = 0

    for j < int64(numBuckets) {
        b = j
        key = key*2862933555777941757 + 1
        j = int64(float64(b+1) * (float64(int64(1)<<31) / float64((key>>33)+1)))
    }

    return int(b)
}

// JumpHashString computes jump hash for a string key
func JumpHashString(key string, numBuckets int) int {
    return JumpHash(hash(key), numBuckets)
}

// JumpHashNode wraps jump hash with named nodes
type JumpHashNode struct {
    nodes []string
}

// NewJumpHashNode creates a jump hash with named nodes
func NewJumpHashNode(nodes []string) *JumpHashNode {
    return &JumpHashNode{nodes: nodes}
}

// GetNode returns the node for a key
func (j *JumpHashNode) GetNode(key string) string {
    if len(j.nodes) == 0 {
        return ""
    }
    idx := JumpHashString(key, len(j.nodes))
    return j.nodes[idx]
}

// AddNode adds a node at the end
func (j *JumpHashNode) AddNode(node string) {
    j.nodes = append(j.nodes, node)
}

// RemoveLastNode removes the last node
// Note: This is the only node that can be removed in jump hash
func (j *JumpHashNode) RemoveLastNode() string {
    if len(j.nodes) == 0 {
        return ""
    }
    node := j.nodes[len(j.nodes)-1]
    j.nodes = j.nodes[:len(j.nodes)-1]
    return node
}
```

### Rendezvous (Highest Random Weight) Hashing

Rendezvous hashing computes a weight for each node and picks the highest.

```go
// Filename: consistenthash/rendezvous.go
package consistenthash

import (
    "math"
    "sync"
)

// RendezvousHash implements highest random weight hashing
type RendezvousHash struct {
    nodes   []string
    weights map[string]float64
    mu      sync.RWMutex
}

// NewRendezvousHash creates a new rendezvous hash
func NewRendezvousHash() *RendezvousHash {
    return &RendezvousHash{
        nodes:   make([]string, 0),
        weights: make(map[string]float64),
    }
}

// AddNode adds a node with default weight
func (r *RendezvousHash) AddNode(node string) {
    r.AddWeightedNode(node, 1.0)
}

// AddWeightedNode adds a node with a specific weight
func (r *RendezvousHash) AddWeightedNode(node string, weight float64) {
    r.mu.Lock()
    defer r.mu.Unlock()

    if _, exists := r.weights[node]; exists {
        r.weights[node] = weight
        return
    }

    r.nodes = append(r.nodes, node)
    r.weights[node] = weight
}

// RemoveNode removes a node
func (r *RendezvousHash) RemoveNode(node string) {
    r.mu.Lock()
    defer r.mu.Unlock()

    delete(r.weights, node)

    newNodes := make([]string, 0, len(r.nodes)-1)
    for _, n := range r.nodes {
        if n != node {
            newNodes = append(newNodes, n)
        }
    }
    r.nodes = newNodes
}

// GetNode returns the node with the highest score for the key
func (r *RendezvousHash) GetNode(key string) string {
    r.mu.RLock()
    defer r.mu.RUnlock()

    if len(r.nodes) == 0 {
        return ""
    }

    var bestNode string
    var bestScore float64 = math.Inf(-1)

    for _, node := range r.nodes {
        score := r.computeScore(key, node)
        if score > bestScore {
            bestScore = score
            bestNode = node
        }
    }

    return bestNode
}

// GetNodes returns n nodes with the highest scores
func (r *RendezvousHash) GetNodes(key string, n int) []string {
    r.mu.RLock()
    defer r.mu.RUnlock()

    if len(r.nodes) == 0 {
        return nil
    }

    // Compute all scores
    type nodeScore struct {
        node  string
        score float64
    }

    scores := make([]nodeScore, len(r.nodes))
    for i, node := range r.nodes {
        scores[i] = nodeScore{node, r.computeScore(key, node)}
    }

    // Sort by score descending
    for i := 0; i < len(scores)-1; i++ {
        for j := i + 1; j < len(scores); j++ {
            if scores[j].score > scores[i].score {
                scores[i], scores[j] = scores[j], scores[i]
            }
        }
    }

    // Take top n
    count := n
    if count > len(scores) {
        count = len(scores)
    }

    result := make([]string, count)
    for i := 0; i < count; i++ {
        result[i] = scores[i].node
    }

    return result
}

// computeScore calculates the weighted hash score for a key-node pair
func (r *RendezvousHash) computeScore(key, node string) float64 {
    // Combine key and node to create a unique hash
    combined := key + ":" + node
    h := hash(combined)

    // Convert to float in (0, 1)
    normalized := float64(h) / float64(1<<64)

    // Apply weight using logarithmic scaling
    // This ensures weighted distribution
    weight := r.weights[node]
    if weight <= 0 {
        weight = 1.0
    }

    // Score = -log(rand) / weight
    // Higher weight -> higher scores -> more keys
    return -math.Log(normalized) / weight
}
```

### Bounded Load Consistent Hashing

Google's bounded load algorithm prevents any node from becoming overloaded.

```go
// Filename: consistenthash/boundedload.go
package consistenthash

import (
    "math"
    "sync"
    "sync/atomic"
)

// BoundedLoadHash implements consistent hashing with bounded loads
// Reference: "Consistent Hashing with Bounded Loads" (Google, 2017)
type BoundedLoadHash struct {
    ring        *HashRing
    loads       map[string]*int64 // Current load on each node
    capacities  map[string]int64  // Maximum capacity per node
    totalLoad   int64             // Total load across all nodes
    epsilon     float64           // Load bound factor (typically 0.25)
    mu          sync.RWMutex
}

// NewBoundedLoadHash creates a new bounded load hash
func NewBoundedLoadHash(virtualNodes int, epsilon float64) *BoundedLoadHash {
    return &BoundedLoadHash{
        ring:       NewHashRing(virtualNodes),
        loads:      make(map[string]*int64),
        capacities: make(map[string]int64),
        epsilon:    epsilon,
    }
}

// AddNode adds a node with specified capacity
func (b *BoundedLoadHash) AddNode(node string, capacity int64) {
    b.mu.Lock()
    defer b.mu.Unlock()

    b.ring.AddNode(node)
    load := int64(0)
    b.loads[node] = &load
    b.capacities[node] = capacity
}

// RemoveNode removes a node
func (b *BoundedLoadHash) RemoveNode(node string) {
    b.mu.Lock()
    defer b.mu.Unlock()

    b.ring.RemoveNode(node)
    delete(b.loads, node)
    delete(b.capacities, node)
}

// GetNode returns a node for the key, respecting load bounds
func (b *BoundedLoadHash) GetNode(key string) string {
    b.mu.RLock()
    defer b.mu.RUnlock()

    numNodes := b.ring.GetNodeCount()
    if numNodes == 0 {
        return ""
    }

    // Calculate average load
    avgLoad := float64(atomic.LoadInt64(&b.totalLoad)) / float64(numNodes)

    // Maximum allowed load per node
    maxLoad := avgLoad * (1 + b.epsilon)

    // Get nodes in order of preference for this key
    nodes := b.ring.GetNodes(key, numNodes)

    // Find first node under capacity
    for _, node := range nodes {
        load := atomic.LoadInt64(b.loads[node])
        capacity := b.capacities[node]

        // Check both capacity and load bound
        withinCapacity := load < capacity
        withinLoadBound := float64(load) < maxLoad || maxLoad < 1

        if withinCapacity && withinLoadBound {
            return node
        }
    }

    // All nodes are at capacity, return the natural choice
    return nodes[0]
}

// AddLoad increments the load on a node
func (b *BoundedLoadHash) AddLoad(node string) {
    b.mu.RLock()
    load := b.loads[node]
    b.mu.RUnlock()

    if load != nil {
        atomic.AddInt64(load, 1)
        atomic.AddInt64(&b.totalLoad, 1)
    }
}

// RemoveLoad decrements the load on a node
func (b *BoundedLoadHash) RemoveLoad(node string) {
    b.mu.RLock()
    load := b.loads[node]
    b.mu.RUnlock()

    if load != nil {
        atomic.AddInt64(load, -1)
        atomic.AddInt64(&b.totalLoad, -1)
    }
}

// GetLoadDistribution returns current load on each node
func (b *BoundedLoadHash) GetLoadDistribution() map[string]int64 {
    b.mu.RLock()
    defer b.mu.RUnlock()

    result := make(map[string]int64)
    for node, load := range b.loads {
        result[node] = atomic.LoadInt64(load)
    }
    return result
}

// GetLoadImbalance returns the coefficient of variation of loads
func (b *BoundedLoadHash) GetLoadImbalance() float64 {
    b.mu.RLock()
    defer b.mu.RUnlock()

    if len(b.loads) == 0 {
        return 0
    }

    // Calculate mean
    var sum float64
    for _, load := range b.loads {
        sum += float64(atomic.LoadInt64(load))
    }
    mean := sum / float64(len(b.loads))

    if mean == 0 {
        return 0
    }

    // Calculate standard deviation
    var variance float64
    for _, load := range b.loads {
        diff := float64(atomic.LoadInt64(load)) - mean
        variance += diff * diff
    }
    variance /= float64(len(b.loads))

    return math.Sqrt(variance) / mean
}
```

### Maglev Hashing

Maglev is Google's fast consistent hashing algorithm for load balancers.

```go
// Filename: consistenthash/maglev.go
package consistenthash

import (
    "crypto/sha256"
    "encoding/binary"
    "sync"
)

// MaglevHash implements Maglev consistent hashing
// Reference: "Maglev: A Fast and Reliable Software Network Load Balancer" (Google)
type MaglevHash struct {
    nodes      []string
    lookupSize int // Must be prime, typically 65537
    lookup     []int
    mu         sync.RWMutex
}

// NewMaglevHash creates a new Maglev hash
// lookupSize should be a prime number significantly larger than max nodes
func NewMaglevHash(lookupSize int) *MaglevHash {
    return &MaglevHash{
        nodes:      make([]string, 0),
        lookupSize: lookupSize,
        lookup:     nil,
    }
}

// AddNode adds a node and rebuilds the lookup table
func (m *MaglevHash) AddNode(node string) {
    m.mu.Lock()
    defer m.mu.Unlock()

    // Check if already exists
    for _, n := range m.nodes {
        if n == node {
            return
        }
    }

    m.nodes = append(m.nodes, node)
    m.rebuild()
}

// RemoveNode removes a node and rebuilds the lookup table
func (m *MaglevHash) RemoveNode(node string) {
    m.mu.Lock()
    defer m.mu.Unlock()

    newNodes := make([]string, 0, len(m.nodes)-1)
    for _, n := range m.nodes {
        if n != node {
            newNodes = append(newNodes, n)
        }
    }

    if len(newNodes) == len(m.nodes) {
        return // Node not found
    }

    m.nodes = newNodes
    m.rebuild()
}

// rebuild generates the lookup table using Maglev's permutation algorithm
func (m *MaglevHash) rebuild() {
    if len(m.nodes) == 0 {
        m.lookup = nil
        return
    }

    M := m.lookupSize
    N := len(m.nodes)

    // Generate permutations for each node
    permutations := make([][]int, N)
    for i, node := range m.nodes {
        permutations[i] = m.generatePermutation(node, M)
    }

    // Initialize lookup table to -1 (empty)
    m.lookup = make([]int, M)
    for i := range m.lookup {
        m.lookup[i] = -1
    }

    // Track how many slots each node has claimed
    next := make([]int, N) // next[i] = index into permutation[i]

    // Fill the lookup table
    filled := 0
    for filled < M {
        for i := 0; i < N; i++ {
            for {
                // Get next preferred position for this node
                pos := permutations[i][next[i]]
                next[i]++

                if m.lookup[pos] == -1 {
                    // Claim this position
                    m.lookup[pos] = i
                    filled++
                    break
                }
            }
        }
    }
}

// generatePermutation creates a permutation of [0, M) for a node
func (m *MaglevHash) generatePermutation(node string, M int) []int {
    // Use two hashes to generate offset and skip
    h := sha256.Sum256([]byte(node))
    h2 := sha256.Sum256(append([]byte(node), byte(0)))

    offset := binary.BigEndian.Uint64(h[:8]) % uint64(M)
    skip := binary.BigEndian.Uint64(h2[:8])%(uint64(M)-1) + 1

    permutation := make([]int, M)
    for i := 0; i < M; i++ {
        permutation[i] = int((offset + uint64(i)*skip) % uint64(M))
    }

    return permutation
}

// GetNode returns the node for a key
func (m *MaglevHash) GetNode(key string) string {
    m.mu.RLock()
    defer m.mu.RUnlock()

    if len(m.lookup) == 0 {
        return ""
    }

    h := hash(key)
    idx := h % uint64(m.lookupSize)
    nodeIdx := m.lookup[idx]

    return m.nodes[nodeIdx]
}

// GetAllNodes returns all nodes
func (m *MaglevHash) GetAllNodes() []string {
    m.mu.RLock()
    defer m.mu.RUnlock()

    result := make([]string, len(m.nodes))
    copy(result, m.nodes)
    return result
}
```

### Hash Slot Implementation

Redis Cluster uses a fixed number of hash slots (16384).

```go
// Filename: consistenthash/slots.go
package consistenthash

import (
    "sync"
)

const DefaultSlotCount = 16384

// HashSlots implements hash slot-based consistent hashing
// Similar to Redis Cluster
type HashSlots struct {
    slotCount  int
    slotToNode []string      // slotToNode[slot] = node
    nodeSlots  map[string][]int // nodeSlots[node] = list of slots
    mu         sync.RWMutex
}

// NewHashSlots creates a new hash slots instance
func NewHashSlots(slotCount int) *HashSlots {
    if slotCount <= 0 {
        slotCount = DefaultSlotCount
    }

    return &HashSlots{
        slotCount:  slotCount,
        slotToNode: make([]string, slotCount),
        nodeSlots:  make(map[string][]int),
    }
}

// AddNode adds a node and redistributes slots
func (h *HashSlots) AddNode(node string) {
    h.mu.Lock()
    defer h.mu.Unlock()

    if _, exists := h.nodeSlots[node]; exists {
        return
    }

    h.nodeSlots[node] = make([]int, 0)

    // Redistribute slots evenly
    h.rebalance()
}

// RemoveNode removes a node and redistributes its slots
func (h *HashSlots) RemoveNode(node string) {
    h.mu.Lock()
    defer h.mu.Unlock()

    if _, exists := h.nodeSlots[node]; !exists {
        return
    }

    // Clear slots owned by this node
    for i := range h.slotToNode {
        if h.slotToNode[i] == node {
            h.slotToNode[i] = ""
        }
    }

    delete(h.nodeSlots, node)

    // Redistribute
    h.rebalance()
}

// rebalance distributes slots evenly among nodes
func (h *HashSlots) rebalance() {
    nodeCount := len(h.nodeSlots)
    if nodeCount == 0 {
        return
    }

    // Get list of nodes
    nodes := make([]string, 0, nodeCount)
    for node := range h.nodeSlots {
        nodes = append(nodes, node)
    }

    // Calculate target slots per node
    slotsPerNode := h.slotCount / nodeCount
    remainder := h.slotCount % nodeCount

    // Clear existing assignments
    for node := range h.nodeSlots {
        h.nodeSlots[node] = make([]int, 0)
    }

    // Assign slots to nodes
    slotIdx := 0
    for i, node := range nodes {
        count := slotsPerNode
        if i < remainder {
            count++
        }

        for j := 0; j < count; j++ {
            h.slotToNode[slotIdx] = node
            h.nodeSlots[node] = append(h.nodeSlots[node], slotIdx)
            slotIdx++
        }
    }
}

// AssignSlots manually assigns specific slots to a node
func (h *HashSlots) AssignSlots(node string, slots []int) {
    h.mu.Lock()
    defer h.mu.Unlock()

    if h.nodeSlots[node] == nil {
        h.nodeSlots[node] = make([]int, 0)
    }

    for _, slot := range slots {
        if slot < 0 || slot >= h.slotCount {
            continue
        }

        oldNode := h.slotToNode[slot]
        if oldNode != "" && oldNode != node {
            // Remove from old node
            newSlots := make([]int, 0)
            for _, s := range h.nodeSlots[oldNode] {
                if s != slot {
                    newSlots = append(newSlots, s)
                }
            }
            h.nodeSlots[oldNode] = newSlots
        }

        h.slotToNode[slot] = node
        if oldNode != node {
            h.nodeSlots[node] = append(h.nodeSlots[node], slot)
        }
    }
}

// GetNode returns the node responsible for a key
func (h *HashSlots) GetNode(key string) string {
    h.mu.RLock()
    defer h.mu.RUnlock()

    slot := h.getSlot(key)
    return h.slotToNode[slot]
}

// GetSlot returns the slot for a key
func (h *HashSlots) GetSlot(key string) int {
    h.mu.RLock()
    defer h.mu.RUnlock()
    return h.getSlot(key)
}

func (h *HashSlots) getSlot(key string) int {
    // Use CRC16 for Redis compatibility, but here we use our hash
    return int(hash(key) % uint64(h.slotCount))
}

// GetNodeSlots returns all slots owned by a node
func (h *HashSlots) GetNodeSlots(node string) []int {
    h.mu.RLock()
    defer h.mu.RUnlock()

    slots := h.nodeSlots[node]
    if slots == nil {
        return nil
    }

    result := make([]int, len(slots))
    copy(result, slots)
    return result
}

// MigrateSlot moves a slot from one node to another
func (h *HashSlots) MigrateSlot(slot int, toNode string) {
    h.AssignSlots(toNode, []int{slot})
}
```

### Usage Example

```go
// Filename: consistenthash/example_test.go
package consistenthash

import (
    "fmt"
)

func ExampleConsistentHashing() {
    // Example 1: Basic Hash Ring
    fmt.Println("=== Hash Ring with Virtual Nodes ===")

    ring := NewHashRing(100) // 100 virtual nodes per server

    // Add servers
    ring.AddNode("server1")
    ring.AddNode("server2")
    ring.AddNode("server3")

    // Check distribution
    distribution := ring.GetKeyDistribution()
    fmt.Println("Initial distribution:")
    for node, pct := range distribution {
        fmt.Printf("  %s: %.2f%%\n", node, pct*100)
    }

    // Route some keys
    keys := []string{"user:123", "user:456", "user:789", "session:abc", "session:def"}
    fmt.Println("\nKey routing:")
    for _, key := range keys {
        node := ring.GetNode(key)
        fmt.Printf("  %s -> %s\n", key, node)
    }

    // Add a new server
    fmt.Println("\nAdding server4...")
    ring.AddNode("server4")

    fmt.Println("New distribution:")
    distribution = ring.GetKeyDistribution()
    for node, pct := range distribution {
        fmt.Printf("  %s: %.2f%%\n", node, pct*100)
    }

    // Check which keys moved
    fmt.Println("\nKey routing after adding server:")
    moved := 0
    for _, key := range keys {
        node := ring.GetNode(key)
        fmt.Printf("  %s -> %s\n", key, node)
    }
    fmt.Printf("  Approximately %.0f%% of keys moved\n", 100.0/float64(ring.GetNodeCount()))

    // Get replicas
    fmt.Println("\nReplica placement for 'user:123':")
    replicas := ring.GetNodes("user:123", 3)
    for i, replica := range replicas {
        fmt.Printf("  Replica %d: %s\n", i+1, replica)
    }

    // Example 2: Jump Hash
    fmt.Println("\n=== Jump Hash ===")

    for _, key := range []string{"key1", "key2", "key3"} {
        bucket5 := JumpHashString(key, 5)
        bucket6 := JumpHashString(key, 6)
        fmt.Printf("  %s: 5 buckets -> %d, 6 buckets -> %d\n", key, bucket5, bucket6)
    }

    // Example 3: Rendezvous Hash
    fmt.Println("\n=== Rendezvous Hash ===")

    rh := NewRendezvousHash()
    rh.AddNode("node-a")
    rh.AddNode("node-b")
    rh.AddNode("node-c")

    fmt.Println("Key assignments:")
    for _, key := range keys[:3] {
        node := rh.GetNode(key)
        fmt.Printf("  %s -> %s\n", key, node)
    }

    // Remove a node
    fmt.Println("\nAfter removing node-b:")
    rh.RemoveNode("node-b")
    for _, key := range keys[:3] {
        node := rh.GetNode(key)
        fmt.Printf("  %s -> %s\n", key, node)
    }

    // Example 4: Bounded Load
    fmt.Println("\n=== Bounded Load Hash ===")

    bl := NewBoundedLoadHash(50, 0.25)
    bl.AddNode("backend-1", 100)
    bl.AddNode("backend-2", 100)
    bl.AddNode("backend-3", 100)

    // Simulate load
    for i := 0; i < 150; i++ {
        key := fmt.Sprintf("request:%d", i)
        node := bl.GetNode(key)
        bl.AddLoad(node)
    }

    fmt.Println("Load distribution:")
    for node, load := range bl.GetLoadDistribution() {
        fmt.Printf("  %s: %d\n", node, load)
    }
    fmt.Printf("Load imbalance (CV): %.3f\n", bl.GetLoadImbalance())

    fmt.Println("\nConsistent hashing examples completed")
}
```

---

## 🏗️ Architecture

### Consistent Hash Ring Visualization

```
┌─────────────────────────────────────────────────────────────────┐
│                    CONSISTENT HASH RING                          │
└─────────────────────────────────────────────────────────────────┘

                           0 / 2^64
                              │
                              ▼
                    ┌─────────●─────────┐
                   ╱                     ╲
                  ╱   S1-v2               ╲
                 ╱         ●               ╲
                │                           │
        S3-v1 ● │    Hash Ring              │ ● S2-v1
                │    (64-bit space)         │
                │                           │
                 ╲         ●               ╱
                  ╲   S1-v1               ╱
                   ╲                     ╱
                    └─────────●─────────┘
                            S2-v2

  Key "user:123" hashes to position X
  Walking clockwise, first server is S2-v1
  So "user:123" is stored on Server 2

  Virtual Nodes (vnodes):
  - S1-v1, S1-v2: Virtual nodes for Server 1
  - S2-v1, S2-v2: Virtual nodes for Server 2
  - S3-v1:        Virtual node for Server 3

  More vnodes = more even distribution
```

### Adding a Server

```
┌─────────────────────────────────────────────────────────────────┐
│              MINIMAL DISRUPTION ON SERVER ADD                    │
└─────────────────────────────────────────────────────────────────┘

Before:                          After adding S4:
      S1                               S1
       │                                │
   ────┼────                       ────┼────
       │   ← Keys A-D                  │   ← Keys A-C
       │     go to S1                  │     still on S1
       │                               │
      S2                           S4 ●──── NEW
       │                               │   ← Key D
   ────┼────                           │     moves to S4
       │   ← Keys E-H                  │
       │     go to S2              S2  │
       │                               │
      S3                           ────┼────
       │                               │   ← Keys E-H
   ────┼────                           │     still on S2
       │   ← Keys I-L                  │
       │     go to S3              S3  │
                                       │
                                   ────┼────
                                       │   ← Keys I-L
                                       │     still on S3

Only keys in S4's arc (between S1 and S4) move!
≈ 1/N of total keys
```

### Replication with Consistent Hashing

```
┌─────────────────────────────────────────────────────────────────┐
│               REPLICA PLACEMENT ON RING                          │
└─────────────────────────────────────────────────────────────────┘

Replication Factor = 3

        ┌─────────────────────────────────┐
       ╱                                   ╲
      ╱    S1                               ╲
     │      │                                │
     │  Key X ────────────────────────►  S2  │
     │      │      │      │                  │
     │      │      │      │              S3  │
     │      │      │      │                  │
     │      │      │      └──────────────►   │
     │      │      │                         │
     │      │      └─────────────────────►   │
     │                                       │
      ╲                                     ╱
       ╲                                   ╱
        └─────────────────────────────────┘

Key X at position P:
  Replica 1: First distinct server clockwise (S1)
  Replica 2: Second distinct server clockwise (S2)
  Replica 3: Third distinct server clockwise (S3)

Note: Skip virtual nodes of same server!
If S1-v1 and S1-v2 are both clockwise from P,
only count S1 once.
```

### Algorithm Comparison

```
┌─────────────────────────────────────────────────────────────────┐
│                  ALGORITHM COMPARISON                            │
└─────────────────────────────────────────────────────────────────┘

Hash Ring:              Jump Hash:             Rendezvous:
┌─────────────┐        ┌─────────────┐        ┌─────────────┐
│ Ring +      │        │ Mathematical│        │ Compute     │
│ Binary      │        │ Formula     │        │ All Scores  │
│ Search      │        │ (no state)  │        │             │
└──────┬──────┘        └──────┬──────┘        └──────┬──────┘
       │                      │                      │
  ┌────▼────┐            ┌────▼────┐            ┌────▼────┐
  │O(log NV)│            │  O(1)   │            │  O(N)   │
  │ lookup  │            │ lookup  │            │ lookup  │
  └────┬────┘            └────┬────┘            └────┬────┘
       │                      │                      │
  ┌────▼────┐            ┌────▼────┐            ┌────▼────┐
  │Remove   │            │Only last│            │ Remove  │
  │any node │            │ bucket  │            │any node │
  └─────────┘            └─────────┘            └─────────┘

Best for:               Best for:              Best for:
• General use           • Sequential IDs       • Small clusters
• Frequent changes      • Append-only          • Simple impl
• Many nodes            • CDN, Caching         • Perfect balance
```

---

## ⚖️ Tradeoffs

### Virtual Node Count Tradeoffs

| Virtual Nodes | Memory | Balance | Lookup Time | Rebalance Time |
|---------------|--------|---------|-------------|----------------|
| 1 | Low | Poor | Fast | Fast |
| 10 | Low | Better | Fast | Fast |
| 100 | Medium | Good | Medium | Medium |
| 1000 | High | Excellent | Slower | Slower |

### Algorithm Selection Guide

| Scenario | Best Algorithm | Reason |
|----------|----------------|--------|
| General KV store | Ring + vnodes | Flexible, well-understood |
| CDN routing | Jump hash | Fast, perfect balance |
| Small service mesh | Rendezvous | Simple, no state |
| High-performance LB | Maglev | O(1) lookup, good balance |
| Redis Cluster | Hash slots | Manual control, simple migration |
| Variable capacity | Weighted ring | vnodes × weight |

### Consistent Hashing Limitations

| Limitation | Impact | Mitigation |
|------------|--------|------------|
| Hot keys | One node overloaded | Replication, caching |
| Sequential keys | Bad distribution | Better hash function |
| Rebalancing overhead | Temporary imbalance | Gradual migration |
| Memory for vnodes | Large clusters | Fewer vnodes, jump hash |

---

## 📝 Summary

Consistent hashing solves the fundamental problem of distributing data across a changing set of servers while minimizing data movement. By mapping both servers and keys to positions on a ring, adding or removing servers only affects keys in adjacent regions.

**Key concepts:**
1. **Hash ring** - Circular space where servers and keys coexist
2. **Clockwise assignment** - Keys belong to next server clockwise
3. **Virtual nodes** - Multiple positions per server for balance
4. **Minimal movement** - Adding/removing server moves ~1/N keys

**Algorithm choices:**
- **Ring + vnodes** - General purpose, flexible
- **Jump hash** - Fastest, but only sequential buckets
- **Rendezvous** - Perfect balance, O(N) lookup
- **Maglev** - High-performance load balancing
- **Hash slots** - Manual control (Redis Cluster)

**Production considerations:**
- Use 100-200 virtual nodes for good balance
- Consider rack/zone awareness for replicas
- Monitor key distribution for hot spots
- Implement gradual migration during rebalancing

The philosophy of consistent hashing extends beyond the algorithm: design systems where changes are proportional. When one thing changes, move one thing's worth of data not reorganize everything.

---

## ❓ Questions to Think About

### 1. Virtual nodes improve balance, but how many is optimal? What are the tradeoffs at different scales?

The optimal number of virtual nodes depends on cluster size, memory constraints, and acceptable imbalance.

**Mathematical analysis**: With V virtual nodes per server and N servers, the expected load on each server is 1/N of total keys. The standard deviation of load decreases proportionally to √(V). With V=100, the coefficient of variation (CV) is about 10%. With V=1000, CV drops to about 3%.

**Memory cost**: Each virtual node requires storing its hash position (8 bytes) plus a mapping to the physical server. For 1000 servers × 100 vnodes = 100,000 entries, this is about 1-2 MB negligible. For 1000 servers × 1000 vnodes = 1 million entries, it's 10-20 MB still manageable but worth considering.

**Lookup cost**: Binary search through the ring is O(log(N×V)). For 1000 servers × 100 vnodes, that's about 17 comparisons. For 1000 × 1000, it's about 20 comparisons. The difference is minimal in practice.

**Rebalancing cost**: When adding a server, we insert V positions into the ring and redistribute keys. More vnodes means more insertion operations and more keys moving (though still ~1/N total).

**Practical recommendations**:
- Small clusters (< 20 nodes): 50-100 vnodes per node
- Medium clusters (20-100 nodes): 100-200 vnodes
- Large clusters (100+ nodes): 150-200 vnodes (diminishing returns beyond)
- Memory-constrained: Use jump hash or fewer vnodes

The sweet spot is typically 100-200 vnodes good balance without excessive memory or lookup overhead.

### 2. When a server fails, its keys redistribute to the next server clockwise, potentially doubling that server's load. How do you handle this cascade risk?

Single-neighbor inheritance is a real problem. If server B is next to failed server A, B receives all of A's load, potentially causing B to also fail (cascade failure).

**Virtual nodes distribute the burden**: With many virtual nodes, A's load is scattered across the ring. A's failure redistributes keys to many different neighbors, not just one. No single server receives a catastrophic load increase.

**Replication provides redundancy**: If keys are replicated across 3 servers, losing one server means clients can read from the other 2 replicas. The read load is already distributed. Write load shifts to the remaining replicas, but that's typically lower volume.

**Bounded-load consistent hashing**: Google's algorithm explicitly limits how much load any server can take. When the natural choice is overloaded, the algorithm finds an alternative. This prevents cascade failures by construction.

**Capacity headroom**: Design for N-1 (or N-2) failures. Each server should have enough headroom to absorb additional load when neighbors fail. If running at 80% capacity, one server failure increases load to roughly 80% × N/(N-1).

**Rate limiting and circuit breakers**: Protect servers from sudden load spikes. If a server suddenly receives 2x traffic, rate limiting prevents it from becoming overwhelmed while the system rebalances.

**Gradual rebalancing**: Instead of immediately transferring all keys, do gradual migration. The failed server's keys are initially unavailable, but the redistribution happens slowly to avoid overwhelming recipients.

### 3. Consistent hashing provides ~1/N key movement when adding a server. But those keys need to be migrated while serving traffic. How do you implement live migration?

Live migration requires coordination between the old owner, new owner, and routing layer.

**Double-write during migration**: Write to both old and new owner during migration. This ensures consistency but doubles write load temporarily. Reads can come from either location.

**Read-through caching**: The new owner doesn't have data initially. On read miss, it fetches from the old owner, stores locally, and serves the response. Over time, popular keys migrate naturally.

**Background streaming**: Transfer keys from old to new owner in the background. Mark transferred keys as "migrated." Reads check migration status; if not migrated, forward to old owner.

**Versioned routing**: Route based on both key hash and migration version. Old version routes to old owner; new version routes to new owner. Increment version gradually, slot by slot.

**Redis Cluster approach**: Uses MIGRATING and IMPORTING slot states. During migration, the old owner returns ASK redirects for migrated keys. Clients follow redirects to the new owner. This provides correctness without requiring clients to be migration-aware.

**Preventing inconsistency**: The danger is writing to the old owner after the key has migrated to the new owner. Either use single-key transactions to check ownership before writes, or use double-write consistently.

**Throttling migration**: Don't migrate all keys instantly. Spread migration over time to limit impact on throughput and latency. Monitor system health and slow down if problems arise.

### 4. Hot keys (very popular keys) can overwhelm a single server regardless of how well the ring is balanced. What strategies address this?

Hot keys violate the assumption of uniform key popularity. The ring distributes keys evenly, but if one key gets 10% of all requests, its server gets 10% of load regardless of ring balance.

**Read replicas**: Replicate hot keys across multiple servers. Route reads to any replica randomly. This distributes read load. Writes still go to the primary, but reads are typically more frequent.

**Local caching**: Cache hot keys at the client or at a layer before the ring. If the cache handles 90% of requests, only 10% reach the hot server. This shifts load away from the ring.

**Key splitting**: Partition hot keys into sub-keys. User X's hot data becomes X-0, X-1, X-2, etc., distributed across multiple servers. Application logic recombines data as needed.

**Bounded-load hashing**: Route requests for hot keys to multiple servers based on current load. When the natural owner is overloaded, overflow to secondary servers.

**Dedicated hot-key servers**: Detect hot keys (through monitoring) and move them to dedicated, high-capacity servers outside the normal ring. This isolates hot-key impact.

**Rate limiting**: Limit requests per key. If a key exceeds limits, queue or reject excess requests. This protects the system at the cost of some requests failing.

**Detection is key**: Monitor per-key request rates. Without visibility, you can't know which keys are hot until they cause problems. Implement top-K tracking or sampling.

### 5. Rendezvous hashing has O(N) lookup too slow for large clusters. Are there optimizations that maintain its simplicity while improving performance?

Standard rendezvous hashing requires computing scores for all N servers, which doesn't scale. Several optimizations exist.

**Skeleton-based rendezvous**: Organize servers into groups. First, compute rendezvous within each group (O(G) where G is group size). Then compute rendezvous among group winners (O(N/G)). Total: O(G + N/G), minimized at G=√N.

**Approximate rendezvous**: Compute scores for a random sample of servers. The server with the highest score in the sample is likely close to the true winner. Trade accuracy for speed.

**Cached computations**: If the server set rarely changes, precompute and cache the top-k servers for each hash bucket. Lookups become O(1) table lookups. Cache invalidation on membership change is the complexity.

**Vectorized computation**: Modern CPUs can compute multiple hashes in parallel using SIMD instructions. Computing 16 scores takes roughly the same time as 1. This brings practical O(N) down by a constant factor.

**Partitioned rendezvous**: Divide the key space into P partitions. Each partition uses rendezvous among a subset of servers. Lookups first identify the partition (O(1)), then do rendezvous within the subset (O(N/P)).

**Hybrid approaches**: Use rendezvous for small clusters (< 100 servers) where O(N) is acceptable. Use ring hashing for larger clusters. Or use rendezvous for replica selection (N=3) after ring hashing identifies the primary.

The trade-off is always complexity vs. performance. Rendezvous's simplicity is valuable; only optimize if O(N) is actually your bottleneck.

### 6. Jump hash assumes buckets numbered 0 to n-1, making arbitrary removal impossible. How do you adapt it for systems where any server can fail?

Jump hash's limitation is fundamental to its design it can only handle adding/removing from the end. Adapting it for arbitrary removal requires workarounds.

**Indirection layer**: Maintain a mapping from logical bucket numbers (0 to n-1) to physical servers. Jump hash returns a logical bucket; look up the physical server. When a server fails, reassign its logical bucket to another server. New keys for that bucket go to the new server; existing keys need migration.

**Sparse numbering**: Number servers with gaps (0, 5, 10, ...). Removing server 5 doesn't require renumbering. Jump hash still uses sequential logical numbers, but the mapping is sparse. Capacity to remove is limited by the initial gaps.

**Multi-level hashing**: Use jump hash to select a cluster, then consistent hashing within the cluster. Arbitrary removal within a cluster uses ring hashing; jump hash handles cluster-level routing efficiently.

**Virtual server pool**: Maintain a pool of virtual server IDs. Physical servers are assigned virtual IDs. When a physical server fails, its virtual IDs are reassigned to surviving servers. Jump hash uses virtual IDs, oblivious to physical mapping.

**Probabilistic removal**: Mark buckets as "dead" rather than removing them. Dead buckets redirect to a fallback (perhaps the next bucket). This adds overhead proportional to the number of dead buckets.

**Accept the limitation**: For some use cases (CDNs with controlled rollout, append-only systems), jump hash's limitation is acceptable. Servers are added at the end; failed servers are replaced with new servers inheriting their number.

The cleanest approach is the indirection layer, trading O(1) lookup for O(1) + table lookup, which is still very fast.

### 7. Maglev builds a lookup table requiring O(M×N) computation when membership changes, where M is table size. How do you handle frequent membership changes?

Maglev's lookup table provides O(1) lookups but O(M×N) rebuilds. For M=65537 and N=100 servers, rebuilding takes tens of milliseconds fine for occasional changes, problematic for frequent ones.

**Incremental updates**: When adding a server, compute only the new server's permutation and fill in positions that were previously filled by other servers. This is still O(M) but with a smaller constant. Removal is trickier; you need to recompute which server now "wins" each position the removed server held.

**Lazy rebuilding**: Don't rebuild immediately. Queue membership changes and batch them. Rebuild every 1-10 seconds with accumulated changes. Stale routing during the rebuild window is acceptable if the window is short.

**Dual tables**: Maintain two lookup tables: current and next. Route using the current table while building the next table in the background. Swap atomically when the new table is ready. This hides rebuild latency.

**Sharded tables**: Partition the lookup table. Each shard can be rebuilt independently. Rebuild shards in parallel or round-robin. Total rebuild time is similar, but each individual rebuild is faster.

**Fallback during rebuild**: If the table is being rebuilt, fall back to a simpler algorithm (random selection, round-robin, or rendezvous) for the duration. Resume Maglev once the table is ready.

**Membership stability**: Design the system to minimize membership churn. Use health thresholds that don't flap. Batch server additions. Delay removing flaky servers. Less churn means fewer rebuilds.

The key insight is that Maglev is designed for stable membership with infrequent changes. If membership changes frequently, ring hashing might be more appropriate despite slower lookups.

### 8. Weighted consistent hashing assigns more virtual nodes to higher-capacity servers. But this increases memory proportionally. Are there memory-efficient alternatives for weighted distribution?

Virtual nodes are simple but memory-hungry for fine-grained weights. With weights 1:2:3 and 100 base vnodes, you need 100+200+300=600 vnodes. For 1000 servers with heterogeneous weights, memory grows quickly.

**Weighted rendezvous**: Adjust scores by weight without additional memory. `score = -log(hash) / weight`. Higher-weight servers get higher scores more often. No virtual nodes needed.

**Weighted jump hash variations**: Modify jump hash to account for weights. This is an active research area; Google's "Multi-Probe Consistent Hashing" provides weighted distribution with O(1) lookup and O(1) memory per server.

**Two-level hashing**: First-level hash into weight-proportional buckets (server 1 gets 1/6 of buckets, server 2 gets 2/6, server 3 gets 3/6). Second-level: within each bucket, select the specific server. Total memory is O(number of buckets), not O(total virtual nodes).

**Probabilistic weighting**: Route to servers with probability proportional to weight. For deterministic routing, use the key hash to seed the probabilistic selection. This is memoryless but requires careful implementation to be consistent (same key always goes to same server).

**Compressed virtual nodes**: Instead of storing each virtual node's hash, store parameters (server ID, seed) and compute hashes on demand. Trading CPU for memory.

**Dynamic reweighting**: Start with equal weights. Adjust virtual node count dynamically based on observed load. Add/remove vnodes one at a time as needed. Memory grows only as fast as imbalance requires.

The best choice depends on how often weights change, how precise they need to be, and whether you can tolerate probabilistic vs. deterministic routing.

### 9. How do you test that a consistent hashing implementation actually provides the properties it claims minimal movement, good balance, correct routing?

Testing consistent hashing requires property-based testing beyond simple unit tests.

**Minimal movement verification**: Add a server, measure what fraction of keys changed servers. Should be approximately 1/(N+1). Remove a server, measure again. Should be approximately 1/N. Run with many random server configurations and key sets.

**Balance testing**: With N servers and K keys (K >> N), count keys per server. Measure standard deviation. With sufficient virtual nodes, CV should be low (< 10%). Test with various N and K combinations.

**Consistency testing**: For any key, the assigned server should be deterministic. Hash the same key repeatedly, verify same server. Add/remove unrelated servers, verify the key still maps to its server (unless the change affected its server).

**Reproducibility**: Given the same servers and key, different instances of the hasher should return the same result. Important for distributed systems where routing must be consistent across nodes.

**Edge cases**: Empty ring, single server, key that hashes to exactly a server position, maximum hash value (wrap-around), hash collisions.

**Performance regression**: Benchmark lookup latency. If changes increase latency beyond thresholds, tests fail. Memory usage benchmarks prevent unintentional growth.

**Fuzz testing**: Generate random sequences of add/remove/lookup operations. Verify invariants hold throughout: no crashes, consistent routing during stable periods, bounded imbalance.

**Comparison testing**: Compare against a known-correct reference implementation. Or compare two implementations of the same algorithm. Discrepancies indicate bugs.

### 10. Consistent hashing was designed for caching and storage. How does it apply to other distributed systems problems like job scheduling or stream partitioning?

Consistent hashing's core property stable assignment under membership changes applies broadly beyond storage.

**Job scheduling**: Hash job IDs to worker nodes. When a worker joins/leaves, only jobs assigned to that worker are affected. Jobs on other workers continue uninterrupted. This provides affinity: the same job type tends to go to the same worker, enabling worker specialization.

**Stream partitioning**: Kafka uses consistent hashing to assign partitions to consumers. When a consumer joins/leaves, partition reassignment is minimized. This reduces the rebalancing storm that would occur with naive assignment.

**Load balancing**: Route requests by session ID to backend servers. Sessions stay on the same server (for server-side state) unless that server fails. Server addition/removal affects only proportional traffic.

**Sharded databases**: MySQL Cluster, CockroachDB, and others use consistent hashing to distribute data. The principles are identical: minimize data movement during cluster changes.

**CDN routing**: Consistent hashing determines which edge node caches which content. Content rarely moves between edges, maximizing cache hit rates.

**Actor placement**: Distributed actor systems (Akka, Orleans) use consistent hashing to place actors on nodes. Actor state is local; moving actors is expensive. Consistent hashing minimizes actor migrations.

**Consensus group assignment**: In multi-Raft systems, consistent hashing can assign keys to Raft groups. Each group handles a portion of the keyspace. Group membership changes minimally affect which group handles which keys.

The common thread: whenever you have entities (keys, jobs, sessions) that should have stable assignments to resources (servers, workers, partitions), and resources change over time, consistent hashing provides stable, minimal-disruption assignment.
