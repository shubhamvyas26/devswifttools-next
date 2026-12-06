---
title: "Gossip Protocols: Epidemic Communication in Distributed Systems"
description: "How large clusters share membership and state without a central server: random peer-to-peer gossip, how fast it spreads, SWIM failure detection with indirect probes and suspicion, anti-entropy, and where gossip is used and where it isn't enough."
topic: "distributed-systems"
category: "system-design"
difficulty: "expert"
tags: ["gossip-protocol", "membership", "scalability", "distributed-algorithms", "swim"]
date: "2024-03-07"
author: "DevSwiftTools"
readtime: "15 min"
---

# Gossip Protocols: Epidemic Communication in Distributed Systems

## Who is in the cluster?

A cluster of 1,000 nodes needs every node to know which others exist and which are alive. The obvious designs strain at that size:

- **Everyone pings everyone**: about a million heartbeats per interval, growing with the square of the cluster size.
- **A central membership server**: simple, but a bottleneck and a single point of failure for the whole cluster.

**Gossip** spreads information the way rumours and infections spread. Every second or so, each node picks a few random peers and exchanges what it knows. Each node does a small, constant amount of work, and information still reaches everyone quickly, with no coordinator to fail.

The idea comes from Demers and colleagues at Xerox PARC in 1987, who used "epidemic algorithms" to keep replicated databases in sync. Today gossip runs membership and failure detection in Cassandra, ScyllaDB, Consul and Serf (through HashiCorp's memberlist library), and Redis Cluster's cluster bus.

## How fast it spreads

If each informed node tells a few random peers per round, the number of informed nodes multiplies every round:

![Flowchart: with each node telling three random peers per round, one informed node becomes about 4, then 16, then 64, and all 1,000 nodes know within about seven rounds](/diagrams/gossip/spread.svg)

Spreading takes a number of rounds proportional to the logarithm of the cluster size. A 1,000-node cluster converges in a handful of rounds, and 10,000 nodes need only a few more. The last few nodes take longest, because random picks increasingly hit peers that already know, so implementations add a few extra rounds and periodic full syncs to catch stragglers.

Three styles of exchange:

- **Push**: tell peers what you know. Fast early, slow at the tail.
- **Pull**: ask peers what they know. Slow early, fast at the tail.
- **Push-pull**: both in one exchange. This converges fastest and is what most systems use.

## Failure detection with SWIM

Heartbeat gossip ("I'm alive, counter 812") works, but every node's heartbeats must reach everyone, and a slow node or lossy link causes false alarms. **SWIM** (Das, Gupta and Motivala, 2002) separates detecting failures from spreading the news, and keeps per-node load constant regardless of cluster size.

![Sequence diagram: node A pings B and gets no ack within 200 ms, so it asks C and D to ping B on its behalf; when those indirect probes also fail, A marks B as suspect and gossips that; B can refute by gossiping that it's alive with a higher incarnation number, and if the suspicion times out B is declared dead](/diagrams/gossip/swim.svg)

1. **Probe.** Each interval, a node pings one random member.
2. **Indirect probe.** With no ack, it asks *k* other members to ping the target. This distinguishes "the target is down" from "the path between me and the target is bad".
3. **Suspect.** Still nothing, so the target is marked suspect, not dead, and that's gossiped.
4. **Refute.** A live node that hears it's suspected gossips "alive" with a higher **incarnation number**, which overrides the suspicion everywhere.
5. **Declare dead** only after the suspicion timeout passes without a refutation.

Membership changes (joined, suspect, alive, dead) **piggyback** on the ping and ack messages already being sent, so spreading them costs almost nothing extra.

Production refinements, such as those in HashiCorp's Lifeguard extensions, make the timeouts adapt to a node's own health: a node that's slow itself (CPU-starved, paused) waits longer before accusing others, which cuts false positives sharply. See [failure detection](/blogs/distributed-systems/resilience/22-failure-detection) for the broader picture.

## Anti-entropy

Gossiping updates can miss some nodes: messages are lost, nodes restart, partitions heal. **Anti-entropy** periodically compares full state between pairs of nodes and repairs the differences.

Comparing everything would be expensive, so nodes compare **Merkle trees**: hashes of ranges of data, arranged in a tree. If the root hashes match, the replicas are identical. If not, descend only into the subtrees that differ. Cassandra's repair and Amazon's Dynamo use this to find and fix inconsistent replicas while transferring only what's different.

## Where gossip is used

| System | Gossip carries |
|---|---|
| Cassandra, ScyllaDB | Membership, node state, token ownership, schema versions |
| Consul, Serf, Nomad (memberlist) | Membership and failure detection, with a LAN pool and a WAN pool |
| Redis Cluster | Node health and slot configuration over the cluster bus |
| Amazon Dynamo (paper) | Membership and partition ownership |
| Bitcoin, Ethereum | Transactions and blocks between peers |

A typical split: gossip for membership and health, where eventual agreement is fine, and consensus (Raft, Paxos) for decisions that must be agreed exactly, such as who's the leader or the committed configuration. Consul runs both: gossip among all agents, and Raft among a few servers.

## Tuning and trade-offs

| Setting | Higher | Lower |
|---|---|---|
| Gossip interval | Less traffic, slower spread | Faster spread, more traffic |
| Fanout (peers per round) | Faster, more redundant, more traffic | Cheaper, slower |
| Indirect probe count *k* | Fewer false positives | Less traffic |
| Suspicion timeout | Fewer false "dead" declarations, slower detection | Faster detection, more flapping |

Things to plan for:

- **Eventual, not immediate.** Different nodes briefly see different memberships. Anything that needs an exact answer, such as which node owns a key right now, must tolerate this or use consensus.
- **Message size.** Per-message state must stay bounded. Large data should be synced by anti-entropy or pulled on demand, not stuffed into gossip.
- **Across data centres.** Gossip over slow, expensive WAN links with longer timeouts and a separate pool, as Consul does with its WAN gossip between servers only.
- **Security.** Unauthenticated gossip lets anyone join or spread false state. Encrypt and authenticate it (memberlist and Cassandra support this).
- **Partitions.** Each side of a network split will eventually declare the other side dead. Decide what happens to their data and work when it heals.

## Key takeaways

- Gossip spreads information by random peer exchanges with constant work per node, reaching everyone in rounds proportional to the log of the cluster size.
- Push-pull exchanges converge fastest.
- SWIM detects failures with direct and indirect probes, a suspect state, and incarnation numbers for refutation, piggybacking updates on probes.
- Anti-entropy with Merkle trees repairs anything gossip missed.
- Use gossip for membership and health. Use consensus for decisions that need exact agreement.

## Questions to think about

1. **Why does SWIM use indirect probes?** To tell a dead node apart from a bad network path between two specific nodes.
2. **What does the incarnation number prevent?** Old "suspect" or "dead" rumours overriding a node's own newer statement that it's alive.
3. **Two nodes briefly disagree about who owns a key. Is that a bug?** Not in gossip itself. Design the data path to tolerate it, or use consensus for ownership.
4. **A garbage-collection pause makes a healthy node accuse others of being dead. How do you reduce that?** Local health awareness: a node that knows it's slow extends its own timeouts, as Lifeguard does.
5. **How would you run gossip across three data centres?** A LAN pool per data centre plus a separate WAN pool with longer timeouts, carrying only what other data centres need.
