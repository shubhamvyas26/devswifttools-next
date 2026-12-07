---
title: ORMs and Prisma
summary: >-
  Using an ORM without losing control of your SQL: Prisma 7's schema,
  generated client, driver adapters and prisma.config.ts, the N+1 query
  hiding in a loop, select and include, transactions, error codes,
  migrations, raw SQL, and how Drizzle and query builders compare.
status: published
updated: '2026-12-06'
level: intermediate
---

# ORMs and Prisma

A page lists twenty authors with their posts. The code reads naturally:

```ts
const users = await prisma.user.findMany();
for (const user of users) {
  user.posts = await prisma.post.findMany({ where: { authorId: user.id } });
}
```

Counting the queries with Prisma's query log, this ran **21** queries: one for the users, then one per user. With 500 users, that's 501 round trips to render one page. Asking for the relation in the original query instead:

```ts
const users = await prisma.user.findMany({ include: { posts: true } });
```

ran **2** queries, however many users there are. An ORM makes database code look like ordinary object code, and that's its danger as much as its convenience: a loop that's free over an array is a network round trip per pass over a database. Turn on query logging in development and look at what your code actually sends.

## What an ORM gives you

| Gives | Costs |
|---|---|
| Typed queries and results; autocompletion | Another layer to learn and debug |
| Schema and migrations in one place | Generated SQL that's sometimes not what you'd write |
| Relations loaded with one option | Easy to write N+1 queries and over-fetch |
| Protection from SQL injection by default | Complex queries still need raw SQL |

Use an ORM for everyday CRUD, and drop to SQL where it earns it: reports, bulk updates, anything performance-critical. The [PostgreSQL lesson](/learn/nodejs/postgresql-integration) covers what happens underneath.

## Prisma's pieces

![Flowchart: schema.prisma is the single source of truth; prisma generate turns it into a typed client used by your code; prisma migrate turns schema changes into SQL migration files applied to the database](/diagrams/nodejs/prisma-orm.svg)

**The schema** (`prisma/schema.prisma`) describes models and relations:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

model User {
  id    Int    @id @default(autoincrement())
  email String @unique
  posts Post[]
}

model Post {
  id       Int    @id @default(autoincrement())
  title    String
  authorId Int
  author   User   @relation(fields: [authorId], references: [id])

  @@index([authorId])
}
```

**`prisma.config.ts`** holds the connection URL for the CLI (migrations, `db push`), loaded from the environment.

**The client**, generated into your source tree by `prisma generate`, is plain TypeScript in Prisma 7 with no separate query-engine binary. It talks to the database through a **driver adapter** for the database's ordinary Node driver:

```ts
import { PrismaClient } from "./generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
```

Create one client per process and reuse it; it holds the connection pool. In development with hot reload, store it on `globalThis` so reloads don't open a new pool each time.

## Querying

```ts
await prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });
await prisma.post.findMany({ where: { title: { contains: "node" } }, orderBy: { id: "desc" }, take: 20 });
await prisma.user.update({ where: { id }, data: { email } });
await prisma.post.updateMany({ where: { authorId: id }, data: { title: "archived" } });
```

- **`select`** returns only the listed fields, and the result type matches. Use it for API responses so you never send a password hash by accident.
- **`include`** adds relations.
- **Cursor pagination** is built in: `take: 20, skip: 1, cursor: { id: lastId }` ([REST APIs](/learn/nodejs/building-rest-apis)).

## Transactions

```ts
await prisma.$transaction(async tx => {
  const seat = await tx.seat.update({ where: { id, taken: false }, data: { taken: true } });
  await tx.booking.create({ data: { seatId: seat.id, userId } });
});
```

Use the `tx` client for every query inside; a query through `prisma` would run outside the transaction. Keep transactions short: no HTTP calls inside them.

## Errors

Prisma errors carry codes. Handle the expected ones at the boundary:

| Code | Means | Typical response |
|---|---|---|
| `P2002` | Unique constraint violated | 409 Conflict ("email already registered") |
| `P2025` | Record to update or delete not found | 404 |
| `P2003` | Foreign key constraint failed | 400 or 409 |

Creating a user with an existing email failed with `P2002` in testing, which is the correct way to enforce uniqueness, rather than checking first.

## Migrations

`prisma migrate dev` creates a SQL migration from schema changes and applies it locally; `prisma migrate deploy` applies pending migrations in CI or at deploy time. Commit the generated SQL, and read it: a renamed field shows up as a drop and an add, which loses data unless you edit the migration. `prisma db push` syncs the schema without migration files, which is fine for prototypes only.

## Raw SQL

```ts
const rows = await prisma.$queryRaw`SELECT * FROM "Post" WHERE "authorId" = ${id}`;
```

The tagged template sends values as parameters. Avoid `$queryRawUnsafe` with any user input: it takes a plain string. TypedSQL lets you write `.sql` files and get typed functions generated for them.

## Alternatives

| Tool | Style |
|---|---|
| **Prisma** | Schema-first; generated client; the most guided |
| **Drizzle** | Schema in TypeScript; SQL-like query builder plus a relational API; thin and fast |
| **Kysely** | A typed SQL query builder; no ORM layer |
| **TypeORM, MikroORM, Sequelize** | Class or decorator models, unit of work (MikroORM), active record |
| **Plain `pg`** | Full control; you write and type the SQL |

Teams that think in SQL tend to prefer Drizzle or Kysely; teams that want the most guidance prefer Prisma. All of them are fine choices if you watch the queries.

## Questions interviewers ask

- **What is the N+1 problem in an ORM?** Loading a list, then querying relations once per item; fix with `include` or a join.
- **`select` versus `include` in Prisma?** `select` picks fields; `include` adds relations.
- **How do you run a Prisma transaction?** `prisma.$transaction(async tx => …)`, using `tx` for every query.
- **How do you handle a unique constraint error?** Catch `P2002` and return 409.
- **`migrate dev` versus `migrate deploy` versus `db push`?** Create and apply locally; apply in production; sync without migrations.
- **Is Prisma's raw SQL safe from injection?** The tagged-template `$queryRaw` is; `$queryRawUnsafe` with input isn't.
- **When would you skip the ORM?** Complex reports, bulk operations and hot paths, where hand-written SQL is clearer and faster.
