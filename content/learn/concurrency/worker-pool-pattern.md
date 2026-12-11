---
title: Worker pools
summary: >-
  Process thousands of jobs with a fixed number of goroutines: the job and
  result channels, sizing the pool to the real bottleneck, clean shutdown
  with close and WaitGroup, and handling errors.
status: published
updated: '2026-12-11'
level: intermediate
---

# Worker pools

A script resizes 50,000 images by starting one goroutine per image. Goroutines are cheap, so it should be fine. Within seconds it has 50,000 files open, the process hits its file descriptor limit, memory jumps to 12 GB, and the storage service starts returning 503s.

Goroutines are cheap. The things they use aren't: file handles, memory for each image, connections, the patience of the service you're calling. A **worker pool** puts a fixed number of goroutines in front of a queue of jobs, so the amount of work in flight stays bounded however many jobs there are.

## The shape

![Flowchart: a producer sends 10,000 jobs into a buffered jobs channel that blocks when full; workers 1, 2 up to N, with N sized to the bottleneck, take jobs from it and send results into a results channel](/diagrams/con-pool/pool.svg)

```go
func resizeAll(ctx context.Context, paths []string, workers int) []Result {
	jobs := make(chan string)
	results := make(chan Result)

	var wg sync.WaitGroup
	for range workers {
		wg.Go(func() {                      // Go 1.25+: Add, go and Done in one call
			for p := range jobs {
				results <- resize(ctx, p)
			}
		})
	}

	go func() {                            // producer
		defer close(jobs)
		for _, p := range paths {
			select {
			case jobs <- p:
			case <-ctx.Done():
				return
			}
		}
	}()

	go func() { wg.Wait(); close(results) }() // close results when all workers finish

	var out []Result
	for r := range results {
		out = append(out, r)
	}
	return out
}
```

## Shutting down cleanly

![Sequence diagram: the producer closes the jobs channel after the last job; each worker's range loop ends when jobs is drained and it calls wg.Done; the collector waits on the WaitGroup, then closes results](/diagrams/con-pool/shutdown.svg)

The shutdown order is what most broken pools get wrong:

1. **The producer closes `jobs`** when it has sent everything. Only the sender closes a channel, never a receiver.
2. Each worker's `for range jobs` loop ends once the channel is closed and empty.
3. **One goroutine waits on the WaitGroup, then closes `results`**, so the collector's `range` ends. If a worker closed `results`, the others would panic sending on a closed channel.

Before Go 1.25, `wg.Go(f)` was written as `wg.Add(1); go func() { defer wg.Done(); f() }()`. Calling `Add` inside the goroutine is a classic bug, because `Wait` can run before it.

## How many workers?

Size the pool for the real bottleneck, not for the job count:

- CPU-heavy jobs (resizing, hashing, compressing): about `runtime.GOMAXPROCS(0)` workers.
- Jobs that call a service or database: as many as it can handle, usually its connection pool size or rate limit.
- Measure throughput at a few sizes and pick where it stops improving.

## Errors and simpler alternatives

Decide what one failed job means. To collect failures and keep going, put the error in `Result`. To stop everything at the first failure, use `errgroup` with a limit, which gives you a bounded pool and cancellation in a few lines:

```go
g, ctx := errgroup.WithContext(ctx)
g.SetLimit(8)
for _, p := range paths {
	g.Go(func() error { return resizeAndSave(ctx, p) })
}
return g.Wait()
```

## Mistakes that bite

- **Unbounded goroutines**: one per job, as at the top. Bound the work in flight.
- **Forgetting to close `jobs`**: workers wait forever and `wg.Wait()` never returns.
- **Closing `results` from a worker**: the other workers panic.
- **Nobody reading `results`**: workers block on send and the pool stalls. Make sure something drains it.

## Questions interviewers ask

- **Why use a worker pool instead of a goroutine per job?** To bound concurrency, and with it memory, open files and load on downstream services.
- **Who should close a channel?** The sender, and only once all sends are done.
- **How do you know when all workers are finished?** A `sync.WaitGroup`. One goroutine waits on it, then closes the results channel.
- **How do you choose the pool size?** CPU-bound: about the number of cores. I/O-bound: the downstream limit, confirmed by measuring.
- **What does `errgroup.SetLimit` give you?** A bounded number of concurrent goroutines plus first-error cancellation.
