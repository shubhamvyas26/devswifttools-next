---
title: Distributed tracing and SLOs
summary: >-
  Following one request across many services with spans and context
  propagation, reading traces to find the slow hop, sampling, and turning
  reliability goals into SLOs, error budgets and burn-rate alerts.
status: published
updated: '2026-12-11'
level: advanced
---

# Distributed tracing and SLOs

Checkout takes 840 ms, and every team says their service is fast. Orders: 15 ms of its own work. Pricing: "about 25 ms per call". Both are true. A trace shows that orders calls pricing once per item, pricing runs one database query per call, and a 30-item cart makes 30 calls in a row.

In a system of many services, no single service's metrics show where a slow request spends its time. A **distributed trace** does: one timeline of every hop the request made. And once you can measure what users experience, **SLOs** turn "be reliable" into a number the whole team can plan around.

## A trace shows where the time went

![Sequence diagram: the gateway calls orders with GET /checkout taking 840 ms; orders loads the cart from the database in 12 ms; orders asks pricing to price 30 items; pricing makes 30 database queries in a row, taking 760 ms](/diagrams/perf-trace/waterfall.svg)

A **trace** is a tree of **spans**. Each span is one operation (an HTTP call, a query, a function) with a start time, duration, status and **attributes** (route, customer tier, item count). In a trace viewer, the spans form a waterfall:

- **Long spans with little underneath** are slow work inside one service.
- **Staircases** of short spans one after another are sequential calls that could be batched or run in parallel. That was the checkout problem: one batched pricing call fixed it.
- **Gaps** between spans are time spent queueing, in thread pools or in unrecorded code.

**Context propagation** makes it work: each outgoing request carries the trace ID and parent span ID, in the W3C standard `traceparent` header, so the next service continues the same trace. OpenTelemetry's auto-instrumentation handles HTTP, gRPC, databases and message queues for most frameworks. For queues, carry the context in message headers so asynchronous work links back to the request that caused it.

**Sampling** keeps costs down. **Head sampling** decides at the start (keep 5%), cheap but blind to whether the request will be interesting. **Tail sampling** decides after the trace completes, so you can keep every error and slow request plus a sample of the rest.

## SLOs and error budgets

![Flowchart: an SLO says 99.9% of checkouts succeed in under 1 second over 30 days; the error budget is 0.1%, about 43 minutes of failure a month; burn-rate alerts page when the budget burns fast; the team then spends or saves it, shipping faster or slowing down to fix reliability](/diagrams/perf-trace/slo.svg)

- An **SLI** (service level indicator) is a measurement of user experience: the fraction of checkout requests that succeed in under one second.
- An **SLO** (objective) is the target for it over a window: 99.9% over 30 days.
- An **SLA** is a contract with customers, with penalties, usually looser than the SLO.

The **error budget** is what the SLO allows to fail: 0.1% of requests, or about 43 minutes of full outage in 30 days. It's a shared decision tool: while budget remains, ship features and take risks. When it's spent, slow releases and prioritise reliability work. 100% is the wrong target: it's unachievable, and each extra nine costs far more than the last.

## Burn-rate alerts

Instead of alerting on thresholds like "error rate above 1%", alert on how fast the budget is being consumed:

- **Fast burn**: e.g. consuming 2% of the monthly budget in one hour (a burn rate of about 14×). Page someone now.
- **Slow burn**: e.g. 10% in three days. Open a ticket.

Checking each over a long and a short window together avoids paging for brief blips and clears quickly once a problem is fixed. This approach, from Google's SRE workbook, cuts noisy alerts while catching anything that threatens the objective.

## Questions interviewers ask

- **What is a span?** One timed operation in a trace, with attributes and a parent.
- **How does a trace cross service boundaries?** The trace context is propagated in headers, such as W3C `traceparent`.
- **Head versus tail sampling?** Deciding at the start of a request versus after it completes, which lets you keep all errors and slow traces.
- **SLI, SLO and SLA?** A measurement, an internal target for it, and an external contract.
- **What is an error budget?** The amount of failure the SLO permits, used to balance release speed and reliability.
- **Why alert on burn rate?** It pages only when the SLO is truly at risk, reducing noise.
