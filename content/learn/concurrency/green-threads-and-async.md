---
title: Green threads and async runtimes
summary: >-
  How goroutines, Java virtual threads and async/await run hundreds of
  thousands of tasks on a few OS threads, stackful versus stackless tasks,
  coloured functions, and the blocking mistakes each model punishes.
status: published
updated: '2026-12-11'
level: advanced
---

# Green threads and async runtimes

A Rust service built on Tokio handles 50,000 requests per second. A teammate adds a call to a synchronous library that reads a small file from disk, and throughput drops to a few hundred. The same change in a Go service wouldn't have mattered at all.

Both run huge numbers of tasks on a few OS threads, but they pause tasks differently. Go's runtime can park a goroutine that blocks anywhere. Tokio's tasks only yield at `.await`, so a blocking call holds an OS worker thread hostage, and Tokio only has one per core. Knowing which model you're in tells you which mistakes will hurt.

## Many tasks, few threads

![Flowchart: 100,000 tasks, such as goroutines, virtual threads or futures, are run by the runtime scheduler, which keeps run queues per core and steals work between them, on OS threads, one per core, on the CPU cores](/diagrams/con-tasks/mn.svg)

OS threads are expensive to create and switch, and use megabytes of stack each, so you can't have a million. Runtimes put **M tasks on N OS threads** (M:N scheduling), usually one OS thread per core. Each core has a run queue of tasks, and idle cores **steal** tasks from busy ones. When a task waits for I/O, the runtime registers interest with epoll or kqueue, parks the task, and runs another. When the I/O is ready, the task is queued again.

## Two ways to pause a task

![Flowchart comparing two models: stackful tasks, such as goroutines and Java virtual threads, each have their own small stack, so any call can block with no special syntax and no coloured functions; stackless tasks, async/await in JavaScript, Python, Rust and C#, are compiled into state machines, so they can only pause at await, and async spreads up the call chain](/diagrams/con-tasks/kinds.svg)

**Stackful** tasks (goroutines, Java 21 virtual threads, Erlang processes) each have a real stack, starting small (2 KB for a goroutine) and growing as needed. The runtime can pause one at any blocking call, deep inside any function, so code is written in plain blocking style. The cost is a runtime that controls all I/O, and some memory per task.

**Stackless** tasks (async/await in JavaScript, Python, Rust, C# and Kotlin coroutines) are compiled into state machines. Each `await` is a point where the function can return to the scheduler and later resume. They're very lightweight, and in Rust they need no runtime magic at all, but:

- Functions are **coloured**: an `async` function can only be awaited from another `async` function, so async spreads up the call chain, and sync and async versions of libraries diverge.
- A task can only yield at `await`. Anything blocking or CPU-heavy between awaits stalls the whole worker thread.

## Rules per model

**Go.** Blocking is fine: system calls and cgo hand their thread off, and the runtime adds threads as needed. Since Go 1.14 the scheduler can also **preempt** long-running loops. Watch for goroutine leaks instead, and set `GOMAXPROCS` to your container's CPU limit (automatic since Go 1.25).

**Java virtual threads.** Plain blocking code scales. Don't pool virtual threads, avoid long CPU work on them, and use Java 24 or later so `synchronized` no longer pins the carrier thread. Limit access to scarce resources such as connection pools.

**Node.js and Python asyncio.** One thread runs everything, so never block: use async libraries, move CPU work to worker threads or processes, and watch event-loop delay.

**Rust (Tokio).** Never block in async code: use `tokio::fs` and async clients, and wrap unavoidable blocking calls in `spawn_blocking`. Long CPU loops should yield or go to a separate pool (Rayon). Tokio's console and `tracing` help find tasks that hog a worker.

## Questions interviewers ask

- **What are green threads?** Threads scheduled by a language runtime rather than the OS, multiplexed onto a few OS threads.
- **What is M:N scheduling?** Running M user-level tasks on N OS threads, usually one per core.
- **Stackful versus stackless coroutines?** Stackful tasks have their own stacks and can pause anywhere. Stackless ones are state machines that pause only at `await`.
- **What is function colouring?** Async functions can only be called with await from other async functions, splitting the codebase in two.
- **Why is a blocking call in async Rust or Node so harmful?** The task can't yield, so it occupies the worker thread and every other task on it waits.
- **What is work stealing?** Idle cores taking queued tasks from busy cores' run queues.
