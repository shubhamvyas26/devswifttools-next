---
title: Columnar formats and lakehouses
summary: >-
  Why analytics data lives in Parquet, how row groups, column chunks and
  statistics make scans cheap, what table formats like Iceberg and Delta add
  on top of files, and the small-files problem.
status: published
updated: '2026-12-11'
level: intermediate
---

# Columnar formats and lakehouses

A team stores two years of clickstream data as gzipped JSON files in S3: 40 TB. A query for "daily clicks on the pricing page last month" scans all 40 TB and costs $200 per run. Converted to Parquet, partitioned by date, the same query reads 30 GB and costs about 15 cents.

Analytical queries read a few columns from a huge number of rows. File formats designed for that, and table formats that manage those files like a database, are the foundation of the modern **lakehouse**: warehouse-style tables over cheap object storage, readable by many engines.

## Parquet reads only what the query needs

![Flowchart: a query for sum(total) where day = '2026-12-10' opens a Parquet file split into row groups of about 128 MB; row group min and max statistics for day let it skip groups that cannot match; it then reads only the compressed total and day column chunks](/diagrams/de-lake/parquet.svg)

**Apache Parquet** is the standard columnar file format:

- A file is split into **row groups**, and each row group stores each column as a separate **column chunk**. A query reads only the columns it uses.
- Each chunk records **statistics** (min, max, null count). Engines skip whole row groups that can't match the filter, called **predicate pushdown**.
- Values of one column are similar, so they compress very well with dictionary and run-length encoding, plus Zstandard or Snappy. 5–10× smaller than CSV is common.
- It has a real **schema** with types, including nested structures.

**Avro** is the row-oriented counterpart, used for streaming and messages. **ORC** is a Parquet alternative common in the Hive world. **Arrow** is the in-memory columnar format engines use to exchange data without converting it.

Practical tips: aim for files of roughly 100 MB to 1 GB, sort data within files by common filter columns so statistics are useful, and partition directories by a coarse key such as date, not by something with millions of values.

## A table format on top of files

![Flowchart: engines such as Spark, Trino, DuckDB and Snowflake ask a catalog, which points to the current Iceberg metadata, which tracks snapshots, schema and partition statistics, which point to Parquet data files in S3 or GCS](/diagrams/de-lake/iceberg.svg)

A folder of Parquet files isn't a table. There are no atomic updates, two writers can corrupt each other, schema changes are guesswork, and listing millions of files is slow. **Table formats** add a metadata layer that tracks exactly which files make up each version of the table:

- **Apache Iceberg**: snapshots, schema and partition evolution, hidden partitioning, and wide engine support (Spark, Flink, Trino, DuckDB, Snowflake, BigQuery and others). Managed catalogs such as AWS S3 Tables, the Iceberg REST catalog, Polaris and Unity Catalog have made it the de facto open standard.
- **Delta Lake**: the Databricks-led equivalent, with similar features.
- **Apache Hudi**: strong at upserts and incremental processing.

What they give you:

- **ACID commits**: a write becomes visible all at once by swapping a metadata pointer.
- **Time travel**: query the table as of a past snapshot, and roll back a bad load.
- **Row-level updates and deletes** (via `MERGE`), needed for CDC and GDPR deletions, implemented with delete files or by rewriting files.
- **Schema evolution**: add and rename columns safely.

## The small-files problem

Streaming jobs and frequent small loads create thousands of tiny files, and every query then spends its time opening files. Run regular **compaction** (Iceberg's `rewrite_data_files`, Delta's `OPTIMIZE`), expire old snapshots, and clean up orphaned files. Managed services increasingly do this automatically.

## Questions interviewers ask

- **Why is Parquet faster than CSV for analytics?** It reads only needed columns, skips row groups using statistics, and compresses data far better.
- **What is predicate pushdown?** Applying filters at the storage layer, using file and row-group statistics to skip data.
- **What does Iceberg add over plain Parquet files?** Atomic commits, snapshots and time travel, schema evolution and row-level changes.
- **What is a lakehouse?** Warehouse-style tables, built from open table formats, over files in object storage.
- **What is the small-files problem?** Many tiny files make queries slow. Fix it with compaction.
