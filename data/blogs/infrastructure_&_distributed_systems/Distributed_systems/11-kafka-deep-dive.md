---
title: "Apache Kafka Deep Dive"
description: "A comprehensive guide to Apache Kafka architecture, partitions, replication, consumer groups, exactly-once semantics, and building reliable event-driven systems at scale."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["kafka", "stream-processing", "event-driven", "messaging", "distributed-systems"]
date: "2024-02-11"
author: "DevSwiftTools"
readtime: "65"
---

# Apache Kafka Deep Dive

---

## 🔥 The Problem

Your e-commerce platform processes 10,000 orders per minute. Each order triggers a cascade: update inventory, process payment, send confirmation email, update analytics, notify the warehouse, adjust recommendations. You start with direct service-to-service calls. Order service calls inventory, then payment, then email, then analytics...

The order API now takes 3 seconds to respond it's waiting for all downstream services. When the email service is slow, orders slow down. When analytics goes down, orders fail. You've coupled your critical path to your least critical services.

You add a message queue. Orders publish to a queue, services consume. But when Black Friday hits and order volume spikes 100x, your queue can't keep up. Messages pile up, consumers fall behind, and you're dropping events. Worse, when you need to debug an issue from last week, the messages are gone consumed and deleted.

Your analytics team wants to reprocess all orders from the last month with a new algorithm. Your fraud team wants to run machine learning on historical patterns. Your auditors want a complete record of every transaction. But your message queue deletes messages after consumption. You'd need to replay from your database which wasn't designed for this and would take days.

Kafka solves these problems differently. It's not a queue where messages disappear after consumption. It's a distributed commit log where messages are retained, multiple consumers can read independently, and you can replay history anytime. It's designed for millions of messages per second, with built-in partitioning for parallelism and replication for durability.

---

## 💡 Inspiration

Kafka was created at LinkedIn in 2010 to solve their data pipeline problems. LinkedIn had hundreds of services generating metrics, logs, and events. They needed to move this data to analytics systems, search indexes, and data warehouses. Traditional message queues couldn't handle the volume, and direct connections between systems created a tangled web of dependencies.

Jay Kreps, Neha Narkhede, and Jun Rao designed Kafka with three key insights:

First, treat messaging like a log. Traditional queues delete messages after consumption the queue is ephemeral. Kafka keeps messages for a configurable retention period, treating them as a durable, append-only log. This enables replay, multiple consumers, and audit trails.

Second, embrace partitioning. A single log is limited by a single machine. Kafka partitions topics across multiple brokers, enabling both storage scalability (data spreads across machines) and processing parallelism (consumers process partitions in parallel).

Third, optimize for throughput. Kafka uses sequential I/O (fast on spinning disks and SSDs), batching (amortizing network and disk overhead), zero-copy transfers (data goes from disk to network without copying through application memory), and page cache utilization (the OS cache serves most reads).

The result is a system that handles millions of messages per second with latencies in the low milliseconds. LinkedIn's Kafka processes trillions of messages per day. It's become the backbone for event-driven architectures, stream processing, and data integration across the industry.

---

## 🛠️ The Solution (Overview)

Kafka is a distributed commit log. Producers write messages to topics. Topics are partitioned across brokers. Consumers read from partitions, tracking their position (offset). Messages are retained for a configurable period, regardless of consumption.

**Topics and Partitions**: A topic is a named stream of messages. Topics are divided into partitions, which are the unit of parallelism and storage. Each partition is an ordered, append-only sequence of messages. Producers choose a partition (typically by hashing a message key), and messages within a partition maintain their order.

**Brokers and Replication**: A Kafka cluster consists of brokers (servers). Each partition has one leader broker (handles reads and writes) and multiple follower brokers (replicate data). If the leader fails, a follower becomes the new leader. The replication factor determines how many copies exist.

**Producers**: Producers send messages to topics. They can choose acknowledgment levels: fire-and-forget (acks=0), wait for leader (acks=1), or wait for all replicas (acks=all). Idempotent producers prevent duplicates on retry. Transactional producers enable atomic writes across partitions.

**Consumers and Consumer Groups**: Consumers read from partitions. A consumer group is a set of consumers that divide partition work among themselves each partition is consumed by exactly one consumer in the group. Multiple consumer groups can read the same topic independently, each maintaining their own offset.

**Offset Management**: Each consumer tracks its position (offset) in each partition. Offsets can be committed automatically or manually. The offset determines where the consumer resumes after restart and enables replay by seeking to earlier offsets.

---

## 🔍 Detailed Explanation

### The Kafka Data Model

Understanding Kafka starts with understanding its data model, which differs fundamentally from traditional message queues.

**Messages (Records)**: A Kafka message has:
- **Key** (optional): Used for partitioning and compaction. Messages with the same key go to the same partition.
- **Value**: The actual data payload (bytes). Kafka is agnostic to format JSON, Avro, Protobuf, or raw bytes.
- **Timestamp**: Either producer-set or broker-set when the message is written.
- **Headers** (optional): Key-value metadata pairs.
- **Offset**: Assigned by the broker the message's position in its partition.

**Topics**: A topic is a logical category of messages. You might have topics like `orders`, `user-events`, `system-logs`. Topics are just names; the actual storage is in partitions.

**Partitions**: Each topic has one or more partitions. A partition is:
- An ordered, append-only sequence of messages
- Stored on disk as segment files
- The unit of parallelism (one consumer per partition per group)
- The unit of replication (each partition replicated to multiple brokers)

```
Topic: "user-events" (3 partitions)

Partition 0:  [0] [1] [2] [3] [4] [5] [6] [7] ...
                                          ↑
                                    newest (append here)

Partition 1:  [0] [1] [2] [3] [4] [5] ...

Partition 2:  [0] [1] [2] [3] [4] [5] [6] [7] [8] [9] ...
```

Offsets are per-partition. Partition 0 has its own offset sequence; partition 1 has a separate one.

**Ordering Guarantees**: Kafka guarantees order within a partition, not across partitions. If you need all events for a user to be ordered, use user_id as the message key all events for that user go to the same partition.

```
user_id=123 events:  [login] [view_product] [add_to_cart] [checkout]
                     All in partition hash(123) % num_partitions = 2

Events are ordered: login < view_product < add_to_cart < checkout
```

If you use different keys (or no keys), events can be in different partitions, and no global order is guaranteed.

### Broker Architecture and Replication

A Kafka cluster has multiple brokers. Each broker stores some partitions. For fault tolerance, each partition is replicated to multiple brokers.

**Replication Factor**: If a topic has `replication.factor=3`, each partition has 3 copies: 1 leader and 2 followers.

```
Topic: "orders" (3 partitions, replication factor 3)

Broker 1          Broker 2          Broker 3
├─ P0 (Leader)    ├─ P0 (Follower)  ├─ P0 (Follower)
├─ P1 (Follower)  ├─ P1 (Leader)    ├─ P1 (Follower)
└─ P2 (Follower)  └─ P2 (Follower)  └─ P2 (Leader)
```

**Leader and Followers**: All reads and writes for a partition go through the leader. Followers passively replicate from the leader. When a leader fails, one of the followers becomes the new leader.

**In-Sync Replicas (ISR)**: Not all followers are necessarily up-to-date. The ISR is the set of replicas that are "caught up" to the leader their lag is within acceptable bounds (`replica.lag.time.max.ms`, default 30 seconds).

A message is considered "committed" when it's been written to all ISR replicas. Consumers with `isolation.level=read_committed` only see committed messages.

```
Partition P0:
  Leader (Broker 1):    [0][1][2][3][4][5][6]
  Follower (Broker 2):  [0][1][2][3][4][5][6]  ✓ In sync
  Follower (Broker 3):  [0][1][2][3][4]        ✗ Behind (not in ISR)

ISR = [Broker 1, Broker 2]
High Water Mark = 6 (committed)
```

**min.insync.replicas**: This setting specifies the minimum ISR size for writes to succeed. With `min.insync.replicas=2` and `acks=all`, a write fails if fewer than 2 replicas are in sync. This prevents data loss but reduces availability.

```
Scenario: 3 replicas, min.insync.replicas=2, acks=all

Normal: ISR = [B1, B2, B3]
  Write succeeds (3 >= 2)

Degraded: ISR = [B1, B2] (B3 failed)
  Write succeeds (2 >= 2)

Critical: ISR = [B1] (B2 and B3 failed)
  Write FAILS! (1 < 2)
  Better to reject writes than lose data
```

### Producer Deep Dive

**Acknowledgment Levels (acks)**

The producer's `acks` setting controls durability vs. latency:

**acks=0**: Fire and forget. The producer doesn't wait for any acknowledgment. Fastest, but messages can be lost if the broker crashes before writing.

**acks=1**: Wait for leader acknowledgment. The producer waits for the leader to write the message to its local log. If the leader crashes before replicating, the message is lost.

**acks=all** (or `acks=-1`): Wait for all ISR acknowledgment. The producer waits until all in-sync replicas have the message. Combined with `min.insync.replicas >= 2`, this prevents data loss.

```
Timeline: acks=all with ISR=[Leader, F1, F2]

Producer          Leader           Follower 1       Follower 2
   │                │                  │                │
   │── Send msg ───►│                  │                │
   │                │                  │                │
   │                │── Replicate ────►│                │
   │                │── Replicate ───────────────────►│
   │                │                  │                │
   │                │◄── Ack ──────────│                │
   │                │◄── Ack ────────────────────────│
   │                │                  │                │
   │◄───── Ack ─────│                  │                │
   │                │                  │                │
   │ Message committed to all ISR before producer gets ack
```

**Batching and Compression**

Producers batch messages to amortize network and I/O overhead:

```properties
# Batch up to 64KB of messages
batch.size=65536

# Wait up to 10ms to fill the batch (even if batch.size not reached)
linger.ms=10

# Compress the batch (lz4 is fast with good compression)
compression.type=lz4
```

Larger batches and longer linger = higher throughput, higher latency. Smaller batches and shorter linger = lower latency, lower throughput.

Compression happens at the batch level. Larger batches compress better. With JSON data, expect 4-7x compression with lz4.

**Idempotent Producer**

Network issues cause retries. Retries can cause duplicates. The idempotent producer prevents this:

```properties
enable.idempotence=true
```

How it works:
1. Producer gets a unique ProducerID (PID) from the broker
2. Each message has a sequence number (per partition)
3. Broker tracks (PID, partition, sequence) and deduplicates

```
Producer (PID=123) sends to partition 5:
  Sequence 0: {user: "alice", action: "login"}
  Sequence 1: {user: "alice", action: "view"}

Network failure, producer retries sequence 1:
  Sequence 1: {user: "alice", action: "view"}  (retry)

Broker: "Already have PID=123, partition=5, sequence=1. Skip."
```

Idempotence is per-partition. It prevents duplicates from retries within a producer session. It doesn't prevent duplicates from application logic errors (sending the same message twice with different sequence numbers).

**Transactional Producer**

For atomic writes across multiple partitions or topics, use transactions:

```java
producer.initTransactions();

try {
    producer.beginTransaction();

    producer.send(new ProducerRecord<>("topic-a", "key1", "value1"));
    producer.send(new ProducerRecord<>("topic-b", "key2", "value2"));

    // Also commit consumer offsets atomically (for exactly-once processing)
    producer.sendOffsetsToTransaction(offsets, consumerGroupId);

    producer.commitTransaction();
} catch (Exception e) {
    producer.abortTransaction();
}
```

Transactions use a two-phase commit protocol internally. Either all messages are committed, or none are. Consumers with `isolation.level=read_committed` only see committed messages.

### Consumer Deep Dive

**Consumer Groups**

A consumer group is a set of consumers that cooperatively consume a topic. Each partition is assigned to exactly one consumer in the group.

```
Topic: "orders" (4 partitions)
Consumer Group: "order-processors"

Partition 0 ──┐
Partition 1 ──┼──► Consumer A
              │
Partition 2 ──┐
Partition 3 ──┼──► Consumer B
```

**Scaling**: Add more consumers (up to the partition count) to increase parallelism. If you have more consumers than partitions, some consumers are idle.

```
4 partitions, 2 consumers: Each handles 2 partitions
4 partitions, 4 consumers: Each handles 1 partition
4 partitions, 6 consumers: 4 active, 2 idle (wasted!)
```

**Multiple Groups**: Different consumer groups read the topic independently. Each maintains its own offsets.

```
Topic: "orders"
  │
  ├──► Consumer Group "payment-service"
  │    (processes payments)
  │
  ├──► Consumer Group "analytics"
  │    (builds reports, might be behind)
  │
  └──► Consumer Group "fraud-detection"
       (real-time fraud checks)

Each group sees ALL messages.
Each group has independent offsets.
```

**Offset Management**

The offset is the consumer's position in a partition. Kafka stores committed offsets in the internal `__consumer_offsets` topic.

**Auto-commit**:
```properties
enable.auto.commit=true
auto.commit.interval.ms=5000  # Commit every 5 seconds
```

Problem: Auto-commit happens on a timer, not after processing. If the consumer crashes after auto-commit but before processing, messages are lost (from the consumer's perspective they're still in Kafka).

**Manual commit**:
```java
ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(1000));
for (ConsumerRecord<String, String> record : records) {
    processRecord(record);  // Process first
}
consumer.commitSync();  // Then commit
```

With manual commit, you control exactly when offsets are committed after successful processing.

**Delivery Semantics**

| Semantics | How | Risk |
|-----------|-----|------|
| At-most-once | Commit before processing | Message loss on crash |
| At-least-once | Commit after processing | Duplicate processing on crash |
| Exactly-once | Transactional producer + consumer | Complex, performance overhead |

**At-least-once** is most common. Make your processing idempotent (safe to repeat), and duplicates are harmless.

```python
def process_order(order):
    # Idempotent: Use order_id as dedup key
    if db.exists(f"processed:{order.id}"):
        return  # Already processed, skip

    # Process the order
    db.save(order)
    db.set(f"processed:{order.id}", "true", ttl=7*24*3600)
```

**Rebalancing**

Rebalancing redistributes partitions among consumers when:
- A consumer joins the group
- A consumer leaves (gracefully or crashes)
- Partitions are added to the topic

**Eager Rebalancing** (default before Kafka 2.4):
1. All consumers stop processing
2. All partitions revoked
3. Partitions reassigned
4. Consumers resume

This causes a "stop-the-world" pause. All consumers pause, even those whose partitions don't change.

**Cooperative Rebalancing** (Kafka 2.4+):
```properties
partition.assignment.strategy=org.apache.kafka.clients.consumer.CooperativeStickyAssignor
```

1. Only affected partitions are revoked
2. Unaffected consumers continue processing
3. Much shorter pause times

**Static Group Membership**:
```properties
group.instance.id=consumer-instance-1
```

Normally, when a consumer restarts, it gets a new member ID, triggering rebalance. With static membership, the consumer keeps its identity across restarts. If it restarts within `session.timeout.ms`, no rebalance occurs.

### How Kafka Achieves High Throughput

Kafka's performance comes from several design choices:

**Sequential I/O**: Partitions are append-only logs. Writing is sequential (fast on all storage). Reading is sequential if consumers keep up. SSDs have ~500MB/s sequential read; random reads might be 10x slower.

**Page Cache**: Kafka relies heavily on the OS page cache. Recent writes are in memory; consumers reading recent data read from cache, not disk. Kafka doesn't maintain its own cache it lets the OS do it efficiently.

**Zero-Copy**: When sending data to consumers, Kafka uses the `sendfile` system call. Data goes directly from the page cache to the network socket without copying through the JVM heap.

```
Without zero-copy:
  Disk → Page Cache → JVM Heap → Socket Buffer → Network

With zero-copy:
  Disk → Page Cache → Network
  (or just Page Cache → Network if data is cached)
```

**Batching**: Both producers and consumers batch. Producers batch messages before sending (reducing network round-trips). Consumers fetch batches of messages (reducing fetch requests).

**Compression**: Batches are compressed before sending over the network. The broker stores compressed batches directly no decompression on write. Consumers decompress.

### Exactly-Once Semantics

Achieving exactly-once processing in Kafka requires three components:

**1. Idempotent Producer**: Prevents duplicates from retries (within a producer session).

**2. Transactional Producer**: Atomic writes across partitions. Either all messages (and offset commits) succeed, or none do.

**3. Consumer with `read_committed`**:
```properties
isolation.level=read_committed
```

This consumer only sees committed (non-aborted) transactional messages. It won't read messages from an in-progress or aborted transaction.

**The Pattern: Read-Process-Write**

```java
// Exactly-once stream processing
consumer.subscribe(Collections.singletonList("input-topic"));
producer.initTransactions();

while (true) {
    ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(100));

    if (records.isEmpty()) continue;

    producer.beginTransaction();
    try {
        for (ConsumerRecord<String, String> record : records) {
            // Process
            String result = process(record.value());

            // Write output
            producer.send(new ProducerRecord<>("output-topic", record.key(), result));
        }

        // Commit input offsets as part of the transaction
        Map<TopicPartition, OffsetAndMetadata> offsets = getOffsetsToCommit(records);
        producer.sendOffsetsToTransaction(offsets, consumer.groupMetadata());

        producer.commitTransaction();
    } catch (Exception e) {
        producer.abortTransaction();
    }
}
```

If anything fails, the transaction aborts: input offsets aren't committed (messages will be reprocessed), output messages aren't visible (they're part of an aborted transaction).

---

## 🏗️ Architecture

Here's how Kafka fits into a typical event-driven architecture:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    KAFKA EVENT-DRIVEN ARCHITECTURE                           │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         PRODUCERS                                     │  │
│  │                                                                       │  │
│  │   ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │  │
│  │   │ Order Service│  │ User Service │  │   CDC Agent  │              │  │
│  │   │              │  │              │  │  (Debezium)  │              │  │
│  │   │ Publishes:   │  │ Publishes:   │  │              │              │  │
│  │   │ order.created│  │ user.signup  │  │ Publishes:   │              │  │
│  │   │ order.shipped│  │ user.updated │  │ db.changes   │              │  │
│  │   └──────┬───────┘  └──────┬───────┘  └──────┬───────┘              │  │
│  │          │                 │                 │                       │  │
│  └──────────┼─────────────────┼─────────────────┼───────────────────────┘  │
│             │                 │                 │                          │
│             ▼                 ▼                 ▼                          │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         KAFKA CLUSTER                                 │  │
│  │                                                                       │  │
│  │   Broker 1              Broker 2              Broker 3               │  │
│  │   ┌────────────────┐   ┌────────────────┐   ┌────────────────┐      │  │
│  │   │ orders-P0 (L)  │   │ orders-P0 (F)  │   │ orders-P0 (F)  │      │  │
│  │   │ orders-P1 (F)  │   │ orders-P1 (L)  │   │ orders-P1 (F)  │      │  │
│  │   │ orders-P2 (F)  │   │ orders-P2 (F)  │   │ orders-P2 (L)  │      │  │
│  │   │                │   │                │   │                │      │  │
│  │   │ users-P0 (L)   │   │ users-P0 (F)   │   │ users-P0 (F)   │      │  │
│  │   │ ...            │   │ ...            │   │ ...            │      │  │
│  │   └────────────────┘   └────────────────┘   └────────────────┘      │  │
│  │                                                                       │  │
│  │   (L) = Leader, (F) = Follower                                       │  │
│  │   Topics: orders, users, db-changes, notifications, analytics        │  │
│  │   Retention: 7 days (configurable per topic)                         │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│             │                 │                 │                          │
│             ▼                 ▼                 ▼                          │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         CONSUMER GROUPS                               │  │
│  │                                                                       │  │
│  │   Group: "payment-processors"        Group: "notification-service"   │  │
│  │   ┌────────────────────────────┐    ┌────────────────────────────┐  │  │
│  │   │ Topic: orders              │    │ Topic: orders, users       │  │  │
│  │   │                            │    │                            │  │  │
│  │   │ Consumer 1: P0, P1        │    │ Consumer 1: all partitions │  │  │
│  │   │ Consumer 2: P2            │    │                            │  │  │
│  │   │                            │    │ Sends emails, push notifs  │  │  │
│  │   │ Processes payments        │    │                            │  │  │
│  │   └────────────────────────────┘    └────────────────────────────┘  │  │
│  │                                                                       │  │
│  │   Group: "analytics-pipeline"        Group: "search-indexer"        │  │
│  │   ┌────────────────────────────┐    ┌────────────────────────────┐  │  │
│  │   │ Topics: orders, users,     │    │ Topic: db-changes          │  │  │
│  │   │         db-changes         │    │                            │  │  │
│  │   │                            │    │ Updates Elasticsearch      │  │  │
│  │   │ Streams to data warehouse  │    │                            │  │  │
│  │   │ (Spark, Flink, or direct)  │    │                            │  │  │
│  │   └────────────────────────────┘    └────────────────────────────┘  │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    STREAM PROCESSING (Kafka Streams / Flink)          │  │
│  │                                                                       │  │
│  │   ┌─────────────────────────────────────────────────────────────┐   │  │
│  │   │  Input: orders topic                                         │   │  │
│  │   │      │                                                       │   │  │
│  │   │      ▼                                                       │   │  │
│  │   │  ┌──────────────────────────────────────────────┐           │   │  │
│  │   │  │ Stream Processing:                           │           │   │  │
│  │   │  │ - Filter (status=COMPLETED)                  │           │   │  │
│  │   │  │ - Group by customer_id                       │           │   │  │
│  │   │  │ - Window (1 hour tumbling)                   │           │   │  │
│  │   │  │ - Aggregate (sum order_value)                │           │   │  │
│  │   │  └──────────────────────────────────────────────┘           │   │  │
│  │   │      │                                                       │   │  │
│  │   │      ▼                                                       │   │  │
│  │   │  Output: customer-hourly-spend topic                        │   │  │
│  │   │                                                              │   │  │
│  │   │  Exactly-once: Read + Process + Write + Commit atomically   │   │  │
│  │   │                                                              │   │  │
│  │   └─────────────────────────────────────────────────────────────┘   │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    KAFKA CONNECT (Data Integration)                   │  │
│  │                                                                       │  │
│  │   Source Connectors:              Sink Connectors:                   │  │
│  │   ┌────────────────────┐         ┌────────────────────┐             │  │
│  │   │ JDBC Source        │────────►│ Elasticsearch Sink │             │  │
│  │   │ (MySQL → Kafka)    │         │ (Kafka → ES)       │             │  │
│  │   └────────────────────┘         └────────────────────┘             │  │
│  │   ┌────────────────────┐         ┌────────────────────┐             │  │
│  │   │ Debezium (CDC)     │────────►│ S3 Sink            │             │  │
│  │   │ (Postgres → Kafka) │         │ (Kafka → S3)       │             │  │
│  │   └────────────────────┘         └────────────────────┘             │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Configuration | Tradeoff |
|---------------|----------|
| **More partitions** | Higher parallelism, but more file handles, longer leader elections, higher rebalance time |
| **Higher replication factor** | Better durability, but more storage, more replication traffic |
| **acks=all** | No data loss, but higher latency |
| **Larger batches** | Higher throughput, but higher latency |
| **Longer retention** | More replay capability, but more storage |
| **More consumers than partitions** | No benefit idle consumers waste resources |

**Partition Count Guidelines**:
- Start with `num_partitions = expected_throughput / throughput_per_partition`
- A single partition can handle ~10-30 MB/s (depends on message size, hardware)
- More partitions = more parallelism, but diminishing returns
- Common: 6-12 partitions for most topics; high-volume topics: 30-100+

**Replication Factor**:
- Production: `replication.factor=3`, `min.insync.replicas=2`
- This tolerates 1 broker failure without data loss
- For critical data: Consider `replication.factor=5` across multiple racks/zones

---

## 📝 Summary

Apache Kafka is a distributed commit log designed for high-throughput, fault-tolerant event streaming. Unlike traditional message queues, Kafka retains messages, enabling replay and multiple independent consumers.

**Topics and Partitions**: Topics are divided into partitions for parallelism and scalability. Order is guaranteed within a partition. Use message keys to ensure related events go to the same partition.

**Brokers and Replication**: Kafka clusters have multiple brokers. Each partition has a leader (handles reads/writes) and followers (replicate data). The ISR (In-Sync Replicas) are followers that are caught up. Messages are committed when written to all ISR.

**Producers**: Control durability with `acks` (0, 1, or all). Use idempotent producers to prevent retry duplicates. Use transactional producers for atomic multi-partition writes.

**Consumer Groups**: Consumers in a group divide partition work. Each partition goes to one consumer. Multiple groups read the same topic independently with separate offsets.

**Offset Management**: Consumers track their position (offset). Auto-commit is convenient but risky. Manual commit after processing is safer. At-least-once semantics with idempotent processing is the common pattern.

**Exactly-Once**: Achieved with idempotent + transactional producers, plus consumers with `read_committed`. Adds complexity and overhead; use when necessary.

**Performance**: Kafka achieves high throughput through sequential I/O, page cache utilization, zero-copy transfers, batching, and compression.

---

## ❓ Questions to Think About

1. **Your Kafka consumer is falling behind (growing lag). The topic has 12 partitions and you have 6 consumers. What are your options?**

   Adding consumers won't help you already have fewer consumers than partitions. Options: (1) Add more consumers up to 12 (max useful). (2) Increase partition count and consumers (requires creating a new topic or administrative partition increase, which doesn't move existing data). (3) Optimize consumer processing async processing, batching database writes, faster business logic. (4) Increase `max.poll.records` and `fetch.max.bytes` to fetch more per poll. (5) Check if consumers are doing too much work per message. The root cause might be slow downstream systems, not Kafka.

2. **You're using `acks=1`. The leader acknowledges, then crashes before replicating to followers. What happens?**

   The message is lost. The new leader (promoted from a follower) doesn't have the message. With `acks=1`, the producer considers the write successful after leader acknowledgment, but durability requires replication. This is the fundamental tradeoff: `acks=1` is faster but risks data loss. For critical data, use `acks=all` with `min.insync.replicas >= 2`.

3. **You need to process events in global order (Event A before Event B, regardless of which user). Can Kafka do this?**

   Only with a single partition. Kafka guarantees order within a partition, not across partitions. If you need global order, put everything in one partition but this limits throughput to what one partition/consumer can handle (~10-30 MB/s). Alternative: use timestamps and reorder at the consumer (adds complexity, latency, and requires buffering). For most use cases, reconsider whether global order is truly necessary or if per-entity order (same key → same partition) is sufficient.

4. **Your transactional producer commits a transaction, but the application crashes before receiving confirmation. What's the state of those messages?**

   The messages are committed and visible. Kafka transactions are atomic once `commitTransaction()` succeeds on the broker side, the messages are committed regardless of whether the producer receives confirmation. On restart, the producer can check the transaction status. The risk is duplicating the transaction on retry, which is why exactly-once also requires consumer-side idempotency or using `sendOffsetsToTransaction` to atomically commit processing.

5. **You're designing a multi-region Kafka setup. Users in EU write to EU Kafka, users in US write to US Kafka. How do you give each region a global view?**

   Use Kafka MirrorMaker 2 (or similar replication tool) to replicate topics between regions. EU Kafka mirrors US topics; US Kafka mirrors EU topics. Each region has local + remote data. Challenges: (1) Replication lag remote data is delayed. (2) Offset divergence same message has different offsets in each cluster. (3) Conflict resolution if both regions write to the same key. This is typically used for read-heavy global views, not for cross-region transactions.

6. **A consumer reads a message, processes it (updates a database), but crashes before committing the offset. On restart, it re-reads the message. How do you prevent duplicate database updates?**

   Make the database update idempotent. Options: (1) Use the Kafka offset or message key as a dedup key in the database. Check if already processed before updating. (2) Use database transactions with optimistic locking update fails if the version changed. (3) Design the update to be naturally idempotent (e.g., "set balance to X" instead of "add Y to balance"). This is the at-least-once pattern: process might repeat, but repeats are harmless.

7. **You're running Kafka on Kubernetes. Pods restart frequently for rolling updates. Each restart triggers a consumer group rebalance. How do you reduce disruption?**

   Use static group membership (`group.instance.id`). With a stable instance ID, a consumer restart within `session.timeout.ms` doesn't trigger rebalance it rejoins with its previous partition assignment. Also use cooperative rebalancing (`CooperativeStickyAssignor`) so only affected partitions pause. For rolling updates, do them one pod at a time with sufficient delay for the consumer to rejoin and catch up.

8. **Your Kafka cluster has 100 topics, each with 12 partitions. You're hitting file descriptor limits on brokers. Why, and what do you do?**

   Each partition is a directory with segment files. With 1200 partitions per broker (assuming uniform distribution), and each partition having active segments, you have thousands of open files. Solutions: (1) Increase file descriptor limits (`ulimit -n` or systemd settings). (2) Reduce partition count for low-traffic topics. (3) Add more brokers to spread partitions. (4) Tune segment size (`log.segment.bytes`) to have fewer, larger segments. The rule of thumb: thousands of partitions per broker is fine with proper OS tuning; tens of thousands starts causing issues.

9. **You're using Kafka for event sourcing. After 2 years, your order-events topic has 500 million messages. Replay from the beginning takes 12 hours. How do you speed up rebuilding state?**

   Store periodic snapshots. Instead of replaying from offset 0, start from the latest snapshot, then replay only events after the snapshot. Example: every day, your state-rebuilder persists current state to a snapshot store. On restart: load snapshot (fast), then replay only the last day's events. Kafka Streams does this automatically with state stores. Also consider compacted topics for the "latest state per key" pattern they retain only the most recent message per key.

10. **Explain how Kafka achieves exactly-once semantics in stream processing. What happens if a Kafka Streams application crashes mid-transaction?**

    Kafka Streams uses transactional producers internally. When processing a batch: (1) Read from input topic. (2) Process and produce to output topic (as part of a transaction). (3) Commit input offsets as part of the same transaction. If the app crashes mid-transaction, the transaction is either committed or not. If not committed, the transaction times out and aborts output messages are invisible, input offsets aren't committed. On restart, the app re-reads the same input messages and reprocesses. The transactional guarantee means partial results (output written but input not committed) can't happen.

---

**Next Module**: Conflict Resolution handling divergent data in distributed systems, including CRDTs, vector clocks, and merge strategies.
