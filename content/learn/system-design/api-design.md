---
title: "API design: REST, GraphQL and gRPC"
summary: >-
  What an API is, and the three common API styles: REST (constraints,
  HTTP methods and status codes), GraphQL (schema, queries, resolvers)
  and gRPC (protocol buffers, service definitions), compared; plus the
  practical parts of API design: idempotency keys, pagination,
  versioning and protection.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## Sixty per cent of the database load

In 2016 GitHub announced a new public API built on GraphQL, and explained why it was replacing its REST API as the main one. The first reason was scale: "The REST API is responsible for over 60% of the requests made to our database tier. This is partly because, by its nature, hypermedia navigation requires a client to repeatedly communicate with a server so that it can get all the information it needs" ([GitHub, *The GitHub GraphQL API*](https://github.blog/news-insights/the-library/the-github-graphql-api/)).

A client that needed a repository, its recent issues and their authors made a request, followed links, and made more requests. Each response also carried fields the client didn't need. GraphQL let it ask for exactly what it needed, in one request. That doesn't make GraphQL better than REST in general. GitHub still runs both. It shows that the style of an API decides how many round trips and how much data every client pays for.

## What's an API?

An API, an application programming interface, is a set of definitions and protocols for building and integrating software. It's a contract between a provider of information and its users: what the user must send, and what the provider will return. A weather service's API might say: send a city name, get back the forecast. To ask a system for information or to do something, you use its API to say what you want in a way it understands.

## REST

REST, representational state transfer, is an architectural style described by Roy Fielding in his 2000 doctoral dissertation ([Fielding](https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm)). A REST API (or RESTful API) follows its constraints. In REST, **the fundamental unit is a resource**, such as a user or an order, identified by a URL.

### Constraints

An API is RESTful if it follows these constraints:

- **Uniform interface:** every resource is used the same way: identified by a URL, read and changed through standard methods, with self-describing messages.
- **Client-server:** the client and server are separate, and can change independently. REST is usually used over HTTP, but the style itself isn't tied to HTTP.
- **Stateless:** each request carries everything the server needs; the server keeps no client context between requests.
- **Cacheable:** every response says whether it can be cached, and for how long.
- **Layered system:** a client can't tell whether it's talking to the server itself or to an intermediary, such as a [load balancer](/learn/system-design/load-balancers), cache or [proxy](/learn/system-design/proxies). (This corrects a common description saying an application must "be composed of multiple layers": the constraint is that each component sees only the layer it talks to.)
- **Code on demand (optional):** the server can send code, such as scripts, for the client to run.

### HTTP methods

HTTP defines request methods, often called verbs, for the action to perform on a resource ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)):

- **GET:** fetch a representation of the resource.
- **HEAD:** like GET, but the response has no body; used to check headers.
- **POST:** submit data to the resource, usually creating something or causing a change.
- **PUT:** RFC 9110 says PUT "requests that the state of the target resource be created or replaced with the state defined by the representation enclosed in the request message content".
- **DELETE:** delete the resource.
- **PATCH:** change part of the resource.

GET, HEAD, PUT and DELETE are **idempotent**: repeating them has the same effect as doing them once. POST and PATCH generally aren't, which is why the idempotency keys below exist.

### HTTP status codes

Responses carry a status code in one of five classes:

- **1xx:** informational.
- **2xx:** success, such as `200 OK` and `201 Created`.
- **3xx:** redirection, such as `301 Moved Permanently`.
- **4xx:** client errors, such as `400 Bad Request`, `404 Not Found` and `429 Too Many Requests`.
- **5xx:** server errors, such as `500 Internal Server Error` and `503 Service Unavailable`.

### Advantages

- Simple and easy to understand.
- Flexible and portable.
- Good caching support, since GET responses can be cached by browsers, CDNs and proxies.
- Client and server are decoupled.

### Disadvantages

- Over-fetching: responses often contain more data than the client needs.
- Several round trips are often needed to gather related data, as GitHub found.

### Use cases

REST is the default for most APIs, especially public ones, and fits almost any situation.

### Example

A REST API for a **users** resource:

| URI | HTTP method | Description |
|---|---|---|
| `/users` | GET | List users |
| `/users/{id}` | GET | Get one user |
| `/users` | POST | Create a user |
| `/users/{id}` | PATCH | Update part of a user |
| `/users/{id}` | DELETE | Delete a user |

Going further, look at hypermedia as the engine of application state (HATEOAS), where responses include links to related actions, the "hypermedia navigation" in GitHub's quote.

## GraphQL

GraphQL is a query language for APIs and a runtime that answers those queries. Clients ask for exactly the fields they want, and API owners can add fields, or deprecate them, without breaking existing queries. In GraphQL, **the fundamental unit is a query**. Learn more at [graphql.org](https://graphql.org/).

### Concepts

- **Schema:** describes everything clients can ask for: the types, their fields, and the entry points.
- **Queries:** requests from the client, made of fields and arguments. A **mutation** is the operation type for changing data on the server.
- **Resolvers:** the functions that produce the value of each field; together, they answer a query.

### Advantages

- No over-fetching: clients get only the fields they ask for.
- A strongly typed schema.
- Code generation for clients.
- Smaller payloads and fewer round trips.

### Disadvantages

- Moves complexity to the server.
- Caching is harder, since queries vary and usually go over POST.
- Versioning is less clear-cut; the usual approach is to evolve one schema by adding and deprecating fields.
- The [N+1 query problem](/learn/system-design/sql-databases): resolving a field for each item in a list can mean one database query per item, unless you batch with a dataloader.

### Use cases

- Cutting bandwidth, since one query can gather several resources.
- Rapid prototyping of complex systems.
- Data that's naturally a graph of related objects.
- A [backend for frontend](/learn/system-design/api-gateway).

### Example

A schema with a `User` type and a `Query` type:

```graphql
type Query {
  getUser: User
}

type User {
  id: ID
  name: String
  city: String
  state: String
}
```

The client asks for just the fields it needs:

```graphql
query {
  getUser {
    id
    name
    city
  }
}
```

And gets exactly those back:

```json
{
  "data": {
    "getUser": {
      "id": "123",
      "name": "Karan",
      "city": "San Francisco"
    }
  }
}
```

## gRPC

gRPC is a high-performance remote procedure call (RPC) framework, open-sourced by Google. A client calls a method on a server in another process, or on another machine, as if it were a local function. It runs over HTTP/2.

### Concepts

- **Protocol buffers:** a language-neutral, platform-neutral way to serialise structured data, compatible forwards and backwards. Like JSON, but smaller and faster, and it generates code for each language.
- **Service definition:** as in many RPC systems, you define a service and the methods that can be called remotely, with their parameters and return types. gRPC "can use protocol buffers as both its Interface Definition Language (IDL) and as its underlying message interchange format" ([gRPC docs](https://grpc.io/docs/what-is-grpc/introduction/)).

### Advantages

- Lightweight and efficient.
- High performance, thanks to compact binary messages and HTTP/2.
- Built-in code generation for many languages.
- Streaming in both directions.

### Disadvantages

- Less widely known than REST.
- Limited browser support: browsers can't call gRPC services directly, so web clients use gRPC-Web through a proxy such as Envoy ([gRPC-Web](https://grpc.io/docs/platforms/web/basics/)).
- A steeper learning curve.
- Messages aren't human-readable, which makes debugging harder.

### Use cases

- Real-time communication through two-way streaming.
- Efficient communication between microservices.
- Low-latency, high-throughput communication.
- Systems written in many languages.

### Example

A service defined in a `.proto` file, from which code for `HelloService` can be generated in any supported language:

```protobuf
service HelloService {
  rpc SayHello (HelloRequest) returns (HelloResponse);
}

message HelloRequest {
  string greeting = 1;
}

message HelloResponse {
  string reply = 1;
}
```

## REST vs GraphQL vs gRPC

Compared on how tightly they couple client and server, how chatty they are (how many calls to get what's needed), performance, complexity, caching, code generation, discoverability and versioning. These are rough, general ratings, not measurements:

| | Coupling | Chattiness | Performance | Complexity | Caching | Code generation | Discoverability | Versioning |
|---|---|---|---|---|---|---|---|---|
| REST | Low | High | Good | Medium | Great | Bad | Good | Easy |
| GraphQL | Medium | Low | Good | High | Custom | Good | Good | Custom |
| gRPC | High | Medium | Great | Low | Custom | Great | Bad | Hard |

None is best. Each has its strengths, and users only care that your API is consistent. A common combination: REST for public APIs, gRPC between internal services, GraphQL for a backend that feeds varied client screens.

## Idempotency keys: safe retries

When a response is lost, a client can't tell whether its request succeeded. Retrying a GET is harmless; retrying a payment POST may charge twice. The fix: the client generates a unique **idempotency key**, such as a UUID, once per user action, and sends it with every attempt:

![Sequence diagram: the client posts a payment with idempotency key k1; the server records k1, charges and saves the response; the response is lost; the client retries with k1 and the server returns the saved response without charging again](/diagrams/prep/api-design/idempotency-key.svg)

```text
POST /payments
Idempotency-Key: 6f1c2a9e-...
{"amount": 49900, "currency": "INR", "card": "tok_..."}
```

The server stores the key with the result of the first request that used it:

1. Look up the key. If a finished result is stored, return it again without charging.
2. If not, record the key as "in progress", with a unique constraint so a parallel retry fails fast, do the work, and store the result.
3. Keep keys long enough to cover every realistic retry, such as a day.

Payment APIs such as Stripe's work this way; [idempotency](/learn/system-design/idempotency) covers it in depth.

## Pagination

Never return an unbounded list.

| Style | Request | Pros | Cons |
|---|---|---|---|
| Offset | `?limit=20&offset=40` | Simple; can jump to any page | Slow on deep pages, since the database skips rows; items shift when new ones arrive |
| Cursor (keyset) | `?limit=20&after=eyJ0IjoxNzAw...` | Fast at any depth; stable while data changes | Can't jump to an arbitrary page |

A cursor encodes the sort key of the last item returned, such as `(created_at, id)`. The next page is `WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT 20`, which an [index](/learn/system-design/indexes) serves directly. Feeds, timelines and chat histories use cursors.

## Versioning and evolution

- **Add, don't change.** New optional fields don't break old clients; renaming or removing fields does.
- **Version breaking changes**, with `/v2/orders` or a header, and keep the old version running until clients move. Mobile apps linger for years.
- **Clients should ignore fields they don't know**, so servers can add fields freely.

## Protecting the API

- **Authentication:** tokens ([OAuth 2.0](/learn/system-design/oauth-and-oidc)) or API keys per partner.
- **[Rate limits](/learn/system-design/rate-limiting)** per key or user, answering `429` with a `Retry-After` header.
- **Timeouts** on every call the server makes, and limits on request size.
- **Validation at the edge:** reject bad input with `400` before it reaches business logic.

## Writing the API in an interview

Keep to the calls that matter, with inputs and outputs:

```text
POST /links            {long_url, expires_at?}       → 201 {code, short_url}
GET  /{code}                                           → 301/302 Location: long_url
GET  /users/{id}/links ?limit&after                   → 200 {links: [...], next_cursor}
```

Then say what's hard about them: the redirect is the hot path, the list is cursor-paged, and creating a link needs an idempotency key if clients retry.

## Questions interviewers ask

1. **REST, GraphQL or gRPC?** REST for public APIs, gRPC between internal services, GraphQL when varied clients need different shapes of data.
2. **Which HTTP methods are idempotent?** GET, HEAD, PUT and DELETE; POST and PATCH generally aren't.
3. **Why is caching harder with GraphQL?** Queries vary and usually go over POST, so HTTP caches can't key on the URL.
4. **How do you make a payment endpoint safe to retry?** An idempotency key, stored with the first result.
5. **Offset or cursor pagination for a feed?** Cursor: fast at any depth and stable while new items arrive.

## Sources

- Roy Fielding, [Architectural Styles and the Design of Network-based Software Architectures, chapter 5](https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm), 2000
- IETF, [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
- GitHub, [The GitHub GraphQL API](https://github.blog/news-insights/the-library/the-github-graphql-api/), 2016
- gRPC, [introduction](https://grpc.io/docs/what-is-grpc/introduction/) and [gRPC-Web](https://grpc.io/docs/platforms/web/basics/)
