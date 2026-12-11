---
title: Stream processing, windows and watermarks
summary: >-
  Computing results continuously over events: stateless and stateful
  operators, tumbling, hopping and session windows, event time versus
  processing time, watermarks and late data, and choosing between Flink,
  Kafka Streams and streaming SQL.
status: published
updated: '2026-12-11'
level: advanced
---

# Stream processing, windows and watermarks

A fraud team counts card transactions per minute, grouped by the minute each event *arrived* at the processor. After a regional network blip, a phone's backlog of 40 transactions arrives in one burst, all counted in a single minute, and a legitimate customer's card is blocked for "40 transactions in 60 seconds" spread over twenty minutes.

The counts used **processing time** (when events arrived) instead of **event time** (when they happened). Streams are always late and out of order to some degree, and stream processing is mostly about computing correct results over time anyway.

## Stateless and stateful work

Some operations look at one event at a time: filter, map, enrich from a lookup, route. They're easy to scale. Others need **state** across events: counts, sums, joins between streams, deduplication, pattern detection. Stream processors keep that state locally (Flink uses RocksDB), partitioned by key, and save it in **checkpoints** so a failed job restarts from the last consistent point without losing or double-counting data.

## Three kinds of window

![Flowchart: click events can be grouped into tumbling windows, fixed and non-overlapping, such as clicks per minute; hopping or sliding windows, which overlap, such as 5 minutes every 1 minute; or session windows, which close after 30 minutes of inactivity](/diagrams/de-stream/windows.svg)

An endless stream needs boundaries before you can aggregate it:

- **Tumbling** windows: fixed size, back to back. Orders per minute.
- **Hopping** (sliding) windows: fixed size, overlapping. A 5-minute moving count updated every minute, as used for rate-based fraud rules.
- **Session** windows: per key, closing after a gap of inactivity. A user's browsing session.

## Watermarks decide when a window is done

![Flowchart: an event at 12:00:58 arrives at 12:01:20, late; the watermark equals the maximum event time seen minus 30 seconds, meaning nothing older is expected; the window from 12:00 to 12:01 closes when the watermark passes 12:01; later stragglers are dropped, sent to a side output, or used to update the result](/diagrams/de-stream/watermark.svg)

With event time, the processor can't know if more events for 12:00–12:01 are still on their way. A **watermark** is its estimate of progress: "I don't expect events older than T any more." A common strategy is the maximum event time seen minus an allowed delay. When the watermark passes a window's end, the window fires.

The delay is a trade-off between **latency** and **completeness**: a short delay gives fast but sometimes incomplete results. For events arriving after the watermark, choose: drop them, send them to a side output for correction, or allow **late updates** that emit a revised result. Downstream systems must then accept updates, for example with upserts by window key.

## Choosing a tool

- **Apache Flink**: the most complete engine for stateful, event-time processing at scale, with SQL and Java/Python APIs. Flink 2.0 (2025) moved state to remote storage for faster scaling and recovery.
- **Kafka Streams**: a Java library, no separate cluster, a good fit when inputs and outputs are Kafka topics.
- **Spark Structured Streaming**: micro-batch streaming in the Spark ecosystem, now with a low-latency real-time mode.
- **Streaming databases** such as RisingWave and Materialize: write SQL views that stay up to date incrementally.
- **Simple consumers**: for stateless transforms or low volume, a plain consumer service is often enough.

Before choosing streaming at all, ask whether results really need to be seconds fresh. A batch job every 15 minutes is far simpler to build, test and backfill.

## Questions interviewers ask

- **Event time versus processing time?** When the event happened versus when the system processed it. Correct results usually need event time.
- **What is a watermark?** An estimate that no events older than a given time will arrive, used to decide when windows are complete.
- **Tumbling versus hopping versus session windows?** Fixed non-overlapping, fixed overlapping, and gap-based per key.
- **How do stream processors survive failures?** Checkpointing state and input positions, and restarting from the last checkpoint.
- **How do you handle late events?** Allowed lateness with updated results, a side output, or dropping them, depending on the use.
- **When would you choose batch over streaming?** When minutes-old results are fine. Batch is simpler to build, test and backfill.
