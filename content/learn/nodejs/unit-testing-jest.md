---
title: Unit testing Node code
summary: >-
  Unit tests for Node services: why ES modules can't be patched like
  CommonJS, designing code to take its dependencies, node:test, Vitest
  and Jest compared, module mocks, fake time, testing errors and async
  code, coverage, and keeping a suite fast and deterministic.
status: published
updated: '2026-12-06'
level: intermediate
---

# Unit testing Node code

A team moves a service from CommonJS to ES modules. Tests that replaced a function on an imported module now fail before they start:

```js
import * as clock from "./clock.js";
t.mock.method(clock, "now", () => 1000);
// TypeError: Cannot redefine property: now
```

With CommonJS, `require` returned a plain, mutable object, so tests could swap its functions. An ES module namespace is **sealed**: its exports are live, read-only bindings, and nothing outside the module can replace them. Test frameworks work around it by intercepting the import itself (`vi.mock`, `jest.unstable_mockModule`, or Node's `mock.module`, which in Node 26 still needs `--experimental-test-module-mocks`).

The more durable fix is in the design. Code that takes its dependencies as parameters needs no patching at all:

```js
export const makeIsExpired = (now = Date.now) => (expiresAt) => now() > expiresAt;

test("expired after its time", () => {
  const isExpired = makeIsExpired(() => 1000);
  assert.equal(isExpired(999), true);
});
```

That passed with no mocking library. The [JavaScript testing lesson](/learn/javascript/testing-javascript) covers the basics of runners, assertions, fake timers and snapshots; this one is about testing server-side code.

## What a unit test is for

A unit test checks a piece of logic **in isolation, in milliseconds**: pricing rules, validation, parsing, state machines, permission checks. It shouldn't touch the network, the real clock, the file system or a database. Those belong to [integration tests](/learn/nodejs/integration-testing).

Structure services so the logic is reachable without I/O:

![Diagram: a thin route handler calls a service that holds the logic and receives its dependencies as arguments, which calls a repository that talks to the database; unit tests target the service with fakes, while the handler and repository are covered by integration tests](/diagrams/nodejs/unit-testing-jest.svg)

## Choosing a runner

| Runner | Strengths | Watch for |
|---|---|---|
| `node:test` | Built in, no dependencies, fast startup, mocks, fake timers, snapshots, coverage | Module mocking still experimental; fewer plugins |
| **Vitest** | Jest-compatible API, native ES modules and TypeScript, fast watch mode | Brings Vite into the dependency tree |
| **Jest** | Huge ecosystem, mature | ES module support still needs flags and `unstable_mockModule` |

For a new Node service, `node:test` or Vitest. Jest remains common in existing codebases.

## Mocking, sparingly

- **Pass fakes in** (above) wherever you can: a fake repository object, a fixed clock, a stub HTTP client.
- **Mock functions** record calls: `t.mock.fn()`, `vi.fn()`.
- **Module mocks** (`mock.module`, `vi.mock`) replace an import for a whole test file. Use them for third-party modules you can't inject, and reset them between tests.
- **Fake time**: `t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 0 })` controls both the clock and timers.

Mock what you don't own and can't control (network, time, randomness), not your own functions, or tests end up checking how code is written rather than what it does.

## Async code and errors

```js
test("rejects unknown coupons", async () => {
  const service = makeCheckout({ coupons: { find: async () => null } });
  await assert.rejects(service.apply("NOPE"), { code: "COUPON_NOT_FOUND" });
});
```

Always `await` the promise you assert on; a test that doesn't await passes before the assertion runs. Assert on error **codes** or classes, not messages ([errors](/learn/nodejs/error-handling-debugging)).

## Table-driven tests

Business rules often have many cases. List them as data:

```js
const cases = [
  { total: 999,  country: "GB", shipping: 399 },
  { total: 5000, country: "GB", shipping: 0 },
  { total: 5000, country: "US", shipping: 1299 },
];
for (const c of cases) {
  test(`shipping for ${c.total} to ${c.country}`, () => {
    assert.equal(shippingCost(c), c.shipping);
  });
}
```

## Coverage

`node --test --experimental-test-coverage`, or `vitest --coverage`, shows which lines and branches ran. Use it to find untested branches, especially error paths, not as a target to hit: 100% coverage with weak assertions proves little.

## Keeping the suite healthy

- **Fast**: the whole unit suite should run in seconds, in watch mode while you work.
- **Deterministic**: no real time, randomness, network or test-order dependence. Fix or delete flaky tests; don't retry them.
- **Isolated**: each test sets up its own data; reset mocks after each test.
- **Readable**: a failing test's name and message should say what broke without opening the file.
- **Run in CI** on every push, and split large suites across machines (`--test-shard=1/4`).

## Questions interviewers ask

- **Why can't you replace an ES module's export in a test?** Module namespaces are sealed; exports are read-only live bindings.
- **How do you make code easy to unit test?** Pass dependencies in, and keep logic separate from I/O.
- **What should a unit test not touch?** Network, database, file system and the real clock.
- **How do you mock a module with `node:test`?** `mock.module`, currently behind `--experimental-test-module-mocks`; or inject the dependency instead.
- **How do you test a function that throws asynchronously?** `await assert.rejects(promise, { code })`.
- **Is high coverage enough?** No; it shows what ran, not whether assertions are meaningful.
- **What makes a test flaky, and what do you do?** Dependence on time, order, network or shared state; fix the cause instead of retrying.
