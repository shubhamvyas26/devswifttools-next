---
title: Design a notification system
summary: >-
  Send push, SMS and email notifications for many products at scale:
  requirements and estimates, a queue per channel, user preferences and
  quiet hours, deduplication so nobody gets the same alert twice,
  retries across flaky providers, and priority for one-time passwords.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

A food-delivery app sends "Your order is on its way" by push, one-time passwords by SMS, and receipts by email. Each team called the providers directly from its own service. During a sale, the marketing team sent 20 million promotional pushes, which used up the SMS provider's rate limit shared with login codes: for an hour, nobody could log in. Another day, a retry bug sent the same "Order delivered" push to 40,000 people five times.

A **notification service** gives every team one place to send notifications, and handles the hard parts once: preferences, rate limits, priorities, retries and deduplication.

## Requirements

### Functional

1. Other services send a notification: a user, a template, data, and one or more channels (push, SMS, email, in-app).
2. Respect user preferences: opted-out channels and categories, and quiet hours for non-urgent messages.
3. Support immediate and scheduled sends, and bulk campaigns to millions of users.
4. Record the delivery status of each notification.

### Non-functional

- 100 million notifications a day; campaign bursts of 10 million in an hour.
- One-time passwords (OTPs) delivered within seconds, even during campaigns.
- **At-least-once** delivery to the provider, but users must not see duplicates.
- Survive provider outages: queue and retry, or fail over to a second provider.

### Out of scope

Building the providers themselves: we call APNs and FCM for push, an SMS gateway, and an email service.

## Estimates

| Quantity | Value |
|---|---|
| Average rate | 10⁸ / 10⁵ s ≈ **1,000/s** |
| Campaign peak | 10⁷ / 3,600 s ≈ **3,000/s** on top |
| Notification log | 10⁸/day × ~500 B ≈ **50 GB/day**; keep 30 days ≈ 1.5 TB |

The volume is moderate; the hard parts are **isolation** (campaigns mustn't delay OTPs), **external rate limits** and **duplicates**.

## API

```text
POST /notifications
  Idempotency-Key: <uuid from the caller>
  {user_id, template: "order_shipped", data: {...}, channels: ["push","email"],
   priority: "high" | "normal" | "bulk", send_at?}
→ 202 {notification_id}

GET  /notifications/{id}   → {status per channel: queued | sent | delivered | failed}
PUT  /users/{id}/preferences {channels, categories, quiet_hours, timezone}
```

`202 Accepted` because sending happens later. The **idempotency key** means a caller that retries after a timeout doesn't create a second notification; see [API design](/learn/system-design/api-design).

## Data model

```text
notifications      id, user_id, template, data, priority, created_at, idempotency_key UNIQUE
deliveries         notification_id, channel, status, provider, attempts, provider_message_id, updated_at
preferences        user_id, channel, category, enabled, quiet_start, quiet_end, timezone
devices            user_id, push_token, platform, last_seen
```

## High-level design

```text
services ──▶ Notification API ──▶ notifications DB
                  │
                  ▼
           validate, apply preferences, render template
                  │
     ┌────────────┼──────────────┬──────────────┐
     ▼            ▼              ▼              ▼
 push queue   SMS queue    email queue     in-app store
 (high/normal/bulk lanes per queue)
     │            │              │
 push workers  SMS workers   email workers ──▶ providers (APNs, FCM, SMS gateway, email)
     │            │              │
     └──── delivery status ◀── provider callbacks (webhooks)
```

1. The API stores the notification (rejecting a repeated idempotency key) and returns `202`.
2. A **router** loads preferences, drops opted-out channels, delays non-urgent messages that fall in quiet hours, renders the template per channel and language, and puts one message per channel on that channel's queue.
3. **Channel workers** call the provider, record the result, and retry failures.
4. Providers report delivery later through webhooks, which update `deliveries`.

Separate queues per channel mean an email provider outage doesn't slow down push.

## Deep dives

### Priorities: OTPs never wait behind campaigns

Each channel has **separate lanes** (queues) for high, normal and bulk priority, with their own workers. Bulk workers are deliberately rate-limited, and high-priority traffic gets reserved provider capacity (or a separate provider account). A 10-million-message campaign fills the bulk lane and drains over an hour; login codes go through the high lane in seconds. This is the [bulkhead](/learn/distributed-systems/bulkhead-pattern) idea: isolate so one workload can't starve another.

### No duplicates

Duplicates come from three places: the caller retries, the queue redelivers, and the worker retries a provider call that actually succeeded.

- **Caller retries:** the idempotency key on the API.
- **Queue redelivery:** before sending, the worker atomically marks `(notification_id, channel)` as "sending" with a conditional update; a second worker seeing it already marked skips it. Messages are [processed idempotently](/learn/system-design/async-processing).
- **Provider retries:** pass the notification id as the provider's own idempotency or deduplication key where supported (many email and SMS APIs accept one). Where not, accept a rare duplicate after a timeout rather than risk losing an OTP.

### Retries and failover

Classify provider errors. **Permanent** (invalid phone number, uninstalled app token): don't retry; mark failed and clean up the token. **Temporary** (timeouts, 5xx, rate limited): retry with exponential backoff and jitter, up to a deadline that depends on the message (an OTP is useless after 5 minutes; a receipt can wait an hour). After repeated failures, switch to the secondary provider, using a [circuit breaker](/learn/distributed-systems/circuit-breakers) per provider so a dead provider is skipped quickly. Messages that exhaust retries go to a dead letter queue.

### Campaigns to millions

A campaign isn't 10 million API calls. The campaign service stores the audience query, and a batch job pages through matching users (cursor by user id), applying preferences and putting messages on the bulk lane at a controlled rate. Sending is spread over time to stay within provider limits and to avoid a flood of users opening the app at once.

### Quiet hours and time zones

Store each user's time zone. The router computes whether "now" is in their quiet hours; if so, normal and bulk messages are **scheduled** for the end of quiet hours (a delayed queue or a scheduled-jobs table polled every minute). High-priority messages ignore quiet hours.

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Queue per channel and priority | isolation; OTPs are never delayed | more queues and workers to run |
| At-least-once with idempotent workers | nothing is lost | rare duplicates when providers can't deduplicate |
| Rendering in the router | providers get final text; templates in one place | re-rendering if a message is delayed past a template change |
| Store every notification | auditing, status, "did they get it?" support | 1.5 TB rolling storage; expire old rows |

## Questions interviewers ask

- **How do you stop marketing pushes delaying OTPs?** Separate high and bulk queues with their own workers and reserved provider capacity.
- **How do you avoid duplicate notifications?** Idempotency keys on the API, an atomic "sending" marker per notification and channel, and provider-side dedup keys.
- **What happens when the SMS provider is down?** Retry with backoff, then fail over to a secondary provider via a circuit breaker; expire messages that are no longer useful.
- **How do you respect quiet hours?** Store the user's time zone and schedule non-urgent messages for after quiet hours.
- **How do you send a campaign to 10 million users?** A batch job pages through the audience and feeds a rate-limited bulk queue.
- **Why return 202 instead of 200?** The notification is accepted for delivery, not yet delivered.
