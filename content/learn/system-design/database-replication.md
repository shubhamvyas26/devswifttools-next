---
title: Database replication
summary: >-
  Keeping copies of a database on several machines: single-leader with
  read replicas, multi-leader, and leaderless setups; synchronous versus
  asynchronous replication; replication lag and the bugs it causes; and
  failover.
status: published
updated: '2026-12-07'
level: intermediate
---
## The profile that didn't save

A user edits their profile, presses save, and the page reloads showing the old name. They save again; same thing. Ten seconds later the new name appears. Nothing was lost: the write went to the primary database, and the page read from a replica that was a few seconds behind. The team had added read replicas to cut load and hadn't thought about what users see in the gap.

Replication means keeping the same data on several machines. It buys three things: **availability** (a copy survives a machine dying), **read capacity** (spread reads over copies) and **locality** (a copy near users in another region). The price is that copies can disagree for a while.

## Single leader

One node, the **leader** (or primary), takes all writes. It sends a stream of changes to **followers** (replicas), which apply them in the same order. Reads can go to any of them.

![Flowchart: the app sends writes to the primary database, which streams its change log to two read replicas; reads are spread across the replicas; one replica is two seconds behind, so a read there can miss a write made just before](/diagrams/system-design/replication-leader.svg)

This is how PostgreSQL, MySQL, MongoDB replica sets and most managed databases work. It's simple and avoids write conflicts, since only one node accepts writes. Its limits: write capacity is one machine's, and if the leader fails, a follower must be promoted.

## Synchronous or asynchronous

| | Synchronous | Asynchronous |
|---|---|---|
| Write confirmed when | The leader and the replica have it | The leader has it |
| Write latency | Higher (waits for the replica) | Lower |
| Leader dies | No confirmed write is lost | The last few writes may be lost |
| Replica slow or down | Writes stall | Writes carry on |

The common compromise is **semi-synchronous**: wait for one replica (often in another zone), stream to the rest asynchronously. Managed services like Aurora and Spanner replicate synchronously to a quorum of storage nodes.

## Replication lag, and fixing what users see

Async replicas are usually milliseconds behind but can be seconds or minutes behind under load. That causes:

- **Not seeing your own write**, as in the story. Fix: read your own recent changes from the leader (for example, for 10 seconds after a write), or track the log position of the user's last write and only read from a replica that has caught up to it. This guarantee is called **read-your-writes**.
- **Time going backwards**: one refresh hits an up-to-date replica, the next hits a lagging one, and a comment disappears. Fix: pin each user to one replica (**monotonic reads**).
- **Reading before the cause**: you see an answer before the question it replies to. Fix: keep related writes in one partition, or read from one replica.

Monitor lag and take a replica out of the read pool when it falls too far behind. The [consistency models lesson](/learn/distributed-systems/consistency-models) has runnable code for read-your-writes routing.

## Multi-leader and leaderless

- **Multi-leader:** several nodes accept writes (often one per region) and replicate to each other. Writes are fast everywhere, but two leaders can change the same row at once, so you need conflict resolution: last write wins (loses data), merge rules, or CRDTs. Use it for multi-region writes or offline-first apps, and avoid it otherwise.
- **Leaderless:** clients write to several replicas and read from several, and a value counts as written once a quorum has it. With `n` replicas, writing to `w` and reading from `r` where `w + r > n` means every read overlaps the latest write. Cassandra and DynamoDB work this way.

The [replication strategies deep dive](/learn/distributed-systems/replication-strategies) covers both in detail.

## Failover

When the leader dies, a follower is promoted and clients are pointed at it. The dangers:

- With async replication, writes the old leader confirmed but hadn't sent are lost.
- If the old leader comes back still thinking it's the leader, you get two leaders: **split brain**. Prevent it with a majority vote and fencing; see [clustering](/learn/system-design/clustering).
- Detecting failure too eagerly causes needless failovers during brief network blips; too slowly means longer outages. Typical timeouts are 10 to 30 seconds.

Use a proven tool (Patroni for PostgreSQL, Orchestrator for MySQL, or a managed service) rather than scripting promotion yourself.

## Questions interviewers ask

1. **Why add read replicas, and what's the catch?** To scale reads and survive failures; the catch is replication lag, so replicas can return stale data.
2. **A user doesn't see their own update. How do you fix it?** Route that user's reads to the leader for a short time after a write, or to a replica that has caught up to their write's position.
3. **Synchronous or asynchronous replication?** Synchronous loses nothing on failover but adds latency and stalls on slow replicas; most systems use one synchronous replica and the rest async.
4. **When would you use multi-leader replication?** For writes in several regions or offline clients, accepting that you must resolve conflicts.
5. **What can go wrong during failover?** Lost async writes, split brain if the old leader returns, and false failovers from timeouts set too short.
