---
title: Long polling, WebSockets and server-sent events
summary: >-
  Three ways for a server to push updates to a browser or app: short and
  long polling, server-sent events and WebSockets, how each works, what
  each costs at scale, and how to choose for chat, notifications, live
  scores and dashboards.
status: published
updated: '2026-12-07'
level: intermediate
---
## Polling every two seconds

A delivery app showed the rider's position by asking the server every two seconds, "anything new?". With 300,000 open orders at dinner time, that was 150,000 requests a second, and almost all of them got back "no change". The servers spent most of their capacity saying nothing. Switching to a pushed stream, where the server sent a position only when it changed, cut the request load by 95%, and positions appeared sooner.

HTTP was designed for the client to ask and the server to answer. These techniques let the server speak first.

## The options

![Three sequence diagrams: with long polling, the client sends a request that the server holds open until there is news or 30 seconds pass, then the client immediately asks again; with server-sent events, the client opens one HTTP request and the server streams events down it as they happen; with WebSockets, an HTTP request upgrades to a two-way connection over which both sides send messages at any time](/diagrams/system-design/realtime-options.svg)

**Short polling:** ask on a timer. Simplest, works everywhere, wasteful, and updates arrive up to one interval late.

**Long polling:** ask, and the server **holds the request open** until there's something to send or a timeout (say 30 seconds) passes. The client handles the answer and immediately asks again. Updates arrive almost instantly, and it works through any proxy, but every message costs a full HTTP request, and the server holds a waiting request per client.

**Server-sent events (SSE):** the client opens one HTTP request with `Accept: text/event-stream`, and the server keeps the response open, writing events as lines of text. It's one-way (server to client), built into browsers as `EventSource`, which **reconnects automatically** and sends `Last-Event-ID` so the server can resume where it left off. Over HTTP/2, many streams share one connection.

**WebSockets:** an HTTP request with `Upgrade: websocket` turns into a persistent, **two-way** connection. Either side sends messages (text or binary) at any time, with tiny framing overhead. You handle reconnection, missed messages and heartbeats yourself.

## Side by side

| | Long polling | SSE | WebSockets |
|---|---|---|---|
| Direction | Server to client (client sends normal requests) | Server to client | Both ways |
| Transport | Plain HTTP | Plain HTTP | Upgraded TCP connection |
| Reconnect and resume | Natural: each poll is new | Built in | Write it yourself |
| Binary data | Yes | Text only | Yes |
| Through proxies and firewalls | Always | Almost always | Usually; some corporate proxies interfere |
| Server cost per client | A held request | An open connection | An open connection |
| Fits | Fallback, low-frequency updates | Notifications, feeds, live scores, dashboards, streaming AI responses | Chat, multiplayer games, collaborative editing, live location |

## Running persistent connections at scale

- **Connections are long-lived state.** A server with 100,000 open sockets can't be restarted casually; drain connections slowly and have clients reconnect with **jittered backoff**, or a deploy becomes a reconnection storm.
- **Load balancing:** use least-connections, and make sure idle timeouts at load balancers are longer than your heartbeat interval.
- **Fan-out across servers:** a message for user B arrives at the server holding A's connection. Keep a registry of which server holds each user (Redis), and route through pub/sub between servers; the [chat system case study](/learn/system-design/chat-system) works through this.
- **Missed messages:** connections drop. Give messages sequence numbers and let clients fetch everything after the last one they saw.
- **Mobile apps in the background** can't keep sockets open; use push notifications to wake them.

## Choosing

- Only the server sends, and updates are occasional to moderate: **SSE**.
- Both sides send often, or you need binary or very low latency: **WebSockets**.
- You must work through anything, or updates are rare: **long polling**.
- Peer-to-peer audio and video: **WebRTC**, which uses UDP; see [TCP and UDP](/learn/system-design/tcp-and-udp).

## Questions interviewers ask

1. **How does long polling work?** The server holds each request open until there's news or a timeout, then the client immediately asks again.
2. **SSE or WebSockets for a live sports score page?** SSE: data flows one way, and it reconnects and resumes automatically over plain HTTP.
3. **Why WebSockets for chat?** Both sides send messages frequently, and one persistent two-way connection avoids a request per message.
4. **How do you deliver a message to a user connected to a different server?** Look up which server holds their connection and forward it through pub/sub between servers.
5. **What happens to WebSocket clients when you deploy?** Their connections drop; drain gradually and have clients reconnect with jittered backoff and resume from their last sequence number.
