---
title: "Consensus Algorithms: Paxos and Raft Explained"
description: "How a group of machines agrees on one leader or one log despite crashes and partitions: why majorities work, what FLP rules out, how Paxos and Raft run, and what it takes to operate a consensus cluster."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["consensus", "raft", "paxos", "leader-election", "fault-tolerance", "distributed-systems"]
date: "2024-02-09"
author: "DevSwiftTools"
readtime: "25 min"
---

# Consensus Algorithms: Paxos and Raft Explained

## Two leaders is worse than none

Five database servers agree that A is the leader, and A accepts writes. Then the network splits: A and B on one side, C, D and E on the other.

C stops hearing from A and decides A must be dead, so it proposes itself as leader. D and E agree, and C starts accepting writes. A, which never crashed, is still accepting writes too. Now there are two leaders taking different writes, and when the network heals, their data has diverged with no correct way to merge it. That's **split brain**.

Naive failover ("if the leader goes quiet, someone else takes over") produces exactly this. **Consensus** is the problem of getting machines to agree on one value (who leads, or what the next log entry is) so that this can't happen, even with crashes, lost messages and partitions. Paxos and Raft are the two standard answers, and they underpin etcd, ZooKeeper, Consul, Kubernetes, CockroachDB, Spanner and Kafka's KRaft mode.

What consensus must guarantee:

- **Agreement**: no two nodes decide different values.
- **Validity**: the decided value was actually proposed by someone.
- **Termination**: nodes that keep running eventually decide.

## The key idea: majorities overlap

Every decision needs votes from a **majority**, more than half the nodes. Any two majorities of the same group share at least one member, so two conflicting decisions can never both collect enough votes.

Applied to the split above:

![Flowchart: five nodes split into a group of two containing the old leader A, and a group of three; A can reach only 2 of 5 so it steps down and rejects writes, while C gets 3 of 5 votes and becomes leader for the next term](/diagrams/consensus/majority-split.svg)

The side with three can elect a leader. The side with two can't, and the old leader, unable to reach a majority, can't commit anything. When the network heals, A sees the higher term and steps down.

This sets the cluster sizes:

| Nodes | Majority | Failures it survives |
|---|---|---|
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |
| 7 | 4 | 3 |

To survive f failures you need 2f + 1 nodes. Even numbers don't help: 4 nodes survive no more failures than 3 and need one more vote per decision. Most clusters use 3 or 5. Every extra node adds latency to every write, because the leader waits for a majority.

## What's impossible: FLP

In 1985, Fischer, Lynch and Paterson proved that in a fully asynchronous network (no limit on message delay) where even one node may crash, no deterministic algorithm can **guarantee** that consensus always finishes. The reason is the familiar one: you can't tell a crashed node from a slow one. Wait for it and you may wait forever. Move on without it and it may have voted the other way.

FLP doesn't say consensus is impossible. It says you can't have both perfect safety and guaranteed progress in every possible timing. Real algorithms keep safety absolute (they never decide two values) and get progress in practice by using timeouts and randomness, on the assumption that the network is usually well-behaved. When it isn't, they stall, safely, until it is.

## Paxos

Leslie Lamport wrote Paxos around 1989 and published it in 1998, described as the parliament of a fictional Greek island. The story made it famously hard to follow, but the protocol itself is short. Nodes act as **proposers** (suggest values), **acceptors** (vote) and **learners** (find out the result), and usually play all three roles.

A value is chosen in two phases:

1. **Prepare.** The proposer picks a proposal number n higher than any it has used and sends `Prepare(n)`. Each acceptor promises to ignore anything numbered below n, and reports the highest-numbered value it has already accepted, if any.
2. **Accept.** With promises from a majority, the proposer sends `Accept(n, v)`. Here v must be the highest-numbered value any acceptor reported; only if none was reported may the proposer use its own. Acceptors accept unless they have since promised a higher number. Once a majority accepts, v is chosen.

![Sequence diagram: a proposer sends Prepare(5) and gets promises from two of three acceptors, one of which reports it already accepted "X" in round 3; the proposer is therefore obliged to propose "X", sends Accept(5, "X"), and once a majority accepts, "X" is chosen](/diagrams/consensus/paxos.svg)

The rule in phase 2 is what makes it safe. Once a value has been accepted by a majority, any later proposer's phase-1 majority includes at least one acceptor that holds it, so the later proposer must re-propose that same value. Competing proposers can delay each other by repeatedly bumping the number, but they can never make two different values chosen.

**Multi-Paxos** makes this practical for a log of commands. A stable leader runs phase 1 once for all future slots and then needs only phase 2, one round trip, per entry. When the leader changes, the new one runs phase 1 to discover any half-finished slots before continuing. Google's Chubby and Spanner use Paxos variants.

## Raft

Diego Ongaro and John Ousterhout designed Raft (2014) to give Multi-Paxos's guarantees in a form engineers could understand and implement correctly. It splits the problem into leader election, log replication and a safety rule.

### Terms and roles

Time is divided into numbered **terms**, each with at most one leader. Every message carries the sender's term. A node that sees a higher term adopts it and becomes a follower, which is how stale leaders find out they've been replaced.

![State diagram: nodes start as followers; a follower that hears no heartbeat for a random 150 to 300 ms becomes a candidate; a candidate with a majority of votes becomes leader, retries after a split vote, or returns to follower on seeing a current leader; a leader steps down on seeing a higher term](/diagrams/consensus/raft-states.svg)

### Elections

A candidate increments its term, votes for itself and asks everyone else for a vote. Each node votes for at most one candidate per term, and only for a candidate whose log is **at least as up to date** as its own: the last entry has a higher term, or the same term with an equal or higher index.

Election timeouts are randomised so one node usually times out first and wins before others start. If votes split, everyone waits another random interval and tries again with a higher term.

### Log replication

The leader appends each client command to its log and sends it to followers with `AppendEntries`. That message includes the index and term of the entry just before the new ones. A follower whose log doesn't match at that point rejects it, and the leader steps back until it finds where they agree and resends from there. Logs that agree at one index agree on everything before it.

![Sequence diagram: the client sends SET x = 5; the leader appends it at index 8 and sends AppendEntries to two followers; once one follower confirms, the leader plus that follower form a majority, so entry 8 is committed, applied and acknowledged to the client; followers apply it after the next heartbeat carries the new commit index](/diagrams/consensus/raft-replication.svg)

An entry is **committed** once it's stored on a majority and belongs to the leader's current term. Earlier entries are committed along with it.

### Why committed entries survive

A committed entry is on a majority. A new leader needs votes from a majority. The two groups overlap, and the voter in the overlap refuses any candidate whose log is behind its own. So every future leader already has every committed entry, and nothing acknowledged to a client is ever lost.

### Changing members

Adding or removing nodes is dangerous: for a moment, an old majority and a new majority might not overlap. Raft changes membership one node at a time (where every old majority and new majority are guaranteed to overlap), or through a joint configuration that needs majorities of both the old and the new set.

## Paxos or Raft?

| | Paxos (Multi-Paxos) | Raft |
|---|---|---|
| Guarantees | Same | Same |
| Leader | An optimisation | Required |
| Log | Slots can be decided out of order | Strictly in order |
| Membership changes | Left to each implementation | Specified |
| Implementations | Many different variants | Well specified, many libraries |
| Used by | Chubby, Spanner | etcd, Consul, CockroachDB, TiKV, Kafka KRaft |

For a new system, use Raft, and almost certainly use an existing implementation: etcd's raft library or HashiCorp's raft for Go, Apache Ratis for Java. Better still, use a system built on it, such as etcd or ZooKeeper, for leader election, locks and configuration rather than writing consensus yourself.

## Running a consensus cluster

- **Place nodes across failure domains.** With three nodes in three availability zones, losing a zone leaves a majority. Three nodes in one zone is one failure domain.
- **Mind the latency.** Each write waits for the nearest majority. Across regions that's tens to hundreds of milliseconds, so keep the cluster in one region unless you need it to survive a whole region failing.
- **Keep it small and dedicated.** Consensus clusters store coordination data (leaders, locks, configuration), not your main dataset. etcd's default storage limit is 2 GB for a reason.
- **Fast disks matter.** Every committed entry is written to disk with `fsync` on a majority. Slow disks cause missed heartbeats and unnecessary elections.
- **Reads need care too.** A leader that has been cut off doesn't know it yet. Linearizable reads must confirm leadership, by checking with a majority (etcd's ReadIndex) or by relying on a time-bound lease, or else accept that reads may be stale.
- **Use fencing tokens for locks.** The term or revision number from the consensus store goes with every write to the protected resource, so a client that paused while holding an expired lock gets rejected. See [distributed locks](/blogs/distributed-systems/data/33-distributed-locks).

## Key takeaways

- Consensus prevents split brain by requiring a majority for every decision. Majorities always overlap.
- 2f + 1 nodes survive f failures. Use 3 or 5. Even sizes add cost without adding tolerance.
- FLP means progress can't be guaranteed in every timing. Real algorithms keep safety always and get progress with timeouts.
- Paxos chooses a value in two phases, and a later proposer must adopt any value a majority may already have chosen.
- Raft uses terms, randomised elections, an "up-to-date log" voting rule and majority commit, so committed entries are never lost.
- Use etcd, ZooKeeper or Consul rather than implementing consensus yourself.

## Questions to think about

1. **Why a majority rather than some fixed number of votes?** Only majorities guarantee that any two decision groups share a member.
2. **In a 5-node cluster the leader ends up on the 2-node side of a split. What happens to writes sent to it?** It can't reach a majority, so nothing commits. Clients time out or get errors, and the 3-node side elects a new leader and continues.
3. **A Paxos proposer crashes after phase 1. Is anything lost?** No. Another proposer runs phase 1 with a higher number and learns any value that might already be accepted.
4. **Why does Raft vote on "log at least as up to date" rather than "has all committed entries"?** Nodes can't know locally which entries are committed. Log recency is something they can compare, and it guarantees the winner has every committed entry.
5. **The availability zone holding the leader goes down. What happens to in-flight writes?** Writes already on a majority survive and are kept by the new leader. Uncommitted ones may be lost, and clients should retry them idempotently.
6. **Why randomise election timeouts?** With identical timeouts every follower becomes a candidate at once and they split the vote forever.
7. **You go from 5 nodes to 6. What's the risk, and what do you gain?** During the change, majorities of the old and new configurations must overlap. Afterwards you need 4 votes instead of 3 and still survive only 2 failures.
8. **How should a Raft key-value store serve reads?** Through the log (slow), with ReadIndex confirmation (one round of heartbeats), with leases (fast, but they depend on clocks), or from followers if stale reads are acceptable.

Next: [distributed transactions](/blogs/distributed-systems/data/10-distributed-transactions).
