---
title: IP addresses
summary: >-
  What an IP address is, why IPv4 ran out and IPv6 exists, public versus
  private addresses and the NAT that joins them, static versus dynamic
  addresses, and the address facts that matter when you design a system.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## When 1.1.1.1 went somewhere else

On 27 June 2024, people on over 300 networks in 70 countries could not reach `1.1.1.1`, Cloudflare's public DNS resolver. Cloudflare's servers were fine. What had changed was a line in other people's routers. Another network, ELETRONET (AS267613), announced the route `1.1.1.1/32`, at least one large backbone provider accepted it, and traffic for that one address stopped arriving at Cloudflare ([Cloudflare's write-up](https://blog.cloudflare.com/cloudflare-1111-incident-on-june-27-2024/)).

How could a stranger's announcement beat Cloudflare's own? The answer is in what an IP address is, and it isn't the "phone number of a computer" that most explanations give.

## What the number is

Every device on a network has an address, and every packet carries two of them: where it's from and where it's going ([RFC 791](https://www.rfc-editor.org/rfc/rfc791)). Routers, the sorting offices of the internet, read the destination and pass the packet one hop closer. No router knows the whole route.

The first picture most people have is that an address names a machine, the way a phone number names a phone. It's a reasonable picture, and it's the one behind hard-coding a server's address in config or allow-listing a partner by address.

Now think about what a router would need to store for that picture to work: one entry for every machine on the internet, billions of them, updated every time one moves. No router can keep that. The engineers who designed today's addressing said as much: the growth of routing tables "beyond the ability of current software, hardware, and people to effectively manage" was one of the problems it was built to solve ([RFC 4632, section 2](https://www.rfc-editor.org/rfc/rfc4632)).

So a router stores **prefixes** instead: blocks of addresses, and for each block, which direction to send the packet. One entry covers every machine in a block that sits in the same place. An address has two parts: the **network prefix**, which says which block it belongs to, and the **host part**, which picks one machine inside it. `10.20.0.0/16` means "the first 16 bits are the prefix", so the block holds 2¹⁶ = 65,536 addresses. Cloud networks and their subnets are described in exactly this notation ([AWS VPC CIDR blocks](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html)).

When more than one prefix contains the destination, the router uses the **longest match**, the most specific route ([RFC 4632, section 5.1](https://www.rfc-editor.org/rfc/rfc4632)). That's the core of the opening incident. Cloudflare announced `1.1.1.0/24`, 256 addresses. ELETRONET announced `1.1.1.1/32`, one address. 32 matching bits beat 24. (A second network, AS262504, leaked a route for the /24 at the same time, which spread the damage; Cloudflare's write-up covers both.)

![Two flowcharts in the same layout. Before: a packet for 1.1.1.1 meets a router that knows only 1.1.1.0/24 and goes to Cloudflare. On 27 June 2024: the router knows both 1.1.1.0/24 and 1.1.1.1/32; the /32 matches 32 bits and wins, sending the packet to AS267613 where it is dropped, while the /24 path to Cloudflare matches only 24 bits and goes unused](/diagrams/prep/ip-addresses/prefix.svg)

Nothing changed at Cloudflare between the two pictures. One extra route appeared, and it won because it matched more bits, not because it belonged to the owner.

So an IP address is a location, not a name. It says where in the network a machine sits right now. The rest of this lesson follows from that: addresses change when machines move, NAT can rewrite them in flight, and a system should refer to its parts by name and look the address up.

You can watch your own machine make this decision:

```bash
# Which route does this machine use for 1.1.1.1? (Linux: ip route get 1.1.1.1)
route -n get 1.1.1.1

# The address your machine has on the local network (Linux: ip -4 addr)
ipconfig getifaddr en0

# The address the rest of the internet sees for you
curl -s https://checkip.amazonaws.com
```

On a home network the last two numbers differ. That's NAT, covered below.

## IPv4 and IPv6

| | IPv4 | IPv6 |
|---|---|---|
| Size | 32 bits ([RFC 791](https://www.rfc-editor.org/rfc/rfc791)) | 128 bits ([RFC 8200](https://www.rfc-editor.org/rfc/rfc8200)) |
| How many | 2³², about 4.3 billion | 2¹²⁸, about 3.4 × 10³⁸ |
| Written as | `203.0.113.7` | `2001:db8::7` |

The examples come from ranges reserved for documentation, so they never point at a real machine ([RFC 5737](https://www.rfc-editor.org/rfc/rfc5737), [RFC 3849](https://www.rfc-editor.org/rfc/rfc3849)).

IPv4 ran out. On 3 February 2011 the central pool that hands blocks to the regional registries was empty ([NRO announcement](https://www.nro.net/ipv4-free-pool-depleted/)), and on 25 November 2019 the European registry gave out its last free block ([RIPE NCC](https://www.ripe.net/publications/news/the-ripe-ncc-has-run-out-of-ipv4-addresses/)). Since then, getting IPv4 space means waiting for returned addresses or buying them from someone who has them. The internet kept growing on two things: private addresses with NAT, below, and IPv6, whose space is big enough to give every device a public address of its own.

IPv6 is older than its slow arrival suggests. The first specification was published in December 1995 ([RFC 1883](https://www.rfc-editor.org/rfc/rfc1883)), revised in December 1998 ([RFC 2460](https://www.rfc-editor.org/rfc/rfc2460)), and made a full Internet Standard in July 2017 ([RFC 8200](https://www.rfc-editor.org/rfc/rfc8200)). Rollout is still going on. Google publishes the share of its users who reach it over IPv6 ([Google IPv6 statistics](https://www.google.com/intl/en/ipv6/statistics.html)), which is a reasonable way to see how far it has got.

## Public and private addresses

Three IPv4 blocks are set aside for private networks and are never routed on the public internet: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16` ([RFC 1918](https://www.rfc-editor.org/rfc/rfc1918)). Your laptop at home and most servers inside a cloud network use them.

To reach the internet, a private machine goes through **NAT**, network address translation ([RFC 3022](https://www.rfc-editor.org/rfc/rfc3022)). The router rewrites the packet's source address to its own public one. But if the laptop and the phone both become `203.0.113.7`, how does the router know which of them a reply is for? It rewrites the **port** too, the number that picks a program on a machine, and writes the pair into a table. The RFC calls this NAPT, network address port translation, and it's what home routers do.

![Flowchart: a laptop at 192.168.1.20 port 51000 and a phone at 192.168.1.21 port 51000 send traffic to a home router whose table maps public port 40001 to the laptop and 40002 to the phone; both leave as 203.0.113.7, on ports 40001 and 40002; a reply arrives for 203.0.113.7 port 40002 and the router sends it to the phone](/diagrams/prep/ip-addresses/nat.svg)

Both devices happened to pick port 51000, so the address alone, or the port alone, can't tell them apart. The router's own port number can.

Each device keeps its own private address. What they share is the one public address the outside world sees. Internet providers do the same for whole customer bases, with a block reserved for it, `100.64.0.0/10` ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)).

The table is also NAT's cost. A reply can only find its way in if an outgoing packet created the entry first, so a machine behind NAT can't accept a connection that nobody inside started ([AWS NAT gateway docs](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html)). And the ports run out. An AWS NAT gateway supports up to 55,000 simultaneous connections from each of its addresses to each unique destination, where a destination means one IP address, port and protocol ([NAT gateway basics](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html)). A fleet of servers all calling one partner API on port 443 through one gateway shares a single 55,000 budget. The same page gives the fix: attach more addresses, up to 8 per gateway.

## Static and dynamic addresses

A **dynamic** address is leased, usually from a DHCP server, for a limited time; when the lease runs out the device may get a different one ([RFC 2131](https://www.rfc-editor.org/rfc/rfc2131)). In the cloud, AWS releases an instance's automatic public IPv4 address when you stop the instance and gives it a new one when it starts ([EC2 docs](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-instance-addressing.html)). A **static** address stays until you release it; AWS calls these Elastic IPs.

Use a static address only where something outside your control remembers the number: a partner's allow-list, a DNS record for a single server, a mail server. Everywhere else, refer to a service by name and let DNS or service discovery find where it is now. That's the location-not-name idea again.

## Addresses inside a system

This is where treating an address as an identity breaks in production.

- Many users share one address. A whole office, or a provider's customers behind its NAT, can arrive from one IP. Rate limiting purely by IP blocks innocent people, and one attacker can rotate through many addresses. Limit by account or API key where you can.
- Your servers' outgoing address isn't their private address. If a partner allow-lists you, give them the public address of your NAT gateway, which on AWS is an Elastic IP attached when the gateway is created ([NAT gateways](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html)), not the changing addresses of your servers.
- Behind a load balancer, your server sees the balancer's address. The original client address travels in a header, `X-Forwarded-For` or the standard `Forwarded` ([RFC 7239](https://www.rfc-editor.org/rfc/rfc7239)), or in the [PROXY protocol](https://www.haproxy.org/download/2.9/doc/proxy-protocol.txt). The RFC itself warns that the addresses listed before your own proxy can't be trusted: a client can put anything there. Read only the entry your proxy added.
- **Anycast** announces one address from many places at once, so each user's packets go to whichever copy routing considers closest ([RFC 4786](https://www.rfc-editor.org/rfc/rfc4786)). The DNS root works this way: 13 root server names, answered by 2,058 operational instances as of 7 December 2026 ([root-servers.org](https://root-servers.org/)). It's also why the opening incident could happen. Routing goes to whoever announces the best prefix, and that isn't always the owner. Signed route origins (RPKI) are the defence; Cloudflare's write-up describes how the /32 was accepted anyway.
- Plan private ranges early. AWS won't peer two networks whose ranges overlap ([VPC peering docs](https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html)). Joining them later means renumbering one, or putting a private NAT gateway between them ([NAT gateway use cases](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-scenarios.html)).

## Questions interviewers ask

1. **Why did IPv4 run out, and what kept the internet working?** 32 bits is about 4.3 billion addresses; private ranges with NAT let many devices share one public address, and IPv6 adds room for every device.
2. **Why is rate limiting by IP address unreliable?** Many users share one address behind NAT, and one attacker can rotate through many addresses.
3. **A partner wants to allow-list your service. What do you give them?** The static public address of your NAT gateway, not the changing addresses of your servers.
4. **How does your server learn the user's real IP behind a load balancer?** From `X-Forwarded-For`, `Forwarded` or the PROXY protocol, trusting only the entry your own proxy wrote.
5. **Two routes match a destination. Which one does a router use?** The longest prefix, the most specific one, which is how a /32 announcement can capture traffic for an address inside someone else's /24.

## Sources

- Cloudflare, [Cloudflare 1.1.1.1 incident on June 27, 2024](https://blog.cloudflare.com/cloudflare-1111-incident-on-june-27-2024/)
- [RFC 791](https://www.rfc-editor.org/rfc/rfc791), Internet Protocol (IPv4)
- [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200), IPv6 specification, and its predecessors [RFC 1883](https://www.rfc-editor.org/rfc/rfc1883) and [RFC 2460](https://www.rfc-editor.org/rfc/rfc2460)
- Google, [IPv6 statistics](https://www.google.com/intl/en/ipv6/statistics.html)
- [RFC 4632](https://www.rfc-editor.org/rfc/rfc4632), CIDR and longest-match forwarding
- [RFC 1918](https://www.rfc-editor.org/rfc/rfc1918), private address space
- [RFC 3022](https://www.rfc-editor.org/rfc/rfc3022), traditional NAT
- [RFC 6598](https://www.rfc-editor.org/rfc/rfc6598), shared address space for carrier-grade NAT
- [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131), DHCP
- [RFC 7239](https://www.rfc-editor.org/rfc/rfc7239), the `Forwarded` header
- HAProxy, [PROXY protocol specification](https://www.haproxy.org/download/2.9/doc/proxy-protocol.txt)
- [RFC 4786](https://www.rfc-editor.org/rfc/rfc4786), operation of anycast services
- [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737) and [RFC 3849](https://www.rfc-editor.org/rfc/rfc3849), documentation address ranges
- NRO, [Free pool of IPv4 address space depleted](https://www.nro.net/ipv4-free-pool-depleted/) (3 February 2011)
- RIPE NCC, [The RIPE NCC has run out of IPv4 addresses](https://www.ripe.net/publications/news/the-ripe-ncc-has-run-out-of-ipv4-addresses/) (25 November 2019)
- [root-servers.org](https://root-servers.org/), root server instance count
- AWS, [EC2 instance IP addressing](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-instance-addressing.html) and [VPC peering limitations](https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html)
- AWS, [VPC CIDR blocks](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html), [NAT gateways](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html), [NAT gateway basics](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html) and [NAT gateway use cases](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-scenarios.html)
