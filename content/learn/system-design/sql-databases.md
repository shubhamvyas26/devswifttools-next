---
title: SQL databases
summary: >-
  How relational databases organise data into tables linked by keys,
  materialized views, the N+1 query problem with a runnable example,
  and the strengths and weaknesses of relational databases.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## One page, 301 queries

A page lists a customer's orders and the items in each. The obvious code loads the orders, then loops over them and loads each order's items. For a customer with 300 orders, that's 1 query plus 300 more. Each is quick on its own, but each is a separate round trip to the database, and they add up. Run it and count:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
create table orders (id integer primary key, customer_id integer);
create table order_items (order_id integer references orders(id), product text);
""")
db.executemany("insert into orders values (?, 7)", [(i,) for i in range(300)])
db.executemany("insert into order_items values (?, 'lamp')", [(i,) for i in range(300)])

queries = []
db.set_trace_callback(queries.append)  # record every statement the database runs

# N+1: one query for the orders, then one per order
for (order_id,) in db.execute("select id from orders where customer_id = 7").fetchall():
    db.execute("select product from order_items where order_id = ?", (order_id,)).fetchall()
print("loop:", len(queries), "queries")  # loop: 301 queries

queries.clear()
# One query with a join
db.execute("""select o.id, i.product from orders o
              join order_items i on i.order_id = o.id where o.customer_id = 7""").fetchall()
print("join:", len(queries), "query")  # join: 1 query
```

Asking the database the right question once, instead of the wrong one 300 times, is most of what using a relational database well comes down to.

## What a SQL database is

A SQL, or relational, database stores data in tables with defined relationships between them. Each table holds information about one kind of thing: customers, orders, products. Each column holds one kind of value, and each row is one record. The idea goes back to Edgar Codd's 1970 paper, *A Relational Model of Data for Large Shared Data Banks* ([ACM](https://dl.acm.org/doi/10.1145/362384.362685)).

Each row can have a unique identifier, its **primary key**, and rows in different tables are linked with **foreign keys**: an order row stores the id of the customer it belongs to. Because the relationships are stored as data, you can ask questions the tables weren't designed for, by joining them in new ways, without reorganising anything.

![Entity diagram: a customers table with id and name, an orders table with id, customer_id and created_at, and an order_items table with order_id, product_id and quantity; each customer has many orders and each order has many items, linked by foreign keys](/diagrams/prep/sql-databases/schema.svg)

Relational databases usually provide [ACID](/learn/system-design/acid-and-base) transactions: a group of changes happens completely or not at all, even with many users at once.

## Materialized views

A materialized view is the result of a query, computed ahead of time and stored, so reading it is as fast as reading a table. In PostgreSQL, materialized views "persist the results in a table-like form" ([PostgreSQL docs](https://www.postgresql.org/docs/current/rules-materializedviews.html)). The difference from running the query is large when the query is complex or runs often, such as a daily sales summary over millions of orders.

The cost is freshness: the stored result doesn't change when the tables underneath do. In PostgreSQL you run `REFRESH MATERIALIZED VIEW` to recompute it ([PostgreSQL docs](https://www.postgresql.org/docs/current/sql-refreshmaterializedview.html)). Materialized views are also used to keep a subset of data close to where it's read, which saves network traffic.

## The N+1 query problem

The N+1 problem is the opening example: code runs one query to get a list, then N more queries, one per item, to fetch data that the first query could have fetched along with it. The bigger N gets, the more queries run, and the slower the page.

It's common with object-relational mappers (ORMs), which load related records lazily when you touch them, and with GraphQL servers, which resolve each field separately. The fixes:

- **Join** the tables in one query, or fetch all the related rows at once with `WHERE order_id IN (...)`.
- **Ask the ORM to load the relationship eagerly**, which most ORMs support.
- **Use a dataloader** in GraphQL servers: it collects the individual requests made during one step and sends them as a single batched query ([DataLoader](https://github.com/graphql/dataloader)).

## Advantages

- **Simple and accurate:** data has one clear structure, and constraints keep it correct.
- **Accessible:** SQL is a standard, widely known language for asking almost any question of the data.
- **Consistent:** transactions keep data correct when many users change it at once.
- **Flexible:** new questions can be answered by joining tables in new ways, without changing how the data is stored.

## Disadvantages

- **Expensive to run** well at large scale.
- **Schema changes take work:** changing a table's structure means a migration, which needs care on large, busy tables.
- **Performance costs:** joins across large tables are expensive, which sometimes pushes designs towards [denormalization](/learn/system-design/normalization-and-denormalization).
- **Harder to scale out:** a classic relational database runs on one primary server, and spreading it across many takes [sharding](/learn/system-design/sharding) or a distributed SQL database. Such databases exist: Google's Spanner is a "globally-distributed database" with SQL and transactions ([Spanner paper](https://research.google/pubs/spanner-googles-globally-distributed-database-2/)), and CockroachDB follows the same approach. So "relational databases can't scale out" is no longer true; it's harder, not impossible.

## Examples

- [PostgreSQL](https://www.postgresql.org/)
- [MySQL](https://www.mysql.com/)
- [MariaDB](https://mariadb.org/)
- [Amazon Aurora](https://aws.amazon.com/rds/aurora/)
- [SQLite](https://www.sqlite.org/), built into many programs, including Python

## Questions interviewers ask

1. **What's a primary key, and what's a foreign key?** A primary key uniquely identifies a row; a foreign key stores another row's primary key to link the two.
2. **What is the N+1 problem, and how do you fix it?** One query for a list plus one per item; fix it with a join, an `IN` query, eager loading or a dataloader.
3. **When would you use a materialized view?** For an expensive query that's read often and can be a little out of date.
4. **Can relational databases scale horizontally?** With sharding, or by using a distributed SQL database; it's more work than scaling a database built to be distributed.

## Sources

- E. F. Codd, [A Relational Model of Data for Large Shared Data Banks](https://dl.acm.org/doi/10.1145/362384.362685), 1970
- PostgreSQL, [materialized views](https://www.postgresql.org/docs/current/rules-materializedviews.html) and [REFRESH MATERIALIZED VIEW](https://www.postgresql.org/docs/current/sql-refreshmaterializedview.html)
- [DataLoader](https://github.com/graphql/dataloader)
- Corbett et al., [Spanner: Google's Globally-Distributed Database](https://research.google/pubs/spanner-googles-globally-distributed-database-2/)
