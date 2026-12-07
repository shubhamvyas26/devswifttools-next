---
title: Design a chat system
summary: >-
  A WhatsApp-style messenger: persistent WebSocket connections, routing a
  message to whichever server holds the recipient, per-chat message
  ordering, delivery and read receipts, offline delivery, group chats,
  presence, and storing billions of messages.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: advanced
---
## The problem

In 2011 WhatsApp wrote about its servers handling a million TCP connections each, and a few months later updated it: "we are now able to easily push our systems to over 2 million tcp connections!!" ([WhatsApp blog, *1 million is so 2011*](https://blog.whatsapp.com/1-million-is-so-2011)). A chat system is, at its core, an enormous number of open connections that each carry very little, and everything in its design follows from holding them cheaply and getting each message to the right one fast.

Chat needs the server to **push** messages the moment they arrive, which means keeping a connection open to every online device, and knowing which server holds each one.

## Requirements

### Functional

1. One-to-one and group chats (groups up to 500 members).
2. Messages are delivered in real time to online users and stored for offline ones.
3. Sent, delivered and read receipts.
4. Online/last-seen presence.
5. Chat history on every device, in the same order.

### Non-functional

- 500 million daily users, 50 messages each per day; 100 million connected at peak.
- Delivery to an online recipient in under 500 ms.
- **No message lost** once the sender sees "sent"; no duplicates shown; same order for everyone in a chat.

### Out of scope

End-to-end encryption details, voice and video calls, and media processing (media is uploaded to object storage and sent as a link).

## Estimates

| Quantity | Working | Result |
|---|---|---|
| Messages per second | 5 × 10⁸ × 50 / 10⁵ | **~250,000/s**, peak ~1 million/s |
| Concurrent connections | given | **100 million**; at ~100,000 per server, **~1,000 chat servers** |
| Message storage | 2.5 × 10¹⁰/day × 200 B | **~5 TB/day**, ~2 PB/year before replication |

Two things stand out: a huge number of **long-lived connections**, and a very high **write rate** of small, time-ordered records.

## Connections and API

Clients hold a **WebSocket** (or MQTT) connection to a chat server for the whole session: either side can send at any time over one TCP connection, with no polling. Messages are small framed events:

```text
client → server  {type: "send", client_msg_id, chat_id, body}
server → client  {type: "ack", client_msg_id, msg_id, seq}         ← "sent" tick
server → client  {type: "message", chat_id, msg_id, seq, sender, body}
client → server  {type: "delivered" | "read", chat_id, up_to_seq}
```

REST handles everything that isn't real time: login, creating groups, uploading media, fetching older history.

### Join or leave a channel

```text
joinGroup(userID, channelID)  → boolean
leaveGroup(userID, channelID) → boolean
```

Adds the user to, or removes them from, a chat or group, and returns whether it worked.

## Data model

```text
messages     chat_id (partition key), seq (clustering key, ascending), msg_id, sender_id, body, created_at
chats        chat_id, type (direct | group), members, last_seq
inbox        user_id, chat_id, last_delivered_seq, last_read_seq
```

Messages are always read **by chat, in order**, so a wide-column store such as Cassandra or ScyllaDB keyed by `chat_id` and sorted by `seq` fits: every write is an append, and "last 50 messages of this chat" is one sequential read. Very active chats can be bucketed by time (`chat_id + month`) to keep partitions bounded. See [choosing a database](/learn/system-design/choosing-a-database).

## High-level design

![Flowchart: phones and web clients hold WebSocket connections through a layer 4 load balancer to gateways; gateways forward to the message service, which stores messages in Cassandra by conversation, looks up who is connected where in Redis, routes to gateways through Kafka and sends push notifications to offline users](/diagrams/case-studies/chat-architecture.svg)

```text
            WebSocket                                 ┌──▶ message store (Cassandra)
client A ◀════════▶ chat server 7 ──▶ message service ┤
                                                      ├──▶ session registry: user → server (Redis)
client B ◀════════▶ chat server 42 ◀── route ─────────┘
                                         └── offline? ──▶ push notification service
```

Sending a message from A to B:

1. A's chat server receives it, and the **message service** assigns the next `seq` for the chat and writes it to the message store.
2. Only after the write succeeds does A get an `ack` with the `seq`: that's the "sent" tick, and it means the message is durable.
3. The service looks up B in the **session registry** (`user → chat server`, kept in Redis, updated on connect and disconnect).
4. If B is online, the message is forwarded to B's chat server (through a message bus or a direct internal call), which pushes it down B's WebSocket.
5. If B is offline, a [push notification](/learn/system-design/notification-system) goes out; B fetches missed messages when it reconnects.
6. B's app sends `delivered` and later `read`, which are relayed back to A as ticks.

## Deep dives

### Ordering

Every chat has its own sequence counter. Messages in a chat are numbered 1, 2, 3… by the message service, and every device displays them by `seq`, so everyone sees the same order even if messages arrived over different paths. A global order across all chats isn't needed and wouldn't scale. The counter can be an atomic increment in Redis per chat, or a conditional update on `chats.last_seq` in the database. Timestamps from phones aren't used for ordering; device clocks drift (see [time and clocks](/learn/distributed-systems/time-clocks-ordering)).

![Sequence diagram: Asha's phone sends a message with a client ID; the message service assigns sequence 1042, stores it and acks; it asks Redis which gateway Ben is on and delivers through Gateway 2; Ben's laptop acknowledges up to 1042; if Ben is offline he gets a push and fetches everything after his last sequence on reconnect](/diagrams/case-studies/chat-delivery.svg)

### No loss, no duplicates

- The client tags each send with a `client_msg_id`. If the ack doesn't arrive (bad network), it resends with the same id; the server recognises it and returns the original `msg_id` and `seq` instead of storing a second copy. That's an [idempotency key](/learn/system-design/api-design).
- The ack is sent only after the message is stored, so "sent" means durable.
- Delivery to recipients is at-least-once; devices deduplicate by `msg_id`.

### Offline and multiple devices

Each device remembers the last `seq` it has for each chat. On reconnect, it asks "anything after seq N in each of my chats?" (using `inbox` to find chats with new messages), and the server streams them. This also syncs a new phone or a laptop: they're just devices that start from `seq 0`, or from recent history.

### Group chats

For a group, the message is stored **once** under the group's `chat_id`, and the service fans out delivery to each online member's chat server. Groups capped at a few hundred members keep this cheap. Read receipts in groups are aggregated ("read by 12") rather than sending every member's receipt to every other member.

### Presence

Online status changes constantly. A chat server sets `presence:user → online` with a short TTL and refreshes it by heartbeat; disconnects or missed heartbeats let it expire to "last seen". Presence is sent only to users who have the chat open, and changes are batched, because broadcasting every flicker to every contact would dwarf the message traffic.

### Connection servers

Chat servers are stateful (they hold sockets), so the load balancer must keep a connection on one server for its lifetime (L4 load balancing or sticky WebSocket routing). When a server is drained for deployment, it tells clients to reconnect elsewhere, and they resync by `seq`. A server crash drops its connections; clients reconnect with backoff and jitter to avoid a [thundering herd](/learn/system-design/caching-strategies), and the session registry entries expire.

## More of the detailed design

### Data partitioning

To scale the databases out, partition the data. [Sharding](/learn/system-design/sharding) (horizontal partitioning) is a good first step, using hash-based, list-based, range-based or composite partitioning. Any of these can still spread data and load unevenly, which [consistent hashing](/learn/system-design/consistent-hashing) helps with. Partition messages by conversation id, so one conversation's history is on one shard and reads in order.

### Caching

Users expect the latest messages, so caching needs care. But many users request the same messages, especially in group chats, so cache recent messages per conversation in Redis or Memcached, with least-recently-used eviction; on a miss, read from the database and fill the cache. Paginate message history, so a phone on a weak network fetches old messages only when the user scrolls back.

### Media and CDN

Most storage goes on media: images, videos, voice notes. Store them in [object storage](/learn/system-design/storage) such as Amazon S3, and serve them through a [CDN](/learn/system-design/cdn), which keeps them close to users and cuts bandwidth costs. Messages carry only a reference to the media.

### API gateway

Chat uses several protocols: HTTP for most calls, WebSockets for live messages. Rather than running separate load balancers for each, an [API gateway](/learn/system-design/api-gateway) that supports them all can sit in front, and also handle authentication, rate limiting and versioning.

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| WebSockets | instant push, no polling | millions of stateful connections to manage |
| Per-chat sequence numbers | identical order on every device | a counter per chat to update atomically |
| Ack after storing | "sent" really means saved | slightly higher send latency |
| Store group messages once | storage proportional to messages, not members | fan-out of delivery per message |
| Wide-column storage by chat | cheap appends and ordered reads | queries across chats (search) need a separate index |

## Questions interviewers ask

- **Why WebSockets instead of polling?** The server pushes messages instantly over one open connection, with no wasted requests.
- **How do you find which server a user is connected to?** A session registry mapping user to chat server, updated on connect and disconnect.
- **How do you keep messages in order?** A sequence number per chat, assigned by the server; devices sort by it.
- **What makes the "sent" tick trustworthy?** The server acknowledges only after the message is durably stored.
- **How does a phone catch up after being offline?** It sends its last seq per chat and the server returns everything newer.
- **How do you store billions of messages?** A wide-column store partitioned by chat and sorted by seq, bucketed by time for huge chats.

## Sources

- WhatsApp, [1 million is so 2011](https://blog.whatsapp.com/1-million-is-so-2011), 2012
