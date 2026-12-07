---
title: ACID and BASE
summary: >-
  The two consistency models behind most databases: what atomicity,
  consistency, isolation and durability guarantee, what basically
  available, soft state and eventual consistency mean, and how to choose
  between them for each kind of data.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## The shopping cart that never refused a write

When Amazon designed Dynamo, the storage system behind its shopping cart, it set an unusual priority. In the words of its 2007 paper, "customers should be able to view and add items to their shopping cart even if disks are failing, network routes are flapping, or data centers are being destroyed by tornados" ([DeCandia et al., SOSP 2007](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf)).

So Dynamo accepted writes even when copies of a cart couldn't reach each other, and merged the differing versions later. The paper is honest about the price: "Using this reconciliation mechanism, an 'add to cart' operation is never lost. However, deleted items can resurface."

For a shopping cart, an item that comes back after you removed it is a small annoyance, and a cart that refuses to add items loses sales. For a bank balance, the same trade would be unacceptable. ACID and BASE are names for the two sides of that choice.

## ACID

ACID stands for atomicity, consistency, isolation and durability: the guarantees a database gives for a [transaction](/learn/system-design/transactions), so that data stays correct while it's being changed. Relational databases provide them.

- **Atomic:** every operation in a transaction succeeds, or all of them are rolled back. Debiting one account and crediting another can't half-happen.
- **Consistent:** a transaction moves the data from one valid state to another. The rules you declared, such as "balance can't go below zero" or "every order has a customer", still hold afterwards. The database enforces the rules you declare; rules that live only in your code are up to your code.
- **Isolated:** transactions running at the same time don't interfere. The database coordinates access to shared data so that transactions appear to run one after another. How strictly depends on the [isolation level](/learn/system-design/transactions).
- **Durable:** once a transaction is committed, it stays committed, even if the machine crashes or loses power straight afterwards. Databases do this by writing changes to a log on disk before confirming the commit ([PostgreSQL's write-ahead log](https://www.postgresql.org/docs/current/wal-intro.html)).

"Consistent" here means something different from the C in [CAP](/learn/system-design/cap-and-pacelc), which is about replicas agreeing. The same word, two meanings.

## BASE

As data volumes and availability requirements grew, many systems spread data across many machines and regions. Keeping every copy in lockstep costs speed and, during network failures, availability. Some databases, especially NoSQL ones, relaxed the requirement that every read sees the latest write, in exchange for scale and resilience. Their logic also moved: the database focuses on storing data, and more of the work of handling inconsistency moves into the application.

BASE describes that looser model. It's much weaker than ACID, and the letters don't map one to one:

- **Basically available:** the system answers most of the time, even during failures, possibly with older data.
- **Soft state:** copies don't have to agree at every moment, and may change even without new writes, as replication catches up.
- **Eventually consistent:** if writes stop, every copy eventually ends up with the same value. Reads still work in the meantime, but may return out-of-date data.

![Sequence diagram contrasting the two: in the ACID path, a write to the primary commits and every later read sees it; in the BASE path, a write lands on replica A and returns at once, a read from replica B shortly after still returns the old value, and after replication both replicas return the new value](/diagrams/prep/acid-and-base/models.svg)

Cassandra, DynamoDB's default reads, and DNS behave this way. "Eventually" is usually a fraction of a second, but there's no guaranteed limit during failures.

## Comparing them

| | ACID | BASE |
|---|---|---|
| A read after a write | Sees it | May not, briefly |
| During a network partition | May refuse requests to stay correct | Keeps answering, possibly with old data |
| Spreading across machines and regions | Harder | Easier |
| Application code | Simpler: the database prevents anomalies | Must cope with stale reads, duplicates and conflicts |

The line has blurred. MongoDB and DynamoDB now offer transactions across several records ([NoSQL databases](/learn/system-design/nosql-databases)), and distributed SQL databases provide ACID across regions, paying for it in write latency.

## ACID vs BASE trade-offs

Neither model is right in general; they were designed for different needs, and the choice depends on your data. Decide it for each kind of data rather than for the whole system:

- **Money, stock levels, bookings, permissions:** ACID. Selling a seat twice or spending a balance twice costs real money.
- **Likes, view counts, feeds, recommendations, online status:** BASE is fine. Slightly out of date is invisible to users.
- **Mixed systems** keep the source of truth in an ACID database and publish changes to eventually consistent caches, search indexes and read models.

Choosing BASE moves work onto developers: they need to know exactly how the database behaves and design within it. Make updates idempotent, decide how conflicts are resolved (Dynamo's carts merged, at the cost of resurfacing items), and show users the truth ("processing") rather than a final state too early. That effort is a real cost compared with the simplicity of ACID transactions, which remain the best fit wherever reliability and consistency come first.

## Questions interviewers ask

1. **What does each letter of ACID guarantee?** All or nothing; declared rules still hold; concurrent transactions don't interfere; committed data survives crashes.
2. **What does eventual consistency mean?** If writes stop, all copies converge; until then, reads may return old values.
3. **Would you use an eventually consistent store for a wallet?** No: an ACID database, because a stale balance can let money be spent twice.
4. **Is the C in ACID the same as the C in CAP?** No. ACID's is about rules holding within one database; CAP's is about replicas agreeing.

## Sources

- DeCandia et al., [Dynamo: Amazon's Highly Available Key-value Store](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf), SOSP 2007
- PostgreSQL, [write-ahead logging](https://www.postgresql.org/docs/current/wal-intro.html)
