---
title: The OSI model
summary: >-
  The seven layers as a map for troubleshooting and for reading design
  docs: what each layer does, how it maps onto TCP/IP, what "layer 4" and
  "layer 7" mean for load balancers and firewalls, and how to debug from
  the bottom up.
status: published
updated: '2026-12-07'
level: beginner
---
## "The network is fine"

A checkout page starts timing out for some users. The network team says the network is fine: every server answers ping. The app team says the code hasn't changed. Both are right, and the page is still broken. The cause is a certificate on one load balancer node that expired at midnight. Ping works at layer 3, the code works at layer 7, and the failure sits between them, in the TLS handshake.

The OSI model is a shared vocabulary for exactly this conversation. Nobody implements it layer by layer, but everyone uses its numbers: "a layer 4 load balancer", "a layer 7 firewall", "it's a layer 2 problem".

## The seven layers

![Diagram of the seven OSI layers from application at the top to physical at the bottom, with what each carries: HTTP and DNS at layer 7, encoding and encryption at 6, sessions at 5, TCP and UDP segments at 4, IP packets at 3, Ethernet frames at 2, and bits on cable or radio at 1; the bottom four are marked as handled by the operating system and hardware, the top three as handled by your application and libraries](/diagrams/system-design/osi-layers.svg)

| # | Layer | Its job | Examples |
|---|---|---|---|
| 7 | Application | The protocol your program speaks | HTTP, gRPC, DNS, SMTP |
| 6 | Presentation | How data is encoded, compressed and encrypted | TLS, JSON, gzip |
| 5 | Session | Keeping a conversation open, resuming it | TLS sessions, RPC sessions |
| 4 | Transport | Delivery between two programs, using ports | TCP, UDP, QUIC |
| 3 | Network | Delivery between two machines across networks | IP, ICMP (ping) |
| 2 | Data link | Delivery to the next device on the same network | Ethernet, Wi-Fi, MAC addresses |
| 1 | Physical | Bits on a medium | Fibre, copper, radio |

Each layer wraps the data from the layer above in its own header. An HTTP request becomes the payload of a TCP segment, which becomes the payload of an IP packet, which becomes the payload of an Ethernet frame. The receiver unwraps them in reverse.

## OSI versus what actually runs

The internet runs on the **TCP/IP model**, which has four layers: application (OSI 5 to 7 together), transport (4), internet (3) and link (1 and 2). The split between 5, 6 and 7 is mostly academic: TLS doesn't fit neatly in one of them, and nobody argues about it. Keep the numbers 2, 3, 4 and 7. They're the ones engineers use.

## Why the layer numbers matter in design

- **Layer 4 load balancers** see only addresses and ports. They forward TCP or UDP connections without reading them, which makes them very fast and protocol-agnostic. They can't route by URL.
- **Layer 7 load balancers** terminate the connection and read the HTTP request, so they can route `/api` and `/images` to different services, retry, add headers and cache. They cost more CPU per request.
- **Firewalls** work the same way. A security group that allows port 443 is layer 4. A web application firewall that blocks SQL injection in a query string is layer 7.
- **Encryption** can end at different layers. TLS terminated at the load balancer means traffic inside your network is plain unless you re-encrypt it.

## Debugging from the bottom up

When something can't connect, walk up the layers and stop at the first one that fails:

1. **Layers 1 and 2:** is the interface up, is the cable or Wi-Fi connected?
2. **Layer 3:** does `ping` or `traceroute` reach the host? Is there a route?
3. **Layer 4:** does `nc -vz host 443` connect? A refusal means nothing is listening; a timeout usually means a firewall drops the packets.
4. **Layers 5 and 6:** does `openssl s_client -connect host:443` complete the handshake? Expired or mismatched certificates show up here.
5. **Layer 7:** does `curl -v` get the status you expect?

The checkout story above fails at step 4. Ping passing proves only layer 3.

## Questions interviewers ask

1. **What's the difference between a layer 4 and a layer 7 load balancer?** Layer 4 forwards connections by address and port; layer 7 reads the HTTP request and can route by path, header or cookie.
2. **Which layer do TCP and IP belong to?** TCP is layer 4 (transport), IP is layer 3 (network).
3. **Ping works but the site doesn't load. Where do you look?** Above layer 3: is the port open, does the TLS handshake complete, what does the HTTP response say?
4. **Why do engineers still use OSI when the internet runs TCP/IP?** Its layer numbers are a shared shorthand for where a component works and where a fault is.
5. **What does a connection timeout suggest versus "connection refused"?** A timeout usually means packets are dropped by a firewall; refused means the host answered but nothing listens on that port.
