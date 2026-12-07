---
title: Message queues and background jobs
summary: >-
  Moving work out of the request path with queues: background jobs with
  BullMQ, delivery guarantees and why at-least-once means duplicates,
  idempotent consumers, retries with backoff and dead-letter queues,
  ordering, and when to reach for RabbitMQ, Kafka, SQS or NATS.
status: published
updated: '2026-12-06'
level: advanced
---

# Message queues and background jobs

An order service charges customers from a queue. The consumer takes a message, calls the payment provider, and acknowledges the message. One day a consumer process is killed (a deploy, an out-of-memory restart) right **after** the charge succeeds and **before** the acknowledgement. The queue never heard the message was handled, so after a timeout it delivers it again, to another consumer, which charges the customer a second time.

This isn't a bug in the queue. Almost every practical queue guarantees **at-least-once** delivery: a message is never lost, but it can arrive more than once. A small simulation of the crash-then-redeliver sequence produced two charges with a naive consumer, and one with a consumer that records which messages it has already handled.

**Consumers must be idempotent.** Two common ways:

- Record each processed message ID **in the same database transaction** as the work, and skip IDs you've seen.
- Make the side effect itself idempotent: pass the message ID as an **idempotency key** to the payment provider, so a repeat returns the first result instead of charging again ([REST APIs](/learn/nodejs/building-rest-apis)).

## Why queues

- **Faster responses**: accept the request, enqueue the slow part (emails, PDFs, image processing, webhooks), reply immediately.
- **Smoothing load**: a burst of 10,000 jobs waits in the queue instead of overwhelming a database.
- **Resilience**: if the email provider is down, jobs wait and retry; signups still work.
- **Decoupling**: producers don't need to know who consumes an event ([microservices](/learn/nodejs/microservices-architecture)).

## Background jobs with BullMQ

BullMQ is the standard job queue for Node, built on Redis:

```js
import { Queue, Worker } from "bullmq";
const connection = { url: process.env.REDIS_URL };

export const emails = new Queue("emails", { connection });

// producer, in a request handler
await emails.add("welcome", { userId }, {
  jobId: `welcome:${userId}`,              // deduplicates repeats
  attempts: 5,
  backoff: { type: "exponential", delay: 1000 },
  removeOnComplete: 1000,
});

// consumer, in a separate worker process
new Worker("emails", async job => {
  await sendWelcomeEmail(job.data.userId);
}, { connection, concurrency: 10 });
```

It also handles delayed jobs, repeatable (cron) jobs, rate limiting, priorities, and parent-child job flows. Run workers as separate processes from the web server, so heavy jobs can't slow down requests and each can scale on its own. Redis for queues must use `maxmemory-policy noeviction`, or jobs can silently disappear ([Redis](/learn/nodejs/redis-caching)).

## Failures, retries and dead letters

![Flowchart: a worker takes a job; if it fails, the job is retried with exponential backoff; after the last attempt it moves to the dead-letter queue for a person to inspect](/diagrams/nodejs/message-queues.svg)

- **Retry with exponential backoff and jitter** for transient failures (timeouts, 503s), with a limit.
- **Don't retry permanent failures** (invalid data, a deleted user): fail immediately.
- After the last attempt, move the job to a **dead-letter queue** (BullMQ keeps failed jobs in a failed set) and alert. Someone fixes the cause and replays them.
- A **poison message** that crashes every consumer must not block the whole queue; limits and dead letters handle it.
- Set job **timeouts**, so a hung job is retried instead of holding a worker forever.

## Delivery guarantees

| Guarantee | Means | Reality |
|---|---|---|
| At-most-once | Delivered zero or one times | Acknowledge before processing; crashes lose messages |
| **At-least-once** | Delivered one or more times | The usual choice: acknowledge after processing, deduplicate in the consumer |
| Exactly-once | Delivered and processed once | Only within specific systems (Kafka transactions); end to end, build it from at-least-once plus idempotency |

## Ordering

Most queues with several consumers don't preserve order: message 2 can finish before message 1. When order matters for one entity (all events for order 7), route them by key to one partition or group (Kafka partitions by key, SQS FIFO message groups) and process each key sequentially. Even then, design consumers to tolerate occasional reordering, for example by ignoring events older than the version already stored.

## Choosing a broker

| Broker | Model | Fits |
|---|---|---|
| **BullMQ** (Redis) | Job queue | Background jobs within a Node system |
| **RabbitMQ** | Message broker with exchanges and routing | Task distribution, flexible routing, request-reply |
| **Kafka** (or Redpanda) | Partitioned, replayable event log | High-volume event streams, multiple consumers reading the same events, event sourcing |
| **AWS SQS / SNS**, Google Pub/Sub | Managed queues and topics | Cloud-native systems without running a broker |
| **NATS** (JetStream) | Lightweight messaging, optional persistence | Low-latency service messaging, edge and IoT |

A **queue** delivers each message to one consumer (work distribution). A **topic** or log delivers each message to every subscribing group (events). Kafka keeps messages for a retention period, so new consumers can replay history; queues delete messages once they're processed.

## Questions interviewers ask

- **What does at-least-once delivery imply for consumers?** Messages can be duplicated, so consumers must be idempotent.
- **How do you make a consumer idempotent?** Record processed message IDs in the same transaction as the work, or use idempotency keys for side effects.
- **What is a dead-letter queue?** Where messages go after exhausting retries, for inspection and replay.
- **Queue versus topic?** A queue gives each message to one consumer; a topic delivers it to every subscriber group.
- **When choose Kafka over RabbitMQ?** For high-volume, replayable event streams read by many consumers.
- **How do you keep per-entity ordering?** Partition or group messages by entity key and process each key sequentially.
- **Why run job workers separately from the web server?** Heavy jobs can't slow down requests, and each scales independently.
