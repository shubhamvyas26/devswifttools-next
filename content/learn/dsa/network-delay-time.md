---
title: Network Delay Time
summary: >-
  How long until a signal sent from one node reaches every node, when
  each link takes a different time? Bellman-Ford, which relaxes every
  edge until nothing improves, then Dijkstra's algorithm with a min-heap,
  the shortest-path method behind routing and maps.
status: published
updated: '2026-12-07'
level: advanced
---
## Understanding the problem

A network has `n` nodes, numbered 1 to `n`. Each entry `[u, v, w]` in `times` is a **directed** link: a signal sent from `u` reaches `v` after `w` time units. A signal is sent from node `k`. Return how long it takes for **every** node to receive it, or −1 if some node never does.

A node receives the signal at the time of its **shortest path** from `k`, and everyone has it once the farthest node does. So the answer is the largest shortest-path distance from `k`.

For `times = [[2, 1, 1], [2, 3, 1], [3, 4, 1]]`, `n = 4`, `k = 2`: node 2 reaches 1 and 3 at time 1, and 3 reaches 4 at time 2. The answer is 2.

Breadth-first search finds shortest paths only when every edge costs the same. Here they differ: in `[[1, 2, 1], [2, 3, 2], [1, 3, 4]]` from node 1, the direct link to 3 costs 4, but going through 2 costs 1 + 2 = 3.

### What the limits tell us

Up to 100 nodes and 6,000 links, each taking 0 to 100 units. No negative times. That last fact is what lets Dijkstra's algorithm work. With so few nodes, the slower Bellman-Ford also passes.

## Approach 1: Bellman-Ford

### Intuition

Start with distance 0 for `k` and "infinity" for everyone else. **Relaxing** a link `u → v` with time `w` means: if going through `u` is quicker than what `v` has, update `v` to `dist[u] + w`.

A shortest path visits each node at most once, so it uses at most n − 1 links. After one pass relaxing every link, all shortest paths with one link are correct; after two passes, all with two links; after n − 1 passes, all of them. Stop early if a pass changes nothing.


```go
package main

import (
	"fmt"
	"math"
)

func networkDelayTime(times [][]int, n, k int) int {
	dist := make([]int, n+1)
	for i := range dist {
		dist[i] = math.MaxInt
	}
	dist[k] = 0
	for range n - 1 {
		changed := false
		for _, t := range times {
			u, v, w := t[0], t[1], t[2]
			if dist[u] != math.MaxInt && dist[u]+w < dist[v] {
				dist[v] = dist[u] + w
				changed = true
			}
		}
		if !changed {
			break
		}
	}
	best := 0
	for _, d := range dist[1:] {
		if d == math.MaxInt {
			return -1
		}
		best = max(best, d)
	}
	return best
}

// --- tests ---
func main() {
	cases := []struct {
		times   [][]int
		n, k, w int
	}{
		{[][]int{{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2, 2},
		{[][]int{{1, 2, 1}}, 2, 1, 1},
		{[][]int{{1, 2, 1}}, 2, 2, -1},
		{[][]int{{1, 2, 1}, {2, 3, 2}, {1, 3, 4}}, 3, 1, 3},
		{[][]int{{1, 2, 1}, {2, 1, 3}}, 2, 2, 3},
		{[][]int{}, 1, 1, 0},
		{[][]int{{1, 2, 0}, {2, 3, 0}}, 3, 1, 0},
	}
	for _, c := range cases {
		if got := networkDelayTime(c.times, c.n, c.k); got != c.w {
			panic(fmt.Sprint(c.times, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function networkDelayTime(times, n, k) {
  const dist = new Array(n + 1).fill(Infinity);
  dist[k] = 0;
  for (let pass = 0; pass < n - 1; pass++) {
    let changed = false;
    for (const [u, v, w] of times) {
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        changed = true;
      }
    }
    if (!changed) break;
  }
  const best = Math.max(...dist.slice(1));
  return best === Infinity ? -1 : best;
}

// --- tests ---
const cases = [
  [[[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2, 2], [[[1, 2, 1]], 2, 1, 1], [[[1, 2, 1]], 2, 2, -1],
  [[[1, 2, 1], [2, 3, 2], [1, 3, 4]], 3, 1, 3], [[[1, 2, 1], [2, 1, 3]], 2, 2, 3], [[], 1, 1, 0],
  [[[1, 2, 0], [2, 3, 0]], 3, 1, 0],
];
for (const [times, n, k, want] of cases) {
  const got = networkDelayTime(times, n, k);
  if (got !== want) throw new Error(`${JSON.stringify(times)}: got ${got}`);
}
console.log('ok');
```

```python
import math


def network_delay_time(times, n, k):
    dist = [math.inf] * (n + 1)
    dist[k] = 0
    for _ in range(n - 1):
        changed = False
        for u, v, w in times:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                changed = True
        if not changed:
            break
    best = max(dist[1:])
    return -1 if best == math.inf else best

# --- tests ---
CASES = [
    ([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2, 2), ([[1, 2, 1]], 2, 1, 1), ([[1, 2, 1]], 2, 2, -1),
    ([[1, 2, 1], [2, 3, 2], [1, 3, 4]], 3, 1, 3), ([[1, 2, 1], [2, 1, 3]], 2, 2, 3), ([], 1, 1, 0),
    ([[1, 2, 0], [2, 3, 0]], 3, 1, 0),
]
for times, n, k, want in CASES:
    assert network_delay_time(times, n, k) == want, times
print("ok")
```

```java
import java.util.Arrays;

class Solution {
    int networkDelayTime(int[][] times, int n, int k) {
        long[] dist = new long[n + 1];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[k] = 0;
        for (int pass = 0; pass < n - 1; pass++) {
            boolean changed = false;
            for (int[] t : times) {
                if (dist[t[0]] != Long.MAX_VALUE && dist[t[0]] + t[2] < dist[t[1]]) {
                    dist[t[1]] = dist[t[0]] + t[2];
                    changed = true;
                }
            }
            if (!changed) break;
        }
        long best = 0;
        for (int i = 1; i <= n; i++) {
            if (dist[i] == Long.MAX_VALUE) return -1;
            best = Math.max(best, dist[i]);
        }
        return (int) best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {new int[][] {{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2, 2}, {new int[][] {{1, 2, 1}}, 2, 1, 1},
            {new int[][] {{1, 2, 1}}, 2, 2, -1}, {new int[][] {{1, 2, 1}, {2, 3, 2}, {1, 3, 4}}, 3, 1, 3},
            {new int[][] {{1, 2, 1}, {2, 1, 3}}, 2, 2, 3}, {new int[][] {}, 1, 1, 0},
            {new int[][] {{1, 2, 0}, {2, 3, 0}}, 3, 1, 0},
        };
        for (Object[] c : cases) {
            int got = new Solution().networkDelayTime((int[][]) c[0], (int) c[1], (int) c[2]);
            if (got != (int) c[3]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

The Go and Java tabs check that `dist[u]` isn't "infinity" before adding to it: their stand-in for infinity is the largest integer, and adding to it overflows into a negative number that looks like a very short path. Python's `math.inf` and JavaScript's `Infinity` stay infinite when added to.

### Complexity

Up to n − 1 passes over E links: O(V · E) time, 600,000 steps at the limits. O(V) space. Its strength is that it also works with **negative** link times, where Dijkstra fails, and an n-th pass that still changes something reveals a negative cycle.

## Approach 2: Dijkstra's algorithm

### Intuition

With no negative times, there's a better order. Keep a **min-heap** of `(distance, node)` candidates, starting with `(0, k)`. Repeatedly pop the closest candidate. The first time a node is popped, its distance is **final**: every other route to it would pass through some node that is already at least as far away, and adding non-negative times can't make that shorter. Then relax its outgoing links, pushing any improved neighbour.

A node can be pushed several times as better routes appear. Instead of updating entries in the heap, skip a popped entry if the node is already finished: this "lazy deletion" is the usual way to write Dijkstra with a library heap.

Since the signal reaches nodes in order of distance, the last node finished has the largest distance: that's the answer, provided all `n` nodes were reached.

### Algorithm

1. Build the adjacency list `u → [(v, w)]`.
2. Push `(0, k)`. Keep `dist`, a map of finished nodes.
3. While the heap isn't empty: pop `(d, u)`. If `u` is finished, skip it. Otherwise set `dist[u] = d` and push `(d + w, v)` for each link `u → v` whose `v` isn't finished.
4. If `dist` has `n` nodes, return the largest distance; otherwise return −1.


```go
package main

import (
	"container/heap"
	"fmt"
)

type item struct{ dist, node int }

// pq is a min-heap of items ordered by dist.
type pq []item

func (h pq) Len() int           { return len(h) }
func (h pq) Less(i, j int) bool { return h[i].dist < h[j].dist }
func (h pq) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *pq) Push(x any)        { *h = append(*h, x.(item)) }
func (h *pq) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

func networkDelayTime(times [][]int, n, k int) int {
	graph := make([][][2]int, n+1)
	for _, t := range times {
		graph[t[0]] = append(graph[t[0]], [2]int{t[1], t[2]})
	}
	dist := map[int]int{}
	h := &pq{{0, k}}
	last := 0
	for h.Len() > 0 {
		it := heap.Pop(h).(item)
		if _, done := dist[it.node]; done {
			continue
		}
		dist[it.node] = it.dist
		last = it.dist
		for _, e := range graph[it.node] {
			if _, done := dist[e[0]]; !done {
				heap.Push(h, item{it.dist + e[1], e[0]})
			}
		}
	}
	if len(dist) < n {
		return -1
	}
	return last
}

// --- tests ---
func main() {
	cases := []struct {
		times   [][]int
		n, k, w int
	}{
		{[][]int{{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2, 2},
		{[][]int{{1, 2, 1}}, 2, 1, 1},
		{[][]int{{1, 2, 1}}, 2, 2, -1},
		{[][]int{{1, 2, 1}, {2, 3, 2}, {1, 3, 4}}, 3, 1, 3},
		{[][]int{{1, 2, 1}, {2, 1, 3}}, 2, 2, 3},
		{[][]int{}, 1, 1, 0},
		{[][]int{{1, 2, 0}, {2, 3, 0}}, 3, 1, 0},
	}
	for _, c := range cases {
		if got := networkDelayTime(c.times, c.n, c.k); got != c.w {
			panic(fmt.Sprint(c.times, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
// A binary min-heap of [dist, node] pairs, ordered by dist.
class MinHeap {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(x) {
    const a = this.a;
    a.push(x);
    for (let i = a.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (l + 1 < a.length && a[l + 1][0] < a[m][0]) m = l + 1;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

function networkDelayTime(times, n, k) {
  const graph = Array.from({ length: n + 1 }, () => []);
  for (const [u, v, w] of times) graph[u].push([v, w]);
  const dist = new Map();
  const heap = new MinHeap();
  heap.push([0, k]);
  let last = 0;
  while (heap.size) {
    const [d, u] = heap.pop();
    if (dist.has(u)) continue;
    dist.set(u, d);
    last = d;
    for (const [v, w] of graph[u]) if (!dist.has(v)) heap.push([d + w, v]);
  }
  return dist.size === n ? last : -1;
}

// --- tests ---
const cases = [
  [[[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2, 2], [[[1, 2, 1]], 2, 1, 1], [[[1, 2, 1]], 2, 2, -1],
  [[[1, 2, 1], [2, 3, 2], [1, 3, 4]], 3, 1, 3], [[[1, 2, 1], [2, 1, 3]], 2, 2, 3], [[], 1, 1, 0],
  [[[1, 2, 0], [2, 3, 0]], 3, 1, 0],
];
for (const [times, n, k, want] of cases) {
  const got = networkDelayTime(times, n, k);
  if (got !== want) throw new Error(`${JSON.stringify(times)}: got ${got}`);
}
console.log('ok');
```

```python
import heapq


def network_delay_time(times, n, k):
    graph = [[] for _ in range(n + 1)]
    for u, v, w in times:
        graph[u].append((v, w))
    dist = {}
    heap = [(0, k)]
    while heap:
        d, u = heapq.heappop(heap)
        if u in dist:
            continue
        dist[u] = d
        for v, w in graph[u]:
            if v not in dist:
                heapq.heappush(heap, (d + w, v))
    return max(dist.values()) if len(dist) == n else -1

# --- tests ---
CASES = [
    ([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2, 2), ([[1, 2, 1]], 2, 1, 1), ([[1, 2, 1]], 2, 2, -1),
    ([[1, 2, 1], [2, 3, 2], [1, 3, 4]], 3, 1, 3), ([[1, 2, 1], [2, 1, 3]], 2, 2, 3), ([], 1, 1, 0),
    ([[1, 2, 0], [2, 3, 0]], 3, 1, 0),
]
for times, n, k, want in CASES:
    assert network_delay_time(times, n, k) == want, times
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

class Solution {
    int networkDelayTime(int[][] times, int n, int k) {
        List<List<int[]>> graph = new ArrayList<>();
        for (int i = 0; i <= n; i++) graph.add(new ArrayList<>());
        for (int[] t : times) graph.get(t[0]).add(new int[] {t[1], t[2]});
        Map<Integer, Integer> dist = new HashMap<>();
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        heap.add(new int[] {0, k});
        int last = 0;
        while (!heap.isEmpty()) {
            int[] top = heap.poll();
            int d = top[0], u = top[1];
            if (dist.containsKey(u)) continue;
            dist.put(u, d);
            last = d;
            for (int[] e : graph.get(u)) {
                if (!dist.containsKey(e[0])) heap.add(new int[] {d + e[1], e[0]});
            }
        }
        return dist.size() == n ? last : -1;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Object[][] cases = {
            {new int[][] {{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2, 2}, {new int[][] {{1, 2, 1}}, 2, 1, 1},
            {new int[][] {{1, 2, 1}}, 2, 2, -1}, {new int[][] {{1, 2, 1}, {2, 3, 2}, {1, 3, 4}}, 3, 1, 3},
            {new int[][] {{1, 2, 1}, {2, 1, 3}}, 2, 2, 3}, {new int[][] {}, 1, 1, 0},
            {new int[][] {{1, 2, 0}, {2, 3, 0}}, 3, 1, 0},
        };
        for (Object[] c : cases) {
            int got = new Solution().networkDelayTime((int[][]) c[0], (int) c[1], (int) c[2]);
            if (got != (int) c[3]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

![Graph: from node 1, the link to node 2 takes 1 and the link from 2 to 3 takes 2, so node 3 is reached at time 3; the direct link from 1 to 3 takes 4, so its heap entry is stale and skipped; the answer is 3](/diagrams/dsa/network-delay-time.svg)

### Walkthrough on the example

`times = [[1, 2, 1], [2, 3, 2], [1, 3, 4]]`, `k = 1`:

| Pop | Finished? | Set `dist` | Pushed | Heap after |
|---|---|---|---|---|
| (0, 1) | no | 1 → 0 | (1, 2), (4, 3) | (1, 2), (4, 3) |
| (1, 2) | no | 2 → 1 | (3, 3) | (3, 3), (4, 3) |
| (3, 3) | no | 3 → 3 | — | (4, 3) |
| (4, 3) | yes: skip | | | empty |

All 3 nodes finished; the last distance set is 3, the answer. The stale entry `(4, 3)`, the slower direct link, was skipped.

### How the code works

Line numbers are from the Python tab.

Lines 5 to 7 build the adjacency list. Line 8 holds the finished distances and line 9 starts the heap at `k`. Line 11 pops the closest candidate; tuples compare by distance first. Lines 12 and 13 skip a node that was already finished by a shorter route. Line 14 makes its distance final. Lines 15 to 17 push each unfinished neighbour with the distance through `u`. Line 18 returns the largest distance if every node was reached.

### Complexity

Each link can push one entry, so the heap handles up to E entries, each push and pop O(log E): O(E log E) time, which is O(E log V) since E ≤ V². O(V + E) space for the graph and heap.

## Which one to use

Dijkstra's algorithm with a heap whenever link costs are non-negative, which covers road maps, network latency and most real routing. Use Bellman-Ford when costs can be negative, or when the question limits the number of links used (Cheapest Flights Within K Stops).

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Breadth-first search | O(V + E) | O(V) | only when all costs are equal |
| Bellman-Ford | O(V · E) | O(V) | negative costs; a limit on hops |
| Dijkstra with a heap | O(E log V) | O(V + E) | the answer to give |

## Questions interviewers ask

- **Why can't you use plain breadth-first search?** It minimises the number of links, not their total time.
- **Why does Dijkstra fail with negative costs?** A node finished early could later be reached more cheaply through a negative link.
- **Why skip nodes that are already finished?** The heap can hold stale, longer entries for them; this is lazy deletion.
- **How do you recover the actual path?** Record each node's predecessor when its distance improves, then walk back.
- **What if only one destination matters?** Stop as soon as that node is popped.
