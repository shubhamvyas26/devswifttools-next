---
title: REST APIs
summary: >-
  Designing HTTP APIs around resources: URLs and methods, safe and
  idempotent operations, status codes clients can act on, consistent error
  bodies, caching, and describing the API with OpenAPI.
status: published
updated: '2026-12-11'
level: beginner
---

# REST APIs

A mobile app retries failed requests automatically. The API's "cancel order" endpoint is `GET /orders/812/cancel`, and a link-preview service in a chat app fetches every URL it sees. Orders start cancelling themselves whenever customers paste their order links to each other. GET is supposed to be **safe**, with no side effects, and every cache, crawler and prefetcher on the internet assumes it is.

REST is mostly about using HTTP the way it was designed: resources identified by URLs, standard methods with well-known meanings, and status codes that tell clients what happened. Follow those conventions and every HTTP client, proxy and cache works with your API instead of against it.

## Resources and methods

![Flowchart: the /orders collection supports GET /orders?status=open to list, which is safe and cacheable, and POST /orders to create, returning 201 and a Location header; the /orders/812 item supports GET, PATCH and DELETE to read, partially update and remove](/diagrams/web-rest/resources.svg)

- **URLs name resources** (nouns): `/orders`, `/orders/812`, `/orders/812/items`. Use plural collections and stable IDs, and avoid verbs in paths.
- **Methods say what to do**:
  - `GET` reads. **Safe** and **idempotent**: no side effects, repeatable.
  - `POST` creates, or triggers an action that isn't a simple update (`POST /orders/812/cancellation`). Not idempotent.
  - `PUT` replaces a resource entirely. Idempotent.
  - `PATCH` updates part of it.
  - `DELETE` removes it. Idempotent: deleting twice leaves the same state.
- Return `201 Created` with a `Location` header from a create, and the created resource in the body.
- Filter, sort and paginate with query parameters: `GET /orders?status=open&sort=-created_at&limit=50`.

**Idempotent** methods can be retried safely after a timeout. For `POST`, make retries safe with an idempotency key, covered in the production APIs lesson.

## Status codes clients can act on

![Flowchart: a response can be 2xx success, such as 200, 201 or 204; 4xx client error, from 400 to 429, meaning fix the request; or 5xx server error, 500 to 503, where a retry may help](/diagrams/web-rest/status.svg)

Use status codes precisely, because clients, proxies and monitoring branch on them:

- `200 OK`, `201 Created`, `204 No Content`.
- `400 Bad Request` (malformed), `422 Unprocessable Content` (valid JSON, invalid data).
- `401 Unauthorized` means not authenticated. `403 Forbidden` means authenticated but not allowed. Return `404` instead of `403` when even revealing existence would leak information.
- `404 Not Found`, `409 Conflict` (version or state conflict), `429 Too Many Requests` with `Retry-After`.
- `500` for bugs, `502`/`503`/`504` for upstream or availability problems. Only 5xx and 429 are generally worth retrying.

Never return `200` with `{"error": …}` in the body. It breaks every generic client and alert.

## Consistent errors

Use one error format everywhere. **Problem Details** (RFC 9457) is the standard:

```json
{
  "type": "https://api.example.com/errors/insufficient-stock",
  "title": "Not enough stock",
  "status": 409,
  "detail": "Only 2 units of SKU A-17 are available.",
  "errors": [{ "pointer": "/items/0/quantity", "detail": "must be ≤ 2" }]
}
```

Include a request ID in responses and logs so support can trace a failure, and never leak stack traces.

## Caching and conditional requests

HTTP caching works for APIs too: `Cache-Control` on cacheable `GET`s, and `ETag` so clients can revalidate with `If-None-Match` and get `304 Not Modified`. The same `ETag` enables **optimistic concurrency**: a client sends `If-Match: "v17"` with its `PATCH`, and the server returns `412 Precondition Failed` if someone else changed the resource first.

## Describe it with OpenAPI

An **OpenAPI** document describes every endpoint, parameter and schema. Write it first or generate it from code, then use it to generate client SDKs and documentation, validate requests, mock the API for frontend work, and detect breaking changes in CI.

## Questions interviewers ask

- **What does idempotent mean?** Repeating the request has the same effect as making it once. GET, PUT and DELETE are idempotent, POST isn't.
- **What does safe mean for an HTTP method?** It has no side effects. GET and HEAD are safe.
- **PUT versus PATCH?** PUT replaces the whole resource. PATCH changes part of it.
- **401 versus 403?** Not authenticated versus authenticated but not permitted.
- **How should an API return errors?** The right status code plus a consistent body such as RFC 9457 Problem Details.
- **What is an ETag used for?** Cache revalidation, and optimistic concurrency with If-Match.
