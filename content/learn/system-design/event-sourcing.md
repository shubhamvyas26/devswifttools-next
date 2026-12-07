---
title: Event sourcing
summary: >-
  Storing every change as an event instead of only the current state:
  a runnable event-sourced wallet, rebuilding state by replaying events,
  how event sourcing differs from event-driven architecture, and its
  advantages, disadvantages and where it's worth it.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Six million orders a second, from a list of events

LMAX built a retail financial trading platform that had to handle a great many trades, very quickly. Martin Fowler's description of its design: it "centers on a Business Logic Processor that can handle 6 million orders per second on a single thread. The Business Logic Processor runs entirely in-memory using event sourcing" ([Fowler, *The LMAX Architecture*](https://martinfowler.com/articles/lmax.html)).

Running entirely in memory sounds reckless for a financial system: what happens when the machine restarts? The answer is the pattern this lesson is about. Every input is recorded as an event before it's processed, so the in-memory state can always be rebuilt by replaying the events from the start. The event log, not the memory, is the record of truth.

## What event sourcing is

Instead of storing only the current state of your data, event sourcing records every change as an event, in an append-only store. In Fowler's definition: "Capture all changes to an application state as a sequence of events" ([Fowler, *Event Sourcing*](https://martinfowler.com/eaaDev/EventSourcing.html)). The event store is the system of record, and the current state of any object is worked out from its events.

A bank account is the classic example. A bank doesn't keep only your balance; it keeps every deposit and withdrawal, and the balance is what they add up to. Here's that idea as code:

```python
events = []  # the append-only event store

def append(event_type, **data):
    events.append({"type": event_type, **data})

def balance(wallet, upto=None):
    """Rebuild current state by replaying the events."""
    total = 0
    for e in events[:upto]:
        if e["wallet"] != wallet:
            continue
        if e["type"] == "Deposited":
            total += e["amount"]
        elif e["type"] == "Withdrew":
            total -= e["amount"]
    return total

def withdraw(wallet, amount):
    if balance(wallet) < amount:  # rules are checked against state rebuilt from events
        raise ValueError("insufficient funds")
    append("Withdrew", wallet=wallet, amount=amount)

append("Deposited", wallet="w1", amount=5000)
withdraw("w1", 800)
append("Deposited", wallet="w1", amount=200)

print(balance("w1"))           # 4400: the current state
print(balance("w1", upto=2))   # 4200: the state as it was after the second event
for e in events:
    print(e)                   # the full history: why the balance is what it is
```

Nothing is ever updated or deleted. A mistake is corrected with a new event (a refund, a reversal), not by editing history. Because the history is complete, you can answer questions a current-state table can't: what was the balance last Tuesday, and which changes produced it.

![Flowchart: commands such as deposit and withdraw go to the wallet aggregate, which checks rules against the current state and appends events like WalletOpened, MoneyDeposited ₹5,000 and MoneyWithdrawn ₹800 to an append-only event store; current state, a balance of ₹4,200, is rebuilt by replaying the events, and projections consume the same events to build read models such as a statement view and a balance lookup](/diagrams/prep/event-sourcing/store.svg)

Replaying every event on every read gets slow for objects with long histories, so systems save **snapshots**: the state as of some event, from which only later events need replaying.

Event sourcing can simplify complex domains, since the model is the business's own language of things that happen. It can also improve performance and scalability, since appending is cheap and read models can be built separately ([CQRS](/learn/system-design/cqrs)). And it keeps a complete audit trail and history, which makes compensating actions straightforward.

## Event sourcing vs event-driven architecture

The two are often confused. [Event-driven architecture](/learn/system-design/event-driven-architecture) uses events to **communicate** between services, usually through a message broker. Event sourcing uses events **as the stored state** of a service: a way of storing data. A system can do either without the other. Event sourcing is one of several patterns you can use to build an event-driven system, since the stored events can also be published to other services.

## Advantages

- **Audit trail:** a complete, unalterable history of every change. It's the natural way to meet audit requirements in heavily regulated systems.
- **Recovery:** state can be rebuilt from the event store at any time, as LMAX does after a restart.
- **Time travel:** you can rebuild the state as of any past moment, to debug or to answer "what did we know then?"
- **Flexibility:** new read models can be built later, by replaying past events into them.
- **Real-time reporting:** events can feed reports and dashboards as they happen.

## Disadvantages

- **Events are forever:** an event's format can't simply be changed, because old events stay in the store. You need versioned event schemas, often kept in a schema registry, and code that reads every past version.
- **Different events carry different payloads**, so code that reads them is more involved than reading a table.
- **Reads need extra work:** current state has to be rebuilt or kept in separate read models, which are eventually consistent.
- **Deleting personal data** is hard in an append-only store. Common approaches are to keep personal data outside the events, or encrypt it per person and delete the key.
- **More to learn and build** than ordinary tables.

A correction to a common list of disadvantages: event sourcing doesn't need "an extremely efficient network". An event store can be a single table in an ordinary database, and LMAX's runs in one process. The real costs are the ones above.

## When it's worth it

Use it where history and auditability are the point: ledgers, payments, order lifecycles, bookings, collaborative editing, compliance-heavy domains. Avoid it for plain create-read-update-delete, like a settings page or a product catalogue, where it adds complexity for nothing. Apply it to the part of a system that needs it, not to the whole system. The [event sourcing deep dive](/learn/distributed-systems/event-sourcing) has a fuller event store.

## Questions interviewers ask

1. **How do you get the current state in an event-sourced system?** Replay the object's events, usually from a recent snapshot.
2. **How do you fix a wrong event?** Append a correcting event; never edit history.
3. **How is event sourcing different from event-driven architecture?** One stores events as data; the other uses events to communicate.
4. **How do you change an event's format?** Version it, and keep code that can read every version, or upgrade old events as they're read.

## Sources

- Martin Fowler, [Event Sourcing](https://martinfowler.com/eaaDev/EventSourcing.html), 2005
- Martin Fowler, [The LMAX Architecture](https://martinfowler.com/articles/lmax.html), 2011
