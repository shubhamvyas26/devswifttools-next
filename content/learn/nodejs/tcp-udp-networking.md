---
title: TCP and UDP
summary: >-
  Network programming with node:net and node:dgram: TCP as a byte stream
  and why messages need framing, servers and sockets, half-open
  connections and keepalive, timeouts, UDP datagrams and when to use
  them, and how HTTP, TLS and WebSockets sit on top.
status: published
updated: '2026-12-06'
level: intermediate
---

# TCP and UDP

A chat server receives newline-free JSON messages over TCP and parses each `data` event:

```js
socket.on("data", chunk => handle(JSON.parse(chunk)));
```

In local tests it works. In production, `JSON.parse` throws `Unexpected end of JSON input` on some messages and `Unexpected non-whitespace character` on others. A client that wrote three messages in quick succession was received, on one machine, as **one** `data` event containing all three. Over a real network, a large message can just as easily arrive split across several events.

TCP is a **byte stream**, not a message stream. It guarantees the bytes arrive in order, not where one `write` ended and the next began. Every protocol on TCP needs **framing**: a way to find message boundaries. The simplest is a delimiter, such as newline-delimited JSON:

```js
let buffered = "";
socket.setEncoding("utf8");
socket.on("data", chunk => {
  buffered += chunk;
  let i;
  while ((i = buffered.indexOf("\n")) !== -1) {
    handle(JSON.parse(buffered.slice(0, i)));
    buffered = buffered.slice(i + 1);
  }
});
```

The other common approach is a length prefix: send the message size (say, 4 bytes) and then that many bytes. HTTP uses both: delimited headers, then a `Content-Length` or chunked body.

## A TCP server and client

```js
import net from "node:net";

const server = net.createServer(socket => {
  socket.on("data", chunk => socket.write(chunk)); // echo
  socket.on("error", err => log(err));             // e.g. ECONNRESET
});
server.listen(4000);

const client = net.connect(4000, "localhost");
client.on("connect", () => client.write("hello\n"));
```

Each `socket` is a [duplex stream](/learn/nodejs/streams-and-buffers): you can `pipeline` it, and backpressure works as with files. Always attach an `error` handler; a client that disconnects abruptly emits `ECONNRESET`, which would otherwise crash the process.

## Connections that die quietly

![Sequence diagram: a peer's machine loses power without sending FIN; with keepalive enabled, after the idle delay the kernel sends probes, gets no answer and closes the socket with ETIMEDOUT; without it the socket would stay open forever](/diagrams/nodejs/tcp-udp-networking.svg)

If a client's machine loses power or its network drops, no packet says so. The server's socket stays "open" indefinitely, holding memory: a **half-open** connection. Defences:

- `socket.setTimeout(ms)` emits `timeout` after inactivity; then `socket.destroy()`.
- `socket.setKeepAlive(true, 60_000)` makes the OS probe idle connections.
- Application-level heartbeats (ping/pong messages), which also detect stuck peers, not just dead ones. WebSockets do this ([WebSockets](/learn/nodejs/websockets-realtime)).

`socket.end()` closes gracefully (sends FIN, lets pending data flush); `socket.destroy()` closes immediately.

## UDP

UDP sends independent **datagrams**: no connection, no ordering, no retransmission, no congestion control. A datagram arrives whole or not at all.

```js
import dgram from "node:dgram";
const sock = dgram.createSocket("udp4");
sock.on("message", (msg, rinfo) => console.log(msg.toString(), rinfo.address));
sock.bind(5000);
sock.send("ping", 5000, "127.0.0.1");
```

| | TCP | UDP |
|---|---|---|
| Delivery | Reliable, ordered | Best effort, may be lost, duplicated or reordered |
| Unit | Byte stream | Datagrams |
| Setup | Handshake | None |
| Used by | HTTP/1.1, HTTP/2, databases, SSH | DNS, video and voice calls, games, metrics (StatsD), QUIC (HTTP/3) |

Use UDP when fresh data matters more than complete data (a lost position update in a game will be replaced by the next one), or when you build reliability yourself, as QUIC does.

## The layers above

| Module | Adds |
|---|---|
| `node:tls` | Encryption and certificates over TCP |
| `node:http`, `node:https` | HTTP/1.1 on TCP or TLS |
| `node:http2` | HTTP/2: multiplexed streams over one connection |
| WebSocket (`ws`, global client) | Message framing and full duplex, upgraded from HTTP |

Most applications use those layers rather than raw sockets. Raw TCP is for custom protocols, proxies, and talking to systems like Redis or databases when writing drivers.

## Questions interviewers ask

- **Why can one `data` event contain two messages?** TCP is a byte stream with no message boundaries; framing is the application's job.
- **How do you frame messages over TCP?** A delimiter (newline-delimited JSON) or a length prefix.
- **TCP versus UDP?** TCP is reliable, ordered and connection-based; UDP is connectionless, best-effort datagrams with less latency.
- **What is a half-open connection, and how do you detect it?** A peer that vanished without closing; detect with timeouts, TCP keepalive or heartbeats.
- **`socket.end()` versus `socket.destroy()`?** `end` closes gracefully after flushing; `destroy` closes immediately.
- **Why must sockets have an `error` listener?** Abrupt disconnects emit `ECONNRESET`, which would otherwise crash the process.
