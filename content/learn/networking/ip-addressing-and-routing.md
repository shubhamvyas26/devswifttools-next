---
title: IP addresses, subnets and routing
summary: >-
  What an IP address and a /24 actually mean, how a router picks the route for
  a packet, why your laptop's address is private, and what IPv6 changes.
status: published
updated: '2026-12-11'
level: beginner
---

# IP addresses, subnets and routing

You start a database in a cloud VPC and give your app its address, `10.0.3.12`. It works from the app server. You try the same address from your laptop at home and the connection just hangs. You check the password, the port and the firewall. They're all fine.

The address is the problem. `10.0.3.12` is a **private** address: it only means something inside that VPC. Your home network might even have its own `10.0.3.12`. No router on the public internet will carry a packet addressed to it. Once you know which addresses are private, which are public, and how routers choose where a packet goes, most "it works here but not there" puzzles come down to reading an address correctly.

## What an address is

An IPv4 address is 32 bits, written as four numbers from 0 to 255: `192.168.1.20`. It has two parts: a **network** part shared by every machine on the same network, and a **host** part that tells those machines apart.

The slash tells you where the network part ends. `192.168.1.0/24` means the first 24 bits name the network, so the last 8 bits are for hosts: 256 addresses, `192.168.1.0` to `192.168.1.255`. A `/16` is 65,536 addresses. A `/32` is exactly one. This notation is called **CIDR**, and you'll type it constantly in security groups, firewall rules and Kubernetes configs.

A quick way to size a block: it holds 2^(32 − prefix) addresses. A `/28` is 2^4 = 16. Clouds reserve a few addresses in each subnet (AWS keeps five), so a `/28` subnet leaves you 11.

## Private, public and the odd ones

Some ranges are reserved and never routed on the public internet:

- `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16` are **private** (RFC 1918). Homes, offices and cloud VPCs use them freely, and overlap is normal.
- `100.64.0.0/10` is **carrier-grade NAT** space. If your phone shows an address starting with 100.64 to 100.127, your mobile carrier is sharing one public address across many customers.
- `127.0.0.0/8` is **loopback**: `127.0.0.1` is always this machine.
- `169.254.0.0/16` is **link-local**. Seeing it usually means DHCP failed. In the cloud, `169.254.169.254` is the instance metadata service.

Everything else is public and globally unique, handed out by regional registries to ISPs and companies.

## How a router picks the route

A router holds a table of prefixes and, for each one, the next hop to send matching packets to. When several prefixes match a destination, the most specific one wins:

![Flowchart: a packet for 10.1.2.7 is compared against four routes; 0.0.0.0/0, the default route, matches everything; 10.0.0.0/8 matches with 8 bits; 10.1.2.0/24 matches with 24 bits and wins; 192.168.0.0/16 does not match](/diagrams/net-ip/prefix-match.svg)

This rule is **longest prefix match**. The `0.0.0.0/0` default route matches every address, so it only wins when nothing else does. On your laptop, the default route points at your home router. On a cloud subnet, it points at an internet gateway or a NAT gateway, and that one line in the route table is the difference between a "public" and a "private" subnet.

You can read your own table with `ip route` on Linux or `netstat -rn` on macOS.

On the local network itself, a machine still needs the next hop's hardware (MAC) address before it can send a frame. IPv4 asks with **ARP** ("who has 192.168.1.1?"). IPv6 uses **Neighbor Discovery**, which does the same job.

## NAT: how private addresses reach the internet

Your laptop's `192.168.1.20` can still load websites, because your home router rewrites it on the way out:

![Flowchart: the laptop at 192.168.1.20 port 51000 sends a packet to the home router, which records the mapping from port 51000 to its public address 203.0.113.9 port 62001 and forwards the packet with that source; the server sees only 203.0.113.9:62001; its reply comes back to port 62001 and the router maps it back to the laptop](/diagrams/net-ip/nat.svg)

**NAT** (network address translation) swaps your private source address and port for the router's public ones, and keeps a table so replies find their way back. The catch is that it only works for connections you start. Nobody outside can reach your laptop first, because the router has no entry to map their packet to. That's why peer-to-peer apps and video calls need tricks like STUN and TURN to connect two machines that are both behind NAT.

In the cloud, a **NAT gateway** plays the same role for private subnets: instances can download updates, and the internet still can't connect to them.

## IPv6

IPv4's 4.3 billion addresses ran out years ago, and NAT is mostly how the internet lived with that. **IPv6** addresses are 128 bits, written in hex groups like `2001:db8:85a3::8a2e:370:7334` (the `::` stands for a run of zeros). That's enough for every device to have a public address, so NAT isn't needed. A firewall still decides what is allowed in.

Adoption is no longer a future thing. About half of the traffic reaching Google now arrives over IPv6, and most mobile networks are IPv6-first. Some cloud providers now charge for every public IPv4 address (AWS has since 2024), which pushes more services to IPv6. Two habits help: make sure your servers listen on both families (`[::]` as well as `0.0.0.0`), and write firewall rules for both, or you'll have a hole on one side.

## Mistakes that bite

### Overlapping ranges

Two VPCs that both use `10.0.0.0/16` can't be peered, and a VPN from an office that also uses that range breaks routing in confusing ways. Plan address blocks before you create networks. Renumbering later is painful.

### Subnets that are too small

A `/24` felt huge until Kubernetes gave every pod its own address. Pick subnet sizes for growth, especially for container clusters.

### Trusting the client IP

Behind a load balancer or a CDN, the address your app sees is the proxy's. The real client is in a header such as `X-Forwarded-For`, and that header can be forged unless you only trust it from your own proxies.

## Questions interviewers ask

- **What does /24 mean?** The first 24 bits are the network, so the block holds 256 addresses.
- **How does a router choose between matching routes?** Longest prefix match: the most specific route wins, and the default route is the fallback.
- **Why can't I reach a 10.x address from home?** It's private. Public internet routers don't carry private ranges.
- **How does NAT work, and what does it break?** It rewrites private sources to a shared public address and tracks the mapping. Nobody outside can start a connection in.
- **What is ARP?** How a host finds the MAC address for an IP on its local network. IPv6 uses Neighbor Discovery instead.
- **What's the difference between a public and a private cloud subnet?** Its route table: a default route to an internet gateway makes it public; a route through a NAT gateway keeps it private but lets it reach out.
