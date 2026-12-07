---
title: Database federation
summary: >-
  Splitting a database by business function, so users, products and
  orders each get their own database; what that buys, what joins and
  transactions it breaks, and how federated query engines differ from
  federated storage.
status: published
updated: '2026-12-07'
level: intermediate
---
## The report that slowed down checkout

An e-commerce company ran everything in one PostgreSQL database: users, catalogue, orders, reviews and analytics tables. Every Monday at 9 a.m., the finance team's sales report scanned months of orders and joined them against products. While it ran, checkout latency tripled, because checkout's queries were competing for the same CPU, memory and disk. Nothing about checkout had changed; it simply shared a machine with something heavy.

## What federation means

**Federation** (or functional partitioning) splits one database into several, **by function**: a users database, a products database, an orders database. Each service or module owns its own and is the only thing that writes to it.

![Flowchart: before, a single database holds users, products, orders and reviews for one app; after federation, the users service, catalogue service and orders service each have their own database, and a reporting job reads copies of all three in a separate warehouse instead of querying the live databases](/diagrams/system-design/federation.svg)

Compare it with [sharding](/learn/system-design/sharding), which splits **rows of one table** across identical databases. You can do both: federate by function first, then shard the one function that outgrows its database.

## What it buys

- **Less contention:** each database handles one kind of load. A slow catalogue query can't stall payments.
- **Smaller, hotter working sets:** each database's data fits in memory more easily.
- **Independent scaling and tuning:** orders on a write-tuned machine, products with many read replicas.
- **The right store per function:** relational for orders, a search index for products, a key-value store for sessions.
- **Clear ownership:** each team owns its schema and can change it without coordinating with everyone.

## What it costs

- **No joins across databases.** "Orders with product names" becomes two queries joined in code, or a denormalized copy of the product name in the order. See [normalization and denormalization](/learn/system-design/normalization-and-denormalization).
- **No transactions across databases.** Placing an order that reserves stock now spans two databases; use a [saga or another distributed-transaction pattern](/learn/system-design/distributed-transactions).
- **Foreign keys can't be enforced** across databases; the application must handle an order that refers to a deleted product.
- **More to operate:** backups, upgrades, monitoring and connection pools for every database.
- **Reporting needs its own home.** Feed all the databases into a **data warehouse** (BigQuery, Snowflake, Redshift, ClickHouse) through change data capture, and run reports there, which is what would have fixed the Monday report.

## Federated queries

"Federated database" is also used for a different idea: a **query engine** that presents several separate data sources as one, and runs a single SQL query across them. Trino (formerly Presto), PostgreSQL's foreign data wrappers, and BigQuery federated queries work this way. They're convenient for analysis and data exploration, but each query fans out to live systems, so keep them off the request path and away from production databases at busy hours.

## When to federate

Split by function when one database is under pressure from unrelated workloads, or when teams keep colliding over one schema. It's the natural data counterpart of splitting a monolith into services; see [monoliths and microservices](/learn/system-design/monoliths-and-microservices). Don't do it just because it looks tidy: every split turns a join or transaction into application code.

## Questions interviewers ask

1. **Federation versus sharding?** Federation splits by function into different databases; sharding splits one table's rows across identical databases.
2. **What do you lose when you federate?** Cross-database joins, transactions and foreign keys.
3. **How do you run reports across federated databases?** Stream changes from each into a data warehouse and query there.
4. **How do you show an order with its product names after federation?** Store the name in the order at purchase time, or fetch products in one batched call and join in code.
5. **What's a federated query engine?** A layer like Trino that runs one query across several live data sources.
