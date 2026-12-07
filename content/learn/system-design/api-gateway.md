---
title: API gateway
summary: >-
  What an API gateway is and why systems built from many services need
  one, the features gateways provide, their advantages and risks, the
  backend-for-frontend pattern and when to use it, and common gateway
  products.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## One backend per user experience

Sam Newman describes a problem he saw at more than one company. A single general-purpose API backend served a website and mobile apps, and it served none of them well: each client wanted data in a different shape, and every change went through the one team that owned the backend. The fix he saw "in use at both REA and SoundCloud is that rather than have a general-purpose API backend, instead you have one backend per user experience - or as (ex-SoundClouder) Phil Calçado called it a Backend For Frontend (BFF)" ([Sam Newman, *Backends For Frontends*](https://samnewman.io/patterns/architectural/bff/)).

That idea, a layer between clients and the services behind them, shaped to what clients need, is what an API gateway provides in general, and what a BFF provides per client.

## What an API gateway is

An API gateway is a tool that sits between clients and a collection of backend services. It's a single entry point to the system: it hides how the system is built inside, and gives clients an API suited to them. It also handles work every request needs, such as authentication, monitoring, load balancing, caching, throttling and logging.

![Flowchart: web and mobile clients call one API gateway, which authenticates the token, applies rate limits, routes requests by path to the users, orders and catalogue services, and for the home screen fans out to several services in parallel and returns one combined response](/diagrams/prep/api-gateway/gateway.svg)

## Why we need one

The APIs that [microservices](/learn/system-design/monoliths-and-microservices) provide are usually fine-grained: each covers one small capability. A client screen, though, usually needs data from several of them. Without a gateway, the client calls each service itself: more round trips, more code in every client, and every service exposed to the internet. A gateway gives every client one entry point, and can combine several services' answers into one response.

## Features

- Authentication and authorisation
- [Service discovery](/learn/system-design/service-discovery), to find the services it routes to
- Acting as a [reverse proxy](/learn/system-design/proxies)
- [Caching](/learn/system-design/caching-strategies)
- Security, such as TLS termination and request validation
- Retries and [circuit breaking](/learn/system-design/circuit-breakers)
- [Load balancing](/learn/system-design/load-balancers)
- Logging and tracing
- API composition: calling several services and combining the results
- [Rate limiting](/learn/system-design/rate-limiting) and throttling
- Versioning
- Routing requests to services by path, header or method
- Allowing or blocking IP addresses

## Advantages

- Hides the internal structure of the system from clients.
- One central view of the whole API.
- Simpler client code.
- One place for monitoring, analytics and tracing.

## Disadvantages

- **A possible single point of failure.** Run it as a horizontally scaled fleet across several zones behind a [load balancer](/learn/system-design/load-balancers), like any critical tier.
- **Performance:** one more network hop on every request.
- **A possible bottleneck** if it isn't scaled properly.
- **Configuration can be complex.**
- **It can become a monolith.** If business logic creeps in ("apply the discount here"), every team waits on the gateway team. Keep the gateway to concerns every request shares; business logic belongs in services.

## The backend-for-frontend pattern

In the backend-for-frontend (BFF) pattern, each kind of client gets its own backend, so one general-purpose backend doesn't have to be customised for every interface. As above, the pattern was named at SoundCloud and described by Sam Newman.

The data services return is often not in the format, or not filtered the way, a client needs. Without a BFF, each client reformats it. A BFF moves that logic into a thin layer owned by the client's team: it fetches the data from the right services, shapes it, and sends it to the client. A web dashboard gets rich, nested data; a phone on a slow network gets a small, flat payload.

| | One general API | One BFF per client |
|---|---|---|
| Payload shape | One size for everyone | Exactly what each screen needs |
| Who changes it | A central API team | The client's own team |
| Round trips from the client | Often several | Usually one per screen |
| Duplication | None | Some logic repeated across BFFs |

[GraphQL](/learn/system-design/api-design) works well for a BFF, since each client asks for exactly the fields it needs.

### When to use it

- Maintaining one shared, general-purpose backend takes significant development effort.
- You want to optimise the backend for one specific client's needs.
- A general-purpose backend keeps being customised to serve several interfaces.

## Examples

- [Amazon API Gateway](https://aws.amazon.com/api-gateway/)
- [Apigee](https://cloud.google.com/apigee)
- [Azure API Management](https://azure.microsoft.com/products/api-management)
- [Kong Gateway](https://konghq.com/products/kong-gateway)

## Questions interviewers ask

1. **What does an API gateway do?** It's the single entry point: authentication, routing, rate limiting, and combining results from several services.
2. **Isn't the gateway a single point of failure?** Only if you run one; run a scaled fleet across zones.
3. **What's a BFF, and why have one?** A backend per kind of client, owned by that client's team, so each gets exactly the data it needs.
4. **Should business logic go in the gateway?** No: it makes every team depend on the gateway team.

## Sources

- Sam Newman, [Backends For Frontends](https://samnewman.io/patterns/architectural/bff/)
