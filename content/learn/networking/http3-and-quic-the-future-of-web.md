---
title: HTTP/3 and QUIC
summary: >-
  QUIC moves transport, encryption and streams into one protocol on UDP. How
  that removes TCP's head-of-line blocking, cuts handshakes, survives network
  changes, and what to check before you switch it on.
status: published
updated: '2026-12-11'
level: intermediate
---

# HTTP/3 and QUIC

Your mobile app's video uploads fail every time a user walks out of the office. The phone leaves Wi-Fi, switches to mobile data, and a 200 MB upload that was 80% done starts from zero.

TCP can't help here. A TCP connection is defined by its IP addresses and ports, and when the phone's IP changes, the old connection is simply gone. A new one needs a fresh TCP handshake, a fresh TLS handshake and a fresh slow start. **QUIC**, the transport under HTTP/3, identifies a connection by an ID instead, so the upload just carries on from the new network.

## Where QUIC sits

![Flowchart comparing two stacks: HTTP/2 runs on TLS 1.2 or 1.3, on TCP in the kernel, on IP; HTTP/3 runs on QUIC, which provides streams, loss recovery and TLS 1.3 in user space, on UDP, on IP](/diagrams/net-http3/stack.svg)

QUIC (RFC 9000, with TLS in RFC 9001 and loss recovery in RFC 9002) is a full transport protocol: reliable delivery, congestion control and flow control, like TCP. The differences come from what it puts together and where it runs:

- **Encryption is built in.** QUIC always uses TLS 1.3, and it encrypts almost all of its own headers too. Middleboxes can't inspect or tamper with it, which also stops them from freezing the protocol in place, a problem that made TCP nearly impossible to change.
- **Streams are part of the transport.** Each stream is delivered in order on its own, so a lost packet only stalls the stream it belonged to. That removes the TCP head-of-line blocking that HTTP/2 suffers from.
- **It runs on UDP, in user space.** Firewalls already pass UDP, and because QUIC lives in libraries rather than the kernel, it can be updated with an app or browser release.

**HTTP/3** (RFC 9114) is HTTP mapped onto QUIC streams, with **QPACK** (RFC 9204) for header compression. QPACK replaces HPACK because HPACK assumed in-order delivery.

## Fewer round trips

QUIC combines the transport and TLS handshakes, so a new connection takes **one round trip** before the request goes out, where TCP plus TLS 1.3 takes two. A server the client has talked to before can accept data in the very first packet (**0-RTT**).

0-RTT data can be **replayed**: an attacker who copies the first packet can send it again. Servers should only accept 0-RTT for requests that are safe to repeat, like GETs, and most CDNs enforce that for you.

## Connection migration

![Sequence diagram: a phone on Wi-Fi at 10.0.0.5 sends with connection ID 7f3a and receives data; it switches to mobile data and gets a new IP; it sends from 100.64.2.9 with the same connection ID 7f3a, and the server continues the same connection and the download goes on. TCP names a connection by IP and port, so a new IP kills it; QUIC names it by a connection ID](/diagrams/net-http3/migration.svg)

Because packets carry a **connection ID**, the server recognises the connection from a new address. QUIC checks that the new path really works before sending much data over it, so an attacker can't redirect traffic just by forging an address. This is the fix for the upload bug at the top.

## How browsers find HTTP/3

A browser can't know a server speaks HTTP/3 before it connects. There are two ways it finds out:

- An HTTP/1.1 or HTTP/2 response includes `Alt-Svc: h3=":443"`, and the browser uses HTTP/3 next time.
- The site publishes an **HTTPS DNS record** that lists `h3`, so the browser can use HTTP/3 on the very first visit.

If UDP is blocked, as it is on some corporate networks, browsers fall back to TCP silently. That's why you should always keep HTTP/2 enabled next to HTTP/3.

## Where it stands now

HTTP/3 is on by default in Chrome, Edge and Firefox, Safari supports it, and every major CDN serves it. It carries roughly a third of web traffic. QUIC version 2 (RFC 9369) exists mainly to keep middleboxes from assuming version 1 is the only one. Server support is easiest at the edge: put a CDN or a proxy that speaks HTTP/3 (Caddy, nginx, HAProxy, Envoy) in front of your app, and keep HTTP/1.1 or HTTP/2 between the proxy and your servers.

## Mistakes that bite

### Opening UDP 443 on only half the path

Allowing TCP 443 but not UDP 443 at a firewall or load balancer doesn't break anything. It just quietly loses you every HTTP/3 benefit. Check with `curl --http3` from outside your network.

### Expecting big wins on fast wired networks

On a clean, low-latency link, HTTP/3 and HTTP/2 perform about the same, and QUIC uses more CPU per byte than kernel TCP. The wins show up on mobile, lossy and long-distance connections. Measure with real user data.

### Accepting 0-RTT for everything

A replayed 0-RTT POST can repeat a payment. Only allow 0-RTT for idempotent requests.

## Questions interviewers ask

- **What is QUIC?** A transport protocol on UDP with built-in TLS 1.3, multiplexed streams and its own congestion control.
- **Why build it on UDP rather than as a new protocol?** Middleboxes pass UDP, and user-space implementations can be updated quickly.
- **How does HTTP/3 fix head-of-line blocking?** Each QUIC stream is delivered independently, so a lost packet only delays its own stream.
- **What is 0-RTT, and what is the risk?** Sending data in the first packet to a known server. It can be replayed, so only allow it for safe requests.
- **How does connection migration work?** Packets carry a connection ID, so the connection survives the client's IP address changing.
- **How does a browser discover HTTP/3?** The Alt-Svc header, or an HTTPS DNS record.
