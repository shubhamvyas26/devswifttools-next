---
title: Load balancers
summary: >-
  What a load balancer does in a system design: spreading traffic,
  health checks, layer 4 versus layer 7, routing algorithms, sticky
  sessions, TLS termination, and how to keep the load balancer itself
  from being the single point of failure.
status: published
updated: '2026-12-07'
level: beginner
---
## Two servers, one of them dead

A small shop ran two app servers behind a load balancer configured for plain round robin, with no health checks. One server ran out of disk and started answering every request with `500`. The load balancer kept sending it exactly half the traffic, so half of all checkouts failed for three hours, while the healthy server sat at 30% CPU. A health check that called `/healthz` every five seconds would have removed the broken server in fifteen.

A load balancer is the front door that spreads requests across servers. Its most important job is **not sending traffic to servers that can't handle it**.

## What it does

![Flowchart: clients connect to a load balancer that runs health checks every five seconds against three app servers; two healthy servers receive traffic, and the third, which failed three checks in a row, is taken out of rotation until it passes again](/diagrams/system-design/lb-health.svg)

- **Spreads load** so no server is overwhelmed, and lets you add servers to handle more traffic.
- **Health-checks** every server and stops sending traffic to those that fail.
- **Hides the servers.** Clients know one address; you can add, remove and replace servers behind it. This is what makes rolling deploys and autoscaling possible.
- **Terminates TLS**, so certificates live in one place and app servers don't spend CPU on handshakes.

## Layer 4 or layer 7

| | Layer 4 (transport) | Layer 7 (application) |
|---|---|---|
| Sees | IP addresses and ports | The full HTTP request: path, headers, cookies |
| Routes by | Connection | Request (so one connection's requests can go to different servers) |
| Speed | Very fast, millions of connections | More CPU per request |
| Can do | Forward TCP/UDP of any protocol | Path routing, retries, header rewrites, caching, auth, rate limits |
| Examples | AWS NLB, Google's Maglev, HAProxy in TCP mode | AWS ALB, NGINX, Envoy, HAProxy in HTTP mode |

Large systems use both: a layer 4 balancer at the edge spreading connections across a fleet of layer 7 proxies, which route requests to services. The [OSI model lesson](/learn/system-design/osi-model) explains the layer numbers.

## Picking a server

| Algorithm | How it picks | Good when |
|---|---|---|
| Round robin | Next in turn | Servers are identical and requests cost about the same |
| Weighted round robin | In turn, more often for bigger servers | Mixed server sizes, or sending 5% to a canary |
| Least connections | Fewest open connections | Requests vary a lot in length, like WebSockets or uploads |
| Least response time | Fastest recently, fewest active | Servers differ in speed |
| Hash (IP, user ID, URL) | Same key always goes to the same server | Caches on each server, or per-user state |
| Power of two choices | Pick two at random, take the less busy | Many balancers without shared state; near-optimal and cheap |

Hash-based routing remaps most keys when a server is added or removed unless you use [consistent hashing](/learn/system-design/consistent-hashing). The [load balancing deep dive](/learn/distributed-systems/load-balancing) has runnable code for power of two choices.

## Sticky sessions

**Sticky sessions** send all of one user's requests to the same server, usually with a cookie. They make in-memory sessions work, but they cause uneven load, and when the server dies its users are logged out. The better fix is a **stateless** app tier: keep sessions in Redis or a signed cookie, so any server can handle any request. Then stickiness becomes an optimisation, not a requirement.

## The load balancer is a single point of failure

If everything goes through one load balancer, that box is now the thing most likely to take you down. The options:

- **Active-passive pair** sharing a floating IP: the standby takes the address over when heartbeats stop.
- **Active-active** with DNS returning several load balancer addresses, or anycast announcing one address from several machines.
- **Managed cloud load balancers** are already spread across availability zones. Put targets in at least two zones too.

## Also worth knowing

- **Connection draining:** when removing a server, stop sending new requests but let current ones finish.
- **Slow start:** ramp traffic up gradually to a newly added server so its caches warm.
- **Retries at the balancer** hide one bad server but can multiply load during an outage. Retry only idempotent requests, with a budget.
- **DNS load balancing** spreads traffic across regions, not servers. It can't see health quickly because answers are cached; see [DNS](/learn/system-design/dns).

## Questions interviewers ask

1. **How does a load balancer know a server is down?** Active health checks on an endpoint, removing the server after several failures in a row and adding it back after several passes.
2. **Layer 4 or layer 7: which would you use?** Layer 7 for HTTP services that need path routing, retries or auth; layer 4 for raw throughput or non-HTTP protocols.
3. **Why avoid sticky sessions?** They unbalance load and lose sessions when a server dies; keep session state in a shared store instead.
4. **Isn't the load balancer a single point of failure?** Yes, unless it's run as a redundant pair or cluster across zones with a floating IP, anycast or several DNS answers.
5. **Which algorithm for long-lived WebSocket connections?** Least connections, because round robin ignores that some servers hold many more long connections.
