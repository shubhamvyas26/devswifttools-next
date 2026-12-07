---
title: WebSockets and real-time
summary: >-
  Real-time communication from Node: WebSockets with the ws library and
  Node's global WebSocket client, heartbeats for dead connections,
  backpressure for slow clients, authentication, scaling across
  instances with pub/sub, and when Server-Sent Events or polling are
  simpler.
status: published
updated: '2026-12-06'
level: intermediate
---

# WebSockets and real-time

A live dashboard pushes updates to connected browsers over WebSockets. The server's memory climbs steadily for days, and the "connected users" count shows far more users than are actually online. Laptops that closed their lids, phones that lost signal and Wi-Fi that dropped never sent a close frame. As far as the server knows, those connections are still open, and it keeps sending updates into them.

Detecting dead connections is the server's job. The `ws` library's documented pattern is a **heartbeat**: ping every client periodically, and terminate any that didn't answer the last ping:

```js
import { WebSocketServer } from "ws";
const wss = new WebSocketServer({ server }); // share the HTTP server's port

wss.on("connection", ws => {
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
  ws.on("error", err => log(err));
});

const interval = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);
wss.on("close", () => clearInterval(interval));
```

Browsers answer pings automatically. Thirty seconds also keeps idle connections from being dropped by proxies and load balancers, many of which close connections idle for 60 seconds.

## What WebSockets are

A WebSocket starts as an HTTP request with `Upgrade: websocket`; if the server agrees (status 101), the TCP connection becomes a **full-duplex, message-framed** channel: either side can send at any time, and messages arrive whole (unlike raw [TCP](/learn/nodejs/tcp-udp-networking)).

- **Server side:** Node has no built-in WebSocket server; `ws` is the standard library (Socket.IO builds rooms, reconnection and fallbacks on top, with its own protocol).
- **Client side:** Node 22 has a global, browser-compatible `WebSocket`, so a Node service can connect to a WebSocket API without a package.

## Sending to many clients

```js
function broadcast(data) {
  const msg = JSON.stringify(data);
  for (const ws of wss.clients) {
    if (ws.readyState === ws.OPEN && ws.bufferedAmount < 1_000_000) {
      ws.send(msg);
    }
  }
}
```

`bufferedAmount` is the data queued but not yet sent. A client on a slow connection makes it grow without limit, the same backpressure problem as [streams](/learn/nodejs/streams-and-buffers). Skip, drop or disconnect clients that fall too far behind, rather than buffering for them.

## Authentication and security

Browsers can't set custom headers on WebSocket requests. Common options:

- **Cookies**: the upgrade request carries them automatically. Then you must check the `Origin` header, or any website can open a socket using your users' cookies (cross-site WebSocket hijacking).
- **A short-lived token** in the URL or the first message, obtained from an authenticated HTTP endpoint.

Authenticate during the upgrade (`server.on("upgrade")` with `noServer: true` in `ws`) and reject before accepting the connection. Validate every incoming message like any other untrusted input, set `maxPayload`, and rate-limit messages per connection.

## Scaling out

![Diagram: client A is connected to server 1 and client B to server 2; when A sends a message, server 1 publishes it to Redis pub/sub, and every server, including server 2, receives it and forwards it to its own connected clients](/diagrams/nodejs/websockets-realtime.svg)

Each server instance only knows its own connections. With two instances, a message published on instance A never reaches clients connected to B. The usual fix is a **pub/sub backbone**: each instance subscribes to a channel in Redis (or NATS, Kafka) and broadcasts what it receives to its local clients.

Load balancers need WebSocket support and long idle timeouts; sticky sessions are only needed for protocols with HTTP fallbacks such as Socket.IO's long-polling.

## Simpler alternatives

| Need | Use |
|---|---|
| Server pushes updates; client rarely sends | **Server-Sent Events** (SSE): plain HTTP, `text/event-stream`, automatic reconnection in browsers, works through most proxies |
| Updates every few minutes | Polling, with ETags so unchanged responses are cheap |
| Both directions, low latency (chat, collaboration, games) | WebSockets |
| Peer-to-peer media | WebRTC |

SSE covers notifications, progress bars, live feeds and streaming AI responses with much less machinery than WebSockets.

## Questions interviewers ask

- **How do you detect dead WebSocket connections?** Server-side ping/pong heartbeats; terminate clients that miss a pong.
- **How does a WebSocket connection start?** An HTTP request with `Upgrade: websocket`, answered with 101 Switching Protocols.
- **How do you scale WebSockets across several servers?** A pub/sub backbone such as Redis that every instance subscribes to.
- **What is cross-site WebSocket hijacking?** Another site opening a socket with the user's cookies; prevent it by checking `Origin` or using tokens.
- **WebSockets versus Server-Sent Events?** WebSockets are bidirectional; SSE is server-to-client over plain HTTP with built-in reconnection.
- **What happens when a client reads slowly?** Data buffers on the server; check `bufferedAmount` and drop or disconnect slow clients.
