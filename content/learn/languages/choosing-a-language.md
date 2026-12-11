---
title: Choosing a programming language
summary: >-
  How to pick a language for a project without starting a holy war: start
  from the job and the team, then weigh ecosystem, memory model, runtime and
  hiring, with an honest map of where each mainstream language fits.
status: published
updated: '2026-12-11'
level: beginner
---

# Choosing a programming language

A team rewrites a working Python service in Rust because "Rust is faster". Six months later the rewrite is half done, two of the four engineers are still learning the borrow checker, and the old service's real bottleneck, a slow database query, is still there in both versions.

Language choice matters, but less than it feels, and for different reasons than benchmarks suggest. The questions that decide whether a language is right are about the job, the team and the ecosystem. Raw speed is rarely the deciding one.

## Start from the job

![Flowchart: what are you building? A web front end means TypeScript; backend services mean Go, Java or Kotlin, TypeScript or C#; data and ML mean Python plus SQL; systems, engines and embedded mean Rust, C++ or C; mobile apps mean Swift or Kotlin](/diagrams/lang-choose/map.svg)

Some areas have a clear default, and fighting it costs more than it saves:

- **Browsers** run JavaScript and WebAssembly. Use TypeScript.
- **Data science and ML** live in Python: the libraries (NumPy, pandas, Polars, PyTorch, scikit-learn), the notebooks and the people are all there.
- **iOS** is Swift and **Android** is Kotlin. Cross-platform options (React Native, Flutter, Kotlin Multiplatform) trade some polish for one codebase.
- **Embedded and kernels** are C, increasingly with Rust alongside: the Linux kernel accepts Rust drivers.

**Backend services** are the open field. Go, Java or Kotlin, C#, TypeScript on Node, Python and Rust all run large production systems. Here the deciding factors are the ones below.

## What actually differs

**Who frees memory**, which shapes performance, safety and how code is written:

![Flowchart of memory management approaches: you do, in C and C++, fastest but use-after-free is your problem; the compiler proves it, in Rust, with ownership checked at compile time; reference counting, in Swift and Python plus a cycle collector; a tracing garbage collector, in Go, Java, C# and JavaScript](/diagrams/lang-choose/memory.svg)

Garbage-collected languages are the productive default for services. Modern collectors (Go's, Java's ZGC and Generational ZGC, .NET's) keep pauses well under a millisecond for most workloads. Rust and C++ matter when you need predictable latency, tight memory, or no runtime at all. Governments now push new code towards memory-safe languages (the US CISA and NSA guidance, for example), which is a real factor for anything security-critical.

**Concurrency model.** Goroutines (Go), virtual threads (Java 21+), async/await (C#, Rust, TypeScript, Python), actors (Erlang and Elixir). Each makes different programs easy.

**Startup and footprint.** Go and Rust produce one small static binary that starts in milliseconds, which suits CLIs, serverless and sidecars. The JVM starts slower and peaks higher unless you use GraalVM Native Image or the newer AOT features.

**Ecosystem and hiring.** Is there a mature, maintained library for your database, queue, cloud and auth provider? Can you hire people who know the language, or train the team you have? This usually matters more than anything above.

## A sensible process

1. Write down the constraints: latency targets, memory, deployment target, team skills, libraries you can't live without.
2. Prefer what your company already runs well: shared tooling, CI, observability and on-call knowledge are worth a lot.
3. If you must choose fresh, build the riskiest part as a small prototype in your top two candidates, and measure.
4. Rewrite only when you can name the problem the old language causes, and confirm the new one fixes it. Profile first: most "slow language" problems are slow I/O or slow queries.

## Questions interviewers ask

- **How would you choose a language for a new service?** From constraints: workload, latency and memory needs, team skills, ecosystem, and what the company already operates.
- **Garbage collection versus manual memory management?** GC trades some CPU and memory for safety and productivity. Manual control gives predictability and no runtime, at the cost of memory bugs.
- **What makes Rust different?** Memory safety without a GC, enforced by ownership and borrowing at compile time.
- **When would you rewrite a system in another language?** When a measured problem is caused by the language itself and the new one demonstrably fixes it.
- **Why is Python dominant in ML despite being slow?** The heavy maths runs in C, C++ and CUDA libraries. Python is the convenient glue around them.
