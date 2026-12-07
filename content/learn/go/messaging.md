---
title: Messaging and event-driven systems
summary: >-
  Queues, pub/sub and logs; Kafka partitions, ordering and consumer groups;
  delivery guarantees and why consumers must be idempotent; retries and
  dead-letter queues; and the transactional outbox that fixes the dual-write
  bug.
status: published
updated: '2026-12-06'
level: intermediate
---

# Messaging and event-driven systems

The order service saves an order, then publishes `OrderPlaced` to Kafka so billing can charge the card:

```go
if err := saveOrder(ctx, tx, o); err != nil {
	return err
}
tx.Commit()
producer.Publish(ctx, "orders", orderPlaced(o)) // the process crashes here, once a week
```

Once a week, during a deploy, a pod is killed between the commit and the publish. The order exists, the event was never sent, and the customer gets their goods for free. You can't commit to a database and publish to a broker atomically; they're two separate systems. This is the **dual-write problem**, and the fix, the transactional outbox, is one of several patterns that make event-driven systems reliable.

## Why messaging

In request/response, service A calls B and waits. In an event-driven system, A publishes "this happened" to a broker and moves on, and any interested service consumes it later. Services become independent in time (B can be down for a minute) and in deployment (A doesn't know who listens), and the broker absorbs bursts. The price is that everything becomes eventually consistent and asynchronous, which is harder to reason about and to debug.

| Model | Delivery |
|---|---|
| **Queue** | Each message goes to one consumer and is removed once acknowledged. For distributing work. |
| **Pub/sub** | Each message goes to every subscriber. For broadcasting events. |
| **Log** (Kafka) | Messages are kept for a retention period whether read or not; each consumer tracks its own position and can replay. |

## The brokers

| Broker | Shape | Go client |
|---|---|---|
| Kafka | Distributed, replicated, append-only log. Very high throughput, replay. | `franz-go`, `confluent-kafka-go`, `kafka-go` |
| RabbitMQ | Classic broker: exchanges route to queues by rules; per-message acks, priorities, TTLs, dead-lettering. | `amqp091-go` |
| Redis Streams | A log with consumer groups inside Redis. Simple if Redis is already there; weaker durability. | `go-redis` |
| NATS | Lightweight pub/sub; JetStream adds persistence. | `nats.go` |

## Kafka: partitions, ordering, consumer groups

A Kafka topic is split into **partitions**. The producer hashes each message's key to choose a partition, and order is guaranteed **only within a partition**. So use the entity ID as the key: all events about order 42 go to one partition and stay in order, while different orders spread out.

Consumers sharing a **group ID** split the partitions between them; each partition is read by exactly one member of the group. Add consumers to scale out, up to the number of partitions. When one dies, its partitions are rebalanced to the others. Each consumer records its position in each partition, the **offset**, by committing it.

## Delivery guarantees

| Guarantee | How you get it | Use for |
|---|---|---|
| At most once | Commit the offset before processing | Metrics, logs you can afford to lose |
| At least once | Commit after processing | Almost everything |
| Exactly once | Not possible end to end over an unreliable network | — |

What you *can* get is exactly-once *effect*: at-least-once delivery plus **idempotent consumers**, so processing a message twice changes nothing. Duplicates will happen: after a rebalance, a crash before committing, or a producer retry.

The reliable way to make a consumer idempotent is to record each message ID in the same database transaction as its effect, with a unique constraint (the "inbox" pattern):

```go
err = withTx(ctx, db, func(tx *sql.Tx) error {
	res, err := tx.ExecContext(ctx,
		`INSERT INTO processed (msg_id) VALUES ($1) ON CONFLICT DO NOTHING`, msg.ID)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return nil // seen before: skip
	}
	return chargeCard(ctx, tx, msg)
})
if err == nil {
	consumer.Commit(ctx, msg) // commit the offset only after the effect is durable
}
```

Naturally idempotent writes work too: an upsert, or "set status to PAID" rather than "add 10 to balance".

## The transactional outbox

Back to the dual write. Instead of publishing directly, write the event into an `outbox` table **in the same database transaction** as the order:

```go
tx, err := db.BeginTx(ctx, nil)
if err != nil {
	return err
}
defer tx.Rollback()

if err := insertOrder(ctx, tx, o); err != nil {
	return err
}
if _, err := tx.ExecContext(ctx,
	`INSERT INTO outbox (topic, key, payload) VALUES ($1, $2, $3)`,
	"orders", o.ID, payload); err != nil {
	return err
}
return tx.Commit() // both rows, or neither
```

![Flowchart: the service writes the order row and an outbox row in one database transaction; a separate relay reads unpublished outbox rows, by polling or change-data capture, publishes them to Kafka and marks them sent; consumers are idempotent, so an event published twice after a relay crash does no harm](/diagrams/go/messaging.svg)

A separate relay reads unpublished outbox rows, publishes them, and marks them sent, either by polling the table or with change-data capture such as Debezium. If the relay crashes after publishing but before marking, the event is published twice, which is fine, because consumers are idempotent. The event can never be lost.

## Retries and dead letters

Transient failures (a timeout calling a downstream service) deserve retries with backoff. But a message that fails every time, say a malformed payload, must not block everything behind it. The usual setup:

1. Retry in-process a few times with backoff.
2. Then move it to a delayed **retry topic**, so the main stream keeps flowing.
3. After that fails too, move it to a **dead-letter queue** for a human to inspect and replay.

Alert on the dead-letter queue's depth. A DLQ nobody watches is just a slower way of losing messages.

## Backpressure

When consumers fall behind, **lag** (the distance between the newest message and the committed offset) grows. Monitor it per partition. Fix it by scaling consumers (up to the partition count) or making processing faster. Inside a consumer, use bounded channels and worker pools from the [concurrency patterns lesson](/learn/go/concurrency-patterns), and pause fetching when they're full rather than buffering without limit.

## Sagas and event sourcing

A **saga** handles a business transaction that spans services as a sequence of local transactions, each publishing an event that triggers the next. If a step fails, compensating actions undo the earlier ones: refund the payment, release the stock. There's no distributed rollback, only explicit undo steps you design.

**Event sourcing** stores the sequence of events (`ItemAdded`, `OrderPaid`) as the source of truth and computes current state by replaying them. It gives a complete audit trail and the ability to rebuild views, at the cost of real complexity. Use it where the history itself matters, not by default.

## Questions interviewers ask

- **What is the dual-write problem?** Writing to a database and a broker can't be atomic, so a crash between them loses or invents events.
- **How does the transactional outbox solve it?** The event is written to an outbox table in the same transaction as the data; a relay publishes it afterwards.
- **Can you have exactly-once delivery?** Not end to end. You get exactly-once effect with at-least-once delivery and idempotent consumers.
- **How do you make a consumer idempotent?** Record processed message IDs with a unique constraint in the same transaction as the effect, or use naturally idempotent writes.
- **How does Kafka keep events in order?** Only within a partition; key messages by entity ID so related events share one.
- **How do consumer groups scale?** Partitions are divided among group members; you can have as many active consumers as partitions.
- **What is a dead-letter queue for?** Messages that keep failing, moved aside so they don't block the stream and can be inspected and replayed.
- **What is a saga?** A multi-service business transaction built from local transactions, with compensating actions instead of rollback.
