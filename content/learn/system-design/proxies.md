---
title: Proxies
summary: >-
  What a proxy is and the two kinds: forward proxies that act for
  clients and reverse proxies that act for servers, what each is used
  for, how a reverse proxy differs from a load balancer, and what goes
  wrong when one sits in front of everything.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## When the proxy in front of millions of sites leaked memory

In February 2017, Cloudflare found that a bug in the HTML parser running on its reverse proxies had been sending stray pieces of server memory inside some web pages. Because those proxies sat in front of a huge number of sites, one site's response could carry fragments of another's traffic. Cloudflare's report says the bug "was serious because the leaked memory could contain private information and because it had been cached by search engines" ([Cloudflare's incident report](https://blog.cloudflare.com/incident-report-on-memory-leak-caused-by-cloudflare-parser-bug/)). Cloudflare had an initial fix out in 47 minutes and was finished globally in under 7 hours.

A proxy sees, and can change, everything that passes through it. That's what makes it useful and what makes it dangerous.

## What a proxy is

A proxy server is a piece of hardware or software that sits between a client and a server. It receives requests and passes them on, and it can do things to them on the way: filter them, log them, or transform them, by adding or removing headers, encrypting or decrypting, or compressing.

There are two kinds, and they differ in whose side they're on.

![Two diagrams: a forward proxy sits next to a group of clients and sends their requests out to many websites on their behalf, so the websites see the proxy; a reverse proxy sits in front of a group of servers and receives requests from many clients, so the clients see only the proxy](/diagrams/prep/proxies/kinds.svg)

## Forward proxy

A forward proxy, often just called a proxy or web proxy, sits in front of a group of client machines. When those machines make requests to sites on the internet, the proxy makes the requests for them, as a middleman, and the sites see the proxy instead of the clients. HTTP's own definition: a proxy is "a message-forwarding agent that is chosen by the client" ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)).

Forward proxies are used to:

- **Block access** to certain content, as office and school networks do.
- **Reach content restricted by location**, by making requests from somewhere else.
- **Hide the client's address** from the sites it visits.
- **Get around other browsing restrictions.**

The anonymity has limits: the proxy itself sees everything you send through it, so you're trusting whoever runs it. And a proxy is one more server to set up, run and pay for.

## Reverse proxy

A reverse proxy sits in front of one or more web servers and receives the requests clients send to them. Clients talk to the reverse proxy and never to the servers behind it. HTTP calls this a gateway: "A 'gateway' (a.k.a. 'reverse proxy') is an intermediary that acts as an origin server for the outbound connection but translates received requests and forwards them inbound to another server or servers" ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)).

The difference is subtle but important. A forward proxy sits in front of clients and makes sure no server ever talks to them directly. A reverse proxy sits in front of servers and makes sure no client ever talks to them directly.

Reverse proxies are used for:

- **Security:** the servers' addresses stay hidden, and attacks hit the proxy first.
- **Caching:** the proxy keeps copies of responses, as RFC 9110 puts it, "accelerator" caching. A [CDN](/learn/system-design/cdn) is a reverse proxy spread across the world.
- **TLS:** the proxy handles encryption, so the servers behind it don't have to ([TLS](/learn/system-design/tls-and-mtls)).
- **Load balancing:** spreading requests across several servers ([load balancers](/learn/system-design/load-balancers)).
- **Scalability and flexibility:** servers can be added, removed or moved behind the proxy without clients noticing.

The costs: it's more to run, and a single reverse proxy is a single point of failure. Running several, with failover between them, adds more complexity again.

### The client's address

One thing every reverse proxy setup has to deal with: the servers behind it see every request coming from the proxy's address, not the client's. Proxies pass the real address on in a header, `X-Forwarded-For` or the standard `Forwarded` header ([RFC 7239](https://www.rfc-editor.org/rfc/rfc7239)). A server should only trust that header when it comes from its own proxy, because a client can send one too and claim any address it likes. The [IP addresses lesson](/learn/system-design/ip-addresses) covers this in more detail.

## Load balancer vs reverse proxy

Aren't they the same thing? Not quite. A load balancer only makes sense when there are several servers doing the same job: its purpose is to spread requests across them. A reverse proxy is useful even in front of a single server, for TLS, caching, compression or security. A reverse proxy can act as a load balancer, and most software load balancers (NGINX, HAProxy, Envoy) are reverse proxies that do load balancing; but load balancing is only one of the things a reverse proxy does. An [API gateway](/learn/system-design/api-gateway) is a reverse proxy with API-specific jobs added, such as authentication and rate limiting.

## Examples

- [NGINX](https://nginx.org/)
- [HAProxy](https://www.haproxy.org/)
- [Traefik](https://doc.traefik.io/traefik/)
- [Envoy](https://www.envoyproxy.io/)
- [Squid](https://www.squid-cache.org/), a forward proxy and cache

## Questions interviewers ask

1. **Forward proxy or reverse proxy: what's the difference?** A forward proxy acts for clients and hides them from servers; a reverse proxy acts for servers and hides them from clients.
2. **Is a load balancer a reverse proxy?** Usually, yes: a load balancer that works at layer 7 is a reverse proxy that spreads requests across servers. A reverse proxy is useful even with one server.
3. **How does a server behind a reverse proxy know the client's IP address?** From the `X-Forwarded-For` or `Forwarded` header, which it should trust only when it was set by its own proxy.
4. **Isn't the reverse proxy a single point of failure?** Yes, unless you run several behind a virtual IP or DNS, with failover.

## Sources

- Cloudflare, [Incident report on memory leak caused by Cloudflare parser bug](https://blog.cloudflare.com/incident-report-on-memory-leak-caused-by-cloudflare-parser-bug/)
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), HTTP semantics: proxies and gateways
- [RFC 7239](https://www.rfc-editor.org/rfc/rfc7239), the Forwarded header
