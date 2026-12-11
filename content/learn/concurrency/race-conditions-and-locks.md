---
title: Race conditions and locks
summary: >-
  Why two threads updating the same value lose updates, how a mutex fixes
  it, read-write locks, check-then-act bugs, and how Go's race detector and
  similar tools find races before production does.
status: published
updated: '2026-12-11'
level: intermediate
---

# Race conditions and locks

A view counter on a busy page shows 9,412 views. The access logs show 10,000 requests. No errors were logged, and the code is one line: `views++`. Run locally with a single user and it's always right.

`views++` isn't one step. It's three: read the value, add one, write it back. When two requests do it at the same moment, both read 9,411, both write 9,412, and one view vanishes. That's a **race condition**: the result depends on the timing of threads, and it only shows up under load.

## Lost updates

![Sequence diagram: thread A reads 41 from the counter, thread B reads 41, thread A writes 42 and thread B writes 42. Two increments, one recorded](/diagrams/con-race/lost.svg)

A **data race** is two threads accessing the same memory at the same time, with at least one of them writing, and nothing to order them. In Go, C, C++ and Rust's `unsafe` code it's undefined behaviour. In Java and C# it's defined but still gives wrong answers like the one above.

A broader **race condition** can happen even without a data race, through any check-then-act sequence:

```go
if _, ok := cache[key]; !ok {   // check
	cache[key] = load(key)      // act: another goroutine may have done it in between
}
```

The same pattern shows up outside memory: checking a file exists before opening it, or checking a balance before a withdrawal in two separate database queries.

## Mutexes

![Flowchart: thread A calls Lock and enters the critical section, where it reads 41, adds 1 and writes 42; thread B's Lock blocks meanwhile; on Unlock, B enters, reads 42 and writes 43](/diagrams/con-race/mutex.svg)

A **mutex** (mutual exclusion lock) lets only one thread at a time run the code between `Lock` and `Unlock`, the **critical section**. That makes the read-modify-write behave as one step:

```go
type Counter struct {
	mu sync.Mutex
	n  int
}

func (c *Counter) Inc() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.n++
}
```

Rules that keep mutexes manageable:

- **Keep the data and its lock together** in one type, and never touch the data without the lock.
- **Keep critical sections short.** Never do I/O, network calls or slow work while holding a lock, or everyone else queues behind it.
- **Use `defer Unlock()`** (or RAII and `try/finally` in other languages), so an early return or panic can't leave it locked.
- **A read-write lock** (`sync.RWMutex`) lets many readers in at once but only one writer. It helps when reads vastly outnumber writes. Under heavy writes it can be slower than a plain mutex.

For a simple counter, an **atomic** operation (`atomic.Int64.Add`) is faster than a mutex. The next lesson covers atomics.

## Other ways to avoid races

- **Don't share.** Give each goroutine its own data and combine results at the end, or hand data over through channels. Go's motto: "don't communicate by sharing memory; share memory by communicating".
- **Immutable data** can be shared freely.
- **Let the database do it.** `UPDATE pages SET views = views + 1 WHERE id = $1` is atomic. For check-then-act, use a transaction with the right isolation, or `SELECT … FOR UPDATE`.
- **Concurrent collections**: `sync.Map`, Java's `ConcurrentHashMap`, and similar types handle common cases safely.

## Finding races

Races are timing-dependent, so tests rarely catch them by chance. Use the tools:

- **Go**: run tests with `go test -race`. It reports the two conflicting accesses with stack traces. Run it in CI.
- **C, C++ and Rust**: ThreadSanitizer (`-fsanitize=thread`).
- **Rust**'s safe code can't have data races at all: the compiler rejects them.
- **Java**: static analysis and tools like jcstress for testing concurrent code.

## Questions interviewers ask

- **What is a race condition?** A bug where the result depends on the relative timing of threads.
- **Data race versus race condition?** A data race is unsynchronised concurrent access to memory with a write. A race condition is any timing-dependent bug, including check-then-act.
- **Why is `count++` not thread-safe?** It's a read, an add and a write, and another thread can run in between.
- **What is a critical section?** Code that only one thread may run at a time, protected by a lock.
- **Mutex versus RWMutex?** RWMutex allows many concurrent readers. It helps only when reads dominate.
- **How do you find data races in Go?** `go test -race`.
