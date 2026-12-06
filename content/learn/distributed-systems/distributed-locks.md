---
title: 'Distributed Locks: Coordination Across Machines'
summary: >-
  When several processes on different machines must not do the same thing at
  once: leases, why a lock alone isn't safe, fencing tokens, Redis versus etcd
  and ZooKeeper, the Redlock debate, and alternatives that avoid locks.
status: published
updated: '2026-12-06'
level: intermediate
---

# Distributed Locks: Coordination Across Machines

## Five instances, five batches

A payment service ran five instances. Someone added an hourly job: collect pending transfers and send them to the bank as one batch. It was scheduled on every instance. At 2 a.m., all five woke up together and sent the same batch five times.

On one machine, a mutex would fix it. Across machines there's no shared memory and no shared operating system to arbitrate. You need a **distributed lock**: a way for processes on different machines to agree that only one of them may do something right now.

Every distributed lock has to survive the same problems:

- the holder crashes and never releases it;
- the holder pauses (GC, a VM migration, a slow disk) and doesn't notice that time has passed;
- the network separates the holder from the lock service;
- clocks disagree about when a lock expires.

## Leases: locks that expire

A lock that lives until it's released is lost forever when its holder crashes. Distributed locks are therefore **leases**: granted for a limited time, renewed while the holder is alive, and released automatically when that time runs out.

That fixes crashes, and creates a new problem. The holder can't always know that its lease has expired.

## Why a lock alone isn't safe

Worker A acquires a 10-second lease and then stalls for 15 seconds in a garbage-collection pause. The lease expires and worker B acquires the lock. A wakes up, still believing it holds the lock, and writes. Both workers have now acted "under the lock".

No amount of care inside A fixes this, because the pause can happen between checking the lease and doing the write. The fix has to happen at the resource being protected: **fencing tokens**.

![Sequence diagram: worker A gets the lock with token 33 and then pauses for 15 seconds; its lease expires and worker B gets token 34 and writes successfully; A wakes, still thinks it holds the lock, and tries to write with token 33, which storage rejects because it has already seen 34](/diagrams/distributed-locks/fencing.svg)

Each time the lock is granted, the lock service hands out a number that only goes up. Every write to the protected resource includes it, and the resource rejects any token lower than the highest it has seen. For a database, that's a conditional update:

```sql
UPDATE batches
SET    status = 'sent', fence = 34
WHERE  id = 'batch-2024-06-01T02' AND fence < 34;
-- 0 rows updated means a newer lock holder got here first: stop
```

etcd gives you a natural token (the key's revision), as does ZooKeeper (the znode's sequence number or zxid). A plain Redis `SET` doesn't, unless you add an `INCR` counter yourself.

## Choosing a lock service

| | Redis (single instance or primary/replica) | etcd or ZooKeeper | Database row lock or advisory lock |
|---|---|---|---|
| How | `SET key value NX PX 10000`; release with a check-and-delete script | Leases on a Raft or ZAB replicated store; ordered waiters | `SELECT … FOR UPDATE`, or `pg_advisory_lock` |
| Survives a failover | No: a lock not yet replicated can be lost and granted again | Yes: majority-replicated | Yes, as long as the database does |
| Fencing tokens | Add your own counter | Built in (revision, sequence) | The transaction itself; or a version column |
| Speed | Fastest | Milliseconds; fine for coordination | Ties up a connection while held |
| Good for | Efficiency locks, where a rare double run is merely wasteful | Correctness locks: leader election, exclusive jobs | Work that already lives in that database |

The key question is what a double execution costs:

- **Efficiency lock**: two workers occasionally both regenerate a cache or send a duplicate report. That's annoying but harmless, so Redis is fine.
- **Correctness lock**: double-paying, double-shipping, corrupting data. Use etcd or ZooKeeper **and** fencing tokens, or design the work to be idempotent so the lock is an optimisation, not the safety net.

### A Redis lock done properly

Acquire with a random value and an expiry. Release only if the value is still yours, atomically, so you never delete a lock someone else now holds:

```text
acquire:  SET lock:daily-batch <random-token> NX PX 30000      → OK, or nil if someone else has it
release:  EVAL "if redis.call('get', KEYS[1]) == ARGV[1]
                then return redis.call('del', KEYS[1]) else return 0 end"
               1 lock:daily-batch <random-token>
```

Every Redis client exposes both commands (`SetNX` and `Eval` in go-redis, `set(..., nx=True, px=...)` in redis-py, and so on). If the work can run longer than the expiry, renew the lease in the background, and stop the work if renewal fails.

### Leases and fencing tokens in code

The code below is a lock service that grants leases with an increasing fencing token, and a store that rejects writes carrying a token older than one it has already seen. The tests replay the diagram: A gets token 33 and pauses past its lease, B gets 34 and writes, and A's late write with 33 is refused. The clock is passed in.


```go
package main

import (
	"errors"
	"fmt"
)

var ErrStale = errors.New("stale fencing token")

type LockService struct {
	holder    string
	expiresAt int64
	token     int64 // increases with every grant
}

// Acquire grants the lock if it is free or its lease has expired, returning a fencing token.
func (l *LockService) Acquire(who string, nowMs, leaseMs int64) (token int64, ok bool) {
	if l.holder != "" && nowMs < l.expiresAt {
		return 0, false // someone else holds a live lease
	}
	l.token++
	l.holder, l.expiresAt = who, nowMs+leaseMs
	return l.token, true
}

// Store is the protected resource: it remembers the highest token it has seen.
type Store struct {
	highest int64
	value   string
}

func (s *Store) Write(token int64, value string) error {
	if token < s.highest {
		return ErrStale // a newer lock holder has already written
	}
	s.highest, s.value = token, value
	return nil
}

// --- tests ---
func main() {
	locks, store := &LockService{token: 32}, &Store{}
	a, _ := locks.Acquire("A", 0, 10_000) // token 33; then A pauses for 15 s
	if _, ok := locks.Acquire("B", 5_000, 10_000); ok {
		panic("A's lease is still live at 5 s")
	}
	b, ok := locks.Acquire("B", 11_000, 10_000) // A's lease expired at 10 s
	if !ok || a != 33 || b != 34 {
		panic(fmt.Sprint(a, b, ok))
	}
	if store.Write(b, "sent by B") != nil {
		panic("B's write succeeds")
	}
	if !errors.Is(store.Write(a, "sent by A"), ErrStale) || store.value != "sent by B" {
		panic("A's late write must be rejected")
	}
	fmt.Println("ok")
}
```

```java
class StaleToken extends RuntimeException {}

class LockService {
    private String holder;
    private long expiresAt, token;

    LockService(long firstToken) { token = firstToken - 1; }

    /** Grants the lock if free or expired; returns a fencing token, or -1 if someone holds a live lease. */
    synchronized long acquire(String who, long nowMs, long leaseMs) {
        if (holder != null && nowMs < expiresAt) return -1;
        holder = who;
        expiresAt = nowMs + leaseMs;
        return ++token;
    }
}

/** The protected resource: it remembers the highest token it has seen. */
class Store {
    private long highest;
    String value;

    synchronized void write(long token, String v) {
        if (token < highest) throw new StaleToken(); // a newer lock holder has already written
        highest = token;
        value = v;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        LockService locks = new LockService(33);
        Store store = new Store();
        long a = locks.acquire("A", 0, 10_000); // token 33; then A pauses for 15 s
        if (locks.acquire("B", 5_000, 10_000) != -1) throw new RuntimeException("A's lease is still live");
        long b = locks.acquire("B", 11_000, 10_000);
        if (a != 33 || b != 34) throw new RuntimeException(a + " " + b);
        store.write(b, "sent by B");
        try {
            store.write(a, "sent by A");
            throw new RuntimeException("A's late write must be rejected");
        } catch (StaleToken expected) {
            if (!store.value.equals("sent by B")) throw new RuntimeException("value");
        }
        System.out.println("ok");
    }
}
```

```python
class StaleToken(Exception):
    pass


class LockService:
    def __init__(self, first_token=1):
        self.holder, self.expires_at, self.token = None, 0, first_token - 1

    def acquire(self, who, now_ms, lease_ms):
        """Grants the lock if free or expired; returns a fencing token, or None."""
        if self.holder is not None and now_ms < self.expires_at:
            return None  # someone else holds a live lease
        self.token += 1
        self.holder, self.expires_at = who, now_ms + lease_ms
        return self.token


class Store:
    """The protected resource: it remembers the highest token it has seen."""

    def __init__(self):
        self.highest, self.value = 0, None

    def write(self, token, value):
        if token < self.highest:
            raise StaleToken  # a newer lock holder has already written
        self.highest, self.value = token, value

# --- tests ---
locks, store = LockService(first_token=33), Store()
a = locks.acquire("A", 0, 10_000)  # token 33; then A pauses for 15 s
assert locks.acquire("B", 5_000, 10_000) is None, "A's lease is still live"
b = locks.acquire("B", 11_000, 10_000)
assert (a, b) == (33, 34)
store.write(b, "sent by B")
try:
    store.write(a, "sent by A")
    raise AssertionError("A's late write must be rejected")
except StaleToken:
    assert store.value == "sent by B"
print("ok")
```

```javascript
class StaleToken extends Error {}

class LockService {
  holder = null;
  expiresAt = 0;
  constructor(firstToken = 1) {
    this.token = firstToken - 1;
  }
  // Grants the lock if free or expired; returns a fencing token, or null.
  acquire(who, nowMs, leaseMs) {
    if (this.holder !== null && nowMs < this.expiresAt) return null; // someone holds a live lease
    [this.holder, this.expiresAt] = [who, nowMs + leaseMs];
    return ++this.token;
  }
}

// The protected resource: it remembers the highest token it has seen.
class Store {
  highest = 0;
  value = null;
  write(token, value) {
    if (token < this.highest) throw new StaleToken(); // a newer lock holder has already written
    [this.highest, this.value] = [token, value];
  }
}

// --- tests ---
const locks = new LockService(33), store = new Store();
const a = locks.acquire('A', 0, 10_000); // token 33; then A pauses for 15 s
if (locks.acquire('B', 5_000, 10_000) !== null) throw new Error("A's lease is still live");
const b = locks.acquire('B', 11_000, 10_000);
if (a !== 33 || b !== 34) throw new Error(`${a} ${b}`);
store.write(b, 'sent by B');
let rejected = false;
try {
  store.write(a, 'sent by A');
} catch (e) {
  rejected = e instanceof StaleToken;
}
if (!rejected || store.value !== 'sent by B') throw new Error("A's late write must be rejected");
console.log('ok');
```

### etcd and ZooKeeper

Both offer leases tied to a client session: if the client stops heartbeating, the lease expires and its lock key disappears. Waiters queue in order (each watches the key just ahead of it), which avoids every waiter rushing at once when the lock frees up. Client libraries wrap this: `concurrency.NewMutex` in etcd's Go client, Apache Curator's `InterProcessMutex` for ZooKeeper.

## The Redlock debate

Redlock, proposed by Redis's creator, acquires the same lock on a majority of five independent Redis nodes to survive a node failure. In 2016 Martin Kleppmann argued that it's unsafe for correctness: it depends on bounded clock drift and pauses, and it provides no fencing tokens, so a paused client still causes double writes. Salvatore Sanfilippo replied that the timing assumptions are reasonable in practice.

The practical conclusion most teams draw: Redlock adds operational cost without making Redis suitable for correctness locks. For efficiency, one Redis is enough. For correctness, use a consensus store with fencing.

## Often you don't need a lock

- **Idempotency.** If running the batch twice produces the same result (a unique constraint on `batch_id`, or idempotency keys sent to the bank), a duplicate run does nothing harmful.
- **One owner by design.** Partition work so each item has exactly one consumer: Kafka partitions, or a queue with competing consumers.
- **Conditional writes.** `UPDATE … WHERE version = 17`, or compare-and-set in etcd or DynamoDB, protects a single record without any lock.
- **A scheduler that runs a job once.** Kubernetes CronJobs with `concurrencyPolicy: Forbid`, or a workflow engine.
- **Leader election** if one instance should do a whole category of work continuously. It's a lock held for a long time, and libraries for it exist on etcd, ZooKeeper and Kubernetes leases.

## Key takeaways

- Distributed locks are leases: they expire, and the holder may not notice.
- A paused holder can act after its lease is gone. Only fencing tokens checked by the resource prevent the double write.
- Use Redis for efficiency locks. Use etcd or ZooKeeper plus fencing for correctness.
- Release Redis locks only if the value is still yours, atomically.
- Prefer idempotency, single ownership or conditional writes, which don't need a lock at all.

## Questions interviewers ask

1. **A worker's lease expired during a long GC pause and it still wrote. How do you stop that?** Have the storage check a fencing token and reject old ones.
2. **Your Redis primary fails over and two workers both hold the same lock. Why?** Replication is asynchronous, so the lock wasn't on the new primary yet. Use a consensus store for correctness.
3. **Why must the release be a script instead of `GET` then `DEL`?** Between the two calls the lock can expire and be taken by someone else, and you would delete their lock.
4. **How long should the lease be?** Longer than the work usually takes, with renewal for long jobs, and short enough that a crash doesn't block others for long.
5. **How could the nightly batch be made safe without any lock?** A unique batch ID enforced in the database, and idempotency keys sent to the bank.
