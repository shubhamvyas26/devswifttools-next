---
title: API design for system design interviews
summary: >-
  Designing the endpoints between clients and services: REST, gRPC and
  GraphQL compared, resource naming, cursor pagination, idempotency keys
  so retries don't charge twice, versioning, errors and rate limits.
status: published
updated: '2026-12-07'
level: intermediate
---
## The double charge

A mobile app sent `POST /payments` when a customer tapped "Pay". On a weak train connection, the request reached the server and the payment went through, but the response never made it back. The app showed "Something went wrong, try again". The customer tapped again and paid twice. Nothing in the server code was wrong; the **API** gave the client no safe way to retry.

In a system design interview, you'll write two or three API calls early on. Getting their shape right (what's retried, how lists are paged, what errors mean) prevents whole categories of bugs later.

## REST, gRPC or GraphQL

| Style | Shape | Good for | Watch out for |
|---|---|---|---|
| REST over HTTP + JSON | resources and verbs: `GET /orders/42` | public APIs, browsers, caching by URL | many round trips for nested data; loose contracts unless you add a schema |
| gRPC (HTTP/2 + Protocol Buffers) | typed remote functions: `GetOrder(id)` | service-to-service calls, streaming, low overhead | not native in browsers; binary payloads are harder to inspect |
| GraphQL | the client asks for exactly the fields it needs | many client types with different needs, avoiding over-fetching | caching and rate limiting by query cost are harder |

A common answer: REST (or GraphQL) at the edge for apps and partners, gRPC between internal services. [Serialization](/learn/distributed-systems/serialization-data-exchange) covers JSON versus Protocol Buffers in depth.

## REST basics that interviewers check

- **Nouns for resources, HTTP verbs for actions:** `GET /users/7/orders`, `POST /orders`, `PATCH /orders/42`, `DELETE /orders/42`.
- **Safe and idempotent verbs:** `GET` changes nothing; `PUT` and `DELETE` give the same result if repeated; `POST` does not, unless you make it.
- **Status codes that mean something:** `200` OK, `201` created, `400` bad input, `401` not logged in, `403` not allowed, `404` not found, `409` conflict, `422` failed validation, `429` too many requests, `5xx` server fault. Clients decide whether to retry from these: retry `429` and `503` with backoff, never `400`.
- **A consistent error body:** `{"error": {"code": "card_declined", "message": "...", "request_id": "r-42"}}`.

## Idempotency keys: safe retries

The fix for the double charge: the client generates a unique **idempotency key** (a UUID) once per user action and sends it with every attempt:

![Sequence diagram: the client posts a payment with idempotency key k1; the server records k1, charges and saves the response; the response is lost; the client retries with k1 and the server returns the saved response without charging again](/diagrams/system-design/idempotency-key.svg)

```text
POST /payments
Idempotency-Key: 6f1c2a9e-...
{"amount": 49900, "currency": "INR", "card": "tok_..."}
```

The server stores the key with the result of the first request that used it:

1. Look up the key. If a finished result is stored, return it again without charging.
2. If not, record the key as "in progress" (with a unique constraint, so a parallel retry fails fast), do the work, and store the result.
3. Keep keys for a day or so, long enough to cover every realistic retry.

Now the client can retry as often as it likes; the customer is charged once. Payment APIs such as Stripe work exactly this way, and the same idea makes message consumers safe when a queue delivers a message twice (see [async processing](/learn/system-design/async-processing)).

## Pagination

Never return an unbounded list.

| Style | Request | Pros | Cons |
|---|---|---|---|
| Offset | `?limit=20&offset=40` | simple; jump to page 3 | slow on deep pages (the DB skips rows); items shift if new ones arrive, so users see duplicates or miss items |
| Cursor (keyset) | `?limit=20&after=eyJ0IjoxNzAw...` | fast at any depth; stable while data changes | no jumping to an arbitrary page |

A cursor encodes the sort key of the last item returned, such as `(created_at, id)`. The next page is `WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT 20`, which an index serves directly. Including `id` breaks ties between items with the same timestamp. Feeds, timelines and chat histories use cursors.

## Versioning and evolution

- **Add, don't change.** New optional fields don't break old clients; renaming or removing fields does.
- **Version breaking changes:** `/v2/orders` or a header. Keep v1 running until clients have moved; mobile apps linger for years.
- **Clients must ignore fields they don't know**, so the server can add them freely.

## Protecting the API

- **Authentication:** tokens (OAuth 2.0 / JWT) or API keys per partner.
- **Rate limits** per key or user, answering `429` with `Retry-After`; see the [rate limiter design](/learn/lld/rate-limiter).
- **Timeouts** on every call the server makes, and request size limits.
- **Validation at the edge:** reject bad input with `400` before it reaches business logic.

## Writing the API in an interview

Keep it to the calls that matter, with inputs and outputs:

```text
POST /links            {long_url, expires_at?}       → 201 {code, short_url}
GET  /{code}                                           → 301/302 Location: long_url
GET  /users/{id}/links ?limit&after                   → 200 {links: [...], next_cursor}
```

Then say what's hard about them: the redirect is the hot path, the list is cursor-paged, and creation needs an idempotency key if clients retry.

## Questions interviewers ask

- **How do you make a POST safe to retry?** An idempotency key from the client; the server stores and replays the first result for that key.
- **Offset or cursor pagination?** Cursor for feeds and large or changing lists; offset only for small, stable lists where page numbers matter.
- **REST or gRPC?** REST for public and browser clients; gRPC for internal service calls needing typed contracts and low overhead.
- **Which errors should a client retry?** Timeouts, `429` and `503`, with backoff and jitter; not `4xx` input errors.
- **How do you change an API without breaking clients?** Add optional fields; version breaking changes and run old versions until clients migrate.
