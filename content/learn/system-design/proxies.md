---
title: Forward and reverse proxies
summary: >-
  A proxy sits between client and server. What a forward proxy does for
  clients, what a reverse proxy does for servers, how a reverse proxy
  differs from a load balancer and an API gateway, and the headers and
  failure modes that come with them.
status: published
updated: '2026-12-07'
level: beginner
---
## The server that thought everyone was the same person

A team put NGINX in front of their app to handle TLS. The next morning, the login rate limiter locked out every user in the country. The app was limiting failed logins per IP address, and now every request arrived from one IP: NGINX's. The fix was to have NGINX pass the original address in `X-Forwarded-For`, and to make the app read that header only when the request came from NGINX.

A proxy is any server that forwards requests on someone else's behalf. Which side it works for decides what it's for.

## Two kinds

![Two diagrams: a forward proxy sits next to a group of clients and sends their requests out to many websites on their behalf, so the websites see the proxy; a reverse proxy sits in front of a group of servers and receives requests from many clients, so the clients see only the proxy](/diagrams/system-design/proxy-kinds.svg)

**A forward proxy works for clients.** Machines in an office or a build cluster send their outbound traffic through it. Uses:

- filtering and logging what employees or servers may reach;
- giving a fleet one outbound address that partners can allow-list;
- caching downloads (package mirrors);
- hiding the client's address (VPNs and anonymising proxies are forward proxies).

**A reverse proxy works for servers.** Clients think they're talking to the website; they're talking to the proxy, which passes requests to servers behind it. Uses:

- terminating TLS in one place;
- spreading load across servers;
- caching responses and compressing them;
- hiding and protecting the servers: only the proxy is exposed, and it can absorb slow clients and malformed requests;
- routing paths to different services (`/api` to one, `/static` to another).

NGINX, HAProxy, Envoy, Traefik and Caddy are all commonly used as reverse proxies. CDNs are huge reverse proxies.

## Reverse proxy, load balancer, API gateway

The names overlap because the products do.

| | Main job | Useful with one server? |
|---|---|---|
| Reverse proxy | Stand in front of servers: TLS, caching, compression, routing | Yes |
| Load balancer | Spread traffic across many servers and drop unhealthy ones | No |
| API gateway | A reverse proxy for APIs, plus auth, rate limits, API keys, request shaping | Yes |

A load balancer is a reverse proxy whose main job is distribution. An [API gateway](/learn/system-design/api-gateway) is a reverse proxy with API-management features. In a diagram, name the job you need, not the product.

## Things that go wrong

- **Lost client information.** Pass `X-Forwarded-For`, `X-Forwarded-Proto` and `Host` (or the standard `Forwarded` header) and trust them only from your own proxy. Otherwise anyone can claim any IP.
- **A single point of failure.** One reverse proxy in front of everything needs a standby or a cluster, like any [load balancer](/learn/system-design/load-balancers).
- **Timeouts that don't line up.** If the proxy gives up after 60 seconds but the app keeps working for 90, the client retries and the work runs twice. Make proxy timeouts slightly longer than app timeouts, and make writes idempotent.
- **Buffer and body limits.** Default upload limits (1 MB in NGINX) surprise teams the first time someone uploads a photo.

## Questions interviewers ask

1. **Forward versus reverse proxy, in one sentence?** A forward proxy acts for clients going out; a reverse proxy acts for servers taking requests in.
2. **Is a load balancer a reverse proxy?** Yes, one whose main job is spreading traffic across servers and skipping unhealthy ones.
3. **Why would you put a reverse proxy in front of a single server?** For TLS termination, caching, compression, buffering slow clients and hiding the server.
4. **How does the app learn the client's IP behind a proxy?** From `X-Forwarded-For` or `Forwarded`, read only when the request came from a trusted proxy.
5. **Why does a company route outbound traffic through a forward proxy?** To control and log what servers may reach and to present one allow-listable address.
