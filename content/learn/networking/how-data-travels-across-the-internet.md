---
title: How data travels across the internet
summary: >-
  Your request is cut into packets, wrapped in headers, and passed router to
  router until it reaches a server. What each layer adds, how routers choose
  a path, and why round trips, not bandwidth, decide how fast a page feels.
status: published
updated: '2026-12-11'
level: beginner
---

# How data travels across the internet

Your API answers in 20 ms on your laptop. A user in Sydney opens the same page and waits almost a second for the first byte. The server is not slower for them, and their connection is fast. Nothing in your code changed.

What changed is distance. Before your server sees a single byte of their request, their browser has to find your server's address, open a connection and agree on encryption keys. Each of those steps is a message that crosses an ocean and comes back. At 150 ms or more per round trip, a few of them add up to most of a second.

To fix problems like this, or answer questions about them, you need a clear picture of what actually happens between two machines. That picture fits on one page: data gets cut into packets, each packet gets wrapped in a few headers, and routers pass it along one hop at a time.

## Packets, not a pipe

The old telephone network reserved a circuit for each call: a dedicated path from one phone to the other for as long as you talked. The internet does the opposite. Nothing is reserved. Your data is cut into **packets** of at most about 1,500 bytes, and each packet carries the destination address, the way a letter carries the address on the envelope.

This is called **packet switching**, and it's why the internet scales. A link isn't tied up by one idle conversation: packets from millions of users share every cable, and when one route fails, packets go around it. The price is that nothing is guaranteed. Packets can arrive late, out of order, twice, or not at all. Making that unreliable delivery feel reliable is the job of the layers on top.

## Each layer wraps the one above

Networking is built in layers, and each layer adds a header in front of what the layer above handed it. The textbook OSI model has seven layers. The internet actually runs on four, and those are the ones worth remembering:

![Flowchart: your data, such as an HTTP request, is wrapped in a TCP segment that adds ports, sequence numbers and a checksum; that is wrapped in an IP packet that adds source and destination addresses and a TTL; that is wrapped in an Ethernet or Wi-Fi frame that adds MAC addresses for the next hop only; and that is sent as bits on the wire. Routers only read up to the IP header, and the frame is rebuilt at every hop](/diagrams/net-how-data-travels/layers.svg)

- **Application** (HTTP, DNS, SMTP): the bytes your program actually wants to send.
- **Transport** (TCP, UDP, QUIC): ports, so the right program receives the data. TCP also numbers every byte, so lost data is resent and arrives in order.
- **Internet** (IP): the source and destination addresses, plus a **TTL**, a hop counter that stops a packet from looping forever.
- **Link** (Ethernet, Wi-Fi): how to reach the next machine on this one local network, using MAC addresses.

The key point is in the last line of the diagram. The link-layer frame only gets the packet to the next device, so every router strips it off and builds a new one. The IP packet inside travels the whole way. That's why a router can forward your packet without understanding HTTP or TCP: it reads the IP header, decides where to send it, and moves on.

You can watch the wrapping happen with `curl -v https://example.com`, or more completely by capturing traffic in Wireshark, which shows each header as its own collapsible layer.

## How a packet finds its way

Nobody holds a map of the whole internet. Each router knows only which **next hop** to send a packet to, based on its destination address:

![Flowchart: a packet goes from your laptop at 192.168.1.20 to your home router, where NAT swaps your private address for a public one, then to your ISP's routers, which look up the destination prefix and pick a next hop, then to an internet exchange where networks hand traffic to each other, then to backbone routers whose routes were learned over BGP, and finally to the server or a CDN edge, often in your own city. Each router decrements TTL by one](/diagrams/net-how-data-travels/path.svg)

Each step in the picture does one job:

1. **Your home router** does **NAT** (network address translation). Your laptop has a private address like `192.168.1.20`, which means nothing on the open internet. The router replaces it with its own public address and remembers the swap so replies come back to you.
2. **Your ISP's routers** look up the destination in a routing table. They don't match the full address. They match the longest **prefix**, such as `93.184.0.0/16`, that they have a route for.
3. **Internet exchanges** are buildings where many networks connect and pass traffic to each other.
4. **Backbone routers** learn those prefixes from their neighbours over **BGP** (Border Gateway Protocol), which is how around 75,000 independent networks tell each other which addresses they can reach.

Each router lowers the TTL by one, and drops the packet when it reaches zero. `traceroute` (or `mtr`, which keeps running) uses that on purpose: it sends packets with TTL 1, then 2, then 3, and lists every router that reports a drop. It's the quickest way to see where a slow path actually goes.

Two details are current rather than historical:

- **IPv6 is now the norm on mobile and in many homes.** Roughly half of the traffic reaching Google now arrives over IPv6. IPv6 addresses are long enough that every device can have a public address, so on IPv6 your home router routes packets without NAT.
- **BGP is still built on trust, but less so than before.** A network can announce prefixes it doesn't own, and that has taken big services offline more than once. **RPKI** (Resource Public Key Infrastructure) lets networks reject announcements that don't match signed records, and most large networks now enforce it.

## The round trips before the first byte

Now back to the slow page. Here is everything that happens before your server sends any HTML:

![Sequence diagram: the browser asks a DNS resolver where example.com is and gets back an IP address; it sends a TCP SYN to the server and receives SYN-ACK; it sends ACK together with the TLS ClientHello; the server replies with ServerHello, its certificate and Finished; only then does the browser send the encrypted GET request and receive 200 OK with the HTML. DNS, TCP and TLS 1.3 cost three round trips before the GET can leave](/diagrams/net-how-data-travels/page-load.svg)

1. **DNS** turns the name into an IP address: one round trip to a resolver, unless the answer is already cached.
2. **The TCP handshake** (SYN, SYN-ACK, ACK) opens the connection: one round trip.
3. **The TLS 1.3 handshake** agrees on keys and checks the server's certificate: one more round trip. TLS 1.2 needed two.
4. **The HTTP request** finally goes out, and the response comes back.

From Sydney to a server in Virginia, a round trip takes about 200 ms, and light in fibre can't go any faster. Four round trips is 800 ms, no matter how fast the server or how much bandwidth the user has. That's the real answer to the bug at the top: for small requests, round trips decide the wait, not bandwidth.

The fixes all cut round trips or shorten them:

- **Move the server closer.** A CDN edge in Sydney turns a 200 ms round trip into a 10 ms one. This is the biggest win by far.
- **Reuse connections.** Keep-alive and HTTP/2 send many requests over one connection, so the handshakes are paid once.
- **Use HTTP/3.** It runs over **QUIC** (RFC 9000), which does the transport and TLS handshakes in a single round trip, and can resume a known server in zero. Every major browser supports it, every big CDN serves it, and it carries roughly a third of web traffic.
- **Cache DNS** and hint early connections with `<link rel="preconnect">` for third-party origins you know you'll need.

Modern TLS also changed the handshake itself. Chrome, Firefox and the big CDNs now negotiate a **post-quantum hybrid key exchange** (X25519MLKEM768) by default. The handshake messages get bigger, but it still takes one round trip.

## Mistakes that bite

### Blaming bandwidth for latency

A faster plan from the ISP raises bandwidth: how many bytes per second fit through the link. It does nothing for latency: how long one byte takes to get there. Most API calls and page loads are small, so they wait on round trips, not on bandwidth. Measure with `curl -w '%{time_connect} %{time_appconnect} %{time_starttransfer}\n'` to see how much of the wait is handshakes.

### Assuming the network is reliable

Packets get dropped, and connections reset in the middle of a request. A call that "always works" in the office fails on a train. Set timeouts on every network call, retry only requests that are safe to repeat, and treat a lost connection as a normal event, not an exception.

### Forgetting the MTU

A packet larger than a link's maximum size (the **MTU**, usually 1,500 bytes) has to be split up or dropped. Over a VPN or other tunnel the real limit is smaller, and the symptom is odd: small requests work while large ones hang. If uploads freeze over a VPN but small pings succeed, suspect the MTU first.

## Questions interviewers ask

- **What happens when you type a URL and press Enter?** DNS lookup, TCP handshake, TLS handshake, HTTP request, then the server's response and the browser rendering it. Know the round-trip cost of each step.
- **What is packet switching?** Data is split into independently addressed packets that share links with other traffic, instead of reserving a dedicated circuit.
- **What does each layer add?** The transport layer adds ports and reliability, IP adds end-to-end addresses and the TTL, and the link layer adds next-hop MAC addresses that change at every hop.
- **What is TTL for?** It stops packets looping forever. Every router lowers it by one and drops the packet at zero. traceroute relies on this.
- **Latency or bandwidth: which matters more for a web page?** Latency, for most requests. They are small, so round trips dominate.
- **How does HTTP/3 make connections faster?** QUIC combines the transport and TLS handshakes into one round trip, and zero on a resumed connection.
- **What is BGP and why does it break?** It's how networks announce which addresses they can reach. It trusts what neighbours say, so a bad announcement can redirect traffic. RPKI filtering is the mitigation.
