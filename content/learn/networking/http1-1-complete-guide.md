---
title: HTTP/1.1, the protocol everything else copies
summary: >-
  What an HTTP request and response actually look like on the wire, methods
  and status codes that matter, caching headers, keep-alive, and the
  one-request-at-a-time limit that HTTP/2 and HTTP/3 were built to remove.
status: published
updated: '2026-12-11'
level: beginner
---

# HTTP/1.1, the protocol everything else copies

You add a caching layer, deploy a fix to your CSS, and users keep getting the old styles for days. Hard refresh fixes it for you, but you can't ask every visitor to do that. Meanwhile your API, which should never be cached, sometimes returns another user's data through a corporate proxy.

Both bugs are HTTP headers. The CSS was served with `Cache-Control: max-age=604800` under a fixed URL, so browsers were told it was fine for a week. The API response had no `Cache-Control` at all, and a shared cache decided it was cacheable. HTTP's semantics, its methods, status codes and headers, are the same whether the bytes travel over HTTP/1.1, HTTP/2 or HTTP/3. Learn them once on HTTP/1.1, where you can read the raw text.

## A request is text

![Flowchart: a request is a request line such as GET /orders/42 HTTP/1.1, then headers such as Host, Accept, Authorization and Cookie, then a blank line and an optional body. The server answers with a status line, HTTP/1.1 200 OK, then response headers such as Content-Type, Cache-Control and ETag, then a body whose length is given by Content-Length or chunked encoding](/diagrams/net-http1/request.svg)

```http
GET /orders/42 HTTP/1.1
Host: api.example.com
Accept: application/json
Authorization: Bearer eyJhbGciOi...

```

The blank line ends the headers. The response has the same shape: a status line, headers, a blank line, then the body. You can type a request by hand with `nc example.com 80`, and `curl -v` shows you both sides. Since 2022 the spec has been split into RFC 9110 (semantics, shared by every HTTP version), RFC 9111 (caching) and RFC 9112 (the HTTP/1.1 wire format).

The `Host` header is required in HTTP/1.1. It's what lets one IP address serve thousands of sites.

## Methods and status codes worth knowing

- **GET** reads. It must be **safe** (no side effects), which is what lets caches and prefetchers call it freely.
- **PUT** and **DELETE** are **idempotent**: doing them twice has the same effect as doing them once. That makes them safe to retry.
- **POST** is neither. A retried POST may create two orders, which is why payment APIs use idempotency keys.
- **PATCH** changes part of a resource.

For status codes, learn the families: 2xx success, 3xx go elsewhere, 4xx the client got something wrong, 5xx the server failed. The ones that cause the most confusion:

- **401** means "who are you?" (not authenticated). **403** means "I know who you are, and no".
- **404** not found, **409** conflict, **422** valid syntax but invalid content, **429** too many requests (with a `Retry-After` header).
- **502** the proxy got a bad answer from upstream, **503** temporarily unavailable, **504** the upstream timed out.
- **301/308** are permanent redirects, **302/307** temporary. 307 and 308 keep the method and body. 301 and 302 may turn a POST into a GET.

## Caching

Caching is driven by response headers:

- `Cache-Control: max-age=31536000, immutable` for files whose URL contains a content hash (`app.3f9a1c.css`). Change the file and the URL changes, so caching it for a year is safe. This is the fix for the CSS bug.
- `Cache-Control: no-cache` means "store it, but check with me before reusing it". With an `ETag`, the browser sends `If-None-Match` and the server answers **304 Not Modified** with no body.
- `Cache-Control: no-store` means never store it. Use it for anything with personal data.
- `Cache-Control: private` allows the browser to cache but forbids shared caches like CDNs and proxies. That's the fix for the API bug.
- `Vary: Accept-Encoding` (or `Vary: Cookie`) tells caches the response depends on that request header.

## Keep-alive and the one-at-a-time limit

HTTP/1.0 opened a new TCP connection for every request. HTTP/1.1 keeps connections open by default (**keep-alive**), so later requests skip the handshakes. But on a single connection, responses still come back strictly one at a time, in order:

![Sequence diagram: on one connection the browser requests app.js, which takes 800 ms; only after it arrives can style.css be requested and returned, and then logo.png. A slow first response holds up everything behind it, so browsers open about six connections per host](/diagrams/net-http1/hol.svg)

This is HTTP-level **head-of-line blocking**. Pipelining, sending requests without waiting, was in the spec but never worked reliably, and browsers don't use it. Instead, browsers open about six connections per host, and sites used to spread files across several domains and bundle everything into a few big files. HTTP/2 made those workarounds unnecessary.

## Mistakes that bite

### Trusting Content-Length and Transfer-Encoding blindly

A body's length comes from either `Content-Length` or `Transfer-Encoding: chunked`. When a proxy and a server disagree about which to use, an attacker can hide a second request inside the first. This is **request smuggling**. Keep proxies and servers up to date, and reject requests that send both headers.

### Using GET for actions

Link prefetchers, crawlers and caches assume GET is safe. A "delete" link that uses GET will eventually be clicked by a robot.

### Leaving caching to defaults

No `Cache-Control` doesn't mean "don't cache". Caches may apply their own heuristics. Set it explicitly on every response.

## Questions interviewers ask

- **What does an HTTP request look like?** A request line, headers, a blank line and an optional body, all as text in HTTP/1.1.
- **Safe versus idempotent?** Safe methods have no side effects (GET, HEAD). Idempotent ones can be repeated with the same effect (PUT, DELETE, and the safe methods).
- **401 versus 403?** 401: not authenticated. 403: authenticated but not allowed.
- **How do you cache static files safely?** Put a content hash in the URL and serve with a long `max-age` and `immutable`.
- **What is an ETag?** A version tag for a response. The client sends it back with `If-None-Match` and gets a 304 if nothing changed.
- **What is head-of-line blocking in HTTP/1.1?** One connection returns responses in order, so a slow one delays everything queued behind it.
- **What is request smuggling?** A proxy and a server disagreeing about where a request ends, letting an attacker slip in a hidden request.
