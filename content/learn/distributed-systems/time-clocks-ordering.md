---
title: 'Time, Clocks, and Ordering in Distributed Systems'
summary: >-
  Why wall clocks can't order events across machines, and what to use instead:
  happens-before, Lamport clocks, vector clocks, hybrid logical clocks and
  Spanner's TrueTime.
status: published
updated: '2026-12-06'
level: intermediate
---
## When "last write wins" picks the wrong write

The payment service processes a withdrawal and stamps it 10:00:00.000. The balance service processes a deposit and stamps it 09:59:59.995. By the timestamps, the deposit came first. In reality the withdrawal did: the balance service's clock was simply a few milliseconds behind.

Our first replicated store resolved conflicts by "last write wins" on wall-clock timestamps. In production, "last" meant "written by whichever server's clock ran fastest". Updates were silently overwritten because of clock skew, not because of what users actually did, and customers lost changes.

No amount of careful code fixes this, because there is no shared clock. Quartz oscillators drift by around ±50 parts per million: 50 microseconds a second, over 4 seconds a day. NTP pulls clocks back together, but only to within milliseconds, and sometimes by moving them backwards.

Clock problems take down real systems. The leap second of June 2012 sent Linux servers into livelock and knocked out Reddit, Mozilla and others. On 1 January 2017, the leap second made a duration in Cloudflare's DNS software come out negative, and the resulting crash took some DNS lookups down for hours.

The way out is to stop asking "what time did this happen?" and ask "what could have caused this?" That question has precise answers, and this post covers the clocks built on them.

## Why wall clocks can't be trusted

Four things make machines disagree about the time:

- **Oscillator drift.** Crystals are imperfect and sensitive to temperature. At 50 ppm, a server drifts 30 seconds a week without correction, faster when the cooling fails.
- **NTP's limits.** Over the internet NTP gets clocks within about 1 to 50 ms, and within a millisecond on a good LAN. It assumes network delay is the same in both directions, which it often isn't. When it corrects a large error it may **step** the clock, so a program can read 10:00:00.100 and then 10:00:00.050.
- **Virtual machines.** A VM can be paused and resumed, or live-migrated to a host with a different clock, and the guest's sense of time jumps.
- **Leap seconds.** Some systems repeat a second, some "smear" it over hours, and some crash.

Even with small errors, ordering breaks. If server A is 3 ms fast and server B is 2 ms slow, two events at the same instant are stamped 10:00:00.003 and 09:59:59.998, five milliseconds apart. Worse, if A sends B a message, B can stamp the receipt *earlier* than A stamped the send, which makes an effect appear to precede its cause.

Two rules follow:

1. Measure durations with the **monotonic** clock (`time.Since` in Go, `System.nanoTime` in Java, `time.monotonic` in Python, `performance.now` in JavaScript). It never goes backwards.
2. Never use wall-clock timestamps from different machines to decide what happened first when correctness depends on it.

## Happens-before

In 1978 Leslie Lamport's paper "Time, Clocks, and the Ordering of Events in a Distributed System" defined ordering through causality instead of time. Event A **happens before** event B (A → B) if:

1. A and B are on the same process and A comes first, or
2. A sends a message and B receives that message, or
3. there's a chain: A → C and C → B.

If neither A → B nor B → A, the events are **concurrent**. Neither could have affected the other, and any order you choose between them is arbitrary.

A familiar example: Alice's session on server 1 and Bob's session on server 2 both read a balance of ₹1,000. Alice withdraws ₹100 and writes ₹900. Bob withdraws ₹500 and writes ₹500. Neither read happened after the other's write, so the two updates are concurrent, and whichever write lands last wins. The right answer, ₹400, is never written. That's a lost update, and noticing that two writes are concurrent is the first step to preventing it.

Logical clocks capture happens-before with counters instead of time.

## Lamport clocks

Each process keeps one counter, starting at 0:

1. Before each local event or send, add 1.
2. Attach the counter to every message.
3. On receive, set the counter to `max(local, received) + 1`.

![Sequence diagram: A's local event is 1 and it sends a message stamped 2; B sets its clock to max(0, 2) + 1 = 3; A's next local event is also 3; B sends to C stamped 4 and C moves to 5. A's event 3 and B's receive 3 are concurrent despite equal numbers](/diagrams/time-clocks/lamport.svg)

The guarantee runs one way: if A → B, then L(A) < L(B). The reverse doesn't hold. A smaller number doesn't mean "happened before", and equal numbers don't mean "same moment". In the diagram, A's second event and B's receive both have the value 3 but are unrelated.

That's enough for a **total order** everyone agrees on: sort by counter and break ties by process ID. It isn't enough to tell whether two updates conflicted. The whole implementation fits in a few lines:

```go
package main

import (
	"fmt"
	"sync"
)

type Lamport struct {
	mu sync.Mutex
	t  uint64
}

func (l *Lamport) Tick() uint64 { // local event or send
	l.mu.Lock()
	defer l.mu.Unlock()
	l.t++
	return l.t
}

func (l *Lamport) Receive(remote uint64) uint64 {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.t = max(l.t, remote) + 1
	return l.t
}

// --- tests: the diagram above ---
func main() {
	var a, b, c Lamport
	a.Tick()         // A's local event: 1
	sent := a.Tick() // A sends, stamped 2
	if b.Receive(sent) != 3 || a.Tick() != 3 {
		panic("B receives at 3; A's next event is also 3")
	}
	if c.Receive(b.Tick()) != 5 {
		panic("B sends at 4; C moves to 5")
	}

	var d Lamport
	seen := sync.Map{}
	var wg sync.WaitGroup
	for range 1_000 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, dup := seen.LoadOrStore(d.Tick(), true); dup {
				panic("two goroutines got the same value")
			}
		}()
	}
	wg.Wait()
	fmt.Println("ok")
}
```

```java
class Lamport {
    private long t;

    synchronized long tick() { return ++t; } // local event or send

    synchronized long receive(long remote) {
        t = Math.max(t, remote) + 1;
        return t;
    }
}

// --- tests: the diagram above ---
class Main {
    public static void main(String[] args) throws Exception {
        Lamport a = new Lamport(), b = new Lamport(), c = new Lamport();
        a.tick();               // A's local event: 1
        long sent = a.tick();   // A sends, stamped 2
        if (b.receive(sent) != 3 || a.tick() != 3) throw new RuntimeException("B receives at 3; A's next is 3");
        if (c.receive(b.tick()) != 5) throw new RuntimeException("B sends at 4; C moves to 5");

        Lamport d = new Lamport();
        var seen = java.util.concurrent.ConcurrentHashMap.<Long>newKeySet();
        Thread[] ts = new Thread[1_000];
        for (int i = 0; i < ts.length; i++) ts[i] = Thread.ofVirtual().start(() -> seen.add(d.tick()));
        for (Thread th : ts) th.join();
        if (seen.size() != 1_000) throw new RuntimeException("two threads got the same value");
        System.out.println("ok");
    }
}
```

```python
import threading
from concurrent.futures import ThreadPoolExecutor


class Lamport:
    def __init__(self):
        self.t = 0
        self._lock = threading.Lock()

    def tick(self):  # local event or send
        with self._lock:
            self.t += 1
            return self.t

    def receive(self, remote):
        with self._lock:
            self.t = max(self.t, remote) + 1
            return self.t

# --- tests: the diagram above ---
a, b, c = Lamport(), Lamport(), Lamport()
a.tick()           # A's local event: 1
sent = a.tick()    # A sends, stamped 2
assert b.receive(sent) == 3 and a.tick() == 3, "B receives at 3; A's next event is also 3"
assert c.receive(b.tick()) == 5, "B sends at 4; C moves to 5"

d = Lamport()
with ThreadPoolExecutor(16) as ex:
    values = list(ex.map(lambda _: d.tick(), range(1_000)))
assert len(set(values)) == 1_000, "two threads got the same value"
print("ok")
```

```javascript
// One thread, so no lock is needed: each method runs to completion.
class Lamport {
  t = 0;
  tick() {
    return ++this.t; // local event or send
  }
  receive(remote) {
    this.t = Math.max(this.t, remote) + 1;
    return this.t;
  }
}

// --- tests: the diagram above ---
const a = new Lamport(), b = new Lamport(), c = new Lamport();
a.tick(); // A's local event: 1
const sent = a.tick(); // A sends, stamped 2
if (b.receive(sent) !== 3 || a.tick() !== 3) throw new Error("B receives at 3; A's next event is also 3");
if (c.receive(b.tick()) !== 5) throw new Error('B sends at 4; C moves to 5');
console.log('ok');
```

The lock in the Go, Java and Python versions matters: without it, two threads could hand out the same value. The last test in each checks that 1,000 concurrent ticks all get different values.

## Vector clocks

To detect concurrency, each process keeps a counter **for every process**. Entry `V[j]` means "the latest event from process j that I know about".

- On a local event or send, a process increments its own entry.
- Messages carry the whole vector.
- On receive, take the element-wise maximum of both vectors, then increment your own entry.

![Sequence diagram: A goes [1,0,0] then sends [2,0,0]; B merges and ticks to [2,1,0]; A's next event is [3,0,0]; B sends [2,2,0] and C becomes [2,2,1]. Comparing [3,0,0] with [2,1,0] shows they are concurrent](/diagrams/time-clocks/vector.svg)

Comparing two vectors gives one of three answers:

| Comparison | Meaning | Example |
|---|---|---|
| Every entry ≤, at least one < | Happened before | [2,0,0] before [2,1,0] |
| Every entry ≥, at least one > | Happened after | [2,2,1] after [2,1,0] |
| Some entries bigger, some smaller | Concurrent | [3,0,0] and [2,1,0] |

The comparison is the useful part. The tests use the examples from the table:

```go
package main

import "fmt"

// Compare returns -1 if a happened before b, 1 if after, 0 if concurrent or equal.
func Compare(a, b map[string]uint64) int {
	less, greater := false, false
	for k, av := range a {
		if av < b[k] {
			less = true
		}
		if av > b[k] {
			greater = true
		}
	}
	for k, bv := range b {
		if a[k] < bv { // keys only in b
			less = true
		}
	}
	switch {
	case less && !greater:
		return -1
	case greater && !less:
		return 1
	}
	return 0
}

// --- tests ---
func main() {
	v := func(a, b, c uint64) map[string]uint64 { return map[string]uint64{"A": a, "B": b, "C": c} }
	if Compare(v(2, 0, 0), v(2, 1, 0)) != -1 || Compare(v(2, 2, 1), v(2, 1, 0)) != 1 || Compare(v(3, 0, 0), v(2, 1, 0)) != 0 {
		panic("before, after, concurrent")
	}
	if Compare(map[string]uint64{"A": 1}, map[string]uint64{"A": 1, "B": 1}) != -1 {
		panic("a missing entry counts as zero")
	}
	fmt.Println("ok")
}
```

Amazon's Dynamo (2007) used vector clocks this way. When two versions of a key turn out to be concurrent, the store keeps both and hands them to the application to merge: for a shopping cart, the union of the items.

The cost is size. Every message and every stored version carries one entry per participant, which doesn't scale to thousands of nodes. Real systems use cheaper variants such as **version vectors** (one entry per replica rather than per client) and **dotted version vectors**, which Riak uses.

## Hybrid logical clocks

Lamport and vector timestamps mean nothing to a person: you can't tell whether 47,392 was this morning or last month. Databases often need both causal order and something close to real time, for queries like "show me the data as of 10:00 yesterday" and for expiring old versions.

A **hybrid logical clock** (Kulkarni and others, 2014) stores a pair: the largest wall-clock time seen so far, and a small counter.

- When the local wall clock has moved past everything seen, use it and reset the counter to 0.
- Otherwise, whether because the clock stalled, went backwards, or a message arrived from a node whose clock is ahead, keep the larger time and increment the counter.

The clock is a field here so the tests can make it stall, jump and run behind; in production it would be `time.Now().UnixMilli`.

```go
package main

import (
	"fmt"
	"sync"
)

type Timestamp struct {
	Wall    int64 // milliseconds, the largest wall time seen
	Logical uint32
}

type HLC struct {
	mu      sync.Mutex
	clock   func() int64 // time.Now().UnixMilli in production
	wall    int64
	logical uint32
}

func (h *HLC) Now() Timestamp { // local event or send
	h.mu.Lock()
	defer h.mu.Unlock()
	if pt := h.clock(); pt > h.wall {
		h.wall, h.logical = pt, 0
	} else {
		h.logical++
	}
	return Timestamp{h.wall, h.logical}
}

func (h *HLC) Receive(m Timestamp) Timestamp {
	h.mu.Lock()
	defer h.mu.Unlock()
	pt := h.clock()
	switch {
	case pt > h.wall && pt > m.Wall:
		h.wall, h.logical = pt, 0
	case h.wall > m.Wall:
		h.logical++
	case m.Wall > h.wall:
		h.wall, h.logical = m.Wall, m.Logical+1
	default: // equal wall times
		h.logical = max(h.logical, m.Logical) + 1
	}
	return Timestamp{h.wall, h.logical}
}

// --- tests ---
func main() {
	now := int64(1_000)
	h := &HLC{clock: func() int64 { return now }}
	if h.Now() != (Timestamp{1_000, 0}) || h.Now() != (Timestamp{1_000, 1}) {
		panic("a stalled clock bumps the counter")
	}
	now = 900 // the system clock steps backwards
	if h.Now() != (Timestamp{1_000, 2}) {
		panic("timestamps never go backwards")
	}
	if got := h.Receive(Timestamp{5_000, 7}); got != (Timestamp{5_000, 8}) {
		panic(fmt.Sprint("a message from a node ahead moves us forward: ", got))
	}
	now = 6_000
	if h.Now() != (Timestamp{6_000, 0}) {
		panic("once real time passes, it's used again")
	}
	fmt.Println("ok")
}
```

Timestamps compare by wall time, then by counter. What you get:

- they never go backwards, even if the system clock does;
- if A → B, then HLC(A) < HLC(B);
- the wall part stays within the maximum clock skew of real time, so `(1705315800000, 5)` really does mean "about 10:50 UTC on 15 January 2024".

CockroachDB stamps every row version with an HLC timestamp. That's how `SELECT … AS OF SYSTEM TIME '2024-01-15 10:00:00'` works: it reads the versions at or before that point, and never shows an effect without its cause. YugabyteDB and MongoDB use hybrid clocks for the same reason.

Like Lamport clocks, HLCs give an order but can't say whether two events were concurrent.

## Spanner's TrueTime

Google took the opposite approach with Spanner. Instead of working around clock uncertainty, they made it small with hardware and exposed it in the API.

`TT.now()` returns an interval `[earliest, latest]` guaranteed to contain the true time. GPS receivers and atomic clocks in every data centre keep that interval narrow, typically a few milliseconds (call the half-width ε). `TT.after(t)` is true only once t has definitely passed.

To commit a transaction, Spanner picks timestamp `s = TT.now().latest` and then **waits** until `TT.after(s)` is true before making the commit visible:

![Sequence diagram: transaction 1 takes the latest bound of TrueTime's interval as its timestamp, waits until TrueTime confirms that time has passed, then commits; transaction 2 starts afterwards and is guaranteed a larger timestamp](/diagrams/time-clocks/commit-wait.svg)

Because the first transaction waits until its timestamp is definitely in the past, any transaction that starts after it commits must get a larger timestamp. This gives **external consistency**: if T1 commits before T2 starts in real time, T1's timestamp is smaller. That's stronger than serializability, because the order matches what an outside observer would see.

The price is the wait, roughly twice ε on every read-write transaction, a few milliseconds. Google pays it for the guarantee. Without special time hardware your ε is much larger, which is why CockroachDB uses HLCs plus a configured maximum clock offset instead.

## Where each clock fits

| Clock | Space per message | Detects concurrency? | Readable as a time? | Typical use |
|---|---|---|---|---|
| Wall clock | One number | No | Yes | Logs, user-facing times, TTLs with a margin |
| Lamport | One number | No | No | A total order everyone agrees on |
| Vector | One entry per participant | Yes | No | Spotting conflicting writes to merge (Dynamo, Riak) |
| Hybrid logical | Two numbers | No | Yes, approximately | Database versions and point-in-time reads (CockroachDB) |
| TrueTime | An interval | No | Yes, with bounded error | Spanner |

In a typical system:

- **Calls between services** carry an HLC timestamp, and each service updates its clock on receipt, so causal order spreads through the whole system.
- **Replicated stores that accept writes in several places** keep version vectors on each value and treat incomparable versions as conflicts to merge, with last-write-wins, application logic or a CRDT.
- **Traces and logs** can be sorted by HLC, so a child span never appears before its parent even when two machines' clocks disagree.
- **People** still see wall-clock times, with the understanding that ordering across machines is approximate.

And some practical rules:

- If you need to order events for debugging, use HLC timestamps.
- If you need to detect conflicting writes, use version vectors or dotted version vectors.
- If you only need everyone to agree on one order, a Lamport-style counter or a single leader's log is enough.
- If you use wall clocks for leases or TTLs, add your maximum clock skew as a safety margin.
- Never use wall clocks from different machines to decide which write won.

## Key takeaways

- There is no shared clock. Wall clocks drift, step backwards and disagree by milliseconds or more.
- Measure durations with the monotonic clock, not the wall clock.
- Happens-before is the ordering that matters: events with no causal path between them are concurrent.
- Lamport clocks give a cheap total order but can't detect concurrency.
- Vector clocks detect concurrency at the cost of one entry per participant.
- Hybrid logical clocks give causally ordered timestamps that stay close to real time.
- TrueTime gets external consistency by bounding clock error with hardware and waiting it out.

## Questions interviewers ask

1. **Why can't NTP synchronise clocks perfectly?** It can only estimate one-way delay from round trips, and paths are asymmetric. It also corrects large errors by stepping the clock, which breaks code that assumes time only moves forward.
2. **If Lamport clocks can't detect concurrency, what are they good for?** Any situation where everyone just has to agree on one order, such as replaying a log in the same sequence on every node.
3. **A vector clock in a 10,000-node cluster has 10,000 entries. What then?** About 80 KB per message at 8 bytes per entry. Track replicas instead of clients (version vectors), use dotted version vectors or interval tree clocks, or accept coarser ordering.
4. **How close to real time is an HLC timestamp?** Within the maximum clock skew between nodes, because it only runs ahead of a local clock when a message arrives from a node whose clock is ahead.
5. **Is Spanner's commit-wait the only path to external consistency?** No. Calvin-style systems such as FaunaDB agree on a global order of transactions in advance and run them deterministically, but they need to know each transaction's reads and writes up front.
6. **Events in your logs appear out of order. Clock problem or real reordering?** Out-of-order events from one machine point at the logging pipeline or genuine concurrency. Across machines, compare HLC timestamps. If those agree, it's just wall-clock skew. If there's no message linking the events, they're concurrent and any order is valid.
7. **A colleague proposes last-write-wins on wall-clock timestamps. What goes wrong?** The server with the fastest clock wins every conflict, and a clock stepped backwards can let an older write beat a newer one.
8. **Why does CockroachDB use HLCs while Dynamo used vector clocks?** CockroachDB orders transactions totally for serializable isolation. Dynamo accepted concurrent writes and needed to detect them so applications could merge them.
9. **For a collaborative editor, which clocks would you use?** Something that captures concurrency (vectors, or a CRDT's own version metadata) to merge simultaneous edits, and wall-clock time only for showing people when edits happened.
10. **How do you make a system safe across a leap second?** Use smeared time (as Google and AWS time services do), use the monotonic clock for durations, and test what your code does at 23:59:60.

Next in the series: [consistency models](/learn/distributed-systems/consistency-models), from linearizability down to eventual consistency.
