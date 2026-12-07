---
title: Message brokers, queues and pub/sub
summary: >-
  What a message broker does, the two messaging patterns (point-to-point
  queues and publish-subscribe topics), how brokers differ from event
  streaming logs like Kafka and from an enterprise service bus, and how
  to choose.
status: published
updated: '2026-12-07'
level: intermediate
---
## Four services, one event

When an order was placed, the order service called four others in turn: inventory, email, loyalty points and analytics. When the loyalty service was slow, checkout was slow. When it was down, checkout failed, even though points could easily have been added an hour later. Every new team that wanted to react to orders asked the order team to add another call. The order service had become everyone's integration point.

The fix was to stop calling and start announcing: publish one "order placed" message, and let each interested service subscribe.

## What a broker does

A **message broker** sits between services that send messages (**producers**) and services that receive them (**consumers**). It accepts a message, stores it durably, and delivers it, so producers don't need to know who the consumers are, where they run, or whether they're up right now. Services written in different languages can talk through a broker using standard protocols (AMQP, MQTT, STOMP, or the broker's own).

## Two patterns

![Two diagrams: in point-to-point, a producer puts jobs on a queue and three competing workers each take different jobs, so every job is processed once; in publish-subscribe, the order service publishes "order placed" to a topic and the inventory, email and analytics services each receive their own copy](/diagrams/system-design/queue-vs-pubsub.svg)

**Point-to-point (queue).** Each message goes to **one** consumer. Several workers compete for messages, which spreads work and lets you add workers to go faster. Use it for **commands and jobs**: "resize this image", "send this email". Covered in depth in [async processing](/learn/system-design/async-processing).

**Publish-subscribe (topic).** Each message goes to **every** subscriber. The publisher doesn't know or care how many there are. Use it for **events**: "order placed", "user signed up", where several independent services react.

Pub/sub topics usually support:

- **fan-out** to many kinds of endpoints: queues, HTTP webhooks, serverless functions, phone push;
- **filtering**, so a subscriber gets only messages matching attributes it cares about;
- **durable subscriptions**, so a subscriber that was down gets what it missed.

The two combine naturally: publish to a topic, and give each subscribing service **its own queue** fed from the topic, so its workers can compete for messages and it can fall behind without affecting the others. Amazon SNS feeding SQS queues, and RabbitMQ fanout exchanges bound to queues, work exactly this way.

## Brokers and event streaming logs

Kafka, Pulsar, Redpanda and Kinesis look similar but work differently:

| | Traditional broker (RabbitMQ, SQS, ActiveMQ) | Event streaming log (Kafka, Pulsar, Kinesis) |
|---|---|---|
| Message after it's handled | Deleted | Kept for a retention period (days, or forever) |
| Consumers track | Acknowledgement per message | Their own position (offset) in the log |
| Replay old messages | No | Yes: rewind the offset |
| Ordering | Per queue, weakened by parallel consumers | Per partition |
| Routing | Rich: exchanges, routing keys, priorities, delays | Simple: by topic and partition key |
| Throughput | High | Very high |

Pick a broker for task queues with retries, delays and per-message routing. Pick a log when many consumers read the same events, when you need replay (rebuilding a read model, backfilling a new service), or for very high volume. The [Kafka deep dive](/learn/distributed-systems/kafka-deep-dive) explains partitions and consumer groups.

## Enterprise service bus

An **ESB** was the 2000s answer to integrating many applications: a central bus that routed messages, transformed formats (XML to the other system's XML), translated protocols and orchestrated multi-step flows. It worked, but it centralised logic: every change went through the bus team, one bad deployment broke every integration, and the bus became a bottleneck. Microservices replaced it with "smart endpoints, dumb pipes": a simple broker or log for transport, and the logic in the services. You'll still meet ESBs (MuleSoft, IBM App Connect, Azure Service Bus used in that style) in large enterprises.

## Costs of messaging

- **Eventual consistency:** consumers act later, so other parts of the system see the change later.
- **Duplicates:** most brokers deliver at least once, so consumers must be [idempotent](/learn/system-design/idempotency).
- **Harder debugging:** a flow spread over messages needs correlation ids and tracing.
- **Another system to run**, with its own failure modes, unless you use a managed service.

## Questions interviewers ask

1. **Queue or topic?** A queue when each message should be processed once by one worker; a topic when several services each need every message.
2. **How is Kafka different from RabbitMQ?** Kafka keeps an ordered log that consumers read by offset and can replay; RabbitMQ deletes messages once they're acknowledged and offers richer routing.
3. **Why decouple services with a broker?** The producer doesn't wait for or depend on consumers, and new consumers can be added without changing it.
4. **Why did ESBs fall out of favour?** They centralised integration logic, which made the bus a bottleneck and a single point of failure for change.
5. **What must consumers handle with at-least-once delivery?** Duplicate messages, by making processing idempotent.
