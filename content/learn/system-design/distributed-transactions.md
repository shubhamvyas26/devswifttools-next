---
title: Distributed transactions
summary: >-
  Keeping several databases or services consistent when one transaction
  can't cover them: two-phase commit and why it blocks, three-phase
  commit, and sagas with compensating steps, with how to choose and what
  each costs.
status: published
updated: '2026-12-07'
level: advanced
---
## Paid, but no ticket

A travel site sold flight-plus-hotel packages. Checkout charged the card, booked the flight with the airline's API, then booked the hotel. One evening the hotel API timed out on every call. Customers were charged and had flights but no hotel, and support spent the weekend cancelling flights and refunding cards by hand. Each step worked on its own system. Nothing made the three steps succeed or fail together.

A local database [transaction](/learn/system-design/transactions) can't help, because the steps live in different systems. There are two families of answer.

## Two-phase commit (2PC)

A **coordinator** runs the transaction across **participants** (databases or resource managers) in two phases:

![Sequence diagram of two-phase commit: the coordinator asks each participant to prepare; each writes its changes durably and votes yes; once all vote yes the coordinator records the decision and tells every participant to commit, and they commit and acknowledge; if any had voted no, the coordinator would tell all of them to roll back](/diagrams/system-design/two-phase-commit.svg)

1. **Prepare:** each participant does the work, makes it durable without committing, locks what it touched, and votes yes or no.
2. **Commit:** if every vote is yes, the coordinator logs "commit" and tells all participants to commit. Any no, and it tells them all to roll back.

It gives real atomicity across databases. The problems:

- **It blocks.** A participant that voted yes must hold its locks until it hears the decision. If the coordinator crashes after collecting votes, participants wait, locked, until it recovers.
- **It's slow.** Several round trips and synchronous disk writes per transaction, with locks held throughout.
- **Everyone must support it.** Databases do (XA); payment gateways and third-party APIs don't.

2PC is used inside systems that control all participants: distributed SQL databases and Kafka's transactions use variants of it internally, with the coordinator made highly available through consensus.

## Three-phase commit (3PC)

3PC adds a **pre-commit** phase between prepare and commit, and timeouts on every phase, so participants can decide on their own if the coordinator disappears. It avoids blocking in a crash-only world, but it can still reach inconsistent decisions when the network partitions, so it's rarely used in practice. Know it exists and why it isn't the answer.

## Sagas

A **saga** splits the work into a sequence of local transactions, each in its own service and committed on its own. If a later step fails, the saga runs **compensating actions** to undo the earlier ones in reverse:

![Flowchart of a booking saga: charge the card, book the flight, book the hotel; when booking the hotel fails, the saga compensates by cancelling the flight and then refunding the card, and the order ends as cancelled with the customer notified](/diagrams/system-design/saga-compensate.svg)

Two ways to coordinate it:

- **Orchestration:** one orchestrator service tells each participant what to do next and records progress. Easy to follow and monitor; the orchestrator is extra code to run.
- **Choreography:** each service listens for the previous step's event and publishes its own. No central component, but the flow is spread across services and hard to trace.

Sagas need care:

- **No isolation.** Other users can see the in-between state, such as a flight booked before the hotel fails. Use states such as "pending" and avoid acting on them.
- **Compensations aren't rollbacks.** A refund is a new transaction that the customer sees; an email already sent can't be unsent. Order steps so that the ones hardest to undo come last.
- **Every step and compensation must be idempotent**, because messages are retried.
- **Persist the saga's state** so a crashed orchestrator resumes where it left off.

## Choosing

| | 2PC | Saga |
|---|---|---|
| Consistency | Atomic | Eventually consistent, with compensation |
| Isolation | Yes, via locks | No |
| Availability | Blocks if the coordinator fails | Each step independent |
| Works with third-party APIs | No | Yes |
| Typical home | Inside one database product | Across microservices and external systems |

Across services and outside APIs, the answer is almost always a saga, plus the outbox pattern so each step's database change and its event are published together. The [saga deep dive](/learn/distributed-systems/saga-pattern) and [distributed transactions deep dive](/learn/distributed-systems/distributed-transactions) have runnable code.

## Questions interviewers ask

1. **How does two-phase commit work?** The coordinator asks every participant to prepare and vote; if all vote yes it tells them to commit, otherwise to roll back.
2. **Why is 2PC called blocking?** Participants that voted yes hold locks until they learn the decision, so a crashed coordinator stalls them.
3. **What is a compensating transaction?** A new action that semantically undoes an earlier committed step, like a refund for a charge.
4. **Orchestration or choreography?** Orchestration for flows with many steps that need visibility; choreography for short flows with few services.
5. **How would you book a flight and hotel atomically?** With a saga: reserve or book each, and on failure cancel the earlier bookings and refund, all idempotently.
