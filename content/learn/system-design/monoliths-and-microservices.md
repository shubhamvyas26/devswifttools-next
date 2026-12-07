---
title: Monoliths and microservices
summary: >-
  What monoliths, modular monoliths and microservices are, what each
  costs, the distributed monolith to avoid, how microservices differ from
  SOA, and how to decide, starting from team structure rather than
  fashion.
status: published
updated: '2026-12-07'
level: intermediate
---
## Forty services, eight engineers

A startup with eight engineers read about how large streaming companies use microservices and split their product into forty services from the first month. A simple feature, adding a field to user profiles, now meant changing five services, five API contracts and five deployments, in the right order. Local development needed thirty containers. Most outages were one service timing out on another. After a year they merged back into one deployable application, and their release rate tripled.

Microservices solve a real problem. It just isn't the problem most small teams have.

## Monolith

A **monolith** is one application, built and deployed as a unit, usually with one database.

![Three diagrams: a monolith is one deployable application with all features in one codebase and one database; a modular monolith is still one deployable but split into modules with clear boundaries, each owning its own tables; microservices are separately deployed services, each with its own database, talking over the network through an API gateway and messages](/diagrams/system-design/mono-modular-micro.svg)

| Good | Bad |
|---|---|
| Simple to build, run, test and debug | Grows into a tangle without discipline |
| Function calls instead of network calls: fast and reliable | One bug or memory leak can take everything down |
| Real database transactions across features | Every change redeploys everything |
| One thing to monitor | Hard to scale one hot feature separately |
| | Teams step on each other in one codebase and one release |

## Modular monolith

A **modular monolith** is one deployable, split internally into modules with strict boundaries: each module has a public interface, owns its own tables, and other modules can't reach into its internals. Enforce the boundaries with the language (packages, visibility) and with tooling that fails the build on forbidden imports.

You keep the monolith's simplicity (one deploy, in-process calls, local transactions) and gain most of the structure. If a module later needs to be a service, its boundary is already drawn. For most products this is the best starting point.

## Microservices

**Microservices** are small services, each deployed independently, each owning one business capability and its own data, talking over the network.

What they buy:

- **Independent deployment:** a team ships its service without coordinating a release with fifty others.
- **Independent scaling:** scale the search service, not the whole app.
- **Fault isolation:** a crash in recommendations needn't break checkout, if you design for it.
- **Technology choice per service**, within reason.
- **Team autonomy:** clear ownership of a service, its data and its on-call.

What they cost:

- **Network calls fail and are slow**, so you need timeouts, retries, [circuit breakers](/learn/system-design/circuit-breakers) and idempotency everywhere.
- **No transactions across services**; use sagas and accept eventual consistency. See [distributed transactions](/learn/system-design/distributed-transactions).
- **Operational load:** service discovery, tracing, centralised logs, many pipelines and dashboards.
- **Testing across services** is harder; contract tests replace some integration tests.

## Rules that make them work

- **Draw boundaries around business capabilities** (orders, payments, catalogue), not technical layers (a "database service").
- **Each service owns its data.** Other services go through its API or its events, never its tables.
- **Prefer asynchronous events** between services where the business allows; see [message brokers](/learn/system-design/message-brokers).
- **Keep APIs backward compatible**, so services can deploy in any order.
- **One team per service, at least**, with the authority to change and deploy it.

## The distributed monolith

The worst outcome is services that must still change and deploy together: a **distributed monolith**. Signs:

- several services share one database, or read each other's tables;
- a feature routinely needs coordinated releases of several services;
- a request crosses five synchronous hops to do anything;
- one service being down takes most others down.

You get every cost of microservices and none of the benefits.

## Microservices and SOA

**Service-oriented architecture** (SOA) also split systems into services, but it was usually organised around enterprise-wide reuse, shared schemas and a central [enterprise service bus](/learn/system-design/message-brokers) holding routing and transformation logic. Microservices favour small autonomous teams, private data, and simple pipes with the logic in the services. Same idea, different centre of gravity.

## Deciding

Microservices are mainly a solution to an **organisational** problem: many teams blocking each other in one codebase. Ask:

- Do teams regularly wait on each other's releases?
- Is one part of the system's scale or reliability needs very different from the rest?
- Can you afford the platform work: CI/CD per service, tracing, service discovery, on-call per team?

If not, build a modular monolith, keep the boundaries clean, and extract a service when a specific module clearly needs its own deploys or scaling.

## Questions interviewers ask

1. **Monolith or microservices for a new product?** Usually a modular monolith; extract services when team size or scaling needs make it worth the cost.
2. **What is a distributed monolith?** Services that share data or must deploy together, giving microservices' costs without their independence.
3. **Why should each microservice own its database?** So services can change schemas and deploy independently without breaking each other.
4. **How do services keep data consistent without shared transactions?** With sagas, events and idempotent handlers, accepting eventual consistency.
5. **Microservices versus SOA?** Both use services; SOA leaned on central buses and shared schemas, microservices on autonomous services with private data and simple pipes.
