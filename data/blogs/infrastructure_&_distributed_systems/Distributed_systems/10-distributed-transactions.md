---
title: "Distributed Transactions: 2PC, 3PC, and the Saga Pattern"
description: "A comprehensive guide to distributed transactions two-phase commit, three-phase commit, and the Saga pattern. We explore the tradeoffs between strong consistency and availability, with real implementation details and failure scenarios."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["distributed-transactions", "2pc", "saga-pattern", "microservices", "consistency", "acid"]
date: "2024-02-10"
author: "DevSwiftTools"
readtime: "60"
---

# Distributed Transactions: 2PC, 3PC, and the Saga Pattern

---

## 🔥 The Problem

Your e-commerce platform processes an order. The payment service charges the customer's credit card: $500 debited. The inventory service tries to reserve the items: the product is out of stock. The payment went through, but there's nothing to ship.

You now have $500 of customer money and no way to fulfill the order. The customer is angry. Your support team is scrambling. Your bank account shows the money, but your inventory system has no record of why. Manual reconciliation takes hours.

This isn't a hypothetical. In 2020, a major airline's booking system had exactly this failure mode. Payment processing and seat reservation were handled by different microservices. Network latency caused the payment to complete while the reservation timed out. Thousands of customers were charged for flights they didn't have seats on. The company spent weeks processing refunds and lost significant trust.

The fundamental challenge is atomicity across boundaries. In a single database, transactions are atomic everything commits or nothing does. But when a "transaction" spans multiple services, databases, or organizations, there's no single system to enforce atomicity. Each service has its own database, its own commit. If the network fails between services, one might commit while the other doesn't.

Distributed transactions solve this, but at a cost. Two-phase commit (2PC) provides atomicity but blocks on coordinator failure. Sagas provide availability but only eventual consistency. Understanding these tradeoffs when to use which, and how to implement them correctly is essential for building reliable distributed systems.

---

## 💡 Inspiration

The problem of coordinating commits across multiple systems was recognized in the early days of distributed databases. Jim Gray, working at IBM in the 1970s, formalized the two-phase commit protocol. The insight was elegant: before committing, have everyone vote. If everyone votes yes, commit. If anyone votes no, abort. The two phases voting and deciding ensure that all participants reach the same decision.

2PC became the standard for distributed transactions. It's built into the XA specification (eXtended Architecture), supported by most enterprise databases and message brokers. For decades, it worked well for tightly-coupled systems within a single organization.

But as systems became more distributed across datacenters, across organizations, across the internet 2PC's weaknesses became apparent. The coordinator is a single point of failure. If it crashes after sending "prepare" but before sending "commit," participants are stuck holding locks indefinitely. In a world of microservices and eventual consistency, this blocking behavior is unacceptable.

Hector Garcia-Molina and Kenneth Salem introduced the Saga pattern in 1987, though it wasn't widely adopted until the microservices era. The key insight: instead of trying to make a distributed transaction atomic, break it into a sequence of local transactions. Each local transaction commits immediately. If a later step fails, run compensating transactions to undo earlier steps. You lose atomicity (there's a window where some steps are committed and others aren't), but you gain availability (no distributed locks).

Today, Sagas are the dominant pattern for microservices. Orchestration tools like Temporal, Cadence, and AWS Step Functions make them easier to implement. But 2PC isn't dead it lives on in distributed databases like Spanner and CockroachDB, where the coordinator is replicated via consensus to eliminate the single point of failure.

---

## 🛠️ The Solution (Overview)

We have three main approaches to distributed transactions:

**Two-Phase Commit (2PC)** is the classic protocol. A coordinator asks all participants to prepare (vote). If all vote yes, the coordinator tells them to commit. If any votes no, the coordinator tells them to abort. This provides atomicity all commit or none do but the coordinator is a single point of failure. If it fails after prepare but before the decision, participants are stuck.

**Three-Phase Commit (3PC)** adds a pre-commit phase between voting and committing. The idea is that if the coordinator fails, participants can look at each other's state and decide: if anyone is in pre-commit, we can commit; if no one is, we abort. This reduces blocking but doesn't eliminate it, and it fails badly under network partitions. 3PC is rarely used in practice.

**Saga Pattern** abandons atomicity for availability. A saga is a sequence of local transactions, each with a compensating transaction that undoes its effect. If step 3 fails, you run compensations for steps 1 and 2. The system is eventually consistent there's a window where some steps are committed and others aren't but no distributed locks are held.

Modern distributed databases (Spanner, CockroachDB, TiDB) use **replicated 2PC**: the coordinator is a Paxos/Raft group, not a single node. This eliminates the single point of failure while preserving atomicity. But it only works within a single database system, not across independent services.

---

## 🔍 Detailed Explanation

### The ACID Challenge Across Boundaries

In a single database, ACID properties are straightforward. The database engine ensures:
- **Atomicity**: All operations in a transaction commit or none do
- **Consistency**: Transactions maintain invariants (constraints, foreign keys)
- **Isolation**: Concurrent transactions don't interfere
- **Durability**: Committed data survives crashes

When a transaction spans multiple databases or services, each system provides ACID within itself, but there's no mechanism to coordinate between them:

```
Service A                          Service B
┌─────────────────────────┐       ┌─────────────────────────┐
│ Database A              │       │ Database B              │
│                         │       │                         │
│ BEGIN                   │       │ BEGIN                   │
│   UPDATE accounts       │ ───► │   UPDATE accounts       │
│   SET balance = 400     │       │   SET balance = 300     │
│ COMMIT ✓                │       │ COMMIT ✗ (network error)│
│                         │       │                         │
└─────────────────────────┘       └─────────────────────────┘

Result: Service A committed, Service B didn't.
        Money was debited but not credited.
        ACID violated across the boundary.
```

We need a protocol that coordinates commits across systems. That's what 2PC provides.

### Two-Phase Commit (2PC)

2PC involves two roles:
- **Coordinator**: Orchestrates the transaction, makes the commit/abort decision
- **Participants**: Execute transaction operations, vote on commit

**Phase 1: Prepare (Voting)**

The coordinator sends `PREPARE` to all participants. Each participant:
1. Executes the transaction operations (but doesn't commit)
2. Acquires locks on affected data
3. Writes a prepare record to its transaction log (for crash recovery)
4. Responds `VOTE_YES` (can commit) or `VOTE_NO` (must abort)

```
Coordinator                 Participant A         Participant B
    │                            │                     │
    │ ─── PREPARE ──────────────►│                     │
    │ ─── PREPARE ─────────────────────────────────────►│
    │                            │                     │
    │                       Execute transaction        │
    │                       Acquire locks              │
    │                       Write prepare log          │
    │                            │                     │
    │ ◄── VOTE_YES ──────────────│                     │
    │ ◄── VOTE_YES ────────────────────────────────────│
    │                            │                     │
    │ All votes received.        │                     │
    │ Decision: COMMIT           │                     │
```

A participant that votes YES makes a promise: it will not abort unilaterally. It will wait for the coordinator's decision. This is a critical commitment the participant holds locks until it hears the decision.

**Phase 2: Commit or Abort (Decision)**

If all participants voted YES, the coordinator:
1. Writes a commit record to its log
2. Sends `COMMIT` to all participants

If any participant voted NO (or timed out), the coordinator:
1. Writes an abort record to its log
2. Sends `ABORT` to all participants

```
Coordinator                 Participant A         Participant B
    │                            │                     │
    │ ─── COMMIT ───────────────►│                     │
    │ ─── COMMIT ──────────────────────────────────────►│
    │                            │                     │
    │                       Commit transaction         │
    │                       Release locks              │
    │                       Write commit log           │
    │                            │                     │
    │ ◄── ACK ───────────────────│                     │
    │ ◄── ACK ─────────────────────────────────────────│
    │                            │                     │
    │ Transaction complete.      │                     │
```

**Logging and Recovery**

Both coordinator and participants must write to durable storage before certain actions:
- Participant: Write prepare record before voting YES
- Coordinator: Write commit/abort record before sending decision
- Participant: Write commit/abort record after receiving decision

If a participant crashes after voting YES but before receiving the decision, it recovers by asking the coordinator. If the coordinator crashed, the participant is stuck the "in-doubt" state.

```go
// Participant state machine
type ParticipantState int

const (
    StateInit ParticipantState = iota
    StatePrepared    // Voted YES, waiting for decision
    StateCommitted   // Received COMMIT, applied
    StateAborted     // Received ABORT or voted NO
)

type Participant struct {
    state      ParticipantState
    txnLog     *TransactionLog
    coordinator *CoordinatorClient
}

func (p *Participant) HandlePrepare(txn Transaction) VoteResponse {
    // Execute transaction operations (don't commit yet)
    if err := p.execute(txn); err != nil {
        p.state = StateAborted
        return VoteNo
    }

    // Acquire locks
    if err := p.acquireLocks(txn); err != nil {
        p.state = StateAborted
        return VoteNo
    }

    // Write prepare record (durable!)
    p.txnLog.WritePrepare(txn.ID)
    p.state = StatePrepared
    return VoteYes
}

func (p *Participant) HandleCommit(txnID string) {
    if p.state != StatePrepared {
        return // Invalid state transition
    }

    // Commit the transaction
    p.commitTransaction(txnID)

    // Write commit record
    p.txnLog.WriteCommit(txnID)

    // Release locks
    p.releaseLocks(txnID)

    p.state = StateCommitted
}

func (p *Participant) Recover() {
    // On startup, check for in-doubt transactions
    for _, txnID := range p.txnLog.GetPreparedTransactions() {
        // Ask coordinator for the decision
        decision := p.coordinator.GetDecision(txnID)
        if decision == Commit {
            p.HandleCommit(txnID)
        } else {
            p.HandleAbort(txnID)
        }
    }
}
```

**The Blocking Problem**

The fatal flaw of 2PC is blocking. If the coordinator fails after sending `PREPARE` but before sending the decision:

```
Coordinator                 Participant A         Participant B
    │                            │                     │
    │ ─── PREPARE ──────────────►│                     │
    │ ─── PREPARE ─────────────────────────────────────►│
    │                            │                     │
    │ ◄── VOTE_YES ──────────────│                     │
    │ ◄── VOTE_YES ────────────────────────────────────│
    │                            │                     │
    ✗ (Coordinator crashes)      │                     │
                                 │                     │
    Participants:                │                     │
    - Voted YES                  │                     │
    - Holding locks              │                     │
    - Don't know decision        │                     │
    - Can't commit or abort!     │                     │
                                 │                     │
    Must wait for coordinator recovery. Indefinitely.
```

Participants in the prepared state can't proceed. They can't commit (maybe others voted NO). They can't abort (maybe coordinator decided to commit). They're stuck holding locks, blocking other transactions.

**Mitigations**:
1. **Replicate the coordinator**: Use Paxos/Raft for the coordinator. If the leader fails, a new one takes over with the decision log.
2. **Timeouts with heuristic decisions**: After a long timeout, participant can heuristically decide (risky might cause inconsistency).
3. **Cooperative termination**: Participants ask each other about the decision. If any is committed/aborted, follow suit. If all are prepared, still stuck.

**Latency**

2PC requires at minimum:
- 1 RTT: Coordinator → Participants (PREPARE)
- 1 RTT: Participants → Coordinator (VOTE)
- 1 RTT: Coordinator → Participants (COMMIT)
- Plus disk fsyncs for logging

Cross-datacenter: 100ms RTT × 3 = 300ms minimum per transaction. With disk fsyncs (5-10ms each), even same-datacenter transactions add 30-50ms.

### Three-Phase Commit (3PC)

3PC attempts to solve the blocking problem by adding a phase. The intuition: before committing, tell everyone that we're about to commit. If the coordinator fails, participants can look at each other's state.

**Phase 1: CanCommit**

Same as 2PC Phase 1. Coordinator asks "can you commit?" Participants vote.

**Phase 2: PreCommit**

If all voted YES:
1. Coordinator sends `PRE_COMMIT` to all participants
2. Participants acknowledge, enter pre-committed state

This phase announces: "Everyone agreed. We're going to commit."

**Phase 3: DoCommit**

Coordinator sends `COMMIT`. Participants commit.

**Why It Helps (Sometimes)**

If coordinator fails after Phase 2:
- All participants know everyone voted YES (they received PRE_COMMIT)
- They can elect a new coordinator and proceed to commit

If coordinator fails in Phase 1:
- No one received PRE_COMMIT
- Participants can safely abort

**Why It Fails (Network Partitions)**

```
Coordinator sends PRE_COMMIT:
  - Participant A receives it, enters pre-committed state
  - Participant B doesn't receive it (network partition)

Coordinator crashes.

Participant A: "I'm pre-committed, we should commit"
Participant B: "I never got PRE_COMMIT, we should abort"

INCONSISTENT! A commits, B aborts.
```

3PC assumes that if you can't reach a node, it has failed. In reality, network partitions make nodes unreachable but still operational. They might be making different decisions on opposite sides of the partition.

**3PC is rarely used in practice**. The complexity isn't worth the marginal improvement over 2PC. Modern systems either use replicated 2PC (eliminating coordinator SPOF) or Sagas (accepting eventual consistency).

### The Saga Pattern

Sagas take a fundamentally different approach. Instead of trying to make multiple operations atomic, accept that they're not. Execute them as a sequence of local transactions, each committing immediately. If a later step fails, run compensating transactions to undo earlier steps.

```
Saga: Place Order

T1: Create order record (status: PENDING)
    Compensation C1: Delete order record

T2: Reserve inventory
    Compensation C2: Release inventory

T3: Charge payment
    Compensation C3: Refund payment

T4: Update order status to CONFIRMED
    Compensation C4: Update order status to CANCELLED
```

**Happy Path**

```
Execute: T1 → T2 → T3 → T4
All succeed. Order placed.
```

**Failure at T3**

```
Execute: T1 ✓ → T2 ✓ → T3 ✗ (payment failed)

Compensate: C2 (release inventory) → C1 (delete order)

Saga aborted. Effects undone.
```

**Key Properties**:
- **No distributed locks**: Each Ti commits immediately. No waiting.
- **Eventually consistent**: Between Ti and Ti+1, system is inconsistent (some steps done, others not).
- **Compensation required**: Every Ti needs a compensating Ci.
- **Best effort undo**: Compensations might fail too. Need retry logic.

**Orchestration vs. Choreography**

**Orchestration**: A central saga orchestrator coordinates the sequence.

```
┌─────────────────────────────────────────────────────────────────────┐
│                         SAGA ORCHESTRATOR                           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│    ┌──────────────┐                                                │
│    │ Orchestrator │                                                │
│    │              │                                                │
│    │ Current step:│                                                │
│    │ T2 (Reserve) │                                                │
│    └──────┬───────┘                                                │
│           │                                                        │
│     ┌─────┴────────┬─────────────┬─────────────┐                  │
│     │              │             │             │                  │
│     ▼              ▼             ▼             ▼                  │
│ ┌────────┐   ┌──────────┐  ┌─────────┐  ┌──────────┐             │
│ │ Order  │   │Inventory │  │ Payment │  │ Shipping │             │
│ │Service │   │ Service  │  │ Service │  │ Service  │             │
│ └────────┘   └──────────┘  └─────────┘  └──────────┘             │
│                                                                     │
│ Orchestrator:                                                      │
│ 1. Call Order Service: Create order                               │
│ 2. Call Inventory Service: Reserve stock                          │
│ 3. Call Payment Service: Charge card                              │
│ 4. Call Shipping Service: Schedule shipment                       │
│ 5. If any fails: Run compensations in reverse order              │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

Pros:
- Centralized logic, easy to understand
- Simple to add monitoring and retries
- Clear ownership of saga state

Cons:
- Orchestrator is a potential SPOF (though can be replicated)
- Services coupled to orchestrator's commands

**Choreography**: Services react to events and emit their own events.

```
┌─────────────────────────────────────────────────────────────────────┐
│                      EVENT-DRIVEN CHOREOGRAPHY                       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│                         ┌─────────────────┐                        │
│                         │   Message Bus   │                        │
│                         │   (Kafka, etc)  │                        │
│                         └────────┬────────┘                        │
│                                  │                                  │
│     ┌────────────────────────────┼────────────────────────────┐    │
│     │                            │                            │    │
│     ▼                            ▼                            ▼    │
│ ┌────────────┐            ┌──────────────┐            ┌──────────┐│
│ │   Order    │            │  Inventory   │            │ Payment  ││
│ │  Service   │            │   Service    │            │ Service  ││
│ │            │            │              │            │          ││
│ │ Listens:   │            │ Listens:     │            │ Listens: ││
│ │ OrderReq   │            │ OrderCreated │            │ Reserved ││
│ │            │            │              │            │          ││
│ │ Publishes: │            │ Publishes:   │            │ Publishes││
│ │ OrderCreated│           │ StockReserved│            │ Charged  ││
│ │            │            │ OR OutOfStock│            │ OR Failed││
│ └────────────┘            └──────────────┘            └──────────┘│
│                                                                     │
│ Flow:                                                              │
│ 1. Client → OrderRequested                                        │
│ 2. Order Service → OrderCreated                                   │
│ 3. Inventory Service → StockReserved (or OutOfStock)              │
│ 4. Payment Service → Charged (or ChargeFailed)                    │
│ 5. On failure events, services listen and compensate              │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

Pros:
- Services fully decoupled
- No central coordinator SPOF
- Natural fit for event sourcing

Cons:
- Hard to understand the full flow
- Difficult to debug (events scattered across services)
- Implicit coupling through event schemas
- Can become spaghetti with complex sagas

**Compensation Challenges**

Not all operations can be compensated:
- **Sent emails**: Can't unsend. Can send a "please ignore" follow-up.
- **Shipped physical items**: Can request return, but item is in transit.
- **Notifications to external systems**: May not have an "undo" API.

For non-compensatable actions, order matters:
```
WRONG:
T1: Charge payment
T2: Reserve inventory (might fail, can't uncharged easily)

BETTER:
T1: Reserve inventory
T2: Charge payment
(If payment fails, release inventory is straightforward)
```

Put non-compensatable or hard-to-compensate actions last.

**Compensations Can Fail**

What if the compensation fails?

```
T1: Create order ✓
T2: Reserve inventory ✓
T3: Charge payment ✗

Compensate:
C2: Release inventory ✓
C1: Delete order ✗ (database timeout)

Now what?
```

Options:
1. **Retry with backoff**: Most failures are transient. Retry C1.
2. **Dead letter queue**: After max retries, put compensation request in a DLQ for manual intervention.
3. **At-least-once semantics**: Compensations must be idempotent. Running C1 twice is safe.
4. **Human escalation**: Some failures need a human to fix.

```go
func (s *SagaOrchestrator) ExecuteWithCompensation(saga *Saga) error {
    var completedSteps []Step

    for _, step := range saga.Steps {
        if err := step.Execute(); err != nil {
            // Step failed, run compensations
            for i := len(completedSteps) - 1; i >= 0; i-- {
                comp := completedSteps[i].Compensation
                if err := s.runWithRetry(comp, 3); err != nil {
                    // Compensation failed after retries
                    s.sendToDeadLetterQueue(saga.ID, comp, err)
                }
            }
            return err
        }
        completedSteps = append(completedSteps, step)
    }
    return nil
}

func (s *SagaOrchestrator) runWithRetry(comp Compensation, maxRetries int) error {
    for attempt := 0; attempt < maxRetries; attempt++ {
        if err := comp.Execute(); err == nil {
            return nil
        }
        time.Sleep(time.Duration(1<<attempt) * time.Second) // Exponential backoff
    }
    return errors.New("compensation failed after retries")
}
```

### Idempotency: Making Operations Safe to Retry

Both 2PC and Sagas require retries. Retries are only safe if operations are idempotent executing them multiple times has the same effect as executing once.

**Idempotency Keys**

```
POST /payments
{
  "idempotency_key": "order-123-payment-v1",
  "amount": 500,
  "currency": "USD"
}
```

The server:
1. Checks if this idempotency key was seen before
2. If yes, return the previous result (don't charge again)
3. If no, process the payment and store the result keyed by idempotency key

```go
func (s *PaymentService) Charge(req ChargeRequest) (*ChargeResponse, error) {
    // Check for existing result
    if result, ok := s.idempotencyStore.Get(req.IdempotencyKey); ok {
        return result, nil // Return cached result
    }

    // Process payment
    resp, err := s.processPayment(req)
    if err != nil {
        return nil, err
    }

    // Store result for future requests
    s.idempotencyStore.Set(req.IdempotencyKey, resp, 24*time.Hour)

    return resp, nil
}
```

**Natural Idempotency**

Some operations are naturally idempotent:
- `SET user_name = 'Alice'` (running twice gives same result)
- `DELETE FROM orders WHERE id = 123` (second delete is a no-op)

Some are not:
- `UPDATE accounts SET balance = balance - 100` (each run decrements)
- `INSERT INTO orders (...)` (each run creates new order)

For non-idempotent operations, use version checks or unique constraints:
```sql
-- Instead of:
UPDATE accounts SET balance = balance - 100 WHERE id = 1;

-- Use:
UPDATE accounts
SET balance = balance - 100, version = version + 1
WHERE id = 1 AND version = 5;  -- Expected version

-- If version doesn't match, someone else modified it.
-- Retry with new version or fail.
```

### Modern Distributed Databases

Modern distributed databases like Spanner and CockroachDB implement distributed transactions with ACID guarantees by combining several techniques:

**Replicated Coordinator**

The coordinator isn't a single node it's a Paxos or Raft group. If the leader fails, a new leader takes over with the full transaction log.

```
┌─────────────────────────────────────────────────────────────────────┐
│                    REPLICATED 2PC (SPANNER/COCKROACHDB)             │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│   Coordinator Group (Raft)          Participant Group A (Raft)     │
│   ┌───────────────────────┐        ┌───────────────────────┐       │
│   │  Leader │ Follower    │        │  Leader │ Follower    │       │
│   │    A1   │    A2, A3   │        │    B1   │    B2, B3   │       │
│   │         │             │        │         │             │       │
│   │ Txn log │ Replicated  │        │ Txn log │ Replicated  │       │
│   │         │             │        │         │             │       │
│   └─────────┼─────────────┘        └─────────┼─────────────┘       │
│             │                                │                      │
│             │ PREPARE ─────────────────────► │                      │
│             │ ◄─────────────────── VOTE_YES  │                      │
│             │                                │                      │
│             │ (Coordinator logs COMMIT via Raft before sending)    │
│             │                                │                      │
│             │ COMMIT ──────────────────────► │                      │
│             │                                │                      │
│   If A1 fails, A2 becomes leader with full log. No blocking.      │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

**Timestamp Ordering (Spanner)**

Spanner uses TrueTime to assign globally-ordered timestamps to transactions. Combined with 2PC, this provides serializable isolation across the entire database.

**Parallel Commits (CockroachDB)**

CockroachDB optimizes 2PC by writing a "transaction record" to the first participant's range. Other participants can read this record to determine the transaction's fate without waiting for the coordinator.

---

## 🏗️ Architecture

Here's how distributed transactions fit into a microservices architecture:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    DISTRIBUTED TRANSACTION ARCHITECTURE                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    API GATEWAY / ORCHESTRATOR                         │  │
│  │                                                                       │  │
│  │    For Saga Orchestration:                                           │  │
│  │    ┌────────────────────────────────────────────────────────────┐   │  │
│  │    │ Saga Orchestrator (Temporal, Step Functions, or custom)    │   │  │
│  │    │                                                            │   │  │
│  │    │ - Maintains saga state (current step, completed steps)    │   │  │
│  │    │ - Handles retries with exponential backoff                │   │  │
│  │    │ - Triggers compensations on failure                       │   │  │
│  │    │ - Persists state for crash recovery                       │   │  │
│  │    │                                                            │   │  │
│  │    └────────────────────────────────────────────────────────────┘   │  │
│  │                                                                       │  │
│  └────────────────────────────┬─────────────────────────────────────────┘  │
│                               │                                             │
│              ┌────────────────┼────────────────┐                           │
│              │                │                │                           │
│              ▼                ▼                ▼                           │
│  ┌───────────────────┐ ┌───────────────────┐ ┌───────────────────┐        │
│  │   ORDER SERVICE   │ │ INVENTORY SERVICE │ │  PAYMENT SERVICE  │        │
│  │                   │ │                   │ │                   │        │
│  │ Local DB          │ │ Local DB          │ │ External Payment  │        │
│  │ ┌───────────────┐ │ │ ┌───────────────┐ │ │ Gateway           │        │
│  │ │ Orders table  │ │ │ │ Inventory     │ │ │                   │        │
│  │ │               │ │ │ │ Reservations  │ │ │ Idempotency store │        │
│  │ │ Idempotency   │ │ │ │               │ │ │ ┌───────────────┐ │        │
│  │ │ tokens table  │ │ │ │ Idempotency   │ │ │ │ Key → Result  │ │        │
│  │ └───────────────┘ │ │ │ tokens table  │ │ │ └───────────────┘ │        │
│  │                   │ │ └───────────────┘ │ │                   │        │
│  │ Operations:       │ │                   │ │ Operations:       │        │
│  │ - CreateOrder     │ │ Operations:       │ │ - ChargeCard      │        │
│  │ - CancelOrder     │ │ - ReserveStock    │ │ - RefundCard      │        │
│  │   (compensation)  │ │ - ReleaseStock    │ │   (compensation)  │        │
│  │                   │ │   (compensation)  │ │                   │        │
│  └───────────────────┘ └───────────────────┘ └───────────────────┘        │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                      EVENT BUS (Kafka)                                │  │
│  │                                                                       │  │
│  │  For choreography or hybrid approaches:                              │  │
│  │                                                                       │  │
│  │  Topics:                                                             │  │
│  │  - order.created                                                     │  │
│  │  - order.cancelled                                                   │  │
│  │  - inventory.reserved                                                │  │
│  │  - inventory.released                                                │  │
│  │  - payment.charged                                                   │  │
│  │  - payment.failed                                                    │  │
│  │  - payment.refunded                                                  │  │
│  │                                                                       │  │
│  │  Saga state can also be event-sourced from these events.            │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                      DEAD LETTER QUEUE                                │  │
│  │                                                                       │  │
│  │  For failed compensations and unrecoverable errors:                  │  │
│  │                                                                       │  │
│  │  - Failed compensation attempts after max retries                    │  │
│  │  - Alerts to operations team                                         │  │
│  │  - Manual intervention workflow                                      │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Approach | Consistency | Availability | Latency | Complexity |
|----------|-------------|--------------|---------|------------|
| **2PC** | Strong (ACID) | Low (blocking) | High (2+ RTT) | Medium |
| **3PC** | Strong | Medium | Higher (3 RTT) | High |
| **Saga** | Eventual | High | Low-Medium | Medium-High |
| **Replicated 2PC** | Strong | High | High | High |

**Decision Framework**:

1. **Need ACID across services?** → Replicated 2PC (Spanner, CockroachDB) or accept the blocking risk of traditional 2PC

2. **Can tolerate eventual consistency?** → Saga pattern. Most business workflows can handle temporary inconsistency if users are informed ("Order processing, please wait").

3. **Long-running transactions (hours/days)?** → Saga is the only viable option. 2PC can't hold locks that long.

4. **Cross-organization transactions?** → Saga. You can't run 2PC with systems you don't control.

5. **Simple compensations possible?** → Saga works well. If compensations are complex or impossible (physical shipments, external notifications), design around it.

---

## 📝 Summary

Distributed transactions coordinate commits across multiple systems. The fundamental challenge is atomicity either all operations commit or none do when each system has its own independent commit.

**Two-Phase Commit (2PC)** provides atomicity through a voting protocol. In Phase 1 (Prepare), the coordinator asks participants to vote. In Phase 2 (Commit/Abort), the coordinator sends the decision. The critical flaw is blocking: if the coordinator fails after prepare, participants are stuck holding locks indefinitely.

**Three-Phase Commit (3PC)** adds a pre-commit phase, allowing participants to coordinate among themselves if the coordinator fails. But it fails under network partitions different sides of the partition may make different decisions. 3PC is rarely used.

**Saga Pattern** abandons atomicity for availability. A saga is a sequence of local transactions, each committing immediately. If a step fails, compensating transactions undo earlier steps. Sagas are eventually consistent there's a window of inconsistency but no distributed locks are held. Sagas can use orchestration (central coordinator) or choreography (event-driven).

**Modern distributed databases** (Spanner, CockroachDB) use replicated 2PC: the coordinator is a Paxos/Raft group, eliminating the single point of failure. This provides ACID across partitions within the database, but not across independent services.

**Idempotency** is essential for both approaches. Retries are inevitable; operations must be safe to execute multiple times. Use idempotency keys, version checks, or natural idempotency.

Choose based on your requirements: 2PC for strong consistency in tightly-coupled systems, Sagas for high availability in microservices, replicated 2PC for distributed databases.

---

## ❓ Questions to Think About

1. **Your order service uses a saga: CreateOrder → ReserveInventory → ChargePayment → SendConfirmation. The payment fails. How do you handle the confirmation email that was already sent?**

   This highlights that ordering matters. Email sending should be last it's non-compensatable (can't unsend). Better saga order: CreateOrder → ReserveInventory → ChargePayment → SendConfirmation. If payment fails, you haven't sent the email yet. But what if SendConfirmation fails after payment succeeds? You've charged but not notified. Solution: payment success triggers an async notification job that retries until success. The saga completes when payment succeeds; notification is best-effort with retries.

2. **A participant votes YES in 2PC, but the coordinator's COMMIT message is lost due to network failure. What happens?**

   The participant is in the "prepared" state, holding locks. It doesn't know the decision. It must ask the coordinator (or wait for the coordinator to retry COMMIT). If the coordinator crashed, the participant is stuck indefinitely. This is the classic blocking problem. Mitigations: replicate the coordinator, implement cooperative termination (participants ask each other), or set a long timeout and heuristically decide (risky might cause inconsistency).

3. **You're building a ride-sharing app. A ride involves: matching driver, charging rider, crediting driver. Design the transaction strategy.**

   This is a saga scenario. Steps: ReserveDriver → AuthorizePayment → CompleteRide (transfers payment to driver). Compensations: ReleaseDriver → CancelAuthorization. Ordering: put payment authorization before ride completion (can cancel auth, can't un-complete ride). Edge case: what if ride completes but payment fails? The driver already drove. Options: (1) always authorize payment before driver accepts, (2) absorb the loss (cost of business), (3) pursue debt collection. Real ride-sharing apps use strategy 1 with real-time payment holds.

4. **Your saga orchestrator crashes mid-saga. Orders 1 and 2 have been executed, compensation 2 is in progress, compensation 1 hasn't started. How do you recover?**

   The orchestrator must persist its state durably. On crash, it restores state: "Saga X: steps completed [1,2], compensating, compensation 2 in progress, compensation 1 pending." It retries compensation 2 (must be idempotent), then runs compensation 1. Tools like Temporal persist saga state automatically with exactly-once semantics. If you build your own, use a reliable database and design for idempotent retries.

5. **2PC participant A votes YES. Participant B votes NO. What happens to A?**

   The coordinator decides ABORT (any NO = abort). It sends ABORT to both A and B. A releases its locks and rolls back. Key insight: voting YES means "I can commit if told to," not "I will commit." The participant commits only when it receives COMMIT. Voting YES obligates it to wait for the decision and hold locks in the meantime.

6. **You use choreography for your saga. Service A publishes OrderCreated. Service B listens but is down for 2 hours. What happens?**

   This tests understanding of message queue semantics. If using Kafka (or similar durable messaging), the message is retained. When B recovers, it consumes OrderCreated and processes it, 2 hours late. This is usually fine for eventual consistency. But if there's a timeout ("process within 1 hour or cancel"), you need additional logic: maybe a separate "saga timeout" service that publishes OrderCancelled after 1 hour, and B ignores stale OrderCreated if OrderCancelled was already published.

7. **Spanner uses 2PC but claims high availability. How does it avoid the blocking problem?**

   Spanner's 2PC coordinator is a Paxos group. If the coordinator leader fails, Paxos elects a new leader that has the full transaction log. The new leader sends the decision (COMMIT or ABORT) to participants. Participants are also Paxos groups, so they don't lose prepared state on crash. The combination of replicated coordinators and participants means 2PC's blocking problem is eliminated there's always a living node that knows the decision.

8. **Your saga charges a credit card in step 3. In step 5, something fails, and you need to compensate. But the credit card refund takes 5-7 business days. What's the user experience?**

   This highlights the visibility of eventual consistency. The user sees "Order cancelled" immediately, but the refund is pending. Solutions: (1) show "Refund pending, 5-7 days" in the UI, (2) issue store credit immediately while waiting for actual refund, (3) use payment authorization instead of capture authorization can be released instantly, capture triggers the refund process. Option 3 is preferred: authorize payment at order start, capture only at fulfillment.

9. **Why doesn't 2PC use consensus (Paxos/Raft) among participants to decide commit/abort if the coordinator fails?**

   They can, but it doesn't fully solve the problem. If all participants are in PREPARED state, they know everyone voted YES, and they could use consensus to decide COMMIT. But if some participants haven't voted yet (coordinator crashed during PREPARE), the surviving participants don't know if the missing participant would have voted YES or NO. They can't proceed. The fundamental issue is that consensus can't create information that doesn't exist the missing participant's vote is unknown.

10. **Your team is debating: use a distributed database with built-in transactions (CockroachDB) or use separate databases per service with Sagas. What factors drive the decision?**

    Key factors: (1) **Consistency requirements**: Strong consistency everywhere → CockroachDB. Eventual consistency acceptable → Sagas. (2) **Team expertise**: Operating CockroachDB requires different skills than implementing Sagas. (3) **Heterogeneity**: If services use different storage (Postgres, MongoDB, Elasticsearch), CockroachDB can't span them Sagas are required. (4) **Latency**: CockroachDB cross-region transactions have higher latency than local Saga steps. (5) **Complexity**: CockroachDB hides transaction complexity; Sagas expose it (compensations, idempotency). (6) **Vendor lock-in**: CockroachDB is a specific choice; Sagas work with any services.

---

**Next Module**: Kafka Deep Dive understanding Apache Kafka's architecture, partitioning, consumer groups, exactly-once semantics, and how it enables reliable event-driven architectures.
