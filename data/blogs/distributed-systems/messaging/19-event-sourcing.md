---
title: "Event Sourcing Pattern"
description: "Storing every change as an immutable event and deriving state from them: aggregates and streams, optimistic concurrency, projections, snapshots, changing event formats, deleting personal data, and when the pattern isn't worth it."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["event-sourcing", "events", "architecture", "distributed-systems", "cqrs", "audit"]
date: "2024-02-19"
author: "DevSwiftTools"
readtime: "20 min"
---

# Event Sourcing Pattern

## "Where did my deposit go?"

A customer says they deposited ₹50,000 last Tuesday and it never showed up. The `accounts` table says the balance is ₹2,300. That's all it says. It doesn't record what the balance was on Tuesday, which operations changed it, or whether a bug overwrote something. Then an auditor asks for every change to every account over seven years, and you have monthly statements and some application logs.

A table that stores only the **current state** throws history away on every `UPDATE`. **Event sourcing** keeps the history as the source of truth. Each change is stored as an immutable **event**, such as `AccountOpened`, `MoneyDeposited` or `MoneyWithdrawn`, and the current state is whatever you get by replaying them in order.

This is how ledgers have always worked: accountants never erase an entry, they add a correcting one. Git stores commits, not just the latest files. Event sourcing applies the same idea to application data.

## The pieces

| Piece | What it is |
|---|---|
| Event | A fact that happened, named in the past tense (`OrderPlaced`, not `PlaceOrder`), never changed or deleted |
| Stream | The ordered events for one entity, such as `account-42` |
| Aggregate | The code that rebuilds an entity from its stream, checks business rules and decides which new events to record |
| Event store | Append-only storage for streams, with an expected-version check on append |
| Projection | A read model built by consuming events: a balance table, a search index, a monthly report |
| Snapshot | A saved copy of an aggregate's state at some version, so loading doesn't replay thousands of events |

## How a change is made

![Sequence diagram: a command to withdraw ₹200 loads the account-42 stream from the latest snapshot plus later events, rebuilds the balance, checks there are enough funds, and appends MoneyWithdrawn with expected version 17; if nobody else wrote, it is stored as version 18 and projections update; if another write got there first, the append fails and the handler reloads and re-checks](/diagrams/event-sourcing/command-flow.svg)

1. **Load** the aggregate by replaying its stream, starting from the latest snapshot if there is one.
2. **Decide.** Check the command against the current state and produce new events, or reject it.
3. **Append** the new events with the version you loaded. If someone else appended in the meantime, the store refuses (**optimistic concurrency**). You reload and try again, so two withdrawals can never both spend the same balance.
4. **Project.** Subscribers update read models asynchronously.

The aggregate itself is usually two small functions: one that applies an event to the state, and one that decides what events a command produces.

```go
type Account struct {
    Balance int64 // paise
    Version int
}

func (a *Account) Apply(e Event) {
    switch e := e.(type) {
    case MoneyDeposited:
        a.Balance += e.Amount
    case MoneyWithdrawn:
        a.Balance -= e.Amount
    }
    a.Version++
}

func (a *Account) Withdraw(amount int64) (Event, error) {
    if amount > a.Balance {
        return nil, ErrInsufficientFunds
    }
    return MoneyWithdrawn{Amount: amount}, nil
}
```

```java
class Account {
    long balance; // paise
    int version;

    void apply(Event e) {
        switch (e) {
            case MoneyDeposited d -> balance += d.amount();
            case MoneyWithdrawn w -> balance -= w.amount();
            default -> { }
        }
        version++;
    }

    Event withdraw(long amount) {
        if (amount > balance) throw new InsufficientFundsException();
        return new MoneyWithdrawn(amount);
    }
}
```

```python
class Account:
    def __init__(self):
        self.balance = 0  # paise
        self.version = 0

    def apply(self, e):
        match e:
            case MoneyDeposited(amount=a):
                self.balance += a
            case MoneyWithdrawn(amount=a):
                self.balance -= a
        self.version += 1

    def withdraw(self, amount):
        if amount > self.balance:
            raise InsufficientFunds()
        return MoneyWithdrawn(amount=amount)
```

```javascript
class Account {
  balance = 0n; // paise
  version = 0;

  apply(e) {
    if (e.type === "MoneyDeposited") this.balance += e.amount;
    if (e.type === "MoneyWithdrawn") this.balance -= e.amount;
    this.version++;
  }

  withdraw(amount) {
    if (amount > this.balance) throw new Error("insufficient funds");
    return { type: "MoneyWithdrawn", amount };
  }
}
```

`apply` must never fail and never call anything outside the aggregate. It replays facts that have already happened, possibly years later.

## Projections

Replaying events to answer "show me all accounts over ₹1 lakh" would be absurd, so reads go to **projections**: ordinary tables, caches or search indexes kept up to date by consuming events. You can have as many as you like, each shaped for one screen or report, and this is where [CQRS](/blogs/distributed-systems/messaging/20-cqrs-pattern) comes from.

- Projections are **eventually consistent**. After a write, the read model catches up a moment later. Show users their own change from the command result, or wait until the projection reaches the version you wrote.
- Projection handlers must be **idempotent** and track the last event position they processed, because they'll see some events twice.
- A projection is disposable. To fix a bug or add a new view, rebuild it by replaying the events from the start. This is one of the pattern's strongest features: new questions can be answered about old data.

## Snapshots

An account with 50,000 events is slow to load. Every few hundred events, save the aggregate state with its version, then load from the latest snapshot and replay only what comes after. Snapshots are a cache: they can be deleted and rebuilt at any time, and they must be rebuilt whenever `apply` logic changes.

Long streams are often a modelling smell. An account that never closes can be "closed" for each period, by starting a new stream with an opening balance each year.

## Changing events

Events are stored forever, but your code changes. The rules:

- **Add fields with defaults**, so old events still load.
- **Don't change the meaning** of an existing event type. Introduce a new type (`MoneyWithdrawnV2`, or better, a better-named event) and handle both.
- **Upcast on read**: convert old event shapes to the current one when loading, instead of rewriting stored history.
- Use a schema format and registry if many services read the events (see [serialization](/blogs/distributed-systems/foundations/03-serialization-data-exchange)).

## Deleting personal data

"Immutable forever" collides with the right to be forgotten. The common answer is **crypto-shredding**: encrypt personal fields in each event with a per-person key held outside the event store. To forget someone, delete their key, and the events remain but their personal data becomes unreadable. Alternatively, keep personal data out of events entirely and store a reference to a separate, deletable record.

## Event store choices

- **EventStoreDB** (now Kurrent): built for this, with streams, expected versions and subscriptions.
- **PostgreSQL**: an `events` table with `(stream_id, version)` as a unique key handles concurrency, and an outbox or logical replication feeds projections. This is enough for most teams.
- **Kafka** is good for distributing events, but weak as the source of truth for aggregates: it has no per-entity expected-version append and no efficient "load one stream". Many systems store events in a database and publish them to Kafka.

## When it's worth it

Event sourcing fits domains where history is the product, or where regulators demand it:

- ledgers, payments and wallets;
- orders, bookings and claims with long, audited lifecycles;
- systems that keep needing new reports over old data.

It's a poor fit for simple CRUD (user preferences, content management), for teams new to eventual consistency, and for data that's mostly overwritten with no business meaning in the history. You pay with more concepts, eventual consistency in reads, event versioning forever, and harder ad-hoc queries.

A middle ground many teams use: a normal current-state table plus an **audit log** or outbox events written in the same transaction. You get history and integration events without making events the source of truth.

## Key takeaways

- Store changes as immutable, past-tense events, and derive current state by replaying them.
- Append with an expected version (optimistic concurrency) so concurrent commands can't both succeed on stale state.
- Serve reads from projections. They're eventually consistent, idempotent and rebuildable.
- Use snapshots to load long streams quickly, and treat them as a disposable cache.
- Plan for event formats changing, and for deleting personal data.
- Use it where history matters, not everywhere.

## Questions to think about

1. **Two withdrawals arrive at the same moment for an account with ₹300, each for ₹200. What stops both succeeding?** The expected-version check on append. The second append fails, reloads, and is rejected for insufficient funds.
2. **A bug in a projection showed wrong balances for a week. How do you fix it?** Fix the handler and rebuild the projection from the events. The events themselves were never wrong.
3. **An event type needs a new required field. What do you do?** Make it optional with a default, upcast old events when loading, or introduce a new event type.
4. **A user asks for their data to be deleted. How, if events are immutable?** Crypto-shredding with a per-user key, or keep personal data outside the events.
5. **Why not just use Kafka as the event store?** It can't append "only if the stream is at version 17", and it can't efficiently load one entity's events.
6. **When would an audit table be enough?** When you need a history to inspect, but your business rules and reads only ever use the current state.
