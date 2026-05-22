---
title: "Consensus Algorithms: Paxos and Raft Explained"
description: "A deep dive into distributed consensus—the FLP impossibility result, Paxos, Multi-Paxos, and Raft. We explore how distributed systems achieve agreement despite failures, with detailed protocol walkthroughs and implementation considerations."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["consensus", "raft", "paxos", "leader-election", "fault-tolerance", "distributed-systems"]
date: "2024-02-09"
author: "DevSwiftTools"
readtime: "65"
---

# Consensus Algorithms: Paxos and Raft Explained

---

## 🔥 The Problem

You have five database servers. One of them needs to be the leader that coordinates writes. All five agree: server A is the leader. Server A starts accepting writes.

Then the network partitions. Servers A and B can't communicate with C, D, and E. From A and B's perspective, C, D, and E disappeared. From C, D, and E's perspective, A and B disappeared.

Server C thinks: "The leader (A) is gone. We need a new leader. I volunteer." Servers D and E agree—C is the new leader. C starts accepting writes.

Now you have two leaders: A and C. Both are accepting writes. Both think they're the legitimate leader. When the partition heals, their data has diverged. You have a split-brain, and there's no clear way to reconcile.

This isn't a hypothetical scenario. In 2017, a MongoDB cluster at a major bank experienced exactly this. A network glitch caused the cluster to briefly partition. Both sides elected leaders. Customer transactions were recorded on both sides with different account balances. Reconciling the data required days of manual intervention and resulted in regulatory scrutiny.

The consensus problem is: how do distributed nodes agree on a single value (like "who is the leader") in a way that prevents split-brain, even when nodes crash or networks partition? This turns out to be one of the hardest problems in distributed systems. The solutions—Paxos, Raft, and their variants—are the foundation of every reliable distributed system.

---

## 💡 Inspiration

The impossibility of consensus was proven before practical solutions existed. In 1985, Fischer, Lynch, and Paterson published the FLP impossibility result: in an asynchronous system where even one node can fail, no deterministic algorithm can guarantee that consensus will always be reached.

The intuition is this: you can't distinguish a crashed node from a slow one. If you wait forever for a slow node, you never terminate. If you proceed without it, you might violate agreement (the slow node might have voted differently). There's no way out.

This result seemed devastating. But Leslie Lamport, working at SRI International in the late 1980s, realized that FLP doesn't mean consensus is impossible—it means you can't have a deterministic algorithm that always terminates. What if you used timeouts and randomization? You couldn't guarantee termination in all cases, but you could guarantee safety (never disagreeing) and make termination extremely likely in practice.

Lamport published Paxos in 1989 (though it wasn't widely known until 1998). The algorithm was notoriously difficult to understand—Lamport originally described it as a parliamentary protocol on a fictional Greek island called Paxos, complete with legislators and scribes. The presentation obscured rather than illuminated.

Diego Ongaro and John Ousterhout, frustrated by Paxos's complexity, designed Raft in 2013 specifically for understandability. They decomposed consensus into leader election, log replication, and safety—each understandable independently. Raft has the same guarantees as Paxos but is dramatically easier to implement correctly.

Today, Raft is the dominant consensus algorithm for new systems. etcd, Consul, TiKV, CockroachDB, and Kafka (KRaft mode) all use Raft. Paxos lives on in Google's Chubby and Spanner, and in systems that predate Raft. The two algorithms are equivalent in capability—the difference is pedagogical and practical.

---

## 🛠️ The Solution (Overview)

Consensus algorithms solve this problem: given a set of nodes that can propose values, ensure that all nodes agree on exactly one value, even if some nodes fail.

The requirements are:
- **Agreement**: All non-faulty nodes decide on the same value
- **Validity**: The decided value was proposed by some node (no making up values)
- **Termination**: All non-faulty nodes eventually decide (probabilistic in async systems)
- **Integrity**: Each node decides at most once

**Paxos** is the foundational algorithm. It works in two phases: a proposer gets "permission" from a majority of acceptors (Phase 1: Prepare), then proposes a value to that majority (Phase 2: Accept). The key insight is quorum intersection: any two majorities share at least one node, so a new proposal always learns about previously accepted values.

**Multi-Paxos** optimizes Paxos for sequences of values (like a log of commands). A stable leader skips Phase 1 for most operations, reducing message complexity from 4 to 2 messages per decision.

**Raft** is equivalent to Multi-Paxos but designed for clarity. It separates concerns into leader election, log replication, and safety. A Raft cluster has exactly one leader at a time (in a given "term"). The leader receives all client requests, appends them to its log, and replicates to followers. When a majority acknowledges, the entry is committed.

Both Paxos and Raft require a majority of nodes (more than half) to be available for progress. With 5 nodes, you can tolerate 2 failures. With 3 nodes, you can tolerate 1. This is expressed as: to tolerate f failures, you need 2f+1 nodes.

---

## 🔍 Detailed Explanation

### The FLP Impossibility Result

Before understanding the solutions, we need to understand the impossibility. Fischer, Lynch, and Paterson proved in 1985 that:

> In an asynchronous system where messages can be delayed arbitrarily and at least one node can crash, no deterministic consensus algorithm can guarantee termination.

"Asynchronous" means there's no bound on message delay or processing time. This matches the real internet—messages can be delayed seconds, minutes, or dropped entirely. You can't distinguish "message is slow" from "recipient crashed."

The proof works by showing that from any non-decided state, there's always a schedule of message deliveries that leads to another non-decided state. You can always delay the critical message that would tip the decision, maintaining uncertainty forever.

**What FLP doesn't say**:
- It doesn't say consensus is impossible—just that termination can't be guaranteed
- It doesn't apply to synchronous systems (bounded delays)
- It doesn't prevent probabilistic termination

**How real systems work anyway**:
1. **Timeouts**: Assume a node is dead after no response for X milliseconds. May be wrong, but allows progress.
2. **Randomization**: Randomized backoff after conflicts makes repeated non-termination exponentially unlikely.
3. **Partial synchrony**: Assume the system is eventually synchronous—after some unknown point (GST, Global Stabilization Time), message delays are bounded.

Paxos and Raft guarantee safety (never disagree) absolutely. They guarantee liveness (eventually decide) with high probability, assuming partial synchrony or randomized timeouts.

### Paxos: The Foundation

Paxos has three roles:
- **Proposer**: Proposes values, drives the protocol
- **Acceptor**: Votes on proposals, stores accepted values
- **Learner**: Learns the chosen value (often the same process as the proposer)

In practice, every node usually plays all three roles.

**Phase 1: Prepare (Get Permission)**

A proposer wants to propose a value. First, it must get permission:

1. Proposer chooses a proposal number n (higher than any it's used before)
2. Proposer sends `Prepare(n)` to all acceptors
3. Acceptors respond with `Promise(n, accepted_value?)`:
   - "I promise not to accept any proposal with number < n"
   - "Here's the highest-numbered proposal I've already accepted (if any)"

The proposer needs promises from a majority of acceptors to proceed.

```
Proposer                  Acceptors A1, A2, A3
   │                            │     │     │
   │── Prepare(n=5) ───────────►│     │     │
   │── Prepare(n=5) ──────────────────►│     │
   │── Prepare(n=5) ────────────────────────►│
   │                            │     │     │
   │◄── Promise(5, none) ───────│     │     │
   │◄── Promise(5, (3,"X")) ──────────│     │ ← A2 already accepted "X" in round 3
   │◄── Promise(5, none) ──────────────────│
   │                            │     │     │
   │ Got majority promises! Highest accepted: "X" (from round 3)
```

**Phase 2: Accept (Propose the Value)**

The proposer now proposes a value. Critically: if any acceptor reported an already-accepted value, the proposer must use that value. This is how Paxos ensures safety.

1. Proposer sends `Accept(n, v)` to all acceptors
   - v is the highest-numbered already-accepted value, or the proposer's own value if none was reported
2. Acceptors receive `Accept(n, v)`:
   - If they haven't promised to a higher number, they accept and store (n, v)
   - They respond `Accepted(n)` (or reject if they promised higher)
3. When the proposer receives `Accepted` from a majority, the value is chosen

```
Proposer                  Acceptors A1, A2, A3
   │                            │     │     │
   │── Accept(5, "X") ─────────►│     │     │  ← Must use "X" (was accepted in round 3)
   │── Accept(5, "X") ────────────────►│     │
   │── Accept(5, "X") ──────────────────────►│
   │                            │     │     │
   │◄── Accepted(5) ────────────│     │     │
   │◄── Accepted(5) ──────────────────│     │
   │◄── Accepted(5) ────────────────────────│
   │                            │     │     │
   │ Majority accepted! Value "X" is chosen.
```

**Why Paxos is Safe**

The key insight: once a value is chosen (accepted by a majority), any future proposal will learn about it and propose the same value.

Suppose value "X" is chosen in round 5 by majority {A1, A2}:

```
Round 5: "X" chosen
  A1: accepted (5, "X")
  A2: accepted (5, "X")
  A3: nothing

New proposer tries round 6:
  Sends Prepare(6) to all

  A1 responds: Promise(6), already accepted (5, "X")
  A2 responds: Promise(6), already accepted (5, "X")
  A3 responds: Promise(6), nothing accepted

  Proposer sees highest accepted is (5, "X")
  MUST propose "X" in round 6

  Sends Accept(6, "X") → value is still "X"!
```

Any majority overlaps with any other majority (since each is more than half). So a new proposer's Phase 1 majority will include at least one acceptor who accepted the chosen value. The proposer learns about it and must use it.

**What About Conflicting Proposers?**

If two proposers run concurrently:

```
Proposer P1: Prepare(5) → promises from A1, A2
Proposer P2: Prepare(6) → promises from A2, A3

A2 promised to both! But it promised to P2 (higher number) after P1.

P1: Accept(5, "X") to A1, A2
  A1: accepts (5, "X")
  A2: rejects! Already promised to 6.

P1 didn't get majority. P1's round failed.

P2: Accept(6, ?) → P2 saw no accepted values, proposes own value "Y"
  A2: accepts (6, "Y")
  A3: accepts (6, "Y")

Value "Y" is chosen.
```

If P2's Prepare had reached A1 (who accepted P1's value), P2 would have had to use "X". The ordering of messages determines the outcome, but safety is always maintained—there's never disagreement about the chosen value.

### Multi-Paxos

Basic Paxos decides a single value. Practical systems need to decide a sequence of values (a log of commands). Running separate Paxos instances for each log entry is expensive: each entry requires two round-trips.

Multi-Paxos optimizes by electing a stable leader. The leader runs Phase 1 once, getting permission for all future proposals. Subsequent entries only need Phase 2.

```
Without leader (Basic Paxos for each entry):
  Entry 1: Phase 1 + Phase 2 (4 messages)
  Entry 2: Phase 1 + Phase 2 (4 messages)
  Entry 3: Phase 1 + Phase 2 (4 messages)

With stable leader (Multi-Paxos):
  Initial: Phase 1 for all entries (2 messages)
  Entry 1: Phase 2 only (2 messages)
  Entry 2: Phase 2 only (2 messages)
  Entry 3: Phase 2 only (2 messages)

Amortized: 2 messages per entry instead of 4
```

The leader assigns slot numbers (positions in the log) and proposes values for each slot. Followers replicate the log. If the leader fails, a new leader runs Phase 1 to discover any in-progress slots, then continues.

### Raft: Consensus Made Understandable

Raft achieves the same goals as Multi-Paxos but with a clearer structure. It decomposes consensus into:

1. **Leader election**: Choose exactly one leader per term
2. **Log replication**: Leader replicates entries to followers
3. **Safety**: Ensure logs are consistent and committed entries are never lost

**Terms and States**

Time in Raft is divided into terms, numbered sequentially. Each term has at most one leader. Terms act as a logical clock—a node with a lower term defers to a node with a higher term.

Nodes are in one of three states:
- **Follower**: Passive; responds to requests from leader and candidates
- **Candidate**: Trying to become leader
- **Leader**: Handles all client requests, replicates log

```
Start: All nodes are followers

         Election timeout
Follower ─────────────────────► Candidate
    ▲                               │
    │                               │ Wins election
    │  Discovers current leader     │ (majority votes)
    │                               ▼
    └────────────────────────── Leader
```

**Leader Election**

When a follower receives no heartbeat from the leader for a randomized timeout (e.g., 150-300ms), it becomes a candidate:

1. Increment current term
2. Vote for self
3. Send `RequestVote` to all other nodes
4. Wait for votes

```
Node A (Candidate, term 4)    Node B (Follower, term 3)    Node C (Follower, term 3)
         │                              │                           │
         │── RequestVote(term=4) ──────►│                           │
         │── RequestVote(term=4) ─────────────────────────────────►│
         │                              │                           │
         │◄── VoteGranted(term=4) ──────│                           │
         │◄── VoteGranted(term=4) ──────────────────────────────────│
         │                              │                           │
         │  Got majority! I'm leader for term 4.
         │  Start sending heartbeats (empty AppendEntries).
```

Voting rules:
- Each node votes for at most one candidate per term
- Vote only if candidate's log is at least as up-to-date as yours
- First-come-first-served within a term

The randomized election timeout prevents split votes: nodes time out at different times, so typically one candidate starts before others and wins their votes.

If two candidates split the vote (neither gets majority), both timeout and try again with new terms. The randomization makes repeated splits exponentially unlikely.

**Log Replication**

The leader receives client requests, appends them to its log, and replicates to followers:

```
Leader                     Followers
  │                        F1    F2
  │                         │     │
  │ Client: "set x=5"       │     │
  │ Append to log: [term=4, index=7, cmd="set x=5"]
  │                         │     │
  │── AppendEntries ───────►│     │
  │   prevLogIndex=6        │     │
  │   prevLogTerm=4         │     │
  │   entries=[{term=4,cmd="set x=5"}]
  │   leaderCommit=6        │     │
  │                         │     │
  │── AppendEntries ─────────────►│
  │                         │     │
  │◄── Success ─────────────│     │
  │◄── Success ─────────────────│
  │                         │     │
  │ Majority acknowledged (self + F1 + F2 = 3/3)
  │ Commit index 7
  │ Apply "set x=5" to state machine
  │ Respond to client: success
```

The `AppendEntries` RPC includes:
- `prevLogIndex`, `prevLogTerm`: Must match the follower's log (consistency check)
- `entries`: New entries to append
- `leaderCommit`: Leader's commit index (follower can commit up to this)

If a follower's log doesn't match at `prevLogIndex`, it rejects. The leader decrements `prevLogIndex` and retries until it finds a matching point, then sends all entries from there.

**Safety: The Election Restriction**

Raft ensures that once an entry is committed, it appears in all future leaders' logs. The mechanism is the election restriction:

A candidate's log must be "at least as up-to-date" as any other log in the majority that voted for it. Comparison:
1. Higher last log term wins
2. Same term: longer log wins

```
Candidate A: log ends at (term=5, index=10)
Follower B:  log ends at (term=5, index=8)
Follower C:  log ends at (term=4, index=12)

A is more up-to-date than B (same term, longer)
A is more up-to-date than C (higher term)

A can get votes from B and C.
If C became a candidate, A and B would not vote for it (lower term).
```

Since a committed entry is on a majority of nodes, and a leader needs votes from a majority, the leader must have the committed entry (or a voter with the committed entry wouldn't vote for someone without it).

**Committing Entries**

An entry is committed when:
1. The leader has replicated it to a majority
2. The entry is from the current term (safety requirement)

Entries from previous terms are committed indirectly: once an entry from the current term is committed, all prior entries are also committed (the Log Matching Property guarantees log consistency).

### Comparison: Paxos vs. Raft

| Aspect | Paxos | Raft |
|--------|-------|------|
| **Understandability** | Notoriously difficult | Designed for clarity |
| **Leader** | Optimization (Multi-Paxos) | Required |
| **Log structure** | Out-of-order commits possible | Strictly ordered |
| **Membership change** | Complex (requires separate protocol) | Built-in joint consensus |
| **Implementations** | Many incompatible variants | Standardized |
| **Performance** | Roughly equivalent | Roughly equivalent |
| **Safety** | Same guarantees | Same guarantees |

**Use Paxos when**:
- Working with existing Paxos-based systems (Chubby, Spanner)
- You need out-of-order commits (some optimizations)
- Your team deeply understands Paxos variants

**Use Raft when**:
- Building a new system
- Team needs to understand and debug the algorithm
- You want clear membership change protocol
- You want well-documented reference implementations

---

## 🏗️ Architecture

Here's how consensus fits into a typical distributed system:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    CONSENSUS-BASED ARCHITECTURE                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         CLIENT LAYER                                  │  │
│  │                                                                       │  │
│  │    ┌──────────────────────────────────────────────────────────┐     │  │
│  │    │ Clients send requests to leader (or any node for reads)  │     │  │
│  │    │                                                          │     │  │
│  │    │ Discovery: DNS, service discovery, or redirect           │     │  │
│  │    │ Failover: Retry on new leader after election            │     │  │
│  │    └──────────────────────────────────────────────────────────┘     │  │
│  │                                                                       │  │
│  └────────────────────────────────┬─────────────────────────────────────┘  │
│                                   │                                         │
│                                   ▼                                         │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    RAFT CONSENSUS LAYER                               │  │
│  │                                                                       │  │
│  │     Node 1 (LEADER)        Node 2 (FOLLOWER)    Node 3 (FOLLOWER)    │  │
│  │    ┌───────────────┐      ┌───────────────┐    ┌───────────────┐     │  │
│  │    │ State: LEADER │      │State: FOLLOWER│    │State: FOLLOWER│     │  │
│  │    │ Term: 7       │      │ Term: 7       │    │ Term: 7       │     │  │
│  │    │               │      │               │    │               │     │  │
│  │    │ Log:          │      │ Log:          │    │ Log:          │     │  │
│  │    │ [1:set x=5]   │─────►│ [1:set x=5]   │    │ [1:set x=5]   │     │  │
│  │    │ [2:set y=3]   │      │ [2:set y=3]   │◄───│ [2:set y=3]   │     │  │
│  │    │ [3:del z]     │      │ [3:del z]     │    │ [3:del z]     │     │  │
│  │    │               │      │               │    │               │     │  │
│  │    │ commitIndex: 3│      │ commitIndex: 3│    │ commitIndex: 3│     │  │
│  │    │               │      │               │    │               │     │  │
│  │    └───────┬───────┘      └───────────────┘    └───────────────┘     │  │
│  │            │                                                          │  │
│  │            │ Heartbeats (AppendEntries) every 100ms                  │  │
│  │            │ Replication of new log entries                          │  │
│  │            │ Commit notification (leaderCommit)                      │  │
│  │            │                                                          │  │
│  │            │                                                          │  │
│  │            │  LEADER ELECTION (when leader fails):                   │  │
│  │            │  ┌──────────────────────────────────────────────────┐   │  │
│  │            │  │ 1. Followers timeout (150-300ms random)          │   │  │
│  │            │  │ 2. One becomes candidate, increments term        │   │  │
│  │            │  │ 3. Requests votes from others                    │   │  │
│  │            │  │ 4. Majority votes → new leader                   │   │  │
│  │            │  │ 5. Losers become followers of new leader         │   │  │
│  │            │  └──────────────────────────────────────────────────┘   │  │
│  │            │                                                          │  │
│  └────────────┼──────────────────────────────────────────────────────────┘  │
│               │                                                             │
│               ▼                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    STATE MACHINE LAYER                                │  │
│  │                                                                       │  │
│  │    Committed log entries are applied to the state machine:           │  │
│  │                                                                       │  │
│  │    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐            │  │
│  │    │    Log      │    │   Apply     │    │   State     │            │  │
│  │    │  [1:x=5]    │───►│  in order   │───►│  Machine    │            │  │
│  │    │  [2:y=3]    │    │             │    │  x=5, y=3   │            │  │
│  │    │  [3:del z]  │    │             │    │  (z deleted)│            │  │
│  │    └─────────────┘    └─────────────┘    └─────────────┘            │  │
│  │                                                                       │  │
│  │    State machine: key-value store, database, lock service, etc.      │  │
│  │    Same log → same state (deterministic)                             │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    OPTIMIZATIONS                                      │  │
│  │                                                                       │  │
│  │    BATCHING:                                                         │  │
│  │    ┌────────────────────────────────────────────────────────────┐   │  │
│  │    │ Combine multiple client requests into one log entry        │   │  │
│  │    │ Amortize consensus overhead across many operations         │   │  │
│  │    │ Trade-off: latency (wait for batch) vs. throughput        │   │  │
│  │    └────────────────────────────────────────────────────────────┘   │  │
│  │                                                                       │  │
│  │    PIPELINING:                                                       │  │
│  │    ┌────────────────────────────────────────────────────────────┐   │  │
│  │    │ Send entries 5, 6, 7 without waiting for 5 to commit       │   │  │
│  │    │ Improves throughput when RTT is significant                │   │  │
│  │    └────────────────────────────────────────────────────────────┘   │  │
│  │                                                                       │  │
│  │    READ OPTIMIZATION:                                                │  │
│  │    ┌────────────────────────────────────────────────────────────┐   │  │
│  │    │ Option 1: All reads through leader (consistent, slow)      │   │  │
│  │    │ Option 2: Lease-based reads (leader holds read lease)      │   │  │
│  │    │ Option 3: Follower reads with readIndex check             │   │  │
│  │    │ Option 4: Stale reads (accept inconsistency for speed)     │   │  │
│  │    └────────────────────────────────────────────────────────────┘   │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Aspect | Tradeoff |
|--------|----------|
| **Cluster size** | More nodes = more fault tolerance, but slower consensus (more nodes to contact) |
| **Election timeout** | Shorter = faster failover, but more spurious elections; Longer = stable, but slow failover |
| **Batching** | More batching = higher throughput, but higher latency |
| **Read consistency** | Reads through leader = consistent but slow; Follower reads = fast but potentially stale |
| **Geographic distribution** | Multi-region = higher availability, but cross-region latency kills performance |

**Cluster Sizing**:
- 3 nodes: Tolerates 1 failure. Minimum for fault tolerance.
- 5 nodes: Tolerates 2 failures. Standard for production.
- 7 nodes: Tolerates 3 failures. Rarely needed (diminishing returns).

**Cross-Region Consensus**:

```
Single-region cluster (all nodes in us-east):
  Consensus latency: ~2ms (network RTT within datacenter)

Multi-region cluster (us-east, eu-west, ap-tokyo):
  Consensus latency: ~150ms (cross-atlantic RTT)

  Every write takes 150ms minimum!
```

For low-latency writes, keep consensus within a region. For disaster recovery, replicate asynchronously to other regions (accepting potential data loss on region failure).

---

## 📝 Summary

The consensus problem is how distributed nodes agree on a value despite failures. It's foundational for leader election, distributed locks, and replicated state machines.

The FLP impossibility result proves that no deterministic algorithm can guarantee consensus in an asynchronous system with failures. Real systems use timeouts and randomization to achieve termination with high probability while guaranteeing safety absolutely.

**Paxos** is the foundational algorithm. In Phase 1 (Prepare), a proposer gets permission from a majority. In Phase 2 (Accept), it proposes a value—if any acceptor already accepted a value, the proposer must use that value. Quorum intersection ensures safety: any two majorities overlap, so new proposals learn about already-chosen values.

**Multi-Paxos** optimizes for sequences of values by having a stable leader skip Phase 1, reducing message complexity from 4 to 2 per decision.

**Raft** achieves the same guarantees as Multi-Paxos but with clearer structure. It separates leader election (randomized timeouts, majority votes) from log replication (leader appends, replicates, commits on majority acknowledgment). The election restriction ensures leaders have all committed entries.

Both algorithms require 2f+1 nodes to tolerate f failures. A majority is always needed for progress. During a partition, only the majority side can make progress; the minority side is unavailable for writes.

Practical systems optimize with batching (amortize consensus overhead), pipelining (send entries without waiting for commits), and read optimizations (leases, follower reads). Geographic distribution is challenging due to cross-region latency.

---

## ❓ Questions to Think About

1. **Why do consensus algorithms need a majority (more than half) rather than any fixed number?**

   This explores the fundamental principle. Any two majorities must overlap—if you need 3 of 5 nodes to commit, any two such sets share at least one node. This one node carries information from one decision to the next, ensuring safety. If you only needed 2 of 5, sets {A,B} and {C,D} could make independent decisions with no overlap, leading to disagreement. The majority requirement is the minimum needed for quorum intersection.

2. **A 5-node Raft cluster has nodes A, B, C, D, E. The network partitions: {A, B} can't reach {C, D, E}. A was the leader. What happens?**

   This tests partition handling. {A, B} has 2 nodes—not a majority. A can't commit new entries (can't get 3 acks). A continues sending heartbeats to B, but writes fail. {C, D, E} has 3 nodes—a majority. Eventually, election timeout triggers. Say C becomes candidate, gets votes from D and E, becomes leader for a higher term. When the partition heals, A discovers the higher term from C's heartbeats and steps down. A and B's uncommitted entries are overwritten by C's log. This is correct—uncommitted entries can be lost.

3. **In Paxos, what happens if a proposer crashes after Phase 1 but before completing Phase 2?**

   This probes understanding of Paxos recovery. The acceptors promised not to accept lower-numbered proposals, but no value was chosen. A new proposer can run Phase 1 with a higher number. Acceptors respond with their promises and any accepted values (from older rounds). The new proposer learns about the in-progress round but sees no value was committed—it can propose its own value. The system recovers; the crash delayed but didn't break consensus.

4. **Raft requires that a candidate's log be "at least as up-to-date" to get a vote. Why isn't "has all committed entries" sufficient?**

   This is subtle. The election restriction is conservative—it requires the candidate's log to be at least as up-to-date as the voter's, not just have all committed entries. Why? Because we can't always tell which entries are committed during an election. An entry on a majority might be committed, but individual nodes don't know if it's on a majority. The up-to-date requirement ensures the leader has everything any voter has, which includes all committed entries (since committed = on majority, and leader got votes from majority).

5. **Your Raft cluster is deployed across 3 availability zones, one node per zone. Zone A has the leader. Zone A goes down. What happens to in-progress writes?**

   This tests understanding of commit requirements and availability. If a write was replicated to zones B and C before A failed, it's committed (3 of 3 = majority of 3, though technically 2 of 3 remaining). If a write was only on A, it's lost. After A fails, B and C can elect a new leader (2 of 3 is a majority). The system continues with reduced redundancy. When A recovers, it catches up from the new leader. Lesson: commits require majority acknowledgment; leader failure before majority ack means data loss.

6. **You're designing a distributed lock service. A client acquires a lock, does some work, and the leader fails before the client releases. What happens to the lock?**

   This explores the interaction between consensus and application semantics. The lock acquisition is committed (replicated to majority). After leader failover, the new leader has the log entry showing the lock is held. The lock remains held! The client must implement lease-based locking: locks expire after a timeout unless renewed. If the leader fails, the client can't renew, and the lock eventually expires. Without expiration, a crashed client would hold the lock forever (deadlock).

7. **Paxos allows out-of-order commits (slot 7 can commit before slot 5). Raft doesn't. What's the practical implication?**

   In Multi-Paxos, different slots are independent Paxos instances. If slot 5's proposer is slow and slot 7's is fast, slot 7 commits first. This can improve throughput (fast operations aren't blocked by slow ones). But applying to the state machine must still be in order, so you buffer committed entries and apply when the gap fills. Raft's strict ordering simplifies: once entry 7 is committed, entries 1-6 are definitely committed. Simpler to implement, but operations can't "skip ahead."

8. **Why does Raft use randomized election timeouts? What would happen with fixed timeouts?**

   With fixed timeouts, all followers timeout simultaneously, all become candidates, all request votes, and votes split evenly (nobody gets majority). Repeat forever (or until luck). Randomized timeouts mean one node (the one with the shortest timeout) becomes candidate first and usually wins before others timeout. The randomness bounds the expected number of rounds to elect a leader. This is how Raft sidesteps FLP: not deterministic termination, but probabilistic termination with high probability.

9. **A Raft cluster has 5 nodes. You want to add a 6th. What's the danger, and how does Raft handle it?**

   The danger is during the transition: with 5 nodes, majority is 3. With 6 nodes, majority is 4. If some nodes think there are 5 and others think 6, you could have two separate majorities (3 of 5 and 4 of 6 might not overlap!). Raft uses joint consensus: the cluster temporarily requires a majority of both the old configuration AND the new configuration. Only after the joint configuration is committed does the cluster switch to the new configuration. This ensures safety during transition.

10. **You're building a strongly consistent key-value store using Raft. How do you handle read requests?**

    Naive answer: all reads go through leader. But this adds latency and load to the leader. Optimizations: (1) Lease-based reads: leader holds a "read lease" for a period; during the lease, it's guaranteed to be leader, so it can serve reads locally. (2) ReadIndex: for each read, leader confirms it's still leader by exchanging heartbeats with majority, then serves the read. (3) Follower reads: follower asks leader for the current commit index, waits until it's applied locally, then serves. Each has different latency/consistency/load tradeoffs. The "right" answer depends on workload.

---

**Next Module**: Distributed Transactions—how to achieve ACID guarantees across multiple nodes using two-phase commit (2PC), three-phase commit (3PC), and modern approaches like Saga patterns.
