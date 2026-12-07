---
title: Integration testing
summary: >-
  Testing a Node service against real infrastructure: HTTP tests with
  supertest, a real database in a container with Testcontainers,
  isolating tests with transactions or unique data, fakes for
  third-party APIs, contract tests between services, and running it
  all in CI.
status: published
updated: '2026-12-06'
level: intermediate
---

# Integration testing

A signup test creates `alice@example.com` through the API and checks for a 201. It passes. Run the suite again and it fails with a 409: the user from the first run is still in the test database, and the email must be unique. Someone adds a cleanup step that deletes all users after each test file. Now the suite passes again, except in CI, where test files run in parallel and one file's cleanup deletes the users another file is still using.

Integration tests talk to real things (a database, a queue, an HTTP stack), and real things have state. Most of the work in integration testing is **isolation**: making each test independent of what ran before it and what's running beside it.

## What to test this way

Unit tests check logic with fakes ([unit testing](/learn/nodejs/unit-testing-jest)). Integration tests check that your code works with the real pieces:

- SQL queries, migrations and constraints against the real database engine (SQLite is not PostgreSQL).
- Routes, middleware, validation and error handling over real HTTP.
- Serialisation, authentication and transactions end to end within the service.

## HTTP tests with supertest

```js
import request from "supertest";
import { createApp } from "../src/app.js";

const app = createApp({ db: testDb });

test("POST /users rejects an invalid email", async () => {
  const res = await request(app).post("/users").send({ email: "nope" }).expect(422);
  assert.equal(res.body.type, "https://api.example.com/errors/validation");
});
```

`supertest` drives the app without binding a port. Building the app with a factory (`createApp({ db })`) lets tests pass in their own database and other dependencies.

## A real database, on demand

![Flowchart: the test suite starts a throwaway PostgreSQL container, runs the migrations, runs each test inside a transaction that is rolled back afterwards, and removes the container at the end](/diagrams/nodejs/integration-testing.svg)

**Testcontainers** starts throwaway Docker containers from test code:

```js
import { PostgreSqlContainer } from "@testcontainers/postgresql";

let container, db;
before(async () => {
  container = await new PostgreSqlContainer("postgres:17").start();
  db = await connectAndMigrate(container.getConnectionUri());
});
after(async () => { await db.end(); await container.stop(); });
```

Every run gets a clean database running the exact version you use in production, locally and in CI. Run your real migrations against it, so migration bugs show up here rather than in production. (A `docker compose` service started before the tests works too, with less isolation.)

## Isolation strategies

| Strategy | How | Trade-off |
|---|---|---|
| **Transaction per test** | `BEGIN` before each test, `ROLLBACK` after; the code under test uses that transaction's client | Fast and clean; doesn't work when the code opens its own transactions or connections |
| **Unique data per test** | Generate emails and IDs per test (`user-${randomUUID()}@test`) | Works with parallel tests; data accumulates (fine in a throwaway container) |
| **Empty tables between tests** | `TRUNCATE` every table in `beforeEach` | Simple; forces tests sharing that database to run one at a time |
| **Database per worker** | One database (or schema) per parallel test process | Best isolation with parallelism; more setup |

Unique data per test plus a fresh container per run is the most robust default. Never point tests at a shared development or staging database.

## Third-party APIs

Don't call real payment, email or SMS providers from tests. Options:

- **Fake at the HTTP layer** with `undici`'s `MockAgent` (which intercepts `fetch`) or `nock` (for `node:http`), returning recorded responses, including errors and timeouts.
- **Run a local fake** of the service (LocalStack for AWS, Stripe's mock server, Mailpit for SMTP).
- **Inject a fake client** object through the same factory as the database.

Test the unhappy paths: provider timeouts, 500s, malformed responses and retries. Those are the paths that break in production.

## Contract tests between services

When service A calls service B, an integration test in A against a fake B only proves A works with **your idea** of B. **Contract tests** (Pact, or schema checks against B's OpenAPI document) record what A expects, and B's CI checks that it still provides that. Breaking changes fail B's build before deployment.

## In CI

- Start dependencies with Testcontainers or CI service containers.
- Run migrations from scratch on every run.
- Keep the integration suite to minutes: parallelise across workers with per-worker databases, and keep slow scenarios few.
- Collect logs from containers when a test fails.

## Questions interviewers ask

- **Unit versus integration tests?** Unit tests check logic in isolation with fakes; integration tests check code against real dependencies.
- **Why test against the same database engine as production?** SQL dialects, constraints and behaviour differ; SQLite won't catch PostgreSQL bugs.
- **How do you isolate database tests?** Roll back a transaction per test, use unique data per test, empty tables between tests, or give each worker its own database.
- **What does Testcontainers do?** Starts disposable Docker containers for dependencies from test code.
- **How do you test code that calls third-party APIs?** Intercept HTTP with `MockAgent` or `nock`, or run a local fake; cover errors and timeouts.
- **What is a contract test?** A check that a provider still meets the expectations its consumers recorded.
