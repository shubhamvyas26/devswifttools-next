---
title: Networking fundamentals
summary: >-
  The networking every backend developer needs, with Go code: the layers,
  TCP's byte stream and how to frame messages on it, UDP, DNS, TLS 1.3,
  connection reuse, timeouts and safe retries.
status: published
updated: '2026-12-06'
level: intermediate
---

# Networking fundamentals

Two services talk over a custom TCP protocol. Each side writes a JSON message with one `Write` and reads it with one `Read`. It works perfectly on a laptop and in the test cluster. In production, across regions, the receiver starts failing with `unexpected end of JSON input`, and sometimes with two messages glued together.

TCP has no messages. It delivers a stream of bytes, in order, and nothing more. One `Write` can arrive as three `Read`s, and two `Write`s can arrive as one. On localhost the packets happened to line up with the writes; over a real network they don't. Most networking bugs in backend code come from a wrong mental model like this one, so this lesson is the model.

## The layers

| Layer | Examples | Job |
|---|---|---|
| Application | HTTP, gRPC, DNS, WebSocket | What the messages mean |
| Security | TLS | Encryption, integrity, proof of identity |
| Transport | TCP, UDP, QUIC | Bytes between two programs, identified by ports |
| Internet | IP | Packets between two machines, identified by IP addresses |
| Link | Ethernet, Wi-Fi | Frames across one physical hop |

Each layer uses the one below and hides its details. A connection is identified by four values: source IP, source port, destination IP, destination port.

## TCP: a reliable byte stream

IP moves individual packets that may be lost, duplicated or reordered. TCP builds a reliable, ordered stream on top: it numbers every byte, acknowledges what arrived, retransmits what didn't, and slows down when the network or the receiver can't keep up.

What TCP doesn't keep is your message boundaries. So every protocol on top of TCP needs **framing**: a way to know where one message ends. The two common ways are a delimiter (HTTP/1.1 headers end with a blank line; many text protocols use `\n`) and a length prefix:

```go
func writeMsg(w io.Writer, msg []byte) error {
	var hdr [4]byte
	binary.BigEndian.PutUint32(hdr[:], uint32(len(msg)))
	if _, err := w.Write(hdr[:]); err != nil {
		return err
	}
	_, err := w.Write(msg)
	return err
}

func readMsg(r io.Reader, max uint32) ([]byte, error) {
	var hdr [4]byte
	if _, err := io.ReadFull(r, hdr[:]); err != nil {
		return nil, err
	}
	n := binary.BigEndian.Uint32(hdr[:])
	if n > max {
		return nil, fmt.Errorf("message too large: %d bytes", n)
	}
	buf := make([]byte, n)
	_, err := io.ReadFull(r, buf)
	return buf, err
}
```

`io.ReadFull` keeps reading until it has exactly the bytes it asked for, however the stream was split. The `max` check matters: without it, a peer can send a length of 4 GB and make you allocate it. For text protocols, `bufio.Scanner` or `bufio.Reader.ReadString('\n')` does the delimiter version.

### The life of a connection

- **Opening** takes a three-way handshake, SYN, SYN-ACK, ACK: one network round trip before any data.
- **Writing** returns once the data is in the kernel's send buffer, *not* when the peer has received it. A successful `Write` proves very little.
- **Closing**: each side sends FIN and gets an ACK, or one side aborts with RST. The side that closes first waits in `TIME_WAIT` for a while; a client that opens and closes connections at a very high rate can run out of local ports this way.
- **Congestion control** starts every new connection slowly and speeds up as packets get through. A fresh connection is slow for its first few round trips: one more reason to reuse connections.

## UDP

UDP sends independent datagrams: no connection, no ordering, no retransmission, but message boundaries *are* kept. It's used where low overhead beats reliability, such as DNS lookups, voice, video and games, and as the base of QUIC, which HTTP/3 runs on.

## DNS

DNS turns `api.example.com` into IP addresses. Answers are cached for their TTL. A slow resolver or a stale cache is a classic cause of latency that shows up in no profile, which is why HTTP clients report DNS time separately and why reusing connections, which skips the lookup, helps so much.

## TLS

TLS gives a connection confidentiality, integrity and authentication through certificates. With TLS 1.3, it costs one extra round trip after TCP's: the client sends its key share in the first message, the server answers with its own plus its certificate, and both derive session keys. A resumed session can send data with no extra round trip at all.

So a brand new HTTPS request to a distant server pays roughly: one round trip for DNS, one for TCP, one for TLS, then one for the request itself. At 100 ms per round trip, that's 400 ms before the first byte of response. On a reused connection, it's 100 ms.

![Sequence diagram: a brand new HTTPS request costs four round trips: a DNS lookup, the TCP handshake, the TLS 1.3 handshake where the client sends its key share and the server answers with its own and its certificate, and finally the request and response; at 100 ms per round trip that is 400 ms before the first byte](/diagrams/go/networking-fundamentals.svg)

## Connection reuse

This is why every serious client keeps a **connection pool**: a set of open connections ready for the next request. In Go, `http.Client` does it for you through its `Transport`, as long as you:

- Reuse one `http.Client` instead of creating one per request.
- Read the response body to the end and close it, so the connection can go back to the pool.

The [HTTP lesson](/learn/go/http-apis) covers the settings. HTTP keep-alive (reusing a connection for the next request) is different from TCP keep-alive (periodic probes that detect a dead peer); Go enables both by default.

## Timeouts and retries

Every network operation needs an upper bound. Without one, a single stuck peer holds a goroutine and a connection forever, and enough of them take a service down. In Go, the context carries the deadline:

```go
ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
defer cancel()

var d net.Dialer
conn, err := d.DialContext(ctx, "tcp", "db.internal:5432")
```

Set timeouts at every stage that can hang: connecting, the TLS handshake, waiting for response headers, the whole request, and idle connections.

Networks fail transiently, so retries are normal, with three conditions:

- **Only retry idempotent operations**, ones where doing it twice has the same effect as once. A GET, yes. A payment, only with an idempotency key.
- **Back off exponentially, with jitter**, so a thousand clients don't retry in lockstep and flatten the recovering server.
- **Cap the attempts** and respect the caller's deadline.

## Other kinds of socket

- **WebSockets** start as an HTTP request with `Upgrade: websocket`, then become a long-lived, two-way message channel over the same connection. Used for chat, live dashboards and collaborative editing.
- **Unix sockets** are addressed by a file path instead of an IP and port. Same machine only, faster than TCP over loopback, and protected by file permissions. `net.Listen("unix", "/run/app.sock")`.

## Questions interviewers ask

- **Does TCP preserve message boundaries?** No. It's a byte stream; you need framing, such as a length prefix or a delimiter.
- **What does a successful `Write` on a socket mean?** The data reached the kernel's send buffer. The peer may not have it yet.
- **Describe the TCP handshake.** SYN, SYN-ACK, ACK: one round trip before data can flow.
- **How many round trips does TLS 1.3 add?** One; zero for a resumed session.
- **Why reuse connections?** To skip the DNS, TCP and TLS round trips and TCP's slow start on every request.
- **When is it safe to retry a request?** When it's idempotent, with exponential backoff, jitter and a cap.
- **What is `TIME_WAIT`?** The state the side that closes first stays in for a while; at high connection rates it can exhaust local ports.
- **TCP or UDP for a video call?** UDP: a late packet is useless, so retransmission only adds delay.
