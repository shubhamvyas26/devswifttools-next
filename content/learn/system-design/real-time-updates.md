---
title: Long polling, WebSockets and server-sent events
summary: >-
  How a server pushes updates to a browser: long polling, WebSockets and
  server-sent events, how each works, their advantages and
  disadvantages, how they compare, running many persistent connections,
  and choosing between them.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## "An abuse of HTTP"

The standard that defines WebSockets begins by admitting how the web had been doing real-time updates before it: "Historically, creating web applications that need bidirectional communication between a client and a server (e.g., instant messaging and gaming applications) has required an abuse of HTTP to poll the server for updates while sending upstream notifications as distinct HTTP calls" ([RFC 6455](https://www.rfc-editor.org/rfc/rfc6455)).

The web was built around clients asking and servers answering. The client always starts the exchange, so there was no way for a server to send data to a client on its own, without being asked first. Chat, live scores, notifications and collaborative editing all need exactly that. This lesson covers the three common ways around it.

![Three sequence diagrams: with long polling, the client sends a request that the server holds open until there is news or 30 seconds pass, then the client immediately asks again; with server-sent events, the client opens one HTTP request and the server streams events down it as they happen; with WebSockets, an HTTP request upgrades to a two-way connection over which both sides send messages at any time](/diagrams/prep/real-time-updates/options.svg)

## Long polling

Long polling is a way for the server to send information to the client as soon as it has some, without waiting for the client to ask at the right moment. The server doesn't answer a request straight away. It holds it open, and responds only when there's a new message, or when a timeout is reached.

As soon as the client gets a response, it sends a new request, so there's always one waiting at the server for the next message. That imitates the server pushing data.

### How it works

1. The client sends a request and waits for a response.
2. The server receives the request and holds it until there's an update.
3. When there's an update, or the timeout passes, the server responds.
4. The client receives the response and immediately, or after a short interval, sends a new request.

### Advantages

- Easy to implement, and fine for small projects.
- Works almost everywhere, since it's plain HTTP.

### Disadvantages

The main drawback is that it usually doesn't scale well:

- Every message means a new request, with its headers and handling, which is heavy for the server.
- Messages can arrive out of order when several requests overlap.
- Latency rises: after each response, a message can't be sent until the client's next request arrives.

## WebSockets

WebSocket provides a full-duplex channel, communication in both directions at once, over a single TCP connection. The connection stays open, and either side can send data at any time.

The client opens a WebSocket connection with a handshake. If it succeeds, client and server can exchange data both ways whenever they want, with much less overhead per message than HTTP polling. The protocol gives servers a standard way to send content without being asked, and lets messages flow in both directions while the connection stays open.

### How it works

1. The client starts the WebSocket handshake by sending an ordinary HTTP request.
2. The request includes an `Upgrade: websocket` header, asking to switch from HTTP to the WebSocket protocol (`ws://`, or `wss://` over TLS).
3. The server responds, accepting the handshake.
4. Once the client receives the successful response, the WebSocket connection is open.
5. Client and server can now send data in both directions, in real time.
6. The connection closes when either side decides to close it.

### Advantages

- Full-duplex, asynchronous messaging.
- An origin-based security model: the browser sends the page's origin with the handshake, and the server can refuse origins it doesn't trust.
- Little overhead per message for both client and server.

### Disadvantages

- A dropped connection isn't restored automatically; the client must reconnect, and work out what it missed.
- Some old browsers and some corporate proxies don't support it, which matters less every year.

## Server-sent events

Server-sent events (SSE) keep a long-lived connection from the client to the server, over which the server pushes data whenever it has some. In the browser, the client uses the `EventSource` API, and the server responds with the `text/event-stream` content type and sends messages as lines of text ([HTML standard](https://html.spec.whatwg.org/multipage/server-sent-events.html)).

It's one-way: once the client opens the connection, only the server sends on it. The client sends anything else as ordinary HTTP requests.

### How it works

1. The client makes a request to the server.
2. The connection is established and stays open.
3. The server sends events down it whenever there's new data.

### Advantages

- Simple to implement and use on both client and server.
- Supported by all modern browsers, which also reconnect automatically and can resume from the last event received.
- No trouble with firewalls, since it's ordinary HTTP.

### Disadvantages

- One-way only, which limits what it can do.
- A low limit on open connections over HTTP/1.1. MDN warns that "When not used over HTTP/2, SSE suffers from a limitation to the maximum number of open connections", which "is per browser and set to a very low number (6)" ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)). Over HTTP/2, many streams share one connection.
- Text only; binary data has to be encoded, for example as Base64.

## Side by side

| | Long polling | SSE | WebSockets |
|---|---|---|---|
| Direction | Server to client (client sends normal requests) | Server to client | Both ways |
| Transport | Plain HTTP | Plain HTTP | Upgraded TCP connection |
| Reconnect and resume | Natural: each poll is new | Built in | Write it yourself |
| Binary data | Yes | Text only | Yes |
| Through proxies and firewalls | Always | Almost always | Usually; some corporate proxies interfere |
| Server cost per client | A held request | An open connection | An open connection |
| Fits | Fallback, infrequent updates | Notifications, feeds, live scores, dashboards, streaming AI responses | Chat, multiplayer games, collaborative editing, live location |

## Running persistent connections at scale

- **Connections are long-lived state.** A server holding 100,000 open connections can't be restarted casually. Drain connections gradually, and have clients reconnect with jittered backoff, or a deployment becomes a storm of reconnections.
- **Load balancing:** use least connections, and make sure load balancers' idle timeouts are longer than your heartbeat interval ([load balancers](/learn/system-design/load-balancers)).
- **Messages across servers:** a message for user B may arrive at the server holding user A's connection. Keep a registry of which server holds each user, and route between servers with [pub/sub](/learn/system-design/publish-subscribe); the [chat system case study](/learn/system-design/chat-system) works through this.
- **Missed messages:** connections drop. Give messages sequence numbers, and let clients fetch everything after the last one they saw.
- **Mobile apps in the background** can't keep connections open; use push notifications to wake them.

## Choosing

- Only the server sends, and updates are occasional to moderate: **SSE**.
- Both sides send often, or you need binary data or very low latency: **WebSockets**.
- It must work through anything, or updates are rare: **long polling**.
- Peer-to-peer audio and video: **WebRTC**, which runs over UDP ([TCP and UDP](/learn/system-design/tcp-and-udp)).

## Questions interviewers ask

1. **How does long polling differ from ordinary polling?** The server holds the request open until there's news, instead of answering "nothing yet" straight away.
2. **SSE or WebSockets for live sports scores?** SSE: only the server sends, and it reconnects automatically.
3. **How does a WebSocket connection start?** As an HTTP request with an `Upgrade: websocket` header, which the server accepts.
4. **A user's message arrives at a server that doesn't hold the recipient's connection. What now?** Look up which server does, and forward it through pub/sub between servers.

## Sources

- IETF, [RFC 6455: The WebSocket Protocol](https://www.rfc-editor.org/rfc/rfc6455)
- WHATWG, [HTML standard: server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html)
- MDN, [EventSource](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)
