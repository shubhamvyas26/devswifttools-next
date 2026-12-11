---
title: Aggregation and window functions
summary: >-
  GROUP BY and HAVING, conditional aggregates with FILTER, and window
  functions for rankings, running totals and "latest row per group", the
  queries most reports and interviews are made of.
status: published
updated: '2026-12-11'
level: intermediate
---

# Aggregation and window functions

A developer needs each customer's latest order. The first attempt is `SELECT customer_id, MAX(created_at), status FROM orders GROUP BY customer_id`. Postgres rejects it. MySQL, in an old permissive mode, runs it and returns the `status` from some arbitrary row, which is usually not the latest one, and nobody notices for months.

"Latest row per group" is one of the most common queries in any application, and `GROUP BY` can't do it, because grouping collapses rows. Window functions can. Knowing which of the two tools fits is most of the skill.

## GROUP BY collapses rows

![Flowchart: 10,000 order rows go into GROUP BY country, giving one bucket per country; COUNT(*) and SUM(total) give one output row per bucket; HAVING SUM(total) > 1000 filters the buckets](/diagrams/db-agg/group.svg)

`GROUP BY` turns many rows into one per group. Every selected column must be either in the `GROUP BY` or inside an aggregate (`count`, `sum`, `avg`, `min`, `max`, `string_agg`, `array_agg`).

```sql
SELECT country,
       count(*)                                    AS orders,
       sum(total)                                  AS revenue,
       count(*) FILTER (WHERE status = 'refunded') AS refunds
FROM orders
WHERE created_at >= '2026-01-01'
GROUP BY country
HAVING sum(total) > 1000
ORDER BY revenue DESC;
```

- **`FILTER (WHERE …)`** gives conditional aggregates in one pass (Postgres and SQLite). Elsewhere, write `sum(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END)`.
- **`count(DISTINCT customer_id)`** counts unique values, at a cost on big tables. Approximate versions such as HyperLogLog are far cheaper at scale.
- **`GROUP BY ROLLUP (country, city)`** adds subtotal and grand-total rows. `GROUPING SETS` and `CUBE` give other combinations.

## Window functions keep every row

![Flowchart: orders, with every row kept, are split by PARTITION BY customer_id into a window per customer; ROW_NUMBER() OVER (… ORDER BY created_at DESC) numbers them so 1 is the latest order; WHERE rn = 1 keeps the latest order per customer](/diagrams/db-agg/window.svg)

A **window function** computes across a set of related rows but keeps every row. The `OVER` clause defines the window: `PARTITION BY` splits rows into groups, and `ORDER BY` orders them within each group.

```sql
SELECT *
FROM (
  SELECT o.*,
         row_number() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn
  FROM orders o
) t
WHERE rn = 1;
```

Postgres also has `DISTINCT ON (customer_id) … ORDER BY customer_id, created_at DESC` for the same job. The window version works in every major database.

The window functions you'll use most:

- **Ranking**: `row_number()` (unique), `rank()` (gaps after ties), `dense_rank()` (no gaps). "Top 3 products per category" is `rank() … WHERE rnk <= 3`.
- **Running totals**: `sum(total) OVER (PARTITION BY customer_id ORDER BY created_at)`.
- **Moving averages**: `avg(x) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)` for a 7-day average.
- **Comparing with neighbours**: `lag(total)` and `lead(total)` read the previous or next row, for day-over-day change or gaps between events.
- **Share of total**: `total / sum(total) OVER (PARTITION BY country)`.

Window functions run after `WHERE` and `GROUP BY`, so to filter on one, wrap the query in a subquery or CTE as above. (Some databases, such as DuckDB, Snowflake and BigQuery, offer `QUALIFY` for this.)

## Questions interviewers ask

- **GROUP BY versus window functions?** GROUP BY collapses rows into one per group. Window functions compute over groups but keep every row.
- **How do you get the latest row per group?** `row_number() OVER (PARTITION BY key ORDER BY ts DESC)` and keep row 1, or `DISTINCT ON` in Postgres.
- **ROW_NUMBER versus RANK versus DENSE_RANK?** Unique numbers, ranks with gaps after ties, and ranks without gaps.
- **How do you compute a running total?** `sum(x) OVER (ORDER BY ts)`, partitioned if needed.
- **Why can't you put a window function in WHERE?** It's evaluated after WHERE. Filter in an outer query.
