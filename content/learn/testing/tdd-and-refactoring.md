---
title: Test-driven development and refactoring
summary: >-
  The red-green-refactor cycle and when TDD pays off, refactoring in small
  safe steps, characterisation tests for changing legacy code, and the code
  smells worth fixing.
status: published
updated: '2026-12-11'
level: intermediate
---

# Test-driven development and refactoring

A developer is asked to add a discount rule to a 900-line `calculateInvoice` function with no tests. They make the change carefully, test it by hand, and ship. Two weeks later, finance finds that invoices with both a discount and a tax exemption now apply the discount twice. Nobody knew that combination was handled in a separate branch 400 lines further down.

Changing code safely needs a safety net, and building that net is a skill: writing tests before the code for new work, and pinning down existing behaviour before touching legacy code. Both make **refactoring**, improving structure without changing behaviour, routine instead of risky.

## Red, green, refactor

![Flowchart: red, write a failing test for the next behaviour; green, write the simplest code that passes; refactor, clean up with the tests still green. Repeat in small steps, minutes each, not hours](/diagrams/tst-tdd/cycle.svg)

**Test-driven development** works in short loops:

1. **Red**: write a small test for the next bit of behaviour, and watch it fail. Seeing it fail proves the test can detect the problem.
2. **Green**: write the simplest code that makes it pass.
3. **Refactor**: improve names and structure while all tests stay green.

What it gives you: tests that exist because they were needed, code designed from the caller's point of view (so it tends to be easier to use and test), and a steady rhythm where you're never more than a few minutes from working code.

Where it fits best: business rules, parsers, calculations, bug fixes (write the failing test that reproduces the bug first) and library APIs. Where it's awkward: exploratory spikes and UI layout. Spike to learn, then rebuild test-first, or add tests after. It's a tool, not a religion.

## Refactoring in small steps

Refactoring means changing structure without changing behaviour, in steps small enough that tests stay green after each one:

- **Rename** to say what things mean.
- **Extract function** for a block with one clear purpose.
- **Inline** a needless indirection.
- **Replace conditionals with polymorphism or a lookup table** when the same `switch` appears in several places.
- **Introduce a parameter object** when several values always travel together.

Use your IDE's automated refactorings, which are safer than editing by hand, and commit after each green step. Separate refactoring commits (and pull requests) from behaviour changes, so reviewers can check each easily.

Code smells worth acting on when you're already working nearby: long functions, duplicated logic that must change together, long parameter lists, flags that switch a function between two jobs, and names that need a comment to explain. Leave code a little better than you found it, without starting a rewrite.

## Changing code that has no tests

![Flowchart: for a legacy function with no tests, first write characterisation tests that record what it does today; then make small refactors with the tests staying green; then add the new behaviour, test first](/diagrams/tst-tdd/legacy.svg)

For legacy code, first capture what it **actually** does, right or wrong:

1. **Characterisation tests**: call the code with a range of realistic inputs and assert on whatever it currently returns. Snapshot or approval testing tools help with large outputs. Use production-like examples, including odd combinations like discount plus exemption.
2. **Find or create seams** so you can run it in a test harness: pass dependencies in, wrap globals.
3. **Refactor in small steps** until the area you need to change is clear and tested.
4. **Add the new behaviour test-first.**

If a characterisation test reveals a bug, record it, and fix it as a separate, deliberate change. Michael Feathers' *Working Effectively with Legacy Code* is the classic guide.

## Questions interviewers ask

- **What is TDD?** Writing a failing test first, making it pass with minimal code, then refactoring, in short cycles.
- **Why watch the test fail first?** To prove it can detect the missing behaviour, rather than passing for the wrong reason.
- **What is refactoring?** Changing code's structure without changing its behaviour, in small verified steps.
- **How do you change legacy code safely?** Characterisation tests first, then seams, small refactors, and test-first changes.
- **Should refactoring and features go in the same PR?** Preferably not. Separate them so each is easy to review.
