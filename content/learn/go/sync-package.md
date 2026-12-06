---
title: The sync package
summary: >-
  Mutexes, read-write locks, Once, atomics and sync.Map: the tools for
  goroutines that share memory instead of passing messages. What each one is
  for, what it costs, and the mistakes the race detector and go vet catch.
status: published
updated: '2026-12-06'
level: intermediate
---

# The sync package

An in-memory cache sits in front of your database. Every request reads it, and a few requests update it. Pushing every read through a channel to a single owner goroutine would work, but it would turn your fastest code path into a queue. This is shared state, and the plain answer is to guard it with a lock.

Channels move data between goroutines. The `sync` package protects data that several goroutines share. Real programs use both.

## Mutex

`sync.Mutex` lets one goroutine at a time into a section of code:

```go
type Cache struct {
	mu    sync.Mutex
	items map[string]string
}

func (c *Cache) Get(k string) (string, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	v, ok := c.items[k]
	return v, ok
}

func (c *Cache) Set(k, v string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.items[k] = v
}
```

![Goroutine 1 holds the lock and works on the shared data while goroutine 2 waits; when goroutine 1 unlocks, goroutine 2 gets the lock.](/diagrams/go-blogs/sync-package/diagram-02.svg)

The conventions that keep this readable:

- Put the mutex right above the fields it guards, and keep it unexported. Callers shouldn't lock your internals.
- Lock and `defer Unlock()` at the top of the method. A `defer` costs almost nothing since Go 1.14, and it unlocks even if the code panics or returns early.
- Keep the locked section short. Never hold a lock across a network call, a database query or a channel send that might block. Copy what you need, unlock, then do the slow work.
- A struct that contains a mutex must not be copied after first use, because the copy gets its own lock that guards nothing. Use pointer receivers. `go vet`'s `copylocks` check catches most copies, including (since Go 1.24) a lock declared in a three-part `for` loop.

Go's mutex isn't reentrant. If a method that holds the lock calls another method that locks it again, the goroutine deadlocks on itself. The usual fix is an unexported helper that assumes the lock is already held.

## RWMutex

When reads vastly outnumber writes, `sync.RWMutex` lets many readers in at once and gives writers exclusive access:

```go
func (c *Cache) Get(k string) (string, bool) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	v, ok := c.items[k]
	return v, ok
}
```

![Several readers share the data at once; a writer waits for them to finish, and while it writes, everyone else waits.](/diagrams/go-blogs/sync-package/diagram-03.svg)

`RWMutex` isn't automatically faster. It does more bookkeeping than `Mutex`, and once a writer is waiting, new readers queue behind it. It wins when reads are frequent and each read holds the lock for a meaningful time. For a map lookup that takes nanoseconds, a plain `Mutex` is often as fast or faster. Benchmark with your real read/write mix before switching.

## WaitGroup

A `WaitGroup` waits for a set of goroutines to finish. Since Go 1.25, `wg.Go(f)` starts `f` in a goroutine and counts it, and `wg.Wait()` blocks until all of them return. The [goroutines lesson](/learn/go/go-concurrency) shows it in use, including the manual `Add`/`Done` form you'll find in older code.

## Once

`sync.Once` runs a function exactly once, however many goroutines call it at the same time. It's the standard way to initialise something lazily:

```go
var loadConfig = sync.OnceValues(func() (*Config, error) {
	return parseConfig("/etc/app.yaml")
})

cfg, err := loadConfig() // the first call parses; later calls return the same result
```

`sync.OnceFunc`, `sync.OnceValue` and `sync.OnceValues` (Go 1.21) wrap the older `once.Do(f)` pattern and return the result directly. If the function panics, every later call panics with the same value, so a bad config fails loudly every time instead of half-loading once.

## Atomics

For a single number or pointer, `sync/atomic` does lock-free updates using CPU instructions:

```go
type Stats struct {
	requests atomic.Int64
	errors   atomic.Int64
}

s.requests.Add(1)
total := s.requests.Load()
```

The typed values (`atomic.Int64`, `atomic.Bool`, `atomic.Pointer[T]`, added in Go 1.19) are safer than the older functions like `atomic.AddInt64(&x, 1)`, because you can't accidentally read the field without going through an atomic operation. Go 1.23 added `And` and `Or` for bit flags, and Go 1.27's `go fix` can rewrite the old functions into the typed forms.

Atomics are fast and narrow. They make one variable safe; they don't make a group of variables consistent. If two counters must always change together, that's a job for a mutex.

## sync.Map

`sync.Map` is a concurrent map with a specific use, not a general replacement for a map plus a mutex. It does well when keys are written once and read many times, or when goroutines work on disjoint sets of keys. It loses the map's type safety (values come back as `any`), and for mixed read/write workloads a plain `map` guarded by a `Mutex` is usually simpler and just as fast. Go 1.24 reimplemented it to reduce contention, and Go 1.23 added `Clear`. Reach for it after a profile shows lock contention on a map, not before.

## Pool

`sync.Pool` reuses temporary objects, such as buffers, to take pressure off the garbage collector:

```go
var bufPool = sync.Pool{New: func() any { return new(bytes.Buffer) }}

buf := bufPool.Get().(*bytes.Buffer)
buf.Reset()
defer bufPool.Put(buf)
```

The pool may drop anything in it at any garbage collection, so it's a cache, never storage. Always reset what you get back. Use it only for objects allocated in a hot path, where a profile shows the allocations cost something.

## Choosing

| You need to | Use |
|---|---|
| Hand data to another goroutine | A channel |
| Guard a struct, map or several fields together | `sync.Mutex` |
| The same, with many long reads and rare writes | `sync.RWMutex`, after measuring |
| Count, or flip a flag | `atomic.Int64`, `atomic.Bool` |
| Initialise something once, lazily | `sync.OnceValue` / `sync.OnceValues` |
| Wait for goroutines to finish | `sync.WaitGroup`, or `errgroup` for errors |
| Reuse hot-path buffers | `sync.Pool` |

And always run tests with `go test -race`. The race detector finds the shared access you forgot to guard, which is the bug none of these tools can prevent by themselves.

## Questions interviewers ask

- **Mutex or channel?** A mutex guards shared state; a channel moves data or signals between goroutines. Use whichever makes ownership obvious.
- **When is `RWMutex` better than `Mutex`?** When reads dominate and hold the lock long enough for concurrent readers to matter. Otherwise its overhead can make it slower.
- **Why must you not copy a struct with a mutex in it?** The copy has its own lock, so the two copies no longer exclude each other. `go vet` reports it.
- **Is Go's mutex reentrant?** No. Locking it twice in the same goroutine deadlocks.
- **What does `sync.Once` guarantee?** The function runs exactly once, and every caller sees it complete before continuing.
- **When should you use `sync.Map`?** Write-once/read-many keys, or disjoint key sets per goroutine. Otherwise a map with a mutex.
- **Are atomics enough to make a struct safe?** Only for independent single values. Invariants across several fields need a lock.
