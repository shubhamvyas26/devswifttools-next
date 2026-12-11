---
title: Delivery guarantees and idempotency
summary: >-
  At-most-once, at-least-once and "exactly-once" in practice, why every
  real system delivers duplicates, and how idempotent consumers, keys and
  transactional processing make them harmless.
status: published
updated: '2026-12-11'
level: intermediate
---

# Delivery guarantees and idempotency

A billing consumer reads `ChargeCustomer` events from a topic, charges the card, and commits its offset. During a deploy, the old pod is killed right after charging but before committing. The new pod starts from the last committed offset and charges the same customer again. Support finds 300 double charges after each deploy.

No broker can guarantee that a side effect in another system, like a card charge, happens exactly once. What you can build is **effectively once**: messages may arrive more than once, and processing them again changes nothing. That's the job of an **idempotent consumer**.

## The three guarantees

- **At-most-once**: commit the offset (or ack) before processing. A crash loses the message. Acceptable for metrics and logs.
- **At-least-once**: process, then commit. A crash after processing means the message is delivered again. The usual default.
- **Exactly-once**: each message affects the result once. True only within a closed system, such as Kafka transactions from topic to topic, or Flink with transactional sinks. Once a message causes an external effect, you're back to at-least-once plus idempotency.

## At-least-once means duplicates

![Sequence diagram: the broker delivers event 812, charge 20, to the consumer; the consumer charges the card and saves to the database; it crashes before committing the offset; after restart the broker delivers event 812 again](/diagrams/de-deliver/dup.svg)

Duplicates also come from producer retries after a timeout, rebalances that move a partition mid-batch, and upstream systems that send the same webhook twice. Assume every message can arrive twice, out of order, or after a long delay.

## Idempotent consumers make duplicates harmless

![Flowchart: when event 812 arrives, the consumer inserts its event_id into a processed table in the same transaction as the effect; a new id applies the effect and commits; a duplicate id causes a unique violation, so the consumer skips and acknowledges](/diagrams/de-deliver/idem.svg)

Ways to make processing idempotent, from simplest:

- **Naturally idempotent writes**: `SET status = 'shipped'` or an upsert keyed by the entity is safe to repeat. `balance = balance + 20` isn't.
- **Deduplicate by event ID**: record each processed ID in the same database transaction as the effect, with a unique constraint. A replay hits the constraint and is skipped:

```sql
BEGIN;
INSERT INTO processed_events (event_id) VALUES ($1);  -- fails on duplicate
UPDATE accounts SET balance = balance - $2 WHERE id = $3;
COMMIT;
```

- **Idempotency keys on external APIs**: payment providers such as Stripe accept an `Idempotency-Key` header and return the original result for a repeat. Use the event ID as the key, so a retried charge never charges twice.
- **Version checks**: apply an update only if its version is newer than the stored one, which also handles out-of-order delivery.

Every message needs a stable, unique ID set by the producer, not generated at consume time.

## Exactly-once inside Kafka and Flink

Kafka **transactions** let a consume-transform-produce application write its output records and its consumer offsets atomically, so a Kafka Streams app reading one topic and writing another is exactly-once (`processing.guarantee=exactly_once_v2`). Downstream consumers must read with `isolation.level=read_committed`. **Flink** gets the same end to end with checkpoints and two-phase-commit sinks. Both stop at the boundary of systems that take part in the protocol.

## Ordering and poison messages

- Keep per-entity ordering by keying messages by entity ID. If ordering can still break, use versions or sequence numbers to ignore stale updates.
- A message that always fails (a **poison message**) blocks its partition forever under at-least-once. After a few retries with backoff, send it to a **dead-letter topic** with the error, alert, and move on.

## Questions interviewers ask

- **At-most-once versus at-least-once?** Commit before processing and risk loss, or after and risk duplicates.
- **Is exactly-once delivery possible?** Within a transactional system such as Kafka or Flink, yes. With external side effects, you need at-least-once plus idempotency.
- **What is an idempotent consumer?** One where processing the same message twice has the same effect as once.
- **How do you deduplicate messages?** Store processed IDs under a unique constraint in the same transaction as the effect.
- **What is an idempotency key?** A client-chosen ID that lets an API return the first result for repeated requests.
- **What is a dead-letter queue?** A place to park messages that keep failing, so they don't block the rest.
