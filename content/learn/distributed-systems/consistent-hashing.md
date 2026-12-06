---
title: 'Consistent Hashing: Distributing Data with Minimal Disruption'
summary: >-
  Why hash mod N breaks when servers change, how the hash ring and virtual nodes
  fix it, replicas on the ring, and the alternatives: rendezvous, jump hash,
  Maglev, bounded loads and fixed hash slots.
status: published
updated: '2026-12-06'
level: intermediate
---

# Consistent Hashing: Distributing Data with Minimal Disruption

## The problem with hash mod N

A cache cluster has three servers. To find a key's server you compute `hash(key) % 3`. It's fast, even and stateless, until you add a fourth server. Now it's `hash(key) % 4`, and about 75% of keys map to a different server. The cache is suddenly mostly empty, every miss goes to the database, and the database falls over during what should have been a routine capacity increase. Removing a failed server does the same.

**Consistent hashing** maps keys so that when the number of servers changes from N to N+1, only about 1/(N+1) of the keys move, which is the minimum possible. It was introduced by Karger and colleagues at MIT in 1997 for distributed web caching (and became the basis of Akamai's CDN), then spread through peer-to-peer systems like Chord and into Amazon's Dynamo, Cassandra, Riak and countless load balancers.

## The hash ring

Hash both servers and keys onto the same circular range (say 0 to 2³²−1). A key belongs to the first server found going clockwise from the key's position:

![Flowchart: nodes A, B and C sit at positions 10, 40 and 75 on a ring; node B owns keys from 11 to 40, C from 41 to 75, and A from 76 round through 10; a key hashing to 23 goes to B, and one hashing to 88 wraps around to A](/diagrams/consistent-hashing/ring.svg)

When a server joins, it takes over only the keys between itself and its predecessor. When one leaves, only its keys move, to its successor:

![Flowchart: adding node D at position 60 moves only keys 41 to 60 from C to D, about a fifth of the keys in this example, while everything else stays; with 200 virtual nodes per server D takes small slices from every server; by comparison, going from 3 to 4 servers with hash mod N moves about 75% of keys](/diagrams/consistent-hashing/add-node.svg)

Lookup is a binary search over the sorted positions. The code below also places each server at many points (virtual nodes, explained in the next section). The tests spread 10,000 keys over three servers with 100 points each, check no server gets wildly more than its share, then add a fourth server and check that every key that moved went to the new server, and that only about a quarter moved.


```go
package main

import (
	"fmt"
	"hash/crc32"
	"slices"
	"sort"
)

type Ring struct {
	points []uint32          // sorted positions
	owner  map[uint32]string // position -> server
}

// Add places server at vnodes positions, hashing "server#0", "server#1", …
func (r *Ring) Add(server string, vnodes int) {
	for i := range vnodes {
		h := crc32.ChecksumIEEE([]byte(fmt.Sprint(server, "#", i)))
		r.owner[h] = server
		r.points = append(r.points, h)
	}
	slices.Sort(r.points)
}

// Lookup finds the first position at or after the key's hash, wrapping around.
func (r *Ring) Lookup(key string) string {
	h := crc32.ChecksumIEEE([]byte(key))
	i := sort.Search(len(r.points), func(i int) bool { return r.points[i] >= h })
	if i == len(r.points) {
		i = 0 // wrap around to the first point
	}
	return r.owner[r.points[i]]
}

// --- tests ---
func main() {
	r := &Ring{owner: map[uint32]string{}}
	for _, s := range []string{"a", "b", "c"} {
		r.Add(s, 100)
	}
	before, count := map[string]string{}, map[string]int{}
	for i := range 10_000 {
		k := fmt.Sprint("key-", i)
		before[k] = r.Lookup(k)
		count[before[k]]++
	}
	for s, n := range count {
		if n < 2_000 || n > 4_700 {
			panic(fmt.Sprint("uneven: ", s, n))
		}
	}
	r.Add("d", 100)
	moved := 0
	for k, was := range before {
		if now := r.Lookup(k); now != was {
			if now != "d" {
				panic("keys only ever move to the new server")
			}
			moved++
		}
	}
	if moved < 1_500 || moved > 3_500 {
		panic(fmt.Sprint("about a quarter should move: ", moved))
	}
	fmt.Println("ok")
}
```

```java
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.zip.CRC32;

class Ring {
    private final TreeMap<Long, String> owner = new TreeMap<>(); // sorted position -> server

    static long hash(String s) {
        CRC32 c = new CRC32();
        c.update(s.getBytes(StandardCharsets.UTF_8));
        return c.getValue();
    }

    /** Places server at vnodes positions, hashing "server#0", "server#1", … */
    void add(String server, int vnodes) {
        for (int i = 0; i < vnodes; i++) owner.put(hash(server + "#" + i), server);
    }

    /** Finds the first position at or after the key's hash, wrapping around. */
    String lookup(String key) {
        Map.Entry<Long, String> e = owner.ceilingEntry(hash(key));
        return (e != null ? e : owner.firstEntry()).getValue(); // wrap around to the first point
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Ring r = new Ring();
        for (String s : List.of("a", "b", "c")) r.add(s, 100);
        Map<String, String> before = new HashMap<>();
        Map<String, Integer> count = new HashMap<>();
        for (int i = 0; i < 10_000; i++) {
            String k = "key-" + i, s = r.lookup(k);
            before.put(k, s);
            count.merge(s, 1, Integer::sum);
        }
        count.forEach((s, n) -> { if (n < 2_000 || n > 4_700) throw new RuntimeException("uneven: " + s + " " + n); });
        r.add("d", 100);
        int moved = 0;
        for (var e : before.entrySet()) {
            String now = r.lookup(e.getKey());
            if (!now.equals(e.getValue())) {
                if (!now.equals("d")) throw new RuntimeException("keys only ever move to the new server");
                moved++;
            }
        }
        if (moved < 1_500 || moved > 3_500) throw new RuntimeException("about a quarter should move: " + moved);
        System.out.println("ok");
    }
}
```

```python
import bisect
import zlib


class Ring:
    def __init__(self):
        self.points = []  # sorted positions
        self.owner = {}   # position -> server

    def add(self, server, vnodes):
        """Places server at vnodes positions, hashing "server#0", "server#1", …"""
        for i in range(vnodes):
            h = zlib.crc32(f"{server}#{i}".encode())
            self.owner[h] = server
            bisect.insort(self.points, h)

    def lookup(self, key):
        """Finds the first position at or after the key's hash, wrapping around."""
        h = zlib.crc32(key.encode())
        i = bisect.bisect_left(self.points, h)
        if i == len(self.points):
            i = 0  # wrap around to the first point
        return self.owner[self.points[i]]

# --- tests ---
r = Ring()
for s in "abc":
    r.add(s, 100)
keys = [f"key-{i}" for i in range(10_000)]
before = {k: r.lookup(k) for k in keys}
for s in "abc":
    assert 2_000 <= list(before.values()).count(s) <= 4_700, s
r.add("d", 100)
moved = [k for k in keys if r.lookup(k) != before[k]]
assert all(r.lookup(k) == "d" for k in moved), "keys only ever move to the new server"
assert 1_500 <= len(moved) <= 3_500, len(moved)
print("ok")
```

```javascript
import { crc32 } from 'node:zlib';

class Ring {
  points = []; // sorted positions
  owner = new Map(); // position -> server

  // Places server at vnodes positions, hashing "server#0", "server#1", …
  add(server, vnodes) {
    for (let i = 0; i < vnodes; i++) {
      const h = crc32(`${server}#${i}`);
      this.owner.set(h, server);
      this.points.push(h);
    }
    this.points.sort((a, b) => a - b);
  }

  // Finds the first position at or after the key's hash, wrapping around.
  lookup(key) {
    const h = crc32(key);
    let lo = 0, hi = this.points.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.points[mid] < h) lo = mid + 1;
      else hi = mid;
    }
    return this.owner.get(this.points[lo === this.points.length ? 0 : lo]); // wrap around to the first point
  }
}

// --- tests ---
const r = new Ring();
for (const s of ['a', 'b', 'c']) r.add(s, 100);
const keys = Array.from({ length: 10_000 }, (_, i) => `key-${i}`);
const before = new Map(keys.map((k) => [k, r.lookup(k)]));
for (const s of ['a', 'b', 'c']) {
  const n = [...before.values()].filter((v) => v === s).length;
  if (n < 2_000 || n > 4_700) throw new Error(`uneven: ${s} ${n}`);
}
r.add('d', 100);
const moved = keys.filter((k) => r.lookup(k) !== before.get(k));
if (!moved.every((k) => r.lookup(k) === 'd')) throw new Error('keys only ever move to the new server');
if (moved.length < 1_500 || moved.length > 3_500) throw new Error(`about a quarter should move: ${moved.length}`);
console.log('ok');
```

## Virtual nodes

With one position per server, the ring is lumpy. Random positions give some servers arcs several times larger than others, and when a server leaves, its whole load lands on a single neighbour.

**Virtual nodes** fix both. Each server is placed at many positions, hashing `"server-a#0"`, `"server-a#1"` and so on, typically 100 to 256 of them. Each server then owns many small arcs scattered around the ring, so load evens out, and a departing server's keys spread across all the others. Virtual nodes also let you weight servers: give a machine with twice the capacity twice as many points.

The cost is a larger lookup table and more metadata to share, which is negligible for hundreds of servers.

## Replicas on the ring

To store each key on several servers, walk clockwise from the key and take the first *R* distinct physical servers, skipping extra virtual nodes of a server you've already chosen. Dynamo and Cassandra do this, and Cassandra can also skip servers in the same rack or zone so replicas don't fail together. See [replication](/learn/distributed-systems/replication-strategies).

## Alternatives

| Algorithm | How | Strengths | Limits |
|---|---|---|---|
| Ring with virtual nodes | Clockwise successor on a hash ring | Well understood, arbitrary servers, easy replicas | Memory for points, imperfect balance |
| Rendezvous (highest random weight) | Score every server with `hash(key, server)`, pick the highest | No ring, perfect minimal movement, simple, easy weighting | Each lookup scores every server: fine for tens or hundreds |
| Jump consistent hash (Google, 2014) | A few lines of arithmetic map a key to bucket 0..N−1 | No memory, very fast, very even | Servers must be numbered; you can only add or remove the last |
| Maglev hashing (Google, 2016) | Builds a fixed-size lookup table from per-server preferences | Fast, even, constant-time lookups; built for load balancers | Slightly more movement than the minimum |
| Bounded-load consistent hashing (Google, 2016) | A ring where a server above its capacity cap passes keys on to the next | Caps hot spots | Somewhat more movement when loads shift |
| Fixed hash slots | Hash to one of many fixed slots (Redis Cluster's 16,384); a table maps slots to servers | Explicit, controllable moves; simple clients | Needs a table that's kept up to date |

Fixed slots are what many databases actually use: they give consistent hashing's minimal movement while letting operators decide exactly which slots move, and when. See [partitioning and sharding](/learn/distributed-systems/partitioning-sharding).

## Where it's used

- **Caches**: client libraries for memcached (ketama hashing), Envoy's ring-hash and Maglev load balancing policies, nginx's `hash … consistent`.
- **Databases**: Cassandra and ScyllaDB token rings, DynamoDB's partitioning, Riak.
- **Load balancers**: sticky routing of a user or connection to the same backend while backends come and go, as in Google's Maglev and Envoy.
- **Distributed systems in general**: assigning work items, shards or tenants to workers.

## Limits to remember

- **Hot keys** still overload one server. Consistent hashing spreads keys, not load per key. Cache, replicate or split hot keys.
- **Membership must agree.** Clients with different server lists route the same key to different servers. Spread membership through gossip or a coordination service, and tolerate brief disagreement (see [gossip](/learn/distributed-systems/gossip-protocols)).
- **Moving keys still costs.** Fewer keys move, but they still move: cold caches, data transfer and rebalancing load. Add capacity before you need it.

## Key takeaways

- `hash mod N` moves most keys when N changes. Consistent hashing moves only about 1/N.
- On a ring, keys go to the next server clockwise. Virtual nodes even out load and spread the impact of changes.
- Replicas are the next distinct servers clockwise, preferably in different zones.
- Rendezvous, jump hash, Maglev and fixed slots are alternatives with different trade-offs in memory, speed and control.
- It balances keys, not hot keys, and depends on agreed membership.

## Questions interviewers ask

1. **Going from 10 to 11 cache servers with `hash % N`, roughly what share of keys move? With consistent hashing?** About 91% versus about 9%.
2. **Why do virtual nodes make removing a server gentler?** Its many small arcs are spread across all servers, so its load divides among them instead of landing on one neighbour.
3. **How would you send twice as many keys to a bigger server?** Give it twice as many virtual nodes, or a higher weight in rendezvous hashing.
4. **When would you prefer jump hash over a ring?** For numbered shards that grow at the end, such as data partitions, where no memory and perfect balance matter more than removing arbitrary servers.
5. **One key gets 30% of all traffic. Does consistent hashing help?** No. Cache it closer to clients, replicate it to several servers, or split the key.
