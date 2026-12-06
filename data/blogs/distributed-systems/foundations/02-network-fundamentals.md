---
title: "Network Fundamentals for Distributed Systems: The Unreliable Pipe That Connects Everything"
description: "TCP handshakes, flow and congestion control, TIME_WAIT, HTTP/1.1 to HTTP/3, gRPC, network partitions, DNS, TLS and kernel tuning, and how each one shapes timeouts, connection pools and service design."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate"
tags: ["distributed-systems", "networking", "tcp", "http2", "quic", "latency"]
date: "2024-02-02"
author: "DevSwiftTools"
readtime: "35 min"
---

# Network Fundamentals for Distributed Systems: The Unreliable Pipe That Connects Everything

## Clean arrows, messy network

We split a monolith into 12 services, each with one job, one team and its own deploys. On the architecture diagram, the arrows between them looked simple. In production, the arrows were where everything went wrong.

Service A called service B with a 500 ms timeout, and about 0.1% of calls timed out. That sounds fine until you follow the chain. The gateway called A, A called B, B called C, C called D. Four hops at 0.1% each is roughly 0.4%: one user request in 250 failed. At 10,000 requests a second, that was 40 failures a second, and the support queue filled up.

The services weren't the problem. CPU sat at 20%, memory at 50%, with no errors in the logs. The network was. A packet across our data centre usually took 2 ms, sometimes 450 ms, and occasionally never arrived. A new connection (TCP handshake, then TLS, then the request and response) could take 400 ms on a bad moment, which left 100 ms of margin in a 500 ms timeout.

Deploys made it worse. When B restarted, it dropped every open connection, and 200 instances of A reconnected at once. Each reconnection cost B memory, a TLS handshake and pool bookkeeping. B's CPU hit 100% just accepting connections, so real requests slowed down, which caused more timeouts, more reconnects and more load. A routine deploy turned into an outage.

The lesson was that the network is not a detail you can abstract away. Timeouts, connection pools, retry policies and even where to draw service boundaries all depend on how TCP, TLS and HTTP actually behave. This post covers what you need to know.

The best sources go deeper than this post: the TCP specification (RFC 793, 1981), Google's papers on QUIC, Netflix's write-ups on tuning Linux for millions of connections, and Cloudflare's blog on bufferbloat, TCP windows and TLS handshakes.

## TCP and UDP in one paragraph each

**TCP** gives you a reliable, ordered stream of bytes. The receiver acknowledges what it gets, the sender retransmits what isn't acknowledged, and every byte carries a sequence number so the stream is rebuilt in order. Either your bytes arrive in order, or you're told the connection failed. It's like registered post with numbered envelopes.

**UDP** sends independent packets with no promises: each one may arrive, not arrive, arrive twice or arrive out of order. It's fast and cheap, which suits live audio and video and games, where late data is useless anyway, and protocols like QUIC that build their own reliability on top.

HTTP/1.1 and HTTP/2 run on TCP; HTTP/3 runs on QUIC, which runs on UDP. The rest of this post is about how those choices show up in your latency and error rates.

## Opening a connection costs round trips

Before any data moves, TCP runs a three-way handshake. The client sends SYN with a random starting sequence number, the server answers SYN-ACK with its own, and the client confirms with ACK. Then TLS negotiates keys on top. Only after both can the first request go out:

![Sequence diagram: SYN, SYN-ACK and ACK establish TCP in one round trip; the TLS 1.3 ClientHello and ServerHello add a second round trip before the first HTTP request](/diagrams/network-fundamentals/tcp-tls-setup.svg)

Inside a data centre a round trip is about 0.5 ms, so this barely matters. Between continents it's 150 ms or more, and a fresh connection spends 300 ms or more before the first request byte. That's why connection reuse matters so much. A **connection pool** keeps connections open and lends them out, so the setup cost is paid once and not on every request.

**TCP Fast Open** lets a returning client send data inside its SYN, using a cookie from an earlier connection, which saves a round trip. It has replay-safety caveats and patchy middlebox support, so it isn't widely relied on.

## Flow control: not swamping the receiver

The receiver advertises a **receive window**: how many bytes it will accept before the sender must stop and wait for acknowledgements. If the receiving application reads slowly and its buffer fills, the window shrinks. At zero, the sender pauses and periodically probes until space frees up.

The window also caps throughput on long links. The sender can have at most one window of unacknowledged data in flight, so:

| Window | Round trip | Best possible throughput |
|---|---|---|
| 64 KB | 100 ms | 640 KB/s, about 5 Mbit/s, even on a gigabit link |
| 16 MB | 100 ms | 160 MB/s, about 1.3 Gbit/s |
| 125 MB | 100 ms | 10 Gbit/s |

To fill a link you need a window of bandwidth × round-trip time, the **bandwidth-delay product**. TCP's window-scaling option allows windows up to 1 GB. It's on by default in modern systems, and when an old device or a misconfigured middlebox disables it, throughput mysteriously stalls at a few megabits.

## Congestion control: not swamping the network

Flow control protects the receiver; congestion control protects the network in between. A new connection doesn't know how much capacity the path has, so it starts small and grows.

**Slow start** begins with a congestion window of about 10 segments (around 14 KB) and doubles it every round trip while acknowledgements keep coming. When a packet is lost, classic algorithms halve the window and then grow it by one segment per round trip (**congestion avoidance**). CUBIC, the Linux default, recovers faster after a loss.

Here's what slow start means for a 1 MB response over a 100 ms path:

| Round trip | Window (segments) | Sent so far |
|---|---|---|
| 1 | 10 | 14 KB |
| 2 | 20 | 43 KB |
| 3 | 40 | 100 KB |
| 4 | 80 | 216 KB |
| 5 | 160 | 450 KB |
| 6 | 320 | 1 MB, done |

Six round trips, 600 ms, mostly spent learning how fast the path is. A reused connection keeps its window between requests and skips most of this. This is the second reason pooling and keep-alive matter.

**BBR**, from Google, takes a different approach. Instead of treating loss as congestion, it estimates the path's bandwidth and round-trip time and sends at that rate. It does much better on lossy wireless links, where loss is radio noise rather than congestion, but it can take more than its fair share alongside older algorithms.

## TIME_WAIT: connections that linger after closing

When a TCP connection closes, the side that closed it first keeps the socket in TIME_WAIT for twice the maximum segment lifetime, typically 60 seconds on Linux. The reason: a delayed packet from the old connection could otherwise arrive on a new connection that reused the same ports, and corrupt it.

At high connection rates this adds up:

| | |
|---|---|
| New connections per second | 10,000 |
| Time in TIME_WAIT | 60 s |
| Sockets in TIME_WAIT at any moment | 600,000 |
| Kernel memory at about 4 KB each | about 2.4 GB |
| Ephemeral ports to one destination | about 28,000 by default, 64,000 at most |

The last row is what bites. A client opening connections to one backend can run out of source ports and fail to connect at all. The fixes, in order of preference:

1. **Pool connections.** A hundred long-lived connections handling thousands of requests each create almost no TIME_WAIT.
2. **Let the server close.** TIME_WAIT sits on whichever side closes first, so have servers you control close the connection rather than clients.
3. **`net.ipv4.tcp_tw_reuse = 1`** lets outgoing connections reuse a TIME_WAIT socket when TCP timestamps prove it's safe.
4. **More source IPs or ports** for very high outbound fan-out.

Avoid `tcp_tw_recycle`. It broke clients behind NAT and was removed in Linux 4.12.

## HTTP/1.1, HTTP/2 and HTTP/3

### HTTP/1.1: one request at a time per connection

On one HTTP/1.1 connection, the client sends a request and waits for the whole response before sending the next. A slow response blocks everything queued behind it: **head-of-line blocking**.

Browsers work around it by opening six connections per host, which multiplies handshakes, TLS negotiations, buffers and slow starts by six. HTTP/1.1 also defined pipelining (send several requests without waiting), but responses still had to come back in order, and so many proxies mishandled it that browsers turned it off.

### HTTP/2: many streams, one connection

HTTP/2 splits each request and response into frames tagged with a stream ID and interleaves many streams on one TCP connection. A slow response on stream 1 no longer holds up stream 3. It also compresses headers (HPACK replaces repeated headers like `content-type: application/json` with small indexes) and lets clients prioritise streams. Server push was also part of the spec, but it was rarely used and browsers have since dropped it.

The catch is lower down. All streams share one TCP connection, and TCP delivers bytes strictly in order. Lose one packet and every stream waits for its retransmission, including streams whose data arrived fine. On a lossy mobile network, HTTP/2 can be slower than HTTP/1.1 with six connections.

### HTTP/3 and QUIC: independent streams over UDP

QUIC moves reliability up from the kernel into the protocol, running over UDP. Each stream is reliable on its own, so a lost packet stalls only the stream it belonged to.

QUIC also merges the transport and TLS handshakes:

| Protocol | Round trips before the first request byte |
|---|---|
| TCP + TLS 1.2 | 3 |
| TCP + TLS 1.3 | 2 |
| QUIC, new connection | 1 |
| QUIC, resumed connection | 0 |

And it survives network changes. A TCP connection is identified by source IP and port plus destination IP and port, so when a phone moves from Wi-Fi to mobile data and its IP changes, every connection breaks. A QUIC connection is identified by a connection ID, so it carries on.

HTTP/3 pays off most for users on long, lossy or changing paths: mobile apps, global audiences, flaky networks. Its main practical problem is networks that block or throttle UDP, which is why clients fall back to HTTP/2.

## gRPC

gRPC combines HTTP/2, Protocol Buffers (a compact binary format) and generated client and server code. You describe the service once:

```protobuf
syntax = "proto3";
package user;

service UserService {
  rpc GetUser(GetUserRequest) returns (User);
  rpc ListUsers(ListUsersRequest) returns (stream User);
}

message GetUserRequest { string user_id = 1; }
message ListUsersRequest { int32 page_size = 1; }

message User {
  string user_id = 1;
  string name    = 2;
  string email   = 3;
}
```

and `protoc` generates typed stubs in Go, Java, Python, JavaScript and more. What makes it a good fit between services:

- **Small, fast payloads.** Protobuf messages are typically 3 to 10 times smaller than the same JSON and much cheaper to parse.
- **Type checking at compile time.** A renamed field breaks the build, not production.
- **Streaming in both directions:** single request and response, server streaming, client streaming, or both at once.
- **Deadlines that travel.** If A calls B with 5 seconds left and B calls C after 4 seconds, C knows it has 1 second, and work that can't finish in time is abandoned early.
- **Client-side load balancing** across backend instances.

| | gRPC | REST with JSON |
|---|---|---|
| Payload size | Smaller | Larger |
| Parsing cost | Lower | Higher |
| Browsers | Need a gRPC-Web proxy | Work natively |
| Debugging | Needs tools like grpcurl | curl and a text editor |
| Contract | Enforced by the `.proto` schema | By convention and documentation |

The usual split is gRPC between your own services and REST (or GraphQL) for public and browser-facing APIs. See also [gRPC explained](/blogs/apis/api-styles/grpc-high-performance-rpc-framework).

## Network partitions

A partition is when the network splits nodes into groups that can't reach each other, while every node is still running.

![Flowchart: nodes A, B and C on one side and D and E on the other, with the link between C and D down](/diagrams/network-fundamentals/partition.svg)

Partitions can be **complete** (no traffic crosses), **partial** (some paths work, others don't) or **asymmetric** (A reaches B but B can't reach A). They come from failed switches, bad firewall changes, congestion so heavy that packets are effectively lost, cut submarine cables (the 2008 Mediterranean cuts disrupted connectivity for tens of millions of people), and cloud provider incidents.

A system must decide in advance what each side does:

| Strategy | During the partition | Used by |
|---|---|---|
| Majority quorum | The side with a majority (A, B, C: 3 of 5) keeps accepting writes; the minority rejects writes and may serve stale reads | ZooKeeper, etcd, Consul |
| Accept writes everywhere | Both sides keep writing; conflicts are merged when the link returns, by last-write-wins, version vectors or CRDTs | Cassandra, DynamoDB, CouchDB |
| Fixed primary | Only the primary's side accepts writes; the others become read-only | MySQL replication, Redis Sentinel |

The first choice gives up availability on the minority side to stay consistent. The second gives up consistency to stay available. The third is the simplest to reason about, but writes depend on one location. The [CAP theorem](/blogs/distributed-systems/data/06-cap-theorem) post goes into this trade-off.

## DNS

DNS turns names into addresses, and inside most systems it's also the first layer of service discovery.

![Sequence diagram: the browser asks its resolver, which asks a root server, then the .com server, then example.com's server, gets the address with a 60 second TTL, and caches it](/diagrams/network-fundamentals/dns-resolution.svg)

DNS can do more than map one name to one address:

- **Simple load spreading:** return several A records and let clients pick one.
- **Failover:** health-checked DNS stops returning addresses that fail their checks.
- **Geographic routing:** answer European clients with the Frankfurt address and Asian clients with the Tokyo one.

But clients don't always follow the rules. Some cache past the TTL: older JVMs cached successful lookups forever unless configured otherwise, and browsers and operating systems keep their own caches. Even with a 60-second TTL, some traffic keeps going to the old address for minutes. Use DNS for coarse routing; use load balancers or a service mesh when failover has to happen in seconds.

## TLS and mutual TLS

TLS encrypts traffic and proves the server's identity with a certificate. TLS 1.3 improved on 1.2 in ways that matter for latency and safety: one round trip instead of two, zero round trips when resuming a session, weak ciphers removed, and forward secrecy required.

**Mutual TLS** adds a client certificate. The server sends a certificate request during the handshake, and the client proves its identity in return. Between services, this means:

- identity comes from a verified certificate, not from an IP address that can change or be spoofed;
- traffic is encrypted even inside "trusted" networks;
- authorisation rules can say "only the order service may call payments" and actually enforce it.

Certificate management is the hard part. Service meshes such as Istio and Linkerd issue short-lived certificates to each service and rotate them automatically, which is why mutual TLS is usually rolled out with a mesh. See [TLS and mTLS explained](/blogs/networking/secure-transport/tls-mtls-securing-internet-communication).

## Linux settings worth knowing

Linux defaults suit general-purpose machines. Servers handling many connections or fast long-distance links usually need some changes:

```bash
# Accept queue and half-open connections during the handshake
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 65535
net.ipv4.tcp_syncookies = 1            # survive SYN floods

# Socket buffers for high bandwidth-delay paths (min, default, max)
net.core.rmem_max = 16777216
net.core.wmem_max = 16777216
net.ipv4.tcp_rmem = 4096 1048576 16777216
net.ipv4.tcp_wmem = 4096 1048576 16777216

# TIME_WAIT
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_max_tw_buckets = 1440000

# Detect dead peers: probe after 10 minutes idle, every 60 s, give up after 3
net.ipv4.tcp_keepalive_time = 600
net.ipv4.tcp_keepalive_intvl = 60
net.ipv4.tcp_keepalive_probes = 3
```

Change these one at a time and measure. Larger buffers multiply across connections: 16 MB × 10,000 connections is a lot of memory for a gain that only appears on high bandwidth-delay paths.

## Putting it together

This is how those choices look in one request path:

![Flowchart: the browser uses HTTP/3 to a CDN, which keeps pooled TLS connections to the load balancer; the gateway pools HTTP/2 connections; the order service calls the user and payment services over gRPC with different deadlines; each service pools database connections; payments call Stripe over HTTPS](/diagrams/network-fundamentals/request-path.svg)

Inside, every call uses mutual TLS, services find each other through Kubernetes DNS (`orders.shop.svc.cluster.local`), circuits open at 50% errors over 10 seconds and stay open for 30, and retries go up to three times with exponential backoff between 100 ms and 1 s.

A user loading their order history:

1. **Browser to CDN** over HTTP/3, falling back to HTTP/2. A returning visitor resumes with zero round trips.
2. **CDN to load balancer** over long-lived TLS 1.3 connections the CDN keeps open, so no handshake per request.
3. **Load balancer to gateway** over HTTP/2, picking the instance with the fewest active connections.
4. **Gateway to order service** over gRPC, on one of 100 pooled connections, with a 10-second deadline.
5. **Order service to user service** over gRPC with a 5-second deadline, to add customer details. If the user service is slow, the order service returns the orders without them.
6. **Each service to its database** through a pool of 20 to 50 connections.

And when things fail:

- **The user service is down.** Its circuit opens after half the calls in 10 seconds fail, and the order service returns orders without the customer details, flagged as partial.
- **A database primary is unreachable.** The connection attempt fails fast instead of hanging, and the caller retries on another instance or reports the error.
- **The network is congested.** TCP backs off, requests slow down, and some hit their deadlines and return clear timeout errors rather than hanging.

## The trade-offs

| Choice | What you gain | What it costs |
|---|---|---|
| Connection pooling | No handshake or slow start per request | Leaks, pool exhaustion under bursts, stale connections to dead servers; sizing needs measuring |
| HTTP/2 | Many requests on one connection | One lost packet stalls every stream |
| HTTP/3 | Independent streams, faster setup, survives IP changes | UDP is blocked on some networks; younger tooling |
| gRPC | Speed, types, streaming, deadlines | Browsers need a proxy; harder to inspect |
| Mutual TLS everywhere | Encryption and real service identity | Certificate issuance and rotation to run |
| Short timeouts | Fail fast, free resources | Spurious failures if set below real latency; measure p99 first |
| Large socket buffers | Full speed on long, fast links | Memory across thousands of connections |

## Key takeaways

- A new connection costs one round trip for TCP and another for TLS 1.3, plus several more of slow start. Pool connections and keep them alive.
- Throughput on long paths is limited by the window: you need bandwidth × round-trip time in flight.
- High connection churn fills TIME_WAIT and can exhaust source ports. Pooling fixes it; `tcp_tw_recycle` does not.
- HTTP/2 removes request-level blocking but keeps TCP's packet-level blocking. HTTP/3 removes both and survives network changes.
- gRPC suits service-to-service calls; REST suits public and browser APIs.
- Decide before a partition happens whether the minority side stops writing, keeps writing and merges later, or defers to a fixed primary.
- DNS is fine for coarse routing and too slow for fast failover.
- Encrypt everything, use mutual TLS between services, and let a mesh handle certificates.
- Measure real network behaviour before tuning anything.

## Questions to think about

1. **A gRPC client has a 100-connection pool. Under load, requests wait for a connection, and a bigger pool doesn't help. Why?** Check whether the pool is really exhausted or the calls are just slow: the backend may be saturated, so more connections only add queueing there.
2. **p50 is 20 ms but p99 is 500 ms, while the backend always takes 15 ms. Where does the variance come from?** Retransmissions after packet loss, slow start on new connections, TLS on new connections, and the kernel's scheduling under load.
3. **A mobile app with global users switches between Wi-Fi and mobile data all day. HTTP/2 or HTTP/3?** Connection migration, the cost of reconnecting, and what happens on networks that block UDP.
4. **Calls with a 5-second timeout succeed after 4.9 seconds during an incident. Is that a problem?** Each hop uses nearly its whole budget, so a chain of them adds up to a user-facing timeout. This is what deadline propagation prevents.
5. **After a deploy, the database pool reports many broken connections. What happened?** Connections were cut without draining. Graceful shutdown, connection validation and load balancer draining prevent it.
6. **Each region must keep working if the other goes down, but there's one globally consistent database. What has to change?** One database can't take writes on both sides of a partition. Choose a primary region for writes, or accept eventual consistency.
7. **Someone proposes raising socket buffers from 64 KB to 16 MB. What could go wrong?** Memory multiplied by thousands of connections, for a gain that only appears on high bandwidth-delay paths. Measure first.
8. **DNS has a 60-second TTL, but after a failover, traffic takes 5 minutes to move. Why?** Clients and resolvers caching past the TTL. Use health-checked endpoints or mesh-based discovery for fast failover.
9. **An audit asks for 24-hour certificates instead of 1-year ones. What's hard about that?** Renewal must be automatic and monitored, because a failed renewal cuts a service off. The gain is a much smaller window for a stolen certificate.
10. **100,000 sockets in TIME_WAIT use 400 MB, and someone suggests `tcp_tw_recycle`. Why not, and what instead?** It breaks clients behind NAT and no longer exists in current kernels. Pool connections, close from the server side, or enable `tcp_tw_reuse`.
