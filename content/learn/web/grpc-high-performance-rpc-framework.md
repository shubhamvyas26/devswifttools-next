---
title: gRPC
summary: >-
  Contract-first RPC with Protocol Buffers over HTTP/2: defining services,
  generating code, the four call types, deadlines and status codes,
  evolving schemas safely, and using gRPC from browsers.
status: published
updated: '2026-12-11'
level: intermediate
---

# gRPC

A payments service calls a fraud-check service with no deadline. The fraud service slows down under load, and every payment request waits on it, holding threads and connections. Within minutes the payments service is out of both, and its own callers time out. One slow dependency took down the chain, because nobody said how long a call was allowed to take.

gRPC is a fast, typed way for services to call each other, and it makes good habits easy: a written contract, generated clients, streaming, and deadlines that travel with each call. Using it well mostly means using those features rather than treating it like REST with a different encoding.

## The contract comes first

![Flowchart: orders.proto defines service Orders { rpc Get(...) }; code generation with buf generate produces a Go server stub and TypeScript and Kotlin clients](/diagrams/web-grpc/contract.svg)

You describe the API in a `.proto` file with **Protocol Buffers**:

```protobuf
syntax = "proto3";
package orders.v1;

service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);
  rpc WatchOrder(WatchOrderRequest) returns (stream OrderEvent);
}

message GetOrderRequest { string id = 1; }

message Order {
  string id = 1;
  OrderStatus status = 2;
  repeated Item items = 3;
}
```

Code generators produce typed server interfaces and client stubs for most languages. **Buf** is the modern toolchain: it lints `.proto` files, generates code, and detects breaking changes in CI.

Messages are encoded in a compact binary format, much smaller and faster to parse than JSON, and calls run over **HTTP/2**, which multiplexes many calls on one connection.

## Four kinds of call

![Flowchart: gRPC over HTTP/2 supports unary calls, one request and one response; server streaming, such as subscribing to price updates; client streaming, such as uploading telemetry; and bidirectional streaming, such as chat or live collaboration](/diagrams/web-grpc/stream.svg)

- **Unary**: one request, one response, the common case.
- **Server streaming**: one request, a stream of responses (watch an order's status).
- **Client streaming**: a stream of requests, one response (upload metrics in chunks).
- **Bidirectional streaming**: both sides send independently (chat, live sync).

## Deadlines, status codes and retries

- **Always set a deadline** on the client. It's sent with the call and propagates to downstream calls, so the whole chain gives up together instead of working on requests nobody is waiting for.
- Return proper **status codes**: `NOT_FOUND`, `INVALID_ARGUMENT`, `PERMISSION_DENIED`, `UNAVAILABLE` (retryable), `DEADLINE_EXCEEDED`, `RESOURCE_EXHAUSTED`. Add structured details with the rich error model.
- Configure **retries** with backoff only for idempotent methods and retryable codes, through the service config.
- Use **interceptors** (middleware) for authentication, logging, metrics and tracing. OpenTelemetry has gRPC instrumentation.
- Load balancing needs care: HTTP/2 keeps long-lived connections, so a plain layer-4 load balancer sends everything from one client to one server. Use client-side balancing, a service mesh, or a layer-7 proxy such as Envoy.

## Evolving schemas safely

Protobuf fields are identified by **number**, not name, so:

- **Add** new fields with new numbers freely. Old clients ignore them.
- **Never reuse or change** a field's number or type. Mark removed fields `reserved`.
- Put the version in the package (`orders.v1`), and create `v2` only for real breaking changes.
- Run `buf breaking` in CI to catch mistakes.

## gRPC in the browser

Browsers can't speak native gRPC directly, because they don't expose HTTP/2 trailers. Options: **gRPC-Web** through a proxy, or **Connect** (from Buf), which serves the same `.proto` services as gRPC, gRPC-Web and plain HTTP/JSON from one server, so browsers and `curl` can call them easily. Many teams use gRPC or Connect between services and REST or GraphQL at the public edge.

## When to use gRPC

It's a strong fit for internal service-to-service calls, polyglot systems, streaming, and low-latency, high-volume traffic. For public APIs, simple CRUD or anything browser-first, REST or GraphQL is usually easier for consumers.

## Questions interviewers ask

- **What is gRPC?** An RPC framework using Protocol Buffers for contracts and encoding, over HTTP/2.
- **Why is gRPC faster than JSON over HTTP/1.1?** Binary encoding, and multiplexed calls over one HTTP/2 connection.
- **What are the four call types?** Unary, server streaming, client streaming and bidirectional streaming.
- **Why are deadlines important?** They stop slow dependencies from tying up resources across the call chain, and propagate downstream.
- **How do you change a protobuf message safely?** Add fields with new numbers, never reuse numbers, and reserve removed ones.
- **How do browsers call gRPC services?** Through gRPC-Web or the Connect protocol.
