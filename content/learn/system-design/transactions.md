---
title: Transactions
summary: >-
  What a database transaction is, the states it moves through, a runnable
  double-spend race and two ways to fix it, isolation levels and the
  anomalies each allows, and how to use transactions well.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## Two payments, one balance

A wallet holds ₹500. Two payments of ₹400 arrive at the same moment, say from a double tap on "pay". The code checks the balance, then deducts. This script runs the two requests on two separate database connections, interleaved the way a busy server might run them:

```python
import os, sqlite3, tempfile

path = os.path.join(tempfile.mkdtemp(), "wallet.db")
setup = sqlite3.connect(path)
setup.execute("create table wallets (id integer primary key, balance integer)")
setup.execute("insert into wallets values (7, 500)")
setup.commit()

a = sqlite3.connect(path)  # request 1
b = sqlite3.connect(path)  # request 2
read = "select balance from wallets where id = 7"

balance_a = a.execute(read).fetchone()[0]  # 500
balance_b = b.execute(read).fetchone()[0]  # 500: neither has paid yet

if balance_a >= 400:
    a.execute("update wallets set balance = balance - 400 where id = 7"); a.commit()
if balance_b >= 400:  # passes: it checked a balance that is no longer true
    b.execute("update wallets set balance = balance - 400 where id = 7"); b.commit()

print(setup.execute(read).fetchone()[0])  # -300

# The fix: make the check and the change one atomic statement
setup.execute("update wallets set balance = 500 where id = 7"); setup.commit()
pay = "update wallets set balance = balance - 400 where id = 7 and balance >= 400"
print(a.execute(pay).rowcount); a.commit()  # 1: paid
print(b.execute(pay).rowcount); b.commit()  # 0: refused, balance is 100
print(setup.execute(read).fetchone()[0])    # 100
```

Each statement was fine on its own. The bug was that the check and the change weren't one indivisible step, so the second request acted on a balance that had stopped being true. Making several steps into one indivisible unit is what transactions are for.

## What a transaction is

A transaction is a series of database operations treated as one unit of work: either all of them succeed (the transaction **commits**) or none of them take effect (it **rolls back**). That keeps data correct when part of a system fails halfway through. The guarantees a transaction gives are described by [ACID](/learn/system-design/acid-and-base).

Not every database supports ACID transactions, usually because it prioritises something, such as availability across regions, that's hard or impossible to combine with them. Relational databases generally support them, and many non-relational ones now do too, often with limits ([NoSQL databases](/learn/system-design/nosql-databases)).

## States

A transaction moves through these states:

![State diagram: a transaction begins Active; after its last statement it is Partially committed and becomes Committed once the commit is durable; if any statement or the commit fails it becomes Failed, then Aborted after rollback undoes its changes; both Committed and Aborted end the transaction](/diagrams/prep/transactions/states.svg)

- **Active:** the transaction is running its operations. Every transaction starts here.
- **Partially committed:** it has run its final operation, but its changes aren't yet safely recorded.
- **Committed:** all its operations succeeded and its changes are permanently recorded in the database.
- **Failed:** an operation or a check failed, for example a constraint was violated or the database crashed, and the transaction can't continue.
- **Aborted:** after a failure, the database rolls back every change the transaction made, returning the data to how it was before the transaction started. The database, or more often the application, can then either retry the transaction or give up on it.
- **Terminated:** the transaction is finished, either committed or aborted, and the database is consistent and ready for the next one.

## Fixing the double spend

The script above showed one fix: a single conditional `UPDATE`, which the database runs atomically. The other is to lock the row for the length of the transaction, so the second request waits until the first has finished:

```sql
BEGIN;
SELECT balance FROM wallets WHERE id = 7 FOR UPDATE;  -- the second request waits here
UPDATE wallets SET balance = balance - 400 WHERE id = 7;
COMMIT;
```

Either way, the second payment sees ₹100 and is refused. An [idempotency key](/learn/system-design/idempotency) goes further, so a double tap isn't treated as a second payment at all.

## Isolation levels

Running transactions fully isolated from each other is expensive, so databases let you choose how much isolation you get. Weaker levels allow certain anomalies:

| Anomaly | What happens |
|---|---|
| Dirty read | You read another transaction's uncommitted change, which may then be rolled back |
| Non-repeatable read | You read a row twice and get different values, because another transaction committed in between |
| Phantom read | You run the same query twice and new rows appear |
| Lost update | Two transactions read, change and write the same row; one overwrites the other, as in the opening |
| Write skew | Two transactions each check a condition, then write different rows, and together break the condition |

| Level | Prevents | Default in |
|---|---|---|
| Read uncommitted | Almost nothing; PostgreSQL treats it as read committed | Rarely used |
| Read committed | Dirty reads | PostgreSQL, Oracle, SQL Server |
| Repeatable read (snapshot) | Also non-repeatable reads; also phantoms in PostgreSQL | MySQL InnoDB |
| Serializable | All of them: the result is as if transactions ran one at a time | CockroachDB, Spanner |

PostgreSQL's documentation lists exactly which anomalies each of its levels allows ([PostgreSQL docs](https://www.postgresql.org/docs/current/transaction-iso.html)). The opening's bug happens under the common default, read committed. Under serializable, one of the two transactions would fail and could be retried. Many teams keep the default and use `FOR UPDATE` or conditional updates exactly where races matter.

## Using transactions well

- **Keep them short.** Never call another service or wait for a user inside a transaction; locks are held the whole time.
- **Retry on serialization failures and deadlocks.** The database aborts one side on purpose, and retrying the whole transaction is the expected response.
- **Lock rows in a consistent order**, for example lowest id first, to avoid deadlocks.
- **Don't assume a transaction spans systems.** Writing to your database and publishing a message to Kafka are two separate actions; see [distributed transactions](/learn/system-design/distributed-transactions).

## Questions interviewers ask

1. **What is a transaction?** A group of operations that all take effect or none do.
2. **Two requests both pass a balance check and overdraw an account. Why, and how do you fix it?** A race between the check and the update; use a conditional update or `SELECT ... FOR UPDATE`.
3. **What's the default isolation level in PostgreSQL, and what does it allow?** Read committed; it allows non-repeatable reads, phantoms and lost updates.
4. **What happens after a transaction fails?** The database rolls back its changes; the application can retry it or give up.

## Sources

- PostgreSQL, [transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- Python, [sqlite3 module](https://docs.python.org/3/library/sqlite3.html)
