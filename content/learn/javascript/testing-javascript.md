---
title: Testing JavaScript
summary: >-
  Testing JavaScript well: the built-in node:test runner, assertions,
  table-driven cases, async tests that actually wait, mocks and fake
  timers, snapshots, coverage, Vitest and Jest, testing UI the way users
  use it, and end-to-end tests with Playwright.
status: published
updated: '2026-12-06'
level: intermediate
---

# Testing JavaScript

A test checks that saving an order returns its new ID:

```js
test("saves an order", () => {
  save(order).then(id => assert.equal(id, 2));
});
```

It passes, with a green tick, even though `save` returns `3`. The test function starts the promise and returns immediately; the runner sees a function that finished without throwing and marks it passed. The assertion fails later, after the test is over. Node's runner at least notices the stray failure (`generated asynchronous activity after the test ended`) and fails the file; some runners don't. The fix is to make the test wait:

```js
test("saves an order", async () => {
  assert.equal(await save(order), 2);
});
```

Most testing problems in JavaScript are like this: tests that pass for the wrong reason. A test you haven't seen fail hasn't proven anything. This lesson covers the tools, and the habits that make tests trustworthy.

## The built-in runner: node:test

Node has a complete test runner built in, with no dependencies:

```js
// price.test.mjs
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { applyDiscount } from "./price.mjs";

describe("applyDiscount", () => {
  const cases = [
    [1000, 10, 900],
    [999, 50, 500],  // rounds half up
    [0, 30, 0],
  ];
  for (const [cents, pct, want] of cases) {
    test(`${cents} at ${pct}%`, () => {
      assert.equal(applyDiscount(cents, pct), want);
    });
  }
});
```

```bash
node --test                                # finds *.test.mjs and friends
node --test --watch                        # re-run on change
node --test --experimental-test-coverage   # coverage report
```

Use `node:assert/strict`, where `equal` means `===` and `deepEqual` compares structure strictly. Table-driven cases, as above, make adding a case one line.

## Async tests

Return the promise or make the test `async`, and `await` everything. To check that something rejects:

```js
await assert.rejects(() => charge(-1), { name: "RangeError" });
```

## Mocks and fake timers

![Flowchart: a test installs fake timers, calls a debounced save three times, advances the fake clock by 300 milliseconds in one step, and asserts save ran once, without waiting in real time](/diagrams/javascript/testing-javascript.svg)

Replace slow or external dependencies, and control time:

```js
test("debounce runs once with the last call", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const fn = t.mock.fn();
  const search = debounce(fn, 300);

  search("a"); search("ab"); search("abc");
  t.mock.timers.tick(299);
  assert.equal(fn.mock.callCount(), 0);
  t.mock.timers.tick(1);
  assert.deepEqual(fn.mock.calls.map(c => c.arguments), [["abc"]]);
});
```

`t.mock.fn()` records calls; `t.mock.method(obj, "name")` replaces a method and restores it after the test; fake timers make time-based code run instantly and deterministically. Prefer passing dependencies in (a `fetch` function, a clock, a store) over mocking modules globally: code that takes its dependencies as parameters is easy to test without any mocking library.

Mock at boundaries you don't control (network, time, randomness) and test your own code for real. Tests that mock every internal function check how the code is written, not what it does, and break on every refactor.

## Snapshots

`t.assert.snapshot(value)` stores the value the first time (`--test-update-snapshots`) and compares later runs against it. Snapshots are good for large outputs that are hard to assert piece by piece, such as rendered markup or generated config. Keep them small and review their diffs; a snapshot nobody reads is a test that approves whatever happens.

## Vitest and Jest

| Runner | Notes |
|---|---|
| `node:test` | Built in, fast, no dependencies. Ideal for libraries and Node services. |
| **Vitest** | Jest-compatible API, native ES modules and TypeScript, shares a Vite config. The common choice for front-end projects. |
| **Jest** | The long-time standard; huge ecosystem; ES module support improved but needs configuration. |

The ideas are identical across them: `describe`/`test`, `expect(...).toBe(...)` instead of `assert`, `vi.fn()` or `jest.fn()` for mocks, fake timers, snapshots.

## Testing UI

**Testing Library** (`@testing-library/react`, `/vue`, `/dom`) tests components the way users use them: find elements by role and label text, click and type, and assert on what's visible:

```js
render(<LoginForm />);
await user.type(screen.getByLabelText("Email"), "a@example.com");
await user.click(screen.getByRole("button", { name: "Sign in" }));
expect(await screen.findByText("Welcome")).toBeVisible();
```

Querying by role and label also checks accessibility: if a test can't find the button by its name, a screen reader user can't either. Avoid asserting on internal state or CSS classes.

**End-to-end tests** with **Playwright** (or Cypress) drive a real browser through the real app. They catch integration bugs nothing else does, and they're the slowest and most brittle tests you have, so keep them for critical journeys: sign-up, checkout, the core workflow.

## A healthy test suite

- **Most tests are small and fast**: pure functions and modules, run in milliseconds.
- **Fewer integration tests** against real databases and HTTP, often in containers.
- **A handful of end-to-end tests** for critical paths.
- **Every bug fix starts with a failing test** that reproduces it.
- **Tests are deterministic**: no real time, network or random order dependencies. A flaky test is a bug.
- **Coverage shows what's untested**, not that tested code is correct. Use it to find gaps, not as a target.

## Questions interviewers ask

- **Why can an async test pass when it should fail?** It doesn't await or return the promise, so the runner finishes before the assertion runs.
- **What does `node:test` provide?** A built-in runner with `describe`/`test`, mocks, fake timers, snapshots, watch mode and coverage.
- **How do you test code that uses `setTimeout`?** Fake timers: enable them and advance time manually.
- **When should you mock?** At boundaries you don't control: network, time, randomness. Not your own internal functions.
- **Why query by role and label in UI tests?** It tests what users see and also checks accessibility.
- **What are snapshot tests good for, and their risk?** Large outputs; the risk is blindly approving changes.
- **Unit, integration or end-to-end?** Many unit, fewer integration, few end-to-end for critical journeys.
