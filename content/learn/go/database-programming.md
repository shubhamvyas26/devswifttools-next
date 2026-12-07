---
title: Working with databases
summary: >-
  What a backend developer needs from a relational database: transactions
  and isolation levels, lost updates and how optimistic and pessimistic
  locking prevent them, indexes and query plans, N+1 queries, batching,
  retries and safe migrations, with Go code.
status: published
updated: '2026-12-06'
level: intermediate
---

# Working with databases

Two people buy the last ticket at the same moment. Both requests read `remaining = 1`, both see a ticket is available, both write `remaining = 0`, and both get a confirmation email. Each request was correct on its own. Together they sold one ticket twice.

This is a **lost update**, and it happens whenever code reads a value, decides something in Go, and writes back. Databases have exact tools for it, but you have to ask for them. This lesson covers the database concepts that decide whether a service is correct under load; the [next lesson](/learn/go/database-packages) covers Go's database packages.

## Transactions and ACID

A transaction groups statements so they succeed or fail as one unit: `BEGIN … COMMIT`, or `ROLLBACK` to undo.

| Letter | Promise |
|---|---|
| **A**tomicity | All of the transaction happens, or none of it. |
| **C**onsistency | Constraints (keys, `NOT NULL`, checks) hold before and after. |
| **I**solation | Concurrent transactions don't see each other's unfinished work, to a degree set by the isolation level. |
| **D**urability | Once committed, data survives a crash. |

## Isolation levels

| Level | Prevents | Default in |
|---|---|---|
| Read uncommitted | Almost nothing | — |
| Read committed | Dirty reads (seeing uncommitted data) | PostgreSQL |
| Repeatable read | Also non-repeatable reads: a stable snapshot for the whole transaction | MySQL InnoDB |
| Serializable | Also phantoms and write skew: as if transactions ran one at a time | — |

Higher levels prevent more anomalies but abort more transactions, which you then retry. Note that the ticket bug happens at the default level in both PostgreSQL and MySQL: neither read committed nor repeatable read stops two transactions from both reading `1` and both writing `0`.

## Fixing lost updates

Three ways, from simplest to most general.

**Do it in one statement.** Let the database check and change at once:

```go
res, err := db.ExecContext(ctx,
	`UPDATE events SET remaining = remaining - 1
	 WHERE id = $1 AND remaining > 0`, eventID)
if err != nil {
	return err
}
if n, _ := res.RowsAffected(); n == 0 {
	return ErrSoldOut
}
```

![Sequence diagram: two requests try to buy the last ticket at once, each sending UPDATE events SET remaining = remaining - 1 WHERE id = 7 AND remaining > 0; the database applies the first, which affects one row, and the second then finds remaining is 0 and affects no rows, so that buyer gets ErrSoldOut](/diagrams/go/database-programming.svg)

**Optimistic locking.** For read-modify-write logic that can't be one statement, add a `version` column and make the write conditional on it:

```go
res, err := db.ExecContext(ctx,
	`UPDATE products SET name = $1, version = version + 1
	 WHERE id = $2 AND version = $3`, newName, id, version)
// zero rows affected: someone else changed it first; reload and retry
```

It assumes conflicts are rare and costs nothing when they don't happen.

**Pessimistic locking.** Lock the row before deciding: `SELECT … FOR UPDATE` inside a transaction blocks other writers to that row until you commit. Use it when conflicts are frequent or a retry is expensive. `FOR UPDATE SKIP LOCKED` lets many workers each grab a different row, which turns a table into a simple work queue.

## Deadlocks and retries

A deadlock is two transactions each holding a lock the other needs. The database detects it and aborts one. Lock rows in a consistent order and keep transactions short to make them rare, but always be ready to retry. Serialization failures (PostgreSQL SQLSTATE `40001`) and deadlocks (`40P01`) are expected events, not bugs. Wrap the whole transaction in a function and re-run it:

```go
func withRetry(ctx context.Context, db *sql.DB, fn func(*sql.Tx) error) error {
	for attempt := 1; ; attempt++ {
		err := inTx(ctx, db, fn)
		if err == nil || attempt == 3 || !isRetryable(err) {
			return err
		}
		time.Sleep(time.Duration(attempt*attempt) * 20 * time.Millisecond)
	}
}
```

Retry the *whole* function, including its reads: the data it decided on may have changed.

## Indexes and query plans

An index is a sorted structure, usually a B-tree, that finds rows without scanning the table. It speeds reads, slows writes, and takes space. Index the columns used in `WHERE`, `JOIN` and `ORDER BY`. In a multi-column index, order matters: an index on `(customer_id, created_at)` serves "this customer's orders by date", but not "all orders by date".

When a query is slow, read its plan before guessing:

```sql
EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 20;
```

Look for sequential scans on big tables, and estimated row counts far from the actual ones. Wrapping an indexed column in a function (`WHERE lower(email) = $1`) usually stops the index being used, unless you index that expression.

## Query habits

- **Select only the columns you need.**
- **Kill N+1 queries.** Loading 50 orders and then querying each order's customer is 51 round trips. Use a join, or one query with `WHERE id = ANY($1)`.
- **Batch writes.** One multi-row `INSERT`, or PostgreSQL's `COPY` (`pgx.CopyFrom`), is 10–100 times faster than inserting row by row.
- **Update in sets**, not loops, and split huge updates into chunks so locks and transactions stay small.
- **Paginate with a cursor:** `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20` costs the same on page 1 and page 1,000.

## Timeouts

Give every query a deadline through its context, and also set server-side limits so a runaway query is stopped even if a client forgets: `statement_timeout` and `lock_timeout` in PostgreSQL.

## Read replicas

Replicas serve reads and take load off the primary, but they lag slightly. A user who updates their profile and immediately reloads it may see the old version. Send "read your own writes" queries to the primary.

## Migrations

Keep schema changes as versioned, ordered scripts in the repository, applied by a tool such as `golang-migrate`, `goose` or Atlas. During a deploy, old and new code run side by side, so every migration must work with both. Use **expand and contract**: add the new column or table, deploy code that writes both and reads the new, backfill, then remove the old in a later release. Never rename a column in one step.

## Questions interviewers ask

- **What is a lost update and how do you prevent it?** Two transactions read the same value and both write back. Use a single conditional `UPDATE`, optimistic locking with a version, or `SELECT … FOR UPDATE`.
- **Explain the isolation levels.** Read committed stops dirty reads; repeatable read gives a stable snapshot; serializable behaves as if transactions ran one at a time.
- **Optimistic or pessimistic locking?** Optimistic when conflicts are rare; pessimistic when they're frequent or retries are costly.
- **How should code handle deadlocks and serialization failures?** Expect them and retry the whole transaction with backoff.
- **What is an N+1 query?** One query for a list, then one more per item. Replace it with a join or an `ANY` query.
- **Why can a multi-column index be ignored?** Its column order doesn't match the query, or a function wraps the indexed column.
- **How do you change a schema without downtime?** Expand and contract: add, migrate code and data, then remove in a later release.
- **Why might a read right after a write return old data?** It went to a lagging replica.
