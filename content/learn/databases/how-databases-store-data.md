---
title: How databases store data
summary: >-
  Pages, the write-ahead log, and the two storage engine designs behind
  almost every database: B-trees for read-heavy work and LSM trees for
  write-heavy work, with what each costs you.
status: published
updated: '2026-12-11'
level: intermediate
---

# How databases store data

A team moves an event-ingestion table from Postgres to Cassandra because "Postgres can't keep up with writes". Ingestion speeds up a lot. Then the product team asks for "the latest event per device", a query that took milliseconds in Postgres, and in Cassandra it either needs a new table designed for that exact query or a full scan.

Neither database is better. They sit on different **storage engines**, built on opposite trade-offs: one keeps data sorted in place so reads are cheap, the other appends writes and sorts later so writes are cheap. Knowing which one you're on explains a database's strengths, its failure modes and its tuning knobs.

## Pages and the write-ahead log

Databases read and write disk in fixed-size **pages**: 8 KB in Postgres, 16 KB in MySQL's InnoDB. Rows live inside pages, and a **buffer pool** (Postgres's `shared_buffers`) caches hot pages in memory. Reading one row from a cold page costs a whole page read, which is why data that's read together should be stored together.

Before changing any page, the database appends a description of the change to the **write-ahead log** (WAL, or redo log) and flushes it to disk at commit. If the server crashes, it replays the log on restart. That gives durability without writing every changed page immediately, and the same log stream powers replication and point-in-time recovery.

## B-trees: sorted pages, updated in place

![Flowchart: a root page splits keys 1 to 1,000,000 into ranges; an internal page narrows to 1,000 keys; a leaf page maps key 4821 to a row location; the heap or table page holds the row itself. With about 500 keys per 8 KB page, three or four levels cover hundreds of millions of rows](/diagrams/db-store/btree.svg)

A **B-tree** (strictly, a B+tree) keeps keys sorted in a shallow, wide tree of pages. Each internal page holds hundreds of keys pointing to child pages, so finding any key takes three or four page reads even in a huge table, and the top levels are almost always cached. Leaves are linked, so range scans ("orders from March") walk sideways through them.

Writes update pages in place. When a page fills, it **splits** in two, which is why random keys like UUIDv4 cause more splits and fragmentation than increasing keys like `bigserial` or UUIDv7.

B-trees are used by Postgres, MySQL/InnoDB, SQL Server, Oracle and SQLite. In InnoDB, the table itself is a B-tree ordered by primary key (a **clustered index**). In Postgres, rows go in an unordered **heap**, and every index points into it.

## LSM trees: append now, sort later

![Flowchart: a write is appended to the WAL, then inserted into the memtable, which is sorted and in RAM; when full it is flushed to immutable SSTable files; compaction merges files and drops old versions, producing fewer, larger files](/diagrams/db-store/lsm.svg)

A **log-structured merge tree** never updates in place. Writes go to the WAL and an in-memory sorted table (the **memtable**). When it fills, it's written out as an immutable sorted file (an **SSTable**). Background **compaction** merges files, keeping only the newest version of each key and dropping deleted ones (marked by **tombstones**).

Writes are fast sequential appends. Reads may have to check the memtable and several files, so LSM engines use per-file **Bloom filters** to skip files that can't contain a key. Used by RocksDB (inside CockroachDB's Pebble, TiKV and many others), Cassandra, ScyllaDB, LevelDB and HBase.

## The trade-offs

- **Read amplification**: how many pages a read touches. Lower for B-trees.
- **Write amplification**: how many bytes hit disk per byte written. B-trees rewrite whole pages for small changes. LSM trees rewrite data during compaction.
- **Space amplification**: LSM trees hold old versions until compaction. B-trees leave free space in half-full pages, and Postgres keeps dead row versions until `VACUUM`.

Rule of thumb: B-trees for read-heavy transactional work with range queries and secondary indexes. LSM trees for write-heavy ingestion, time series and huge key-value workloads. And design for the engine's grain: in Cassandra, model one table per query.

## Questions interviewers ask

- **What is a write-ahead log for?** Durability and crash recovery: changes are logged before pages are written, and replayed after a crash.
- **Why are B-tree lookups fast on huge tables?** High fan-out keeps the tree three or four levels deep, and the top levels are cached.
- **How does an LSM tree handle writes?** Append to a log and an in-memory table, flush sorted immutable files, and merge them in the background.
- **B-tree or LSM for a write-heavy workload?** Usually LSM, at the cost of more expensive reads and compaction work.
- **Why do random UUID primary keys hurt?** Inserts land on random pages, causing page splits, fragmentation and poor cache use. Use sequential or time-ordered IDs such as UUIDv7.
