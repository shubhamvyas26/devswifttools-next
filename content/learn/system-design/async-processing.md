---
title: Asynchronous processing with queues
summary: >-
  When to take work off the request path: queues and background workers,
  at-least-once delivery and idempotent consumers, retries with dead
  letter queues, the outbox pattern for publishing reliably, and
  back-pressure when consumers fall behind.
status: published
updated: '2026-12-07'
level: intermediate
---
## The slow sign-up

Signing up for a learning app took 4 seconds. The handler created the account, then sent a welcome email, resized the profile photo, added the user to the CRM and posted to analytics, all before answering. When the email provider had an outage, sign-ups failed altogether, even though the account had been created fine.

Only one of those steps, creating the account, had to finish before the user saw "Welcome". The rest could happen a few seconds later. Moving them to a **queue** made sign-up take 80 ms and kept it working when the email provider was down.

## The idea

A **producer** puts a message ("user 42 signed up") on a **queue** and returns immediately. **Workers** (consumers) take messages off the queue and do the work in the background. The queue holds messages until they're processed, so a slow or failed consumer delays work instead of failing the request.

![Flowchart: the sign-up API writes the user and answers in 80 ms, then publishes user.created to a queue; welcome email, analytics and CRM workers consume it independently, and a message that fails five times goes to a dead-letter queue](/diagrams/system-design/async-signup.svg)

```text
client ──▶ API ──write──▶ database
            │
            └──publish──▶ queue ──▶ email worker
                                ──▶ photo worker
                                ──▶ analytics worker
```

What it buys:

- **Faster responses:** the request does only what must be done now.
- **Isolation:** a failing email provider doesn't break sign-up.
- **Smoothing spikes:** a burst of 10,000 uploads queues up; workers process them at their own pace.
- **Scaling independently:** add photo workers without touching the API.

What it costs: the work is no longer finished when the user gets a response, messages can be delivered more than once, and there's one more system to run and monitor.

## Queue or log?

| | Message queue (RabbitMQ, SQS) | Log (Kafka, Kinesis, Pulsar) |
|---|---|---|
| Model | each message goes to one consumer, then is deleted | messages kept in order for days; each consumer group keeps its own position |
| Good for | task distribution: send this email, resize this photo | event streams many systems read: orders, clicks, changes |
| Replay | no | yes, from any position |
| Ordering | usually none, or per group | per partition |

The [message queues](/learn/distributed-systems/message-queues) and [Kafka](/learn/distributed-systems/kafka-deep-dive) lessons go deeper.

## Delivery guarantees

- **At most once:** a message may be lost, never duplicated. Rarely what you want.
- **At least once:** a message is never lost, but may be delivered twice: a worker finishes the job and crashes before acknowledging it, so the queue gives it to another worker. **This is the default almost everywhere.**
- **Exactly once:** possible only within certain systems (such as Kafka with transactions); end to end, you get the same effect with at-least-once delivery plus idempotent consumers.

### Idempotent consumers

Because duplicates happen, every consumer must be safe to run twice on the same message:

- Give each message a unique id; record processed ids (with a unique constraint) in the same transaction as the work, and skip ids already seen.
- Or make the operation naturally idempotent: "set status to shipped" rather than "add 1 to shipped count".
- For calls to outside services, pass the message id as an [idempotency key](/learn/system-design/api-design).

## Retries and dead letters

A message that fails is retried with **exponential backoff and jitter** (1 s, 2 s, 4 s… plus randomness so retries don't all arrive together). After a limit, say 5 attempts, it moves to a **dead letter queue** (DLQ) so one bad message (a "poison message") doesn't block everything behind it. Alert on the DLQ, fix the cause, and replay. [Retry strategies](/learn/distributed-systems/retry-strategies) covers the details.

## Publishing reliably: the outbox pattern

The sign-up handler must both **write the account** and **publish "user signed up"**. If it writes the database and then crashes before publishing, the email is never sent. If it publishes first and the database write fails, an email goes to a user who doesn't exist. Two systems can't be updated atomically.

The **transactional outbox** fixes it:

1. In the **same database transaction**, insert the user and insert a row into an `outbox` table describing the event.
2. A separate relay process reads new outbox rows, publishes them to the queue, and marks them sent.

The event is published if and only if the account exists. The relay may publish a row twice after a crash, which idempotent consumers already handle. Change-data-capture tools (such as Debezium) can do the relay's job by reading the database log.

## Ordering

Most queues don't promise order. When order matters per entity (all events for order 42 in sequence), route messages by a key (`order_id`) to the same partition and process each partition with one consumer at a time. Global ordering across everything doesn't scale; per-key ordering usually suffices.

## When consumers fall behind

Watch **queue depth** and **message age**. If producers outpace consumers:

- Add workers (autoscale on queue depth).
- Apply **back-pressure:** slow down or reject producers (`429`) instead of letting the queue grow without limit.
- Shed low-value work first (analytics before payments).
- Make sure the downstream database can take the extra workers' load; scaling consumers just moves the bottleneck if it can't.

## Synchronous or asynchronous?

Keep a step synchronous when the user needs its result **now** (was the payment approved? is the seat mine?). Make it asynchronous when it can finish a little later without the user noticing (emails, thumbnails, search indexing, analytics), or when it's slow, unreliable or bursty.

## Questions interviewers ask

- **Why put a queue between services?** To return quickly, isolate failures, absorb spikes and scale consumers independently.
- **What does at-least-once delivery mean for consumers?** They will sometimes see the same message twice, so they must be idempotent.
- **How do you publish an event and update the database atomically?** The transactional outbox: write the event to an outbox table in the same transaction, and relay it to the queue.
- **What is a dead letter queue?** Where messages go after repeated failures, so they don't block the queue and can be inspected and replayed.
- **How do you keep events for one order in order?** Partition by order id and process each partition sequentially.
- **What if consumers can't keep up?** Scale them, apply back-pressure to producers, and monitor queue depth and age.
