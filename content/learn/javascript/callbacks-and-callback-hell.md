---
title: Callbacks
summary: >-
  The original way JavaScript handled asynchronous work: callbacks and
  Node's error-first convention, the bugs they invite (calling twice,
  never calling, mixing sync and async), callback hell, and converting
  callback APIs to promises with promisify.
status: published
updated: '2026-12-06'
level: intermediate
---

# Callbacks

An Express handler loads a user with a callback-based database driver:

```js
app.get("/users/:id", (req, res) => {
  db.findUser(req.params.id, (err, user) => {
    if (err) {
      res.status(500).send("error");
    }
    res.json(user);
  });
});
```

When the database fails, the server logs `Error [ERR_HTTP_HEADERS_SENT]: Cannot set headers after they are sent to the client`. The error branch sends a response and then, with no `return`, falls through and tries to send a second one. With callbacks, nothing stops a function from continuing after it has "finished"; every exit path is your responsibility.

Callbacks were how JavaScript did asynchronous work for its first twenty years, and you'll still meet them in event listeners, older libraries and Node's core APIs. Promises and `async`/`await` replaced them for most code. This lesson covers how they work, why they were replaced, and how to bridge old callback APIs into promise code.

## A callback is a function called later

```js
setTimeout(() => console.log("later"), 1000);
button.addEventListener("click", onClick);
fs.readFile("config.json", "utf8", (err, text) => { … });
```

The function you pass is called by someone else, at some later time. That's fine for events that happen repeatedly, like clicks. For one-off results, such as "read this file", it has problems.

## Node's error-first convention

![Flowchart: fs.readFile calls its callback with an error as the first argument; if err is set, the callback handles or passes it on and returns; otherwise it uses the data in the second argument](/diagrams/javascript/callbacks-and-callback-hell.svg)

Node's callback APIs pass an error (or `null`) as the first argument and results after:

```js
fs.readFile(path, "utf8", (err, text) => {
  if (err) return handle(err); // return, so nothing below runs
  use(text);
});
```

`return` after handling the error, every time. That's the opening bug.

## What goes wrong with callbacks

| Problem | What happens |
|---|---|
| Called twice | Double responses, double charges, corrupted state |
| Never called | The operation hangs silently; nothing times out by itself |
| Errors thrown inside | Thrown on a later turn, so no surrounding `try`/`catch` sees them |
| Sync sometimes, async other times | Code after the call runs in a different order depending on the path |
| Nesting | Each dependent step indents further: callback hell |

The fourth one is subtle. Here a function calls back synchronously when it has a cached value:

```js
function getUser(id, cb) {
  if (cache.has(id)) return cb(null, cache.get(id)); // synchronous
  db.load(id, cb);                                   // asynchronous
}

getUser(id, () => console.log("callback"));
console.log("after");
// cached: "callback", "after". Not cached: "after", "callback".
```

Code that depends on the order now behaves differently depending on the cache. The rule is that an asynchronous API must *always* be asynchronous: defer the cached path with `queueMicrotask` or `process.nextTick`. Promises enforce this automatically.

## Callback hell

When each step needs the previous result, callbacks nest:

```js
getUser(id, (err, user) => {
  if (err) return done(err);
  getOrders(user, (err, orders) => {
    if (err) return done(err);
    getInvoice(orders[0], (err, invoice) => {
      if (err) return done(err);
      done(null, invoice);
    });
  });
});
```

Error handling repeats at every level, running steps in parallel or with a limit needs hand-written counters, and the code drifts right. The same logic with promises:

```js
const user = await getUser(id);
const orders = await getOrders(user);
return getInvoice(orders[0]);
```

## Converting to promises

Node's `util.promisify` wraps any error-first callback function:

```js
import { promisify } from "node:util";
const sleep = promisify(setTimeout);
const findUser = promisify(db.findUser.bind(db));
const user = await findUser(id);
```

Most Node core modules have promise versions already: `node:fs/promises`, `node:timers/promises`, `node:dns/promises`, `node:stream/promises`. Prefer those.

For anything else, wrap it by hand:

```js
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`failed to load ${src}`));
    img.src = src;
  });
}
```

A promise can only settle once, so the "called twice" bug disappears: extra `resolve` or `reject` calls are ignored.

## When callbacks are still right

- **Events that fire many times**: `addEventListener`, `stream.on("data")`, `EventEmitter`. A promise represents one result, not a series. Async iterators are the alternative for streams.
- **Hooks you hand to a library**: `array.map(fn)`, comparators, middleware, React's `onClick`. These are synchronous callbacks, which have none of the async problems.

## Questions interviewers ask

- **What is the error-first callback convention?** Node callbacks receive an error or `null` first, then the results.
- **Why `return` after calling a callback with an error?** Otherwise execution continues and may call the callback again.
- **What is callback hell?** Deeply nested callbacks for sequential async steps, with repeated error handling.
- **Why must an async API never call back synchronously?** Callers would see a different execution order depending on the path, which causes order-dependent bugs.
- **How do you convert a callback API to promises?** `util.promisify` for error-first functions, or wrap it in `new Promise`.
- **What callback problems do promises fix?** Settling twice, inconsistent sync/async timing, and scattered error handling.
- **When are callbacks still the right tool?** Repeated events, and synchronous hooks like array callbacks.
