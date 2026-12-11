---
title: Computability and complexity
summary: >-
  What computers can and cannot solve: P, NP and NP-completeness in plain
  terms, the halting problem, and what to do in practice when a problem
  turns out to be hard.
status: published
updated: '2026-12-11'
level: intermediate
---

# Computability and complexity

A product manager asks for "the optimal delivery schedule": assign 400 parcels to 20 vans so total driving time is as low as possible, recomputed every morning. The first version tries every assignment. It's still running a week later, and it would still be running after the sun burns out.

The problem is a variant of the **travelling salesman problem**, which is **NP-hard**: no one knows an algorithm that solves it exactly and efficiently for large inputs, and most computer scientists believe none exists. Recognising problems like this early saves months. You stop looking for a perfect fast algorithm and reach for a good-enough one.

## How hard is the problem?

![Flowchart: every problem in P, solvable in polynomial time such as sorting and shortest path, is also in NP, where a proposed answer can be checked quickly; the hardest problems in NP are NP-complete, such as SAT and travelling salesman; beyond all of these are undecidable problems with no algorithm at all, such as the halting problem](/diagrams/m-theory/classes.svg)

- **P**: problems solvable in **polynomial time**, O(n), O(n log n), O(n³) and so on. Sorting, shortest paths, matching, linear programming. "Efficient" in theory, and usually in practice.
- **NP**: problems where a proposed solution can be **checked** in polynomial time. Given a schedule, you can quickly check it meets a cost target, even if finding one is hard. Every problem in P is in NP.
- **NP-complete**: the hardest problems in NP. If any one of them had a polynomial algorithm, they all would, and P would equal NP. Boolean satisfiability (SAT), graph colouring, the decision version of travelling salesman, bin packing, knapsack, many scheduling problems.
- **NP-hard**: at least as hard as NP-complete, possibly harder, such as the optimisation versions ("find the shortest tour").

Whether P = NP is the most famous open question in computer science, with a million-dollar prize. Modern cryptography depends on some problems being hard in practice, though not necessarily NP-hard ones.

## Spotting a hard problem

Hard problems often come disguised. Warning signs: you're choosing a **subset** or an **assignment** or an **order**, under constraints, to optimise a total. Scheduling meetings with constraints, packing containers, choosing which features fit a budget, allocating pods to nodes, and routing vehicles are all NP-hard in general.

To be sure, look it up, or show a **reduction**: if a known NP-complete problem can be translated into yours, yours is at least as hard.

## What to do about it

Hard in theory often means fine in practice:

- **Small inputs**: brute force or dynamic programming is fine up to a few dozen items. Knapsack is solved by DP when weights are small integers.
- **Solvers**: SAT solvers, SMT solvers (Z3) and mixed-integer programming solvers (OR-Tools, HiGHS, Gurobi) solve huge real instances quickly, despite the worst case. Package managers use SAT solvers to resolve dependencies.
- **Approximation algorithms** with guaranteed bounds, such as within 1.5× of optimal for some versions of TSP.
- **Heuristics** without guarantees: greedy choices, local search, simulated annealing. The usual answer for vehicle routing and scheduling in production.
- **Change the problem**: relax a constraint, accept "good by 6 a.m." over "optimal".

## The halting problem

![Flowchart: suppose a function halts(p, x) exists and always answers correctly; build trouble(p), which loops forever if halts(p, p) and stops otherwise; run trouble(trouble); either answer leads to a contradiction, so halts cannot exist](/diagrams/m-theory/halting.svg)

Some problems have no algorithm at all. Alan Turing proved in 1936 that no program can decide, for every program and input, whether it will eventually stop. The proof is a contradiction: if `halts` existed, a program that does the opposite of whatever `halts` predicts about itself breaks it.

**Rice's theorem** generalises this: every non-trivial question about what a program *does*, "does it ever divide by zero?", "does it leak this secret?", is undecidable in general. That's why static analysers, linters and type checkers are always approximations. They either miss some bugs or flag some correct code, and good tools choose that trade-off deliberately.

## Questions interviewers ask

- **What is the difference between P and NP?** P problems can be solved quickly. NP problems can have proposed answers checked quickly.
- **What does NP-complete mean?** It's in NP, and every NP problem reduces to it. Solving one efficiently would solve them all.
- **How would you handle an NP-hard problem in production?** Use a solver, an approximation or a heuristic, exploit small input sizes, or relax the requirements.
- **What is the halting problem?** Deciding whether an arbitrary program halts on an input. Turing proved no algorithm can.
- **Why can't a linter find every bug?** Rice's theorem: non-trivial properties of program behaviour are undecidable, so analysers must approximate.
