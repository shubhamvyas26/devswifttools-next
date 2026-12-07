---
title: NoSQL databases
summary: >-
  What NoSQL means and the main families: document, key-value, graph,
  time-series, wide-column and multi-model databases, with what each is
  good and bad at, and examples.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## When the index no longer fitted in memory

Discord launched in 2015 with every message stored in MongoDB, in one collection with a single index on channel and time. That was a deliberate choice for building quickly, and it worked for a while. Then, as Discord's engineers wrote, "Around November 2015, we reached 100 million stored messages and at this time we started to see the expected issues appearing: the data and the index could no longer fit in RAM and latencies started to become unpredictable" ([Discord's engineering blog](https://discord.com/blog/how-discord-stores-billions-of-messages)). They moved messages to Cassandra, a wide-column database built to spread a huge, constantly growing data set across many machines.

Both are "NoSQL" databases. They're also very different from each other, and the choice between them came down to how the data was read and how fast it grew. That's the story of the NoSQL family in general.

## What NoSQL is

NoSQL is a broad name for databases that don't use the relational model of tables and joins, and don't use SQL as their main language. They're also called non-relational databases. Most don't require every record to follow a fixed schema.

You'll often read that NoSQL databases follow the BASE consistency model rather than ACID. That was a fair summary once and is a generalisation now: MongoDB supports transactions across multiple documents ([MongoDB docs](https://www.mongodb.com/docs/manual/core/transactions/)), and DynamoDB can group several writes into "a single all-or-nothing" operation ([AWS docs](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)). Check what each database actually guarantees. [ACID and BASE](/learn/system-design/acid-and-base) covers both models.

Here's the same order in each family's terms:

![Diagram: one order, id 42 for customer Asha with items lamp and rug, stored five ways: in a key-value store under key order:42 as an opaque value fetched only by key; in a document store as one JSON document with nested items, queryable by any field; in a wide-column store in partition Asha with rows sorted by order time; in a graph as nodes for Asha, the order and each item joined by PLACED and CONTAINS edges; and in a time-series database as a data point at a timestamp](/diagrams/prep/nosql-databases/families.svg)

## Document

A document database stores each record as a document, usually JSON or a binary form of it, with fields that can nest. Related data that's read together, like an order and its items, can live in one document and be read in one go. Document databases are general-purpose and serve both everyday application data and some analytics.

- **Advantages:** intuitive, because documents look like the objects in your code; flexible; usually easy to spread across machines.
- **Disadvantages:** the lack of an enforced schema is also a weakness, since nothing stops bad or inconsistent data; relationships between documents are weaker than relational joins.
- **Examples:** [MongoDB](https://www.mongodb.com/), [Amazon DocumentDB](https://aws.amazon.com/documentdb/), [CouchDB](https://couchdb.apache.org/)

## Key-value

A key-value store is the simplest kind: it stores pairs of a key and a value, and you get a value back by asking for its key.

- **Advantages:** simple and fast; scales to very high traffic; well suited to sessions, caches and lookups by id.
- **Disadvantages:** you can do little beyond get, put and delete by key; you generally can't filter or search by what's inside values; no complex queries.
- **Examples:** [Redis](https://redis.io/), [Memcached](https://memcached.org/), [Amazon DynamoDB](https://aws.amazon.com/dynamodb/) (which supports "both key-value and document data models", per [AWS](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html)), [Aerospike](https://aerospike.com/)

## Graph

A graph database stores data as **nodes** (things) and **edges** (relationships between them), each of which can carry properties. Because relationships are stored directly, following them, say friends of friends who bought this product, is one operation instead of a chain of joins.

- **Advantages:** fast queries that follow relationships; flexible; the data model matches how people draw the problem.
- **Disadvantages:** more complex to run and to scale across machines. Query languages have differed between products (Neo4j's Cypher, Apache TinkerPop's Gremlin), but there is now an ISO standard graph query language, GQL, which Neo4j describes as drawing on Cypher ([Neo4j](https://neo4j.com/blog/cypher-and-gql/gql-international-standard/)), so "no standard query language" is no longer quite true.
- **Use cases:** fraud detection, recommendations, social networks, network maps.
- **Examples:** [Neo4j](https://neo4j.com/), [ArangoDB](https://arangodb.com/), [Amazon Neptune](https://aws.amazon.com/neptune/), [JanusGraph](https://janusgraph.org/)

## Time series

A time-series database is built for data stamped with a time: measurements that arrive in order and are mostly read as ranges, like CPU use every ten seconds.

- **Advantages:** fast writes of new points and fast reads of time ranges; compact storage; built-in tools for downsampling old data and expiring it.
- **Use cases:** sensor and IoT data, metrics and monitoring, financial prices.
- **Examples:** [InfluxDB](https://www.influxdata.com/), [Prometheus](https://prometheus.io/), [TimescaleDB](https://www.timescale.com/), [Apache Druid](https://druid.apache.org/)

## Wide column

A wide-column store groups data into partitions spread across many machines; within a partition, rows are sorted, and different rows can have different columns. Cassandra describes itself as implementing "a partitioned wide-column storage model with eventually consistent semantics" ([Cassandra docs](https://cassandra.apache.org/doc/latest/cassandra/architecture/overview.html)). Reads are fast when they fetch one partition, or a sorted slice of it, such as the latest 50 messages in a channel, which is exactly Discord's case.

- **Advantages:** scales to enormous data sets across many machines; very high write throughput.
- **Disadvantages:** you design the tables around the queries you'll run, and other queries are slow or impossible; costly to run at small scale.
- **Use cases:** message histories, event logs, large-scale analytics, data keyed by user or device.
- **Examples:** [Bigtable](https://cloud.google.com/bigtable), [Apache Cassandra](https://cassandra.apache.org/), [ScyllaDB](https://www.scylladb.com/)

## Multi-model

A multi-model database supports several of these models, say document, graph and key-value, in one system, so different parts of an application can use the model that suits them without running several databases.

- **Advantages:** flexibility; one system to run for a project with mixed needs.
- **Disadvantages:** complex, and each model may be less mature than a database built only for it.
- **Examples:** [ArangoDB](https://arangodb.com/), [Azure Cosmos DB](https://azure.microsoft.com/products/cosmos-db), [Couchbase](https://www.couchbase.com/)

## Questions interviewers ask

1. **Which NoSQL family for user sessions?** Key-value: every read and write is by session id.
2. **Which for a chat app's message history?** Wide-column, partitioned by channel and sorted by time, as Discord did; or a document store at smaller scale.
3. **Which for "people you may know"?** A graph database, because the query follows relationships several steps out.
4. **Do NoSQL databases support transactions?** Many do now, at least within one partition or document and often across several; check the specific database.

## Sources

- Discord, [How Discord stores billions of messages](https://discord.com/blog/how-discord-stores-billions-of-messages)
- MongoDB, [transactions](https://www.mongodb.com/docs/manual/core/transactions/); AWS, [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html) and [what is DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html)
- Apache Cassandra, [architecture overview](https://cassandra.apache.org/doc/latest/cassandra/architecture/overview.html)
- Neo4j, [GQL as an international standard](https://neo4j.com/blog/cypher-and-gql/gql-international-standard/)
