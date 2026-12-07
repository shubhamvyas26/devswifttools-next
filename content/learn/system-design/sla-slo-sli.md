---
title: SLA, SLO and SLI
summary: >-
  The three terms for reliability promises: indicators you measure,
  objectives you aim for, and agreements with penalties; how to pick good
  SLIs, error budgets and how they guide releases, and alerting on burn
  rate.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## The outage Google planned on purpose

Chubby is Google's lock service, which many other Google systems rely on. It was so reliable that teams began building services that assumed it would never go down, so when it did, they failed too. Google's SRE book describes the fix: "SRE makes sure that global Chubby meets, but does not significantly exceed, its service level objective. In any given quarter, if a true failure has not dropped availability below the target, a controlled outage will be synthesized by intentionally taking down the system" ([Google SRE book, *Service Level Objectives*](https://sre.google/sre-book/service-level-objectives/)).

Being more reliable than promised had become a problem, because users built on the reliability they saw, not the one they were promised. SLIs, SLOs and SLAs are how a company defines, measures and keeps the promises it makes about a service, so that both the team and its users know what to expect, and the team can improve how it handles incidents. They come mostly from the business and reliability side of engineering, and every system design uses them.

## The three terms

![Flowchart: the SLI is what you measure, for example the share of checkout requests that succeed within 500 ms; the SLO is the internal target, 99.9% over 28 days; the error budget is what's left, 0.1% or about 40 minutes; the SLA is the external contract, 99.5% with service credits if missed, set looser than the SLO](/diagrams/prep/sla-slo-sli/sli-slo-sla.svg)

- **SLI (service level indicator):** a measurement of how the service is doing, as a ratio of good events to all events. "Share of checkout requests that returned successfully within 500 ms."
- **SLO (service level objective):** the target for an SLI over a window. "99.9% of checkout requests succeed within 500 ms, over 28 days." Owned by the engineering team.
- **SLA (service level agreement):** a contract with customers, with consequences if it's missed, usually service credits. "99.5% monthly availability, or 10% of the monthly fee back." Written by business and legal teams, and always **looser than the SLO**, so you notice and fix problems before they cost money.

## Choosing good SLIs

Measure what users experience, as close to them as you can (at the load balancer or in the client, not inside the server):

| Kind of service | Typical SLIs |
|---|---|
| Request/response API | Availability (non-5xx share), latency (share faster than a threshold) |
| Data pipeline | Freshness (data less than N minutes old), correctness, coverage |
| Storage | Durability, read and write availability |
| Async jobs | Share completed within the expected time |

Use percentiles or thresholds for latency, never averages: an average of 200 ms can hide 5% of users waiting ten seconds. Keep to a few SLIs per user journey: login, search, checkout.

## Error budgets

A 99.9% SLO means 0.1% of requests may fail: that's the **error budget**. Over 28 days, about 40 minutes of full downtime, or a longer period of partial failure.

The budget turns reliability into a shared, numeric decision:

- **Budget left:** ship features, run experiments, take calculated risks.
- **Budget spent:** slow down releases, prioritise reliability work until it recovers.

It also says 100% is the wrong target. Users can't tell 99.999% from 100% through their own Wi-Fi and phone networks, and chasing it would stop all change. Pick the lowest SLO that keeps users happy.

## Alerting on SLOs

Alert on how fast the budget is burning, not on every CPU spike:

- A **fast burn** (spending 2% of the month's budget in an hour) pages someone now.
- A **slow burn** (10% in three days) opens a ticket.

This catches real user pain and ignores noise that doesn't affect users. The [metrics and monitoring deep dive](/learn/distributed-systems/metrics-monitoring) has runnable multi-window burn-rate code.

## In a design interview

State SLOs with the non-functional requirements: "checkout: 99.95% of requests succeed within 300 ms at p99; feed: 99.9%, staleness under a minute". They justify later choices, such as multi-zone databases for the first and aggressive caching for the second. Remember that dependencies in series multiply; see [availability](/learn/system-design/availability).

## Questions interviewers ask

1. **SLI, SLO, SLA in one line each?** The measurement, the internal target for it, and the external contract with penalties.
2. **Why is the SLA looser than the SLO?** So the team sees and fixes problems before customers are owed credits.
3. **What's an error budget used for?** Deciding when to keep shipping and when to stop and fix reliability.
4. **Why not aim for 100%?** It's unachievable, users can't perceive the difference, and it would block every change.
5. **Why measure latency with percentiles?** Averages hide the slow tail that a meaningful share of users actually experience.

## Sources

- Google, [Site Reliability Engineering: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/)
