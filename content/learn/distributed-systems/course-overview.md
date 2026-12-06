---
title: 'Distributed Systems: How to Read This Series'
summary: >-
  A reading guide to the distributed systems series: what each group of posts
  covers, the order to read them in, and where to start depending on what you
  need.
status: published
updated: '2026-12-06'
level: intermediate
---

# Distributed Systems: How to Read This Series

A distributed system is any system whose parts run on separate machines and talk over a network. Most backends become one by accident: a second server for load, a replica for safety, a queue for slow work. Each step adds failures that a single machine never had.

This series explains those failures and the techniques built to survive them. The posts are written to be read in order, each one building on the last, but each also stands on its own if you need one topic.

You'll get the most out of it if you're comfortable with one backend language, basic SQL and HTTP APIs. Examples are mostly in Go, with the ideas explained so they carry over to any language.

## Foundations

Why distribution is hard, and the basic facts every later post relies on.

1. [Introduction to distributed systems](/learn/distributed-systems/introduction-to-distributed-systems): partial failure, the fallacies of distributed computing, why we distribute anyway
2. [Network fundamentals](/learn/distributed-systems/network-fundamentals): TCP, UDP, HTTP/2 and 3, gRPC, and what a network partition really looks like
3. [Serialization](/learn/distributed-systems/serialization-data-exchange): JSON, Protocol Buffers, Avro, and changing schemas without breaking clients
4. [Time, clocks and ordering](/learn/distributed-systems/time-clocks-ordering): why wall clocks lie, and Lamport, vector and hybrid logical clocks

If you want a single long read instead, [Distributed systems: why, how and when](/learn/distributed-systems/distributed-systems-deep-dive-complete-guide) covers the whole field at a faster pace.

## Data

Keeping copies of data on several machines, and keeping them in agreement.

- [Consistency models](/learn/distributed-systems/consistency-models) and [the CAP theorem and PACELC](/learn/distributed-systems/cap-theorem)
- [Replication](/learn/distributed-systems/replication-strategies) and [partitioning and sharding](/learn/distributed-systems/partitioning-sharding)
- [Consensus: Paxos and Raft](/learn/distributed-systems/consensus-algorithms) and [distributed transactions](/learn/distributed-systems/distributed-transactions)
- [Conflict resolution](/learn/distributed-systems/conflict-resolution) and [CRDTs](/learn/distributed-systems/crdts)
- Building blocks: [distributed locks](/learn/distributed-systems/distributed-locks), [gossip protocols](/learn/distributed-systems/gossip-protocols), [consistent hashing](/learn/distributed-systems/consistent-hashing), [Bloom filters](/learn/distributed-systems/bloom-filters)

## Messaging

Moving work and events between services without losing them.

- [Message queues](/learn/distributed-systems/message-queues) and [Kafka](/learn/distributed-systems/kafka-deep-dive)
- [Event sourcing](/learn/distributed-systems/event-sourcing) and [CQRS](/learn/distributed-systems/cqrs-pattern)
- [Stream processing](/learn/distributed-systems/stream-processing)
- [The saga pattern](/learn/distributed-systems/saga-pattern) for transactions that span services

## Scaling

Serving more traffic, from more places, faster.

- [Horizontal and vertical scaling](/learn/distributed-systems/horizontal-vertical-scaling)
- [Load balancing](/learn/distributed-systems/load-balancing)
- [Caching](/learn/system-design/caching-strategies) and [CDNs and edge computing](/learn/distributed-systems/cdn-edge-computing)
- [Multi-region architecture](/learn/distributed-systems/multi-region-architecture)
- [Performance tuning](/learn/distributed-systems/performance-tuning)

## Resilience

Staying up while parts of the system fail.

- [Failure detection](/learn/distributed-systems/failure-detection)
- [Circuit breakers](/learn/distributed-systems/circuit-breakers), [retries with backoff](/learn/distributed-systems/retry-strategies) and [bulkheads](/learn/distributed-systems/bulkhead-pattern)
- [Rate limiting](/learn/distributed-systems/rate-limiting)
- [Chaos engineering](/learn/distributed-systems/chaos-engineering)

## Operations

Running it day to day, and finding out what went wrong.

- [Logging](/learn/distributed-systems/logging-log-aggregation), [metrics](/learn/distributed-systems/metrics-monitoring) and [distributed tracing](/learn/distributed-systems/distributed-tracing)
- [Service discovery](/learn/distributed-systems/service-discovery), [configuration management](/learn/distributed-systems/configuration-management) and [service meshes](/learn/distributed-systems/service-mesh)
- [Deployment strategies](/learn/distributed-systems/deployment-strategies) and [incident response](/learn/distributed-systems/incident-response)
- [Security](/learn/distributed-systems/security) and [a production-ready service, end to end](/learn/distributed-systems/production-ready-systems)

## Where to start

- **New to the subject:** read the four foundations posts in order, then consistency models and CAP.
- **Preparing for system design interviews:** foundations, then the Data and Resilience groups, then the [interview framework](/learn/system-design/how-a-system-design-interview-runs) and [case studies](/learn/system-design/how-a-system-design-interview-runs).
- **On call for a system that keeps breaking:** start with Resilience and Operations, and read the rest as questions come up.

## A rough guide to when each technique shows up

Real systems add complexity as they grow, not before. The numbers below are loose, since a write-heavy or global product reaches each step sooner, but the order holds.

| Users | Requests per second | Data | What usually gets added |
|---|---|---|---|
| 1,000 | 10 | 1 GB | One server and one database |
| 10,000 | 100 | 10 GB | Read replicas, a CDN |
| 100,000 | 1,000 | 100 GB | A cache, background queues |
| 1 million | 10,000 | 1 TB | Sharding, separate services, an event log |
| 10 million | 100,000 | 10 TB | Several regions, edge computing |
| 100 million and up | 1 million | 100 TB+ | Custom storage and networking |
