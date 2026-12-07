---
title: Events and EventEmitter
summary: >-
  Node's event system: EventEmitter's API, the special error event that
  crashes the process, synchronous listeners, the max listeners warning
  and leaks, async listeners and captureRejections, events.once and
  events.on, EventTarget, and when events are the wrong tool.
status: published
updated: '2026-12-06'
level: beginner
---

# Events and EventEmitter

A job queue client emits events for each job, and a worker listens for `job`:

```js
queue.on("job", processJob);
```

One night the connection to the queue server drops. The client emits an `error` event. Nobody listens for `error`, so Node does what it always does with an unhandled `error` event: **throws it**. The exception isn't inside any `try`, and the whole worker process crashes, taking every in-progress job with it.

```js
const e = new EventEmitter();
e.emit("error", new Error("connection lost")); // throws if there's no 'error' listener
```

The rule: **any emitter that can emit `error` needs an `error` listener**. Sockets, streams, servers, child processes and most client libraries are emitters, and all of them can.

## The basics

```js
import { EventEmitter } from "node:events";

class Order extends EventEmitter {
  pay() {
    // …
    this.emit("paid", { id: this.id, total: this.total });
  }
}

const order = new Order();
order.on("paid", sendReceipt);       // every time
order.once("paid", recordFirstSale); // once, then removed
order.off("paid", sendReceipt);      // remove a listener
```

| Method | Does |
|---|---|
| `on` / `addListener` | Adds a listener |
| `once` | Adds a listener that runs once |
| `off` / `removeListener` | Removes a specific listener (needs the same function reference) |
| `emit(name, ...args)` | Calls the listeners; returns whether there were any |
| `prependListener` | Adds a listener to the front |
| `listenerCount(name)` | How many are registered |

## Listeners run synchronously

![Sequence diagram: emitter.emit("order") calls the first listener and waits for it to return, then calls the second, and only then does emit return to the caller, so a slow or throwing listener affects the caller directly](/diagrams/nodejs/events-and-eventemitter.svg)

`emit` calls each listener **in order, synchronously**, before it returns. A slow listener delays the emitter and everything after it; a throwing listener throws out of `emit`. If a listener needs to do slow work, it should start it asynchronously and return.

## Async listeners

An `async` listener returns a promise that `emit` ignores. If it rejects, the rejection is unhandled and crashes the process. Either catch inside the listener, or create the emitter with `captureRejections: true`, which routes rejections to its `error` event:

```js
const bus = new EventEmitter({ captureRejections: true });
bus.on("order", async order => { await save(order); }); // a rejection…
bus.on("error", err => logger.error(err));               // …arrives here
```

## The max listeners warning

```text
MaxListenersExceededWarning: Possible EventEmitter memory leak detected.
11 price listeners added to [EventEmitter]. MaxListeners is 10.
```

Node warns when one event has more than 10 listeners. It's usually a real leak: code that adds a listener per request or per connection and never removes it. Fix the leak by removing listeners when their owner goes away. Only raise the limit (`emitter.setMaxListeners(n)`) when many listeners are genuinely intended. The [design patterns lesson](/learn/javascript/design-patterns) shows this bug with WebSocket clients.

## Events with await

```js
import { once, on } from "node:events";

await once(server, "listening");                // resolves with the event's arguments
for await (const [msg] of on(socket, "message", { signal })) {
  handle(msg);
}
```

`once` rejects if `error` fires first. `on` returns an async iterator that ends when the signal aborts.

## EventTarget

Node also has the web-standard `EventTarget` and `Event`/`CustomEvent`, used by `AbortSignal`, `MessagePort`, `BroadcastChannel` and `WebSocket`. Its API differs (`addEventListener`, event objects, `{ once, signal }` options), and it doesn't treat `error` specially. Use `EventTarget` for code shared with browsers; `EventEmitter` remains the Node norm.

## When events are the wrong tool

Events suit "something happened, whoever cares can react": many listeners, no reply expected. They're a poor fit when:

- The caller needs a result or must know it succeeded: call a function and `await` it.
- Order and delivery must be guaranteed across processes: in-process events vanish on a crash. Use a [message queue](/learn/nodejs/message-queues).
- Too much flows through one global bus: control flow becomes impossible to follow.

## Questions interviewers ask

- **What happens if an `error` event has no listener?** The emitter throws the error, usually crashing the process.
- **Are listeners called synchronously or asynchronously?** Synchronously, in registration order, during `emit`.
- **What does `MaxListenersExceededWarning` mean?** More than 10 listeners on one event, usually a leak from listeners never removed.
- **How do you handle errors in async listeners?** Catch inside, or use `captureRejections: true` to route them to `error`.
- **How do you await an event?** `events.once(emitter, name)`.
- **`EventEmitter` versus `EventTarget`?** `EventEmitter` is Node's API with special `error` handling; `EventTarget` is the web standard used by `AbortSignal` and friends.
