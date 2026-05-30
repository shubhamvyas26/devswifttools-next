---
title: "Part 6: The Event Loop Internals"
description: "Deep dive into event loop phases, microtasks vs macrotasks, timer internals, and understanding JavaScript execution order"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "event-loop", "microtasks", "timers", "internals"]
difficulty: "Advanced"
readtime: "30"
---

# Part 6: The Event Loop Internals

## Phases, Microtasks, Timers, and Understanding Execution Order

---

## Beyond the Basics

In Part 2, we introduced the event loop. Now we go deeper. Understanding exactly when your code runs is crucial for debugging timing issues, optimizing performance, and avoiding subtle bugs.

By the end of this module, you will:
- Predict the execution order of any async code
- Understand why `setImmediate` and `setTimeout(fn, 0)` behave differently
- Know when to use `process.nextTick` vs `queueMicrotask`
- Debug event loop blocking issues

---

## The Complete Event Loop Picture

The event loop is not a single queue. It consists of multiple phases, each with its own queue, plus microtask queues that run between phases.

```
   ┌───────────────────────────────────────────────────────────────────────┐
   │                                                                        │
   │                          Main JavaScript Code                          │
   │                          (Synchronous execution)                       │
   │                                                                        │
   └─────────────────────────────────┬──────────────────────────────────────┘
                                     │
                                     ▼
   ┌───────────────────────────────────────────────────────────────────────┐
   │                          Microtask Queues                              │
   │                                                                        │
   │   ┌─────────────────────────────────────────────────────────────────┐ │
   │   │  process.nextTick queue (higher priority)                        │ │
   │   └─────────────────────────────────────────────────────────────────┘ │
   │   ┌─────────────────────────────────────────────────────────────────┐ │
   │   │  Promise microtask queue                                         │ │
   │   └─────────────────────────────────────────────────────────────────┘ │
   │                                                                        │
   │   (Drain ALL microtasks before proceeding to event loop)              │
   │                                                                        │
   └─────────────────────────────────┬──────────────────────────────────────┘
                                     │
                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                              EVENT LOOP                                       │
│                                                                               │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │ 1. TIMERS PHASE                                                        │   │
│  │    Execute callbacks from setTimeout() and setInterval()               │   │
│  │    (only if their time has expired)                                    │   │
│  └───────────────────────────────────┬───────────────────────────────────┘   │
│                 ↓ Run microtasks ↓   │                                        │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │ 2. PENDING CALLBACKS PHASE                                             │   │
│  │    Execute I/O callbacks deferred from previous iteration              │   │
│  │    (TCP errors, etc.)                                                  │   │
│  └───────────────────────────────────┬───────────────────────────────────┘   │
│                 ↓ Run microtasks ↓   │                                        │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │ 3. IDLE, PREPARE PHASE                                                 │   │
│  │    Internal use only                                                   │   │
│  └───────────────────────────────────┬───────────────────────────────────┘   │
│                 ↓ Run microtasks ↓   │                                        │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │ 4. POLL PHASE                                                          │   │
│  │    - Retrieve new I/O events                                           │   │
│  │    - Execute I/O callbacks (file, network, etc.)                       │   │
│  │    - May block waiting for callbacks                                   │   │
│  └───────────────────────────────────┬───────────────────────────────────┘   │
│                 ↓ Run microtasks ↓   │                                        │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │ 5. CHECK PHASE                                                         │   │
│  │    Execute setImmediate() callbacks                                    │   │
│  └───────────────────────────────────┬───────────────────────────────────┘   │
│                 ↓ Run microtasks ↓   │                                        │
│  ┌───────────────────────────────────────────────────────────────────────┐   │
│  │ 6. CLOSE CALLBACKS PHASE                                               │   │
│  │    Execute close event callbacks (socket.on('close'))                  │   │
│  └───────────────────────────────────┬───────────────────────────────────┘   │
│                 ↓ Run microtasks ↓   │                                        │
│                                      │                                        │
│             ┌────────────────────────┘                                        │
│             │                                                                 │
│             ▼                                                                 │
│  Check if loop should continue (pending callbacks, timers, handles)          │
│  If yes: go back to TIMERS PHASE                                             │
│  If no: exit process                                                         │
│                                                                               │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## Phase Deep Dive

### Timers Phase

The timers phase executes callbacks scheduled by `setTimeout` and `setInterval`.

```javascript
console.log('Start');

setTimeout(() => {
    console.log('Timeout 1');
}, 0);

setTimeout(() => {
    console.log('Timeout 2');
}, 0);

console.log('End');

// Output:
// Start
// End
// Timeout 1
// Timeout 2
```

Important: A timer's callback is not guaranteed to execute at exactly the specified time. It will execute after the time has elapsed AND the event loop reaches the timers phase.

```javascript
const start = Date.now();

// Set timer for 100ms
setTimeout(() => {
    console.log(`Timer fired after ${Date.now() - start}ms`);
}, 100);

// Block for 500ms
let count = 0;
while (Date.now() - start < 500) {
    count++;
}

console.log(`Blocking done, count: ${count}`);

// Output:
// Blocking done, count: [large number]
// Timer fired after ~500ms (not 100ms!)
```

### Poll Phase

The poll phase is where most of the work happens. It:
1. Calculates how long to block and poll for I/O
2. Processes events in the poll queue

```javascript
import { readFile } from 'fs';

console.log('Start');

readFile('./file.txt', () => {
    console.log('File read complete');

    // Inside I/O callback, execution order is deterministic
    setTimeout(() => console.log('Timeout inside I/O'), 0);
    setImmediate(() => console.log('Immediate inside I/O'));
});

console.log('End');

// Output:
// Start
// End
// File read complete
// Immediate inside I/O  <- Always first when inside I/O callback
// Timeout inside I/O
```

Why is `setImmediate` always first inside an I/O callback?

After the I/O callback (poll phase), the loop proceeds to the check phase where `setImmediate` runs. `setTimeout` must wait for the next iteration's timers phase.

### Check Phase

The check phase executes `setImmediate()` callbacks.

```javascript
// At the top level, order is NOT deterministic
setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));

// Run multiple times - order may vary!
// Sometimes: timeout, immediate
// Sometimes: immediate, timeout
```

Why the inconsistency at the top level?

It depends on process performance. If the event loop enters before 1ms has passed (the minimum setTimeout delay), timers phase finds nothing ready. If 1ms has passed, timers phase executes first.

```javascript
// Force deterministic order by wrapping in setImmediate or setTimeout
setImmediate(() => {
    setTimeout(() => console.log('timeout'), 0);
    setImmediate(() => console.log('immediate'));
});

// Output (always):
// immediate
// timeout
```

---

## Microtasks: The Between-Phase Queue

Microtasks run between every phase of the event loop and after every callback.

### process.nextTick vs queueMicrotask

```javascript
console.log('Start');

process.nextTick(() => {
    console.log('nextTick 1');
});

queueMicrotask(() => {
    console.log('queueMicrotask 1');
});

Promise.resolve().then(() => {
    console.log('Promise 1');
});

process.nextTick(() => {
    console.log('nextTick 2');
});

console.log('End');

// Output:
// Start
// End
// nextTick 1
// nextTick 2
// queueMicrotask 1
// Promise 1
```

Order: Sync code → nextTick queue (all) → Promise/queueMicrotask queue (all)

### Microtasks Drain Completely

Before moving to the next phase, ALL microtasks are drained, including new ones added during microtask execution:

```javascript
console.log('Start');

process.nextTick(() => {
    console.log('nextTick 1');
    process.nextTick(() => {
        console.log('nextTick 2 (nested)');
        process.nextTick(() => {
            console.log('nextTick 3 (double nested)');
        });
    });
});

setImmediate(() => {
    console.log('setImmediate');
});

console.log('End');

// Output:
// Start
// End
// nextTick 1
// nextTick 2 (nested)
// nextTick 3 (double nested)
// setImmediate
```

Warning: Recursive `process.nextTick` can starve I/O:

```javascript
// DANGER: This starves I/O forever!
function recursiveNextTick() {
    process.nextTick(recursiveNextTick);
}
recursiveNextTick();

// I/O callbacks will NEVER execute because nextTick queue never empties
```

Use `setImmediate` for recursive operations to allow I/O between iterations:

```javascript
// SAFE: I/O can execute between iterations
function recursiveImmediate() {
    setImmediate(recursiveImmediate);
}
recursiveImmediate();
```

---

## Complete Execution Order Example

```javascript
import { readFile } from 'fs';

console.log('1 - Start');

setTimeout(() => {
    console.log('2 - setTimeout');
}, 0);

setImmediate(() => {
    console.log('3 - setImmediate');
});

Promise.resolve().then(() => {
    console.log('4 - Promise');
});

process.nextTick(() => {
    console.log('5 - nextTick');
});

readFile('./package.json', () => {
    console.log('6 - readFile callback');

    setTimeout(() => {
        console.log('7 - setTimeout inside I/O');
    }, 0);

    setImmediate(() => {
        console.log('8 - setImmediate inside I/O');
    });

    Promise.resolve().then(() => {
        console.log('9 - Promise inside I/O');
    });

    process.nextTick(() => {
        console.log('10 - nextTick inside I/O');
    });
});

console.log('11 - End');

// Guaranteed output:
// 1 - Start
// 11 - End
// 5 - nextTick
// 4 - Promise
// [2 or 3 - depends on timing]
// [3 or 2 - depends on timing]
// 6 - readFile callback
// 10 - nextTick inside I/O
// 9 - Promise inside I/O
// 8 - setImmediate inside I/O (always before 7 when in I/O callback)
// 7 - setTimeout inside I/O
```

---

## Timer Precision and Coalescing

### Minimum Timer Delay

```javascript
const start = Date.now();

setTimeout(() => {
    console.log(`0ms timer: ${Date.now() - start}ms`);
}, 0);

setTimeout(() => {
    console.log(`1ms timer: ${Date.now() - start}ms`);
}, 1);

setTimeout(() => {
    console.log(`2ms timer: ${Date.now() - start}ms`);
}, 2);

// Output (approximate):
// 0ms timer: 1ms (minimum is 1ms, not 0ms)
// 1ms timer: 1ms
// 2ms timer: 2ms
```

### Timer Coalescing

Multiple timers scheduled for similar times may execute together:

```javascript
const start = Date.now();

for (let i = 0; i < 1000; i++) {
    setTimeout(() => {
        console.log(`Timer ${i}: ${Date.now() - start}ms`);
    }, 10);
}

// Many timers will fire at the same millisecond due to coalescing
```

### High-Resolution Timing

For precise timing, use `performance.now()`:

```javascript
import { performance } from 'perf_hooks';

const start = performance.now();

setTimeout(() => {
    const elapsed = performance.now() - start;
    console.log(`Elapsed: ${elapsed.toFixed(3)}ms`);
}, 100);
```

---

## Blocking the Event Loop

Any synchronous code blocks the event loop. Understanding this is critical for performance.

### Identifying Blocking Code

```javascript
import { monitorEventLoopDelay } from 'perf_hooks';

const h = monitorEventLoopDelay({ resolution: 20 });
h.enable();

setInterval(() => {
    console.log({
        min: h.min / 1e6,
        max: h.max / 1e6,
        mean: h.mean / 1e6,
        p99: h.percentile(99) / 1e6
    });
    h.reset();
}, 1000);

// Simulate blocking
setInterval(() => {
    const start = Date.now();
    while (Date.now() - start < 100) {
        // Block for 100ms
    }
}, 2000);
```

### Measuring Event Loop Lag

```javascript
function measureLag() {
    const start = Date.now();

    setImmediate(() => {
        const lag = Date.now() - start;
        if (lag > 10) {
            console.log(`Event loop lag: ${lag}ms`);
        }
        measureLag();
    });
}

measureLag();
```

### Breaking Up CPU-Intensive Work

```javascript
// BAD: Blocks event loop
function processLargeArray(items) {
    return items.map(item => expensiveOperation(item));
}

// GOOD: Yields to event loop between chunks
async function processLargeArrayAsync(items, chunkSize = 100) {
    const results = [];

    for (let i = 0; i < items.length; i += chunkSize) {
        const chunk = items.slice(i, i + chunkSize);
        const chunkResults = chunk.map(item => expensiveOperation(item));
        results.push(...chunkResults);

        // Yield to event loop
        await new Promise(resolve => setImmediate(resolve));
    }

    return results;
}
```

---

## When to Use Each Async Primitive

| Primitive | Use When | Example |
|-----------|----------|---------|
| `setTimeout(fn, 0)` | Defer to next event loop iteration | Breaking up work |
| `setImmediate(fn)` | Run after current I/O callbacks | Inside I/O handlers |
| `process.nextTick(fn)` | Run before any I/O, after sync code | After object construction, before I/O |
| `queueMicrotask(fn)` | Run as microtask (like Promise.then) | Consistent cross-platform microtask |
| `Promise.resolve().then(fn)` | Run after nextTick, before I/O | Async initialization |

### process.nextTick Use Cases

```javascript
import { EventEmitter } from 'events';

// Use case 1: Emit events after construction
class MyEmitter extends EventEmitter {
    constructor() {
        super();

        // BAD: Event fires before listener can be attached
        // this.emit('ready');

        // GOOD: Defers to after constructor returns
        process.nextTick(() => {
            this.emit('ready');
        });
    }
}

const emitter = new MyEmitter();
emitter.on('ready', () => console.log('Ready!'));

// Use case 2: Ensure async behavior
function maybeAsync(callback) {
    const cached = cache.get('data');
    if (cached) {
        // BAD: Synchronous call breaks expectations
        // callback(null, cached);

        // GOOD: Always async
        process.nextTick(() => callback(null, cached));
    } else {
        fetchData((err, data) => callback(err, data));
    }
}
```

---

## Practical Debugging

### Tracing Event Loop Activity

```javascript
import async_hooks from 'async_hooks';
import { writeSync } from 'fs';

// Low-level async operation tracking
const hook = async_hooks.createHook({
    init(asyncId, type, triggerAsyncId) {
        writeSync(1, `Init: ${type} (${asyncId}) triggered by ${triggerAsyncId}\n`);
    },
    before(asyncId) {
        writeSync(1, `Before: ${asyncId}\n`);
    },
    after(asyncId) {
        writeSync(1, `After: ${asyncId}\n`);
    },
    destroy(asyncId) {
        writeSync(1, `Destroy: ${asyncId}\n`);
    }
});

hook.enable();

setTimeout(() => {
    console.log('Timeout callback');
}, 100);
```

### Detecting Long-Running Operations

```javascript
let lastCheck = Date.now();

setInterval(() => {
    const now = Date.now();
    const delay = now - lastCheck - 100; // Expected 100ms interval

    if (delay > 10) {
        console.warn(`Event loop blocked for ${delay}ms`);
    }

    lastCheck = now;
}, 100);
```

---

## Summary

Key takeaways:

1. **Event loop has 6 phases**: timers, pending callbacks, idle/prepare, poll, check, close callbacks

2. **Microtasks run between phases**: nextTick (first), then Promises/queueMicrotask

3. **Inside I/O callbacks**: setImmediate always runs before setTimeout

4. **At top level**: setTimeout vs setImmediate order is non-deterministic

5. **Recursive nextTick starves I/O**: Use setImmediate for recursive operations

6. **Timer precision is ~1ms minimum**: Don't rely on exact timing

7. **Blocking code affects everything**: Break up CPU work or use Worker Threads

---

## Questions to Think About

1. **Why does process.nextTick exist if we have Promises?**

Historical reasons and specific use cases. nextTick runs before Promises, making it useful for ensuring code runs before any async I/O. It existed before Promises were in JavaScript.

2. **When would order between setTimeout and setImmediate matter?**

Rarely in practice. If order matters, structure your code to make it explicit. Inside I/O callbacks, setImmediate is guaranteed first.

3. **How can you prevent a recursive operation from starving I/O?**

Use setImmediate instead of process.nextTick. setImmediate allows the event loop to process I/O between iterations.

4. **What determines how long the poll phase blocks?**

It blocks until: a timer is ready, setImmediate is scheduled, or an I/O event arrives. If nothing is pending, the process may exit.

5. **Why do microtasks fully drain before the next phase?**

To ensure promise chains complete atomically. If a Promise resolves, all its .then() handlers should run before I/O happens.

---

*Next: Part 7 - Streams and Buffers, where we learn to process data efficiently without loading everything into memory.*
