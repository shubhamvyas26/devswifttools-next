---
title: CQRS
summary: >-
  Command query responsibility segregation: separating the model that
  changes data from the model that reads it, with a runnable example,
  how CQRS combines with event sourcing, and its advantages,
  disadvantages and use cases.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## A pattern that comes with a warning

Martin Fowler's description of CQRS starts with the idea and ends with a caution: "At its heart is the notion that you can use a different model to update information than the model you use to read information. For some situations, this separation can be valuable, but beware that for most systems CQRS adds risky complexity" ([Fowler, *CQRS*](https://martinfowler.com/bliki/CQRS.html)).

Both halves are worth taking seriously. Here is the separation, small enough to run:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
-- write model: normalized, enforces the rules
create table orders (id integer primary key, customer text);
create table items (order_id integer, product text, price integer, qty integer check (qty > 0));
-- read model: one denormalized row per order, shaped for the "my orders" page
create table order_summaries (id integer primary key, customer text, item_count integer, total integer);
""")
pending = []  # changes waiting for the projector

def place_order(order_id, customer, lines):  # a command: changes state, returns only success or failure
    with db:
        db.execute("insert into orders values (?, ?)", (order_id, customer))
        db.executemany("insert into items values (?, ?, ?, ?)",
                       [(order_id, p, price, q) for p, price, q in lines])
    pending.append(order_id)

def project():  # keeps the read model up to date, usually asynchronously
    while pending:
        oid = pending.pop(0)
        db.execute("""insert or replace into order_summaries
                      select o.id, o.customer, sum(i.qty), sum(i.price * i.qty)
                      from orders o join items i on i.order_id = o.id where o.id = ?""", (oid,))

def my_orders(customer):  # a query: reads, changes nothing, no joins
    return db.execute("select id, item_count, total from order_summaries where customer = ?",
                      (customer,)).fetchall()

place_order(1, "asha", [("lamp", 1200, 1), ("bulb", 150, 4)])
print(my_orders("asha"))  # []: the read model hasn't caught up yet
project()
print(my_orders("asha"))  # [(1, 5, 1800)]
```

The write side keeps data normalized and checks the rules. The read side holds data already shaped for the page, so reading needs no joins. In between is the cost Fowler warns about: two models to keep in step, and a moment, the first `print`, when the read model doesn't yet show what was written.

## What CQRS is

Command query responsibility segregation (CQRS) is an architectural pattern that divides a system's actions into **commands** and **queries**. It was first described by Greg Young.

- A **command** is an instruction to do something: an intention to change the system's state, such as "place order". It doesn't return data, only whether it succeeded.
- A **query** asks for information. It doesn't change the system's state or cause any side effects.

Commands and queries do fundamentally different jobs. Separating them means each side can be designed, stored and scaled for its own job, which distributed systems in particular can benefit from. Microsoft's architecture guide describes it as a pattern that separates the read and write operations for a data store into separate data models ([Azure Architecture Center](https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs)).

![Flowchart: a client sends a command, such as place order, to a command handler that checks the rules and writes to the write model, which is normalized or an event store; changes flow to a projector that updates the read model of denormalized views; the client's queries, such as my orders, go to a query handler that reads only from the read model](/diagrams/prep/cqrs/split.svg)

## CQRS with event sourcing

CQRS is often used with [event sourcing](/learn/system-design/event-sourcing). CQRS systems use separate read and write models, each suited to its job, and often kept in physically separate stores.

With event sourcing, the store of events is the write model and the official source of truth. The read models are built from those events, as materialized views of the data, usually heavily denormalized. A new read model can be added later by replaying all past events into it.

## Advantages

- Reads and writes can be scaled separately, which matters when reads far outnumber writes.
- Each side can be optimised, scaled and re-architected without touching the other.
- The write model stays close to the business rules, with little coupling to how data is displayed.
- Queries avoid complex joins, because the read model is shaped for them.
- Clear boundaries between what changes the system and what only reads it.

## Disadvantages

- A more complicated design: two models, and the code that keeps them in step.
- Messages between the write and read sides can fail or be duplicated, so the projector must be [idempotent](/learn/system-design/idempotency).
- Eventual consistency: the read model lags behind the write model, and the interface has to cope, for example by showing a just-placed order from the command's result rather than from the read model.
- More to maintain.

## Use cases

- The performance of reads must be tuned separately from writes, for example many more reads than writes, or reads that need very different shapes of data.
- The system will evolve and may hold several versions of the model, or its business rules change often.
- Integration with other systems, especially with event sourcing, where one part failing for a while shouldn't make the others unavailable.
- Security: only specific parts of the domain are allowed to write data.

As Fowler warns, most systems don't need it. Apply it to the specific part of a system where reads and writes really differ, not to the whole system. The [CQRS deep dive](/learn/distributed-systems/cqrs-pattern) goes further.

## Questions interviewers ask

1. **What's the difference between a command and a query?** A command changes state and returns success or failure; a query returns data and changes nothing.
2. **Why does CQRS bring eventual consistency?** The read model is updated after the write, usually asynchronously.
3. **How does CQRS fit with event sourcing?** The event store is the write model; read models are projections built from events.
4. **When would you not use CQRS?** For simple create-read-update-delete where one model serves both reads and writes well.

## Sources

- Martin Fowler, [CQRS](https://martinfowler.com/bliki/CQRS.html), 2011
- Microsoft, [CQRS pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs)
