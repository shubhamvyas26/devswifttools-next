---
title: Joins
summary: >-
  Inner, left, full and anti-joins and which rows each keeps, the join
  fan-out that silently inflates totals, the classic LEFT JOIN filter
  mistake, and how databases execute joins.
status: published
updated: '2026-12-11'
level: beginner
---

# Joins

A finance dashboard shows revenue of $3.1 million for March. The payments system says $1.2 million. The query joins `orders` to `order_items` to filter by product category, then sums `orders.total`. An order with five items now appears five times, and its total is counted five times.

Joins are where SQL's quiet bugs live: rows that multiply, rows that vanish, and `NULL`s you didn't expect. Every one of them comes from not asking two questions about a join: which rows survive, and how many rows does each input row become?

## Which rows survive the join?

![Flowchart: customers JOIN orders can be INNER, keeping customers with orders; LEFT, keeping all customers with NULL gaps; an anti-join with NOT EXISTS, keeping customers with no orders; or FULL OUTER, keeping all rows from both sides](/diagrams/db-join/kinds.svg)

- **INNER JOIN** keeps only pairs that match. Customers without orders disappear.
- **LEFT JOIN** keeps every row from the left table. Where there's no match, the right side's columns are `NULL`.
- **FULL OUTER JOIN** keeps unmatched rows from both sides. Useful for reconciling two sources.
- **Anti-join**: rows with *no* match, written `WHERE NOT EXISTS (…)` or `LEFT JOIN … WHERE right.id IS NULL`.
- **Semi-join**: rows with *at least one* match, without duplicates: `WHERE EXISTS (…)`.
- **CROSS JOIN**: every combination. Rarely what you want, except for generating grids such as every day × every store.

The classic LEFT JOIN mistake is filtering the right table in `WHERE`:

```sql
-- silently becomes an INNER JOIN: customers without 2026 orders vanish
SELECT c.id, count(o.id)
FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.created_at >= '2026-01-01'
GROUP BY c.id;

-- keeps every customer: the filter belongs in ON
SELECT c.id, count(o.id)
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.created_at >= '2026-01-01'
GROUP BY c.id;
```

## Joins can multiply your totals

![Flowchart: order 7 has a total of 100; joining items gives 3 rows because order 7 has 3 items; SUM(o.total) gives 300 because the order is counted three times; the fix is to aggregate items first, then join one row per order](/diagrams/db-join/fanout.svg)

A join returns one row per matching *pair*. Joining a "one" table to a "many" table repeats the "one" row for each match. That's correct for listing items, and wrong for summing order totals. Fixes:

- **Aggregate before joining**, so each side has one row per key:

```sql
WITH items AS (
  SELECT order_id, count(*) AS n FROM order_items GROUP BY order_id
)
SELECT sum(o.total), sum(i.n)
FROM orders o JOIN items i ON i.order_id = o.id;
```

- **Use `EXISTS`** when you only need to filter by the other table ("orders containing a shoe"), because it never duplicates rows.
- **Check row counts.** Before and after adding a join, `count(*)` should change only as you expect. Know each relationship's cardinality: one-to-one, one-to-many or many-to-many.

## How databases run joins

The planner picks one of three algorithms, and `EXPLAIN` tells you which:

- **Nested loop**: for each row on one side, look up matches on the other, ideally through an index. Best when one side is small.
- **Hash join**: build a hash table on the smaller side, then stream the larger one past it. Best for big unsorted inputs with equality conditions.
- **Merge join**: walk two inputs sorted on the join key in step.

For joins to be fast, index the foreign key columns (`orders.customer_id`). Postgres doesn't do this automatically. Join on columns of the same type, so no conversion is needed per row.

## Questions interviewers ask

- **INNER versus LEFT JOIN?** INNER keeps only matching pairs. LEFT keeps every left row, with NULLs where there's no match.
- **Why does adding a join change my SUM?** One-to-many joins repeat rows. Aggregate first, or use EXISTS.
- **How do you find rows with no match?** `NOT EXISTS`, or `LEFT JOIN` with `IS NULL` on the right key.
- **Why does a WHERE condition on the right table break a LEFT JOIN?** It filters out the NULL rows, turning it into an INNER JOIN. Move it to ON.
- **Nested loop, hash or merge join?** Nested loop for small or indexed lookups, hash for large equality joins, merge for inputs already sorted on the key.
