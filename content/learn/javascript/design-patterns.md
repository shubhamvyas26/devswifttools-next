---
title: Design patterns in JavaScript
summary: >-
  The patterns JavaScript code actually uses, in their JavaScript form:
  modules instead of singletons, factories, observers and EventTarget
  with proper unsubscribing, middleware, strategies as functions,
  decorators and wrappers, Proxy, dependency injection, and when a
  pattern is overkill.
status: published
updated: '2026-12-06'
level: intermediate
---

# Design patterns in JavaScript

A Node service subscribes to price updates each time a WebSocket client connects:

```js
wss.on("connection", socket => {
  prices.on("update", p => socket.send(JSON.stringify(p)));
});
```

After the eleventh connection, Node prints:

```text
MaxListenersExceededWarning: Possible EventEmitter memory leak detected.
11 update listeners added to [EventEmitter]. MaxListeners is 10.
```

Clients come and go, but their listeners stay. Each one keeps its closed socket alive and tries to send to it on every update. The observer pattern is only half implemented without the other half, unsubscribing:

```js
wss.on("connection", socket => {
  const onUpdate = p => socket.send(JSON.stringify(p));
  prices.on("update", onUpdate);
  socket.on("close", () => prices.off("update", onUpdate));
});
```

Many classic design patterns come from class-based languages. In JavaScript, with first-class functions, closures, modules and dynamic objects, most of them shrink to a few lines, and some disappear. This lesson covers the ones you'll actually use.

## Modules instead of singletons

An ES module is evaluated once and shared by every importer, so a module *is* a singleton:

```js
// db.js
export const pool = createPool(process.env.DATABASE_URL);
```

Lazy creation, if needed, is one line: `let instance; export const getConfig = () => instance ??= loadConfig();`.

Singletons are still global state, though. Code that imports `pool` directly is hard to test with a different database. Prefer passing dependencies in (below).

## Factories

A function that builds and returns an object, often using closures for private state:

```js
function createRateLimiter({ limit, windowMs }) {
  const hits = new Map();
  return {
    allow(key) {
      const now = Date.now();
      const recent = (hits.get(key) ?? []).filter(t => now - t < windowMs);
      if (recent.length >= limit) return false;
      hits.set(key, [...recent, now]);
      return true;
    },
  };
}
```

Factories need no `new` and no `this`, and can return different implementations based on options. Use classes when you want `instanceof`, inheritance or `#private` fields ([classes](/learn/javascript/es6-classes)).

## Observer: events

JavaScript has observers built in: `EventTarget` in browsers and Node, and `EventEmitter` in Node.

```js
const bus = new EventTarget();
bus.addEventListener("order:paid", e => notify(e.detail));
bus.dispatchEvent(new CustomEvent("order:paid", { detail: order }));
```

A minimal hand-written emitter returns an unsubscribe function, which makes cleanup hard to forget:

```js
on(event, fn) {
  this.#handlers.get(event)?.add(fn) ?? this.#handlers.set(event, new Set([fn]));
  return () => this.#handlers.get(event).delete(fn);
}
```

Every subscription needs a matching unsubscribe at the end of its owner's life. `addEventListener(..., { signal })` with an `AbortController` removes many listeners in one call ([memory management](/learn/javascript/memory-management)).

## Strategy: pass a function

Choosing an algorithm at run time is passing a function, or picking one from an object:

```js
const shipping = {
  standard: order => 500,
  express: order => 1500,
  free: () => 0,
};
const cost = shipping[order.method](order);
```

## Middleware: a chain of functions

![Flowchart: a request passes through logger, auth and rateLimit middleware, each calling next() to hand on, before reaching the handler; any middleware can stop the chain by responding itself](/diagrams/javascript/design-patterns.svg)

Express, Koa, Redux and many HTTP clients use middleware: functions that wrap a request and decide whether to call the next one.

```js
function compose(middlewares) {
  return ctx => {
    const run = i => i < middlewares.length
      ? middlewares[i](ctx, () => run(i + 1))
      : Promise.resolve();
    return run(0);
  };
}

const app = compose([logRequests, authenticate, handleOrder]);
```

Each middleware can act before and after `next()`, or stop the chain by not calling it. That's the chain-of-responsibility pattern in its JavaScript form.

## Decorators and wrappers

A higher-order function adds behaviour without changing the original: `memoize(fn)`, `retry(fn)`, `withTiming(fn)` ([higher-order functions](/learn/javascript/higher-order-functions)). TypeScript and the stage 3 decorators proposal offer `@decorator` syntax for classes, which frameworks such as Angular use; plain wrapper functions work everywhere.

## Proxy

A `Proxy` intercepts operations on an object (get, set, delete, function calls), which enables validation, change tracking and lazy loading:

```js
const user = new Proxy({}, {
  set(target, key, value) {
    if (key === "age" && !Number.isInteger(value)) {
      throw new TypeError("age must be an integer");
    }
    target[key] = value;
    return true;
  },
});
```

Vue's reactivity and MobX are built on proxies. They're powerful but add indirection and some overhead; reach for them in libraries more than in application code.

## Dependency injection

Pass collaborators in rather than importing them inside:

```js
export function createOrderService({ db, payments, clock = Date }) {
  return {
    async place(order) {
      const id = await db.insert({ ...order, createdAt: clock.now() });
      await payments.charge(order.total);
      return id;
    },
  };
}
```

Wire the real implementations at startup, and pass fakes in tests. No container or framework is needed ([testing](/learn/javascript/testing-javascript)).

## When not to use a pattern

Patterns are vocabulary, not goals. A function is often enough where a "Command" class with an `execute` method would be; an object literal often beats a "Builder". If a pattern adds files and indirection without removing a real problem, leave it out.

## Questions interviewers ask

- **How do you implement a singleton in JavaScript?** Export from a module; modules are evaluated once and shared.
- **What's the risk of the observer pattern?** Forgotten subscriptions that leak memory and keep firing; always unsubscribe.
- **How does middleware work?** Each function receives the context and a `next` function, and can act before and after calling it.
- **How do you implement the strategy pattern in JavaScript?** Pass a function, or select one from an object of functions.
- **What is a `Proxy` used for?** Intercepting object operations for validation, reactivity or lazy loading.
- **Factory function or class?** Factories for closures and flexibility; classes for `instanceof`, inheritance and private fields.
- **How do you do dependency injection without a framework?** Accept dependencies as parameters and wire them at startup.
