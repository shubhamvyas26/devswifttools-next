---
title: "Multi-Region Architecture in Distributed Systems"
description: "Running a system in more than one region: recovery targets, backup through active-active, where writes go, replication lag and read-your-writes across regions, failover and fencing, data residency, and testing it all."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["multi-region", "geo-replication", "global-systems", "failover", "high-availability", "disaster-recovery"]
date: "2024-02-17"
author: "DevSwiftTools"
readtime: "20 min"
---

# Multi-Region Architecture in Distributed Systems

## One region is one failure domain

Availability zones protect you from a failed building. They don't protect you from a failed region: a bad configuration push to a regional control plane, a regional network event, or a dependency every zone shares. Cloud providers have all had region-wide incidents, and when one happens, everything in that region (spread across zones or not) waits it out together.

Distance matters too. Users in Sydney reaching servers in Virginia add around 200 ms to every round trip, on every request.

Running in several regions addresses both. It's also among the most expensive and complex things you can do to a system, so start from what you actually need.

## Start with two numbers

- **RTO (recovery time objective)**: how long you may be down after a region fails.
- **RPO (recovery point objective)**: how much recent data you may lose.

They decide the pattern:

![Flowchart: if only data must survive and hours of downtime are acceptable, use backup and restore; for recovery in tens of minutes use a pilot light; for minutes use a warm standby; for no visible outage and low latency everywhere use active-active, routing writes to each record's home region where possible, and otherwise using a consensus database or conflict merging](/diagrams/multi-region/patterns.svg)

| Pattern | Typical RTO | Typical RPO | Cost | Complexity |
|---|---|---|---|---|
| Backup and restore | Hours | Hours (since last backup) | Low | Low |
| Pilot light: data replicated, compute off | Tens of minutes | Seconds to minutes | Low to medium | Medium |
| Warm standby: scaled-down copy running | Minutes | Seconds | Medium | Medium |
| Active-active: all regions serve | Near zero for routing | Zero to seconds, depending on data design | High | High |

Many products need only backup and restore, or a warm standby. Active-active is justified by global latency requirements or very strict availability targets, not by the word "global" in a roadmap.

## Where do writes go?

Stateless services are easy to run everywhere. Data is the hard part, and the key question is where writes are accepted.

1. **One primary region.** All writes go to one region and replicate asynchronously to the others, which serve reads. Simple and conflict-free, but distant users pay latency on writes, and failover loses whatever hadn't replicated.
2. **A home region per record.** Each user, tenant or account lives in one region that takes its writes. Other regions serve reads or forward writes. Most traffic is local, there are no conflicts, and it fits data-residency rules. This is the most practical active-active design.
3. **Writes anywhere, with consensus.** A database like Spanner, CockroachDB or YugabyteDB uses majority replication across regions. It's consistent and survives a region loss with no data loss, but every write waits for a cross-region majority (tens of milliseconds or more).
4. **Writes anywhere, with merging.** DynamoDB global tables, Cassandra, or a multi-leader setup: local writes everywhere, with conflicts resolved by last-write-wins or custom merges. It's fast and always available, and correct only for data where merging is acceptable.

See [replication](/blogs/distributed-systems/data/07-replication-strategies) and [CAP and PACELC](/blogs/distributed-systems/data/06-cap-theorem) for the trade-offs underneath.

## Replication lag across regions

Cross-region asynchronous replication is usually under a second behind, and sometimes minutes behind during surges or network trouble. Design for it:

- **Read your own writes.** After a user writes, read their data from the region that took the write (or wait until the local replica has caught up to that write's position) for a short while. A user who updates their address in Mumbai and is then routed to Singapore shouldn't see the old address.
- **Sticky routing.** Keep a user on one region during a session, and only move them on failover.
- **Alert on lag**, and include it in the failover decision. Promoting a replica that's five minutes behind loses five minutes of orders.
- **Make business-critical invariants local.** Stock for a warehouse, or the balance of an account, should be owned by one region, not replicated as writable everywhere.

## Failover

![Sequence diagram: global routing sees Mumbai fail health checks from several vantage points and pages on-call, who fence Mumbai so it stops writing, promote the Singapore replica which was two seconds behind, and route all traffic to Singapore; the missing writes are reconciled when Mumbai returns, and failing back waits for a quiet day](/diagrams/multi-region/failover.svg)

- **Detect from outside.** Use health checks from several locations, so one probe's network problem doesn't trigger a failover.
- **Fence before promoting.** The old primary must stop accepting writes (revoke its lease, block its database endpoint) before the new one starts, or you have two primaries and diverging data. A region that's unreachable from outside may still be serving its local users.
- **Automate the steps, decide deliberately.** Many teams automate everything except the final "go", because a false failover with data loss can be worse than ten minutes of downtime. Systems with consensus databases can fail over automatically and safely.
- **Shift traffic** with a global load balancer or anycast for speed. DNS failover is slower, because of cached answers.
- **Reconcile and fail back** later, after recovering any writes stranded in the failed region. Failing back is a second risky change. Do it at a quiet time.

## Data residency

Laws such as GDPR, India's DPDP Act and sector rules can require that some data stays in a country or region. Residency fits naturally with home regions:

- store personal data only in the user's home region;
- replicate only non-personal or anonymised data globally (catalogues, aggregates);
- route requests to the home region at the edge, by user or tenant;
- keep backups and logs in-region too, because these are commonly missed.

## Costs people forget

- **Cross-region data transfer** is billed per gigabyte, and replication traffic adds up.
- **Duplicate capacity**: a standby that can take full load costs nearly as much as the primary.
- **Every dependency must be multi-region too**: identity provider, secrets, queues, caches, CI/CD, monitoring. One region-bound dependency defeats the whole design.
- **Operations**: deployments to every region, configuration drift between them, and on-call engineers who understand failover.

## Testing it

An untested failover is a hope, not a plan.

- Run regular **game days**: fail a region in staging, then in production with real traffic during business hours, with the team watching.
- **Shift a small slice of production traffic** to the standby region continuously, so it's always exercised.
- **Restore backups** in another region on a schedule, and time it against your RTO.
- After each test, fix what broke: missing secrets, hard-coded endpoints, quotas that were never raised, runbooks that were out of date.

## Key takeaways

- Choose a multi-region pattern from RTO and RPO, not ambition. Backup and restore or a warm standby is often enough.
- Data decides the design. Prefer a home region per record. Use consensus databases for global consistency, and merging only for mergeable data.
- Plan for replication lag: read your own writes, sticky routing, lag-aware failover.
- Fence the old primary before promoting a new one.
- Every dependency must survive the region loss too.
- Test failover regularly, in production.

## Questions to think about

1. **The primary region is unreachable from your global load balancer but still serving local users. What's the risk?** Split brain: both regions take writes. Fence the old primary before promoting.
2. **A user adds items to a cart in New York, flies to London and checks out. How do they see the cart?** The cart lives in the user's home region and London reads or forwards to it, or the cart uses a mergeable data type replicated globally.
3. **Replication lag jumps from 100 ms to 5 minutes. What changes?** Failover would lose more, and cross-region reads go stale. Hold off non-urgent failovers, route reads that need fresh data to the primary, and find the cause.
4. **EU personal data must stay in the EU, but you run active-active with the US. How?** Give EU users an EU home region, replicate only non-personal data across, and keep backups and logs in-region.
5. **How do you add a new region safely?** Build it as a read-only follower, shadow traffic to it, move a small share of users, then raise the share gradually.
