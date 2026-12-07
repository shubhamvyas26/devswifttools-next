---
title: Deployment strategies
summary: >-
  Ship changes without outages: rolling, blue-green and canary
  deployments, automated canary analysis, feature flags, database changes
  that survive two versions running at once, and fast rollback, with a
  runnable canary judge in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## Friday's release

A team deployed a new version of their order service to all 40 instances at once. The new version had a bug that only showed up with a particular payment method used by about 3% of customers. Every one of those customers failed to check out until someone noticed the support tickets, two hours later, and redeployed the old version, which took another 20 minutes.

A deployment strategy decides **how a new version reaches traffic**: all at once, gradually, or alongside the old one. A good one limits how many users a bad release can hurt, detects the problem quickly, and makes going back fast.

## The strategies

| Strategy | How it works | Rollback | Cost |
|---|---|---|---|
| Recreate | stop all old instances, start new ones | redeploy old version | downtime; fine only for batch or dev |
| Rolling | replace instances a few at a time | roll forward or back gradually | no extra capacity; both versions serve during the rollout |
| Blue-green | run a full new environment (green) next to the old (blue), switch traffic at once | switch back, in seconds | double capacity during the switch |
| Canary | send a small share of traffic to the new version, compare, then widen | route the share back | needs good metrics and routing by percentage |
| Shadow | copy live traffic to the new version, discard its responses | nothing to roll back | double load on dependencies; writes must be suppressed |

**Rolling** is the Kubernetes Deployment default: `maxSurge` and `maxUnavailable` control how many pods change at once, and readiness probes stop traffic reaching new pods before they're ready. **Blue-green** gives the fastest rollback and a clean cut-over, at the cost of double capacity. **Canary** limits the blast radius best: if 1% of traffic goes to the new version, a bug reaches 1% of users, and only for as long as it takes to detect.

## Canary analysis

A canary is only as good as the decision to promote or roll back. Doing it by eye is slow and inconsistent, so tools automate it (Argo Rollouts, Flagger, Spinnaker's Kayenta): compare the canary's metrics with a **baseline** running the old version and receiving the same share of traffic, at the same time.

Rules of thumb:

- Compare against a baseline started at the same time, not against the whole fleet, so that time-of-day and cold caches affect both equally.
- Wait for **enough requests** before judging; 3 errors in 200 requests is noise.
- Judge error rate and latency, and a business metric where you can (orders per minute).
- Step up gradually: 1%, 5%, 25%, 50%, 100%, with an automated check at each step.

![Flowchart: a router sends 1 percent of traffic to the canary running the new version, 1 percent to a baseline on the old version started at the same time, and the rest to the fleet; a judge compares canary and baseline on errors, latency and orders per minute, then either steps up to 5, 25, 50 and 100 percent, checking at each step, or routes the share back](/diagrams/deployment/canary.svg)

## A canary judge

The judge below decides **wait**, **promote** or **rollback** at one step. It waits until the canary has served at least 1,000 requests. It rolls back if the canary's error rate is above both twice the baseline's and the baseline plus 0.5 percentage points (the second condition stops a tiny baseline rate, like 0.01%, from making any noise look like a doubling), or if the canary's p99 latency is more than 20% above the baseline's. Rates are compared by cross-multiplying, so no division or rounding is involved.


```go
package main

import "fmt"

type Stats struct {
	Requests, Errors int64
	P99Ms            int64
}

// Judge decides one canary step: "wait", "promote" or "rollback".
func Judge(base, canary Stats) string {
	if canary.Requests < 1_000 {
		return "wait" // too few requests to tell signal from noise
	}
	// canary rate > 2 × base rate, and canary rate > base rate + 0.5%
	double := canary.Errors*base.Requests > 2*base.Errors*canary.Requests
	plusHalf := 200*canary.Errors*base.Requests > 200*base.Errors*canary.Requests+base.Requests*canary.Requests
	slower := canary.P99Ms*10 > base.P99Ms*12
	if (double && plusHalf) || slower {
		return "rollback"
	}
	return "promote"
}

// --- tests ---
func main() {
	base := Stats{Requests: 100_000, Errors: 100, P99Ms: 300} // 0.1% errors
	cases := []struct {
		canary Stats
		want   string
	}{
		{Stats{400, 0, 290}, "wait"},
		{Stats{5_000, 6, 310}, "promote"},   // 0.12%: within noise
		{Stats{5_000, 25, 310}, "promote"},  // 0.5%: over double, but under base + 0.5
		{Stats{5_000, 60, 310}, "rollback"}, // 1.2%: over both
		{Stats{5_000, 5, 400}, "rollback"},  // p99 33% slower
	}
	for _, c := range cases {
		if got := Judge(base, c.canary); got != c.want {
			panic(fmt.Sprint(c.canary, got))
		}
	}
	fmt.Println("ok")
}
```

```java
record Stats(long requests, long errors, long p99Ms) {}

class Canary {
    /** Decides one canary step: "wait", "promote" or "rollback". */
    static String judge(Stats base, Stats canary) {
        if (canary.requests() < 1_000) return "wait"; // too few requests to tell signal from noise
        // canary rate > 2 × base rate, and canary rate > base rate + 0.5%
        boolean doubled = canary.errors() * base.requests() > 2 * base.errors() * canary.requests();
        boolean plusHalf = 200 * canary.errors() * base.requests()
            > 200 * base.errors() * canary.requests() + base.requests() * canary.requests();
        boolean slower = canary.p99Ms() * 10 > base.p99Ms() * 12;
        return (doubled && plusHalf) || slower ? "rollback" : "promote";
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Stats base = new Stats(100_000, 100, 300); // 0.1% errors
        Object[][] cases = {
            {new Stats(400, 0, 290), "wait"},
            {new Stats(5_000, 6, 310), "promote"},
            {new Stats(5_000, 25, 310), "promote"},
            {new Stats(5_000, 60, 310), "rollback"},
            {new Stats(5_000, 5, 400), "rollback"},
        };
        for (Object[] c : cases) {
            String got = Canary.judge(base, (Stats) c[0]);
            if (!got.equals(c[1])) throw new RuntimeException(c[0] + " " + got);
        }
        System.out.println("ok");
    }
}
```

```python
from typing import NamedTuple


class Stats(NamedTuple):
    requests: int
    errors: int
    p99_ms: int


def judge(base, canary):
    """Decides one canary step: "wait", "promote" or "rollback"."""
    if canary.requests < 1_000:
        return "wait"  # too few requests to tell signal from noise
    # canary rate > 2 × base rate, and canary rate > base rate + 0.5%
    doubled = canary.errors * base.requests > 2 * base.errors * canary.requests
    plus_half = 200 * canary.errors * base.requests > 200 * base.errors * canary.requests + base.requests * canary.requests
    slower = canary.p99_ms * 10 > base.p99_ms * 12
    return "rollback" if (doubled and plus_half) or slower else "promote"

# --- tests ---
base = Stats(100_000, 100, 300)  # 0.1% errors
assert judge(base, Stats(400, 0, 290)) == "wait"
assert judge(base, Stats(5_000, 6, 310)) == "promote"    # 0.12%: within noise
assert judge(base, Stats(5_000, 25, 310)) == "promote"   # 0.5%: over double, under base + 0.5
assert judge(base, Stats(5_000, 60, 310)) == "rollback"  # 1.2%: over both
assert judge(base, Stats(5_000, 5, 400)) == "rollback"   # p99 33% slower
print("ok")
```

```javascript
// Decides one canary step: "wait", "promote" or "rollback".
function judge(base, canary) {
  if (canary.requests < 1_000) return 'wait'; // too few requests to tell signal from noise
  // canary rate > 2 × base rate, and canary rate > base rate + 0.5%
  const doubled = canary.errors * base.requests > 2 * base.errors * canary.requests;
  const plusHalf =
    200 * canary.errors * base.requests > 200 * base.errors * canary.requests + base.requests * canary.requests;
  const slower = canary.p99Ms * 10 > base.p99Ms * 12;
  return (doubled && plusHalf) || slower ? 'rollback' : 'promote';
}

// --- tests ---
const base = { requests: 100_000, errors: 100, p99Ms: 300 }; // 0.1% errors
const cases = [
  [{ requests: 400, errors: 0, p99Ms: 290 }, 'wait'],
  [{ requests: 5_000, errors: 6, p99Ms: 310 }, 'promote'],
  [{ requests: 5_000, errors: 25, p99Ms: 310 }, 'promote'],
  [{ requests: 5_000, errors: 60, p99Ms: 310 }, 'rollback'],
  [{ requests: 5_000, errors: 5, p99Ms: 400 }, 'rollback'],
];
for (const [canary, want] of cases) {
  if (judge(base, canary) !== want) throw new Error(JSON.stringify(canary));
}
console.log('ok');
```

Production judges use statistical tests (Kayenta uses the Mann-Whitney U test) across many metrics, but they follow the same shape: enough data, a baseline from the same moment, thresholds that ignore noise, and an automatic decision.

## Two versions at once

During any rolling, canary or blue-green deploy, **old and new versions run at the same time**, and both talk to the same database and the same queues. Changes must be backward and forward compatible:

- **Database schema: expand, then contract.** To rename a column: (1) add the new column; (2) deploy code that writes both and reads the new one, falling back to the old; (3) backfill; (4) deploy code that uses only the new column; (5) drop the old column. Each step works with the version before it.
- **APIs and messages**: add optional fields only; never remove or repurpose a field the old version still reads. See [serialization](/learn/distributed-systems/serialization-data-exchange).
- **Feature flags**: deploy new code switched off, then turn it on separately, so a release becomes a flag change you can undo in seconds; see [configuration and feature flags](/learn/distributed-systems/configuration-management).

## Rolling back

- Make rollback a single, practised action. Keep the previous version's artifact and config ready.
- **Roll back first, debug later.** When a release correlates with a problem, revert, then investigate.
- Schema changes are the usual blocker: an expand-contract migration means the old code still works after the new code is reverted.
- Deploy small changes often. A release with one change is easy to judge and to undo; a release with fifty is neither.

## Key takeaways

- Rolling is the default; blue-green gives instant rollback; canary limits the blast radius most.
- Automate canary analysis against a simultaneous baseline, with minimum sample sizes and noise-tolerant thresholds.
- Old and new versions overlap, so schemas, APIs and messages must work with both.
- Separate deploy from release with feature flags, and make rollback one practised step.

## Questions interviewers ask

- **Blue-green or canary?** Blue-green for instant, all-or-nothing switches; canary to limit how many users a bad release reaches.
- **How do you decide whether a canary is healthy?** Compare its error rate, latency and business metrics with a baseline at the same time, after enough requests.
- **Why not compare the canary with the whole fleet?** The fleet has warmed caches and different instance ages; a simultaneous baseline isolates the change.
- **How do you rename a database column with zero downtime?** Expand and contract: add the new column, dual-write, backfill, switch reads, then drop the old.
- **What makes rollback hard?** Changes that aren't backward compatible, usually schema migrations or message formats.
