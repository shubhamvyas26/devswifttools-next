---
title: DNS
summary: >-
  How a name becomes an address: resolvers, root, TLD and authoritative
  servers, query and record types, zones, caching and TTLs, reverse
  lookups, and how DNS is used to steer traffic, with measured lookup
  times and a real outage.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: beginner
---
## The day facebook.com had no address

On 4 October 2021, Facebook disappeared from the internet. Its servers were still running, and so were the DNS servers that hold the answer to "what is the address of facebook.com?". But during routine maintenance, a command "unintentionally took down all the connections in our backbone network", and the DNS servers were built to stop announcing their own routes to the internet when they lost contact with Facebook's data centres. They did exactly that. In Facebook's words, "our DNS servers became unreachable even though they were still operational. This made it impossible for the rest of the internet to find our servers" ([Facebook's write-up](https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/)).

![Sequence diagram: Facebook's nameservers are still running but their BGP routes were withdrawn; a browser asks a recursive resolver for facebook.com, the resolver's query to Facebook's nameservers fails with no route, the resolver returns no answer, and without an address the browser has nothing to connect to](/diagrams/prep/dns/outage.svg)

Every other part of Facebook could have been healthy and it wouldn't have mattered. Without a name lookup, nothing reaches anything.

## How DNS works

Computers on the internet find each other by [IP address](/learn/system-design/ip-addresses), a number like `203.0.113.10`. People use names like `shop.example.com`. The Domain Name System, DNS, turns names into addresses. It's a hierarchical and decentralized system: no single server knows every name ([RFC 1034](https://www.rfc-editor.org/rfc/rfc1034)).

The first picture most people have is a phone book: one big lookup table that every browser asks each time. That would be simple, and it can't work at internet scale; no single table could take every lookup from every device. What DNS does instead is split the namespace into a tree, give each branch to whoever owns it, and let every answer be copied and reused for a stated time. Every record carries a TTL, "the time interval that the resource record may be cached before the source of the information should again be consulted" ([RFC 1035, section 3.2.1](https://www.rfc-editor.org/rfc/rfc1035)). DNS is really a distributed cache, and the servers that own each name are only asked when the copies run out.

That one idea explains most of this lesson: why lookups are usually fast, why changes are slow to spread, and why an outage like Facebook's lasts as long as it does.

![Sequence diagram: the browser asks the recursive resolver for shop.example.com; the resolver asks a root server, which refers it to the .com servers; the .com server refers it to example.com's nameservers; the nameserver returns the A record 203.0.113.10 with a TTL of 300 seconds; the resolver caches it and answers the browser, and lookups in the next 300 seconds come from the cache](/diagrams/prep/dns/lookup.svg)

A full lookup, when nothing is cached, goes like this:

1. You type `shop.example.com` into a browser. The question goes to a **DNS resolver**.
2. The resolver asks a **root server**.
3. The root server replies with the addresses of the servers for the top-level domain, `.com`.
4. The resolver asks a `.com` server.
5. The `.com` server replies with the addresses of `example.com`'s own nameservers.
6. The resolver asks one of those nameservers.
7. The nameserver returns the IP address for `shop.example.com`.
8. The resolver returns the address to the browser, which can now connect to it.

You can watch the walk yourself; `+trace` makes `dig` do the resolver's job step by step:

```bash
# Walk the tree from the root, as a resolver would
dig +trace shop.example.com

# Ask a public resolver; the number after the name in the answer is the TTL left
dig @1.1.1.1 example.com
```

Run the second command twice a few seconds apart and the TTL in the answer goes down: the resolver is counting its cached copy down to zero.

## Server types

### DNS resolver

The resolver, also called a recursive resolver, is the first stop for every query. It answers from its cache if it can, and otherwise walks the tree for you, as above. Your internet provider runs one, and there are public ones such as Cloudflare's [`1.1.1.1`](https://developers.cloudflare.com/1.1.1.1/faq/) and Google's [`8.8.8.8`](https://developers.google.com/speed/public-dns).

### DNS root server

The root servers know which servers are responsible for each top-level domain (`.com`, `.net`, `.org` and the rest). There are 13 root server names, operated by 12 independent organisations, and as of 7 December 2026 they were answered by 2,058 operational instances around the world ([root-servers.org](https://root-servers.org/)). The copies share their addresses through IP anycast ([RFC 7094](https://www.rfc-editor.org/rfc/rfc7094)), so a resolver's query reaches whichever copy routing considers closest. A resolver is set up with a "root hints" file holding the root servers' names and addresses, so it always knows where to start ([IANA](https://www.iana.org/domains/root/files)). The content they serve, the root zone, is managed by IANA, which assigns the managers for each top-level domain ([IANA](https://www.iana.org/domains/root)). That's a correction to a common summary which says ICANN oversees the root servers themselves. IANA's functions are performed by an affiliate of ICANN ([IANA](https://www.iana.org/about)), and they cover the root zone's contents; the servers belong to their 12 operators.

### TLD nameserver

A top-level domain nameserver holds the delegations for every domain under one ending: which nameservers to ask for each name ending in `.com`, say. Top-level domains come in two main groups: generic ones such as `.com`, `.org`, `.net`, `.edu` and `.gov`, and country-code ones such as `.uk`, `.us`, `.jp` and `.in`. IANA records who manages each one and which nameservers serve it ([IANA root zone database](https://www.iana.org/domains/root/db)); the manager, the domain's registry, is responsible for those servers.

### Authoritative DNS server

The authoritative nameserver holds the actual records for a domain and gives the final answer. For a name with an `A` record, that's the IP address. For a name with a `CNAME` record, it's another name, and the resolver has to start a new lookup for that one. If the name doesn't exist, the answer is `NXDOMAIN`, the code for "the domain name referenced in the query does not exist" ([RFC 9499](https://www.rfc-editor.org/rfc/rfc9499)).

## Query types

DNS has two kinds of query, told apart by a single bit in the request, Recursion Desired ([RFC 9499](https://www.rfc-editor.org/rfc/rfc9499)):

- A **recursive query** sets the bit. It asks the server to find the full answer, doing whatever lookups it needs. Your computer sends recursive queries to its resolver.
- A **non-recursive query** leaves it unset. The server answers only from what it already has: the answer, an error, or a referral to servers closer to the answer ([RFC 1034, section 4.3.1](https://www.rfc-editor.org/rfc/rfc1034)). Root, TLD and authoritative servers answer queries this way.

**Iterative** resolution is what a resolver does with those referrals: it asks the root, follows the referral to `.com`, follows that to the domain's nameservers, and so on, one non-recursive query at a time. Some descriptions define a non-recursive query as "one the resolver already knows the answer to". That isn't how the standard uses the term: non-recursive means the server won't go and look, not that it knows.

## Record types

A domain's records live on its authoritative nameservers. These are the ones you'll meet most:

| Record | Holds | Defined in |
|---|---|---|
| `A` | An IPv4 address | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| `AAAA` | An IPv6 address | [RFC 3596](https://www.rfc-editor.org/rfc/rfc3596) |
| `CNAME` | Another name to look up instead; holds no address itself | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| `MX` | The mail servers for the domain, with priorities | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| `TXT` | Free text, used for email security such as SPF ([RFC 7208](https://www.rfc-editor.org/rfc/rfc7208)) and for proving you own a domain | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| `NS` | The nameservers for a domain or subdomain | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| `SOA` | Start of authority: administrative details of the zone | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| `SRV` | The host and port for a named service | [RFC 2782](https://www.rfc-editor.org/rfc/rfc2782) |
| `PTR` | A name for an address, used in reverse lookups | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| `CERT` | A certificate | [RFC 4398](https://www.rfc-editor.org/rfc/rfc4398) |
| `CAA` | Which certificate authorities may issue certificates for the domain | [RFC 8659](https://www.rfc-editor.org/rfc/rfc8659) |

A `CNAME` can't be used at the bare domain, `example.com` itself. Some DNS providers offer their own record type to fill the gap; Route 53's is the alias record, which it describes as a Route 53–specific extension to DNS ([AWS docs](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html)).

## Subdomains

A subdomain is a further part added in front of a domain name, used to split a site into sections. In `blog.example.com`, `blog` is the subdomain, `example` is the domain and `com` is the top-level domain. `support.example.com` and `careers.example.com` work the same way. Each is just another node in the name tree ([RFC 1034](https://www.rfc-editor.org/rfc/rfc1034)), and the owner of `example.com` can create as many as it likes.

## DNS zones

A zone is the part of the name tree that one party is responsible for. The tree is cut into zones at the points where responsibility is handed on ([RFC 1034, section 4.2](https://www.rfc-editor.org/rfc/rfc1034)): `.com` is one zone, `example.com` is another, and the owner could hand `eu.example.com` to a different team or provider as a third, by adding `NS` records for it.

A zone's records are often kept in a text file in the standard format, a master file, which people usually call a zone file ([RFC 9499](https://www.rfc-editor.org/rfc/rfc9499)). The file is a way to store the records; it isn't the records themselves.

## DNS caching

Every answer can be cached by the resolver, and by any cache closer to you that your system keeps, each for up to the record's TTL. As the cached copy ages its TTL counts down, and when it reaches zero the copy is dropped and the next query goes back to the source. Answers that say a name doesn't exist are cached too ([RFC 2308](https://www.rfc-editor.org/rfc/rfc2308)).

How much does the cache save? It depends entirely on how far the domain's own nameservers are from the resolver. This script asks Cloudflare's resolver for a random, never-before-asked name under a domain, which forces the resolver to go to that domain's nameservers, then asks for the same name again, which the resolver answers from its cache:

```bash
python3 - example.com wikipedia.org bbc.co.uk <<'EOF'
import socket, struct, time, statistics, secrets, sys
def query(name):  # DNS query for an A record, recursion desired
    q = struct.pack(">HHHHHH", secrets.randbits(16), 0x0100, 1, 0, 0, 0)
    for part in name.split("."): q += bytes([len(part)]) + part.encode()
    return q + b"\x00" + struct.pack(">HH", 1, 1)
def ask(name, server=("1.1.1.1", 53)):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.settimeout(5)
    t = time.perf_counter(); s.sendto(query(name), server); s.recvfrom(512)
    d = (time.perf_counter() - t) * 1000; s.close(); return d
for zone in sys.argv[1:]:
    miss, hit = [], []
    for _ in range(15):
        name = f"{secrets.token_hex(6)}.{zone}"  # a name nobody has asked for yet
        miss.append(ask(name))  # the resolver must ask the zone's own nameservers
        hit.append(ask(name))   # the same name again: answered from the resolver's cache
    print(f"{zone:16s} not cached {statistics.median(miss):6.1f} ms   cached {statistics.median(hit):5.1f} ms")
EOF
```

On a MacBook (Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3) on a home connection, 7 December 2026, median of 15 pairs per domain, two batches:

| Domain | Its nameservers | Not cached | Cached |
|---|---|---|---|
| `example.com` | Cloudflare's | 9.2 to 9.3 ms | 6.7 to 6.9 ms |
| `bbc.co.uk` | the BBC's own | 58.2 to 60.0 ms | 7.1 to 8.2 ms |
| `wikipedia.org` | Wikimedia's own | 117.7 to 119.8 ms | 6.7 to 7.4 ms |

A cached answer cost the same for all three, about 7 ms, which is the trip to the resolver. An uncached one cost that plus the trip from the resolver to the domain's nameservers: almost nothing when they're on the same network as the resolver, as with `example.com`, and over 100 ms when they're far away. Your numbers will depend on where you are; the shape shouldn't.

The same cache is what makes DNS changes slow. When you change a record, every resolver that already has the old answer keeps using it until its TTL runs out. The usual way to plan a move is to lower the TTL well before the change, by at least the old TTL, so that by the time you switch, every cached copy is short-lived.

## Reverse DNS

A reverse lookup goes the other way: from an IP address to a name. It uses `PTR` records kept under a special domain, `in-addr.arpa` for IPv4, where the address is written backwards ([RFC 1035, section 3.5](https://www.rfc-editor.org/rfc/rfc1035)). If there's no `PTR` record for an address, the reverse lookup fails.

Mail servers are the main users. Gmail, for example, requires that the IP addresses sending it mail have valid forward and reverse DNS records ([Google's sender guidelines](https://support.google.com/a/answer/81126?hl=en)), as one of its checks against spam. Outside email, reverse lookups are mostly used in logs and diagnostics.

```bash
# Reverse lookup: the name behind Cloudflare's resolver address
dig -x 1.1.1.1 +short
```

## DNS as a traffic tool

Managed DNS services can give different answers depending on who's asking. Route 53, for example, supports weighted, latency-based, geolocation and failover routing ([AWS routing policies](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html)): send 10% of lookups to a new region, send each user to the nearest region, or stop returning an address whose health check fails.

These are coarse tools, and the cache is why. A resolver that got an answer keeps using it for the TTL, so failover only takes effect as copies expire. And the authoritative server sees the resolver's address, not the user's, so by default it picks per resolver, not per user. Some resolvers send part of the user's address along, an extension called EDNS Client Subnet ([RFC 7871](https://www.rfc-editor.org/rfc/rfc7871)), and Route 53 uses it to estimate the user's location when the resolver supports it ([AWS docs](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-edns0.html)); without it, everyone behind one resolver gets the same answer. Use DNS to pick a region and a [load balancer](/learn/system-design/load-balancers) inside the region to pick a server.

## Examples

Widely used managed DNS services:

- [Amazon Route 53](https://aws.amazon.com/route53/)
- [Cloudflare DNS](https://www.cloudflare.com/application-services/products/dns/)
- [Google Cloud DNS](https://cloud.google.com/dns)
- [Azure DNS](https://azure.microsoft.com/products/dns)
- [IBM NS1 Connect](https://www.ibm.com/products/ns1-connect)

## Where DNS still breaks

- **Your nameservers can't be reached.** That's the Facebook outage: the records were fine and the servers were running, but no resolver could reach them. Cached answers keep working until they expire, then lookups start failing. Some resolvers can keep serving expired answers when the authoritative servers can't be reached, a technique called serve-stale ([RFC 8767](https://www.rfc-editor.org/rfc/rfc8767)), but you can't count on every resolver doing it.
- **A change spreads slowly.** Covered above: plan for the old TTL, and keep the old servers up until traffic to them stops.
- **Lookups inside your own system add up.** A service that resolves a name on every outgoing call, with no caching, pays the lookup each time, as the table above shows. Cache in the client, and respect the TTL so that failover still works.

## Questions interviewers ask

1. **Walk through what happens when you type a URL, up to the IP address.** The browser asks a recursive resolver, which answers from its cache or walks root, TLD and authoritative servers, then caches the result for the TTL.
2. **What's the difference between a recursive and a non-recursive query?** A recursive query asks the server to find the full answer; a non-recursive one gets only what the server already has: an answer, an error or a referral.
3. **You need to move a site to new servers. What do you do with DNS?** Lower the TTL ahead of time by at least the old TTL, switch the record, and keep the old servers running until their traffic stops.
4. **CNAME versus A record?** An A record holds an address; a CNAME points to another name to look up, and can't be used at the bare domain.
5. **Why isn't DNS enough for failover on its own?** Cached answers keep pointing at the old address until their TTL runs out.

## Sources

- Facebook Engineering, [More details about the October 4 outage](https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/)
- [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034) and [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035), DNS concepts and specification
- [RFC 9499](https://www.rfc-editor.org/rfc/rfc9499), DNS terminology
- [RFC 2308](https://www.rfc-editor.org/rfc/rfc2308), negative caching
- [RFC 8767](https://www.rfc-editor.org/rfc/rfc8767), serving stale data
- [RFC 3596](https://www.rfc-editor.org/rfc/rfc3596) AAAA, [RFC 2782](https://www.rfc-editor.org/rfc/rfc2782) SRV, [RFC 4398](https://www.rfc-editor.org/rfc/rfc4398) CERT, [RFC 8659](https://www.rfc-editor.org/rfc/rfc8659) CAA, [RFC 7208](https://www.rfc-editor.org/rfc/rfc7208) SPF
- [root-servers.org](https://root-servers.org/), root server operators and instances, and [RFC 7094](https://www.rfc-editor.org/rfc/rfc7094), IP anycast and its use by the root servers
- [RFC 7871](https://www.rfc-editor.org/rfc/rfc7871), EDNS Client Subnet, and AWS, [how Route 53 uses it](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-edns0.html)
- [IANA](https://www.iana.org/about), who performs the IANA functions; Cloudflare [1.1.1.1](https://developers.cloudflare.com/1.1.1.1/faq/) and [Google Public DNS](https://developers.google.com/speed/public-dns)
- IANA, [root zone management](https://www.iana.org/domains/root), [root zone database](https://www.iana.org/domains/root/db) and [root hints file](https://www.iana.org/domains/root/files)
- Google, [email sender guidelines](https://support.google.com/a/answer/81126?hl=en)
- AWS Route 53, [routing policies](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html) and [alias records](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html)
- Measurement: the script above, Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3, 7 December 2026
