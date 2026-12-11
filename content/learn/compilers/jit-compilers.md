---
title: JIT compilers
summary: >-
  How JavaScript, Java and .NET compile your code while it runs: tiered
  compilation, speculation on observed types, deoptimisation, warm-up, and
  how to write code that stays on the fast path.
status: published
updated: '2026-12-11'
level: advanced
---

# JIT compilers

A Java service is fast in its load test but slow for the first two minutes after every deploy: p99 latency is ten times higher, and the autoscaler adds pods, which are just as slow at first. A Node.js function has a related problem: it's fast until someone sometimes passes a string where it normally gets numbers, and then everything that calls it slows down.

Both are the **JIT** at work. These runtimes start by interpreting your code, watch it run, then compile the hot parts to machine code using guesses about what the code will see. Warming up takes time, and a broken guess throws the fast code away.

## Tiers

![Flowchart: in V8, a function starts in Ignition, the interpreter, which starts at once; when called often it goes to Sparkplug, quick unoptimised machine code; hotter, to Maglev, the mid-tier optimiser; hottest, to TurboFan, the full optimiser that uses recorded types; if a type guess is broken it deoptimises and falls back to Ignition](/diagrams/cc-jit/tiers.svg)

Compiling everything with the best optimiser up front would make startup slow, so JITs use **tiers**:

- **V8** (Chrome, Node.js, Deno): Ignition interprets bytecode, Sparkplug quickly turns it into simple machine code, Maglev (since 2023) does fast mid-level optimisation, and TurboFan does the full job for the hottest code.
- **The JVM (HotSpot)**: an interpreter, then the C1 compiler, then C2 for hot methods. GraalVM's compiler can replace C2.
- **.NET**: tiered compilation with dynamic PGO on by default since .NET 8.
- **CPython**: an experimental copy-and-patch JIT since 3.13. PyPy has been a tracing JIT for Python for years.

Each tier also records a **profile**: which branches are taken, and which types each operation sees. The top tier uses that profile.

## Speculation and deoptimisation

![Flowchart: the runtime observes that add(a, b) always gets small integers and compiles a fast path that is one integer add instruction, protected by a guard that checks on entry that the arguments are still integers; if yes, the fast path runs; if not, because a string arrived, the code deoptimises back to slow, general code](/diagrams/cc-jit/speculate.svg)

In JavaScript, `a + b` might mean integer addition, float addition, string concatenation or a call to `valueOf`. If the profile says it has only ever seen small integers, the optimiser **speculates**: it emits one integer add, protected by a cheap **guard**. If a string ever arrives, the guard fails, and the runtime **deoptimises**: it rebuilds the interpreter's state and continues in slow, general code. It may optimise again later with a wider guess.

This is also how JITs can beat ahead-of-time compilers in some cases: they optimise for what the program actually does, inline through virtual calls they've seen resolved to one target, and recompile when behaviour changes.

## Staying on the fast path

For JavaScript:

- **Keep types consistent.** A function that always gets numbers stays fast. One that gets numbers, strings and `undefined` ends up generic (**megamorphic**) and slow.
- **Give objects the same shape.** V8 groups objects by their "hidden class", the set and order of their properties. Create objects with the same properties in the same order (a constructor or a factory), and avoid adding or deleting properties later.
- **Don't punch holes in arrays.** `arr[1000] = x` on an empty array, or mixing integers and objects, moves the array to a slower representation.

For the JVM and .NET, the main lever is **warm-up**:

- Send synthetic traffic to new instances before putting them in the load balancer.
- Save and reuse profiles or compiled code: **CRaC** checkpoints a warmed-up JVM, JDK 24 added ahead-of-time class loading and linking (JEP 483) with more AOT work following, and GraalVM Native Image compiles the whole app ahead of time, trading peak speed for instant startup. .NET has ReadyToRun and Native AOT for the same trade-off.

## Questions interviewers ask

- **What is a JIT compiler?** A compiler that turns hot code into machine code while the program runs, guided by how it actually behaves.
- **Why use tiers?** Interpreting starts instantly, and only code that proves hot is worth the cost of full optimisation.
- **What is deoptimisation?** Falling back from optimised code to the interpreter when a speculative assumption fails.
- **Why do Java services have slow first minutes?** Code runs in the interpreter and lower tiers until the JIT has profiled and compiled the hot paths.
- **What are hidden classes in V8?** Internal shapes shared by objects with the same properties in the same order, which make property access fast.
- **JIT versus AOT?** AOT gives fast startup and predictable performance. A JIT can reach higher peak speed by optimising for observed behaviour.
