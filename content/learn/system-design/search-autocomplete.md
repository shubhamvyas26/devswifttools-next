---
title: Design search autocomplete
summary: >-
  Suggest the top completions as someone types: a trie that stores the
  best few suggestions at every node so lookups don't search, an offline
  pipeline that rebuilds it from query logs, serving from memory at
  100,000 requests a second, and keeping suggestions fresh and safe.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

A shopping site added autocomplete by running `SELECT query FROM searches WHERE query LIKE 'sho%' ORDER BY count DESC LIMIT 5` on every keystroke. Each letter typed was a database query scanning millions of rows. At peak the database saturated, suggestions arrived after the user had finished typing, and the search page itself slowed down because it shared that database.

Autocomplete has an unusual shape: it's **read on every keystroke**, so it must answer in a few milliseconds, but the answers change slowly. That points to precomputing everything and serving from memory.

## Requirements

### Functional

1. Given a prefix, return the top 5 completions ranked by popularity.
2. Suggestions reflect searches from roughly the last day; trending terms appear within an hour.
3. Remove offensive or blocked terms.

### Non-functional

- 20 million daily users, ~10 searches each, ~6 keystrokes per search → requests on every keystroke.
- Responses in under 50 ms end to end, so the server's share is a few milliseconds.
- Highly available; slightly stale suggestions are fine.

### Out of scope

Spelling correction, personalisation (a follow-up), and the search results themselves.

## Estimates

| Quantity | Working | Result |
|---|---|---|
| Suggestion requests | 2 × 10⁷ × 10 × 6 / 10⁵ | **~12,000/s**, peak ~50,000/s |
| Distinct queries worth suggesting | top queries after filtering | **~10 million** |
| Trie size | ~10⁷ queries × ~20 chars, shared prefixes, top-5 lists per node | **a few GB**: fits in memory per server |

The whole structure fits in one server's memory, so it can be **replicated** to many servers and served without a database.

## The data structure: a trie with top-k at every node

A [trie](/learn/dsa/implement-trie) stores strings by their characters: the path from the root spells a prefix. Finding all completions of a prefix normally means walking the whole subtree below it, which is slow for short prefixes like "s". The trick for autocomplete is to **store the top 5 completions at every node** when the trie is built. A lookup then walks down the prefix (one step per character) and returns the list already sitting there: O(length of prefix), regardless of how many completions exist.

The cost is memory (a short list per node) and build time, both fine because the trie is built offline and rebuilt periodically.

The code builds such a trie from (query, count) pairs and answers prefix lookups. Ties in count are broken alphabetically, so results are deterministic.


```go
package main

import (
	"fmt"
	"slices"
	"sort"
	"strings"
)

const k = 3

type entry struct {
	q string
	n int
}

type node struct {
	kids map[rune]*node
	top  []entry // the best k completions of this prefix
}

func newNode() *node { return &node{kids: map[rune]*node{}} }

// better orders by count, highest first, then alphabetically.
func better(a, b entry) bool { return a.n > b.n || (a.n == b.n && a.q < b.q) }

type Autocomplete struct{ root *node }

// Build inserts every query and records it in the top-k list of each prefix node.
func Build(counts map[string]int) *Autocomplete {
	root := newNode()
	for q, n := range counts {
		cur := root
		for _, c := range q {
			if cur.kids[c] == nil {
				cur.kids[c] = newNode()
			}
			cur = cur.kids[c]
			cur.top = append(cur.top, entry{q, n})
			sort.Slice(cur.top, func(i, j int) bool { return better(cur.top[i], cur.top[j]) })
			if len(cur.top) > k {
				cur.top = cur.top[:k]
			}
		}
	}
	return &Autocomplete{root}
}

// Suggest walks the prefix and returns the stored list: no subtree search.
func (a *Autocomplete) Suggest(prefix string) []string {
	cur := a.root
	for _, c := range strings.ToLower(prefix) {
		if cur = cur.kids[c]; cur == nil {
			return nil
		}
	}
	out := []string{}
	for _, e := range cur.top {
		out = append(out, e.q)
	}
	return out
}

// --- tests ---
func main() {
	a := Build(map[string]int{
		"shoes": 900, "shirt": 700, "shorts": 700, "shoe rack": 300,
		"shampoo": 650, "sharpener": 20, "socks": 500,
	})
	check := func(p string, want ...string) {
		if got := a.Suggest(p); !slices.Equal(got, want) {
			panic(fmt.Sprint(p, ": ", got))
		}
	}
	check("s", "shoes", "shirt", "shorts")
	check("sh", "shoes", "shirt", "shorts")
	check("sho", "shoes", "shorts", "shoe rack")
	check("SHA", "shampoo", "sharpener")
	check("so", "socks")
	check("x")
	fmt.Println("ok")
}
```

```javascript
const K = 3;

// Orders by count, highest first, then alphabetically.
const better = (a, b) => b.n - a.n || (a.q < b.q ? -1 : a.q > b.q ? 1 : 0);

class Autocomplete {
  #root = { kids: new Map(), top: [] };

  // Inserts every query and records it in the top-k list of each prefix node.
  constructor(counts) {
    for (const [q, n] of Object.entries(counts)) {
      let cur = this.#root;
      for (const c of q) {
        if (!cur.kids.has(c)) cur.kids.set(c, { kids: new Map(), top: [] });
        cur = cur.kids.get(c);
        cur.top.push({ q, n });
        cur.top.sort(better);
        cur.top.length = Math.min(cur.top.length, K);
      }
    }
  }

  // Walks the prefix and returns the stored list: no subtree search.
  suggest(prefix) {
    let cur = this.#root;
    for (const c of prefix.toLowerCase()) {
      cur = cur.kids.get(c);
      if (!cur) return [];
    }
    return cur.top.map((e) => e.q);
  }
}

// --- tests ---
const a = new Autocomplete({
  shoes: 900, shirt: 700, shorts: 700, 'shoe rack': 300,
  shampoo: 650, sharpener: 20, socks: 500,
});
const check = (p, ...want) => {
  const got = a.suggest(p).join();
  if (got !== want.join()) throw new Error(`${p}: ${got}`);
};
check('s', 'shoes', 'shirt', 'shorts');
check('sh', 'shoes', 'shirt', 'shorts');
check('sho', 'shoes', 'shorts', 'shoe rack');
check('SHA', 'shampoo', 'sharpener');
check('so', 'socks');
check('x');
console.log('ok');
```

```python
K = 3


class Node:
    __slots__ = ("kids", "top")

    def __init__(self):
        self.kids = {}
        self.top = []  # the best K completions of this prefix: (-count, query)


class Autocomplete:
    def __init__(self, counts):
        """Inserts every query and records it in the top-K list of each prefix node."""
        self.root = Node()
        for q, n in counts.items():
            cur = self.root
            for c in q:
                cur = cur.kids.setdefault(c, Node())
                cur.top.append((-n, q))  # sorts by count descending, then alphabetically
                cur.top.sort()
                del cur.top[K:]

    def suggest(self, prefix):
        """Walks the prefix and returns the stored list: no subtree search."""
        cur = self.root
        for c in prefix.lower():
            cur = cur.kids.get(c)
            if cur is None:
                return []
        return [q for _, q in cur.top]

# --- tests ---
a = Autocomplete({
    "shoes": 900, "shirt": 700, "shorts": 700, "shoe rack": 300,
    "shampoo": 650, "sharpener": 20, "socks": 500,
})
assert a.suggest("s") == ["shoes", "shirt", "shorts"]
assert a.suggest("sh") == ["shoes", "shirt", "shorts"]
assert a.suggest("sho") == ["shoes", "shorts", "shoe rack"]
assert a.suggest("SHA") == ["shampoo", "sharpener"]
assert a.suggest("so") == ["socks"]
assert a.suggest("x") == []
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Autocomplete {
    static final int K = 3;
    record Entry(String q, int n) {}
    static final Comparator<Entry> BETTER = Comparator.comparingInt((Entry e) -> -e.n()).thenComparing(Entry::q);

    static final class Node {
        final Map<Character, Node> kids = new HashMap<>();
        final List<Entry> top = new ArrayList<>(); // the best K completions of this prefix
    }

    private final Node root = new Node();

    /** Inserts every query and records it in the top-K list of each prefix node. */
    Autocomplete(Map<String, Integer> counts) {
        counts.forEach((q, n) -> {
            Node cur = root;
            for (char c : q.toCharArray()) {
                cur = cur.kids.computeIfAbsent(c, x -> new Node());
                cur.top.add(new Entry(q, n));
                cur.top.sort(BETTER);
                if (cur.top.size() > K) cur.top.remove(K);
            }
        });
    }

    /** Walks the prefix and returns the stored list: no subtree search. */
    List<String> suggest(String prefix) {
        Node cur = root;
        for (char c : prefix.toLowerCase().toCharArray()) {
            cur = cur.kids.get(c);
            if (cur == null) return List.of();
        }
        return cur.top.stream().map(Entry::q).toList();
    }
}

// --- tests ---
class Main {
    static void check(Autocomplete a, String p, String... want) {
        if (!a.suggest(p).equals(List.of(want))) throw new RuntimeException(p + ": " + a.suggest(p));
    }

    public static void main(String[] args) {
        Autocomplete a = new Autocomplete(Map.of(
            "shoes", 900, "shirt", 700, "shorts", 700, "shoe rack", 300,
            "shampoo", 650, "sharpener", 20, "socks", 500));
        check(a, "s", "shoes", "shirt", "shorts");
        check(a, "sh", "shoes", "shirt", "shorts");
        check(a, "sho", "shoes", "shorts", "shoe rack");
        check(a, "SHA", "shampoo", "sharpener");
        check(a, "so", "socks");
        check(a, "x");
        System.out.println("ok");
    }
}
```

## How the code works

While building, each query walks down the trie one character at a time, and at **every node on its path** it's offered to that node's top list, which is sorted and trimmed to k. So the node for "sho" ends up holding the three most popular queries starting with "sho": "shoes" (900), "shorts" (700) and "shoe rack" (300). "shirt" ties with "shorts" at 700 and wins alphabetically at "s" and "sh". A lookup is just a walk down the prefix: three steps for "sho", whatever the size of the trie. Lowercasing the prefix makes "SHA" match.

## High-level design

```text
search logs ──▶ stream/batch aggregation (counts per query, last 24 h, filtered)
                          │ every hour
                          ▼
                   trie builder ──▶ serialized trie snapshot ──▶ object storage
                                                                    │ servers download & swap
client ──(debounced keystrokes)──▶ CDN/edge cache ──▶ suggestion servers (trie in memory) ──▶ top 5
```

**Offline:** search logs flow into an aggregation job that counts queries over a sliding window (the last day, with recent hours weighted higher so trends rise quickly). Filters remove blocked terms, personal data (queries that look like phone numbers or emails), and rare queries (fewer than, say, 10 distinct users, which also protects privacy). The builder produces a new trie snapshot every hour.

**Online:** suggestion servers load the snapshot into memory and swap it in atomically, keeping the old one until the swap is done. Each server holds the whole trie, so any server answers any prefix; add servers for throughput. If the trie outgrows one machine, **shard by prefix range** (a–f, g–m…), with a router that sends each prefix to its shard.

## Deep dives

### Reducing requests

- The client **debounces**: it waits ~100 ms after a keystroke before asking, so fast typists don't send a request per letter.
- Responses for short prefixes are identical for everyone, so cache them at the **CDN** and in the browser for a few minutes; one- and two-letter prefixes are most of the traffic and nearly all cache hits.
- The client can filter the previous response locally when the user types one more letter, if the list was long enough.

### Freshness and trends

An hourly rebuild means a breaking-news term takes up to an hour to appear. For faster trends, keep a small **real-time layer**: a stream job counts the last 15 minutes and maintains a short list of trending queries per short prefix, merged with the trie's results at serving time.

### Safety

Autocomplete puts words in users' mouths, so filtering matters: a blocklist applied at build time, plus a fast "kill switch" list checked at serving time so a harmful suggestion can be removed in minutes, without waiting for a rebuild.

### Personalisation

Blend in the user's own recent searches (stored per user, client-side or in a small store) and boost suggestions by location or language. The global trie stays shared; personal results are merged on top.

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Top-k stored at every node | lookups are O(prefix length) | more memory; trie must be rebuilt to change rankings |
| Offline hourly builds | serving is simple and fast | up to an hour of staleness, patched by a trending layer |
| Whole trie on every server | no coordination; scale by adding servers | each server needs GBs of memory |
| CDN caching of short prefixes | removes most traffic | short-prefix suggestions lag by the cache TTL |

## Questions interviewers ask

- **How do you return the top suggestions for a prefix quickly?** Precompute the top k at every trie node, so a lookup only walks the prefix.
- **Why not query the database on each keystroke?** Too many requests and too much scanning; the data changes slowly, so precompute and serve from memory.
- **How do suggestions stay current?** Rebuild the trie periodically from aggregated logs, plus a small real-time trending layer.
- **How do you scale to 50,000 requests a second?** Replicate the in-memory trie across servers, debounce on the client, and cache short prefixes at the CDN.
- **What if the trie doesn't fit on one machine?** Shard by prefix range.
- **How do you stop offensive suggestions?** Filter at build time and keep a serving-time blocklist for immediate removal.
