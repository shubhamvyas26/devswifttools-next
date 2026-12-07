---
title: Async patterns in Node
summary: >-
  The Node-specific side of asynchronous code: error-first callbacks and
  promisify, the promise APIs in core, unhandled rejections crashing the
  process, events.once and async iteration, AbortSignal across core APIs,
  and AsyncLocalStorage for request context such as trace IDs.
status: published
updated: '2026-12-06'
level: intermediate
---

# Async patterns in Node

A service logs a request ID on every line so one request can be traced through the logs. The ID is stored in a module-level variable, set at the start of each request:

```js
let currentRequestId;
app.use((req, res, next) => { currentRequestId = req.id; next(); });
function log(msg) { console.log(`[${currentRequestId}] ${msg}`); }
```

In testing, with one request at a time, it's perfect. In production the logs are nonsense: lines from request A carry request B's ID. While A awaits the database, B arrives and overwrites the variable; when A resumes, it logs B's ID. One thread doesn't mean one request at a time; it means many requests interleaved at every `await`.

Node's answer is **`AsyncLocalStorage`**, which keeps a value per asynchronous call chain:

```js
import { AsyncLocalStorage } from "node:async_hooks";
const context = new AsyncLocalStorage();

app.use((req, res, next) => context.run({ id: req.id }, next));
function log(msg) { console.log(`[${context.getStore()?.id}] ${msg}`); }
```

Two overlapping requests, each awaiting a timer, logged `[2] done` and `[1] done`: each kept its own ID across the `await`.

The JavaScript side of async code, promises, `async`/`await` and the event loop, is covered in the [JavaScript course](/learn/javascript/async-await-mastery). This lesson is about what Node adds.

## Error-first callbacks

Node's original API style passes a callback as the last argument, called with an error first:

```js
fs.readFile("/nope", (err, data) => {
  if (err) return handle(err); // err.code === "ENOENT", data undefined
  use(data);
});
```

You'll meet it in older code and libraries. To use one with `await`, wrap it with `util.promisify`, but first check for a built-in promise version:

| Callback module | Promise version |
|---|---|
| `node:fs` | `node:fs/promises` |
| `node:timers` | `node:timers/promises` |
| `node:dns` | `node:dns/promises` |
| `node:stream` `pipeline`, `finished` | `node:stream/promises` |
| `node:readline` | `node:readline/promises` |

Never mix styles in one function: an API that sometimes calls back synchronously and sometimes asynchronously ("releasing Zalgo") produces ordering bugs. Always be async.

## Unhandled rejections crash the process

Since Node 15, a promise rejection with no handler **terminates the process** with exit code 1, printing the error. This is deliberate: an ignored failure leaves the program in an unknown state.

- Await every promise, or attach `.catch`.
- For fire-and-forget work, catch and log inside it: `void sendEmail(user).catch(logError)`.
- `process.on("unhandledRejection")` and `process.on("uncaughtException")` are for logging and a clean shutdown, not for carrying on. After an uncaught exception, exit and let the process manager restart you ([error handling](/learn/nodejs/error-handling-debugging)).

## Events as promises and iterators

`events.once` turns a single event into a promise, and `events.on` turns a stream of events into an async iterator:

```js
import { once, on } from "node:events";

const [port] = await once(server, "listening");

for await (const [message] of on(socket, "message", { signal })) {
  handle(message);
}
```

`once` rejects if the emitter emits `error` first, so failures aren't lost. Readable streams, `readline` interfaces and `setInterval` from `timers/promises` are all async iterable too.

## AbortSignal everywhere

![Diagram: one AbortController's signal is passed to fetch, a timers/promises setTimeout and a stream pipeline; calling abort() once cancels all three, each rejecting with an AbortError](/diagrams/nodejs/asynchronous-programming.svg)

Most core async APIs accept `{ signal }`: `fs/promises` reads and writes, `timers/promises`, `events.once`/`on`, `child_process`, `stream.pipeline`, `fetch` and `http` requests. An aborted operation rejects with an error named `AbortError`.

```js
const signal = AbortSignal.timeout(2000);
const data = await readFile(path, { signal });
const res = await fetch(url, { signal });
```

Pass one signal down through a request's work, and a client disconnect or deadline cancels all of it.

## Running work concurrently

The patterns from JavaScript apply unchanged: `Promise.all` for independent work, a concurrency limit for large batches, `Promise.allSettled` when partial failure is fine ([async/await](/learn/javascript/async-await-mastery)). Node adds two server-specific concerns:

- **Pools are the real limit.** A database pool of 10 connections means the 11th concurrent query waits, whatever `Promise.all` says. Size the pool deliberately and keep concurrency below it.
- **Backpressure.** Producing data faster than a consumer can take it, writing to a slow socket or file, buffers everything in memory. Streams handle this for you ([streams](/learn/nodejs/streams-and-buffers)).

## AsyncLocalStorage in practice

Beyond request IDs, `AsyncLocalStorage` carries the current user, tenant, database transaction or trace span through code that doesn't take it as a parameter. OpenTelemetry's Node SDK uses it for tracing. Keep the stored object small, set it once at the edge (middleware, job runner), and read it deep inside. It survives `await`, timers and event callbacks created within `run()`.

## Questions interviewers ask

- **What is an error-first callback?** A callback whose first argument is an error (or `null`), followed by results.
- **What happens on an unhandled promise rejection in modern Node?** The process exits with code 1.
- **How do you convert a callback API to promises?** Use the built-in promise module if there is one, otherwise `util.promisify`.
- **Why can a module-level variable leak data between requests?** Requests interleave at every `await`, so another request can change it in between.
- **What is `AsyncLocalStorage` for?** Per-request context, such as IDs, users and trace spans, that follows the async call chain.
- **How do you wait for a single event with `await`?** `events.once(emitter, "name")`.
- **How do you cancel a file read or a timer in Node?** Pass an `AbortSignal` in the options.
