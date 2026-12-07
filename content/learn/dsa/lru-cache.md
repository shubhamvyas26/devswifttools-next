---
title: LRU Cache
summary: >-
  Design a fixed-size cache that throws out the least recently used entry
  when it's full, with O(1) get and put: a list kept in usage order,
  then a hash map pointing into a doubly linked list, the design behind
  real caches.
status: published
updated: '2026-12-07'
level: advanced
---
## Understanding the problem

Design a cache with a fixed `capacity` and two operations, **both O(1) on average**:

- `get(key)` returns the value for `key`, or −1 if it isn't there. Reading a key counts as using it.
- `put(key, value)` sets the value, adding the key if it's new. If adding it pushes the cache over capacity, first remove the **least recently used** key: the one whose last `get` or `put` was longest ago.

With capacity 2: `put(1, 1)`, `put(2, 2)`, `get(1)` returns 1 (now 1 is the most recent). `put(3, 3)` is over capacity, so it evicts key 2, the least recent. `get(2)` returns −1.

This is how real caches decide what to drop: browser caches, database buffer pools, CDN edges. Recently used data is likely to be used again.

### What the limits tell us

Capacity up to 3,000 and up to 200,000 calls. O(1) per operation needs two things at once: find a key instantly (a hash map) and know, and update, the usage order instantly. A hash map alone has no order. An array in usage order can't move an entry from the middle to the end in O(1).

## Approach 1: A map plus a list in usage order

### Intuition

Keep a hash map for values, and a list of keys ordered from least to most recently used. On every use, move the key to the end of the list. When full, evict the key at the front.

Finding and removing a key in the middle of the list is O(capacity), so this works but misses the O(1) goal.


```go
package main

import (
	"fmt"
	"slices"
)

type LRUCache struct {
	cap   int
	vals  map[int]int
	order []int // least recent first
}

func Constructor(capacity int) LRUCache {
	return LRUCache{cap: capacity, vals: map[int]int{}}
}

func (c *LRUCache) touch(key int) {
	if i := slices.Index(c.order, key); i >= 0 {
		c.order = slices.Delete(c.order, i, i+1)
	}
	c.order = append(c.order, key)
}

func (c *LRUCache) Get(key int) int {
	v, ok := c.vals[key]
	if !ok {
		return -1
	}
	c.touch(key)
	return v
}

func (c *LRUCache) Put(key, value int) {
	c.vals[key] = value
	c.touch(key)
	if len(c.order) > c.cap {
		delete(c.vals, c.order[0])
		c.order = c.order[1:]
	}
}

// --- tests ---
func main() {
	c := Constructor(2)
	c.Put(1, 1)
	c.Put(2, 2)
	got := []int{c.Get(1)}
	c.Put(3, 3)
	got = append(got, c.Get(2))
	c.Put(4, 4)
	got = append(got, c.Get(1), c.Get(3), c.Get(4))
	d := Constructor(2)
	d.Put(2, 1)
	d.Put(2, 2)
	got = append(got, d.Get(2))
	d.Put(1, 1)
	d.Put(4, 1)
	got = append(got, d.Get(2), d.Get(1))
	want := []int{1, -1, -1, 3, 4, 2, -1, 1}
	if !slices.Equal(got, want) {
		panic(fmt.Sprint("got ", got))
	}
	fmt.Println("ok")
}
```

```javascript
class LRUCache {
  constructor(capacity) {
    this.cap = capacity;
    this.vals = new Map();
    this.order = []; // least recent first
  }
  touch(key) {
    const i = this.order.indexOf(key);
    if (i >= 0) this.order.splice(i, 1);
    this.order.push(key);
  }
  get(key) {
    if (!this.vals.has(key)) return -1;
    this.touch(key);
    return this.vals.get(key);
  }
  put(key, value) {
    this.vals.set(key, value);
    this.touch(key);
    if (this.order.length > this.cap) this.vals.delete(this.order.shift());
  }
}

// --- tests ---
const c = new LRUCache(2);
c.put(1, 1); c.put(2, 2);
const got = [c.get(1)];
c.put(3, 3);
got.push(c.get(2));
c.put(4, 4);
got.push(c.get(1), c.get(3), c.get(4));
const d = new LRUCache(2);
d.put(2, 1); d.put(2, 2);
got.push(d.get(2));
d.put(1, 1); d.put(4, 1);
got.push(d.get(2), d.get(1));
if (JSON.stringify(got) !== JSON.stringify([1, -1, -1, 3, 4, 2, -1, 1])) throw new Error(`got ${got}`);
console.log('ok');
```

```python
class LRUCache:
    def __init__(self, capacity):
        self.cap = capacity
        self.vals = {}
        self.order = []  # least recent first

    def _touch(self, key):
        if key in self.order:
            self.order.remove(key)
        self.order.append(key)

    def get(self, key):
        if key not in self.vals:
            return -1
        self._touch(key)
        return self.vals[key]

    def put(self, key, value):
        self.vals[key] = value
        self._touch(key)
        if len(self.order) > self.cap:
            del self.vals[self.order.pop(0)]

# --- tests ---
c = LRUCache(2)
c.put(1, 1); c.put(2, 2)
got = [c.get(1)]
c.put(3, 3)
got.append(c.get(2))
c.put(4, 4)
got += [c.get(1), c.get(3), c.get(4)]
d = LRUCache(2)
d.put(2, 1); d.put(2, 2)
got.append(d.get(2))
d.put(1, 1); d.put(4, 1)
got += [d.get(2), d.get(1)]
assert got == [1, -1, -1, 3, 4, 2, -1, 1], got
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class LRUCache {
    private final int cap;
    private final Map<Integer, Integer> vals = new HashMap<>();
    private final List<Integer> order = new ArrayList<>(); // least recent first

    LRUCache(int capacity) { cap = capacity; }

    private void touch(int key) {
        order.remove(Integer.valueOf(key));
        order.add(key);
    }

    int get(int key) {
        if (!vals.containsKey(key)) return -1;
        touch(key);
        return vals.get(key);
    }

    void put(int key, int value) {
        vals.put(key, value);
        touch(key);
        if (order.size() > cap) vals.remove(order.removeFirst());
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        LRUCache c = new LRUCache(2);
        c.put(1, 1); c.put(2, 2);
        List<Integer> got = new ArrayList<>(List.of(c.get(1)));
        c.put(3, 3);
        got.add(c.get(2));
        c.put(4, 4);
        got.add(c.get(1)); got.add(c.get(3)); got.add(c.get(4));
        LRUCache d = new LRUCache(2);
        d.put(2, 1); d.put(2, 2);
        got.add(d.get(2));
        d.put(1, 1); d.put(4, 1);
        got.add(d.get(2)); got.add(d.get(1));
        if (!got.equals(List.of(1, -1, -1, 3, 4, 2, -1, 1))) throw new RuntimeException("got " + got);
        System.out.println("ok");
    }
}
```

### Complexity

Moving a key means searching and shifting the list: O(capacity) per operation. At 200,000 calls with capacity 3,000, that's up to 600 million steps. In Java, `order.remove(Integer.valueOf(key))` removes the key by value; `order.remove(key)` with an `int` would remove by **position**, a classic bug.

## Approach 2: Hash map plus doubly linked list

### Intuition

Replace the list of keys with a **doubly linked list** of nodes, each holding a key, a value, and pointers to the previous and next node. A doubly linked node can be unlinked in O(1) if you hold it: point its neighbours at each other. And the hash map can hold exactly that: a map from key to **its node**.

- The list runs from least recently used (just after the `head` sentinel) to most recently used (just before the `tail` sentinel).
- `get`: look up the node, move it to just before `tail`, return its value.
- `put`: if the key exists, update the value and move the node. Otherwise add a new node before `tail` and put it in the map; if over capacity, remove the node after `head` and delete its key from the map.

The node stores its key, not just its value, so that eviction, which starts from the node, can find the map entry to delete.

**Sentinels** `head` and `tail` are dummy nodes that are always there, so every real node has a real neighbour on both sides and no operation needs an "is the list empty?" check.

### Algorithm

- `remove(node)`: `node.prev.next = node.next`; `node.next.prev = node.prev`.
- `add_last(node)`: insert between `tail.prev` and `tail`.
- `get(key)`: if absent, −1; else `remove`, `add_last`, return the value.
- `put(key, value)`: if present, `remove` the old node. Make a node, `add_last` it, map the key to it. If the map is larger than capacity, take `head.next`, `remove` it and delete its key.


```go
package main

import (
	"fmt"
	"slices"
)

type node struct {
	key, val   int
	prev, next *node
}

type LRUCache struct {
	cap        int
	nodes      map[int]*node
	head, tail *node // sentinels: head.next is least recent, tail.prev most recent
}

func Constructor(capacity int) LRUCache {
	head, tail := &node{}, &node{}
	head.next, tail.prev = tail, head
	return LRUCache{cap: capacity, nodes: map[int]*node{}, head: head, tail: tail}
}

func (c *LRUCache) remove(n *node) {
	n.prev.next, n.next.prev = n.next, n.prev
}

func (c *LRUCache) addLast(n *node) {
	n.prev, n.next = c.tail.prev, c.tail
	c.tail.prev.next = n
	c.tail.prev = n
}

func (c *LRUCache) Get(key int) int {
	n, ok := c.nodes[key]
	if !ok {
		return -1
	}
	c.remove(n)
	c.addLast(n)
	return n.val
}

func (c *LRUCache) Put(key, value int) {
	if old, ok := c.nodes[key]; ok {
		c.remove(old)
	}
	n := &node{key: key, val: value}
	c.addLast(n)
	c.nodes[key] = n
	if len(c.nodes) > c.cap {
		lru := c.head.next
		c.remove(lru)
		delete(c.nodes, lru.key)
	}
}

// --- tests ---
func main() {
	c := Constructor(2)
	c.Put(1, 1)
	c.Put(2, 2)
	got := []int{c.Get(1)}
	c.Put(3, 3)
	got = append(got, c.Get(2))
	c.Put(4, 4)
	got = append(got, c.Get(1), c.Get(3), c.Get(4))
	d := Constructor(2)
	d.Put(2, 1)
	d.Put(2, 2)
	got = append(got, d.Get(2))
	d.Put(1, 1)
	d.Put(4, 1)
	got = append(got, d.Get(2), d.Get(1))
	want := []int{1, -1, -1, 3, 4, 2, -1, 1}
	if !slices.Equal(got, want) {
		panic(fmt.Sprint("got ", got))
	}
	fmt.Println("ok")
}
```

```javascript
class Node {
  constructor(key = 0, val = 0) {
    this.key = key;
    this.val = val;
    this.prev = null;
    this.next = null;
  }
}

class LRUCache {
  constructor(capacity) {
    this.cap = capacity;
    this.nodes = new Map();
    this.head = new Node(); // head.next is least recent
    this.tail = new Node(); // tail.prev is most recent
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }
  remove(n) {
    n.prev.next = n.next;
    n.next.prev = n.prev;
  }
  addLast(n) {
    n.prev = this.tail.prev;
    n.next = this.tail;
    this.tail.prev.next = n;
    this.tail.prev = n;
  }
  get(key) {
    const n = this.nodes.get(key);
    if (!n) return -1;
    this.remove(n);
    this.addLast(n);
    return n.val;
  }
  put(key, value) {
    const old = this.nodes.get(key);
    if (old) this.remove(old);
    const n = new Node(key, value);
    this.addLast(n);
    this.nodes.set(key, n);
    if (this.nodes.size > this.cap) {
      const lru = this.head.next;
      this.remove(lru);
      this.nodes.delete(lru.key);
    }
  }
}

// --- tests ---
const c = new LRUCache(2);
c.put(1, 1); c.put(2, 2);
const got = [c.get(1)];
c.put(3, 3);
got.push(c.get(2));
c.put(4, 4);
got.push(c.get(1), c.get(3), c.get(4));
const d = new LRUCache(2);
d.put(2, 1); d.put(2, 2);
got.push(d.get(2));
d.put(1, 1); d.put(4, 1);
got.push(d.get(2), d.get(1));
if (JSON.stringify(got) !== JSON.stringify([1, -1, -1, 3, 4, 2, -1, 1])) throw new Error(`got ${got}`);
console.log('ok');
```

```python
class Node:
    def __init__(self, key=0, val=0):
        self.key, self.val = key, val
        self.prev = self.next = None


class LRUCache:
    def __init__(self, capacity):
        self.cap = capacity
        self.nodes = {}
        self.head, self.tail = Node(), Node()  # sentinels
        self.head.next, self.tail.prev = self.tail, self.head

    def _remove(self, n):
        n.prev.next, n.next.prev = n.next, n.prev

    def _add_last(self, n):
        n.prev, n.next = self.tail.prev, self.tail
        self.tail.prev.next = n
        self.tail.prev = n

    def get(self, key):
        n = self.nodes.get(key)
        if n is None:
            return -1
        self._remove(n)
        self._add_last(n)
        return n.val

    def put(self, key, value):
        if key in self.nodes:
            self._remove(self.nodes[key])
        n = Node(key, value)
        self._add_last(n)
        self.nodes[key] = n
        if len(self.nodes) > self.cap:
            lru = self.head.next
            self._remove(lru)
            del self.nodes[lru.key]

# --- tests ---
c = LRUCache(2)
c.put(1, 1); c.put(2, 2)
got = [c.get(1)]
c.put(3, 3)
got.append(c.get(2))
c.put(4, 4)
got += [c.get(1), c.get(3), c.get(4)]
d = LRUCache(2)
d.put(2, 1); d.put(2, 2)
got.append(d.get(2))
d.put(1, 1); d.put(4, 1)
got += [d.get(2), d.get(1)]
assert got == [1, -1, -1, 3, 4, 2, -1, 1], got
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class LRUCache {
    private static final class Node {
        int key, val;
        Node prev, next;
        Node(int key, int val) { this.key = key; this.val = val; }
    }

    private final int cap;
    private final Map<Integer, Node> nodes = new HashMap<>();
    private final Node head = new Node(0, 0), tail = new Node(0, 0); // sentinels

    LRUCache(int capacity) {
        cap = capacity;
        head.next = tail;
        tail.prev = head;
    }

    private void remove(Node n) {
        n.prev.next = n.next;
        n.next.prev = n.prev;
    }

    private void addLast(Node n) {
        n.prev = tail.prev;
        n.next = tail;
        tail.prev.next = n;
        tail.prev = n;
    }

    int get(int key) {
        Node n = nodes.get(key);
        if (n == null) return -1;
        remove(n);
        addLast(n);
        return n.val;
    }

    void put(int key, int value) {
        Node old = nodes.get(key);
        if (old != null) remove(old);
        Node n = new Node(key, value);
        addLast(n);
        nodes.put(key, n);
        if (nodes.size() > cap) {
            Node lru = head.next;
            remove(lru);
            nodes.remove(lru.key);
        }
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        LRUCache c = new LRUCache(2);
        c.put(1, 1); c.put(2, 2);
        List<Integer> got = new ArrayList<>(List.of(c.get(1)));
        c.put(3, 3);
        got.add(c.get(2));
        c.put(4, 4);
        got.add(c.get(1)); got.add(c.get(3)); got.add(c.get(4));
        LRUCache d = new LRUCache(2);
        d.put(2, 1); d.put(2, 2);
        got.add(d.get(2));
        d.put(1, 1); d.put(4, 1);
        got.add(d.get(2)); got.add(d.get(1));
        if (!got.equals(List.of(1, -1, -1, 3, 4, 2, -1, 1))) throw new RuntimeException("got " + got);
        System.out.println("ok");
    }
}
```

![Diagram: an LRU cache with capacity 2 after put 3: a hash map points straight at each node of a doubly linked list ordered from least to most recently used; key 2 was evicted from the least recent end, and key 3 was added at the most recent end](/diagrams/dsa/lru-cache.svg)

### Walkthrough on the example

Capacity 2. The list is shown from least to most recent, sentinels omitted:

| Operation | List after | Returns |
|---|---|---|
| put(1, 1) | 1 | |
| put(2, 2) | 1, 2 | |
| get(1) | 2, 1 | 1 |
| put(3, 3) | 2, 1, 3 → evict 2 → 1, 3 | |
| get(2) | 1, 3 | −1 |
| put(4, 4) | 1, 3, 4 → evict 1 → 3, 4 | |
| get(1) | 3, 4 | −1 |
| get(3) | 4, 3 | 3 |
| get(4) | 3, 4 | 4 |

### How the code works

Line numbers are from the Python tab.

Lines 1 to 4 define a node with its key, value and both links. Lines 8 to 12 set up the map and the two sentinels, linked to each other so the list starts empty. Line 15 unlinks a node by joining its neighbours. Lines 17 to 20 insert a node just before `tail`, the most recent end. `get` on lines 22 to 28 moves the node to the end before returning. `put` on lines 30 to 39 drops any old node for the key, adds a fresh one at the end, and evicts `head.next` when over capacity, using the node's stored key to clean up the map.

### Using what the language gives you

Most languages already have an ordered map that can do this. In an interview, mention it, then build the linked list if asked to:

- Python: `collections.OrderedDict` with `move_to_end(key)` and `popitem(last=False)`.
- JavaScript: `Map` keeps insertion order. Delete and re-set a key to make it the newest; `map.keys().next().value` is the oldest.
- Java: `LinkedHashMap` constructed with `accessOrder = true` and an overridden `removeEldestEntry`.
- Go has no ordered map; `container/list` provides the doubly linked list.

### Complexity

Every operation does a constant number of map lookups and pointer changes: O(1) on average. The map and list hold at most `capacity` entries: O(capacity) space.

## Which one to use

The hash map with a doubly linked list. It's the standard answer and the real-world design.

| Approach | Time per operation | Space | Good for |
|---|---|---|---|
| Map plus a list of keys | O(capacity) | O(capacity) | small caches |
| Map plus doubly linked list | O(1) | O(capacity) | the answer to give |
| Built-in ordered map | O(1) | O(capacity) | production code |

## Questions interviewers ask

- **Why a doubly linked list rather than singly linked?** Unlinking a node in O(1) needs its previous node.
- **Why does each node store its key?** Eviction starts from the node and must delete the map entry.
- **What are the sentinel nodes for?** They remove empty-list and end-of-list special cases.
- **How would you make it thread-safe?** A lock around each operation; or shard keys across several caches, each with its own lock.
- **How does LFU differ?** It evicts the least frequently used key; it needs frequency buckets, each with its own LRU list.
