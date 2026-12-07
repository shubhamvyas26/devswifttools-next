---
title: async and await
summary: >-
  Writing asynchronous code that reads like synchronous code: what async
  functions return, await and errors, the forEach trap, sequential versus
  parallel awaits, limiting concurrency, return await, cancellation with
  AbortController, and await using for cleanup.
status: published
updated: '2026-12-06'
level: intermediate
---

# async and await

A script sends a reminder email to each user, then reports that it's finished:

```js
users.forEach(async user => {
  await sendReminder(user);
});
console.log("all reminders sent");
process.exit(0);
```

It logs "all reminders sent" immediately, exits, and most emails are never sent. `forEach` calls the async callback for each user and ignores what it returns, which is a promise. It doesn't wait for any of them. `await` only pauses the async function it's in, here the callback, not the code around `forEach`.

```js
for (const user of users) {
  await sendReminder(user);           // one at a time
}
// or, all at once:
await Promise.all(users.map(user => sendReminder(user)));
```

`async`/`await` makes promise code read top to bottom, which is a big improvement. But it's still promises underneath, and the bugs come from forgetting that.

## The basics

An `async` function always returns a promise. Returning a value fulfils it; throwing rejects it:

```js
async function loadUser(id) {
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
```

`await p` pauses the function until `p` settles, then gives its value or throws its error. Meanwhile the thread is free to run other code. Errors are handled with ordinary `try`/`catch`:

```js
try {
  const user = await loadUser(id);
  render(user);
} catch (err) {
  showError(err);
}
```

`await` works at the top level of ES modules too ([modules](/learn/javascript/modules)).

## Sequential or parallel

![Timeline diagram: awaiting getUser and then getOrders one after the other takes 300 plus 300 milliseconds; starting both and awaiting Promise.all takes about 300 milliseconds in total](/diagrams/javascript/async-await-mastery.svg)

Each `await` waits before the next line starts. That's right when a step needs the previous result, and slow when it doesn't:

```js
// sequential: about 3 × the time of one call
const user = await getUser(id);
const settings = await getSettings(id);
const orders = await getOrders(id);

// parallel: about the time of the slowest call
const [user, settings, orders] = await Promise.all([
  getUser(id), getSettings(id), getOrders(id),
]);
```

Start independent work first, then await it together. The same applies in loops: `for` with `await` is sequential, and `Promise.all(items.map(fn))` is parallel.

## Limiting concurrency

`Promise.all` over 10,000 items starts 10,000 requests at once, which can exhaust sockets or trip a rate limit. Run a fixed number of workers instead:

```js
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

await mapLimit(users, 5, sendReminder); // at most five at a time
```

This is safe without locks because JavaScript code runs one piece at a time: `next++` can't be interleaved with another worker's. Libraries such as `p-limit` package the same idea.

## return await

Inside `try`, `return await p` and `return p` differ:

```js
async function load() {
  try {
    return await fetchData(); // a rejection is caught below
  } catch {
    return fallback;
  }
}
```

With `return fetchData()` (no `await`), the function returns the promise before it settles, so a rejection escapes the `try`. Outside a `try`, the two are equivalent.

## Cancellation

Promises can't be cancelled, but the work behind them can, using an `AbortSignal`:

```js
const controller = new AbortController();
const res = await fetch(url, { signal: controller.signal });
// elsewhere: controller.abort();
```

- `AbortSignal.timeout(5000)` aborts after five seconds.
- `AbortSignal.any([userSignal, AbortSignal.timeout(5000)])` aborts on whichever happens first.
- Pass the signal down through your own async functions, and check `signal.throwIfAborted()` between steps.
- An aborted operation rejects with an error named `AbortError` (or `TimeoutError`); treat it as expected, not as a failure to report.

## Cleanup with await using

Explicit resource management (stage 4, slated for ES2027, shipping in Node 26) runs cleanup automatically when a block exits, even when it throws:

```js
{
  await using conn = await pool.connect(); // conn has [Symbol.asyncDispose]()
  await conn.query("UPDATE …");
} // conn is released here
```

It replaces `try`/`finally` blocks for connections, file handles and locks whose libraries implement `Symbol.dispose` or `Symbol.asyncDispose`.

## Common mistakes

| Mistake | Fix |
|---|---|
| `forEach` with an async callback | `for...of` with `await`, or `Promise.all(map(...))` |
| Forgetting `await` | Lint with `no-floating-promises` (TypeScript-ESLint); a missing `await` leaves an unhandled promise |
| Awaiting independent calls one by one | Start them together and use `Promise.all` |
| `Promise.all` on huge lists | Limit concurrency |
| `async` functions as event handlers that throw | Catch inside: nobody awaits the handler's promise |
| `async` constructor | Not allowed; use a static `async create()` factory |

## Questions interviewers ask

- **What does an `async` function return?** Always a promise.
- **Why doesn't `forEach` wait for async callbacks?** It ignores the promises they return; `await` only pauses the callback itself.
- **How do you run independent async calls in parallel?** Start them all, then `await Promise.all([...])`.
- **How do you limit concurrency?** A fixed number of workers pulling from a shared index, or a library like `p-limit`.
- **When does `return await` matter?** Inside `try`, so a rejection is caught by its `catch`.
- **How do you cancel an async operation?** Pass an `AbortSignal` and call `abort()`, or use `AbortSignal.timeout`.
- **Is `await` blocking?** It pauses only the async function; the thread keeps running other work.
- **What does `await using` do?** Disposes the resource automatically when the block exits.
