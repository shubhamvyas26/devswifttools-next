---
title: Event sourcing and CQRS
summary: >-
  Storing every change as an event instead of only the current state,
  rebuilding state by replaying events, separating the write model from
  read models (CQRS), how the two fit together, and when they're worth
  their considerable cost.
status: published
updated: '2026-12-07'
level: advanced
---
## "Why is this balance ₹4,200?"

A customer disputed their wallet balance. The wallets table said ₹4,200, and that's all it said: it stored the current balance, updated in place. To explain it, support had to reconstruct history from payment logs, refund tables and an email thread. It took three days. A ledger that recorded every credit and debit as its own row would have answered in a second, and the balance would simply have been their sum.

## Event sourcing

In a normal design, a row holds the **current state** and each update overwrites it. In **event sourcing**, you store the **sequence of events** that happened to an entity, append-only, and derive the current state by replaying them.

![Flowchart: commands such as deposit and withdraw go to the wallet aggregate, which checks rules against the current state and appends events like WalletOpened, MoneyDeposited ₹5,000 and MoneyWithdrawn ₹800 to an append-only event store; current state, a balance of ₹4,200, is rebuilt by replaying the events, and projections consume the same events to build read models such as a statement view and a balance lookup](/diagrams/system-design/es-cqrs.svg)

| Traditional | Event sourced |
|---|---|
| `wallet 7: balance 420000` (paise) | `Opened`, `Deposited 500000`, `Withdrew 80000` |
| History is lost unless logged separately | History is the data |
| Update in place | Append only; events are never changed |
| Read the row | Replay events (or load a snapshot plus later events) |

What it buys:

- **A complete audit trail**, built in. Regulators and support love it.
- **Time travel:** what was the state last Tuesday? Replay up to then.
- **New views of old data:** a new report or read model can be built from all past events.
- **Debugging:** replay the exact events that led to a bug.

What it costs:

- **Rebuilding is slow for long histories**, so you store **snapshots** every N events.
- **Event schemas live forever.** Old events must remain readable; you version them and write upcasters.
- **Correcting mistakes** means appending compensating events, not editing rows.
- **Querying across entities** ("all wallets over ₹10,000") is impossible on the event store itself; you need read models.
- **Concurrency:** two commands on one entity must not both append on top of the same version; use optimistic concurrency with an expected version number.

## CQRS

**Command Query Responsibility Segregation** splits a system's model in two:

- the **write side** handles **commands** (`Withdraw`), checks business rules, and changes state;
- the **read side** handles **queries** with models shaped exactly for each screen, often denormalised, in whatever store fits: a search index, a key-value lookup, a reporting table.

The read models are updated from the write side's changes, usually asynchronously through events. Each side scales and is optimised separately: writes for correctness, reads for speed.

## Together

Event sourcing and CQRS pair naturally: the event store is the write model and the source of truth, and **projections** consume the events to build read models, as in the diagram. CQRS also works without event sourcing (a normal database on the write side publishing changes), and event sourcing technically works without CQRS, though you'll almost always need read models.

The read side is **eventually consistent**: right after a command, a read model may not show it yet. Handle that by returning the new state from the command itself, or by having the client wait until the read model reaches the version the command produced.

## When it's worth it

Use them where history and auditability are the point: ledgers, payments, order lifecycles, bookings, collaborative editing, compliance-heavy domains. Avoid them for plain CRUD (a settings page, a product catalogue): you'd pay a large complexity cost for nothing. Apply them to the one part of the system that needs them, not the whole system.

The deep dives on [event sourcing](/learn/distributed-systems/event-sourcing) and [CQRS](/learn/distributed-systems/cqrs-pattern) have runnable event stores and projections.

## Questions interviewers ask

1. **What is event sourcing?** Storing the full sequence of state-changing events as the source of truth and deriving current state by replaying them.
2. **How do you keep replays fast?** Store periodic snapshots and replay only the events after the latest one.
3. **What is CQRS?** Separating the write model, which handles commands and rules, from read models optimised for queries.
4. **Why is the read side eventually consistent, and how do you handle it?** Projections update after the event is written; return results from the command or wait for the read model to catch up.
5. **When would you not use event sourcing?** For simple CRUD data with no need for history, where its complexity buys nothing.
