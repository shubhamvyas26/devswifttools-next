---
title: 'Serialization and Data Exchange: The Hidden Tax on Every Distributed System'
summary: >-
  What JSON really costs, how Protocol Buffers and Avro encode data and evolve
  schemas, when FlatBuffers is worth it, and which format belongs at which
  boundary of a system.
status: published
updated: '2026-12-06'
level: intermediate
---

# Serialization and Data Exchange: The Hidden Tax on Every Distributed System

## Where the CPU went

We had moved from a monolith to 47 services talking REST with JSON. It worked in development. At 3,000 requests a second in production, CPU on the core user service hit 85%.

We profiled it expecting a slow query. Instead, 28% of CPU was in `json.Marshal` and `json.Unmarshal`. The actual business logic (validating users, checking permissions, building responses) used 12%. We spent more than twice as long converting data as using it.

And it compounded. One user request crossed 7 services, each decoding its input and encoding its output: 14 conversions per request, 42,000 a second, each one scanning text character by character and allocating memory as it went.

Two more problems turned up.

**A rounding bug.** The order service sent `"total": 99.99`. The payment service, written in JavaScript, parsed it as a 64-bit float, and further arithmetic sometimes produced 99.98999999999999. Every so often we charged a customer one cent less. JSON has no decimal type, and we had never said how amounts should be sent.

**A field we couldn't add.** We added `email_verified` to the user object and deployed the user service. Downstream services started logging "unknown field", and a few with strict parsers failed outright. There was no safe way to change the contract, and the field took three weeks of coordinated deploys across 47 services.

How data is encoded on the wire decides how much CPU you spend converting it, whether numbers survive the trip, and whether services can change independently. This post compares the main options.

## What a format decides

Serialization turns in-memory objects into bytes that can be sent or stored; deserialization turns them back. Every value that crosses a network boundary goes through both.

Formats differ on five things:

| Property | Question it answers |
|---|---|
| Size | How many bytes does a given value take? |
| Speed | How much CPU does encoding and decoding cost? |
| Readability | Can a person read the bytes in a log or with `curl`? |
| Schema | Must sender and receiver share a definition in advance? |
| Evolution | Can the data shape change without breaking older readers or writers? |

No format wins on all five, so most systems use more than one: JSON for browsers, Protocol Buffers between services, Avro in Kafka, FlatBuffers where every microsecond counts.

Large companies arrived at the same mix. LinkedIn once measured 15 to 20% of its CPU going to JSON. Twitter reported 10 to 15% CPU savings after moving internal traffic to Thrift. Uber found Protocol Buffers payloads about 60% smaller than JSON.

## JSON

JSON won the web because every language reads it, JavaScript reads it natively, and people can read it too. None of those properties is about efficiency.

### Size

Take a user with an ID, a name and a flag:

```json
{"user_id":12345,"name":"Alice","active":true}
```

That's 46 bytes for about 10 bytes of information: a 4-byte integer, 5 characters plus a length, and one bit for the flag. The rest is overhead. Field names are repeated in every message, though both sides already know them. Numbers are written as digits (`12345` is 5 bytes instead of 2). `true` is 4 bytes for one bit. Quotes, braces, commas and colons add more on top.

### Speed

A JSON parser can't know what comes next until it reads it. Is `"` the start of a key or a value? Does `-` start a number? It reads character by character, tracking where it is, unescaping strings, converting digit strings to numbers, and allocating each value as it finds it. Benchmarks for a million typical messages put JSON at roughly 500 to 900 ms and hundreds of megabytes of allocation, against 100 to 200 ms for binary formats.

### Precision

JSON has one number type, and most parsers store it as a 64-bit IEEE 754 float, which can't represent most decimal fractions exactly. Here's the classic case, and the usual fix of counting money in the smallest unit:

```go
package main

import "fmt"

func main() {
	a, b := 0.1, 0.2 // float64 variables
	if a+b == 0.3 || fmt.Sprint(a+b) != "0.30000000000000004" {
		panic("floats can't hold 0.1 exactly")
	}
	var paise int64 = 9999 // ₹99.99 as an integer
	if paise+1 != 10000 {
		panic("integers are exact")
	}
	fmt.Println("ok")
}
```

```java
class Main {
    public static void main(String[] args) {
        if (0.1 + 0.2 == 0.3 || !String.valueOf(0.1 + 0.2).equals("0.30000000000000004")) {
            throw new RuntimeException("floats can't hold 0.1 exactly");
        }
        long paise = 9999; // ₹99.99 as an integer
        if (paise + 1 != 10000) throw new RuntimeException("integers are exact");
        System.out.println("ok");
    }
}
```

```python
assert 0.1 + 0.2 != 0.3 and repr(0.1 + 0.2) == "0.30000000000000004"
paise = 9999  # ₹99.99 as an integer
assert paise + 1 == 10000  # exact
print("ok")
```

```javascript
if (0.1 + 0.2 === 0.3 || String(0.1 + 0.2) !== '0.30000000000000004') throw new Error("floats can't hold 0.1");
const paise = 9999; // ₹99.99 as an integer: exact up to 2⁵³
if (paise + 1 !== 10000) throw new Error('integers are exact');
// Above 2⁵³, JSON numbers lose digits in JavaScript: send big IDs as strings.
if (JSON.parse('{"id": 9007199254740993}').id !== 9007199254740992) throw new Error('precision');
console.log('ok');
```

On the wire, send money as an integer in minor units (`"total_paise": 9999`) or as a decimal string with its currency (`"total": "99.99", "currency": "INR"`). Binary formats don't save you here: Protocol Buffers has no decimal type either, so the same rule applies.

### When JSON is right

Public APIs used from browsers, configuration that people edit, low-traffic internal APIs where simplicity matters more than CPU, and anything you'll read in logs while debugging. The point is to know when you're paying the JSON tax and decide it's worth it.

## Protocol Buffers

Google built Protocol Buffers internally from 2001 and released them in 2008. They go the opposite way from JSON: the schema is defined up front, both sides compile it in, and messages carry only numbers and values.

```protobuf
syntax = "proto3";
package user;

message User {
  int64  user_id = 1;
  string name    = 2;
  bool   active  = 3;
  repeated string roles = 4;

  message Address {
    string street  = 1;
    string city    = 2;
    string country = 3;
  }
  Address address = 5;
}
```

The numbers after each field (1 to 5) are what goes on the wire. Field names exist only in the source code.

### How a message is encoded

Each field is written as a tag followed by a value. The tag packs the field number and a wire type into one varint: `(field_number << 3) | wire_type`.

| Wire type | Used for |
|---|---|
| 0, varint | `int32`, `int64`, `uint32`, `uint64`, `bool`, enums |
| 1, 64-bit | `fixed64`, `double` |
| 2, length-delimited | strings, bytes, nested messages, packed lists |
| 5, 32-bit | `fixed32`, `float` |

**Varints** store 7 bits per byte and use the top bit to say "more bytes follow", so small numbers are small:

| Value | Bytes |
|---|---|
| 1 | `01` |
| 127 | `7F` |
| 128 | `80 01` |
| 16,383 | `FF 7F` |
| 16,384 | `80 80 01` |

Encoding our user:

| Field | Tag | Value | Bytes |
|---|---|---|---|
| `user_id = 12345` | `08` (field 1, varint) | `B9 60` | 3 |
| `name = "Alice"` | `12` (field 2, length-delimited) | `05` then `Alice` | 7 |
| `active = true` | `18` (field 3, varint) | `01` | 2 |
| **Total** | | | **12 bytes**, against 46 for JSON |

Decoding is just as direct: read a tag, split it into field number and type, read exactly that many bytes, store the value in a struct whose layout is already known, and repeat. No scanning for quotes, no guessing types, very few allocations. Typical results are 4 to 5 times faster than JSON with 60 to 70% fewer allocations.

### Changing the schema safely

The real win is evolution. In a system with many services you can't deploy them all at once, so old and new versions must read each other's messages.

- **A new reader gets old data.** Version 2 added `string email = 3`. A message from a version 1 writer has no field 3, so the reader sees the default (an empty string) and carries on.
- **An old reader gets new data.** A version 1 reader receives field 3, doesn't recognise it, and skips it. Since Protocol Buffers 3.5, unknown fields are also kept and passed through when the message is re-encoded.

| Change | Safe? |
|---|---|
| Add a field with a new number | Yes |
| Remove a field (and reserve its number) | Yes |
| Rename a field | Yes on the wire; it breaks JSON mapping and source code |
| `int32` ↔ `int64`, `uint32` ↔ `uint64` | Yes, same varint encoding (values may be truncated) |
| Add an enum value | Yes; old readers see an unrecognised value |
| Change a field's number | No: every existing message is now misread |
| Change the wire type (`int32` to `string`) | No |
| Reuse a deleted field's number | No: old data is decoded as the new field |
| Switch between signed and zigzag types (`int32` ↔ `sint32`) | No: different encoding |

When you delete a field, reserve its number and name so nobody can reuse them by accident:

```protobuf
message User {
  reserved 2, 9 to 11;
  reserved "old_field_name";

  int64  user_id = 1;
  string name    = 3;
}
```

### Changing a field's type

You can't change a type in place. Add a new field and move over in steps, deploying each one before starting the next:

1. Add the new field next to the old one: `int32 total_cents = 1;` and `Money total = 2;`.
2. Deploy writers that fill in both.
3. Deploy readers that prefer `total` and fall back to `total_cents`.
4. Stop writing `total_cents`, and mark it `[deprecated = true]`.
5. Once no reader uses it and old messages have aged out, delete it and add `reserved 1;`.

## Avro and schema registries

Apache Avro came out of the Hadoop world in 2009 and goes one step further: messages contain no field tags at all, just values in the order the schema lists them. The reader needs the writer's schema to make sense of the bytes.

```json
{
  "namespace": "com.example",
  "type": "record",
  "name": "User",
  "fields": [
    {"name": "user_id", "type": "long"},
    {"name": "name", "type": "string"},
    {"name": "email", "type": ["null", "string"], "default": null}
  ]
}
```

`{user_id: 12345, name: "Alice", email: null}` is encoded as the varint 12345, the length 5, the bytes `Alice`, and 0 (which branch of the `null`/`string` union applies). With no tags, Avro is slightly smaller than Protocol Buffers.

### How the reader gets the schema

In Kafka systems the answer is a schema registry (Confluent Schema Registry, AWS Glue Schema Registry, Apicurio):

![Sequence diagram: the producer registers its schema and receives ID 42, sends messages prefixed with a magic byte and the ID, and the consumer fetches schema 42 once from the registry, caches it, and decodes](/diagrams/serialization/schema-registry.svg)

Each message carries a 5-byte prefix: one magic byte and a 4-byte schema ID. Producers and consumers cache schemas, so the registry is consulted once per new schema, not per message.

The registry also refuses to register a schema that would break compatibility:

| Mode | Guarantee | Allowed changes |
|---|---|---|
| Backward | The new schema can read data written with the previous one | Delete fields; add fields that have defaults |
| Forward | The previous schema can read data written with the new one | Add fields; delete fields that have defaults |
| Full | Both | Add or delete only fields with defaults |
| None | No checks | Anything, including breaking changes |

### Writer schema and reader schema

Avro decodes with both schemas: the one the data was written with and the one the reader expects. Fields in both are read normally. Fields only the reader knows get the reader's default. Fields only the writer knew are skipped. A version 2 reader with `email` defaulting to `"unknown"` reads version 1 data and gets a complete object.

### Avro or Protocol Buffers

| | Avro | Protocol Buffers |
|---|---|---|
| What's in each message | Values only, plus a schema ID in Kafka | Field tags and values |
| Size | Slightly smaller | Slightly larger |
| Reading without generated code | Yes, from the schema at runtime | Normally needs generated code |
| Sharing schemas | Registry | `.proto` files in a shared repository or package |
| Natural home | Kafka, data pipelines, Spark, Flink | gRPC and service-to-service calls |

## FlatBuffers

FlatBuffers, built at Google for games, skips decoding entirely. The bytes are laid out so the received buffer can be used as the data structure: reading a field is pointer arithmetic through a small offset table, with no parsing and no allocation.

With JSON or Protocol Buffers, reading one field from a 1 KB message means decoding the whole message and allocating every field. With FlatBuffers, you read just that field, and you can even memory-map a large file and read fields from it without loading it all.

| Good fit | Poor fit |
|---|---|
| Games with tight frame budgets | Data you modify often (buffers are effectively read-only) |
| Mobile apps short on memory | Small messages (the offset table costs more than it saves) |
| Reading a few fields from large messages | Ordinary CRUD APIs |
| Trading systems where microseconds matter | Teams without time for a more awkward API |

Messages are larger than Protocol Buffers because of offsets and alignment padding, and the tooling is thinner.

## Which format where

![Flowchart: browsers send JSON to the API gateway; services call each other with Protobuf over gRPC; events go to Kafka as Avro with schema IDs; PostgreSQL stores native columns and the data lake stores Parquet](/diagrams/serialization/formats-by-boundary.svg)

A user placing an order passes through several formats:

1. The browser sends `{"item_id": 123, "quantity": 2}` as JSON. The gateway validates and authenticates it.
2. The gateway translates it into a Protocol Buffers `CreateOrderRequest` (18 bytes instead of 45) and calls the order service over gRPC.
3. The order service calls the user service, also over gRPC, for the shipping address.
4. It publishes `OrderCreated` to Kafka as Avro, registered in the schema registry.
5. Analytics and notifications both consume that event and decode it with the schema from the registry.
6. The gateway turns the gRPC response back into JSON: `{"order_id": "ORD-12345", "status": "created"}`.

Keep schemas where changes get reviewed. `.proto` files live in one repository (versioned per package, like `order/v1/order.proto`) and are shared as a package or submodule. Avro subjects live in the registry, and CI checks compatibility before a merge. The public API is described in an OpenAPI file that also generates client libraries and documentation.

For storage, use the database's own types (with JSONB columns for loosely shaped data), MessagePack or Protocol Buffers for compact cache values, and a columnar format like Parquet for analytics.

As a rule of thumb:

| Situation | Format |
|---|---|
| Public or browser-facing API | JSON |
| Calls between your own services | Protocol Buffers over gRPC |
| Event streams with many producers and consumers | Avro with a schema registry |
| Games, trading, very large read-mostly buffers | FlatBuffers |
| Analytics and data lakes | Parquet |

## The trade-offs

**JSON: simple, but costly.** Moving our hot paths to Protocol Buffers took serialization from 28% of CPU to 6%. But JSON needs no schema tooling, no code generation and no special debugger, which is worth more than the CPU for admin tools and low-traffic APIs.

**Protocol Buffers: efficient, but opaque.** You can't read a response with `curl`. You need `grpcurl`, `protoc --decode` or a proxy that logs decoded messages. Mature teams barely notice; small teams feel it.

**Avro: governed, but one more critical service.** The registry blocks breaking changes automatically, but if it's down, nobody can publish a new schema version, and consumers can't decode messages with IDs they haven't cached. It needs the same availability and backups as Kafka itself.

**FlatBuffers: fastest to read, hardest to use.** Worth it when decode time is your bottleneck, which it rarely is for web services.

## Key takeaways

- Serialization can take 10 to 30% of CPU in service-heavy systems. Profile before and after any change.
- JSON is typically 3 to 5 times larger and 4 to 5 times slower than binary formats. Use it where people or browsers need it.
- Never send money as a JSON number. Use integer minor units or decimal strings.
- In Protocol Buffers, field numbers are the contract: add freely, reserve on delete, never reuse.
- Avro with a registry gives Kafka pipelines enforced compatibility, and makes the registry a critical dependency.
- FlatBuffers removes decoding cost at the price of size and ease of use.
- Plan for schema changes from day one. Compatible changes are what let services deploy independently.

## Questions interviewers ask

1. **A service spends 25% of CPU on JSON. What do you ask before switching to Protocol Buffers?** Traffic volume, whether browsers need JSON anyway, the team's familiarity with the tooling, how consumers would be migrated, and how you'd debug binary traffic in production.
2. **A payments team proposes JSON for amounts. What do you insist on?** Integer minor units or decimal strings with an explicit currency, never JSON numbers.
3. **The schema registry goes down. What still works?** Producers and consumers with cached schemas carry on. New schema versions can't be registered, and consumers can't decode IDs they haven't seen.
4. **Someone deletes field 3 and reuses the number for a different field. What breaks?** Old messages are decoded as the new field: errors, corrupted data, or silently wrong values. `reserved 3;` prevents it.
5. **The team is split between Avro and Protocol Buffers for a new platform. How do you decide?** Mostly by ecosystem: Kafka-centred points to Avro, gRPC-centred to Protocol Buffers. Then by runtime schemas versus generated types, and by what the team already runs.
6. **Someone wants FlatBuffers for a CRUD API because it's fastest. What do you say?** CRUD reads whole objects, latency is in milliseconds, and the data gets modified. FlatBuffers' strengths don't apply and its costs do.
7. **One request is encoded and decoded 14 times across 7 services. How do you cut that?** Fewer hops, merging services that always appear together, passing bytes through untouched where a service doesn't need to read them, or switching some calls to events.
8. **Under full compatibility, how do you remove a field that has no default?** First add a default in a new version, wait for every reader to deploy, then stop writing it, let old data age out, and finally remove it.
9. **An Avro consumer suddenly fails with "schema not found" and nothing was deployed. Causes?** The registry was unreachable after a restart cleared the cache, the schema was deleted, a network partition, or the consumer is replaying old messages whose schema IDs it has never fetched.
10. **Some clients need JSON and others want Protocol Buffers. How do you avoid writing everything twice?** Keep one internal representation and convert at the edge based on the `Accept` header or endpoint. Gateways like Envoy can transcode gRPC to JSON for you.
