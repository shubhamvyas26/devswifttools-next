---
title: Concurrency patterns
summary: >-
  Worker pools, fan-out and fan-in, pipelines, bounded parallelism and first
  response wins: the handful of shapes most concurrent Go code takes, each
  with cancellation built in so nothing leaks.
status: published
updated: '2026-12-06'
level: advanced
---

# Concurrency patterns

You need to resize 50,000 images. Starting 50,000 goroutines will exhaust memory, or the disk, or the API on the other end. Doing them one at a time takes all night. What you want is "eight at a time, stop everything if the job is cancelled, and collect the failures". That's a pattern you'll write again and again, and so are a few others.

Each pattern below is built from the pieces in the earlier lessons: goroutines, channels, `select`, `WaitGroup` and `context`. The part people get wrong isn't the happy path. It's shutting down cleanly, so every version here takes a `ctx` and gives every blocking send a way out.

## Worker pool

A fixed number of workers take jobs from one channel and send results to another:

![Jobs 1 to 5 go into a job queue; three workers take jobs from it and put results on a result channel.](/diagrams/go-blogs/concurrency-patterns/diagram-01.svg)

```go
func process(ctx context.Context, jobs []Job, workers int) <-chan Result {
	in := make(chan Job)
	out := make(chan Result)

	go func() { // feed the jobs
		defer close(in)
		for _, j := range jobs {
			select {
			case in <- j:
			case <-ctx.Done():
				return
			}
		}
	}()

	var wg sync.WaitGroup
	for range workers {
		wg.Go(func() {
			for j := range in {
				select {
				case out <- handle(j):
				case <-ctx.Done():
					return
				}
			}
		})
	}
	go func() { wg.Wait(); close(out) }() // close out once every worker is done

	return out
}
```

Three details carry the whole pattern:

- **One goroutine closes `in`**, the one that sends on it. Workers range over `in` and stop when it's drained.
- **A separate goroutine closes `out`**, after `wg.Wait()`. Closing it from a worker would panic the moment a second worker sent.
- **Every send also watches `ctx.Done()`**, so if the caller gives up and stops reading, nothing blocks forever.

The number of workers is your concurrency limit. For CPU-bound work, `runtime.GOMAXPROCS(0)` is a sensible start. For I/O, it's whatever the database, disk or remote API can take.

## Bounded parallelism with errgroup

When you don't need a stream of results, just "run all of these, at most N at a time, and stop on the first error", `errgroup` does it in a few lines:

```go
g, ctx := errgroup.WithContext(ctx)
g.SetLimit(8)
for _, img := range images {
	g.Go(func() error {
		return resize(ctx, img)
	})
}
return g.Wait()
```

`SetLimit(8)` makes `g.Go` block when eight are already running. The first error cancels `ctx`, so the others can stop early, and `Wait` returns that error. This is the right default for most batch jobs. Reach for a hand-built pool when you need to stream results or keep workers alive between batches.

A plain semaphore works too, if you'd rather not add a dependency: a buffered channel of size N, where each goroutine sends before starting and receives when it's done.

## Fan-out, fan-in

Fan-out means several goroutines reading from the same channel, splitting the work. Fan-in means merging several channels into one:

![An input fans out to three goroutines; their outputs are merged into one output channel.](/diagrams/go-blogs/concurrency-patterns/diagram-02.svg)

```go
func merge[T any](ctx context.Context, chans ...<-chan T) <-chan T {
	out := make(chan T)
	var wg sync.WaitGroup
	for _, c := range chans {
		wg.Go(func() {
			for v := range c {
				select {
				case out <- v:
				case <-ctx.Done():
					return
				}
			}
		})
	}
	go func() { wg.Wait(); close(out) }()
	return out
}
```

It's the worker pool's second half on its own. Results arrive in whatever order the producers finish. If you need the original order, carry an index with each result and put them back in place, as in the [goroutines lesson](/learn/go/go-concurrency).

## Pipeline

A pipeline is a chain of stages connected by channels. Each stage receives from the one before, does one thing, and sends to the next:

![Four stages connected in a line, each feeding the next.](/diagrams/go-blogs/concurrency-patterns/diagram-03.svg)

```go
func stage[In, Out any](ctx context.Context, in <-chan In, f func(In) Out) <-chan Out {
	out := make(chan Out)
	go func() {
		defer close(out)
		for v := range in {
			select {
			case out <- f(v):
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

lines := readLines(ctx, file)
parsed := stage(ctx, lines, parse)
valid := stage(ctx, parsed, validate)
```

All stages run at once, so reading, parsing and validating overlap. The pipeline moves at the speed of its slowest stage. Fan that stage out to several goroutines when it's the bottleneck.

Pipelines read nicely but cost a channel operation per item per stage. For cheap stages over in-memory data, a plain loop, or the iterators from Go 1.23, is faster and simpler. Use channel pipelines when the stages do real work or wait on I/O.

## First response wins

You query three replicas and use whichever answers first:

```go
func first(ctx context.Context, replicas []Replica, q Query) (Result, error) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel() // tells the slower queries to stop

	results := make(chan Result, len(replicas)) // buffered: losers never block
	for _, r := range replicas {
		go func() { results <- r.Search(ctx, q) }()
	}
	select {
	case res := <-results:
		return res, nil
	case <-ctx.Done():
		return Result{}, ctx.Err()
	}
}
```

The buffer is the important line. With an unbuffered channel, the two slower goroutines would block forever on a send nobody receives, and every call would leak two goroutines. With room for every sender, they finish their send and exit, and `cancel` tells them to stop working in the first place.

## Rate limiting

To space requests out over time rather than cap how many run at once, use a token bucket. `golang.org/x/time/rate` is the standard choice:

```go
lim := rate.NewLimiter(rate.Limit(10), 20) // 10 per second, bursts of 20
for _, req := range reqs {
	if err := lim.Wait(ctx); err != nil {
		return err
	}
	go send(req)
}
```

Concurrency limits (worker pools, `SetLimit`) and rate limits answer different questions: "how many at once?" against "how many per second?". Remote APIs usually care about the second.

## Picking one

| You have | Use |
|---|---|
| A batch to run with a cap, stop on first error | `errgroup` with `SetLimit` |
| A stream of jobs and a stream of results | Worker pool |
| Several sources to combine | Fan-in (`merge`) |
| Stages that each do real work or I/O | Pipeline |
| Redundant sources, any one answer will do | First response wins |
| A remote API with a request quota | `rate.Limiter` |

## Questions interviewers ask

- **Design a worker pool.** A jobs channel, N workers ranging over it, a results channel closed after a `WaitGroup` completes, and `ctx.Done()` on every blocking send.
- **Who closes the results channel in a worker pool, and why not a worker?** A separate goroutine after `wg.Wait()`. A worker closing it would make the others panic on send.
- **How do you limit concurrency without a pool?** `errgroup.SetLimit`, or a buffered channel used as a semaphore.
- **Why buffer the channel in "first response wins"?** So the slower goroutines can complete their send and exit instead of leaking.
- **What decides a pipeline's throughput?** Its slowest stage. Fan that stage out.
- **Concurrency limit or rate limit?** Concurrency caps how many run at once; a rate limit caps how many start per unit of time.
