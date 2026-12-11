---
title: 'TCP: reliable delivery over an unreliable network'
summary: >-
  How TCP turns lost, reordered packets into an ordered stream of bytes: the
  handshake, sequence numbers, flow and congestion control, and the
  connection states that show up in your production incidents.
status: published
updated: '2026-12-11'
level: intermediate
---

# TCP: reliable delivery over an unreliable network

A service that calls another service over HTTP starts failing under load with `connect: cannot assign requested address`. CPU is low, memory is fine, and the other service is healthy. Restarting buys you ten minutes.

The service is opening a new TCP connection for every request and closing it straight after. Each closed connection waits in a state called TIME_WAIT for up to a minute, still holding a local port. At a few hundred requests per second, you run through all the available ports. The fix is one line, reusing connections, but you only find it if you know what TCP does when a connection closes.

## What TCP promises

IP delivers packets on a best-effort basis: they may be lost, duplicated or reordered. **TCP** (RFC 9293 is the current spec) sits on top and gives your program something much easier to use: a reliable, ordered **stream of bytes** between two programs. Your code writes bytes on one side and reads the same bytes, in the same order, on the other.

It does that with four mechanisms:

- **Sequence numbers**: every byte is numbered, so the receiver can put segments back in order and spot gaps.
- **Acknowledgements**: the receiver tells the sender which byte it expects next. Anything not acknowledged in time is sent again.
- **Flow control**: the receiver advertises how much buffer it has left (the *window*), so a fast sender can't swamp a slow reader.
- **Congestion control**: the sender estimates how much the network can carry and slows down when packets are lost.

## A connection's life

![Sequence diagram: the client sends SYN with sequence number 100; the server replies SYN-ACK with its own sequence 300 and ack 101; the client sends ACK 301. The client then sends 500 bytes starting at 101 and the server acknowledges 601. To close, the client sends FIN, the server acknowledges and sends its own FIN, and the client's final ACK leaves it waiting in TIME_WAIT](/diagrams/net-tcp/handshake.svg)

The **three-way handshake** (SYN, SYN-ACK, ACK) lets both sides pick a starting sequence number and confirm the other can hear them. It costs one round trip before any data flows, which is why connection reuse matters so much.

Closing takes four messages, because each direction is shut separately with a FIN. The side that closes first then sits in **TIME_WAIT** for twice the maximum segment lifetime (60 seconds on Linux), so a late, delayed packet from the old connection can't be mistaken for part of a new one using the same ports. That's the state behind the bug at the top.

There's also the abrupt way out: a **RST** (reset) kills a connection at once. You'll see "connection reset by peer" when a server crashes, a load balancer drops an idle connection, or a firewall times out a flow.

## How fast should the sender go?

The sender doesn't know the bandwidth of the path, and it changes all the time. Congestion control works it out by experiment:

![State diagram: a new connection starts in slow start with about 10 packets in flight; each ACK grows the window, doubling it every round trip; on loss or reaching a threshold it moves to congestion avoidance, where it grows gently using CUBIC or by measured bandwidth using BBR; three duplicate ACKs trigger fast recovery, which resends the lost packet and cuts the window; a timeout sends it back to slow start](/diagrams/net-tcp/cwnd.svg)

- **Slow start** isn't slow: the window doubles every round trip, starting at about 10 segments (around 14 KB). A small response often finishes before slow start does, which is why short transfers are bound by round trips, not bandwidth.
- In **congestion avoidance**, the window grows gently. **CUBIC**, the Linux default, treats loss as the sign of congestion. **BBR**, developed at Google and used across its services, instead measures the bottleneck bandwidth and round-trip time, and copes much better with lossy links like mobile and long-distance paths.
- **Three duplicate ACKs** mean one segment was lost but later ones arrived, so TCP resends just that one (fast retransmit) and halves its speed. A full **timeout** is worse: it starts again from slow start.

## Head-of-line blocking

Because TCP delivers bytes strictly in order, one lost segment holds up everything after it, even data that has already arrived. For a single file that's fine. For a protocol that multiplexes many independent requests over one connection, like HTTP/2, one lost packet stalls all of them. That limitation is the main reason QUIC and HTTP/3 exist.

## Mistakes that bite

### A new connection per request

You pay a handshake (plus a TLS handshake) every time, you restart slow start every time, and you pile up TIME_WAIT sockets. Use a connection pool or keep-alive. In most HTTP clients that just means reusing one client object instead of creating one per call.

### Small writes and Nagle's algorithm

By default TCP may hold back small writes to combine them (Nagle's algorithm). Combined with the receiver's delayed ACKs, that can add 40 ms or more to request/response protocols. Most HTTP clients and servers set `TCP_NODELAY` to turn it off. Set it yourself for custom protocols.

### Assuming a write means delivery

`write()` returning success only means the bytes reached your kernel's buffer. The peer may never read them. Real confirmation has to come from the application, in the form of a response.

### Idle connections that silently die

NAT devices and load balancers forget idle flows after a few minutes, and the next write on that connection fails. Send keepalives, or set your client's idle timeout lower than the load balancer's.

## Questions interviewers ask

- **Why a three-way handshake and not two?** Both sides need to agree on starting sequence numbers and confirm the other side can both send and receive.
- **What is TIME_WAIT for?** It stops delayed packets from an old connection corrupting a new one on the same ports. It lasts 60 seconds on Linux and holds the port meanwhile.
- **Flow control versus congestion control?** Flow control protects the receiver's buffer. Congestion control protects the network.
- **What is slow start?** The window starts small and doubles each round trip until loss or a threshold, so short transfers are limited by latency.
- **How do CUBIC and BBR differ?** CUBIC reacts to packet loss. BBR models the bottleneck bandwidth and round-trip time, so random loss doesn't make it back off.
- **What is head-of-line blocking in TCP?** One missing segment holds back every later byte, even bytes that already arrived.
- **What does "connection reset by peer" mean?** The other side, or something in between, sent a RST: it crashed, closed the socket abruptly, or a middlebox timed out the flow.
