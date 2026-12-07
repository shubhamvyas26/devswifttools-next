---
title: Event-driven architecture
summary: >-
  Building systems where services react to events instead of calling each
  other: what an event is, producers, routers and consumers, event
  notification versus event-carried state, the common patterns, and the
  costs in ordering, duplicates and debugging.
status: published
updated: '2026-12-07'
level: intermediate
---
## Adding fraud checks without touching checkout

A payments company wanted a new fraud model to look at every payment. In their old design, that would have meant changing the payment service to call the fraud service, testing the change, and scheduling a release of the most sensitive service they had. Instead, the payment service already published a `payment.authorized` event for every payment. The fraud team subscribed a new consumer to that stream, ran it in shadow mode for two weeks, and switched it on. Nobody touched the payment service.

That's the main promise of **event-driven architecture**: producers announce what happened, and anyone can react, without the producer knowing or changing.

## What an event is

An event is a record of **something that happened**, named in the past tense: `order.placed`, `payment.failed`, `user.email_changed`. It's a fact, not a request. Compare:

| | Command | Event |
|---|---|---|
| Example | `ChargeCard`, `SendEmail` | `PaymentCaptured`, `EmailBounced` |
| Says | Please do this | This happened |
| Receivers | Exactly one handler | Zero, one or many subscribers |
| Can be refused | Yes | No; it already happened |

## The parts

![Flowchart: producers such as the order and payment services publish events to an event router or broker; the router delivers each event to every interested consumer, such as inventory, email, fraud and analytics; consumers don't know about each other or the producer, and new consumers can subscribe without changing anything else](/diagrams/system-design/eda-flow.svg)

- **Producers** publish events when their state changes.
- **The router** (a broker or log such as Kafka, SNS, EventBridge, NATS or Google Pub/Sub) stores and delivers them.
- **Consumers** subscribe and react: update their own data, send a message, start a workflow.

## How much to put in an event

- **Event notification:** a thin event, `{ "type": "order.placed", "orderId": "o_91" }`. Consumers call back to the order service for details. Small and always current, but every consumer adds load to the producer, and the producer must be up.
- **Event-carried state transfer:** the event carries what consumers need: items, amounts, customer id. Consumers keep their own copies and never call back. More decoupled, bigger events, and the event's schema becomes a contract to version carefully.

Most systems carry enough state for the common consumers and keep a stable id for anything else.

## Patterns built on events

- [**Publish-subscribe**](/learn/system-design/message-brokers) for fan-out.
- [**Sagas**](/learn/system-design/distributed-transactions) that coordinate multi-service workflows through events and compensations.
- [**Event sourcing**](/learn/system-design/event-sourcing-and-cqrs), which stores events as the source of truth.
- [**CQRS**](/learn/system-design/event-sourcing-and-cqrs), which builds read models from events.
- **Change data capture**, which turns database changes into events without changing the producer's code (Debezium reading the PostgreSQL write-ahead log, for example).

## What it costs

- **Eventual consistency.** The inventory count updates a moment after the order. The UI must not promise more than is true.
- **Duplicates and retries.** At-least-once delivery means consumers must be [idempotent](/learn/system-design/idempotency).
- **Ordering.** Events for one entity should go to one partition (key by `orderId`) so they arrive in order; across entities, don't assume order.
- **Publishing reliably.** Writing to the database and publishing the event must not half-happen; use the outbox pattern from [async processing](/learn/system-design/async-processing).
- **Hard to follow.** "What happens when an order is placed?" has no single place in the code. Keep an event catalogue, use a schema registry, and trace with correlation ids.
- **Schema changes.** Add fields freely; never remove or rename one that consumers use without a versioned migration.

## When it fits

Good: many consumers of the same facts, integrations between teams, audit trails, analytics pipelines, workflows that can finish a moment later. Poor: a user waiting on the screen for an answer that depends on several services, or simple CRUD with one consumer. A synchronous call is easier there.

## Questions interviewers ask

1. **Event or command?** An event says something happened and may have many listeners; a command asks one handler to do something.
2. **What does event-driven architecture buy you?** Producers and consumers are decoupled, so new consumers can be added without changing producers.
3. **How do you keep events for one order in order?** Use the order id as the partition key so they go to one partition.
4. **How do you avoid losing an event when the database write succeeds but the publish fails?** Write the event to an outbox table in the same transaction and publish it from there.
5. **When would you avoid an event-driven design?** When the user needs an immediate answer combining several services, or the flow is simple CRUD.
