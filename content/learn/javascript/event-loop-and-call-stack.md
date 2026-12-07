---
title: The event loop
summary: >-
  How single-threaded JavaScript does many things at once: the call
  stack, the host's task queue, the microtask queue that runs promise
  callbacks first, why a long loop freezes the page, microtask
  starvation, rendering, and Node's phases and process.nextTick.
status: published
updated: '2026-12-06'
level: intermediate
---

# The event loop

An import page shows a progress bar while it processes 50,000 rows:

```js
for (const [i, row] of rows.entries()) {
  processRow(row);
  progress.value = i / rows.length; // update the bar
}
```

The bar sits at zero for eight seconds, then jumps to full. The page doesn't respond to clicks in between. The browser only redraws the page *between* pieces of JavaScript, and this loop is one piece. Updating `progress.value` changed the DOM, but nothing could paint it until the loop finished.

JavaScript runs your code on a single thread, one piece at a time. The **event loop** is how it still handles timers, network responses and user input: the host queues work up, and the engine runs queued jobs one at a time whenever the stack is empty. Understanding the order those jobs run in explains frozen pages, puzzling log output, and some subtle bugs.

## The call stack

The engine keeps a **call stack** of functions currently running. Calling a function pushes a frame; returning pops it. While anything is on the stack, nothing else in JavaScript runs: not a click handler, not a timer, not a promise callback. That is **run-to-completion**: your synchronous code is never interrupted by other JavaScript.

## Tasks and microtasks

![Flowchart: the event loop takes one task, such as a timer callback or click handler, runs it to completion, then drains every queued microtask, such as promise callbacks, then lets the browser render if needed, and repeats](/diagrams/javascript/event-loop-and-call-stack.svg)

When the stack empties, the event loop picks the next job:

| Queue | Filled by | Runs |
|---|---|---|
| **Microtasks** | Promise reactions (`then`, `await` continuations), `queueMicrotask`, `MutationObserver` | All of them, after each task, until the queue is empty |
| **Tasks** (macrotasks) | `setTimeout`, `setInterval`, I/O, user events, `MessageChannel` | One per loop turn |

So each turn is: run one task → run **every** microtask (including ones added meanwhile) → maybe render → next task.

```js
console.log("1 sync");
setTimeout(() => console.log("4 timeout"), 0);
Promise.resolve().then(() => console.log("3 microtask"));
console.log("2 sync");
// 1 sync, 2 sync, 3 microtask, 4 timeout
```

The timeout is queued as a task; the promise callback as a microtask. After the synchronous code finishes, all microtasks run before the next task, so the promise wins even against a 0 ms timer.

## Microtask starvation

Because the microtask queue is drained completely, a chain of microtasks that keeps adding more blocks everything else:

```js
setTimeout(() => console.log("timer"), 0);
function loop() { return Promise.resolve().then(loop); } // never yields to tasks
loop();
// "timer" never prints; in a browser, the page never repaints
```

`await` inside a loop doesn't help on its own: if what's awaited is already resolved, each iteration is just another microtask. To let the page breathe, yield to the task queue.

## Keeping the page responsive

Break long work into chunks and yield between them:

```js
for (const [i, row] of rows.entries()) {
  processRow(row);
  if (i % 500 === 0) {
    progress.value = i / rows.length;
    await scheduler.yield(); // let the browser paint and handle input
  }
}
```

`scheduler.yield()` is available in Chromium browsers; elsewhere, `await new Promise(r => setTimeout(r, 0))` does the same, more slowly. For truly heavy work, move it off the main thread to a **Web Worker** (or a `worker_thread` in Node), which runs JavaScript on another thread and talks to the main thread by messages.

## Rendering

Browsers render at most once per display frame (around every 16 ms), between tasks, and only when the stack and microtask queue are empty. `requestAnimationFrame(cb)` runs `cb` just before the next paint, which is the right place for visual updates and animations. A task longer than 50 ms counts as a "long task" and hurts the Interaction to Next Paint metric ([performance](/learn/javascript/performance-optimization)).

## Timers aren't precise

`setTimeout(fn, 100)` means "no sooner than 100 ms". If the stack is busy, the callback waits. Nested timers are clamped to at least 4 ms after a few levels, and background tabs throttle timers heavily. Don't use timers to measure time; use `performance.now()`.

## The Node event loop

Node's loop, built on libuv, has phases that run in order each turn:

| Phase | Runs |
|---|---|
| Timers | Expired `setTimeout`/`setInterval` callbacks |
| Pending callbacks | Some deferred system callbacks |
| Poll | New I/O events; waits here when idle |
| Check | `setImmediate` callbacks |
| Close | `close` events |

Microtasks run after each callback, as in browsers. Node also has `process.nextTick`, which runs before promise microtasks:

```js
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
// nextTick, then promise
```

Recursive `nextTick` starves I/O just like recursive microtasks. Prefer `queueMicrotask` or `setImmediate` in new code. The [Node.js course](/learn/nodejs) goes further into libuv and the thread pool.

## Questions interviewers ask

- **Is JavaScript single-threaded?** Your code runs on one thread at a time; the host does I/O and timers in the background and queues callbacks.
- **What's the difference between a task and a microtask?** Tasks (timers, events, I/O) run one per loop turn; all queued microtasks (promise callbacks) run after each task.
- **Why does a promise callback run before `setTimeout(fn, 0)`?** Microtasks are drained before the next task.
- **Why doesn't the page update during a long loop?** Rendering happens between tasks, and the loop is one task.
- **What is microtask starvation?** Microtasks that keep scheduling more microtasks, so tasks and rendering never run.
- **How do you keep the UI responsive during heavy work?** Chunk it and yield (`scheduler.yield`, `setTimeout`), or move it to a Web Worker.
- **What runs first in Node, `process.nextTick` or a resolved promise's `then`?** `process.nextTick`.
- **Does `setTimeout(fn, 100)` run after exactly 100 ms?** No: after at least 100 ms, once the stack is free.
