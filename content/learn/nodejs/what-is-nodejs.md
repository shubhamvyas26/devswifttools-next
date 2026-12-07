---
title: What Node.js is
summary: >-
  Node.js as a runtime: V8 plus libuv plus a standard library, the
  single-threaded event loop and why blocking it stalls every request,
  what Node is good and bad at, LTS releases, what's built in now
  (fetch, test runner, TypeScript stripping, SQLite), and Deno and Bun.
status: published
updated: '2026-12-06'
level: beginner
---

# What Node.js is

A login service hashes passwords with `crypto.pbkdf2Sync` and a high iteration count, as security guides recommend. Under load, every endpoint slows down, including `/health`, which does nothing at all. Measured on one machine, a single login took 260 ms of CPU, and a health check that arrived during it waited 266 ms for its trivial response.

Switching to the asynchronous version fixed it, with the same work and the same cost:

```js
await promisify(crypto.pbkdf2)(password, salt, iterations, 32, "sha256");
// health check during a login: 0 ms
```

Node runs your JavaScript on **one thread**. While `pbkdf2Sync` computes, that thread can't do anything else, so every other request waits. The async version runs the hashing on a background thread from libuv's pool, and the main thread keeps serving. That single fact, one JavaScript thread with work handed off to the system, explains most of what's distinctive about Node.

## What Node is made of

| Part | Role |
|---|---|
| **V8** | Google's JavaScript engine: compiles and runs your code |
| **libuv** | A C library providing the event loop, non-blocking network I/O, a thread pool for file system, DNS and crypto work, timers and child processes |
| **Node's standard library** | JavaScript modules (`node:fs`, `node:http`, `node:crypto`, `node:stream`…) with C++ bindings underneath |
| **npm** | The package manager and registry, bundled with Node |

The [architecture lesson](/learn/nodejs/nodejs-architecture-deep-dive) looks at how these fit together.

## One thread, non-blocking I/O

![Sequence diagram: the JavaScript thread starts a database query and a file read and keeps handling other requests; the operating system and libuv's thread pool do the waiting; when each finishes, its callback is queued and the event loop runs it on the JavaScript thread](/diagrams/nodejs/what-is-nodejs.svg)

A traditional server gives each connection a thread that blocks while it waits for the database. Node instead starts the I/O, registers a callback (or promise), and moves on. When the operating system reports the result, the [event loop](/learn/nodejs/event-loop-internals) runs the callback.

| Work | Where it runs | Blocks other requests? |
|---|---|---|
| Network I/O (HTTP, database sockets) | OS-level non-blocking sockets | No |
| `fs`, DNS lookup, async `crypto`, `zlib` | libuv's thread pool | No |
| Your JavaScript, `JSON.parse`, `*Sync` functions, regexes | The main thread | **Yes** |

So Node handles tens of thousands of mostly idle connections with little memory, but any CPU-heavy JavaScript stops everything. The rules that follow:

- Never call `*Sync` functions in a request path (they're fine in startup scripts and CLIs).
- Watch for hidden CPU: huge `JSON.parse`, catastrophic regexes, big sorts.
- Move real CPU work to [worker threads](/learn/nodejs/child-processes-workers) or another service.

## What Node is good and bad at

**Good fits:** HTTP APIs and backends-for-frontends, real-time apps (WebSockets, chat, notifications), proxies and gateways, streaming, command-line tools, build tooling (most front-end tooling runs on Node), and sharing code and types with a JavaScript front end.

**Poor fits:** CPU-bound computation such as video encoding, heavy numeric work or machine learning training, unless delegated to workers, native addons or other services.

## Versions

Node ships a new major version every six months. **Even-numbered** releases become **LTS** (long-term support) in October and are maintained for 30 months; odd-numbered ones are short-lived. Use the active LTS in production; at the time of writing that's **Node 26**. Pin it with an `.nvmrc` or the `engines` field in `package.json`, and use a version manager (`nvm`, `fnm`, `volta`) locally.

## What's built in now

Node used to need a package for almost everything. Recent releases added a lot to the standard library:

| Feature | Since |
|---|---|
| `fetch`, `Request`, `Response`, web streams | 18 (stable 21) |
| Built-in test runner `node:test`, with mocks and coverage | 18, maturing since |
| `--watch` mode, `--env-file` for `.env` files | 18–20 |
| `WebSocket` client, `node --run` for package scripts, `fs.glob` | 22 |
| `node:sqlite` embedded database | 22.5 |
| `require()` of ES modules | 22.12 |
| Running `.ts` files directly by stripping types | 23.6 |
| Permission model, `--permission` | stable in 23.5 |
| `URLPattern` as a global | 24 |

Before adding a dependency, check whether Node already does it.

## Deno and Bun

Two newer runtimes compete with Node:

- **Deno** (V8, Rust) has secure-by-default permissions, built-in TypeScript, formatting, linting and testing, and runs most npm packages.
- **Bun** (JavaScriptCore, Zig) focuses on speed: a fast runtime, package manager, bundler and test runner in one binary, aiming for Node compatibility.

Both pushed Node to add many of the features above. Node remains the default for production servers because of its maturity and ecosystem; what you learn here transfers to all three.

## Questions interviewers ask

- **What is Node.js?** A JavaScript runtime built on V8 and libuv, with a standard library for servers and tools.
- **Is Node single-threaded?** Your JavaScript runs on one thread; libuv uses OS async I/O and a thread pool for some work.
- **Why does a `*Sync` call in a handler slow down every request?** It blocks the only JavaScript thread until it finishes.
- **What kinds of work use libuv's thread pool?** File system operations, DNS lookups, async crypto and zlib.
- **What is Node good at, and bad at?** I/O-heavy concurrent workloads; bad at CPU-bound computation on the main thread.
- **What is LTS?** Long-term support: even-numbered releases maintained for 30 months, the ones to run in production.
- **How do Deno and Bun differ from Node?** Deno emphasises security and built-in tooling; Bun emphasises speed and an all-in-one toolchain.
