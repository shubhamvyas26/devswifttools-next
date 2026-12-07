---
title: API gateways and backends for frontends
summary: >-
  What an API gateway does at the edge of a system (routing, auth, rate
  limits, aggregation, versioning), the risks of putting too much in it,
  and the backend-for-frontend pattern for giving web and mobile clients
  APIs shaped for them.
status: published
updated: '2026-12-07'
level: intermediate
---
## The app that made eleven calls to open

A food delivery app's home screen called eleven microservices directly: user profile, addresses, restaurants, offers, recent orders and more. On a slow mobile network, eleven round trips took four seconds. Each service had its own authentication code, slightly different. When the restaurants service was renamed, an old app version in users' pockets broke, because it had the service's address baked in. An API gateway fixed all three: one entry point, one auth check, one call for the home screen.

## What a gateway does

An **API gateway** is a reverse proxy in front of your services that gives clients one entry point and handles cross-cutting concerns in one place.

![Flowchart: web and mobile clients call one API gateway, which authenticates the token, applies rate limits, routes requests by path to the users, orders and catalogue services, and for the home screen fans out to several services in parallel and returns one combined response](/diagrams/system-design/api-gateway.svg)

Typical responsibilities:

- **Routing** `/orders/*` to the orders service, `/users/*` to users, hiding the internal layout from clients.
- **Authentication:** verify the token once at the edge and pass the user's identity to services in a trusted header. Services still check authorisation for their own data.
- **Rate limiting and quotas** per user or API key; see [rate limiting](/learn/system-design/rate-limiting).
- **Request aggregation:** one client call fans out to several services and returns one combined response.
- **TLS termination, compression, caching** of public responses.
- **Versioning and transformation:** keep `/v1` working while services move on.
- **Observability:** one place to log, measure and start a trace for every request.

Examples: Amazon API Gateway, Kong, Apigee, Azure API Management, Envoy-based gateways, Traefik and NGINX.

## Risks

- **A single point of failure and a bottleneck.** Run it as a horizontally scaled, multi-zone fleet behind a [load balancer](/learn/system-design/load-balancers), like any critical tier.
- **Extra latency** of a hop, small but real.
- **The gateway becomes a monolith.** If business logic creeps in ("apply the discount here"), every team waits on the gateway team. Keep the gateway to cross-cutting concerns; business logic belongs in services.

## Backends for frontends

A web dashboard wants rich, nested data; a phone on a slow network wants a small, flat payload; a smart TV wants something else again. One general API ends up either too chatty for mobile or too heavy for everyone. The **backend-for-frontend** (BFF) pattern gives each kind of client its own thin backend, owned by that client's team:

| | One general API | One BFF per client |
|---|---|---|
| Payload shape | One size for everyone | Exactly what each screen needs |
| Who changes it | A central API team | The client's own team |
| Round trips from the client | Often several | Usually one per screen |
| Duplication | None | Some shared logic across BFFs |

A BFF calls services, aggregates and reshapes the results, and nothing else. GraphQL is a popular way to build one, since each client asks for exactly the fields it needs; [API design](/learn/system-design/api-design) compares REST, GraphQL and gRPC.

## Questions interviewers ask

1. **What does an API gateway do?** Gives clients one entry point and handles routing, authentication, rate limiting, aggregation and observability for all services.
2. **Isn't the gateway a single point of failure?** Yes, unless it runs as a scaled, multi-zone fleet behind a load balancer.
3. **What shouldn't go in a gateway?** Business logic; it turns the gateway into a shared bottleneck that every team must change.
4. **What is a backend for frontend?** A thin backend per client type that aggregates and shapes data for that client's screens.
5. **API gateway versus load balancer?** A load balancer spreads traffic across servers; a gateway also understands APIs, users and keys, and routes across different services.
