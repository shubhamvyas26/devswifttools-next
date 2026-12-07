---
title: Clustering
summary: >-
  What a cluster is and how it differs from servers behind a load
  balancer: active-active and active-passive setups, leaders and
  membership, quorum and split brain, and the clustered systems you'll
  meet, from databases to Kubernetes.
status: published
updated: '2026-12-07'
level: intermediate
---
## Two primaries

A team ran a database as an active-passive pair. A network switch between the two machines failed. The standby stopped hearing heartbeats, decided the primary was dead, and promoted itself. The primary was perfectly alive and still taking writes from half the app servers. For twenty minutes the company had two primaries accepting different writes. Reconciling the orders took a week.

This is **split brain**, and avoiding it is most of what makes clustering hard.

## Clusters versus a load-balanced pool

Servers behind a load balancer don't know about each other. Each handles its own requests. A **cluster** is a group of machines that do know about each other and cooperate as one system: they share or replicate data, agree on who does what, and take over each other's work when one fails.

| | Load-balanced pool | Cluster |
|---|---|---|
| Nodes aware of each other | No | Yes, via membership and heartbeats |
| Shared state | None, or an outside store | Replicated or partitioned between nodes |
| Typical members | Stateless web servers | Databases, caches, brokers, schedulers |
| Hard part | Health checks | Agreement, failover, split brain |

The two often appear together: a load balancer in front, a cluster behind it.

## Active-active and active-passive

![Two configurations side by side: in active-active, a load balancer sends traffic to node A and node B, which both serve and replicate to each other; in active-passive, all traffic goes to the active node, which replicates to a standby that only takes over when heartbeats stop](/diagrams/system-design/cluster-modes.svg)

- **Active-active:** every node serves traffic. You get the capacity of all nodes, and losing one only removes its share. The catch is that if nodes accept writes to the same data, they can conflict.
- **Active-passive:** one node serves and the standby waits, replicating. Simpler, no write conflicts, but you pay for a machine that does nothing most of the time, and failover takes seconds to minutes.

## Leaders, membership and quorum

Most clusters elect a **leader** that coordinates writes or assigns work. Nodes exchange **heartbeats**; if the leader goes quiet, the rest elect a new one.

The danger is a node that's merely unreachable, not dead. To stop both sides of a network split from carrying on, clusters require a **quorum**: a majority of nodes must agree before a leader can act. With 3 nodes, a majority is 2; with 5, it's 3. The side of a split that holds the majority keeps working; the minority side stops. That's why clusters use odd numbers: 4 nodes tolerate only one failure, the same as 3.

| Nodes | Majority | Failures tolerated |
|---|---|---|
| 1 | 1 | 0 |
| 3 | 2 | 1 |
| 5 | 3 | 2 |
| 7 | 4 | 3 |

Systems like etcd, ZooKeeper and Consul use consensus protocols (Raft, ZAB) to do this safely. In the story above, a third witness node would have stopped the standby from promoting itself, because it couldn't reach a majority. Old leaders that don't know they've been replaced are stopped with **fencing tokens**; see [distributed locks](/learn/distributed-systems/distributed-locks).

## Clusters you'll meet

- **Databases:** PostgreSQL with Patroni, MySQL Group Replication, Cassandra, MongoDB replica sets, CockroachDB.
- **Caches and brokers:** Redis Cluster, Kafka, RabbitMQ.
- **Schedulers:** Kubernetes runs your containers across a cluster of machines and restarts them elsewhere when a machine dies; its own state lives in an etcd cluster.

## Costs

- Every node runs the same software and configuration, so upgrades are rolling and slow.
- Cross-node communication adds latency, especially for writes that need a majority.
- Failure handling is the hardest code in the system. Use a proven cluster manager rather than writing heartbeat-and-promote logic yourself.

## Questions interviewers ask

1. **What's the difference between clustering and load balancing?** Load-balanced servers are independent; clustered nodes know about each other and coordinate shared state and failover.
2. **What is split brain and how do you prevent it?** Two nodes both acting as leader after a network split; prevent it with majority quorum and fencing.
3. **Why do clusters have an odd number of nodes?** A majority of 2n+1 nodes tolerates n failures; adding one more node to make it even tolerates no more failures.
4. **Active-active or active-passive for a database?** Active-passive (single leader) is simpler and avoids write conflicts; active-active needs conflict handling or partitioned ownership.
5. **What happens to a 5-node cluster split 3 and 2?** The 3-node side has a majority and keeps working; the 2-node side stops accepting writes.
