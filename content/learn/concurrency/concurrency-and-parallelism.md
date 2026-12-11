---
title: Concurrency and parallelism
summary: >-
  The difference between dealing with many things at once and doing many
  things at once, when more threads make a program slower, and how Amdahl's
  law tells you the most extra cores can ever buy.
status: published
updated: '2026-12-11'
level: beginner
---

# Concurrency and parallelism

An image-resizing job takes 40 minutes on one core. You split it across 16 goroutines on a 16-core machine and expect under 3 minutes. It takes 14. Profiling shows the workers spend most of their time waiting on one shared lock around the output file, and on the network share the images are read from.

Adding threads made the work **concurrent**, structured as many independent tasks. Whether those tasks actually ran **in parallel** depended on what they shared. Most concurrency disappointments come from mixing up those two ideas.

## Two different things

![Flowchart: two tasks, A and B, can run concurrently on one core, interleaved A, B, A, B so both make progress, or in parallel on two cores, core 0 running A the whole time and core 1 running B the whole time](/diagrams/con-basics/vs.svg)

- **Concurrency** is about structure: the program is made of tasks that can make progress independently, and their steps may interleave. A web server handling 10,000 connections on one core is concurrent.
- **Parallelism** is about execution: tasks literally run at the same instant on different cores. It needs more than one core.

Rob Pike's summary is the one to remember: concurrency is *dealing with* lots of things at once, parallelism is *doing* lots of things at once. Concurrency is a way to design a program. Parallelism is one possible result of running it on more hardware.

The distinction tells you what to expect:

- **Waiting-bound work** (network calls, database queries, disk) benefits from concurrency even on one core: while one task waits, another runs. This is what event loops, async/await and goroutines are mostly for.
- **CPU-bound work** (image processing, compression, number crunching) only gets faster with parallelism, and only up to the number of cores. Running 64 CPU-bound threads on 8 cores just adds context switches.

## The serial part caps your speed-up

![Flowchart: a job that is 90% parallel and 10% serial runs 3.1 times faster on 4 cores, 6.4 times faster on 16 cores, and never more than 10 times faster on infinite cores. Amdahl's law: speed-up is at most 1 divided by the serial fraction](/diagrams/con-basics/amdahl.svg)

**Amdahl's law** puts a hard limit on parallel speed-up. If a fraction *s* of the work can't be parallelised, the best speed-up with *n* cores is `1 / (s + (1 − s) / n)`. With 10% serial work, even infinite cores give at most 10×.

"Serial" includes everything that makes tasks take turns: a shared lock, a single output file, one database connection, a global counter. In the image job, the lock around the output file was the serial part. Giving each worker its own output, and merging at the end, removed most of it.

The practical lesson: before adding cores or threads, find the serial part and shrink it.

## How many workers?

- **CPU-bound**: about one worker per core. Go's `runtime.GOMAXPROCS(0)` and Java's `Runtime.availableProcessors()` tell you how many, and both respect container CPU limits in recent versions.
- **I/O-bound**: many more, because most are waiting. But the real limit is usually downstream: the database's connection pool, an API's rate limit, a disk's throughput. Size for that limit, not for your CPU.
- **Measure.** Run the job with 1, 2, 4, 8 and 16 workers and plot the throughput. When the curve flattens, you've found the serial part or the bottleneck.

## Questions interviewers ask

- **Concurrency versus parallelism?** Concurrency is structuring a program as independent tasks. Parallelism is running tasks at the same time on multiple cores.
- **Can you have concurrency without parallelism?** Yes: one core interleaving many tasks, like an event loop.
- **What is Amdahl's law?** Speed-up is limited by the serial fraction: at most 1 divided by that fraction, however many cores you add.
- **Why can more threads make a program slower?** Contention on shared locks or resources, context switching, and cache thrashing.
- **How many threads for CPU-bound work?** About one per core.
