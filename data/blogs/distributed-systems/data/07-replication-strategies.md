---
title: "Replication Strategies in Distributed Systems"
description: "Single-leader, multi-leader and leaderless replication: synchronous versus asynchronous copies, replication log formats, failover and its traps, conflict handling, quorums, read repair and hinted handoff."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["replication", "quorum", "leader-follower", "multi-leader", "leaderless", "data-consistency", "fault-tolerance"]
date: "2024-02-07"
author: "DevSwiftTools"
readtime: "25 min"
---

# Replication Strategies in Distributed Systems

## Three ways to lose data

At 3 a.m. the database disk dies. You restore last night's backup and lose seven hours of orders.

So you add a replica, copying asynchronously, ready to promote. The next time the primary dies it's during a traffic peak, and the replica turns out to be 30 seconds behind. You lose thousands of orders instead of seven hours' worth, but you still lose them.

So you make replication synchronous: every commit waits for the replica. Nothing is lost on failover now, but writes take twice as long. Whenever the replica has a slow disk or a GC pause, the primary slows down with it, and when the replica becomes unreachable, writes stop altogether.

Replication sounds like "keep copies on more machines". In practice every design decides **who accepts writes**, **when a write counts as done**, and **what happens when copies disagree**, and each answer has its own failure mode.

## Why replicate

- **Survive failures.** Three copies can lose two machines and still have the data.
- **Scale reads.** Ten replicas serve roughly ten times the reads of one. Writes don't scale this way.
- **Cut latency.** A user in Tokyo reading from a Tokyo replica waits about 5 ms instead of about 150 ms for Virginia.

The cost is network and storage for every copy, and the work of keeping copies in agreement.

## Single leader

One node, the leader (also called primary or master), accepts all writes. It records each change in a log and streams that log to followers, which apply it in order and serve reads. This is how PostgreSQL, MySQL, MongoDB replica sets and most managed databases work by default. It's simple, and with only one writer there are no write conflicts.

### When is a write done?

![Sequence diagram: the leader writes to its log, ships the change to a synchronous follower and waits for it to confirm before telling the client the write is committed; the asynchronous follower is sent the change afterwards and may be seconds behind](/diagrams/replication/sync-async.svg)

| Mode | The client hears "committed" when… | Gain | Cost |
|---|---|---|---|
| Asynchronous | The leader has it | Fastest; followers can't slow writes down | Failover can lose recent writes; followers lag |
| Synchronous to all | Every follower has it | No loss on failover | As slow as the slowest follower; one unreachable follower blocks writes |
| Semi-synchronous | At least one follower has it | Two copies before acknowledging, without waiting for stragglers | One extra round trip per commit |

Most production setups are semi-synchronous: one or two synchronous standbys and the rest asynchronous. In PostgreSQL:

```sql
-- Commit once any one of the two standbys has the change durably on disk
ALTER SYSTEM SET synchronous_standby_names = 'ANY 1 (standby_a, standby_b)';
ALTER SYSTEM SET synchronous_commit = 'on';  -- or 'remote_apply' to wait until it's visible
```

### What goes in the log

| Format | What's sent | Watch out for |
|---|---|---|
| Statements | The SQL itself, re-run on each follower | `NOW()`, `RAND()`, `UUID()`, triggers and auto-increment can produce different results on each copy |
| Physical log (WAL shipping) | The storage engine's byte-level changes | Followers must run the same database version, so no cross-version or cross-database replication |
| Logical (row-based) | "Row 42 changed from this to that" | Larger for bulk updates, but works across versions and systems, and feeds change data capture (Debezium, for example) |

### Failover is the hard part

When the leader dies, a follower has to take over, and every step of that has a trap:

![Flowchart: when the leader misses heartbeats you can't be sure it is dead, so a majority agrees to replace it, the most caught-up follower is promoted, the old leader is fenced off, clients are redirected, and if the old leader returns it rejoins as a follower and discards writes it never replicated](/diagrams/replication/failover.svg)

- **Detection.** A missed heartbeat might mean a crash, a network split or a long pause. Set the timeout too short and you fail over on every hiccup. Set it too long and you're down while waiting.
- **Choosing the successor.** With asynchronous replication, followers are at different points. Promote the one furthest ahead, and accept that anything newer is gone.
- **Two leaders.** If the old leader was only cut off, it may still accept writes. Fencing (revoking its lease, or blocking it at the storage or network level) must happen before the new leader starts.
- **Lost writes elsewhere.** Writes the old leader accepted but never replicated are discarded, and anything outside the database that depended on them is now wrong.

GitHub learned the last point in 2012. A MySQL follower that was behind was promoted, and the new primary reissued auto-increment IDs that the old one had already used. Those IDs were also stored in Redis, so some private data was shown to the wrong users. The data was "only" a few seconds old, but other systems had already acted on it.

Use a tested failover tool (Patroni for PostgreSQL, Orchestrator for MySQL, or your managed database's built-in failover) rather than a script, and rehearse it.

## Multiple leaders

With **multi-leader** replication, several nodes accept writes, typically one per data centre, and replicate to each other asynchronously. A European user writes to the EU leader in about 5 ms instead of crossing the Atlantic, and each region keeps working if another goes down. Offline-capable apps work the same way: every device is a leader that syncs later.

The cost is conflicts:

![Sequence diagram: a user in the US and a user in the EU each change the same document title on their local leader, both get ok, and when the leaders exchange changes they find two accepted values that a conflict rule must decide between](/diagrams/replication/multi-leader-conflict.svg)

Ways to resolve them:

| Rule | How it works | Where you see it |
|---|---|---|
| Last write wins | Highest timestamp wins, and the other write is silently lost | Cassandra, DynamoDB global tables |
| Merge | Combine both: union of cart items, sum of counter increments | CRDTs; see [CRDTs](/blogs/distributed-systems/data/34-crdts) |
| Keep both | Store both versions and let the application or user choose | CouchDB, Riak siblings |
| Custom code | A function you supply decides | Many replication tools offer a hook |
| Avoid conflicts | Route each record's writes to one home leader, for example by the user's region | The most common approach in practice |

Topology matters too. In a **ring** or **star**, one failed node cuts off others. In an **all-to-all** mesh, changes can arrive by different paths and in a different order, so an update can arrive before the insert it modifies. Version vectors on each change let a node detect that and wait.

The safest multi-leader setup is one where conflicts can't happen: each user, tenant or account has one home region, and other regions only read it or forward writes to it.

## No leader

**Leaderless** systems (Dynamo, Cassandra, Riak, ScyllaDB) have no special node. The client, or a coordinator node acting for it, sends each write to all N replicas of a key and waits for W of them to confirm. Reads ask R replicas and take the newest answer.

When **W + R > N**, the replicas a read asks always include at least one that confirmed the last completed write. The [consistency models](/blogs/distributed-systems/data/05-consistency-models) post has a diagram and the usual settings. N = 3, W = 2, R = 2 is the standard balance, and it tolerates one replica down for both reads and writes.

Copies drift when replicas miss writes. Two mechanisms bring them back:

![Sequence diagram: a client reads from two replicas, receives version 7 and version 6, returns version 7 and writes it back to the stale replica; replicas that nobody reads are fixed by background anti-entropy](/diagrams/replication/read-repair.svg)

- **Read repair** fixes stale replicas as a side effect of reading, so popular keys heal quickly.
- **Anti-entropy** is a background job that compares replicas. Each node builds a Merkle tree (a hash of hashes over ranges of keys), so two nodes compare root hashes and only walk down branches that differ. They exchange just the keys that disagree, without scanning everything.

When some of a key's home replicas are unreachable, there are two options:

- **Strict quorum**: fail the write if W home replicas can't confirm it. Consistent, less available.
- **Sloppy quorum with hinted handoff**: write to any reachable node, which keeps the value with a "hint" naming its real home and hands it over when the home node returns. Writes keep succeeding, but a read quorum may not overlap the nodes that hold the latest value until the handoff happens.

Concurrent writes to the same key still conflict, just as with multiple leaders, and are resolved the same ways.

## Choosing

| | Single leader | Multi-leader | Leaderless |
|---|---|---|---|
| Who accepts writes | One node | One node per region or device | Any replica |
| Write conflicts | None | Yes, design a rule | Yes, design a rule |
| Write latency for distant users | Round trip to the leader | Local | Depends on W and where replicas are |
| When a node fails | Failover, which is risky | Other leaders carry on | Nothing special; quorums continue |
| Fits | Most applications, anything with transactions or uniqueness | Several regions writing locally, offline apps | High write volume, always-on, conflicts can be merged |

Start with a single leader and semi-synchronous replication. Add read replicas for read load, and route reads that need fresh data to the leader. Move to multiple leaders only when cross-region write latency or regional independence matters more than the cost of conflict handling, and partition ownership by region first. Choose leaderless when availability for writes beats everything else and your data merges naturally.

## Key takeaways

- Replication decides who accepts writes, when a write is done, and what happens when copies disagree.
- Asynchronous replication loses recent writes on failover. Synchronous replication couples your latency and availability to the slowest follower. Semi-synchronous is the usual middle ground.
- Failover is where single-leader systems break: detect carefully, promote the most caught-up follower, and fence the old leader.
- Multi-leader and leaderless systems trade failover risk for conflict handling. The best conflict is one you've prevented by giving each record a home.
- W + R > N gives overlapping quorums. Read repair and anti-entropy keep replicas converging.

## Questions to think about

1. **Your async follower is 30 seconds behind when the leader dies. What do you lose, and what else might break?** Thirty seconds of committed writes, plus anything outside the database that already acted on them: emails sent, IDs stored in other systems, payments captured.
2. **Why might synchronous replication make an outage worse?** If the synchronous follower is unreachable, the leader can't commit, so one sick replica stops all writes. Use "any one of two standbys".
3. **Two leaders accept different email addresses for the same user. Which should win?** Probably neither automatically. Give each user a home region for writes, or flag the conflict for the user to resolve.
4. **With N = 3, W = 2, R = 2, can a read return stale data?** Yes, during an in-progress write, after a sloppy-quorum write, or when last-write-wins picks the wrong winner because of clock skew.
5. **Why use a Merkle tree for anti-entropy?** Two replicas with millions of keys can find their few differences by comparing a handful of hashes.
6. **How would you add a read replica without breaking "I just saved it" pages?** Track each session's last write position and read from the leader until the replica has caught up. See [consistency models](/blogs/distributed-systems/data/05-consistency-models).

Next: [partitioning and sharding](/blogs/distributed-systems/data/08-partitioning-sharding).
