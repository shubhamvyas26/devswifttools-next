---
title: "Partitioning and Sharding at Scale"
description: "A deep dive into data partitioning key-range vs hash partitioning, consistent hashing, virtual nodes, compound partition keys, and the challenges of rebalancing. We explore how to scale databases to billions of records while avoiding hotspots."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["sharding", "partitioning", "consistent-hashing", "scalability", "distributed-databases"]
date: "2024-02-08"
author: "DevSwiftTools"
readtime: "60"
---

# Partitioning and Sharding at Scale

---

## 🔥 The Problem

Your database has 500 million users. Each user has an average of 1KB of profile data, 100KB of activity history, and 50KB of preferences. That's 75TB of data. A single PostgreSQL instance maxes out at maybe 10TB before performance degrades catastrophically. Even if you could fit the data, you can't serve 100,000 queries per second from one machine.

You add read replicas. Now you can serve 500,000 reads per second across 5 replicas. But writes still go through the single primary. Your write throughput is capped at 10,000 writes per second. You need 50,000 writes per second. And your data is still growing you're adding 1 million users per month.

Replication doesn't solve this. Replication copies data to multiple machines for fault tolerance and read scaling. But every replica has all the data. You can't fit 75TB on each machine, and you can't scale writes beyond a single primary.

You need partitioning. Partitioning splits the data across multiple machines. Each machine holds a subset users A-M on partition 1, users N-Z on partition 2. Now you can have 75TB across 10 machines with 7.5TB each. And writes are distributed: writes for users A-M go to partition 1, N-Z to partition 2. You've scaled both storage and write throughput.

But partitioning introduces hard problems. How do you decide which data goes where? What happens when users starting with A are 10x more active than users starting with Z? How do you add machines without copying all the data? How do you query across partitions? These questions have answers, but the answers involve tradeoffs that will shape your entire architecture.

---

## 💡 Inspiration

Partitioning is as old as databases themselves. In the 1980s, "partitioning" often meant putting different tables on different disks crude, but it worked when a disk held 100MB and databases had millions of rows.

The modern era of partitioning began with Google's Bigtable (2006), which partitioned data by key ranges and automatically split partitions as they grew. Amazon's Dynamo (2007) used consistent hashing to distribute data evenly and minimize data movement when nodes joined or left. These papers influenced nearly every distributed database that followed.

Consistent hashing, invented by Karger et al. in 1997, was the key algorithmic breakthrough. Before consistent hashing, adding a server to a hash-based system required rehashing all keys moving most of your data. Consistent hashing arranges servers on a virtual ring; adding a server only moves keys between its neighbors, about 1/N of the data.

The compound partition key pattern, popularized by Cassandra, combined the benefits of hash partitioning (even distribution) with range partitioning (efficient range queries within a partition). You hash the partition key for distribution but keep clustering keys sorted within each partition. This insight made time-series databases and activity feeds practical at scale.

Today, partitioning is built into every major distributed database. But understanding how it works and its tradeoffs remains essential for designing systems that scale.

---

## 🛠️ The Solution (Overview)

We have three main partitioning strategies:

**Key-Range Partitioning**: Assign contiguous ranges of keys to each partition. Partition 1 holds user_id 1-1,000,000; partition 2 holds 1,000,001-2,000,000. This supports efficient range queries (find all users with IDs 500-1000 → single partition) but can create hotspots if writes cluster in a key range (all new users have the highest IDs → all writes hit the last partition).

**Hash Partitioning**: Apply a hash function to the key; the hash determines the partition. `partition = hash(user_id) % num_partitions`. This distributes data evenly regardless of key patterns, but destroys key ordering range queries must scan all partitions.

**Compound Partition Keys**: Combine hash and range. Use a hash of one column (the partition key) to choose the partition, then sort by another column (the clustering key) within the partition. `PRIMARY KEY ((user_id), timestamp)` hashes user_id for distribution but keeps each user's events sorted by timestamp.

**Consistent hashing** is a refinement of hash partitioning that minimizes data movement when partitions are added or removed. Instead of `hash % N` (which redistributes most keys when N changes), consistent hashing arranges partitions on a ring. Adding a partition only moves keys between its neighbors.

**Virtual nodes** further improve consistent hashing by placing multiple ring positions per physical node, evening out the distribution and making rebalancing smoother.

---

## 🔍 Detailed Explanation

### Partitioning vs. Replication

Let's be clear about the difference, because they're often confused:

**Replication** copies data across machines. Every replica has all the data. Purpose: fault tolerance (survive machine failure) and read scalability (spread read load).

**Partitioning** splits data across machines. Each partition has different data. Purpose: storage scalability (fit more data than one machine can hold) and write scalability (spread write load).

In production, you use both. Each partition is replicated for fault tolerance:

```
Full Dataset: Users 1 - 3,000,000

Partition 1: Users 1-1,000,000
├── Replica A (leader)
├── Replica B
└── Replica C

Partition 2: Users 1,000,001-2,000,000
├── Replica D (leader)
├── Replica E
└── Replica F

Partition 3: Users 2,000,001-3,000,000
├── Replica G (leader)
├── Replica H
└── Replica I
```

Each partition has 3 replicas (fault tolerance). The data is split across 3 partitions (scalability). 9 total nodes for a 3x replicated, 3-partition setup.

### Key-Range Partitioning

Key-range partitioning assigns contiguous key ranges to each partition. Think of encyclopedia volumes: A-D, E-H, I-L, etc.

```
Partition assignment (by user_id):
Partition 1: user_id 1 - 1,000,000
Partition 2: user_id 1,000,001 - 2,000,000
Partition 3: user_id 2,000,001 - 3,000,000
```

**Advantages**:

1. **Range queries are efficient**: "Find users 50,000 to 60,000" hits only partition 1. The data is contiguous on disk, fast to scan.

2. **Sorted data**: Within each partition, keys are sorted. Queries like "find the 100 oldest users" are fast (read from the start of partition 1).

3. **Simple mental model**: Easy to understand which partition holds which data.

**Disadvantages**:

1. **Hotspots from write patterns**: If writes cluster in a key range, one partition gets all the load. Classic example: auto-incrementing IDs. New users get the highest IDs, so all new user writes hit the last partition.

2. **Uneven distribution**: If keys aren't uniformly distributed, partitions have different sizes. Last names starting with S-T might be far more common than X-Z.

3. **Manual boundary management**: As data grows, you need to split partitions. Choosing boundaries requires understanding data distribution.

**Used by**: HBase, Bigtable, MongoDB (range sharding), TiDB

**The Hotspot Problem**

Time-series data is the classic hotspot scenario. If you partition sensor readings by timestamp:

```
Partition 1: January 2024
Partition 2: February 2024
Partition 3: March 2024 (current month)

All current writes → Partition 3 (HOT!)
Partitions 1-2 are idle (cold)
```

Solutions:

1. **Compound partition key**: Partition by (sensor_id, timestamp). Different sensors write to different partitions, spreading the load.

2. **Random prefix**: Add a random digit to the key: "5_2024-03-15" instead of "2024-03-15". Writes spread across 10 partitions (0-9 prefixes). Downside: range queries need 10 scans.

3. **Bucketing**: Partition by hour instead of month. More granular, but range queries across hours need multiple partition scans.

**The Celebrity Problem**

Similar to the time-series hotspot, but for single hot keys. Justin Bieber's follower list has 100 million entries. If followers are stored under the followed user's ID:

```
Partition 1: Followings for user_id 1-1M
Partition 2: Followings for user_id 1M-2M
...
Partition N: Followings for Justin Bieber (user_id 12345)

All Bieber followers → Partition N (HOT!)
```

Solutions:

1. **Application-level sharding**: Split hot keys manually. Bieber's followers in "bieber_0", "bieber_1", ... "bieber_99". Query all 100 shards, combine results.

2. **Separate hot key storage**: Move exceptionally hot keys to dedicated infrastructure (in-memory, heavily replicated).

3. **Fan-out on write**: Instead of storing a follower list, write a copy of each Bieber tweet to each follower's feed. This is what Twitter does (with hybrid approaches for very popular accounts).

### Hash Partitioning

Hash partitioning applies a hash function to the key and uses the hash to determine the partition:

```
partition = hash(key) % num_partitions

Examples (4 partitions):
hash("user:123") = 2847382 % 4 = 2 → Partition 2
hash("user:456") = 1293847 % 4 = 3 → Partition 3
hash("user:789") = 8473629 % 4 = 1 → Partition 1
```

A good hash function distributes keys uniformly, regardless of key patterns:

```
4 partitions, 1 million keys:
Partition 0: ~250,000 keys (25%)
Partition 1: ~250,000 keys (25%)
Partition 2: ~250,000 keys (25%)
Partition 3: ~250,000 keys (25%)
```

Sequential IDs, alphabetical names, random UUIDs all get distributed evenly.

**Advantages**:

1. **Even distribution**: No hotspots from key patterns. Even if all your users have names starting with 'A', they're spread across partitions.

2. **Works with any key type**: Strings, integers, compound keys anything hashable.

3. **Simple routing**: Given a key, compute the partition directly.

**Disadvantages**:

1. **No range queries**: Keys "user:100" and "user:101" are on different partitions (probably). "Find users 100-200" requires scanning all partitions.

2. **Rebalancing pain**: `hash(key) % 3` and `hash(key) % 4` give different results for most keys. Adding one partition moves ~75% of data.

3. **Ordering lost**: Within a partition, data isn't sorted by key.

**Used by**: Cassandra, DynamoDB, Riak, Redis Cluster

**Hash Function Choice**

Don't use cryptographic hashes (MD5, SHA-256) for partitioning. They're designed for security, not speed.

Use fast non-cryptographic hashes:
- **MurmurHash3**: Good distribution, fast, widely used (Cassandra uses this)
- **xxHash**: Extremely fast, good distribution
- **CityHash**: Google's hash, optimized for short strings
- **FNV-1a**: Simple, decent distribution, easy to implement

Performance comparison (hashing 1 million 16-byte keys):
```
xxHash:     ~50ms
MurmurHash: ~80ms
CityHash:   ~60ms
MD5:        ~400ms (8x slower)
SHA-256:    ~600ms (12x slower)
```

For partitioning, you're hashing every key on every operation. Speed matters.

### Consistent Hashing

The problem with simple hash partitioning is rebalancing. If you have 3 partitions and add a 4th:

```
Before: partition = hash(key) % 3
After:  partition = hash(key) % 4

Key "user:1000": hash=12345
  Before: 12345 % 3 = 0 → Partition 0
  After:  12345 % 4 = 1 → Partition 1  (MOVED)

~75% of keys change partitions!
```

Consistent hashing fixes this. Instead of modular arithmetic, it uses a ring:

1. Hash the partition/node names to positions on a ring (0 to 2^32-1)
2. Hash each key to a position on the ring
3. Each key belongs to the first partition clockwise from its position

```
Ring (0 to 360 degrees):

          0°
          │
   Node A │  Node B
   (45°)  │  (120°)
      \   │   /
       \  │  /
  270° ───●───── 90°
       /  │  \
      /   │   \
   Node D │  Node C
   (315°) │  (200°)
          │
         180°

Key at 50° → Node B (first node clockwise, at 120°)
Key at 300° → Node D (first node clockwise, at 315°)
Key at 320° → Node A (wraps around to 45°)
```

Adding a node:

```
Add Node E at 180°:

Before:
Keys from 120° to 200° → Node C
Keys from 200° to 315° → Node D

After:
Keys from 120° to 180° → Node E (these moved from C)
Keys from 180° to 200° → Node C
Keys from 200° to 315° → Node D

Only keys between 120° and 180° moved!
That's ~16% of keys (60° out of 360°), not 75%.
```

Adding a node to an N-node ring moves only ~1/N of keys on average.

**Virtual Nodes (Vnodes)**

With few physical nodes, distribution can be uneven:

```
4 nodes on ring:
Node A: 45° - 120°  (75°, 20.8%)
Node B: 120° - 200° (80°, 22.2%)
Node C: 200° - 315° (115°, 31.9%)  ← Has 50% more than A!
Node D: 315° - 45°  (90°, 25.0%)
```

Virtual nodes solve this. Each physical node gets multiple positions on the ring:

```
Physical Node A → Virtual nodes: A_0, A_1, A_2, ..., A_255
Physical Node B → Virtual nodes: B_0, B_1, B_2, ..., B_255

4 physical nodes × 256 virtual nodes = 1024 ring positions
```

With 1024 positions randomly distributed, each physical node handles ~25% ± 1%.

Additional benefits:
- **Heterogeneous nodes**: A powerful server gets 512 vnodes; a weaker one gets 128.
- **Smoother rebalancing**: When a node fails, its vnodes' data spreads to many survivors, not just its two neighbors.
- **Gradual migration**: Move vnodes one at a time, reducing impact.

Here's a Go implementation of consistent hashing with virtual nodes:

```go
package consistenthash

import (
    "hash/crc32"
    "sort"
    "strconv"
    "sync"
)

type ConsistentHash struct {
    mu       sync.RWMutex
    ring     []uint32          // Sorted hash values on the ring
    vnodeMap map[uint32]string // Hash position → physical node
    vnodes   int               // Virtual nodes per physical node
}

func New(vnodes int) *ConsistentHash {
    return &ConsistentHash{
        ring:     []uint32{},
        vnodeMap: make(map[uint32]string),
        vnodes:   vnodes,
    }
}

func (ch *ConsistentHash) AddNode(node string) {
    ch.mu.Lock()
    defer ch.mu.Unlock()

    for i := 0; i < ch.vnodes; i++ {
        // Hash the virtual node identifier
        vnodeKey := node + "_vnode_" + strconv.Itoa(i)
        hash := crc32.ChecksumIEEE([]byte(vnodeKey))

        ch.ring = append(ch.ring, hash)
        ch.vnodeMap[hash] = node
    }

    // Keep ring sorted for binary search
    sort.Slice(ch.ring, func(i, j int) bool {
        return ch.ring[i] < ch.ring[j]
    })
}

func (ch *ConsistentHash) RemoveNode(node string) {
    ch.mu.Lock()
    defer ch.mu.Unlock()

    // Remove all vnodes for this physical node
    for i := 0; i < ch.vnodes; i++ {
        vnodeKey := node + "_vnode_" + strconv.Itoa(i)
        hash := crc32.ChecksumIEEE([]byte(vnodeKey))

        delete(ch.vnodeMap, hash)

        // Remove from ring
        for j := 0; j < len(ch.ring); j++ {
            if ch.ring[j] == hash {
                ch.ring = append(ch.ring[:j], ch.ring[j+1:]...)
                break
            }
        }
    }
}

func (ch *ConsistentHash) GetNode(key string) string {
    ch.mu.RLock()
    defer ch.mu.RUnlock()

    if len(ch.ring) == 0 {
        return ""
    }

    hash := crc32.ChecksumIEEE([]byte(key))

    // Binary search for first ring position >= key hash
    idx := sort.Search(len(ch.ring), func(i int) bool {
        return ch.ring[i] >= hash
    })

    // Wrap around to start if we're past the end
    if idx == len(ch.ring) {
        idx = 0
    }

    return ch.vnodeMap[ch.ring[idx]]
}

// GetNodes returns N nodes for replication
func (ch *ConsistentHash) GetNodes(key string, n int) []string {
    ch.mu.RLock()
    defer ch.mu.RUnlock()

    if len(ch.ring) == 0 || n <= 0 {
        return nil
    }

    hash := crc32.ChecksumIEEE([]byte(key))
    idx := sort.Search(len(ch.ring), func(i int) bool {
        return ch.ring[i] >= hash
    })

    seen := make(map[string]bool)
    nodes := make([]string, 0, n)

    for len(nodes) < n && len(seen) < len(ch.vnodeMap) {
        if idx >= len(ch.ring) {
            idx = 0
        }

        node := ch.vnodeMap[ch.ring[idx]]
        if !seen[node] {
            seen[node] = true
            nodes = append(nodes, node)
        }
        idx++
    }

    return nodes
}
```

### Compound Partition Keys

Compound keys combine hash distribution with sorted data within partitions. This is the pattern Cassandra and DynamoDB use for time-series and activity data.

The primary key has two parts:
- **Partition key**: Hashed for distribution
- **Clustering key**: Sorted within the partition

```sql
-- Cassandra CQL
CREATE TABLE sensor_readings (
    sensor_id UUID,
    timestamp TIMESTAMP,
    value DOUBLE,
    PRIMARY KEY ((sensor_id), timestamp)
);
--              ^^^^^^^^^^  ^^^^^^^^^
--              partition   clustering
--              (hashed)    (sorted)
```

How it works:

```
Partitioning:
hash(sensor_id) → determines which partition

Within partition:
Rows sorted by timestamp

Data layout:
Partition 0: sensor_A readings (sorted by timestamp)
             [2024-01-01 00:00, 23.5]
             [2024-01-01 00:01, 23.6]
             [2024-01-01 00:02, 23.4]

Partition 1: sensor_B readings (sorted by timestamp)
             [2024-01-01 00:00, 18.2]
             [2024-01-01 00:01, 18.1]
             ...
```

**Query efficiency**:

```sql
-- Efficient: Single partition, range scan
SELECT * FROM sensor_readings
WHERE sensor_id = 'sensor_A'
AND timestamp > '2024-01-01' AND timestamp < '2024-01-02';

-- Efficient: Single partition, sorted access
SELECT * FROM sensor_readings
WHERE sensor_id = 'sensor_A'
ORDER BY timestamp DESC LIMIT 100;

-- Inefficient: All partitions (scatter-gather)
SELECT * FROM sensor_readings
WHERE timestamp > '2024-01-01' AND timestamp < '2024-01-02';
-- Must query ALL partitions, combine results
```

The compound key pattern is perfect for:
- **Time-series**: Partition by entity (sensor, user), sort by time
- **Activity feeds**: Partition by user, sort by activity time
- **Chat messages**: Partition by conversation, sort by message time
- **Version history**: Partition by document, sort by version

### Rebalancing Strategies

When you add or remove nodes, data must move. The strategy determines how painful this is.

**Fixed Number of Partitions**

Create more partitions than nodes upfront. Partitions don't change; they just move between nodes.

```
Initial: 1000 partitions, 10 nodes
Node 1: Partitions 0-99
Node 2: Partitions 100-199
...
Node 10: Partitions 900-999

Add node 11:
Move ~90 partitions (evenly from all nodes)
Node 1: Partitions 0-90  (lost 9)
Node 2: Partitions 100-190 (lost 9)
...
Node 11: Partitions from all others (gained 90)
```

**Pros**: Simple, predictable data movement
**Cons**: Must choose partition count upfront. Too few = large partitions (slow queries, difficult splits). Too many = metadata overhead (tracking 1 million partitions is expensive).

**Used by**: Elasticsearch, Couchbase, Riak, early Kafka

**Dynamic Partitions**

Start with few partitions, split when they grow too large, merge when they shrink.

```
Initial: 1 partition
Partition grows to 10GB → split into 2 × 5GB partitions
Split continues as data grows
Delete data → merge small partitions
```

**Pros**: Adapts to actual data distribution
**Cons**: Splits happen during writes (performance impact). Complex to implement correctly.

**Used by**: HBase, MongoDB, TiDB, CockroachDB

**Proportional to Nodes**

Fixed number of partitions per node. Adding a node creates new partitions.

```
256 partitions per node:
4 nodes → 1024 partitions
5 nodes → 1280 partitions (new node creates 256)
```

**Pros**: Scales naturally, balanced by construction
**Cons**: Partition boundaries change when nodes change (affects range queries)

**Used by**: Cassandra

**Rebalancing Best Practices**

1. **Manual trigger, automatic execution**: Automatic rebalancing can trigger at the worst time (peak load, during an incident). Let humans decide when to rebalance; let the system do the work.

2. **Throttle aggressively**: Rebalancing moves data over the network and writes to disk. Limit bandwidth (e.g., 50 MB/s per node) to avoid impacting production queries.

3. **Gradual migration**: Don't flip instantly. Copy data to the new location, dual-write during a transition period, then switch reads, then stop writes to the old location. This allows rollback.

4. **Verify integrity**: After rebalancing, verify that all data is in the correct place. Checksums, row counts, sample queries.

5. **One node at a time**: Adding 5 nodes at once is 5x the data movement. Add one, let it stabilize, add the next.

### Request Routing

How does a client know which partition holds its data?

**Approach 1: Any-Node (Gossip-based)**

Client connects to any node. That node either has the data or forwards to the correct node.

```
Client → Node A → (forwards to) → Node C (has data) → Response
```

All nodes maintain a routing table via gossip protocol. Clients don't need special logic.

**Pros**: Simple client, automatic discovery
**Cons**: Extra network hop for forwarded requests

**Used by**: Cassandra, Riak

**Approach 2: Routing Tier**

A dedicated routing layer (proxy) knows the partition map and routes requests.

```
Client → Router → Correct Node → Response
```

Routers can be replicated for fault tolerance. Clients only know about routers.

**Pros**: Clients are simple, routing logic centralized
**Cons**: Routers can be bottleneck, extra hop

**Used by**: MongoDB (mongos), Redis Cluster (proxy mode)

**Approach 3: Smart Client**

Client maintains the routing table and connects directly to the correct node.

```
Client (has routing table) → Correct Node → Response
```

Clients discover the topology on startup and update when it changes.

**Pros**: Lowest latency (direct connection)
**Cons**: Complex client, clients must handle topology changes

**Used by**: Cassandra (DataStax driver), Redis Cluster (MOVED redirection), Kafka

**Routing Table Maintenance**

Where does the routing table come from?

- **ZooKeeper/etcd**: Centralized metadata store. Nodes register; clients watch for changes. (HBase, Kafka, SolrCloud)
- **Gossip protocol**: Nodes exchange routing info with each other. Eventually consistent, no single point of failure. (Cassandra, Riak)
- **Config servers**: Dedicated metadata nodes. (MongoDB config servers)

---

## 🏗️ Architecture

Here's how partitioning fits into a typical distributed database architecture:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    PARTITIONED DATABASE ARCHITECTURE                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         CLIENT LAYER                                  │  │
│  │                                                                       │  │
│  │    Smart Client                  Thin Client                         │  │
│  │    ┌─────────────────┐           ┌─────────────────┐                │  │
│  │    │ Has routing     │           │ Simple          │                │  │
│  │    │ table, connects │           │ connect to      │                │  │
│  │    │ directly to     │           │ any node or     │                │  │
│  │    │ correct partition│           │ router          │                │  │
│  │    └────────┬────────┘           └────────┬────────┘                │  │
│  │             │                             │                          │  │
│  └─────────────┼─────────────────────────────┼──────────────────────────┘  │
│                │                             │                              │
│                ▼                             ▼                              │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    ROUTING / COORDINATION LAYER                       │  │
│  │                                                                       │  │
│  │    ┌─────────────┐     ┌─────────────┐     ┌─────────────┐          │  │
│  │    │  Router /   │     │  Router /   │     │   Config    │          │  │
│  │    │  Proxy      │     │  Proxy      │     │   Server    │          │  │
│  │    │             │     │             │     │  (metadata) │          │  │
│  │    └──────┬──────┘     └──────┬──────┘     └──────┬──────┘          │  │
│  │           │                   │                   │                  │  │
│  │           │         Partition Map                 │                  │  │
│  │           │         ┌─────────────────────────────┘                  │  │
│  │           │         │                                                │  │
│  │           │         │  Partition 0 → Node A, B, C                   │  │
│  │           │         │  Partition 1 → Node D, E, F                   │  │
│  │           │         │  Partition 2 → Node G, H, I                   │  │
│  │           │         │  ...                                          │  │
│  │           │         │                                                │  │
│  └───────────┼─────────┼────────────────────────────────────────────────┘  │
│              │         │                                                    │
│              ▼         ▼                                                    │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         DATA LAYER                                    │  │
│  │                                                                       │  │
│  │   Partition 0 (Users A-H)      Partition 1 (Users I-P)              │  │
│  │   ┌─────────────────────┐      ┌─────────────────────┐              │  │
│  │   │  ┌───┐ ┌───┐ ┌───┐ │      │  ┌───┐ ┌───┐ ┌───┐ │              │  │
│  │   │  │ A │ │ B │ │ C │ │      │  │ D │ │ E │ │ F │ │              │  │
│  │   │  │(L)│ │   │ │   │ │      │  │(L)│ │   │ │   │ │              │  │
│  │   │  └───┘ └───┘ └───┘ │      │  └───┘ └───┘ └───┘ │              │  │
│  │   │   Leader + 2 Replicas │    │   Leader + 2 Replicas │            │  │
│  │   └─────────────────────┘      └─────────────────────┘              │  │
│  │                                                                       │  │
│  │   Partition 2 (Users Q-Z)      ...more partitions...                │  │
│  │   ┌─────────────────────┐                                            │  │
│  │   │  ┌───┐ ┌───┐ ┌───┐ │                                            │  │
│  │   │  │ G │ │ H │ │ I │ │                                            │  │
│  │   │  │(L)│ │   │ │   │ │                                            │  │
│  │   │  └───┘ └───┘ └───┘ │                                            │  │
│  │   └─────────────────────┘                                            │  │
│  │                                                                       │  │
│  │   Each partition: 3 replicas (1 leader, 2 followers)                │  │
│  │   Writes → Leader → Replicates to followers                         │  │
│  │   Reads → Any replica (or leader for strong consistency)            │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    CROSS-PARTITION QUERIES                            │  │
│  │                                                                       │  │
│  │   Query: SELECT * FROM users WHERE age > 30                          │  │
│  │                                                                       │  │
│  │   Strategy: Scatter-Gather                                           │  │
│  │   ┌──────────────────────────────────────────────────────────────┐  │  │
│  │   │                                                               │  │  │
│  │   │   Coordinator                                                │  │  │
│  │   │       │                                                       │  │  │
│  │   │   ┌───┴───┬───────┬───────┐                                  │  │  │
│  │   │   ▼       ▼       ▼       ▼                                  │  │  │
│  │   │  P0      P1      P2      P3                                  │  │  │
│  │   │   │       │       │       │                                  │  │  │
│  │   │   ▼       ▼       ▼       ▼                                  │  │  │
│  │   │  results results results results                             │  │  │
│  │   │   │       │       │       │                                  │  │  │
│  │   │   └───────┴───────┴───────┘                                  │  │  │
│  │   │              │                                                │  │  │
│  │   │              ▼                                                │  │  │
│  │   │         Merge & Return                                       │  │  │
│  │   │                                                               │  │  │
│  │   └──────────────────────────────────────────────────────────────┘  │  │
│  │                                                                       │  │
│  │   Performance: O(number of partitions) - expensive!                  │  │
│  │   Optimization: Indexes, partition pruning, parallel execution       │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Strategy | Pros | Cons | Best For |
|----------|------|------|----------|
| **Key-Range** | Range queries efficient, sorted data | Hotspots from sequential writes | Time-series with known access patterns, range scans |
| **Hash** | Even distribution, no hotspots | No range queries, rebalancing pain | Random access patterns, write-heavy |
| **Consistent Hash** | Minimal rebalancing (1/N keys move) | Complex to implement, still no range queries | Dynamic cluster membership |
| **Compound Keys** | Distribution + range within partition | Limited to single-partition range queries | Time-series, activity feeds, chat |
| **Fixed Partitions** | Simple rebalancing | Must size upfront | Stable workloads, known growth |
| **Dynamic Partitions** | Adapts to data | Split overhead, complexity | Variable workloads, unpredictable growth |

**Decision Framework**:

1. **Do you need range queries?** → Key-range or compound keys
2. **Are writes sequential (timestamps, auto-increment)?** → Avoid key-range on that column; use compound keys
3. **Is cluster membership stable?** → Fixed partitions are simpler; otherwise consistent hashing
4. **What's your data size growth pattern?** → Dynamic partitions if unpredictable
5. **Do you have hot keys?** → Plan for explicit sharding of hot data

---

## 📝 Summary

Partitioning splits data across multiple machines, enabling storage and write scalability beyond a single node. Combined with replication, it provides both scalability and fault tolerance.

**Key-range partitioning** assigns contiguous key ranges to partitions. It supports efficient range queries but creates hotspots when writes cluster (sequential IDs, timestamps). Used by HBase, Bigtable, MongoDB range sharding.

**Hash partitioning** applies a hash function to distribute keys evenly. No hotspots, but range queries must scan all partitions. The basic `hash % N` approach moves most data when N changes.

**Consistent hashing** arranges partitions on a ring. Adding/removing partitions moves only ~1/N of keys. Virtual nodes (multiple ring positions per physical node) improve distribution and enable heterogeneous node capacity.

**Compound partition keys** combine hash distribution with sorted data within partitions. Hash the partition key for distribution; sort by clustering key within. Perfect for time-series, activity feeds, chat any data with an entity ID and timestamp.

**Rebalancing** is necessary when nodes join or leave. Strategies include fixed partitions (simple but must size upfront), dynamic partitions (adapts but complex), and proportional to nodes (scales naturally). Always throttle rebalancing and verify data integrity.

**Request routing** connects clients to the correct partition. Options: any-node with forwarding (Cassandra), dedicated routing tier (MongoDB mongos), or smart clients with embedded routing (Kafka, Redis Cluster).

---

## ❓ Questions to Think About

1. **You're building a social network. How do you partition user data vs. the social graph (friend relationships)?**

   This exposes the challenge of multiple partition keys. User data (profiles) is naturally partitioned by user_id. But the social graph has two users per edge (friend_a, friend_b). Partition by friend_a? Then "who are friend_b's friends?" requires scanning all partitions. Solutions: store each edge twice (once per direction), use separate storage for graph queries (Neo4j, Dgraph), or accept scatter-gather for some queries. This illustrates that different access patterns may need different partitioning strategies sometimes for the same data.

2. **Your hash-partitioned database has 10 partitions. You add 10 more nodes but keep 10 partitions. What happens?**

   This tests understanding of partitions vs. nodes. Partitions are logical; nodes are physical. With 10 partitions and 20 nodes, each partition now has 2 replicas per node, or some nodes are idle. You haven't improved write scalability (still 10 write leaders). You've only improved read capacity and fault tolerance. To scale writes, you need more partitions which means data movement or repartitioning.

3. **Cassandra uses consistent hashing with virtual nodes. Why not just use `hash % N`?**

   `hash % N` redistributes ~(N-1)/N of keys when you add one node. In a 10-node cluster, adding one node moves 90% of data. With consistent hashing, adding one node moves only ~1/N (10%). Virtual nodes improve on basic consistent hashing by evening out distribution (avoiding the "one node has 2x the data" problem) and spreading a failed node's load across many survivors, not just its two ring neighbors.

4. **You partition by user_id, but one user has 100x more data than average. How do you handle this?**

   This is the "whale" or "celebrity" problem. Options: (1) Explicit sharding split the large user's data into "user_123_part_0", "user_123_part_1", etc. Application logic handles the split. (2) Separate storage move the large user to dedicated infrastructure. (3) Accept the imbalance if it's one user out of millions, the partition is only slightly larger. (4) Change the data model aggregate or summarize instead of storing every item. The right answer depends on the access pattern and how severe the imbalance is.

5. **Your partition key is timestamp. Writes are 10,000/second. What happens?**

   All writes hit the "current" partition (today, this hour, this minute, depending on granularity). That partition is a hotspot while others are idle. Solutions: (1) Compound key with another dimension that distributes writes (sensor_id + timestamp). (2) Random prefix (spreads writes but breaks range queries). (3) Finer partitioning (by minute instead of day, but more partitions to manage). (4) Buffering and batch insertion (reduces per-second write count). This is the classic time-series partitioning challenge.

6. **How do you execute a query that doesn't include the partition key?**

   Scatter-gather: send the query to all partitions in parallel, collect results, merge. For `SELECT * FROM users WHERE age > 30`, every partition scans its data, returns matching rows, coordinator merges. Cost: O(num_partitions). Optimizations: secondary indexes (but these have their own costs), materialized views (duplicate data organized by different keys), caching frequent queries. The fundamental lesson: non-partition-key queries are expensive; design your schema to minimize them.

7. **During rebalancing, how do you handle reads and writes to data that's being moved?**

   This is the migration consistency problem. Typical approach: (1) Copy data to new location. (2) Dual-write to both old and new during transition. (3) Start serving reads from new location (it has all data now). (4) Stop writes to old location. (5) Delete from old location. During step 2, reads can go to either location. The complexity is handling failures during migration and ensuring no writes are lost. Databases like Cassandra use streaming with coordination; others use "copy on read" (read from old, write to new).

8. **You need to reshard from 10 to 15 partitions with zero downtime. How?**

   The key insight: you can't change partition boundaries atomically. Strategy: (1) Add 5 new empty partitions. (2) Recalculate partition assignments (consistent hashing helps). (3) Copy affected data to new partitions. (4) Dual-write during transition. (5) Atomic switch of routing table. (6) Clean up old copies. This is a multi-day operation for large datasets. Tools like gh-ost (for MySQL) and Vitess do this for relational databases. The difficulty is that "zero downtime" and "atomic repartition" are fundamentally in tension.

9. **Why does DynamoDB charge more for strongly consistent reads than eventually consistent reads?**

   Eventually consistent reads can go to any replica distributed load. Strongly consistent reads must go to the leader (or use a quorum), which concentrates load. More load on fewer nodes = higher cost. Also, strongly consistent reads may need to wait for replication to catch up, using more resources. This pricing reflects the actual resource consumption difference. The lesson: consistency has real costs, and pricing can incentivize appropriate consistency choices.

10. **Your compound key is (user_id, timestamp). A query asks for the last 100 events across all users. How does this perform?**

    Terribly. The data is partitioned by user_id. "Last 100 events across all users" requires: (1) Query every partition for its most recent events. (2) Merge all results. (3) Take the top 100. You're scanning all partitions and returning far more than 100 rows before merging. Solutions: (1) Separate "global recent events" table partitioned by time. (2) Change data model to event-sourcing with a time-partitioned event log. (3) Accept that this query is expensive and cache results. The lesson: partitioning optimizes for specific access patterns; other patterns pay the cost.

---

**Next Module**: Consensus Algorithms how distributed systems agree on values when nodes can fail, exploring Paxos, Raft, and their practical applications.
