---
title: Clustering
summary: >-
  What a cluster is and how it differs from servers behind a load
  balancer: cluster types, active-active and active-passive setups with
  a measured failover, leaders, quorum and network splits, the costs of
  running one, and the clustered systems you'll meet.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: intermediate
---
## Both data centres had writes the other didn't

On 21 October 2018, maintenance work to replace failing network equipment cut GitHub's main US East Coast data centre off from its East Coast network hub. Connectivity came back in 43 seconds. In those 43 seconds, the system that manages GitHub's MySQL clusters did what it was built to do: the nodes it could still reach agreed among themselves and moved the primary databases to the West Coast. But the East Coast databases had taken "a brief period of writes that had not been replicated" to the West, so once the network was back, "the database clusters in both data centers now contained writes that were not present in the other data center". GitHub couldn't safely move back, and the incident ran to 24 hours and 11 minutes of degraded service ([GitHub's analysis](https://github.blog/news-insights/company-news/oct21-post-incident-analysis/)).

The failover worked, and that still wasn't enough. Agreeing on who's in charge and making sure every write has been copied are two separate problems, and a cluster has to solve both.

## What a cluster is

A computer cluster is a group of two or more computers, called nodes, that work together towards a common goal. Work that splits into many independent pieces can be spread across the nodes, so the cluster can use all their memory and processing power together.

To build one, you connect the nodes over a network so they can talk to each other, and run software that joins them into a cluster. Each node may have its own local storage, and there may be shared storage too.

Usually one node is the **leader**: the entry point, which hands work out to the other nodes and, where needed, collects their results and returns the answer.

![Flowchart: clients connect to a leader node that is the entry point, hands out work and gathers results; it sends work to nodes 1, 2 and 3, each with compute and local storage, and the nodes can optionally use shared storage](/diagrams/prep/clustering/components.svg)

Ideally, a cluster looks like one machine from outside: a user shouldn't need to know whether they're talking to a cluster or a single server. The Linux Virtual Server project describes its clusters this way: "the users interact as if it were a single high-performance virtual server" ([LVS](http://www.linuxvirtualserver.org/)). That also means traffic between nodes has to be fast and must not become the bottleneck.

## Types

Clusters are usually grouped by what they're for:

- **High-availability (failover) clusters** keep a service running when a machine fails, by starting or moving it elsewhere. Pacemaker, for example, "coordinates the start-up, monitoring, and recovery of services across a set of host machines" ([ClusterLabs](https://clusterlabs.org/)).
- **Load-balancing clusters** spread requests across many servers that look like one. LVS is "a highly scalable and highly available server built on a cluster of real servers, with the load balancer running on the Linux operating system" ([LVS](http://www.linuxvirtualserver.org/)).
- **High-performance computing clusters** split one big computation across many machines. Slurm, used to run them, is a "cluster management and job scheduling system for large and small Linux clusters" ([Slurm](https://slurm.schedmd.com/overview.html)).

## Configurations

High-availability clusters usually come in one of two shapes.

![Two configurations side by side: in active-active, a load balancer sends traffic to node A and node B, which both serve and replicate to each other; in active-passive, the load balancer sends traffic to the active node, which replicates to a standby that takes over when heartbeats stop](/diagrams/prep/clustering/modes.svg)

### Active-active

In an active-active cluster, at least two nodes run the same service at the same time, with a [load balancer](/learn/system-design/load-balancers) spreading work across them. Every node adds capacity, so throughput goes up and response times go down, and losing one node only loses its share. The catch comes with writes: if two nodes can both change the same data, their changes can conflict.

### Active-passive

An active-passive cluster also has at least two nodes, but not all of them serve. With two nodes, one is active and the other is passive, on standby: it keeps a copy of the data and takes over when the active node fails. There are no write conflicts, but you pay for a machine that mostly waits, and the switch isn't instant.

How long does the switch take? This script times one with Redis and Redis Sentinel, a tool that watches Redis servers and promotes a replica when the master fails. It starts one master, one replica and three Sentinels, kills the master, and times how long until the Sentinels name the replica as the new master. `down-after-milliseconds` is how long a server must be unreachable before a Sentinel starts to think it's down ([Redis docs](https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/)):

```bash
#!/usr/bin/env bash
# Times a Redis Sentinel failover: 1 master, 1 replica, 3 sentinels, quorum 2.
# Usage: failover.sh <down-after-milliseconds> <runs>
set -u
DOWN=${1:-1000}; RUNS=${2:-5}
DIR=$(mktemp -d); trap 'pkill -f "redis-server.*:2649[0-9]|redis-server.*:649[0-9]" ; rm -rf "$DIR"' EXIT
ms() { python3 -c 'import time; print(int(time.time()*1000))'; }
for run in $(seq 1 "$RUNS"); do
  redis-server --port 6491 --save "" --daemonize yes --dir "$DIR" --logfile "$DIR/m.log" >/dev/null
  redis-server --port 6492 --save "" --daemonize yes --dir "$DIR" --logfile "$DIR/r.log" --replicaof 127.0.0.1 6491 >/dev/null
  for p in 26491 26492 26493; do
    printf "port $p\nsentinel monitor m 127.0.0.1 6491 2\nsentinel down-after-milliseconds m $DOWN\nsentinel failover-timeout m 10000\n" > "$DIR/s$p.conf"
    redis-server "$DIR/s$p.conf" --sentinel --daemonize yes --logfile "$DIR/s$p.log" >/dev/null
  done
  # wait until every sentinel knows the replica and the other two sentinels
  until [ "$(redis-cli -p 26491 sentinel master m | awk 'p{print;exit} /num-other-sentinels/{p=1}')" = 2 ] && \
        [ "$(redis-cli -p 26491 sentinel master m | awk 'p{print;exit} /num-slaves/{p=1}')" = 1 ]; do sleep 0.2; done
  sleep 2
  t0=$(ms); redis-cli -p 6491 shutdown nosave >/dev/null 2>&1
  until [ "$(redis-cli -p 26491 sentinel get-master-addr-by-name m | tail -1)" = 6492 ]; do
    [ $(( $(ms) - t0 )) -gt 60000 ] && { echo "run $run: no failover within 60 s"; exit 1; }
    sleep 0.01
  done
  t1=$(ms); echo "run $run: new master after $((t1 - t0)) ms"
  pkill -f "redis-server.*:2649[0-9]"; redis-cli -p 6492 shutdown nosave >/dev/null 2>&1; sleep 1; rm -f "$DIR"/*.conf
done
```

Run as `bash failover.sh 1000 5` and `bash failover.sh 5000 5` on a MacBook (Apple M3, 8 GB, macOS 26.5.2, Redis 8.6.1), 7 December 2026, five runs each, everything on one machine:

| Detection timeout (`down-after-milliseconds`) | Time to a new master, median of 5 | Range |
|---|---|---|
| 1 second | 3.12 s | 3.08 to 3.22 s |
| 5 seconds | 7.01 s | 6.93 to 7.16 s |

The detection timeout is the part you choose, and it grows to dominate: about 5 of the 7 seconds at the 5-second setting. The rest stayed at roughly two seconds in both settings. I didn't time its parts separately, but it covers the steps Sentinel's documentation describes after detection: enough Sentinels agreeing the master is unreachable, one of them being "elected leader for the failover" by a majority of Sentinels, and the replica being promoted ([Redis docs](https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/)). Set the timeout lower and you fail over faster, but you also fail over on a short network blip, which is how the GitHub incident started.

There's a second cost the timing doesn't show. Redis replicates asynchronously, so, in its own documentation's words, Sentinel "does not guarantee that acknowledged writes are retained during failures" ([Redis docs](https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/)). Writes the old master accepted but hadn't yet sent to the replica are gone, the same problem GitHub hit.

## Leaders, membership and quorum

Once nodes share state, they have to agree on who does what. That's harder than it sounds, because a node can't tell the difference between another node that has died and one it simply can't reach. If the standby promotes itself whenever it stops hearing from the leader, a broken network link gives you two leaders, each accepting writes the other doesn't know about. This is called **split brain**.

The way out is to make any decision need a majority, a **quorum**. Two separate halves of a split can't both have a majority, so at most one side carries on. In the words of the Raft consensus algorithm's site, "Typical consensus algorithms make progress when any majority of their servers is available; for example, a cluster of 5 servers can continue to operate even if 2 servers fail" ([Raft](https://raft.github.io/)).

![Flowchart: a five-node cluster split by the network into a majority side of three nodes and a minority side of two; node A on the majority side is elected leader and accepts writes, while node D, the old leader on the minority side, can't commit writes because it has no majority](/diagrams/prep/clustering/partition.svg)

For a cluster of n members, the quorum is (n/2)+1, using whole-number division ([etcd FAQ](https://etcd.io/docs/v3.5/faq/)):

| Nodes | Majority | Failures tolerated |
|---|---|---|
| 1 | 1 | 0 |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |
| 7 | 4 | 3 |

That's why clusters come in odd sizes. Going from 3 nodes to 4 raises the majority to 3 without tolerating any more failures; etcd's documentation points out that the even-sized cluster then has the same tolerance but "more nodes that can fail" ([etcd FAQ](https://etcd.io/docs/v3.5/faq/)).

etcd, ZooKeeper and Consul all work this way. ZooKeeper stays available "as long as a majority of the servers are available" ([ZooKeeper](https://zookeeper.apache.org/doc/r3.9.3/zookeeperOver.html)), and Consul's documentation is blunt about the other side: "If a quorum of nodes is unavailable, the Consul cluster becomes unavailable because no new logs can be committed" ([Consul](https://developer.hashicorp.com/consul/docs/concept/consensus)).

A majority decides who's leader. It doesn't decide what data the new leader has. GitHub's failover tool was "built on top of Raft for consensus" ([GitHub](https://github.blog/news-insights/company-news/oct21-post-incident-analysis/)) and did exactly what Raft promises, but the databases underneath replicated asynchronously. Consensus made sure only one side took charge; it couldn't put back writes that had never left the old one. And a cut-off leader that doesn't yet know it's been replaced can still try to act. Systems stop it with **fencing**: a fencing token is "a number that increases" every time a new holder takes over, and storage rejects anything carrying an older one ([Kleppmann](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html); [distributed locks](/learn/distributed-systems/distributed-locks) shows the code).

## Advantages

- **High availability:** a failed node's work moves to the others.
- **Scalability:** add nodes to add capacity.
- **Performance:** spread work that splits into pieces across many processors at once.
- **Cost:** many ordinary machines can stand in for one very large one, and you can grow a few machines at a time.

## Load balancing vs clustering

The two overlap, but they aren't the same thing. Servers behind a load balancer don't know about each other; each one handles the requests it's given. The nodes of a cluster do know about each other and work together: they share or replicate data, agree on who does what, and take over each other's work.

| | Servers behind a load balancer | Cluster |
|---|---|---|
| Nodes know about each other | No | Yes |
| Shared state | None, or kept in an outside store | Replicated or split between nodes |
| Typical members | Stateless web servers | Databases, caches, message brokers, schedulers |
| Hard part | Spotting dead servers | Agreement, failover and split brain |

They often appear together: a load balancer in front of stateless servers, which talk to a clustered database behind them. And a load balancer works just as well for independent servers that happen to serve the same website.

## Challenges

- **More to install and keep updated.** The operating system, the application and its dependencies have to be installed and patched on every node, and upgrades usually roll through one node at a time.
- **Nodes that differ** make it worse: different hardware or versions behave differently under the same load.
- **More to watch.** Each node's resource use needs monitoring, and logs need collecting in one place to see what the cluster as a whole is doing.
- **Storage gets harder.** Shared storage must stop two nodes overwriting each other, which is what fencing is for, and distributed data stores must be kept in sync, which is where the replication and quorum questions above come from.
- **Failover logic is the riskiest code in the system.** In my opinion, use a proven cluster manager rather than writing your own heartbeat-and-promote logic.

## Examples

Many systems have a clustering mode built in:

- **Containers:** [Kubernetes](https://kubernetes.io/), which keeps its own cluster state in etcd, a "Consistent and highly-available key value store", in its own words ([Kubernetes docs](https://kubernetes.io/docs/concepts/overview/components/)), and [Amazon ECS](https://aws.amazon.com/ecs/).
- **Databases:** [Cassandra](https://cassandra.apache.org/_/index.html), [MongoDB](https://www.mongodb.com/), and PostgreSQL with [Patroni](https://patroni.readthedocs.io/en/latest/), which uses ZooKeeper, etcd or Consul to decide which server is primary.
- **Caches:** [Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/), which splits keys across nodes in 16,384 hash slots.

## Questions interviewers ask

1. **What's the difference between clustering and load balancing?** Load-balanced servers are independent; clustered nodes know about each other and coordinate shared state and failover.
2. **What is split brain, and how do you prevent it?** Two nodes both acting as leader after a network split; prevent it by requiring a majority to act, and fence old leaders out.
3. **Why do clusters have an odd number of nodes?** A majority of 2n+1 nodes tolerates n failures; adding one more node to make it even tolerates no more.
4. **What happens to a 5-node cluster split 3 and 2?** The 3-node side has a majority and keeps working; the 2-node side can't commit writes.
5. **Your failover takes 30 seconds. How do you make it faster, and what does that cost?** Lower the detection timeout; the cost is failing over on short network blips, and with asynchronous replication every failover risks losing the writes that hadn't been copied yet.

## Sources

- GitHub, [October 21 post-incident analysis](https://github.blog/news-insights/company-news/oct21-post-incident-analysis/)
- Redis, [High availability with Redis Sentinel](https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/) and [Scale with Redis Cluster](https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/)
- [The Raft consensus algorithm](https://raft.github.io/)
- Martin Kleppmann, [How to do distributed locking](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html), fencing tokens
- [etcd FAQ](https://etcd.io/docs/v3.5/faq/), quorum and cluster size
- [ZooKeeper overview](https://zookeeper.apache.org/doc/r3.9.3/zookeeperOver.html) and [Consul consensus](https://developer.hashicorp.com/consul/docs/concept/consensus)
- [The Linux Virtual Server project](http://www.linuxvirtualserver.org/), [ClusterLabs](https://clusterlabs.org/) and [Slurm overview](https://slurm.schedmd.com/overview.html)
- Kubernetes, [cluster components](https://kubernetes.io/docs/concepts/overview/components/); [Patroni](https://patroni.readthedocs.io/en/latest/)
- Measurement: the script above, Apple M3, 8 GB, macOS 26.5.2, Redis 8.6.1, 7 December 2026, five runs per setting
