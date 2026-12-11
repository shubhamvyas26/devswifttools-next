---
title: Change data capture and the outbox pattern
summary: >-
  Keeping caches, search indexes and warehouses in sync with a database by
  streaming its own log with Debezium, why dual writes fail, and how the
  outbox pattern publishes events reliably.
status: published
updated: '2026-12-11'
level: advanced
---

# Change data capture and the outbox pattern

A product service saves each change to Postgres, then indexes the product in Elasticsearch. When the search cluster is briefly unavailable, the database write succeeds and the index update fails. Over months, a few thousand products drift: deleted items still appear in search, and prices in search results are wrong.

This is the **dual-write problem**: writing to two systems without a shared transaction means sooner or later one succeeds and the other doesn't. Retries help but don't close the gap, because the process can crash in between. The fix is to write once, to the database, and derive everything else from the database's own change log.

## CDC streams the database's own log

![Flowchart: every commit in Postgres goes to the WAL; Debezium reads it through a logical replication slot; it publishes one change event per row change to a Kafka topic; search, cache and warehouse consumers stay in sync](/diagrams/de-cdc/cdc.svg)

Databases already record every committed change in order: Postgres's WAL, MySQL's binlog, MongoDB's oplog. **Change data capture** (CDC) reads that log and turns each insert, update and delete into an event. **Debezium** is the standard open-source tool, usually running on Kafka Connect, and managed services (AWS DMS, Fivetran, Estuary, and others) do the same.

Why it works well:

- **Nothing is missed**: only committed changes are in the log, in commit order.
- **No extra load** from polling queries, and deletes are captured too, which polling with `updated_at` misses.
- **Replay**: a new consumer can start from a snapshot and then follow the stream.

Things to watch:

- A Postgres **replication slot** keeps WAL until the consumer reads it. If the CDC connector stops, the WAL grows until the disk fills. Monitor slot lag and set `max_slot_wal_keep_size`.
- Schema changes flow into events. Use a schema registry and make changes backward compatible.
- Raw row events expose your internal table structure to every consumer, which is the main reason for the outbox pattern.

## The outbox pattern

![Flowchart: the order service runs one transaction that inserts the order and inserts an outbox row; the outbox table is read by a relay or CDC process, which publishes and then marks rows sent; the broker receives OrderPlaced](/diagrams/de-cdc/outbox.svg)

To publish a domain event like `OrderPlaced` reliably, write it to an `outbox` table **in the same transaction** as the business change. Either both commit or neither does. A separate relay then publishes outbox rows to the broker:

```sql
BEGIN;
INSERT INTO orders (id, customer_id, total) VALUES ($1, $2, $3);
INSERT INTO outbox (id, aggregate_id, type, payload)
VALUES (gen_random_uuid(), $1, 'OrderPlaced', $4);
COMMIT;
```

The relay can poll the table (`SELECT … FOR UPDATE SKIP LOCKED`, publish, mark sent) or use CDC on the outbox table, which Debezium supports directly with its outbox event router. Either way, a crash between publishing and marking means the event is published again, so consumers must be idempotent, using the outbox row's ID as the event ID.

The outbox gives you a deliberate public contract (`OrderPlaced` with a versioned payload) instead of leaking table rows, while keeping the reliability of CDC. Clean up sent rows regularly, or partition the table by time.

The reverse direction, **inbox**, applies the same idea on the consumer side: record received message IDs in the same transaction as their effects.

## Questions interviewers ask

- **What is the dual-write problem?** Writing to two systems without a shared transaction, so a failure leaves them inconsistent.
- **What is change data capture?** Reading a database's transaction log and streaming each committed change as an event.
- **Why is CDC better than polling `updated_at`?** It sees every change in commit order, including deletes, without extra query load.
- **What is the outbox pattern?** Writing events to a table in the same transaction as the data change, then publishing them from there.
- **What risk do replication slots carry?** WAL is retained until the slot is consumed, so a stopped connector can fill the disk.
- **Does the outbox give exactly-once publishing?** No. It's at-least-once, so consumers must be idempotent.
