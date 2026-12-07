---
title: SQL vs NoSQL databases
summary: >-
  How relational and non-relational databases differ in storage, schema,
  querying, scaling and reliability, where the usual comparison is out
  of date, and the reasons to pick one or the other.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## Two questions about the same orders

A shop stores orders. Two questions come in:

1. "Show me order 42."
2. "Which customers in Pune spent more than ₹10,000 in March, on products from one supplier?"

Any database answers the first quickly. The second needs data from orders, customers and products combined in a way nobody planned for when the data was stored. A relational database answers it with one SQL query and a join. A key-value store, which only knows how to fetch by key, can't answer it at all without reading everything. A wide-column store can, if you designed a table for exactly that question in advance.

That's the real difference between SQL and NoSQL databases: not speed, not scale on their own, but which questions you can ask, and how much you must know about them before you store the data.

![Flowchart: the question "show me order 42" is fast in a relational, key-value or wide-column store; the question about Pune customers who spent over 10,000 rupees in March is one SQL join in a relational database, needs reading everything in a key-value store, and works in a wide-column store only if a table was designed for it in advance](/diagrams/system-design/same-orders.svg)

## The two kinds

[SQL (relational) databases](/learn/system-design/sql-databases) store data in tables with a predefined schema and relationships between them. [NoSQL (non-relational) databases](/learn/system-design/nosql-databases) are a family of other models, usually with flexible schemas, many of them designed from the start to spread across machines.

## High-level differences

### Storage

SQL databases store data in tables: each row is one entity and each column one attribute of it. NoSQL databases use other models: key-value pairs, documents, graphs, wide-column partitions or time series.

### Schema

In a SQL database, every row follows the table's schema: the columns are decided before data goes in, and each row has a value (or NULL) for each. The schema can change later, but that takes a migration.

In most NoSQL databases the schema is flexible: fields can be added as you go, and records don't all need the same fields. The schema doesn't disappear, though; it moves into your application code, which now has to cope with every shape of record ever written.

### Querying

SQL databases use SQL, a standard and very expressive language for defining and querying data, including joins across tables.

NoSQL databases each have their own way to query, usually centred on one collection, table or key at a time. Many are designed around the queries you know in advance, and make others slow or impossible.

### Scalability

The classic summary is that SQL databases scale up, by moving to a bigger server, while NoSQL databases scale out, by adding servers, often spreading data across them automatically. That's broadly true of the most common databases in each group: a single PostgreSQL or MySQL primary has to be [sharded](/learn/system-design/sharding) by hand to spread writes, while Cassandra or DynamoDB spread data across machines by design.

It isn't a law, though. Distributed SQL databases such as Google's [Spanner](https://research.google/pubs/spanner-googles-globally-distributed-database-2/) and CockroachDB scale out while keeping SQL and transactions, and many NoSQL databases run perfectly well on one server.

### Reliability

Most relational databases provide [ACID](/learn/system-design/acid-and-base) transactions, so when a group of changes must happen completely or not at all, such as moving money between accounts, they're the safer choice.

Many NoSQL databases relaxed those guarantees in exchange for performance and scaling, but the gap has narrowed: MongoDB supports multi-document transactions ([MongoDB docs](https://www.mongodb.com/docs/manual/core/transactions/)) and DynamoDB supports all-or-nothing transactions across items ([AWS docs](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)), usually with limits on size and cost. Check the specific database rather than the category.

## Reasons to pick each

**SQL, when you have:**

- Structured data that fits a fixed schema
- Data with many relationships
- A need for joins and questions you can't predict in advance
- Transactions across several records
- Lookups by indexed fields, which are very fast

**NoSQL, when you have:**

- A schema that changes often, or records of genuinely different shapes
- Data that isn't very relational, or is always read as one unit
- Access patterns that are known in advance and don't need joins
- Very large data volumes or write rates that must spread across many machines
- A need for very high throughput on simple reads and writes

Many systems use both: a relational database for orders and payments, a key-value store for sessions and caching, a search index for search. [Choosing a database](/learn/system-design/choosing-a-database) walks through the decision.

## Questions interviewers ask

1. **What's the main difference between SQL and NoSQL?** The data model and what it lets you ask: tables with joins and a fixed schema, versus models built around known access patterns.
2. **Do NoSQL databases scale better?** Many are designed to scale out by default; relational databases can too, with sharding or a distributed SQL database, at more effort.
3. **Can NoSQL databases do transactions?** Many can now, often with limits. Check the specific database.
4. **Which would you use for a bank's ledger?** A relational database, for transactions and constraints.
5. **Which for storing a billion IoT readings a day?** A time-series or wide-column database, built for high write rates and time-range reads.

## Sources

- MongoDB, [transactions](https://www.mongodb.com/docs/manual/core/transactions/)
- AWS, [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)
- Corbett et al., [Spanner: Google's Globally-Distributed Database](https://research.google/pubs/spanner-googles-globally-distributed-database-2/)
