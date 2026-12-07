---
title: Transactions and isolation levels
summary: >-
  What a database transaction guarantees, the life of a transaction from
  begin to commit or rollback, isolation levels and the anomalies each one
  allows, and how to use transactions well in application code.
status: published
updated: '2026-12-07'
level: intermediate
---
## Two withdrawals, one balance

A wallet app checked the balance, then deducted the amount:

```text
balance = SELECT balance FROM wallets WHERE id = 7      -- ₹500
if balance >= 400: UPDATE wallets SET balance = balance - 400 WHERE id = 7
```

A user tapped "pay" twice quickly. Both requests read ₹500, both passed the check, and both deducted ₹400. The wallet ended at −₹300. Each statement was fine on its own. The bug was that the check and the update weren't one indivisible step.

## What a transaction is

A transaction groups several reads and writes into one unit: either all of its changes are kept (**commit**) or none are (**rollback**). Meanwhile, other transactions see either all of it or none of it.

![State diagram: a transaction begins Active; after its last statement it is Partially committed and becomes Committed once the commit is durable; if any statement or the commit fails it becomes Failed, then Aborted after rollback undoes its changes; both Committed and Aborted end the transaction](/diagrams/system-design/txn-states.svg)

The **ACID** guarantees describe it; see [ACID and BASE](/learn/system-design/acid-and-base). In practice:

- **Atomic:** a crash halfway leaves no half-done change.
- **Isolated:** concurrent transactions don't see each other's in-progress work, to a degree set by the isolation level.
- **Durable:** after commit, the change survives a crash, because it was written to the write-ahead log first.

## Fixing the wallet

Make the check and the update one statement, so the database does both atomically:

```sql
UPDATE wallets SET balance = balance - 40000   -- paise
WHERE id = 7 AND balance >= 40000;
-- 1 row updated: paid. 0 rows: insufficient balance.
```

Or lock the row for the length of the transaction:

```sql
BEGIN;
SELECT balance FROM wallets WHERE id = 7 FOR UPDATE;  -- second request waits here
UPDATE wallets SET balance = balance - 40000 WHERE id = 7;
COMMIT;
```

Either way, the second tap sees ₹100 and is refused. Add an idempotency key so the second tap isn't even treated as a new payment; see [idempotency](/learn/system-design/idempotency).

## Isolation levels

Full isolation is expensive, so databases let you choose how much. Weaker levels allow certain **anomalies**:

| Anomaly | What happens |
|---|---|
| Dirty read | You read another transaction's uncommitted change, which may be rolled back |
| Non-repeatable read | You read a row twice and get different values, because someone committed in between |
| Phantom read | You run the same query twice and new rows appear |
| Lost update | Two transactions read, modify and write the same row; one overwrites the other |
| Write skew | Two transactions each check a condition, then write different rows, breaking the condition together |

| Level | Prevents | Default in |
|---|---|---|
| Read uncommitted | Almost nothing | Rarely used |
| Read committed | Dirty reads | PostgreSQL, Oracle, SQL Server |
| Repeatable read / snapshot | Also non-repeatable reads; phantoms in PostgreSQL | MySQL InnoDB |
| Serializable | Everything: the result is as if transactions ran one at a time | CockroachDB, Spanner |

The wallet bug happens under the default read committed. Under serializable, one of the two transactions would fail and could be retried. Many teams keep the default and use `FOR UPDATE` or conditional updates exactly where races matter.

## Using transactions well

- **Keep them short.** Never call another service or wait for a user inside a transaction; locks are held the whole time.
- **Retry on serialization failures and deadlocks.** The database aborts one side on purpose; retrying the whole transaction is the expected response.
- **Lock rows in a consistent order** (for example, lower id first) to avoid deadlocks.
- **Don't assume a transaction spans systems.** Writing to the database and publishing to Kafka are two separate actions; use the outbox pattern from [async processing](/learn/system-design/async-processing) or [distributed transactions](/learn/system-design/distributed-transactions).

## Questions interviewers ask

1. **Two requests withdraw from the same wallet at once. How do you stop an overdraft?** A conditional update (`WHERE balance >= amount`), or `SELECT … FOR UPDATE` inside a transaction.
2. **What's a dirty read?** Reading another transaction's uncommitted change, which might be rolled back.
3. **Which isolation level prevents everything, and what's the cost?** Serializable; it costs throughput and makes some transactions fail and need retrying.
4. **What is write skew?** Two transactions each read the same condition and write different rows, together breaking a rule neither broke alone, like two doctors both going off call.
5. **Why keep transactions short?** Locks and snapshots are held until commit, blocking others and bloating storage.
