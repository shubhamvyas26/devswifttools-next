---
title: Semaphores and concurrency limits
summary: >-
  Limit how many goroutines touch a scarce resource at once: buffered
  channels and x/sync/semaphore, weighted limits, the difference between
  concurrency limits and rate limits, and where each belongs.
status: published
updated: '2026-12-11'
level: intermediate
---

# Semaphores and concurrency limits

A batch job calls a partner's API for 20,000 customers, one goroutine each. The partner allows 10 concurrent requests per client. Within seconds, 98% of the calls fail with 429 Too Many Requests, the retries make it worse, and the partner blocks your IP for an hour.

The job needed a **semaphore**: a counter of free slots. A goroutine takes a slot before calling the API and gives it back afterwards. When all ten are taken, the next goroutine waits. You still start as many goroutines as you like, but only ten are ever inside the critical part.

## The shape

![Flowchart: 1,000 goroutines each want the API and call Acquire on a semaphore with 10 slots, which blocks when all are taken; the holders call the partner API, which allows at most 10 concurrent requests; Release returns the slot and the next waiter enters](/diagrams/con-sem/sem.svg)

In Go, a buffered channel is already a semaphore:

```go
sem := make(chan struct{}, 10)
for _, c := range customers {
	wg.Go(func() {
		sem <- struct{}{}        // acquire: blocks when 10 are in use
		defer func() { <-sem }() // release
		sync(ctx, c)
	})
}
wg.Wait()
```

`golang.org/x/sync/semaphore` adds what the channel version lacks: context-aware waiting (`Acquire(ctx, 1)` returns an error if the context is cancelled) and **weights**, so a big job can take 4 slots and a small one 1. That's handy for limiting by memory, for example allowing 2 GB of images being processed at once rather than a fixed count.

The difference from a worker pool is mostly style. A pool has N long-lived goroutines pulling jobs. A semaphore lets any number of goroutines exist but only N pass. Use a semaphore when the limited part is one step inside larger work, like the API call inside a sync.

## Concurrency limit or rate limit?

![Flowchart: what does the other side limit? Requests in flight need a semaphore, 10 at once; requests per second need a token bucket, rate.Limiter; if both, use both together](/diagrams/con-sem/limit.svg)

They're different limits, and APIs often state both:

- A **concurrency limit** caps how many requests are in flight at once. It's a semaphore.
- A **rate limit** caps how many start per second. That's a token bucket: `golang.org/x/time/rate`, `rate.NewLimiter(50, 10)` for 50 per second with bursts of 10, then `lim.Wait(ctx)` before each call.

When the API's latency rises, a concurrency limit automatically lowers your request rate, which is gentle on a struggling service. A rate limit alone keeps firing at the same pace, so you pile up in-flight requests. For outside APIs, use both, and honour `Retry-After` on 429 responses.

## Where else to use one

- **Database work**: limit concurrent heavy queries below the connection pool size, so other requests still get a connection.
- **Memory-heavy work**: weighted by bytes, as above.
- **Inside your own server**: cap concurrent expensive requests (exports, reports) and return 503 when full instead of slowing everything down. That's **load shedding**.
- **Across many instances**, a per-process semaphore isn't enough: 20 pods × 10 = 200. Divide the limit between instances, or use a shared limiter, for example in Redis.

## Questions interviewers ask

- **What is a semaphore?** A counter of available slots. Acquire takes one and blocks when none are left. Release returns one.
- **How do you build one in Go?** A buffered channel of capacity N, or `x/sync/semaphore` for context-aware and weighted acquisition.
- **Semaphore versus mutex?** A mutex is a semaphore with one slot, and is also about ownership of data.
- **Concurrency limit versus rate limit?** In-flight requests versus requests started per second. A semaphore versus a token bucket.
- **How do you limit concurrency across many instances?** Split the limit between them, or use a shared distributed limiter.
