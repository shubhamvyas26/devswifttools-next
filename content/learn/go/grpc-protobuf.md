---
title: gRPC and Protocol Buffers
summary: >-
  Contract-first RPC between services: defining messages and services in
  .proto files, the rules that keep field changes backward compatible,
  the four kinds of call, deadlines, status codes and interceptors in Go.
status: published
updated: '2026-12-06'
level: intermediate
---

# gRPC and Protocol Buffers

A team removes an unused `discount` field from an order message and, tidying up, gives its number to a new field, `loyalty_points`. Services deployed with the old definition keep running. Then orders start arriving with loyalty points equal to old discount amounts: the old services still send field 4 meaning "discount", and the new ones read field 4 as "loyalty points".

Protocol Buffers don't send field names over the wire, only numbers. A field's number *is* its identity, forever. That rule, and a few others like it, is what lets services built from different versions of a contract keep talking, and it's the core of using gRPC well.

## Protocol Buffers

A `.proto` file defines messages and services, independent of language:

```protobuf
syntax = "proto3";

package order.v1;

option go_package = "github.com/acme/gen/order/v1;orderv1";

import "google/protobuf/timestamp.proto";

message Order {
  string id = 1;
  string customer_id = 2;
  repeated LineItem items = 3;
  reserved 4;              // was "discount": never reuse the number
  reserved "discount";
  int64 loyalty_points = 5;
  google.protobuf.Timestamp created_at = 6;
}

message LineItem {
  string sku = 1;
  int32 quantity = 2;
  int64 price_cents = 3;
}
```

The encoding is binary and compact: each field is its number and wire type followed by its value, and fields that hold their zero value aren't sent at all. A message is typically several times smaller than the same JSON and much faster to encode and decode.

### Changing a message safely

| Change | Safe? |
|---|---|
| Add a field with a new number | Yes. Old readers skip fields they don't know. |
| Remove a field | Yes, if you `reserved` its number and name. |
| Rename a field | Yes on the wire (names aren't sent), but it breaks JSON encoding and generated code. |
| Reuse a field number | No. Old and new code will disagree silently. |
| Change a field's type | Usually no. A few integer types are compatible; most changes aren't. |

Readers must also cope with fields being absent, because in proto3 an unset field and a zero value look the same. When "not set" must be distinguishable, mark the field `optional`, which gives it a presence bit and a `Has…` method in Go.

### Generating Go code

`protoc` with the `protoc-gen-go` and `protoc-gen-go-grpc` plugins, or the more convenient `buf generate`, turns `.proto` files into Go types and client and server interfaces. Pin the generator versions with `tool` lines in `go.mod` (Go 1.24) so everyone generates identical code, and commit the generated files or regenerate them in CI, consistently.

## gRPC services

gRPC runs remote procedure calls over HTTP/2, with Protocol Buffers as the encoding:

```protobuf
service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);                   // unary
  rpc WatchOrders(WatchRequest) returns (stream OrderEvent);       // server streaming
  rpc UploadItems(stream LineItem) returns (UploadSummary);        // client streaming
  rpc Chat(stream ChatMessage) returns (stream ChatMessage);       // bidirectional
}
```

The generated code gives you an interface to implement on the server and a typed client:

```go
type server struct {
	orderv1.UnimplementedOrderServiceServer // forward-compatible: new RPCs return Unimplemented
	store Store
}

func (s *server) GetOrder(ctx context.Context, req *orderv1.GetOrderRequest) (*orderv1.Order, error) {
	o, err := s.store.Order(ctx, req.GetId())
	if errors.Is(err, ErrNotFound) {
		return nil, status.Errorf(codes.NotFound, "order %s not found", req.GetId())
	}
	if err != nil {
		return nil, status.Error(codes.Internal, "internal error")
	}
	return o, nil
}
```

```go
conn, err := grpc.NewClient("orders.internal:443",
	grpc.WithTransportCredentials(credentials.NewTLS(tlsConfig)))
if err != nil {
	return err
}
defer conn.Close()

client := orderv1.NewOrderServiceClient(conn)

ctx, cancel := context.WithTimeout(ctx, 500*time.Millisecond)
defer cancel()
o, err := client.GetOrder(ctx, &orderv1.GetOrderRequest{Id: "o-42"})
```

One `ClientConn` multiplexes many concurrent calls over HTTP/2 connections and reconnects on its own. Create it once and share it, like an `http.Client`. Use the generated `Get…` methods to read fields: they're safe on nil messages.

## Deadlines travel with the call

The client's context deadline is sent with the request, and the server's `ctx` gets the same deadline. When the server calls another service with that `ctx`, the remaining time goes along again. A whole chain of calls shares one budget, and when the client gives up, every server in the chain sees `ctx.Done()`. Always set a deadline on outgoing calls; a call without one can wait forever.

![Sequence diagram: the client calls the API with a 2-second deadline; the API spends 300 milliseconds and calls inventory with the 1.7 seconds left, which calls the database with what remains; when the client gives up, every server in the chain sees ctx.Done()](/diagrams/go/grpc-protobuf.svg)

## Status codes

gRPC errors carry a code and a message. The ones you'll use most:

| Code | Use for |
|---|---|
| `InvalidArgument` | Bad input, whatever the system's state |
| `NotFound`, `AlreadyExists` | The resource doesn't exist, or already does |
| `FailedPrecondition` | The system isn't in a state that allows this |
| `PermissionDenied`, `Unauthenticated` | Not allowed; no valid credentials |
| `ResourceExhausted` | Rate limit or quota hit |
| `DeadlineExceeded`, `Canceled` | The caller's deadline passed; the caller gave up |
| `Unavailable` | Transient failure: safe to retry with backoff |
| `Internal` | A bug on our side |

Clients read them with `status.Code(err)`. Retry only `Unavailable` (and sometimes `ResourceExhausted`, after waiting), and only for idempotent calls.

## Interceptors

Interceptors are gRPC's middleware: functions that wrap every call on the client or server, for logging, metrics, tracing, authentication and panic recovery. OpenTelemetry provides ready-made ones that propagate trace context, covered in the [observability lesson](/learn/go/observability).

## When to use gRPC

gRPC fits service-to-service calls inside your system: a strict shared contract, generated clients in many languages, efficient encoding, streaming, and deadline propagation. Plain JSON over HTTP stays better for public APIs and browsers, which can't speak gRPC directly without a proxy such as gRPC-Web or Connect.

## Questions interviewers ask

- **What identifies a field in a protobuf message?** Its number. Names never go over the wire.
- **How do you remove a field safely?** Delete it and `reserved` its number and name so they're never reused.
- **What are the four kinds of gRPC call?** Unary, server streaming, client streaming, and bidirectional streaming.
- **How do deadlines work across a chain of gRPC calls?** The deadline is sent with each call and applied to the server's context, so every hop shares the remaining time.
- **Which gRPC errors are safe to retry?** `Unavailable`, with backoff, for idempotent calls.
- **Why embed `UnimplementedXServer`?** So adding a method to the service doesn't break servers that don't implement it yet.
- **Why is protobuf smaller and faster than JSON?** It's binary, sends field numbers instead of names, and skips zero values.
- **When would you choose REST over gRPC?** For public and browser-facing APIs.
