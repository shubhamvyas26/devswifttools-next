---
title: Pipelines
summary: >-
  Chain processing stages with channels so each runs at its own pace:
  building stages, sizing the slow one, backpressure from bounded channels,
  and shutting everything down on error or cancellation.
status: published
updated: '2026-12-11'
level: intermediate
---

# Pipelines

An import job reads a 20 GB file of events, parses each line, looks up extra data from an API, and writes the results to a database. Written as one loop, it takes 9 hours, and CPU sits at 5%. Each line waits for its API call, then its database write, before the next line is even read.

The steps don't need to wait for each other. While one line is being written, the next can be enriched and the one after parsed. A **pipeline** runs each step as its own stage, connected by channels, so all of them work at once, and you can give more goroutines to the slow stage.

## Stages connected by channels

![Flowchart: a read-lines stage with 1 goroutine sends lines on a channel to a parse-JSON stage with 4 goroutines, which sends events to an enrich-via-API stage with 16 goroutines, the slow stage, which sends events to a write-batches stage with 1 goroutine](/diagrams/con-pipe/stages.svg)

Each stage receives from an input channel, does one thing, sends to an output channel, and closes its output when its input is finished:

```go
func parse(ctx context.Context, in <-chan string) <-chan Event {
	out := make(chan Event, 64)
	go func() {
		defer close(out)
		for line := range in {
			ev, err := decode(line)
			if err != nil { continue } // or send to an error channel
			select {
			case out <- ev:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

// lines := read(ctx, file); events := parse(ctx, lines); ...
```

To run a stage with several goroutines, start N of them on the same input and close the output once all are done (a WaitGroup, as in the worker pool lesson). Give the most goroutines to the slowest stage, here the API calls. The writer stays single so it can batch rows into bulk inserts.

## Backpressure

![Flowchart: a fast reader producing 50,000 lines per second fills a buffer; when the buffer is full the send blocks; the slow writer handles 5,000 rows per second. Blocking sends are backpressure: memory stays flat and the reader waits](/diagrams/con-pipe/backpressure.svg)

Channels have a fixed size. When a stage falls behind, its input fills, and the stage before it blocks on send. That pressure travels back to the reader, so the whole pipeline runs at the speed of its slowest stage, with memory use capped by the channel buffers. That's **backpressure**, and you get it for free, as long as you don't defeat it with unbounded queues.

Buffers smooth out bursts. They don't add throughput. A buffer of a few dozen items is usually plenty. If a buffer is always full, the stage after it is your bottleneck: give it more goroutines or make it faster.

## Shutdown and errors

Every send needs a way out, or a stage blocks forever when the stage downstream has stopped reading. That's why each send above is a `select` with `ctx.Done()`. Wire the pipeline with a context that's cancelled on the first fatal error, and every stage exits. `errgroup.WithContext` is a convenient way to run all the stages and get that behaviour.

Decide per stage what a bad item means: skip it and count it, send it to a dead-letter file for later, or fail the whole run.

## Mistakes that bite

- **Unbuffered everything or huge buffers**: tiny buffers make stages wait on each other's jitter. Huge ones hide bottlenecks and use memory.
- **Stages that don't close their output**: the next stage's `range` never ends.
- **Sends without a cancellation path**: goroutine leaks when the pipeline stops early.
- **Ordering assumptions**: with several goroutines in a stage, output order changes. Carry a sequence number if order matters.

## Questions interviewers ask

- **What is a pipeline in Go?** A chain of stages, each a goroutine or group of goroutines, connected by channels.
- **What is backpressure?** A slow consumer slowing its producers. Bounded channels block senders, so memory stays bounded.
- **How do you speed up a pipeline?** Find the stage whose input is always full and give it more workers or make it faster.
- **How do you stop a pipeline early?** Cancel a shared context. Every stage selects on `ctx.Done()` when sending.
- **Does a bigger channel buffer increase throughput?** Only for bursts. Sustained throughput is set by the slowest stage.
