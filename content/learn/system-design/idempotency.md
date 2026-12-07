---
title: Idempotency
summary: >-
  Making it safe to do something twice: which HTTP methods are idempotent,
  idempotency keys with payload fingerprints and in-flight handling,
  idempotent message consumers, and why at-least-once delivery plus
  idempotent handling gives effectively-once results.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Did the payment go through?

A request to charge a card is sent, and the connection breaks before the answer comes back. Stripe's engineers put the client's position plainly: "In some cases, the failure is definitive enough that the client knows with good certainty that it's safe to simply retry it. For example, a total failure to even establish a connection to the server. In many others though, the success of the operation is ambiguous from the perspective of the client" ([Stripe, *Designing robust and predictable APIs with idempotency*](https://stripe.com/blog/idempotency)).

The server might never have received the request. It might have charged the card and lost the response. It might still be working on it. The only way to recover is to try again, and without idempotency, trying again can charge the card twice. Stripe's answer, idempotency keys on every request that changes something, is the subject of this lesson.

## What idempotent means

An operation is **idempotent** if doing it many times has the same effect as doing it once.

- "Set the email to `a@example.com`" is idempotent. "Add ₹100 to the balance" isn't.
- "Delete order 42" is idempotent: after the first time, it's gone either way.
- "Create a payment" isn't, unless you make it so.

In distributed systems, repeats aren't rare. Clients retry after timeouts, load balancers and proxies retry, users double-click, and message brokers redeliver. A caller that timed out **can't know** whether the server did the work, so the only safe recovery is to retry, and retries are safe only if the operation is idempotent.

## HTTP methods

| Method | Idempotent by definition | Notes |
|---|---|---|
| `GET`, `HEAD` | Yes | Must not change state |
| `PUT` | Yes | Replaces the resource with the same content each time |
| `DELETE` | Yes | The second call may return `404`, but the state is the same |
| `POST` | No | Usually creates something new each time |
| `PATCH` | Not necessarily | `set status` is; `increment count` isn't |

Idempotent describes the **effect on the server**, not the response. A repeated `DELETE` returning `404` is still idempotent.

## Idempotency keys

For operations that aren't naturally idempotent, like `POST /payments`, the client generates a unique key (a UUID) once per logical operation and sends it on every attempt, usually in an `Idempotency-Key` header. The server records the key and the outcome:

![Flowchart of server-side handling: when a request with an idempotency key arrives, the server atomically inserts the key with status in progress; if the insert succeeds it processes the request, saves the response under the key and returns it; if the key exists with a saved response and the same payload fingerprint it returns the saved response; if the fingerprint differs it returns 422; if the original is still in progress it returns 409 so the client retries later](/diagrams/prep/idempotency/idempotency-flow.svg)

The details that make it correct:

- **Record the key atomically.** "Check if it exists, then insert" races when two retries arrive together. Use a unique constraint (`INSERT … ON CONFLICT DO NOTHING`) or `SET key NX` in Redis.
- **Store a fingerprint of the request**, such as a hash of the body. The same key with a different body is a client bug; reject it with `422` instead of returning an unrelated saved response.
- **Handle in-flight duplicates.** A retry can arrive while the first attempt is still running. Return `409 Conflict` (try again shortly) or wait for the first to finish.
- **Save the response with the side effect**, ideally in the same database transaction as the payment row, so a crash can't leave one without the other.
- **Expire keys** after a while, typically 24 hours to a few days, to bound storage.
- **Key by client too**, so one customer's key can never collide with another's.

Stripe, Razorpay, PayPal and most payment APIs work this way. The [payment system case study](/learn/system-design/payment-system) has runnable code for a ledger that ignores a repeated key, and [API design](/learn/system-design/api-design) shows the request flow.

## Idempotent consumers

Message brokers usually deliver **at least once**, so consumers see duplicates after crashes and rebalances. Ways to cope:

- **Deduplication table:** record each processed message id, **in the same transaction** as the change it causes; skip ids already present.
- **Naturally idempotent operations:** "set order status to shipped" instead of "advance the status"; upserts instead of inserts.
- **Versions:** each update carries a version or sequence number, and the consumer ignores anything not newer than what it has.

## Exactly once, honestly

Across a network, **exactly-once delivery isn't achievable**: a sender can't distinguish a lost message from a lost acknowledgement. What you can build is **at-least-once delivery plus idempotent processing**, which produces the same result as if each message were processed once. That's often called **effectively once**, and it's what Kafka's "exactly-once" features provide within Kafka.

The costs are real but small: a key store with lookups on every request, logic for in-flight requests, and a retention policy.

## Questions interviewers ask

1. **What does idempotent mean?** Repeating the operation has the same effect on the server as doing it once.
2. **Is `DELETE` idempotent if the second call returns 404?** Yes; idempotency is about the state, not the response.
3. **How do idempotency keys work?** The client sends one unique key for all attempts; the server stores it with the outcome and returns the saved outcome for repeats.
4. **Why store a hash of the request with the key?** To reject a reused key with a different payload instead of returning the wrong response.
5. **Can you get exactly-once delivery?** Not over a network; at-least-once delivery with idempotent processing gives effectively-once results.

## Sources

- Stripe, [Designing robust and predictable APIs with idempotency](https://stripe.com/blog/idempotency), 2017
- IETF, [RFC 9110: idempotent methods](https://www.rfc-editor.org/rfc/rfc9110#name-idempotent-methods)
