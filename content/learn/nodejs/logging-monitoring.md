---
title: Logging, metrics and tracing
summary: >-
  Observability for Node services: structured JSON logs with pino and
  why console.log is slow, log levels and redaction, request IDs, the
  metrics that matter (RED, event-loop delay, heap), OpenTelemetry
  tracing across services, health checks, and alerting on symptoms.
status: published
updated: '2026-12-06'
level: intermediate
---

# Logging, metrics and tracing

A service logs every request with `console.log(JSON.stringify(...))`. Under load, latency rises in step with traffic, and profiling shows a surprising amount of time spent in logging.

When standard output is a **file** (or, on some platforms, a pipe), `console.log` writes **synchronously**: the event loop waits for each write to finish. Writing 100,000 log lines took **211 ms** with `console.log` redirected to a file, and **26 ms** through an asynchronous write stream. Loggers built for servers, such as **pino**, write asynchronously, in batches, as JSON:

```js
import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: ["req.headers.authorization", "req.headers.cookie", "*.password"],
});

logger.info({ orderId, total }, "order placed");
```

Logs are one of three signals, with metrics and traces. Together they let you answer "what's wrong?" in production without adding print statements and redeploying.

## Structured logs

One JSON object per line, with consistent fields, so log tools can search and aggregate:

```json
{"level":30,"time":1764979200000,"reqId":"a1b2","route":"POST /orders","orderId":812,"msg":"order placed"}
```

- **Levels**: `fatal`, `error` (needs attention), `warn` (unexpected but handled), `info` (business events, request summaries), `debug` (off in production). Make the level configurable without a deploy.
- **Context, not prose**: put values in fields (`{ orderId }`), not in the message string, so you can filter by them.
- **Request IDs**: accept or generate an ID per request (`x-request-id`), attach it to every log line with a child logger or `AsyncLocalStorage`, and return it in responses ([async patterns](/learn/nodejs/asynchronous-programming)). `pino-http` does this for Express and Node's HTTP server.
- **Redact** credentials, tokens, cookies and personal data before they leave the process. Logs are copied to many places and kept for a long time.
- **Log errors once**, with the stack and cause, where they're handled ([errors](/learn/nodejs/error-handling-debugging)).

Write logs to stdout and let the platform collect them (Docker, Kubernetes, a log agent), rather than managing files and rotation in the app.

## Metrics

Metrics are numbers over time: cheap to store, ideal for dashboards and alerts.

| Metric | Why |
|---|---|
| **R**ate: requests per second, per route | Traffic and its changes |
| **E**rrors: 5xx rate, per route | Something is failing |
| **D**uration: latency histograms (p50, p95, p99) | Users feel this |
| Event-loop delay and utilisation | The main thread is overloaded |
| Heap used, RSS, GC pauses | Leaks and memory pressure |
| Pool usage (database, HTTP), queue depth | Saturation before failure |

`prom-client` exposes Prometheus metrics, including Node defaults (event-loop lag, heap, GC). Keep label values bounded: a label per user ID or URL creates millions of time series.

## Tracing

A **trace** follows one request through every service and dependency it touches: the API, the database query, the call to the payment service, the message it published. Each step is a **span** with timing and attributes, and the trace context travels between services in the `traceparent` header.

**OpenTelemetry** is the standard. Its Node SDK automatically instruments `http`, `fetch`, Express, Fastify, `pg`, Redis, MongoDB and more:

```bash
node --import ./otel.js app.js
```

Send traces to any compatible backend (Jaeger, Grafana Tempo, Honeycomb, Datadog). With tracing, "the checkout is slow" becomes "the checkout is slow because the stock service's database query takes 900 ms", in one view. Add the trace ID to log lines to jump from a trace to its logs.

## Health checks

![Diagram: the orchestrator calls the liveness endpoint and restarts the container if it fails; the load balancer calls the readiness endpoint and stops sending traffic while it fails, for example during startup or when the database is unreachable](/diagrams/nodejs/logging-monitoring.svg)

- **Liveness** (`/health/live`): the process can answer at all. Keep it trivial, or a slow database restarts healthy instances.
- **Readiness** (`/health/ready`): dependencies are reachable and the instance should get traffic ([clustering](/learn/nodejs/clustering-load-balancing)).

## Alerting

Alert on **symptoms users feel**, error rate and latency against a target, rather than on every cause (CPU at 80%). Define **SLOs** ("99.9% of checkout requests succeed in under 500 ms over 30 days") and alert when the error budget is burning too fast. Every alert should be actionable and link to a runbook; alerts that are routinely ignored train people to ignore all of them.

## Questions interviewers ask

- **Why use a logger like pino instead of `console.log`?** Structured JSON, levels, redaction, and asynchronous writes that don't block the event loop.
- **What are the three pillars of observability?** Logs, metrics and traces.
- **What are RED metrics?** Rate, errors and duration, per endpoint.
- **How do you correlate logs from one request?** A request ID (or trace ID) on every log line, carried with `AsyncLocalStorage`.
- **What is a trace span?** One timed operation in a request's path; spans form the trace.
- **Why avoid high-cardinality metric labels?** Each unique value creates a new time series, exploding storage and cost.
- **What should you alert on?** User-facing symptoms against SLOs, with a runbook for each alert.
