---
title: Maps in depth
summary: >-
  How Go maps work since the Swiss table rewrite in Go 1.24, what the older
  bucket design looked like, why maps never shrink, why concurrent writes
  crash, and when a slice or sync.Map is the better choice.
status: published
updated: '2026-12-06'
level: intermediate
---

# Maps in depth

A session store held a million entries during a traffic spike. The spike passed, the sessions expired, and `delete` removed every one of them. `len(sessions)` is back to 2,000, but the process still holds over a gigabyte for that map.

Go maps never shrink. Deleting an entry frees its slot for reuse, but the table itself keeps the size it grew to. That's one of several behaviours that only make sense once you know how a map is built.

## A hash table

A map is a hash table. Each key goes through a hash function that turns it into a 64-bit number, and that number decides where the key lives. Two keys landing in the same place is a collision, and the table's job is to handle collisions cheaply so lookups stay O(1) on average.

The hash function is chosen per key type by the compiler, uses AES instructions where the CPU has them, and is seeded randomly for every map. The same key hashes differently in different maps and different runs. That stops "hash flooding" attacks, where someone sends thousands of keys chosen to collide and turns your map into a slow list.

## Swiss tables (Go 1.24 and later)

Go 1.24 rewrote the built-in map. Most tutorials and interview answers written before 2025 describe the old design, so it's worth knowing both; this is the one that runs today.

- Storage is split into **groups of 8 slots**. Each group has a 64-bit control word: one byte per slot saying empty, deleted, or full plus 7 bits of that key's hash (called H2).
- The other 57 bits of the hash (H1) choose which group to look in first.
- A lookup compares H2 against all eight control bytes in one operation, using SIMD instructions where available. Only slots whose fingerprint matches get the real `==` comparison. If the group has an empty slot and no match, the key is definitely absent; otherwise the lookup moves on to the next group.
- A big map is a **directory of tables**, each holding up to 1,024 entries. When a table passes its maximum load (7/8 full), only that table splits in two. No single insert ever has to rehash the whole map.
- Maps of up to 8 entries are a single group with no directory at all.

The result is fewer memory reads per lookup and denser storage than the old design.

![Flowchart: a key's 64-bit hash splits into H1, 57 bits that choose the group to look in, and H2, a 7-bit fingerprint compared against all eight control bytes of that group in one operation; only slots whose fingerprint matches get a full key comparison](/diagrams/go/maps-internals.svg)

## The classic design (Go 1.23 and earlier)

| Term | What it meant |
|---|---|
| `hmap` | The map header: count, number of buckets as a power of two, hash seed, pointer to the buckets. |
| Bucket (`bmap`) | 8 keys, 8 values and 8 "top hash" bytes. A full bucket chained to an overflow bucket. |
| Growth | Past an average of 6.5 entries per bucket, a bucket array twice the size was allocated. |
| Evacuation | Entries moved from old buckets to new ones a little at a time, on each insert or delete, to avoid one long pause. |

If an interviewer asks about buckets and evacuation, they're asking about this design. Say so, and mention that Go 1.24 replaced it.

## Behaviour that follows from the design

| Behaviour | What to do about it |
|---|---|
| **Maps never shrink.** Deleted slots are kept for reuse. | To release memory after a spike, copy the live entries into a new map and drop the old one. |
| **Iteration order is random.** It starts at a random position on purpose. | Sort the keys when order matters: `slices.Sorted(maps.Keys(m))`. |
| **Values can't be addressed.** Entries move when tables split. | `&m[k]` and `m[k].Field = v` don't compile. Read, modify, write back, or store pointers. |
| **Large values are stored inline.** | `map[K]*Big` can be cheaper than `map[K]Big` when values are large and updated often. |
| **Growth is incremental but not free.** | Pre-size with `make(map[K]V, n)` when you know roughly how many entries there will be. |

## Keys

Keys must support `==`. Two traps:

- **Float keys and NaN.** `NaN != NaN`, so a NaN key can be inserted but never found again.
- **Interface keys.** `map[any]V` compiles with any key, but inserting a slice as the key panics at run time, because slices aren't comparable.

## Concurrency

A map is not safe for concurrent use. Concurrent reads are fine. A write at the same time as any other access is a data race, and the runtime often detects it and stops the whole program with `fatal error: concurrent map writes`. That's a fatal error, not a panic: `recover` can't catch it.

Protect a shared map with a mutex:

```go
type Counter struct {
	mu sync.RWMutex
	m  map[string]int
}

func (c *Counter) Inc(k string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.m[k]++
}

func (c *Counter) Get(k string) int {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.m[k]
}
```

Or use `sync.Map`, which suits read-mostly data and goroutines working on separate keys. Since Go 1.24 it's built on a concurrent hash trie, which made its writes much cheaper. For general read-write use, a plain map with a mutex is still simpler and typed. The [sync lesson](/learn/go/sync-package) compares them.

## When not to use a map

A map costs a hash plus a few memory reads per operation. For small integer keys, such as IDs from 0 to 1000, a slice indexed by the key is faster. For a handful of entries, a linear scan of a slice often beats hashing. For a set, use `map[T]struct{}`: the empty struct takes no space.

`hash/maphash` gives you the runtime's fast seeded hash for your own structures, such as Bloom filters or sharding: `maphash.String(seed, s)`, or `maphash.Comparable(seed, v)` since Go 1.24. Its output isn't stable across processes, so never store it.

## Questions interviewers ask

- **How is a Go map implemented today?** Since Go 1.24, as Swiss tables: groups of 8 slots with control bytes holding 7-bit hash fingerprints, checked 8 at a time, inside a directory of tables that split independently.
- **What were buckets and evacuation?** The design before 1.24: buckets of 8 with overflow chains, doubled and migrated incrementally when the load passed 6.5.
- **Why is map iteration order random?** So code can't depend on an order the implementation doesn't promise, and so the implementation can change.
- **Do maps shrink after deletes?** No. Copy into a new map to release memory.
- **Why can't you take the address of a map value?** Entries move when the table grows, which would leave the pointer dangling.
- **What happens with concurrent map writes?** A data race; the runtime often stops the program with a fatal error that can't be recovered.
- **Why are map hashes seeded randomly?** To defeat hash-flooding attacks that send keys chosen to collide.
- **When is a slice better than a map?** For small dense integer keys, or very few entries.
