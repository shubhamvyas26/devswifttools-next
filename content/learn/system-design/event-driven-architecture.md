---
title: Event-driven architecture
summary: >-
  What event-driven architecture is, what an event is, the three
  components (producers, routers, consumers), how much data an event
  should carry, the patterns built on events, and the advantages,
  challenges and use cases.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## One word, four different designs

"Event-driven" gets used for very different things. In 2017 Martin Fowler and his colleagues at Thoughtworks noticed that when people said a system was event-driven, they could mean any of four patterns, and wrote them down ([Fowler, *What do you mean by "Event-Driven"?*](https://martinfowler.com/articles/201701-event-driven.html)). The first and simplest: "Event Notification: This happens when a system sends event messages to notify other systems of a change in its domain. A key element of event notification is that the source system doesn't really care much about the response."

That last sentence is the heart of event-driven architecture. A service announces what happened and moves on. It doesn't wait, doesn't know who's listening, and doesn't depend on them.

## What event-driven architecture is

Event-driven architecture (EDA) uses events as the way parts of a system communicate, usually through a [message broker](/learn/system-design/message-brokers) that carries events from the services that publish them to the services that consume them, asynchronously. The publisher doesn't know who consumes an event, and consumers don't know about each other. EDA is a way of building loosely coupled services, so that each can change, scale and fail without the others noticing.

## What is an event?

An event is a record of a change of state: something that happened, such as "order placed", "payment failed" or "user signed up". It doesn't say what should happen next, or how the rest of the system should change; it only announces the change. Events usually come from something a user did, or from another event.

Naming matters: events are facts in the past tense (`OrderPlaced`), unlike commands, which are requests (`PlaceOrder`) that a receiver may refuse.

## Components

- **Event producers** publish events to the router.
- **Event routers** filter events and pass each one to the consumers that want it.
- **Event consumers** react to events, updating their own data or starting their own work.

![Flowchart: producers such as the order and payment services publish events to an event router or broker; the router delivers each event to every interested consumer, such as inventory, email, fraud and analytics; consumers don't know about each other or the producer, and new consumers can subscribe without changing anything else](/diagrams/prep/event-driven-architecture/flow.svg)

## How much to put in an event

Fowler's article names the trade-off:

- **Event notification:** a thin event, such as `{"type": "order.placed", "orderId": "o_91"}`. Consumers call the order service back for details. Small and always current, but every consumer adds load to the producer, and the producer must be up.
- **Event-carried state transfer:** the event carries what consumers need, such as items, amounts and customer id, and consumers keep their own copies without calling back. More decoupled, but events are bigger, and their schema becomes a contract to version carefully.

Most systems carry enough data for the common consumers, plus a stable id for anything else.

## Patterns

There are several ways to build on events, depending on the need:

- [**Sagas**](/learn/system-design/distributed-transactions), which coordinate a workflow across services through events and compensating actions.
- [**Publish-subscribe**](/learn/system-design/publish-subscribe), which fans one event out to many consumers.
- [**Event sourcing**](/learn/system-design/event-sourcing), which stores events as the source of truth for data.
- [**CQRS**](/learn/system-design/cqrs), which builds separate read models, often from events.
- **Change data capture**, which turns database changes into events without changing the producer's code, for example Debezium reading PostgreSQL's write-ahead log.

## Advantages

- Producers and consumers are decoupled.
- Scales well, and spreads naturally across machines.
- New consumers can be added without changing anything else.
- Teams can move faster, since they rarely need to coordinate changes.

## Challenges

- **Guaranteed delivery:** writing to your database and publishing the event must not half-happen. The outbox pattern, in [async processing](/learn/system-design/async-processing), solves it.
- **Error handling is hard:** a failed consumer has to retry, and eventually set events aside, without losing them or blocking others.
- **Complexity:** "what happens when an order is placed?" has no single place in the code. Keep a catalogue of events, use a schema registry, and trace with correlation ids.
- **Exactly-once, in-order processing:** most brokers deliver at least once, so consumers must be [idempotent](/learn/system-design/idempotency). Events about one entity should go to one partition (keyed by `orderId`) so they arrive in order; across entities, don't assume any order.
- **Eventual consistency:** consumers act a moment later, so the interface mustn't promise more than is true yet.

## Use cases

- Collecting metadata and metrics.
- Server and security logs.
- Integrating systems built on different technologies.
- Fan-out and parallel processing.

It fits poorly where a user is waiting on screen for an answer that depends on several services, or for simple create-read-update-delete with one consumer: a synchronous call is easier there.

## Examples

- [NATS](https://nats.io/)
- [Apache Kafka](https://kafka.apache.org/)
- [Amazon EventBridge](https://aws.amazon.com/eventbridge/)
- [Amazon SNS](https://aws.amazon.com/sns/)
- [Google Cloud Pub/Sub](https://cloud.google.com/pubsub)

## Questions interviewers ask

1. **What's the difference between an event and a command?** An event reports something that happened; a command asks for something to happen and can be refused.
2. **Thin events or fat events?** Thin events keep consumers current but couple them to the producer; fat events decouple them but make the schema a contract.
3. **How do you publish an event reliably along with a database write?** The outbox pattern: write the event to a table in the same transaction, and relay it to the broker afterwards.
4. **How do you keep events about one order in order?** Partition by order id.

## Sources

- Martin Fowler, [What do you mean by "Event-Driven"?](https://martinfowler.com/articles/201701-event-driven.html), 2017
