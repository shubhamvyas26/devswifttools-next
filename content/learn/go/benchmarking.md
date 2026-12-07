---
title: Benchmarking
summary: >-
  Writing benchmarks that measure what you think they measure: b.Loop from
  Go 1.24, sub-benchmarks and parallel benchmarks, allocation reporting,
  comparing runs properly with benchstat, and the traps that make
  microbenchmarks lie.
status: published
updated: '2026-12-06'
level: intermediate
---

# Benchmarking

A pull request claims an 8% speed-up and shows the proof: one benchmark run before, one after. It's merged. A month later someone runs both versions ten times each and compares them properly. The difference is noise: the "after" run had simply happened on a cooler laptop with fewer browser tabs open.

A benchmark gives a number, and numbers feel like facts. But a single run on a busy machine is barely evidence. Go's tooling makes good benchmarking easy; this lesson is about using it so the numbers mean something.

## Writing a benchmark

A benchmark lives in a `_test.go` file, starts with `Benchmark`, and takes a `*testing.B`:

```go
func BenchmarkJoin(b *testing.B) {
	parts := []string{"alpha", "beta", "gamma", "delta"} // setup: not timed
	for b.Loop() {
		strings.Join(parts, ",")
	}
}
```

```bash
go test -bench=Join -benchmem -run='^$' ./...
# BenchmarkJoin-8   24113478   49.6 ns/op   32 B/op   1 allocs/op
```

The framework runs the loop for about a second (change it with `-benchtime`), picks the iteration count itself, and reports time, bytes and allocations per operation. `-run='^$'` skips the ordinary tests; the `-8` suffix is `GOMAXPROCS`.

### b.Loop versus b.N

`for b.Loop()` (Go 1.24) replaced the classic `for i := 0; i < b.N; i++`. It fixes three old problems:

- The benchmark function runs once per `-count`, so setup before the loop runs once and isn't timed. With `b.N`, the framework called your function several times with growing `N`, re-running setup each time unless you remembered `b.ResetTimer()`.
- Arguments and results inside the loop are kept alive, so the compiler can't optimise the work away.
- Since Go 1.26, it no longer stops calls inside the loop from being inlined, so what you measure matches real code.

Use `b.Loop` in new benchmarks. You'll still read plenty of `b.N` code; when you do, check it calls `b.ResetTimer()` after expensive setup.

## More shapes

**Sub-benchmarks** compare sizes or implementations in one table:

```go
func BenchmarkEncode(b *testing.B) {
	for _, n := range []int{10, 1_000, 100_000} {
		b.Run(fmt.Sprintf("n=%d", n), func(b *testing.B) {
			data := makeData(n)
			b.SetBytes(int64(n)) // also report MB/s
			for b.Loop() {
				encode(data)
			}
		})
	}
}
```

Select one with `-bench='Encode/n=1000'`. Watching how time grows with `n` tells you more than any single number: linear is fine; quadratic is a bug waiting for bigger inputs.

**Parallel benchmarks** run the body on `GOMAXPROCS` goroutines at once, to find contention:

```go
func BenchmarkCacheGet(b *testing.B) {
	c := NewCache()
	b.RunParallel(func(pb *testing.PB) {
		for pb.Next() {
			c.Get("key")
		}
	})
}
```

Run it with `-cpu=1,2,4,8`. If time per operation rises as CPUs are added, something is serialising: usually a lock.

**Allocations**: `-benchmem` or `b.ReportAllocs()` adds `B/op` and `allocs/op`. Often the allocation count is the most useful number on the line, because it predicts garbage collector work in production better than nanoseconds on your laptop do.

For setup that has to happen inside the loop, `b.StopTimer()` and `b.StartTimer()` exclude it, but they're slow themselves; keep them out of tight loops.

## Comparing properly

One run tells you nothing about variance. Run each version many times and compare with `benchstat`:

```bash
go test -bench=. -benchmem -count=10 -run='^$' ./... > old.txt
# make the change
go test -bench=. -benchmem -count=10 -run='^$' ./... > new.txt
benchstat old.txt new.txt
```

```text
         │   old.txt   │              new.txt               │
         │   sec/op    │   sec/op     vs base               │
Join-8     49.6n ± 2%    41.2n ± 1%  -16.94% (p=0.000 n=10)
Encode-8   1.21µ ± 3%    1.19µ ± 4%       ~ (p=0.393 n=10)
```

![Flowchart: run the benchmarks ten times on the old code into old.txt and ten times on the new code into new.txt, then benchstat compares them, reporting the median, the spread and a p-value, with a tilde meaning no detectable change](/diagrams/go/benchmarking.svg)

`benchstat` (from `golang.org/x/perf/cmd/benchstat`) reports the median, the spread, and whether the difference is statistically significant. A `~` means "no detectable change": exactly what the PR in the opening should have shown. Run before and after on the same machine, plugged in, with nothing else busy.

## Why microbenchmarks mislead

A microbenchmark measures one small function in isolation, and isolation is a lab condition:

- **Warm caches.** The same data is touched a million times and stays in the CPU cache. In production it's cold.
- **A trained branch predictor.** The same input every time means every branch is predicted perfectly.
- **A quiet garbage collector.** A function that allocates looks cheap when the heap is tiny; in a service with a big live heap, every allocation costs more GC work.
- **Unrealistic inputs.** Tiny, already sorted, or always identical data hides the cases that matter.
- **Shared state across iterations.** A cache that's warm after the first iteration makes every later one look fast.

So treat a microbenchmark as a hypothesis. Confirm any win that matters with a **macrobenchmark**, the whole service under realistic load with a tool like `k6`, `vegeta` or `wrk`, and with production metrics after deploy. That's what users feel.

## Questions interviewers ask

- **How do you write a benchmark in Go?** A `BenchmarkXxx(b *testing.B)` function in a `_test.go` file, run with `go test -bench`.
- **What does `b.Loop` fix compared with `b.N`?** Setup runs once and isn't timed, results are kept alive so work isn't optimised away, and inlining isn't blocked (since 1.26).
- **How do you measure allocations?** `-benchmem` or `b.ReportAllocs()`.
- **How do you compare two versions reliably?** Run each with `-count=10` or more and compare with `benchstat`, which tests significance.
- **What does `~` mean in benchstat output?** No statistically significant difference.
- **How do you find lock contention with a benchmark?** `b.RunParallel` with `-cpu=1,2,4,8`; rising time per operation means serialisation.
- **Why can a microbenchmark mislead?** Warm caches, predictable branches, a quiet GC and unrealistic inputs. Confirm with load tests.
