---
title: Error handling
summary: >-
  throw, try, catch and finally; why try/catch misses errors from
  promises you didn't await; Error types, custom errors and cause chains;
  Error.isError; AggregateError; unhandled rejections; and where errors
  should be caught and logged.
status: published
updated: '2026-12-06'
level: beginner
---

# Error handling

A function saves a user's settings, wrapped in a careful `try`/`catch`:

```js
try {
  saveSettings(settings); // an async function
  showToast("Saved");
} catch (err) {
  showToast("Couldn't save");
}
```

The save fails. The user sees "Saved". A few seconds later the console shows `Unhandled promise rejection`. `saveSettings` is `async`, so it returns a promise immediately and the error happens later, inside the promise, long after the `try` block has finished. `try`/`catch` only sees errors thrown while it's running. The fix is one word, `await saveSettings(settings)`, which makes the rejection throw inside the `try`.

JavaScript's error handling is simple in synchronous code and full of gaps in asynchronous code. This lesson covers both.

## throw, try, catch, finally

```js
function parseAge(input) {
  const n = Number(input);
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError(`invalid age: ${input}`);
  }
  return n;
}

try {
  age = parseAge(form.age);
} catch (err) {
  showError(err.message);
} finally {
  spinner.hide(); // runs whether or not anything threw
}
```

- `finally` runs even if the `try` block returns. A `return` inside `finally` overrides everything else, including thrown errors, so don't return from `finally`.
- `catch` can omit its binding when you don't need the error: `catch { … }`.
- You can `throw` any value, including a string, but always throw `Error` objects: they carry a stack trace and work with every tool.

## Built-in error types

| Type | Thrown when |
|---|---|
| `TypeError` | A value is the wrong type: calling a non-function, reading a property of `null` |
| `ReferenceError` | A name doesn't exist, or is used in its temporal dead zone |
| `RangeError` | A number is out of range: `new Array(-1)`, a recursion limit |
| `SyntaxError` | Bad syntax, including from `JSON.parse` |
| `AggregateError` | Several errors at once, as from `Promise.any` |

`Cannot read properties of null (reading 'x')` is the most common JavaScript error in production. Optional chaining (`a?.b`) is the fix when `null` is legitimately possible; otherwise, fix where the `null` came from.

## Custom errors and causes

```js
class NotFoundError extends Error {
  name = "NotFoundError";
  constructor(resource, id, options) {
    super(`${resource} ${id} not found`, options);
    this.resource = resource;
    this.id = id;
  }
}
```

Give custom errors a `name` and the fields a caller needs. Callers check with `instanceof`:

```js
if (err instanceof NotFoundError) return res.status(404).end();
```

When you catch an error and throw a more meaningful one, keep the original as its **cause** (ES2022):

```js
try {
  await db.query(sql);
} catch (err) {
  throw new Error("load order 42", { cause: err });
}
```

Logging tools and Node print the cause chain, so you get the high-level story and the low-level detail.

`Error.isError(value)` (ES2026) checks for a real error object. Unlike `instanceof Error`, it works for errors created in another realm, such as an iframe or a `vm` context, and it can't be fooled by an object that merely has `Error.prototype` in its chain.

## Errors in asynchronous code

| Situation | How errors surface |
|---|---|
| `await promise` inside `try` | The rejection throws at the `await`, so `catch` sees it |
| A promise you don't await | Nothing catches it: an unhandled rejection |
| `.then(…).catch(fn)` | `fn` receives any rejection earlier in the chain |
| A callback (`setTimeout`, an event handler) | Throws on a later turn of the event loop, outside any `try` that set it up |
| `Promise.all` | Rejects with the first failure; others are ignored |
| `Promise.allSettled` | Never rejects; reports each outcome |
| `Promise.any` | Rejects with an `AggregateError` if all fail |

The rules: await every promise you start (or return it to someone who will), and attach handlers to promises you deliberately don't await. Node by default **crashes the process** on an unhandled rejection; browsers log it. The [promises lesson](/learn/javascript/promises-in-depth) goes deeper.

## Where to handle errors

![Flowchart: a database error thrown deep in saveOrder is not caught by placeOrder, which cannot fix it, and travels up to the request handler, the boundary that knows how to respond with a 500 and log it](/diagrams/javascript/error-handling.svg)

- **Throw** where something can't continue.
- **Add context** while the error travels up, with `cause`.
- **Handle** where you can actually do something: retry, show a message, fall back, return an HTTP status.
- **Log once**, at the top: in an HTTP error middleware, a job runner, or global handlers.

Global last-resort handlers catch what slipped through: `window.addEventListener("error"/"unhandledrejection", …)` in browsers, `process.on("uncaughtException"/"unhandledRejection", …)` in Node. In Node, log and exit after an uncaught exception, since the process may be in a broken state; a supervisor restarts it.

Don't swallow errors with an empty `catch {}`. An error that's silently ignored becomes a bug that's very hard to find.

## Questions interviewers ask

- **Why doesn't `try`/`catch` catch an error from an async function?** Without `await`, the function returns a promise immediately and rejects later, after the `try` block has finished.
- **What does `finally` do if the `try` returns?** It still runs; a `return` in `finally` would override the result.
- **Why throw `Error` objects rather than strings?** They carry a stack trace and a type that tools and `instanceof` understand.
- **What is an error `cause`?** The original error attached when wrapping it in a more meaningful one (ES2022).
- **What does `Error.isError` add over `instanceof Error`?** It works across realms and detects only genuine error objects (ES2026).
- **What happens to an unhandled promise rejection in Node?** By default the process crashes.
- **What's the difference between `Promise.all` and `Promise.allSettled` for errors?** `all` rejects on the first failure; `allSettled` reports every outcome.
