---
title: The memory hierarchy and CPU caches
summary: >-
  Why reading memory can cost a hundred times more than an addition, how
  caches and cache lines work, and the access patterns that make the same
  algorithm ten times faster or slower.
status: published
updated: '2026-12-11'
level: intermediate
---

# The memory hierarchy and CPU caches

Two loops sum every number in a 4,000 × 4,000 grid. One walks row by row, the other column by column. Same data, same number of additions. The column-by-column one takes around ten times longer.

The CPU didn't work harder. It waited. Rows are stored next to each other in memory, so walking a row reads memory in order, and the CPU's caches serve almost every read. Walking a column jumps 16,000 bytes on every step, so almost every read goes all the way to main memory. Most performance surprises in ordinary code are memory surprises.

## How far away is the data?

![Flowchart from fastest to slowest: registers under 1 ns; L1 cache about 1 ns and 32 to 64 KB per core; L2 cache about 4 ns and 1 to 2 MB per core; L3 cache about 15 ns and tens of MB shared; RAM about 80 to 100 ns and gigabytes; NVMe SSD about 20 to 100 microseconds; a network round trip 0.5 ms in a data centre and 150 ms across the world](/diagrams/os-mem/hierarchy.svg)

A core can do an addition in well under a nanosecond, but fetching a value from RAM takes around 100 nanoseconds: hundreds of instructions' worth of waiting. So CPUs keep small, fast copies of recently used memory close to each core:

- **L1** is tiny and about as fast as the core. Each core has its own.
- **L2** is larger and a little slower, usually per core.
- **L3** is shared by all cores on the chip and holds tens of megabytes. AMD's X3D chips stack extra L3 on top for workloads that need it.

When the data is in a cache, it's a **hit**. When it isn't, a **miss**, the core waits while the data comes from the next level down. Keep the numbers roughly in mind: they're the reason a hash lookup in memory takes nanoseconds, a read from SSD takes microseconds, and a database call over the network takes milliseconds.

## Caches move lines, not bytes

![Flowchart comparing two access patterns: walking an array in order, one miss loads a 64-byte line holding 16 ints, the next 15 reads are cache hits and the prefetcher loads ahead too; following pointers in a linked list, each node is somewhere else, so almost every read is a miss costing about 100 ns](/diagrams/os-mem/lines.svg)

Memory moves between levels in **cache lines** of 64 bytes (128 on Apple's M-series). Reading one `int` brings the 15 next to it along for free. On top of that, the hardware **prefetcher** notices sequential access and starts loading the next lines before you ask.

That gives two rules that explain most of the speed differences you'll see:

- **Spatial locality**: use memory that's close to memory you just used. Arrays and slices beat linked lists and trees of small objects, even when the big-O is the same.
- **Temporal locality**: reuse data while it's still in cache. Process a block of data completely before moving to the next one, instead of making several passes over a huge array.

This is why a `[]struct` of values is often much faster than a slice of pointers in Go, and why columnar databases and data frames store each column contiguously: a query that sums one column then reads memory in perfect order.

## Caches and multiple cores

Each core has its own L1 and L2, so the hardware keeps them **coherent**: when one core writes a line, other cores' copies of it are invalidated. That's correct, but it's expensive when two cores keep writing to the same line.

The classic trap is **false sharing**. Two threads update two different counters that happen to sit in the same 64-byte line, so the line bounces between the cores on every write and both threads slow to a crawl. The fix is to pad hot per-thread data so each item gets its own line. Java has `@Contended`, Rust and C++ have alignment attributes, and Go code pads with spare bytes.

## Mistakes that bite

### Choosing data structures by big-O alone

A linked list's O(1) insert loses badly to an array's O(n) insert for most realistic sizes, because the array stays in cache and the list doesn't. Measure with real data sizes.

### Benchmarks that fit in cache

A benchmark over 10,000 items may sit entirely in L2, while production works through 10 GB. Benchmark at realistic sizes, or you're measuring the cache, not your code.

### Ignoring NUMA on big servers

On servers with several CPU sockets, each socket has its own RAM, and memory attached to the other socket is slower. Databases and JVMs have NUMA settings for a reason. Pin heavy workloads to one node when it matters.

## Questions interviewers ask

- **Why do CPUs have caches?** RAM is about a hundred times slower than the core. Caches keep recently used data close.
- **What is a cache line?** The unit memory moves in, 64 bytes on most CPUs, so neighbouring data comes along with every read.
- **Why is iterating an array faster than a linked list?** Arrays are contiguous, so reads hit the cache and the prefetcher helps. List nodes are scattered.
- **What is false sharing?** Threads writing different variables on the same cache line, forcing the line to bounce between cores.
- **Rough latency of L1, RAM, SSD and a network round trip?** About 1 ns, 100 ns, tens of microseconds, and half a millisecond in a data centre.
- **Row-major versus column-major traversal?** Traverse in the order data is laid out. In C, Go and most languages that's row by row.
