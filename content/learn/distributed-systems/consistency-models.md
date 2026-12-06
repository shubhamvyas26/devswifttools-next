---
title: Consistency Models in Distributed Systems
summary: >-
  What linearizable, sequential, causal and eventual consistency each promise,
  the session guarantees most apps actually need, how quorums fit in, and how to
  pick a model per operation.
status: published
updated: '2026-12-06'
level: intermediate
---

# Consistency Models in Distributed Systems

## "I saved it, so why is it back?"

A user changes their name from "Bob" to "Robert", sees "Saved", refreshes, and sees "Bob". They save again, and now it says "Robert". They ask a friend to check, and the friend sees "Bob".

Nothing in the code is wrong. The write went to the primary database correctly. But the user's reads went to different replicas, each at a different point in catching up, and the friend's read hit another one. Every value anyone saw was a real value at some point. They just weren't the same, and they didn't appear in an order that made sense to people.

We hit this hard when we spread replicas across three continents for latency. Writes went to the nearest region and replicated in the background. Someone in Europe would change a number and then call a colleague in Asia, who saw the old one. The support tickets said "your app is broken".

"Eventually consistent" is a user-experience decision, not just a database setting. A **consistency model** is the contract that says what readers may see after a write. Pick one that's too strong and everything is slow. Pick one that's too weak and users stop trusting what they see.

## The spectrum

From strongest and most expensive to weakest and cheapest:

| Model | The promise | Typical cost |
|---|---|---|
| Linearizable | Behaves like one copy. Once any read sees a write, every later read does too, in real-time order. | A coordination round trip per operation; unavailable on the minority side of a partition |
| Sequential | Everyone sees the same order of operations, consistent with each client's own order, but not necessarily real time | Less coordination, still one agreed order |
| Causal | Operations that could have influenced each other appear in that order everywhere; unrelated ones may appear in any order | Track dependencies; stays available during partitions |
| Session guarantees | Within one user's session: you see your own writes, and values never go backwards | Session bookkeeping only |
| Eventual | If writes stop, copies eventually agree. Nothing promised before then. | Cheapest; the application handles anomalies |

Different operations in the same product need different rows of this table. A balance transfer needs the top. A news feed is fine at the bottom.

## Linearizability

Linearizability (Herlihy and Wing, 1990) makes many copies behave like one. Each operation appears to take effect at a single instant between its start and its finish, and that order respects real time: if A finishes before B starts, B sees A's effect.

The profile example breaks it:

![Sequence diagram: Alice writes the name Robert to the primary; Bob reads Robert from a replica that has caught up; then Alice reads Bob from a replica that hasn't, so a later read returns an older value](/diagrams/consistency-models/stale-read.svg)

Once Bob has seen "Robert", any read that starts afterwards must see "Robert" or something newer. Alice's read returning "Bob" violates that.

Getting linearizability means coordinating:

1. **One leader serves everything**, reads included, so there is one place where order is decided. Simple, but limited by one machine.
2. **Consensus** (Raft, Paxos): writes and linearizable reads go through a majority. Cross-region, that's 100 to 300 ms per operation.
3. **Bounded clocks**, as in Spanner, which waits out clock uncertainty before committing. See [time and clocks](/learn/distributed-systems/time-clocks-ordering).

Use it where correctness depends on a single truth:

- **Locks and leader election.** Two holders of the same lock is the whole failure.
- **Uniqueness.** Two people must not both register the same username.
- **Money and stock.** A balance can't be spent twice, and the last item can't be sold twice.
- **Sequence numbers.** Two orders mustn't get the same "next" ID.

Avoid it where it buys nothing: profiles, catalogues, dashboards and feeds that can be a second old, and anything that must keep working on both sides of a network split.

## Sequential consistency

Sequential consistency (Lamport, 1979) keeps one order that everyone agrees on and that respects each client's own sequence, but drops the real-time rule. If Alice's write finishes before Bob's starts, a sequentially consistent system may still order Bob's write first, as long as every observer sees that same order.

ZooKeeper is the usual example. Writes go through the leader in one total order. Reads are served by whichever server the client is connected to, which may be behind, but a client never sees time go backwards. If you need the latest value, call `sync` before reading.

A related point: multi-core CPUs don't give you sequential consistency either. x86 is close but allows some reordering, and ARM allows much more. That's why concurrent code needs atomics, fences and locks.

## Causal consistency

Causal consistency orders only operations that could have influenced each other: a client's own operations in sequence, and any write before reads that saw it, and so on transitively. Unrelated operations may appear in different orders to different people.

Alice posts "Anyone want coffee?" Bob reads it and replies "Yes!" Separately, Charlie posts "Meeting moved to 3pm". Everyone must see Alice's post before Bob's reply. Charlie's post can appear anywhere.

| What a reader sees | Allowed? |
|---|---|
| Alice, Bob, Charlie | Yes |
| Alice, Charlie, Bob | Yes |
| Charlie, Alice, Bob | Yes |
| Bob, Alice, Charlie | No: the reply appears before the post |

To implement it, each write carries what it depends on (a vector clock or a list of dependencies), and a replica holds back a write until its dependencies have arrived. MongoDB's causally consistent sessions do this for a session: each operation carries the cluster time of the session's last operation, and a secondary waits until it has caught up to that time before answering.

Causal consistency is a sweet spot. It matches how people expect conversations and edits to behave, it needs no cross-region coordination per operation, and it's about the strongest model that can stay available during a partition.

## Session guarantees: what most apps actually need

Usually you don't need causal order across all users, just sensible behaviour for each one. Terry and colleagues (1994) defined four guarantees per session:

| Guarantee | Promise | Prevents |
|---|---|---|
| Read your writes | After you write, your reads see it | "I saved it and it's gone" |
| Monotonic reads | Once you've seen a value, you never see an older one | A counter going 10, then 8 |
| Monotonic writes | Your writes are applied in the order you made them | Your second edit being overwritten by your first |
| Writes follow reads | A write you make after reading something is ordered after that thing | Your reply appearing before the post |

They're cheap because nothing is coordinated across sessions. The session just remembers how far it has seen. The most useful one, read your writes, works like this:

![Sequence diagram: after a write the primary returns log position 1042 and the session remembers it; on the next read the API checks the replica, finds it has applied only up to 1038, and reads from the primary instead](/diagrams/consistency-models/read-your-writes.svg)

The routing rule is small. The code below models a primary that returns its log position after each write and a replica that applies the log a little behind. The tests replay the diagram: the session writes at position 1042, the replica has applied only up to 1038, so the read goes to the primary and sees the new value; once the replica catches up, reads go back to it.


```go
package main

import "fmt"

type Node struct {
	name    string
	applied int64 // log position applied so far
	data    map[string]string
}

type Session struct{ lastWrite int64 } // the log position of this session's last write

// PickNode reads from the replica only if it has applied this session's last write.
func (s *Session) PickNode(replica, primary *Node) *Node {
	if replica.applied >= s.lastWrite {
		return replica
	}
	return primary
}

// --- tests ---
func main() {
	primary := &Node{"primary", 1041, map[string]string{"bio": "old"}}
	replica := &Node{"replica", 1038, map[string]string{"bio": "old"}}
	s := &Session{}

	primary.data["bio"], primary.applied = "new", 1042 // the write returns position 1042
	s.lastWrite = 1042
	if n := s.PickNode(replica, primary); n.name != "primary" || n.data["bio"] != "new" {
		panic("the lagging replica is skipped")
	}
	replica.data["bio"], replica.applied = "new", 1042 // replication catches up
	if n := s.PickNode(replica, primary); n.name != "replica" || n.data["bio"] != "new" {
		panic(fmt.Sprint("caught up: read the replica ", n.name))
	}
	if (&Session{}).PickNode(&Node{name: "replica", applied: 10}, primary).name != "replica" {
		panic("a session that hasn't written can read any replica")
	}
	fmt.Println("ok")
}
```

```java
import java.util.HashMap;
import java.util.Map;

class Node {
    final String name;
    long applied; // log position applied so far
    final Map<String, String> data = new HashMap<>();

    Node(String name, long applied) { this.name = name; this.applied = applied; }
}

class Session {
    long lastWrite; // the log position of this session's last write

    /** Reads from the replica only if it has applied this session's last write. */
    Node pickNode(Node replica, Node primary) { return replica.applied >= lastWrite ? replica : primary; }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Node primary = new Node("primary", 1041), replica = new Node("replica", 1038);
        primary.data.put("bio", "old");
        replica.data.put("bio", "old");
        Session s = new Session();

        primary.data.put("bio", "new");
        primary.applied = 1042; // the write returns position 1042
        s.lastWrite = 1042;
        Node n = s.pickNode(replica, primary);
        if (!n.name.equals("primary") || !n.data.get("bio").equals("new")) throw new RuntimeException("skip the lagging replica");

        replica.data.put("bio", "new");
        replica.applied = 1042; // replication catches up
        if (!s.pickNode(replica, primary).name.equals("replica")) throw new RuntimeException("caught up: read the replica");
        if (!new Session().pickNode(new Node("replica", 10), primary).name.equals("replica")) {
            throw new RuntimeException("a session that hasn't written can read any replica");
        }
        System.out.println("ok");
    }
}
```

```python
from dataclasses import dataclass, field


@dataclass
class Node:
    name: str
    applied: int  # log position applied so far
    data: dict = field(default_factory=dict)


@dataclass
class Session:
    last_write: int = 0  # the log position of this session's last write

    def pick_node(self, replica, primary):
        """Reads from the replica only if it has applied this session's last write."""
        return replica if replica.applied >= self.last_write else primary

# --- tests ---
primary, replica = Node("primary", 1041, {"bio": "old"}), Node("replica", 1038, {"bio": "old"})
s = Session()
primary.data["bio"], primary.applied = "new", 1042  # the write returns position 1042
s.last_write = 1042
n = s.pick_node(replica, primary)
assert n.name == "primary" and n.data["bio"] == "new", "the lagging replica is skipped"
replica.data["bio"], replica.applied = "new", 1042  # replication catches up
assert s.pick_node(replica, primary).name == "replica"
assert Session().pick_node(Node("replica", 10), primary).name == "replica"
print("ok")
```

```javascript
// Reads from the replica only if it has applied this session's last write.
const pickNode = (session, replica, primary) => (replica.applied >= session.lastWrite ? replica : primary);

// --- tests ---
const primary = { name: 'primary', applied: 1041, data: { bio: 'old' } };
const replica = { name: 'replica', applied: 1038, data: { bio: 'old' } };
const session = { lastWrite: 0 }; // the log position of this session's last write

primary.data.bio = 'new';
primary.applied = 1042; // the write returns position 1042
session.lastWrite = 1042;
const n = pickNode(session, replica, primary);
if (n.name !== 'primary' || n.data.bio !== 'new') throw new Error('the lagging replica is skipped');
replica.data.bio = 'new';
replica.applied = 1042; // replication catches up
if (pickNode(session, replica, primary).name !== 'replica') throw new Error('caught up: read the replica');
if (pickNode({ lastWrite: 0 }, { name: 'replica', applied: 10 }, primary).name !== 'replica') throw new Error('no writes yet');
console.log('ok');
```

In PostgreSQL the position is the WAL LSN (`pg_current_wal_lsn()` on the primary, `pg_last_wal_replay_lsn()` on a replica). MongoDB does the same thing with `afterClusterTime`. Cheaper variants:

- **Read from the primary for a few seconds after a write.** Easy, and works if writes are rare.
- **Pin the session to one replica.** That gives monotonic reads, though not read-your-writes by itself.
- **Have the client remember what it just wrote** and show that until the server catches up.

Keep the session position somewhere that survives across requests, such as a cookie or a token. If it's lost when the user opens a new tab or hits a different server, the guarantee silently disappears.

## Eventual consistency

Eventual consistency promises only that, once writes stop, all copies end up the same. There's no bound on how long that takes or what you see meanwhile. Lag is usually tens of milliseconds, and can be minutes during an incident. Build for the second case.

What goes wrong:

- **Stale reads**: a replica hasn't received the latest write.
- **Values going backwards**: one read hits a fresh replica, the next a stale one.
- **Lost updates**: two clients read 0, both write 1, and one increment disappears.
- **Divergence**: during a partition both sides accept writes, and the copies disagree when it heals.

Concurrent writes need a resolution rule:

| Rule | How it works | Watch out for |
|---|---|---|
| Last write wins | Keep the write with the highest timestamp | The other write is silently lost, and clock skew decides the "winner" |
| Keep both (siblings) | Store all concurrent versions and let the application merge them | Every reader must handle several versions, as in Dynamo's shopping cart |
| CRDTs | Data types whose merges always converge, such as union for sets or per-node counters summed | Only some data fits; see [CRDTs](/learn/distributed-systems/crdts) |
| Domain rules | Take the minimum stock, merge document edits, or ask the user | You have to design one for each case |

**Strong eventual consistency** adds a promise: replicas that have received the same set of updates, in any order, are in the same state. CRDTs give you this.

## Quorums

Leaderless stores like Cassandra let you choose consistency per operation with three numbers:

- **N**: how many replicas hold each key,
- **W**: how many must confirm a write,
- **R**: how many must answer a read.

If **W + R > N**, every read set overlaps every write set, so at least one replica in the read has the latest completed write:

![Flowchart: five replicas; a write is confirmed by replicas 1, 2 and 3; a read asks replicas 3, 4 and 5; replica 3 is in both and supplies the new value](/diagrams/consistency-models/quorum.svg)

| N | W | R | Effect |
|---|---|---|---|
| 3 | 2 | 2 | The usual balance; survives one replica down |
| 3 | 1 | 3 | Fast writes, slow reads |
| 3 | 3 | 1 | Fast reads; a write fails if any replica is down |
| 5 | 3 | 3 | Survives two replicas down |
| 3 | 1 | 1 | Fastest, no overlap: eventual consistency |

Overlap isn't the same as linearizability. While a write is still in progress, two reads can hit different replicas and see new then old. Last-write-wins on skewed clocks can also pick the wrong winner. **Sloppy quorums** with hinted handoff, where writes during a partition land on whatever nodes are reachable, give up the overlap entirely in exchange for availability.

## Choosing per operation

A typical product mixes models:

| Operation | Model | How |
|---|---|---|
| Transfer money, reserve the last seat, claim a username | Linearizable | A single primary with transactions, or a consensus-backed store |
| Edit your own profile or settings | Read your writes | Route by session position, or read from the primary briefly |
| Comments, chat, collaborative edits | Causal | Causal sessions, or dependency metadata on each message |
| Product catalogue, feeds, recommendations | Eventual | Replicas and caches with sensible expiry |
| Counters, likes, presence | Eventual, merged with CRDTs | Per-node counters, sets merged by union |

Start with session guarantees for everything user-facing, raise to linearizable only where a wrong answer costs money or breaks an invariant, and lower to eventual where a few seconds of staleness is invisible.

## Key takeaways

- A consistency model is a promise about what reads can return after writes. It's a product decision as much as a technical one.
- Linearizability behaves like one copy and costs a coordination round trip. Reserve it for locks, uniqueness and money.
- Causal consistency matches human expectations and survives partitions.
- Read your writes and monotonic reads fix most "the app is broken" complaints, and they're cheap.
- Eventual consistency needs an explicit conflict rule. Last-write-wins quietly loses data.
- W + R > N gives overlap, which isn't the same as linearizability.

## Questions interviewers ask

1. **"Replication lag is only 50 ms, so eventual consistency is fine." What's wrong with that?** It describes the usual case, not the bad one. During failovers and load spikes lag reaches seconds or minutes, and code that assumes otherwise breaks exactly then.
2. **Does a collaborative editor need linearizability?** No. Causal order plus a merge method (operational transformation or CRDTs) is what such editors use.
3. **A customer adds an item to their cart and then the product page says "out of stock". Why?** The pages read from replicas at different points. Use session guarantees for the user's own actions, and check stock with a strongly consistent read at checkout.
4. **Why is W + R > N not linearizable?** In-progress writes are visible to some reads and not others, and clock-based conflict rules can choose wrongly.
5. **Is MongoDB's "majority" read concern linearizable?** No. It returns data that won't be rolled back, which may not be the latest. MongoDB has a separate "linearizable" read concern for that.
6. **Does a lock service need linearizability?** Yes, for acquiring and releasing. Add fencing tokens so a client whose lock expired can't keep writing.
7. **What makes causal consistency hard at scale?** Dependency metadata grows with the number of participants, and replicas must hold writes back until their dependencies arrive.
8. **With last-write-wins, what happens to the losing edit?** It disappears, with no error to anyone.
9. **A team wants Spanner for everything. Any concern?** They pay commit latency and coordination for data that doesn't need it.
10. **Read-your-writes is implemented, but a user still sees stale data. Where would you look?** The session position being lost between requests or tabs, routing code that doesn't check the replica's position, or a position taken from a client clock instead of the database.

Next: [the CAP theorem and PACELC](/learn/distributed-systems/cap-theorem).
