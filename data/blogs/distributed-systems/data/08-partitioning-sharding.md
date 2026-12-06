---
title: "Partitioning and Sharding at Scale"
description: "Splitting data across machines: range versus hash partitioning, choosing keys and compound keys, hot spots, secondary indexes, rebalancing with fixed partitions, routing requests, and when not to shard yet."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["sharding", "partitioning", "consistent-hashing", "scalability", "distributed-databases"]
date: "2024-02-08"
author: "DevSwiftTools"
readtime: "20 min"
---

# Partitioning and Sharding at Scale

## When replicas aren't enough

500 million users, each with about 150 KB of profile, activity and preferences, comes to roughly 75 TB. Read replicas spread the reads, but every replica still holds all 75 TB, and every write still goes through one primary. If the primary tops out at 10,000 writes a second and you need 50,000, more replicas don't help.

**Partitioning** (called **sharding** when the partitions live on different machines) splits the data so each machine holds a subset. Ten machines hold 7.5 TB each and share the writes. Partitioning usually goes together with replication: each partition is also copied to a few machines for safety. See [replication](/blogs/distributed-systems/data/07-replication-strategies).

The hard questions: which data goes where, what happens when some data is much busier than the rest, how to add machines without copying everything, and how to answer queries that need many partitions.

## Range or hash

| | Key range | Hash of key |
|---|---|---|
| How | Each partition owns a contiguous range: users 1–1M, 1M–2M; or January, February | `hash(key)` decides the partition |
| Range scans ("orders from last week") | Efficient: one or a few partitions | Must ask every partition |
| Load spreading | Uneven if keys cluster: new users, today's dates and popular prefixes all land in one partition | Even, as long as no single key is hot |
| Examples | HBase, Bigtable, CockroachDB and TiDB (ranges that split automatically) | Cassandra, DynamoDB, Redis Cluster, MongoDB hashed shard keys |

Time-ordered keys are the classic range trap. Partition events by timestamp, and every write today hits the same partition while the rest sit idle. Range partitioning by time works for archives and analytics, with today's partition expected to be hot. For write-heavy current data, hash something else first.

Don't use `hash(key) % N` with N being the number of machines. Changing N moves almost every key. Either use [consistent hashing](/blogs/distributed-systems/data/36-consistent-hashing), or hash into a large, fixed number of partitions and move whole partitions between machines (below).

## Choosing the partition key

The partition key decides everything that follows. A good key:

- **has many distinct values with similar load**: user ID, tenant ID, order ID;
- **matches how you query**: the common queries should need one partition, so if you nearly always look things up by customer, partition by customer;
- **keeps things that change together in one partition**, so transactions stay local (all of a customer's orders with the customer).

**Compound keys** do both: one part chooses the partition, and the rest sorts rows within it. In Cassandra:

```sql
CREATE TABLE user_activity (
    user_id     bigint,
    day         date,
    event_time  timestamp,
    event       text,
    PRIMARY KEY ((user_id, day), event_time)
) WITH CLUSTERING ORDER BY (event_time DESC);

-- One partition, read in order: fast
SELECT * FROM user_activity WHERE user_id = 42 AND day = '2024-06-01' LIMIT 50;
```

Including `day` in the partition key stops a very active user's history from growing into one enormous partition. The cost is that reading a week means seven partition lookups.

## Hot spots

Even with good hashing, one key can be hot: a celebrity's profile, a flash-sale product, one giant tenant.

- **Cache** hot reads in front of the database.
- **Split the key**: write to `item-42#0` through `item-42#9` and combine on read. This works for counters and logs, at the cost of reads fanning out.
- **Give big tenants their own partitions or shards**, through a directory that maps tenant to shard.
- **Monitor per-partition load**, not just the cluster average. A cluster at 30% CPU can have one partition at 100%.

## Secondary indexes

Partitioning by user ID makes "find users by email" hard. Two options:

- **Local indexes**: each partition indexes only its own rows. Writes are cheap, but a lookup by email must ask every partition (scatter-gather), and its latency is the slowest partition's.
- **Global indexes**: the index is partitioned by the indexed value (email) and points at the owning partition. Lookups go straight there, but each write touches two partitions, and the index usually updates asynchronously. DynamoDB's global secondary indexes work this way.

Often the simplest answer is a separate lookup table keyed by email, or a search engine fed by change events.

## Rebalancing

Data grows and machines are added. Moving data must be gradual, and must not change which partition a key belongs to.

![Flowchart: create 1,024 partitions up front, far more than nodes, so ten nodes hold about 102 each; when node 11 is added, about 93 whole partitions move to it a few at a time, each copied, caught up from the log and switched in the partition map; keys never change partition, only partitions change node](/diagrams/partitioning/rebalance.svg)

- **Many fixed partitions** (Elasticsearch shards, Riak, Couchbase vBuckets, Redis Cluster's 16,384 hash slots): choose a partition count well above the node count you'll ever need. Adding a node moves whole partitions and nothing gets rehashed.
- **Dynamic splitting** (HBase, CockroachDB, TiDB, MongoDB chunks): ranges split when they grow past a size and move when nodes are added. It adapts to data, but needs a coordinator.
- **Throttle moves** and keep a human in the loop for large ones. Automatic rebalancing during an incident moves load onto a cluster that's already struggling.

## Routing requests

Something must know which machine owns which partition:

![Flowchart: three routing styles: any node forwards requests to the owner, a routing tier such as mongos or Vitess vtgate forwards them, or a smart client holds the partition map and goes direct; all of them read the partition map from ZooKeeper, etcd or the cluster's own metadata](/diagrams/partitioning/routing.svg)

Cassandra nodes forward requests between themselves. MongoDB and Vitess use routers. Redis Cluster and Kafka clients keep the map themselves and are redirected when it changes. Whichever you use, the map needs a reliable home, usually a consensus-backed store.

## Queries that span partitions

Partitioning makes single-key work fast and cross-partition work expensive:

- **Joins** across shards must happen in the application or a query layer. Co-locate data that's joined together (same partition key), or denormalise.
- **Aggregates** (counts, sums over everything) scatter to every partition and gather. Precompute them in a separate store.
- **Transactions** across partitions need a database that supports them (Spanner, CockroachDB) or a [saga](/blogs/distributed-systems/messaging/31-saga-pattern).
- **Unique constraints** across partitions (unique email) need a lookup table owned by one partition, or a global index.

## Before you shard

Sharding a relational database by hand is a large, permanent cost: every query must know the key, cross-shard features disappear, and operations multiply. First try:

1. query and index fixes, and caching;
2. a bigger primary, and read replicas;
3. moving whole tables or features to separate databases (functional partitioning);
4. archiving old data, and native table partitioning (PostgreSQL declarative partitioning) inside one server.

When you do need it, prefer a database that shards for you (Vitess or Citus over hand-rolled MySQL or PostgreSQL sharding, or a natively distributed database) over doing it in application code.

## Key takeaways

- Partitioning spreads data and writes. Replication copies them. Most systems need both.
- Range partitioning suits scans but creates hot spots on sequential keys. Hashing spreads load but loses range queries.
- Choose a partition key with many evenly loaded values that matches your main queries. Use compound keys to bound partition size.
- Plan for hot keys, secondary indexes and cross-partition queries from the start.
- Rebalance by moving whole partitions, never by rehashing keys.
- Exhaust simpler options before sharding, and prefer databases that shard for you.

## Questions to think about

1. **Orders are range-partitioned by creation time, and one node is overloaded. Why?** All new orders land in the newest range. Hash by order or customer ID, or add a hashed prefix.
2. **You partition by user ID and need to look users up by email. Options?** A global secondary index, a separate email-to-user table, or scatter-gather if lookups are rare.
3. **Why create 1,024 partitions for 10 nodes?** So adding nodes moves whole partitions and keys never need rehashing.
4. **A single tenant generates 40% of the traffic. What do you do?** Give it dedicated shards through a directory, and split its hot keys if needed.
5. **When is a second database for one feature better than sharding?** When the load comes from one area (analytics, search, sessions) that can live separately with no cross-database joins.
