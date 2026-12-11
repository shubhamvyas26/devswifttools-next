---
title: Transactions and isolation levels
summary: >-
  What ACID really promises, the anomalies concurrent transactions cause, how
  MVCC lets readers and writers avoid blocking each other, the isolation
  levels in Postgres and MySQL, and practical ways to avoid lost updates.
status: published
updated: '2026-12-11'
level: advanced
---

# Transactions and isolation levels

A flash sale has 100 units in stock. The checkout code reads the quantity, checks it's above zero, and writes back the quantity minus one, all inside a transaction. The sale sells 117 units. Every step ran in a transaction, so how did it oversell?

Transactions guarantee all-or-nothing, but not that concurrent transactions behave as if they ran one at a time. That depends on the **isolation level**, and the default in most databases allows exactly this bug. Knowing which anomalies your level allows, and the patterns that prevent them, is essential for any code that touches money or stock.

## ACID in one line each

- **Atomicity**: all of a transaction's changes happen, or none do.
- **Consistency**: constraints (foreign keys, `CHECK`, `UNIQUE`) hold after every transaction.
- **Isolation**: concurrent transactions don't see each other's partial work, to a degree set by the isolation level.
- **Durability**: once committed, changes survive a crash, thanks to the WAL.

## Two transactions, one lost update

![Sequence diagram: transaction A reads qty 5 from the stock row; transaction B also reads qty 5; A updates qty to 4; B also updates qty to 4. Two sales, one decrement](/diagrams/db-tx/lost.svg)

The anomalies to know:

- **Dirty read**: seeing another transaction's uncommitted data. Postgres never allows it.
- **Non-repeatable read**: reading the same row twice and getting different values.
- **Phantom**: re-running a query and getting new rows.
- **Lost update**: two read-modify-write cycles overwrite each other, as above.
- **Write skew**: two transactions each check a condition, then make changes that together break it. Two doctors each see that someone else is on call, and both go off call.

## MVCC: readers see a snapshot

![Flowchart: row version 1 with qty 5 was written by transaction 100, and version 2 with qty 4 by transaction 105; a reader that started at transaction 103 sees version 1 with no lock and no wait, and a reader that started at transaction 110 sees version 2](/diagrams/db-tx/mvcc.svg)

Postgres, MySQL/InnoDB and Oracle use **multi-version concurrency control**: an update writes a new version of the row instead of overwriting it, and each transaction reads the versions that were committed as of its **snapshot**. Readers never block writers and writers never block readers. The cost is cleaning up old versions: Postgres's `VACUUM` and autovacuum, or InnoDB's purge of undo logs. A transaction left open for hours stops that cleanup and bloats the tables.

## Isolation levels in practice

- **Read Committed** (Postgres default): each *statement* sees data committed before it started. Allows non-repeatable reads, phantoms and lost updates.
- **Repeatable Read** (MySQL default, and snapshot isolation in Postgres): the whole transaction sees one snapshot. Postgres aborts a transaction that tries to update a row changed since its snapshot, so lost updates become errors, but write skew is still possible.
- **Serializable**: results are as if transactions ran one at a time. Postgres implements it with **SSI**, which detects dangerous patterns and aborts one transaction with a serialisation failure.

Higher levels mean more aborted transactions, so **the application must retry** on serialisation and deadlock errors (SQLSTATE `40001` and `40P01`).

## Avoiding lost updates

From simplest to most general:

1. **Atomic update**: `UPDATE stock SET qty = qty - 1 WHERE id = $1 AND qty > 0`. Check that one row was updated. This alone fixes the flash sale.
2. **Lock the row**: `SELECT … FOR UPDATE` before deciding, so others wait. For job queues, `FOR UPDATE SKIP LOCKED` lets workers take different rows.
3. **Optimistic locking**: a `version` column, and `UPDATE … SET version = version + 1 WHERE id = $1 AND version = $2`. Zero rows updated means someone else won: reload and retry. Good for edits through a UI.
4. **Serializable with retries** for complex invariants across rows.
5. **Constraints** as a safety net: `CHECK (qty >= 0)`, `UNIQUE` and exclusion constraints make the database reject bad states whatever the code does.

Keep transactions short, and never hold one open while calling an external API.

## Questions interviewers ask

- **What does ACID stand for?** Atomicity, consistency, isolation and durability.
- **What is a lost update and how do you prevent it?** Two read-modify-write cycles overwriting each other. Use atomic updates, `SELECT FOR UPDATE`, optimistic version checks or serializable isolation.
- **What is MVCC?** Keeping multiple row versions so each transaction reads a consistent snapshot without blocking writers.
- **What is Postgres's default isolation level?** Read Committed. MySQL InnoDB's is Repeatable Read.
- **What is write skew?** Two transactions read overlapping data and write different rows, together breaking an invariant. Serializable isolation prevents it.
- **Why must apps retry transactions?** Serializable and deadlock failures abort a transaction, which is expected to be retried.
