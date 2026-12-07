---
title: Indexes
summary: >-
  What a database index is and what it costs, measured: lookups with and
  without an index, and how much slower writes become. Dense and sparse
  indexes, B-trees, composite indexes and column order, and when an
  index doesn't help.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: beginner
---
## A million rows, read every time

This script builds a table of a million orders and asks for one customer's orders by email, first with no index and then with one. It also times adding 100,000 more orders each way, because indexes aren't free:

```python
import sqlite3, time, statistics

db = sqlite3.connect(":memory:")
db.execute("create table orders (id integer primary key, email text, total integer)")
db.executemany("insert into orders (email, total) values (?, ?)",
               ((f"user{i % 200_000}@example.com", i % 500) for i in range(1_000_000)))
db.commit()
QUERY = "select count(*), sum(total) from orders where email = 'user12345@example.com'"

def median_ms(sql, n):
    ts = []
    for _ in range(n):
        t = time.perf_counter(); db.execute(sql).fetchall(); ts.append((time.perf_counter() - t) * 1000)
    return statistics.median(ts)

def insert_ms(rows=100_000):
    t = time.perf_counter()
    with db:
        db.executemany("insert into orders (email, total) values (?, ?)",
                       ((f"new{i}@example.com", 1) for i in range(rows)))
    return (time.perf_counter() - t) * 1000

print("plan:", db.execute("explain query plan " + QUERY).fetchall()[0][-1])
print(f"lookup without index: {median_ms(QUERY, 9):8.2f} ms")
print(f"100,000 inserts without index: {insert_ms():6.0f} ms")
db.execute("create index orders_email on orders (email)")
print("plan:", db.execute("explain query plan " + QUERY).fetchall()[0][-1])
print(f"lookup with index:    {median_ms(QUERY, 99):8.3f} ms")
print(f"100,000 inserts with index:    {insert_ms():6.0f} ms")
```

On a MacBook (Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3 with its built-in SQLite, database in memory), 7 December 2026, three runs:

| | Without an index | With an index on `email` |
|---|---|---|
| Query plan | `SCAN orders` | `SEARCH orders USING INDEX orders_email (email=?)` |
| Find one customer's orders | 24.8 to 25.3 ms | about 0.002 ms |
| Insert 100,000 orders | 45 to 46 ms | 85 to 87 ms |

Without an index, the database reads all million rows to find five, and the cost grows with the table: twice the rows, twice the time. With one, it goes almost straight to them, about ten thousand times faster here. In exchange, every insert now updates the index as well as the table, and inserts took nearly twice as long.

`EXPLAIN QUERY PLAN` in SQLite, or `EXPLAIN` in PostgreSQL and MySQL, shows which one you're getting ([SQLite docs](https://www.sqlite.org/eqp.html)). A slow query that says `SCAN` or `Seq Scan` on a large table is usually missing an index.

## What an index is

An index is a separate data structure that lets the database find rows without examining every row in the table. It trades storage space and slower writes, since every change to the table must also update the index, for faster reads. PostgreSQL's documentation states the cost plainly: once an index exists, "the system has to keep it synchronized with the table. This adds overhead to data manipulation operations" ([PostgreSQL docs](https://www.postgresql.org/docs/current/indexes-intro.html)).

Think of it as a book's index: an alphabetical list of terms, each pointing to where it appears. An index on a column stores that column's values, in order, each with a pointer to its row. Because the values are sorted, the database can find one quickly, and also read a range of them in order, which makes `ORDER BY` and `BETWEEN` fast too. An index can cover one column or several.

Indexes also give you different views of the same data: one table can have an index sorted by email and another by date, without storing the table twice.

Most databases build indexes as B-trees: a shallow tree of sorted pages where each level narrows the search, so finding one value in millions of rows means reading only a few pages.

![Diagram of a B-tree index on customer email: a root page splits the alphabet into ranges, branch pages narrow the range, and leaf pages hold sorted emails with pointers to the table rows; finding one email reads three pages instead of twelve million rows](/diagrams/prep/indexes/btree.svg)

## Dense and sparse indexes

Indexes can be dense or sparse.

### Dense index

A dense index has an entry for every row of the table, each holding the key value and a pointer to the row, so any row can be found directly. The B-tree indexes above are dense.

Because every row has an entry, every insert, update and delete must update the index, and the index takes more space. In return, any value can be found with a quick search, and the table itself can be stored in any order.

### Sparse index

A sparse index has entries for only some rows, typically one per block of rows: "the rows in this block start at this value". To find a row, the database finds the right block in the index, then scans within that block.

That only works if the table is stored sorted by the indexed column, or close to it, so a sparse index depends on the data's physical order; this corrects a common description that has it the other way round. Sparse indexes are smaller and cheaper to maintain, and finding one row is a little slower, since a scan within the block follows the search. PostgreSQL's BRIN indexes work this way: they're "designed for handling very large tables in which certain columns have some natural correlation with their physical location within the table", such as a timestamp in an append-only log ([PostgreSQL docs](https://www.postgresql.org/docs/current/brin.html)).

## Composite indexes and column order

An index on several columns is sorted by the first column, then by the second within each value of the first, like a phone book sorted by surname and then first name. PostgreSQL's documentation: a multicolumn index "is most efficient when there are constraints on the leading (leftmost) columns" ([PostgreSQL docs](https://www.postgresql.org/docs/current/indexes-multicolumn.html)).

So an index on `(customer_id, created_at)` serves "this customer's orders, newest first" perfectly, but does little for "all orders yesterday", which doesn't constrain `customer_id`. Put the columns you filter on with equality first, then the one you sort or range over.

## When an index doesn't help

- **The query reads most of the table anyway:** for "all orders with status = paid" when 95% are paid, reading the whole table is cheaper than jumping through the index.
- **The column is wrapped in a function:** `WHERE lower(email) = ?` can't use a plain index on `email`; index the expression instead.
- **The pattern starts with a wildcard:** `LIKE '%@example.com'` can't use a sorted index; full-text search needs a different kind of index.
- **The table is small:** a few thousand rows are read faster than an index can be consulted.

And every extra index slows writes and takes space, as measured above. Remove indexes that queries don't use.

## Questions interviewers ask

1. **What does an index cost?** Storage, and slower inserts, updates and deletes, since the index must be updated too.
2. **Dense or sparse?** Dense has an entry per row and works on any order; sparse has an entry per block and needs the data sorted by the key, but is far smaller.
3. **You have an index on `(a, b)`. Does `WHERE b = 5` use it?** Usually not efficiently, because the index is sorted by `a` first.
4. **A query is slow. How do you check whether it uses an index?** Run `EXPLAIN` and look for a full scan of a large table.

## Sources

- PostgreSQL, [indexes introduction](https://www.postgresql.org/docs/current/indexes-intro.html), [multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html) and [BRIN indexes](https://www.postgresql.org/docs/current/brin.html)
- SQLite, [EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html)
- Measurement: the script above, Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3, 7 December 2026
