---
title: Fan-out, fan-in
summary: >-
  Run independent calls at the same time and merge their results: the
  fan-out and fan-in shape, errgroup for first-error cancellation, timeouts,
  and returning partial results when one dependency is slow.
status: published
updated: '2026-12-11'
level: intermediate
---

# Fan-out, fan-in

A product page calls three services one after another: product details (80 ms), reviews (120 ms) and prices (60 ms). The page takes 260 ms before any rendering starts. The three calls don't depend on each other at all.

Run them at the same time and the page waits only for the slowest one, 120 ms. That's **fan-out** (start several independent pieces of work concurrently) and **fan-in** (collect their results into one place).

## The shape

![Flowchart: a search request fans out to the products, reviews and prices services; their results fan in to a merge step that waits for all, or the first error; the result is one response, as slow as the slowest call](/diagrams/con-fan/fan.svg)

The total time becomes the slowest call instead of the sum. Two things decide how good the result is: what happens when one call fails, and what happens when one is very slow.

## errgroup: the usual tool

![Sequence diagram: an errgroup starts fetch products and fetch prices with g.Go; prices returns a timeout error; the group cancels the context so products stops its work; g.Wait returns the first error](/diagrams/con-fan/errgroup.svg)

`golang.org/x/sync/errgroup` handles the common case: run everything, wait for all of it, and if one fails, cancel the rest and return the first error.

```go
func loadPage(ctx context.Context, id string) (*Page, error) {
	g, ctx := errgroup.WithContext(ctx)
	var p Product
	var r []Review
	var pr Price
	g.Go(func() (err error) { p, err = products.Get(ctx, id); return })
	g.Go(func() (err error) { r, err = reviews.List(ctx, id); return })
	g.Go(func() (err error) { pr, err = prices.Get(ctx, id); return })
	if err := g.Wait(); err != nil {
		return nil, err
	}
	return &Page{Product: p, Reviews: r, Price: pr}, nil
}
```

Each goroutine writes only its own variable, and `g.Wait()` happens-before the reads after it, so no lock is needed. Every call must take the `ctx`, or cancellation can't reach it.

For a variable number of calls, fan in through a channel, or write into a pre-sized slice by index, which needs no lock because each goroutine owns one slot.

## Partial results and slow calls

Not every dependency is essential. If reviews are slow, the page should still render without them:

```go
rctx, cancel := context.WithTimeout(ctx, 150*time.Millisecond)
defer cancel()
g.Go(func() error {
	rs, err := reviews.List(rctx, id)
	if err != nil {
		log.Warn("reviews unavailable", "err", err)
		return nil // optional: don't fail the page
	}
	r = rs
	return nil
})
```

Give each optional call its own short timeout and swallow its error. Required calls return theirs. Decide which is which deliberately: it's a product decision as much as a technical one.

**Hedged requests** go one step further for read-only calls with a long tail: if the first attempt hasn't answered by the 95th-percentile latency, send a second to another replica and take whichever answers first. Google's "The Tail at Scale" paper is the classic reference.

## Mistakes that bite

- **Fanning out without a limit**: fine for 3 calls, a self-inflicted overload for 3,000. Use `g.SetLimit(n)`.
- **Forgetting context**: without `ctx`, "cancelled" calls keep running and holding connections.
- **Sharing a map or slice without care**: concurrent writes to a map crash Go programs. Write to separate variables or indexes, or use a mutex.
- **Fanning out calls that depend on each other**: if prices need the product's currency, that call has to wait. Draw the dependencies first.

## Questions interviewers ask

- **What is fan-out, fan-in?** Starting independent work concurrently, then merging the results, so the total time is the slowest part instead of the sum.
- **What does errgroup add over a WaitGroup?** Error collection and cancellation of the remaining work on the first error.
- **How do you handle an optional slow dependency?** A short per-call timeout, and treat its failure as a missing section instead of an error.
- **What is a hedged request?** A duplicate request sent after a delay to cut tail latency, keeping whichever answers first.
- **How do you limit concurrency in a fan-out?** `errgroup.SetLimit`, a semaphore, or a worker pool.
