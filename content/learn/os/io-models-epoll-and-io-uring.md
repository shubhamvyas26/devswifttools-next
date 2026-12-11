---
title: 'I/O models: blocking, epoll and io_uring'
summary: >-
  How a server waits for thousands of connections at once: thread per
  connection, non-blocking I/O with epoll and event loops, and the newer
  io_uring interface, with the trade-offs of each.
status: published
updated: '2026-12-11'
level: advanced
---

# I/O models: blocking, epoll and io_uring

A Node.js API handles 5,000 requests per second comfortably. Then someone adds an endpoint that hashes a password with a synchronous bcrypt call, about 80 ms of CPU each time. Under load, every endpoint on the server, including the health check, starts timing out, and Kubernetes restarts the pod.

Node serves every connection from **one** thread running an event loop. That works because each callback runs briefly and hands I/O to the kernel. One 80 ms synchronous call stops the loop for 80 ms, and every other request waits behind it. To use event loops, or to choose between them and threads, you need to know how a server waits for many things at once.

## Three ways to wait

![Flowchart: thread per connection is simple, but memory and context switches add up, and too many threads lead to the epoll event loop, where one thread asks which sockets are ready; nginx, Node.js, Redis and the Go runtime are all built on epoll or kqueue; fewer system calls lead to io_uring, which submits many operations and collects completions, now being adopted by databases, proxies and storage engines](/diagrams/os-io/models.svg)

**Blocking I/O, one thread per connection.** Each connection gets a thread that calls `read()` and sleeps until data arrives. The code is straightforward, top to bottom. It's how classic Apache, Tomcat and most JDBC code work. The cost is a stack and a scheduler entry per connection, and tens of thousands of threads mean lots of memory and context switches. Java 21's **virtual threads** keep this style while running on a small number of OS threads.

**Non-blocking I/O with readiness events.** Sockets are set to non-blocking, and one thread asks the kernel: "of these 10,000 sockets, which ones can I read or write right now?" On Linux that question is **epoll** (`kqueue` on macOS and BSD, IOCP on Windows works differently). The answer is a short list, and the thread handles just those. nginx, Node.js (via libuv), Redis, Netty and Python's asyncio work this way. Go does too, but hides it: goroutines look blocking, while the runtime parks them and uses epoll underneath.

**Completion-based I/O with io_uring.** Added in Linux 5.1 (2019) and much extended since, **io_uring** uses two ring buffers shared between your program and the kernel. You queue operations (read this file, accept on that socket, send this buffer), and later collect the completions, often with no system call at all per operation. It handles disk I/O properly, which epoll never did, since regular files are always "ready".

## One turn of the event loop

![Sequence diagram: the event loop calls epoll_wait and sleeps until something is ready; the kernel reports that sockets 7 and 42 are readable; the loop runs the callback for 7, then 42; each handler returns quickly and never blocks; then the loop calls epoll_wait again](/diagrams/os-io/loop.svg)

The rule for every event loop is the same: **never block the loop**. A callback must return quickly. Anything slow goes elsewhere:

- CPU-heavy work goes to a worker pool: `worker_threads` in Node, `run_in_executor` in asyncio, `spawn_blocking` in Tokio.
- Use the async version of every library: async bcrypt, async database drivers, `fs.promises` instead of `readFileSync`.
- Watch event-loop lag. Node exposes `perf_hooks.monitorEventLoopDelay()`, and a rising delay is the first sign of the bug at the top.

## Choosing a model

- For most application code, use what your platform makes natural: goroutines in Go, virtual threads or a reactive stack in Java, async/await in Node, Python and Rust. All of them end up on epoll.
- Thread per connection with OS threads is fine for hundreds of connections, not for 100,000 mostly idle ones like WebSockets.
- io_uring matters mainly if you build storage engines, proxies or very high-throughput servers. TigerBeetle, ScyllaDB and recent Postgres releases (asynchronous I/O arrived in Postgres 18) use it, and runtimes like Tokio and Netty offer io_uring backends.

io_uring has had a long list of kernel security bugs. Google disabled it on Android, ChromeOS and its production servers, and Docker's default seccomp profile blocks it. Check that it's actually allowed where you deploy before you rely on it.

## Mistakes that bite

### Blocking calls hidden in libraries

A synchronous DNS lookup, a logging library that writes synchronously, or a CPU-heavy JSON parse of a 50 MB body can each freeze an event loop. Profile the loop, not just the endpoints.

### Unbounded concurrency

Non-blocking servers accept connections cheaply, so overload shows up later, as memory growth and timeouts. Limit concurrent requests and in-flight work, and shed load early.

### Edge-triggered epoll without draining

In edge-triggered mode, epoll reports a socket once per change. If you don't read until `EAGAIN`, the remaining data sits there and you never hear about it again. Libraries handle this. Hand-written loops often don't.

## Questions interviewers ask

- **Blocking versus non-blocking I/O?** Blocking calls sleep the thread until data is ready. Non-blocking calls return at once, and you wait for readiness events instead.
- **What is epoll?** Linux's interface for asking which of many file descriptors are ready, in time proportional to the number that are ready.
- **How does Node.js handle many connections with one thread?** An event loop on epoll (via libuv), with a small thread pool for file and CPU-heavy work.
- **Why must you not block an event loop?** Every connection shares the one thread, so one slow callback delays all of them.
- **How does io_uring differ from epoll?** It's completion-based through shared ring buffers, batches operations with few system calls, and handles disk I/O too.
- **Threads or event loop for 100,000 WebSocket connections?** An event loop, or lightweight tasks on top of one, because most connections are idle.
