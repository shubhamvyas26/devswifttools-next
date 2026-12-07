---
title: Designing REST APIs
summary: >-
  Designing HTTP APIs people can rely on: resources and methods,
  idempotency and retries, validation at the boundary, consistent
  errors (problem details), cursor pagination, filtering, versioning,
  caching with ETags, rate limiting, and documenting with OpenAPI.
status: published
updated: '2026-12-06'
level: intermediate
---

# Designing REST APIs

A mobile app shows a feed with "load more", built on offset pagination:

```text
GET /posts?limit=20&offset=0    → posts 1–20
GET /posts?limit=20&offset=20   → posts 21–40
```

Between the two requests, three new posts are published at the top. Everything shifts down by three, so the second page starts with what were posts 18, 19 and 20, and users see them twice. If posts are deleted instead, items are silently skipped. Offset pagination also gets slower as the offset grows, because the database still walks past every skipped row.

**Cursor pagination** fixes both. The response includes an opaque cursor marking the last item seen, and the next page asks for items after it:

```text
GET /posts?limit=20                      → items + "next": "eyJpZCI6MTIzfQ"
GET /posts?limit=20&after=eyJpZCI6MTIzfQ → the 20 posts after that one
```

Underneath, it's `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`, which uses an index and is stable under inserts. A good API is mostly decisions like this one: small, unglamorous, and expensive to change after clients depend on them.

## Resources and methods

Name **resources** with plural nouns; let methods say what happens:

| Method | Path | Meaning | Idempotent? |
|---|---|---|---|
| GET | `/orders` | List | Yes |
| GET | `/orders/42` | Fetch one | Yes |
| POST | `/orders` | Create (201 + `Location`) | **No** |
| PUT | `/orders/42` | Replace entirely | Yes |
| PATCH | `/orders/42` | Change some fields | Not necessarily |
| DELETE | `/orders/42` | Delete (204) | Yes |

Nest only for true ownership (`/orders/42/items`), and keep it one level deep. Actions that aren't CRUD can be sub-resources: `POST /orders/42/cancel`.

## Idempotency

![Sequence diagram: the client sends POST /payments with an Idempotency-Key; the server stores the key with the result after charging; the response is lost and the client retries with the same key; the server finds the key and returns the stored result without charging again](/diagrams/nodejs/building-rest-apis.svg)

Networks fail after the server has acted but before the client hears back, so clients retry. Idempotent methods are safe to repeat. `POST` isn't: a retried "create payment" charges twice.

The standard fix is an **idempotency key**: the client sends a unique `Idempotency-Key` header, and the server stores the key with the result. A repeat with the same key returns the stored result instead of acting again. Payment APIs such as Stripe's work this way.

## Validate at the boundary

Validate every request's params, query and body against a schema before your code sees it, and reject what doesn't fit with 400 or 422:

```js
import { z } from "zod";

const CreateOrder = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(100),
});

const result = CreateOrder.safeParse(req.body);
if (!result.success) return problem(res, 422, "Invalid order", result.error.issues);
```

Only use the parsed result, which drops unknown fields. That prevents **mass assignment**, where a client adds `"role": "admin"` to a profile update and the handler copies the whole body into the database.

## Consistent errors

Use one error format everywhere. **Problem Details** (RFC 9457) is the standard:

```json
{
  "type": "https://api.example.com/errors/out-of-stock",
  "title": "Out of stock",
  "status": 409,
  "detail": "Only 2 items left",
  "instance": "/orders"
}
```

Send it with `Content-Type: application/problem+json`. Clients check `status` and `type`; humans read `detail`. Never include stack traces or SQL.

## Lists: filtering, sorting, fields

- Filter with query parameters: `/orders?status=paid&created_after=2026-01-01`.
- Sort with a whitelist: `?sort=-created_at` (never pass user input into `ORDER BY` unchecked).
- Always cap `limit`, and paginate with cursors.

## Versioning and evolution

Additive changes (new fields, new endpoints, new optional parameters) don't break clients, as long as clients ignore unknown fields. Breaking changes (removing or renaming fields, changing types or meaning) need a new version: a path prefix (`/v2/orders`) is the simplest and most visible option. Announce deprecations with the `Deprecation` and `Sunset` headers, and keep the old version running for an agreed period.

## Caching and concurrency

- `Cache-Control` tells clients and CDNs what they may cache, and for how long.
- An **ETag** identifies a version of a resource. Clients send `If-None-Match`, and the server answers `304 Not Modified` with no body if nothing changed.
- For updates, `If-Match: <etag>` prevents lost updates: if someone else changed the resource first, answer `412 Precondition Failed` instead of overwriting their change.

## Rate limiting

Limit requests per client (API key, user, or IP) and answer **429** with a `Retry-After` header. Use a shared store such as Redis when you run several instances ([Redis](/learn/nodejs/redis-caching)). Rate limits protect you from abuse and from your own clients' bugs.

## Documentation

Describe the API in an **OpenAPI** document, ideally generated from the same schemas you validate with (zod-to-openapi, Fastify's schemas, or TypeSpec), so documentation can't drift from behaviour. Serve interactive docs from it, and generate client SDKs and contract tests.

## Questions interviewers ask

- **PUT versus PATCH?** PUT replaces the whole resource; PATCH changes some fields.
- **Which HTTP methods are idempotent?** GET, PUT, DELETE (and HEAD, OPTIONS); POST isn't.
- **How do you make POST safe to retry?** An idempotency key stored with the result.
- **Why prefer cursor pagination over offset?** It's stable when data changes and stays fast at depth.
- **How do you prevent mass assignment?** Validate with a schema and use only the parsed, whitelisted fields.
- **How do you version an API?** Avoid breaking changes; when needed, a new version such as `/v2`, with deprecation headers and a sunset period.
- **What is an ETag used for?** Conditional requests: 304 responses for caching, and `If-Match` to prevent lost updates.
