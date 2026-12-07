---
title: HTTP in Node
summary: >-
  The node:http module without a framework: requests and responses as
  streams, status codes and headers, reading bodies safely, server
  timeouts, keep-alive, making requests with fetch and timeouts, HTTPS
  and certificates, HTTP/2, and what frameworks add on top.
status: published
updated: '2026-12-06'
level: intermediate
---

# HTTP in Node

A checkout service calls a payment provider with `fetch`. One afternoon the provider slows down: its responses start taking minutes. Checkout requests pile up, each one waiting on the provider, until the service runs out of memory and database connections, and every page fails, including pages that never touch payments.

`fetch` has no overall deadline by default; it waits as long as the server keeps the connection open. Every outgoing call needs a timeout that matches what your own caller will tolerate:

```js
const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
```

That one option turns "the provider is slow" into "checkout fails fast with a clear error" instead of "everything is down". The rest of this lesson covers HTTP in Node from both sides, server and client.

## A server without a framework

```js
import http from "node:http";

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true }));
  }
  res.writeHead(404).end();
});
server.listen(3000);
```

`req` is a readable stream (`IncomingMessage`) with `method`, `url` and `headers` (lowercased names). `res` is a writable stream (`ServerResponse`): set the status and headers, write the body, `end()`. Forgetting `end()` leaves the client hanging until it times out.

Parse the URL with `new URL(req.url, "http://localhost")` to get `pathname` and `searchParams`.

## Reading a body safely

The body arrives as a stream. Read it with a size limit, or one client can send gigabytes:

```js
import { json } from "node:stream/consumers";

if (Number(req.headers["content-length"] ?? 0) > 1_000_000) {
  return res.writeHead(413).end();
}
const body = await json(req);
```

A missing or lying `Content-Length` (chunked uploads) still needs a running byte count; frameworks' body parsers do this (`express.json({ limit: "100kb" })` answers 413).

## Status codes that matter

| Code | Use |
|---|---|
| 200, 201, 204 | OK; created (with `Location`); OK with no body |
| 301, 302, 304 | Moved permanently; found (temporary); not modified (cache hit) |
| 400, 401, 403, 404 | Bad input; not authenticated; not allowed; not found |
| 409, 413, 422, 429 | Conflict; too large; valid syntax but invalid data; rate limited |
| 500, 502, 503, 504 | Bug; bad upstream response; unavailable (overload, maintenance); upstream timeout |

## Server timeouts

![Flowchart of a connection's lifetime with Node's server timeouts: the headers must arrive within headersTimeout, 60 seconds by default, the whole request within requestTimeout, 300 seconds, and an idle keep-alive connection is closed after keepAliveTimeout, 5 seconds](/diagrams/nodejs/http-https-fundamentals.svg)

Node's defaults, verified on Node 26:

| Setting | Default | Protects against |
|---|---|---|
| `server.headersTimeout` | 60 s | Clients that send headers very slowly (Slowloris) |
| `server.requestTimeout` | 300 s | Whole requests that never finish |
| `server.keepAliveTimeout` | 5 s | Idle keep-alive connections |

Behind a load balancer, set `keepAliveTimeout` **longer** than the balancer's idle timeout (AWS ALB uses 60 s). Otherwise Node closes a connection just as the balancer reuses it, and clients get sporadic 502 errors.

## Making requests

`fetch` is global (Node 18, stable 21), built on the `undici` library, and is the default choice. The client side has its own rules:

- **Always set a timeout** with `AbortSignal.timeout`.
- **Check `res.ok`**: `fetch` only rejects on network failure, not on 404 or 500.
- **Consume or cancel the body** (`await res.text()`, or `res.body?.cancel()`), or the connection can't be reused.
- **Retry only safe cases**: idempotent requests, on timeouts, 502/503/504 or 429, with exponential backoff and jitter, and a limit.
- Connections are kept alive and reused by default (the global agent has `keepAlive: true` since Node 19), which saves a TCP and TLS handshake per request.

## HTTPS and HTTP/2

`https.createServer({ key, cert }, handler)` serves TLS directly. In production, TLS is usually terminated at a load balancer or reverse proxy (nginx, Caddy, a cloud load balancer), and Node speaks plain HTTP behind it; then trust `X-Forwarded-For` and `X-Forwarded-Proto` only from that proxy.

Never disable certificate checks (`NODE_TLS_REJECT_UNAUTHORIZED=0`) outside a local experiment: it makes every HTTPS call open to interception. For internal certificate authorities, pass the CA certificate, or use `--use-system-ca` (Node 23.8) to trust the operating system's store.

`node:http2` supports multiplexing many requests over one connection. Browsers only use HTTP/2 over TLS, so it's mostly relevant when Node terminates TLS itself, or for gRPC.

## What frameworks add

Routing with parameters, body parsing with limits, middleware, error handling, content negotiation and cookies. Express, Fastify, Hono and Koa all sit on `node:http`. Knowing the layer underneath explains their behaviour, and their limits ([REST APIs](/learn/nodejs/building-rest-apis), [Express](/learn/nodejs/express-framework)).

## Questions interviewers ask

- **Why does every outgoing HTTP call need a timeout?** A slow upstream otherwise ties up resources until the whole service fails.
- **Does `fetch` reject on a 500 response?** No; check `res.ok`. It rejects only on network errors and aborts.
- **Why limit request body size?** Without a limit, a client can exhaust memory.
- **Why set `keepAliveTimeout` above the load balancer's idle timeout?** So Node doesn't close connections the balancer is about to reuse, causing 502s.
- **What is `headersTimeout` for?** Closing clients that send headers too slowly (Slowloris attacks).
- **When should you retry a failed request?** For idempotent requests on timeouts, 429 and 5xx gateway errors, with backoff, jitter and a cap.
- **401 versus 403?** 401: not authenticated; 403: authenticated but not allowed.
