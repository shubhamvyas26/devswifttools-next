---
title: N-tier architecture
summary: >-
  Layers versus tiers, the classic three-tier web application, open and
  closed layering, what each extra tier buys and costs, and how the same
  idea shows up in modern cloud designs.
status: published
updated: '2026-12-07'
level: beginner
---
## The desktop app that talked to the database

A distributor's ordering app was a desktop program that connected straight to the company's SQL Server: two tiers, client and database. It worked for twenty users in one office. Then sales reps wanted it on their phones, a partner wanted an API, and an auditor asked why every laptop held a database password with write access to every table. There was nowhere to put shared business rules, nowhere to check permissions, and no way to change the schema without updating every installed copy. The fix was the design most web apps start with: put a server in the middle.

## Layers and tiers

The words are often mixed up:

- A **layer** is a logical separation of responsibilities in code: presentation, business logic, data access.
- A **tier** is a physical separation: code running on different machines or processes, talking over a network.

Several layers can run in one tier (a monolith has all three layers in one process). Splitting layers into tiers lets each scale and fail independently, at the cost of network hops.

## Three tiers

![Flowchart of a three-tier web application: browsers and mobile apps form the presentation tier and call a load balancer; behind it, stateless application servers form the logic tier, applying business rules and permissions; they read and write a primary database with a replica, which forms the data tier; only the application tier may talk to the database](/diagrams/system-design/three-tier.svg)

| Tier | Does | Typical technology |
|---|---|---|
| Presentation | Shows data and takes input | Browser app, mobile app, server-rendered pages |
| Application (logic) | Business rules, validation, permissions, orchestration | Go, Java, Node.js or Python services |
| Data | Stores and retrieves data | PostgreSQL, Redis, object storage |

The rule that makes it work: **each tier talks only to the one next to it**. Clients never reach the database; the application tier holds the credentials and enforces the rules.

Other shapes: **one tier** (everything on one machine, like a local app with SQLite), **two tiers** (client straight to database, as in the story), and **n tiers**, where more are added: a CDN and web tier in front, caching and search tiers alongside, a queue and worker tier behind.

## Closed and open layering

- **Closed:** a layer may call only the layer directly beneath it. Dependencies stay simple, and you can replace a layer without touching others. The cost is pass-through code where a layer only forwards calls.
- **Open:** a layer may skip layers below it. Less boilerplate, more coupling.

Most teams keep the tiers closed (no client-to-database shortcuts, ever) and allow some openness between code layers inside a tier.

## What tiers buy and cost

| Buys | Costs |
|---|---|
| Each tier scales on its own: many stateless app servers, one bigger database | A network hop per tier, adding latency |
| Security boundaries: only the app tier can reach the database | More machines and deployments to run |
| Clients of many kinds share one logic tier | More failure points between tiers |
| Teams can work on tiers separately | Data shaped for one tier must be translated for the next |

## The modern version

Cloud designs are still n-tier, with more specialised tiers: CDN, then an [API gateway](/learn/system-design/api-gateway), then services, then data stores, caches and queues. Splitting the application tier itself into independently deployed services is the next step; see [monoliths and microservices](/learn/system-design/monoliths-and-microservices).

## Questions interviewers ask

1. **What's the difference between a layer and a tier?** A layer is a logical split in code; a tier is a physical split onto separate machines or processes.
2. **What are the three tiers of a typical web app?** Presentation (the client), application (business logic) and data (the database).
3. **Why shouldn't clients talk to the database directly?** It spreads credentials, bypasses business rules and permissions, and couples every client to the schema.
4. **What's a closed layer architecture?** Each layer calls only the one directly below it.
5. **What does each extra tier cost?** Latency from a network hop, more operational work and more places to fail.
