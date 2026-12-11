---
title: 'RPC: calling a function on another machine'
summary: >-
  What remote procedure calls hide and what they cannot hide, how gRPC,
  JSON-RPC and REST differ, and the timeouts, retries and versioning rules
  that keep service-to-service calls from failing together.
status: published
updated: '2026-12-11'
level: intermediate
---

# RPC: calling a function on another machine

One slow database query in the inventory service takes down checkout, search and the home page within two minutes. None of them use that query. They all call inventory, though, and every call waits. Their threads fill up one by one, and soon nothing can answer.

The code looked innocent: `stock = inventory.GetStock(sku)`. It reads like a local function call, which is the whole idea of **RPC**, remote procedure call. But a local call can't time out, can't half succeed, and can't leave you waiting for 30 seconds. A remote call can do all three, and code that forgets this spreads one failure everywhere.

## What RPC hides

![Flowchart: your code calls users.Get with id 42; the client stub serialises it to Protobuf or JSON; it crosses the network, which can be slow, fail, or deliver twice; the server stub deserialises it and calls the handler GetUser(42)](/diagrams/net-rpc/stub.svg)

An RPC framework generates **stubs** from a description of the service. The client stub turns your call into bytes (**serialisation**), sends them, waits, and turns the reply back into a return value. The server stub does the reverse and calls your handler. You write a normal-looking function on both sides.

What it can't hide is the network in the middle. Every remote call can be slow. It can fail before the server sees it, or after the server did the work but before you got the answer, and from the client you can't always tell which. Designing for that is most of the job.

## gRPC, JSON-RPC and REST

![Flowchart: who calls the API? For internal services, use gRPC, typed, fast and streaming; for outside developers, REST with JSON, which works with curl, caching and any language; for agents and editors, JSON-RPC 2.0, as in LSP and MCP; for browsers, Connect or gRPC-Web in front of Protobuf services](/diagrams/net-rpc/styles.svg)

**gRPC** is the common choice between your own services. You define messages and methods in a `.proto` file, and code is generated for every language:

```proto
service Inventory {
  rpc GetStock(GetStockRequest) returns (Stock);
  rpc WatchStock(GetStockRequest) returns (stream Stock); // server streaming
}
```

It runs over HTTP/2, encodes with Protocol Buffers (compact binary, typed), and supports streaming in either direction. It also carries **deadlines**: the caller's remaining time travels with the request, so downstream services can give up when nobody is waiting any more.

**REST with JSON** fits public APIs best: anyone can call it with `curl`, HTTP caches understand it, and every language can parse it. It's slower to encode and has no schema unless you add one with OpenAPI.

**JSON-RPC 2.0** is tiny: `{"jsonrpc": "2.0", "method": "...", "params": {...}, "id": 1}`. It's what the Language Server Protocol uses between editors and language tools, and what the **Model Context Protocol** (MCP) uses between AI agents and the tools they call. If you build agent tooling, you're writing JSON-RPC.

Browsers can't speak raw gRPC, because they don't expose HTTP/2 framing to JavaScript. **gRPC-Web** and **Connect** fill the gap: the same Protobuf services, callable from the browser with fetch.

## Calls that fail safely

These rules apply whatever framework you use:

- **Always set a timeout.** A call without one can wait forever, and that's the outage at the top. In gRPC, set a deadline on every call and pass the incoming deadline on to downstream calls.
- **Retry only what's safe to repeat.** A retried `GetStock` is harmless. A retried `ChargeCard` may charge twice unless the server deduplicates with an idempotency key. Retry with exponential backoff and jitter, and cap the attempts.
- **Budget your retries.** If every layer retries three times, one failure at the bottom of five layers becomes 3^5 = 243 calls. Retry at one layer, or use a retry budget.
- **Fail fast when a dependency is down.** A circuit breaker stops calling a service that keeps failing and returns an error at once, so your threads stay free.
- **Evolve schemas without breaking callers.** In Protobuf, add new fields with new numbers. Never reuse or renumber a field, and don't make an existing field required. Old clients ignore fields they don't know about.

## Mistakes that bite

### Chatty interfaces

Calling `GetUser` 50 times in a loop costs 50 round trips. Design batch methods (`GetUsers(ids)`) for anything called in a loop.

### Load balancing long-lived connections

gRPC keeps one HTTP/2 connection open and sends everything down it, so a plain TCP load balancer pins each client to one backend. Use a load balancer that understands HTTP/2 requests (Envoy, a service mesh, or cloud L7 balancers), or client-side load balancing.

### Leaking internal errors

Map exceptions to proper status codes (`NOT_FOUND`, `UNAVAILABLE`, `DEADLINE_EXCEEDED`). Clients decide whether to retry from the code, so `UNAVAILABLE` for a validation error causes pointless retries.

## Questions interviewers ask

- **What is RPC?** Calling a function on another machine as if it were local, with stubs that serialise the call and send it over the network.
- **What can't RPC hide?** Latency, partial failure and not knowing whether the server did the work.
- **gRPC versus REST?** gRPC is typed, binary, on HTTP/2 with streaming, and suits internal services. REST with JSON is simpler to call and cache, and suits public APIs.
- **What is a deadline in gRPC?** The time by which the caller needs an answer. It's sent with the request so every service in the chain can stop early.
- **When is a retry safe?** When the operation is idempotent, or made idempotent with an idempotency key.
- **How do you change a Protobuf message safely?** Add fields with new numbers, never reuse numbers, and keep old fields until no client uses them.
- **Where does JSON-RPC show up today?** In editor tooling (LSP) and AI agent tools (MCP).
