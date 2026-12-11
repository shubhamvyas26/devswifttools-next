---
title: Subqueries and CTEs
summary: >-
  Scalar, correlated and EXISTS subqueries, common table expressions for
  readable multi-step queries, recursive CTEs for trees and graphs, and when
  each one helps or hurts performance.
status: published
updated: '2026-12-11'
level: intermediate
---

# Subqueries and CTEs

A query to find each employee's whole management chain has grown to 200 lines: six self-joins, one per level of the org chart, because "nobody is more than six levels deep". Then a reorganisation adds a seventh level, and the report silently stops at the sixth.

The fix is one **recursive CTE** of about ten lines that handles any depth. Subqueries and CTEs are how SQL breaks a problem into steps: name an intermediate result, use it, and, for trees and graphs, repeat a step until there's nothing left to add.

## Subqueries

A subquery is a query inside another:

- **Scalar**: returns one value. `SELECT name, (SELECT count(*) FROM orders o WHERE o.customer_id = c.id) FROM customers c`.
- **IN and EXISTS**: filter by another table. `WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)`.
- **Derived table**: a subquery in `FROM`, used like a table.

A **correlated** subquery refers to the outer row (`o.customer_id = c.id`), so logically it runs once per row. Modern planners turn most `EXISTS` and `IN` subqueries into joins, so they're fast. Scalar subqueries in `SELECT` over large tables are the ones to watch: if `EXPLAIN` shows them running per row, rewrite them as a join to a grouped result.

## CTEs name each step

![Flowchart: WITH paid AS (…) selects orders that were paid; totals AS (…) sums per customer from paid; SELECT … FROM totals picks the top 10 customers](/diagrams/db-cte/cte.svg)

A **common table expression** (`WITH name AS (…)`) gives a subquery a name, so a complex query reads top to bottom as a series of steps:

```sql
WITH paid AS (
  SELECT customer_id, total FROM orders WHERE status = 'paid'
), totals AS (
  SELECT customer_id, sum(total) AS spent FROM paid GROUP BY customer_id
)
SELECT c.email, t.spent
FROM totals t JOIN customers c ON c.id = t.customer_id
ORDER BY t.spent DESC
LIMIT 10;
```

On performance: since Postgres 12, a CTE that's used once is inlined into the main query and optimised with it. Before that, every CTE was computed separately, which often blocked index use. You can still force either behaviour with `AS MATERIALIZED` or `AS NOT MATERIALIZED`. Other modern databases also inline CTEs.

CTEs can also modify data. In Postgres, `WITH moved AS (DELETE FROM queue WHERE … RETURNING *) INSERT INTO archive SELECT * FROM moved` moves rows in one statement.

## A recursive CTE walks a tree

![Flowchart: the anchor selects the CEO, where manager_id IS NULL; the recursive step repeatedly adds employees whose manager is in the last level; it stops when a step adds no rows, giving the whole org chart with a depth for each person](/diagrams/db-cte/recursive.svg)

A `WITH RECURSIVE` CTE has an **anchor** query and a **recursive** query joined by `UNION ALL`. The recursive part runs again and again on the rows produced by the previous step, until a step adds nothing:

```sql
WITH RECURSIVE org AS (
  SELECT id, name, manager_id, 0 AS depth
  FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, e.name, e.manager_id, org.depth + 1
  FROM employees e JOIN org ON e.manager_id = org.id
)
SELECT * FROM org ORDER BY depth;
```

Uses: org charts, category trees, threaded comments, bill-of-materials, and walking dependency graphs. If the data can contain a **cycle**, add a guard: a depth limit, an array of visited ids (`WHERE NOT e.id = ANY(path)`), or Postgres 14's `CYCLE` clause. Otherwise the query never ends.

For very deep or very hot trees, consider other representations: a **closure table** of all ancestor pairs, or Postgres's `ltree` path type, which turn tree queries into simple indexed lookups.

## Questions interviewers ask

- **What is a correlated subquery?** A subquery that refers to the outer query's row, so it's logically evaluated per row.
- **EXISTS versus IN?** Both filter by another table. EXISTS stops at the first match and handles NULLs safely. NOT EXISTS is the safe form of NOT IN.
- **Are CTEs slower than subqueries?** Not in modern databases, which inline single-use CTEs. Old Postgres versions always materialised them.
- **How does a recursive CTE work?** An anchor query, then a recursive query applied repeatedly to the previous step's rows until no new rows appear.
- **How do you stop a recursive CTE looping on a cycle?** A depth limit, a visited path check, or the CYCLE clause.
