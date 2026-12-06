---
title: "Scaling: Horizontal vs Vertical Scaling"
description: "Scaling up versus scaling out: what each costs, why stateless servers matter, why the database is the hard part, how autoscaling works and fails, and a sensible order for adding capacity."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate"
tags: ["scaling", "horizontal-scaling", "vertical-scaling", "architecture"]
date: "2024-02-13"
author: "DevSwiftTools"
readtime: "15 min"
---

# Scaling: Horizontal vs Vertical Scaling

## Bigger server or more servers?

Last month 1,000 concurrent users were fine. This month 5,000 users get 3-second page loads, the database sits at 95% CPU and the API servers run out of memory. You need more capacity, and there are two ways to get it:

- **Vertical scaling (scale up)**: a bigger machine, from 8 cores to 32, more RAM, faster disks.
- **Horizontal scaling (scale out)**: more machines, four instances instead of one, behind a load balancer.

Both solve today's problem. They lead to different architectures, costs and failure modes, and most systems end up using both for different parts.

## Vertical scaling

| Gains | Limits |
|---|---|
| No code changes; often a reboot or a few minutes of downtime | A hard ceiling: the largest instance you can buy |
| No distributed-systems problems: one process, one memory, one disk | One machine is still one point of failure |
| Great for databases, which are hard to split | Price per unit of capacity rises at the top end |
| Fewer, larger machines are simpler to operate | Each upgrade is a step, not a smooth curve |

The ceiling is higher than many people think. Cloud providers sell machines with hundreds of cores and several terabytes of memory. A well-tuned PostgreSQL on one large instance handles a very large business. Scaling up first is often the right call, especially for the database.

## Horizontal scaling

| Gains | Costs |
|---|---|
| Near-linear capacity: double the instances, roughly double the throughput | Servers must be stateless, or state must be partitioned |
| Losing one of 16 instances loses about 6% of capacity, not everything | A load balancer, service discovery and deployments across many hosts |
| Autoscaling: pay for what traffic needs | Shared resources (database, cache) become the bottleneck instead |
| Deploy gradually: canaries, rolling updates | Debugging spans many machines |

Prices are often close. On AWS at the time of writing, one `m6i.16xlarge` (64 vCPUs) costs about the same per hour as sixteen `m6i.xlarge` (4 vCPUs each). The horizontal fleet adds fault tolerance and the ability to shrink at night. The single box saves operational effort.

## Make app servers stateless first

Horizontal scaling only works if any request can go to any instance. Anything an instance keeps locally breaks that:

- sessions in process memory (users get logged out when the balancer picks another instance);
- uploaded files on local disk;
- in-memory rate-limit counters, locks or caches that must be consistent;
- scheduled jobs that run on every instance instead of once.

Move that state to shared services:

![Flowchart: a load balancer sends users to any of three app instances, all of which keep sessions, rate limits and locks in Redis, uploads in object storage, and data in the database](/diagrams/scaling/stateless.svg)

Then instances become interchangeable. You can add, remove or replace them at any time, which is also what makes rolling deploys and autoscaling safe.

## The database is the hard part

Stateless app servers scale out easily. The database usually doesn't, and it's where scaling efforts actually end up. Work through it in order:

![Flowchart: when the database is the bottleneck, first fix slow queries and indexes; if the load is mostly reads, add caching and read replicas; otherwise scale the primary up if a bigger instance covers two or more years of growth, and only then split tables into separate databases and shard by key; separately, use a connection pooler if there are too many connections](/diagrams/scaling/database-ladder.svg)

1. **Fix queries and indexes.** One missing index can cost more than any hardware.
2. **Cache and add read replicas** for read-heavy load. Route reads that must be fresh to the primary (see [consistency models](/blogs/distributed-systems/data/05-consistency-models)).
3. **Scale the primary up.** For writes, a bigger machine is the cheapest next step.
4. **Split by function**: move independent areas (search, analytics, sessions) to their own databases.
5. **Shard** by a key such as customer or tenant when one primary can't take the writes. See [partitioning and sharding](/blogs/distributed-systems/data/08-partitioning-sharding).

Watch connections too. Scaling app instances from 10 to 100, each with a pool of 20, means 2,000 database connections, beyond what PostgreSQL handles well. Put a pooler such as PgBouncer or RDS Proxy in between, and size pools for the largest instance count you'll reach.

## Autoscaling

Autoscaling adds and removes instances based on a metric:

![Flowchart: metrics such as CPU, requests per instance or queue age are compared with a target; above it for three minutes adds instances, at most doubling at once; below it for fifteen minutes removes a few after draining; new instances need one to three minutes to warm up before taking full load](/diagrams/scaling/autoscale.svg)

A Kubernetes example targeting 60% CPU:

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: orders-api
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: orders-api }
  minReplicas: 4
  maxReplicas: 40
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }
  behavior:
    scaleUp:   { stabilizationWindowSeconds: 60 }
    scaleDown: { stabilizationWindowSeconds: 600 }
```

What tends to go wrong:

- **Scaling on the wrong metric.** CPU is a poor signal for I/O-bound services. Requests per instance, latency, or the age of the oldest queued message often track real load better.
- **Too slow for spikes.** New instances take minutes to start and warm up. For known peaks (a sale, a match, the 9 a.m. rush), scale ahead of time on a schedule.
- **Flapping.** Scaling down too eagerly removes capacity that's needed again a minute later. Scale up fast and down slowly.
- **Overwhelming dependencies.** A hundred new instances can open thousands of database connections or exceed a partner's rate limit. Set `maxReplicas` from what downstream can handle, not from your budget.
- **Floors that are too low.** Keep enough minimum capacity to survive losing a zone while new instances start.

## A sensible order

1. Measure. Find the actual bottleneck with profiling and metrics.
2. Fix the obvious: queries, indexes, N+1 calls, missing caches.
3. Make app servers stateless and run at least two of them, behind a load balancer, across zones.
4. Scale app servers out (and autoscale them). Scale the database up.
5. Add read replicas and caching for read load.
6. Split and shard the database only when writes demand it.

## Key takeaways

- Vertical scaling is simple and surprisingly far-reaching, especially for databases, but it has a ceiling and a single point of failure.
- Horizontal scaling gives fault tolerance and elastic capacity, but requires stateless servers.
- Move sessions, files, counters and locks out of app instances before scaling out.
- The database is usually the real limit. Tune it, cache, replicate, scale up, and shard last.
- Autoscale on a metric that reflects load, scale ahead of known peaks, and cap scaling at what dependencies can take.

## Questions to think about

1. **Users are randomly logged out after you add a second app server. Why?** Sessions are held in each server's memory. Move them to Redis or signed tokens.
2. **You scaled from 10 to 100 instances and the database fell over. What happened?** Connection exhaustion, or load that simply moved to the database. Add a pooler, and cap instances by what the database can serve.
3. **When is one bigger database better than sharding?** Whenever a bigger instance covers the next couple of years of writes. Sharding costs far more in complexity.
4. **CPU-based autoscaling doesn't react while latency climbs. Why?** The service waits on I/O. Scale on request rate, concurrency or latency instead.
5. **A flash sale starts at noon, and autoscaling takes 5 minutes to add capacity. What do you do?** Scale up on a schedule beforehand, and keep a higher minimum during the event.
