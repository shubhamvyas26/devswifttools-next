---
title: Data modelling
summary: >-
  Designing tables that stay correct as the product grows: normalisation and
  when to break it, keys and constraints, modelling relationships, JSON
  columns, and designing from access patterns for relational and NoSQL stores.
status: published
updated: '2026-12-11'
level: intermediate
---

# Data modelling

An e-commerce app stores the customer's name and email on every order row, to save a join. A customer changes their email. Now their old orders show the old address, the "orders by customer" report splits them into two people, and a GDPR deletion request misses 40 rows that still hold the old email.

A data model is the set of decisions that's hardest to change later: once millions of rows and dozens of services depend on a shape, you live with it. A few principles keep it correct, and designing from the queries keeps it fast.

## Store each fact once

![Flowchart: an orders table that repeats customer_name and customer_email on every order is normalised into a customers table with id, name and email stored once, and an orders table with id and customer_id referencing customers.id as a foreign key. Change an email in one place; denormalise later, on purpose, for a measured read](/diagrams/db-model/normal.svg)

**Normalisation** means each fact lives in exactly one place, and everything else refers to it by key. In practice, aim for third normal form: every column in a table describes the whole key and nothing but the key. Signs you've missed it: repeated groups of columns (`phone1`, `phone2`, `phone3`), the same value copied across rows, and updates that must touch many rows to change one fact.

**Denormalise on purpose** when a measured read needs it: a cached `order_count` on customers, a copy of the shipping address *as it was* at order time (which is a different fact from the customer's current address, so it belongs on the order), or a read-optimised projection built from events. Document who keeps the copy in sync.

## Keys and constraints

- **Primary keys**: a surrogate `bigint` identity or a **UUIDv7** (time-ordered, so it indexes well, and `uuidv7()` is built into Postgres 18). Avoid natural keys like email that can change. Avoid random UUIDv4 as the primary key of big tables.
- **Foreign keys** keep references valid. Index them, and choose `ON DELETE` behaviour deliberately: `RESTRICT` by default, `CASCADE` only for true children.
- **Constraints are free bug prevention**: `NOT NULL` on required columns, `UNIQUE` (including partial ones like `UNIQUE (email) WHERE deleted_at IS NULL`), `CHECK (quantity > 0)`, and Postgres exclusion constraints for non-overlapping bookings.
- **Types**: `numeric` or integer cents for money, never `float`. `timestamptz` for moments in time. `text` with a `CHECK` or a lookup table for statuses.

## Modelling relationships

- **One-to-many**: a foreign key on the "many" side (`orders.customer_id`).
- **Many-to-many**: a join table (`product_tags (product_id, tag_id)`), which can carry its own data, such as when the tag was added.
- **Hierarchies**: `parent_id` with recursive CTEs, or a closure table or `ltree` for heavy tree queries.
- **History**: an append-only history table, or temporal columns (`valid_from`, `valid_to`) when you need "what was true on date X".
- **Soft deletes** (`deleted_at`): every query and unique index must account for them. Often an archive table is simpler.
- **JSON columns** (Postgres `jsonb`) suit genuinely variable attributes, like product specs per category, and payloads you store but don't query relationally. Don't hide core, queried fields inside JSON. You lose constraints, types and good statistics.

## Design from the queries

![Flowchart: list the access patterns, such as orders for a customer newest first; choose keys and indexes, such as (customer_id, created_at DESC); choose tables or documents so what is read together lives together; check with real volumes using EXPLAIN on a copy of production size](/diagrams/db-model/access.svg)

Start from the questions the application asks, with their frequency and latency needs. For a relational database, a normalised model plus the right indexes serves most patterns. For **DynamoDB**, **Cassandra** or **MongoDB**, the access patterns *are* the design: you choose partition and sort keys so each query reads one partition, and you often duplicate data across tables or items to make that true. Those stores reward knowing your queries up front, and punish new ones.

Then test with realistic volumes. A model that's fine with 1,000 rows can fail at 100 million.

## Changing the model safely

Schemas change, so make changes backward compatible: **expand, migrate, contract**. Add the new column or table, write to both, backfill in batches, switch reads, then remove the old one in a later release. Avoid long locks: in Postgres, add columns with constant defaults (instant since version 11), create indexes `CONCURRENTLY`, and add foreign keys `NOT VALID` then `VALIDATE` separately.

## Questions interviewers ask

- **What is normalisation?** Storing each fact once and referring to it by key, so updates happen in one place.
- **When would you denormalise?** For a measured read-performance need, or when a copy is really a different fact, like an address at order time.
- **How do you model many-to-many?** A join table with foreign keys to both sides.
- **What primary key would you choose?** A bigint identity or UUIDv7, not a changeable natural key.
- **How does modelling for DynamoDB differ?** You design keys and items around the known access patterns, often duplicating data.
- **How do you change a schema without downtime?** Expand, migrate, contract, with backfills in batches and non-blocking index builds.
