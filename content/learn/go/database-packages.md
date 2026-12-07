---
title: Go's database packages
summary: >-
  database/sql is a connection pool, not a connection: how it works, the
  four settings to always change, rows and transactions without leaking
  connections, and when to use pgx, sqlc or an ORM instead.
status: published
updated: '2026-12-06'
level: intermediate
---

# Go's database packages

Under load, every request to a service starts timing out at exactly its 5-second deadline. The database is idle. CPU is idle. The pool is stuck at 25 open connections, all "in use", and nothing is using them:

```go
rows, err := db.QueryContext(ctx, `SELECT id FROM users WHERE team = $1`, team)
if err != nil {
	return err
}
for rows.Next() {
	// ...
	if found {
		return nil // returns early without rows.Close()
	}
}
```

An open `*sql.Rows` holds its connection until it's closed or fully read. Return early without closing it, and that connection is gone from the pool. After 25 such requests, every new query waits for a connection that never comes back. Go's `database/sql` is simple to use and easy to leak from; this lesson is about its model.

## sql.DB is a pool

`database/sql` is a generic API over SQL databases. It doesn't talk to any database itself; a driver does: `pgx` for PostgreSQL, `go-sql-driver/mysql`, `modernc.org/sqlite`.

```go
import (
	"database/sql"
	_ "github.com/jackc/pgx/v5/stdlib" // registers the "pgx" driver
)

db, err := sql.Open("pgx", dsn) // checks arguments only: doesn't connect
if err != nil {
	return err
}
if err := db.PingContext(ctx); err != nil { // actually connects
	return err
}
```

A `*sql.DB` isn't a connection. It's a pool of connections, safe for concurrent use. Create one per database at startup and share it; never open and close one per request. A query takes an idle connection, or opens a new one if under the limit, or waits. Broken connections are discarded and the operation retried on another.

### The four settings

```go
db.SetMaxOpenConns(25)                  // default: unlimited
db.SetMaxIdleConns(25)                  // default: 2
db.SetConnMaxLifetime(30 * time.Minute) // recycle, for load balancers and failover
db.SetConnMaxIdleTime(5 * time.Minute)
```

- **Always set `MaxOpenConns`.** Unlimited means a traffic spike opens hundreds of connections and exhausts the database. Size it to what the database can serve, and remember the total is pool size times instances; if that's too many, put PgBouncer in between.
- **Raise `MaxIdleConns`** to match. With the default of 2, a busy service constantly closes and reopens connections.
- **Set a lifetime** so connections are spread again after a failover or a load balancer change.

`db.Stats()` reports open, in-use and idle connections and how long queries waited for one. Export it as metrics; a rising wait count is the first sign of the bug above.

![Flowchart: many request handlers share one *sql.DB, which is a pool: a query borrows an idle connection or opens a new one under the limit, and waits when the pool is at its limit; the connections talk to PostgreSQL](/diagrams/go/database-packages.svg)

## Querying without leaking

```go
var name string
err := db.QueryRowContext(ctx, `SELECT name FROM users WHERE id = $1`, id).Scan(&name)
if errors.Is(err, sql.ErrNoRows) {
	return ErrNotFound
}

rows, err := db.QueryContext(ctx, `SELECT id, name FROM users WHERE active = $1`, true)
if err != nil {
	return err
}
defer rows.Close() // always, right after the error check

for rows.Next() {
	var u User
	if err := rows.Scan(&u.ID, &u.Name); err != nil {
		return err
	}
	users = append(users, u)
}
return rows.Err() // errors that happened during iteration
```

Three habits:

- `defer rows.Close()` immediately after checking the error.
- Check `rows.Err()` after the loop: a network failure halfway through ends the loop as if the rows had run out.
- Use the `…Context` methods everywhere. Cancelling the context cancels the query on the server.

Parameters (`$1`, `?` for MySQL) travel separately from the SQL text, so they're immune to SQL injection. Never build SQL with `fmt.Sprintf` from user input. Columns that may be `NULL` need `sql.NullString`, `sql.Null[T]` (Go 1.22), or a pointer field.

## Transactions

```go
func transfer(ctx context.Context, db *sql.DB, from, to int64, cents int64) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback() // a no-op after a successful Commit

	if _, err := tx.ExecContext(ctx,
		`UPDATE accounts SET balance = balance - $1 WHERE id = $2`, cents, from); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx,
		`UPDATE accounts SET balance = balance + $1 WHERE id = $2`, cents, to); err != nil {
		return err
	}
	return tx.Commit()
}
```

A transaction is bound to one connection. Every statement inside it must go through `tx`, not `db`; a `db.Query` inside a transaction runs on a different connection, outside the transaction, and can even deadlock against it. `defer tx.Rollback()` guarantees the connection is released on every error path.

## The other types

| Type | Use |
|---|---|
| `sql.Conn` | One specific connection from the pool, for session state such as advisory locks or `SET` commands. Close it to return it. |
| `sql.Stmt` | A prepared statement. Prepared on the `DB`, it's re-prepared automatically on whichever connection runs it. |
| `database/sql/driver` | The interfaces a driver implements. Wrapping a real driver this way is how tracing and metrics libraries see every query. |

## Beyond database/sql

| Choice | When |
|---|---|
| **pgx native API** | PostgreSQL only, and you want its full feature set: `COPY`, batches, listen/notify, richer types, better performance. `pgxpool` is its pool. |
| **sqlc** | You write SQL in `.sql` files; it generates type-safe Go functions and structs. Compile-time checking with no runtime magic. A popular default for new services. |
| **sqlx** | Small helpers on top of `database/sql`, such as scanning rows straight into structs. |
| **GORM, ent** | Full ORMs. Fast to start with; harder to see and tune the SQL they generate. |

Whichever you pick, the same rules hold: one shared pool with limits set, contexts on every call, rows and transactions always closed.

## Questions interviewers ask

- **Is `*sql.DB` a connection?** No. It's a concurrency-safe pool; create one and share it.
- **Does `sql.Open` connect to the database?** No. It validates arguments; `PingContext` or the first query connects.
- **What happens if you forget `rows.Close()`?** The connection stays checked out; enough leaks exhaust the pool and every query waits.
- **Which pool settings should you always change?** `MaxOpenConns` (unlimited by default), `MaxIdleConns` (2 by default), and a connection lifetime.
- **Why check `rows.Err()` after the loop?** An error during iteration ends the loop just like the end of the data does.
- **Why must statements in a transaction use `tx`?** A transaction is tied to one connection; `db` would run on another, outside it.
- **How do parameters prevent SQL injection?** They're sent separately from the SQL text, never parsed as SQL.
- **database/sql, pgx, sqlc or an ORM?** `database/sql` or `pgx` for control, `sqlc` for type-safe generated code from plain SQL, an ORM for speed of development at the cost of visibility.
