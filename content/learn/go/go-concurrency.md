---
title: Goroutines
summary: >-
  Goroutines are how Go runs many things at once: cheap enough to start
  thousands, scheduled onto a few OS threads for you. Starting them, waiting
  for them with WaitGroup.Go, and the data race that comes with sharing.
status: published
updated: '2026-12-06'
level: intermediate
---

# Goroutines

Your handler calls three services, one after another: user profile, recent orders, recommendations. Each takes 100 ms, so the page takes 300 ms. None of the calls needs the others' results. If they ran at the same time, the page would take 100 ms.

In Go you get that by putting `go` in front of a function call. That's the easy part. The rest of this module is about the hard parts: knowing when they're done, passing results back, and not corrupting shared data along the way.

## Concurrency is not parallelism

These two words get mixed up, and interviewers love the difference.

- **Concurrency** is structuring a program as several tasks that make progress independently. Three HTTP calls waiting on the network at once is concurrency, even on one CPU core.
- **Parallelism** is actually executing at the same instant on several cores. Hashing four files on four cores is parallelism.

Go gives you concurrency through goroutines. Whether they also run in parallel depends on the hardware and on `GOMAXPROCS`, covered below. Most backend code is concurrent because it waits on I/O, and gets parallelism as a bonus.

## Starting a goroutine

```go
func main() {
	go fetch("https://example.com") // runs alongside main
	fmt.Println("started")
}
```

`go f(x)` evaluates `x` right away, then runs `f` in a new goroutine and moves on without waiting. That program almost certainly prints `started` and exits before `fetch` does anything. When `main` returns, the program ends, and every other goroutine is killed mid-step. Nothing waits for them unless you make it wait.

## Why they're cheap

![Many goroutines are scheduled onto a small number of OS threads. The Go runtime moves goroutines between threads as they block and wake.](/diagrams/go-blogs/go-concurrency/diagram-03.svg)

A goroutine isn't an OS thread. It starts with a stack of a few kilobytes that grows as needed, and the Go runtime runs many of them on a handful of threads. When a goroutine blocks on the network, a channel or a lock, the runtime parks it and runs another one on the same thread. Switching between goroutines is far cheaper than switching between threads, because the kernel isn't involved.

So a server with 10,000 open connections can give each one its own goroutine, and the code stays as plain as "read a request, write a response". That's the design choice behind `net/http`. The [scheduler lesson](/learn/go/go-scheduler) explains how the runtime does it.

How many goroutines run in parallel is set by `GOMAXPROCS`, which defaults to the number of CPUs. Since Go 1.25, on Linux it also respects a container's CPU limit. A pod limited to 2 CPUs on a 64-core machine now gets `GOMAXPROCS=2` automatically, instead of 64 threads fighting over 2 CPUs' worth of time.

## Waiting with a WaitGroup

To wait for a group of goroutines, use `sync.WaitGroup`. Since Go 1.25, its `Go` method starts the goroutine and does the counting for you:

```go
var wg sync.WaitGroup
for _, url := range urls {
	wg.Go(func() {
		fetch(url)
	})
}
wg.Wait() // blocks until every fetch has returned
```

Older code does the counting by hand, and you'll see this everywhere:

```go
for _, url := range urls {
	wg.Add(1)
	go func() {
		defer wg.Done()
		fetch(url)
	}()
}
wg.Wait()
```

The classic bug is calling `wg.Add(1)` inside the goroutine. Then `Wait` can run before any `Add` has happened, see a count of zero and return immediately. `wg.Go` makes that mistake impossible, and `go vet` flags the manual version when it's wrong.

Notice that the closure uses `url` directly. Before Go 1.22, every goroutine in that loop would have shared one `url` variable and most would have fetched the last URL. Since 1.22, each pass of the loop has its own variable, so this is correct.

## Getting results back

A goroutine can't `return` a value to whoever started it. You pass results back through something both sides share. The simplest safe way is to give each goroutine its own slot:

```go
results := make([]string, len(urls))
var wg sync.WaitGroup
for i, url := range urls {
	wg.Go(func() {
		results[i] = fetch(url) // each goroutine writes only its own index
	})
}
wg.Wait()
```

Writing different elements of a slice from different goroutines is safe. Writing the same variable is not. For anything more involved, use a channel, which the [next lesson](/learn/go/goroutine-communication) covers, or a mutex.

When you also need errors, and want to cancel the rest once one fails, use `errgroup` from `golang.org/x/sync`:

```go
g, ctx := errgroup.WithContext(ctx)
for i, url := range urls {
	g.Go(func() error {
		body, err := fetchCtx(ctx, url)
		results[i] = body
		return err
	})
}
if err := g.Wait(); err != nil {
	return err // the first error; ctx was cancelled for the others
}
```

## The data race

Here's the bug that comes with sharing:

```go
count := 0
var wg sync.WaitGroup
for range 1000 {
	wg.Go(func() { count++ })
}
wg.Wait()
fmt.Println(count) // 1000? Often less.
```

`count++` is three steps: read, add one, write. Two goroutines can both read 41 and both write 42, so one increment disappears. That's a data race: two goroutines touch the same memory, at least one writes, and nothing orders them. The result isn't just a wrong number. The Go memory model makes no promises about a program with a race, and it can fail in different ways on different machines.

Go ships a detector for this. Run your tests with it:

```bash
go test -race ./...
```

It reports both conflicting accesses with stack traces. It only finds races that actually happen while it's watching, so it works best on tests that exercise concurrent paths. Make `-race` part of CI. The fixes are a mutex, an atomic, or not sharing in the first place, all covered in the [sync lesson](/learn/go/sync-package).

## When goroutines help

They pay off when work waits: network calls, disk, database queries. While one goroutine waits, others run. For CPU-bound work they help up to the number of cores, and beyond that they only add scheduling.

They don't help when steps depend on each other, when the work is so small that starting and coordinating goroutines costs more than doing it, or when everything is fighting over one lock. And every goroutine you start is one you must be able to stop. A goroutine that blocks forever never gets freed. That's a goroutine leak, and it has [its own lesson](/learn/go/goroutine-leaks).

## Questions interviewers ask

- **What's the difference between concurrency and parallelism?** Concurrency is dealing with many tasks at once; parallelism is executing many at the same instant on several cores.
- **Why are goroutines cheaper than threads?** Small growable stacks, and switching happens in the Go runtime, not the kernel, so thousands are practical.
- **What happens to running goroutines when `main` returns?** They're stopped immediately. Nothing waits for them unless you wait explicitly.
- **How do you wait for several goroutines?** `sync.WaitGroup`, with `wg.Go` since Go 1.25, or `errgroup` when you need errors and cancellation.
- **What is a data race, and how do you find one?** Unsynchronized access to the same memory where at least one access writes. `go test -race` detects races that happen during the run.
- **What does `GOMAXPROCS` control?** How many goroutines can run Go code in parallel. It defaults to the CPU count, and since Go 1.25 it respects container CPU limits on Linux.
