---
title: Design an in-memory cache
summary: >-
  The object-oriented design around an LRU cache: a cache class with a
  swappable eviction policy, time-to-live expiry with an injected clock,
  hit and miss counts, and thread safety, with working code in four
  languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

A product page calls a slow pricing service. The team adds a cache in front of it, and the first version is a plain dictionary. Three weeks later: memory has grown to several gigabytes because nothing is ever removed, prices changed upstream but the page still shows yesterday's, and nobody can tell whether the cache helps because nothing counts hits.

The [LRU cache](/learn/dsa/lru-cache) problem in the DSA course builds the data structure: O(1) `get` and `put` with a hash map and a linked list. An LLD interview asks for the **design around it**: what the class offers callers, how the eviction rule can change, how entries expire, and how it behaves with many threads.

## Requirements

### What it must do

1. `get(key)` returns the value, or nothing on a miss; `put(key, value)` stores it.
2. Hold at most `capacity` entries. When full, evict one chosen by an **eviction policy**: least recently used (LRU) by default, first in first out (FIFO) as an option.
3. Each entry may have a **time to live** (TTL). An expired entry counts as a miss and is removed.
4. Report hits, misses and evictions.
5. Be safe to use from many threads at once.

### What it must be good at

- **O(1)** `get` and `put`.
- **Testable expiry:** tests mustn't sleep, so the clock is passed in.

### Out of scope

Sharing the cache across servers (that's a distributed cache like Redis), and loading values automatically on a miss (covered under extensions).

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `Cache` | capacity, entries, the policy, the clock, stats, a lock | `get`, `put`, `stats` |
| `Entry` | value and expiry time | says whether it has expired |
| `EvictionPolicy` (LRU, FIFO) | the order in which keys would be evicted | `on_put`, `on_get`, `on_remove`, `victim` |
| `Clock` | the current time | `now()`; tests use a fake one |

## Class diagram

![Class diagram: the Cache holds many Entries with a value and expiry, has a Clock, and delegates eviction to an EvictionPolicy interface with on_put, on_get, on_remove and victim, implemented by Lru and Fifo](/diagrams/lld/lru-cache-design.svg)

The policy only tracks **key order**. The cache owns the values. That split is what lets LRU and FIFO differ in one place: LRU moves a key to the back on every `get`, FIFO ignores `get`.

Each policy keeps keys in an **ordered map** the language already provides, which gives O(1) add, remove and move-to-back: Go uses `container/list` with a map of key to list element, JavaScript a `Map` (which keeps insertion order; deleting and re-adding moves a key to the back), Python an `OrderedDict` with `move_to_end`, and Java a `LinkedHashMap`.

## Design patterns used, and why

- **Strategy** for the eviction policy, so LRU and FIFO are interchangeable, and LFU could be added later without touching `Cache`.
- **Dependency injection** for the clock, so expiry is testable.

## The code

The tests check LRU and FIFO eviction on the same calls, TTL expiry with a fake clock, the stats, and concurrent `put`s from many threads that must never exceed capacity.


```go
package main

import (
	"container/list"
	"fmt"
	"sync"
)

type EvictionPolicy interface {
	OnPut(key string)
	OnGet(key string)
	OnRemove(key string)
	Victim() string
}

// order keeps keys in eviction order, front first.
type order struct {
	l   *list.List
	pos map[string]*list.Element
}

func newOrder() order { return order{list.New(), map[string]*list.Element{}} }

func (o order) OnPut(k string) {
	if e, ok := o.pos[k]; ok {
		o.l.MoveToBack(e)
		return
	}
	o.pos[k] = o.l.PushBack(k)
}
func (o order) OnRemove(k string) {
	if e, ok := o.pos[k]; ok {
		o.l.Remove(e)
		delete(o.pos, k)
	}
}
func (o order) Victim() string { return o.l.Front().Value.(string) }

type Lru struct{ order }

func NewLru() *Lru            { return &Lru{newOrder()} }
func (p *Lru) OnGet(k string) { p.l.MoveToBack(p.pos[k]) } // used recently: evict last
type Fifo struct{ order }

func NewFifo() *Fifo       { return &Fifo{newOrder()} }
func (*Fifo) OnGet(string) {} // reads don't change FIFO order

type entry struct {
	value     string
	expiresAt int64 // 0 means never
}

type Stats struct{ Hits, Misses, Evictions int }

type Cache struct {
	mu       sync.Mutex
	capacity int
	entries  map[string]entry
	policy   EvictionPolicy
	now      func() int64
	stats    Stats
}

func NewCache(capacity int, policy EvictionPolicy, now func() int64) *Cache {
	return &Cache{capacity: capacity, entries: map[string]entry{}, policy: policy, now: now}
}

func (c *Cache) Get(key string) (string, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.entries[key]
	if ok && e.expiresAt != 0 && c.now() >= e.expiresAt {
		c.remove(key)
		ok = false
	}
	if !ok {
		c.stats.Misses++
		return "", false
	}
	c.stats.Hits++
	c.policy.OnGet(key)
	return e.value, true
}

// Put stores value; ttl 0 means it never expires.
func (c *Cache) Put(key, value string, ttl int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if _, exists := c.entries[key]; !exists && len(c.entries) == c.capacity {
		c.remove(c.policy.Victim())
		c.stats.Evictions++
	}
	var exp int64
	if ttl > 0 {
		exp = c.now() + ttl
	}
	c.entries[key] = entry{value, exp}
	c.policy.OnPut(key)
}

func (c *Cache) remove(key string) {
	delete(c.entries, key)
	c.policy.OnRemove(key)
}

func (c *Cache) Stats() Stats {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.stats
}

// --- tests ---
func main() {
	var t int64
	clock := func() int64 { return t }

	run := func(p EvictionPolicy) (bool, bool) {
		c := NewCache(2, p, clock)
		c.Put("a", "1", 0)
		c.Put("b", "2", 0)
		c.Get("a")         // a is now the most recently used
		c.Put("c", "3", 0) // full: evict one
		_, hasA := c.Get("a")
		_, hasB := c.Get("b")
		return hasA, hasB
	}
	if a, b := run(NewLru()); !a || b {
		panic("LRU should evict b")
	}
	if a, b := run(NewFifo()); a || !b {
		panic("FIFO should evict a")
	}

	c := NewCache(10, NewLru(), clock)
	c.Put("price:42", "199", 1000)
	t = 999
	if v, ok := c.Get("price:42"); !ok || v != "199" {
		panic("fresh")
	}
	t = 1000
	if _, ok := c.Get("price:42"); ok {
		panic("expired")
	}
	if s := c.Stats(); s != (Stats{Hits: 1, Misses: 1}) {
		panic(fmt.Sprint(s))
	}

	big := NewCache(100, NewLru(), clock)
	var wg sync.WaitGroup
	for i := range 1000 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			big.Put(fmt.Sprint(i), "v", 0)
		}()
	}
	wg.Wait()
	if len(big.entries) != 100 || big.Stats().Evictions != 900 {
		panic(fmt.Sprint(len(big.entries), big.Stats()))
	}
	fmt.Println("ok")
}
```

```javascript
// A Map keeps keys in insertion order; deleting and re-adding moves a key to the back.
class Lru {
  keys = new Map(); // front = next to evict
  onPut(k) {
    this.keys.delete(k);
    this.keys.set(k, true);
  }
  onGet(k) {
    this.onPut(k); // used recently: evict last
  }
  onRemove(k) {
    this.keys.delete(k);
  }
  victim() {
    return this.keys.keys().next().value;
  }
}

class Fifo extends Lru {
  onPut(k) {
    if (!this.keys.has(k)) super.onPut(k); // an update keeps its place
  }
  onGet() {} // reads don't change FIFO order
}

class Cache {
  #entries = new Map();
  stats = { hits: 0, misses: 0, evictions: 0 };

  constructor(capacity, policy, now) {
    Object.assign(this, { capacity, policy, now });
  }

  get(key) {
    const e = this.#entries.get(key);
    if (e && e.expiresAt && this.now() >= e.expiresAt) this.#remove(key);
    if (!e || !this.#entries.has(key)) {
      this.stats.misses++;
      return undefined;
    }
    this.stats.hits++;
    this.policy.onGet(key);
    return e.value;
  }

  put(key, value, ttl = 0) {
    if (!this.#entries.has(key) && this.#entries.size === this.capacity) {
      this.#remove(this.policy.victim());
      this.stats.evictions++;
    }
    this.#entries.set(key, { value, expiresAt: ttl > 0 ? this.now() + ttl : 0 });
    this.policy.onPut(key);
  }

  get size() {
    return this.#entries.size;
  }

  #remove(key) {
    this.#entries.delete(key);
    this.policy.onRemove(key);
  }
}

// --- tests ---
let t = 0;
const clock = () => t;
const run = (policy) => {
  const c = new Cache(2, policy, clock);
  c.put('a', 1);
  c.put('b', 2);
  c.get('a'); // a is now the most recently used
  c.put('c', 3); // full: evict one
  return [c.get('a') !== undefined, c.get('b') !== undefined];
};
if (run(new Lru()).join() !== 'true,false') throw new Error('LRU should evict b');
if (run(new Fifo()).join() !== 'false,true') throw new Error('FIFO should evict a');

const c = new Cache(10, new Lru(), clock);
c.put('price:42', 199, 1000);
t = 999;
if (c.get('price:42') !== 199) throw new Error('fresh');
t = 1000;
if (c.get('price:42') !== undefined) throw new Error('expired');
if (c.stats.hits !== 1 || c.stats.misses !== 1) throw new Error(JSON.stringify(c.stats));

// JavaScript runs one piece of code at a time, and put() never awaits, so concurrent
// async callers can't interleave inside it.
const big = new Cache(100, new Lru(), clock);
await Promise.all(Array.from({ length: 1000 }, async (_, i) => big.put(String(i), 'v')));
if (big.size !== 100 || big.stats.evictions !== 900) throw new Error(`${big.size} ${big.stats.evictions}`);
console.log('ok');
```

```python
import threading
from collections import OrderedDict
from dataclasses import dataclass


class Lru:
    def __init__(self):
        self._keys = OrderedDict()  # front = next to evict

    def on_put(self, k):
        self._keys[k] = None
        self._keys.move_to_end(k)

    def on_get(self, k):
        self._keys.move_to_end(k)  # used recently: evict last

    def on_remove(self, k):
        self._keys.pop(k, None)

    def victim(self):
        return next(iter(self._keys))


class Fifo(Lru):
    def on_put(self, k):
        self._keys.setdefault(k, None)  # an update keeps its place

    def on_get(self, k):
        pass  # reads don't change FIFO order


@dataclass
class Stats:
    hits: int = 0
    misses: int = 0
    evictions: int = 0


class Cache:
    def __init__(self, capacity, policy, now):
        self.capacity, self.policy, self.now = capacity, policy, now
        self._entries = {}  # key -> (value, expires_at or None)
        self.stats = Stats()
        self._lock = threading.Lock()

    def get(self, key):
        with self._lock:
            item = self._entries.get(key)
            if item and item[1] is not None and self.now() >= item[1]:
                self._remove(key)
                item = None
            if item is None:
                self.stats.misses += 1
                return None
            self.stats.hits += 1
            self.policy.on_get(key)
            return item[0]

    def put(self, key, value, ttl=None):
        with self._lock:
            if key not in self._entries and len(self._entries) == self.capacity:
                self._remove(self.policy.victim())
                self.stats.evictions += 1
            self._entries[key] = (value, self.now() + ttl if ttl else None)
            self.policy.on_put(key)

    def __len__(self):
        return len(self._entries)

    def _remove(self, key):
        del self._entries[key]
        self.policy.on_remove(key)

# --- tests ---
from concurrent.futures import ThreadPoolExecutor

t = [0]
clock = lambda: t[0]

def run(policy):
    c = Cache(2, policy, clock)
    c.put("a", 1); c.put("b", 2)
    c.get("a")      # a is now the most recently used
    c.put("c", 3)   # full: evict one
    return c.get("a") is not None, c.get("b") is not None

assert run(Lru()) == (True, False), "LRU should evict b"
assert run(Fifo()) == (False, True), "FIFO should evict a"

c = Cache(10, Lru(), clock)
c.put("price:42", 199, ttl=1000)
t[0] = 999
assert c.get("price:42") == 199
t[0] = 1000
assert c.get("price:42") is None
assert c.stats == Stats(hits=1, misses=1)

big = Cache(100, Lru(), clock)
with ThreadPoolExecutor(16) as ex:
    list(ex.map(lambda i: big.put(i, "v"), range(1000)))
assert len(big) == 100 and big.stats.evictions == 900
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongSupplier;

interface EvictionPolicy<K> {
    void onPut(K k);
    void onGet(K k);
    void onRemove(K k);
    K victim();
}

class Lru<K> implements EvictionPolicy<K> {
    // accessOrder = true: get() moves a key to the back
    protected final LinkedHashMap<K, Boolean> keys = new LinkedHashMap<>(16, 0.75f, true);
    public void onPut(K k) { keys.put(k, true); }
    public void onGet(K k) { keys.get(k); } // used recently: evict last
    public void onRemove(K k) { keys.remove(k); }
    public K victim() { return keys.keySet().iterator().next(); }
}

class Fifo<K> implements EvictionPolicy<K> {
    private final LinkedHashMap<K, Boolean> keys = new LinkedHashMap<>(); // insertion order
    public void onPut(K k) { keys.putIfAbsent(k, true); }
    public void onGet(K k) {} // reads don't change FIFO order
    public void onRemove(K k) { keys.remove(k); }
    public K victim() { return keys.keySet().iterator().next(); }
}

class Cache<K, V> {
    record Entry<V>(V value, long expiresAt) {}

    private final int capacity;
    private final EvictionPolicy<K> policy;
    private final LongSupplier now;
    private final Map<K, Entry<V>> entries = new HashMap<>();
    int hits, misses, evictions;

    Cache(int capacity, EvictionPolicy<K> policy, LongSupplier now) {
        this.capacity = capacity;
        this.policy = policy;
        this.now = now;
    }

    synchronized V get(K key) {
        Entry<V> e = entries.get(key);
        if (e != null && e.expiresAt() != 0 && now.getAsLong() >= e.expiresAt()) {
            remove(key);
            e = null;
        }
        if (e == null) {
            misses++;
            return null;
        }
        hits++;
        policy.onGet(key);
        return e.value();
    }

    /** ttl 0 means the entry never expires. */
    synchronized void put(K key, V value, long ttl) {
        if (!entries.containsKey(key) && entries.size() == capacity) {
            remove(policy.victim());
            evictions++;
        }
        entries.put(key, new Entry<>(value, ttl > 0 ? now.getAsLong() + ttl : 0));
        policy.onPut(key);
    }

    synchronized int size() { return entries.size(); }

    private void remove(K key) {
        entries.remove(key);
        policy.onRemove(key);
    }
}

// --- tests ---
class Main {
    static long t = 0;

    static boolean[] run(EvictionPolicy<String> p) {
        Cache<String, Integer> c = new Cache<>(2, p, () -> t);
        c.put("a", 1, 0);
        c.put("b", 2, 0);
        c.get("a"); // a is now the most recently used
        c.put("c", 3, 0); // full: evict one
        return new boolean[] {c.get("a") != null, c.get("b") != null};
    }

    public static void main(String[] args) throws Exception {
        boolean[] lru = run(new Lru<>()), fifo = run(new Fifo<>());
        if (!lru[0] || lru[1]) throw new RuntimeException("LRU should evict b");
        if (fifo[0] || !fifo[1]) throw new RuntimeException("FIFO should evict a");

        Cache<String, Integer> c = new Cache<>(10, new Lru<>(), () -> t);
        c.put("price:42", 199, 1000);
        t = 999;
        if (c.get("price:42") != 199) throw new RuntimeException("fresh");
        t = 1000;
        if (c.get("price:42") != null) throw new RuntimeException("expired");
        if (c.hits != 1 || c.misses != 1) throw new RuntimeException("stats");

        Cache<Integer, String> big = new Cache<>(100, new Lru<>(), () -> t);
        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            int k = i;
            threads.add(Thread.ofVirtual().start(() -> big.put(k, "v", 0)));
        }
        for (Thread th : threads) th.join();
        if (big.size() != 100 || big.evictions != 900) throw new RuntimeException(big.size() + " " + big.evictions);
        System.out.println("ok");
    }
}
```

## How the code works

**The policy only orders keys.** `Cache` tells the policy about every put, read and removal, and asks it for a `victim` when it's full. LRU moves a key to the back on every read, so the front is always the least recently used. FIFO ignores reads, and an update to an existing key keeps its place, so the front is always the oldest insertion. The tests make the same calls on both: after `put a`, `put b`, `get a`, `put c`, LRU evicts `b` and FIFO evicts `a`.

**Expiry is checked on read.** Each entry stores its expiry time, worked out from the injected clock when it was stored. `get` treats an expired entry as a miss and removes it. There's no background thread; the extension below covers entries that are never read again.

**Updates don't evict.** `put` evicts only when the key is **new** and the cache is full. Updating an existing key never throws something else out.

**One lock around each operation.** A `get` changes the policy's order, so even reads write shared state. Go and Python take a mutex for each call, Java marks the methods `synchronized`, and JavaScript needs none because no operation awaits partway through. The concurrency test puts 1,000 keys from many threads into a cache of 100 and checks that exactly 100 remain and 900 were evicted.

## Complexity

`get` and `put` are **O(1)** on average: a hash-map lookup plus O(1) moves in the ordered structure. Memory is O(capacity).

## Extensions and follow-ups

### "Entries that are never read again still take memory"

Expired entries are only removed when read, or when evicted. If memory matters, run a periodic sweep that samples some keys and removes expired ones; Redis does exactly this.

### "Load the value automatically on a miss"

Add `get_or_load(key, loader)`. Watch out for a **stampede**: when a popular key expires, a hundred requests miss at once and all call the slow service. Keep one in-flight load per key and make the others wait for it, as in the [singleton lesson](/learn/lld/singleton-pattern)'s shared promise.

### "The single lock is a bottleneck"

Split the cache into N **shards** by `hash(key) % N`, each with its own lock, policy and capacity/N. Different keys mostly land on different shards, so threads rarely wait for each other. Eviction becomes approximately, not exactly, LRU across the whole cache, which is usually fine.

### "Evict by how often a key is used (LFU)"

Write an `Lfu` policy that keeps keys grouped by use count. `Cache` doesn't change: that's the payoff of the strategy split.

## Questions interviewers ask

- **Why separate the eviction policy from the cache?** So LRU, FIFO or LFU can be swapped without changing the cache's storage, expiry or locking.
- **Why does `get` need a lock?** It updates the recency order, so reads also write.
- **How do you expire entries without a timer per entry?** Store an expiry time and check it on read; sweep occasionally for entries never read again.
- **What's a cache stampede?** Many requests missing on the same key at once and all loading it; fix it with one in-flight load per key.
- **How do you reduce lock contention?** Shard the cache by key hash, with a lock per shard.
