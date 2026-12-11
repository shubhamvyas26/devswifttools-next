---
title: 'Observability: metrics, logs and traces'
summary: >-
  Instrumenting services so you can answer new questions in production:
  metrics with RED and USE, structured logs, traces, OpenTelemetry as the
  common standard, and controlling cardinality and cost.
status: published
updated: '2026-12-11'
level: intermediate
---

# Observability: metrics, logs and traces

At 3 a.m. the checkout error rate jumps to 8%. The on-call engineer has a CPU graph, a memory graph, and 40 GB of unstructured log lines like `ERROR something went wrong`. It takes two hours to discover that one payment provider is timing out for cards from one country, and only for orders with more than 20 items.

**Monitoring** answers questions you predicted in advance ("is CPU high?"). **Observability** means you can answer new ones ("which customers, which provider, which kind of order?") from the data your system already emits, without shipping new code during an incident. It comes down to emitting the right signals, with the right context attached.

## Three signals, one context

![Flowchart: an OpenTelemetry SDK puts one trace id on every signal; metrics are cheap aggregates that say whether something is wrong; traces follow one request across services and say where; logs are detailed events that say why](/diagrams/perf-obs/signals.svg)

- **Metrics**: numbers aggregated over time (counters, gauges, histograms). Cheap to store and query, ideal for dashboards and alerts. **Prometheus** is the standard (version 3 added native OpenTelemetry support), with Grafana for dashboards.
- **Logs**: discrete events with detail. Make them **structured** (JSON with fields like `user_id`, `order_id`, `provider`, `duration_ms`), not free text, so you can filter and aggregate them.
- **Traces**: the path of one request through every service, as a tree of timed **spans**. They answer "where did the time go?" (next lesson).
- **Profiles**: increasingly treated as a fourth signal, linked to traces.

**OpenTelemetry** (OTel) is the vendor-neutral standard for producing all of these: SDKs and auto-instrumentation for every major language, a common data model, and the **Collector** to process and route data to any backend (Grafana, Honeycomb, Datadog, New Relic, Elastic, cloud vendors). Instrument with OTel once and you can change backends later. Attach the **trace ID** to every log line, so you can jump from a slow trace to its logs and back.

## What to graph first

![Flowchart: for services, graph RED: rate, errors and duration per endpoint as percentiles; for resources, graph USE: utilisation, saturation and errors for CPU, disk, pools and queues](/diagrams/perf-obs/red.svg)

- **RED** for every service and endpoint: request **R**ate, **E**rror rate, and **D**uration as percentiles from histograms.
- **USE** for every resource: **U**tilisation, **S**aturation (how much work is queued waiting), and **E**rrors, for CPUs, disks, network, and also connection pools, thread pools and queues.
- **Business metrics**: orders per minute, sign-ups, payments by provider. They often reveal problems that technical metrics miss.

## Cardinality and cost

Every unique combination of metric labels is a separate time series. Labelling a metric with `user_id` or a full URL creates millions of series, and slows or bankrupts your metrics system. Keep metric labels to bounded sets (endpoint template, status class, region), and put high-cardinality detail (user, order, request ID) in traces and structured logs, which are designed for it. Control log and trace volume with levels and **sampling**: keep all errors and slow requests, and a fraction of the rest (tail-based sampling in the Collector).

## Alerting

Alert on **symptoms users feel** (error rate, latency, SLO burn) rather than every cause (CPU at 80%). Each page should be actionable and link to a dashboard and runbook. Dashboards and lower-priority notifications cover the causes. The tracing lesson covers SLOs and burn-rate alerts.

## Questions interviewers ask

- **Monitoring versus observability?** Monitoring checks known conditions. Observability lets you investigate new questions from rich telemetry.
- **Metrics versus logs versus traces?** Aggregates for trends and alerts, detailed events, and per-request paths across services.
- **What is OpenTelemetry?** A vendor-neutral standard and toolkit for generating and exporting telemetry.
- **What are RED and USE?** Rate, errors, duration for services. Utilisation, saturation, errors for resources.
- **What is high cardinality and why does it matter for metrics?** Many unique label values, creating huge numbers of series and cost. Put that detail in traces and logs.
- **What should you alert on?** User-facing symptoms and SLO burn, with actionable runbooks.
