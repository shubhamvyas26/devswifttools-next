---
title: Channels and select
summary: >-
  Channels pass values between goroutines and synchronize them in the same
  step. Unbuffered and buffered channels, closing and ranging, select with
  timeouts, and the rules that keep channel code from deadlocking.
status: published
updated: '2026-12-06'
level: intermediate
---

# Channels and select

Two goroutines update one counter, and the total comes out wrong. The usual fix in most languages is a lock around the counter. Go offers a second option, summed up in a line from its documentation: *don't communicate by sharing memory; share memory by communicating.* Instead of both goroutines touching the counter, one goroutine owns it, and the others send it messages.

![Two threads both read counter = 5 and both write 6, so one update is lost.](/diagrams/go-blogs/goroutine-communication/diagram-01.svg)

Channels are how those messages travel. They're not always better than a mutex (the [sync lesson](/learn/go/sync-package) covers when they aren't), but they're the tool for handing work and results between goroutines.

## Send and receive

A channel carries values of one type:

```go
ch := make(chan int)

go func() {
	ch <- 42 // send
}()

v := <-ch // receive: v is 42
```

The arrow points the way the data moves. A channel is a reference value, like a map, so passing it to a function shares it.

## Unbuffered channels hand off

`make(chan int)` creates an unbuffered channel. A send on it waits until a receiver takes the value, and a receive waits until a sender offers one. The two goroutines meet, the value passes, and both continue.

![The sender blocks until the receiver is ready; at the handoff both continue together.](/diagrams/go-blogs/goroutine-communication/diagram-03.svg)

That makes an unbuffered channel a synchronization point as well as a pipe. When `<-ch` returns, you know the sender reached its send, and everything the sender did before it is visible to you. The memory model guarantees that ordering.

## Buffered channels queue

`make(chan int, 3)` creates a channel with room for three values. Sends succeed without waiting until the buffer is full; receives succeed until it's empty.

```go
jobs := make(chan Job, 100)
```

A buffer smooths out bursts between a fast producer and a slower consumer. It doesn't fix a consumer that's slower on average; it only delays the moment the producer has to wait. Pick a size for a reason: 1 for "don't block the sender on this single result", or a measured burst size for a queue. A large buffer chosen to make a deadlock go away usually just hides it until production traffic fills it.

## Closing and ranging

A sender closes a channel to say "no more values":

```go
func produce(n int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for i := range n {
			out <- i
		}
	}()
	return out
}

for v := range produce(5) { // stops after the channel is closed and drained
	fmt.Println(v)
}
```

Receiving from a closed channel never blocks. It returns any buffered values, then the zero value forever. To tell a real zero from "closed", use the two-value form:

```go
v, ok := <-ch // ok is false once ch is closed and empty
```

The rules that keep this safe:

- **Only the sender closes**, and only once. Sending on a closed channel panics, and so does closing it twice.
- **Closing is a broadcast.** Every receiver waiting on the channel wakes up, which makes `close(done)` a handy way to tell many goroutines to stop.
- **You don't have to close** a channel just to free it. The garbage collector reclaims it. Close it when receivers need to know the stream ended, as `range` does.

The `<-chan int` return type above is a receive-only channel. Direction types let the compiler enforce who sends and who receives: a function that takes `chan<- Result` can only send.

## A nil channel blocks forever

A channel's zero value is `nil`. Sending to or receiving from a nil channel blocks forever. That sounds like a trap, and it often is, when a struct's channel field was never `make`d. Inside `select`, though, it's a tool: setting a case's channel to `nil` switches that case off. You'll see that below.

## select waits on several channels

`select` waits until one of its cases can proceed, then runs that one:

![A select statement checks ch1, ch2 and ch3; whichever is ready runs, and default runs if none are.](/diagrams/go-blogs/goroutine-communication/diagram-06.svg)

```go
select {
case msg := <-messages:
	handle(msg)
case err := <-errs:
	return err
case <-ctx.Done():
	return ctx.Err()
}
```

If several cases are ready at once, Go picks one at random, so no case can starve the others. A `default` case runs when nothing is ready, which turns the `select` into a non-blocking attempt:

```go
select {
case events <- e:
default:
	dropped++ // buffer full: drop rather than block
}
```

Timeouts are a case on a timer channel:

```go
select {
case res := <-results:
	return res, nil
case <-time.After(2 * time.Second):
	return nil, errors.New("timed out")
}
```

Since Go 1.23, a timer that nobody references any more is collected right away, even if it hasn't fired, so `time.After` in a loop no longer piles up timers until they expire. Timer channels are also unbuffered now, so after `Stop` or `Reset` returns, you won't receive a stale value from the old timer. Go 1.27 removed the setting that brought back the old behaviour. For timeouts that should cancel the work too, not just stop waiting for it, pass a `context` with a deadline instead.

Here's the nil-channel trick, merging two channels until both are closed:

```go
for a != nil || b != nil {
	select {
	case v, ok := <-a:
		if !ok {
			a = nil // a is done: stop selecting on it
			continue
		}
		out <- v
	case v, ok := <-b:
		if !ok {
			b = nil
			continue
		}
		out <- v
	}
}
```

## Deadlocks

If every goroutine is blocked on a channel and none can proceed, the runtime stops the program:

```text
fatal error: all goroutines are asleep - deadlock!
```

The usual causes are sending on an unbuffered channel with no receiver yet in the same goroutine, ranging over a channel nobody closes, or two goroutines each waiting to send to the other. The runtime only catches the case where *every* goroutine is stuck. If one goroutine blocks forever while others keep running, nothing crashes. It quietly leaks, which is worse.

## Channel or mutex?

| Use a channel when | Use a mutex when |
|---|---|
| Handing data or ownership to another goroutine | Several goroutines read and update one shared structure |
| Signalling events: done, cancel, a result is ready | Guarding a cache, a counter or a map |
| Building pipelines and worker pools | The critical section is a few lines |

A counter protected by a channel and a dedicated goroutine is slower and longer than a counter protected by a mutex. Use whichever makes the code obvious.

## Questions interviewers ask

- **What's the difference between buffered and unbuffered channels?** An unbuffered send waits for a receiver; it's a handoff. A buffered send waits only when the buffer is full.
- **What happens when you receive from a closed channel?** You get the remaining buffered values, then zero values immediately. `v, ok := <-ch` reports `ok == false`.
- **What happens when you send on a closed channel?** It panics. So does closing a channel twice.
- **Who should close a channel?** The sender, once it's sure there are no more sends.
- **How does `select` choose between ready cases?** At random, to avoid starvation. `default` makes it non-blocking.
- **What does a nil channel do?** Blocks forever on send and receive; in a `select`, that disables the case.
- **What changed about timers in Go 1.23?** Unreferenced timers are collected immediately, and timer channels became unbuffered, so `Stop`/`Reset` never leave a stale value.
