---
title: How the allocator works
summary: >-
  What happens on every heap allocation: size classes, spans, the per-P
  cache that makes allocation lock-free, the tiny allocator, large objects,
  fragmentation, and size-specialised allocation in Go 1.27.
status: published
updated: '2026-12-06'
level: advanced
---

# How the allocator works

A team adds one `bool` to a 32-byte struct they keep tens of millions of in memory. Heap use goes up by half, not by 1/32. Measured directly:

```go
new([32]byte) // 32 bytes allocated
new([33]byte) // 48 bytes allocated
```

The allocator doesn't hand out exact sizes. It rounds every request up to one of a fixed set of size classes, and the class after 32 is 48. Most of the time you never notice; when you keep millions of one type, the class boundaries decide your memory bill. This lesson is about what happens inside `mallocgc`, the runtime function at the end of every `new`, `make`, `&T{}` and escaping variable.

## The shape of it

Go's allocator descends from Google's TCMalloc. Its central idea: the common case should take no locks.

| Layer | What it holds | Locking |
|---|---|---|
| **mcache** | One per P. A current span for each size class. | None: only the goroutine running on that P uses it. |
| **mcentral** | One per size class, shared. Lists of spans with free slots, and of full spans. | Per size class |
| **mheap** | The whole heap: every page, which are free, and the spans built from them. | A lock |
| **The OS** | More address space, via `mmap`. | — |

An allocation walks down this list only as far as it must. Nearly all allocations end at the first layer.

![Flowchart: an allocation first tries the mcache of its P, which needs no lock; if that span is full it asks the mcentral for its size class, which has a per-class lock; if that has no free span it asks the mheap, which takes a lock; only if the heap is out of pages does it ask the operating system with mmap](/diagrams/go/allocator-internals.svg)

## Pages, spans and size classes

- The runtime manages the heap in **8 KB pages**, independent of the operating system's page size.
- A **span** (`mspan`) is a run of one or more contiguous pages, cut into equal slots of a single size class. It keeps a bitmap of free slots and a bitmap of GC mark bits.
- There are about 68 **size classes** from 8 bytes to 32 KB: 8, 16, 24, 32, 48, 64, 80 and so on. Each comes in two variants: *scan*, for objects that contain pointers, and *noscan*, which the GC never needs to look inside.

Rounding up wastes at most about 12.5% per object, and it buys a lot: every free slot in a span fits any object of that class, which keeps fragmentation down without ever moving objects.

## Three paths by size

| Size | Path |
|---|---|
| **Tiny**: under 16 bytes, no pointers | Several are packed into one 16-byte block. Small strings and numbers boxed into interfaces end up here. It cuts the allocation count sharply; the block is freed only when every object in it is dead. |
| **Small**: up to 32 KB | Size class → the current span in this P's mcache → next free slot. |
| **Large**: over 32 KB | Its own span of whole pages straight from mheap. Slower, takes a lock, and the memory is zeroed. |

## The fast path and the slow path

The **fast path** finds the next zero bit in the cached span's allocation bitmap, moves an index on, and returns the slot. A few nanoseconds, no lock. Since Go 1.27, the compiler calls a routine specialised for the exact size class of each allocation under 80 bytes, which makes those allocations up to 30% cheaper.

The **slow path** runs when the cached span is full:

1. Trade it at the mcentral for a span with free slots, sweeping one if needed.
2. If none has room, get fresh pages from mheap, under its lock.
3. If mheap has no suitable pages, map a new **arena** from the OS. Heap arenas are 64 MB each on 64-bit Linux. Since Go 1.26, the heap's base address is randomised at startup on 64-bit platforms, as a security hardening.

Any of these can also trigger a GC cycle, or charge the allocating goroutine a mark assist.

## Sweeping is just swapping bitmaps

Classic allocators keep a linked list of free slots. Go's spans don't. After a GC cycle, a span's mark bitmap says exactly which slots are live, so it simply *becomes* the allocation bitmap: unmarked slots are free. That's all sweeping a span means, which is why it can happen lazily, one span at a time, as allocation needs it.

## Fragmentation

- **Internal** fragmentation is the rounding waste inside each slot, like the 15 bytes in the opening example.
- **External** fragmentation is a span that can't be released because one object in it is still alive.

Go's GC never moves objects, so it can't compact the heap. Grouping objects by size class is what keeps fragmentation moderate. A background **scavenger** returns whole unused pages to the operating system, so resident memory falls after a spike, though not always to where it started.

## Seeing it

```go
var m runtime.MemStats
runtime.ReadMemStats(&m)
m.HeapAlloc                // bytes in live and not-yet-swept objects
m.HeapSys                  // bytes of heap obtained from the OS
m.HeapIdle - m.HeapReleased // held by Go but unused
m.Mallocs - m.Frees        // live object count
```

`runtime/metrics` has the same information without the brief stop-the-world that `ReadMemStats` needs. For your own types, `unsafe.Sizeof` gives the struct size; round it up to the next size class to know what each allocation really costs. When millions of one type are involved, trimming it below a class boundary, or packing many into one slice instead of allocating each separately, pays off directly.

## Questions interviewers ask

- **What happens when Go allocates a small object?** The size is rounded to a size class, and a free slot is taken from the current P's cached span for that class, with no lock.
- **What are mcache, mcentral and mheap?** The per-P lock-free cache, the shared per-size-class span lists, and the global page heap.
- **What is a span?** A run of 8 KB pages cut into equal slots of one size class, with allocation and mark bitmaps.
- **Why does a 33-byte object use 48 bytes?** It's rounded up to the next size class.
- **What is the tiny allocator?** It packs pointer-free objects under 16 bytes into shared 16-byte blocks.
- **How are large objects allocated?** Objects over 32 KB get their own span straight from the heap, under a lock.
- **Why doesn't Go compact the heap?** Its GC is non-moving; size classes keep fragmentation in check instead.
- **What changed in Go 1.27?** Size-specialised allocation routines made allocations under 80 bytes up to 30% cheaper.
