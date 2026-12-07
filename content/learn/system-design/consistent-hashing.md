---
title: Consistent hashing
summary: >-
  Why hash-mod-n reshuffles almost every key when a server is added, how
  a hash ring with virtual nodes moves only about 1/n of them, a small
  runnable ring in four languages, and where consistent hashing is used.
status: published
updated: '2026-12-07'
level: intermediate
---
## Adding one cache server emptied the cache

A site spread its cache keys across four memcached servers with `hash(key) % 4`. Traffic grew, so they added a fifth and changed the formula to `% 5`. Instantly, about 80% of keys mapped to a different server than the one holding them. The cache hit rate fell from 95% to under 20%, and the database behind it, sized for 5% of reads, fell over. Adding capacity caused an outage.

## Why mod n reshuffles

With `hash(key) % n`, a key's server depends on `n`. Change `n` from 4 to 5 and a key stays put only if its hash gives the same remainder for both, which is true for about one key in five. So about 80% of keys move, and moving keys in a cache means losing them.

## The ring

Consistent hashing puts both servers and keys on the same circle of hash values (0 to 2³² − 1, wrapping around). A key belongs to the **first server clockwise** from its position.

![Diagram of a hash ring: servers A, B and C sit at points on a circle; keys k1, k2 and k3 each belong to the next server clockwise; adding server D between A and B takes over only the keys between A and D, which used to belong to B, and every other key stays where it was](/diagrams/system-design/hash-ring.svg)

Add a server and it takes over only the keys between it and the server before it. Remove one and only its keys move to the next server. On average, adding a server to `n` moves about `1/(n+1)` of the keys, the minimum possible.

## Virtual nodes

With one point per server, the arcs between servers are uneven, so some servers get far more keys than others, and a removed server dumps its whole load onto one neighbour. The fix is **virtual nodes**: put each server on the ring many times (100 to 200 points, at `hash("db-a#0")`, `hash("db-a#1")` …). Load evens out, and a departing server's keys spread across all the others. A bigger server can simply get more points.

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

## Replication on the ring

To keep `r` copies of each key, store it on the first `r` **distinct** servers clockwise from its position. When a server fails, its keys are already on the next ones. Cassandra and DynamoDB both place replicas this way.

## Where it's used and its limits

- **Used in:** Cassandra and DynamoDB partitioning, memcached and Redis client libraries, CDNs choosing a cache server per URL, load balancers keeping a user on the same backend, Discord and many chat systems routing channels to servers.
- **Still uneven for hot keys:** the ring balances key counts, not traffic. One very popular key still lands on one server; see hot shards in [sharding](/learn/system-design/sharding).
- **Alternatives:** **rendezvous (highest random weight) hashing** gives the same minimal movement without a ring; **jump consistent hash** is fast and memory-free when servers are numbered and only added at the end.

The [consistent hashing deep dive](/learn/distributed-systems/consistent-hashing) goes further into replicas and rebalancing.

## Questions interviewers ask

1. **Why not use hash mod n?** Changing n moves most keys, which empties caches and forces huge data moves.
2. **How many keys move when you add a server to a consistent hash ring of n?** About 1/(n+1) of them, all to the new server.
3. **What are virtual nodes for?** Many points per server even out the load and spread a failed server's keys across all the others.
4. **How do you replicate data on a ring?** Store each key on the next r distinct servers clockwise.
5. **Does consistent hashing fix a hot key?** No; it balances keys, not traffic, so hot keys need splitting or caching.
