---
title: "Distributed Transactions: 2PC, 3PC, and the Saga Pattern"
description: "Keeping several databases or services in step: how two-phase commit works and why it blocks, why three-phase commit didn't catch on, how sagas trade atomicity for availability, and the outbox and idempotency habits that make either safe."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["distributed-transactions", "2pc", "saga-pattern", "microservices", "consistency", "acid"]
date: "2024-02-10"
author: "DevSwiftTools"
readtime: "25 min"
---

# Distributed Transactions: 2PC, 3PC, and the Saga Pattern

## Charged, but nothing to ship

An order comes in. The payment service charges ₹5,000 to the customer's card. Then the inventory service tries to reserve the item and finds it's out of stock. The money is taken and there's nothing to send. Someone has to notice, refund, and explain.

Inside one database this can't happen: a transaction either commits everything or nothing. But the payment and the stock reservation live in different services with different databases, and each one's commit is independent. Nothing makes them succeed or fail together unless you build that.

There are two families of answers:

- **Atomic commit protocols** (two-phase commit) make several databases commit or abort together, at the cost of blocking and latency.
- **Sagas** give up all-or-nothing in favour of a sequence of local commits with undo steps, at the cost of temporary inconsistency.

## Two-phase commit

Jim Gray described two-phase commit in the 1970s, and it became the XA standard that many databases and message brokers implement. A **coordinator** runs the protocol with every **participant**:

1. **Prepare.** The coordinator asks each participant to get ready. Each one does the work, locks the affected rows, writes a durable "prepared" record, and votes yes or no. A yes vote is a promise: "I can commit, and I won't abort on my own."
2. **Decide.** If every vote is yes, the coordinator durably logs "commit" and tells everyone to commit. If any vote is no or missing, it logs "abort" and tells everyone to abort.

![Sequence diagram: the coordinator sends prepare to two shards, each locks rows and replies ready, then the coordinator sends commit and both confirm; if the coordinator dies after the ready votes, both shards wait with their rows locked](/diagrams/database-interview/two-phase-commit.svg)

### The blocking problem

Look at the note in the diagram. Once a participant has voted yes, it can't decide by itself. It can't commit, because another participant may have voted no. It can't abort, because the coordinator may already have told someone else to commit. If the coordinator crashes at that moment, the participant waits, **holding its locks**, until the coordinator comes back. Every other transaction that needs those rows waits too.

Ways to reduce it:

- **Replicate the coordinator** with Raft or Paxos, so its decision log survives and a new coordinator finishes the job. This is what Spanner, CockroachDB and TiDB do internally.
- **Ask the other participants.** If any of them already received the decision, follow it. If all are merely prepared, you're still stuck.
- **Heuristic decisions** after a long timeout, where an operator forces commit or abort. This risks exactly the inconsistency 2PC exists to prevent, and is a last resort.

### The cost

At least two round trips (prepare, then commit) plus a durable log write on every participant and the coordinator, all while holding locks. In one data centre that adds a few milliseconds. Across regions it's hundreds of milliseconds, and the locks are held for the whole time.

That's why 2PC works well **inside** a database that hides it from you, and badly **between** independently owned services. Many systems don't support XA at all, a slow participant slows everyone, and one team's outage locks another team's rows.

## Three-phase commit

Three-phase commit adds a "pre-commit" step between voting and committing. The idea is that if the coordinator dies, the participants can work out the decision: if anyone has seen pre-commit, everyone voted yes, so commit. If nobody has, abort.

It only works if "unreachable" really means "crashed". During a network partition, one side may have seen pre-commit and commit, while the other side, which can't reach it, aborts. That's the inconsistency the protocol was meant to prevent. Real networks partition, so 3PC is mostly found in textbooks. Systems that need non-blocking atomic commit use replicated 2PC instead.

## Sagas

Hector Garcia-Molina and Kenneth Salem described sagas in 1987 for long-running database transactions. The idea fits microservices well: split the business transaction into **local transactions** T1, T2, …, each committing immediately in its own service, and give each one a **compensating transaction** C1, C2, … that semantically undoes it. If step 3 fails, run C2 and then C1.

![Flowchart of an order saga: reserve stock, charge the card, book shipment; if shipment fails the card is refunded and stock released, and if the charge fails stock is released](/diagrams/database-interview/saga.svg)

What you get, and what you give up:

- **No distributed locks.** Each step commits and releases its locks straight away.
- **Temporary inconsistency.** Between steps, other users can see a half-finished state, such as stock reserved for an order that will be cancelled.
- **Compensation is a new business action, not a rollback.** A refund is a new transaction with its own record. It isn't erasing the charge.

### Orchestration or choreography

There are two ways to drive the steps.

**Orchestration**: one component knows the whole flow and tells each service what to do next.

![Sequence diagram: a saga orchestrator asks the order service to create the order, inventory to reserve stock and payment to charge the card; when payment fails, the orchestrator triggers the compensations](/diagrams/system-design-part6/18-orchestration-saga.svg)

**Choreography**: there's no central component. Each service reacts to the previous service's event and publishes its own.

![Sequence diagram: the order service emits OrderCreated, inventory reserves stock and emits InventoryReserved, payment fails and emits PaymentFailed, and inventory releases the stock in response](/diagrams/system-design-part6/17-choreography-saga.svg)

| | Orchestration | Choreography |
|---|---|---|
| Where the flow lives | In one place, easy to read | Spread across services' event handlers |
| Monitoring and retries | Central | Each service handles its own |
| Coupling | Services depend on the orchestrator's commands | Services depend on each other's event formats |
| Good for | Flows with more than three or four steps, or with branches | Short, stable flows |

Workflow engines such as Temporal and AWS Step Functions make orchestration durable: if the orchestrator crashes mid-saga, it resumes from where it stopped.

### Designing compensations

- **Put irreversible steps last.** You can refund a charge but you can't unsend an email or unship a parcel. Send the confirmation email only after payment and stock are both secured.
- **Compensations can fail too.** Retry them with backoff until they succeed, make them idempotent so retries are safe, and send what still fails after many attempts to a dead-letter queue for a person to resolve.
- **Hide half-finished state.** With no isolation between steps, mark records as pending (an order in `PENDING_PAYMENT`, stock as `RESERVED` rather than deducted) so other code treats them with care. This is sometimes called a *semantic lock*.
- **Make every step idempotent.** Messages get redelivered. Each step should record the saga ID and step it processed, and ignore duplicates.

The [saga pattern](/blogs/distributed-systems/messaging/31-saga-pattern) post goes deeper on state machines and failure handling.

## The glue: outbox and idempotency

Every saga step does two things: change its own database, then tell the next service. If it commits and then crashes before publishing, the saga silently stops. If it publishes and then fails to commit, the next service acts on something that never happened.

The **transactional outbox** fixes this. Write the event into an `outbox` table in the same local transaction as the data change, and let a separate relay publish it:

![Sequence diagram: the order service inserts the order and an outbox row in one local transaction; a relay reads unsent outbox rows or tails the write-ahead log, publishes OrderCreated to the broker and marks the row sent; the inventory service skips events it has already processed](/diagrams/distributed-transactions/outbox.svg)

The relay may publish the same event twice (for example, if it crashes after publishing but before marking the row sent), so consumers must be **idempotent**: store processed event IDs and skip repeats. Together, outbox plus idempotent consumers give **effectively-once** processing without any distributed transaction. Debezium can act as the relay by reading the database's change log.

The same rule applies at the edge. Clients retry when a response is lost, so operations like "charge this card" take an idempotency key, and the server returns the stored result for a key it has already seen.

## Which to use

| Situation | Use |
|---|---|
| Several tables or shards inside one distributed database | That database's transactions (internally replicated 2PC) |
| Two resources you control that both support XA, low volume, same data centre | 2PC can be acceptable |
| Steps across independently owned services | A saga with outbox and idempotent steps |
| Long-running flows: bookings, loan approvals, fulfilment | An orchestrated saga on a workflow engine |
| Steps you can avoid splitting | Keep them in one service and one database. That's the cheapest transaction there is. |

## Key takeaways

- Each service's commit is independent. All-or-nothing across services has to be designed in.
- 2PC is atomic but blocks while its coordinator is down and holds locks across round trips. Use it inside databases that replicate the coordinator.
- 3PC breaks under network partitions and is rarely used.
- Sagas commit step by step and undo with compensations. You trade isolation for availability, so plan for visible intermediate states.
- Put irreversible steps last, retry compensations until they succeed, and make every step idempotent.
- The outbox pattern plus idempotent consumers is what makes "update the database and send a message" reliable.

## Questions to think about

1. **The 2PC coordinator crashes after collecting yes votes. What do participants do, and what does that cost?** They wait with locks held until it recovers or a replicated coordinator takes over. Meanwhile other transactions on those rows queue up.
2. **Why do Spanner and CockroachDB use 2PC when microservices avoid it?** Their coordinator and participants are replicated with Raft or Paxos inside one system, so a crashed node doesn't block anyone and every participant supports the protocol.
3. **A saga charges the card, then fails to book shipping, and the refund also fails. Now what?** Retry the refund with backoff and the same idempotency key. If it still fails after many attempts, put it in a dead-letter queue and alert someone. Never drop it.
4. **How do you stop another user buying stock that a not-yet-finished saga has reserved?** Make the reservation explicit (stock moves from available to reserved), and have the saga either confirm it or release it.
5. **Choreography with six services keeps causing "lost" orders. What would you change?** Move to an orchestrator or workflow engine, so the flow is visible, timeouts are central and stuck sagas can be found.
6. **Why not just publish the event right after committing?** A crash between the two loses the event for good. The outbox makes the event part of the same commit.
7. **Can the outbox relay deliver an event twice? What do consumers need?** Yes. Consumers store processed event IDs and skip duplicates.

Next: [conflict resolution](/blogs/distributed-systems/data/12-conflict-resolution).
