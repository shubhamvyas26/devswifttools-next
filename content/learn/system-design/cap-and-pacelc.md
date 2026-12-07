---
title: CAP and PACELC
summary: >-
  What the CAP theorem really says (during a partition, choose
  consistency or availability), why "CA" isn't an option for a
  distributed system, what PACELC adds about latency in normal running,
  and how real databases sit on these choices.
status: published
updated: '2026-12-07'
level: intermediate
---
## The cut cable

An airline ran its seat inventory in two data centres, one in Mumbai and one in Chennai, each serving its own region and replicating to the other. A construction crew cut the fibre between them. Both data centres were healthy and both could still reach their customers; they just couldn't reach each other. The airline had to choose, right then: keep selling seats in both cities and risk selling the same seat twice, or stop sales in one city until the link came back. There is no third option. That's the CAP theorem.

## What CAP says

For data replicated across machines:

- **Consistency (C):** every read sees the most recent write, as if there were one copy.
- **Availability (A):** every request to a working node gets a non-error answer.
- **Partition tolerance (P):** the system keeps running when the network between nodes drops messages.

The theorem: **when a partition happens, you can keep C or A, not both.** A node cut off from the others either refuses requests (keeping C) or answers with what it has (keeping A, possibly stale).

![Diagram: a client reaches node A, which has lost its link to node B; a CP system makes node A refuse the write or read with an error until the partition heals, so data stays consistent; an AP system lets node A accept the write and answer, so both sides keep working but may disagree until they reconcile](/diagrams/system-design/cap-partition.svg)

## Why "CA" isn't a real choice

You'll see the theorem summarised as "pick two of three". That's misleading. Networks do partition: switches fail, cables get cut, cloud zones lose contact. A distributed system doesn't get to opt out of P. So the real choice is **CP or AP, made for the moments when a partition happens**. A single-node PostgreSQL is sometimes called "CA", but only because it isn't distributed; if its one machine is unreachable, it's simply unavailable.

| Type | During a partition | Examples |
|---|---|---|
| CP | Minority side refuses requests | etcd, ZooKeeper, Spanner, HBase, MongoDB with majority writes |
| AP | Every side answers, reconciles later | Cassandra, DynamoDB (default reads), CouchDB, DNS |

Many databases are tunable. Cassandra with `QUORUM` reads and writes behaves much more like CP; with `ONE`, it's AP.

## PACELC: the rest of the time

Partitions are rare. CAP says nothing about the other 99.9% of the time, but there's a trade-off then too. PACELC states it:

> If there's a **P**artition, choose **A** or **C**; **E**lse, choose **L**atency or **C**onsistency.

Even with a perfect network, keeping replicas consistent means waiting for other nodes to confirm each write, often in another zone or region. Answering from the nearest copy without waiting is faster but may be stale.

| System | On partition | Else | Notes |
|---|---|---|---|
| Cassandra, DynamoDB | A | L | Fast local reads and writes; eventual consistency |
| Spanner, CockroachDB | C | C | Waits for a majority, so cross-region writes cost tens of milliseconds |
| MongoDB (majority) | C | C | Tunable down to faster, weaker settings |
| PostgreSQL with async replicas | C on the primary | L on replicas | Reads from replicas are fast and maybe stale |

PACELC is usually the more useful framing in a design interview, because latency is a cost you pay on every request, not only during rare failures.

## Using it in a design

Choose per kind of data, as with [ACID and BASE](/learn/system-design/acid-and-base):

- **Seat inventory, payments, unique usernames:** CP. Being briefly unavailable beats double-booking.
- **Shopping cart, likes, feeds, presence:** AP. Being briefly stale beats failing.
- Say what users see during a partition: "checkout returns 'try again' in the cut-off region; browsing still works from cache."

The [CAP theorem deep dive](/learn/distributed-systems/cap-theorem) and [consistency models](/learn/distributed-systems/consistency-models) go further.

## Questions interviewers ask

1. **State the CAP theorem precisely.** When a network partition happens, a replicated system must give up either consistency or availability.
2. **Why can't a distributed database be CA?** Partitions happen whether you choose them or not, so the only real choice is what to give up when they do.
3. **What does PACELC add?** Even without partitions, there's a trade-off between latency and consistency.
4. **Is Cassandra CP or AP?** AP by default; with quorum reads and writes it behaves much more like CP.
5. **For a ticket-booking system, CP or AP?** CP for seat inventory, so a seat is never sold twice, while browsing can be AP.
