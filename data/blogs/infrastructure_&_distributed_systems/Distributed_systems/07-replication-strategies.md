---
title: "Replication Strategies in Distributed Systems"
description: "A comprehensive guide to data replication single-leader, multi-leader, and leaderless architectures. We explore synchronous vs asynchronous replication, conflict resolution, quorum systems, and the real-world tradeoffs that determine which strategy fits your needs."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["replication", "quorum", "leader-follower", "multi-leader", "leaderless", "data-consistency", "fault-tolerance"]
date: "2024-02-07"
author: "DevSwiftTools"
readtime: "60"
---

# Replication Strategies in Distributed Systems

---

## 🔥 The Problem

Your database server fails at 3 AM. The disk is dead. You restore from last night's backup, losing 7 hours of data. Customers who placed orders between midnight and 3 AM have no record of their purchases. Your phone starts ringing.

After that incident, you add a replica. Writes go to the primary, replicate to the secondary. If the primary fails, you promote the secondary. Problem solved until the primary fails during a burst of traffic, and you discover the secondary is 30 seconds behind. Those 30 seconds contain thousands of orders. You've lost less data, but you've still lost data.

You switch to synchronous replication. Every write waits for the secondary to confirm. No data loss possible. But now your write latency has doubled every write includes a network round-trip to the secondary. When the secondary becomes slow (disk I/O, network congestion, GC pause), your primary becomes slow. When the secondary becomes unreachable, your entire database becomes read-only.

Replication seems simple: keep copies of data on multiple machines. But the devil is in the details. Synchronous replication is safe but slow and fragile. Asynchronous replication is fast but can lose data. Multi-leader replication allows writes anywhere but creates conflicts. Leaderless replication has no single point of failure but requires careful quorum configuration.

Every replication strategy is a tradeoff. Understanding these tradeoffs in depth, with real numbers and real failure scenarios is essential for designing systems that actually work.

---

## 💡 Inspiration

The need for replication is as old as computing. The first distributed databases in the 1970s and 1980s used primary-backup replication, treating the backup as a warm standby for disaster recovery. The backup would take over when the primary failed a manual process that could take hours.

As internet-scale systems emerged in the late 1990s and 2000s, replication evolved from a reliability feature to a scalability necessity. You couldn't serve millions of users from a single machine. Replicas spread the read load. Geographic replicas reduced latency. What started as disaster recovery became core architecture.

Amazon's Dynamo paper (2007) introduced leaderless replication with tunable consistency to the mainstream. Instead of a single leader handling all writes, any node could accept writes, with quorum systems ensuring consistency. This influenced a generation of databases: Cassandra, Riak, Voldemort.

Google's Spanner (2012) showed that strong consistency was achievable at global scale, using GPS-synchronized clocks and consensus protocols. This challenged the assumption that you had to sacrifice consistency for availability.

Today, we understand that there's no "best" replication strategy. Single-leader replication is simple and provides strong consistency, but the leader is a bottleneck and single point of failure. Multi-leader replication allows writes in multiple locations, but conflicts are inevitable. Leaderless replication eliminates single points of failure, but requires careful tuning.

The art is matching the replication strategy to the workload. Financial transactions might need single-leader with synchronous replication for safety. A social media feed might use leaderless replication with eventual consistency for availability. A multi-region application might use multi-leader replication with conflict resolution for low latency writes everywhere.

---

## 🛠️ The Solution (Overview)

We have three fundamental replication architectures:

**Single-Leader (Primary-Replica) Replication**: One node, the leader, handles all writes. Replicas receive a replication stream from the leader and serve read requests. This is the most common architecture because it's simple and provides strong consistency (no conflicts there's only one writer). The downside is that the leader is a bottleneck for writes and a single point of failure. Failover promoting a replica when the leader fails is complex and error-prone.

**Multi-Leader Replication**: Multiple nodes can accept writes. Each leader replicates to other leaders. This is typically used for multi-datacenter setups, where each datacenter has a leader accepting local writes. The benefit is low-latency writes everywhere and resilience to datacenter failures. The cost is conflict handling when two leaders modify the same data concurrently, you must resolve the conflict somehow.

**Leaderless Replication**: No single node is special. Clients write to multiple nodes in parallel and read from multiple nodes. A write succeeds if enough nodes (a write quorum) acknowledge it. A read queries enough nodes (a read quorum) to guarantee seeing the latest write. This eliminates single points of failure but requires careful quorum configuration and conflict resolution.

Within each architecture, we can choose:
- **Synchronous vs. asynchronous replication**: Synchronous waits for replicas before confirming; asynchronous confirms immediately and replicates in the background.
- **Replication log format**: Statement-based, write-ahead log (WAL) shipping, or logical (row-based) replication.
- **Conflict resolution strategy**: Last-write-wins, merge, keep both versions, or custom resolver.

---

## 🔍 Detailed Explanation

### Why Replicate?

Before diving into strategies, let's be clear about why we replicate data:

**Fault Tolerance**: If one machine fails, others have the data. With N replicas, you can tolerate N-1 failures and still serve requests. A three-replica setup can lose two machines and continue operating.

**Read Scalability**: A single machine can handle perhaps 10,000 read queries per second. With 10 replicas, you can serve 100,000 reads per second. Writes still go through the leader, but reads spread across all replicas.

**Latency**: With replicas in multiple geographic regions, users read from the nearest replica. A user in Tokyo reading from a Tokyo replica experiences 5ms latency. Reading from a US-based primary would be 150ms.

These benefits come with costs: network bandwidth for replication, storage for multiple copies, and complexity in keeping replicas consistent. The replication strategy determines the balance.

### Single-Leader Replication

In single-leader replication, one node is designated the leader (or primary/master). All writes go to the leader. The leader writes changes to a replication log. Replicas (followers/secondaries) consume this log and apply changes to their local copies.

```
           ┌──────────────────────────────────────────────────┐
           │                     LEADER                        │
           │                                                   │
  Write ──►│  1. Write to local storage                       │
           │  2. Write to replication log                     │
           │  3. (Optionally) wait for replica acks           │
           │  4. Confirm to client                            │
           │                                                   │
           └──────────────┬───────────────────────────────────┘
                          │
            Replication   │   Log
                          │
          ┌───────────────┼───────────────┐
          ▼               ▼               ▼
    ┌──────────┐    ┌──────────┐    ┌──────────┐
    │ Replica  │    │ Replica  │    │ Replica  │
    │    A     │    │    B     │    │    C     │
    └────┬─────┘    └────┬─────┘    └────┬─────┘
         │               │               │
       Read            Read            Read
```

**Synchronous vs. Asynchronous Replication**

The critical decision is when to confirm a write to the client: before or after replicas acknowledge.

**Synchronous replication**: The leader waits for all (or some) replicas to confirm before acknowledging to the client.

```
Timeline (synchronous with 2 replicas):

Client      Leader       Replica A    Replica B
   │           │              │            │
   │──write───►│              │            │
   │           │──replicate──►│            │
   │           │──replicate──────────────►│
   │           │◄─────ack─────│            │
   │           │◄──────────────────ack────│
   │◄───ok─────│              │            │

Latency = Leader write + max(Replica A RTT, Replica B RTT)
        ≈ 1ms + max(0.5ms, 50ms) = 51ms
        (if Replica B is cross-region)
```

Pros:
- **Durability**: Write is confirmed only after it's on multiple machines. No data loss if leader fails.
- **Strong consistency**: Replicas are always up-to-date.

Cons:
- **Latency**: Write latency includes network round-trip to slowest replica.
- **Availability**: If any replica is unreachable, writes block. The system is as available as its least available replica.

**Asynchronous replication**: The leader confirms immediately, replicating in the background.

```
Timeline (asynchronous):

Client      Leader       Replica A    Replica B
   │           │              │            │
   │──write───►│              │            │
   │◄───ok─────│              │            │
   │           │              │            │
   │           │──replicate──►│            │  (background)
   │           │──replicate──────────────►│  (background)

Latency = Leader write only ≈ 1ms
```

Pros:
- **Low latency**: Write returns as soon as leader confirms.
- **High availability**: Writes succeed even if replicas are slow or unreachable.

Cons:
- **Data loss risk**: If leader fails before replicating, recent writes are lost.
- **Replication lag**: Replicas may be seconds (or minutes) behind leader.

**Semi-synchronous replication** is a common compromise: wait for at least one replica to confirm, but not all. This guarantees data is on at least two machines before confirming, while not being blocked by the slowest replica.

```
// PostgreSQL synchronous_commit options:
synchronous_commit = on         // Wait for local disk flush
synchronous_commit = remote_apply // Wait for replica to apply
synchronous_commit = off        // Confirm immediately (async)

// MySQL semi-sync replication:
rpl_semi_sync_master_wait_for_slave_count = 1  // At least 1 replica
rpl_semi_sync_master_timeout = 10000           // 10s timeout, fallback to async
```

**Replication Log Formats**

How do we represent changes to replicate?

**Statement-based replication** sends SQL statements to replicas. The replica re-executes the statement.

```sql
-- Leader sends:
INSERT INTO users (id, name, created_at) VALUES (1, 'Alice', NOW());
```

Problem: Non-deterministic functions like `NOW()`, `RAND()`, `UUID()` return different values on replicas. Triggers might behave differently. Auto-increment values might differ. Statement-based replication requires careful handling of non-determinism.

**Write-Ahead Log (WAL) shipping** sends the physical storage log entries. The replica applies byte-level changes.

```
-- PostgreSQL WAL entry (conceptual):
LSN: 0/1234ABCD
Page: 15, Offset: 1024
Data: [bytes representing row change]
```

Pros: Exact replication at the storage level. No non-determinism issues.
Cons: Tightly coupled to storage engine internals. Replicas must run the same database version. Can't replicate between different database systems.

**Logical (row-based) replication** sends logical change events: "row inserted with these values," "row updated from this to that."

```json
// Logical change event:
{
  "operation": "INSERT",
  "table": "users",
  "data": {"id": 1, "name": "Alice", "created_at": "2024-01-15T10:30:00Z"}
}

{
  "operation": "UPDATE",
  "table": "users",
  "key": {"id": 1},
  "before": {"name": "Alice"},
  "after": {"name": "Alicia"}
}
```

Pros: Version-independent. Can replicate between different systems (MySQL to PostgreSQL). Can transform or filter changes. Good for change data capture (CDC).
Cons: More verbose for bulk operations.

**Leader Failover**

When the leader fails, a replica must be promoted. This is harder than it sounds.

**Detection**: How do we know the leader failed? Network partition might make the leader unreachable, but it's still running. A long GC pause might make it unresponsive temporarily. We typically use heartbeat timeouts (e.g., no heartbeat for 30 seconds = assume dead), but this risks false positives.

**Election**: Which replica becomes the new leader? The one with the most up-to-date data, ideally. But with asynchronous replication, replicas have different amounts of lag. We might need consensus (Raft, Paxos) to safely elect a new leader.

**Reconfiguration**: Clients need to know about the new leader. DNS updates, connection pool reconfiguration, or a proxy layer that routes to the current leader.

**Danger Zone**: What happens to writes the old leader accepted but didn't replicate? Options:
1. **Discard**: New leader's data is authoritative. The old leader's unreplicated writes are lost. If the old leader comes back, its data must be discarded or reconciled.
2. **Reconcile**: When old leader recovers, compare logs and merge changes. Complex, error-prone.

**The GitHub 2012 Incident**: GitHub's MySQL primary failed, and they promoted a replica that was 30 seconds behind. Auto-increment IDs on the old primary that hadn't replicated were reused on the new primary for different rows. Private repositories were briefly accessible to wrong users because user-to-repo mappings used these reused IDs. The lesson: asynchronous replication failover can cause serious data consistency issues.

### Multi-Leader Replication

In multi-leader replication, multiple nodes accept writes. Each leader replicates to other leaders. This is typically used for multi-datacenter deployments.

```
     Datacenter 1 (US)              Datacenter 2 (EU)
    ┌─────────────────────┐       ┌─────────────────────┐
    │      Leader A       │       │      Leader B       │
    │   (accepts writes)  │◄─────►│   (accepts writes)  │
    └─────────┬───────────┘ async └─────────┬───────────┘
              │                             │
        ┌─────┴─────┐                 ┌─────┴─────┐
        ▼           ▼                 ▼           ▼
    ┌───────┐   ┌───────┐        ┌───────┐   ┌───────┐
    │Replica│   │Replica│        │Replica│   │Replica│
    └───────┘   └───────┘        └───────┘   └───────┘
```

**Use Case**: A global application with users in the US and EU. Without multi-leader, a write from a EU user goes to the US leader (150ms RTT), then replicates back to EU. With multi-leader, the EU user writes to the EU leader (~5ms), which replicates to the US leader asynchronously.

**The Conflict Problem**: If two leaders modify the same data concurrently, which write wins?

```
Concurrent writes (no conflict):
  Leader A: INSERT user "Alice"
  Leader B: INSERT user "Bob"
  → No conflict, both succeed

Concurrent writes (conflict):
  Leader A: UPDATE user SET name="Alice" WHERE id=1
  Leader B: UPDATE user SET name="Alicia" WHERE id=1
  → Conflict! Which name should user 1 have?
```

**Conflict Resolution Strategies**:

1. **Last-Write-Wins (LWW)**: Each write carries a timestamp. Higher timestamp wins. Simple, but dangerous:
   - Clock skew: "Later" timestamp might be physically earlier
   - Data loss: The "losing" write is silently discarded
   - Used by: Cassandra, DynamoDB (default)

2. **Merge Values**: Combine both values. Works for some data types:
   - Shopping cart: union of items
   - Counters: sum of increments
   - Sets: union of elements
   - Doesn't work for single-value fields (name, address)
   - Implemented via CRDTs (Conflict-free Replicated Data Types)

3. **Keep Both (Siblings)**: Store both versions, let the application resolve:
   ```json
   {
     "key": "user:1",
     "siblings": [
       {"value": {"name": "Alice"}, "version": "A:1"},
       {"value": {"name": "Alicia"}, "version": "B:1"}
     ]
   }
   ```
   The application reads both, decides how to merge, and writes back a resolved value.
   - Used by: CouchDB, Riak (optionally)

4. **Custom Resolver**: Application-provided function that runs during replication:
   ```javascript
   function resolveConflict(a, b) {
     // Business logic: prefer the version with more fields
     return Object.keys(a).length > Object.keys(b).length ? a : b;
   }
   ```

**Multi-Leader Topologies**:

**Circular**: Each leader replicates to one other leader in a ring. Simple, but a single failure breaks the chain.

**Star (Hub-and-Spoke)**: One central hub, other leaders replicate through the hub. The hub is a single point of failure.

**All-to-All (Mesh)**: Every leader replicates to every other leader. Most fault-tolerant, but replication paths differ, so updates might arrive out of order.

```
Mesh topology ordering issue:

Leader A: write X=1 at t=100
Leader B: write X=2 at t=101 (depends on seeing X=1)

Leader C receives:
  Path 1: A→C delivers X=1 at t=150
  Path 2: B→A→C delivers X=2 at t=140 (faster path!)

C sees X=2 before X=1! If B's write depends on A's, this is wrong.

Solution: Vector clocks or version vectors to detect and order causally related writes.
```

### Leaderless Replication

In leaderless replication, there's no designated leader. Clients write to multiple nodes in parallel and read from multiple nodes.

```
          Client
             │
    ┌────────┼────────┐
    │        │        │
    ▼        ▼        ▼
 ┌─────┐  ┌─────┐  ┌─────┐
 │Node │  │Node │  │Node │
 │  A  │  │  B  │  │  C  │
 └─────┘  └─────┘  └─────┘

Write: Send to all nodes, succeed if W acknowledge
Read: Query all nodes, return highest-version value
```

**Quorum Systems**: The key configuration is the quorum sizes:

- **N**: Total number of replicas
- **W**: Write quorum number of nodes that must acknowledge a write
- **R**: Read quorum number of nodes to query for a read

**Quorum rule for strong consistency**: W + R > N

This ensures that any read quorum and any write quorum overlap at least one node has the latest write.

```
Example: N=3, W=2, R=2

Write X=5:
  Sent to A, B, C
  A acknowledges (W=1)
  B acknowledges (W=2) → success
  C is slow, not counted

State: A has X=5, B has X=5, C has X=4 (stale)

Read X:
  Query A, B, C (need R=2 responses)
  A responds X=5
  B responds X=5 (R=2 met)
  Return X=5 (highest version)

Even if we queried B and C:
  B responds X=5
  C responds X=4
  Return X=5 (highest version)

The overlap guarantee: since we wrote to 2 of 3 and read from 2 of 3,
at least one node (B in both cases) has the latest value.
```

**Common Quorum Configurations**:

| N | W | R | Behavior |
|---|---|---|----------|
| 3 | 2 | 2 | Balanced. Tolerates 1 node failure for reads or writes. |
| 3 | 3 | 1 | Fast reads (any single node), slow writes (all must ack). |
| 3 | 1 | 3 | Fast writes (any single node), slow reads (all must respond). |
| 3 | 1 | 1 | Fastest, but eventual consistency only. W+R=2 < N=3. |
| 5 | 3 | 3 | High availability. Tolerates 2 node failures. |

**Read Repair**: During a read, if some nodes return stale values, write the latest value back to them. This self-heals frequently-read data.

```
Read from A, B, C:
  A: X=5 (latest)
  B: X=5 (latest)
  C: X=4 (stale)

Read repair: Write X=5 to C in the background.
```

**Anti-Entropy**: A background process that compares replicas and fixes divergence. Uses Merkle trees for efficient comparison: compare root hashes first, drill down only where they differ.

```
Merkle tree comparison:

Node A tree:        Node B tree:
     H(root)              H(root)
      / \                   / \
   H(L)  H(R)            H(L)  H(R)'  ← different!
   / \    / \            / \    / \
  a   b  c   d          a   b  c'  d

Root hashes differ → compare left and right subtrees
Left subtrees match (H(L) = H(L))
Right subtrees differ (H(R) ≠ H(R)')
→ Compare c and c', find they differ
→ Sync only c, not the entire dataset
```

**Sloppy Quorums and Hinted Handoff**:

What if the designated nodes for a key are unreachable?

**Strict quorum**: Fail the write. Availability suffers during partitions.

**Sloppy quorum**: Write to any available nodes, not necessarily the designated ones. If node A is unreachable, write to node D instead.

**Hinted handoff**: Node D stores the write with a "hint" that it belongs to node A. When A recovers, D sends the data to A and deletes its local copy.

```
Normal: Key X belongs to A, B, C
Partition: A unreachable

Sloppy quorum: Write X to B, C, D (D holds hint for A)
When A recovers: D → A handoff

Danger: If client reads from B and D during the partition,
they might not see the write (D wasn't in the original read quorum).
Sloppy quorums trade consistency for availability.
```

**Conflict Handling in Leaderless Systems**:

Concurrent writes to different nodes create conflicts, just like multi-leader. Resolution strategies are similar:
- Version vectors (detect concurrent writes)
- LWW (pick winner by timestamp)
- CRDTs (merge automatically)
- Siblings (application resolves)

---

## 🏗️ Architecture

Here's how different replication strategies fit into system architecture:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    REPLICATION ARCHITECTURE PATTERNS                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    SINGLE-LEADER (PostgreSQL/MySQL)                   │  │
│  │                                                                       │  │
│  │                    ┌─────────────────────┐                           │  │
│  │                    │      LEADER         │                           │  │
│  │                    │  (accepts writes)   │                           │  │
│  │                    └──────────┬──────────┘                           │  │
│  │                               │                                       │  │
│  │              ┌────────────────┼────────────────┐                     │  │
│  │              │                │                │                     │  │
│  │              ▼                ▼                ▼                     │  │
│  │        ┌──────────┐    ┌──────────┐    ┌──────────┐                 │  │
│  │        │ Follower │    │ Follower │    │ Follower │                 │  │
│  │        │ (sync)   │    │ (async)  │    │ (async)  │                 │  │
│  │        └────┬─────┘    └────┬─────┘    └────┬─────┘                 │  │
│  │             │               │               │                        │  │
│  │          Reads           Reads           Reads                       │  │
│  │                                                                       │  │
│  │  Writes: Leader only                                                 │  │
│  │  Reads: Any node (leader or follower)                               │  │
│  │  Failover: Promote follower, reconfigure clients                    │  │
│  │                                                                       │  │
│  │  Best for: ACID requirements, simple consistency model               │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    MULTI-LEADER (Multi-DC)                            │  │
│  │                                                                       │  │
│  │     US Datacenter                      EU Datacenter                 │  │
│  │   ┌─────────────────────┐          ┌─────────────────────┐          │  │
│  │   │      Leader A       │◄────────►│      Leader B       │          │  │
│  │   │  (US writes)        │  async   │  (EU writes)        │          │  │
│  │   └─────────┬───────────┘  sync    └─────────┬───────────┘          │  │
│  │             │                                │                       │  │
│  │       ┌─────┴─────┐                    ┌─────┴─────┐                │  │
│  │       ▼           ▼                    ▼           ▼                │  │
│  │   ┌───────┐   ┌───────┐           ┌───────┐   ┌───────┐            │  │
│  │   │Replica│   │Replica│           │Replica│   │Replica│            │  │
│  │   └───────┘   └───────┘           └───────┘   └───────┘            │  │
│  │                                                                       │  │
│  │  Writes: Local leader (low latency)                                 │  │
│  │  Reads: Local replicas (low latency)                                │  │
│  │  Conflicts: Resolved by LWW, merge, or app logic                    │  │
│  │                                                                       │  │
│  │  Best for: Global apps with write traffic in multiple regions       │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    LEADERLESS (Cassandra/DynamoDB)                    │  │
│  │                                                                       │  │
│  │                          Client                                       │  │
│  │                             │                                         │  │
│  │             ┌───────────────┼───────────────┐                        │  │
│  │             │               │               │                        │  │
│  │             ▼               ▼               ▼                        │  │
│  │        ┌─────────┐    ┌─────────┐    ┌─────────┐                    │  │
│  │        │  Node   │    │  Node   │    │  Node   │                    │  │
│  │        │    A    │◄──►│    B    │◄──►│    C    │                    │  │
│  │        └─────────┘    └─────────┘    └─────────┘                    │  │
│  │                                                                       │  │
│  │  Writes: W nodes must acknowledge (e.g., W=2 of N=3)               │  │
│  │  Reads: Query R nodes, return highest version (e.g., R=2)          │  │
│  │  Consistency: Tunable via W, R (W+R>N for strong)                   │  │
│  │  Repair: Read repair + anti-entropy background process              │  │
│  │                                                                       │  │
│  │  Best for: High availability, tunable consistency, no SPOF          │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    HYBRID ARCHITECTURE                                │  │
│  │                                                                       │  │
│  │  Most production systems use multiple strategies:                    │  │
│  │                                                                       │  │
│  │  ┌─────────────────────┐     ┌─────────────────────┐                │  │
│  │  │  Transactional Data │     │    Analytical Data  │                │  │
│  │  │  (Single-Leader)    │     │    (Leaderless)     │                │  │
│  │  │                     │     │                     │                │  │
│  │  │  PostgreSQL with    │────►│  Cassandra for      │                │  │
│  │  │  sync replication   │ CDC │  high-scale reads   │                │  │
│  │  │  for orders,        │     │  user activity,     │                │  │
│  │  │  payments           │     │  metrics            │                │  │
│  │  │                     │     │                     │                │  │
│  │  └─────────────────────┘     └─────────────────────┘                │  │
│  │                                                                       │  │
│  │  CDC (Change Data Capture) streams changes from OLTP to OLAP        │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Strategy | Pros | Cons | Best Use Case |
|----------|------|------|---------------|
| **Single-Leader (Sync)** | Strong consistency, simple reasoning, no conflicts | Leader bottleneck, high latency, low availability | Financial systems, ACID requirements |
| **Single-Leader (Async)** | Low latency, higher availability | Data loss on leader failure, replication lag | Most OLTP workloads |
| **Multi-Leader** | Low-latency writes everywhere, DC resilience | Conflict resolution required, complex | Multi-region apps with local writes |
| **Leaderless (W+R>N)** | No SPOF, strong consistency | Higher read/write latency (quorum) | High availability, tunable consistency |
| **Leaderless (W+R≤N)** | Lowest latency, highest availability | Eventual consistency, stale reads | Caching, metrics, high-scale reads |

**Decision Framework**:

1. **Do you need ACID transactions?** → Single-leader with sync or semi-sync replication
2. **Do you need writes in multiple regions?** → Multi-leader or leaderless
3. **Can you tolerate stale reads?** → Leaderless with W+R≤N or async replication
4. **Can you handle conflicts?** → Multi-leader is feasible; otherwise single-leader
5. **Is a single node failure acceptable for writes?** → Single-leader is simpler; otherwise leaderless

---

## 📝 Summary

Replication keeping copies of data on multiple machines provides fault tolerance, read scalability, and reduced latency. The strategy determines the tradeoffs.

**Single-leader replication** is the simplest and most common. One leader handles all writes; replicas serve reads. Synchronous replication ensures durability but adds latency and reduces availability. Asynchronous replication is fast but risks data loss on leader failure. Failover promoting a replica when the leader fails is complex and can cause data inconsistency.

**Multi-leader replication** allows writes in multiple locations, typically different datacenters. Each leader replicates to others asynchronously. This provides low-latency writes everywhere but introduces conflicts when two leaders modify the same data. Conflict resolution strategies include last-write-wins (simple but lossy), merge (for specific data types like sets), keeping siblings (application resolves), and custom resolvers.

**Leaderless replication** has no single point of failure. Clients write to W nodes and read from R nodes. With W+R>N, reads are guaranteed to see the latest write. Read repair and anti-entropy processes keep replicas synchronized. Sloppy quorums improve availability during partitions but weaken consistency guarantees.

The choice depends on requirements. ACID and simplicity favor single-leader. Global apps with local write traffic favor multi-leader. High availability without single points of failure favors leaderless. Most production systems combine strategies: single-leader for transactional data, leaderless for high-scale reads.

---

## ❓ Questions to Think About

1. **Your single-leader database has 5 replicas. A network partition isolates the leader from 3 replicas. What happens with synchronous replication? With asynchronous?**

   This explores the availability-consistency tradeoff during partitions. With synchronous replication requiring all replicas, writes block the leader can't reach 3 of 5 replicas. With synchronous requiring majority (3), writes still block the leader has only itself and 2 replicas (not a majority of 6 counting itself). With asynchronous, the leader continues accepting writes, but those writes aren't replicated to the 3 unreachable replicas. If the leader fails during the partition, recent writes are lost. The 3 isolated replicas might be promoted as a new cluster if they believe the leader failed split-brain.

2. **You're designing a collaborative document editor. Users in the same document can type simultaneously. Which replication strategy would you use?**

   This tests application of replication to real-time collaboration. Multi-leader or leaderless seems necessary you want low-latency writes from any user. But the "document" is complex structured data, not key-value. Conflict resolution is critical: two users typing in the same paragraph need their edits merged intelligently. Solutions typically use operation-based CRDTs or Operational Transformation (OT), which are specialized conflict resolution for text editing. Pure LWW would lose edits. The real answer involves CRDT-like techniques for character-level conflict resolution, not traditional database replication.

3. **Your leaderless database has N=5, W=3, R=3. A write succeeds on nodes A, B, C. Immediately after, a read queries nodes C, D, E. Will it see the latest write?**

   This checks understanding of quorum overlap. The write quorum was {A, B, C}. The read quorum is {C, D, E}. They overlap at node C. If C has the latest write (it was in the write quorum), the read will see it. However, if the read query reaches C before C has persisted the write (due to network ordering or C's internal buffering), C might return the old value. In practice, quorum systems assume writes are durable before acknowledgment, so this shouldn't happen but understanding the timing assumptions is important.

4. **A multi-leader system uses last-write-wins with timestamps. Leader A's clock is 100ms ahead of leader B's. What's the impact?**

   This explores clock skew in LWW. If A's clock is ahead, writes to A get "future" timestamps. A concurrent write to A and B will almost always have A win, even if B's write was physically later. Worse, if B writes, then A writes (physically after B), A's timestamp is still higher, so A wins the "last" write loses. Clock skew systematically biases LWW toward certain nodes. Solutions: use logical clocks (Lamport/vector), hybrid logical clocks (HLC), or accept that LWW is probabilistic, not precise.

5. **You have a 3-node leaderless cluster. One node fails permanently. You have W=2, R=2. What happens to reads and writes?**

   This tests understanding of degraded quorum behavior. With 2 of 3 nodes, W=2 still works you can get 2 acknowledgments from the 2 remaining nodes. R=2 also works you can query both remaining nodes. The system continues operating! However, you now have no fault tolerance: if another node fails, W=2 and R=2 can't be satisfied. Also, the failed node had data that the other two might not have (if writes used sloppy quorum). You should repair/replace the failed node and rebalance data.

6. **Your team is debating between PostgreSQL (single-leader) and Cassandra (leaderless) for a new service. What questions would you ask?**

   Good questions: (1) What's the read-to-write ratio? Cassandra excels at write-heavy workloads. (2) Do you need transactions or complex queries? PostgreSQL supports ACID and SQL; Cassandra doesn't. (3) What's your consistency requirement? Can you tolerate stale reads? (4) How much data? Cassandra scales horizontally more easily. (5) What's your team's experience? Operating Cassandra is different from PostgreSQL. (6) Multi-region requirements? Cassandra is designed for it; PostgreSQL requires more setup. (7) Do you need secondary indexes or joins? PostgreSQL is better.

7. **After a leader failover, you discover that the new leader is missing 5 seconds of writes from the old leader. How do you handle this?**

   This is the data loss scenario from async replication failover. Options: (1) Accept the loss those 5 seconds are gone. Notify affected users if possible. (2) If the old leader recovers, extract the missing writes from its log and apply them to the new leader (reconciliation). But this might create conflicts if the new leader accepted writes during the failover. (3) Use checksums or sequence numbers to identify exactly what's missing and replay from another source (if writes were also logged elsewhere, like an event queue). The root cause is async replication to prevent this, use sync or semi-sync replication, accepting the performance cost.

8. **Cassandra's default consistency is ONE for both reads and writes (W=1, R=1). Why would anyone use this?**

   This tests understanding of eventual consistency use cases. W=1, R=1 is the fastest and most available configuration. It's appropriate when: (1) Data is write-once or append-only (metrics, logs, events) no conflicts. (2) Stale reads are acceptable (user activity streams, analytics). (3) Availability is more important than consistency (better to serve stale data than error). (4) You have application-level deduplication or reconciliation. Many high-scale use cases fit this pattern. The eventual consistency converges quickly (usually milliseconds), so staleness is brief.

9. **You're implementing read repair in a leaderless system. During a read, you find node A has version 5, node B has version 3. How do you repair without causing issues?**

   Naive read repair just writes version 5 to node B. But what if version 3 and version 5 are concurrent (different write paths), not sequential? You'd be overwriting B's data incorrectly. Correct read repair uses version vectors: if A's version (vector clock) dominates B's, write A's data to B. If they're concurrent (neither dominates), you have a conflict that needs resolution, not repair. Also, read repair should be asynchronous to not slow down reads, and idempotent to handle retries.

10. **A multi-leader system has leaders in US and EU. A user creates an account in the US, then immediately tries to log in from EU (before replication). What happens?**

    This is a classic multi-leader consistency problem. The EU leader doesn't have the account yet it's still replicating from the US leader. Options: (1) Login fails with "user not found." Terrible UX. (2) Route the login to the US leader (where the account exists). Adds latency. (3) Use read-your-writes within a session by including a "causal token" in the request that tells the EU leader to wait for the US write to replicate. (4) Create accounts through a single leader (CP for user creation, AP for everything else). This highlights why consistency within a session matters even in eventually consistent systems.

---

**Next Module**: Partitioning and Sharding how to split data across nodes when a single machine can't hold it all, and the challenges of rebalancing, cross-partition queries, and maintaining consistency across partitions.
