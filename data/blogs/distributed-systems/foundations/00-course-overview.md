---
title: "Distributed Systems: How to Read This Series"
description: "A reading guide to the distributed systems series: what each group of posts covers, the order to read them in, and where to start depending on what you need."
date: "2026-05-30"
author: "DevSwiftTools"
category: "Infrastructure & Distributed Systems"
tags: ["distributed-systems", "backend", "system-design"]
difficulty: "Beginner"
readtime: "5 min"
---

# Distributed Systems: How to Read This Series

A distributed system is any system whose parts run on separate machines and talk over a network. Most backends become one by accident: a second server for load, a replica for safety, a queue for slow work. Each step adds failures that a single machine never had.

This series explains those failures and the techniques built to survive them. The posts are written to be read in order, each one building on the last, but each also stands on its own if you need one topic.

You'll get the most out of it if you're comfortable with one backend language, basic SQL and HTTP APIs. Examples are mostly in Go, with the ideas explained so they carry over to any language.

## Foundations

Why distribution is hard, and the basic facts every later post relies on.

1. [Introduction to distributed systems](/blogs/distributed-systems/foundations/01-introduction-to-distributed-systems): partial failure, the fallacies of distributed computing, why we distribute anyway
2. [Network fundamentals](/blogs/distributed-systems/foundations/02-network-fundamentals): TCP, UDP, HTTP/2 and 3, gRPC, and what a network partition really looks like
3. [Serialization](/blogs/distributed-systems/foundations/03-serialization-data-exchange): JSON, Protocol Buffers, Avro, and changing schemas without breaking clients
4. [Time, clocks and ordering](/blogs/distributed-systems/foundations/04-time-clocks-ordering): why wall clocks lie, and Lamport, vector and hybrid logical clocks

If you want a single long read instead, [Distributed systems: why, how and when](/blogs/distributed-systems/foundations/distributed-systems-deep-dive-complete-guide) covers the whole field at a faster pace.

## Data

Keeping copies of data on several machines, and keeping them in agreement.

- [Consistency models](/blogs/distributed-systems/data/05-consistency-models) and [the CAP theorem and PACELC](/blogs/distributed-systems/data/06-cap-theorem)
- [Replication](/blogs/distributed-systems/data/07-replication-strategies) and [partitioning and sharding](/blogs/distributed-systems/data/08-partitioning-sharding)
- [Consensus: Paxos and Raft](/blogs/distributed-systems/data/09-consensus-algorithms) and [distributed transactions](/blogs/distributed-systems/data/10-distributed-transactions)
- [Conflict resolution](/blogs/distributed-systems/data/12-conflict-resolution) and [CRDTs](/blogs/distributed-systems/data/34-crdts)
- Building blocks: [distributed locks](/blogs/distributed-systems/data/33-distributed-locks), [gossip protocols](/blogs/distributed-systems/data/35-gossip-protocols), [consistent hashing](/blogs/distributed-systems/data/36-consistent-hashing), [Bloom filters](/blogs/distributed-systems/data/37-bloom-filters)

## Messaging

Moving work and events between services without losing them.

- [Message queues](/blogs/distributed-systems/messaging/18-message-queues) and [Kafka](/blogs/distributed-systems/messaging/11-kafka-deep-dive)
- [Event sourcing](/blogs/distributed-systems/messaging/19-event-sourcing) and [CQRS](/blogs/distributed-systems/messaging/20-cqrs-pattern)
- [Stream processing](/blogs/distributed-systems/messaging/21-stream-processing)
- [The saga pattern](/blogs/distributed-systems/messaging/31-saga-pattern) for transactions that span services

## Scaling

Serving more traffic, from more places, faster.

- [Horizontal and vertical scaling](/blogs/distributed-systems/scaling/13-horizontal-vertical-scaling)
- [Load balancing](/blogs/distributed-systems/scaling/14-load-balancing) and [load balancing algorithms in depth](/blogs/distributed-systems/scaling/27-load-balancing)
- [Caching strategies](/blogs/distributed-systems/scaling/15-caching-strategies) and [CDNs and edge computing](/blogs/distributed-systems/scaling/16-cdn-edge-computing)
- [Multi-region architecture](/blogs/distributed-systems/scaling/17-multi-region-architecture)
- [Performance tuning](/blogs/distributed-systems/scaling/40-performance-tuning)

## Resilience

Staying up while parts of the system fail.

- [Failure detection](/blogs/distributed-systems/resilience/22-failure-detection)
- [Circuit breakers](/blogs/distributed-systems/resilience/23-circuit-breakers), [retries with backoff](/blogs/distributed-systems/resilience/24-retry-strategies) and [bulkheads](/blogs/distributed-systems/resilience/25-bulkhead-pattern)
- [Rate limiting](/blogs/distributed-systems/resilience/26-rate-limiting)
- [Chaos engineering](/blogs/distributed-systems/resilience/32-chaos-engineering)

## Operations

Running it day to day, and finding out what went wrong.

- [Logging](/blogs/distributed-systems/operations/44-logging-log-aggregation), [metrics](/blogs/distributed-systems/operations/45-metrics-monitoring) and [distributed tracing](/blogs/distributed-systems/operations/29-distributed-tracing)
- [Service discovery](/blogs/distributed-systems/operations/46-service-discovery), [configuration management](/blogs/distributed-systems/operations/47-configuration-management) and [service meshes](/blogs/distributed-systems/operations/28-service-mesh)
- [Deployment strategies](/blogs/distributed-systems/operations/38-deployment-strategies) and [incident response](/blogs/distributed-systems/operations/39-incident-response)
- [Security](/blogs/distributed-systems/operations/41-security) and [a production-ready service, end to end](/blogs/distributed-systems/operations/30-production-ready-systems)

## Where to start

- **New to the subject:** read the four foundations posts in order, then consistency models and CAP.
- **Preparing for system design interviews:** foundations, then the Data and Resilience groups, then the [interview framework](/blogs/system-design/interview-guides/43-interview-preparation) and [case studies](/blogs/system-design/case-studies/42-system-design-case-studies).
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
