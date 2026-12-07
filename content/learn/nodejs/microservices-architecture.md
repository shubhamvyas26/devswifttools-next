---
title: Microservices
summary: >-
  When splitting a Node system into services helps and when it hurts:
  the distributed monolith and multiplied downtime, the modular
  monolith first, drawing boundaries, owning data per service,
  synchronous versus asynchronous communication, timeouts, retries and
  circuit breakers, sagas, gateways, and observability.
status: published
updated: '2026-12-06'
level: advanced
---

# Microservices

A team splits its monolith into services: users, catalogue, pricing, stock and orders. Placing an order now makes synchronous HTTP calls through all five. Each service is up 99.9% of the time, which sounds excellent, but the order flow needs **all five** to be up at once:

```text
0.999 × 0.999 × 0.999 × 0.999 × 0.999 ≈ 0.995
```

The monolith was down about 43 minutes a month; the order flow is now down about **3.6 hours** a month. Every call adds latency, a deploy of one service can break the others, and the services still have to be released together. That's a **distributed monolith**: the costs of distribution without the independence it was supposed to bring.

Microservices are a way to let teams build, deploy and scale parts of a system **independently**. When that independence isn't real, or isn't needed, they're mostly cost.

## Start with a modular monolith

For most teams, the better first step is a **modular monolith**: one deployable application, organised into modules with clear boundaries (`orders`, `billing`, `catalogue`), each with its own folder, public interface and tables, and no reaching into another module's internals.

You get most of the design benefit, with in-process calls, one deploy and real transactions. Later, a module with a genuine reason to stand alone (a different scaling profile, a separate team, a different release cadence) can be extracted along a boundary that already exists.

## Good reasons to split

- Teams are blocked on each other's releases.
- One part needs to scale very differently (image processing versus the admin panel).
- One part needs different technology, isolation or compliance (payments).
- Failures in one part must not take down the rest.

"Microservices are modern" isn't one of them.

## Drawing boundaries

Split by **business capability** (orders, billing, shipping), not by technical layer (a "database service", an "email service" everyone calls synchronously). A good boundary means most changes touch one service. If every feature needs coordinated changes in three services, the boundaries are wrong.

**Each service owns its data.** Other services never read its tables; they ask its API or listen to its events. A shared database is the strongest coupling there is: any schema change can break anyone.

## Communication

![Diagram: the order service calls the payment service synchronously and waits for the answer it needs; it publishes an OrderPlaced event to a broker, which the email and analytics services consume on their own time](/diagrams/nodejs/microservices-architecture.svg)

| Style | Use when | Watch for |
|---|---|---|
| **Synchronous** (HTTP/JSON, gRPC) | The caller needs an answer now: "is this coupon valid?" | Availability and latency multiply along the chain |
| **Asynchronous** (events, queues) | Something happened and others may react: "order placed" | Eventual consistency; duplicate and out-of-order messages ([queues](/learn/nodejs/message-queues)) |

Prefer events for anything that doesn't need an immediate answer: the order service publishes `OrderPlaced`, and email, stock and analytics react in their own time. If the email service is down, orders still work.

## Making synchronous calls survivable

- **Timeouts** on every call, shorter than the caller's own deadline ([HTTP](/learn/nodejs/http-https-fundamentals)).
- **Retries** only for idempotent operations, with exponential backoff, jitter and a cap.
- **Circuit breakers** (for example `opossum`): after repeated failures, stop calling for a while and fail fast or use a fallback, so a struggling service can recover instead of being hammered.
- **Bulkheads**: separate connection pools per dependency, so one slow dependency can't use up every connection.
- **Fallbacks**: cached data, a default, or a degraded feature instead of an error.

## Transactions across services

There's no database transaction across two services. A **saga** breaks the work into local transactions, each followed by an event or command, with **compensating actions** to undo earlier steps if a later one fails: reserve stock, charge the card, and if charging fails, release the stock.

To publish an event reliably together with a database change, use the **outbox pattern**: write the event into an `outbox` table in the same transaction as the change, and have a separate process publish rows from it. That avoids "saved the order but crashed before publishing the event".

## The surrounding machinery

- **API gateway or backend-for-frontend**: one entry point for clients, handling authentication, rate limits and routing.
- **Service discovery and configuration**: provided by Kubernetes or your platform.
- **Observability**: distributed tracing is essential; without it, debugging a slow request across six services is guesswork ([tracing](/learn/nodejs/logging-monitoring)).
- **Contract tests** so services can change independently ([integration testing](/learn/nodejs/integration-testing)).
- **Automation**: every service needs CI/CD, monitoring and on-call ownership ([deployment](/learn/nodejs/deployment-cicd)).

The [system design](/learn/system-design) and [distributed systems](/learn/distributed-systems) subjects go deeper.

## Questions interviewers ask

- **What is a distributed monolith?** Services that must be called synchronously and deployed together, with the costs of distribution and none of the independence.
- **Why does a chain of synchronous calls hurt availability?** Availabilities multiply: five services at 99.9% give about 99.5%.
- **Microservices or monolith first?** Usually a modular monolith, extracting services when there's a concrete reason.
- **Why should each service own its data?** A shared database couples services through its schema.
- **What is a circuit breaker?** It stops calls to a failing dependency for a while, failing fast so the dependency can recover.
- **What is a saga?** A sequence of local transactions with compensating actions, replacing a distributed transaction.
- **What does the outbox pattern solve?** Saving a change and publishing its event atomically.
