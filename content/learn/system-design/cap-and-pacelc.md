---
title: CAP theorem
summary: >-
  What the CAP theorem says about consistency, availability and partition
  tolerance, why "pick two of three" misleads, what CP, AP and so-called CA
  systems do during a network partition, and how to use it in a design.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## The cash machine that can't reach the bank

A cash machine is connected to the bank's systems. The connection drops. A customer asks for money. The machine can't check the balance, so it has two choices: refuse, and be correct but useless, or pay out, and risk the account going below zero.

Eric Brewer, who first stated the CAP theorem, used exactly this example. Refusing all withdrawals during a partition would keep the balance right, "but that would compromise availability. Instead, using stand-in mode (partition mode), modern ATMs limit the net withdrawal to at most k, where k might be $200" ([Brewer, *CAP Twelve Years Later*](https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/)). The bank chose availability, bounded the risk, and settles any overdraft afterwards. Every system that keeps copies of data on more than one machine faces the same choice whenever those machines lose contact.

## What CAP says

The CAP theorem says a distributed system can't fully provide all three of these at once:

### Consistency

Every client sees the same data at the same time, whichever node it connects to. For that to hold, a write to one node must reach the others before the write counts as successful. Formally this is linearizability: the system behaves as if there were one copy of the data.

### Availability

Every request to a node that hasn't failed gets a response, not an error, even when other nodes are down.

### Partition tolerance

The system keeps working when the network between nodes loses or delays messages, splitting the nodes into groups that can't reach each other. A partition-tolerant system survives any network failure short of the whole network failing.

The theorem was conjectured by Brewer in 2000 and proved by Seth Gilbert and Nancy Lynch in 2002. As they later put it, "Since it is impossible to achieve both consistency and availability in an unreliable system, it is necessary in practice to sacrifice one of these two desired properties" ([Gilbert and Lynch, 2012](https://groups.csail.mit.edu/tds/papers/Gilbert/Brewer2.pdf)).

![Diagram: a client reaches node A, which has lost its link to node B; a CP system makes node A refuse the write or read with an error until the partition heals, so data stays consistent; an AP system lets node A accept the write and answer, so both sides keep working but may disagree until they reconcile](/diagrams/prep/cap-and-pacelc/partition.svg)

## The consistency-availability trade-off

CAP is often summarised as "pick two of three". Brewer himself wrote that "The '2 of 3' formulation was always misleading because it tended to oversimplify the tensions among properties" ([Brewer](https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/)).

Networks do fail: switches break, cables get cut, cloud zones lose contact. A distributed system can't opt out of partitions, so it must tolerate them (P). The real choice is between consistency and availability, and only **while a partition is happening**. The rest of the time, a system can have both.

### CP: consistent, not always available

During a partition, a CP system refuses requests on the side that can't confirm it has the latest data, usually the minority side, until the partition heals. Data stays correct; some requests fail.

**Examples:** etcd, ZooKeeper, Apache [HBase](https://hbase.apache.org/), Spanner, and [MongoDB](https://www.mongodb.com/) with majority reads and writes.

### AP: available, not always consistent

During a partition, every side keeps answering, and a node cut off from the rest may return older data. When the partition heals, the nodes sync and repair the differences, as Dynamo's shopping carts did ([ACID and BASE](/learn/system-design/acid-and-base)).

**Examples:** [Apache Cassandra](https://cassandra.apache.org/), [CouchDB](https://couchdb.apache.org/), DynamoDB with its default reads, DNS.

Many databases are tunable rather than one or the other. Cassandra with `QUORUM` reads and writes behaves much more like CP; with `ONE`, it's AP.

### CA: only without a network to partition

A CA system would provide consistency and availability across all nodes, and so can't survive a partition between them. In practice "CA" describes a database on one machine, such as a single [PostgreSQL](https://www.postgresql.org/) or [MariaDB](https://mariadb.org/) server. It's consistent and available only because there's no network inside it to fail; if that one machine is unreachable, it's simply unavailable. Once you add replicas, you're choosing between CP and AP again.

## Using it in a design

Choose per kind of data, as with ACID and BASE:

- **Seat inventory, payments, unique usernames:** CP. Being briefly unavailable beats selling a seat twice.
- **Shopping carts, likes, feeds, online status:** AP. Being briefly out of date beats failing.
- **Or bound the risk**, as the cash machine does: stay available during a partition, but limit what can go wrong, and reconcile afterwards.

Say what users see during a partition: "checkout returns 'try again' in the cut-off region; browsing still works from cache."

CAP only describes behaviour during a partition. [PACELC](/learn/system-design/pacelc) covers the trade-off a replicated system makes the rest of the time, between latency and consistency. The [CAP theorem deep dive](/learn/distributed-systems/cap-theorem) goes further.

## Questions interviewers ask

1. **What does CAP actually say?** During a network partition, a replicated system must give up either consistency or availability.
2. **Why isn't "CA" a real choice for a distributed system?** Partitions happen whether you choose them or not; only a single-node system avoids them.
3. **Is Cassandra CP or AP?** AP by default, and close to CP with quorum reads and writes.
4. **Your design has a payment service and a feed. Which is CP and which is AP?** Payments CP, feed AP.

## Sources

- Eric Brewer, [CAP Twelve Years Later: How the "Rules" Have Changed](https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/), 2012
- Seth Gilbert and Nancy Lynch, [Perspectives on the CAP Theorem](https://groups.csail.mit.edu/tds/papers/Gilbert/Brewer2.pdf), 2012
