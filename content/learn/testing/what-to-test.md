---
title: What to test and why
summary: >-
  What a good test suite buys you, the balance between unit, integration and
  end-to-end tests, testing behaviour instead of implementation, and why
  coverage is a poor goal but a useful map.
status: published
updated: '2026-12-11'
level: beginner
---

# What to test and why

A team has 94% code coverage and 3,000 unit tests. A one-line change to a pricing rule breaks 140 of them, none of which were about pricing: they asserted that certain internal methods were called in a certain order. Meanwhile, a real bug shipped the same week: the checkout API and the database disagreed about a column's type, and no test talked to a real database.

Tests are there to let you change code with confidence: catch regressions before users do, and allow refactoring without fear. A suite that breaks on every refactor but misses real bugs does the opposite. What you test, and at which level, matters more than how many tests you have.

## Many fast tests, a few slow ones

![Flowchart: a handful of end-to-end tests cover critical user journeys; integration tests with a real database and real HTTP give the most confidence per test; many unit tests cover logic and edge cases in milliseconds each; static checks such as types and linters are free on every save](/diagrams/tst-why/shape.svg)

- **Static checks** (type checker, linter) catch whole classes of bugs for free. TypeScript strict mode, mypy or pyright, `go vet` and staticcheck, clippy.
- **Unit tests** exercise logic in isolation: calculations, parsing, state machines, edge cases. Fast, so you can have thousands.
- **Integration tests** run your code with real dependencies: a real database, a real HTTP server, a real queue. They catch the bugs that live at the boundaries, such as SQL, serialisation, configuration and migrations, and for typical web services they give the most confidence per test.
- **End-to-end tests** drive the whole system like a user, such as a browser with Playwright. Slow and more fragile, so keep them to the journeys that must never break: sign-up, login, checkout.

Whether you draw this as a pyramid or a "trophy" with a fat integration middle, the principle is the same: push each test down to the cheapest level that can catch the bug.

## Test behaviour, not implementation

![Flowchart: a test of applyDiscount can check behaviour, that a total of 100 with code SAVE10 gives 90, which survives refactors; or implementation, that it calls rules.lookup once, which breaks on refactor](/diagrams/tst-why/good.svg)

A good test describes what the code does from the outside, through its public interface, and stays green when the inside is rewritten. Signs of tests coupled to implementation: mocking private helpers, asserting call counts on internal collaborators, and snapshot tests of large structures nobody reads.

Good tests are also:

- **Readable**: arrange, act, assert, with a name that states the behaviour (`expired coupon is rejected`).
- **Deterministic**: same result every run. No real clocks, randomness without seeds, or dependence on other tests.
- **Fast enough** to run constantly.
- **Focused**: when one fails, its name and message say what broke.

Table-driven tests (Go's idiom, `pytest.mark.parametrize`, `test.each` in Vitest and Jest) cover many cases cheaply, and property-based tests, covered in the maths lessons, find the cases you didn't think of.

## Coverage: a map, not a goal

Coverage tells you which lines ran during tests, not whether anything was checked. A test with no assertions still adds coverage. Use it to find **untested areas** that matter, such as an error path in payment code, and ignore it as a target: chasing 100% produces tests of getters and generated code. **Mutation testing** (Stryker for JavaScript, PIT for Java, mutmut for Python, gremlins for Go) is a better quality check: it changes your code slightly and checks that some test fails.

## What to test first

Prioritise by risk: money, permissions, data loss, and anything complex or frequently changed. Every bug fix gets a test that reproduces it first. And run the suite in CI on every pull request, fast enough that nobody is tempted to skip it.

## Questions interviewers ask

- **Unit versus integration versus end-to-end tests?** Isolated logic, real dependencies at boundaries, and the whole system as a user sees it.
- **Why prefer testing behaviour over implementation?** Behaviour tests survive refactoring and catch real regressions. Implementation tests break on harmless changes.
- **Is 100% coverage a good goal?** No. It measures execution, not checking. Use it to find untested risky code.
- **What is mutation testing?** Introducing small changes to code to check whether the tests notice.
- **What makes a test flaky?** Non-determinism: timing, shared state, real clocks or networks.
