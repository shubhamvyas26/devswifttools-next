---
title: "Part 15: Event Loop and Call Stack"
description: "Understanding JavaScript's execution model, call stack, event loop, and asynchronous behavior"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "event-loop", "call-stack", "async", "concurrency"]
difficulty: "Intermediate"
readtime: "28"
---

# Part 15: Event Loop and Call Stack

## How JavaScript Executes Your Code

---

## JavaScript's Execution Model

JavaScript is single-threaded, meaning it can only execute one piece of code at a time. Yet it handles concurrent operations like network requests, timers, and user interactions. This is possible through the event loop.

```
JavaScript Runtime Architecture:

┌─────────────────────────────────────────────────────────────┐
│                     JavaScript Engine                        │
│  ┌─────────────────┐    ┌────────────────────────────────┐  │
│  │   Call Stack    │    │           Heap                 │  │
│  │                 │    │    (Memory Allocation)         │  │
│  │  [Function C]   │    │                                │  │
│  │  [Function B]   │    │   Objects, Arrays, Closures    │  │
│  │  [Function A]   │    │                                │  │
│  │  [Global]       │    │                                │  │
│  └─────────────────┘    └────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────┴─────────────────────────────────┐
│                       Web APIs / Node APIs                     │
│   setTimeout, fetch, DOM events, fs, http, etc.               │
└───────────────────────────────┬───────────────────────────────┘
                                │
┌───────────────────────────────┴───────────────────────────────┐
│                         Task Queues                            │
│  ┌─────────────────────┐    ┌─────────────────────────────┐   │
│  │  Microtask Queue    │    │     Macrotask Queue         │   │
│  │  (Promises, qM)     │    │  (setTimeout, setInterval)  │   │
│  └─────────────────────┘    └─────────────────────────────┘   │
└───────────────────────────────────────────────────────────────┘
                                │
┌───────────────────────────────┴───────────────────────────────┐
│                          Event Loop                            │
│         Checks queues and pushes tasks to call stack          │
└───────────────────────────────────────────────────────────────┘
```

---

## The Call Stack

The call stack tracks function execution. When a function is called, it's pushed onto the stack. When it returns, it's popped off.

```javascript
function multiply(a, b) {
    return a * b;
}

function square(n) {
    return multiply(n, n);
}

function printSquare(n) {
    const result = square(n);
    console.log(result);
}

printSquare(4);

/*
Call Stack Evolution:

1. [Global]
2. [printSquare] [Global]
3. [square] [printSquare] [Global]
4. [multiply] [square] [printSquare] [Global]
5. [square] [printSquare] [Global]  // multiply returns
6. [printSquare] [Global]           // square returns
7. [console.log] [printSquare] [Global]
8. [printSquare] [Global]           // console.log returns
9. [Global]                         // printSquare returns
*/
```

### Stack Overflow

```javascript
// Each recursive call adds to the stack
function recurse(n) {
    console.log(n);
    recurse(n + 1);  // Never returns
}

// recurse(0);  // RangeError: Maximum call stack size exceeded

// Proper recursion with base case
function countdown(n) {
    if (n <= 0) {
        console.log('Done!');
        return;
    }
    console.log(n);
    countdown(n - 1);
}

countdown(5);  // 5, 4, 3, 2, 1, Done!
```

---

## Execution Context

Each time code runs, JavaScript creates an execution context containing:
- Variable environment
- Lexical environment
- `this` binding

```javascript
const name = 'Global';  // Global Execution Context

function outer() {
    const name = 'Outer';  // outer's Execution Context

    function inner() {
        const name = 'Inner';  // inner's Execution Context
        console.log(name);     // Uses inner's environment
    }

    inner();
}

outer();

/*
Execution Context Stack:

1. Global EC
   - name: 'Global'

2. Global EC → outer EC
   - name: 'Outer'

3. Global EC → outer EC → inner EC
   - name: 'Inner'
*/
```

### Creation and Execution Phases

```javascript
// During creation phase:
// - Variables declared with var are hoisted (undefined)
// - Function declarations are hoisted (complete)
// - let/const are hoisted but in TDZ

console.log(a);       // undefined (hoisted)
console.log(b);       // ReferenceError (TDZ)
console.log(func());  // "Hello" (hoisted)

var a = 1;
let b = 2;

function func() {
    return 'Hello';
}
```

---

## The Event Loop

The event loop continuously checks if the call stack is empty, then moves tasks from queues to the stack.

```javascript
console.log('Start');

setTimeout(() => {
    console.log('Timeout');
}, 0);

console.log('End');

// Output:
// Start
// End
// Timeout

/*
Execution Flow:

1. 'Start' logged (synchronous)
2. setTimeout registered, callback sent to Web API
3. 'End' logged (synchronous)
4. Call stack empty, event loop checks queues
5. Timeout callback moved to stack
6. 'Timeout' logged
*/
```

### Event Loop Visualization

```javascript
console.log('1');

setTimeout(() => console.log('2'), 0);

Promise.resolve().then(() => console.log('3'));

console.log('4');

// Output: 1, 4, 3, 2

/*
Timeline:

[Call Stack]           [Microtask Queue]    [Macrotask Queue]
log('1')
setTimeout(...)                              [log('2')]
Promise.then(...)      [log('3')]
log('4')

-- Stack empty, process microtasks --
log('3')               []

-- Microtasks empty, process macrotask --
log('2')                                     []
*/
```

---

## Microtasks vs Macrotasks

### Macrotasks (Tasks)

- setTimeout
- setInterval
- setImmediate (Node.js)
- I/O callbacks
- UI rendering (browser)

### Microtasks

- Promise callbacks (.then, .catch, .finally)
- queueMicrotask()
- MutationObserver (browser)
- process.nextTick (Node.js)

```javascript
console.log('Script start');

setTimeout(() => {
    console.log('setTimeout');
}, 0);

Promise.resolve()
    .then(() => console.log('Promise 1'))
    .then(() => console.log('Promise 2'));

queueMicrotask(() => {
    console.log('queueMicrotask');
});

console.log('Script end');

/*
Output:
Script start
Script end
Promise 1
queueMicrotask
Promise 2
setTimeout

Explanation:
1. Sync code runs first
2. ALL microtasks run (exhausted)
3. ONE macrotask runs
4. Repeat from step 2
*/
```

### Microtask Priority

```javascript
// Microtasks run between every macrotask
setTimeout(() => {
    console.log('Timeout 1');
    Promise.resolve().then(() => console.log('Promise in Timeout 1'));
}, 0);

setTimeout(() => {
    console.log('Timeout 2');
}, 0);

Promise.resolve().then(() => console.log('Promise 1'));

/*
Output:
Promise 1
Timeout 1
Promise in Timeout 1
Timeout 2
*/
```

---

## setTimeout and setInterval

### setTimeout

```javascript
// Basic timeout
setTimeout(() => {
    console.log('After 1 second');
}, 1000);

// Minimum delay is ~4ms (clamped by browsers for nested timeouts)
setTimeout(() => console.log('Minimum delay'), 0);

// Returning timeout ID
const timeoutId = setTimeout(() => {
    console.log('This might not run');
}, 5000);

// Cancel timeout
clearTimeout(timeoutId);

// Passing arguments
setTimeout((a, b) => {
    console.log(a + b);
}, 1000, 5, 3);  // Logs 8 after 1 second
```

### setInterval

```javascript
// Repeated execution
const intervalId = setInterval(() => {
    console.log('Every second');
}, 1000);

// Stop after 5 seconds
setTimeout(() => {
    clearInterval(intervalId);
    console.log('Stopped');
}, 5000);

// Drift problem with setInterval
let count = 0;
const start = Date.now();

const interval = setInterval(() => {
    count++;
    console.log(`Call ${count} at ${Date.now() - start}ms`);

    if (count >= 5) clearInterval(interval);
}, 100);

// May drift due to processing time between calls
```

### setTimeout vs setInterval

```javascript
// setInterval can "pile up" if callback takes too long
// Better pattern: setTimeout recursion

function reliableInterval(callback, delay) {
    function tick() {
        callback();
        setTimeout(tick, delay);
    }
    setTimeout(tick, delay);
}

// Self-correcting interval
function accurateInterval(callback, interval) {
    let expected = Date.now() + interval;

    function tick() {
        const drift = Date.now() - expected;
        callback();
        expected += interval;
        setTimeout(tick, Math.max(0, interval - drift));
    }

    setTimeout(tick, interval);
}
```

---

## requestAnimationFrame

For smooth animations, use `requestAnimationFrame` instead of setTimeout.

```javascript
// Called before next repaint (~60fps = 16.67ms)
function animate(timestamp) {
    // Update animation
    element.style.transform = `translateX(${timestamp / 10}px)`;

    // Request next frame
    requestAnimationFrame(animate);
}

// Start animation
const animationId = requestAnimationFrame(animate);

// Cancel animation
cancelAnimationFrame(animationId);

// Better animation pattern
function createAnimation(duration, callback) {
    const start = performance.now();

    function frame(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);

        callback(progress);

        if (progress < 1) {
            requestAnimationFrame(frame);
        }
    }

    requestAnimationFrame(frame);
}

// Usage
createAnimation(1000, progress => {
    element.style.opacity = progress;
});
```

---

## Blocking vs Non-Blocking

### Blocking the Event Loop

```javascript
// BAD: Blocks the entire event loop
function blockingOperation() {
    const start = Date.now();
    while (Date.now() - start < 3000) {
        // Busy wait for 3 seconds
    }
    console.log('Done blocking');
}

console.log('Start');
blockingOperation();
console.log('End');

// During the 3 seconds:
// - No UI updates
// - No event handling
// - No timer callbacks
```

### Non-Blocking Patterns

```javascript
// GOOD: Break up long operations
async function processLargeArray(array) {
    const chunkSize = 1000;

    for (let i = 0; i < array.length; i += chunkSize) {
        const chunk = array.slice(i, i + chunkSize);
        processChunk(chunk);

        // Yield to event loop
        await new Promise(resolve => setTimeout(resolve, 0));
    }
}

// Using requestIdleCallback (browser)
function processWhenIdle(tasks) {
    function processTasks(deadline) {
        while (tasks.length > 0 && deadline.timeRemaining() > 0) {
            const task = tasks.shift();
            task();
        }

        if (tasks.length > 0) {
            requestIdleCallback(processTasks);
        }
    }

    requestIdleCallback(processTasks);
}
```

---

## Web Workers

For CPU-intensive tasks, use Web Workers to run code in separate threads.

```javascript
// main.js
const worker = new Worker('worker.js');

worker.postMessage({ data: largeArray });

worker.onmessage = (event) => {
    console.log('Result:', event.data);
};

worker.onerror = (error) => {
    console.error('Worker error:', error);
};

// worker.js
self.onmessage = (event) => {
    const { data } = event.data;
    const result = heavyComputation(data);
    self.postMessage(result);
};

function heavyComputation(data) {
    // CPU-intensive work here
    return data.map(x => x * x).reduce((a, b) => a + b);
}
```

---

## Node.js Event Loop Phases

```
Node.js Event Loop Phases:

   ┌───────────────────────────┐
┌─>│           timers          │  (setTimeout, setInterval)
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │     pending callbacks     │  (I/O callbacks deferred)
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │       idle, prepare       │  (internal use)
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │           poll            │  (retrieve new I/O events)
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │           check           │  (setImmediate)
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
└──┤      close callbacks      │  (socket.on('close'))
   └───────────────────────────┘

Between each phase: process.nextTick and Promise microtasks
```

```javascript
// Node.js specific behavior
setImmediate(() => console.log('setImmediate'));
setTimeout(() => console.log('setTimeout'), 0);

// Order is non-deterministic at top level
// But inside I/O callback, setImmediate is always first

const fs = require('fs');
fs.readFile(__filename, () => {
    setTimeout(() => console.log('setTimeout'), 0);
    setImmediate(() => console.log('setImmediate'));
});
// Always: setImmediate, setTimeout

// process.nextTick runs before any other microtask
Promise.resolve().then(() => console.log('Promise'));
process.nextTick(() => console.log('nextTick'));
// Output: nextTick, Promise
```

---

## Common Pitfalls

### Unexpected Order

```javascript
// Quiz: What's the output?
console.log('1');

setTimeout(() => console.log('2'), 0);

Promise.resolve()
    .then(() => {
        console.log('3');
        setTimeout(() => console.log('4'), 0);
    })
    .then(() => console.log('5'));

setTimeout(() => console.log('6'), 0);

console.log('7');

/*
Answer: 1, 7, 3, 5, 2, 6, 4

Explanation:
- Sync: 1, 7
- Microtasks: 3, 5
- Macrotasks: 2, 6, 4 (in order scheduled)
*/
```

### Zero Delay Myth

```javascript
// 0ms doesn't mean immediate
console.log('Start');

setTimeout(() => {
    console.log('Timeout');
}, 0);

// Heavy synchronous work
for (let i = 0; i < 1000000000; i++) {}

console.log('End');

// Output: Start, End (after seconds), Timeout
// The timeout callback waits for sync code to complete
```

---

## Summary

Call Stack:
- Tracks function execution
- LIFO (Last In, First Out)
- Stack overflow from too much recursion

Event Loop:
- Enables async behavior in single-threaded environment
- Checks queues when stack is empty
- Processes ALL microtasks before next macrotask

Task Queues:
- **Microtasks**: Promises, queueMicrotask, process.nextTick
- **Macrotasks**: setTimeout, setInterval, I/O

Best Practices:
- Don't block the event loop
- Use Web Workers for CPU-intensive tasks
- Understand microtask vs macrotask timing

---

## Questions to Think About

1. **Why is JavaScript single-threaded?**

Simplicity and avoiding concurrency bugs like race conditions. The event loop provides concurrency for I/O without the complexity of multi-threading. For CPU-bound tasks, Web Workers provide true parallelism.

2. **Why do microtasks run before macrotasks?**

Microtasks are designed for "cleanup" operations that should happen immediately after the current script. Promises need their callbacks to run before any other async work to maintain consistency.

3. **What happens if you create microtasks infinitely?**

The event loop never moves to macrotasks. UI won't update, no timers fire, the application appears frozen. Always ensure microtask chains eventually complete.

4. **Why is setTimeout(fn, 0) not immediate?**

The callback must wait for: (1) current script to complete, (2) all microtasks to run, (3) the event loop to reach the timer phase. Also, browsers clamp minimum delay to ~4ms for nested timeouts.

5. **When should you use Web Workers?**

For CPU-intensive computations (image processing, data parsing, complex calculations) that would otherwise block the main thread. Not for I/O operations, which are already non-blocking.

---

*Next: Part 16 - Callbacks and Callback Hell, where we explore asynchronous patterns and error handling.*
