---
title: Monoliths and microservices
summary: >-
  Monoliths, modular monoliths and microservices: what each is, their
  advantages and disadvantages, the characteristics and best practices of
  microservices, common pitfalls, the distributed monolith, how
  microservices differ from SOA, and how to decide.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## 140 services, merged back into one

Segment, a customer data company, split its pipeline into microservices: one service and one queue for each destination it sent data to. Over time the count passed a hundred, and the team's experience changed. In 2018 it wrote: "The first item on the list was to consolidate the now over 140 services into a single service. The overhead from managing all of these services was a huge tax on our team. We were literally losing sleep over it since it was common for the on-call engineer to get paged" ([Segment, *Goodbye Microservices*](https://segment.com/blog/goodbye-microservices/)).

Segment's microservices had helped at first. They stopped helping when the number of services outgrew the number of people looking after them. Neither monoliths nor microservices are right in general; this lesson is about what each costs, and when each pays.

## Monoliths

A monolith is a self-contained application, built and deployed as one unit. It isn't responsible for one narrow task: it does every step needed to meet a business need, from the user interface to the database.

![Three diagrams: a monolith is one deployable application with all features in one codebase and one database; a modular monolith is still one deployable but split into modules with clear boundaries, each owning its own tables; microservices are separately deployed services, each with its own database, talking over the network through an API gateway and messages](/diagrams/prep/monoliths-and-microservices/styles.svg)

### Advantages

- Simple to develop and debug: one codebase, one process to step through.
- Fast, reliable communication: modules call each other in memory, not over a network.
- Easy to monitor and test as a whole.
- Supports ordinary [ACID transactions](/learn/system-design/acid-and-base) across all its data.

### Disadvantages

- Maintenance gets harder as the codebase grows.
- Code tends to become tightly coupled, making it hard to extend.
- You're committed to one technology stack.
- Every change, however small, means redeploying the whole application.
- One bug, such as a memory leak, can bring down everything.
- Hard to scale one part separately, or to adopt new technologies piece by piece.

## Modular monoliths

A modular monolith is built and deployed as one application, the monolith part, but its code is split into independent modules, one per feature or business area. Each module has a public interface and owns its own tables, and other modules can't reach into its internals. Enforce that with the language (packages, visibility rules) and with tooling that fails the build on forbidden imports.

Modules can then be changed without affecting each other, which keeps a growing monolith manageable. You keep the monolith's simplicity (one deployment, in-process calls, local transactions) and gain most of the structure. If a module later needs to become a service, its boundary is already drawn. For most new products this is the best starting point.

## Microservices

A microservices architecture is a collection of small, autonomous services. Each is self-contained and implements one business capability within a **bounded context**: a natural division of the business, with an explicit boundary inside which one domain model applies. "Customer" may mean something different to billing than to shipping, and each context gets its own model.

Each service has its own codebase, which a small team can manage, and can be deployed on its own: a team updates its service without rebuilding and redeploying the whole application. Each service stores its own data (database per service), unlike the traditional model where one shared data layer handles storage for everything.

### Characteristics

- **Loosely coupled:** services can be deployed and scaled independently, so teams can develop and release faster with fewer dependencies on each other.
- **Small but focused:** the point is scope, not size. A service focuses on one problem and does it well.
- **Built around the business:** services are organised around business capabilities, not technical layers.
- **Resilient:** services keep working, perhaps in a reduced way, when others fail. With many independently deployed services, tolerating failure matters most.
- **Maintainable:** services should be easy to maintain and test; ones that can't be maintained end up rewritten.

### Advantages

- Loosely coupled services.
- Services are deployed independently.
- Many teams can work in parallel without blocking each other.
- Better fault isolation and data isolation: a crash in recommendations needn't break checkout, if you design for it.
- Each service scales on its own.
- No long-term commitment to one technology stack.

### Disadvantages

- The complexity of a distributed system: network calls fail and are slow, so you need timeouts, retries, [circuit breakers](/learn/system-design/circuit-breakers) and [idempotency](/learn/system-design/idempotency) everywhere.
- Testing across services is harder.
- Expensive to run: separate servers, databases, pipelines and dashboards for each service.
- Communication between services brings its own problems: [service discovery](/learn/system-design/service-discovery), versioning, tracing.
- Data integrity and consistency: there are no transactions across services, so you use [sagas](/learn/system-design/distributed-transactions) and accept eventual consistency.
- Network congestion and latency.

### Best practices

- Model services around the business domain.
- Keep coupling between services low and cohesion within each service high.
- Isolate failures, and use resilience strategies so one service's failure doesn't cascade.
- Services communicate only through well-designed APIs or events, without leaking implementation details.
- Each service's data is private to it. Others use its API or its events, never its tables.
- Avoid the causes of coupling, such as shared database schemas and rigid communication protocols.
- Decentralise: each team designs and builds its own services. Avoid sharing code or data schemas between them.
- Fail fast with a [circuit breaker](/learn/system-design/circuit-breakers) when a dependency is down.
- Keep API changes backward compatible, so services can be deployed in any order.

### Pitfalls

- Service boundaries that don't follow the business domain.
- Underestimating how hard it is to build a distributed system.
- A shared database, or shared dependencies, between services.
- Services that don't line up with the business.
- No clear owner for each service.
- Operations that aren't idempotent, so retries cause duplicates.
- Trying to make everything strictly consistent ([ACID](/learn/system-design/acid-and-base)) across services, instead of accepting eventual consistency where the business allows.
- Not designing for failure, which leads to cascading failures.

## Beware the distributed monolith

A distributed monolith looks like microservices but is tightly coupled like a monolith. It's an easy place to end up. Your services are a distributed monolith if:

- they depend on chains of fast synchronous calls to each other to do anything;
- they don't scale independently;
- a feature routinely needs several services changed and released together;
- they share resources such as a database, or read each other's tables;
- one service being down takes most of the others down.

The main reason to use microservices is that independent services can be scaled, changed and deployed independently. A distributed monolith takes that away and keeps every cost of a distributed system: you get the complexity of microservices and none of the benefits.

## Microservices vs SOA

Service-oriented architecture (SOA) is sometimes used interchangeably with microservices, but they differ, mainly in scope. SOA makes software components reusable across an organisation through service interfaces that follow common communication standards, with the aim of maximising reuse, often through a central [enterprise service bus](/learn/system-design/enterprise-service-bus). Microservices are smaller, independent units, each focused on one business capability, owned by one team, with private data and simple communication between them.

## Why you might not need microservices

Start new systems as a monolith, ideally a modular one. Martin Fowler observed in 2015 that "Almost all the successful microservice stories have started with a monolith that got too big and was broken up" ([Fowler, *MonolithFirst*](https://martinfowler.com/bliki/MonolithFirst.html)).

Microservices aren't a silver bullet. They mostly solve an **organisational** problem: many teams blocking each other in one codebase. Before moving to them, ask:

- Is the team too large to work effectively on one codebase?
- Are teams regularly blocked waiting on other teams?
- Would microservices deliver clear business value?
- Is the business mature enough, with the platform work (a pipeline per service, tracing, service discovery, on-call per team) it would need?
- Is the current architecture actually limiting you?

If not, you don't need them. It's tempting to copy companies like Netflix, but they reached microservices after many iterations, once they had the specific problems microservices solve. Keep a modular monolith with clean boundaries, and extract a service when one module clearly needs its own deployments or scaling. Segment's story shows the reverse move is possible too.

## Questions interviewers ask

1. **Monolith or microservices for a new product?** A modular monolith, unless many teams need to deploy independently from day one.
2. **What is a bounded context?** A part of the business with its own model and an explicit boundary, which usually becomes a service.
3. **What's a distributed monolith?** Services that must still change and deploy together, usually because they share data or call each other synchronously for everything.
4. **How do services keep data consistent without shared transactions?** Sagas, events and eventual consistency.

## Sources

- Segment, [Goodbye Microservices](https://segment.com/blog/goodbye-microservices/), 2018
- Martin Fowler, [MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html), 2015
- James Lewis and Martin Fowler, [Microservices](https://martinfowler.com/articles/microservices.html), 2014
