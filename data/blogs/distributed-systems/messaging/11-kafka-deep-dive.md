---
title: "Apache Kafka Deep Dive"
description: "How Kafka works and how to run it safely: the partitioned log, keys and ordering, replication and in-sync replicas, producer acks and idempotence, consumer groups, offsets and rebalancing, exactly-once processing, retention and compaction."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["kafka", "stream-processing", "event-driven", "messaging", "distributed-systems"]
date: "2024-02-11"
author: "DevSwiftTools"
readtime: "25 min"
---

# Apache Kafka Deep Dive

## When a queue isn't enough

An order platform handles 10,000 orders a minute, and each order fans out to inventory, payments, email, analytics, the warehouse and recommendations. A queue fixes the coupling (see [message queues](/blogs/distributed-systems/messaging/18-message-queues)), but new needs keep coming:

- On Black Friday volume jumps a hundredfold, and one queue on one broker can't keep up.
- Analytics wants to reprocess last month's orders with a new model.
- Fraud wants to train on historical patterns, and auditors want a complete record.

In a classic queue, a message disappears once someone has consumed it. Kafka keeps it. It's a **distributed, partitioned, replicated log**: producers append, and any number of consumer groups read at their own position, now or weeks later.

LinkedIn built Kafka around 2010 (Jay Kreps, Neha Narkhede and Jun Rao) to move activity and metrics data between hundreds of systems. Three decisions explain its speed:

- **It's a log.** Appending to the end of a file and reading it sequentially is the fastest thing a disk can do.
- **It's partitioned.** A topic is split into many logs spread across brokers, so storage and throughput scale with machines.
- **It batches everything.** Producers send batches, brokers write them as-is, and the OS page cache plus zero-copy `sendfile` move them from disk to network without copying through the application.

## The data model

A **record** has an optional key, a value (bytes in any format: JSON, Avro, Protobuf), a timestamp and optional headers. A **topic** is a named stream, split into **partitions**. Each partition is an ordered, append-only log stored as segment files, and every record gets an increasing **offset** within its partition.

The key decides the partition: `hash(key) % partitions`. So:

- **Order is guaranteed within a partition, not across partitions.** All events for order 42 (same key) arrive in order. Events for different orders may interleave.
- **Changing the partition count moves keys.** After going from 12 to 24 partitions, order 42's new events may land somewhere else and overtake its old ones. Choose the count generously up front.
- **Skewed keys make hot partitions.** If one tenant produces half the traffic, its partition becomes the bottleneck. Add a suffix to spread very hot keys, if you can give up their ordering.

![Flowchart: producers write orders keyed by order ID into four partitions; the billing consumer group splits them two per consumer, while the analytics group's single consumer reads all four independently](/diagrams/kafka/partitions-groups.svg)

## Replication

Each partition has a **replication factor** (usually 3): one **leader** that handles writes and, by default, reads, and **followers** that fetch from it. A controller (Raft-based **KRaft** in current Kafka, ZooKeeper in older versions) tracks leaders and elects new ones on failure.

The **in-sync replicas (ISR)** are the leader plus the followers that have kept up recently (within `replica.lag.time.max.ms`). A record is **committed** once every in-sync replica has it. Only committed records are shown to consumers, and only in-sync replicas can become leader, so committed data survives a leader failure.

### Producer acknowledgements

| `acks` | The producer waits for | If the leader dies right after |
|---|---|---|
| `0` | Nothing | Records may never have been written |
| `1` | The leader's local write | Records not yet copied are lost |
| `all` | Every in-sync replica | Nothing committed is lost |

![Sequence diagram: an acks=all producer sends a batch; the leader appends it, both followers fetch it, the high watermark advances, and only then does the producer get its ack; with min.insync.replicas=2, writes survive one replica down and fail rather than risk loss with two down](/diagrams/kafka/acks-all.svg)

`acks=all` alone isn't enough. If two followers fall out of the ISR, "all in-sync replicas" is just the leader. Set `min.insync.replicas=2` with replication factor 3, so writes are refused rather than kept on a single copy. Also keep `unclean.leader.election.enable=false`, so a stale follower can never become leader and silently drop committed data.

## Producers

```properties
acks=all
enable.idempotence=true            # default since Kafka 3.0
compression.type=lz4               # or zstd; JSON often shrinks several times
linger.ms=10                       # wait up to 10 ms to fill a batch
batch.size=65536                   # up to 64 KB per partition batch
delivery.timeout.ms=120000         # total time to keep retrying a send
```

- **Batching and compression** are where throughput comes from. A few milliseconds of `linger.ms` often multiplies throughput for a small latency cost.
- **Idempotence**: the producer gets an ID and numbers its records per partition, so the broker drops duplicates caused by its own retries, and order is preserved even with several requests in flight. It doesn't catch your application sending the same event twice. That still needs idempotent consumers.
- **Transactions** let one producer write to several partitions and topics atomically: all visible or none, for consumers reading with `isolation.level=read_committed`.

## Consumers

A **consumer group** shares a topic's partitions among its members. Each partition is read by exactly one consumer in the group, so you can't usefully have more consumers than partitions. Different groups read independently, each at its own offsets. That's how billing and analytics both see every order without interfering.

### Offsets decide your delivery guarantee

Consumers store their position in the internal `__consumer_offsets` topic. When you commit relative to processing sets the guarantee:

- **Commit after processing:** at least once. A crash before committing means reprocessing. This is what you want, combined with idempotent handling.
- **Commit before processing:** at most once. A crash after committing loses the records.
- **Auto-commit** commits on a timer during `poll`. It's fine if you finish processing each batch before the next poll, and it loses data if you hand records to other threads and poll again.

A typical at-least-once loop:

```go
// confluent-kafka-go
for {
    msg, err := c.ReadMessage(time.Second)
    if err != nil {
        continue // timeout or transient error
    }
    if err := handle(msg); err != nil {
        sendToRetryTopic(msg, err) // don't block the partition on one bad record
    }
    if _, err := c.CommitMessage(msg); err != nil {
        log.Printf("commit failed: %v", err)
    }
}
```

```java
// enable.auto.commit=false
while (running) {
    ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(500));
    for (ConsumerRecord<String, String> r : records) {
        try {
            handle(r);
        } catch (Exception e) {
            sendToRetryTopic(r, e); // don't block the partition on one bad record
        }
    }
    consumer.commitSync(); // after the whole batch is handled
}
```

```python
# confluent-kafka, enable.auto.commit=False
while running:
    msg = consumer.poll(1.0)
    if msg is None or msg.error():
        continue
    try:
        handle(msg)
    except Exception as e:
        send_to_retry_topic(msg, e)  # don't block the partition on one bad record
    consumer.commit(message=msg, asynchronous=False)
```

```javascript
// kafkajs: eachMessage commits the offset after the handler resolves
await consumer.run({
  eachMessage: async ({ topic, partition, message }) => {
    try {
      await handle(message);
    } catch (err) {
      await sendToRetryTopic(message, err); // don't block the partition on one bad record
    }
  },
});
```

Kafka has no per-message acknowledgement or built-in dead-letter queue. A record that always fails blocks its partition until you move past it, so failed records usually go to a retry topic (with a delay) and then a dead-letter topic.

### Rebalancing

When a consumer joins, leaves, crashes or misses heartbeats, partitions are reassigned. Older "eager" rebalancing stopped the whole group. The **cooperative** protocol (Kafka 2.4 and later) moves only the partitions that need to move, and **static membership** (`group.instance.id`) lets a consumer restart without triggering a rebalance at all.

Rebalance storms usually come from processing that takes longer than `max.poll.interval.ms`: the consumer is considered dead, its partitions move, and the same slow batch starts again elsewhere. Keep batches small enough (`max.poll.records`) to finish well within the interval.

## Exactly once

Kafka's exactly-once semantics covers one pattern: **read from Kafka, process, write to Kafka**. A transactional producer writes the output records *and* the consumer's offsets in one transaction. If anything fails, all of it is aborted and the input is reread. Kafka Streams turns this on with `processing.guarantee=exactly_once_v2`.

It doesn't cover side effects outside Kafka. A consumer that writes to PostgreSQL or calls a payment API needs to be idempotent there, or must store its offsets in the same database transaction as its writes.

## Retention and compaction

- **Time or size retention** (`retention.ms`, `retention.bytes`) deletes whole old segments, so a topic can hold seven days or a year of history. Tiered storage moves older segments to object storage cheaply.
- **Log compaction** (`cleanup.policy=compact`) keeps at least the latest record for every key, and a record with a null value (a "tombstone") deletes the key. A compacted topic is a durable, replayable table of the current state: customer profiles, configuration, the source for rebuilding a cache.

## Running Kafka

- **Size partitions for peak parallelism.** Enough for the consumer count you'll need, without going overboard: each partition costs files, memory and recovery time. Tens to low hundreds per topic is common.
- **Spread replicas across availability zones** (`broker.rack`), so losing a zone loses one replica per partition, not all of them.
- **Monitor consumer lag** in both records and time per group, under-replicated partitions, offline partitions, ISR shrinks and request latency.
- **Use a schema registry** so producers can't break consumers. See [serialization](/blogs/distributed-systems/foundations/03-serialization-data-exchange).
- **Consider a managed service** (Confluent Cloud, Amazon MSK, Aiven) unless you have people to own brokers, upgrades and rebalancing.

## When to use Kafka

| Use Kafka when | Prefer something simpler when |
|---|---|
| Many independent consumers need the same events | One consumer works through jobs |
| You need replay, reprocessing or a long event history | Messages are disposable once handled |
| Throughput is very high, or ordering per key matters at scale | Volume is modest, or you need per-message delays, priorities and routing (RabbitMQ, SQS) |
| You feed stream processing or keep event-sourced state | You have no team to operate it and no managed option |

## Key takeaways

- Kafka is a partitioned, replicated log. Consumers track their own offsets, and records stay until retention removes them.
- Keys choose partitions, and order is per partition. Pick keys and partition counts carefully.
- For durability, use `acks=all`, `min.insync.replicas=2` with replication factor 3, and no unclean leader election.
- Commit offsets after processing and make handlers idempotent. Send failures to retry and dead-letter topics.
- Exactly-once covers Kafka-to-Kafka processing. External side effects still need idempotency.
- Watch consumer lag, ISR shrinkage and rebalances.

## Questions to think about

1. **Events for one order arrive out of order. Why?** They had different keys or no key, or the partition count changed. Key by order ID and keep the partition count fixed.
2. **You run 20 consumers on a 12-partition topic. What happens?** Eight sit idle. Parallelism is capped by the partition count.
3. **A broker dies and some acknowledged messages are gone. Which settings were wrong?** Likely `acks=1`, `min.insync.replicas=1`, or unclean leader election enabled.
4. **Consumers keep rebalancing every few minutes. Where do you look?** Processing time against `max.poll.interval.ms`, the batch size, GC pauses, and whether you're using cooperative rebalancing and static membership.
5. **Does "exactly-once" mean your database sees each event once?** No. Only Kafka reads, writes and offsets are covered. Make the database write idempotent, or commit offsets with it.
6. **How would you rebuild a cache of current customer profiles after a crash?** From a compacted topic keyed by customer ID, read from the beginning.
