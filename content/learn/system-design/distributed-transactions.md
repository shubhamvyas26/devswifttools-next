---
title: Distributed transactions
summary: >-
  How to make a change that spans several databases all-or-nothing:
  a runnable example of the problem, two-phase commit and why it blocks,
  three-phase commit, and sagas with compensating actions, choreography
  and orchestration.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Money that left one database and never arrived

Two accounts live in two separate database files: one bank's and another's. A transfer debits one and credits the other. If the program crashes between the two steps, what's left? Run it:

```python
import os, sqlite3, tempfile

d = tempfile.mkdtemp()
for name, balance in (("bank_a", 500), ("bank_b", 0)):
    db = sqlite3.connect(os.path.join(d, name + ".db"))
    db.execute("create table accounts (id integer primary key, balance integer)")
    db.execute("insert into accounts values (1, ?)", (balance,)); db.commit(); db.close()

def balances():
    a = sqlite3.connect(os.path.join(d, "bank_a.db")).execute("select balance from accounts").fetchone()[0]
    b = sqlite3.connect(os.path.join(d, "bank_b.db")).execute("select balance from accounts").fetchone()[0]
    return a, b

# Two separate local transactions, and a crash in between
a = sqlite3.connect(os.path.join(d, "bank_a.db"))
with a:
    a.execute("update accounts set balance = balance - 200")
# ... the process dies here, before bank_b is credited ...
print(balances())  # (300, 0): 200 has vanished

# One transaction spanning both databases
a.execute("update accounts set balance = 500"); a.commit()
db = sqlite3.connect(os.path.join(d, "bank_a.db"))
db.execute("attach database ? as bank_b", (os.path.join(d, "bank_b.db"),))
try:
    with db:  # commits both files together, or rolls both back
        db.execute("update main.accounts set balance = balance - 200")
        db.execute("update bank_b.accounts set balance = balance + 200")
        raise RuntimeError("crash before commit")
except RuntimeError:
    pass
print(balances())  # (500, 0): both changes rolled back together

with db:
    db.execute("update main.accounts set balance = balance - 200")
    db.execute("update bank_b.accounts set balance = balance + 200")
print(balances())  # (300, 200): both committed together
```

Each local transaction was correct on its own. Nothing made the two succeed or fail together. The second half fixed it because SQLite can commit several database files on one machine as one unit: its documentation says "Transactions involving multiple attached databases are atomic", as long as the main database isn't in memory and the journal mode isn't WAL ([SQLite docs](https://www.sqlite.org/lang_attach.html)).

That trick works on one computer. When the databases are on different machines, connected by a network that can fail, you need a distributed transaction.

## What a distributed transaction is

A distributed transaction is a set of operations on data in two or more databases that must succeed or fail as a unit. Usually the databases are on separate machines connected by a network, but, as above, they can be on one server.

## Why we need them

A [transaction](/learn/system-design/transactions) in one database is ACID: the database alone decides to commit or roll back. When the change spans several databases, each can only decide for itself, so something must coordinate them so that every database commits, or every one aborts and the whole change rolls back.

Two families of solutions follow: protocols that make the databases commit together (two-phase and three-phase commit), and sagas, which accept that each step commits on its own and undo earlier steps if a later one fails.

## Two-phase commit

Two-phase commit (2PC) is a protocol in which a **coordinator** gets every participating database to agree on whether to commit or abort. It handles many kinds of temporary failure, which is why it's widely used. It doesn't handle every combination of failures, and in rare cases a person has to step in to resolve the outcome.

![Sequence diagram of two-phase commit: the coordinator asks each participant to prepare; each writes its changes durably and votes yes; once all vote yes the coordinator records the decision and tells every participant to commit, and they commit and acknowledge; if any had voted no, the coordinator would tell all of them to roll back](/diagrams/prep/distributed-transactions/2pc.svg)

### Phases

1. **Prepare:** the coordinator asks each participant whether it can commit. Each does the work, makes it durable without committing, keeps its locks, and votes yes or no. Unless every participant votes yes, the transaction is aborted.
2. **Commit:** if every participant said yes, the coordinator records the decision and tells them all to commit. If any said no, or didn't answer, it tells them all to roll back.

### Problems

- **A participant crashes.** Before voting, the coordinator aborts the transaction. After voting yes, the participant must, on restart, ask the coordinator what was decided.
- **The coordinator crashes.** This is the serious one. A participant that voted yes can't commit on its own, since another participant may have voted no, and can't abort on its own, since the coordinator may have decided to commit. It waits, holding its locks, until the coordinator returns.
- **It's a blocking protocol**, for that reason. It's also slow: several network round trips and disk writes per transaction, with locks held throughout.
- **Every participant must support it.** Databases do, through the XA standard; payment gateways and third-party APIs don't.

2PC is used inside systems that control all the participants, such as distributed SQL databases, which make the coordinator itself highly available with a consensus protocol.

## Three-phase commit

Three-phase commit (3PC) splits 2PC's commit phase in two, to deal with the blocking problem.

### Phases

1. **Prepare:** the same as in 2PC.
2. **Pre-commit:** once everyone has voted yes, the coordinator sends a pre-commit message, and every participant acknowledges it. If a participant doesn't receive it in time, the transaction is aborted.
3. **Commit:** the same as in 2PC.

### Why the pre-commit phase helps

- A participant that has received pre-commit knows **every** participant finished the prepare phase, so the decision can only be commit.
- Every phase can now time out, so participants don't wait forever for a coordinator that has disappeared.

The catch: 3PC assumes machines fail by crashing and messages arrive in bounded time. When the network partitions, the two sides can time out into different decisions, one committing and one aborting. That's why 3PC is rarely used in practice.

## Sagas

A saga is a sequence of local transactions, each in its own service and database, each committed on its own. Each one updates its database and publishes a message or event that triggers the next. If a step fails, for example because it would break a business rule, the saga runs **compensating transactions** that undo the changes the earlier steps made, in reverse order. The idea comes from a 1987 paper by Hector Garcia-Molina and Kenneth Salem ([*Sagas*](https://www.cs.cornell.edu/andru/cs711/2002fa/reading/sagas.pdf)).

![Flowchart of a booking saga: charge the card, book the flight, book the hotel; when booking the hotel fails, the saga compensates by cancelling the flight and then refunding the card, and the order ends as cancelled with the customer notified](/diagrams/prep/distributed-transactions/saga.svg)

### Coordination

- **Choreography:** each service listens for the previous step's event and publishes its own. There's no central component, but the flow is spread across services and hard to follow.
- **Orchestration:** an orchestrator tells each participant which local transaction to run next, and records progress. The flow is easy to follow and monitor; the orchestrator is one more thing to build and run.

### Problems

- **Hard to debug**, because one business action is spread over several services and messages.
- **Cyclic dependencies** can creep in between services that trigger each other, especially with choreography.
- **No isolation.** Other users can see the in-between state, such as a flight booked before the hotel step fails. Mark records "pending" and don't act on them until the saga finishes.
- **Hard to test**, since a realistic test needs every participating service running.
- **Compensations aren't rollbacks.** A refund is a new transaction the customer sees, and an email already sent can't be unsent. Put the steps hardest to undo last.
- **Every step and compensation must be idempotent**, because messages get retried. Persist the saga's progress so a crashed orchestrator can resume.

## Choosing

| | 2PC | Saga |
|---|---|---|
| Consistency | Atomic | Eventually consistent, with compensation |
| Isolation | Yes, through locks | No |
| When the coordinator fails | Participants block | Each step is independent |
| Works with third-party APIs | No | Yes |
| Typical home | Inside one database product | Across microservices and outside systems |

Across services and external APIs, the answer is almost always a saga, together with the outbox pattern so that each step's database change and its event are published together. The [saga deep dive](/learn/distributed-systems/saga-pattern) and [distributed transactions deep dive](/learn/distributed-systems/distributed-transactions) have runnable code.

## Questions interviewers ask

1. **Why does two-phase commit block?** A participant that voted yes can neither commit nor abort on its own until it hears the coordinator's decision.
2. **What does three-phase commit add, and why isn't it used much?** A pre-commit phase and timeouts; it can still reach inconsistent decisions under a network partition.
3. **How does a saga undo a step?** With a compensating transaction, a new action that reverses the earlier one's effect.
4. **Choreography or orchestration?** Orchestration for flows with many steps that you need to monitor; choreography for short, simple chains.

## Sources

- SQLite, [ATTACH DATABASE](https://www.sqlite.org/lang_attach.html)
- Hector Garcia-Molina and Kenneth Salem, [Sagas](https://www.cs.cornell.edu/andru/cs711/2002fa/reading/sagas.pdf), SIGMOD 1987
