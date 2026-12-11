---
title: 'DNS: how names become addresses'
summary: >-
  What happens between typing a name and getting an IP address, how caching
  and TTLs shape every change you make, which records matter, and how DNS
  over HTTPS changed who sees your lookups.
status: published
updated: '2026-12-11'
level: beginner
---

# DNS: how names become addresses

You move your API to a new server, update the DNS record, and test it. It works. An hour later, half your users are still hitting the old server, which you've already switched off. Support tickets pile up and you can't reproduce the problem from your desk.

DNS did exactly what it promised. The old record had a TTL of 86,400 seconds, so every resolver that looked it up yesterday is allowed to keep the old answer for a full day. Your machine looked it up fresh, so it saw the new one. DNS is a huge, distributed cache, and almost every DNS surprise is a caching surprise.

## The path of a lookup

When your browser needs `api.example.com`, it asks a **recursive resolver**: your ISP's, your company's, or a public one like 1.1.1.1 or 8.8.8.8. If the resolver has no cached answer, it walks down the tree of name servers:

![Sequence diagram: the browser asks the resolver for api.example.com; the resolver asks a root server, which refers it to the .com servers; the .com servers refer it to ns1.example.com; the example.com name server answers 93.184.215.14 with TTL 300, and the resolver returns that to the browser. The resolver caches every answer for its TTL](/diagrams/net-dns/resolve.svg)

- The **root servers** know where each top-level domain lives (`.com`, `.org`, `.dev`).
- The **TLD servers** know which name servers are responsible for `example.com`.
- The **authoritative name server** for `example.com`, often run by your DNS provider, holds the actual records and gives the answer.

Each answer carries a **TTL** (time to live) in seconds, and every cache along the way, the resolver, your OS and your browser, can keep it that long. That's why most lookups never leave the resolver: the root and `.com` referrals are cached for days, and popular names are almost always already there.

You can run the same walk yourself with `dig +trace api.example.com`, and see what your own resolver returns with `dig api.example.com`.

## The records you'll actually touch

![Flowchart: a domain example.com can have A and AAAA records for IPv4 and IPv6 addresses, CNAME for an alias to another name, MX for where mail goes, TXT for domain checks, SPF and DKIM, and HTTPS or SVCB records that advertise HTTP/3 and ECH keys](/diagrams/net-dns/records.svg)

- **A** and **AAAA**: the IPv4 and IPv6 addresses. Publish both if your server listens on both.
- **CNAME**: "this name is an alias for that name". You can't put a CNAME at the bare domain (`example.com`) because other records must live there. Providers offer ALIAS or "CNAME flattening" to get around that.
- **MX**: the mail servers for the domain.
- **TXT**: free text, used to prove you own a domain and for email checks (SPF, DKIM, DMARC).
- **NS**: which servers are authoritative for the zone.
- **HTTPS / SVCB** (RFC 9460): the newest one worth knowing. It tells the browser, before it connects, that the server supports HTTP/3 and gives it the key for Encrypted Client Hello. Cloudflare and other big providers publish it automatically, and current browsers use it.

## Changing records without an outage

The bug at the top has a simple fix, if you plan for it:

1. A day or two before the move, lower the record's TTL to something short, like 60 seconds.
2. Wait at least the old TTL, so every cache has picked up the short one.
3. Make the change. Within about a minute, everyone sees the new address.
4. Keep the old server running a little longer anyway, for clients that ignore TTLs.
5. Raise the TTL again once you're happy.

Short TTLs cost you more lookups, which is a small price. Very short TTLs everywhere make every page load wait on DNS, so keep them short only around changes and for records that fail over.

## Who sees your lookups

Classic DNS goes over UDP port 53 in plain text. Anyone on the path, such as a café's Wi-Fi or your ISP, can read and even change the answers. Two things changed that:

- **DNS over HTTPS (DoH)** and **DNS over TLS (DoT)** encrypt the lookup between you and the resolver. Firefox, Chrome, iOS, Android and Windows all support them, and many turn DoH on automatically when your resolver supports it.
- **DNSSEC** signs records, so a resolver can prove an answer really came from the domain's owner. It protects the answer's integrity, not its privacy, and it's still only partly deployed.

For a server, the practical lesson is that you no longer control which resolver your users use. Don't rely on split-horizon tricks that only work through your office resolver.

## Mistakes that bite

### Forgetting negative caching

A lookup for a name that doesn't exist yet is cached too, for the time set in the zone's SOA record. If you query a new subdomain before creating it, you may wait for that "doesn't exist" answer to expire.

### Treating DNS as a load balancer

Returning several A records spreads traffic roughly, but clients cache and choose in their own way, and a dead server stays in rotation until the TTL runs out. Put a real load balancer behind one name.

### Resolving once and never again

A long-running service that resolves a hostname at startup and keeps the IP forever will break when the address changes. Many runtimes cache lookups. Know your client's behaviour, especially in Java and in connection pools.

## Questions interviewers ask

- **What happens in a DNS lookup?** Browser and OS caches, then a recursive resolver, which, if it has nothing cached, asks the root, the TLD servers and finally the authoritative server.
- **What is a TTL, and why does it matter for migrations?** It's how long caches may keep an answer. Lower it well before a change so the switch takes effect quickly.
- **A record versus CNAME?** An A record maps a name to an address. A CNAME maps a name to another name, and can't sit at the zone apex.
- **Why is DNS mostly UDP?** A query and its answer each fit in one small packet, so a connection would only add a round trip. Large answers and zone transfers use TCP.
- **What does DoH protect, and what does DNSSEC protect?** DoH hides your lookups from the network path. DNSSEC proves the answer wasn't forged.
- **How does a browser learn a site supports HTTP/3 before connecting?** From the HTTPS DNS record, or from an Alt-Svc header on an earlier response.
