---
title: "The Saga Pattern: Managing Long-Running Distributed Transactions"
description: "Building sagas that survive real failures: modelling steps and compensations as a state machine, persisting progress, recovering from orchestrator crashes, timeouts, isolation problems, and when to use a workflow engine."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["saga-pattern", "distributed-transactions", "microservices"]
date: "2024-03-03"
author: "DevSwiftTools"
readtime: "15 min"
---

# The Saga Pattern: Managing Long-Running Distributed Transactions

## From one transaction to five services

In the monolith, placing an order was one transaction: insert the order, decrement stock, record the payment, create the shipment, then `COMMIT`. If anything failed, `ROLLBACK` undid it all.

After the split, orders, inventory, payments and shipping each own a database. There's no transaction that spans them, and two-phase commit across services blocks whenever its coordinator is down (see [distributed transactions](/blogs/distributed-systems/data/10-distributed-transactions)). A **saga** replaces the one big transaction with a sequence of local ones, each paired with a **compensation** that undoes it if a later step fails.

That post covers the idea and the orchestration-versus-choreography choice. This one covers what it takes to make a saga survive production: crashes, timeouts, duplicates and the moments in between.

## Model it as a state machine

Write the saga down as states and transitions before writing any code. It forces you to answer "what happens if this step fails?" for every step:

![State diagram of an order saga: order created, inventory reserved, payment processed, shipping scheduled, order completed; a failed reservation cancels the order, a failed payment releases inventory and cancels, and a failed shipment refunds the payment, releases inventory and cancels](/diagrams/system-design-part6/19-saga-state-machine.svg)

For each step, record:

| Step | Action | Compensation | Retryable? |
|---|---|---|---|
| 1 | Create order as `PENDING` | Mark order `CANCELLED` | Yes |
| 2 | Reserve stock | Release reservation | Yes |
| 3 | Charge card | Refund charge | Yes, with an idempotency key |
| 4 | Book shipment | Cancel shipment | Yes, until the courier collects |
| 5 | Mark order `CONFIRMED`, send email | None: this is the point of no return | Email: yes, deduplicated |

Two rules shape the order of steps:

- **Put steps that can't be undone last.** You can refund a payment but you can't recall an email or a collected parcel. Steps after the point of no return must be retried until they succeed, never compensated.
- **Put steps likely to fail early.** Check stock before charging the card. A failed reservation then costs nothing to undo.

## Persist progress before acting

An orchestrator that keeps saga state only in memory loses every in-flight saga when it restarts. Store each saga's state (current step, step results, status) in a database, and follow one rule: **record that you're about to do a step, do it with an idempotency key, then record the result.**

![Sequence diagram: the orchestrator records the charge step as started, charges the card with idempotency key saga-77-charge, then crashes before saving the result; a new instance loads the saga, sees the step started, charges again with the same key, receives the original result, and marks the step done before moving on](/diagrams/saga/orchestrator-crash.svg)

This is why every saga participant must be idempotent. After a crash you can't know whether a started step finished, so you repeat it, and the participant must recognise the repeat. Use a key derived from the saga ID and step name, never a random one generated per attempt.

In choreography the same rule applies to each service: update its own data and write its outgoing event in one transaction (the outbox), and deduplicate incoming events by ID.

## Timeouts and stuck sagas

Sagas stall in ways a single request never does. A service is down for an hour, a message lands in a dead-letter queue, a payment provider returns "pending".

- **Give each step a deadline.** If the payment step hasn't completed in 10 minutes, decide whether to query its status, keep waiting, or compensate.
- **Ask before compensating an unknown outcome.** A timeout doesn't mean failure. Check the payment's status with its idempotency key before refunding something that may never have been charged.
- **Scan for stuck sagas.** A periodic job finds sagas that haven't moved past a threshold and either resumes them or alerts someone.
- **Compensations must eventually succeed.** Retry them with backoff for as long as it takes. When they still fail (a closed card can't be refunded automatically), move the saga to `NEEDS_ATTENTION` with everything a person needs to finish it by hand.

## Isolation: the part sagas give up

Each step commits on its own, so other requests can see a saga's half-finished state. Typical problems and fixes:

| Anomaly | Example | Mitigation |
|---|---|---|
| Dirty reads | A report counts stock that's reserved for an order about to be cancelled | Separate `reserved` from `available`, and show `PENDING` states honestly |
| Lost updates | Two sagas both read stock as 1 and both reserve it | Make each step's local transaction check and update atomically (`UPDATE … WHERE available >= 1`) |
| Acting on uncommitted outcomes | Sending a "confirmed" email while payment can still fail | Move side effects after the point of no return |

The general technique is a **semantic lock**: a status field (`PENDING`, `RESERVED`) that tells the rest of the system "this is in flux", and that other operations respect.

## Use a workflow engine

Writing a reliable orchestrator means persisting state, retrying with backoff, handling timers, scanning for stuck work, and versioning flows while old instances are still running. Workflow engines do this for you:

- **Temporal** (and Cadence, its predecessor): you write the saga as ordinary code, and the engine records every step so a crashed workflow resumes exactly where it stopped. SDKs exist for Go, Java, Python and TypeScript.
- **AWS Step Functions**: sagas as state machines in JSON or YAML, with built-in retries and catch blocks.
- **Camunda**: BPMN-modelled workflows, popular where business analysts own the process.

For anything beyond three or four steps, or with long waits and human approvals, use an engine rather than building one.

## Testing sagas

- **Unit-test the state machine**: for every state and every outcome (success, failure, timeout), assert the next state and the commands sent.
- **Run duplicate-delivery tests**: deliver every message twice and assert nothing happens twice.
- **Inject crashes** between "step started" and "step recorded", and assert the saga still finishes correctly.
- **Test compensations as seriously as the happy path.** They run rarely, so their bugs surface during incidents.

## Key takeaways

- A saga is a state machine of local transactions and compensations. Write it down before coding it.
- Put irreversible steps last and likely failures first.
- Persist saga progress, and use idempotency keys derived from saga ID and step.
- Treat timeouts as "unknown". Check status before compensating, and scan for stuck sagas.
- Compensations must eventually succeed, with a human escalation path.
- Sagas give up isolation. Use explicit pending states and atomic local checks.
- Use a workflow engine for non-trivial sagas.

## Questions to think about

1. **A refund keeps failing because the customer's card was closed. What should the saga do?** Stop retrying automatically after a limit, move to `NEEDS_ATTENTION`, and give support what they need to refund another way.
2. **The orchestrator crashes after charging the card but before saving that it did. What prevents a double charge?** Re-running the step with the same idempotency key, which the payment service recognises.
3. **The payment step times out. Should you compensate immediately?** No. Query the payment's status first. It may have succeeded.
4. **Two sagas reserve the last unit of stock at the same time. How do you stop both succeeding?** An atomic conditional update in the inventory service's own database.
5. **You need to change a saga's steps while 10,000 instances are mid-flight. How?** Version the workflow: running instances finish on the old definition and new ones start on the new. Workflow engines support this directly.
6. **How do you know sagas are healthy in production?** Count sagas by state and age, alert on any stuck beyond a threshold, and track compensation rates.
