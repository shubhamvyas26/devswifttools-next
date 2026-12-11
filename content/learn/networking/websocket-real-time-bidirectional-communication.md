---
title: 'WebSockets: a two-way connection to the browser'
summary: >-
  How a WebSocket starts as an HTTP request, when you need one instead of
  Server-Sent Events or polling, and what it takes to run thousands of
  long-lived connections behind load balancers.
status: published
updated: '2026-12-11'
level: intermediate
---

# WebSockets: a two-way connection to the browser

Your chat app works perfectly in development. In production, behind a load balancer, users complain that messages stop arriving after about a minute of quiet, and that they sometimes miss messages sent by people on "the other server".

Two things are going on. The load balancer closes connections that are idle for 60 seconds, and the app never sends anything to keep them alive. And each WebSocket is pinned to one server, so a message that arrives at server A never reaches users connected to server B. WebSockets are easy to open. Running them at scale is about the connections, not the protocol.

## An HTTP request that turns into a socket

![Sequence diagram: the browser sends GET /chat with Upgrade: websocket and a Sec-WebSocket-Key; the server answers 101 Switching Protocols with Sec-WebSocket-Accept; from then on both sides send frames at any time, the server sending a new message from Ana and the browser sending a typing indicator, and the server sends a ping that the browser answers with a pong](/diagrams/net-websocket/upgrade.svg)

A WebSocket (RFC 6455) starts as an ordinary HTTP GET with `Upgrade: websocket`. If the server agrees, it replies **101 Switching Protocols**, and the same TCP connection stops speaking HTTP. From then on, either side can send **frames** (text, binary, ping, pong, close) whenever it likes, with only a few bytes of overhead each.

```js
const ws = new WebSocket('wss://chat.example.com/ws')
ws.onmessage = (e) => render(JSON.parse(e.data))
ws.onclose = () => setTimeout(connect, backoff()) // always reconnect
ws.send(JSON.stringify({ type: 'typing' }))
```

Use `wss://` (WebSocket over TLS) always. Plain `ws://` gets mangled by proxies, and the data is readable by anyone on the path. WebSockets can also run over HTTP/2 (RFC 8441) and HTTP/3 (RFC 9220), sharing a connection with ordinary requests, but most deployments still use the HTTP/1.1 upgrade.

## Do you need one?

![Flowchart: first ask whether the client also sends often; if yes, use a WebSocket, as for chat, multiplayer and collaborative editing; if no, ask whether a refresh every few seconds is enough; if yes, use plain polling, as for dashboards and job status; if no, use Server-Sent Events, as for feeds, notifications and LLM token streams](/diagrams/net-websocket/choose.svg)

A lot of "real-time" features only push from the server to the browser. For those, **Server-Sent Events** (`EventSource`) are simpler: an ordinary HTTP response that stays open and streams `data:` lines. SSE goes through every proxy, reconnects on its own, can resume from the last event ID, and works over HTTP/2 without the old six-connection limit. Streaming LLM responses token by token is now the most common use of SSE.

Choose a WebSocket when the client sends a lot too: chat, multiplayer games, collaborative editors, live trading screens. For a dashboard that refreshes every 10 seconds, plain polling is cheaper to build and run than either.

**WebTransport**, built on HTTP/3, is the newer option. It offers several streams plus unreliable datagrams, which suits games and media. Browser support is still uneven, so check it before you rely on it.

## Running WebSockets at scale

- **Keepalives.** Send a ping (or an app-level heartbeat) every 20 to 30 seconds, shorter than the idle timeout of every load balancer and proxy on the path. That fixes the first bug.
- **Fan-out between servers.** Each connection lives on one server. When a message must reach users on other servers, publish it through a shared broker, such as Redis pub/sub, NATS or Kafka, that every server subscribes to. That fixes the second bug.
- **Reconnects.** Connections will drop: deploys, phones sleeping, networks changing. Clients must reconnect with exponential backoff plus jitter, or a deploy turns into a thundering herd of 50,000 reconnections in the same second. After reconnecting, the client fetches what it missed.
- **Deploys.** Draining a server means closing every connection on it. Close them gradually and let clients reconnect elsewhere.
- **Authentication.** Browsers can't set custom headers on the WebSocket handshake. Use a cookie, or a short-lived token sent in the first message. Avoid long-lived tokens in the URL, where they end up in logs.
- **Origin check.** Always check the `Origin` header on the handshake. Otherwise any website can open a socket to your server with the user's cookies (cross-site WebSocket hijacking).

## Mistakes that bite

### No backpressure

If a client reads slowly, messages queue up in server memory. Limit the per-connection buffer, and drop or disconnect slow consumers.

### Treating the socket as reliable

A message sent just before a disconnect may never arrive. Give messages IDs, and let clients ask for anything after the last ID they saw.

## Questions interviewers ask

- **How does a WebSocket connection start?** As an HTTP GET with `Upgrade: websocket`. The server answers 101 and the connection switches to WebSocket frames.
- **WebSocket versus SSE?** WebSocket is two-way. SSE is server-to-client only, but it's plain HTTP, simpler and reconnects by itself.
- **WebSocket versus long polling?** Long polling sends a new HTTP request after each response. WebSocket keeps one connection open with tiny frames.
- **How do you scale WebSockets across servers?** Sticky connections per server plus a pub/sub broker to fan messages out to every server.
- **Why do idle WebSockets drop?** Proxies and load balancers have idle timeouts. Send heartbeats more often than the shortest one.
- **How do you authenticate a WebSocket?** A cookie with an Origin check, or a short-lived token in the first message.
