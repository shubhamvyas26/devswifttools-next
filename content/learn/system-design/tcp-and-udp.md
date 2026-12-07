---
title: TCP and UDP
summary: >-
  The two transport protocols every system rests on: what TCP guarantees
  and what it costs (handshakes, retransmits, head-of-line blocking), why
  UDP is used for DNS, calls and QUIC, and how to pick between them.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: beginner
---
## 1.35 terabits a second from a missing handshake

On 28 February 2018, GitHub was hit by 1.35 terabits per second of traffic, at 126.9 million packets a second, coming from tens of thousands of addresses at once ([GitHub's incident report](https://github.blog/news-insights/company-news/ddos-incident-report/)). The traffic came from memcached servers, a common caching program, that had been left reachable from the public internet with UDP support turned on. The attacker sent each of them a tiny request with GitHub's address written in as the sender, and each one dutifully sent its much larger answer to GitHub. Cloudflare, which had seen the same trick that week, measured a 15-byte request coming back as a 750 kB reply, about 51,000 times bigger ([Cloudflare](https://blog.cloudflare.com/memcrashed-major-amplification-attacks-from-port-11211/)).

![Sequence diagram: an attacker sends a small UDP request to an open memcached server with the source address forged as GitHub's; because UDP has no handshake the server can't check who really asked, and sends a reply many times larger to GitHub; tens of thousands of endpoints doing this at once reached 1.35 Tbps at the peak](/diagrams/prep/tcp-and-udp/amplify.svg)

The same request over TCP couldn't have been amplified this way: a forged TCP request gets back at most a small SYN-ACK, never the data. The difference between the two protocols that made it possible is the same one that decides when to use each.

## Two ways to send

TCP and UDP both carry data from a program on one machine to a program on another; they're the transport layer, layer 4 in the [OSI model](/learn/system-design/osi-model). A port number picks which program on the machine gets the data.

The usual summary is that UDP is "TCP without the safety": faster, simpler, and fine when you don't mind losing a little data. That's a fair first picture, and it's how most comparison tables, including the one at the end of this lesson, line up. But it doesn't explain the attack above, which had nothing to do with speed or lost data.

Look at what each protocol does before sending anything. TCP starts with a handshake: the client sends SYN, the server answers SYN-ACK, the client replies ACK ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)). The server's reply goes to the address the request claimed to come from, so if that address was forged, the handshake never completes and no data is ever sent to it. The handshake also lets both sides agree on numbering for the bytes they're about to exchange. UDP skips it. A datagram goes out the moment the program writes it, to whatever address it names, and the receiver answers whatever address the datagram claims ([RFC 768](https://www.rfc-editor.org/rfc/rfc768)).

So the real choice is about that one round trip before any data. Spend it, and you get proof the other side is really there and an agreed numbering that makes everything else in TCP possible: acknowledgements, retransmission, ordering. Skip it, and every message is on its own: quicker to start, unchecked, and unrepeated if it's lost. Everything below follows from that.

## TCP

TCP is connection-oriented: once the handshake is done, both sides have a connection, and data can flow either way along it. It numbers every byte, the receiver acknowledges what arrived, and anything not acknowledged in time is sent again. The receiving program gets a stream of bytes that is complete and in order, or the connection reports an error ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)). TCP also slows down when the network looks congested ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

That makes it the right choice when every byte matters: web pages, file transfers, API calls, database connections, email.

The guarantees have a cost, and the clearest one is what happens when a single segment, a numbered chunk of the stream, goes missing.

![Sequence diagram: the client sends SYN, the server replies SYN-ACK, the client sends ACK and its first segment; segment 2 is lost, segment 3 arrives but is held back, the receiver acknowledges only up to segment 1, the sender retransmits segment 2, and only then are segments 2 and 3 delivered to the application in order](/diagrams/prep/tcp-and-udp/retransmit.svg)

Segment 3 arrived fine, but the program can't have it until segment 2 is resent. This is **head-of-line blocking**: one loss holds back everything behind it, even data that's already here. On top of that come the handshake's round trip before the first byte, the acknowledgements flowing back, and a header of at least 20 bytes on every segment (five 32-bit words in [RFC 9293's header format](https://www.rfc-editor.org/rfc/rfc9293)) against UDP's 8.

## UDP

UDP is connectionless. There's nothing to open, keep open or close: a program sends a datagram, a single self-contained message, and that's all ([RFC 768](https://www.rfc-editor.org/rfc/rfc768)). There's no acknowledgement, no retransmission and no ordering. A datagram arrives, or doesn't, and the program decides what to do about it. The header is 8 bytes: two ports, a length and a checksum.

UDP fits when one of these is true:

- **Late data is worthless.** In a voice or video call, a sound that arrives half a second late is no use. Real-time media is usually sent with RTP, which applications typically run on top of UDP ([RFC 3550](https://www.rfc-editor.org/rfc/rfc3550)); a lost packet is skipped and the call carries on. This is the book case for UDP: lowest delay matters more than completeness.
- **The exchange is one small question and one answer.** A DNS lookup fits in one datagram each way. Over TCP, the handshake would come first.
- **The message goes to many receivers at once.** UDP datagrams can be sent to broadcast and multicast addresses, and RTP uses this for multi-party media ([RFC 3550](https://www.rfc-editor.org/rfc/rfc3550)). TCP can't: an implementation must silently discard a SYN sent to a broadcast or multicast address ([RFC 1122, section 4.2.3.10](https://www.rfc-editor.org/rfc/rfc1122)).
- **You want to build your own reliability.** QUIC, the transport under HTTP/3 ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)), runs over UDP and adds its own streams, acknowledgements and retransmission. When a packet is lost, only the streams with data in that packet wait; the others keep moving ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)), which avoids TCP's head-of-line blocking across streams. A QUIC connection can also move to a new network path, such as a phone going from Wi-Fi to mobile data, without starting over.

The cost is the other side of the missing handshake. Your program handles loss and ordering itself, and nothing stops someone from putting a false sender address on a datagram. Any UDP service that answers a small request with a big reply can be used the way the memcached servers were.

### How much the handshake costs

Here is the same DNS question, an `A` record for `example.com`, sent to Cloudflare's resolver at `1.1.1.1`, once over UDP and once over TCP. DNS allows both ([RFC 7766](https://www.rfc-editor.org/rfc/rfc7766)). The TCP time includes opening the connection, because that's the cost you pay for a one-off question:

```bash
python3 - <<'EOF'
import socket, struct, time, statistics
def query(name):  # DNS query for an A record, ID 0x1234, recursion desired
    q = struct.pack(">HHHHHH", 0x1234, 0x0100, 1, 0, 0, 0)
    for part in name.split("."): q += bytes([len(part)]) + part.encode()
    return q + b"\x00" + struct.pack(">HH", 1, 1)
Q, SERVER, RUNS = query("example.com"), ("1.1.1.1", 53), 9
def udp():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.settimeout(5)
    t = time.perf_counter(); s.sendto(Q, SERVER); s.recvfrom(512); d = time.perf_counter() - t
    s.close(); return d * 1000
def tcp():  # includes the handshake: connect, then send the length-prefixed query
    t = time.perf_counter()
    s = socket.create_connection(SERVER, timeout=5); s.sendall(struct.pack(">H", len(Q)) + Q); s.recv(512)
    d = time.perf_counter() - t; s.close(); return d * 1000
for f in (udp, tcp): f()  # warm up both paths so the resolver has the answer cached
for f in (udp, tcp):
    r = [f() for _ in range(RUNS)]
    print(f"{f.__name__}: median {statistics.median(r):.1f} ms")
EOF
```

On a MacBook (Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3) on a home connection, 7 December 2026, 9 runs each:

| Transport | Median | Round trips before the answer |
|---|---|---|
| UDP | 6.7 ms | 1: question out, answer back |
| TCP, new connection | 13.2 ms | 2: the handshake, then the question |
| TCP, connection already open | 6.8 ms | 1: question out, answer back |

A second batch gave 6.7 ms and 15.5 ms. Your numbers will depend on how far you are from the nearest `1.1.1.1` server, but the ratio should stay near two, because TCP adds exactly one round trip. That's the whole of UDP's speed advantage for a short exchange. Once a TCP connection is open and reused, each further question costs one round trip, the same as UDP: the third row sends 9 questions down one connection after opening it, timing only the question and answer.

## TCP vs UDP

| | TCP | UDP |
|---|---|---|
| Connection | Handshake before any data | None |
| Delivery | Complete and in order, or an error | Best effort |
| Lost data | Retransmitted | Gone, unless the program resends it |
| Order | Preserved | Not preserved |
| Header | At least 20 bytes | 8 bytes |
| Start-up cost | One round trip before data | None |
| Broadcast and multicast | Not supported | Supported |
| Typical uses | HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)) and HTTP/2 ([RFC 9113](https://www.rfc-editor.org/rfc/rfc9113)), SMTP ([RFC 5321](https://www.rfc-editor.org/rfc/rfc5321)), POP3 ([RFC 1939](https://www.rfc-editor.org/rfc/rfc1939)), FTP ([RFC 959](https://www.rfc-editor.org/rfc/rfc959)), SSH ([RFC 4253](https://www.rfc-editor.org/rfc/rfc4253)) | DNS queries, voice and video calls over RTP, QUIC and HTTP/3 |

Two common entries in tables like this one are wrong, so they're left out above. DNS isn't UDP-only: servers are expected to support TCP too, and large answers need it ([RFC 7766](https://www.rfc-editor.org/rfc/rfc7766)). And video streaming isn't a UDP use case in general. Streaming protocols such as HTTP Live Streaming deliver video as files over HTTP, as the name says ([RFC 8216](https://www.rfc-editor.org/rfc/rfc8216)), so they ride on TCP, or on QUIC over UDP with HTTP/3. Calls and live conferencing are the video that uses UDP directly.

"UDP is faster" needs the same care. It starts sooner, as measured above, and it never waits for a retransmit. Those are its speed advantages; on a connection that's already open, the measurement gives no reason to expect more.

## In a design interview

- Say TCP for anything request-and-response or anything that must not lose data, and mention connection reuse and pooling, because a reused connection pays the handshake once.
- Say UDP for real-time media and fast-changing game state, and say what you do about loss: skip it, smooth over it, or send the latest full state next time.
- Mention HTTP/3 over QUIC for mobile clients on lossy networks: no head-of-line blocking across streams, and connections that survive a network change.
- If you expose any UDP service, say how you stop it being used for amplification. QUIC's rule is a good model: until a client's address is validated, send it no more than three times what it sent you ([RFC 9000, section 8](https://www.rfc-editor.org/rfc/rfc9000)).

## Questions interviewers ask

1. **What does the TCP three-way handshake do?** It confirms the other side can be reached at the address it claims and agrees on byte numbering, at the cost of one round trip before data.
2. **Why does DNS use UDP?** A question and an answer each fit in one datagram, so skipping the handshake halves the time; DNS still falls back to TCP for large answers.
3. **What is head-of-line blocking?** One lost segment holds back all later data on the same ordered stream until it's retransmitted.
4. **Why are UDP services used in DDoS attacks?** With no handshake, the sender's address isn't checked, so a forged small request can send a large reply to a victim.
5. **How does QUIC get reliability over UDP?** It implements acknowledgements, retransmission and congestion control itself, across the whole connection ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)), but delivers each stream independently, so a loss blocks only the streams with data in the lost packet.

## Sources

- GitHub, [February 28th DDoS incident report](https://github.blog/news-insights/company-news/ddos-incident-report/)
- Cloudflare, [Memcrashed: major amplification attacks from UDP port 11211](https://blog.cloudflare.com/memcrashed-major-amplification-attacks-from-port-11211/)
- [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), TCP
- [RFC 768](https://www.rfc-editor.org/rfc/rfc768), UDP
- [RFC 5681](https://www.rfc-editor.org/rfc/rfc5681), TCP congestion control
- [RFC 1122](https://www.rfc-editor.org/rfc/rfc1122), host requirements, including TCP and broadcast SYNs
- [RFC 3550](https://www.rfc-editor.org/rfc/rfc3550), RTP
- [RFC 9000](https://www.rfc-editor.org/rfc/rfc9000), QUIC, [RFC 9002](https://www.rfc-editor.org/rfc/rfc9002), QUIC loss detection and congestion control, and [RFC 9114](https://www.rfc-editor.org/rfc/rfc9114), HTTP/3
- [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) HTTP/1.1 and [RFC 9113](https://www.rfc-editor.org/rfc/rfc9113) HTTP/2
- [RFC 7766](https://www.rfc-editor.org/rfc/rfc7766), DNS over TCP
- [RFC 8216](https://www.rfc-editor.org/rfc/rfc8216), HTTP Live Streaming
- [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321) SMTP, [RFC 1939](https://www.rfc-editor.org/rfc/rfc1939) POP3, [RFC 959](https://www.rfc-editor.org/rfc/rfc959) FTP, [RFC 4253](https://www.rfc-editor.org/rfc/rfc4253) SSH
- Measurement: the script above, Apple M3, 8 GB, macOS 26.5.2, Python 3.14.3, 9 runs per transport, 7 December 2026; the reused-connection row used the same query sent 9 times over one `socket.create_connection` after a warm-up query
