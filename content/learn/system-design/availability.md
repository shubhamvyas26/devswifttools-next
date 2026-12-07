---
title: Availability and the nines
summary: >-
  What 99.9% actually allows, how availability combines for components in
  series and in parallel, a small calculator in four languages, and the
  difference between availability, reliability and fault tolerance.
status: published
updated: '2026-12-07'
level: beginner
---
## Five dependencies at 99.9%

A team promised customers 99.9% availability. Their checkout called five internal services, each with its own 99.9% target, plus a database. Every dependency met its target. Checkout still missed its own: over the quarter it was down for more than six hours, not the 2.2 hours that 99.9% allows. Nobody had done the arithmetic. When one request needs six things to work, their downtime adds up.

## What the nines mean

Availability is the share of time a service does its job:

```text
availability = uptime / (uptime + downtime)
```

"Three nines" is 99.9%. Each extra nine cuts allowed downtime by ten.

| Availability | Down per year | Down per month (30 days) | Down per week |
|---|---|---|---|
| 99% | 3.65 days | 7.2 hours | 1.7 hours |
| 99.9% | 8.76 hours | 43.2 minutes | 10.1 minutes |
| 99.95% | 4.38 hours | 21.6 minutes | 5 minutes |
| 99.99% | 52.6 minutes | 4.3 minutes | 1 minute |
| 99.999% | 5.3 minutes | 26 seconds | 6 seconds |

Four nines leaves no time for a human to wake up and fix anything. At that level, recovery has to be automatic: health checks, failover, rollbacks.

## Series and parallel

![Diagram: a request passes through a load balancer pair, an app server pair and a single database in a chain; each pair is in parallel, which raises its availability above either member's, while the chain of three stages is in series, which multiplies the availabilities and lowers the total](/diagrams/system-design/availability-chain.svg)

**In series**, a request needs every component, so the availabilities multiply and the result is lower than any single one:

```text
A(total) = A1 × A2 × … × An
99.9% × 99.9% = 99.8%
```

**In parallel**, the request needs any one of them, so you multiply the chances that each is down:

```text
A(total) = 1 − (1 − A1) × (1 − A2)
two at 99.9% → 1 − 0.001 × 0.001 = 99.9999%
```

That's why the answer to "how do we get more nines?" is almost always **redundancy for every component in the request path**, and fewer components in that path. The parallel formula assumes failures are independent. Two servers in the same rack, on the same deploy, sharing the same database, are not independent. Spread copies across zones and stagger deploys.

## A calculator

Each version keeps availability in parts per million as an integer (99.9% is `999000`), so results are exact and identical in every language. Series results round down and parallel results round up the downtime, so the answer is never more optimistic than reality.

```go
package main

import "fmt"

const million = 1_000_000

// Series: every component must be up.
func Series(ppm ...int64) int64 {
	total := int64(million)
	for _, a := range ppm {
		total = total * a / million
	}
	return total
}

// Parallel: at least one component must be up.
func Parallel(ppm ...int64) int64 {
	down := int64(million)
	for _, a := range ppm {
		down = (down*(million-a) + million - 1) / million // round downtime up
	}
	return million - down
}

func DowntimeSecondsPerYear(ppm int64) int64 {
	return (million - ppm) * 31_536_000 / million
}

func main() {
	if Series(999000, 999000) != 998001 {
		panic("series")
	}
	if Parallel(999000, 999000) != 999999 {
		panic("parallel")
	}
	lbs := Parallel(999900, 999900)
	apps := Parallel(999000, 999000)
	system := Series(lbs, apps, 999500) // one database at 99.95%
	if system != 999498 {
		panic(fmt.Sprint("system ", system))
	}
	if DowntimeSecondsPerYear(system) != 15831 { // about 4.4 hours
		panic("downtime")
	}
	if DowntimeSecondsPerYear(999000) != 31536 { // 8.76 hours
		panic("three nines")
	}
	fmt.Println("ok")
}
```

```java
public class Main {
    static final long MILLION = 1_000_000L;

    static long series(long... ppm) {
        long total = MILLION;
        for (long a : ppm) total = total * a / MILLION;
        return total;
    }

    static long parallel(long... ppm) {
        long down = MILLION;
        for (long a : ppm) down = (down * (MILLION - a) + MILLION - 1) / MILLION;
        return MILLION - down;
    }

    static long downtimeSecondsPerYear(long ppm) {
        return (MILLION - ppm) * 31_536_000L / MILLION;
    }

    static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError(what);
    }

    public static void main(String[] args) {
        check(series(999000, 999000) == 998001, "series");
        check(parallel(999000, 999000) == 999999, "parallel");
        long system = series(parallel(999900, 999900), parallel(999000, 999000), 999500);
        check(system == 999498, "system " + system);
        check(downtimeSecondsPerYear(system) == 15831, "downtime");
        check(downtimeSecondsPerYear(999000) == 31536, "three nines");
        System.out.println("ok");
    }
}
```

```python
MILLION = 1_000_000


def series(*ppm: int) -> int:
    total = MILLION
    for a in ppm:
        total = total * a // MILLION
    return total


def parallel(*ppm: int) -> int:
    down = MILLION
    for a in ppm:
        down = -(-down * (MILLION - a) // MILLION)  # round downtime up
    return MILLION - down


def downtime_seconds_per_year(ppm: int) -> int:
    return (MILLION - ppm) * 31_536_000 // MILLION


assert series(999000, 999000) == 998001
assert parallel(999000, 999000) == 999999
system = series(parallel(999900, 999900), parallel(999000, 999000), 999500)
assert system == 999498, system
assert downtime_seconds_per_year(system) == 15831
assert downtime_seconds_per_year(999000) == 31536
print("ok")
```

```javascript
const MILLION = 1_000_000;

const series = (...ppm) => ppm.reduce((t, a) => Math.floor((t * a) / MILLION), MILLION);

function parallel(...ppm) {
  let down = MILLION;
  for (const a of ppm) down = Math.ceil((down * (MILLION - a)) / MILLION); // round downtime up
  return MILLION - down;
}

const downtimeSecondsPerYear = (ppm) => Math.floor(((MILLION - ppm) * 31_536_000) / MILLION);

const check = (ok, what) => { if (!ok) throw new Error(what); };
check(series(999000, 999000) === 998001, 'series');
check(parallel(999000, 999000) === 999999, 'parallel');
const system = series(parallel(999900, 999900), parallel(999000, 999000), 999500);
check(system === 999498, `system ${system}`);
check(downtimeSecondsPerYear(system) === 15831, 'downtime');
check(downtimeSecondsPerYear(999000) === 31536, 'three nines');
console.log('ok');
```

The example system has redundant load balancers and app servers but one database at 99.95%, and the total, about 99.95%, is limited by that one database. The single non-redundant component sets the ceiling.

## Availability, reliability, fault tolerance

- **Availability** asks: is it up right now? Measured as a percentage of time or of successful requests.
- **Reliability** asks: does it do the right thing over time? A system that's always up but sometimes loses orders is available and unreliable.
- **High availability** means failures cause brief interruptions: a failover takes 30 seconds.
- **Fault tolerance** means failures cause no interruption at all: every component has a live twin doing the same work. It costs much more, and is reserved for things like flight control and payment switches.

Measure availability the way users feel it: the share of requests that succeeded, not whether the server answered ping. Targets for this are called SLOs; see [SLA, SLO and SLI](/learn/system-design/sla-slo-sli).

## Questions interviewers ask

1. **How much downtime does 99.9% allow per month?** About 43 minutes.
2. **Two services at 99.9% in series: total?** About 99.8%, because the availabilities multiply.
3. **Two redundant servers at 99% each: total?** 99.99%, if their failures are independent.
4. **How do you raise availability?** Remove single points of failure with redundancy across zones, automate failover, and cut the number of components in the request path.
5. **Availability versus reliability?** Availability is being up; reliability is doing the right thing correctly over time.
