---
title: Database federation
summary: >-
  Splitting databases by function, and making several separate databases
  look like one: federated schemas, the characteristics of a federated
  database, what federation buys and costs, federated query engines, and
  when to federate.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Two databases, one question

A shop keeps its users in one database and its orders in another, owned by different teams. Someone asks a simple question: what has Asha ordered? Neither database can answer on its own. Here's the question answered across both, with SQLite standing in for the two servers:

```python
import os, sqlite3, tempfile

d = tempfile.mkdtemp()
users = sqlite3.connect(os.path.join(d, "users.db"))
users.execute("create table users (id integer primary key, name text)")
users.execute("insert into users values (1, 'Asha'), (2, 'Ravi')"); users.commit()

orders = sqlite3.connect(os.path.join(d, "orders.db"))
orders.execute("create table orders (id integer primary key, user_id integer, item text)")
orders.execute("insert into orders values (10, 1, 'lamp'), (11, 1, 'rug'), (12, 2, 'desk')")
orders.commit()

# A federated view: one connection that sees both databases as one
fed = sqlite3.connect(os.path.join(d, "users.db"))
fed.execute("attach database ? as sales", (os.path.join(d, "orders.db"),))
print(fed.execute("""select u.name, o.item from users u
                     join sales.orders o on o.user_id = u.id
                     where u.name = 'Asha'""").fetchall())
# [('Asha', 'lamp'), ('Asha', 'rug')]

# Nothing stops the orders database pointing at a user who doesn't exist
orders.execute("insert into orders values (13, 99, 'chair')"); orders.commit()
print(fed.execute("""select o.id from sales.orders o
                     left join users u on u.id = o.user_id where u.id is null""").fetchall())
# [(13,)]: an order for user 99, who isn't in the users database
```

The first query is the promise of federation: separate databases, each owned and run on its own, answering questions as if they were one. The second is the price: once data is split across databases, neither can enforce rules that span both.

## What federation is

Federation, or functional partitioning, splits databases **by function**: a users database, a products database, an orders database. Each service or module owns its own, and is the only thing that writes to it.

A federated architecture also makes those separate physical databases appear as one logical database to the people and programs using them. The components are tied together by one or more **federated schemas**, which describe the data the databases have in common: what each component can share, and a common vocabulary for asking about it. The idea, and its characteristics below, were set out by Amit Sheth and James Larson in 1990 ([*Federated database systems*, ACM Computing Surveys](https://dl.acm.org/doi/10.1145/96602.96604)).

A federated system gives one unified view of data from many sources, which can include databases of different kinds, files, and other structured and unstructured data.

![Flowchart: before, a single database holds users, products, orders and reviews for one app; after federation, the users service, catalogue service and orders service each have their own database, and a reporting job reads copies of all three in a separate warehouse instead of querying the live databases](/diagrams/prep/database-federation/split.svg)

Compare it with [sharding](/learn/system-design/sharding), which splits the **rows of one table** across identical databases. You can do both: federate by function first, then shard the one function that outgrows its database.

## Characteristics

- **Transparency:** users don't need to know where data is stored or how each source works; the federated system hides the differences.
- **Heterogeneity:** the sources can differ in hardware, network protocols, data models and database software, and the federated system handles them all.
- **Extensibility:** adding a new source, as the business needs change, should be easy.
- **Autonomy:** the federated system doesn't change the existing sources; each keeps its own interface and runs independently.
- **Data integration:** data from different protocols and database systems can be combined in one answer.

## Advantages

- **Flexible data sharing** between teams and systems.
- **Autonomy:** each database is owned, tuned and changed by its own team.
- **Unified access** to data of different kinds and sources.
- **Applications aren't tightly tied to legacy databases**, which can be replaced behind the federated view.
- **Less contention:** each database handles one kind of load, so a slow catalogue query can't stall payments, and each can be scaled and tuned for its own work.

## Disadvantages

- **More hardware and more complexity:** backups, upgrades, monitoring and connection pools for every database.
- **Joins across databases are hard.** "Orders with product names" becomes two queries joined in code, a federated query, or a copied product name on each order ([denormalization](/learn/system-design/normalization-and-denormalization)).
- **No transactions or foreign keys across databases**, as the opening showed. Placing an order that reserves stock now spans two databases and needs a [saga](/learn/system-design/distributed-transactions).
- **Dependence on independent sources:** a federated query is only as available, and as fast, as the slowest source it touches.
- **Query performance and scale:** queries fan out to several live systems, which is slower than one local query.

## Federated query engines

Federation in the second sense is a query engine that presents several data sources as one and runs a single SQL query across them. PostgreSQL's `postgres_fdw` "can be used to access data stored in external PostgreSQL servers" ([PostgreSQL docs](https://www.postgresql.org/docs/current/postgres-fdw.html)); Trino and BigQuery's federated queries do the same across many kinds of source. They're convenient for analysis and exploration, but each query reaches into live systems, so keep them off the request path and away from production databases at busy times. For regular reporting, copy data from every database into a warehouse instead, as in the diagram.

## When to federate

Split by function when one database is strained by unrelated workloads, or when teams keep colliding over one schema. It's the data side of splitting a monolith into services ([monoliths and microservices](/learn/system-design/monoliths-and-microservices)). Don't split just because it looks tidy: every split turns a join or a transaction into application code.

## Questions interviewers ask

1. **How is federation different from sharding?** Federation splits by function into different databases; sharding splits one table's rows across identical ones.
2. **What do you lose when you federate?** Joins, transactions and foreign keys across the split.
3. **How do you report across federated databases?** Copy the data into a warehouse, or use a federated query engine away from busy production hours.
4. **What does autonomy mean in a federated database?** Each source keeps running and changing independently; the federation doesn't change it.

## Sources

- Amit Sheth and James Larson, [Federated database systems for managing distributed, heterogeneous, and autonomous databases](https://dl.acm.org/doi/10.1145/96602.96604), ACM Computing Surveys, 1990
- PostgreSQL, [postgres_fdw](https://www.postgresql.org/docs/current/postgres-fdw.html)
- SQLite, [ATTACH DATABASE](https://www.sqlite.org/lang_attach.html)
