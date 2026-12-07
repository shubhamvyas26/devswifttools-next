---
title: TCP and UDP
summary: >-
  The two transport protocols every system rests on: what TCP guarantees
  and what it costs (handshakes, retransmits, head-of-line blocking), why
  UDP is used for DNS, games, calls and QUIC, and how to pick between them.
status: published
updated: '2026-12-07'
level: beginner
---
## The video call that froze

A team builds an in-house video call feature and sends audio and video frames over a WebSocket, which runs on TCP. On office Wi-Fi it's perfect. On a train, one lost packet freezes the picture for half a second, then the video races to catch up. TCP is doing exactly what it promises: it won't hand over frame 501 until the lost frame 500 has been resent and received. For a call, though, frame 500 is worthless half a second later. Real call software (WebRTC) sends media over UDP and simply skips what's lost.

TCP and UDP are the two ways a program sends data to another program. Choosing between them is choosing which failures you'd rather have.

## TCP: a reliable, ordered stream

TCP gives each side a stream of bytes that arrives complete and in order, or the connection reports an error. To do that it:

- opens a **connection** with a three-way handshake (SYN, SYN-ACK, ACK) before any data moves;
- numbers every byte, and the receiver **acknowledges** what it got;
- **retransmits** anything not acknowledged in time;
- slows down when the network looks congested (**congestion control**) and when the receiver can't keep up (**flow control**).

![Sequence diagram: the client sends SYN, the server replies SYN-ACK, the client sends ACK and its first request; segment 2 is lost, segment 3 arrives but is held back, the receiver acknowledges only up to segment 1, the sender retransmits segment 2, and only then are segments 2 and 3 delivered to the application in order](/diagrams/system-design/tcp-retransmit.svg)

The costs follow from the guarantees:

- **One round trip before the first byte**, plus more for TLS on top. Across an ocean that's hundreds of milliseconds, which is why connection reuse and pooling matter so much.
- **Head-of-line blocking.** One lost segment holds back everything after it, even data the application could have used.
- **State on both ends.** Each connection costs memory, which limits how many a server holds open.

Use TCP when every byte matters and order matters: web pages, APIs, database connections, file transfers, payments.

## UDP: send and forget

UDP sends independent **datagrams**. There's no connection, no acknowledgement, no retransmit and no ordering. A datagram arrives once, or not at all, or occasionally twice, and the application decides what to do.

That sounds worse, but it's exactly right when:

- **Late data is useless:** voice and video calls, live game state. Skip the lost frame and play the next.
- **The exchange is one small question and answer:** DNS asks in one datagram and retries itself if no answer comes. A TCP handshake would double the time.
- **You want to build your own reliability:** QUIC, the transport under HTTP/3, runs on UDP and implements reliable streams in user space. Each stream is ordered on its own, so a lost packet blocks only its own stream, not the whole connection.

UDP has its own costs: you handle loss and ordering yourself, many corporate firewalls block it, and because there's no handshake a forged source address is easy, which is why open UDP services get abused for amplification attacks.

## Side by side

| | TCP | UDP |
|---|---|---|
| Connection | Handshake first | None |
| Delivery | Guaranteed or error | Best effort |
| Order | Preserved | Not preserved |
| Retransmits lost data | Yes | No |
| Overhead per packet | 20+ byte header, acks | 8 byte header |
| Head-of-line blocking | Yes | No |
| Typical uses | HTTP/1.1 and HTTP/2, databases, SSH, email | DNS, calls, games, streaming telemetry, QUIC and HTTP/3 |

## In a design interview

- Say TCP for anything request/response or anything that must not lose data. Mention connection pooling and keep-alive when latency matters.
- Say UDP (or WebRTC) for real-time media and game state, and say what you do about loss: skip it, interpolate, or send the latest full state.
- Mention **HTTP/3 over QUIC** when the question is mobile clients on lossy networks: it avoids TCP's head-of-line blocking and survives a phone switching from Wi-Fi to mobile data.

## Questions interviewers ask

1. **What does the TCP three-way handshake do?** It agrees on starting sequence numbers so both sides can detect loss and order, at the cost of one round trip.
2. **Why does DNS use UDP?** A query and answer each fit in one datagram, so skipping the handshake halves the time, and the client simply retries if no answer comes.
3. **What is head-of-line blocking?** One lost packet holds back all later data on the same ordered stream until it's retransmitted.
4. **Why does a video call use UDP?** A frame that arrives late is useless, so it's better to skip it than to stall waiting for a retransmit.
5. **How does QUIC get reliability over UDP?** It implements acknowledgements, retransmits and congestion control itself, per stream, so one loss doesn't block other streams.
