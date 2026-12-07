---
title: Message brokers
summary: >-
  What a message broker does and why services talk through one, the two
  messaging models (point-to-point queues and publish-subscribe), how
  brokers differ from event streaming platforms like Kafka and from an
  enterprise service bus, and what messaging costs.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## Checkout fails because loyalty points are down

An order service tells three other services about every order. Here it does so by calling them directly, and one of them is down:

```python
import queue

def reserve_stock(order): print("stock reserved for", order)
def send_email(order): print("email sent for", order)
def add_points(order): raise ConnectionError("loyalty service unavailable")

def place_order_direct(order):
    for notify in (reserve_stock, send_email, add_points):
        notify(order)  # each call must succeed, now, for checkout to succeed
    return "confirmed"

try:
    place_order_direct("order-42")
except ConnectionError as e:
    print("checkout failed:", e)  # the customer can't buy because of loyalty points

# Through a broker: the order service hands over one message and is done
broker = queue.Queue()  # stands in for RabbitMQ, SQS or Kafka

def place_order_brokered(order):
    broker.put({"event": "order_placed", "order": order})
    return "confirmed"

print(place_order_brokered("order-43"))  # confirmed, whatever the other services are doing
print(broker.get())  # consumers pick it up when they're able
```

With direct calls, checkout is only as available as the least available service it calls, and every new team that wants to react to orders needs a change to the order service. With a broker in between, the order service hands the message over and carries on, and loyalty points get added when the loyalty service is back.

## What a message broker is

A message broker is software that lets applications, systems and services exchange messages with each other. Services talk to the broker rather than to each other, so they can do so even when they're written in different languages or run on different platforms. Many brokers also translate between messaging protocols: RabbitMQ, for example, speaks AMQP, MQTT and STOMP.

A broker can validate, store, route and deliver messages. It sits in the middle, so a sender can send without knowing where the receivers are, whether they're running right now, or how many there are. That decouples the services: each can be changed, scaled, restarted or replaced without the others noticing.

## Models

Brokers offer two basic ways to distribute messages:

![Two diagrams: in point-to-point, a producer puts jobs on a queue and three competing workers each take different jobs, so every job is processed once; in publish-subscribe, the order service publishes "order placed" to a topic and the inventory, email and analytics services each receive their own copy](/diagrams/prep/message-brokers/patterns.svg)

- **[Point-to-point](/learn/system-design/message-queues):** messages go into a queue, and each is delivered to **one** receiver. A point-to-point channel "ensures that only one receiver will receive a particular message" ([Enterprise Integration Patterns](https://www.enterpriseintegrationpatterns.com/patterns/messaging/PointToPointChannel.html)). Use it for jobs and commands.
- **[Publish-subscribe](/learn/system-design/publish-subscribe):** a producer publishes each message to a topic, and **every** subscriber to that topic gets a copy. Use it for events that several services react to, like the opening's "order placed".

The two combine: publish to a topic and give each subscribing service its own queue, so its workers can share the work and it can fall behind without affecting the others.

## Message brokers vs event streaming

Kafka, Pulsar, Redpanda and Kinesis look similar to brokers but work differently. Event streaming platforms are built for very high volumes and scale out easily. They organise messages into ordered streams called topics, and keep them for a set time whether or not anyone has read them. Kafka's documentation: "unlike traditional messaging systems, events are not deleted after consumption" ([Kafka](https://kafka.apache.org/intro)).

| | Traditional broker (RabbitMQ, SQS, ActiveMQ) | Event streaming platform (Kafka, Pulsar, Kinesis) |
|---|---|---|
| A message after it's handled | Deleted | Kept for a retention period, days or forever |
| How consumers track progress | Acknowledge each message | Their own position (offset) in the stream |
| Replay old messages | No | Yes: move the offset back |
| Ordering | Per queue, weakened by parallel consumers | Per partition |
| Routing and per-message features | Rich: routing keys, priorities, delays, redelivery, dead-letter queues | Simple: by topic and partition key |
| Throughput | High | Very high |

Two corrections to a common comparison. It's often said that streaming platforms only do pub/sub; but Kafka's consumer groups split a topic's partitions among a group's members, so they share the work like competing consumers on a queue. And it's said that streaming platforms have fewer fault-tolerance features, like message resending. They have different ones: no per-message redelivery or built-in dead-letter queue, but full replay of everything retained.

Pick a broker for task queues with retries, delays and per-message routing. Pick a streaming platform when many consumers read the same events, when you need replay (rebuilding a read model, filling a new service with history), or for very high volume. The [Kafka deep dive](/learn/distributed-systems/kafka-deep-dive) explains partitions and consumer groups.

## Message brokers vs enterprise service bus

An [enterprise service bus](/learn/system-design/enterprise-service-bus) (ESB) is a central integration platform that routes, transforms and orchestrates messages between applications. ESBs are complex, hard to integrate, expensive to maintain, hard to troubleshoot in production, hard to scale, and tedious to update.

Brokers are a lighter alternative: they provide the communication between services without putting business logic in the middle, at lower cost. They suit [microservice architectures](/learn/system-design/monoliths-and-microservices), which grew more common as ESBs fell out of favour.

## What messaging costs

- **Eventual consistency:** consumers act later, so other parts of the system see the change later.
- **Duplicates:** most brokers deliver at least once, so consumers must be [idempotent](/learn/system-design/idempotency).
- **Harder debugging:** a flow spread over messages needs correlation ids and tracing.
- **One more system to run**, and to keep available, since every service now depends on it.

## Examples

- [NATS](https://nats.io/)
- [Apache Kafka](https://kafka.apache.org/), an event streaming platform
- [RabbitMQ](https://www.rabbitmq.com/)
- [Apache ActiveMQ](https://activemq.apache.org/)

## Questions interviewers ask

1. **Why put a broker between services?** So the sender doesn't depend on receivers being up, fast or known in advance.
2. **Queue or topic?** A queue when each message should be handled once, by one worker; a topic when several services each need every message.
3. **RabbitMQ or Kafka?** RabbitMQ for task queues with per-message routing and retries; Kafka for high-volume event streams that several consumers read and may replay.
4. **What must a consumer handle with at-least-once delivery?** The same message arriving more than once.

## Sources

- Hohpe and Woolf, Enterprise Integration Patterns: [point-to-point channel](https://www.enterpriseintegrationpatterns.com/patterns/messaging/PointToPointChannel.html)
- Apache Kafka, [introduction](https://kafka.apache.org/intro)
