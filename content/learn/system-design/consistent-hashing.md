---
title: Consistent hashing
summary: >-
  Why hash-mod-n moves almost every key when a server is added, measured;
  how a hash ring with virtual nodes moves only about 1/n of them; a small
  runnable ring in four languages; replication on the ring, and where
  consistent hashing is used.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: intermediate
---
## Add one server, move four keys in five

You spread keys across four cache servers with `hash(key) % 4`. Traffic grows, so you add a fifth and change the formula to `% 5`. How many keys now map to a different server from the one that holds them? This script counts, for 100,000 keys, and compares two versions of consistent hashing:

```python
import bisect, hashlib, statistics

def h(s):
    return int.from_bytes(hashlib.md5(s.encode()).digest()[:8], "big")

def ring(servers, vnodes):
    points = sorted((h(f"{s}#{i}"), s) for s in servers for i in range(vnodes))
    hashes = [p for p, _ in points]
    return lambda key: points[bisect.bisect(hashes, h(key)) % len(points)][1]

keys = [f"user:{i}" for i in range(100_000)]
four, five = [f"cache-{i}" for i in range(4)], [f"cache-{i}" for i in range(5)]

moved = sum(h(k) % 4 != h(k) % 5 for k in keys)
print(f"hash mod n, 4 -> 5 servers: {moved / len(keys):.1%} of keys move")

for vnodes in (1, 100):
    before, after = ring(four, vnodes), ring(five, vnodes)
    moved = sum(before(k) != after(k) for k in keys)
    load = [sum(after(k) == s for k in keys) for s in five]
    print(f"ring, {vnodes:>3} point(s) per server: {moved / len(keys):.1%} move; "
          f"keys per server {min(load):,} to {max(load):,}")
```

The output (MD5 hashes, so the counts are the same on every machine; run 7 December 2026 with Python 3.14.3):

```text
hash mod n, 4 -> 5 servers: 79.9% of keys move
ring,   1 point(s) per server: 38.9% move; keys per server 9,603 to 38,889
ring, 100 point(s) per server: 23.0% move; keys per server 17,943 to 23,005
```

With `mod n`, adding one server moves four keys in five. In a cache, a key on the wrong server is a miss, so adding capacity sends almost every request to the database at once. The ideal is 20%: the new server should take its fair share, one fifth, and nothing else should move. A hash ring with 100 points per server gets close, at 23%. With one point per server it moves more, 39%, and the load is badly uneven: one server holds four times as many keys as another. The rest of this lesson explains both results.

## Why we need it

In ordinary hash-based distribution, you hash a partition key, such as a request id or an IP address, and take the remainder after dividing by the number of nodes, `N`:

```text
node = hash(key) mod N
```

The problem is that the result depends on `N`. Add or remove a node and `N` changes, so most keys map to a different node and have to be moved: 79.9% in the measurement above.

We want keys spread evenly across nodes, and we want adding or removing a node to move as few keys as possible. That needs a scheme that doesn't depend directly on the number of nodes. Consistent hashing, introduced by Karger and others in 1997 to spread load across web caches ([Karger et al., STOC 1997](https://dl.acm.org/doi/10.1145/258533.258660)), does exactly that.

## How it works

Consistent hashing places both nodes and keys on the same circle of hash values, called the hash ring: the hash function's output, from 0 to some maximum `m − 1`, wraps around. Each node is hashed to a position on the ring, and so is each key. A key belongs to the **first node clockwise** from its position (counter-clockwise works too, as long as everyone agrees).

![Diagram of a hash ring: servers A, B and C sit at points on a circle; keys k1, k2 and k3 each belong to the next server clockwise; adding server D between A and B takes over only the keys between A and D, which used to belong to B, and every other key stays where it was](/diagrams/prep/consistent-hashing/ring.svg)

Add a node, and it takes over only the keys between it and the node before it. Remove one, and only its keys move, to the next node clockwise. On average only about `K/N` keys move, where `K` is the number of keys and `N` the number of nodes, instead of nearly all of them.

In practice, with one position per node, the load isn't even. Positions land at random, so the arcs between nodes differ in length, and the node with the longest arc gets the most keys and becomes a hot spot. That's the 9,603-to-38,889 spread above. Adding more nodes helps only slowly and costs money.

## Virtual nodes

The fix is virtual nodes, or vnodes: put each physical node on the ring many times instead of once. A common way is to hash the node's name with a counter: `hash("cache-0#0")`, `hash("cache-0#1")`, and so on, often 100 to 200 positions per node. (You can also think of it as several hash functions per node; the effect is the same.) Each physical node then owns many small arcs instead of one big one.

Virtual nodes:

- **even out the load**, because many small arcs average out. With 100 per server, the spread above narrowed to 17,943 to 23,005 keys;
- **spread the work of rebalancing**: a new node takes a little from every other node, and a departing node's keys go to many nodes, not one neighbour;
- **let bigger machines take more**, by giving them more positions.

Cassandra's documentation explains the same idea: "Virtual nodes solve the problem by assigning multiple tokens in the token ring to each physical node" ([Cassandra docs](https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html)).

## A runnable ring

Each version hashes with 32-bit FNV-1a (so all four agree), places 100 virtual nodes per server, and checks three things over 10,000 keys: adding a fifth server moves only keys that now belong to it, it moves roughly a fifth of them rather than four fifths, and every server gets a fair share.

```go
package main

import (
	"fmt"
	"sort"
	"strconv"
)

func fnv1a(s string) uint32 {
	h := uint32(2166136261)
	for i := 0; i < len(s); i++ {
		h ^= uint32(s[i])
		h *= 16777619
	}
	return h
}

type point struct {
	hash uint32
	node string
}

type Ring struct{ points []point }

func NewRing(nodes []string, vnodes int) *Ring {
	r := &Ring{}
	for _, n := range nodes {
		for i := 0; i < vnodes; i++ {
			r.points = append(r.points, point{fnv1a(n + "#" + strconv.Itoa(i)), n})
		}
	}
	sort.Slice(r.points, func(i, j int) bool { return r.points[i].hash < r.points[j].hash })
	return r
}

// Node returns the first server clockwise from the key's position.
func (r *Ring) Node(key string) string {
	h := fnv1a(key)
	i := sort.Search(len(r.points), func(i int) bool { return r.points[i].hash >= h })
	if i == len(r.points) {
		i = 0 // wrap around
	}
	return r.points[i].node
}

func main() {
	nodes := []string{"db-a", "db-b", "db-c", "db-d"}
	before := NewRing(nodes, 100)
	after := NewRing(append(nodes, "db-e"), 100)
	moved, modMoved := 0, 0
	load := map[string]int{}
	for i := 0; i < 10000; i++ {
		key := "user:" + strconv.Itoa(i)
		a, b := before.Node(key), after.Node(key)
		load[b]++
		if a != b {
			moved++
			if b != "db-e" {
				panic("a key moved between old servers")
			}
		}
		if fnv1a(key)%4 != fnv1a(key)%5 {
			modMoved++
		}
	}
	if moved < 1000 || moved > 3500 {
		panic(fmt.Sprint("ring moved ", moved))
	}
	if modMoved < 7000 {
		panic(fmt.Sprint("mod moved ", modMoved))
	}
	for n, c := range load {
		if c < 1200 || c > 2800 {
			panic(fmt.Sprint(n, " has ", c))
		}
	}
	fmt.Println("ok")
}
```

```java
import java.util.*;

public class Main {
    static long fnv1a(String s) {
        long h = 2166136261L;
        for (byte b : s.getBytes(java.nio.charset.StandardCharsets.UTF_8)) {
            h ^= (b & 0xff);
            h = (h * 16777619L) & 0xffffffffL;
        }
        return h;
    }

    static class Ring {
        final TreeMap<Long, String> points = new TreeMap<>();

        Ring(List<String> nodes, int vnodes) {
            for (String n : nodes)
                for (int i = 0; i < vnodes; i++) points.put(fnv1a(n + "#" + i), n);
        }

        String node(String key) {
            Map.Entry<Long, String> e = points.ceilingEntry(fnv1a(key));
            return (e != null ? e : points.firstEntry()).getValue(); // wrap around
        }
    }

    static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError(what);
    }

    public static void main(String[] args) {
        List<String> nodes = List.of("db-a", "db-b", "db-c", "db-d");
        Ring before = new Ring(nodes, 100);
        List<String> more = new ArrayList<>(nodes);
        more.add("db-e");
        Ring after = new Ring(more, 100);
        int moved = 0, modMoved = 0;
        Map<String, Integer> load = new HashMap<>();
        for (int i = 0; i < 10000; i++) {
            String key = "user:" + i;
            String a = before.node(key), b = after.node(key);
            load.merge(b, 1, Integer::sum);
            if (!a.equals(b)) {
                moved++;
                check(b.equals("db-e"), "a key moved between old servers");
            }
            if (fnv1a(key) % 4 != fnv1a(key) % 5) modMoved++;
        }
        check(moved >= 1000 && moved <= 3500, "ring moved " + moved);
        check(modMoved >= 7000, "mod moved " + modMoved);
        for (var e : load.entrySet()) check(e.getValue() >= 1200 && e.getValue() <= 2800, e.toString());
        System.out.println("ok");
    }
}
```

```python
import bisect


def fnv1a(s: str) -> int:
    h = 2166136261
    for b in s.encode():
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h


class Ring:
    def __init__(self, nodes: list[str], vnodes: int) -> None:
        points = sorted((fnv1a(f"{n}#{i}"), n) for n in nodes for i in range(vnodes))
        self.hashes = [h for h, _ in points]
        self.nodes = [n for _, n in points]

    def node(self, key: str) -> str:
        i = bisect.bisect_left(self.hashes, fnv1a(key))
        return self.nodes[i % len(self.nodes)]  # wrap around


nodes = ["db-a", "db-b", "db-c", "db-d"]
before, after = Ring(nodes, 100), Ring(nodes + ["db-e"], 100)
moved = mod_moved = 0
load: dict[str, int] = {}
for i in range(10000):
    key = f"user:{i}"
    a, b = before.node(key), after.node(key)
    load[b] = load.get(b, 0) + 1
    if a != b:
        moved += 1
        assert b == "db-e", "a key moved between old servers"
    if fnv1a(key) % 4 != fnv1a(key) % 5:
        mod_moved += 1
assert 1000 <= moved <= 3500, moved
assert mod_moved >= 7000, mod_moved
assert all(1200 <= c <= 2800 for c in load.values()), load
print("ok")
```

```javascript
function fnv1a(s) {
  let h = 2166136261;
  for (const b of new TextEncoder().encode(s)) {
    h ^= b;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

class Ring {
  constructor(nodes, vnodes) {
    this.points = [];
    for (const n of nodes) for (let i = 0; i < vnodes; i++) this.points.push([fnv1a(`${n}#${i}`), n]);
    this.points.sort((x, y) => x[0] - y[0]);
  }
  node(key) {
    const h = fnv1a(key);
    let lo = 0, hi = this.points.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.points[mid][0] < h) lo = mid + 1; else hi = mid;
    }
    return this.points[lo % this.points.length][1]; // wrap around
  }
}

const check = (ok, what) => { if (!ok) throw new Error(what); };
const nodes = ['db-a', 'db-b', 'db-c', 'db-d'];
const before = new Ring(nodes, 100), after = new Ring([...nodes, 'db-e'], 100);
let moved = 0, modMoved = 0;
const load = {};
for (let i = 0; i < 10000; i++) {
  const key = `user:${i}`;
  const a = before.node(key), b = after.node(key);
  load[b] = (load[b] ?? 0) + 1;
  if (a !== b) {
    moved++;
    check(b === 'db-e', 'a key moved between old servers');
  }
  if (fnv1a(key) % 4 !== fnv1a(key) % 5) modMoved++;
}
check(moved >= 1000 && moved <= 3500, `ring moved ${moved}`);
check(modMoved >= 7000, `mod moved ${modMoved}`);
for (const [n, c] of Object.entries(load)) check(c >= 1200 && c <= 2800, `${n} has ${c}`);
console.log('ok');
```

## Data replication

To keep data available and durable, a key is stored on several nodes: the first `N` **distinct** physical nodes clockwise from its position, where `N` is the replication factor, the number of copies. (Skipping virtual nodes that belong to a physical node already chosen keeps two copies from landing on one machine.) When a node fails, its keys are already on the next nodes. Amazon's Dynamo paper describes this: "Each data item is replicated at N hosts, where N is a parameter configured 'per-instance'" ([Dynamo paper](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf)). In eventually consistent systems the copies are made asynchronously.

## Advantages

- Scaling up and down is predictable: adding or removing a node moves only about its share of keys.
- Partitioning and replication across nodes follow from one simple rule.
- It makes systems easier to scale and keep available.
- With virtual nodes, load is spread evenly, reducing hot spots.

## Disadvantages

- More complicated than `mod n`.
- **Cascading failures:** without virtual nodes, a failed node's whole load goes to its one neighbour, which may then fail too, and so on around the ring. Virtual nodes spread the load and reduce this risk.
- **Load can still be uneven.** The ring balances numbers of keys, not traffic: one very popular key still lands on one node. Hot keys need splitting or caching ([sharding](/learn/system-design/sharding)).
- **Moving keys is costly when nodes fail only briefly:** a node that drops out and returns causes its keys to move away and back.

## Examples

- Data partitioning in [Apache Cassandra](https://cassandra.apache.org/): "Cassandra achieves horizontal scalability by partitioning all data stored in the system using a hash function" ([Cassandra docs](https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html)).
- Amazon's Dynamo, the 2007 key-value store behind Amazon's shopping cart, which inspired Cassandra and, in name, [Amazon DynamoDB](https://aws.amazon.com/dynamodb/). DynamoDB is a different system, but it also spreads data across storage hosts by hashing the partition key.
- memcached and Redis client libraries, CDNs choosing a cache server for each URL, and load balancers that keep a user on the same backend.

Alternatives exist: **rendezvous (highest random weight) hashing** gives the same minimal movement without a ring, and **jump consistent hash** is fast and needs no memory when servers are numbered and only added at the end. The [consistent hashing deep dive](/learn/distributed-systems/consistent-hashing) goes further.

## Questions interviewers ask

1. **Why not use hash mod n?** Changing n moves most keys (about 80% going from 4 to 5 servers), which empties caches and forces huge data moves.
2. **How many keys move when you add a node to a consistent hash ring?** About K/N, close to the new node's fair share, all of them to the new node.
3. **What are virtual nodes for?** Many positions per node even out the load and spread a failed node's keys across all the others.
4. **How do you replicate data on a ring?** Store each key on the next N distinct physical nodes clockwise.
5. **Does consistent hashing fix a hot key?** No: it balances keys, not traffic.

## Sources

- Karger et al., [Consistent Hashing and Random Trees](https://dl.acm.org/doi/10.1145/258533.258660), STOC 1997
- DeCandia et al., [Dynamo: Amazon's Highly Available Key-value Store](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf), SOSP 2007
- Apache Cassandra, [Dynamo architecture](https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html)
- Measurement: the script above, Python 3.14.3, 7 December 2026
