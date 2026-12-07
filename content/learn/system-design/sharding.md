---
title: Sharding
summary: >-
  How to split a database across machines: horizontal and vertical
  partitioning, sharding and choosing a shard key, hash, list, range,
  directory and composite schemes, routing, the costs, and when sharding
  is and isn't the right move.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## The database that would have stopped accepting writes

By 2020, Notion kept all its data in one PostgreSQL database, and the database was struggling to keep up. The warning sign was specific: PostgreSQL's VACUUM process, which reclaims space from deleted rows, "began to stall consistently". Worse was the prospect of transaction ID wraparound, "a safety mechanism in which Postgres would stop processing all writes to avoid clobbering existing data" ([Notion's engineering blog](https://www.notion.com/blog/sharding-postgres-at-notion)). One machine had reached the limit of what it could maintain.

Notion split its data into "480 logical shards evenly distributed across 32 physical databases", each piece holding the data for a subset of workspaces. That's sharding, and the decisions Notion had to make (which tables to split, by which key, into how many pieces) are the ones this lesson is about.

## Data partitioning

Partitioning is breaking a database into smaller parts, often spread across several machines, to make it easier to manage, faster and more available. Two common ways:

- **Horizontal partitioning (sharding):** split a table's **rows** into groups, using the value of a partition key, so each group holds some of the rows with the same columns. This is sharding, and the rest of the lesson is about it.
- **Vertical partitioning:** split a table's **columns**, or whole tables, into separate pieces. For example, move large `profile_photo` blobs, or the whole `analytics_events` table, to another store. It's simpler and often comes first. Splitting whole tables apart by business function is [database federation](/learn/system-design/database-federation).

## What sharding is

Sharding splits one table's rows across several databases, called **shards** (or partitions). Each shard has the same schema and holds a subset of the rows, and each row lives on exactly one shard.

The reason is that past a certain point, adding more machines is cheaper and more practical than buying a bigger one ([scalability](/learn/system-design/scalability)). [Read replicas](/learn/system-design/database-replication) spread reads, but every write still goes to one primary; sharding spreads writes too. It can be done in the application, in a proxy, or by the database itself.

## Choosing the shard key

The partition key, or shard key, decides which shard each row lives on, and it shapes everything else. A good one:

- **spreads data and load evenly**, with many distinct values and no single giant one;
- **matches the main queries**, so most requests touch one shard: shard orders by `customer_id` if most queries ask for one customer's orders;
- **keeps data that changes together on one shard**, so transactions stay local.

Notion's blog states the trade-off well: "distributed joins are expensive and transactionality guarantees are typically limited to a single host". Since Notion is used by teams, it partitioned by workspace, so all of one workspace's data sits together.

## Partitioning criteria

![Diagram of three schemes: hash sharding sends hash of user id modulo four to one of four shards; range sharding sends user ids 1 to 1 million to shard 1, 1 to 2 million to shard 2 and so on; directory sharding looks each tenant up in a mapping table that names its shard](/diagrams/prep/sharding/schemes.svg)

### Hash-based

A hash function of the key picks the shard, for example `hash(user_id) mod 4`. Hashing spreads rows evenly, even when keys are sequential. The drawback is changing the number of shards: with `mod n`, adding a shard moves almost every row. [Consistent hashing](/learn/system-design/consistent-hashing), or a fixed number of logical shards (like Notion's 480) mapped onto physical machines and moved whole, avoids that.

### List-based

Each shard holds an explicit list of key values, such as country codes: `IN` and `SG` go to shard 2. It's useful for keeping data in a particular region, but shard sizes can be very uneven.

### Range-based

Each shard holds a contiguous range of key values, for example user ids 1 to 1,000,000 on shard 1. Ranges don't overlap. A correction to a common description, which calls both bounds non-inclusive: in PostgreSQL, "Each range's bounds are understood as being inclusive at the lower end and exclusive at the upper end", so with ranges 1 to 10 and 10 to 20, the value 10 belongs to the second ([PostgreSQL docs](https://www.postgresql.org/docs/current/ddl-partitioning.html)).

Ranges make range queries fast, since they hit one shard, but create hot spots when new keys cluster at one end, as timestamps and rising ids do: every new row goes to the last shard.

### Directory-based

A lookup table maps each key, or each tenant, to its shard. Any tenant can be moved anywhere, and big customers can get their own shard. The lookup table is one more piece of infrastructure that must always be available.

### Composite

Combine two or more methods: partition by one method, then split each partition further, by the same method or another. For example, list by region, then hash within each region.

## Routing

Something must know which shard holds a key:

- **The application**, with a shard map loaded from configuration.
- **A proxy** such as Vitess for MySQL or Citus for PostgreSQL, so the application talks to what looks like one database.
- **The database itself**, as in MongoDB, Cassandra, DynamoDB, CockroachDB and Spanner.

## Advantages

- **Availability:** shards are independent, so one shard failing affects only its share of the data, and each can be managed separately.
- **Scalability:** data, reads and writes are spread across many machines.
- **Security:** sensitive data can be kept in separate partitions with tighter controls.
- **Query performance:** a query searches one smaller shard rather than the whole data set.
- **Manageability:** tables and indexes are split into smaller pieces that are quicker to back up, restore and maintain.

## Disadvantages

- **Complexity:** routing, rebalancing and operations all get harder.
- **Joins across shards:** a query that needs data from several shards has to fetch from each and combine the results. That's slow, and fragile, since the slowest shard decides the response time. Keep such queries off the request path, or build a separate read model or warehouse for them.
- **Transactions across shards** need [distributed transactions](/learn/system-design/distributed-transactions), or a redesign so they don't happen.
- **Unique ids and constraints** across shards need a global scheme, such as Snowflake-style ids.
- **Rebalancing:** when data or load is uneven, such as one huge tenant on one shard, data has to be moved. A hot key can be split by adding a suffix (`group_42#0` to `group_42#7`) and reading from all the pieces; a big tenant can be moved to its own shard. Moving data while the system is live means copying it, keeping the copy in sync, switching over, then deleting the original.

## When to use sharding

Sharding can be the right choice when you need to:

- use many ordinary machines instead of one very large one;
- keep data in particular geographic regions;
- scale quickly by adding shards;
- reduce the load on each machine;
- handle more concurrent connections than one database can.

But sharding is hard to undo. Before it, try the simpler steps: a bigger machine, read replicas and caching, archiving old data, moving large files to object storage, and splitting out unrelated tables. Many systems never need to shard, and many that do could have waited years.

## Questions interviewers ask

1. **What makes a good shard key?** Many distinct values, even load, and a match with the main query pattern so most requests hit one shard.
2. **Why is `hash mod n` a problem when you add a shard?** Almost every key maps to a different shard and has to move; consistent hashing or logical shards fix that.
3. **How would you shard a multi-tenant SaaS product?** By tenant id, as Notion did by workspace, with a directory so big tenants can be moved.
4. **What goes wrong with range sharding on a timestamp?** Every new row lands on the newest shard, which becomes a hot spot.

## Sources

- Notion, [Herding elephants: lessons learned from sharding Postgres at Notion](https://www.notion.com/blog/sharding-postgres-at-notion)
- PostgreSQL, [table partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html)
