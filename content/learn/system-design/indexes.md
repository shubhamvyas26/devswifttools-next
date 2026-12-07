---
title: Database indexes
summary: >-
  How an index turns a full table scan into a few page reads: B-trees,
  dense and sparse indexes, composite indexes and column order, covering
  indexes, and what every index costs on writes.
status: published
updated: '2026-12-07'
level: intermediate
---
## The query that got slower every day

An orders table grew by a million rows a month. A support screen searched it by customer email. At launch, the search took 5 ms. A year later it took 9 seconds, and the database's CPU was pinned whenever support was busy. `EXPLAIN` showed `Seq Scan on orders`: the database read all twelve million rows every time. One statement, `CREATE INDEX ON orders (customer_email)`, made it 2 ms again, and it stayed there.

## What an index is

An index is a separate, sorted structure that maps a column's values to where the matching rows live, like the index at the back of a book. Without one, the database must check every row. With one, it finds the value in a handful of steps and jumps straight to the rows.

![Diagram of a B-tree index on customer email: a root page splits the alphabet into ranges, branch pages narrow the range, and leaf pages hold sorted emails with pointers to the table rows; finding one email reads three pages instead of twelve million rows](/diagrams/system-design/btree-index.svg)

Most databases use a **B-tree** (strictly, a B+tree): a shallow, wide tree of disk pages. Each page holds hundreds of keys, so even a billion rows need only four or five levels. A lookup reads one page per level. Because the leaves are sorted and linked, the same index also serves range queries (`created_at > …`) and `ORDER BY` without sorting.

Other kinds exist for other queries: **hash indexes** for exact matches only, **inverted indexes** (GIN in PostgreSQL, or a search engine) for words in text and values in arrays, **geospatial** indexes for "near this point", and **LSM trees** in write-heavy stores like Cassandra and RocksDB.

## Dense and sparse

- A **dense** index has an entry for every row. It can find any row directly and doesn't need the table to be sorted. Secondary indexes in PostgreSQL and MySQL are dense.
- A **sparse** index has one entry per block of rows, pointing at the first key in each block. It's much smaller but only works if the data itself is stored in key order: find the right block, then scan inside it. MySQL's InnoDB stores the table in primary-key order, so its primary key works like this; so do Kafka's offset index and the block indexes in LSM-tree files.

## Composite indexes and column order

An index on `(customer_id, created_at)` sorts by customer first, then by time within each customer. It serves:

- `WHERE customer_id = ?`
- `WHERE customer_id = ? AND created_at > ?`
- `WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20`

but not `WHERE created_at > ?` on its own, just as a phone book sorted by surname then first name can't find everyone named Priya. Put **equality columns first, then the range or sort column**.

A **covering index** includes every column the query needs (PostgreSQL: `INCLUDE (status, total)`), so the database answers from the index alone without touching the table.

## What indexes cost

- **Every write updates every index** on the table. Ten indexes make inserts several times slower.
- **Space**: indexes can be as large as the table.
- **Memory**: an index is fast when its hot pages fit in RAM.
- **Locks while building**: create indexes on large live tables with `CREATE INDEX CONCURRENTLY` (PostgreSQL) or an online schema-change tool.

So index for the queries you actually run. Find them in the slow query log, check with `EXPLAIN ANALYZE`, and drop indexes nothing uses.

## When an index doesn't help

- **Low selectivity:** an index on `status` where 90% of rows are `delivered` won't be used for that value, since reading most of the table directly is cheaper. A **partial index** (`WHERE status = 'pending'`) can fix it.
- **Functions on the column:** `WHERE lower(email) = ?` can't use an index on `email`; index the expression instead.
- **Leading wildcards:** `LIKE '%gmail.com'` can't use a B-tree. Use a trigram index or search engine.
- **Type mismatches** that force a conversion on every row.

## Questions interviewers ask

1. **Why does an index make reads faster and writes slower?** Reads search a small sorted tree instead of every row; writes must also update every index.
2. **What does an index on (a, b) help with?** Queries filtering on `a`, or on `a` and `b`, or filtering on `a` and sorting by `b`, but not filtering on `b` alone.
3. **Dense versus sparse index?** Dense has an entry per row; sparse has one per block and needs the data stored in key order.
4. **Why might the database ignore your index?** Low selectivity, a function or type conversion on the column, or a leading wildcard.
5. **How do you find which indexes to add?** Look at the slowest frequent queries in the slow log and check their plans with `EXPLAIN ANALYZE`.
