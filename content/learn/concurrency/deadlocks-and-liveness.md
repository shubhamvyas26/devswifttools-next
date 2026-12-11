---
title: Deadlocks and other liveness bugs
summary: >-
  How threads end up waiting for each other forever, the four conditions
  every deadlock needs, lock ordering and timeouts, and the related failures:
  livelock, starvation and goroutine leaks.
status: published
updated: '2026-12-11'
level: intermediate
---

# Deadlocks and other liveness bugs

A banking service occasionally stops processing transfers. CPU drops to zero, no errors are logged, and the health check still passes because it doesn't take any locks. A thread dump shows two transfer threads, each holding one account's lock and waiting for the other's.

One transfer moved money from account X to Y, the other from Y to X, at the same moment. Each locked its "from" account first. Neither can ever continue. That's a **deadlock**, and it's silent: no exception, no crash, just work that stops.

## How it happens

![Sequence diagram: transfer 1 locks X and is granted it; transfer 2 locks Y and is granted it; transfer 1 then tries to lock Y and waits for transfer 2; transfer 2 tries to lock X and waits for transfer 1. Neither will ever continue](/diagrams/con-deadlock/cycle.svg)

A deadlock needs all four of these conditions (the **Coffman conditions**):

1. **Mutual exclusion**: a resource can be held by only one thread.
2. **Hold and wait**: a thread holds one resource while waiting for another.
3. **No preemption**: resources can't be taken away from their holder.
4. **Circular wait**: there's a cycle of threads, each waiting for the next.

Break any one and deadlock is impossible. In practice, you break the fourth.

## The fix: a global lock order

![Flowchart: transfer(from, to) sorts the two locks by account ID, locks the lower ID first, then the higher ID, so no cycle is possible](/diagrams/con-deadlock/order.svg)

If every thread takes locks in the same order, a cycle can't form:

```go
func transfer(a, b *Account, amount int64) {
	first, second := a, b
	if b.ID < a.ID {
		first, second = b, a
	}
	first.mu.Lock(); defer first.mu.Unlock()
	second.mu.Lock(); defer second.mu.Unlock()
	a.balance -= amount
	b.balance += amount
}
```

Other ways out:

- **Hold one lock at a time.** Restructure the code so no function needs two locks.
- **Timeouts.** `tryLock` with a timeout, or a context deadline, turns a silent hang into an error you can retry.
- **Let the database decide.** Databases detect deadlocks between transactions and abort one of them with an error (Postgres: `deadlock detected`). Your code must retry that transaction. Locking rows in a consistent order, for example by ID, makes it rare.

## Deadlocks with channels

Go's channels deadlock too: a send on an unbuffered channel with no receiver, or two goroutines each waiting to receive from the other. If *every* goroutine is blocked, the runtime stops the program with `fatal error: all goroutines are asleep - deadlock!`. If only some are stuck, nothing is reported. Those are **goroutine leaks**: goroutines blocked forever, holding memory. Check `runtime.NumGoroutine()` in your metrics, use `goleak` in tests, and make sure every goroutine has a way to exit, usually a cancelled context.

## Other liveness failures

- **Livelock**: threads keep reacting to each other and never make progress, like two people stepping aside in a corridor in the same direction, again and again. Retries without random jitter cause it.
- **Starvation**: one thread never gets the resource because others keep winning. Unfair locks and priority schemes cause it.
- **Lock convoys and contention**: not stuck, just slow, because everyone queues on one hot lock.

## Finding them

- Take a **thread or goroutine dump** while it's stuck: `jstack` for Java, `kill -QUIT` or `/debug/pprof/goroutine?debug=2` for Go. Look for threads waiting on locks held by each other.
- Postgres logs deadlocks it detects, and `pg_locks` shows current waits.
- Build health checks that exercise real code paths, so a stuck worker pool is noticed.

## Questions interviewers ask

- **What is a deadlock?** Threads waiting for each other in a cycle, so none can proceed.
- **What are the four conditions?** Mutual exclusion, hold and wait, no preemption and circular wait.
- **How do you prevent deadlocks?** Acquire locks in a global order, hold one lock at a time, or use timeouts.
- **Deadlock versus livelock?** In a deadlock threads are blocked. In a livelock they're active but make no progress.
- **What does a database do about deadlocks?** Detects the cycle and aborts one transaction, which the application should retry.
- **What is a goroutine leak?** A goroutine blocked forever, usually on a channel or a missing cancellation, that never exits.
