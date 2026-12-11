---
title: Building production APIs
summary: >-
  What it takes to run an API in production: input validation,
  authentication, pagination, idempotency keys for safe retries, rate
  limiting, versioning and deprecation, timeouts, and observability.
status: published
updated: '2026-12-11'
level: intermediate
---

# Building production APIs

A customer's phone loses signal just after they tap "Pay". The app never sees the response, so it retries. The API has no way to tell a retry from a new payment, and charges the card twice. Support refunds it, but it happens a few hundred times a week, always to customers on bad connections.

An API that works in a demo and one that works in production differ mostly in how they handle the unhappy paths: retries, huge result sets, abusive clients, old app versions that never update, and failures you need to diagnose at 3 a.m. This lesson collects the habits that cover them.

## Validate at the edge

- Validate every request against a schema: types, lengths, formats, allowed values. Libraries such as Zod, Valibot, Pydantic or JSON Schema validators generate both checks and types, and an OpenAPI document can drive validation directly.
- Reject unknown fields or ignore them deliberately, and cap body sizes.
- Return `400` or `422` with field-level errors in Problem Details format, as in the REST lesson.
- Authenticate every request (OAuth 2 access tokens or session cookies, as the security lessons describe) and **authorise every object**: check the caller may access *this* order, not just orders in general. Broken object-level authorisation is the top API vulnerability in the OWASP API Security Top 10.

## Cursor pagination stays fast and stable

![Flowchart: OFFSET 100000 scans and skips 100,000 rows, and inserts shift pages; replace it with a cursor holding the last seen (created_at, id), queried with WHERE (created_at, id) < (…); the response returns items and next_cursor](/diagrams/web-api/cursor.svg)

Every list endpoint needs pagination with a maximum page size. **Offset** pagination (`?page=500`) gets slower the deeper you go, because the database still reads the skipped rows, and items shift between pages when new ones are inserted. **Cursor** (keyset) pagination remembers the last item seen and asks for the next ones after it, which uses an index and stays fast at any depth:

```sql
SELECT * FROM orders
WHERE (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC
LIMIT 50;
```

Return an opaque `next_cursor` (encoded, so clients don't depend on its contents), and include a unique column such as `id` as a tie-breaker.

## Idempotency keys make retries safe

![Sequence diagram: the client posts /payments with Idempotency-Key k1; the API saves k1 with its 201 response in the key store; the response is lost and the client retries with the same key; the API returns the same 201 from the store, with no second charge](/diagrams/web-api/idem.svg)

Networks fail after the server has done the work, so clients must retry, and retries of `POST` must not repeat side effects. The client sends a unique **`Idempotency-Key`** header (a UUID per logical operation). The server:

1. Looks up the key. If a completed response exists, returns it unchanged.
2. Otherwise records the key as in progress (with a unique constraint, so two concurrent retries can't both proceed), does the work, and stores the response with the key, ideally in the same transaction as the change.
3. Expires keys after a day or so, and rejects a reused key with a different request body.

Payment APIs such as Stripe's popularised this, and an IETF draft standardises the header.

## Protect yourself and your clients

- **Rate limiting** per client or API key, with `429 Too Many Requests` and `Retry-After`, plus `RateLimit` headers so clients can slow down before they hit the limit. Token bucket is the usual algorithm, stored in Redis or at the edge.
- **Timeouts** on every outbound call (database, other services), shorter than the client's own timeout. Add circuit breakers for dependencies that fail.
- **Request IDs**: accept or generate one, return it in a header, and include it in every log line. Propagate **trace context** (W3C `traceparent`) so one request can be followed across services.
- **Log, measure and trace**: request rate, error rate and latency per route (the RED metrics), with structured logs and OpenTelemetry traces, as the observability lessons describe.
- **Compress** responses (gzip or Brotli), and set caching headers on cacheable reads.

## Versioning and deprecation

Prefer **additive, backward-compatible changes**: new fields, new endpoints, new optional parameters. Clients must ignore unknown fields. When you must break compatibility:

- Version in the URL (`/v2/orders`) or a header, and keep the old version running while clients migrate.
- Announce removal with the `Deprecation` and `Sunset` headers, documentation and direct contact, and watch usage metrics to see who still calls the old version.
- Mobile apps stay installed for years, so plan for long overlaps.

## Questions interviewers ask

- **Why is offset pagination slow on deep pages?** The database still reads and discards all the skipped rows. Cursors use an index to start at the right place.
- **What is an idempotency key?** A client-chosen ID that lets the server recognise retries and return the original result instead of repeating the action.
- **How would you rate-limit an API?** A token bucket per client in a shared store, returning 429 with Retry-After.
- **How do you version an API?** Prefer additive changes. For breaking ones, a new version alongside the old, with deprecation headers and a sunset date.
- **What should every outbound call have?** A timeout, and retries with backoff only when the operation is idempotent.
- **What is broken object-level authorisation?** Failing to check that the caller may access the specific object they asked for.
