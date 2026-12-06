---
title: "CAP Theorem and Beyond: PACELC Explained"
description: "What the CAP theorem actually says, why partition tolerance isn't optional, how CP and AP systems behave during a split, and why PACELC's latency trade-off matters more day to day."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["cap-theorem", "pacelc", "consistency", "availability", "partition-tolerance", "distributed-databases"]
date: "2024-02-06"
author: "DevSwiftTools"
readtime: "20 min"
---

# CAP Theorem and Beyond: PACELC Explained

## Everyone wants everything

The product manager wants the system always available: no user should ever see an error. The risk team wants it always correct: no user should ever see stale or conflicting data. The infrastructure team points out that it runs in three regions, and the links between regions fail every month or so.

During one of those failures you can't give everyone what they want. We learned this twice. First we replicated every write synchronously to all three regions. Writes took 300 ms, and when the link between US-East and EU-West failed, writes timed out for 40 minutes. We had chosen consistency without realising it. Then we made replication asynchronous, and within a week two regions had accepted conflicting updates to the same account.

The CAP theorem doesn't tell you which choice is right. It tells you there is a choice, so you can make it deliberately and per feature.

## What CAP says

Eric Brewer proposed it in 2000. Seth Gilbert and Nancy Lynch proved it in 2002. In their terms:

- **Consistency** means linearizability: every read sees the latest completed write, as if there were one copy. It isn't the C in ACID.
- **Availability** means every request to a node that hasn't crashed gets a non-error response, eventually.
- **Partition tolerance** means the system keeps a defined behaviour when messages between nodes are lost or delayed indefinitely.

The theorem: **while the network is partitioned, a system can't be both consistent and available.**

The proof fits in one picture. Two servers hold x = 0, and the link between them is down:

![Sequence diagram: client A writes x = 1 to server 1, but replication to server 2 is lost; client B reads from server 2, which must either return the stale 0 and give up consistency, or return an error or wait and give up availability](/diagrams/cap-theorem/cap-proof.svg)

Server 2 can't know about the write. Answering 0 breaks consistency. Refusing or waiting breaks availability. There is no third answer.

## Why it isn't "pick two of three"

The popular version, "pick any two", suggests you could pick consistency and availability and give up partition tolerance. You can't, because you don't choose whether partitions happen:

- a top-of-rack switch dies and isolates a rack;
- a fibre is cut, or a firewall change blocks a port;
- links fail in one direction only, so A reaches B but B can't reach A;
- cloud zones and regions lose connectivity to each other;
- a 30-second garbage-collection pause looks exactly like a partition to everyone else.

A "CA" system is either a single machine or one that stops working when the network splits, which is just CP with a blunter failure mode. So the real choice, for the duration of a partition, is between **CP** and **AP**:

![Flowchart: during a partition, a CP system refuses writes and strong reads on the cut-off side and clients see errors until the link heals; an AP system keeps accepting reads and writes, the copies diverge, and they are merged on heal with last-write-wins, siblings or CRDTs](/diagrams/cap-theorem/partition-choice.svg)

Note what CAP doesn't say. It says nothing about the 99.9% of the time when there's no partition. It says nothing about weaker but useful guarantees such as read-your-writes, which you can keep on both sides. And it's about one replicated system, not a whole architecture. Different parts of the same product can and should choose differently.

## CP: refuse rather than be wrong

A CP system keeps working only where a majority of nodes can talk to each other. The minority side stops accepting writes, and either refuses reads or serves them clearly marked as possibly stale. In a 3-node cluster split 2 and 1, the pair elects or keeps a leader and carries on, and the single node refuses writes until it rejoins.

Examples:

- **etcd, ZooKeeper, Consul**: coordination services, where two different answers would defeat the purpose.
- **Spanner and CockroachDB**: consensus per data range. A range whose replicas can't form a majority is unavailable until they can.
- **A single-leader PostgreSQL or MySQL setup**: if clients can't reach the leader, they can't write.
- **MongoDB with majority writes**: a write fails if a majority of the replica set can't confirm it.

Choose CP when a wrong answer costs more than no answer:

- locks and leader election, where two holders is the failure;
- money: balances, transfers, anything that must not be spent twice;
- uniqueness: usernames, seat reservations, invoice numbers;
- stock levels that must not oversell.

## AP: answer now, reconcile later

An AP system keeps accepting reads and writes on every side. Each side records versions (vector clocks or timestamps). When the link returns, nodes exchange data, detect conflicting versions, resolve them, and converge.

Examples:

- **Cassandra and Riak**: any replica accepts writes, and conflicts are resolved by last-write-wins or by the application.
- **CouchDB**: keeps conflicting revisions and lets the application pick.
- **DNS**: a stale answer beats no answer, and TTLs bound how stale.
- **CDNs**: serving yesterday's page beats serving an error.

Choose AP when no answer costs more than a temporarily wrong one:

- shopping carts (Amazon's original Dynamo motivation: "add to cart" must never fail, so reconcile at checkout);
- likes, views, feeds and comments;
- metrics, logs and sensor readings, where losing data is worse than duplicates you can remove later.

AP doesn't mean "no consistency". It means eventual consistency plus a rule for merging, and that rule must be designed. See [conflict resolution](/blogs/distributed-systems/data/12-conflict-resolution) and [CRDTs](/blogs/distributed-systems/data/34-crdts).

## PACELC: the trade-off you pay every day

Partitions are rare. Daniel Abadi's PACELC (2012) adds the trade-off that applies the rest of the time:

> If there's a **P**artition, choose **A**vailability or **C**onsistency. **E**lse, choose **L**atency or **C**onsistency.

Strong consistency means waiting for other replicas to confirm, even on a healthy network. With replicas in Virginia, Ireland and Tokyo:

| Approach | What a write waits for | Rough write latency |
|---|---|---|
| Confirm in the local region only | One local replica | 1 to 5 ms |
| Majority across regions | The nearest other region | 70 to 100 ms |
| All regions | The farthest region | 150 to 250 ms |

That's often a 50-fold difference, paid on every write, every day. That's why most systems choose latency in normal operation, even ones that choose consistency during partitions.

| System (default settings) | During a partition | Normally | Class |
|---|---|---|---|
| Cassandra, Riak, Dynamo | Available | Low latency | PA/EL |
| Spanner, etcd, CockroachDB, HBase | Consistent | Consistent | PC/EC |
| MongoDB (as Abadi classified it) | Available | Consistent | PA/EC |
| Yahoo's PNUTS | Consistent | Low latency | PC/EL |
| Cosmos DB | Configurable | Configurable | Depends on the chosen level |

These labels describe defaults. Most of these systems can be configured towards the other side, so check how yours is configured.

## Choosing per request

Many databases let you choose the trade-off per operation.

**Cassandra**, with three replicas per key:

```sql
CONSISTENCY ONE;      -- one replica: fastest, may miss recent writes
CONSISTENCY QUORUM;   -- two of three: reads overlap writes
CONSISTENCY ALL;      -- all three: fails if any replica is down
```

**DynamoDB** reads are eventually consistent by default. Ask for a strongly consistent read when you need the latest value. It costs twice the read capacity and isn't available on global secondary indexes:

```bash
aws dynamodb get-item --table-name orders \
  --key '{"order_id": {"S": "ORD-12345"}}' \
  --consistent-read
```

**Cosmos DB** offers five levels: strong, bounded staleness, session, consistent prefix and eventual. Session is the default and the right choice for most user-facing work.

In practice, an online shop ends up with something like this:

| Operation | Choice | Why |
|---|---|---|
| Browse products, search | Eventual, heavily cached | A price a few seconds old is fine |
| View your own cart | Read your writes | Users must see what they just added |
| Add to cart | Available | It must never fail |
| Place order, reserve stock | Strongly consistent | Overselling the last item is expensive |
| Take payment | Strongly consistent, idempotent | No double charges, no lost payments |
| Update order status, send emails | Eventual, asynchronous | A short delay is invisible |

Often each choice maps to a different store: a key-value store for carts and catalogue, a relational database with transactions for orders and payments, and a cache in front of reads.

## Common misconceptions

- **"Pick two of three."** Partitions aren't optional. The choice is between C and A, and only while a partition lasts.
- **"Our database is CP" (or AP).** Usually it's configurable, and different operations can use different settings.
- **"CAP is about everyday performance."** That's PACELC's E/L/C part.
- **"AP means anything goes."** It means eventual convergence under a merge rule you've chosen.
- **"Spanner beat CAP."** Spanner is CP. Google's private network makes partitions rare enough that its availability is very high in practice, but a cut-off minority still stops.

## Key takeaways

- CAP: during a partition, choose between consistency (linearizability) and availability.
- Partition tolerance isn't a choice. A "CA" system is a single machine or a system that stops.
- CP systems keep a majority working and stop the minority. AP systems keep everyone working and merge later.
- PACELC: without a partition, strong consistency still costs latency on every write.
- Choose per operation: strong for money, uniqueness and locks; session guarantees for a user's own data; eventual for everything that can be seconds old.

## Questions to think about

1. **Payment and inventory live in separate databases. How do you avoid charging without reserving, or reserving without charging?** CAP doesn't answer that, because it's about one replicated system. Use a saga with compensations, idempotency keys, and an outbox. See the [saga pattern](/blogs/distributed-systems/messaging/31-saga-pattern).
2. **Users in New York, London and Tokyo want fast reads and consistent data. What are your options?** Pay cross-region latency on writes and read locally (Spanner-style), give each user a home region for their data, use session guarantees, or accept eventual consistency where it's harmless.
3. **"We use CRDTs, so CAP doesn't apply." True?** CRDTs make AP merges safe and automatic. Reads can still be stale, so you're still AP.
4. **Majority quorum reads and writes: CP or AP?** CP. The minority side can't form a quorum. Sloppy quorums with hinted handoff move it towards AP.
5. **A "CP" database accepted writes on both sides of a partition. What went wrong?** Split brain: a partial partition, a misconfigured quorum, or an old leader that kept serving after losing its lease. Fencing tokens and correct quorum sizes prevent it.
6. **A vendor claims to provide consistency and availability during partitions. How do you check?** Ask what they mean by consistency (linearizable, or something weaker?) and by availability (every node, or only the majority side?). Usually one of the terms has been redefined.
7. **Cassandra or CockroachDB for a new service?** Ask whether conflicting updates have a natural merge, what an outage costs compared with a stale read, what your latency budget is, and whether you need transactions across rows.
8. **Why is last-write-wins risky in an AP system?** It silently discards one of two concurrent writes, and the winner is chosen by clock skew.
9. **Why do people say Spanner is "effectively CA"?** Because partitions on Google's network are rare and short. Formally it's CP, and it pays latency (EC) on every write for that consistency.

Next: [replication strategies](/blogs/distributed-systems/data/07-replication-strategies).
