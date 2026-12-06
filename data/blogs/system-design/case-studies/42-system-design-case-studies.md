---
title: "Four System Design Case Studies: URL Shortener, Rate Limiter, Chat and Payments"
description: "Four systems designed end to end: the requirements, the numbers, the architecture, and the few decisions that make each one work: ID generation, local-plus-global rate limits, ordered chat delivery, and payments that never charge twice."
topic: "distributed-systems"
category: "system-design"
difficulty: "expert"
tags: ["system-design", "case-studies", "architecture", "scalability"]
date: "2024-03-14"
author: "DevSwiftTools"
readtime: "30 min"
---

# Four System Design Case Studies: URL Shortener, Rate Limiter, Chat and Payments

Each case below follows the same path: what the system must do, the numbers that shape it, the architecture, and the two or three decisions that make or break it. Most of the boxes repeat from one system to the next (a cache, a queue, a sharded store). The interesting part is the one problem in each system that the generic boxes don't solve.

The real systems behind these are well documented: Bitly for short links, Cloudflare and Stripe for rate limiting, WhatsApp and Discord for chat, and Stripe and Adyen for payments. Their engineering blogs are worth reading after this.

## URL shortener

### Requirements

| | |
|---|---|
| New links | 100 million a day, about 1,200 a second |
| Redirects | 10 billion a day, about 115,000 a second on average, several times that at peak |
| Latency | Create under 100 ms; redirect under 10 ms at the server |
| Availability | 99.99% for redirects: a dead short link is a broken page on someone else's site |
| Durability | A mapping, once created, is never lost |

Reads outnumber writes about 100 to 1, and a redirect is a pure key lookup. That combination says: cache aggressively, and make the write path simple and correct.

### Architecture

![Flowchart: browsers hit a CDN edge, which falls back to the redirect service, Redis and then sharded PostgreSQL; each redirect emits a click event through Kafka to ClickHouse; a separate create API uses an ID generator and writes to PostgreSQL](/diagrams/case-studies/url-shortener.svg)

Redirects go through the CDN first. A `301` response can be cached at the edge and in browsers, which removes most traffic before it reaches you. The catch is that cached redirects never reach your servers, so you lose the click count. Bitly-style services use `302` with a short CDN cache time when analytics matter.

Click analytics never sit on the redirect path. The redirect service publishes an event and responds; Kafka and ClickHouse handle counting asynchronously. If the analytics pipeline is down, links keep working.

### Generating short codes

Seven base-62 characters (`0–9`, `a–z`, `A–Z`) give 62⁷ ≈ 3.5 trillion codes, enough for nearly a century at 100 million a day. There are three ways to fill them:

| Approach | How | Trade-off |
|---|---|---|
| Hash the long URL | First 7 characters of base-62 SHA-256 | The same URL always gets the same code, but collisions must be detected and retried |
| Random | 7 random base-62 characters | Unguessable; a collision check on every insert (a unique index does it) |
| Counter | A unique number from a sequence or Snowflake-style ID, encoded in base 62 | No collisions, no checks; codes are sequential and so guessable |

A common choice is the counter, with each application server reserving a block of a thousand numbers from a central sequence at a time so the counter isn't hit on every create. If guessable codes are a problem (private documents, for example), shuffle the number with a reversible permutation before encoding it.

Encoding a number in base 62:

```go
const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

func base62(n uint64) string {
    if n == 0 {
        return "0"
    }
    var b []byte
    for n > 0 {
        b = append(b, alphabet[n%62])
        n /= 62
    }
    slices.Reverse(b)
    return string(b)
}
```

```java
static final String ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

static String base62(long n) {
    if (n == 0) return "0";
    StringBuilder sb = new StringBuilder();
    while (n > 0) {
        sb.append(ALPHABET.charAt((int) (n % 62)));
        n /= 62;
    }
    return sb.reverse().toString();
}
```

```python
ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

def base62(n: int) -> str:
    if n == 0:
        return "0"
    out = []
    while n > 0:
        n, r = divmod(n, 62)
        out.append(ALPHABET[r])
    return "".join(reversed(out))
```

```javascript
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function base62(n) {
  if (n === 0n) return "0";
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 62n)] + out;
    n /= 62n;
  }
  return out;
}
```

The JavaScript version takes a `BigInt`, because 64-bit IDs don't fit in a regular `Number`.

### Storage and hot links

Shard the mapping table by short code, since every lookup is by code. If users can ask for "the code for this URL I already shortened", keep a second table keyed by a hash of the long URL. Validate custom codes against the alphabet and a blocklist (`admin`, `login`, `api`), and check long URLs against a malware list, because shorteners are a favourite way to hide phishing links.

A link that goes viral becomes a hot key. The CDN absorbs most of that traffic. Behind it, coalesce concurrent misses into a single lookup and keep the hottest codes in each server's memory for a few seconds. The [Caching](/blogs/system-design/scenarios/system-design-part5-caching) post covers both techniques.

## Distributed rate limiter

### Requirements

| | |
|---|---|
| Traffic | 1 million requests a second across several regions |
| Accuracy | Within about 1% of the configured limit |
| Overhead | Under 1 ms added to a request |
| Rules | Per user, per API key and per IP, with different limits per endpoint |

### Architecture

The latency budget rules out a network call on every request, and the accuracy target rules out purely local counting. So there are two tiers: each server keeps a token bucket per key in memory and answers most checks itself, and a Redis cluster holds the shared count that keeps servers honest.

![Flowchart: a request is allowed from the local token bucket if possible; otherwise Redis checks the sliding-window count and either refills the bucket or rejects with 429; if Redis is unreachable the server falls back to local limits](/diagrams/interview-preparation/03-rate-limiter.svg)

Servers don't call Redis per request. They batch their consumption and sync every 50 to 100 ms, and they fetch a fresh allowance when the local bucket runs low. The sync interval is the knob that trades accuracy for Redis load. At 1% accuracy and one-minute windows, syncing ten times a second is plenty.

The Redis side is a sliding window updated by a Lua script, so a read-check-write happens atomically on one node. The token bucket, the script and the failure handling (fail open or closed, hot keys, multiple regions) are worked through step by step in [The system design interview](/blogs/system-design/interview-guides/43-interview-preparation#worked-example-a-distributed-rate-limiter).

### Decisions worth saying out loud

- **Match rules most-specific first**, so a per-endpoint limit for `/login` wins over a general per-user limit.
- **Always return `Retry-After` and `X-RateLimit-Remaining`.** Well-behaved clients back off on their own, which is cheaper than rejecting them.
- **Run the cheapest limits at the edge.** Per-IP limits at the CDN or load balancer stop floods before they cost you an application server.
- **Fail open, and log it.** A broken rate limiter that rejects everything is an outage you caused yourself.

## Real-time chat

### Requirements

| | |
|---|---|
| Connections | 100 million concurrent |
| Delivery | Under 100 ms between online users |
| Ordering | Everyone in a conversation sees messages in the same order |
| Durability | A message acknowledged to the sender is never lost |
| Extras | Delivery and read receipts, typing indicators, offline push |

### Architecture

![Flowchart: clients hold WebSocket connections to gateway servers behind a layer 4 load balancer; gateways pass messages to a message service that stores them in Cassandra, looks up recipients' gateways in Redis, and delivers through a Kafka topic per gateway, or by push notification to offline users](/diagrams/case-studies/chat-architecture.svg)

**Gateways only hold connections.** A tuned gateway holds 50,000 to 100,000 WebSockets, so 100 million connections means one to two thousand gateways. Keep them free of business logic so they can be restarted, and the clients reconnected, without losing anything.

**Presence says where each user is connected.** When a socket opens, the gateway writes `user → gateway` in Redis with a short TTL and refreshes it with heartbeats. A user on a phone and a laptop has two entries.

**Messages are stored before anything else.** The message service writes to Cassandra, partitioned by conversation ID and clustered by sequence number, before it acknowledges the sender. "Delivered to the server" then really means stored.

### Ordering and delivery

Timestamps from phones can't order messages, because device clocks disagree by seconds or more. Instead, the server gives each message a sequence number within its conversation (a Redis `INCR conv:<id>:seq`, or the partition offset when each conversation maps to one Kafka partition). Clients display messages in sequence order, whatever order they arrived in.

![Sequence diagram: Asha's phone sends a message with a client ID; the message service assigns sequence 1042, stores it and acknowledges; it finds Ben's gateway in presence and delivers; Ben's laptop acknowledges up to 1042; offline users get a push notification and fetch missed messages on reconnect](/diagrams/case-studies/chat-delivery.svg)

Three details make this reliable:

- **The client ID makes retries safe.** The phone generates an ID for each message it sends. If the acknowledgement is lost and the phone retries, the server sees the same client ID and returns the existing sequence number instead of storing a duplicate.
- **Clients track the last sequence they've seen.** On reconnect, the app asks for everything after it. Missed real-time deliveries are filled in from storage, so dropped pushes and flaky networks cost a little latency but never a message.
- **Receipts are just more sequence numbers.** "Delivered up to 1042" and "read up to 1040" per member are enough to draw every tick in the interface.

Typing indicators are the opposite: they are sent only to online members, never stored, and fine to lose.

### Group chats

For small groups, the message service fans out to each member's gateway. For channels with tens of thousands of members (Discord servers, Slack workspaces), sending to each member separately is too much work per message. Instead, gateways subscribe to the channels their connected users have open, and the service publishes once per channel. Discord has written in detail about how they made this work for very large servers.

## Payment processing

### Requirements

| | |
|---|---|
| Correctness | Never charge twice, never lose a payment |
| Consistency | Balances and ledger entries are exact, with no eventual consistency |
| Throughput | 100,000 payments a second at peak |
| Latency | p99 under 200 ms, excluding the card network |
| Audit | Every movement of money traceable for years |

### The life of a payment

A card payment isn't one action. The money is held first, taken later, and arrives later still, and every step can fail:

![State diagram: created, then rejected by fraud checks, declined, or authorized; authorized payments are captured or voided; captured payments settle or are refunded](/diagrams/case-studies/payment-states.svg)

Store the state explicitly and allow only these transitions. A bug that tries to capture a voided payment then fails loudly instead of moving money.

### Architecture

![Flowchart: merchant checkout calls the gateway with an idempotency key; an orchestrator checks idempotency records, runs fraud scoring, calls the processor adapter, writes the double-entry ledger, and publishes events through an outbox to Kafka; nightly reconciliation compares against processor files and sends mismatches to review](/diagrams/case-studies/payment-architecture.svg)

The orchestrator runs the steps as a saga: fraud check, authorise, record in the ledger, capture. Each step has a compensating step (void the authorisation, reverse the ledger entries), and the saga's progress is saved after every step, so a crashed orchestrator resumes where it left off instead of starting again.

### Never charging twice

The client sends an `Idempotency-Key` header, a UUID it generated for this checkout attempt. The server records the key before doing any work:

```sql
CREATE TABLE idempotency_keys (
    merchant_id   TEXT,
    key           TEXT,
    request_hash  TEXT NOT NULL,
    status        TEXT NOT NULL,          -- 'in_progress' or 'done'
    response      JSONB,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (merchant_id, key)
);

INSERT INTO idempotency_keys (merchant_id, key, request_hash, status)
VALUES ($1, $2, $3, 'in_progress')
ON CONFLICT (merchant_id, key) DO NOTHING;
```

If the insert adds a row, this is the first attempt: process the payment, then store the response and mark the key done. If it adds nothing, the key has been seen before:

- status `done`: return the stored response, byte for byte;
- status `in_progress`: another attempt is still running, so return `409 Conflict` and let the client retry shortly;
- a different `request_hash`: the client reused a key for a different payment, so reject it with `422`.

Keep keys for at least 24 hours, longer than any client retries.

The same idea applies downstream. Pass your own payment ID to the card processor as its idempotency key, so a timeout followed by a retry doesn't authorise the card twice. When a call to the processor times out, you don't know whether it happened. Ask the processor for the status of that ID before trying again.

### The ledger

Balances are never a column you edit in place without a record. Every movement is two entries, a debit and a credit, that sum to zero, written in one transaction:

```sql
BEGIN;

SELECT balance FROM accounts WHERE id = 'cust_42' FOR UPDATE;   -- lock, then check funds in the app

INSERT INTO ledger_entries (txn_id, account_id, amount, currency)
VALUES ('pay_981', 'cust_42',     -149900, 'INR'),
       ('pay_981', 'merchant_7',   149900, 'INR');

UPDATE accounts SET balance = balance - 149900 WHERE id = 'cust_42';
UPDATE accounts SET balance = balance + 149900 WHERE id = 'merchant_7';

COMMIT;
```

Amounts are integers in the smallest unit (paise or cents), never floating point. The entries are append-only: a refund is a new pair of entries in the opposite direction, never an edit. Two checks run continuously: entries per transaction must sum to zero, and each account's balance must equal the sum of its entries. Any difference is a bug, found before a customer finds it.

Lock accounts in a consistent order (by account ID) whenever a transaction touches two of them, or two opposite transfers will deadlock.

### Reconciliation

Your records, the processor's and the bank's will disagree eventually: a timeout you recorded as failed that actually went through, a refund the processor rejected a day later, a currency rounding difference. Every night, load the processor's settlement file and match it to your ledger line by line. Matched lines are closed. Mismatches go to a queue for a person, with both records side by side. Payment companies treat reconciliation as the safety net that catches what all the other design missed.

## What repeats across all four

| Pattern | URL shortener | Rate limiter | Chat | Payments |
|---|---|---|---|---|
| Cache or memory in front of storage | Redis and CDN for redirects | Local token buckets | Presence in Redis | Idempotency records |
| Work moved off the request path | Click analytics through Kafka | Batched sync to Redis | Fan-out through Kafka | Events through an outbox |
| Retries made safe | Unique index on code | Atomic Lua script | Client message IDs | Idempotency keys |
| Partition key | Short code | Limit key | Conversation ID | Account ID |
| What must never fail | The redirect | Not blocking good traffic | A stored message | Correct balances |

The last row is the one to start from in an interview. Name the thing the system must never get wrong, then design so that every other component can fail without breaking it.

## Questions to practise with

1. **A link is shared by a celebrity and gets a million clicks a minute. What breaks first, and what do you change?** Think about CDN cache time, coalescing misses, in-memory copies, and whether analytics can drop events.
2. **The payment service crashes after the card is charged but before the ledger is written. What happens on restart?** Trace it through the saga's saved state, the processor's idempotency, and reconciliation.
3. **Two people in a chat send a message at the same instant from opposite sides of the world. Who's first?** Whoever the server assigns the lower sequence number. Why is that acceptable, and when wouldn't it be?
4. **Traffic triples during a sale and the rate limiter's Redis cluster saturates. What should happen?** Local-only limits, longer sync intervals, edge limits, and whether failing open is safe for this API.
5. **You need to add a column to the payments table without downtime.** Expand and contract: add it as nullable, write both, backfill in batches, read the new column, then drop the old one. See [Database design interviews](/blogs/system-design/interview-guides/database-design-interview-guide).
