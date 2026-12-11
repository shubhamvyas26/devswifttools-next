---
title: Event streaming with Kafka
summary: >-
  How Kafka-style logs work: topics, partitions and offsets, keys and
  ordering, consumer groups, retention and compaction, and the settings that
  decide durability, with notes on Redpanda and managed alternatives.
status: published
updated: '2026-12-11'
level: intermediate
---

# Event streaming with Kafka

A payments team publishes `PaymentAuthorized` and `PaymentCaptured` events to Kafka. Occasionally the ledger service processes a capture before its authorisation and rejects it. The events were published in the right order, but without a key, so they were spread across partitions, and Kafka only orders events within one partition.

Kafka isn't a queue. It's a set of **append-only logs** that many consumers read at their own pace, and its guarantees (ordering, delivery, durability) all hang on a few design choices: how you key messages, how many partitions you have, and what acknowledgements you wait for.

## A topic is a set of append-only logs

![Flowchart: a producer with key order_id hashes the key to choose a partition; events with the same key always go to partition 1, so they stay ordered; partitions 0 and 2 have their own offsets](/diagrams/de-kafka/log.svg)

- A **topic** is split into **partitions**. Each partition is an ordered, append-only log stored on disk and replicated across brokers.
- Each record has an **offset**, its position in the partition.
- The producer picks the partition by hashing the record's **key**. Same key, same partition, so all events for one order or account stay in order. Without a key, records are spread for balance, with no ordering between them.
- Records are kept for a **retention** period (days, or forever), not deleted when read. Any consumer can re-read history. **Log compaction** instead keeps only the latest record per key, which turns a topic into a changelog of current state.

Kafka 4.0 (2025) removed ZooKeeper entirely: clusters now manage metadata with the built-in **KRaft** consensus protocol.

## Consumer groups split the partitions

![Flowchart: the orders topic has 6 partitions; the billing group has 3 consumers with 2 partitions each; the analytics group has its own offsets and reads everything too. Within a group each partition has one consumer, so more consumers than partitions sit idle](/diagrams/de-kafka/groups.svg)

Consumers in a **consumer group** share a topic's partitions: each partition goes to exactly one consumer in the group. Different groups read independently, each tracking its own committed offsets. So billing and analytics both get every event, and billing can scale out to as many consumers as there are partitions.

Choose the partition count with that in mind: it caps the parallelism of each group. Adding partitions later changes which partition a key maps to, which breaks per-key ordering for a while. **Rebalances**, which move partitions when consumers join or leave, used to pause the whole group. The newer consumer protocol (KIP-848, standard in Kafka 4.0) makes them incremental. Kafka 4 also introduced **share groups**, queue-style consumption where several consumers can process one partition's records with per-record acknowledgement.

## Durability settings

- `acks=all` with `min.insync.replicas=2` on a topic with replication factor 3: a write is acknowledged only once at least two replicas have it, so losing one broker loses nothing.
- **Idempotent producers** (the default since Kafka 3.0) stop retries from writing duplicates into the log.
- Commit consumer offsets *after* processing, not before, or a crash loses messages. That makes delivery at-least-once, which the next lesson deals with.

## Alternatives

**Redpanda** is Kafka-compatible and written in C++ with no JVM. **WarpStream** and similar designs store data directly in object storage for cheaper, diskless clusters. Managed Kafka (Confluent Cloud, Amazon MSK, Aiven) removes the operations. For simpler needs, **NATS JetStream**, **Amazon Kinesis**, or a Postgres-backed queue may be enough.

## Questions interviewers ask

- **How does Kafka guarantee ordering?** Only within a partition. Use a key so related events land in the same partition.
- **What is a consumer group?** Consumers sharing a topic's partitions, each partition read by one member, with offsets tracked per group.
- **How many consumers can usefully read a topic in one group?** At most one per partition.
- **What do acks=all and min.insync.replicas do?** Require writes to reach several replicas before acknowledging, so a broker failure loses nothing.
- **What is log compaction?** Keeping only the latest record per key, so a topic holds current state.
- **Kafka versus a traditional queue?** Kafka keeps a replayable log read by many independent groups. A queue deletes each message once a consumer handles it.
