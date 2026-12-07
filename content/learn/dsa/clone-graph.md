---
title: Clone Graph
summary: >-
  Make a deep copy of a connected graph that may contain cycles: a
  depth-first copy that records each copied node before visiting its
  neighbours, then the breadth-first version; the map from original to
  copy is what keeps cycles from looping forever.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given a reference to one node of a connected, **undirected** graph. Each node has a value and a list of neighbours. Return a **deep copy**: a new set of nodes with the same values and the same connections, sharing no node with the original.

The tests describe a graph as an adjacency list, where node `i` has value `i` and row `i − 1` lists its neighbours. `[[2, 4], [1, 3], [2, 4], [1, 3]]` is a square:

```text
1 — 2
|   |
4 — 3
```

The function receives node 1 and must return the copy of node 1, from which the whole copied square is reachable. An empty graph is given as no node at all, and the answer is then no node.

### What the limits tell us

Up to 100 nodes, values 1 to 100, no repeated edges and no self-loops. Size isn't the issue; **cycles** are. In the square, 1 leads to 2, 2 leads back to 1, and a naive recursive copy goes round forever. Every node also has to be copied **exactly once**, so that two neighbours of the same node point to the same copy.

## Approach 1: Depth-first copy with a map

### Intuition

Keep a map from each original node to its copy. To clone a node:

1. If it's already in the map, return the existing copy. This stops cycles and makes shared neighbours share one copy.
2. Otherwise make a new node with the same value and put it in the map **before** cloning anything else.
3. Clone each neighbour (recursively) and add the result to the copy's neighbour list.

Step 2's order is the important part. If the map entry were added after the neighbours were cloned, the cycle 1 → 2 → 1 would reach node 1 again before it was recorded and copy it a second time, forever.


```go
package main

import "fmt"

type Node struct {
	Val       int
	Neighbors []*Node
}

func cloneGraph(node *Node) *Node {
	copies := map[*Node]*Node{}
	var clone func(n *Node) *Node
	clone = func(n *Node) *Node {
		if c, ok := copies[n]; ok {
			return c
		}
		c := &Node{Val: n.Val}
		copies[n] = c
		for _, nb := range n.Neighbors {
			c.Neighbors = append(c.Neighbors, clone(nb))
		}
		return c
	}
	if node == nil {
		return nil
	}
	return clone(node)
}

// --- tests ---
func build(adj [][]int) *Node {
	if len(adj) == 0 {
		return nil
	}
	nodes := make([]*Node, len(adj))
	for i := range adj {
		nodes[i] = &Node{Val: i + 1}
	}
	for i, row := range adj {
		for _, v := range row {
			nodes[i].Neighbors = append(nodes[i].Neighbors, nodes[v-1])
		}
	}
	return nodes[0]
}

// collect returns every node reachable from n, indexed by value.
func collect(n *Node, seen map[int]*Node) {
	if n == nil || seen[n.Val] != nil {
		return
	}
	seen[n.Val] = n
	for _, nb := range n.Neighbors {
		collect(nb, seen)
	}
}

func main() {
	for _, adj := range [][][]int{{{2, 4}, {1, 3}, {2, 4}, {1, 3}}, {{}}, {}, {{2}, {1}}, {{2, 3}, {1, 3}, {1, 2}}} {
		orig := build(adj)
		got := cloneGraph(orig)
		a, b := map[int]*Node{}, map[int]*Node{}
		collect(orig, a)
		collect(got, b)
		if len(a) != len(b) {
			panic(fmt.Sprint(adj, " size"))
		}
		for v, n := range a {
			c := b[v]
			if c == nil || c == n || len(c.Neighbors) != len(n.Neighbors) {
				panic(fmt.Sprint(adj, " node ", v))
			}
			for i := range n.Neighbors {
				if c.Neighbors[i].Val != n.Neighbors[i].Val || c.Neighbors[i] != b[n.Neighbors[i].Val] {
					panic(fmt.Sprint(adj, " edge ", v))
				}
			}
		}
	}
	fmt.Println("ok")
}
```

```javascript
class Node {
  constructor(val, neighbors = []) {
    this.val = val;
    this.neighbors = neighbors;
  }
}

function cloneGraph(node) {
  const copies = new Map();
  const clone = (n) => {
    if (copies.has(n)) return copies.get(n);
    const c = new Node(n.val);
    copies.set(n, c);
    for (const nb of n.neighbors) c.neighbors.push(clone(nb));
    return c;
  };
  return node ? clone(node) : null;
}

// --- tests ---
function build(adj) {
  if (!adj.length) return null;
  const nodes = adj.map((_, i) => new Node(i + 1));
  adj.forEach((row, i) => row.forEach((v) => nodes[i].neighbors.push(nodes[v - 1])));
  return nodes[0];
}
function collect(n, seen = new Map()) {
  if (!n || seen.has(n.val)) return seen;
  seen.set(n.val, n);
  for (const nb of n.neighbors) collect(nb, seen);
  return seen;
}
for (const adj of [[[2, 4], [1, 3], [2, 4], [1, 3]], [[]], [], [[2], [1]], [[2, 3], [1, 3], [1, 2]]]) {
  const orig = build(adj);
  const a = collect(orig);
  const b = collect(cloneGraph(orig));
  if (a.size !== b.size) throw new Error(`${JSON.stringify(adj)}: size`);
  for (const [v, n] of a) {
    const c = b.get(v);
    if (!c || c === n || c.neighbors.length !== n.neighbors.length) throw new Error(`node ${v}`);
    n.neighbors.forEach((nb, i) => {
      if (c.neighbors[i] !== b.get(nb.val)) throw new Error(`edge ${v}`);
    });
  }
}
console.log('ok');
```

```python
class Node:
    def __init__(self, val, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []


def clone_graph(node):
    copies = {}

    def clone(n):
        if n in copies:
            return copies[n]
        c = Node(n.val)
        copies[n] = c
        for nb in n.neighbors:
            c.neighbors.append(clone(nb))
        return c

    return clone(node) if node else None

# --- tests ---
def build(adj):
    if not adj:
        return None
    nodes = [Node(i + 1) for i in range(len(adj))]
    for i, row in enumerate(adj):
        nodes[i].neighbors = [nodes[v - 1] for v in row]
    return nodes[0]

def collect(n, seen=None):
    seen = {} if seen is None else seen
    if n is None or n.val in seen:
        return seen
    seen[n.val] = n
    for nb in n.neighbors:
        collect(nb, seen)
    return seen

for adj in ([[2, 4], [1, 3], [2, 4], [1, 3]], [[]], [], [[2], [1]], [[2, 3], [1, 3], [1, 2]]):
    orig = build(adj)
    a, b = collect(orig), collect(clone_graph(orig))
    assert a.keys() == b.keys(), adj
    for v, n in a.items():
        c = b[v]
        assert c is not n, adj
        assert [x.val for x in c.neighbors] == [x.val for x in n.neighbors], adj
        assert all(x is b[x.val] for x in c.neighbors), adj
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Node {
    int val;
    List<Node> neighbors = new ArrayList<>();
    Node(int val) { this.val = val; }
}

class Solution {
    private final Map<Node, Node> copies = new HashMap<>();

    Node cloneGraph(Node node) {
        if (node == null) return null;
        Node existing = copies.get(node);
        if (existing != null) return existing;
        Node c = new Node(node.val);
        copies.put(node, c);
        for (Node nb : node.neighbors) c.neighbors.add(cloneGraph(nb));
        return c;
    }
}

// --- tests ---
class Main {
    static Node build(int[][] adj) {
        if (adj.length == 0) return null;
        Node[] nodes = new Node[adj.length];
        for (int i = 0; i < adj.length; i++) nodes[i] = new Node(i + 1);
        for (int i = 0; i < adj.length; i++) for (int v : adj[i]) nodes[i].neighbors.add(nodes[v - 1]);
        return nodes[0];
    }

    static Map<Integer, Node> collect(Node n, Map<Integer, Node> seen) {
        if (n == null || seen.containsKey(n.val)) return seen;
        seen.put(n.val, n);
        for (Node nb : n.neighbors) collect(nb, seen);
        return seen;
    }

    public static void main(String[] args) {
        int[][][] cases = {{{2, 4}, {1, 3}, {2, 4}, {1, 3}}, {{}}, {}, {{2}, {1}}, {{2, 3}, {1, 3}, {1, 2}}};
        for (int[][] adj : cases) {
            Node orig = build(adj);
            Map<Integer, Node> a = collect(orig, new HashMap<>());
            Map<Integer, Node> b = collect(new Solution().cloneGraph(orig), new HashMap<>());
            if (!a.keySet().equals(b.keySet())) throw new RuntimeException("size");
            for (var e : a.entrySet()) {
                Node n = e.getValue(), c = b.get(e.getKey());
                if (c == n || c.neighbors.size() != n.neighbors.size()) throw new RuntimeException("node " + e.getKey());
                for (int i = 0; i < n.neighbors.size(); i++) {
                    if (c.neighbors.get(i) != b.get(n.neighbors.get(i).val)) throw new RuntimeException("edge " + e.getKey());
                }
            }
        }
        System.out.println("ok");
    }
}
```

The tests check three things for every node: the copy exists with the same value, it is a **different** object from the original, and its neighbours are the copies of the original's neighbours, in the same order.

### Complexity

Each node is copied once and each edge is followed once from each end: O(V + E) time. The map holds V entries and the recursion can be V deep: O(V) space.

## Approach 2: Breadth-first copy with a map

### Intuition

The same map, filled level by level with a queue, so there's no recursion. Copy the start node and queue it. Take a node from the queue; for each neighbour, create its copy if it doesn't exist yet (and queue the original so its own edges get copied later), then add the neighbour's copy to the current copy's list.

Each original node is queued exactly once: at the moment its copy is created.

### Algorithm

1. If `node` is empty, return empty.
2. `copies = {node: new Node(node.val)}`; queue `node`.
3. While the queue isn't empty, take `n`. For each neighbour `nb` of `n`: if `nb` has no copy, create one and queue `nb`. Append `copies[nb]` to `copies[n].neighbors`.
4. Return `copies[node]`.


```go
package main

import "fmt"

type Node struct {
	Val       int
	Neighbors []*Node
}

func cloneGraph(node *Node) *Node {
	if node == nil {
		return nil
	}
	copies := map[*Node]*Node{node: {Val: node.Val}}
	queue := []*Node{node}
	for len(queue) > 0 {
		n := queue[0]
		queue = queue[1:]
		for _, nb := range n.Neighbors {
			if _, ok := copies[nb]; !ok {
				copies[nb] = &Node{Val: nb.Val}
				queue = append(queue, nb)
			}
			copies[n].Neighbors = append(copies[n].Neighbors, copies[nb])
		}
	}
	return copies[node]
}

// --- tests ---
func build(adj [][]int) *Node {
	if len(adj) == 0 {
		return nil
	}
	nodes := make([]*Node, len(adj))
	for i := range adj {
		nodes[i] = &Node{Val: i + 1}
	}
	for i, row := range adj {
		for _, v := range row {
			nodes[i].Neighbors = append(nodes[i].Neighbors, nodes[v-1])
		}
	}
	return nodes[0]
}

func collect(n *Node, seen map[int]*Node) {
	if n == nil || seen[n.Val] != nil {
		return
	}
	seen[n.Val] = n
	for _, nb := range n.Neighbors {
		collect(nb, seen)
	}
}

func main() {
	for _, adj := range [][][]int{{{2, 4}, {1, 3}, {2, 4}, {1, 3}}, {{}}, {}, {{2}, {1}}, {{2, 3}, {1, 3}, {1, 2}}} {
		orig := build(adj)
		got := cloneGraph(orig)
		a, b := map[int]*Node{}, map[int]*Node{}
		collect(orig, a)
		collect(got, b)
		if len(a) != len(b) {
			panic(fmt.Sprint(adj, " size"))
		}
		for v, n := range a {
			c := b[v]
			if c == nil || c == n || len(c.Neighbors) != len(n.Neighbors) {
				panic(fmt.Sprint(adj, " node ", v))
			}
			for i := range n.Neighbors {
				if c.Neighbors[i].Val != n.Neighbors[i].Val || c.Neighbors[i] != b[n.Neighbors[i].Val] {
					panic(fmt.Sprint(adj, " edge ", v))
				}
			}
		}
	}
	fmt.Println("ok")
}
```

```javascript
class Node {
  constructor(val, neighbors = []) {
    this.val = val;
    this.neighbors = neighbors;
  }
}

function cloneGraph(node) {
  if (!node) return null;
  const copies = new Map([[node, new Node(node.val)]]);
  const queue = [node];
  for (let head = 0; head < queue.length; head++) {
    const n = queue[head];
    for (const nb of n.neighbors) {
      if (!copies.has(nb)) {
        copies.set(nb, new Node(nb.val));
        queue.push(nb);
      }
      copies.get(n).neighbors.push(copies.get(nb));
    }
  }
  return copies.get(node);
}

// --- tests ---
function build(adj) {
  if (!adj.length) return null;
  const nodes = adj.map((_, i) => new Node(i + 1));
  adj.forEach((row, i) => row.forEach((v) => nodes[i].neighbors.push(nodes[v - 1])));
  return nodes[0];
}
function collect(n, seen = new Map()) {
  if (!n || seen.has(n.val)) return seen;
  seen.set(n.val, n);
  for (const nb of n.neighbors) collect(nb, seen);
  return seen;
}
for (const adj of [[[2, 4], [1, 3], [2, 4], [1, 3]], [[]], [], [[2], [1]], [[2, 3], [1, 3], [1, 2]]]) {
  const orig = build(adj);
  const a = collect(orig);
  const b = collect(cloneGraph(orig));
  if (a.size !== b.size) throw new Error(`${JSON.stringify(adj)}: size`);
  for (const [v, n] of a) {
    const c = b.get(v);
    if (!c || c === n || c.neighbors.length !== n.neighbors.length) throw new Error(`node ${v}`);
    n.neighbors.forEach((nb, i) => {
      if (c.neighbors[i] !== b.get(nb.val)) throw new Error(`edge ${v}`);
    });
  }
}
console.log('ok');
```

```python
from collections import deque


class Node:
    def __init__(self, val, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []


def clone_graph(node):
    if node is None:
        return None
    copies = {node: Node(node.val)}
    queue = deque([node])
    while queue:
        n = queue.popleft()
        for nb in n.neighbors:
            if nb not in copies:
                copies[nb] = Node(nb.val)
                queue.append(nb)
            copies[n].neighbors.append(copies[nb])
    return copies[node]

# --- tests ---
def build(adj):
    if not adj:
        return None
    nodes = [Node(i + 1) for i in range(len(adj))]
    for i, row in enumerate(adj):
        nodes[i].neighbors = [nodes[v - 1] for v in row]
    return nodes[0]

def collect(n, seen=None):
    seen = {} if seen is None else seen
    if n is None or n.val in seen:
        return seen
    seen[n.val] = n
    for nb in n.neighbors:
        collect(nb, seen)
    return seen

for adj in ([[2, 4], [1, 3], [2, 4], [1, 3]], [[]], [], [[2], [1]], [[2, 3], [1, 3], [1, 2]]):
    orig = build(adj)
    a, b = collect(orig), collect(clone_graph(orig))
    assert a.keys() == b.keys(), adj
    for v, n in a.items():
        c = b[v]
        assert c is not n, adj
        assert [x.val for x in c.neighbors] == [x.val for x in n.neighbors], adj
        assert all(x is b[x.val] for x in c.neighbors), adj
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Node {
    int val;
    List<Node> neighbors = new ArrayList<>();
    Node(int val) { this.val = val; }
}

class Solution {
    Node cloneGraph(Node node) {
        if (node == null) return null;
        Map<Node, Node> copies = new HashMap<>();
        copies.put(node, new Node(node.val));
        Deque<Node> queue = new ArrayDeque<>();
        queue.add(node);
        while (!queue.isEmpty()) {
            Node n = queue.poll();
            for (Node nb : n.neighbors) {
                if (!copies.containsKey(nb)) {
                    copies.put(nb, new Node(nb.val));
                    queue.add(nb);
                }
                copies.get(n).neighbors.add(copies.get(nb));
            }
        }
        return copies.get(node);
    }
}

// --- tests ---
class Main {
    static Node build(int[][] adj) {
        if (adj.length == 0) return null;
        Node[] nodes = new Node[adj.length];
        for (int i = 0; i < adj.length; i++) nodes[i] = new Node(i + 1);
        for (int i = 0; i < adj.length; i++) for (int v : adj[i]) nodes[i].neighbors.add(nodes[v - 1]);
        return nodes[0];
    }

    static Map<Integer, Node> collect(Node n, Map<Integer, Node> seen) {
        if (n == null || seen.containsKey(n.val)) return seen;
        seen.put(n.val, n);
        for (Node nb : n.neighbors) collect(nb, seen);
        return seen;
    }

    public static void main(String[] args) {
        int[][][] cases = {{{2, 4}, {1, 3}, {2, 4}, {1, 3}}, {{}}, {}, {{2}, {1}}, {{2, 3}, {1, 3}, {1, 2}}};
        for (int[][] adj : cases) {
            Node orig = build(adj);
            Map<Integer, Node> a = collect(orig, new HashMap<>());
            Map<Integer, Node> b = collect(new Solution().cloneGraph(orig), new HashMap<>());
            if (!a.keySet().equals(b.keySet())) throw new RuntimeException("size");
            for (var e : a.entrySet()) {
                Node n = e.getValue(), c = b.get(e.getKey());
                if (c == n || c.neighbors.size() != n.neighbors.size()) throw new RuntimeException("node " + e.getKey());
                for (int i = 0; i < n.neighbors.size(); i++) {
                    if (c.neighbors.get(i) != b.get(n.neighbors.get(i).val)) throw new RuntimeException("edge " + e.getKey());
                }
            }
        }
        System.out.println("ok");
    }
}
```

![Flowchart: the original square graph 1, 2, 3, 4 and its copy 1 prime to 4 prime, with the map linking each original node to its copy so a node seen again reuses its existing copy](/diagrams/dsa/clone-graph.svg)

### Walkthrough on the example

The square `[[2, 4], [1, 3], [2, 4], [1, 3]]`, starting at 1. Primes mark copies:

| Take | Neighbours | New copies (queued) | Edges added |
|---|---|---|---|
| 1 | 2, 4 | 2′, 4′ | 1′→2′, 1′→4′ |
| 2 | 1, 3 | 3′ | 2′→1′, 2′→3′ |
| 4 | 1, 3 | — | 4′→1′, 4′→3′ |
| 3 | 2, 4 | — | 3′→2′, 3′→4′ |

Four copies and eight directed edges (four undirected ones, stored at both ends): an exact copy.

### How the code works

Line numbers are from the Python tab.

Line 13 copies the start node and line 14 queues it. Line 16 takes a node whose copy already exists. Lines 17 to 20 create a copy for any neighbour seen for the first time and queue that neighbour; because creation and queueing happen together, no node is queued twice. Line 21 adds the edge to the copy. Line 22 returns the start node's copy.

The map's keys are the **original nodes themselves**, compared by identity: Python's default `__hash__`, Java's default `hashCode`, and JavaScript and Go pointer keys all work that way. Keying by value also works here because values are unique, but identity keys keep working when they aren't.

### Complexity

O(V + E) time and O(V) space for the map and queue, with no recursion.

## Which one to use

Either. The depth-first version is shortest; the breadth-first version avoids deep recursion. What the interviewer is listening for is the map, and that a node goes in the map **before** its neighbours are visited.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Depth-first with a map | O(V + E) | O(V) map and stack | short code |
| Breadth-first with a map | O(V + E) | O(V) map and queue | the answer to give for deep graphs |

## Questions interviewers ask

- **Why do you need the map?** To stop cycles from looping forever and to make shared neighbours share one copy.
- **Why add the copy to the map before cloning neighbours?** A cycle would reach the node again before it was recorded.
- **What if the graph isn't connected?** Clone from every node, reusing the same map.
- **How would you copy a linked list with random pointers?** The same map from original to copy, or interleave copies into the list.
- **What's the space complexity?** O(V) for the map, plus O(V) recursion depth for the depth-first version.
