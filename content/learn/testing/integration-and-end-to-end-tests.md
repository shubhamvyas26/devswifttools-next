---
title: Integration and end-to-end tests
summary: >-
  Testing against real databases and services with Testcontainers, keeping
  tests isolated and fast, browser tests with Playwright, and finding and
  fixing flaky tests instead of retrying them.
status: published
updated: '2026-12-11'
level: intermediate
---

# Integration and end-to-end tests

A team's integration tests run against SQLite "because it's faster", while production runs Postgres. A migration adds a partial unique index, and a query uses `ON CONFLICT … DO UPDATE` with it. All tests pass on SQLite. On deploy, Postgres rejects the query, because the conflict target doesn't match the partial index without its `WHERE` clause. Checkout is down for twenty minutes.

Integration tests exist to catch exactly the bugs that live where your code meets the outside world. A stand-in that behaves differently from production hides them. With containers, running the real thing in tests is now cheap enough to be the default.

## Real dependencies in throwaway containers

![Flowchart: when a test run starts, Testcontainers starts Postgres 18 and Redis; migrations run; tests run against the real services, each in its own transaction or schema; then the containers are removed](/diagrams/tst-int/containers.svg)

**Testcontainers** (available for Java, Go, Node.js, Python, .NET, Rust and more) starts real dependencies in Docker from test code, on random ports, and cleans them up afterwards:

```ts
import { PostgreSqlContainer } from '@testcontainers/postgresql'

const pg = await new PostgreSqlContainer('postgres:18').start()
const db = connect(pg.getConnectionUri())
await migrate(db)
```

Make it fast and isolated:

- **Start containers once per test run** (or per package), not per test.
- **Isolate each test**: wrap it in a transaction that's rolled back at the end, or give each test its own schema or database created from a template. Tests must not depend on each other's data or order.
- **Run the real migrations**, so migration bugs show up in tests.
- Use the **same major version** as production.

For external HTTP APIs you don't control, use a recorded or simulated server (WireMock, MSW for JavaScript, a local emulator such as LocalStack for AWS), plus a small number of tests against the provider's sandbox.

## End-to-end tests

**Playwright** has become the standard for browser tests: it drives Chromium, Firefox and WebKit, **auto-waits** for elements to be ready, and records traces with screenshots, DOM snapshots and network calls for every failure. Cypress is the other popular option.

- Test **critical journeys** only, and keep each test independent: create its own user and data through the API, not through the UI.
- Select elements by **role and accessible name** (`getByRole('button', { name: 'Pay' })`), not CSS classes, which makes tests sturdier and checks accessibility along the way.
- Run against a production-like environment, such as a preview deployment per pull request.

## Where flaky tests come from

![Flowchart: a test that passes and fails on the same code is usually caused by timing, such as sleeps, missing waits and races; order and shared state, where it depends on another test's data; or environment, such as time zones, network and real clocks](/diagrams/tst-int/flaky.svg)

A **flaky** test sometimes passes and sometimes fails on the same code. Each one teaches the team to ignore red builds, which is how real failures slip through. Common causes and fixes:

- **Fixed sleeps** (`sleep(2)`): wait for a condition instead, such as Playwright's auto-waiting or polling assertions with a timeout.
- **Races** in the code under test: sometimes the flaky test has found a real bug. Run with the race detector.
- **Shared state and test order**: randomise test order to expose it, and isolate data.
- **Time and environment**: fixed clocks, explicit time zones (`TZ=UTC`), no real network calls in unit tests.
- **Resource limits** in CI: parallel tests fighting over ports or CPU.

Track flaky tests, quarantine them so they don't block merges, and fix or delete them quickly. Automatic retries can hide them, so if you retry, report which tests needed it.

## Questions interviewers ask

- **Why use a real database in integration tests?** Stand-ins behave differently. Real ones catch SQL, migration and type bugs.
- **How do you keep integration tests isolated?** Roll back a transaction per test, or use a separate schema or database per test.
- **What is Testcontainers?** A library that starts real dependencies in throwaway Docker containers from test code.
- **How do you make browser tests reliable?** Auto-waiting, role-based selectors, independent test data and traces on failure.
- **How do you deal with flaky tests?** Find the root cause (timing, shared state, environment), quarantine meanwhile, and never paper over them with sleeps.
