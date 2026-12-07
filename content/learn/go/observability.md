---
title: Observability
summary: >-
  Seeing inside a running Go service: structured logs with log/slog,
  Prometheus metrics without a cardinality explosion, OpenTelemetry
  traces, correlating all three by trace ID, RED and USE, SLOs, error
  budgets and alerts worth waking up for.
status: published
updated: '2026-12-06'
level: intermediate
---

# Observability

A developer wants to see which customers have the slowest requests, so they add a label to the latency histogram:

```go
reqDuration.WithLabelValues(r.Method, r.URL.Path, userID).Observe(secs)
```

Every distinct label combination is a separate time series. With 200,000 users and URLs that contain order IDs, the service now produces millions of series. Within a day Prometheus runs out of memory and the whole monitoring system goes dark, during the very week someone needed it.

That's a **cardinality explosion**, and it illustrates the core rule of observability: each kind of signal is good at different questions. "Which customer was slow?" is a question for traces and logs, which handle one event at a time; metrics answer "how many, how fast, over time" cheaply, as long as their labels stay few.

## Three signals

| Signal | Answers | Shape | Back ends |
|---|---|---|---|
| **Logs** | What exactly happened in this event? | Timestamped records with fields | Loki, Elasticsearch |
| **Metrics** | How much, how often, how fast, over time? | Aggregated numeric time series | Prometheus, Grafana |
| **Traces** | Where did this request spend its time, across services? | A tree of timed spans | Jaeger, Tempo, Zipkin |

![Flowchart: one request produces logs that say what exactly happened, metrics that say how much and how fast over time, and traces that say where the time went across services; the trace ID in every log line connects the logs to the trace](/diagrams/go/observability.svg)

Monitoring tells you *that* something is wrong. Observability lets you find out *why*, including for problems nobody predicted. The **trace ID** ties the three together: put it in every log line, and you can jump from an alert to a trace to the exact log lines.

## Logs with log/slog

`log/slog` (Go 1.21) is the standard structured logger:

```go
logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
slog.SetDefault(logger)

reqLog := logger.With("request_id", id, "trace_id", traceID) // on every line
reqLog.Info("order created", slog.Int("order_id", 42), slog.Duration("took", d))
reqLog.Error("payment failed", "err", err)
```

```json
{"time":"…","level":"ERROR","msg":"payment failed","request_id":"…","trace_id":"…","err":"card declined"}
```

- Log key–value data, not sentences, so machines can filter and aggregate.
- Use consistent field names across services (`user_id`, not sometimes `userId`).
- Never log secrets or unnecessary personal data; give secret types a `LogValue` method that redacts them.
- Use typed attributes (`slog.Int`) on hot paths; `any` arguments allocate.
- Go 1.26's `slog.NewMultiHandler` sends records to several handlers, such as JSON to stdout and errors to an alerting sink.

Zap and Zerolog remain popular for extreme throughput and can sit behind the `slog` API.

## Metrics with Prometheus

| Type | Behaviour | Examples |
|---|---|---|
| **Counter** | Only goes up | Requests, errors, bytes sent |
| **Gauge** | Goes up and down | In-flight requests, queue depth, pool size |
| **Histogram** | A distribution in buckets | Latency, response size: the source of percentiles |

```go
var reqDuration = promauto.NewHistogramVec(prometheus.HistogramOpts{
	Name:    "http_request_duration_seconds",
	Help:    "HTTP request latency.",
	Buckets: prometheus.DefBuckets,
}, []string{"method", "route", "status"}) // low-cardinality labels only

reqDuration.WithLabelValues(r.Method, r.Pattern, strconv.Itoa(status)).
	Observe(time.Since(start).Seconds())

mux.Handle("GET /metrics", promhttp.Handler())
```

Prometheus scrapes `/metrics` periodically and stores the series; PromQL queries them. The label rule: only values from a small, fixed set. Use the route **pattern** (`r.Pattern`, `GET /orders/{id}`), never the raw path, and never user IDs, emails or request IDs. Those go in traces and logs.

The Prometheus client also exports Go runtime metrics: goroutines, heap, GC pauses, and scheduler latency from `runtime/metrics`. Export them from day one; the [troubleshooting lesson](/learn/go/performance-troubleshooting) relies on them.

## Traces with OpenTelemetry

A trace follows one request through every service it touches. Each unit of work is a **span**, with a start, a duration, attributes and a parent; all spans share the request's **trace ID**.

**OpenTelemetry** is the vendor-neutral standard and SDK. Instrument once, export over OTLP to the OTel Collector, and send the data to any back end: Jaeger, Tempo, or a commercial platform such as Datadog, Dynatrace or New Relic.

```go
ctx, span := otel.Tracer("orders").Start(ctx, "CreateOrder")
defer span.End()

span.SetAttributes(attribute.Int("order.items", len(items)))
if err != nil {
	span.RecordError(err)
	span.SetStatus(codes.Error, "create failed")
}
```

Ready-made instrumentation does most of the work: `otelhttp` for servers and clients, `otelgrpc` for gRPC, `otelsql` for databases. Trace context moves between services in the W3C `traceparent` header, and inside a service through `context.Context`, which is one more reason every function on a request path takes a `ctx`.

Tracing every request is expensive at scale, so traces are **sampled**: keep a percentage, or use tail-based sampling in the Collector to keep all slow and failed requests.

## What to measure: RED and USE

| Method | For | Measure |
|---|---|---|
| **RED** | Every service | **R**ate (requests/second), **E**rrors (failures/second), **D**uration (latency distribution). The user's view. |
| **USE** | Every resource: CPU, memory, disk, connection pools | **U**tilisation, **S**aturation (queued work), **E**rrors. The machine's view. |

A dashboard with RED for each service and USE for each pool answers most "what's wrong?" questions in a minute.

## SLIs, SLOs and error budgets

| Term | Meaning | Example |
|---|---|---|
| **SLI** | A measured number reflecting user experience | Share of requests answered correctly within 300 ms |
| **SLO** | The internal target for an SLI | 99.9% over 30 days |
| **SLA** | A contractual promise with penalties | 99.5%: always looser than the SLO |

The **error budget** is 100% minus the SLO: at 99.9%, about 43 minutes of failure per 30 days. While budget remains, ship features; when it runs out, slow down and spend effort on reliability. It turns "how reliable should we be?" into a number both product and engineering can plan against.

## Alerts

Alert on **symptoms users feel**: SLO burn rate, error rate, latency. Not on causes such as high CPU, which may be harmless. A good page is urgent, actionable and links to a runbook. Everything else goes to a dashboard or a ticket. Alerts that fire and get ignored train people to ignore alerts.

## Questions interviewers ask

- **What are the three pillars of observability?** Logs, metrics and traces, linked by a trace ID.
- **What is a cardinality explosion?** Unbounded label values (user IDs, raw URLs) creating millions of metric series and overwhelming the metrics system.
- **Counter, gauge or histogram for request latency?** Histogram, so you can compute percentiles.
- **How does trace context cross service boundaries?** In the W3C `traceparent` header, and through `context.Context` within a service.
- **What are RED and USE?** Rate, errors, duration for services; utilisation, saturation, errors for resources.
- **What's the difference between an SLO and an SLA?** An SLO is an internal target; an SLA is a contract with penalties, set looser.
- **What is an error budget?** The failure an SLO allows, used to balance shipping speed against reliability.
- **What should trigger a page?** User-facing symptoms such as SLO burn, not internal causes like CPU usage.
