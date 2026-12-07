---
title: IP addresses
summary: >-
  What an IP address is, why IPv4 ran out and IPv6 exists, public versus
  private addresses and the NAT that joins them, static versus dynamic
  addresses, and the address facts that matter when you design a system.
status: published
updated: '2026-12-07'
level: beginner
---
## The allow-list that locked everyone out

A payments partner only accepted calls from IP addresses on an allow-list. A team moved its service to a new cloud cluster on a Friday evening. Every outgoing call now left from a different address, and every call was refused. Settlement files stopped for the weekend. The fix took ten minutes: route outbound traffic through a NAT gateway with a fixed, **static** address and give that one address to the partner. Finding the cause took two days, because nobody on the team was thinking about which address their traffic actually came from.

An IP address is the number the internet uses to deliver packets to a machine. Most of the time you never see it. When you do, it's usually because of one of the ideas in this lesson.

## What the number is

Every device on a network gets an address, and every packet carries two of them: where it's from and where it's going. Routers read only the destination and pass the packet one hop closer. Nobody along the way knows the full route; each router just knows which neighbour is closer to the destination.

An address has two parts: a **network prefix**, which says which network it belongs to, and a **host part**, which picks one machine inside it. `10.20.0.0/16` means "the first 16 bits are the network", so that block holds 65,536 addresses. Cloud networks (VPCs) and subnets are described in exactly this notation.

## IPv4 and IPv6

| | IPv4 | IPv6 |
|---|---|---|
| Size | 32 bits | 128 bits |
| How many | About 4.3 billion | About 3.4 × 10³⁸ |
| Written as | `203.0.113.7` | `2001:db8::7` |
| Status | Exhausted; addresses are traded and rented | Growing; most phone networks use it by default |

IPv4 ran out because 4.3 billion is fewer than the number of phones alone. The internet survived on two tricks: private addresses with NAT (below), and slowly moving to IPv6, whose address space is so big that every device can have a public address of its own. In practice you design for both: load balancers and CDNs accept IPv6 from users and talk IPv4 to your servers.

## Public and private addresses

Some IPv4 ranges are reserved for private networks and are never routed on the public internet: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. Your laptop at home and every server inside a cloud VPC use them.

To reach the internet, a private machine goes through **NAT** (network address translation). The router or NAT gateway rewrites the source address to its own public one, remembers the mapping, and rewrites replies back.

![Flowchart: a laptop at 192.168.1.20 and a phone at 192.168.1.21 send traffic to a home router, which rewrites both to its single public address 203.0.113.7 before the internet; replies come back to 203.0.113.7 and the router uses its mapping table to send each one to the right device](/diagrams/system-design/ip-nat.svg)

Two things follow for system design:

- **Many users can share one address.** A whole office, or thousands of phones behind a mobile carrier's NAT, may look like one IP. Rate limiting purely by IP will block innocent people; limit by account or API key where you can.
- **Your servers' outgoing address isn't their private address.** If a partner needs to allow-list you, give them the NAT gateway's static public address, as in the story above.

## Static and dynamic addresses

A **dynamic** address is leased from a DHCP server and can change: when your home router restarts, or when a cloud VM is stopped and started. A **static** address stays fixed until you release it. Cloud providers call them elastic or reserved IPs.

Use static addresses only where something outside your control remembers the number: allow-lists, DNS records for a bare server, mail servers. Everywhere else, refer to services by **name** and let DNS or service discovery find the current address. Servers in a modern system come and go every few minutes; hard-coding their addresses is how outages start.

## Addresses inside a system

- **Load balancers and CDNs hide your servers' addresses.** Users connect to the edge; your servers see the proxy's address unless the proxy passes the original one in a header such as `X-Forwarded-For`. Only trust that header from your own proxies, because clients can set it to anything.
- **Anycast** announces one address from many places at once, so the network routes each user to the nearest. DNS root servers and big CDNs work this way.
- **Address planning matters in the cloud.** Give each VPC a non-overlapping private range from the start. Two networks that both use `10.0.0.0/16` can't be peered later without renumbering one of them.

## Questions interviewers ask

1. **Why did IPv4 run out, and what kept the internet working?** 32 bits is about 4.3 billion addresses; private ranges with NAT let many devices share one public address.
2. **Why is rate limiting by IP address unreliable?** Many users share one address behind NAT, and one attacker can rotate through many addresses.
3. **A partner wants to allow-list your service. What do you give them?** The static public address of your NAT gateway, not the changing addresses of your servers.
4. **How does your server learn the user's real IP behind a load balancer?** From `X-Forwarded-For` or the PROXY protocol, trusted only when set by your own proxy.
5. **What is anycast used for?** Announcing one address from many locations so users reach the nearest one, as DNS root servers and CDNs do.
