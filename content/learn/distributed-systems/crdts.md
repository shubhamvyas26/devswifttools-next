---
title: 'CRDTs: Conflict-Free Replicated Data Types'
summary: >-
  Data types that replicas can update independently and always merge to the same
  result: the merge rules that make it work, counters, registers, sets and maps,
  collaborative text, and the costs in metadata and garbage collection.
status: published
updated: '2026-12-06'
level: intermediate
---

# CRDTs: Conflict-Free Replicated Data Types

## Merging without asking anyone

A "like" counter runs in three regions. Each region accepts likes locally for speed, and they sync in the background. If each region stores a single number and sync uses last-write-wins, then when Mumbai says 100 and Frankfurt says 97, one region's recent likes vanish. If sync adds the numbers, a repeated sync message counts the same likes twice.

A **conflict-free replicated data type (CRDT)** is a data structure designed so this can't go wrong. Replicas apply updates locally with no coordination, exchange state or operations in any order, any number of times, and are guaranteed to end up identical. This guarantee is called **strong eventual consistency**: replicas that have seen the same updates have the same state.

The ideas go back to systems like Bayou (Xerox PARC, mid-1990s) and Amazon's Dynamo. Marc Shapiro and colleagues formalised CRDTs around 2011, and they now power Riak's data types, Redis Enterprise's active-active databases, Azure Cosmos DB's multi-region merges, and local-first collaboration libraries such as Automerge and Yjs.

## Why the merge always works

A state-based CRDT's merge function must be:

- **commutative**: merging A into B gives the same as B into A, so order doesn't matter;
- **associative**: how merges are grouped doesn't matter;
- **idempotent**: merging the same state twice changes nothing, so duplicates don't matter.

Mathematically, states form a *join-semilattice* and merge takes the least upper bound. In practice: every replica only ever moves "up", and merge means "take what both have seen".

**Operation-based** CRDTs send operations instead of whole states. They need delivery that's exactly once and causally ordered, which messaging layers can provide. **Delta-state** CRDTs, which send only recent changes as small states, combine the small messages of op-based with the robustness of state-based, and are what most production systems use.

## Counters

**Grow-only counter (G-Counter).** Each replica counts only its own increments. The value is the sum, and merge takes the per-replica maximum:

![Flowchart: replica A holds A=3, B=0 and replica B holds A=1, B=2, both showing 3; merging takes the maximum for each replica, A=3 and B=2, and both replicas now show 5](/diagrams/crdts/gcounter.svg)

The whole implementation fits in a few lines. The tests replay the diagram: replica A counts 3, replica B counts 2 while A's old state (1) reached it earlier, and after merging in either order both show 5. Merging the same state twice changes nothing, which is why lost or duplicated sync messages are harmless.


```go
package main

import (
	"fmt"
	"maps"
)

type GCounter struct{ counts map[string]int } // replica ID -> that replica's increments

func NewGCounter() *GCounter { return &GCounter{counts: map[string]int{}} }

func (g *GCounter) Inc(replica string) { g.counts[replica]++ }

func (g *GCounter) Value() int {
	sum := 0
	for _, n := range g.counts {
		sum += n
	}
	return sum
}

// Merge takes the per-replica maximum: commutative, associative and idempotent.
func (g *GCounter) Merge(other *GCounter) {
	for r, n := range other.counts {
		g.counts[r] = max(g.counts[r], n)
	}
}

// --- tests ---
func main() {
	a, b := NewGCounter(), NewGCounter()
	a.Inc("A")
	b.Merge(a) // B has seen A=1
	a.Inc("A")
	a.Inc("A")
	b.Inc("B")
	b.Inc("B")
	if a.Value() != 3 || b.Value() != 3 {
		panic("both show 3 before syncing")
	}
	ab := &GCounter{maps.Clone(a.counts)}
	ab.Merge(b)
	ba := &GCounter{maps.Clone(b.counts)}
	ba.Merge(a)
	if ab.Value() != 5 || ba.Value() != 5 {
		panic(fmt.Sprint("merge order doesn't matter: ", ab.Value(), ba.Value()))
	}
	ab.Merge(b)
	if ab.Value() != 5 {
		panic("merging twice changes nothing")
	}
	fmt.Println("ok")
}
```

```java
import java.util.HashMap;
import java.util.Map;

class GCounter {
    final Map<String, Integer> counts = new HashMap<>(); // replica ID -> that replica's increments

    void inc(String replica) { counts.merge(replica, 1, Integer::sum); }

    int value() { return counts.values().stream().mapToInt(Integer::intValue).sum(); }

    /** Takes the per-replica maximum: commutative, associative and idempotent. */
    void merge(GCounter other) { other.counts.forEach((r, n) -> counts.merge(r, n, Math::max)); }

    GCounter copy() {
        GCounter c = new GCounter();
        c.counts.putAll(counts);
        return c;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        GCounter a = new GCounter(), b = new GCounter();
        a.inc("A");
        b.merge(a); // B has seen A=1
        a.inc("A");
        a.inc("A");
        b.inc("B");
        b.inc("B");
        if (a.value() != 3 || b.value() != 3) throw new RuntimeException("both show 3 before syncing");
        GCounter ab = a.copy(), ba = b.copy();
        ab.merge(b);
        ba.merge(a);
        if (ab.value() != 5 || ba.value() != 5) throw new RuntimeException("merge order doesn't matter");
        ab.merge(b);
        if (ab.value() != 5) throw new RuntimeException("merging twice changes nothing");
        System.out.println("ok");
    }
}
```

```python
import copy


class GCounter:
    def __init__(self):
        self.counts = {}  # replica ID -> that replica's increments

    def inc(self, replica):
        self.counts[replica] = self.counts.get(replica, 0) + 1

    def value(self):
        return sum(self.counts.values())

    def merge(self, other):
        """Takes the per-replica maximum: commutative, associative and idempotent."""
        for r, n in other.counts.items():
            self.counts[r] = max(self.counts.get(r, 0), n)

# --- tests ---
a, b = GCounter(), GCounter()
a.inc("A")
b.merge(a)  # B has seen A=1
a.inc("A"); a.inc("A")
b.inc("B"); b.inc("B")
assert a.value() == b.value() == 3, "both show 3 before syncing"
ab, ba = copy.deepcopy(a), copy.deepcopy(b)
ab.merge(b)
ba.merge(a)
assert ab.value() == ba.value() == 5, "merge order doesn't matter"
ab.merge(b)
assert ab.value() == 5, "merging twice changes nothing"
print("ok")
```

```javascript
class GCounter {
  counts = new Map(); // replica ID -> that replica's increments

  inc(replica) {
    this.counts.set(replica, (this.counts.get(replica) ?? 0) + 1);
  }
  value() {
    return [...this.counts.values()].reduce((a, b) => a + b, 0);
  }
  // Takes the per-replica maximum: commutative, associative and idempotent.
  merge(other) {
    for (const [r, n] of other.counts) this.counts.set(r, Math.max(this.counts.get(r) ?? 0, n));
  }
  copy() {
    const c = new GCounter();
    c.counts = new Map(this.counts);
    return c;
  }
}

// --- tests ---
const a = new GCounter(), b = new GCounter();
a.inc('A');
b.merge(a); // B has seen A=1
a.inc('A');
a.inc('A');
b.inc('B');
b.inc('B');
if (a.value() !== 3 || b.value() !== 3) throw new Error('both show 3 before syncing');
const ab = a.copy(), ba = b.copy();
ab.merge(b);
ba.merge(a);
if (ab.value() !== 5 || ba.value() !== 5) throw new Error("merge order doesn't matter");
ab.merge(b);
if (ab.value() !== 5) throw new Error('merging twice changes nothing');
console.log('ok');
```

**PN-Counter.** Two G-Counters, one for increments and one for decrements. The value is their difference. It can't enforce "never below zero", because two replicas can each spend the last unit. Invariants like that need coordination, or a reservation scheme that gives each replica a share it may spend.

## Registers

A register holds one value.

- **Last-writer-wins register**: keep the value with the highest timestamp, breaking ties by replica ID. It always converges, but it discards concurrent writes. Use it only where that's acceptable.
- **Multi-value register**: keep all concurrent values (tracked with version vectors) and let the reader resolve them, like Dynamo's siblings. See [conflict resolution](/learn/distributed-systems/conflict-resolution).

## Sets

| Set | Rule | Limitation |
|---|---|---|
| G-Set | Add only; merge is union | No removal |
| 2P-Set | A G-Set of adds plus a G-Set of removals ("tombstones") | An element removed once can never be added back |
| LWW-element set | Timestamps on adds and removes; the later wins | Depends on clocks; concurrent add and remove is decided by timestamp |
| OR-Set (observed-remove) | Each add gets a unique tag; a remove deletes only the tags it has seen | Tags and tombstones take space |

The OR-Set gives the behaviour people expect. A concurrent add beats a remove that didn't know about it:

![Sequence diagram: both replicas hold eggs with tag t1; replica A removes eggs, tombstoning t1, while replica B adds eggs again with new tag t2; after syncing, t1 is gone but t2 was never seen by the remove, so eggs stays in the set](/diagrams/crdts/orset.svg)

That's the shopping-list behaviour from the conflict resolution post: the item someone just added doesn't disappear because someone else concurrently removed an older copy.

## Maps and documents

Maps whose values are themselves CRDTs (counters, registers, sets, nested maps) let you build whole documents, such as a user profile where each field merges by its own rule. Riak's data types and Automerge's JSON-like documents work this way.

## Collaborative text

Text is the hardest case. Two people insert at "position 5" concurrently, and positions shift as they do. Sequence CRDTs (RGA, Logoot, and the designs inside Yjs and Automerge) give every character a unique, ordered identifier instead of a position. An insert says "after character X", not "at index 5", so concurrent edits interleave consistently on every replica. Deletions leave tombstones so later operations can still refer to deleted characters.

Google Docs uses operational transformation through a central server instead. CRDT-based editors can sync peer to peer and work offline, at the cost of more metadata.

## The costs

- **Metadata grows**: per-replica entries in counters, unique tags in sets, tombstones everywhere. A document edited for years can carry more metadata than text.
- **Garbage collection is hard**: a tombstone can only be dropped once every replica has seen it, which requires knowing who all the replicas are and what they've seen.
- **Not every rule fits.** CRDTs guarantee convergence, not your business invariants. "Balance never negative", "username unique" and "seat booked once" need coordination.
- **Converged isn't the same as correct.** Add-wins or remove-wins is a choice the type makes for you. Make sure it matches what users expect.

## When to use them

Good fits: counters (likes, views, rate-limit approximations), presence and collaborative state, shopping carts and lists, offline-first mobile and desktop apps, multi-region data where writes must be local and always available.

Poor fits: anything with global invariants, data that's simpler to give a single owner, and workloads where strong consistency costs little because everything is in one region anyway.

## Key takeaways

- CRDTs let replicas update independently and still converge, because merges are commutative, associative and idempotent.
- Counters keep one entry per replica. Registers pick a winner or keep all values. OR-Sets let concurrent adds win.
- Sequence CRDTs give characters stable identifiers, enabling offline and peer-to-peer collaborative editing.
- You pay in metadata and tombstones, and CRDTs can't enforce global invariants.

## Questions interviewers ask

1. **Why doesn't merging counters by adding them work?** A repeated or re-sent state would be counted again. Per-replica maximums are idempotent.
2. **Can a PN-Counter keep stock from going negative?** No. Two replicas can each sell the last item. Give each replica its own share of stock to sell, or coordinate.
3. **In an OR-Set, Alice removes "milk" while Bob concurrently adds "milk". What's the result?** Milk stays, because Bob's add has a tag Alice's remove never saw.
4. **Why do tombstones make garbage collection hard?** You can drop one only after every replica has seen the removal, which needs knowledge of the full replica set and its progress.
5. **Would you use CRDTs for usernames?** No. Uniqueness is a global invariant and needs a single authority.
