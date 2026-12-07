---
title: What is system design?
summary: >-
  What system design means, what it covers from infrastructure down to
  data, why its early decisions matter so much, and how this course is
  organised around them.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## Two decisions that came back years later

In 2020, Notion's single PostgreSQL database was close to a point where, in Notion's words, "Postgres would stop processing all writes", and the company had to split its data across 32 databases ([Notion](https://www.notion.com/blog/sharding-postgres-at-notion)). In 2018, Segment merged more than 140 microservices back into one, because "The overhead from managing all of these services was a huge tax on our team" ([Segment](https://segment.com/blog/goodbye-microservices/)).

Neither was a bug. Both were consequences of decisions about the shape of a system: where its data lives, and how it's split into pieces. Those decisions were reasonable when they were made, and expensive to change years later. Making them well, knowing what each one costs and when it will start to hurt, is system design.

## What system design is

System design is the process of defining the architecture, interfaces and data of a system so that it meets a specific set of requirements. It turns what a business or organisation needs into a system whose parts fit together and use resources efficiently.

It takes a systematic approach, and it covers everything: from the infrastructure the system runs on, through how its parts talk to each other, down to the data and how it's stored.

## Why it matters

- **It defines a solution that meets the requirements**, including the ones nobody says out loud, such as how many users, how fast, and how reliable.
- **Its decisions come early and are hard to undo.** Choosing a database, a way to split data, or whether to build services is easy on day one and very costly in year three, as Notion and Segment found. So it pays to think at a high level before building.
- **It makes change manageable.** A clear design makes it easier to reason about the system and plan changes to its architecture as it grows.

## How this course is organised

- **Start here:** how a request travels through a system, how a system design interview runs, and back-of-the-envelope estimation.
- **Networking and infrastructure:** IP, OSI, TCP and UDP, DNS, load balancers, caching, CDNs, proxies, availability, scalability and storage.
- **Data:** databases, SQL and NoSQL, replication, indexes, normalization, ACID and BASE, CAP and PACELC, transactions, sharding and consistent hashing.
- **Architecture and communication:** n-tier, message brokers, queues and pub/sub, microservices, event-driven designs, API gateways and API styles, real-time updates.
- **Reliability, location and security:** circuit breakers, rate limiting, idempotency, service discovery, SLOs, disaster recovery, containers, OAuth, SSO and TLS.
- **Case studies:** a URL shortener, a chat system, a news feed, video streaming and ride hailing, designed end to end.

## Questions interviewers ask

1. **What is system design?** Defining a system's architecture, interfaces and data to meet its requirements.
2. **Why do early design decisions matter so much?** They're cheap to make and expensive to change once data and teams depend on them.

## Sources

- Notion, [Herding elephants: lessons learned from sharding Postgres at Notion](https://www.notion.com/blog/sharding-postgres-at-notion)
- Segment, [Goodbye Microservices](https://segment.com/blog/goodbye-microservices/)
