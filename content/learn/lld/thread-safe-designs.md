---
title: Thread-safe designs
summary: >-
  The concurrency toolkit for design interviews: why check-then-act
  breaks, locks around the smallest step that must be atomic, per-key
  locks, locking in a fixed order to avoid deadlock, and atomic
  counters, shown on money transfers in four languages.
status: published
updated: '2026-12-07'
level: advanced
---
## The incident

A wallet service moved money between accounts like this:

```python
def transfer(src, dst, amount):
    if src["balance"] >= amount:      # 1. check
        src["balance"] -= amount      # 2. act
        dst["balance"] += amount

# --- tests ---
a, b = {"balance": 100}, {"balance": 0}
transfer(a, b, 60)
assert (a["balance"], b["balance"]) == (40, 60)
print("ok")
```

With one request at a time it's correct. In production, two transfers of ₹60 from the same ₹100 account arrived together. Both ran step 1, both saw ₹100, both went ahead, and the account ended at −₹20. On another day, the balance of a busy account was simply **wrong**: two updates had each read the old value, added their amount, and written back, so one of the additions vanished (a **lost update**).

The engineer's fix was a lock per account: lock the source, then the destination. That worked until A sent money to B at the same moment B sent money to A. Each transfer held one lock and waited for the other's, forever: a **deadlock**.

Every design lesson in this course has a "what if two people do this at once?" question. This lesson collects the answers.

![Sequence diagram: two threads each check that the balance of 100 covers 60, both see yes, both subtract 60, and the account ends at minus 20 because the check and the act were not done under one lock](/diagrams/lld/thread-safe-designs.svg)

## Four rules

### 1. Find the shared state and the check-then-act

Concurrency bugs live where two callers can **read** shared state, **decide** something from it, and **write** it back. "Is the seat free? Then hold it." "Is there a token? Then spend it." "Is the balance enough? Then subtract." Each of those pairs must happen as one indivisible step.

### 2. Lock the smallest step that must be atomic

Hold a lock around exactly the check and the change, and nothing slow: no network calls, no disk, no calling unknown code (callbacks, observers) while holding it. A lock held during a slow call makes everyone else wait for that call; a callback that takes another lock can deadlock.

### 3. Lock per key, not globally

Two transfers between unrelated accounts shouldn't wait for each other. Give each account (each show, each client) its own lock. The [movie booking](/learn/lld/movie-ticket-booking) design locks per show, and the [rate limiter](/learn/lld/rate-limiter) per client.

### 4. When you need two locks, take them in a fixed order

A deadlock needs a cycle: A waits for B while B waits for A. If every transfer locks the account with the **smaller id first**, there's no cycle: both transfers between A and B try A's lock first, one gets it, and the other waits its turn without holding anything.

## Tools besides locks

| Tool | Use it when | Example |
|---|---|---|
| Lock (mutex) | several fields change together, or a check decides a change | a transfer, a seat hold |
| Atomic variable | one number changes on its own | request counters, ids |
| Compare-and-set | update one value only if it hasn't changed since you read it | lock-free counters, version checks |
| Immutable objects | data is shared but never changes | configuration, a built [request](/learn/lld/builder-pattern) |
| One owner thread plus a queue | many producers, one piece of state | the [elevator](/learn/lld/elevator) controller |
| Database transaction or conditional update | state is shared across processes | `UPDATE ... WHERE balance >= ?` |

## JavaScript is different, but not safe

Node and browsers run your JavaScript on one thread, so a synchronous function can't be interrupted: the check-then-act in the rate limiter is safe because nothing awaits between them. But **an `await` between the check and the act** lets other code run in the gap, and the same lost-update bug comes back. The JavaScript tab below shows it, and fixes it with a small per-key lock built from promises.

## The code

Each version keeps a lock per account, takes the two locks in id order, and refuses transfers that would overdraw. The tests run hundreds of transfers in both directions between two accounts at the same time; they must finish (no deadlock) and the total must be unchanged. An atomic counter counts the transfers that went through.


```go
package main

import (
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
)

var ErrInsufficient = errors.New("insufficient balance")

type Account struct {
	ID      int
	mu      sync.Mutex
	balance int64
}

var done atomic.Int64 // a counter needs no lock: one atomic add

// Transfer locks both accounts, smaller id first, so two opposite
// transfers can never each hold one lock and wait for the other.
func Transfer(src, dst *Account, amount int64) error {
	if src == dst {
		return errors.New("same account")
	}
	first, second := src, dst
	if dst.ID < src.ID {
		first, second = dst, src
	}
	first.mu.Lock()
	defer first.mu.Unlock()
	second.mu.Lock()
	defer second.mu.Unlock()

	if src.balance < amount { // check and act, inside both locks
		return ErrInsufficient
	}
	src.balance -= amount
	dst.balance += amount
	done.Add(1)
	return nil
}

// --- tests ---
func main() {
	a, b := &Account{ID: 1, balance: 1000}, &Account{ID: 2, balance: 1000}
	var wg sync.WaitGroup
	var refused atomic.Int64
	for i := range 2000 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			src, dst := a, b
			if i%2 == 1 {
				src, dst = b, a // opposite directions at the same time
			}
			if Transfer(src, dst, int64(i%7+1)) != nil {
				refused.Add(1)
			}
		}()
	}
	wg.Wait() // finishing at all shows there was no deadlock
	if a.balance+b.balance != 2000 || a.balance < 0 || b.balance < 0 {
		panic(fmt.Sprint(a.balance, b.balance))
	}
	if done.Load()+refused.Load() != 2000 {
		panic("every transfer either happened or was refused")
	}

	poor := &Account{ID: 3, balance: 100}
	var ok atomic.Int64
	for range 10 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if Transfer(poor, a, 60) == nil {
				ok.Add(1)
			}
		}()
	}
	wg.Wait()
	if ok.Load() != 1 || poor.balance != 40 {
		panic("only one ₹60 transfer fits in ₹100")
	}
	fmt.Println("ok")
}
```

```javascript
// A per-key lock: each key has a promise chain, and run() waits for the previous holder.
class KeyedLock {
  #tails = new Map();
  async run(keys, fn) {
    const sorted = [...new Set(keys)].sort(); // fixed order, like the other languages
    const releases = [];
    for (const k of sorted) {
      const prev = this.#tails.get(k) ?? Promise.resolve();
      let release;
      const mine = new Promise((r) => (release = r));
      const tail = prev.then(() => mine);
      this.#tails.set(k, tail);
      await prev;
      releases.push(() => {
        release();
        if (this.#tails.get(k) === tail) this.#tails.delete(k);
      });
    }
    try {
      return await fn();
    } finally {
      releases.forEach((r) => r());
    }
  }
}

const pause = () => new Promise((r) => setTimeout(r, 0)); // stands in for a database round trip

// Broken: another transfer can run during the await, between the read and the write.
async function unsafeTransfer(db, src, dst, amount) {
  const s = db.get(src), d = db.get(dst);
  await pause();
  if (s < amount) throw new Error('insufficient balance');
  db.set(src, s - amount);
  db.set(dst, d + amount);
}

const locks = new KeyedLock();
let done = 0;

async function transfer(db, src, dst, amount) {
  return locks.run([src, dst], async () => {
    const s = db.get(src);
    await pause();
    if (s < amount) throw new Error('insufficient balance');
    db.set(src, s - amount);
    db.set(dst, db.get(dst) + amount);
    done++;
  });
}

// --- tests ---
const total = (db) => db.get('a') + db.get('b');
const runAll = (fn, db) =>
  Promise.allSettled(Array.from({ length: 200 }, (_, i) => (i % 2 ? fn(db, 'b', 'a', (i % 7) + 1) : fn(db, 'a', 'b', (i % 7) + 1))));

// 100 transfers of ₹1 from a to b should move ₹100; the unsafe version loses most of them.
const broken = new Map([['a', 1000], ['b', 1000]]);
await Promise.all(Array.from({ length: 100 }, () => unsafeTransfer(broken, 'a', 'b', 1)));
if (broken.get('b') !== 1001) throw new Error(`expected lost updates, got ${broken.get('b')}`);

const db = new Map([['a', 1000], ['b', 1000]]);
const results = await runAll(transfer, db);
if (total(db) !== 2000) throw new Error(`total ${total(db)}`);
if (done !== results.filter((r) => r.status === 'fulfilled').length) throw new Error('count');

const poor = new Map([['p', 100], ['a', 0]]);
const tries = await Promise.allSettled(Array.from({ length: 10 }, () => transfer(poor, 'p', 'a', 60)));
if (tries.filter((r) => r.status === 'fulfilled').length !== 1 || poor.get('p') !== 40) {
  throw new Error('only one ₹60 transfer fits in ₹100');
}
console.log('ok');
```

```python
import threading


class InsufficientBalance(Exception):
    pass


class Account:
    def __init__(self, id, balance):
        self.id, self.balance = id, balance
        self.lock = threading.Lock()


class Counter:
    """Python has no atomic int; a tiny lock does the same job."""

    def __init__(self):
        self._n, self._lock = 0, threading.Lock()

    def add(self):
        with self._lock:
            self._n += 1

    @property
    def value(self):
        return self._n


done = Counter()


def transfer(src, dst, amount):
    """Locks both accounts, smaller id first, so opposite transfers can't deadlock."""
    if src is dst:
        raise ValueError("same account")
    first, second = sorted((src, dst), key=lambda acc: acc.id)
    with first.lock, second.lock:
        if src.balance < amount:  # check and act, inside both locks
            raise InsufficientBalance
        src.balance -= amount
        dst.balance += amount
    done.add()

# --- tests ---
from concurrent.futures import ThreadPoolExecutor

a, b = Account(1, 1000), Account(2, 1000)

def job(i):
    src, dst = (a, b) if i % 2 == 0 else (b, a)  # opposite directions at the same time
    try:
        transfer(src, dst, i % 7 + 1)
        return 1
    except InsufficientBalance:
        return 0

with ThreadPoolExecutor(32) as ex:
    ok = sum(ex.map(job, range(2000)))  # finishing at all shows there was no deadlock
assert a.balance + b.balance == 2000 and min(a.balance, b.balance) >= 0
assert done.value == ok

poor = Account(3, 100)
barrier = threading.Barrier(10)

def drain(_):
    barrier.wait()
    try:
        transfer(poor, a, 60)
        return 1
    except InsufficientBalance:
        return 0

with ThreadPoolExecutor(10) as ex:
    assert sum(ex.map(drain, range(10))) == 1
assert poor.balance == 40
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;

class InsufficientBalance extends RuntimeException {}

class Account {
    final int id;
    final ReentrantLock lock = new ReentrantLock();
    long balance;
    Account(int id, long balance) { this.id = id; this.balance = balance; }
}

class Bank {
    static final AtomicLong done = new AtomicLong(); // a counter needs no lock

    /** Locks both accounts, smaller id first, so opposite transfers can't deadlock. */
    static void transfer(Account src, Account dst, long amount) {
        if (src == dst) throw new IllegalArgumentException("same account");
        Account first = src.id < dst.id ? src : dst, second = first == src ? dst : src;
        first.lock.lock();
        try {
            second.lock.lock();
            try {
                if (src.balance < amount) throw new InsufficientBalance(); // check and act, inside both locks
                src.balance -= amount;
                dst.balance += amount;
                done.incrementAndGet();
            } finally {
                second.lock.unlock();
            }
        } finally {
            first.lock.unlock();
        }
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) throws Exception {
        Account a = new Account(1, 1000), b = new Account(2, 1000);
        AtomicInteger refused = new AtomicInteger();
        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 2000; i++) {
            int k = i;
            threads.add(Thread.ofPlatform().start(() -> {
                Account src = k % 2 == 0 ? a : b, dst = k % 2 == 0 ? b : a; // opposite directions
                try {
                    Bank.transfer(src, dst, k % 7 + 1);
                } catch (InsufficientBalance e) {
                    refused.incrementAndGet();
                }
            }));
        }
        for (Thread t : threads) t.join(); // finishing at all shows there was no deadlock
        if (a.balance + b.balance != 2000 || a.balance < 0 || b.balance < 0) throw new RuntimeException("total");
        if (Bank.done.get() + refused.get() != 2000) throw new RuntimeException("every transfer counted");

        Account poor = new Account(3, 100);
        AtomicInteger ok = new AtomicInteger();
        threads.clear();
        for (int i = 0; i < 10; i++) {
            threads.add(Thread.ofVirtual().start(() -> {
                try {
                    Bank.transfer(poor, a, 60);
                    ok.incrementAndGet();
                } catch (InsufficientBalance e) {
                    // the second ₹60 doesn't fit
                }
            }));
        }
        for (Thread t : threads) t.join();
        if (ok.get() != 1 || poor.balance != 40) throw new RuntimeException("only one ₹60 transfer fits");
        System.out.println("ok");
    }
}
```

## How the code works

**Both locks, in id order, before the check.** The balance check and both updates happen while holding both accounts' locks, so no other transfer touching either account can run in between. The overdraft test fires ten ₹60 transfers at a ₹100 account at once; exactly one succeeds and the balance ends at ₹40.

**No deadlock.** Half the transfers go A→B and half B→A, at the same time. Because every transfer locks account 1 before account 2 whatever the direction, no transfer can hold account 2's lock while waiting for account 1's. The test finishing at all is the proof; with "lock the source first" it would hang sooner or later.

**Atomic counter.** Counting completed transfers is a single number changing on its own, so Go and Java use an atomic add instead of a lock. Python has no atomic integers, so a tiny lock does the job.

**The JavaScript version.** `unsafeTransfer` reads both balances, awaits (like a database call), and then writes. A hundred ₹1 transfers from A to B run interleaved; every one reads the starting balances before any of them writes, so each writes back "1,000 − 1" and "1,000 + 1", and B ends at ₹1,001 instead of ₹1,100: 99 lost updates. `transfer` wraps the same body in `KeyedLock.run`, which queues callers per account key (in sorted order, for the same deadlock reason), and the total holds.

## Mistakes interviewers look for

- **Locking each step separately.** A lock around the check and another around the update still lets another thread act in between.
- **Holding a lock during I/O.** Every other caller waits for the network; make the slow call before or after.
- **Calling out while locked.** Notifying [observers](/learn/lld/observer-pattern) inside a lock invites deadlock if one of them calls back in.
- **Inconsistent lock order.** Any two code paths that take the same two locks in different orders can deadlock.
- **Assuming JavaScript needs nothing.** Any `await` between a read and a write reopens the race.

## Questions interviewers ask

- **What's a race condition?** The result depends on how two threads' steps interleave, usually because a check and an action were split.
- **How do you prevent deadlock with two locks?** Always acquire them in the same global order, such as by account id.
- **When is an atomic variable enough?** When one value changes independently; use a lock when several values must change together.
- **Why lock per key?** Unrelated operations don't wait for each other, so throughput scales with keys.
- **Is single-threaded JavaScript immune?** No: an `await` between check and act lets other tasks interleave.
- **How does this work across servers?** Move the state into a database and make the check-and-act one transaction or conditional update.
