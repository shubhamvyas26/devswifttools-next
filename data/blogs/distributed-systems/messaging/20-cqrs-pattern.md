---
title: "CQRS Pattern Explained"
description: "Separating the model that changes data from the models that read it: what CQRS is, how projections keep read stores up to date, handling read-after-write, rebuilding views, and when the extra moving parts pay off."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["cqrs", "architecture", "scalability", "read-write-separation"]
date: "2024-02-20"
author: "DevSwiftTools"
readtime: "15 min"
---

# CQRS Pattern Explained

## One model, two jobs

The `orders` table takes 2,000 inserts a second at peak. The same table also feeds the customer's order history (a join across orders, items, products and shipments), the support search screen, and the finance dashboard's aggregate queries. The reporting queries hold locks and fill the buffer cache, inserts slow down, and every index added for a new screen makes writes slower still. Each team wants the table shaped differently.

Writing and reading want different things:

| | Writes | Reads |
|---|---|---|
| Shape | Normalised, so each fact lives in one place | Denormalised, ready to display |
| Priority | Correctness: transactions, invariants, validation | Speed and flexibility |
| Volume | Usually lower | Often 10 to 100 times higher |
| Scaling | Hard; one primary | Easy; copies, caches, search engines |

**Command Query Responsibility Segregation (CQRS)** stops forcing one model to do both. **Commands** (`PlaceOrder`, `CancelOrder`) go to a write model that enforces the rules. **Queries** go to one or more read models built for exactly the screens that use them. Greg Young named the pattern around 2010, building on Bertrand Meyer's older rule that a method should either change state or return data, not both.

## How it fits together

![Flowchart: the app sends commands to handlers that update a normalised, transactional write model; changes flow as events through an outbox or event store to projections that maintain a denormalised order-list table, a search index and an analytics store; queries are served from those read stores](/diagrams/cqrs/cqrs-flow.svg)

- **Command side.** Validates, applies business rules, saves the change in one transaction, and records an event (via the [outbox](/blogs/distributed-systems/data/10-distributed-transactions), or as the stored event itself with [event sourcing](/blogs/distributed-systems/messaging/19-event-sourcing)). It returns success or failure, and at most an ID, not a view.
- **Projections.** Consume events and update read stores. Each read store serves one purpose.
- **Query side.** Simple lookups against read stores, with no business logic and no joins across services.

A read model is just a table shaped like the screen:

```sql
CREATE TABLE customer_order_list (
    customer_id   BIGINT,
    order_id      BIGINT,
    placed_at     TIMESTAMPTZ,
    status        TEXT,
    item_count    INT,
    total_paise   BIGINT,
    first_item    TEXT,          -- copied in, so the list needs no join
    last_event    BIGINT,        -- position of the last event applied, for idempotency
    PRIMARY KEY (customer_id, placed_at, order_id)
);
```

The projection updates it with an upsert per event, skipping events at or below `last_event`.

CQRS doesn't require separate databases, event sourcing or a message bus. The lightest version is a separate set of query classes, plus database views or replicas, in the same application. Go further only as far as the problem needs.

## Read-after-write

Once read models update asynchronously, a user can place an order, open "My orders" and not see it. Ways to handle that:

- **Return what the user needs from the command.** The confirmation page shows the order from the command's result, not from the read model.
- **Wait for the version.** The command returns the event position it wrote. The query waits briefly, say up to a second, until the projection reaches that position.
- **Optimistic UI.** The client adds the new order to the list locally and reconciles when the read model catches up.
- **Read your own writes from the write model** for that one entity, for a short time after a change.

Measure **projection lag** (now minus the timestamp of the last applied event) and alert on it. Lag is the user-visible cost of this pattern.

## Keeping projections healthy

- **Idempotent and ordered per entity.** Store the last applied position per read row or per projection, and ignore events you've already applied.
- **Rebuildable.** To add a field or fix a bug, build a new version of the read store from the full event history (or a backfill from the write model) alongside the old one, then switch queries over. Never patch read stores by hand.
- **Isolated.** A failing projection shouldn't block the others. Give each one its own consumer and dead-letter handling.
- **Denormalise carefully.** Copying a customer's name into every order row is fast to read, but every name change must now update those rows. Copy what's stable or what's historically correct ("name at the time of order").

## When it pays off

Use CQRS when:

- reads and writes differ greatly in volume or shape, such as dashboards, search, feeds and reporting;
- several very different views of the same data exist, each wanting its own store (relational, search, cache, analytics);
- the write side has rich business rules that are hard to express in a model also built for display;
- you already use events, especially event sourcing.

Avoid it for simple CRUD screens where the form and the table are the same shape, for small teams without the operational capacity to monitor projections, and where users can't tolerate any delay and you can't hide it. Often a read replica, a materialised view or a cache solves the read problem with far fewer parts.

## Key takeaways

- CQRS separates the model that changes data from the models that read it.
- Commands enforce rules in one transaction. Projections build read stores shaped for each screen.
- Read models are eventually consistent: hide the lag with command results, version waits or optimistic UI, and monitor it.
- Make projections idempotent, isolated and rebuildable.
- Start light (separate query code, views, replicas) and add separate stores and events only when needed.

## Questions to think about

1. **A user creates an order and the detail page says "not found". What are your options?** Render from the command result, wait for the projection to reach the written version, or read that entity from the write model briefly.
2. **A projection crashed halfway through a batch. How do you recover?** Resume from its last stored position. Idempotent upserts make reapplying events harmless.
3. **A new column needs data from historical events. How do you fill it?** Build a new projection version from the start of the history alongside the current one, then switch.
4. **The read model copies customer names, and the customer service is down when an event arrives. What do you do?** Retry later, or store the ID now and fill in the name when it's available, rather than block the whole projection.
5. **How would you add live updates when an order ships?** A projection that pushes to clients over WebSockets or server-sent events, fed by the same event stream.
6. **How do you migrate a CRUD system to CQRS gradually?** Start with one heavy read path: publish events from the existing writes through an outbox, build that one read model, move its queries over, and repeat.
