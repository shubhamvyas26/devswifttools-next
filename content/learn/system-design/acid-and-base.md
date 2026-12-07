---
title: ACID and BASE
summary: >-
  The two consistency philosophies: ACID's atomicity, consistency,
  isolation and durability, and BASE's basically available, soft state,
  eventually consistent, with what each costs and how to choose per
  feature rather than per company.
status: published
updated: '2026-12-07'
level: beginner
---
## The like count and the bank balance

A social app showed a post's like count. Sometimes it said 1,203 on one phone and 1,201 on another for a few seconds. Nobody cared. The same company's wallet showed a user ₹500 on one screen and ₹100 on the next because a payment was half-applied. That was an incident, a refund and a regulator's question. The difference isn't the technology; it's what being briefly wrong costs.

ACID and BASE are two answers to "how correct must the data be, and when?"

## ACID

ACID describes what a transactional database promises for a [transaction](/learn/system-design/transactions):

- **Atomicity:** all of the transaction's changes happen, or none do. Debiting one account and crediting another can't half-happen.
- **Consistency:** a transaction moves the data from one valid state to another. Constraints you declared (balance ≥ 0, every order has a customer) still hold afterwards. The database enforces declared rules; the rest is up to your code.
- **Isolation:** concurrent transactions don't see each other's partial work. How strictly depends on the isolation level.
- **Durability:** once committed, it survives a crash or power loss.

PostgreSQL, MySQL, Oracle and SQL Server are ACID databases, and so, within their limits, are distributed SQL systems like Spanner and CockroachDB.

## BASE

As systems spread data across many machines and regions, keeping every copy in lockstep costs latency and availability. BASE describes the looser alternative many NoSQL systems chose:

- **Basically available:** the system answers, even during failures, possibly with older data.
- **Soft state:** copies may differ for a while, even with no new writes, while replication catches up.
- **Eventually consistent:** if writes stop, all copies converge to the same value.

![Sequence diagram contrasting the two: in the ACID path, a write to the primary commits and every later read sees it; in the BASE path, a write lands on replica A and returns at once, a read from replica B shortly after still returns the old value, and after replication both replicas return the new value](/diagrams/system-design/acid-base.svg)

Cassandra, DynamoDB (by default), and DNS behave this way. "Eventually" is usually milliseconds, but there's no hard bound during failures.

## Comparing them

| | ACID | BASE |
|---|---|---|
| A read after a write | Sees it | May not, briefly |
| During a network partition | May refuse requests to stay correct | Keeps answering, possibly stale |
| Scaling | Harder across machines and regions | Easier |
| Application code | Simpler: the database prevents anomalies | Must tolerate stale reads, duplicates and conflicts |

They aren't strict opposites, and the line has blurred: MongoDB and DynamoDB now offer multi-document transactions, and distributed SQL gives ACID across regions at the cost of write latency.

## Choosing per feature

Decide for each piece of data, not for the whole company:

- **Money, inventory, bookings, permissions:** ACID. Overselling a seat or double-spending a balance costs real money.
- **Likes, view counts, feeds, recommendations, presence:** BASE is fine. Slightly stale is invisible.
- **Mixed systems** keep the source of truth in an ACID store and publish changes to eventually consistent read models, caches and search indexes.

When you choose BASE, design for it: make updates idempotent, decide how conflicts resolve, and tell users the truth ("processing") rather than showing a final state too early. [CAP and PACELC](/learn/system-design/cap-and-pacelc) explains why this trade-off can't be avoided in distributed systems.

## Questions interviewers ask

1. **What does each letter of ACID mean?** Atomicity (all or nothing), consistency (rules still hold), isolation (no partial views of concurrent work), durability (committed means kept).
2. **What does eventual consistency promise?** If writes stop, all replicas converge to the same value; it doesn't say how soon.
3. **Would you use an eventually consistent store for a wallet balance?** No; use ACID transactions for money and use eventual consistency only for derived views.
4. **Isn't the C in ACID the same as the C in CAP?** No; ACID's C means constraints hold, while CAP's C means every read sees the latest write.
5. **How do you handle stale reads in a BASE system?** Design the UI and code to tolerate them, route critical reads to the leader, and make writes idempotent.
