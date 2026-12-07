---
title: PostgreSQL from Node
summary: >-
  Using PostgreSQL well from Node with the pg driver: connection pools
  and the leaked-client hang, parameterised queries, transactions done
  safely, indexes and EXPLAIN, N+1 queries, bigint and other type
  surprises, and migrations that don't break running code.
status: published
updated: '2026-12-06'
level: intermediate
---

# PostgreSQL from Node

An API works for hours, then every request hangs at once. The database is healthy, CPU is idle, and restarting the service fixes it, until hours later it happens again. The culprit is a handler that checks out a connection and bails out early on bad input:

```js
const client = await pool.connect();
if (!isValid(input)) throw new BadRequest(); // client never released
// …
client.release();
```

Each invalid request leaks one connection. With a pool of 10, the eleventh leak leaves none, and every query waits for one to come back. Reproduced with a pool of two: after two leaks, the next query failed with `timeout exceeded when trying to connect`, and only because the pool had a `connectionTimeoutMillis`; without one, it would have waited indefinitely.

Release in `finally`, always:

```js
const client = await pool.connect();
try {
  // …
} finally {
  client.release();
}
```

Better still, don't check out clients unless you need a transaction: `pool.query()` checks out, runs and releases for you.

## Pools

Opening a PostgreSQL connection is slow (the server starts a process, plus TLS and authentication), and each one uses server memory. A **pool** keeps a few open and shares them.

```js
import pg from "pg";
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,                       // per process
  connectionTimeoutMillis: 5000, // fail instead of waiting forever
  idleTimeoutMillis: 30000,
});
```

Size it from the database's side: `max` × number of processes must stay below the server's `max_connections`, with room left for migrations and admin tools. More connections aren't faster; past a point they make Postgres slower. With many instances or serverless functions, put **PgBouncer** (or your provider's pooler) in front.

## Always use parameters

```js
await pool.query("SELECT * FROM users WHERE email = $1", [email]);
```

Values are sent separately from the SQL text, so they can never change the query's structure: the classic `x' OR '1'='1` came back as a plain string. Never build SQL with template literals. Identifiers (table and column names, `ORDER BY` columns) can't be parameters; choose them from a fixed whitelist.

## Transactions

```js
async function transfer(from, to, amount) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE accounts SET balance = balance - $1 WHERE id = $2", [amount, from]);
    await client.query("UPDATE accounts SET balance = balance + $1 WHERE id = $2", [amount, to]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
```

All queries in a transaction must use **the same client**; `pool.query` could send each to a different connection. Let the database enforce rules too: with a `CHECK (balance >= 0)` constraint, an overdraft fails with error code `23514` and the whole transfer rolls back, leaving both balances untouched.

For read-modify-write races (two requests reserving the last seat), lock the row with `SELECT … FOR UPDATE`, use an atomic `UPDATE … WHERE seats > 0`, or use the `SERIALIZABLE` isolation level with retries.

## Indexes and EXPLAIN

On a 200,000-row table, looking up one email took 28.6 ms with a sequential scan, and 0.6 ms after `CREATE INDEX ON big(email)`. `EXPLAIN` shows which plan Postgres chose (`Index Scan using big_email_idx`); `EXPLAIN ANALYZE` runs the query and shows real timings.

- Index columns used in the `WHERE`, `JOIN` and `ORDER BY` of frequent queries.
- Foreign key columns aren't indexed automatically; index them.
- A multi-column index on `(a, b)` helps queries filtering on `a`, or on `a` and `b`, but not on `b` alone.
- Indexes cost write speed and disk space; add them for real queries, not speculatively.
- `CREATE INDEX CONCURRENTLY` avoids blocking writes on a live table.

## N+1 queries

```js
const orders = await query("SELECT * FROM orders LIMIT 50");
for (const o of orders) {
  o.customer = await query("SELECT * FROM customers WHERE id = $1", [o.customer_id]); // 50 more
}
```

That's fifty-one round trips where one or two would do. Use a `JOIN`, or fetch the related rows in one query with `WHERE id = ANY($1)`. ORMs make N+1 easy to write by accident ([Prisma](/learn/nodejs/prisma-orm)); log query counts per request to catch it.

![Diagram: loading 50 posts and then each post's author one at a time makes 51 queries; fetching all authors with one WHERE id = ANY query or a JOIN makes 2 queries, or 1](/diagrams/nodejs/postgresql-integration.svg)

## Type surprises

| Postgres type | Arrives in Node as | Why |
|---|---|---|
| `bigint` (int8), `count(*)` | **string**: `"9007199254740993"` | Larger than JavaScript numbers can represent exactly |
| `numeric` | string | Arbitrary precision; don't turn money into floats |
| `timestamptz` | `Date` | Stored in UTC; prefer it to `timestamp` |
| `json`, `jsonb` | Parsed object | |

Convert counts with `Number()` when they're small, or use `BigInt`. Keep money as integer cents or `numeric` strings.

## Migrations

Schema changes go in versioned migration files, applied by a tool (node-pg-migrate, Knex, Drizzle Kit, Prisma Migrate) as part of deployment, never by hand in production. Keep them compatible with the code that's running: add a nullable column, deploy code that writes it, backfill, then add the constraint. Renames and removals come in a later release, once no running code uses the old shape.

## Questions interviewers ask

- **Why use a connection pool?** Connections are expensive to open and limited on the server; a pool reuses a few.
- **What happens if a pooled client is never released?** The pool runs dry, and every later query waits or times out.
- **How do you prevent SQL injection?** Parameterised queries, plus whitelists for identifiers.
- **Why must a transaction use one client?** A transaction belongs to one connection; `pool.query` may use a different one each time.
- **What is the N+1 query problem?** One query for a list plus one per item; fix it with joins or batched `ANY` queries.
- **Why does `pg` return bigint as a string?** Values may exceed `Number.MAX_SAFE_INTEGER`.
- **How do you check whether a query uses an index?** `EXPLAIN` or `EXPLAIN ANALYZE`.
