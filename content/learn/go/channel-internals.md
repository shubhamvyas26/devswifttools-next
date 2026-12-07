---
title: Channels in depth
summary: >-
  What a channel is inside the runtime: the hchan struct, its ring buffer
  and wait queues, how sends, receives, close and select work, the memory
  ordering channels guarantee, and what they cost compared with a mutex.
status: published
updated: '2026-12-06'
level: advanced
---

# Channels in depth

A service fans every incoming event into one channel read by 32 workers. On a 4-core laptop it handles 2 million events a second. On a 64-core production machine it handles about the same. Adding cores changed nothing, because every send and every receive on that channel takes the same lock. A channel is a small locked queue, and one lock is one lock, however many cores you have.

Channels are the right tool for handing data between goroutines. Knowing how they're built tells you when they're the wrong one, and explains the behaviour the [channels and select lesson](/learn/go/goroutine-communication) teaches as rules.

## The hchan struct

`make(chan T, n)` allocates one `hchan` struct on the heap, plus the buffer. A channel variable is just a pointer to it, which is why passing a channel around never copies the queue.

```go
type hchan struct { // runtime/chan.go, simplified
	qcount   uint           // items in the buffer
	dataqsiz uint           // buffer capacity
	buf      unsafe.Pointer // ring buffer
	elemsize uint16
	closed   uint32
	sendx    uint  // next slot to write
	recvx    uint  // next slot to read
	recvq    waitq // goroutines waiting to receive
	sendq    waitq // goroutines waiting to send
	lock     mutex // protects all of the above
}
```

![Diagram: a channel variable is a pointer to an hchan struct on the heap; the struct, guarded by one lock, holds a ring buffer read at recvx and written at sendx, plus two first-in-first-out queues of sudogs for goroutines waiting to receive and to send](/diagrams/go/channel-internals.svg)

The buffer is a ring: `sendx` and `recvx` wrap around. The two wait queues hold *sudogs*, small records meaning "goroutine G is waiting here, and this is where its value is or should go". Both queues are first in, first out, so blocked goroutines are served in arrival order.

## Send and receive

Every operation takes the channel's lock. A send then does the first of these that applies:

1. **A receiver is waiting:** copy the value straight to it and wake it. The buffer isn't touched.
2. **The buffer has room:** copy the value into the buffer.
3. **Neither:** wrap the goroutine in a sudog, add it to `sendq`, and park it.

A receive mirrors this. One detail: when a receiver takes an item from a *full* buffer that has senders waiting, it also moves the first waiting sender's value into the freed slot and wakes that sender, so order is preserved.

On an unbuffered channel there's no buffer at all. The runtime copies the value directly from the sender's stack to the receiver's (one of the few places one goroutine writes into another's stack). One copy, no intermediate storage, and both goroutines meet at that moment.

## Close

`close(ch)` sets the closed flag, then wakes every waiting goroutine. Waiting receivers get the zero value with `ok == false`. Waiting senders panic with `send on closed channel`. That's why the rule is that only the sender closes a channel: a receiver closing it could panic a sender it doesn't know about.

## select

A `select` with several cases:

1. Evaluates every channel expression and value.
2. Locks all the channels involved, in address order, so two concurrent selects over the same channels can't deadlock each other.
3. Scans the cases in a **random** order and runs the first one that's ready. The randomness is deliberate: a fixed order would let one busy channel starve the others.
4. If none is ready and there's no `default`, it adds a sudog to *every* channel's wait queue and parks.
5. When one channel wakes it, it removes its sudogs from all the others.

A `select` with one case and a `default` compiles into a cheap non-blocking send or receive, with no queueing at all.

## What channels guarantee about memory

The Go memory model makes channels safe to hand data across goroutines:

- A send happens before the matching receive completes.
- On an unbuffered channel, the receive happens before the send completes.
- A close happens before a receive that returns because the channel is closed.
- For a buffered channel of capacity C, the k-th receive happens before the (k+C)-th send completes. This is what makes a buffered channel work as a semaphore.

"Happens before" means everything the sender wrote before sending is visible to the receiver after receiving. So passing a pointer through a channel transfers the data behind it safely, as long as the sender stops touching it.

## What a channel costs

| Operation | Rough cost, uncontended |
|---|---|
| Atomic add | A few nanoseconds |
| Mutex lock and unlock | 10–20 ns |
| Channel send and receive | Tens of nanoseconds, more if a goroutine has to be parked and woken |

Channels also allocate the `hchan` (around 96 bytes) plus the buffer once, at `make`. If the element type contains no pointers, the GC skips the buffer.

Under contention, all three get slower, but a channel has one lock shared by every sender and receiver, so its throughput stops growing after a few cores. When a channel shows up in a profile:

- **Send batches**, `chan []Event` instead of `chan Event`, so each lock acquisition moves many items.
- **Shard**: one channel per worker or per key range, instead of one for everybody.
- **Use a mutex or atomics for shared state.** A channel used only to guard a counter or a map is slower and harder to read than a mutex.
- **Size buffers from measurement.** A buffer absorbs bursts; it doesn't fix a consumer that's too slow on average.

The rule of thumb from the [sync lesson](/learn/go/sync-package) stands: channels for passing ownership and coordinating goroutines, mutexes for protecting state.

## Questions interviewers ask

- **What is a channel inside the runtime?** A heap-allocated `hchan`: a ring buffer, a send wait queue, a receive wait queue, a closed flag and a lock.
- **What happens when you send on a full buffered channel?** The goroutine is wrapped in a sudog, queued on `sendq` and parked until a receiver makes room.
- **How does an unbuffered send deliver its value?** Directly from the sender's stack to the waiting receiver's stack.
- **What does closing a channel do to waiting goroutines?** Receivers wake with the zero value and `ok == false`; senders panic.
- **Why does `select` pick randomly among ready cases?** So no channel can starve the others.
- **How does `select` avoid deadlocking with another `select`?** It locks the channels in a consistent address order.
- **Why might a channel stop scaling with more cores?** Every operation takes the same lock. Batch, shard, or use a mutex or atomics instead.
- **What does the memory model guarantee for channels?** A send happens before the matching receive completes, so data written before sending is visible after receiving.
