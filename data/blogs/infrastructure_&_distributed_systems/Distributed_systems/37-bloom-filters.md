---
title: "Bloom Filters - Probabilistic Membership with Perfect Efficiency"
description: "Implementing Bloom filters, Counting Bloom filters, Cuckoo filters, and Count-Min Sketch for high-performance membership testing and frequency estimation."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["bloom-filters", "probabilistic-data-structures", "performance", "cuckoo-filter"]
date: "2024-03-09"
author: "DevSwiftTools"
readtime: "50"
---

# Part 37: Bloom Filters - Probabilistic Membership with Perfect Efficiency

---

## 🔥 The Problem

We built a web crawler that discovered 10 billion URLs. Before fetching a new URL, we needed to check if we'd already crawled it. The naive approach—store all URLs in a hash set—required 640 GB of memory (assuming 64-byte average URL length).

We couldn't afford 640 GB of RAM on every crawler instance. We tried moving the set to Redis, but with 100,000 URL lookups per second, the network latency became the bottleneck. Checking against a database was even slower—10ms per lookup meant only 100 lookups per second.

Meanwhile, URLs kept arriving faster than we could check them. The queue grew. The crawl fell behind. Some URLs were fetched multiple times because the "seen" check was too slow. We were wasting bandwidth, annoying webmasters, and missing new content.

**The numbers that hurt:**
- 10 billion URLs × 64 bytes average = 640 GB
- Memory cost at cloud rates: $3,000/month per instance
- Network latency to check remote set: 1-5ms
- Database lookup: 10ms
- Required throughput: 100,000 checks/second
- Acceptable duplicate fetches: < 1%

**What we needed:**
- Check membership in constant time
- Fit in memory (< 10 GB)
- Never miss a URL we've seen (no false negatives)
- Tolerate occasional false positives (saying "seen" when not)

---

## 💡 Inspiration

### Burton Howard Bloom (1970)

Burton Bloom invented the Bloom filter in 1970 while working on spell-checking. The problem was similar: checking if a word was in a large dictionary without loading the entire dictionary into memory.

His insight was radical: instead of storing items, store their "shadows"—hash positions in a bit array. You can't reconstruct what was stored, but you can check if something was probably stored. The space savings were dramatic.

### Database Systems (1980s-present)

LSM-tree databases like LevelDB, RocksDB, Cassandra, and HBase use Bloom filters to avoid unnecessary disk reads. Each SSTable (sorted string table) has an associated Bloom filter. Before reading a file from disk to find a key, the database checks the Bloom filter. A negative result means the key is definitely not in that file—saving an I/O operation.

This single optimization can reduce disk reads by 10x or more for workloads with many point lookups.

### Network Security and Spam Filtering

Safe Browsing (used by Chrome, Firefox, and Safari) uses Bloom filters to check URLs against a list of known-malicious sites. The full list would be too large to download, but a Bloom filter fits easily. False positives mean occasionally warning about safe sites; false negatives (missing dangerous sites) never occur.

Email spam filters use similar techniques. Bloom filters track known-spam signatures compactly.

### Modern Alternatives

Research has produced improved probabilistic data structures:
- **Cuckoo filters** (2014): Support deletion, better space efficiency for lower FPR
- **Quotient filters**: Cache-friendly, support deletion and counting
- **XOR filters**: Even more space-efficient but immutable
- **Ribbon filters**: New Google research, very space-efficient

---

## 🛠️ The Solution

Bloom filters are probabilistic data structures that answer membership queries with perfect recall (no false negatives) but imperfect precision (some false positives).

### Probabilistic Data Structure Comparison

| Structure | Space per item | False Positive Rate | Deletion | Use Case |
|-----------|---------------|---------------------|----------|----------|
| **Hash Set** | 64+ bits | 0% | Yes | Exact membership |
| **Bloom Filter** | ~10 bits @ 1% FPR | Configurable | No | Space-efficient membership |
| **Counting Bloom** | ~40 bits | Similar | Yes | Membership with deletion |
| **Cuckoo Filter** | ~12 bits @ 1% FPR | Configurable | Yes | General purpose |
| **Count-Min Sketch** | Varies | N/A (counting) | Limited | Frequency estimation |

### Bloom Filter Mathematics

| Target FPR | Bits per item | Optimal k | Example: 1B items |
|------------|---------------|-----------|-------------------|
| 10% | 4.8 | 3 | 600 MB |
| 1% | 9.6 | 7 | 1.2 GB |
| 0.1% | 14.4 | 10 | 1.8 GB |
| 0.01% | 19.2 | 13 | 2.4 GB |

---

## 🔍 Detailed Explanation

### Classic Bloom Filter Implementation

Let's implement a production-ready Bloom filter in Go.

```go
// Filename: bloom/bloom.go
package bloom

import (
    "encoding/binary"
    "hash"
    "hash/fnv"
    "math"
    "sync"
)

// BloomFilter is a space-efficient probabilistic data structure
type BloomFilter struct {
    bits    []uint64    // Bit array stored as uint64 words
    size    uint64      // Number of bits
    k       uint        // Number of hash functions
    count   uint64      // Number of items added
    mu      sync.RWMutex
}

// New creates a Bloom filter optimized for n items with target false positive rate p
func New(n uint64, p float64) *BloomFilter {
    // Calculate optimal size: m = -n*ln(p) / (ln(2)^2)
    m := uint64(math.Ceil(-float64(n) * math.Log(p) / (math.Ln2 * math.Ln2)))

    // Calculate optimal k: k = (m/n) * ln(2)
    k := uint(math.Ceil(float64(m) / float64(n) * math.Ln2))

    // Minimum 1 hash function
    if k < 1 {
        k = 1
    }

    return NewWithSize(m, k)
}

// NewWithSize creates a Bloom filter with specific size and hash count
func NewWithSize(m uint64, k uint) *BloomFilter {
    // Round up to multiple of 64 for word alignment
    size := ((m + 63) / 64) * 64

    return &BloomFilter{
        bits: make([]uint64, size/64),
        size: size,
        k:    k,
    }
}

// Add adds an item to the filter
func (bf *BloomFilter) Add(data []byte) {
    bf.mu.Lock()
    defer bf.mu.Unlock()

    h1, h2 := bf.hash(data)

    for i := uint(0); i < bf.k; i++ {
        // Use double hashing: h(i) = h1 + i*h2
        pos := (h1 + uint64(i)*h2) % bf.size
        bf.setBit(pos)
    }

    bf.count++
}

// AddString adds a string to the filter
func (bf *BloomFilter) AddString(s string) {
    bf.Add([]byte(s))
}

// Contains tests if an item might be in the filter
// Returns true if the item might be present (with probability of false positive)
// Returns false if the item is definitely not present
func (bf *BloomFilter) Contains(data []byte) bool {
    bf.mu.RLock()
    defer bf.mu.RUnlock()

    h1, h2 := bf.hash(data)

    for i := uint(0); i < bf.k; i++ {
        pos := (h1 + uint64(i)*h2) % bf.size
        if !bf.getBit(pos) {
            return false
        }
    }

    return true
}

// ContainsString tests if a string might be in the filter
func (bf *BloomFilter) ContainsString(s string) bool {
    return bf.Contains([]byte(s))
}

// hash computes two independent hashes using FNV
// We use the "less hashing" technique: k hashes from 2 base hashes
func (bf *BloomFilter) hash(data []byte) (uint64, uint64) {
    // FNV-1a hash
    h := fnv.New64a()
    h.Write(data)
    h1 := h.Sum64()

    // Second hash: add a salt byte and hash again
    h.Reset()
    h.Write(data)
    h.Write([]byte{0x01})
    h2 := h.Sum64()

    return h1, h2
}

// setBit sets the bit at position pos
func (bf *BloomFilter) setBit(pos uint64) {
    word := pos / 64
    bit := pos % 64
    bf.bits[word] |= (1 << bit)
}

// getBit gets the bit at position pos
func (bf *BloomFilter) getBit(pos uint64) bool {
    word := pos / 64
    bit := pos % 64
    return (bf.bits[word] & (1 << bit)) != 0
}

// Count returns the number of items added
func (bf *BloomFilter) Count() uint64 {
    bf.mu.RLock()
    defer bf.mu.RUnlock()
    return bf.count
}

// FalsePositiveRate returns the estimated current false positive rate
func (bf *BloomFilter) FalsePositiveRate() float64 {
    bf.mu.RLock()
    defer bf.mu.RUnlock()

    // FPR = (1 - e^(-kn/m))^k
    n := float64(bf.count)
    m := float64(bf.size)
    k := float64(bf.k)

    return math.Pow(1-math.Exp(-k*n/m), k)
}

// FillRatio returns the fraction of bits set to 1
func (bf *BloomFilter) FillRatio() float64 {
    bf.mu.RLock()
    defer bf.mu.RUnlock()

    var setBits uint64
    for _, word := range bf.bits {
        setBits += uint64(popcount(word))
    }

    return float64(setBits) / float64(bf.size)
}

// popcount counts the number of set bits in a uint64
func popcount(x uint64) int {
    // Use parallel bit counting algorithm
    x = x - ((x >> 1) & 0x5555555555555555)
    x = (x & 0x3333333333333333) + ((x >> 2) & 0x3333333333333333)
    x = (x + (x >> 4)) & 0x0f0f0f0f0f0f0f0f
    return int((x * 0x0101010101010101) >> 56)
}

// Size returns the size of the filter in bits
func (bf *BloomFilter) Size() uint64 {
    return bf.size
}

// HashCount returns the number of hash functions
func (bf *BloomFilter) HashCount() uint {
    return bf.k
}

// Merge combines another Bloom filter into this one (OR operation)
// Both filters must have the same size and k
func (bf *BloomFilter) Merge(other *BloomFilter) error {
    if bf.size != other.size || bf.k != other.k {
        return fmt.Errorf("cannot merge: size or k mismatch")
    }

    bf.mu.Lock()
    other.mu.RLock()
    defer bf.mu.Unlock()
    defer other.mu.RUnlock()

    for i := range bf.bits {
        bf.bits[i] |= other.bits[i]
    }

    // Count is approximate after merge
    bf.count += other.count

    return nil
}

// Clear resets the filter
func (bf *BloomFilter) Clear() {
    bf.mu.Lock()
    defer bf.mu.Unlock()

    for i := range bf.bits {
        bf.bits[i] = 0
    }
    bf.count = 0
}

import "fmt"
```

### Counting Bloom Filter

Counting Bloom filters support deletion by using counters instead of bits.

```go
// Filename: bloom/counting.go
package bloom

import (
    "fmt"
    "hash/fnv"
    "math"
    "sync"
)

// CountingBloomFilter supports deletion by using counters instead of bits
type CountingBloomFilter struct {
    counters []uint8  // 4-bit counters packed into bytes
    size     uint64   // Number of counters
    k        uint     // Number of hash functions
    count    uint64   // Number of items added
    mu       sync.RWMutex
}

// NewCountingBloomFilter creates a counting Bloom filter
func NewCountingBloomFilter(n uint64, p float64) *CountingBloomFilter {
    // Same sizing as regular Bloom filter
    m := uint64(math.Ceil(-float64(n) * math.Log(p) / (math.Ln2 * math.Ln2)))
    k := uint(math.Ceil(float64(m) / float64(n) * math.Ln2))

    if k < 1 {
        k = 1
    }

    // Round up to even number for 4-bit packing
    size := ((m + 1) / 2) * 2

    return &CountingBloomFilter{
        counters: make([]uint8, size/2), // 2 counters per byte
        size:     size,
        k:        k,
    }
}

// getCounter returns the counter value at position pos
func (cbf *CountingBloomFilter) getCounter(pos uint64) uint8 {
    bytePos := pos / 2
    if pos%2 == 0 {
        return cbf.counters[bytePos] & 0x0F // Lower nibble
    }
    return cbf.counters[bytePos] >> 4 // Upper nibble
}

// incCounter increments the counter at position pos
func (cbf *CountingBloomFilter) incCounter(pos uint64) {
    bytePos := pos / 2
    if pos%2 == 0 {
        low := cbf.counters[bytePos] & 0x0F
        if low < 15 { // Don't overflow
            cbf.counters[bytePos] = (cbf.counters[bytePos] & 0xF0) | (low + 1)
        }
    } else {
        high := cbf.counters[bytePos] >> 4
        if high < 15 {
            cbf.counters[bytePos] = (cbf.counters[bytePos] & 0x0F) | ((high + 1) << 4)
        }
    }
}

// decCounter decrements the counter at position pos
func (cbf *CountingBloomFilter) decCounter(pos uint64) {
    bytePos := pos / 2
    if pos%2 == 0 {
        low := cbf.counters[bytePos] & 0x0F
        if low > 0 && low < 15 { // Don't underflow, don't decrement saturated
            cbf.counters[bytePos] = (cbf.counters[bytePos] & 0xF0) | (low - 1)
        }
    } else {
        high := cbf.counters[bytePos] >> 4
        if high > 0 && high < 15 {
            cbf.counters[bytePos] = (cbf.counters[bytePos] & 0x0F) | ((high - 1) << 4)
        }
    }
}

// hash computes two hashes for the item
func (cbf *CountingBloomFilter) hash(data []byte) (uint64, uint64) {
    h := fnv.New64a()
    h.Write(data)
    h1 := h.Sum64()

    h.Reset()
    h.Write(data)
    h.Write([]byte{0x01})
    h2 := h.Sum64()

    return h1, h2
}

// Add adds an item to the filter
func (cbf *CountingBloomFilter) Add(data []byte) {
    cbf.mu.Lock()
    defer cbf.mu.Unlock()

    h1, h2 := cbf.hash(data)

    for i := uint(0); i < cbf.k; i++ {
        pos := (h1 + uint64(i)*h2) % cbf.size
        cbf.incCounter(pos)
    }

    cbf.count++
}

// Remove removes an item from the filter
// Warning: Removing an item that was never added can cause false negatives
func (cbf *CountingBloomFilter) Remove(data []byte) {
    cbf.mu.Lock()
    defer cbf.mu.Unlock()

    h1, h2 := cbf.hash(data)

    for i := uint(0); i < cbf.k; i++ {
        pos := (h1 + uint64(i)*h2) % cbf.size
        cbf.decCounter(pos)
    }

    if cbf.count > 0 {
        cbf.count--
    }
}

// Contains tests if an item might be in the filter
func (cbf *CountingBloomFilter) Contains(data []byte) bool {
    cbf.mu.RLock()
    defer cbf.mu.RUnlock()

    h1, h2 := cbf.hash(data)

    for i := uint(0); i < cbf.k; i++ {
        pos := (h1 + uint64(i)*h2) % cbf.size
        if cbf.getCounter(pos) == 0 {
            return false
        }
    }

    return true
}

// AddString adds a string to the filter
func (cbf *CountingBloomFilter) AddString(s string) {
    cbf.Add([]byte(s))
}

// RemoveString removes a string from the filter
func (cbf *CountingBloomFilter) RemoveString(s string) {
    cbf.Remove([]byte(s))
}

// ContainsString tests if a string might be in the filter
func (cbf *CountingBloomFilter) ContainsString(s string) bool {
    return cbf.Contains([]byte(s))
}

// Count returns the number of items added
func (cbf *CountingBloomFilter) Count() uint64 {
    cbf.mu.RLock()
    defer cbf.mu.RUnlock()
    return cbf.count
}
```

### Cuckoo Filter

Cuckoo filters are a modern alternative with deletion support and better space efficiency.

```go
// Filename: bloom/cuckoo.go
package bloom

import (
    "crypto/rand"
    "encoding/binary"
    "errors"
    "hash/fnv"
    "math/bits"
    "sync"
)

// CuckooFilter is a space-efficient probabilistic data structure
// that supports deletion
type CuckooFilter struct {
    buckets         []bucket
    numBuckets      uint64
    bucketSize      uint8
    fingerprintSize uint8  // bits per fingerprint
    count           uint64
    mu              sync.RWMutex
}

// bucket holds multiple fingerprints
type bucket struct {
    fingerprints []fingerprint
}

type fingerprint uint16

const maxKicks = 500 // Maximum displacement attempts

// NewCuckooFilter creates a cuckoo filter for n items with FPR approximately p
func NewCuckooFilter(n uint64, p float64) *CuckooFilter {
    // Fingerprint size: f = ceil(log2(1/p) + log2(2*b))
    // For bucket size 4: f ≈ log2(1/p) + 3
    fingerprintBits := uint8(3 - int(math.Log2(p)))
    if fingerprintBits < 4 {
        fingerprintBits = 4
    }
    if fingerprintBits > 16 {
        fingerprintBits = 16
    }

    bucketSize := uint8(4)
    // Number of buckets: roughly n / (bucket_size * load_factor)
    // Target load factor 0.95
    numBuckets := nextPowerOf2(uint64(float64(n) / (float64(bucketSize) * 0.95)))

    cf := &CuckooFilter{
        buckets:         make([]bucket, numBuckets),
        numBuckets:      numBuckets,
        bucketSize:      bucketSize,
        fingerprintSize: fingerprintBits,
    }

    for i := range cf.buckets {
        cf.buckets[i].fingerprints = make([]fingerprint, bucketSize)
    }

    return cf
}

func nextPowerOf2(n uint64) uint64 {
    if n == 0 {
        return 1
    }
    return 1 << bits.Len64(n-1)
}

// getFingerprint extracts a fingerprint from data
func (cf *CuckooFilter) getFingerprint(data []byte) fingerprint {
    h := fnv.New64a()
    h.Write(data)
    h.Write([]byte{0xFF}) // Different from bucket hash

    fp := fingerprint(h.Sum64() & ((1 << cf.fingerprintSize) - 1))
    if fp == 0 {
        fp = 1 // Zero is reserved for empty
    }
    return fp
}

// getBucketIndex returns the bucket index for data
func (cf *CuckooFilter) getBucketIndex(data []byte) uint64 {
    h := fnv.New64a()
    h.Write(data)
    return h.Sum64() % cf.numBuckets
}

// getAltBucket returns the alternate bucket for a fingerprint
func (cf *CuckooFilter) getAltBucket(bucket uint64, fp fingerprint) uint64 {
    // i2 = i1 XOR hash(fingerprint)
    h := fnv.New64a()
    binary.Write(h, binary.LittleEndian, uint16(fp))
    return (bucket ^ h.Sum64()) % cf.numBuckets
}

// Add inserts an item into the filter
// Returns false if the filter is full
func (cf *CuckooFilter) Add(data []byte) bool {
    cf.mu.Lock()
    defer cf.mu.Unlock()

    fp := cf.getFingerprint(data)
    i1 := cf.getBucketIndex(data)
    i2 := cf.getAltBucket(i1, fp)

    // Try to insert into first bucket
    if cf.insertIntoBucket(i1, fp) {
        cf.count++
        return true
    }

    // Try to insert into second bucket
    if cf.insertIntoBucket(i2, fp) {
        cf.count++
        return true
    }

    // Both buckets full, start kicking
    // Randomly choose which bucket to start with
    randBytes := make([]byte, 1)
    rand.Read(randBytes)
    if randBytes[0]&1 == 0 {
        i1, i2 = i2, i1
    }

    currentBucket := i1
    currentFP := fp

    for kick := 0; kick < maxKicks; kick++ {
        // Randomly select entry to kick
        rand.Read(randBytes)
        entryIdx := int(randBytes[0]) % int(cf.bucketSize)

        // Swap fingerprints
        currentFP, cf.buckets[currentBucket].fingerprints[entryIdx] =
            cf.buckets[currentBucket].fingerprints[entryIdx], currentFP

        // Find alternate bucket for kicked fingerprint
        currentBucket = cf.getAltBucket(currentBucket, currentFP)

        // Try to insert kicked fingerprint
        if cf.insertIntoBucket(currentBucket, currentFP) {
            cf.count++
            return true
        }
    }

    // Too many kicks, filter is full
    return false
}

// insertIntoBucket tries to insert a fingerprint into a bucket
func (cf *CuckooFilter) insertIntoBucket(bucket uint64, fp fingerprint) bool {
    for i := range cf.buckets[bucket].fingerprints {
        if cf.buckets[bucket].fingerprints[i] == 0 {
            cf.buckets[bucket].fingerprints[i] = fp
            return true
        }
    }
    return false
}

// Contains tests if an item might be in the filter
func (cf *CuckooFilter) Contains(data []byte) bool {
    cf.mu.RLock()
    defer cf.mu.RUnlock()

    fp := cf.getFingerprint(data)
    i1 := cf.getBucketIndex(data)
    i2 := cf.getAltBucket(i1, fp)

    return cf.bucketContains(i1, fp) || cf.bucketContains(i2, fp)
}

// bucketContains checks if a bucket contains a fingerprint
func (cf *CuckooFilter) bucketContains(bucket uint64, fp fingerprint) bool {
    for _, f := range cf.buckets[bucket].fingerprints {
        if f == fp {
            return true
        }
    }
    return false
}

// Delete removes an item from the filter
// Returns false if the item was not found
func (cf *CuckooFilter) Delete(data []byte) bool {
    cf.mu.Lock()
    defer cf.mu.Unlock()

    fp := cf.getFingerprint(data)
    i1 := cf.getBucketIndex(data)
    i2 := cf.getAltBucket(i1, fp)

    if cf.deleteFromBucket(i1, fp) {
        cf.count--
        return true
    }

    if cf.deleteFromBucket(i2, fp) {
        cf.count--
        return true
    }

    return false
}

// deleteFromBucket removes a fingerprint from a bucket
func (cf *CuckooFilter) deleteFromBucket(bucket uint64, fp fingerprint) bool {
    for i := range cf.buckets[bucket].fingerprints {
        if cf.buckets[bucket].fingerprints[i] == fp {
            cf.buckets[bucket].fingerprints[i] = 0
            return true
        }
    }
    return false
}

// AddString adds a string to the filter
func (cf *CuckooFilter) AddString(s string) bool {
    return cf.Add([]byte(s))
}

// ContainsString tests if a string might be in the filter
func (cf *CuckooFilter) ContainsString(s string) bool {
    return cf.Contains([]byte(s))
}

// DeleteString removes a string from the filter
func (cf *CuckooFilter) DeleteString(s string) bool {
    return cf.Delete([]byte(s))
}

// Count returns the number of items in the filter
func (cf *CuckooFilter) Count() uint64 {
    cf.mu.RLock()
    defer cf.mu.RUnlock()
    return cf.count
}

// LoadFactor returns the fraction of slots occupied
func (cf *CuckooFilter) LoadFactor() float64 {
    cf.mu.RLock()
    defer cf.mu.RUnlock()
    return float64(cf.count) / float64(cf.numBuckets*uint64(cf.bucketSize))
}

import "math"
```

### Count-Min Sketch

Count-Min Sketch estimates the frequency of items in a stream.

```go
// Filename: bloom/countmin.go
package bloom

import (
    "hash/fnv"
    "math"
    "sync"
)

// CountMinSketch estimates the frequency of items in a stream
type CountMinSketch struct {
    counters [][]uint64
    width    uint64 // Number of counters per row
    depth    uint   // Number of rows (hash functions)
    mu       sync.RWMutex
}

// NewCountMinSketch creates a Count-Min Sketch with error bounds
// epsilon: relative error bound (e.g., 0.01 for 1%)
// delta: probability that estimate exceeds error bound (e.g., 0.01 for 1%)
func NewCountMinSketch(epsilon, delta float64) *CountMinSketch {
    // width = e/epsilon
    width := uint64(math.Ceil(math.E / epsilon))
    // depth = ln(1/delta)
    depth := uint(math.Ceil(math.Log(1 / delta)))

    counters := make([][]uint64, depth)
    for i := range counters {
        counters[i] = make([]uint64, width)
    }

    return &CountMinSketch{
        counters: counters,
        width:    width,
        depth:    depth,
    }
}

// hash returns d hash values for the item
func (cms *CountMinSketch) hash(data []byte) []uint64 {
    h1 := fnv.New64a()
    h1.Write(data)
    hash1 := h1.Sum64()

    h2 := fnv.New64()
    h2.Write(data)
    hash2 := h2.Sum64()

    hashes := make([]uint64, cms.depth)
    for i := uint(0); i < cms.depth; i++ {
        hashes[i] = (hash1 + uint64(i)*hash2) % cms.width
    }
    return hashes
}

// Add increments the count for an item
func (cms *CountMinSketch) Add(data []byte) {
    cms.AddN(data, 1)
}

// AddN increments the count for an item by n
func (cms *CountMinSketch) AddN(data []byte, n uint64) {
    cms.mu.Lock()
    defer cms.mu.Unlock()

    hashes := cms.hash(data)
    for i, h := range hashes {
        cms.counters[i][h] += n
    }
}

// Count returns the estimated frequency of an item
func (cms *CountMinSketch) Count(data []byte) uint64 {
    cms.mu.RLock()
    defer cms.mu.RUnlock()

    hashes := cms.hash(data)
    min := uint64(math.MaxUint64)

    for i, h := range hashes {
        if cms.counters[i][h] < min {
            min = cms.counters[i][h]
        }
    }

    return min
}

// AddString increments the count for a string
func (cms *CountMinSketch) AddString(s string) {
    cms.Add([]byte(s))
}

// CountString returns the estimated frequency of a string
func (cms *CountMinSketch) CountString(s string) uint64 {
    return cms.Count([]byte(s))
}

// Merge combines another Count-Min Sketch into this one
func (cms *CountMinSketch) Merge(other *CountMinSketch) error {
    if cms.width != other.width || cms.depth != other.depth {
        return errors.New("cannot merge: dimensions don't match")
    }

    cms.mu.Lock()
    other.mu.RLock()
    defer cms.mu.Unlock()
    defer other.mu.RUnlock()

    for i := uint(0); i < cms.depth; i++ {
        for j := uint64(0); j < cms.width; j++ {
            cms.counters[i][j] += other.counters[i][j]
        }
    }

    return nil
}

// Reset clears all counters
func (cms *CountMinSketch) Reset() {
    cms.mu.Lock()
    defer cms.mu.Unlock()

    for i := range cms.counters {
        for j := range cms.counters[i] {
            cms.counters[i][j] = 0
        }
    }
}

import "errors"
```

### Scalable Bloom Filter

A Bloom filter that grows dynamically as items are added.

```go
// Filename: bloom/scalable.go
package bloom

import (
    "math"
    "sync"
)

// ScalableBloomFilter automatically grows as items are added
type ScalableBloomFilter struct {
    filters        []*BloomFilter
    targetFPR      float64 // Target false positive rate
    growthRatio    float64 // How much larger each new filter is
    tighteningRate float64 // How much to tighten FPR for each filter
    initialSize    uint64  // Initial filter capacity
    mu             sync.RWMutex
}

// NewScalableBloomFilter creates a scalable Bloom filter
// targetFPR: overall target false positive rate
// initialSize: initial capacity
// growthRatio: size multiplier for each new filter (e.g., 2.0)
// tighteningRate: FPR multiplier for each new filter (e.g., 0.5)
func NewScalableBloomFilter(targetFPR float64, initialSize uint64, growthRatio, tighteningRate float64) *ScalableBloomFilter {
    sbf := &ScalableBloomFilter{
        filters:        make([]*BloomFilter, 0),
        targetFPR:      targetFPR,
        growthRatio:    growthRatio,
        tighteningRate: tighteningRate,
        initialSize:    initialSize,
    }

    // Create first filter
    sbf.addFilter()

    return sbf
}

// addFilter adds a new filter to the chain
func (sbf *ScalableBloomFilter) addFilter() {
    filterNum := len(sbf.filters)

    // Calculate size for this filter
    size := uint64(float64(sbf.initialSize) * math.Pow(sbf.growthRatio, float64(filterNum)))

    // Calculate FPR for this filter
    // Total FPR = sum of individual FPRs
    // We want geometric series: p * (1 + r + r^2 + ...) = targetFPR
    // First filter FPR: p = targetFPR * (1 - r)
    // Subsequent filters: p * r^n
    firstFilterFPR := sbf.targetFPR * (1 - sbf.tighteningRate)
    filterFPR := firstFilterFPR * math.Pow(sbf.tighteningRate, float64(filterNum))

    if filterFPR < 0.0001 {
        filterFPR = 0.0001 // Minimum FPR
    }

    sbf.filters = append(sbf.filters, New(size, filterFPR))
}

// Add adds an item to the filter
func (sbf *ScalableBloomFilter) Add(data []byte) {
    sbf.mu.Lock()
    defer sbf.mu.Unlock()

    // Get the current (last) filter
    current := sbf.filters[len(sbf.filters)-1]

    // Check if current filter is too full (> 50% fill ratio)
    if current.FillRatio() > 0.5 {
        sbf.addFilter()
        current = sbf.filters[len(sbf.filters)-1]
    }

    current.Add(data)
}

// Contains tests if an item might be in the filter
func (sbf *ScalableBloomFilter) Contains(data []byte) bool {
    sbf.mu.RLock()
    defer sbf.mu.RUnlock()

    // Check all filters
    for _, filter := range sbf.filters {
        if filter.Contains(data) {
            return true
        }
    }

    return false
}

// AddString adds a string to the filter
func (sbf *ScalableBloomFilter) AddString(s string) {
    sbf.Add([]byte(s))
}

// ContainsString tests if a string might be in the filter
func (sbf *ScalableBloomFilter) ContainsString(s string) bool {
    return sbf.Contains([]byte(s))
}

// Count returns the total number of items added
func (sbf *ScalableBloomFilter) Count() uint64 {
    sbf.mu.RLock()
    defer sbf.mu.RUnlock()

    var total uint64
    for _, filter := range sbf.filters {
        total += filter.Count()
    }
    return total
}

// FilterCount returns the number of filters in the chain
func (sbf *ScalableBloomFilter) FilterCount() int {
    sbf.mu.RLock()
    defer sbf.mu.RUnlock()
    return len(sbf.filters)
}

// FalsePositiveRate returns the estimated overall false positive rate
func (sbf *ScalableBloomFilter) FalsePositiveRate() float64 {
    sbf.mu.RLock()
    defer sbf.mu.RUnlock()

    // FPR = 1 - product of (1 - individual FPR)
    complement := 1.0
    for _, filter := range sbf.filters {
        complement *= (1 - filter.FalsePositiveRate())
    }
    return 1 - complement
}
```

### Usage Example

```go
// Filename: bloom/example_test.go
package bloom

import (
    "fmt"
)

func ExampleBloomFilter() {
    // Example 1: Basic Bloom Filter
    fmt.Println("=== Basic Bloom Filter ===")

    // Create filter for 1 million items with 1% false positive rate
    bf := New(1_000_000, 0.01)

    fmt.Printf("Filter size: %d bits (%.2f MB)\n",
        bf.Size(), float64(bf.Size())/(8*1024*1024))
    fmt.Printf("Hash functions: %d\n", bf.HashCount())

    // Add some items
    urls := []string{
        "https://example.com/page1",
        "https://example.com/page2",
        "https://example.com/page3",
    }

    for _, url := range urls {
        bf.AddString(url)
    }

    // Test membership
    fmt.Println("\nMembership tests:")
    testURLs := []string{
        "https://example.com/page1",  // Should be present
        "https://example.com/page4",  // Should be absent
        "https://example.com/page2",  // Should be present
    }

    for _, url := range testURLs {
        present := bf.ContainsString(url)
        fmt.Printf("  %s: %v\n", url, present)
    }

    fmt.Printf("\nItems added: %d\n", bf.Count())
    fmt.Printf("Fill ratio: %.4f\n", bf.FillRatio())
    fmt.Printf("Estimated FPR: %.6f\n", bf.FalsePositiveRate())

    // Example 2: Counting Bloom Filter with deletion
    fmt.Println("\n=== Counting Bloom Filter ===")

    cbf := NewCountingBloomFilter(100_000, 0.01)

    cbf.AddString("item1")
    cbf.AddString("item2")
    cbf.AddString("item3")

    fmt.Printf("Contains 'item2': %v\n", cbf.ContainsString("item2"))

    cbf.RemoveString("item2")
    fmt.Printf("After removal, contains 'item2': %v\n", cbf.ContainsString("item2"))

    // Example 3: Cuckoo Filter
    fmt.Println("\n=== Cuckoo Filter ===")

    cf := NewCuckooFilter(100_000, 0.01)

    cf.AddString("apple")
    cf.AddString("banana")
    cf.AddString("cherry")

    fmt.Printf("Contains 'banana': %v\n", cf.ContainsString("banana"))
    fmt.Printf("Contains 'grape': %v\n", cf.ContainsString("grape"))

    cf.DeleteString("banana")
    fmt.Printf("After deletion, contains 'banana': %v\n", cf.ContainsString("banana"))
    fmt.Printf("Load factor: %.4f\n", cf.LoadFactor())

    // Example 4: Count-Min Sketch
    fmt.Println("\n=== Count-Min Sketch ===")

    // 1% error, 1% probability of exceeding error
    cms := NewCountMinSketch(0.01, 0.01)

    // Simulate stream of words
    words := []string{"the", "quick", "brown", "fox", "the", "lazy", "dog", "the"}
    for _, word := range words {
        cms.AddString(word)
    }

    fmt.Printf("Count of 'the': %d (actual: 3)\n", cms.CountString("the"))
    fmt.Printf("Count of 'fox': %d (actual: 1)\n", cms.CountString("fox"))
    fmt.Printf("Count of 'cat': %d (actual: 0)\n", cms.CountString("cat"))

    // Example 5: Scalable Bloom Filter
    fmt.Println("\n=== Scalable Bloom Filter ===")

    sbf := NewScalableBloomFilter(0.01, 1000, 2.0, 0.5)

    // Add many items
    for i := 0; i < 10000; i++ {
        sbf.AddString(fmt.Sprintf("item-%d", i))
    }

    fmt.Printf("Items added: %d\n", sbf.Count())
    fmt.Printf("Filter count: %d\n", sbf.FilterCount())
    fmt.Printf("Contains 'item-5000': %v\n", sbf.ContainsString("item-5000"))
    fmt.Printf("Contains 'item-99999': %v\n", sbf.ContainsString("item-99999"))
    fmt.Printf("Estimated FPR: %.6f\n", sbf.FalsePositiveRate())

    fmt.Println("\nBloom filter examples completed")
}
```

---

## 🏗️ Architecture

### Bloom Filter Structure

```
┌─────────────────────────────────────────────────────────────────┐
│                      BLOOM FILTER                                │
└─────────────────────────────────────────────────────────────────┘

Bit Array (m bits):
┌───┬───┬───┬───┬───┬───┬───┬───┬───┬───┬───┬───┬───┬───┬───┬───┐
│ 0 │ 1 │ 0 │ 1 │ 0 │ 0 │ 1 │ 0 │ 1 │ 0 │ 0 │ 1 │ 0 │ 1 │ 0 │ 0 │
└───┴───┴───┴───┴───┴───┴───┴───┴───┴───┴───┴───┴───┴───┴───┴───┘
  0   1   2   3   4   5   6   7   8   9  10  11  12  13  14  15

Adding "apple" (k=3 hash functions):
  h1("apple") = 1  → bit[1] = 1
  h2("apple") = 3  → bit[3] = 1
  h3("apple") = 11 → bit[11] = 1

Adding "banana" (k=3 hash functions):
  h1("banana") = 6  → bit[6] = 1
  h2("banana") = 8  → bit[8] = 1
  h3("banana") = 13 → bit[13] = 1

Checking "apple":
  h1("apple") = 1  → bit[1] = 1 ✓
  h2("apple") = 3  → bit[3] = 1 ✓
  h3("apple") = 11 → bit[11] = 1 ✓
  Result: PROBABLY PRESENT

Checking "grape":
  h1("grape") = 1  → bit[1] = 1 ✓ (collision with apple)
  h2("grape") = 6  → bit[6] = 1 ✓ (collision with banana)
  h3("grape") = 9  → bit[9] = 0 ✗
  Result: DEFINITELY ABSENT

Checking "cherry" (false positive case):
  h1("cherry") = 3  → bit[3] = 1 ✓ (collision with apple)
  h2("cherry") = 6  → bit[6] = 1 ✓ (collision with banana)
  h3("cherry") = 11 → bit[11] = 1 ✓ (collision with apple)
  Result: PROBABLY PRESENT (FALSE POSITIVE!)
```

### Cuckoo Filter Structure

```
┌─────────────────────────────────────────────────────────────────┐
│                      CUCKOO FILTER                               │
└─────────────────────────────────────────────────────────────────┘

Bucket Array (each bucket holds 4 fingerprints):
┌────────────────┬────────────────┬────────────────┬────────────────┐
│   Bucket 0     │   Bucket 1     │   Bucket 2     │   Bucket 3     │
├────┬────┬────┬─┼──┬────┬────┬───┼─┬────┬────┬────┼───┬────┬────┬──┤
│ fp │ fp │ 0  │0 │fp│ 0  │ 0  │ 0 │fp│ fp │ fp │ 0 │ fp│ 0  │ 0  │0 │
│ A  │ B  │    │  │C │    │    │   │D │ E  │ F  │   │ G │    │    │  │
└────┴────┴────┴──┴──┴────┴────┴───┴──┴────┴────┴───┴───┴────┴────┴──┘

Adding item X:
  1. Compute fingerprint: fp(X) = 0xAB
  2. Compute primary bucket: h1(X) = 2
  3. Compute alternate bucket: h2 = h1 XOR hash(fp) = 0

  Try bucket 2: [D, E, F, _] → slot available! Insert fp(X)

Adding item Y (when buckets full):
  1. Compute fp(Y) and buckets h1, h2
  2. Both buckets full
  3. Kick out existing item from h1
  4. Kicked item moves to its alternate bucket
  5. May cascade, up to maxKicks times

Lookup:
  Check both possible buckets for the fingerprint
```

### Count-Min Sketch Structure

```
┌─────────────────────────────────────────────────────────────────┐
│                   COUNT-MIN SKETCH                               │
└─────────────────────────────────────────────────────────────────┘

d rows (hash functions) × w columns (counters):

          0     1     2     3     4     5     6     7
        ┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
   h1   │  2  │  0  │  5  │  0  │  3  │  0  │  1  │  0  │
        ├─────┼─────┼─────┼─────┼─────┼─────┼─────┼─────┤
   h2   │  0  │  4  │  0  │  2  │  0  │  5  │  0  │  1  │
        ├─────┼─────┼─────┼─────┼─────┼─────┼─────┼─────┤
   h3   │  1  │  0  │  3  │  0  │  4  │  0  │  2  │  0  │
        ├─────┼─────┼─────┼─────┼─────┼─────┼─────┼─────┤
   h4   │  0  │  2  │  0  │  5  │  0  │  3  │  0  │  1  │
        └─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┘

Adding "apple":
  h1("apple") = 2 → counters[0][2]++
  h2("apple") = 5 → counters[1][5]++
  h3("apple") = 2 → counters[2][2]++
  h4("apple") = 3 → counters[3][3]++

Estimating count("apple"):
  counts = [5, 5, 3, 5]
  estimate = min(counts) = 3
  (Actual count may be 3, estimate never underestimates)
```

---

## ⚖️ Tradeoffs

### Space-Accuracy Tradeoffs

| Bits per item | False Positive Rate | Use Case |
|---------------|---------------------|----------|
| 5 | ~10% | Very rough filtering |
| 10 | ~1% | General purpose |
| 15 | ~0.1% | High accuracy needed |
| 20 | ~0.01% | Very high accuracy |

### Structure Selection Guide

| Requirement | Best Choice | Reason |
|-------------|-------------|--------|
| No deletion, max space efficiency | Bloom filter | Simplest, smallest |
| Need deletion | Cuckoo filter | Deletion support, good FPR |
| Counting | Counting Bloom or CMS | Built for counting |
| Unknown final size | Scalable Bloom | Grows dynamically |
| Frequency estimation | Count-Min Sketch | Designed for this |
| Need to enumerate | Don't use | Can't list contents |

### Performance Characteristics

| Operation | Bloom | Counting Bloom | Cuckoo | Count-Min |
|-----------|-------|----------------|--------|-----------|
| Add | O(k) | O(k) | O(1) amortized | O(d) |
| Contains | O(k) | O(k) | O(1) | N/A |
| Count | N/A | N/A | N/A | O(d) |
| Delete | N/A | O(k) | O(1) | N/A |

---

## 📝 Summary

Probabilistic data structures trade small, controlled inaccuracy for dramatic improvements in space and time. Bloom filters answer "have I seen this?" using a tiny fraction of the space required for exact storage.

**Key principles:**
1. **No false negatives** - If we say "no," it's definitely not there
2. **Controlled false positives** - "Yes" might be wrong, but we know the probability
3. **Space proportional to accuracy** - 10 bits/item for 1% FPR
4. **O(k) operations** - Fast regardless of set size

**Structure selection:**
- **Bloom filter** - Simple membership, no deletion
- **Counting Bloom** - Membership with deletion
- **Cuckoo filter** - Better space efficiency, deletion support
- **Count-Min Sketch** - Frequency estimation
- **Scalable Bloom** - Unknown final size

**Production use cases:**
- Database query optimization (skip disk reads)
- Web crawlers (deduplicate URLs)
- Network security (malicious URL checking)
- Cache systems (check before fetching)
- Stream processing (approximate counting)

Sometimes "probably yes" is good enough—especially when the alternative is expensive certainty.

---

## ❓ Questions to Think About

### 1. Bloom filters have a fixed capacity determined at creation. How do you handle the case where actual items exceed the estimated capacity?

Exceeding capacity is a common operational challenge. The filter continues to work but with degraded accuracy.

**The degradation curve**: As items exceed capacity, the false positive rate rises sharply. At 2x capacity, FPR roughly squares (1% becomes ~1%). At 3x capacity, it becomes essentially useless—most lookups return false positives.

**Monitoring is essential**: Track the fill ratio (percentage of bits set to 1). Alert when fill ratio exceeds 50%. At 50% fill, you're at optimal operation. Above 50%, FPR increases faster than linearly.

**Scalable Bloom filters**: Instead of fixed capacity, use a chain of filters. When one fills up, add another. Check all filters on lookup. The total FPR is the sum of individual FPRs, so make each successive filter have a tighter FPR target.

**Periodic rebuilding**: If the membership set changes (items expire), periodically rebuild with a fresh filter. Process all current items into a new filter, then swap. This resets fill ratio.

**Adaptive sizing**: Monitor actual item rates and auto-scale. If you expect 1 million items but see 2 million arriving, allocate a 2x larger filter for the next period.

**Accept degradation**: For some applications, higher FPR is acceptable. A web crawler with 5% FPR instead of 1% just skips a few more new URLs—annoying but not catastrophic.

### 2. In a distributed system, each node might have its own Bloom filter. How do you synchronize or combine them?

Distributed Bloom filters face synchronization challenges but have useful properties.

**Merging is simple**: Bloom filters merge by bitwise OR. If item X is in filter A and item Y is in filter B, the merged filter contains both. No false negatives are introduced. False positive rate increases slightly (more bits are set).

**Gossip-based synchronization**: Periodically exchange filter state via gossip. Each node ORs received filters with its own. Eventually, all nodes have the union of all items. This is eventually consistent, not immediately consistent.

**Partitioned filters**: Each node maintains a filter for only its partition. Lookups route to the appropriate partition (via consistent hashing). No merge needed, but lookups require network round-trips to the owning node.

**Tiered architecture**: Local filters on each node for fast negative answers. Shared filter (in Redis or similar) for authoritative positive answers. Most lookups (true negatives) are fast local operations.

**Delta synchronization**: Instead of sending full filter state, send the bits that changed since last sync. For append-only workloads, this is much smaller than the full filter.

**Consensus for accuracy**: If false positive rate matters critically, require consensus before acting on a positive. A positive from one filter triggers verification against the source of truth.

### 3. Count-Min Sketch only overestimates, never underestimates. For what applications is this asymmetry desirable, and when is it problematic?

The overestimate guarantee shapes which applications Count-Min Sketch fits.

**Good fit: Rate limiting**. If you're limiting users to 100 requests per minute, overestimating is safe. A user with 95 requests appears to have 97—you don't accidentally allow them 105. The worst case is falsely rate-limiting a user slightly early.

**Good fit: Heavy hitters detection**. Finding the top-K most frequent items. Overestimating some items' counts means you might include items that aren't quite in the top-K, but you won't miss items that are. False positives in the candidate set are filtered by exact counting.

**Good fit: Anomaly detection**. Flagging unusual activity based on frequency. If you flag "more than 1000 events per hour," overestimating triggers more investigations. Manual review filters false positives. Underestimating would miss actual anomalies.

**Poor fit: Billing**. If you're charging based on usage, overestimating means overcharging customers. That's a serious business and legal problem. Use exact counting for billing.

**Poor fit: Inventory management**. Overestimating inventory means you think you have items you don't. You sell items you can't deliver. Underestimating is also bad, but at least you don't oversell.

**Poor fit: Resource allocation**. If you allocate CPU based on predicted load, overestimating wastes resources. Underestimating causes performance problems. Neither error direction is clearly better.

The pattern: overestimate-only works when false positives are cheap and false negatives are expensive.

### 4. Cuckoo filters have a maximum load factor; beyond it, insertions fail. How do you handle insertion failures gracefully?

Insertion failures indicate the filter is too full for its configuration. Several strategies exist.

**Resize and rebuild**: Allocate a larger filter, insert all items from the old filter plus the new item, then swap. This is expensive but correct. Similar to hash table resizing.

**Fallback to exact storage**: When the filter fills, start storing new items in a secondary exact data structure (hash set, database). Lookups check both the filter and the fallback. Trade space efficiency for guaranteed insertion.

**Approximate deletion**: Identify items that can be deleted (expired sessions, old cache entries) and remove them. This makes room for new items. Requires knowing which items are safe to delete.

**Load shedding**: If the filter is full and the item isn't critical, drop it. For caching use cases, dropping an item means a cache miss—expensive but not incorrect.

**Multiple filters**: Use multiple smaller filters instead of one large one. Round-robin insertions across filters. If one filter fails, try another. Lookups check all filters.

**Predictive sizing**: Monitor insertion rate and load factor. Predict when the filter will fill. Proactively rebuild with a larger size before reaching capacity.

**Graceful degradation**: Fall back to a Bloom filter (which never fails insertion) when the Cuckoo filter fills. Accept the inability to delete.

The key is expecting and planning for insertion failures rather than treating them as unexpected errors.

### 5. For security-sensitive applications (malicious URL detection), false positives block legitimate traffic while false negatives miss threats. How do you balance this tradeoff?

Security applications require careful consideration of error costs.

**False positives (blocking legitimate)**: Annoys users. Generates support tickets. Might cause business loss. Users might disable the protection. Generally recoverable—user can retry or report.

**False negatives (missing threats)**: Security breach. Data loss. Legal liability. Reputation damage. Often irrecoverable—the damage is done by the time you notice.

**Asymmetric cost suggests low FPR**: If false negatives cost $1M and false positives cost $100, spend more on reducing false positives until marginal cost equals marginal benefit. In practice, this often means 0.001% FPR or lower.

**Layered defense**: Use the Bloom filter as a first pass. Items that pass the filter (not blocked) go to a more expensive second check. Items blocked by the filter might go to a review queue. This reduces both error types.

**Temporal consideration**: New threats need to be added immediately. The filter should support rapid updates. Consider a separate "hot" filter for recent threats, merged periodically into the main filter.

**User impact mitigation**: For blocked items, provide an appeals process. Log blocked requests for analysis. If blocking rate suddenly spikes, investigate—might indicate a filter bug.

**Audit and measurement**: Regularly sample blocked and allowed requests. Manually verify a subset to estimate actual false positive and false negative rates. Don't rely only on theoretical FPR.

### 6. Bloom filters can't enumerate their contents—you can only query specific items. When is this limitation acceptable, and when does it require a different data structure?

The non-enumerable property is fundamental to Bloom filters' space efficiency.

**Acceptable: Cache existence checking**. You know what you're looking for (a specific key). The filter says "definitely not cached" or "maybe cached." You don't need to list all cached items.

**Acceptable: Deduplication**. You have an item and want to know if you've seen it. You don't need to recall all items you've seen.

**Unacceptable: Building reports**. If you need to list "all users who logged in today," a Bloom filter can't help. You need to store the actual user IDs.

**Unacceptable: Synchronization**. If two nodes need to reconcile their sets, they can't enumerate what's in their Bloom filters. They can only check specific items. They need some other source of items to check.

**Unacceptable: Deletion by enumeration**. If you need to delete "all items added before timestamp X," you can't enumerate to find them.

**Workarounds**:
- Maintain a separate log of items added. Use Bloom filter for fast negative lookup, log for enumeration.
- Use a different structure (inverted index, set) if enumeration is primary.
- Partition by time or category if you only need to enumerate subsets.

The tradeoff is fundamental: space efficiency vs. recoverability. Bloom filters achieve O(10 bits/item) by throwing away the ability to recover items.

### 7. How do you test probabilistic data structures? Standard unit tests with deterministic assertions don't work well.

Testing probabilistic structures requires statistical approaches.

**Property-based testing**: Generate random inputs, verify invariants hold. "No false negatives" is a hard invariant—test that any item added is always found. Generate millions of test cases.

**Statistical testing for FPR**: Add n items. Test m random items not added. Count false positives. FPR should be within statistical bounds of expected value. Use chi-squared or similar tests.

**Edge case testing**: Empty filter (all lookups negative). Full filter (high FPR but still no false negatives). Single item. Maximum capacity.

**Deterministic seed testing**: For reproducibility, seed the random number generator. Tests become deterministic. Different seeds exercise different hash distribution patterns.

**Comparison testing**: Implement a naive reference (hash set). Compare Bloom filter results against reference. Bloom should return true whenever reference returns true. False positives are acceptable.

**Performance testing**: Verify O(k) add and lookup. Test with varying sizes. Ensure no quadratic or worse behavior.

**Serialization round-trip**: Serialize and deserialize. Verify identical behavior.

**Fuzz testing**: Generate random operation sequences (add, contains, delete). Verify invariants hold throughout. Look for crashes or assertion failures.

**Load testing**: Add items at production rates. Verify performance doesn't degrade unexpectedly.

### 8. Bloom filters are often used to avoid expensive lookups. But the filter check itself has a cost. When is the Bloom filter overhead not worth it?

Bloom filter overhead becomes significant when the expensive operation isn't that expensive.

**Cost analysis**: Let p = probability key exists, f = false positive rate, B = Bloom filter check cost, E = expensive operation cost.

With Bloom filter: B + p×E + (1-p)×f×E
Without Bloom filter: p×E + (1-p)×E = E (always pay)

Bloom filter helps when: B < (1-p)×(1-f)×E

**When Bloom filter helps**:
- E >> B (expensive operation is much costlier)
- p is low (most keys don't exist)
- f is low (few false positives)

**When Bloom filter hurts**:
- B ≈ E (operation isn't much more expensive than Bloom check)
- p is high (most keys exist—Bloom filter always says yes)
- E is very fast (in-memory hash table, already O(1))

**Example where it helps**: E = 10ms disk read, B = 1μs Bloom check, p = 0.1, f = 0.01. Without Bloom: 10ms average. With Bloom: 0.001ms + 0.1×10ms + 0.9×0.01×10ms = 1.09ms. 9x speedup.

**Example where it hurts**: E = 100ns in-memory lookup, B = 500ns Bloom check, p = 0.9. Without Bloom: 100ns. With Bloom: 500ns + 90ns + 1ns = 591ns. 6x slowdown.

**Measure, don't assume**: Theoretical analysis guides intuition, but measure actual performance. Cache effects, branch prediction, and memory access patterns can surprise you.

### 9. Count-Min Sketch uses multiple hash functions and takes the minimum. Why not use the average or maximum instead?

The minimum is chosen for its mathematical properties regarding error bounds.

**Maximum is always wrong**: Taking the maximum guarantees the largest overestimate. Every item gets credited with the collisions from the most-collided hash function. No useful bound.

**Average seems reasonable**: Average of d estimates has lower variance than any single estimate. But the average doesn't have the same one-sided error guarantee. Some individual estimates might be severely overestimated due to collisions, pulling the average up. The minimum guarantees at least one estimate isn't overestimated (much).

**Minimum mathematical properties**: The minimum count provides a provable upper bound on error. With width w and depth d, the count is overestimated by at most (total_items/w) with probability at most (1/2)^d. This is the Count-Min Sketch's theoretical guarantee.

**Minimum works because**: At least one hash function likely has few collisions for any given item. The minimum finds the "least-collided" hash function's count.

**Conservative update optimization**: When incrementing, only increment counters that equal the current minimum. This reduces overall counts and improves accuracy. Doesn't work with average or maximum.

**Extensions**: Some variants use the median of d estimates. The median is more robust to outliers but harder to analyze theoretically. Practical performance is often similar to minimum.

### 10. What emerging alternatives to Bloom filters should engineers be aware of for future systems?

Probabilistic data structures continue to evolve with new research.

**XOR Filters**: Proposed 2019. Better space efficiency than Bloom filters (typically 20% smaller for same FPR). Immutable (no additions after construction). Use for static datasets.

**Ribbon Filters**: Google, 2020. Even better space efficiency than XOR filters. Near-optimal theoretical space usage. Construction is more complex. Best for very large filters.

**Vacuum Filters**: Support resizing, something neither Bloom nor Cuckoo filters handle well. Good for dynamic workloads with unpredictable size.

**Quotient Filters**: Cache-friendly, support deletion, support merge. Used in some databases. More complex than Bloom but more flexible.

**Learned Bloom Filters**: Use ML to learn the distribution of keys and optimize hashing accordingly. For skewed distributions, can dramatically reduce space or FPR. Training requires representative data.

**Sliding Window Bloom Filters**: For streaming applications where old items expire. Space-efficient tracking of "items seen in last N minutes."

**Spatial Bloom Filters**: For geographic queries. "Is there a POI within 1km?" Without checking every POI individually.

**Practical advice**: Bloom filters remain the default choice due to simplicity, library availability, and well-understood behavior. Consider alternatives when:
- Space efficiency is critical (XOR/Ribbon)
- Deletion is required (Cuckoo)
- Distribution is skewed (Learned Bloom)
- Workload has specific characteristics (streaming, spatial)

The field continues to advance. Stay aware of new research, but prefer battle-tested implementations for production systems.
