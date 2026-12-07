---
title: Database replication
summary: >-
  How databases keep copies on several servers: single-leader
  (primary-replica) and multi-leader replication with their trade-offs,
  synchronous versus asynchronous replication, replication lag and what
  users see, leaderless replication, and failover.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## The window the documentation warns you about

PostgreSQL's own documentation is direct about its default replication: "Streaming replication is asynchronous by default", and with asynchronous replication, "if the primary server crashes then some transactions that were committed may not have been replicated to the standby server, causing data loss. The amount of data loss is proportional to the replication delay at the time of failover" ([PostgreSQL docs](https://www.postgresql.org/docs/current/warm-standby.html)).

That's not a bug. It's the trade every replicated database makes between speed and safety, and it's what turned 43 seconds of network trouble at GitHub into a day of degraded service (the [clustering lesson](/learn/system-design/clustering) tells that story). This lesson is about the choices behind it.

## What replication is

Replication keeps copies of the same data on several servers, so that the system stays correct and usable when one fails, and so that reads can be spread across copies. Each copy is a **replica**.

The book this lesson is based on uses the older terms "master" and "slave". Most databases now say **primary** (or leader) and **replica** (or standby, follower), and so does this lesson.

## Primary-replica (single-leader) replication

The primary accepts all writes, and reads too. It sends every change to one or more replicas, which serve reads only. Replicas can feed further replicas, in a tree. PostgreSQL calls a replica that answers queries a hot standby: it can "run read-only queries while the server is in archive recovery or standby mode" ([PostgreSQL docs](https://www.postgresql.org/docs/current/hot-standby.html)).

If the primary goes offline, the system can keep running read-only until a replica is promoted to primary, or a new primary is set up.

![Flowchart: the app sends writes to the primary database, which streams its change log to two read replicas; reads are spread across the replicas; one replica is two seconds behind, so a read there can miss a write made just before](/diagrams/prep/database-replication/leader.svg)

**Advantages**

- Backups can be taken from a replica without affecting the primary.
- Reads can go to replicas, taking load off the primary.
- Replicas can be taken offline and caught up again later without downtime.

**Disadvantages**

- More servers, and more to run.
- When the primary fails, there's downtime until a replica is promoted, and with asynchronous replication, recent writes can be lost.
- All writes still go to one server, so replication doesn't help with write load.
- More replicas means more for the primary to send, and replicas can fall further behind.

## Multi-primary (multi-leader) replication

Several servers accept writes and replicate them to each other. If one goes down, the others keep accepting both reads and writes.

**Advantages**

- Reads and writes can go to any primary.
- Write load is spread across primaries, often one per region, so writes are fast everywhere.
- Losing one primary doesn't stop writes.

**Disadvantages**

- More complicated to set up and run than a single primary.
- Either the primaries are loosely consistent, or every write waits for the others, which makes writes slower.
- Two primaries can change the same row at the same time, and something has to decide which change wins. The common rule, last write wins, quietly throws one away. More primaries and longer distances between them make conflicts more likely.

The book lists "simple, automatic, and quick failover" as an advantage. Failover itself is quick, since another primary is already running; what isn't simple is everything else above. In my view, use multi-primary only when you genuinely need writes in several regions, or for apps that work offline and sync later.

## Synchronous vs asynchronous replication

The difference is when the primary tells the client a write is done.

- **Synchronous:** the write is confirmed only once a replica has it too. PostgreSQL's synchronous replication offers "the ability to confirm that all changes made by a transaction have been transferred to one or more synchronous standby servers" ([PostgreSQL docs](https://www.postgresql.org/docs/current/warm-standby.html)). No confirmed write is lost if the primary dies, but every write waits for a round trip to the replica, and if the synchronous replica is down, writes wait.
- **Asynchronous:** the write is confirmed as soon as the primary has it, and sent to replicas just afterwards. Writes are fast and don't depend on replicas being up, but the most recent confirmed writes can be lost in a failover, as quoted above.

One correction to a common description: asynchronous database replication isn't usually "on a schedule". Streaming replication sends changes continuously, typically a fraction of a second behind; scheduled copying describes backups and some storage replication, not a database's replicas.

Many systems choose a middle path: one synchronous replica nearby for safety, and the rest asynchronous.

## Replication lag, and what users see

Asynchronous replicas are usually a fraction of a second behind, but can fall seconds or minutes behind under load. Users notice it as:

- **Not seeing their own write:** they save a change, the page reloads from a replica that's behind, and the change seems lost. The fix, **read-your-writes**, is to read a user's own recent changes from the primary, or from a replica known to have caught up.
- **Time going backwards:** one refresh hits an up-to-date replica, the next a lagging one, and a new comment disappears. The fix, **monotonic reads**, is to keep each user on one replica.

Monitor lag, and take a replica out of the read pool when it falls too far behind. The [consistency models lesson](/learn/distributed-systems/consistency-models) goes deeper.

## Leaderless replication

A third design has no primary at all. Clients write to several replicas and read from several, and a value counts as written once enough of them have it. With `n` replicas, writing to `w` and reading from `r` where `w + r > n`, every read includes at least one replica with the latest write. Cassandra and DynamoDB work this way; the [replication strategies deep dive](/learn/distributed-systems/replication-strategies) covers it.

## Failover

When the primary fails, a replica is promoted and clients are pointed at it. The risks:

- With asynchronous replication, writes the old primary confirmed but hadn't sent are lost.
- If the old primary comes back still thinking it's in charge, you have two primaries: split brain. Majority votes and fencing prevent it ([clustering](/learn/system-design/clustering)).
- Detecting failure too eagerly causes failovers on brief network blips; too slowly means longer outages.

Use a proven tool, such as Patroni for PostgreSQL or a managed database service, rather than scripting promotion yourself.

## Questions interviewers ask

1. **Synchronous or asynchronous replication?** Synchronous when losing a confirmed write is unacceptable and the replica is close; asynchronous for speed, accepting a small loss window on failover.
2. **A user saves a change and doesn't see it. Why?** The read went to a replica that hadn't caught up; route their own recent reads to the primary.
3. **Does adding replicas help with write load?** No: in single-leader replication every write still goes to the primary. Writes need sharding or a multi-leader design.
4. **What goes wrong with multi-primary replication?** Conflicting writes to the same data, and the rules that resolve them can silently drop changes.

## Sources

- PostgreSQL, [high availability, load balancing and replication](https://www.postgresql.org/docs/current/warm-standby.html) and [hot standby](https://www.postgresql.org/docs/current/hot-standby.html)
