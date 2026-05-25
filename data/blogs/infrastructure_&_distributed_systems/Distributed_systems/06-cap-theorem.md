---
title: "CAP Theorem and Beyond: PACELC Explained"
description: "A comprehensive examination of the CAP theorem what it actually says, what it doesn't say, and why PACELC gives us a more complete picture of distributed systems tradeoffs."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["cap-theorem", "pacelc", "consistency", "availability", "partition-tolerance", "distributed-databases"]
date: "2024-02-06"
author: "DevSwiftTools"
readtime: "55"
---

# CAP Theorem and Beyond: PACELC Explained

---

## 🔥 The Problem

Your team is designing a new distributed database. The product manager wants it to be "always available" no user should ever see an error. The security team wants it to be "always consistent" no user should ever see stale or conflicting data. The infrastructure team points out that you're deploying across three regions, and network partitions between regions happen monthly.

You can't have all three. This isn't a limitation of your engineering skills or your technology choices. It's a fundamental impossibility proven by Gilbert and Lynch in 2002. During a network partition, you have two choices: refuse to serve requests (sacrifice availability for consistency) or serve potentially inconsistent data (sacrifice consistency for availability). There's no third option.

We learned this the hard way. Our first multi-region system used synchronous replication across continents every write waited for acknowledgment from all three regions. Latency was 300ms for writes. Then we had a network issue between US-East and EU-West. Writes started timing out. The system became unusable for 40 minutes because we'd chosen consistency over availability. When we "fixed" it by making replication asynchronous, we had our first data inconsistency incident within a week: a customer's account balance differed between regions, and they noticed.

The CAP theorem doesn't tell you which choice is right. It tells you that you must choose, and that choice has consequences. Understanding CAP means understanding what you're trading and when, so you can make the right tradeoff for each situation.

---

## 💡 Inspiration

Eric Brewer presented the CAP conjecture at the 2000 ACM Symposium on Principles of Distributed Computing. He observed that distributed systems seemed to face a fundamental tradeoff between consistency, availability, and partition tolerance and that you couldn't maximize all three simultaneously.

Two years later, Seth Gilbert and Nancy Lynch proved Brewer's conjecture formally. Their paper showed that in an asynchronous network model (where messages can be delayed arbitrarily, which matches the real internet), it's impossible for a system to provide both consistency (linearizability) and availability during network partitions.

The proof is surprisingly intuitive. Imagine two servers, A and B, with a network partition between them. A client writes x=1 to server A. Another client reads x from server B. If the system is consistent, B must return 1 (or refuse to answer). But B can't know about the write it's partitioned from A. If B returns the old value, consistency is violated. If B refuses to answer, availability is violated. There's no way out.

What made CAP revolutionary wasn't just the impossibility result it was the framework for thinking about distributed systems. Before CAP, systems were often designed with implicit assumptions about network reliability. After CAP, the conversation became explicit: "During a partition, do we prioritize consistency or availability?"

Daniel Abadi later extended CAP with PACELC (2012), observing that even without partitions, there's a tradeoff between latency and consistency. Strong consistency requires waiting for replica acknowledgments, which adds latency. This captures what practitioners already knew: the tradeoffs exist all the time, not just during partitions.

---

## 🛠️ The Solution (Overview)

The CAP theorem states that a distributed system can provide at most two of three guarantees:

- **Consistency (C)**: Every read receives the most recent write or an error. This is linearizability the system behaves as if there's a single copy of the data that all operations access atomically.

- **Availability (A)**: Every request receives a non-error response, without guarantee that it contains the most recent write. The system is operational.

- **Partition Tolerance (P)**: The system continues to operate despite arbitrary message loss or delay between nodes. Network partitions don't cause the system to fail entirely.

The key insight is that partition tolerance isn't optional in a distributed system. Networks fail. Switches die, cables get cut, routers misconfigure, and even software bugs can cause effective partitions (a GC pause that triggers timeouts looks like a partition). A system that can't handle partitions isn't a distributed system it's a single point of failure.

This means the real choice is between **CP** (consistency during partitions, sacrificing availability) and **AP** (availability during partitions, sacrificing consistency).

**PACELC** extends this framework: **P**artition → **A**vailability or **C**onsistency, **E**lse (no partition) → **L**atency or **C**onsistency. Even when the network is healthy, strong consistency requires synchronous coordination, which adds latency. So you're always trading something.

Different systems make different choices:
- **CP systems** (etcd, ZooKeeper, Spanner): Prioritize consistency. During partitions, minority partitions become unavailable.
- **AP systems** (Cassandra, DynamoDB default, CouchDB): Prioritize availability. During partitions, all partitions continue serving, with conflict resolution later.
- **Tunable systems** (Cassandra, Cosmos DB, DynamoDB): Let you choose per-operation. Strong consistency for critical operations, eventual consistency for others.

---

## 🔍 Detailed Explanation

### What CAP Actually Says

Let's be precise about what CAP means, because it's often misunderstood.

**Consistency in CAP is linearizability**, not ACID consistency. It means the system behaves as if all operations are executed on a single copy of the data, in an order that respects real-time ordering. If write A completes before read B starts, B must see A's effect (or a later write's effect).

**Availability in CAP means every request to a non-failing node receives a response**. Note "non-failing" if a server crashes, it's not required to respond. But if a server is running and reachable, it must respond (eventually). The response doesn't have to be the most recent data, just a non-error response.

**Partition tolerance means the system continues operating when network partitions occur**. A partition is when messages between some nodes are lost or delayed indefinitely. The system must have a defined behavior it can't just hang forever or crash.

The CAP theorem says: in a system that's partition-tolerant (P), during a partition, you can't have both consistency (C) and availability (A).

Let's walk through the proof intuitively. Suppose we have two servers, S1 and S2, that replicate data, and a network partition separates them:

```
Client A ────► [S1: x=0] ════╪════ [S2: x=0] ◄──── Client B
              write x=1     │      read x
                          partition
```

Client A writes x=1 to S1. S1 accepts the write (it's available). Client B reads x from S2. What should S2 return?

**If S2 returns 0**: The system is inconsistent. Client A's write completed, but Client B didn't see it. Linearizability is violated.

**If S2 returns an error or hangs**: The system is unavailable. Client B's request to a non-failing node didn't get a response.

**If S2 waits for the partition to heal**: This might take minutes or hours. The system is unavailable for that duration.

There's no option that preserves both consistency and availability. The system must choose.

### Why Partition Tolerance Is Mandatory

Some people read CAP as "pick any two of three" and wonder why not pick CA, giving up partition tolerance. The answer is that in a distributed system, you don't get to choose whether partitions happen. You only get to choose how to handle them.

Network partitions happen in practice:
- **Switch failures**: A top-of-rack switch dies, isolating all servers in that rack
- **Cable cuts**: Construction, animals, and accidents sever fiber
- **Misconfigured firewalls**: An engineer pushes a bad rule that blocks traffic
- **Asymmetric failures**: A→B works but B→A doesn't (broken NIC, routing issue)
- **Cloud provider issues**: AWS, GCP, and Azure all have region or availability zone partitions regularly
- **Software partitions**: A GC pause lasting 30 seconds looks like a partition to other nodes

If your system has no partition tolerance, what happens when a partition occurs? Either:
1. The system becomes completely unavailable (worse than CP)
2. The system behaves unpredictably (worse than AP)

A "CA" system is either a single machine (not distributed) or a system that goes down during partitions (which just means it's CP with a very conservative failure response).

For any real distributed system, P is a given. The question is: during a partition, do you sacrifice C or A?

### CP Systems: Consistency Over Availability

CP systems prioritize consistency. During a partition, they ensure that no inconsistent operations succeed, even if it means rejecting requests.

**How CP systems handle partitions:**

When a partition occurs, nodes detect they can't communicate with some peers. The system determines which side has a "quorum" (typically majority). The quorum side continues operating normally. The non-quorum side:

1. Stops accepting writes (to prevent divergence)
2. Optionally serves reads with warnings (stale reads)
3. Returns errors for operations requiring strong consistency
4. Waits for partition to heal

Example with a 3-node system:

```
Before partition:
[Node A] ←──► [Node B] ←──► [Node C]
  x=1          x=1           x=1

Partition (A,B isolated from C):
[Node A] ←──► [Node B]   ╪   [Node C]
  x=1          x=1       │     x=1
  (majority)             │   (minority)

Write x=2 arrives at Node A:
[Node A] ←──► [Node B]   ╪   [Node C]
  x=2          x=2       │     x=1
  (write succeeds,       │   (read-only or
   majority confirmed)   │    returns errors)

Read arrives at Node C:
Option 1: Return error "cannot guarantee consistency"
Option 2: Return x=1 with warning "possibly stale"
```

**Examples of CP systems:**

- **etcd/ZooKeeper**: Coordination services. The whole point is that all nodes agree on values (leader election, distributed locks). Inconsistency would defeat the purpose.

- **Google Spanner**: Provides linearizability globally using TrueTime. During partitions, minority partitions refuse writes.

- **MongoDB with majority write concern**: Writes must be acknowledged by a majority of replicas. If majority isn't reachable, writes fail.

- **Single-leader databases (PostgreSQL, MySQL)**: The leader handles all writes. If the leader is partitioned from replicas, replicas become read-only until promotion.

**When to choose CP:**

- **Distributed locks and leader election**: The entire point is mutual exclusion. Two leaders would be catastrophic.
- **Financial transactions**: Double-spending, overdrafts, and incorrect balances are unacceptable.
- **Unique constraints**: Two users registering the same username would violate business rules.
- **Inventory management**: Overselling happens if two partitions both decrement the same stock.

### AP Systems: Availability Over Consistency

AP systems prioritize availability. During a partition, all nodes continue accepting requests, even though they might diverge.

**How AP systems handle partitions:**

When a partition occurs, all nodes continue operating independently. Writes are accepted on all sides of the partition. The system tracks versions (using vector clocks, timestamps, or other mechanisms). When the partition heals:

1. Nodes exchange data and detect conflicts
2. Conflict resolution is applied (LWW, merge, or application-specific)
3. Nodes converge to a consistent state

Example with a 3-node system:

```
Before partition:
[Node A] ←──► [Node B] ←──► [Node C]
  x=1          x=1           x=1

Partition (A,B isolated from C):
[Node A] ←──► [Node B]   ╪   [Node C]
  x=1          x=1       │     x=1

Client writes x=2 to Node A, x=3 to Node C:
[Node A] ←──► [Node B]   ╪   [Node C]
  x=2          x=2       │     x=3
  (accepted)             │   (also accepted!)

Partition heals:
[Node A] ←──► [Node B] ←──► [Node C]
  x=2          x=2           x=3

CONFLICT! x=2 vs x=3
Resolution: LWW, merge, or app-specific logic
Final state (assuming LWW, C's write was later):
  x=3          x=3           x=3
```

**Examples of AP systems:**

- **Cassandra**: Multi-master replication. Any node can accept writes. Conflicts resolved by LWW or application logic.

- **DynamoDB**: Eventually consistent by default. Writes accepted to any available replica.

- **CouchDB**: Multi-master with conflict detection. Stores conflicting revisions, lets application choose.

- **DNS**: Must always resolve. Better to return a stale record than no record. TTL-based eventual consistency.

**When to choose AP:**

- **Shopping carts**: Amazon's famous example. "Add to cart" should never fail. Resolve conflicts at checkout.
- **Social media**: Likes, comments, feeds. Temporary inconsistency is fine; availability is critical.
- **Metrics and logs**: Better to have some data than none. Can deduplicate or reconcile later.
- **Content delivery**: CDNs serve stale content rather than nothing. Users prefer a slightly old page to an error.
- **Sensor data**: IoT devices send data that can be reconciled later. Losing readings is worse than duplicates.

### PACELC: The Complete Picture

CAP only tells us what happens during partitions. But most of the time, there's no partition. What tradeoffs exist then?

Daniel Abadi's PACELC theorem captures this:

**If there's a Partition (P), choose Availability (A) or Consistency (C).**
**Else (E), when running normally, choose Latency (L) or Consistency (C).**

The insight is that strong consistency requires coordination even when there's no partition. To guarantee linearizability, a write must be acknowledged by enough replicas that any subsequent read will see it. This means waiting for network round-trips to multiple nodes.

Consider a 3-node system with nodes in US-East, EU-West, and AP-Tokyo:

```
Strong consistency (PC/EC):
- Write arrives at US-East
- US-East replicates to EU-West (~100ms RTT)
- US-East replicates to AP-Tokyo (~200ms RTT)
- Wait for majority (US-East + one other): ~100ms
- Return success to client

Total write latency: ~100ms

Eventual consistency (PA/EL):
- Write arrives at US-East
- US-East acknowledges immediately
- Async replication to other regions (background)

Total write latency: <1ms
```

Even without partitions, strong consistency costs 100x in latency. For some applications, that's unacceptable.

**PACELC classification of systems:**

| System | Partition Behavior | Normal Behavior | Classification |
|--------|-------------------|-----------------|----------------|
| Cassandra (default) | Available | Low latency | PA/EL |
| DynamoDB (default) | Available | Low latency | PA/EL |
| CouchDB | Available | Low latency | PA/EL |
| MongoDB | Consistent | Low latency | PC/EL |
| Spanner | Consistent | Consistent | PC/EC |
| etcd | Consistent | Consistent | PC/EC |
| Cosmos DB | Tunable | Tunable | Tunable |

**PC/EC systems** (like Spanner) pay the latency cost all the time in exchange for simplicity you always have strong consistency, no need to reason about different modes.

**PA/EL systems** (like Cassandra) optimize for speed low latency normally, available during partitions, but you must handle eventual consistency.

**PC/EL systems** (like MongoDB) try to have it both ways consistent during partitions (writes require majority), but fast during normal operation (reads can go to any replica).

### Tunable Consistency

Modern distributed databases often let you choose consistency per-operation, giving you control over the tradeoff.

**Cassandra consistency levels:**

```cql
-- Eventual consistency (fastest, tolerates most failures)
SELECT * FROM users WHERE id = ? CONSISTENCY ONE;

-- Quorum (balanced)
INSERT INTO users (id, name) VALUES (?, ?) CONSISTENCY QUORUM;

-- Strong consistency (slowest, least fault-tolerant)
DELETE FROM users WHERE id = ? CONSISTENCY ALL;
```

With a replication factor of 3:
- **ONE**: Read/write to 1 replica. Fastest, but might miss recent writes.
- **QUORUM**: Read/write to 2 replicas. Guarantees seeing latest write if W+R > N.
- **ALL**: Read/write to all 3 replicas. Strongest, but unavailable if any replica is down.

**DynamoDB consistency:**

```python
# Eventually consistent read (default, cheaper)
response = table.get_item(Key={'id': '123'})

# Strongly consistent read (2x read cost)
response = table.get_item(
    Key={'id': '123'},
    ConsistentRead=True
)
```

**Cosmos DB consistency levels:**

```
Strong ──► Bounded Staleness ──► Session ──► Consistent Prefix ──► Eventual
(CP)                                                                (AP)
```

Each level can be chosen per-request or as a default. Different levels have different latency and cost characteristics.

The pattern is clear: use strong consistency for critical operations (financial, unique constraints), eventual consistency for read-heavy workloads (catalogs, feeds, metrics).

### Per-Operation Consistency in Practice

Here's how we might design an e-commerce system with mixed consistency:

| Operation | Consistency | Reason |
|-----------|-------------|--------|
| Browse products | Eventual | Stale prices OK, cache heavily |
| Search | Eventual | Results don't need to be perfect |
| View cart | Session (read-your-writes) | User must see their own additions |
| Check inventory (browsing) | Eventual | Approximate count is fine |
| Add to cart | Available (AP) | Must always succeed |
| Place order | Strong (CP) | Must check inventory atomically |
| Process payment | Strong (CP) | Can't double-charge or lose payment |
| Decrement inventory | Strong (CP) | Can't oversell |
| Update order status | Eventual | Slight delay is fine |
| Send notification | Eventual | Async is fine |

Implementation might use:
- **Product catalog**: Cassandra or DynamoDB (AP), heavily cached
- **Shopping cart**: DynamoDB with conditional writes (per-user isolation)
- **Orders/Payments**: PostgreSQL or Spanner (CP, ACID transactions)
- **Inventory**: Redis for reads, PostgreSQL for writes (fast reads, consistent writes)

---

## 🏗️ Architecture

Here's how CAP choices map to system architecture:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          CAP ARCHITECTURE PATTERNS                           │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    CP ARCHITECTURE (Consistency)                      │  │
│  │                                                                       │  │
│  │       ┌─────────────────────────────────────────────────┐            │  │
│  │       │                  CONSENSUS LAYER                 │            │  │
│  │       │                                                  │            │  │
│  │       │    ┌───────┐    ┌───────┐    ┌───────┐         │            │  │
│  │       │    │Leader │◄──►│Follower│◄──►│Follower│         │            │  │
│  │       │    │       │    │       │    │       │         │            │  │
│  │       │    └───┬───┘    └───────┘    └───────┘         │            │  │
│  │       │        │                                        │            │  │
│  │       │   All writes                                    │            │  │
│  │       │        │                                        │            │  │
│  │       └────────┼────────────────────────────────────────┘            │  │
│  │                │                                                      │  │
│  │       Writes: Leader only, replicated synchronously                  │  │
│  │       Reads: Leader or quorum of followers                           │  │
│  │       Partition: Minority side unavailable                           │  │
│  │                                                                       │  │
│  │       Examples: etcd, ZooKeeper, Spanner, CockroachDB                │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    AP ARCHITECTURE (Availability)                     │  │
│  │                                                                       │  │
│  │       ┌─────────────────────────────────────────────────┐            │  │
│  │       │            MULTI-MASTER REPLICATION              │            │  │
│  │       │                                                  │            │  │
│  │       │    ┌───────┐    ┌───────┐    ┌───────┐         │            │  │
│  │       │    │Node A │◄──►│Node B │◄──►│Node C │         │            │  │
│  │       │    │  ◄─┐  │    │  ◄─┐  │    │  ◄─┐  │         │            │  │
│  │       │    └────┼──┘    └────┼──┘    └────┼──┘         │            │  │
│  │       │         │            │            │             │            │  │
│  │       │      Writes      Writes      Writes            │            │  │
│  │       │   (any node)  (any node)  (any node)           │            │  │
│  │       │                                                  │            │  │
│  │       └──────────────────────────────────────────────────┘            │  │
│  │                                                                       │  │
│  │       Writes: Any node, async replication                            │  │
│  │       Reads: Any node, may be stale                                  │  │
│  │       Partition: All sides continue, merge on heal                   │  │
│  │                                                                       │  │
│  │       Examples: Cassandra, DynamoDB, CouchDB                         │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    HYBRID ARCHITECTURE                                │  │
│  │                                                                       │  │
│  │       ┌───────────────────┐     ┌───────────────────┐               │  │
│  │       │  CP SUBSYSTEM     │     │   AP SUBSYSTEM    │               │  │
│  │       │                   │     │                   │               │  │
│  │       │  • User accounts  │     │  • Product catalog│               │  │
│  │       │  • Payments       │     │  • Shopping cart  │               │  │
│  │       │  • Inventory      │     │  • User sessions  │               │  │
│  │       │  • Orders         │     │  • Analytics      │               │  │
│  │       │                   │     │  • Recommendations│               │  │
│  │       │  (PostgreSQL,     │     │  (Cassandra,      │               │  │
│  │       │   Spanner)        │     │   DynamoDB, Redis)│               │  │
│  │       │                   │     │                   │               │  │
│  │       └─────────┬─────────┘     └─────────┬─────────┘               │  │
│  │                 │                         │                          │  │
│  │                 └────────────┬────────────┘                          │  │
│  │                              │                                        │  │
│  │                      ┌───────┴───────┐                               │  │
│  │                      │ APPLICATION   │                               │  │
│  │                      │ LAYER         │                               │  │
│  │                      │               │                               │  │
│  │                      │ Routes each   │                               │  │
│  │                      │ operation to  │                               │  │
│  │                      │ appropriate   │                               │  │
│  │                      │ subsystem     │                               │  │
│  │                      └───────────────┘                               │  │
│  │                                                                       │  │
│  │       Real systems use BOTH, routing operations appropriately        │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    PARTITION HANDLING                                 │  │
│  │                                                                       │  │
│  │   Detecting Partitions:                                              │  │
│  │   • Heartbeat timeouts (no response from peer)                       │  │
│  │   • Consensus failures (can't reach quorum)                          │  │
│  │   • Network health checks (ping/traceroute failures)                 │  │
│  │                                                                       │  │
│  │   CP Response:                           AP Response:                │  │
│  │   ┌────────────────────────┐            ┌────────────────────────┐  │  │
│  │   │ 1. Determine majority  │            │ 1. Continue operating  │  │  │
│  │   │ 2. Majority continues  │            │ 2. Track all writes    │  │  │
│  │   │ 3. Minority: read-only │            │    with versions       │  │  │
│  │   │    or errors           │            │ 3. On heal: detect     │  │  │
│  │   │ 4. On heal: minority   │            │    conflicts, resolve  │  │  │
│  │   │    catches up          │            │ 4. Converge to         │  │  │
│  │   │                        │            │    consistent state    │  │  │
│  │   └────────────────────────┘            └────────────────────────┘  │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Choice | Pros | Cons | Best For |
|--------|------|------|----------|
| **CP** | No conflicting data, simple reasoning, strong guarantees | Unavailable during partitions, higher latency | Financial systems, locks, unique constraints |
| **AP** | Always available, low latency, partition tolerant | Conflicting data possible, complex conflict resolution | Social features, shopping carts, content delivery |
| **PC/EC** | Consistent always | Highest latency, lowest availability | Critical systems where consistency trumps everything |
| **PA/EL** | Fastest, most available | No consistency guarantees | High-scale reads, metrics, caching |
| **Tunable** | Flexibility per operation | Complexity, must choose correctly | Most real-world applications |

**Decision framework:**

1. **What's the cost of inconsistency?** If inconsistency means lost money, security breach, or violated business rules → CP
2. **What's the cost of unavailability?** If unavailability means lost customers, SLA violations, or cascading failures → AP
3. **Can you recover from conflicts?** If conflicts can be merged or are acceptable → AP is viable
4. **What's your latency budget?** If you need <10ms globally → eventual consistency required
5. **What's your consistency need?** Per operation don't use one global setting

---

## 📝 Summary

The CAP theorem states that during a network partition, a distributed system must choose between consistency (all nodes see the same data) and availability (all nodes respond to requests). Partition tolerance is mandatory for any distributed system networks fail.

CP systems (etcd, ZooKeeper, Spanner) prioritize consistency. During partitions, minority partitions become unavailable. Use for locks, financial transactions, and unique constraints where inconsistency is unacceptable.

AP systems (Cassandra, DynamoDB, CouchDB) prioritize availability. During partitions, all nodes continue operating, with conflict resolution when the partition heals. Use for shopping carts, social features, and content delivery where availability matters more than perfect consistency.

PACELC extends CAP: even without partitions, there's a tradeoff between latency and consistency. Strong consistency requires synchronous replication, which adds latency. Systems are classified as PA/EL (fast and available), PC/EL (consistent during partitions, fast otherwise), or PC/EC (always consistent).

The key insight is that consistency isn't all-or-nothing. Real systems use different consistency levels for different operations. Product browsing can be eventually consistent; payment processing needs strong consistency. Modern databases support tunable consistency, letting you choose per-operation.

Common misconceptions: "Pick any 2 of 3" (P is mandatory), "A system is always CP or AP" (can be different per operation), "CAP applies all the time" (tradeoff only matters during partitions), "AP means no consistency" (eventual consistency still converges).

---

## ❓ Questions to Think About

1. **Your payment service and inventory service are in separate databases. A customer places an order. How do you ensure you don't charge them without reserving the inventory, or vice versa?**

   This gets at the difference between single-system CAP and cross-system consistency. CAP applies to a single distributed system. When you have two systems, you need distributed transactions (2PC, Saga pattern) or accept that they might be inconsistent. The typical solution is a saga: charge payment → reserve inventory → if either fails, compensate. But there's a window where payment is charged and inventory isn't reserved. Understanding this helps you see that "consistency" at the application level is harder than CAP suggests.

2. **You're building a global distributed database. Your users are in New York, London, and Tokyo. How do you provide low latency reads globally while maintaining consistency?**

   This explores the PACELC tradeoff deeply. Strong consistency with replicas on three continents means 100-200ms write latency (waiting for cross-Pacific acknowledgment). Options: (1) Accept the latency for writes, allow reads from any replica after sync (Spanner approach). (2) Use eventual consistency with conflict resolution. (3) Partition data by geography users read/write to their region, with async cross-region sync. (4) Use read-your-writes consistency per session (MongoDB approach). Each has different tradeoffs.

3. **A colleague says "we'll use CRDTs so we don't have to worry about CAP." Is this correct?**

   This probes understanding of what CRDTs do and don't solve. CRDTs (Conflict-free Replicated Data Types) are data structures designed for automatic merge they're commutative, associative, and idempotent. They solve the conflict resolution problem for AP systems. But they don't eliminate the CAP tradeoff. With CRDTs, you still have eventual consistency reads might see old values during partitions. CRDTs are AP/EL: available during partitions, low latency normally, but not strongly consistent.

4. **Your system uses "majority quorum" for reads and writes. Is it CP or AP?**

   This tests understanding of quorum mechanics. With majority quorum (e.g., W=2, R=2 in a 3-node system), reads and writes overlap, so you see the latest write this is strong consistency. During a partition, the minority side can't form a quorum and becomes unavailable. So it's CP. However, if you use "sloppy quorums" (write to any available nodes, not the "home" nodes), you might write to nodes that don't overlap with read quorums which is AP. The details of quorum implementation matter.

5. **Why does Amazon's DynamoDB offer both eventually consistent and strongly consistent reads, but only eventually consistent writes?**

   This explores DynamoDB's design choices. Writes in DynamoDB go to multiple replicas asynchronously for speed and availability making all writes AP. But for reads, you can choose: eventually consistent reads go to one replica (fast, cheap), while strongly consistent reads go to the leader and ensure you see the latest write (slow, 2x cost). DynamoDB is PA/EL with an option for consistent reads. This lets you choose per-read based on whether you need the latest data.

6. **Your company runs a "CP" database in three data centers. You discover that during the last partition, both data centers with the minority of nodes continued accepting writes. What went wrong?**

   This is a split-brain scenario a failure mode where both sides of a partition think they're the majority. Common causes: (1) Network is partially connected A can reach B, B can reach C, but A can't reach C making A think it has majority with B, while C thinks it has majority with B. (2) Flaky network causing rapid leader elections. (3) Bugs in the consensus implementation. Solutions include witness nodes, fencing tokens, and careful quorum configuration. Understanding split-brain helps you appreciate why CP systems are hard to implement correctly.

7. **A startup says they've "solved CAP" with a new algorithm that provides consistency and availability during partitions. How do you evaluate this claim?**

   The Gilbert-Lynch proof is a mathematical impossibility result. Claims to "solve CAP" are either: (1) Redefining terms (weaker consistency, weaker availability, weaker partition model). (2) Providing something useful but not violating CAP (like session guarantees, which provide consistency-like properties within a session). (3) Wrong. When evaluating, check: What exactly do they mean by consistency? (Linearizability, or something weaker?) What do they mean by availability? (Every non-failing node responds, or something weaker?) What's their partition model? Often, systems provide useful guarantees that are weaker than CAP's definitions which is fine, but it's not "solving" CAP.

8. **Your team is debating whether to use Cassandra (AP) or CockroachDB (CP) for a new service. What questions would you ask to make this decision?**

   The right questions: (1) What happens if two concurrent updates conflict? Is there a natural merge, or is one "wrong"? (2) What's the cost of unavailability? Can users retry, or is downtime catastrophic? (3) What's your latency budget? If <10ms globally is required, CP may be infeasible. (4) Do you have strong transactional requirements? CockroachDB provides distributed transactions; Cassandra doesn't. (5) What's your team's experience? Operating an AP system with conflict resolution is different from operating a CP system. (6) Can different operations use different consistency? If so, maybe you need both.

9. **Explain why "last-write-wins" is dangerous for an AP system, even though it resolves all conflicts.**

   LWW uses timestamps to pick a winner, silently discarding the "loser." Problems: (1) Clock skew means the "last" write might not be the physically latest one. (2) Data is silently lost users don't know their writes were discarded. (3) With concurrent writes, the "winner" is arbitrary. LWW is fine for data where losing some writes is acceptable (metrics, caches), but dangerous for user data. Better alternatives: multi-value (return both versions, let app merge), CRDTs (design data to be mergeable), or operational transformation (merge at the operation level).

10. **If CAP is fundamental, why do some databases like Spanner claim to offer "consistency and availability"?**

    Spanner's claim is nuanced. Spanner is CP during partitions, minority partitions become unavailable. But Spanner's TrueTime infrastructure makes partitions rare and short, and the system is designed for 99.999% availability. So practically, unavailability is so rare that it feels like "both." Also, Spanner's EC in PACELC means it pays latency cost all the time for consistency it's not claiming low latency. The lesson: CAP is about what happens during partitions. If you minimize partition duration and accept higher latency, you can appear to have "both" but you're still CP under the hood.

---

**Next Module**: Replication Strategies understanding single-leader, multi-leader, and leaderless replication, their tradeoffs, and how they implement different CAP choices.
