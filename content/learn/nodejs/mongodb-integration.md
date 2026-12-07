---
title: MongoDB from Node
summary: >-
  Using MongoDB from Node with the official driver: query operator
  injection, documents and schema design (embed or reference),
  validation with JSON Schema or Mongoose, indexes and explain,
  unique constraints, transactions, and when a document database fits.
status: published
updated: '2026-12-06'
level: intermediate
---

# MongoDB from Node

A login endpoint looks up the user with the fields from the request body:

```js
const user = await users.findOne({ email: req.body.email, password: req.body.password });
```

An attacker sends this JSON:

```json
{ "email": { "$ne": null }, "password": { "$ne": null } }
```

The JSON parser turns those into objects, and MongoDB reads them as query operators: "email not equal to null and password not equal to null". `findOne` returns the first user in the collection. Against a test collection, it logged in as `a@x.com` without knowing any password. (Storing plain passwords is a second bug; see [authentication](/learn/nodejs/authentication-fundamentals).)

This is **NoSQL injection**. There's no query string to parameterise; the danger is objects where you expected strings. Validate types at the boundary:

```js
const { email, password } = LoginSchema.parse(req.body); // z.string() for both
```

Mongoose's `sanitizeFilter` option strips `$` keys as a second line of defence.

## The driver

```js
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI); // pooled; create once
await client.connect();
const orders = client.db("shop").collection("orders");

await orders.insertOne({ customerId, items, total: 4200, createdAt: new Date() });
const recent = await orders.find({ customerId }).sort({ createdAt: -1 }).limit(20).toArray();
await orders.updateOne({ _id: id }, { $set: { status: "paid" } });
```

Create one `MongoClient` per process and reuse it; it manages a connection pool. Use update operators (`$set`, `$inc`, `$push`) for partial changes; `replaceOne` replaces the whole document.

## Schema still matters

MongoDB doesn't require a schema, which also means it won't catch mistakes. A query with a typo, `{ emial: "a@x.com" }`, matched zero documents without any error. Enforce structure in one of two places:

- **In the database**: a `$jsonSchema` validator on the collection rejects bad writes from any client.
- **In the application**: Mongoose schemas, or zod validation before writes.

Doing both is common: the database for invariants, the application for friendly errors.

## Embed or reference

![Diagram: an order document embeds its line items, which are always read with it and bounded in number, and references the customer by id, because the customer is shared by many orders and changes on its own](/diagrams/nodejs/mongodb-integration.svg)

| Embed (sub-documents) | Reference (store an ID) |
|---|---|
| Data read together: an order's line items, an address | Data shared or read independently: products, users |
| One-to-few, bounded | One-to-many unbounded, many-to-many |
| One read, atomic single-document updates | Needs a second query or `$lookup` |

Documents are limited to 16 MB, and a document with an ever-growing array (every comment on a popular post) gets slow to update; reference those instead. Design around the queries the application makes, not around the entities.

## Indexes

Without an index, a query scans every document: `explain()` shows `COLLSCAN`. With one, it shows an index scan (`IXSCAN`, or `EXPRESS_IXSCAN` for simple equality lookups in recent versions).

```js
await users.createIndex({ email: 1 }, { unique: true });
await orders.createIndex({ customerId: 1, createdAt: -1 }); // filter, then sort
```

A unique index is the only reliable way to prevent duplicates: a second insert of the same email fails with error code `11000`. Checking "does it exist?" before inserting is a race. For compound indexes, follow the ESR rule: **e**quality fields first, then **s**ort fields, then **r**ange fields.

## Transactions

Single-document updates are atomic. For changes across documents or collections, MongoDB supports multi-document transactions on replica sets (which includes Atlas):

```js
await client.withSession(session =>
  session.withTransaction(async () => {
    await accounts.updateOne({ _id: from }, { $inc: { balance: -amount } }, { session });
    await accounts.updateOne({ _id: to }, { $inc: { balance: amount } }, { session });
  }),
);
```

Pass the `session` to every operation, or that operation runs outside the transaction. If you find you need transactions everywhere, reconsider the schema: often embedding turns the change into a single-document update.

## When MongoDB fits

Good fits are data that's naturally document-shaped and read as a whole (catalogues, content, user profiles, event payloads), structure that varies or evolves, and horizontal scaling with sharding. Heavily relational data, many-table joins and reporting fit a relational database better. Many teams default to PostgreSQL and use its `jsonb` columns for the document-shaped parts ([PostgreSQL](/learn/nodejs/postgresql-integration)).

## Questions interviewers ask

- **What is NoSQL injection?** User input containing query operators such as `$ne` that change the query's meaning; prevent it by validating types.
- **Embed or reference?** Embed bounded data read together; reference shared or unbounded data.
- **How do you prevent duplicate emails?** A unique index; inserts fail with error 11000.
- **How do you check whether a query uses an index?** `explain()`: `COLLSCAN` means no index.
- **Are MongoDB writes atomic?** Single-document writes are; multi-document changes need a transaction.
- **What is the ESR rule?** Order compound index fields: equality, then sort, then range.
- **Why create the `MongoClient` once?** It holds a connection pool meant to be shared.
