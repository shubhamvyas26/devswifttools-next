---
title: SQL and NoSQL databases
summary: >-
  What a database management system gives you, how relational databases
  work (schemas, keys, joins, materialized views, the N+1 problem), the
  NoSQL families and what each is good and bad at, and a fair comparison.
status: published
updated: '2026-12-07'
level: beginner
---
## The page that ran 301 queries

An order-history page took four seconds to load for long-time customers. The code looked innocent: load the customer's orders, then for each order, load its items. For a customer with 300 orders, that was 1 query plus 300 more, each a network round trip. Rewriting it as one query with a join, or one query for all items `WHERE order_id IN (…)`, brought the page to 60 ms. The database wasn't slow. The way the code asked it questions was.

## What a DBMS does for you

A database management system is more than a place to keep data. It gives you:

- a **query language** or API to find data without reading all of it;
- **indexes** so those queries stay fast as data grows;
- **concurrency control**, so two users changing the same row don't corrupt it;
- **durability**: once it says "saved", a crash won't lose it;
- **access control, backups, replication** and monitoring.

Writing your own storage on files gives you none of these, which is why "just use a file" rarely survives contact with a second user.

## Relational (SQL) databases

A relational database stores data in **tables** with a fixed **schema**: named, typed columns. Each row has a **primary key**; **foreign keys** link rows across tables; **joins** combine them at query time. You describe what you want in SQL and the query planner decides how to get it.

![Entity diagram: a customers table with id and name, an orders table with id, customer_id and created_at, and an order_items table with order_id, product_id and quantity; each customer has many orders and each order has many items, linked by foreign keys](/diagrams/system-design/sql-schema.svg)

Strengths: transactions across many rows, constraints that keep bad data out, and flexible queries you didn't plan for. PostgreSQL and MySQL are the defaults; Amazon Aurora, Google AlloyDB and CockroachDB are cloud or distributed variants.

Two features worth naming in a design:

- **Materialized views** store the result of an expensive query (daily sales per store, say) as a table that's refreshed on a schedule or on change. Reads become a simple lookup; the price is staleness and refresh cost.
- **The N+1 problem**, from the story above: fetching a list, then one query per item. It's common with ORMs and GraphQL resolvers. Fix it with a join, an `IN` query, or a batching loader that collects ids for a few milliseconds and makes one call.

## NoSQL families

"NoSQL" covers several unrelated designs that gave up some relational features to gain scale or flexibility.

| Family | Data looks like | Good at | Weak at | Examples |
|---|---|---|---|---|
| Key-value | Key → opaque value | Very fast lookups by key, sessions, caches, counters | Anything except lookup by key | Redis, DynamoDB, Memcached |
| Document | Key → JSON-like document with nested fields | Objects read and written whole, evolving fields | Joins across documents, multi-document invariants | MongoDB, Couchbase, Firestore |
| Wide-column | Partition key → rows sorted by a clustering key | Huge write volumes, time series per device or user | Queries that don't follow the partition key | Cassandra, ScyllaDB, Bigtable |
| Graph | Nodes and edges with properties | Many-hop relationship queries: friends of friends, fraud rings | Bulk scans, simple lookups | Neo4j, Amazon Neptune |
| Time series | Timestamped measurements | Ingesting metrics, downsampling, time-window queries | General queries | InfluxDB, TimescaleDB, Prometheus |
| Search | Inverted index of text | Full-text search, relevance, facets | Being the source of truth | Elasticsearch, OpenSearch |

Most NoSQL stores scale out by **partitioning** data by key across many machines automatically, which is their main draw. In return, you design tables around your queries up front: in Cassandra or DynamoDB, a query that doesn't use the partition key either isn't allowed or scans everything.

## A fair comparison

| | Relational | NoSQL (typical) |
|---|---|---|
| Schema | Enforced by the database; changed with migrations | Enforced by your application code |
| Queries | Ad hoc, with joins | Planned around access patterns |
| Transactions | Multi-row ACID by default | Often per-item or per-partition; some (MongoDB, DynamoDB) now offer multi-item transactions |
| Scaling writes | Scale up, then shard by hand or use a distributed SQL database | Built-in partitioning |
| Consistency | Strong on the primary | Often tunable; eventually consistent replicas are common |

The old line "SQL doesn't scale" isn't true: large companies run enormous sharded MySQL and PostgreSQL fleets. The honest version is that NoSQL makes horizontal scale the default and makes you give up ad hoc queries for it. For a new product, start relational unless the access pattern is clearly key-based at huge scale. [Choosing a database](/learn/system-design/choosing-a-database) has the questions that decide.

## Questions interviewers ask

1. **What is the N+1 query problem and how do you fix it?** One query for a list plus one per item; fix it with a join, a single `IN` query, or a batching loader.
2. **When would you choose a document database over a relational one?** When objects are read and written whole, fields vary, and you don't need cross-object transactions or joins.
3. **Why do Cassandra tables get designed around queries?** Data is partitioned by key, so efficient queries must name the partition key; each access pattern often gets its own table.
4. **What is a materialized view?** A stored, periodically refreshed result of a query, trading freshness for fast reads.
5. **Can relational databases scale horizontally?** Yes, with read replicas, manual sharding or distributed SQL, but it's more work than in key-partitioned NoSQL stores.
