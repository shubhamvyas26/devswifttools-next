---
title: Indexes and query plans
summary: >-
  How an index turns a full scan into a few page reads, composite and
  covering indexes, reading EXPLAIN ANALYZE, why the planner sometimes
  ignores your index, and the cost every index adds to writes.
status: published
updated: '2026-12-11'
level: intermediate
---

# Indexes and query plans

A login endpoint takes 900 ms. The query is `SELECT * FROM users WHERE lower(email) = $1`. There's an index on `email`, but `EXPLAIN` shows `Seq Scan on users`: Postgres reads all 5 million rows on every login. The index is on `email`, and the query asks about `lower(email)`, which the index knows nothing about.

Most slow queries are fixed by an index, and many slow queries already have one that can't be used. The skill is matching indexes to the exact shape of your queries, and checking with `EXPLAIN` rather than assuming.

## Index scan or full scan?

![Flowchart: for WHERE email = 'a@b.com', with no index the database does a sequential scan of all 5 million rows taking 900 ms; with an index on email it does an index scan of 4 page reads taking 0.1 ms](/diagrams/db-index/scan.svg)

An index is a separate sorted structure, usually a B-tree, mapping column values to rows. A lookup reads a few pages instead of the whole table. For the login query, either index the expression or store emails lower-cased:

```sql
CREATE INDEX CONCURRENTLY users_email_lower ON users (lower(email));
```

`CONCURRENTLY` builds the index without blocking writes, which matters on a live table.

Index types beyond B-tree, in Postgres:

- **GIN** for "contains" queries: JSONB keys, arrays, full-text search, and trigram `LIKE '%term%'` with `pg_trgm`.
- **GiST** and **SP-GiST** for geometry, ranges and nearest-neighbour search.
- **BRIN** for huge, naturally ordered tables, such as time-series data by timestamp: tiny and cheap.
- **HNSW** (via pgvector) for vector similarity search.

## Composite indexes work left to right

![Flowchart: with INDEX (tenant_id, created_at), WHERE tenant_id = 7 AND created_at > … uses the index fully; WHERE tenant_id = 7 uses the leading column; WHERE created_at > … cannot seek because it lacks the leading column](/diagrams/db-index/composite.svg)

A multi-column index is sorted by the first column, then the second within it, like a phone book by surname, then first name. So:

- Equality columns first, then the range or sort column: `(tenant_id, created_at)` serves `WHERE tenant_id = 7 ORDER BY created_at DESC LIMIT 20` with no sort at all.
- A query without the leading column traditionally can't seek. Postgres 18 added **skip scan**, which can still use such an index when the leading column has few distinct values, but don't design around it.
- A **covering index** includes every column the query needs (`INCLUDE (status, total)`), so Postgres can answer from the index alone with an **index-only scan**.
- A **partial index** covers only some rows: `WHERE status = 'pending'` indexes the few pending orders, not the millions of completed ones.

## Reading EXPLAIN ANALYZE

`EXPLAIN` shows the plan. `EXPLAIN (ANALYZE, BUFFERS)` runs the query and shows what really happened: each node's actual time, actual rows, and pages read. What to look for:

- **Seq Scan** on a large table with a selective filter: a missing or unusable index.
- **Estimated rows far from actual rows**: stale or insufficient statistics. Run `ANALYZE`, raise the statistics target, or create extended statistics for correlated columns.
- **Sort** or **Hash** spilling to disk: raise `work_mem` for that query, or index for the order.
- **Nested Loop** with a huge outer side: often a bad row estimate.

Why the planner ignores an index: the query wraps the column in a function or casts it, the types don't match (comparing a text column to a number), a leading wildcard (`LIKE '%x'`), or the filter matches so many rows that a sequential scan really is cheaper.

## Every index has a cost

Each index slows every insert and update to that table, uses disk and memory, and adds work for `VACUUM`. Find unused ones with `pg_stat_user_indexes` (`idx_scan = 0`) and drop them. Use `pg_stat_statements` to find the queries that take the most total time, and index for those, not for every query you can imagine.

## Questions interviewers ask

- **How does an index speed up a query?** It's a sorted structure that finds matching rows in a few page reads instead of scanning the table.
- **What is the leftmost-prefix rule?** A composite index can be searched by its leading columns, in order.
- **What is a covering index?** One that contains every column a query needs, so the table isn't read.
- **Why might the database not use an index?** Functions or casts on the column, type mismatches, leading wildcards, or low selectivity.
- **What does EXPLAIN ANALYZE show?** The executed plan with actual times and row counts per step, to compare against estimates.
- **What's the downside of indexes?** Slower writes, more storage, and more maintenance.
