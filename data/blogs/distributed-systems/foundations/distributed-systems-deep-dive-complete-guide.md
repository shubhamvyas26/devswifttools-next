---
title: "Distributed Systems: Why, How, and When"
description: "The whole field in one sitting: why systems outgrow one machine, how they communicate, agree, replicate and fail, when not to distribute, and the habits that keep them running."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate-to-advanced"
tags: ["distributed-systems", "system-design", "scalability", "consensus", "replication", "cap-theorem", "architecture"]
date: "2024-02-01"
author: "DevSwiftTools"
readtime: "20 min"
---

# Distributed Systems: Why, How, and When

It's 2:47 in the morning and payments are failing. The server you log into looks fine: CPU at 12%, memory normal, nothing in the logs. The problem is somewhere else, in one of the services, databases, queues and caches that sit between a user and their money.

That's the everyday experience of distributed systems: the failure is rarely where you're looking. This post is the whole subject at speed. Each section links to the post in the series that goes deeper.

## Why one machine stops being enough

A single server with one database is the best architecture there is, until one of these happens:

- **Reads outgrow it.** The database spends its time serving the same popular rows.
- **Writes outgrow it.** One disk and one lock manager can only commit so many transactions a second.
- **The data outgrows it.** Tables stop fitting in memory, then backups take all night.
- **It becomes a single point of failure.** One machine down means everything down, and one machine can't reach 99.99% uptime when a reboot takes minutes.
- **Users are far away.** A round trip from Mumbai to Virginia is over 200 ms before any work happens.

Each limit has its own fix, and none of them is "split into microservices":

![Flowchart: when one server struggles, first fix hot spots, then scale up if a bigger machine covers a few years of growth; otherwise match the fix to the limit: read replicas and caches for reads, queues for slow side work, partitioning for writes or data size, redundancy and regions for uptime and distance](/diagrams/distributed-deep-dive/should-you-distribute.svg)

A bigger machine is often the cheapest answer. Servers with hundreds of cores and terabytes of RAM exist, and renting one costs far less than months of engineering. Distribute when you've run out of simpler options, not before.

## What makes it hard

A distributed system is a set of machines that work together over a network and look like one system to their users. Three properties make that hard:

- **No shared memory.** Machines learn about each other only through messages, and messages can be delayed, lost, duplicated or reordered.
- **No shared clock.** Each machine has its own idea of the time, so "which happened first?" has no simple answer. See [time, clocks and ordering](/blogs/distributed-systems/foundations/04-time-clocks-ordering).
- **Partial failure.** Some parts fail while others keep running, and the ones still running often can't tell which is which.

The last one is the hardest. When a call times out, the caller can't know whether the request never arrived, failed, or succeeded with a lost reply:

![Sequence diagram: a client's request times out and the client cannot tell whether the server never got it, crashed while working, or finished and the reply was lost](/diagrams/distributed-systems-intro/timeout-ambiguity.svg)

Every technique in this field is a way to make progress anyway. The classic list of wrong assumptions, the **fallacies of distributed computing**, is a good checklist: the network is reliable, latency is zero, bandwidth is infinite, the network is secure, topology doesn't change, there is one administrator, transport cost is zero, the network is homogeneous. Every one of them is false in production. The [introduction](/blogs/distributed-systems/foundations/01-introduction-to-distributed-systems) walks through them.

## How services talk

**Synchronous calls** (HTTP or gRPC) are simple: ask, wait, get an answer. But the caller is only as available as everything it calls, and slowness spreads backwards along the chain. Every call needs a timeout, and deadlines should shrink as a request moves through services.

**Asynchronous messages** (a queue or a log such as Kafka) decouple the two sides. The producer records an event and moves on, and consumers process it when they can. You get resilience and absorb bursts. You pay with eventual consistency and harder debugging, because the effects of a request show up later and somewhere else.

Most systems use both: synchronous for what the user waits on, asynchronous for everything else. The details are in [network fundamentals](/blogs/distributed-systems/foundations/02-network-fundamentals) and [message queues](/blogs/distributed-systems/messaging/18-message-queues).

## Keeping copies of data

**Replication** keeps copies on several machines for availability and read capacity. The main styles:

| Style | Writes go to | Trade-off |
|---|---|---|
| Single leader | One primary, copied to followers | Simple, but followers lag, and failover must be handled carefully |
| Multi-leader | Several primaries, often one per region | Local writes everywhere, but conflicting writes must be merged |
| Leaderless | Any replica, with read and write quorums | No failover step, but conflicts and repair are the application's problem |

**Partitioning** (sharding) splits data across machines so each holds a part. The hard parts are picking a key that spreads load evenly and handling queries that need several partitions.

Read more in [replication](/blogs/distributed-systems/data/07-replication-strategies) and [partitioning](/blogs/distributed-systems/data/08-partitioning-sharding).

## Consistency and CAP

Once there are copies, a read can return an old value. **Consistency models** define what readers are allowed to see. They run from **linearizable** (every read sees the latest write, as if there were one copy) through **causal** (you never see an effect before its cause) to **eventual** (copies converge once writes stop).

The **CAP theorem** says that while the network is partitioned, a system must choose between answering every request (availability) and never returning stale data (consistency):

![Flowchart: nodes A, B and C on one side of a broken link and D and E on the other](/diagrams/network-fundamentals/partition.svg)

The minority side either refuses writes (consistent, unavailable) or accepts them and merges later (available, inconsistent). **PACELC** adds the everyday case: even without a partition, stronger consistency costs latency. See [consistency models](/blogs/distributed-systems/data/05-consistency-models) and [CAP and PACELC](/blogs/distributed-systems/data/06-cap-theorem).

## Agreement: leaders and consensus

Many systems need exactly one node in charge: one leader for a database, one owner of a lock, one scheduler. Electing it safely despite crashes and partitions is the **consensus** problem.

Raft and Paxos solve it with majorities. A leader needs votes from more than half the nodes, and a write counts only once a majority has stored it. Two majorities always overlap, so two leaders can never both make progress, and a 5-node cluster keeps working with 2 nodes down. Most teams don't implement this themselves: they use etcd, ZooKeeper or Consul, or a database that has it built in. See [consensus algorithms](/blogs/distributed-systems/data/09-consensus-algorithms).

## Work that spans services

A single database transaction can't cover two services that each own their data. The options:

- **Two-phase commit**: a coordinator asks everyone to prepare, then tells everyone to commit. It's atomic, but it blocks if the coordinator dies at the wrong moment, and it's rarely used across service boundaries.
- **Sagas**: a sequence of local transactions, each with a **compensating** action that undoes it if a later step fails.

![Flowchart of an order saga: reserve stock, charge the card, book shipment; if shipment fails the card is refunded and stock released, and if the charge fails stock is released](/diagrams/database-interview/saga.svg)

Two habits make either approach safe in practice:

- **Idempotency.** Every operation that might be retried takes a key, so repeating it does nothing new. Without this, a retry after a lost reply charges a customer twice.
- **The outbox pattern.** Write the event to a table in the same transaction as the data change, and publish it from there, so "saved but never announced" can't happen.

See the [saga pattern](/blogs/distributed-systems/messaging/31-saga-pattern) and [distributed transactions](/blogs/distributed-systems/data/10-distributed-transactions). Related patterns: [event sourcing](/blogs/distributed-systems/messaging/19-event-sourcing), which keeps every change as an event, and [CQRS](/blogs/distributed-systems/messaging/20-cqrs-pattern), which serves reads from separate models built from those events.

## Surviving failure

Assume every dependency will be slow or down at some point, and decide in advance what happens then.

- **Timeouts on everything**, set from measured latency (a little above p99), never left at library defaults of 30 seconds or infinity.
- **Retries with exponential backoff and jitter**, only for idempotent operations, with a cap. Retries without jitter turn a blip into a synchronised stampede.
- **Circuit breakers** that stop calling a failing dependency for a while, so callers fail fast instead of piling up:

![State diagram: a circuit breaker is closed until failures pass a threshold, then open; after a cool-down it goes half-open, closing again if trial requests succeed and reopening if one fails](/diagrams/interview-preparation/04-circuit-breaker.svg)

- **Bulkheads**: separate thread pools or connection pools per dependency, so one slow service can't use up everything.
- **Backpressure and load shedding**: bound every queue, and reject work early with a clear error rather than accept it and time out later.
- **Graceful degradation**: show the product page without recommendations, and accept the order without the loyalty points, then catch up later.

The resilience group covers each of these: [circuit breakers](/blogs/distributed-systems/resilience/23-circuit-breakers), [retries](/blogs/distributed-systems/resilience/24-retry-strategies), [bulkheads](/blogs/distributed-systems/resilience/25-bulkhead-pattern) and [rate limiting](/blogs/distributed-systems/resilience/26-rate-limiting).

## Seeing what's happening

On one machine you read one log. Across many you need three things, tied together by a **trace ID** carried on every request:

- **Logs**, structured as JSON, collected in one place, searchable by trace ID.
- **Metrics**: request rate, error rate and latency percentiles for every service and dependency.
- **Traces** that show one request's path through every service, with the time spent at each hop.

When something breaks at 2:47 a.m., the trace tells you which hop was slow, the metrics tell you since when, and the logs tell you why. See [distributed tracing](/blogs/distributed-systems/operations/29-distributed-tracing).

Then break things on purpose. **Chaos testing** (killing instances, adding latency, filling disks) in a controlled way shows whether your timeouts, retries and fallbacks actually work before an outage tests them for you. See [chaos engineering](/blogs/distributed-systems/resilience/32-chaos-engineering).

## Putting it together

A payment flow uses most of these ideas at once:

![Flowchart: users go through a CDN and a regional load balancer to an API gateway, which routes to user, product and order services; orders call payments and publish events to Kafka for notifications, and each service has its own data store](/diagrams/distributed-systems-intro/regional-architecture.svg)

- The API takes an **idempotency key** with every payment request, so retries from flaky mobile networks can't charge twice.
- The payment record and its "payment created" event are written in **one local transaction** (the outbox), and the event is published afterwards.
- Ledger, notifications and fraud checks consume the event **asynchronously**. A slow notification service never blocks a payment.
- The call to the card network has a **timeout**, a **circuit breaker**, and a fallback that marks the payment "pending" and checks its status later rather than guessing.
- The ledger database uses **single-leader replication** with synchronous copies inside the region, because losing a committed payment is not acceptable.
- Every step carries one **trace ID**, so a failed payment can be followed end to end.

The [case studies](/blogs/system-design/case-studies/42-system-design-case-studies) work through this design and others in detail.

## Key takeaways

- Distribute only when a bigger machine, a cache or a queue no longer solves the actual limit.
- The network loses, delays and reorders messages, and a timeout tells you nothing about what happened on the other side.
- There's no shared clock. Order events by causality, not wall-clock time.
- Replicas trade freshness for availability. Decide per feature how stale a read may be.
- Use majorities (Raft, Paxos) for anything that must have exactly one owner, and borrow an implementation.
- Cross-service work needs sagas, idempotency keys and an outbox, not distributed locks and hope.
- Timeouts, jittered retries, circuit breakers and bounded queues turn failures into degraded service rather than outages.
- Carry a trace ID everywhere, and test failure on purpose.

## Questions to think about

1. **Your product has 2,000 users and one server at 30% CPU. A colleague proposes splitting it into services "for scale". What do you ask?** What limit they expect to hit, and when. Then compare the cost of a bigger machine, a cache or a queue against the cost of running several services.
2. **A call to the inventory service times out. Did the reservation happen?** You can't know. Retry with the same idempotency key, or ask the service for the reservation's status.
3. **Two regions both accept writes, and the link between them fails. A user changes their email address in each region. What happens when the link returns?** The two writes conflict. You need a merge rule, such as last-write-wins on a hybrid clock or asking the user, decided before it happens.
4. **Why does a 5-node Raft cluster survive two failures but a 4-node cluster survives only one?** A majority of 5 is 3, leaving 2 spare. A majority of 4 is also 3, leaving only 1 spare.
5. **A downstream service gets slow and your service's thread pool fills up. Which patterns would have helped?** A tighter timeout, a circuit breaker on that dependency, and a separate pool for it (a bulkhead).
6. **Where would you start if a payment is reported missing?** Find its trace ID from the API logs, follow the trace, and check the outbox and the consumers' processed-message records for that payment.
