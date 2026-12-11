---
title: Formal methods in practice
summary: >-
  How engineers get stronger guarantees than example tests can give:
  property-based testing, model checking designs with TLA+, deterministic
  simulation, and machine-checked proofs, with where each is worth the cost.
status: published
updated: '2026-12-11'
level: advanced
---

# Formal methods in practice

A payment service's withdrawal logic has 100% line coverage and passes 400 tests. In production, twice a month, an account goes negative. Each time, two withdrawals for the same account arrived within a few milliseconds, on different servers, and both read the balance before either wrote it.

No example test covered that interleaving, because nobody thought of it. **Formal methods** take a different approach: you state what must always be true ("the balance is never negative"), and a tool checks it against every possible case, or a very large number of them, including the ones nobody thought of.

## How sure do you need to be?

![Flowchart of increasing assurance: example tests cover the cases you thought of; property-based tests run hundreds of generated cases; model checking explores every state of a small design with TLA+ or Alloy; proofs cover all inputs and are machine-checked with Lean, Dafny or Coq](/diagrams/m-formal/ladder.svg)

Each step up costs more effort and gives stronger guarantees. Most teams should live on the first two rungs and climb higher only for the parts where a bug is very expensive.

## Property-based testing

Instead of writing inputs, you write a **property** that must hold for all inputs, and the library generates hundreds of random ones, then **shrinks** any failure to the smallest example:

```python
from hypothesis import given, strategies as st

@given(st.lists(st.integers()))
def test_sort(xs):
    out = my_sort(xs)
    assert sorted(out) == out and sorted(xs) == out
```

Good properties: round trips (`decode(encode(x)) == x`), invariants (totals are preserved, the output is sorted), comparison with a simple reference implementation, and "never crashes". Libraries include **Hypothesis** (Python), **fast-check** (JavaScript and TypeScript), **jqwik** (Java), **proptest** (Rust) and **rapid** (Go). Go also has native **fuzzing** since 1.18 (`go test -fuzz`), which hunts for crashing inputs guided by code coverage.

## Model checking designs

![Flowchart: from an initial state with balance 100, one path has A read 100 and B read 100, then A writes 50 and B writes 50, which breaks the invariant with two withdrawals and one recorded; another path has A finish before B, leaving balance 0, which is fine. TLC checks every order of steps and prints the shortest trace that breaks your invariant](/diagrams/m-formal/tla.svg)

Many serious bugs are in the **design**, not the code: a protocol between services, a failover procedure, a cache invalidation scheme. **TLA+** lets you describe a design as states and steps, and its model checker **TLC** explores every possible interleaving of those steps on small instances (2 servers, 3 requests), checking your invariants in every reachable state. When one breaks, it prints the exact sequence of steps that led there, like the double withdrawal above.

AWS has used TLA+ since 2011 on S3, DynamoDB and other core systems, and reported finding subtle bugs that testing and review had missed. Microsoft used it on Cosmos DB, and MongoDB on its replication protocol. Alternatives include **Alloy** for data models, **P** (used at AWS) for message-passing systems, and **Quint**, a TLA+ dialect with a programmer-friendly syntax.

## Deterministic simulation

For real code rather than models, **deterministic simulation testing** runs the whole distributed system inside one process, with a fake clock, network and disk controlled by a random seed. It injects crashes, delays and partitions, checks invariants, and reproduces any failure exactly from its seed. FoundationDB pioneered it, TigerBeetle built its database around it, and services like Antithesis offer it for arbitrary systems.

## Proofs

At the top, **proof assistants** check a mathematical proof that code meets its specification for all inputs:

- **Dafny** and **Verus** (for Rust) let you write code with pre- and postconditions and loop invariants that an automatic prover checks.
- **Lean 4**, **Coq (now Rocq)** and **Isabelle** are general proof assistants. AWS used Lean to verify parts of the Cedar authorisation language. Lean's Mathlib holds a huge library of formalised mathematics.
- Landmark verified systems include the **seL4** microkernel and the **CompCert** C compiler.

AI is making this rung cheaper. Language models increasingly write proofs and invariants that the checker then verifies, so the guarantee doesn't depend on trusting the model.

## Questions interviewers ask

- **What is property-based testing?** Stating properties that must hold for all inputs and letting a library generate and shrink failing cases.
- **What does a model checker do?** It explores every reachable state of a design and reports a trace that breaks an invariant.
- **When is TLA+ worth it?** For concurrent or distributed designs where a subtle bug is costly: replication, failover, consensus, payments.
- **What is deterministic simulation testing?** Running a system with simulated time, network and faults from a seed, so any failure can be replayed exactly.
- **What is an invariant?** A property that must hold in every reachable state, like "balance ≥ 0".
