---
title: Goroutine leaks
summary: >-
  A goroutine blocked forever is never freed, and nothing warns you until
  memory runs out. The four ways goroutines leak, how to find them with the
  goroutine leak profile added in Go 1.27, and how to test that they don't.
status: published
updated: '2026-12-06'
level: advanced
---

# Goroutine leaks

Memory on your service climbs a little every hour. Restarts fix it for a day. The heap profile shows nothing large. The goroutine count, though, went from 200 at startup to 340,000. Somewhere, a code path starts a goroutine that never returns, and each one holds its stack and everything it references.

The garbage collector frees memory nobody can reach. A goroutine is always "reachable": the runtime itself holds it. A goroutine blocked forever on a channel nobody will touch again just stays, with its stack and everything it points to. That's a goroutine leak, and the program won't warn you about it.

![A normal goroutine starts, works, completes and is collected. A leaked goroutine starts, works, then blocks forever and is never collected.](/diagrams/go-blogs/goroutine-leaks/diagram-01.svg)

## How goroutines leak

Nearly every leak is one of four shapes.

**A send with no receiver.** The goroutine produces a result, but the caller has already returned:

```go
func search(ctx context.Context, q string) (Result, error) {
	ch := make(chan Result) // unbuffered
	go func() { ch <- slowSearch(q) }()
	select {
	case r := <-ch:
		return r, nil
	case <-ctx.Done():
		return Result{}, ctx.Err() // the goroutine above is now stuck forever
	}
}
```

Every timed-out call leaves one goroutine blocked on `ch <-`. It takes two changes to fix:

```go
ch := make(chan Result, 1)                 // room for the late result
go func() { ch <- slowSearch(ctx, q) }()   // and let the search see the cancellation
```

The buffer slot means the late send completes even with nobody receiving, so the goroutine can exit. Passing `ctx` means the search stops working as soon as the caller gives up, instead of finishing a result nobody will read. The buffer alone stops the leak; with both, the goroutine also ends promptly.

**A receive with no sender.** A worker ranges over a channel that nobody ever closes. When the producer returns early, say on an error, without closing, the workers wait forever. The fix is `defer close(ch)` in the producer, so every exit path closes it.

**A loop with no way out.** A background goroutine runs `for { ... time.Sleep(...) }` or selects only on work channels. It has no case for "stop". Give every long-lived goroutine a `ctx.Done()` case or a `done` channel, and make sure whoever starts it can cancel it:

```go
func (s *Server) watch(ctx context.Context) {
	t := time.NewTicker(time.Minute)
	defer t.Stop()
	for {
		select {
		case <-t.C:
			s.refresh()
		case <-ctx.Done():
			return
		}
	}
}
```

**A lock or WaitGroup that never releases.** A goroutine waits on a mutex that another goroutine forgot to unlock on an error path, or on a `WaitGroup` whose count never reaches zero. `defer mu.Unlock()` and `wg.Go` remove most of these.

The common thread: **before you write `go`, know how that goroutine will end.** If the answer is "when the channel is closed" or "when ctx is cancelled", check that something actually closes or cancels it on every path, including errors and timeouts.

## Finding leaks in a running service

Watch the count first. `runtime.NumGoroutine()` as a metric, or `/sched/goroutines` from `runtime/metrics` (Go 1.26), tells you whether you have a leak at all. A count that keeps rising under steady traffic is the symptom.

Then find where they're stuck. With `net/http/pprof` imported, a goroutine dump groups goroutines by stack:

```bash
curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -40
```

The leak shows up as one stack with an enormous count, parked on `chan send`, `chan receive` or `select`, which points straight at the line.

Go 1.27 made this more precise with the goroutine leak profile (an experiment in 1.26). It uses the garbage collector to find goroutines blocked on a channel, mutex or other primitive that no running goroutine can reach any more, so they can never be woken. Those are leaks for certain, not just goroutines that happen to be waiting:

```bash
curl -s 'localhost:6060/debug/pprof/goroutineleak?debug=1'
```

```text
goroutineleak profile: total 3
3 @ ...
#	main.search.func1+0x27	/app/search.go:4
```

A plain goroutine dump also lists healthy goroutines that are waiting for work. The leak profile lists only goroutines that are provably stuck, so it's the place to start.

## Catching leaks in tests

Leaks are cheapest to fix before they ship. Two tools help.

`testing/synctest` (Go 1.25) runs a test inside a bubble with a fake clock. Timeouts of an hour complete instantly, and when the test function returns, the test fails if goroutines started inside the bubble are still blocked. That makes timeout paths, the usual place for leaks, fast and checkable:

```go
func TestSearchTimeout(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		_, err := search(ctx, "q")
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Fatal(err)
		}
	})
}
```

Run that test against the original, unbuffered `search` and it fails with:

```text
panic: deadlock: main bubble goroutine has exited but blocked goroutines remain
```

The test also fails if the search ignores `ctx`: the goroutine is still busy after the test returns, and `synctest` counts that too. It passes only when the goroutine ends with the call.

Many teams also add `go.uber.org/goleak`, whose `VerifyTestMain` fails the package's tests if any goroutines are left running after they finish. Either way, the test turns "memory grows slowly in production" into a red build.

## Questions interviewers ask

- **What is a goroutine leak?** A goroutine that can never finish, usually blocked on a channel, lock or loop with no exit. Its stack and references are never freed.
- **Why doesn't the garbage collector clean it up?** The runtime still holds every live goroutine, so its memory stays reachable.
- **Name common causes.** A send nobody receives, a receive on a channel never closed, a loop with no cancellation, a lock or WaitGroup never released.
- **How do you fix a send after a timeout?** Buffer the channel for the sends you expect, and pass the context so the work stops too.
- **How do you find leaks in production?** Watch the goroutine count, then read a goroutine dump or, since Go 1.27, the `goroutineleak` profile.
- **How do you test for them?** `testing/synctest` for timeout paths with a fake clock, or `goleak` to fail tests that leave goroutines behind.
