---
title: Choosing a database
summary: >-
  A practical way to pick a database in 2026: why Postgres is the default,
  row stores versus column stores, when key-value, document, search and
  vector stores earn their place, and the questions to ask first.
status: published
updated: '2026-12-11'
level: intermediate
---

# Choosing a database

A three-person startup runs Postgres, MongoDB, Elasticsearch, Redis, Kafka and a graph database, because each was "the best tool for its job". Most of their time now goes to keeping six systems in sync, backed up and upgraded, and a bug where search results show products deleted hours ago is still open.

Every database you add costs operations, failure modes and consistency problems between them. The best choice is usually the fewest systems that meet your real requirements, and for most applications that starts with one relational database.

## Start with Postgres, leave for a reason

![Flowchart: new application data goes into PostgreSQL, which covers relational data, JSONB, full-text search and pgvector; add Redis or Valkey for hot reads such as caches, rate limits and queues; ClickHouse or DuckDB for heavy analytics over billions of rows; and DynamoDB or Cassandra when you have outgrown one primary and need huge scale with key-based access](/diagrams/db-choose/tree.svg)

**PostgreSQL** is the default for new applications, and for good reasons: real transactions and constraints, a strong query planner, and extensions that cover many "specialist" needs well enough:

- `jsonb` with GIN indexes for flexible, document-style data
- full-text search, and `pg_trgm` for fuzzy matching
- **pgvector** for embeddings and similarity search
- PostGIS for geospatial queries
- partitioning for large time-series tables, and TimescaleDB if you need more

MySQL is an equally sound choice if your team knows it. SQLite is excellent for embedded, single-server and edge use, especially with replication tools like LiteFS or Turso's libSQL.

Leave Postgres for a specific, measured reason: search relevance and scale that justify **Elasticsearch** or **OpenSearch**, analytics that need a column store, write volume beyond one primary, or a need for global, multi-region writes.

## Row stores and column stores

![Flowchart: fetching order 42 needs one whole row, which suits a row store for OLTP, like Postgres or MySQL, where a row is stored together on disk; revenue by month over 2 billion rows needs two columns of every row, which suits a column store for OLAP, like ClickHouse or DuckDB, where columns are compressed together](/diagrams/db-choose/oltp.svg)

**OLTP** (transactional) workloads read and write a few whole rows at a time. Row stores keep each row together on disk, which suits them. **OLAP** (analytical) workloads scan a few columns across billions of rows. Column stores keep each column together and compress it heavily, so they read a fraction of the data and scan it with vectorised execution, often 100× faster for those queries.

- **DuckDB**: in-process analytics on files and tables, superb for local analysis and pipelines.
- **ClickHouse**: a fast open-source server for event and log analytics.
- **Snowflake**, **BigQuery**, **Databricks**: managed warehouses and lakehouses, often over **Parquet** files in **Apache Iceberg** or Delta tables.

Don't run heavy analytics on your production primary. Replicate the data to an analytical store, as the data engineering lessons describe.

## Other families

- **Key-value** (Redis/Valkey, DynamoDB): very fast access by key. DynamoDB scales almost without limit if you design keys for your access patterns.
- **Wide-column** (Cassandra, ScyllaDB): huge write volumes across data centres, queries designed table by table.
- **Document** (MongoDB): flexible JSON documents, good when data is naturally document-shaped and read whole. Postgres `jsonb` covers many of the same cases.
- **Search** (Elasticsearch, OpenSearch, Typesense, Meilisearch): relevance ranking, facets and typo tolerance.
- **Vector** (pgvector, Qdrant, Milvus, Pinecone): nearest-neighbour search on embeddings. Start with pgvector unless you have hundreds of millions of vectors.
- **Distributed SQL** (CockroachDB, YugabyteDB, Spanner, Aurora DSQL): SQL and transactions across regions, with higher per-query latency.

## Questions to ask first

1. What are the main queries, and how fast must they be?
2. How much data, how fast is it growing, and what are the read and write rates?
3. What consistency do you need? Money and stock need transactions.
4. What does your team already run well? Operational skill is a real requirement.
5. Managed or self-hosted, and what will it cost at 10× the data?

## Questions interviewers ask

- **SQL or NoSQL?** Start relational for most applications. Choose NoSQL for a specific need, such as massive key-based scale or very flexible schemas.
- **OLTP versus OLAP?** Many small transactions on whole rows, versus large scans and aggregates over a few columns.
- **Why are column stores faster for analytics?** They read only the needed columns, compress them well and process them in vectorised batches.
- **When would you add Elasticsearch?** When search relevance, facets or scale outgrow Postgres full-text search.
- **What is the cost of adding another database?** Operations, backups, monitoring, and keeping data consistent between systems.
