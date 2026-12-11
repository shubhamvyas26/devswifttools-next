---
title: Queueing and capacity planning
summary: >-
  The few formulas that explain most performance surprises: why latency
  explodes as utilisation approaches 100%, Little's law for sizing pools,
  timeouts and backpressure, and planning capacity with headroom.
status: published
updated: '2026-12-11'
level: intermediate
---

# Queueing and capacity planning

A service runs at 60% CPU with p99 latency of 80 ms. Traffic grows 30%, so the team expects about 30% slower responses. Instead, at 80% CPU p99 jumps to 400 ms, and at 90% the service starts timing out. Nothing in the code changed.

That's queueing, not a bug. As a system gets busier, requests increasingly arrive while others are still being served, and they wait. The waiting doesn't grow in a straight line. It grows explosively near full utilisation, and a few simple results let you predict it.

## Latency explodes near full utilisation

![Flowchart: at 50% busy, the wait is about 1 times the service time; at 80% busy, about 4 times; at 95% busy, about 19 times. For a simple queue, waiting time grows like ρ / (1 − ρ), so keep headroom](/diagrams/perf-queue/curve.svg)

For a single server with random arrivals (the classic M/M/1 queue), the average time spent waiting in the queue is the service time multiplied by **ρ / (1 − ρ)**, where ρ is utilisation. At 50% busy you wait about as long as the work itself, at 80% four times as long, at 95% nineteen times. Real systems differ in detail, but the shape is universal:

- **Run with headroom.** Plan for peak utilisation of perhaps 60–70% on the bottleneck resource, not 95%.
- **Variability makes it worse.** Bursty traffic and occasional slow requests (a GC pause, a cold cache) grow queues further, so reducing variance helps as much as raising capacity.
- **Many servers sharing one queue** perform far better than separate queues per server, which is why load balancers that pick the least-loaded instance beat round-robin under uneven load.

## Little's law sizes everything

![Flowchart: an arrival rate of 2,000 requests per second and a time in system of 50 ms each give in flight = 2,000 × 0.05 = 100 by L = λ × W; size threads, connections and memory from it](/diagrams/perf-queue/little.svg)

**Little's law**: the average number of items in a system equals the arrival rate times the average time each spends inside: **L = λ × W**. It holds for almost any stable system, and it's the quickest capacity calculation there is:

- 2,000 requests per second, each taking 50 ms: about 100 requests in flight, so 100 worker threads or goroutines busy on average, more at peaks.
- Each request holds a database connection for 10 ms: 2,000 × 0.01 = 20 connections in use on average. A pool of 20 would queue constantly at peaks. Size it with headroom, and below what the database can handle.
- If a downstream dependency slows from 50 ms to 500 ms at the same traffic, in-flight requests jump tenfold, to 1,000. That's how one slow dependency exhausts every thread and connection pool upstream.

## Timeouts, limits and backpressure

Because slow dependencies multiply in-flight work, every service needs limits:

- **Timeouts** on every outgoing call, shorter than the caller's own timeout. A request whose caller has already given up is wasted work.
- **Bounded queues and concurrency limits**: reject work early (HTTP 503 or 429) rather than queueing it until it times out. Adaptive concurrency limiters adjust the limit from observed latency.
- **Retries with exponential backoff and jitter**, and a **retry budget** (for example, at most 10% extra traffic), or retries turn a slowdown into an overload.
- **Circuit breakers** stop calling a dependency that's failing, giving it room to recover.
- **Load shedding by priority**: drop analytics and prefetch traffic before checkout.

## Planning capacity

1. Find the bottleneck resource with a load test: CPU, a connection pool, a disk, a downstream rate limit.
2. Measure the throughput at which latency hits your target. That's the usable capacity per instance, not the absolute maximum.
3. Forecast peak traffic (daily peak × growth × a margin for events and failures).
4. Provision for peak with **N+1** (or N+2) redundancy, so losing an instance or a zone still leaves enough headroom.
5. Autoscale on a leading signal (in-flight requests, queue depth, CPU), and remember scaling takes minutes, so it doesn't replace headroom.

## Questions interviewers ask

- **Why does latency rise sharply near 100% utilisation?** Queueing delay grows roughly as ρ / (1 − ρ), so waiting explodes as ρ approaches 1.
- **What is Little's law?** Items in the system = arrival rate × time in the system.
- **How many connections does a pool need?** Arrival rate × time each request holds one, plus headroom for peaks.
- **Why add jitter to retries?** So many clients don't retry in synchronised waves.
- **What target utilisation would you plan for?** Well below 100%, often 60–70% at peak on the bottleneck, plus redundancy.
