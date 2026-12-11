---
title: 'HTTP/2: many requests on one connection'
summary: >-
  How HTTP/2 multiplexes streams over a single connection, why it made old
  performance tricks harmful, why server push was removed, and the TCP limit
  it could not fix.
status: published
updated: '2026-12-11'
level: intermediate
---

# HTTP/2: many requests on one connection

You turn on HTTP/2 for a site that was carefully tuned for HTTP/1.1: images spread across `img1.` to `img4.` subdomains, every script concatenated into one 2 MB bundle. The page gets no faster, and on mobile it's slightly slower.

The old tricks are now working against you. Domain sharding forces extra DNS lookups, TCP handshakes and TLS handshakes, for connections HTTP/2 no longer needs. The giant bundle means one changed line invalidates the whole cache. HTTP/2 removes the problem those tricks were solving, so the tricks become pure cost.

## Streams, frames and one connection

HTTP/2 (RFC 9113) keeps HTTP's meaning, the same methods, status codes and headers, but changes how it travels. Instead of text, everything is split into binary **frames**, and each request-response pair is a **stream** with its own ID:

![Flowchart: stream 1 carrying app.js, stream 3 carrying style.css and stream 5 carrying logo.png all feed into one TCP connection, where their frames are interleaved, 1, 3, 5, 1, 3, and the connection goes to the server. HPACK compresses repeated headers, but one lost TCP packet still stalls every stream](/diagrams/net-http2/streams.svg)

Frames from different streams interleave on one connection, so a slow response no longer blocks the ones behind it. That removes HTTP/1.1's head-of-line blocking at the HTTP level, and with it the need for six connections per host. A browser now opens **one** connection per origin and sends everything over it.

Other things that come with it:

- **HPACK header compression.** Headers like cookies and user agents repeat on every request. HPACK keeps a table of headers already sent and refers to them by index, which saves a lot on chatty APIs.
- **Flow control per stream**, so a large download doesn't starve small requests.
- **Priorities.** The original priority tree was complex and rarely implemented well. It has been replaced by the simpler **Extensible Priorities** scheme (RFC 9218): a `Priority: u=1, i` header that says how urgent a response is and whether it can be delivered incrementally.

HTTP/2 needs TLS in practice: browsers only speak it over HTTPS, and the two sides agree on it during the TLS handshake using **ALPN**.

## Server push, and what replaced it

HTTP/2 let a server send responses the browser hadn't asked for yet, such as pushing the CSS along with the HTML. In practice it often pushed files the browser already had in its cache, wasting bandwidth, and it was hard to get right. Chrome removed support in 2022, and other browsers followed, so treat server push as dead.

The replacement is **103 Early Hints**:

![Sequence diagram: the browser requests /; the server immediately sends 103 Early Hints with a Link header to preload /app.css; the browser fetches /app.css while the server is still rendering the page; then the server sends 200 OK with the HTML, followed by app.css](/diagrams/net-http2/early-hints.svg)

The server sends an informational response with `Link: </app.css>; rel=preload` while it's still building the page. The browser starts fetching the hinted files, checking its own cache first. The final 200 response follows. Most CDNs can generate Early Hints for you from the `Link` headers your pages already send.

## What HTTP/2 didn't fix

All those streams ride on one TCP connection, and TCP delivers bytes in order. If one packet is lost, every stream waits for its retransmission, even streams whose data already arrived. On a clean wired network this rarely matters. On lossy mobile networks, one connection under HTTP/2 can do worse than six connections under HTTP/1.1. This is **TCP-level head-of-line blocking**, and it's the main reason HTTP/3 moved to QUIC.

## Mistakes that bite

### Keeping HTTP/1.1 workarounds

Undo domain sharding. Split giant bundles into chunks that cache separately. Stop inlining large assets as data URIs. Many small, cacheable files are fine now.

### Forgetting the backend hop

Your CDN may speak HTTP/2 to browsers and HTTP/1.1 to your origin. Your load balancer's connection pool to the origin then matters as much as ever.

### Not limiting streams

The 2023 **Rapid Reset** attack (CVE-2023-44487) opened and immediately cancelled huge numbers of streams, overwhelming servers at record rates. Patched servers limit how fast streams can be reset. Keep your HTTP/2 server and proxies up to date, and leave `SETTINGS_MAX_CONCURRENT_STREAMS` at a sane value.

## Questions interviewers ask

- **What is the main change in HTTP/2?** Binary framing with multiplexed streams over one connection, so many requests run in parallel without head-of-line blocking at the HTTP level.
- **Does HTTP/2 change HTTP semantics?** No. Methods, status codes and headers are the same. Only the wire format changes.
- **What is HPACK?** Header compression that keeps a table of previously sent headers and refers to them by index.
- **What happened to server push?** Browsers removed it because it often wasted bandwidth. 103 Early Hints with preload replaced it.
- **What problem is left in HTTP/2?** TCP head-of-line blocking: one lost packet stalls every stream on the connection.
- **How do the client and server agree to use HTTP/2?** ALPN, during the TLS handshake.
