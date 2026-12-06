---
title: Node.js architecture
summary: >-
  Inside the runtime: how V8, libuv and Node's C++ bindings fit together,
  what a call like fs.readFile actually does, libuv's thread pool and its
  default size of four, what uses it and what doesn't, and how native
  addons, worker threads and child processes fit in.
status: published
updated: '2026-12-06'
level: intermediate
---

# Node.js architecture

A service resizes uploaded images and hashes passwords. Under a modest load test, it behaves strangely: CPU is only half used, yet requests queue up in batches. Eight simultaneous password hashes, timed on an 8-core machine:

```text
finished at: 102 101 104 98 | 195 201 201 198 ms
```

Four finish at around 100 ms; the other four wait and finish at 200 ms. Async `crypto.pbkdf2` doesn't run on the main thread; it runs on **libuv's thread pool**, which has **four threads by default**. The fifth job waits for a free thread. With `UV_THREADPOOL_SIZE=8`, all eight finish at about the same time.

That pool is invisible until it's the bottleneck. This lesson opens up the runtime: which part does what, and where your work actually runs.

## The layers

```text
Your JavaScript
  │
Node's JavaScript library    node:fs, node:http, node:stream …
  │
Node's C++ bindings          connect JS functions to C/C++ code
  │
V8 (runs JavaScript) · libuv (event loop, I/O, thread pool) · OpenSSL, zlib, llhttp, c-ares …
  │
Operating system             epoll (Linux), kqueue (macOS), IOCP (Windows)
```

| Component | Job |
|---|---|
| **V8** | Parses, compiles and runs JavaScript; manages the JavaScript heap and garbage collection |
| **libuv** | The event loop; non-blocking sockets via epoll/kqueue/IOCP; a thread pool for work the OS can't do asynchronously; timers, signals, child processes |
| **Bindings** | C++ glue exposing libuv and libraries to JavaScript |
| **Bundled libraries** | OpenSSL (TLS, crypto), zlib (compression), llhttp (HTTP parsing), c-ares (async DNS), ICU (`Intl`) |

`process.versions` lists the version of each.

## Following fs.readFile

```js
const text = await readFile("config.json", "utf8");
```

1. `readFile` in Node's JavaScript library validates arguments and calls a C++ binding.
2. The binding asks libuv to open and read the file. Most operating systems have no truly asynchronous file API that works everywhere, so libuv runs the blocking `open`/`read` calls on a **thread-pool** thread.
3. The main thread returns immediately and keeps running other JavaScript.
4. When the read finishes, the pool thread notifies the event loop.
5. On its next turn, the loop runs the completion callback, which resolves your promise; your `await` continues.

Network I/O is different: sockets can be truly non-blocking, so libuv registers them with epoll or kqueue and is told when they're ready. **No thread is used per connection**, which is why one Node process can hold tens of thousands of connections.

## What uses the thread pool

| Uses the pool (4 threads by default) | Doesn't |
|---|---|
| `fs` operations (except watchers) | TCP/UDP sockets, HTTP, `fetch` |
| `dns.lookup` (and so hostname resolution in `http`, `net`) | `dns.resolve*` (uses c-ares on sockets) |
| Async `crypto`: `pbkdf2`, `scrypt`, `randomBytes`, `generateKeyPair` | Timers |
| `zlib` async compression | Your JavaScript |

Because `dns.lookup` uses the pool, slow DNS combined with heavy file or crypto work can make outgoing HTTP requests mysteriously slow: they're waiting for a pool thread just to resolve a hostname.

Set the pool size with the `UV_THREADPOOL_SIZE` environment variable before the process starts (maximum 1024). Raising it to the number of cores helps crypto- or fs-heavy services; beyond that, extra threads just compete for CPU.

## Where else code can run

| Mechanism | Runs | Use for |
|---|---|---|
| Main thread | Your JavaScript, one piece at a time | Everything by default |
| libuv thread pool | Built-in blocking operations | Automatic; tune the size |
| **Worker threads** (`node:worker_threads`) | Your JavaScript on extra threads, each with its own V8 instance and event loop | CPU-heavy JavaScript |
| **Child processes** (`node:child_process`) | Separate OS processes | Running other programs; isolation |
| **Cluster** (`node:cluster`) | Several Node processes sharing a port | Using all cores for an HTTP server |
| **Native addons** (Node-API) | C, C++ or Rust code in the process | Performance-critical libraries, system access |

See [child processes and workers](/learn/nodejs/child-processes-workers) and [clustering](/learn/nodejs/clustering-load-balancing).

## Memory

V8 manages the JavaScript heap, with a generational garbage collector ([JavaScript memory management](/learn/javascript/memory-management)). `Buffer`s and other native allocations live outside the V8 heap, so a process's resident memory (`process.memoryUsage().rss`) can be much larger than `heapUsed`. Node sizes the heap limit from available memory, including container limits; set `--max-old-space-size` explicitly when you need a specific limit.

## Questions interviewers ask

- **What are V8 and libuv responsible for?** V8 runs JavaScript; libuv provides the event loop, async I/O and the thread pool.
- **How big is libuv's thread pool, and how do you change it?** Four threads by default; set `UV_THREADPOOL_SIZE`.
- **Which operations use the thread pool?** File system, `dns.lookup`, async crypto and zlib.
- **Does each HTTP connection use a thread?** No; sockets are non-blocking and multiplexed with epoll/kqueue.
- **Why might outgoing requests slow down when the server is doing heavy file work?** `dns.lookup` shares the busy thread pool.
- **How do you run CPU-heavy JavaScript without blocking?** Worker threads.
- **Why can RSS be far larger than heap used?** Buffers and native allocations live outside V8's heap.
