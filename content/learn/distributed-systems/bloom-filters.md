---
title: 'Bloom Filters: Probabilistic Membership in Very Little Memory'
summary: >-
  How Bloom filters answer "definitely not" or "maybe" with a few bits per item:
  how they work, sizing them, where databases and caches use them, and related
  sketches: counting and cuckoo filters, Count-Min Sketch and HyperLogLog.
status: published
updated: '2026-12-06'
level: intermediate
---

# Bloom Filters: Probabilistic Membership in Very Little Memory

## Avoiding work that would find nothing

A database stores data in many immutable files on disk (an LSM tree, as in Cassandra or RocksDB). To read a key, it may have to check a dozen files, each check costing a disk read, and most of those files don't contain the key at all. A complete index of every key in memory would be too large.

What the database actually needs is a cheap answer to "could this file contain the key?" where "no" is always right and "maybe" is usually right. That's a **Bloom filter**, invented by Burton Bloom in 1970. With about 10 bits per item, it answers "definitely not" or "probably yes" with a 1% false-positive rate, and it never gives a false negative.

![Flowchart: a read for user:42 first checks the SSTable's Bloom filter; if any of its seven bits is zero the key is definitely not in the file and the disk read is skipped; if all are set the database reads from disk, usually finding the row, and about one time in a hundred finding nothing, which costs one wasted read](/diagrams/bloom-filters/lookup.svg)

## How it works

A Bloom filter is an array of *m* bits, all zero at first, and *k* hash functions.

- **Add** an item: hash it *k* ways and set those *k* bits.
- **Check** an item: hash it the same way. If any bit is 0, the item was definitely never added. If all are 1, it probably was, though other items may have set those bits.

![Flowchart: adding alice sets bits 2, 9 and 13, and adding bob sets bits 5, 9 and 11; checking carol finds bit 7 unset, so carol is definitely absent; checking dave finds bits 5, 11 and 13 all set by other items, so dave looks present though never added, a false positive](/diagrams/bloom-filters/bits.svg)

You can't remove items, because clearing a bit might also remove other items that share it, and you can't list what's inside.

Real implementations get the *k* hashes from two (the Kirsch–Mitzenmacher trick: position *i* is `h1 + i·h2`):

The tests size a filter for 1,000 items at 1% (9,586 bits and 7 hashes), add 1,000 keys, check every one is found (no false negatives, ever), and check that about 1% of 10,000 keys never added are reported present.


```go
package main

import (
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"math"
)

type Bloom struct {
	bits []uint64
	m, k uint64
}

// NewBloom sizes the filter for n items at false-positive rate p.
func NewBloom(n int, p float64) *Bloom {
	m := uint64(math.Ceil(-float64(n) * math.Log(p) / (math.Ln2 * math.Ln2)))
	k := uint64(math.Round(float64(m) / float64(n) * math.Ln2))
	return &Bloom{bits: make([]uint64, (m+63)/64), m: m, k: k}
}

func (b *Bloom) positions(key string) []uint64 {
	sum := sha256.Sum256([]byte(key))
	h1 := binary.LittleEndian.Uint64(sum[:8])
	h2 := binary.LittleEndian.Uint64(sum[8:16]) | 1
	pos := make([]uint64, b.k)
	for i := range pos {
		pos[i] = (h1 + uint64(i)*h2) % b.m
	}
	return pos
}

func (b *Bloom) Add(key string) {
	for _, p := range b.positions(key) {
		b.bits[p/64] |= 1 << (p % 64)
	}
}

func (b *Bloom) MightContain(key string) bool {
	for _, p := range b.positions(key) {
		if b.bits[p/64]&(1<<(p%64)) == 0 {
			return false
		}
	}
	return true
}

// --- tests ---
func main() {
	b := NewBloom(1_000, 0.01)
	if b.m != 9_586 || b.k != 7 {
		panic(fmt.Sprint(b.m, b.k))
	}
	for i := range 1_000 {
		b.Add(fmt.Sprint("user:", i))
	}
	for i := range 1_000 {
		if !b.MightContain(fmt.Sprint("user:", i)) {
			panic("a Bloom filter never forgets an added key")
		}
	}
	fp := 0
	for i := range 10_000 {
		if b.MightContain(fmt.Sprint("other:", i)) {
			fp++
		}
	}
	if fp < 50 || fp > 200 {
		panic(fmt.Sprint("about 1% false positives: ", fp))
	}
	fmt.Println("ok")
}
```

```java
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.BitSet;

// In production, Guava's BloomFilter is a well-tested choice; this shows what it does.
class Bloom {
    final int m, k;
    private final BitSet bits;

    /** Sized for n items at false-positive rate p. */
    Bloom(int n, double p) {
        m = (int) Math.ceil(-n * Math.log(p) / (Math.log(2) * Math.log(2)));
        k = (int) Math.round((double) m / n * Math.log(2));
        bits = new BitSet(m);
    }

    private int[] positions(String key) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8));
            ByteBuffer buf = ByteBuffer.wrap(d).order(ByteOrder.LITTLE_ENDIAN);
            long h1 = buf.getLong(0), h2 = buf.getLong(8) | 1;
            int[] pos = new int[k];
            for (int i = 0; i < k; i++) pos[i] = (int) Long.remainderUnsigned(h1 + i * h2, m);
            return pos;
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    void add(String key) { for (int p : positions(key)) bits.set(p); }

    boolean mightContain(String key) {
        for (int p : positions(key)) if (!bits.get(p)) return false;
        return true;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Bloom b = new Bloom(1_000, 0.01);
        if (b.m != 9_586 || b.k != 7) throw new RuntimeException(b.m + " " + b.k);
        for (int i = 0; i < 1_000; i++) b.add("user:" + i);
        for (int i = 0; i < 1_000; i++) if (!b.mightContain("user:" + i)) throw new RuntimeException("never forgets");
        int fp = 0;
        for (int i = 0; i < 10_000; i++) if (b.mightContain("other:" + i)) fp++;
        if (fp < 50 || fp > 200) throw new RuntimeException("about 1% false positives: " + fp);
        System.out.println("ok");
    }
}
```

```python
import hashlib
import math


class Bloom:
    def __init__(self, n, p):
        """Sized for n items at false-positive rate p."""
        self.m = math.ceil(-n * math.log(p) / math.log(2) ** 2)
        self.k = round(self.m / n * math.log(2))
        self.bits = bytearray((self.m + 7) // 8)

    def _positions(self, key):
        d = hashlib.sha256(key.encode()).digest()
        h1 = int.from_bytes(d[:8], "little")
        h2 = int.from_bytes(d[8:16], "little") | 1
        return [(h1 + i * h2) % self.m for i in range(self.k)]

    def add(self, key):
        for p in self._positions(key):
            self.bits[p // 8] |= 1 << (p % 8)

    def might_contain(self, key):
        return all(self.bits[p // 8] >> (p % 8) & 1 for p in self._positions(key))

# --- tests ---
b = Bloom(1_000, 0.01)
assert (b.m, b.k) == (9_586, 7)
for i in range(1_000):
    b.add(f"user:{i}")
assert all(b.might_contain(f"user:{i}") for i in range(1_000)), "a Bloom filter never forgets an added key"
fp = sum(b.might_contain(f"other:{i}") for i in range(10_000))
assert 50 <= fp <= 200, f"about 1% false positives: {fp}"
print("ok")
```

```javascript
// FNV-1a with a seed, giving two independent 32-bit hashes
function fnv(s, seed) {
  let h = 0x811c9dc5 ^ seed;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193);
  return h >>> 0;
}

class Bloom {
  constructor(n, p) {
    // sized for n items at false-positive rate p
    this.m = Math.ceil((-n * Math.log(p)) / Math.LN2 ** 2);
    this.k = Math.round((this.m / n) * Math.LN2);
    this.bits = new Uint8Array(Math.ceil(this.m / 8));
  }
  #positions(key) {
    const h1 = fnv(key, 0), h2 = (fnv(key, 0x9e3779b9) | 1) >>> 0; // | makes it signed; >>> 0 undoes that
    return Array.from({ length: this.k }, (_, i) => (h1 + i * h2) % this.m);
  }
  add(key) {
    for (const p of this.#positions(key)) this.bits[p >> 3] |= 1 << (p & 7);
  }
  mightContain(key) {
    return this.#positions(key).every((p) => this.bits[p >> 3] & (1 << (p & 7)));
  }
}

// --- tests ---
const b = new Bloom(1_000, 0.01);
if (b.m !== 9_586 || b.k !== 7) throw new Error(`${b.m} ${b.k}`);
for (let i = 0; i < 1_000; i++) b.add(`user:${i}`);
for (let i = 0; i < 1_000; i++) if (!b.mightContain(`user:${i}`)) throw new Error('never forgets');
let fp = 0;
for (let i = 0; i < 10_000; i++) if (b.mightContain(`other:${i}`)) fp++;
if (fp < 50 || fp > 200) throw new Error(`about 1% false positives: ${fp}`);
console.log('ok');
```

## Sizing

For *n* items and a target false-positive rate *p*:

- bits needed: *m* = −*n* · ln *p* / (ln 2)², about **1.44 · log₂(1/*p*) bits per item**;
- best number of hashes: *k* = (*m*/*n*) · ln 2.

| False-positive rate | Bits per item | Hashes | Memory for 100 million items |
|---|---|---|---|
| 10% | 4.8 | 3 | about 60 MB |
| 1% | 9.6 | 7 | about 120 MB |
| 0.1% | 14.4 | 10 | about 180 MB |

Each tenfold improvement costs about 4.8 more bits per item. Storing the 100 million keys themselves would take gigabytes.

Size for the number of items you'll really have. Past capacity, the false-positive rate climbs quickly. If you can't predict the count, a **scalable Bloom filter** adds new, larger filters as each fills, or you rebuild periodically.

## Where they're used

- **LSM-tree databases**: Cassandra, ScyllaDB, HBase, RocksDB and LevelDB keep a filter per file to skip disk reads for absent keys.
- **CDNs**: Akamai has described using a Bloom filter to avoid caching "one-hit wonders", objects requested only once, by caching something only on its second request.
- **Distributed joins**: send a Bloom filter of one side's keys to the other side, which drops rows that can't match before shipping them over the network.
- **Avoiding wasted lookups**: "has this user seen this item?", "is this username possibly taken?", "is this URL possibly malicious?", followed by an exact check only on "maybe".
- **Redis**: the Bloom module in Redis Stack offers `BF.ADD` and `BF.EXISTS`.

The pattern is always the same: a cheap filter in front of an expensive exact check, where false positives cost a little and false negatives would be wrong.

## Related structures

| Structure | Answers | Notes |
|---|---|---|
| Counting Bloom filter | Membership, with removal | Small counters instead of bits; roughly four times the memory |
| Cuckoo filter (Fan et al., 2014) | Membership, with removal | Stores short fingerprints in a cuckoo hash table; smaller than Bloom below about 3% false positives; inserts can fail when nearly full |
| Quotient or XOR filters | Membership | Cache-friendly or very compact; XOR filters are built once and are immutable |
| Count-Min Sketch | "About how many times have we seen X?" | Overestimates, never underestimates; good for heavy hitters and rate limiting |
| HyperLogLog | "About how many distinct items?" | About 1–2% error in a few kilobytes; Redis `PFADD` and `PFCOUNT` |

Bloom filters with the same size and hashes can be **merged** with a bitwise OR, giving the union, which is handy for combining filters built on different nodes.

## Key takeaways

- A Bloom filter answers "definitely not" or "maybe" using about 10 bits per item at 1% false positives, and never gives a false negative.
- Put it in front of an expensive check, so "no" saves the work and "maybe" costs one extra check.
- Size it from the expected item count and target rate. Overfilling ruins accuracy.
- Standard Bloom filters can't delete. Counting or cuckoo filters can.
- Use Count-Min Sketch for frequencies and HyperLogLog for distinct counts.

## Questions interviewers ask

1. **A filter sized for 1 million items now holds 5 million. What happens?** The false-positive rate rises steeply toward "always maybe". Rebuild it larger, or use a scalable filter.
2. **Can a Bloom filter tell you a username is available?** It can say "definitely not taken". A "maybe taken" still needs a database check.
3. **Why might a cuckoo filter be a better choice?** You need deletions, or a low false-positive rate in less space.
4. **How do you combine filters from 10 nodes?** OR them together, if they share size and hash functions.
5. **When is a false positive actually harmful?** When the "maybe" isn't followed by an exact check, for example blocking a user because a filter wrongly says they're on a block list.
