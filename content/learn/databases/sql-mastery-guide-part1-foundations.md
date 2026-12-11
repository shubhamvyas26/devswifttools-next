---
title: 'SQL foundations: SELECT, filtering and NULL'
summary: >-
  How a SELECT is really evaluated, filtering and sorting correctly, why NULL
  breaks comparisons and NOT IN, and the habits that keep queries correct
  and fast from the first line.
status: published
updated: '2026-12-11'
level: beginner
---

# SQL foundations: SELECT, filtering and NULL

A marketing report counts customers who are "not on the 10% discount" with `WHERE discount <> 10`. It reports 41,000. Customer support knows there are about 60,000. The missing 19,000 have no discount at all: their `discount` column is `NULL`, and `NULL <> 10` isn't true. It's unknown, so those rows are silently dropped.

SQL reads like English, which makes it easy to write queries that look right and return the wrong rows. Two ideas prevent most of these bugs: the order in which a query is really evaluated, and how `NULL` behaves.

## The order SQL really runs in

![Flowchart: SQL evaluates FROM and JOIN first to build the rows, then WHERE filters rows, when aliases from SELECT do not exist yet, then GROUP BY forms groups and HAVING filters them, then SELECT computes columns and aliases, then ORDER BY sorts and LIMIT cuts](/diagrams/db-sql/order.svg)

You write `SELECT … FROM … WHERE …`, but the database logically evaluates it in a different order: `FROM`, `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `ORDER BY`, `LIMIT`. That explains several common errors:

- You can't use a `SELECT` alias in `WHERE`, because `WHERE` runs first. Repeat the expression, or wrap it in a subquery or CTE.
- You can use an alias in `ORDER BY`, because it runs after `SELECT`.
- `WHERE` filters rows before grouping. `HAVING` filters groups after.

```sql
SELECT id, email, created_at
FROM customers
WHERE country = 'DE'
  AND created_at >= '2026-01-01'
ORDER BY created_at DESC
LIMIT 50;
```

Habits worth having from day one:

- **Name your columns.** `SELECT *` breaks when columns are added, sends data you don't need, and stops the database from using covering indexes.
- **Ranges on dates**: use `created_at >= '2026-01-01' AND created_at < '2026-02-01'`, not `BETWEEN` with a last-day value, which misses times on that day.
- **Always `ORDER BY` with `LIMIT`.** Without it, "the first 50 rows" is whatever order the database happens to produce, and it can change between runs.
- **Use parameters**, never string concatenation, for values from users. That's how you avoid SQL injection.

## NULL is unknown, not empty

![Flowchart: for WHERE discount <> 10, a row with discount 5 is TRUE and is returned; a row where discount IS NULL gives NULL <> 10, which is UNKNOWN, so the row is dropped; the fix is discount <> 10 OR discount IS NULL, or IS DISTINCT FROM 10](/diagrams/db-sql/null.svg)

`NULL` means "unknown". Any comparison with it, even `NULL = NULL`, gives `UNKNOWN`, and `WHERE` keeps only rows where the condition is `TRUE`. So:

- Test for it with `IS NULL` and `IS NOT NULL`, never `= NULL`.
- `a IS DISTINCT FROM b` compares treating `NULL` as a normal value (Postgres, SQLite, and standard SQL; MySQL uses `NOT (a <=> b)`).
- `COALESCE(discount, 0)` substitutes a default.
- Aggregates skip `NULL`: `COUNT(discount)` counts non-null values, `COUNT(*)` counts rows, and `AVG` ignores nulls rather than counting them as zero.

The nastiest trap is `NOT IN` with a subquery that returns a `NULL`:

```sql
-- returns NO rows if any referred_by is NULL
SELECT * FROM customers WHERE id NOT IN (SELECT referred_by FROM customers);
-- correct
SELECT * FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM customers r WHERE r.referred_by = c.id);
```

Prefer `NOT EXISTS` for "rows with no match". Better still, declare columns `NOT NULL` whenever a value is always required. It removes a whole category of bugs.

## Questions interviewers ask

- **In what order is a SELECT evaluated?** FROM and JOIN, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT.
- **Why can't you use a SELECT alias in WHERE?** WHERE is evaluated before SELECT, so the alias doesn't exist yet.
- **What does `NULL = NULL` return?** UNKNOWN, which WHERE treats as false. Use `IS NULL`.
- **Why is `NOT IN` dangerous?** If the subquery returns any NULL, the condition is never true and no rows come back. Use `NOT EXISTS`.
- **COUNT(\*) versus COUNT(column)?** COUNT(\*) counts rows. COUNT(column) counts non-null values.
- **WHERE versus HAVING?** WHERE filters rows before grouping. HAVING filters groups after aggregation.
