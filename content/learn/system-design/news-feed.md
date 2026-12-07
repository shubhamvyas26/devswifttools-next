---
title: Design a news feed
summary: >-
  A Twitter- or Instagram-style home timeline: requirements and
  estimates, fan-out on write versus fan-out on read, the hybrid that
  handles celebrities, feed storage in a cache, cursor pagination,
  ranking, and the follow-ups interviewers ask.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## The problem

Here's the arithmetic that shapes every news feed design. Suppose an account with 100 million followers posts once. If the system builds feeds when posts are written ("fan-out on write"), that one post means 100 million feed updates. If it builds feeds when they're read ("fan-out on read"), each of those followers' feed loads must fetch and merge posts from everyone they follow, every time. One choice makes celebrities' posts expensive; the other makes every page view expensive. Real systems combine the two, and most of this design is about where to draw the line.

The news feed question is about one trade-off: do the work **when a post is written**, or **when a feed is read**?

## Requirements

### Functional

1. Users post (text, with optional media) and follow other users.
2. The home feed shows posts from followed accounts, newest first (ranking is a follow-up).
3. The feed scrolls: load more, older posts.

### Non-functional

- 300 million daily active users; each opens the feed ~10 times a day; each posts ~0.5 times a day.
- Feed loads in under 200 ms.
- A new post should appear in followers' feeds within a few seconds; **eventual consistency** is fine.
- Most users follow a few hundred accounts; a few accounts have tens of millions of followers.

### Out of scope

Media upload and processing (see [video streaming](/learn/system-design/video-streaming)), comments, likes and search.

## Estimates

| Quantity | Working | Result |
|---|---|---|
| Posts per second | 3 × 10⁸ × 0.5 / 10⁵ | **~1,500/s**, peak ~5,000/s |
| Feed reads per second | 3 × 10⁸ × 10 / 10⁵ | **~30,000/s**, peak ~100,000/s |
| Fan-out deliveries if pushed to every follower (avg 200) | 1,500 × 200 | **~300,000 writes/s** |
| Feed cache, 500 post ids × 8 B per active user | 3 × 10⁸ × 4 KB | **~1.2 TB** in memory |

Reads outnumber posts 20 to 1, and every read must be fast. That points toward doing work at write time, but 300,000 fan-out writes a second, with celebrities generating millions each, shows the cost.

## API

```text
POST /posts                  {text, media_ids?}          → 201 {post_id}
POST /users/{id}/follow                                  → 204
GET  /feed ?limit=20&cursor=...                          → 200 {posts: [...], next_cursor}
```

Cursor pagination, because new posts keep arriving at the top; see [API design](/learn/system-design/api-design).

## Data model

```text
posts       post_id (time-sortable, e.g. Snowflake id), author_id, text, media, created_at
            — sharded by post_id; a secondary index (author_id, post_id) for "posts by author"
follows     follower_id, followee_id   — stored both ways: who I follow, who follows me
feeds       (cache) user_id → list of the latest ~500 post_ids, newest first
```

Time-sortable ids (a timestamp in the high bits, plus machine and sequence bits) let feeds sort by id alone and make cursors simple.

## Fan-out on write versus on read

| | Fan-out on write (push) | Fan-out on read (pull) |
|---|---|---|
| On post | add the post id to every follower's feed list | just store the post |
| On feed read | read one precomputed list | fetch recent posts from every followee and merge |
| Read cost | O(1) list read | O(followees) queries and a merge |
| Write cost | O(followers): huge for celebrities | O(1) |
| Wasted work | feeds of users who never log in | none |

**The hybrid** used in practice:

- For ordinary authors (say, under 100,000 followers), **push**: a fan-out worker appends the new post id to each follower's cached feed.
- For **celebrities**, don't push. At read time, fetch their recent posts separately and merge them into the precomputed feed.
- Skip pushing to users inactive for weeks; build their feed by pulling when they return.

A reader's feed is then "my precomputed list" merged with "recent posts from the few celebrities I follow", both cheap.

## High-level design

![Flowchart: the post service stores a post and publishes an event; fan-out workers push the post id into each follower's feed cache; the feed service reads ids from the feed cache, hydrates them from the post cache and merges in recent celebrity posts](/diagrams/prep/news-feed/news-feed.svg)

**Posting:** store the post, return, and publish an event. Fan-out workers read the author's follower list in pages and append the post id to each follower's feed list, trimming it to ~500 entries. This runs [asynchronously](/learn/system-design/async-processing), which is why a post takes a few seconds to appear everywhere.

**Reading:** fetch the user's feed list from the cache, merge in recent celebrity posts, take the next page after the cursor, then fetch post bodies, authors and like counts in bulk from caches. Hydrating ids into full posts at read time means an edited or deleted post is shown correctly everywhere without rewriting millions of feed lists.

## Deep dives

### Storing feeds

A Redis list (or sorted set by post id) per user holds the latest few hundred ids: ~4 KB per user, ~1.2 TB across the cluster, sharded by user id. Older pages, rarely read, fall back to pulling from the posts index. If a user's feed cache is lost, rebuild it by pulling from their followees, which is slower but correct.

### The celebrity problem

An account with 50 million followers would cause 50 million writes per post, keeping fan-out workers busy for minutes and delaying everyone else's posts. The hybrid avoids it; the threshold is tuned by measuring fan-out cost. A user following many celebrities does a few more reads per feed load, which caching their recent posts (shared by all readers) makes cheap.

### Pagination

The cursor is the last post id shown. "Load more" returns ids smaller than the cursor from the merged list. Because ids sort by time, a new post arriving at the top doesn't shift the pages below; the client shows a "new posts" pill instead of reshuffling.

### Ranking

Chronological is simplest. A ranked feed scores a few hundred candidate posts (from the same fan-out list plus recommendations) with a model using recency, the reader's affinity with the author, and engagement, then sorts. Candidates are still produced by fan-out; ranking is a step in the feed service. Cache the ranked page briefly so scrolling is stable.

### Deletes, blocks and privacy

Filter at read time: when hydrating, drop posts that are deleted, from blocked or muted users, or no longer visible to the reader. Fan-out lists may hold stale ids; the read path is the guard.

## More of the detailed design

### Retweets and reposts

The simplest way: a repost is a new post by the reposting user, with a type of `repost` and a reference to the original post's id instead of its own content. A separate reposts table is cleaner once reposts need their own counts and queries.

### Notifications

Push notifications go through a message broker such as Kafka to a notification service, which sends them through Firebase Cloud Messaging (Android) or the Apple Push Notification service (iOS); the [chat system](/learn/system-design/chat-system) covers this in more detail.

### Data partitioning

To scale the databases out, partition the data. [Sharding](/learn/system-design/sharding) (horizontal partitioning) is a good first step, using hash-based, list-based, range-based or composite partitioning. Any of these can still spread data and load unevenly, which [consistent hashing](/learn/system-design/consistent-hashing) helps with. Shard posts by author id, and timelines by the reader's user id.

### Mutual friends

To suggest people to follow, model users as a social graph: each user a node, each follow a directed edge. Walking out from a user to the people their followings follow finds candidates; a [graph database](/learn/system-design/nosql-databases) suits this, and a machine-learned ranking makes the suggestions better.

### Metrics and analytics

Publish events (posts, likes, views) to Kafka, and process them with a batch or streaming engine such as Apache Spark, keeping results in a warehouse rather than the live databases.

### Media and CDN

Store images and videos in [object storage](/learn/system-design/storage), and serve them through a [CDN](/learn/system-design/cdn).

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Push for most authors | feed reads are one cache lookup | write amplification; wasted work for inactive users |
| Pull for celebrities | posting stays cheap for huge accounts | a few extra reads per feed load |
| Ids in feeds, bodies hydrated at read | edits and deletes show everywhere at once | more lookups per read (batched and cached) |
| Asynchronous fan-out | posting is fast | posts take seconds to appear |

## Questions interviewers ask

- **Fan-out on write or on read?** Write for most users, so reads are cheap; read for celebrities, whose fan-out would be enormous.
- **Why store post ids rather than full posts in feeds?** Edits and deletes then need no feed rewrites, and feeds stay small.
- **How do you paginate a feed that keeps changing?** Cursor by time-sortable post id.
- **What happens if the feed cache is lost?** Rebuild it by pulling recent posts from followees; the data of record is in the posts store.
- **How do you rank the feed?** Score a few hundred candidates by recency, affinity and engagement at read time, after fan-out supplies them.
- **Why not push to inactive users?** It wastes writes; build their feed when they return.

## Sources

- Fan-out arithmetic: 1 post × 100,000,000 followers = 100,000,000 timeline writes
