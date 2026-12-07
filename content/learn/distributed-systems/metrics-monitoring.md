---
title: Metrics, SLOs and alerting
summary: >-
  Know when users are hurting, and only then wake someone: the four golden
  signals, counters, gauges and histograms, why averages lie, SLIs, SLOs
  and error budgets, and burn-rate alerts, with a runnable multi-window
  burn-rate check in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## Two hundred alerts, one outage missed

A team had 200 alert rules: CPU over 80%, disk over 70%, memory over 85%, every queue length, every error log line. On-call was paged several times a night, almost always for nothing, so people learned to acknowledge and go back to sleep. When checkout actually broke one Sunday (CPU, memory and disk all normal; requests simply failing), the page looked like all the others and was ignored for 40 minutes.

Good monitoring measures **what users experience**, and alerts only when that is at risk. Everything else is for dashboards and debugging.

## The four golden signals

Google's SRE book names four signals to measure for every user-facing service:

| Signal | Measures | Example |
|---|---|---|
| Latency | how long requests take, split by success and failure | p50, p95, p99 of checkout |
| Traffic | demand | requests per second |
| Errors | the share of requests that fail | 5xx and wrong answers per second |
| Saturation | how full the most constrained resource is | connection pool in use, queue depth, CPU |

The **RED** method (rate, errors, duration) applies the first three to every service; the **USE** method (utilisation, saturation, errors) applies to every resource such as a disk or a pool.

## Metric types

- **Counter**: only goes up (requests served, errors). You graph its **rate**.
- **Gauge**: goes up and down (queue length, memory in use, temperature).
- **Histogram**: counts observations in buckets (requests under 50 ms, under 100 ms, …), from which percentiles are calculated, and which can be added up across instances.

Prometheus is the common open-source system: services expose metrics at `/metrics`, Prometheus scrapes them every 15–30 seconds, and PromQL queries them. OpenTelemetry can produce the same metrics and push them instead.

**Cardinality** is the main cost trap: each unique combination of labels is a separate time series. `status`, `route` and `region` are fine; `user_id` or `order_id` as a label creates millions of series and can bring the metrics system down. Put per-request detail in logs and traces.

## Averages lie

If 99 requests take 100 ms and one takes 10 seconds, the average is about 200 ms, which describes nobody. Use **percentiles**: p50 is the typical user, p99 is the slowest 1 in 100. A page that makes 50 backend calls hits each backend's p99 on most page loads, so tail latency is what users actually feel. Never average percentiles across instances; aggregate histogram buckets and compute the percentile from the total.

## SLIs, SLOs and error budgets

- An **SLI** (service level indicator) is a measured ratio of good events: the share of checkout requests that succeed in under 800 ms.
- An **SLO** (objective) is the target: 99.9% over 30 days.
- The **error budget** is what's left: 0.1% of requests may be bad. At 100 million requests a month, that's 100,000.

The budget turns reliability into a decision rule. Budget left: ship features, run experiments. Budget spent: slow down releases and fix reliability. It also tells you **what to alert on**: not CPU, but spending the budget too fast.

## Burn-rate alerts

**Burn rate** is how fast you're spending the budget compared with an even spend over the SLO period. A burn rate of 1 uses exactly the whole budget in 30 days; a burn rate of 14.4 uses 2% of a 30-day budget in one hour.

The Google SRE Workbook recommends **multi-window** alerts: page when the burn rate over the last hour is above 14.4 **and** over the last 5 minutes is also above 14.4. The long window makes sure it's significant; the short window makes sure it's still happening, so the alert stops soon after the problem does. A slower rule (6 hours and 30 minutes, above 6) opens a ticket rather than paging.

![Flowchart: an SLI, the share of checkouts that succeed in under 800 ms, has an SLO of 99.9 percent over 30 days, leaving an error budget of 0.1 percent, about 100,000 bad requests a month; the burn rate decides the response: above 14.4 over both the last hour and the last 5 minutes pages someone, above 6 over 6 hours and 30 minutes opens a ticket, and budget left means keep shipping](/diagrams/metrics/error-budget.svg)

## A burn-rate check

The code computes the burn rate check and the remaining budget with integer arithmetic. The SLO is given as the allowed bad requests per million (1,000 for 99.9%). The tests page for a real ongoing incident, don't page when the 1-hour window is high but the last 5 minutes have recovered, don't page for a slow leak, and compute that 40,000 bad requests out of 100 million leave 60% of a 99.9% budget.


```go
package main

import "fmt"

type Window struct{ Requests, Errors int64 }

// burnAbove reports whether the window's burn rate exceeds limit/10.
// burn rate = error rate ÷ allowed error rate = errors × 10⁶ ÷ (requests × budgetPerMillion)
func burnAbove(w Window, budgetPerMillion, limitTenths int64) bool {
	return w.Errors*1_000_000*10 > limitTenths*w.Requests*budgetPerMillion
}

// ShouldPage: both the 1-hour and 5-minute burn rates are above 14.4.
func ShouldPage(hour, fiveMin Window, budgetPerMillion int64) bool {
	return burnAbove(hour, budgetPerMillion, 144) && burnAbove(fiveMin, budgetPerMillion, 144)
}

// BudgetLeftPercent is the share of the period's error budget not yet spent.
func BudgetLeftPercent(period Window, budgetPerMillion int64) int64 {
	allowed := period.Requests * budgetPerMillion / 1_000_000
	return 100 - period.Errors*100/allowed
}

// --- tests ---
func main() {
	const slo999 = 1_000                  // 99.9%: 1,000 bad requests per million allowed
	incident := Window{1_000_000, 20_000} // 2% errors: burn rate 20
	if !ShouldPage(incident, Window{80_000, 1_500}, slo999) {
		panic("an ongoing incident pages")
	}
	if ShouldPage(incident, Window{80_000, 50}, slo999) {
		panic("recovered in the last 5 minutes: no page")
	}
	if ShouldPage(Window{1_000_000, 5_000}, Window{80_000, 400}, slo999) {
		panic("burn rate 5 is a ticket, not a page")
	}
	if left := BudgetLeftPercent(Window{100_000_000, 40_000}, slo999); left != 60 {
		panic(fmt.Sprint(left))
	}
	fmt.Println("ok")
}
```

```java
record Window(long requests, long errors) {}

class Slo {
    /** Burn rate = errors × 10⁶ ÷ (requests × budgetPerMillion); true if it exceeds limitTenths ÷ 10. */
    static boolean burnAbove(Window w, long budgetPerMillion, long limitTenths) {
        return w.errors() * 1_000_000L * 10 > limitTenths * w.requests() * budgetPerMillion;
    }

    /** Both the 1-hour and 5-minute burn rates are above 14.4. */
    static boolean shouldPage(Window hour, Window fiveMin, long budgetPerMillion) {
        return burnAbove(hour, budgetPerMillion, 144) && burnAbove(fiveMin, budgetPerMillion, 144);
    }

    /** The share of the period's error budget not yet spent. */
    static long budgetLeftPercent(Window period, long budgetPerMillion) {
        long allowed = period.requests() * budgetPerMillion / 1_000_000;
        return 100 - period.errors() * 100 / allowed;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        long slo999 = 1_000; // 99.9%
        Window incident = new Window(1_000_000, 20_000);
        if (!Slo.shouldPage(incident, new Window(80_000, 1_500), slo999)) throw new RuntimeException("ongoing incident pages");
        if (Slo.shouldPage(incident, new Window(80_000, 50), slo999)) throw new RuntimeException("recovered: no page");
        if (Slo.shouldPage(new Window(1_000_000, 5_000), new Window(80_000, 400), slo999)) throw new RuntimeException("slow leak");
        if (Slo.budgetLeftPercent(new Window(100_000_000, 40_000), slo999) != 60) throw new RuntimeException("budget");
        System.out.println("ok");
    }
}
```

```python
from typing import NamedTuple


class Window(NamedTuple):
    requests: int
    errors: int


def burn_above(w, budget_per_million, limit_tenths):
    """Burn rate = errors × 10⁶ ÷ (requests × budget_per_million); true if it exceeds limit_tenths ÷ 10."""
    return w.errors * 1_000_000 * 10 > limit_tenths * w.requests * budget_per_million


def should_page(hour, five_min, budget_per_million):
    """Both the 1-hour and 5-minute burn rates are above 14.4."""
    return burn_above(hour, budget_per_million, 144) and burn_above(five_min, budget_per_million, 144)


def budget_left_percent(period, budget_per_million):
    allowed = period.requests * budget_per_million // 1_000_000
    return 100 - period.errors * 100 // allowed

# --- tests ---
SLO_999 = 1_000  # 99.9%
incident = Window(1_000_000, 20_000)  # 2% errors: burn rate 20
assert should_page(incident, Window(80_000, 1_500), SLO_999)
assert not should_page(incident, Window(80_000, 50), SLO_999), "recovered: no page"
assert not should_page(Window(1_000_000, 5_000), Window(80_000, 400), SLO_999), "a ticket, not a page"
assert budget_left_percent(Window(100_000_000, 40_000), SLO_999) == 60
print("ok")
```

```javascript
// Burn rate = errors × 10⁶ ÷ (requests × budgetPerMillion); true if it exceeds limitTenths ÷ 10.
const burnAbove = (w, budgetPerMillion, limitTenths) =>
  w.errors * 1_000_000 * 10 > limitTenths * w.requests * budgetPerMillion;

// Both the 1-hour and 5-minute burn rates are above 14.4.
const shouldPage = (hour, fiveMin, budgetPerMillion) =>
  burnAbove(hour, budgetPerMillion, 144) && burnAbove(fiveMin, budgetPerMillion, 144);

function budgetLeftPercent(period, budgetPerMillion) {
  const allowed = Math.floor((period.requests * budgetPerMillion) / 1_000_000);
  return 100 - Math.floor((period.errors * 100) / allowed);
}

// --- tests ---
const SLO_999 = 1_000; // 99.9%
const incident = { requests: 1_000_000, errors: 20_000 }; // 2% errors: burn rate 20
if (!shouldPage(incident, { requests: 80_000, errors: 1_500 }, SLO_999)) throw new Error('ongoing incident pages');
if (shouldPage(incident, { requests: 80_000, errors: 50 }, SLO_999)) throw new Error('recovered: no page');
if (shouldPage({ requests: 1_000_000, errors: 5_000 }, { requests: 80_000, errors: 400 }, SLO_999)) throw new Error('slow leak');
if (budgetLeftPercent({ requests: 100_000_000, errors: 40_000 }, SLO_999) !== 60) throw new Error('budget');
console.log('ok');
```

In Prometheus, the same rule is two `rate()` ratios over `[1h]` and `[5m]` compared with `14.4 * 0.001`; tools such as Sloth and Pyrra generate these rules from an SLO definition.

## What to alert on

- **Page** only for symptoms users feel, through SLO burn-rate alerts, and for a few sure-fire causes that will soon become symptoms (a certificate expiring in 3 days, a disk filling at a rate that fills it within hours).
- **Ticket** for slow budget burn and for things that need attention this week.
- **Dashboard** everything else: CPU, memory, per-dependency latency. They help diagnose, not detect.
- Every page should be actionable, link to a runbook and a dashboard, and be reviewed if it turned out to be noise. See [incident response](/learn/distributed-systems/incident-response).

## Key takeaways

- Measure latency, traffic, errors and saturation for every service.
- Use counters, gauges and histograms; keep label cardinality low.
- Use percentiles, never averages, and never average percentiles.
- Define SLIs and SLOs; the error budget decides between features and reliability.
- Page on multi-window burn rates; route everything else to tickets and dashboards.

## Questions interviewers ask

- **What are the four golden signals?** Latency, traffic, errors and saturation.
- **Why are averages misleading for latency?** A few very slow requests disappear into the mean; percentiles show what slow users get.
- **What's the difference between an SLI, an SLO and an SLA?** The SLI is the measurement, the SLO the internal target, the SLA a contract with penalties, set looser than the SLO.
- **What is an error budget?** The amount of failure the SLO allows, used to decide when to slow releases.
- **What is a burn rate?** How fast the error budget is being spent relative to an even spend over the SLO period.
- **Why use two windows in a burn-rate alert?** The long window shows it's significant, the short one shows it's still happening.
- **Why not put user IDs in metric labels?** Each label value creates a new time series; high cardinality overwhelms the metrics store.
