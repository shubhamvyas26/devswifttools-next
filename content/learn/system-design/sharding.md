---
title: Sharding
summary: >-
  Splitting one database's rows across many machines: horizontal versus
  vertical partitioning, choosing a shard key, hash, range, list and
  composite schemes, routing, hot shards, cross-shard queries, and
  resharding.
status: published
updated: '2026-12-07'
level: intermediate
---
## The one shard that caught fire

A messaging app sharded its messages table by `group_id` across 16 databases. Load was even for months. Then a celebrity created a fan group with two million members, and every message in it landed on shard 11. Shard 11's CPU hit 100%, its replicas fell minutes behind, and every other group that happened to live on shard 11 slowed down with it. The other fifteen shards were at 20%. The shard key spread groups evenly; it didn't spread **load** evenly.

## Why shard

One database machine has limits: how many writes per second it can take, how much data its disks hold, how much of the working set fits in memory. [Read replicas](/learn/system-design/database-replication) help with reads, not writes. **Sharding** (horizontal partitioning) splits the rows of a table across several databases, each holding a subset. Every shard has the same schema and handles only its share of reads and writes.

**Vertical partitioning** is different: split columns or tables apart, for example moving large `profile_photo` blobs or the whole `analytics_events` table to another store. It's simpler and often comes first. Splitting whole tables by business function is [database federation](/learn/system-design/database-federation).

## Choosing the shard key

The shard key decides everything. A good one:

- **spreads data and load evenly** (high cardinality, no single giant value);
- **matches the main queries**, so most requests hit one shard: shard orders by `customer_id` if most queries are "this customer's orders";
- **keeps data that's changed together on one shard**, so transactions stay local.

## Schemes

![Diagram of three schemes: hash sharding sends hash of user id modulo four to one of four shards; range sharding sends user ids 1 to 1 million to shard 1, 1 to 2 million to shard 2 and so on; directory sharding looks each tenant up in a mapping table that names its shard](/diagrams/system-design/shard-schemes.svg)

| Scheme | How a row's shard is chosen | Good | Bad |
|---|---|---|---|
| Hash | `hash(key) mod n`, or a hash ring | Even spread | Range queries hit every shard; changing `n` moves most keys |
| Range | Key ranges per shard (`A–F`, `G–M`…) | Range scans on one shard | Hot spots when new keys cluster, like timestamps or rising ids |
| List | Explicit values per shard (`IN`, `SG` → shard 2) | Data residency by country | Uneven sizes |
| Directory | A lookup table maps each key or tenant to a shard | Move any tenant anywhere | The lookup table is extra infrastructure to keep available |
| Composite | Combine, e.g. list by region, then hash within it | Fits complex needs | More to reason about |

Plain `hash mod n` moves almost every key when you add a shard. [Consistent hashing](/learn/system-design/consistent-hashing) or a fixed number of logical partitions (say 1,024, assigned to physical machines and moved whole) avoids that.

## Routing

Something must know which shard holds a key:

- **In the application**, with a shard map loaded from config.
- **In a proxy** such as Vitess (MySQL) or Citus (PostgreSQL), so the app talks to what looks like one database.
- **Built into the database**, as in MongoDB, Cassandra, DynamoDB, CockroachDB and Spanner.

## The costs

- **Cross-shard queries** ("top 10 products across all orders") must ask every shard and merge results: slow, and fragile at the tail. Keep such queries off the request path, or build a separate read model or warehouse for them.
- **Cross-shard transactions** need [distributed transactions](/learn/system-design/distributed-transactions) or a redesign so they don't happen.
- **Unique constraints and ids** across shards need a global id scheme (Snowflake-style ids, or a range allocator).
- **Hot shards**, as in the story. Mitigations: split a hot key by adding a suffix (`group_42#0` … `group_42#7`) and fan reads across the pieces, give big tenants their own shard via a directory, cache hot reads.
- **Resharding** while live: copy data to new shards, keep it in sync with change data capture, switch reads and writes over, then delete the old copies. Plan for it from the start by using many logical partitions.

## When not to shard

Sharding is a one-way door. Before it: scale the machine up, add read replicas and caching, archive old data, move large blobs to object storage, and split out unrelated tables. Many companies never need to shard, and many that do could have waited years.

## Questions interviewers ask

1. **How do you pick a shard key?** For even load, for the main query to hit one shard, and so that data changed together lives together.
2. **Hash or range sharding?** Hash for even spread with point lookups; range when you need range scans and keys don't arrive in order.
3. **What is a hot shard and how do you fix it?** One shard with far more load than others; split the hot key, isolate big tenants, or cache.
4. **How do you query across shards?** Scatter-gather to all shards and merge, or better, maintain a separate read model for those queries.
5. **How do you add shards without downtime?** Use many logical partitions or consistent hashing, copy and sync data with change capture, then switch traffic over.
