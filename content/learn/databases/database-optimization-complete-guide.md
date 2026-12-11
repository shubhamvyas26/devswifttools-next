---
title: 'Scaling a database: pooling, replicas, partitions and shards'
summary: >-
  The order to scale a relational database in: fix queries, pool
  connections, add caches and read replicas, partition big tables, and shard
  only when one primary truly can't cope, with the costs of each step.
status: published
updated: '2026-12-11'
level: advanced
---

# Scaling a database: pooling, replicas, partitions and shards

A startup's database CPU hits 95% during a launch. The team starts planning a move to sharding, a project of months. A week of profiling later, they find that three queries take 70% of database time: one is missing an index, one runs once per item in a loop (the N+1 problem), and one recomputes a dashboard on every page load. After fixing them, CPU sits at 25%.

Scaling a database is a ladder, and each rung costs more complexity than the last. Most applications never need to climb past the first few. Climb in order, and measure before each step.

## 1. Fix the queries

Turn on `pg_stat_statements` (or MySQL's Performance Schema) and sort by total time. The top few queries usually dominate. Fix them with indexes, by removing N+1 patterns (load related rows in one query with `IN` or a join), and by paginating with keyset pagination (`WHERE id > $last ORDER BY id LIMIT 50`) instead of large `OFFSET`s. Then right-size the server: more RAM so the working set fits in the buffer cache often helps more than anything else.

## 2. Pool connections

Each Postgres connection is a process using several MB. Hundreds of app instances each opening 20 connections will overwhelm it long before the CPU is busy. Put **PgBouncer** (or a pooler built into your platform) in transaction pooling mode in front, and keep the server's connection count modest, roughly a few times the CPU core count. Serverless platforms need this most, because every invocation may open a new connection.

## 3. Cache and replicate reads

![Flowchart: the app writes an order to the primary, which takes all writes and streams the WAL to a replica that applies it a few milliseconds to seconds later; when the app reads its own write from the replica, it may not see it yet](/diagrams/db-scale/replicas.svg)

**Caches** (Redis, or application memory) take repeated reads off the database entirely. Decide how each cached value is invalidated or how stale it may be.

**Read replicas** receive the primary's WAL and serve read-only queries. They scale reads and give a failover target, but they **lag**: a user who saves a profile and reloads may read the old one from a replica. Fixes: read your own recent writes from the primary for a few seconds, route by consistency need, or wait for the replica to reach the write's log position. Replicas don't help write load at all.

## 4. Partition big tables

**Partitioning** splits one huge table into pieces inside one database, usually by time range (`orders_2026_11`, `orders_2026_12`) or by hash. Queries that filter on the partition key touch only the matching partitions, indexes stay small, and dropping old data is an instant `DROP TABLE` of a partition instead of a giant `DELETE`. Postgres has declarative partitioning built in, and `pg_partman` automates creating partitions. Every query should include the partition key, or it scans all partitions.

## 5. Shard, last

![Flowchart: a query for tenant 812 goes to a router, where hash(tenant_id) picks the shard; shard 1 holds tenants A to F, shard 2 holds tenant 812, and there is a shard 3](/diagrams/db-scale/shard.svg)

**Sharding** spreads data across several independent databases, each owning part of the keyspace. It's the only rung that scales writes and storage without limit, and the most expensive:

- **Choose the shard key carefully**: it should spread load evenly and keep most queries on one shard. `tenant_id` in a B2B app is the classic choice. Hot keys, like one giant customer, still need special handling.
- **Cross-shard queries** and transactions become slow or impossible, and unique constraints work only within a shard.
- **Resharding** (moving data when you add shards) is hard, so use many logical shards mapped to fewer machines, or a system that rebalances for you.

Rather than building it yourself, consider **Citus** (sharded Postgres), **Vitess** (sharded MySQL, used by PlanetScale and YouTube), or distributed SQL databases that shard automatically, such as **CockroachDB**, **YugabyteDB**, **TiDB**, Google **Spanner** and Amazon **Aurora DSQL**. They trade some latency per transaction for scale and resilience.

## Questions interviewers ask

- **What would you do first when the database is overloaded?** Find the top queries by total time and fix them, then pool connections.
- **What is replication lag and how do you handle it?** Replicas apply changes after the primary. Read your own writes from the primary, or wait for the replica to catch up.
- **Partitioning versus sharding?** Partitioning splits a table within one database. Sharding splits data across separate databases.
- **How do you choose a shard key?** Even load distribution, and most queries served by one shard, such as tenant ID.
- **Why is OFFSET pagination slow?** The database still reads and discards all skipped rows. Use keyset pagination.
- **What is the N+1 query problem?** Running one query per item in a list instead of one query for all of them.
