---
title: "Stream Processing in Distributed Systems"
description: "Processing events as they arrive: event time versus processing time, windows, watermarks and late data, keyed state, stream joins, checkpoints and exactly-once results, and choosing between Kafka Streams, Flink and batch."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["stream-processing", "real-time", "kafka", "distributed-computing"]
date: "2024-02-21"
author: "DevSwiftTools"
readtime: "20 min"
---

# Stream Processing in Distributed Systems

## A nightly job is too late for fraud

A payment processor handles 50,000 transactions a second. A stolen card is typically used in a burst: several small test purchases, then large ones, within minutes. A batch job that scans yesterday's transactions overnight finds the fraud after the money has gone. To block the fifth transaction, you need to have counted the first four as they happened.

**Stream processing** runs computations continuously over unbounded data: each event updates running results the moment it arrives. Counting, summing, joining and pattern matching all still apply, but over data that never ends, arrives out of order, and must survive machine failures without double counting.

![Flowchart: transactions flow into a Kafka topic keyed by card; a stream job enriches them with the card profile, keeps counts and sums per card over a ten-minute sliding window, and sends suspicious ones to a fraud-alerts topic that blocks the card, while the job snapshots its state to S3 every 30 seconds](/diagrams/stream-processing/fraud-pipeline.svg)

The field grew from complex event processing in the 1990s and research systems in the 2000s, through Twitter's Apache Storm (2011), to today's Kafka Streams and Apache Flink, with Google's Dataflow model (2015) supplying most of the vocabulary used below.

## Event time and processing time

Every event has two times:

- **Event time**: when it happened, stamped at the source.
- **Processing time**: when your job sees it.

They differ by network delays, retries, phones that were offline for an hour, and backlogs after an outage. If you count "transactions between 10:00 and 10:05" by processing time, an outage that delays events puts them in the wrong window. Results then depend on when the job happened to run. Use event time for anything that should match reality, and processing time only for operational measures like "events handled per second".

## Windows

An endless stream has no "total", so aggregations run over **windows**:

| Window | Shape | Example |
|---|---|---|
| Tumbling | Fixed, non-overlapping: 10:00–10:05, 10:05–10:10 | Transactions per card every 5 minutes |
| Sliding (hopping) | Fixed size, overlapping: 10 minutes long, starting every minute | "More than 5 transactions in any 10 minutes" |
| Session | Per key, closed after a gap of inactivity | A user's browsing session ends after 30 idle minutes |
| Global with triggers | One window per key, emitted on a condition | Running totals, emitted every 1,000 events |

Tumbling windows have blind spots. Four transactions at 9:58, 9:59, 10:01 and 10:02 fall two each side of the 10:00 boundary, so "4 within 5 minutes" never fires. Sliding windows, or per-key state that keeps recent timestamps, catch bursts that straddle a boundary.

A Flink SQL version of a sliding count:

```sql
SELECT card_id,
       HOP_END(event_time, INTERVAL '1' MINUTE, INTERVAL '10' MINUTE) AS window_end,
       COUNT(*)          AS txn_count,
       SUM(amount_paise) AS total_paise
FROM payments
GROUP BY card_id, HOP(event_time, INTERVAL '1' MINUTE, INTERVAL '10' MINUTE)
HAVING COUNT(*) > 5;
```

## Watermarks and late data

When can a window for 10:00–10:05 be closed if events can arrive late? A **watermark** is the job's running estimate that "no more events older than T should arrive". It's often the newest event time seen minus an allowed delay:

![Sequence diagram: with a watermark of the newest event time minus 10 seconds, an event at 10:04:59 arriving after one at 10:05:07 is still counted; once an event at 10:05:16 moves the watermark past 10:05 the window closes and emits its result; an event at 10:04:30 arriving afterwards is too late and is dropped, sent to a side output, or used to update the result](/diagrams/stream-processing/watermark.svg)

The allowed delay is a trade-off. A short one gives fast results and loses more late events. A long one is more complete and slower. For events that arrive after the watermark, choose explicitly:

- **drop them** and count how many, so you know if the delay is too short;
- **send them to a side output** for correction later;
- **allow lateness**: keep the window's state a while longer and emit an updated result, which downstream systems must accept as a correction.

## State

Useful stream jobs remember things: counts per card, the last location of each user, a running model feature. This **keyed state** is partitioned by the same key as the stream, so each parallel worker owns the state for its keys and needs no locks. Flink and Kafka Streams keep it locally (often in RocksDB on disk) for speed.

Keep state bounded. Expire keys that go quiet (state TTL), and use windows instead of "forever" aggregates where you can. Unbounded state is the most common way a stream job slowly dies.

## Joins

- **Stream with table**: enrich each payment with the card's profile. The table is itself a stream of updates (a compacted topic or change data capture), held as state.
- **Stream with stream**: match each `OrderPlaced` with its `PaymentReceived` within 30 minutes. Both sides are buffered for the join window, so the window bounds the state.
- **Temporal joins**: join with the version of a table *as it was at the event's time*, such as the exchange rate when the payment happened, not the current one.

## Failure and exactly-once results

A worker dies mid-stream. Its state and its position in the input must come back consistently, or counts end up doubled or missing.

**Checkpointing** (Flink's approach) periodically injects a marker into the input streams. When each operator sees the marker, it snapshots its state to durable storage (S3, HDFS) together with the input offsets the marker corresponds to. On failure, every operator restores the last complete snapshot and the sources rewind to the matching offsets. Each event's effect on state then counts exactly once, even though some events are processed twice.

Kafka Streams does the same with transactions: state changes (as changelog topics), output records and consumer offsets are committed atomically.

The guarantee stops at the job's edges. Writes to an external database or API must be idempotent (upserts keyed by window and key) or transactional with the checkpoint (Flink's two-phase commit sinks). Otherwise a replay repeats them.

## Choosing a tool

| | Kafka Streams | Apache Flink | Spark Structured Streaming | Managed (Kinesis, Dataflow) |
|---|---|---|---|---|
| Runs as | A library inside your service | A separate cluster | A Spark cluster, in micro-batches | A cloud service |
| Sources | Kafka only | Many | Many | The cloud's own plus Kafka |
| Latency | Milliseconds | Milliseconds | Hundreds of milliseconds and up | Varies |
| Strengths | Simple to deploy, exactly-once in Kafka | Event time, large state, SQL, the most complete feature set | One engine for batch and streaming | No cluster to run |

For Kafka-in, Kafka-out logic owned by one team, use Kafka Streams. For large state, complex event-time logic or many sources, use Flink. If your team already runs Spark and second-level latency is fine, use Spark.

## When batch is enough

Streaming is harder to build, test and operate than a scheduled job. Batch is fine for:

- daily reports, billing runs and reconciliations;
- training models on historical data;
- anything where results an hour later change nothing.

Many systems do both: streaming for the decisions that can't wait, and batch over the same event log to produce authoritative totals and correct anything the stream got wrong.

## Key takeaways

- Stream processing keeps results up to date as events arrive. Use it when acting late is costly.
- Compute on event time. Use watermarks to decide when a window is complete, and handle late events deliberately.
- Choose windows to match the question. Tumbling windows miss bursts that straddle a boundary.
- Keep keyed state bounded with TTLs and windows.
- Checkpoints, or Kafka transactions, give exactly-once effect on state. External writes still need idempotency.
- Use batch where minutes or hours don't matter.

## Questions to think about

1. **Four transactions at 9:58, 9:59, 10:01 and 10:02 never trip a "4 in 5 minutes" rule using tumbling windows. Why, and what fixes it?** The window boundary splits them two and two. Use a sliding window or per-card state of recent timestamps.
2. **The watermark is the newest event time minus 10 seconds. An event from 10:00:00 arrives after one from 10:00:05. Is it counted?** Yes. The watermark is 9:59:55, so the event is still within the allowed delay.
3. **A worker fails while holding counts for 100 partitions. How do you avoid losing or double counting?** Restore the last checkpoint's state and rewind the sources to the offsets saved with it.
4. **State grows by 5 GB a day and the job slows down. What would you check?** Keys that never expire, joins without windows, and session windows that never close.
5. **Results written to PostgreSQL are doubled after a restart. Why?** The sink isn't idempotent. Upsert by key and window, or use a transactional sink tied to checkpoints.
6. **Why keep a batch job alongside the stream?** For authoritative totals and corrections, and as a check on the streaming results.
