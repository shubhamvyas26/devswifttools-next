---
title: Publish-subscribe
summary: >-
  How publish-subscribe messaging works, with a runnable topic that fans
  out events and filters them; how it differs from a message queue; its
  advantages; and features such as push delivery, fan-out, filtering and
  durability.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## A new subscriber, and the publisher doesn't change

An order service publishes one event per order. Three services react to it. Then a fraud team wants to check large orders. Watch what has to change:

```python
from collections import defaultdict

subscribers = defaultdict(list)  # topic -> list of (handler, filter)

def subscribe(topic, handler, accept=lambda msg: True):
    subscribers[topic].append((handler, accept))

def publish(topic, msg):
    for handler, accept in subscribers[topic]:
        if accept(msg):
            handler(msg)  # every matching subscriber gets its own copy

subscribe("orders", lambda m: print("inventory: reserve", m["items"]))
subscribe("orders", lambda m: print("email: confirm order", m["id"]))
subscribe("orders", lambda m: print("analytics: record", m["total"]))

# The fraud team subscribes, with a filter. The publisher isn't touched.
subscribe("orders", lambda m: print("fraud: check order", m["id"]),
          accept=lambda m: m["total"] > 10_000)

publish("orders", {"id": 41, "items": ["lamp"], "total": 1_200})
publish("orders", {"id": 42, "items": ["sofa"], "total": 48_000})
```

The first order reaches three subscribers; the second reaches four, because it matches the fraud team's filter. The order service never learned that the fraud team exists. That is the point of publish-subscribe: publishers announce what happened, and anyone who cares can listen, without the publisher knowing or changing.

## What publish-subscribe is

Like a [message queue](/learn/system-design/message-queues), publish-subscribe (pub/sub) is a way for services to communicate asynchronously. In pub/sub, a message published to a **topic** is delivered to **every** subscriber of that topic. Enterprise Integration Patterns describes a publish-subscribe channel as one that "delivers a copy of a particular event to each receiver" ([EIP](https://www.enterpriseintegrationpatterns.com/patterns/messaging/PublishSubscribeChannel.html)).

Subscribers usually do different jobs, and each can do something different with the message, in parallel. The publisher doesn't need to know who uses what it broadcasts, and subscribers don't need to know where messages come from. That's different from a queue, where the sender often knows what will happen to the message: one worker will do one job.

![Flowchart: the order service publishes "order placed" to an orders topic; the topic delivers a copy to an inventory queue, an email function, a fraud-check webhook that only accepts orders over 10,000, and analytics](/diagrams/prep/publish-subscribe/fanout.svg)

## How it works

- A topic is a channel for broadcasting event notifications. Components connect to it to publish messages or to receive them.
- To broadcast, a **publisher** sends a message to the topic.
- Every component subscribed to the topic, a **subscriber**, receives every message published to it, or every one that matches its filter.

Push-style services such as Amazon SNS pass messages on immediately, with little or no queuing, unlike a queue, which holds messages until they're collected. Not every pub/sub system works that way, though: Google Cloud Pub/Sub keeps messages until each subscription acknowledges them, and Kafka keeps them for a retention period ([message brokers](/learn/system-design/message-brokers)).

## Advantages

- **No polling:** messages are pushed to subscribers as they're published, so consumers don't have to keep asking for updates. That cuts delivery delay, which matters where delays can't be tolerated.
- **Dynamic targeting:** instead of keeping a list of services to send to, a publisher just posts to a topic, and anyone interested subscribes. Subscribers can be added, upgraded, multiplied or removed, and the system adapts, as the fraud team showed.
- **Independent scaling:** publishers and subscribers are decoupled and can be developed and scaled separately.
- **Simpler communication:** many point-to-point connections are replaced by one connection per service to the topic, which decides what goes where.

## Features

### Push delivery

Subscribers are notified as soon as a message is published. Many services also offer pull subscriptions, where subscribers fetch messages at their own pace; Google Cloud Pub/Sub supports both ([Google Cloud](https://cloud.google.com/pubsub/docs/subscription-overview)).

### Multiple delivery protocols

A topic can deliver to many kinds of endpoint: queues, serverless functions, HTTP endpoints (webhooks), email, phone notifications.

### Fan-out

One message published to a topic is copied to many endpoints, so they can all work on it in parallel. A common pattern is to fan out from a topic to one queue per subscribing service, so each service's workers share its work and a slow service only falls behind on its own queue. Amazon SNS feeding SQS queues works this way.

### Filtering

A subscriber can set a filter so it only receives the messages it's interested in, rather than everything published to the topic. In Amazon SNS, "a subscriber must assign a filter policy to the topic subscription" to receive only a subset ([AWS](https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html)). The fraud team's `accept` function in the opening is a filter.

### Durability

Managed pub/sub services usually store copies of each message on several servers, and deliver at least once, so subscribers must cope with duplicates.

### Security

Topics authenticate the applications that publish and subscribe, and messages can be encrypted in transit and at rest.

## Examples

- [Amazon SNS](https://aws.amazon.com/sns/)
- [Google Cloud Pub/Sub](https://cloud.google.com/pubsub)
- [Apache Kafka](https://kafka.apache.org/), where several consumer groups each read every message on a topic

## Questions interviewers ask

1. **Queue or pub/sub for "order placed"?** Pub/sub: several services each need every order event.
2. **How do you stop a slow subscriber holding up the others?** Give each subscriber its own queue fed from the topic.
3. **What does a filter policy do?** It lets a subscriber receive only messages matching certain attributes.
4. **What must subscribers handle?** Duplicates, since delivery is at least once, and messages arriving out of order.

## Sources

- Hohpe and Woolf, Enterprise Integration Patterns: [publish-subscribe channel](https://www.enterpriseintegrationpatterns.com/patterns/messaging/PublishSubscribeChannel.html)
- AWS, [Amazon SNS message filtering](https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html)
- Google Cloud, [Pub/Sub subscriptions](https://cloud.google.com/pubsub/docs/subscription-overview)
