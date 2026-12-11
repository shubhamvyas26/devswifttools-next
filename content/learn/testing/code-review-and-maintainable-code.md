---
title: Code review and maintainable code
summary: >-
  What code review is really for, keeping pull requests small, giving and
  receiving useful feedback, AI-assisted review, and the everyday habits
  that keep a codebase easy to change.
status: published
updated: '2026-12-11'
level: beginner
---

# Code review and maintainable code

A 2,400-line pull request gets one comment, "LGTM 🚀", 12 minutes after it's opened. A 40-line pull request the same week gets 31 comments about variable names. The large one contained a permissions bug that leaked data between tenants. Reviewers can carefully check small changes, and they skim big ones.

Code review is one of the best quality tools a team has, if it's spent on the right things. Leave formatting and style to machines, keep changes small enough to understand, and use the human attention for design, correctness and shared understanding.

## What review is for

![Flowchart: automation comes first, with formatter, linter, types and tests in CI; then review checks design and correctness, whether this is the right change and its edge cases; then readability, whether the next person will understand it; and finally shared knowledge, so more than one person knows this code](/diagrams/tst-review/flow.svg)

- **Automate the mechanical**: formatters (Prettier, Biome, gofmt, Black or Ruff), linters and type checks run in CI and pre-commit. Nobody should spend review comments on spacing.
- **Design and correctness**: is this the right approach? What happens on errors, empty inputs, concurrent requests, a missing permission check? Are there tests for the risky parts?
- **Readability**: names, structure, and whether a newcomer could follow it.
- **Knowledge sharing**: after review, at least two people understand the change. That's valuable on its own.

## Small changes get real reviews

![Flowchart: a 200-line change gets a careful review in 20 minutes, while a 2,000-line change gets skimmed with "LGTM"; the answer is to stack small PRs, refactoring first, then behaviour](/diagrams/tst-review/size.svg)

- Aim for pull requests that can be reviewed in one sitting, roughly a few hundred lines of real change.
- Separate refactoring from behaviour changes, and generated code or dependency bumps from logic.
- For bigger features, use **stacked PRs**: a chain of small, dependent changes, with tools such as Graphite or `git-spr`, or by merging behind feature flags.
- Write a description: what and why, how to test it, screenshots for UI, and anything you want specific eyes on.

## Giving and receiving feedback

- Review promptly. Waiting days for review slows everything more than the review itself.
- Comment on the code, not the person, and explain why. Ask questions when unsure ("What happens if `items` is empty?").
- Label severity: blocking issues versus optional suggestions ("nit:").
- Approve when it's good enough to merge and improves the codebase. Perfect is not the bar.
- As an author, reply to every comment, push back with reasons when you disagree, and move long debates to a quick call.

**AI-assisted review** tools now comment on pull requests automatically. They're good at catching mechanical bugs, missing error handling and inconsistencies across files. Treat them as another linter: helpful, sometimes wrong, and not a replacement for a human who understands the product and the design.

## Habits of maintainable code

- **Names that say what things mean** in the problem's language: `overdueInvoices`, not `list2`.
- **Small functions with one purpose**, and modules with clear boundaries and narrow public interfaces.
- **Make invalid states unrepresentable** with types: an enum for status, not a string.
- **Handle errors deliberately**: don't swallow them, and add context when passing them up.
- **Comments explain why**, not what. Record bigger decisions in short **architecture decision records** (ADRs) next to the code.
- **Delete dead code**: Git remembers it.
- **Keep dependencies up to date** in small, regular steps, not one painful jump a year.

## Questions interviewers ask

- **What should code review focus on?** Design, correctness, risk, tests and readability. Automate formatting and style.
- **Why keep pull requests small?** Reviewers catch far more in small changes, and they're quicker to merge and revert.
- **How do you give good review feedback?** Promptly, specifically, explaining why, and marking what's blocking versus optional.
- **What is an ADR?** A short document recording an architectural decision, its context and its consequences.
- **What makes code maintainable?** Clear names, small focused units, types that prevent invalid states, good tests and deliberate error handling.
