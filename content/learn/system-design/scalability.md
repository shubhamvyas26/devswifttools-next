---
title: Scalability
summary: >-
  What scalability means, scaling up versus scaling out with the
  advantages and costs of each, what an app tier needs before it can
  scale out, the usual order of scaling steps, and autoscaling.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## Fifty times the plan

When Pokémon GO launched in July 2016, its teams had planned for a certain amount of player traffic, with a worst case of about five times that. Google Cloud, which ran the game's servers, described what actually happened: "Pokémon GO's popularity quickly surged player traffic to 50X the initial target, ten times the worst-case estimate" ([Google Cloud blog](https://cloud.google.com/blog/products/gcp/bringing-pokemon-go-to-life-on-google-cloud)). The game stayed up largely because extra capacity could be added quickly, and the launch still wasn't smooth.

You rarely know your traffic in advance. Scalability is about whether, when it arrives, you can add resources and keep up, or have to rewrite the system first.

## What scalability is

Scalability is how well a system responds to changes in demand by adding or removing resources. There are two ways to add them.

![Two diagrams: scaling up replaces a 4-core server with a 32-core server, still one machine; scaling out puts a load balancer in front of four identical 4-core servers, and more can be added](/diagrams/prep/scalability/up-out.svg)

## Vertical scaling

Vertical scaling, or scaling up, means making one machine more powerful: more CPU, more memory, faster disks.

**Advantages**

- **Simple:** no code changes; the application doesn't know.
- **Easier to manage:** one machine to run, monitor and back up.
- **Consistent data:** with one machine, there's one copy of the data, so no copies can disagree.

**Disadvantages**

- **Downtime:** moving to a bigger machine usually means a restart.
- **A ceiling:** there's a largest machine you can buy, and the price rises steeply near the top.
- **A single point of failure:** when the one machine fails, everything does.

## Horizontal scaling

Horizontal scaling, or scaling out, means adding more machines and spreading the load across them, usually with a [load balancer](/learn/system-design/load-balancers) in front.

**Advantages**

- **Redundancy:** losing one machine loses only its share of capacity.
- **Better fault tolerance:** the others keep serving while it's replaced.
- **Flexible:** add machines as demand grows and remove them when it falls.
- **Easier upgrades:** update machines one at a time, with no downtime.

**Disadvantages**

- **More complexity:** more machines to deploy, monitor and coordinate.
- **Data consistency:** once data is copied or split across machines, the copies can disagree ([CAP and PACELC](/learn/system-design/cap-and-pacelc) explains the trade-off).
- **More load downstream:** more app servers means more connections and queries hitting the database and other shared services, which don't scale out by themselves.

## Making an app tier scale out

A server can be cloned freely only if it keeps nothing the next request needs:

- **Sessions** go to a shared store such as Redis, or a signed cookie, not server memory.
- **Uploaded files** go to [object storage](/learn/system-design/storage), not local disk.
- **Scheduled jobs** run once across the fleet, with a lock or a queue, not once per server.
- **Caches** in each server's memory are fine, as long as they're only an optimisation.

Once that's true, a load balancer in front and more servers behind is all scaling out takes for that tier.

## The usual order

Most systems grow through roughly the same steps:

1. **One server** runs everything.
2. **Move the database** onto its own machine, and scale it up.
3. **Scale the app tier out** behind a load balancer.
4. **Add caching** and a [CDN](/learn/system-design/cdn) to take reads off the database and the servers ([caching](/learn/system-design/caching-strategies)).
5. **Add read replicas** for read-heavy traffic ([database replication](/learn/system-design/database-replication)).
6. **Move slow work to queues** so requests stay fast ([async processing](/learn/system-design/async-processing)).
7. **Shard the database** when writes or data size outgrow one primary ([sharding](/learn/system-design/sharding)).
8. **Split into services** when teams, not machines, are the bottleneck ([monoliths and microservices](/learn/system-design/monoliths-and-microservices)).

Each step adds moving parts. In my view, take the next one when measurements say you need it, not before.

## Autoscaling

Autoscaling adds and removes servers automatically. AWS's version, for example, "helps you ensure that you have the correct number of Amazon EC2 instances available to handle the load for your application", within a minimum and maximum you set ([AWS docs](https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html)). Some things to watch:

- **Scale on the measure closest to what users feel:** CPU for compute-heavy services, queue length for workers, requests per server for web servers.
- **New servers take time to start.** Scale before servers are saturated, and keep a minimum that survives losing a whole zone.
- **Scale in slowly,** so a brief dip doesn't remove servers you need a minute later.
- **What's downstream doesn't autoscale.** Fifty new app servers each opening 20 database connections is 1,000 more connections to a database that didn't grow. A connection pooler such as [PgBouncer](https://www.pgbouncer.org/) sits between them.

## Questions interviewers ask

1. **Scale up or scale out?** Scale up first while it's cheap and simple; scale out when you need redundancy or have hit the biggest machine you can sensibly buy.
2. **What stops an app tier from scaling out?** State kept on the server: sessions, uploaded files, scheduled jobs. Move it to shared stores.
3. **The database is the bottleneck. What do you try, in order?** Indexes and query fixes, a bigger machine, caching, read replicas, then sharding.
4. **What breaks when you autoscale the app tier?** Whatever it depends on: database connections, rate limits on third-party APIs, shared caches.

## Sources

- Google Cloud, [Bringing Pokémon GO to life on Google Cloud](https://cloud.google.com/blog/products/gcp/bringing-pokemon-go-to-life-on-google-cloud)
- AWS, [What is Amazon EC2 Auto Scaling?](https://docs.aws.amazon.com/autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html)
