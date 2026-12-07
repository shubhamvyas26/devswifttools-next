---
title: Promises
summary: >-
  How promises work: states, chaining and why every then must return,
  error propagation and catch, finally, the combinators all, allSettled,
  any and race, Promise.withResolvers and Promise.try, thenables, and
  unhandled rejections.
status: published
updated: '2026-12-06'
level: intermediate
---

# Promises

A function loads a user and then their permissions:

```js
function loadAccess(id) {
  return getUser(id)
    .then(user => {
      getPermissions(user);
    })
    .then(perms => render(perms)); // perms is undefined
}
```

`render` receives `undefined`, and it also runs *before* the permissions have loaded. The arrow function in the first `then` has braces, so it needs an explicit `return`. Without one it returns `undefined`, and the chain moves on immediately with that value, while `getPermissions` runs unwatched. If it fails, the rejection is unhandled.

```js
.then(user => getPermissions(user)) // returns the promise: the chain waits for it
```

A promise is an object representing a result that isn't ready yet. Chaining, error handling and the combinators all follow from a few rules, and the most important one is that each step must return what the next step needs.

## States

![State diagram: a promise starts pending and settles exactly once, either fulfilled with a value or rejected with a reason; once settled it never changes](/diagrams/javascript/promises-in-depth.svg)

A promise is **pending**, then **settles** once, permanently: either **fulfilled** with a value or **rejected** with a reason (an error). Calling `resolve` or `reject` again is ignored.

```js
const p = new Promise((resolve, reject) => {
  setTimeout(() => resolve("done"), 100);
});
```

The function passed to `new Promise` (the executor) runs immediately and synchronously. If it throws, the promise rejects. Most of the time you don't construct promises; you get them from `fetch`, `fs/promises` or `async` functions. `new Promise` is for wrapping callback APIs ([callbacks](/learn/javascript/callbacks-and-callback-hell)).

## Chaining

`then` returns a **new** promise, settled by what its callback does:

| Callback | The new promise |
|---|---|
| Returns a value | Fulfils with that value |
| Returns a promise (or thenable) | Waits for it and adopts its result |
| Throws | Rejects with the error |
| Returns nothing | Fulfils with `undefined` |

So a chain runs steps in order, each receiving the previous result:

```js
fetch("/api/user")
  .then(res => res.json())
  .then(user => fetch(`/api/orders?user=${user.id}`))
  .then(res => res.json())
  .then(orders => render(orders))
  .catch(err => showError(err));
```

Callbacks always run asynchronously, as microtasks ([event loop](/learn/javascript/event-loop-and-call-stack)), even when the promise is already settled.

## Errors

A rejection skips every following `then` until it reaches a `catch` (or the second argument of a `then`). One `catch` at the end handles failures from any step. A `catch` that returns normally *recovers*: the chain continues fulfilled with its return value. Re-throw if the caller should still see the failure.

`finally(fn)` runs on both outcomes for cleanup, and passes the original result or error through unchanged.

### Unhandled rejections

A rejected promise nobody handles is reported as an **unhandled rejection**: logged in browsers, and by default **fatal** in Node, which exits the process. Every promise must be returned to a caller, awaited, or given a `catch`. Starting a promise and dropping it on the floor ("fire and forget") is the usual cause.

## Running promises together

| Combinator | Fulfils when | Rejects when | Use for |
|---|---|---|---|
| `Promise.all(ps)` | All fulfil: an array of values in input order | The first rejection | Independent work that must all succeed |
| `Promise.allSettled(ps)` | All settle: an array of `{ status, value / reason }` | Never | Best-effort batches; report each outcome |
| `Promise.any(ps)` | The first fulfilment | All reject: an `AggregateError` | Fastest of several mirrors |
| `Promise.race(ps)` | The first to settle | The first to settle, if it's a rejection | Timeouts |

Two things to know about `all`. The other promises keep running after one rejects; `all` just stops waiting for them. And starting thousands of requests at once can overwhelm a server; limit concurrency with a small pool (see [async/await](/learn/javascript/async-await-mastery)).

For timeouts, prefer an `AbortSignal` that actually cancels the work, such as `fetch(url, { signal: AbortSignal.timeout(5000) })`, over `race`, which only stops waiting.

## Newer helpers

`Promise.withResolvers()` (ES2024) returns a promise together with its `resolve` and `reject`, for when you settle it from elsewhere:

```js
const { promise, resolve, reject } = Promise.withResolvers();
socket.once("ready", resolve);
socket.once("error", reject);
await promise;
```

`Promise.try(fn)` (ES2025) calls `fn` and always returns a promise, turning a synchronous throw into a rejection, so one `catch` handles both:

```js
Promise.try(() => parse(input)).then(save).catch(report);
```

## Thenables

Promise machinery accepts any object with a `then` method, a **thenable**, and adopts its result. That's how promise libraries interoperate. It also means returning an object that happens to have a `then` property from a `then` callback, or resolving a promise with one, will call that method.

## Questions interviewers ask

- **What are a promise's states?** Pending, then settled once as fulfilled or rejected.
- **What does `then` return?** A new promise, settled by the callback's return value, returned promise, or thrown error.
- **Why does a chain receive `undefined`?** A callback with braces didn't `return` its value or promise.
- **Does the executor in `new Promise` run synchronously?** Yes; only the `then` callbacks are asynchronous.
- **Compare `all`, `allSettled`, `any` and `race`.** `all` needs all to succeed; `allSettled` reports all outcomes; `any` takes the first success; `race` takes the first to settle.
- **Does `Promise.all` cancel the other promises when one fails?** No, they keep running; it just stops waiting.
- **What is `Promise.withResolvers` for?** Getting `resolve` and `reject` outside the executor.
- **What does Node do on an unhandled rejection?** By default it crashes the process.
