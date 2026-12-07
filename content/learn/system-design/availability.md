---
title: Availability
summary: >-
  What availability means and how it's measured in nines, how
  availability combines for components in sequence and in parallel, with
  a calculator, and how availability differs from reliability and fault
  tolerance.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## When one service took its neighbours down

On 28 February 2017, an engineer at AWS ran a command meant to remove a few servers from a part of Amazon S3. "Unfortunately, one of the inputs to the command was entered incorrectly and a larger set of servers was removed than intended." The removed servers supported two S3 subsystems, both had to be fully restarted, and while they were, S3 in the US-EAST-1 region couldn't serve requests. It didn't stop there: "Other AWS services in the US-EAST-1 Region that rely on S3 for storage, including the S3 console, Amazon Elastic Compute Cloud (EC2) new instance launches, Amazon Elastic Block Store (EBS) volumes (when data was needed from a S3 snapshot), and AWS Lambda were also impacted" ([AWS's summary](https://aws.amazon.com/message/41926/)).

Every one of those services could be highly available on its own. Each also needed S3 to be up. A system is only as available as the chain of things a request needs, and that chain is what this lesson is about.

## What availability is

Availability is the share of time a system is working and able to do its job, over a given period. It's usually given as a percentage of uptime:

```text
Availability = Uptime / (Uptime + Downtime)
```

## The nines of availability

Availability is usually quoted as a number of nines. 99% is "two nines", 99.9% is "three nines", and so on. Each extra nine cuts the allowed downtime by ten. The downtime below is simply (1 − availability) times the period, using a 365.25-day year, a 30-day month and a 7-day week:

| Availability | Downtime per year | Per month | Per week |
|---|---|---|---|
| 90% (one nine) | 36.53 days | 72 hours | 16.8 hours |
| 99% (two nines) | 3.65 days | 7.20 hours | 1.68 hours |
| 99.9% (three nines) | 8.77 hours | 43.2 minutes | 10.1 minutes |
| 99.99% (four nines) | 52.6 minutes | 4.32 minutes | 1.01 minutes |
| 99.999% (five nines) | 5.26 minutes | 25.9 seconds | 6.05 seconds |
| 99.9999% (six nines) | 31.6 seconds | 2.59 seconds | 0.605 seconds |
| 99.99999% (seven nines) | 3.16 seconds | 0.259 seconds | 0.0605 seconds |

Past five nines, the numbers mostly describe what a single component promises, not what a whole service achieves: a single deploy or network blip uses up a year's budget. The targets companies actually commit to, and how they're measured, are covered in [SLA, SLO and SLI](/learn/system-design/sla-slo-sli).

## Availability in sequence vs parallel

If a service is built from several parts that can each fail, its overall availability depends on how the parts are arranged.

![Diagram: a request passes through a load balancer pair, an app server pair and a single database in a chain; each pair is in parallel, which raises its availability above either member's, while the chain of three stages is in series, which multiplies the availabilities and lowers the total](/diagrams/prep/availability/chain.svg)

### Sequence

When a request needs two components, one after the other, both must be up, so their availabilities multiply and the total goes down:

```text
Availability (total) = Availability (Foo) × Availability (Bar)
```

If `Foo` and `Bar` are each 99.9% available, the pair is 99.9% × 99.9% = 99.8%. Add more components in a chain and the total keeps falling: six components at 99.9% each give about 99.4%, roughly 53 hours of downtime a year instead of 8.8. That's the S3 story above: every service that needed S3 inherited its outage.

### Parallel

When either of two components can do the job, the system is only down when both are down at once, so the total goes up:

```text
Availability (total) = 1 − (1 − Availability (Foo)) × (1 − Availability (Bar))
```

If `Foo` and `Bar` are each 99.9% available, the pair in parallel is 1 − 0.001 × 0.001 = 99.9999%. That figure assumes the two fail independently. Two servers on the same power supply, running the same buggy release or depending on the same database don't, and their real combined availability is much closer to that of one.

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

## Availability vs reliability

The two are related but not the same. Reliability is how long a system runs without failing; availability is how much of the time it's working. A reliable system is available, but an available system isn't necessarily reliable: a system that fails often but recovers in seconds can have high availability while being unreliable. High reliability contributes to high availability, but you can also get high availability by recovering fast.

## High availability vs fault tolerance

Both aim at high uptime, but they get there differently.

- A **highly available** system keeps interruptions short. When a component fails, something takes over quickly, with a brief interruption: a failover that takes seconds, a few failed requests. The [clustering lesson](/learn/system-design/clustering) measures one: a Redis failover took about three seconds.
- A **fault-tolerant** system has no interruption at all. Every component has a full, running duplicate that takes over without a gap. That costs much more, because you're paying for complete redundancy.

Most web systems aim for high availability; fault tolerance is for systems where even a short interruption is unacceptable.

## Questions interviewers ask

1. **What does 99.99% availability allow?** About 52.6 minutes of downtime a year, or 4.3 minutes a month.
2. **Your request passes through five services at 99.9% each. What's the best you can promise?** About 99.5%, because availabilities in sequence multiply.
3. **How do you raise availability?** Add redundancy in parallel for each component, remove components from the request path, and make failover fast.
4. **Why doesn't two servers at 99.9% always give 99.9999%?** The formula assumes independent failures; shared dependencies, bad deploys and correlated faults take both down together.
5. **High availability or fault tolerance?** High availability accepts a brief interruption during failover; fault tolerance has none and costs much more.

## Sources

- AWS, [Summary of the Amazon S3 Service Disruption in the Northern Virginia (US-EAST-1) Region](https://aws.amazon.com/message/41926/)
