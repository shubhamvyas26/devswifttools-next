---
title: PACELC theorem
summary: >-
  PACELC extends the CAP theorem: during a partition a replicated system
  chooses availability or consistency, and the rest of the time it
  chooses latency or consistency. What that means, and where real
  databases sit.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## The trade-off you pay on every request

[CAP](/learn/system-design/cap-and-pacelc) is about what a replicated database does when the network between its machines fails. That's rare. Daniel Abadi, who proposed PACELC in 2012, argued that another trade-off matters more, because it applies all the time: "Another tradeoff—between consistency and latency—has had a more direct influence on several well-known DDBSs" (distributed database systems) ([Abadi, *Consistency Tradeoffs in Modern Distributed Database System Design*](https://www.cs.umd.edu/~abadi/papers/abadi-pacelc.pdf)).

Here's why. Say a database keeps copies of your data in Mumbai and Frankfurt, and you write from Mumbai. For the Frankfurt copy to be guaranteed up to date, the write has to wait for Frankfurt to confirm it, a round trip of well over 100 ms. To confirm the write in a millisecond or two instead, the database has to answer before Frankfurt knows about it, and for a while, someone reading in Frankfurt sees old data. Nothing has failed. The network is fine. The choice is still there.

## What PACELC says

PACELC (pronounced "pass-elk") extends CAP with latency. In Abadi's words: "if there is a partition (P), how does the system trade off availability and consistency (A and C); else (E), when the system is running normally in the absence of partitions, how does the system trade off latency (L) and consistency (C)?"

So a system makes two choices:

- **If there's a Partition:** Availability or Consistency, exactly as in CAP.
- **Else:** Latency or Consistency.

![Decision diagram: if the network is partitioned, a system chooses between A, keep answering with possibly stale data, and C, refuse requests that can't be confirmed; else it chooses between L, answer from the nearest copy now, possibly stale, and C, wait for other replicas to confirm, which is slower](/diagrams/prep/pacelc/tradeoff.svg)

## Why CAP alone isn't enough

CAP says nothing about performance. By CAP's definition, a database is "available" if it eventually answers, even if the answer takes 30 days; no real application could use that. Abadi makes the same point from the other side: "availability and latency are arguably the same thing: an unavailable system essentially provides extremely high latency." PACELC puts latency into the picture, and it's a cost users feel on every request, not only during rare failures.

## Where databases sit

| System | If partitioned | Else | What that means |
|---|---|---|---|
| Cassandra, DynamoDB (defaults) | A | L | Fast local reads and writes; replicas converge later |
| Spanner, CockroachDB | C | C | Writes wait for a majority of replicas, so writes across regions take tens of milliseconds or more |
| MongoDB with majority writes | C | C | Can be tuned down to faster, weaker settings |
| PostgreSQL with asynchronous replicas | C on the primary | L on replicas | Replica reads are fast and may be out of date |

These are labels for default settings, not fixed properties. Many databases let you choose per request: a Cassandra read at `ONE` is PA/EL, at `QUORUM` it moves towards PC/EC.

## Using it in a design

In a design interview PACELC is usually the more useful framing, because it forces the question users actually feel: is it worth waiting longer on every request to never see stale data? For a balance, yes. For a like count, no. Say which you chose for each kind of data, and what it costs.

## Questions interviewers ask

1. **What does PACELC add to CAP?** The latency-versus-consistency trade-off that applies when there's no partition.
2. **Classify Cassandra and Spanner.** Cassandra by default PA/EL; Spanner PC/EC.
3. **Why do strongly consistent writes across regions take longer?** Each write waits for replicas in other regions to confirm it.

## Sources

- Daniel J. Abadi, [Consistency Tradeoffs in Modern Distributed Database System Design](https://www.cs.umd.edu/~abadi/papers/abadi-pacelc.pdf), IEEE Computer, 2012
