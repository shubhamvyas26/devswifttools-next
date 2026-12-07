---
title: Optimisation
summary: >-
  Making Go code faster in the order that pays: algorithms, then I/O, then
  allocations, then the CPU. Pre-sizing, buffer reuse and sync.Pool,
  avoiding copies and boxing, cache locality, false sharing, and helping
  the compiler.
status: published
updated: '2026-12-06'
level: advanced
---

# Optimisation

Eight worker goroutines each count their own events in a shared array, one slot per worker, using atomics. No two workers ever touch the same counter, so there's no contention. On an 8-core laptop it takes 1.2 seconds. Pad each counter onto its own 64-byte cache line and the same work takes 40 milliseconds: about 30 times faster.

```go
var counters [8]atomic.Int64 // adjacent: all on one or two cache lines

type padded struct {
	n atomic.Int64
	_ [56]byte // fill the rest of the 64-byte line
}
var spaced [8]padded
```

The CPU doesn't move single variables between cores; it moves 64-byte cache lines. Every write by one core invalidated the line in all the others, so the line bounced between cores millions of times. This is **false sharing**. Effects like this are why optimisation needs a profile and a benchmark, not intuition, and why it's worth knowing what the hardware is doing.

## Work in the order that pays

1. **A better algorithm or data structure.** An O(n²) loop over a growing input beats any micro-tuning to death. A map lookup instead of a linear scan, a sort plus binary search, a set instead of a nested loop.
2. **Less I/O and fewer round trips.** Batch database writes, cache hot reads, reuse connections, parallelise independent calls. One avoided network round trip is worth millions of instructions.
3. **Fewer allocations.** Each costs once to allocate and again for the garbage collector to trace and free.
4. **CPU-level tuning.** Cache locality, branch prediction, bounds checks.

![Diagram: optimise in this order, from the biggest wins to the smallest: a better algorithm or data structure, then less I/O and fewer round trips, then fewer allocations, then CPU-level tuning](/diagrams/go/optimization.svg)

Each step down gives smaller wins for more effort. Measure with the [profiling](/learn/go/profiling-optimization) and [benchmarking](/learn/go/benchmarking) tools before and after every change.

## Fewer allocations

```go
out := make([]Item, 0, len(in))      // pre-size slices
m := make(map[string]int, len(in))   // and maps

var sb strings.Builder               // build strings in one buffer
sb.Grow(64)

buf = buf[:0]                        // reuse a buffer, keep its capacity
buf = strconv.AppendInt(buf, n, 10)  // append into it instead of Sprintf
```

| Technique | Why it helps |
|---|---|
| `[]T` instead of `[]*T` | One allocation instead of N+1, and the elements sit together in memory. |
| Return small structs by value | They stay on the stack. Check with `go build -gcflags=-m`. |
| `clear(m)` and `s = s[:0]` | Keep the storage for the next round. |
| Typed logging attributes (`slog.Int`) | `any` arguments box their values. |
| Concrete types or generics in inner loops | Interfaces can allocate on conversion and block inlining. |
| Cache reflection results | Reflection is often an order of magnitude slower than direct code, and allocates. |

### sync.Pool

For per-request scratch objects, such as buffers for encoding a response, `sync.Pool` reuses them across goroutines:

```go
var bufPool = sync.Pool{New: func() any { return new(bytes.Buffer) }}

func render(w io.Writer, v any) error {
	b := bufPool.Get().(*bytes.Buffer)
	b.Reset()
	defer bufPool.Put(b)

	if err := json.NewEncoder(b).Encode(v); err != nil {
		return err
	}
	_, err := w.Write(b.Bytes())
	return err
}
```

Pool pointers, not values (putting a slice header in an `any` allocates). Reset objects when you take them out. And don't put back objects that grew huge: one 50 MB response would otherwise keep 50 MB pinned in the pool. The pool is emptied gradually by the GC, so it's a cache, never storage.

## Strings and bytes

- `+=` in a loop is O(n²): every step copies the whole string. Use `strings.Builder`.
- `[]byte` ↔ `string` conversions copy. On I/O paths, stay in `[]byte`; the `bytes` package mirrors `strings`.
- A substring shares memory with the original and keeps all of it alive. `strings.Clone` detaches it.
- `unique.Make` interns strings that repeat millions of times, such as region names in records.
- `bufio` turns many small reads and writes into few system calls.

## Avoiding copies

`for _, v := range items` copies each element. For big structs, index instead:

```go
for i := range items {
	it := &items[i]
	total += it.Price
}
```

Pass large structs by pointer, and don't convert data between types and back on every call.

## JSON

JSON is often the biggest CPU cost in a Go service. Stream with `json.Encoder` and `Decoder` rather than building huge byte slices; decode into concrete structs, never `map[string]any`; decode only the fields you need. Since Go 1.27, `encoding/json` runs on the faster v2 engine with no code change. For the hottest paths, generated encoders or a binary format such as protobuf go further.

## Working with the CPU

Main memory is roughly a hundred times slower than the CPU's caches, so *how* you touch memory often matters more than how many instructions you run.

| Effect | What to do |
|---|---|
| **Cache lines** | Data arrives 64 bytes at a time. Walking a contiguous `[]T` uses each line fully and the prefetcher stays ahead; chasing pointers through `[]*T`, linked lists or maps misses the cache at nearly every step. Iterate 2-D data row by row. |
| **False sharing** | Variables written by different cores shouldn't share a cache line. Pad them apart, as in the opening, or give each goroutine its own local counter and combine at the end. |
| **Hot and cold fields** | Keep fields used together adjacent; move rarely used fields out of hot structs. Order fields to remove padding ([structs in depth](/learn/go/structs-internals)). |
| **Branch prediction** | A predictable branch is nearly free; a random one costs 15–20 cycles when mispredicted. Sorting data first, or replacing a branch with `min`/`max`, can help in the tightest loops. |

## Helping the compiler

- **Keep hot functions small** so they're inlined. Move the rare slow path, such as error formatting or logging, into a separate function. `-gcflags=-m` reports `cannot inline: function too complex`.
- **Help bounds-check elimination** in tight loops: `for i := range s`, or one early `_ = b[7]` before reading `b[0]` to `b[7]`.
- **Enable PGO**: a production CPU profile saved as `default.pgo`. It's the cheapest 2–14% you'll find.

The [compiler lesson](/learn/go/compiler-internals) shows how to see each of these decisions.

## Questions interviewers ask

- **In what order should you optimise?** Algorithm and data structures, then I/O and round trips, then allocations, then CPU-level details.
- **Why do allocations cost twice?** Once to allocate, and again for the GC to trace and free the object.
- **How should you use `sync.Pool`?** Pool pointers, reset on `Get`, and drop oversized objects instead of putting them back. It's a cache the GC can empty.
- **What is false sharing?** Independent variables written by different cores sharing a cache line, so the line ping-pongs between cores.
- **Why is `[]T` usually faster than `[]*T`?** One allocation instead of many, and contiguous memory that uses the CPU cache well.
- **How do you keep a hot function inlinable?** Keep it small; move rare slow paths into a separate function.
- **What's the cheapest optimisation available in modern Go?** PGO: drop a production CPU profile into `default.pgo`.
