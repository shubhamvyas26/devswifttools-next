---
title: Scaling up and scaling out
summary: >-
  Vertical versus horizontal scaling, what has to change in an
  application before it can scale out, the usual order in which a growing
  system scales each tier, and autoscaling.
status: published
updated: '2026-12-07'
level: beginner
---
## The bigger box that ran out

A ticketing site handled growth by moving its single server to a bigger one, three times in two years. It worked: no code changes, no new moving parts. Then a concert went on sale, traffic hit ten times normal, and there was no bigger machine to buy in time. The site was down for the whole sale. Scaling out would have needed weeks of work they hadn't done: sessions lived in server memory and uploaded files on its local disk.

**Scalability** is how well a system keeps up as load grows, by adding resources rather than rewriting it.

## Two ways to add capacity

![Two diagrams: scaling up replaces a 4-core server with a 32-core server, still one machine; scaling out puts a load balancer in front of four identical 4-core servers, and more can be added](/diagrams/system-design/scale-up-out.svg)

| | Scale up (vertical) | Scale out (horizontal) |
|---|---|---|
| How | A bigger machine: more CPU, memory, faster disk | More machines sharing the work |
| Code changes | None | The app must be stateless, or state must be split |
| Ceiling | The biggest machine you can buy | Very high |
| Failure | One machine, one point of failure | Losing one machine loses a fraction of capacity |
| Upgrade | Usually a restart, so downtime | Rolling, one machine at a time |
| Cost curve | Big machines cost disproportionately more | Roughly linear |
| Consistency | Easy: one copy of the data | Harder: data spread over machines |

Scaling up is underrated. A single modern database server with 64 cores and 512 GB of memory handles more than most companies will ever need, and avoids a whole category of distributed-systems problems. Start there for the database. Scale the stateless tiers out from day one, because it's cheap and also gives you redundancy.

## Making an app tier scale out

A server can be cloned freely only if it keeps nothing that the next request needs:

- **Sessions** go to Redis or a signed cookie, not server memory.
- **Uploaded files** go to object storage, not local disk.
- **Scheduled jobs** run once across the fleet (a scheduler with a lock or a queue), not once per server.
- **Caches** in each server's memory are fine as long as they're only an optimisation, and everything is safe to compute twice.

Once that's true, a [load balancer](/learn/system-design/load-balancers) in front and an autoscaler behind is all it takes.

## The usual order

1. **One server** runs everything.
2. **Split the database** onto its own machine; scale it up.
3. **Scale the app tier out** behind a load balancer.
4. **Add caching** and a [CDN](/learn/system-design/cdn) to take reads off the database and the servers.
5. **Add read replicas** to the database for read-heavy traffic; see [database replication](/learn/system-design/database-replication).
6. **Move slow work to queues** so requests stay fast; see [async processing](/learn/system-design/async-processing).
7. **Shard the database** when writes or data size outgrow one primary; see [sharding](/learn/system-design/sharding).
8. **Split into services** when teams, not machines, are the bottleneck.

Each step adds moving parts. Take the next one when measurements say you need it, not before.

## Autoscaling

Autoscalers add and remove servers based on a metric: CPU, requests per server, or queue length.

- Scale on the metric closest to user pain. CPU works for compute-heavy services; queue depth works for workers.
- New servers take minutes to boot and warm up. Scale early (target 50 to 60% CPU, not 90%) and keep a minimum that survives losing a zone.
- Scale in slowly, so a brief dip doesn't remove servers you need a minute later.
- Downstream limits don't autoscale. Fifty new app servers each opening 20 database connections can exhaust the database. Use a connection pooler such as PgBouncer.

## Questions interviewers ask

1. **Vertical or horizontal scaling: which first?** Vertical for the database, because it's simple; horizontal for stateless app servers, because it's cheap and adds redundancy.
2. **What stops an app from scaling horizontally?** State on the server: in-memory sessions, local files, per-server scheduled jobs.
3. **Why not scale everything vertically?** There's a ceiling, costs rise steeply near it, and one machine is a single point of failure.
4. **What should an autoscaler watch?** The metric closest to user impact, such as request latency, requests per server or queue depth, with headroom for boot time.
5. **What breaks first when the app tier scales out?** Usually the database: connections, then read load, then write load.
