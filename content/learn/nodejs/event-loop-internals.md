---
title: The Node.js event loop
summary: >-
  libuv's event loop phase by phase: timers, poll, check and close;
  where process.nextTick and promise microtasks run; setImmediate versus
  setTimeout(0); what keeps a process alive; and measuring event-loop
  delay, the single most useful health metric for a Node service.
status: published
updated: '2026-12-06'
level: intermediate
---

# The Node.js event loop

A service's dashboards look healthy: CPU at 40%, memory flat, no errors. Yet p99 latency has crept from 30 ms to 400 ms. The cause turns out to be a report endpoint that builds a large CSV synchronously, taking about 200 ms each time. During those 200 ms, every other request that arrives waits.

None of the usual metrics show it. One does: **event-loop delay**, how late the loop runs scheduled work:

```js
import { monitorEventLoopDelay } from "node:perf_hooks";
const h = monitorEventLoopDelay({ resolution: 10 });
h.enable();
// later: h.percentile(99) / 1e6 → milliseconds
```

With a 200 ms block injected, it reports a p99 of 203 ms. Healthy services stay in single-digit milliseconds. This lesson explains the loop that number measures: its phases, where promises and `nextTick` fit, and how to keep it moving.

## The phases

![Flowchart of the Node event loop phases: timers, pending callbacks, poll for I/O, check for setImmediate, and close callbacks, then round again; process.nextTick callbacks and promise microtasks run after each callback](/diagrams/nodejs/event-loop-internals.svg)

Each turn of libuv's loop goes through these phases in order:

| Phase | Runs |
|---|---|
| **Timers** | `setTimeout` and `setInterval` callbacks whose time has come |
| **Pending callbacks** | Some deferred system callbacks, such as certain TCP errors |
| **Idle, prepare** | Internal |
| **Poll** | Retrieves new I/O events and runs their callbacks; if there's nothing else to do, **waits here** for I/O, up to the next timer |
| **Check** | `setImmediate` callbacks |
| **Close callbacks** | `close` events, such as `socket.on("close")` |

The poll phase is where an idle server spends its time, blocked in epoll or kqueue until a socket has data or a timer is due.

## Microtasks and nextTick

Between callbacks, not just between phases, Node drains two queues:

1. The **`process.nextTick` queue**, completely.
2. The **promise microtask queue**, completely (and nextTicks added meanwhile are run too).

```js
setTimeout(() => console.log("timeout"), 0);
setImmediate(() => console.log("immediate"));
process.nextTick(() => console.log("nextTick"));
Promise.resolve().then(() => console.log("promise"));
// nextTick, promise, then timeout and immediate
```

Because both queues are drained fully, a recursive `nextTick` or an endless promise chain **starves** the loop: I/O and timers never run. `process.nextTick` is mostly a legacy tool for library authors; use `queueMicrotask` for microtasks and `setImmediate` to yield to I/O.

## setImmediate or setTimeout(0)

From the main module, whether `setTimeout(fn, 0)` or `setImmediate(fn)` fires first depends on how quickly the process starts, so the order isn't guaranteed. Inside an I/O callback it's deterministic: the loop is in the poll phase, the check phase comes next, and **`setImmediate` always fires first**:

```js
fs.readFile(file, () => {
  setTimeout(() => console.log("timeout"), 0);
  setImmediate(() => console.log("immediate")); // always first here
});
```

Use `setImmediate` to "run this after the current I/O, before the next timers": for example, breaking a long job into chunks that let pending I/O through.

## What keeps the process alive

Node exits when the loop has nothing left to wait for: no active timers, sockets, servers, child processes or pending thread-pool work. A pending **promise** alone doesn't keep it alive; if nothing will ever resolve it, the process simply exits.

- `timer.unref()` and `socket.unref()` let the process exit even if that handle is still active, which is useful for background heartbeats.
- A process that *won't* exit has a handle open somewhere: a forgotten interval, a database pool, an open server. `process.getActiveResourcesInfo()` lists what's keeping it alive.

## Keeping the loop healthy

| Problem | Symptom | Fix |
|---|---|---|
| CPU-heavy JavaScript in a handler | Everything slows; event-loop delay spikes | Worker threads, chunking with `setImmediate`, or another service |
| `*Sync` APIs in request paths | Same | Use the async versions |
| Huge `JSON.parse`/`stringify` | Spikes that grow with payload size | Stream, paginate, or parse in a worker |
| Catastrophic regex | Requests that hang for seconds | Fix the pattern; limit input |
| Saturated thread pool | fs, DNS and crypto calls queue | `UV_THREADPOOL_SIZE`, fewer concurrent operations ([architecture](/learn/nodejs/nodejs-architecture-deep-dive)) |

Export event-loop delay (`monitorEventLoopDelay`) and **event-loop utilisation** (`performance.eventLoopUtilization()`, the share of time the loop was busy) as metrics, and alert on them. They catch blocking long before CPU graphs do.

## Questions interviewers ask

- **What are the phases of the Node event loop?** Timers, pending callbacks, idle/prepare, poll, check, close callbacks.
- **Where do promises and `process.nextTick` run?** Between callbacks: the nextTick queue first, then promise microtasks, each drained fully.
- **`setImmediate` or `setTimeout(fn, 0)`: which runs first?** Inside an I/O callback, `setImmediate`; from the main module, the order isn't guaranteed.
- **How can `process.nextTick` starve I/O?** Recursive nextTicks keep the queue full, so the loop never reaches the poll phase.
- **What does the poll phase do when idle?** Waits for I/O, up to the next timer's deadline.
- **When does a Node process exit?** When no active handles or requests remain; pending promises alone don't keep it alive.
- **How do you detect a blocked event loop?** Measure event-loop delay with `monitorEventLoopDelay` and utilisation with `eventLoopUtilization`.
