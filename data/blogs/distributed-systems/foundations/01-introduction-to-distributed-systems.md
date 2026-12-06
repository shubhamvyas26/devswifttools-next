---
title: "Introduction to Distributed Systems: Why Everything Breaks and How We Build Anyway"
description: "Why systems end up spread across many machines, what changes when they do, the eight fallacies of distributed computing, partial failure, and what a distributed architecture costs."
topic: "distributed-systems"
category: "system-design"
difficulty: "beginner-to-intermediate"
tags: ["distributed-systems", "system-design", "architecture", "fault-tolerance"]
date: "2024-02-01"
author: "DevSwiftTools"
readtime: "30 min"
---

# Introduction to Distributed Systems: Why Everything Breaks and How We Build Anyway

## The day one server wasn't enough

We ran a monolithic e-commerce application on a single large server. For three years it worked. Then a marketing campaign took us from 10,000 users to 500,000 in eight months.

It got worse gradually. Checkout went from 200 ms to 800 ms, then to 2 seconds. Queries that took 5 ms took 500. We moved to a 128-core machine with 1 TB of RAM, and that bought three months.

Then Black Friday. At 9:47 a.m. the server hit 100% CPU. At 9:51 the database connection pool ran out. At 9:53 health checks started failing, and at 9:54 the load balancer marked the server unhealthy and stopped sending it traffic. Customers saw a blank page. We lost about $47,000 a minute for the 23 minutes it took to restart and drain the queued requests.

There was no bug to fix. One machine has a fixed number of cores, a fixed amount of disk throughput and one network card, and half a million people browsing and checking out at once used all of it. Worse, that one machine was a single point of failure. When it stopped, the whole business stopped, and every team (engineering, support, marketing) could only wait.

Distance was the other problem. The server was in Virginia. Light in fibre travels about 200,000 km a second, and Tokyo is 10,800 km away, so a round trip can't take less than 108 ms before any processing. With routing, the TCP and TLS handshakes and server time, our Tokyo users waited 400 to 600 ms per page. Competitors with servers in Asia loaded in under 100 ms.

More hardware couldn't fix either problem. We had to spread the system across machines and regions.

## What makes a system distributed

A distributed system is a set of independent computers that work together and look like one system to the people and programs using it. You open one app; behind it, dozens of machines share the work.

Four properties set it apart from a program on one machine.

**Things happen at the same time.** The user service in Virginia authenticates one person while the product service in Tokyo loads a page for another and the order service in Frankfurt takes a payment for a third. That concurrency is where the scale comes from, and it's also why shared data needs careful coordination.

**There is no shared clock.** Every machine has its own clock, and they drift. Machine A says 10:00:00.000, B says 10:00:00.037 and C says 09:59:59.982. If A writes at 10:00:00.000 and B writes at 10:00:00.001 by their own clocks, you can't tell which write came first. This is why distributed systems order events with logical clocks instead of wall time, covered in [Time, clocks and ordering](/blogs/distributed-systems/foundations/04-time-clocks-ordering).

**Parts fail independently.** One machine either works or doesn't. In a distributed system, A can crash while B keeps running, or the link between them can fail while both are healthy, or A can reach B while B can't reach A. A request that worked a second ago can fail now, and a request that "failed" may have succeeded with only the reply lost.

**Parts talk only by messages.** A local function call returns or throws, almost instantly. A message to another machine might take a millisecond, a second, or never arrive, and its reply can be lost on the way back. From the sender's side, "slow", "dead" and "unreachable" look exactly the same.

## Why build one anyway

Given all that, there are three reasons to distribute.

**Scale.** The biggest servers you can buy have a few hundred cores and tens of terabytes of memory, and that is a hard ceiling. Many smaller machines have no fixed ceiling: when you need more capacity, you add machines. Scaling one machine up also gets less efficient as it grows. Twice the cores rarely means twice the throughput once memory bandwidth becomes the bottleneck, and the largest machines cost far more per core. Ten 16-core servers often outperform one 128-core server for a fraction of the price.

**Surviving failure.** One machine is one point of failure. A disk, a kernel panic, a power cut or a fire in the data centre, and everything is down. With three database replicas, losing one leaves two serving traffic, and users may not notice. At scale, failure is routine, not rare. Google has described a 1,800-machine cluster seeing around a thousand disk failures and dozens of machine reboots in its first year, and the service had to run through all of it.

**Distance.** You can't make light faster, so you put servers near users. Tokyo to a Tokyo data centre is 5 to 10 ms round trip, against 200 ms or more to New York. A page that needs several round trips feels the difference several times over: 2 seconds from across the world can become 200 ms from nearby.

Where these ideas come from is worth knowing. Amazon's 2007 Dynamo paper described a key-value store built to stay writable through whole data-centre failures. Google's Bigtable and Spanner papers showed storage scaling to petabytes, with Spanner keeping strong consistency across continents. Netflix's Chaos Monkey made a habit of killing production servers on purpose so the system had to cope. The common thread: don't try to build one machine that never fails. Build many ordinary machines that fail all the time, and arrange them so no single failure takes the system down.

## The eight fallacies of distributed computing

In the 1990s, Peter Deutsch and colleagues at Sun Microsystems listed the assumptions programmers make when they first build distributed systems. They hold on one machine and are false across a network.

**1. The network is reliable.** Requests get lost. Replies get lost. A retry you didn't write (in a client library or a proxy) can deliver a request twice. Routers crash, DNS fails, certificates expire. Every network call needs a timeout, a retry policy, idempotency so a duplicate does no harm, and a way to stop calling something that's down.

**2. Latency is zero.** A local call takes nanoseconds; a network call takes milliseconds, about a million times slower. Splitting a monolith into services turns ten in-process calls (100 ns in total) into ten network calls (10 to 50 ms). Batch requests, cache, and draw service boundaries where calls are rare.

**3. Bandwidth is infinite.** Bandwidth is limited and billed. Cloud providers charge for data leaving a region, around $0.09 a gigabyte to the internet, so 2 GB of video for each of a million users is $180,000 in transfer alone. Size costs time too: 10 MB takes 800 ms on a 100 Mbit/s link. Compress, paginate, stream, and use compact formats.

**4. The network is secure.** Treat every network as hostile, including your own. Once an attacker is inside, unencrypted traffic between services is readable. Encrypt everything in transit, authenticate services to each other with mutual TLS, and never send credentials in plain text.

**5. Topology doesn't change.** In the cloud, IP addresses come and go with every deploy and every autoscaling event. Never hard-code addresses. Find services through DNS or a registry like Consul or etcd, and expect the instance you're talking to now to be gone in an hour.

**6. There is one administrator.** You run your code, AWS runs the machines, Cloudflare runs the CDN, Stripe runs payments, and the user's ISP runs their network. Any of them can fail, and you can't fix their outage, only survive it.

**7. Transport cost is zero.** Every message costs CPU to serialise and parse, memory for buffers and connections, and money for bandwidth and load balancers. In busy microservice systems, JSON parsing alone can take 10 to 30% of CPU. Reuse connections, batch messages, and consider binary formats like Protocol Buffers for internal traffic.

**8. The network is homogeneous.** A request crosses the user's device, their Wi-Fi, their ISP, internet exchanges, your cloud provider's network, your load balancer and your server. Each has its own limits and failure modes. Don't assume a feature or a packet size works everywhere along the path.

## Partial failure

Partial failure, where some parts fail while others keep working, is the thing that makes distributed systems hard. It has no equivalent on a single machine.

Take the simplest possible case: you ask a server to change a user's email, and after 5 seconds your timeout fires.

![Sequence diagram: a client's update request times out, and four different outcomes are possible on the server; the client cannot tell which one happened](/diagrams/distributed-systems-intro/timeout-ambiguity.svg)

The email might be unchanged, changed, half-changed, or about to change. Better logging won't tell the client which, because the information isn't available to it. The Two Generals problem, posed in the 1970s, shows that two parties communicating over an unreliable channel can never be certain they agree.

Real systems live with this uncertainty and make it manageable:

- **Idempotent operations** can be retried safely. Setting the email to the same value twice has the same effect as doing it once.
- **Idempotency keys** let a server recognise a retry of a request it has already handled.
- **Timeouts** put a bound on waiting.
- **Health checks** keep traffic away from instances that have stopped answering.
- **Circuit breakers** stop calls to a dependency that is clearly failing, so callers fail fast instead of piling up.

None of these remove the uncertainty. They make it safe to act without knowing for sure.

## What we built

We split the monolith into services: users (accounts and profiles), products (catalogue and search), orders (cart and checkout), payments, and notifications. We ran each service on several machines in each of four regions: Virginia, Frankfurt, Tokyo and São Paulo. This is one region's stack:

![Flowchart: users reach a CDN, which sends them to the nearest region; there a load balancer and API gateway route to the user, product and order services, which use PostgreSQL, Elasticsearch, and Kafka for events consumed by the notification service and replicated to other regions](/diagrams/distributed-systems-intro/regional-architecture.svg)

**CDN.** Every request lands first on a CDN edge server near the user. Static files (images, CSS, JavaScript) come straight from its cache. It absorbs denial-of-service traffic before it reaches us, terminates TLS so our servers skip the expensive handshake, and routes each user to the closest region: Berlin to Frankfurt, Singapore to Tokyo.

**Load balancer.** Within a region, it spreads requests over the gateway instances and calls each one's `/health` endpoint every 10 seconds. Three failed checks in a row and the instance gets no traffic until it recovers. Nobody has to intervene.

**API gateway.** The single entry point handles the concerns every request shares: rate limits, checking the JWT and extracting the user's identity, routing `/users/*` and `/products/*` to the right service, and logging. Services don't each reimplement them.

**Services.** Each one is deployed, scaled and changed on its own: three user service instances, five product service instances (it takes the most reads), four for orders, two each for payments and notifications. Each service owns its data. The order service never reads the user service's database; it calls the user service's API. That's what lets a team change its storage, even swap PostgreSQL for MongoDB, without anyone else noticing.

**Service mesh.** Calls between services go through Istio sidecars. They encrypt and authenticate every call with mutual TLS, retry failures up to three times with backoff, open a circuit when a service fails half its calls over 10 seconds, and record traces that show a request's path across services.

**Data.** PostgreSQL holds accounts, orders and the catalogue, with a primary for writes and replicas for reads. Redis holds the cache and sessions (fast, and rebuildable if lost). Elasticsearch powers product search and filters that would be slow in SQL.

**Events.** When an order is placed, the order service publishes `order.created` to Kafka. The notification service sends the confirmation email, analytics updates its dashboards, and inventory decrements stock, and none of them know about each other. A new consumer can be added without touching the order service. Kafka also replicates events between regions.

### Following a request

**When everything works.** A user loads their profile. The CDN has no cached copy (it's personal data) and forwards the request to the nearest region. The load balancer picks a healthy gateway, which checks the JWT, extracts `user_id=12345`, and routes to the user service through the mesh. The user service misses in Redis, reads a PostgreSQL replica, caches the result for five minutes and responds. Total: 50 to 100 ms.

**When one instance is slow.** The user service instance doesn't answer within 2 seconds. The mesh retries on a different instance, which answers. The user sees a short delay and nothing else.

**When the network splits.** The link between Virginia and the global database coordinator fails, so an order write in Virginia can't be confirmed globally. Instead of failing, the order service queues the order locally and tells the user: "Your order is saved and will be confirmed shortly." When the link returns, the queue drains and the order goes through, late but not lost.

## What it costs

Distribution bought us scale, resilience and speed. It also cost a lot.

**Operations.** A monolith is one thing to deploy and watch. We had five services, several instances each, in four regions: dozens of processes. Explaining one failed request could mean reading logs from four services, so tracing became a necessity. Deploys had to avoid breaking calls between services. We needed people who knew load balancers, meshes, queues, several databases and container orchestration.

**Money.** Three instances of five services in three regions is 45 instances before load balancers, databases, caches, queues and cross-region traffic. Where a well-tuned single server might cost $500 a month, the distributed version can cost $15,000, plus the people to run it.

**Consistency.** With one database, "create the order and decrement stock" is one transaction. With separate order and inventory databases, it can't be. If the order is saved and the stock update fails, the data disagrees, and you need sagas with compensating steps, eventual consistency, or expensive distributed transactions. See [Distributed transactions](/blogs/distributed-systems/data/10-distributed-transactions).

**Latency between services.** Each call inside a data centre adds 1 to 10 ms. Five calls in sequence is 5 to 50 ms that the monolith never paid. Parallel calls, caching and better service boundaries reduce it, but it never reaches zero.

**Failure handling everywhere.** Every call between services can fail, so every one needs a timeout, a retry policy, a fallback and a circuit breaker. Failure-handling code often outgrows the happy path, and missing it in one place can cascade into an outage.

| | One server | Distributed |
|---|---|---|
| Capacity | Capped by the biggest machine | Grows by adding machines |
| A machine fails | Everything is down | Others take over |
| Users far away | Slow | Served from nearby |
| Running it | Simple | Many moving parts |
| Cost at small scale | Low | High |
| Keeping data consistent | Transactions | Sagas, eventual consistency |
| Debugging | One process, one log | Tracing across services |

A distributed system isn't better in general. It solves specific problems: load beyond one machine, failures you must survive, users spread across the world. It solves them at a real price. Plenty of successful products serve millions of users from a well-run monolith. Distribute because a requirement demands it, not because it's fashionable.

## Key takeaways

- A distributed system is many computers acting as one. We build them for scale, for surviving failure and for proximity to users, never because they're simpler.
- Concurrency, no shared clock, independent failures and message passing are what make them different.
- The eight fallacies (a reliable network, zero latency, infinite bandwidth, a secure network, fixed topology, one administrator, free transport, a uniform network) are behind most early mistakes.
- Partial failure is the defining problem. After a timeout you can't know what happened, so design operations to be safe to retry.
- Every network call needs a timeout, retries with backoff, idempotency and a circuit breaker.
- The costs in operations, money and consistency are real. Distribute only when you have the problems distribution solves.

## Questions to think about

1. **A monolith handles 10,000 requests a second on a $500-a-month server, and the distributed version would cost $15,000 a month. When is migrating still right?** Think about the cost of downtime, latency for distant users, how many teams need to deploy independently, and expected growth.
2. **Service A calls B, which calls C, and C fails 10% of the time. What failure rate does A see, and how would you improve it?** Consider how failures compound along a chain, then retries, fallbacks, and whether the calls need to be synchronous at all.
3. **A database sold as "strongly consistent" doesn't show region A's writes in region B during a partition, and the vendor says that's expected. How can both be true?** Look at what the consistency guarantee promises during a partition, and what it quietly gives up.
4. **A colleague proposes ordering events by wall-clock time. What goes wrong?** Clock drift, NTP corrections that move time backwards, and the logical clocks that avoid both.
5. **A payment request times out after the card is charged but before your database records it. What do you do?** Idempotency keys, asking the processor for the status, and reconciliation.
6. **Users on every continent need under 100 ms. How many regions do you need, and what consistency can the data have?** Work it out from the speed of light, then decide which data must be strongly consistent.
7. **99.9% of a million daily requests succeed. Is that good?** It's 1,000 failures a day. Whether that's acceptable depends on what fails and who notices.
8. **Each service logs to its own local files, and an outage could be in A or B. How would you change logging?** Central logs, correlation IDs passed between services, and tracing.
9. **A new sixth service needs data from all five existing ones. What would worry you?** Tight coupling, a distributed monolith, and whether events or a read model would be better.
10. **Three replicas survive one failure. Why not two?** With two, a partition leaves no majority on either side. Tolerating f failures takes 2f + 1 replicas.
