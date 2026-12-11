---
title: 'UDP: when you want packets, not a stream'
summary: >-
  UDP sends a datagram and forgets it. Why that is exactly right for DNS,
  calls, games and QUIC, what you have to build yourself, and the traps of
  datagram size and NAT timeouts.
status: published
updated: '2026-12-11'
level: beginner
---

# UDP: when you want packets, not a stream

You build a voice chat feature over TCP because TCP is "reliable". On a good connection it sounds fine. On a train, the audio freezes for a second, then plays back sped up, and the conversation falls apart.

TCP did its job too well. When a packet was lost, it held back every packet after it until the lost one had been resent and arrived. For a file, that's what you want. For live audio, a 300 ms old sound is worse than a tiny gap: by the time it plays, the conversation has moved on. Live audio wants **UDP**, which delivers what arrives as soon as it arrives and leaves the rest to you.

## What UDP gives you, and what it doesn't

UDP (RFC 768, from 1980 and essentially unchanged) adds almost nothing to IP: source and destination ports, a length and a checksum. Eight bytes of header. Each `send` becomes one **datagram**, and each `receive` gets one whole datagram or nothing.

What it doesn't do:

- no connection and no handshake: the first packet already carries data
- no retransmission: lost datagrams stay lost
- no ordering: datagrams can arrive in any order
- no congestion control: nothing slows you down when the network is full

That last one is a responsibility, not a feature. An app that blasts UDP without pacing itself hurts everyone sharing the link, including itself.

## Same loss, two contracts

![Flowchart comparing TCP and UDP when packet 3 of 6 is lost: with TCP, packets 4, 5 and 6 wait in a buffer, which is head-of-line blocking, until 3 is resent and everything is delivered in order; with UDP, 4, 5 and 6 are delivered at once and the application decides whether to skip 3 or ask for it again](/diagrams/net-udp/compare.svg)

The choice comes down to who should decide what a loss means. TCP decides for you: every byte, in order, however long it takes. UDP hands that decision to the application, which often knows better. A game only cares about the newest position. A video call would rather conceal a gap than stall. A DNS client just asks again.

## Who uses UDP today

![Flowchart: UDP, with its 8-byte header of ports, length and checksum, carries QUIC and HTTP/3 which rebuild reliability in user space, DNS with one small question and one answer, calls and video over WebRTC where late audio is useless, games where the newest position beats old ones, and the WireGuard VPN](/diagrams/net-udp/uses.svg)

- **DNS**: one small question, one small answer. A handshake would double the cost. If no reply comes, the client retries.
- **WebRTC calls and video**: audio and video go over SRTP on UDP, with their own jitter buffers and loss concealment.
- **Games**: state updates many times per second. Old updates are worthless once a newer one arrives.
- **WireGuard**: the VPN runs over UDP so it doesn't stack TCP's retransmissions on top of the TCP connections it carries.
- **QUIC and HTTP/3**: the most important one now. QUIC rebuilds reliability, ordering per stream, congestion control and encryption on top of UDP, in user space. It uses UDP because the internet's routers and firewalls already pass UDP, while a brand-new transport protocol would be blocked. A large share of web traffic is now UDP for that reason.

## Building on UDP

If you use UDP directly, you take on the parts TCP would have done:

- **Size.** Keep datagrams under about 1,200 bytes of payload. Larger ones get fragmented or dropped on paths with a smaller MTU (tunnels and VPNs especially), and one lost fragment loses the whole datagram. QUIC uses 1,200 bytes as its minimum for exactly this reason.
- **Loss.** Decide per message: resend, skip, or send a newer value instead.
- **Order.** Number your messages if order matters, and drop stale ones.
- **Pacing.** Don't send faster than the path can carry, and back off when you see loss.
- **Security.** UDP has no handshake to prove the sender's address, so a forged source address is easy. That's what makes UDP services like DNS, NTP and memcached useful for amplification attacks: a small forged request triggers a large reply aimed at a victim. Never send a reply much bigger than the request to an unverified address.

In most cases, if you want reliability over UDP, don't write it yourself: use QUIC (there are mature libraries for Go, Rust, C, Java and Node).

## Mistakes that bite

### Expecting firewalls and NAT to keep the path open

There's no connection, so NAT devices guess when a UDP "flow" has ended, often after only 30 seconds of silence. Send a small keepalive every 15 to 25 seconds if you need to receive packets on an idle flow.

### Treating a read as a stream

One `recv` gets one datagram. If your buffer is smaller than the datagram, the rest is silently thrown away. Size your buffer for the largest datagram you expect.

### Testing only on localhost

On loopback, nothing is ever lost or reordered. Test with real loss, for example with `tc netem` on Linux, before you trust UDP code.

## Questions interviewers ask

- **TCP versus UDP?** TCP gives an ordered, reliable byte stream with a handshake and congestion control. UDP sends independent datagrams with no guarantees and no setup.
- **Why does DNS use UDP?** A query and answer each fit in one packet, so a handshake would just add a round trip. It retries on loss and falls back to TCP for big answers.
- **Why is QUIC built on UDP?** Middleboxes already pass UDP, and building in user space lets QUIC evolve without waiting for operating systems.
- **When would you choose UDP for an app?** When late data is worthless, as in live audio, video and games, and the app can handle loss better than blind retransmission.
- **What is a UDP amplification attack?** An attacker forges the victim's address in small requests to UDP servers that send back much larger replies.
- **How big should a UDP datagram be?** Small enough to avoid fragmentation, which in practice means around 1,200 bytes of payload.
