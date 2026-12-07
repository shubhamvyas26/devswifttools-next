---
title: DNS
summary: >-
  How a name becomes an address: resolvers, root, TLD and authoritative
  servers, caching and TTLs, the record types you'll configure, and how
  DNS is used for failover, geo-routing and load spreading, with its
  limits.
status: published
updated: '2026-12-07'
level: beginner
---
## The migration that took two days to finish

A team moved its site to a new load balancer and updated the DNS record at noon. Half the users reached the new servers within minutes. The other half kept hitting the old ones until the next afternoon, and the old servers had already been switched off. The record had a TTL of 86,400 seconds: one day. Every resolver that had looked the name up in the previous day was allowed to keep the old answer until its copy expired.

DNS is the internet's phone book, and it's a cached, distributed one. Most surprises come from forgetting the cache.

## What a lookup does

When your browser needs `shop.example.com`, it asks a **recursive resolver**, usually run by your ISP, your company or a public service such as `1.1.1.1` or `8.8.8.8`. If the resolver has a cached answer, it replies at once. If not, it walks the hierarchy:

![Sequence diagram: the browser asks the recursive resolver for shop.example.com; the resolver asks a root server, which refers it to the .com servers; the .com server refers it to example.com's authoritative nameservers; the authoritative server returns the A record 203.0.113.10 with a TTL of 300 seconds; the resolver caches it and answers the browser, and later lookups within five minutes come from the cache](/diagrams/system-design/dns-lookup.svg)

1. **Root servers** know who runs each top-level domain. There are 13 root server names, each served by hundreds of machines worldwide through anycast.
2. **TLD servers** (for `.com`, `.in`, `.org`) know which nameservers are authoritative for each domain under them.
3. **Authoritative nameservers** (Route 53, Cloudflare, your registrar's) hold the domain's actual records and give the final answer.

Every answer carries a **TTL**, and every layer caches: the resolver, the operating system and the browser. That's why DNS can answer billions of queries a day, and why changes are slow to spread.

## Records you'll actually configure

| Record | Holds | Example use |
|---|---|---|
| `A` | An IPv4 address | `api.example.com → 203.0.113.10` |
| `AAAA` | An IPv6 address | Same, for IPv6 clients |
| `CNAME` | Another name to look up instead | `www → shop.cdn-provider.net` |
| `ALIAS`/`ANAME` | A CNAME-like pointer allowed at the bare domain | `example.com →` a load balancer's name |
| `MX` | Mail servers, with priority | Where email for the domain goes |
| `TXT` | Free text | SPF, DKIM, domain-ownership proofs |
| `NS` | The domain's nameservers | Delegating a zone or subdomain |
| `SRV` | Host and port for a service | Some service-discovery systems |
| `CAA` | Which CAs may issue certificates | Stops other CAs issuing for you |
| `PTR` | Name for an address (reverse lookup) | Mail servers checking a sender |

## TTLs: the trade-off you control

- **Long TTLs** (hours) mean fewer lookups and faster page loads, and the site keeps resolving even if your DNS provider has an outage. Changes take that long to spread.
- **Short TTLs** (30 to 300 seconds) let you move traffic quickly, at the cost of more queries.

The migration trick: **lower the TTL a day before the change**, make the change, then raise it again. Some resolvers ignore very short TTLs, so never rely on DNS alone to move 100% of traffic instantly; keep the old servers up until traffic on them drops to nothing.

## DNS as a traffic tool

Managed DNS can answer differently depending on who asks:

- **Weighted** answers send, say, 10% of lookups to a new region.
- **Latency or geo routing** returns the closest region's address.
- **Failover** stops returning an address whose health check fails.

These are coarse. DNS can't see individual requests, cached answers keep going to a failed address until they expire, and many users share one resolver, so you steer resolvers, not people. Use DNS to pick a region and a load balancer inside the region to pick a server. See [load balancers](/learn/system-design/load-balancers).

## DNS failures that take systems down

- **Your DNS provider is down.** In 2016 a DDoS on the provider Dyn made many big sites unreachable. Large companies use two DNS providers.
- **Resolution inside your own system is slow.** Services that resolve a name on every request, with no caching, add latency and can overload internal DNS. Cache lookups in the client, and respect TTLs so failover still works.
- **An expired domain** takes everything with it. Turn on auto-renew and registry lock.

## Questions interviewers ask

1. **Walk through what happens when you type a URL, up to the IP address.** The browser asks a recursive resolver, which walks root, TLD and authoritative servers unless it has a cached answer, and caches the result for the TTL.
2. **You need to move a site to new servers with little disruption. What do you do with DNS?** Lower the TTL a day early, switch the record, keep the old servers running until their traffic stops, then raise the TTL.
3. **Why isn't DNS enough for failover on its own?** Cached answers keep pointing at the dead address until they expire, and some resolvers ignore short TTLs.
4. **CNAME versus A record?** An A record holds an address; a CNAME points to another name to look up, and can't be used at the bare domain, which is what ALIAS records are for.
5. **How do you make DNS itself highly available?** Anycast nameservers, a second DNS provider, sensible TTLs, and auto-renewal on the domain.
