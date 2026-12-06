---
title: "Database Design Interviews: From Requirements to a Schema That Scales"
description: "How to answer 'design the database for X': the questions to ask, choosing a store, normalising and denormalising, NoSQL modelling, indexes, replicas, sharding, transactions across services, operations, and four worked scenarios."
topic: "databases"
category: "system-design"
difficulty: "advanced"
tags: ["database", "system-design", "interview", "sql", "nosql", "indexing", "sharding"]
date: "2024-01-31"
author: "DevSwiftTools"
readtime: "35 min"
---

# Database Design Interviews: From Requirements to a Schema That Scales

The weakest answer to "design the database for X" begins with "I'd make a users table with id, name, email…". It might even be the right table. But the interviewer learns nothing about whether you'd have built the right thing for a different X.

A strong answer starts with the questions that decide the design: what gets read, how often, how stale it may be, and what must never be lost. Then it picks a store, sketches a schema around those reads, and explains where it would bend under ten times the load.

This post follows that order. It sticks to the database side; for caching in front of the database see [Caching](/blogs/system-design/scenarios/system-design-part5-caching), and for the overall interview method see [The system design interview](/blogs/system-design/interview-guides/43-interview-preparation).

## Questions to ask first

**About the data and how it's used:**

1. What are the main things being stored: users, products, orders, messages?
2. How do they relate? Can an order hold many products? Can a product be in many orders?
3. What are the three most frequent reads, and what does each one filter and sort by?
4. What changes often, and what is written once and never touched?
5. Which changes must happen together or not at all?

**About scale and guarantees:**

| Question | Why it matters |
|---|---|
| How many users, rows and requests per second? | A thousand users and a billion users are different designs |
| Read to write ratio? | Read-heavy systems lean on replicas and caches; write-heavy ones on partitioning |
| Latency target? | Under 100 ms rules out multi-step queries across regions |
| Availability target? | 99.9% allows about 8.8 hours of downtime a year; 99.99% allows 53 minutes |
| How stale may a read be? | Decides whether replicas and caches are allowed on that path |
| How much data may be lost in a crash? | Decides synchronous versus asynchronous replication, and the backup scheme |
| Single region or global? | Global users push toward regional data and weaker consistency |

For an e-commerce platform, the questions that change the most are: can we ever oversell, does stock on the product page have to be exact, and how many orders arrive per second at peak? A shop taking 1,000 orders a day and one taking 10,000 a second share almost nothing below the API.

## Choosing a store

Don't answer with a favourite. Answer from the requirements you just collected:

![Decision flowchart: all-or-nothing changes or relational queries point to a relational database; very high write volume points to wide-column or key-value stores; varied records read whole by ID point to a document store; otherwise relational](/diagrams/database-interview/sql-or-nosql.svg)

When nothing pushes you elsewhere, the answer is a relational database. PostgreSQL in particular covers JSON documents, full-text search and time series well enough for most systems, and it gives you transactions and ad-hoc queries for free.

| Kind of store | Examples | Good at | Weak at |
|---|---|---|---|
| Relational | PostgreSQL, MySQL | Transactions, joins, ad-hoc queries, constraints | Writes beyond what one primary can take |
| Document | MongoDB, Couchbase | Records of varying shape, read whole by ID | Transactions and joins across documents |
| Key-value | Redis, DynamoDB | Very fast lookups by key, easy scaling | Any query not planned in advance |
| Wide-column | Cassandra, ScyllaDB | Huge write volumes, time-ordered data | Ad-hoc queries, strong consistency |
| Graph | Neo4j | Many-hop relationship queries | Spreading one graph across machines |
| Search | Elasticsearch, OpenSearch | Full-text search, faceting | Being the source of truth |

### More than one store

Larger systems often use several, each for the job it does best:

![Flowchart: a shop application writes orders to PostgreSQL, the catalogue to MongoDB, sessions to Redis and clickstream to Cassandra; changes from PostgreSQL and MongoDB feed the search index](/diagrams/database-interview/polyglot.svg)

Say what it costs: every extra store has to be run, backed up, secured and kept in sync. The search index, for example, lags behind its sources, so the design needs an answer for "I just added a product and search can't find it". Propose a second store only when one requirement clearly can't be met by the first.

## Designing a relational schema

### Normalise first

Normalising means storing each fact once, so it can't disagree with itself.

**First normal form:** one value per column. A `phone_numbers` column holding `"555-1234, 555-5678"` can't be indexed or validated. Move the numbers to their own table:

```sql
CREATE TABLE user_phones (
    user_id      BIGINT REFERENCES users(id),
    phone_number VARCHAR(20),
    PRIMARY KEY (user_id, phone_number)
);
```

**Second normal form:** in a table with a composite key, every other column depends on the whole key. In `order_items (order_id, product_id, product_name, quantity)`, the product name depends only on `product_id`, so it belongs in `products`.

**Third normal form:** no column depends on another non-key column. If `users` holds `zip_code`, `city` and `state`, the city and state follow from the zip code, so they belong in a `zip_codes` table.

### Then denormalise where reads hurt

Normalised schemas make writes safe and reads expensive. When one read path is hot and its joins are costly, copy the data it needs into the row it reads:

```sql
-- Every order screen joined users to show the customer's name.
ALTER TABLE orders ADD COLUMN customer_name VARCHAR(100);

SELECT id, total, customer_name FROM orders WHERE id = 12345;  -- no join
```

Then be clear about the cost. When a user renames themselves, their old orders still show the old name. Sometimes that's correct: an invoice should show the name at the time of purchase. When it isn't, you need code, a trigger or an event to update every copy. Materialised views are the middle ground: the database keeps the denormalised copy for you and refreshes it on a schedule.

## Designing for NoSQL stores

The rule changes: model the queries, not the entities. Start from the list of reads and shape the data so that each one is a single lookup.

### Documents: embed or reference

```json
{
  "_id": "order_123",
  "customer": { "id": "user_456", "name": "Asha Rao" },
  "items": [
    { "productId": "prod_1", "name": "Kettle", "qty": 1, "price": 1499 },
    { "productId": "prod_2", "name": "Mug", "qty": 4, "price": 249 }
  ],
  "total": 2495
}
```

Embed when the child data is always read with the parent, is small and bounded, and means nothing on its own, like an order's line items. Reference by ID when the child list can grow without limit (a user's orders over ten years), is shared (a product appears in many orders), or changes on its own schedule.

### Key-value: one table, many shapes

DynamoDB designs often put several entity types in one table and use the partition key (PK) and sort key (SK) to group what's read together:

| PK | SK | Attributes |
|---|---|---|
| `USER#123` | `PROFILE` | name, email |
| `USER#123` | `ORDER#2024-03-01#001` | total, status |
| `USER#123` | `ORDER#2024-03-09#002` | total, status |
| `ORDER#001` | `ITEM#1` | productId, qty |

"Get the profile" is `PK = USER#123, SK = PROFILE`. "Get the user's orders, newest first" is `PK = USER#123, SK begins_with ORDER#`, read backwards. Each access pattern was designed in, and one that wasn't will need a new index or a table scan.

### Wide-column: one table per query

Cassandra has no joins and filters well only on the partition key and clustering columns, so you write the same data into a table for each query:

```sql
CREATE TABLE orders_by_user (
    user_id    UUID,
    order_date TIMESTAMP,
    order_id   UUID,
    total      DECIMAL,
    status     TEXT,
    PRIMARY KEY (user_id, order_date, order_id)
) WITH CLUSTERING ORDER BY (order_date DESC);
```

An admin screen that lists orders by status gets its own `orders_by_status` table holding the same orders. Duplication is the intended design here, and the application writes both tables on every order.

## Indexes

### Which kind

| Query shape | Index |
|---|---|
| Equality and ranges: `=`, `<`, `BETWEEN`, `ORDER BY` | B-tree (the default) |
| Equality only, very large tables | Hash |
| Full-text: "words in this description" | Inverted index (PostgreSQL GIN, Elasticsearch) |
| Location: "within 2 km" | R-tree or GiST, or geohash keys |
| JSON fields and arrays | GIN on the JSON column |

### Column order in a composite index

An index on `(a, b, c)` is sorted by `a`, then `b`, then `c`, so it helps only queries that constrain a leading prefix:

| Query filters on | Uses the index? |
|---|---|
| `a` | Yes |
| `a` and `b` | Yes |
| `a`, `b` and `c` | Yes |
| `a` and `c` | Partly: on `a` only |
| `b`, or `b` and `c`, or `c` | No |

The working rule: equality columns first, then the range or sort column last.

```sql
-- Active users in one city, newest first
SELECT id, name FROM users
WHERE status = 'active' AND city = 'Pune'
ORDER BY created_at DESC
LIMIT 50;

CREATE INDEX idx_users_status_city_created ON users (status, city, created_at DESC);
```

### Covering indexes

If an index holds every column the query needs, the database answers from the index alone and never touches the table:

```sql
CREATE INDEX idx_orders_user_status ON orders (user_id, status) INCLUDE (amount);

SELECT id, status, amount FROM orders WHERE user_id = 123 AND status = 'pending';
```

### Common mistakes

- **An index on every column.** Each one slows every insert and update, and the planner still uses at most one or two per query.
- **An index on a boolean or status column alone.** If half the rows match, a full scan is faster, and the planner knows it.
- **A function on the indexed column.** `WHERE YEAR(created_at) = 2024` can't use an index on `created_at`. Write the range instead: `created_at >= '2024-01-01' AND created_at < '2025-01-01'`.
- **Mismatched types.** Comparing an integer column to `'123'` can force a conversion on every row and skip the index.

NoSQL stores have the same ideas under different names. MongoDB has compound, text and partial indexes. DynamoDB has global secondary indexes (a different partition key, eventually consistent) and local secondary indexes (the same partition key with another sort key, which can be read consistently).

## Scaling reads with replicas

The primary takes the writes and streams them to replicas, which serve the reads. Most read-heavy systems get a long way this way before needing anything harder.

Replication is usually asynchronous, so replicas run behind. Most of the time it's milliseconds, but under load it can be seconds, and a user who saves a change and reloads the page may not see it:

![Sequence diagram: a user saves a new name to the primary, reloads, and the app reads the old name from a lagging replica](/diagrams/database-interview/read-your-writes.svg)

The usual fix is to remember the user's last write for a few seconds and send their reads to the primary during that window:

```go
func (r *Router) DB(userID string) *sql.DB {
    if t, ok := r.lastWrite.Load(userID); ok && time.Since(t.(time.Time)) < 5*time.Second {
        return r.primary
    }
    return r.replica()
}
```

```java
DataSource dataSourceFor(String userId) {
    Instant last = lastWrite.get(userId);
    if (last != null && last.isAfter(Instant.now().minusSeconds(5))) return primary;
    return nextReplica();
}
```

```python
def db_for(user_id: str):
    last = last_write.get(user_id)
    if last is not None and time.monotonic() - last < 5:
        return primary
    return next_replica()
```

```javascript
function dbFor(userId) {
  const last = lastWrite.get(userId);
  if (last && Date.now() - last < 5000) return primary;
  return nextReplica();
}
```

With several application servers, keep `lastWrite` in the user's session or in Redis rather than in local memory. A stricter version records the primary's log position (PostgreSQL's LSN) at the time of the write, and uses a replica only once it has replayed past that position.

Two follow-ups to expect: what happens when the primary dies (a replica is promoted, and asynchronously replicated writes from the last moments can be lost), and how reads are spread (a proxy such as PgBouncer or ProxySQL, or a list of replicas in the application).

## Scaling writes with sharding

When one primary can't take the writes or hold the data, split the rows across several databases, each owning a slice.

| Strategy | How rows are placed | Good | Bad |
|---|---|---|---|
| Range | By key range: A–M, N–Z | Range scans stay on one shard | Hot spots when keys are skewed or sequential |
| Hash | By hash of the key | Even spread | Range queries go to every shard |
| Directory | A lookup table maps key to shard | Rows can be moved one tenant at a time | The lookup is one more thing to keep fast and available |
| Geographic | By user's region | Data near its users; residency rules | Cross-region queries are slow |

With plain `hash(key) mod N`, going from 3 shards to 4 moves about three-quarters of all rows. Consistent hashing moves only about a quarter; see [Consistent hashing](/blogs/distributed-systems/data/36-consistent-hashing).

### Choosing the shard key

This is the decision interviewers push hardest on, because a bad key is very expensive to undo.

- `created_at`: every new write lands on the newest shard. A hot spot by design.
- `country`: one country gets most of the traffic. Hot spot.
- `user_id`: users spread evenly, and almost every query is about one user, so it stays on one shard. Usually the right answer for consumer apps.
- `(tenant_id, …)`: for business software, keeps each customer's data together and lets you move a large customer to its own shard.

Check the key against the top three reads from your requirements. If the most common query needs every shard, the key is wrong.

### Queries across shards

Some queries will span shards: "top 10 customers by spend" needs every shard. The options:

1. **Scatter-gather:** ask every shard in parallel and merge. Latency is set by the slowest shard.
2. **Keep related rows together:** shard orders by `user_id` too, so a user and their orders always share a shard.
3. **Precompute:** keep the aggregate in a separate store, updated from change events.
4. **Move it off the hot path:** reporting runs on a warehouse copy, where slow and slightly stale is fine.

## Changes that span databases

Inside one database, a transaction makes a group of changes all-or-nothing. Across shards or services you have two main tools.

**Two-phase commit** asks every participant to prepare (lock the rows and promise to commit), then tells them all to commit:

![Sequence diagram: the coordinator asks two shards to prepare, both answer ready, then it tells them to commit; if the coordinator dies between the phases, both shards wait with rows locked](/diagrams/database-interview/two-phase-commit.svg)

It's atomic, but it costs extra round trips, and a coordinator that dies between the two phases leaves participants holding locks until it comes back.

**A saga** runs a chain of local transactions instead, each with a compensating step that undoes it:

![Flowchart: reserve stock, charge card, book shipment; if booking fails the card is refunded and stock released; if charging fails stock is released](/diagrams/database-interview/saga.svg)

Nothing blocks, but other parts of the system can see the half-finished state (stock reserved, card not yet charged), and every step and every compensation must be safe to retry. Most microservice systems use sagas and design to keep the cross-service ones rare. See [Distributed transactions](/blogs/distributed-systems/data/10-distributed-transactions) and [The saga pattern](/blogs/distributed-systems/messaging/31-saga-pattern).

## Running it in production

### What to watch

| Metric | Warning | Critical |
|---|---|---|
| Query p99 latency | over 100 ms | over 500 ms |
| Replication lag | over 1 s | over 10 s |
| Connection pool in use | over 70% | over 90% |
| Disk used | over 70% | over 85% |
| CPU, sustained | over 70% | over 90% |

Also keep a slow-query log and look at it every week. Most database incidents first appear there as a query that got slower as a table grew.

### Backups and recovery

Two numbers frame the conversation. The recovery time objective (RTO) is how long you can be down; the recovery point objective (RPO) is how much recent data you can lose.

| Need | RTO | RPO | Approach |
|---|---|---|---|
| Relaxed | Hours | A day | Nightly full backups |
| Standard | An hour | An hour | Daily full backups, hourly incrementals, replicas |
| Strict | Minutes | Minutes | Replicas plus point-in-time recovery from the write-ahead log |
| Critical | Seconds | None | Synchronous replicas, multi-region failover |

A backup you have never restored is a hope, not a backup. Restore one into a scratch environment on a schedule and time it. That measured time is your real RTO.

### Changing the schema without downtime

Renaming or reshaping a column on a live table is done in small steps, each safe to deploy and roll back on its own. This is the expand-and-contract pattern:

1. Add the new column, nullable, with no default that forces a table rewrite.
2. Deploy code that writes both the old and the new column.
3. Backfill old rows in small batches, so the table isn't locked for minutes.
4. Deploy code that reads the new column.
5. Stop writing the old column, then drop it in a later release.

Moving to a different database follows the same shape at a larger scale: write to both, copy the history, compare reads from both (shadow reads) until they agree, switch reads over, then stop writing the old one.

## Four common scenarios

### URL shortener

**Requirements:** 100 million links, 10,000 redirects a second, click analytics.

The redirect is a pure key lookup: short code in, long URL out. Store it in a key-value store (DynamoDB, or Redis backed by a database) keyed by `short_code`, with the long URL, owner, creation time and expiry as the value. At a 100-to-1 read ratio, most redirects are served from cache.

Clicks are a write-heavy, time-ordered stream, so they go somewhere built for that:

```sql
CREATE TABLE clicks (
    short_code TEXT,
    clicked_at TIMESTAMP,
    country    TEXT,
    user_agent TEXT,
    PRIMARY KEY (short_code, clicked_at)
) WITH CLUSTERING ORDER BY (clicked_at DESC);

CREATE TABLE click_counts_hourly (
    short_code TEXT,
    hour       TIMESTAMP,
    clicks     COUNTER,
    PRIMARY KEY (short_code, hour)
);
```

The dashboard reads the hourly counters and never counts raw clicks on demand. To generate short codes, either encode a unique ID from a sequence or ticket server in base 62, or generate random codes and retry on a collision.

### Social feed

**Requirements:** 100 million users, a million posts a day, a home feed of people you follow.

Users, follows and posts are relational and fit PostgreSQL, sharded by user ID once they outgrow one primary. Index `follows` both ways (`(follower_id, following_id)` as the key, plus an index on `following_id`) so you can list followers and followed accounts alike. Index posts on `(user_id, created_at DESC)` so "recent posts by this account" is a single index range.

The feed itself is a Redis sorted set per active user (`feed:<user_id>`, scored by post time, trimmed to the latest 1,000 IDs), filled by pushing new posts to followers. Accounts with huge followings are pulled at read time instead of pushed. The interview post walks through this [hybrid fan-out](/blogs/system-design/interview-guides/43-interview-preparation) in detail.

### Inventory under a flash sale

**Requirements:** stock across warehouses, never oversell, 10,000 orders a second at the start of a sale.

The guarantee comes from a conditional update. Reserve stock only when enough is left, and let the database check it:

```sql
CREATE TABLE inventory (
    sku          VARCHAR(50),
    warehouse_id INT,
    quantity     INT NOT NULL CHECK (quantity >= 0),
    reserved     INT NOT NULL DEFAULT 0 CHECK (reserved >= 0),
    PRIMARY KEY (sku, warehouse_id)
);

UPDATE inventory
SET reserved = reserved + 1
WHERE sku = 'PHONE-128' AND warehouse_id = 3
  AND quantity - reserved >= 1;
-- 1 row updated: reserved. 0 rows: sold out here.
```

Ten thousand updates a second on the same row will queue on its lock, though. For the sale, put a counter in front: load the sale quantity into Redis, and have each buy request run `DECR`. Requests that take it below zero are rejected at once and never touch the database. Those that succeed run the conditional update above, which stays the final word.

![Flowchart: product pages read approximate stock from Redis; a purchase first decrements a Redis counter, then runs the conditional database update, putting the unit back if the update finds no stock](/diagrams/database-interview/inventory.svg)

Product pages show approximate stock from cache ("Only 3 left"). Being off by one there is fine; overselling at checkout is not, and that's the conditional update's job. Reservations expire after a few minutes if payment doesn't complete, so stock isn't held by abandoned carts.

### Real-time leaderboard

**Requirements:** millions of players, show the top 100 and each player's rank, update after every game.

A Redis sorted set is the textbook structure: adding a score and reading a rank both take O(log n) time.

```text
ZADD leaderboard:global 4820 player:981        # set or replace a score
ZREVRANGE leaderboard:global 0 99 WITHSCORES   # top 100
ZREVRANK leaderboard:global player:981         # 0-based rank
```

One sorted set holds tens of millions of members comfortably. Beyond that, or for global and regional boards with high write rates, split it:

![Flowchart: each game result goes to the player's shard leaderboard; top scores also go to a global top-10,000 set; players in the global set get an exact rank, everyone else an estimate from a score histogram](/diagrams/database-interview/leaderboard.svg)

Players near the top care about exact positions; someone ranked 2,481,337th is happy with "top 12%". Say that trade-off out loud. It's usually the point of the question.

## Follow-up questions to expect

- **"What happens when this node fails?"** Name the replica that takes over, how long failover takes, and what data can be lost in between.
- **"What changes at ten times the load?"** Point at the first bottleneck from your estimates (usually the write primary or one hot key) and how you'd split it.
- **"What consistency does this give?"** Say where reads can be stale (replicas, caches, search) and how long for, and which paths read the primary.
- **"How would you get from today's system to this one?"** Expand and contract for schema changes; dual writes, backfill and shadow reads for a new store.
- **"What would you monitor?"** Latency percentiles, replication lag, connection pool use, slow queries, disk growth.

An interviewer is looking for someone who asks before designing, states assumptions, picks the simplest store that meets the requirements, and knows where it will break.
