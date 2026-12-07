---
title: Choosing a database
summary: >-
  Relational, key-value, document, wide-column, search and time-series
  stores compared by the questions that actually decide the choice:
  query patterns, consistency, scale and operations, with the indexing
  and scaling basics every design answer needs.
status: published
updated: '2026-12-07'
level: intermediate
---
## The decision that came back to bite

A start-up stored orders in a document database because "it scales". Two years later, finance asked for "revenue by region by month, minus refunds". Orders, refunds and customers lived in separate collections with no joins and no transactions across them, so every report became a batch job that copied everything into a relational database first. Meanwhile, the order volume that had justified the choice was 200 writes a second, which a single PostgreSQL server handles without effort.

The right database follows from **how the data is read and written**, how **correct** it must be, and how **big** it will get, not from which one is fashionable.

## The main kinds

| Kind | Examples | Data shape | Strong at | Weak at |
|---|---|---|---|---|
| Relational | PostgreSQL, MySQL | tables with a schema, joined by keys | transactions, joins, ad-hoc queries, constraints | scaling writes beyond one machine without sharding |
| Key-value | Redis, DynamoDB | value looked up by one key | very fast lookups by key, huge scale | queries by anything other than the key |
| Document | MongoDB, Firestore | JSON-like documents | flexible fields, reading a whole object in one go | joins, multi-document transactions (limited) |
| Wide-column | Cassandra, ScyllaDB, Bigtable | rows grouped by partition key, sorted by clustering key | massive write throughput, time-ordered data per key | ad-hoc queries; you design tables per query |
| Search | Elasticsearch, OpenSearch | inverted index over text | full-text search, filters, ranking | being the source of truth |
| Time-series | TimescaleDB, InfluxDB, Prometheus | timestamped measurements | metrics, retention, downsampling | general queries |
| Object storage | S3, GCS | files by key | huge files cheaply (photos, video, backups) | anything but get/put by key |

Many real systems use several: PostgreSQL for orders, Redis for sessions and caching, S3 for images, Elasticsearch for product search fed from PostgreSQL.

## The questions that decide

### 1. How will it be queried?

![Decision flowchart: if you need multi-row transactions, joins or strict constraints, use a relational database; otherwise pick by access pattern: key-value for single-key lookups, document stores for nested documents, wide-column for huge partitioned write volume, graph for deep relationships, and a search index for full text](/diagrams/system-design/database-choice.svg)

Write the main queries down first. "Get user by id" fits anything. "Orders for a customer, newest first" fits a relational index or a wide-column table keyed by customer. "Products matching 'red running shoe' under ₹3,000" needs a search index. "Revenue by region by month" needs joins and aggregates, which relational databases (or a separate analytics warehouse) do best.

### 2. How correct must it be?

If money moves, stock is reserved or seats are booked, you need **transactions**: several changes that all happen or none do, and constraints the database enforces (a balance never below zero, one booking per seat). Relational databases give you these by default. Many NoSQL stores offer them only within one key or one partition.

### 3. How big, and how fast?

Use your [estimates](/learn/system-design/back-of-the-envelope-estimation). A single well-indexed PostgreSQL server handles thousands of writes and tens of thousands of reads a second and terabytes of data. Most products never outgrow that plus read replicas. Wide-column and key-value stores earn their complexity at hundreds of thousands of writes a second or hundreds of terabytes.

### 4. What's the access pattern over time?

Append-mostly and time-ordered (events, messages, metrics) suits wide-column or time-series stores. Frequently updated records with relationships suit relational ones.

### 5. Who will run it?

A managed database the team knows well beats a theoretically better one nobody can operate at 3 am.

**Default answer:** start with a relational database; add a cache for hot reads, object storage for files, and a search index for text search. Move a specific workload to a specialised store when a requirement or an estimate demands it, and say which.

## Indexes

An index is a sorted copy of one or more columns pointing back to the rows, usually a **B-tree**. It turns "scan every row" (O(n)) into "walk down the tree" (O(log n)).

- Index the columns you filter and sort by: `WHERE customer_id = ? ORDER BY created_at DESC` wants an index on `(customer_id, created_at)`.
- Column order matters: that index also serves `WHERE customer_id = ?`, but not `WHERE created_at > ?` alone.
- Every index slows writes and uses space, so index for real queries, not every column.
- Write-heavy stores (Cassandra, RocksDB) use **LSM trees** instead: writes go to memory and are flushed to sorted files, which makes writes cheap and reads do a little more work.

## Scaling, in one table

| Technique | What it does | Cost |
|---|---|---|
| Vertical scaling | bigger machine | simple; has a ceiling and a price curve |
| Read replicas | copies that serve reads | replicas lag; reads may be slightly stale |
| Caching | serve hot reads from memory | invalidation; see [caching strategies](/learn/system-design/caching-strategies) |
| Partitioning (sharding) | split data across machines by a key | cross-shard queries and transactions get hard; choose the key carefully |
| Denormalisation | store data pre-joined for a query | duplicates must be kept in step |

The mechanisms behind replicas and shards, and the consistency trade-offs they bring, are covered in [replication](/learn/distributed-systems/replication-strategies), [partitioning](/learn/distributed-systems/partitioning-sharding) and the [CAP theorem](/learn/distributed-systems/cap-theorem).

### Choosing a shard key

A good shard key spreads load evenly **and** keeps each common query on one shard. `user_id` for a messaging app: a user's data lives together, and users are many. A bad key: `country` (India's shard is enormous) or `created_at` (all new writes hit the newest shard).

## SQL versus NoSQL, honestly

The useful distinction isn't the query language. It's **what the database guarantees** (transactions, constraints, consistency) versus **how it scales** (one primary versus partitioned by design). Modern relational databases store JSON well, and many NoSQL databases now offer transactions. Pick by the query patterns and guarantees you need, and name the trade-off.

## Questions interviewers ask

- **SQL or NoSQL for this?** Start from queries and correctness: joins and transactions point to relational; one-key lookups at huge scale point to key-value or wide-column.
- **How does an index speed up a query?** It keeps a sorted structure (a B-tree) so the database finds matching rows in O(log n) instead of scanning all of them.
- **Why not index every column?** Each index slows writes and uses storage.
- **How do you scale reads?** Caching and read replicas, accepting some staleness.
- **How do you scale writes?** Shard by a key that spreads load and keeps common queries on one shard.
- **Where do images go?** In object storage, with their keys and metadata in the database.
