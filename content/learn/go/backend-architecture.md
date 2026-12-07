---
title: Backend architecture
summary: >-
  How to arrange a Go service and a system of services: hexagonal and clean
  architecture as one rule, a project layout that follows it, modular
  monolith versus microservices, DDD, CQRS, gateways and BFFs,
  configuration, health probes and graceful shutdown.
status: published
updated: '2026-12-06'
level: advanced
---

# Backend architecture

A team adds a liveness probe to their Kubernetes deployment. To be thorough, `/healthz` pings the database. One evening the database fails over and is unreachable for 20 seconds. Every pod fails its liveness probe at the same moment, and Kubernetes restarts them all. They come back cold, all reconnect at once, and the 20-second database blip becomes a 10-minute outage.

A liveness probe answers "is this process stuck, should it be restarted?". Restarting does nothing for a database outage. That check belonged in the **readiness** probe, which only takes the pod out of the load balancer. Backend architecture is full of decisions like this: where a responsibility lives decides how the system fails. This lesson covers arranging code inside one service, and then the system around it.

## Inside one service: dependencies point inward

| Style | Picture |
|---|---|
| **Layered** | Presentation → business → data access, each calling the layer below. Familiar, but the business logic ends up depending on the database. |
| **Hexagonal** (ports and adapters) | The core defines *ports* (interfaces); *adapters* plug technologies into them, inbound (HTTP, gRPC, consumers) and outbound (databases, queues, other APIs). |
| **Clean** / **onion** | Concentric rings around the domain; dependencies point inward only. |

Hexagonal, clean and onion are three drawings of one rule: **business logic in the centre, technology at the edges, dependencies pointing in.** The core then tests without a database, and an adapter can be replaced without touching the rules. In Go, this falls straight out of consumer-side interfaces ([design principles](/learn/go/design-principles)).

![Diagram: inbound adapters for HTTP, gRPC and a queue consumer call the core through its ports, and outbound adapters for Postgres and a payment API implement interfaces the core defines, so every dependency points in toward the business logic](/diagrams/go/backend-architecture.svg)

```text
shop/
├── cmd/api/main.go     wiring: build adapters, inject them, start the server
├── internal/
│   ├── order/          domain and use cases: no net/http, no database/sql
│   │   ├── order.go    entities and business rules
│   │   ├── service.go  use cases
│   │   └── ports.go    interfaces it needs: Repository, PaymentGateway
│   ├── httpapi/        inbound adapter: handlers, routing, request types
│   ├── postgres/       outbound adapter: implements order.Repository
│   └── stripe/         outbound adapter: implements order.PaymentGateway
└── go.mod
```

Don't start with twelve directories. Start with one package and split when it hurts, and organise by feature (`order`, `billing`), not by technical layer (`controllers`, `models`). `internal/` makes the compiler enforce that nothing outside the module imports these packages.

## Arranging the system

### Modular monolith first

A **modular monolith** is one deployable split into modules with strict boundaries. You get in-process calls, one deploy, one database transaction when you need it, and most of the structural benefits of services. It's the right default for most teams.

**Microservices** are many independently deployable services, each owning its data. You gain independent deployment and scaling, team autonomy and fault isolation. You pay with network failures, no cross-service transactions ([sagas](/learn/go/messaging) instead), harder debugging, and a lot of operational work. Adopt them when the organisation's size or scaling needs force it, and split along boundaries that a modular monolith has already proven.

### Domain-driven design

DDD models the software on the business:

- A **ubiquitous language** shared with domain experts, used in the code.
- **Bounded contexts**: areas where a term has one meaning ("customer" in billing isn't "customer" in shipping). They make good module and service boundaries.
- **Entities** (identity), **value objects** (defined by their values, such as `Money`), and **aggregates** (consistency boundaries saved as a unit, such as an order with its lines).
- **Domain events**: facts other parts of the system react to.

### CQRS and event sourcing

**CQRS** separates the write model (commands) from one or more read models (queries) shaped for display, often updated asynchronously from events. It's worth it when reads and writes differ a lot in shape or load, such as a dashboard over millions of orders. **Event sourcing** stores events instead of current state and pairs naturally with it. Both add real complexity; use them where they pay.

### Edges

| Component | Job |
|---|---|
| **API gateway** | One entry point: routing, TLS termination, authentication, rate limiting. |
| **Backend for frontend** | A thin backend per client type (web, mobile) that aggregates and shapes data for exactly that client. |
| **Service discovery** | Finding other services' current addresses: Kubernetes DNS, Consul or etcd, or a service mesh. |

## Configuration

Configuration comes from the environment, not the code (the twelve-factor rule). Load it once at startup into a typed struct, validate it, and **fail fast** if anything is wrong: a service that starts with a bad config fails later, at 3 a.m., in a confusing way. Secrets come from a secret manager. `koanf`, `envconfig` and `viper` help; a few lines of `os.Getenv` with validation are often enough.

## Health probes

| Probe | Question | On failure | Should check |
|---|---|---|---|
| **Liveness** | Is the process stuck? | Restart | Almost nothing: the process can answer. Never dependencies. |
| **Readiness** | Can it serve traffic right now? | Remove from load balancer | Critical dependencies, warm-up done, not shutting down |
| **Startup** | Has it finished starting? | Wait, then restart | Slow initialisation |

Keep probes cheap and give them timeouts. A readiness check that queries the database on every probe, from every pod, is load in itself; cache the result for a few seconds.

## Graceful shutdown

When Kubernetes sends `SIGTERM`, a well-behaved service:

1. Fails its readiness probe, so no new traffic arrives.
2. Waits a few seconds for load balancers to notice.
3. Stops accepting connections and drains in-flight requests: `srv.Shutdown(ctx)`.
4. Stops consumers and background workers, finishing or returning their current work.
5. Closes the database pool and flushes telemetry, then exits.

All within the grace period (30 seconds by default). `signal.NotifyContext` turns the signal into a cancelled context; the [context lesson](/learn/go/context-package) shows the code.

## Dependencies between services

Know your dependency graph and keep it small. Put timeouts on every call. Prefer asynchronous links for anything not needed to answer the user right now. When an optional dependency is down, degrade (show the page without recommendations) instead of failing. Circuit breakers and bulkheads, in the [distributed systems lesson](/learn/go/distributed-systems), stop one slow dependency from taking everything down.

## Questions interviewers ask

- **What do hexagonal, clean and onion architecture have in common?** Business logic at the centre, technology at the edges, dependencies pointing inward.
- **Should a liveness probe check the database?** No. A database outage would restart every pod at once; dependencies belong in readiness.
- **Monolith or microservices?** Start with a modular monolith; split into services when team size or scaling needs justify the operational cost.
- **What is a bounded context?** A part of the domain where each term has one meaning; a natural module or service boundary.
- **When is CQRS worth it?** When read and write models differ a lot in shape or load.
- **What does an API gateway do?** Routing, TLS termination, authentication and rate limiting at one entry point.
- **Walk through graceful shutdown.** Fail readiness, wait, stop accepting and drain requests, stop workers, close resources, exit within the grace period.
- **How should configuration be loaded?** From the environment into a typed struct at startup, validated, failing fast.
