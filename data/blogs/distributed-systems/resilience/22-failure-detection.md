---
title: "Failure Detection in Distributed Systems"
description: "Deciding that something has failed when you can't tell slow from dead: heartbeats and timeouts, phi accrual detectors, gossip-based detection, health checks that don't cause outages, gray failures, and acting safely on a suspicion."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["failure-detection", "fault-tolerance", "gossip-protocol", "availability"]
date: "2024-02-22"
author: "DevSwiftTools"
readtime: "15 min"
---

# Failure Detection in Distributed Systems

## Slow or dead?

A node stops answering. Maybe it crashed. Maybe it's in a long garbage-collection pause, or its network link is dropping packets, or it's alive and well but your path to it is broken. From the outside these look identical: you sent something and nothing came back.

In an asynchronous network, no detector can tell a crashed node from a very slow one for certain. Every failure detector is therefore a guess, and the design question is which mistakes you'd rather make:

- **Declare too fast**, and healthy nodes get evicted during a GC pause or a network blip. Failovers and data rebalancing then cause more load than the original problem.
- **Declare too slowly**, and requests keep going to a dead node, and users wait.

![Sequence diagram: node B sends heartbeats at 0 and 1 seconds, then pauses for 6 seconds in garbage collection; after 5 seconds without a heartbeat the monitor declares B dead and moves its work to C; B resumes and carries on, so B and C both do the same work unless B's actions are fenced](/diagrams/failure-detection/false-positive.svg)

## Heartbeats and timeouts

The basic detector: each node sends a heartbeat every interval, and a monitor declares it failed after missing heartbeats for a timeout.

- Set the timeout from **measured** behaviour, above the worst normal pauses and network delays, not from a guess. A 5-second timeout with 10-second GC pauses produces regular false evictions.
- Require **several missed heartbeats**, not one.
- Separate the heartbeat path from the busy data path where possible, so a slow request queue doesn't delay heartbeats. Be aware, though, that this can make an overloaded node look healthy (see gray failures, below).

## Phi accrual detectors

A fixed timeout ignores the fact that some links are just noisier than others. A **phi accrual detector** (Hayashibara et al., 2004) learns each node's normal heartbeat timing and outputs a suspicion level instead of yes or no:

φ = −log₁₀(probability that a heartbeat would arrive this late if the node were healthy)

φ = 1 means about a 10% chance the node is actually fine. φ = 3 means 0.1%, and φ = 8 means one in a hundred million. Applications choose their threshold: Cassandra's default `phi_convict_threshold` is 8, and Akka's cluster uses 8 too. Because the detector tracks the observed mean and variance, it adapts automatically to a jittery cross-region link without making a quiet local one slow to detect.

A φ that sits at an elevated level for a long time is itself a signal: the node is alive but degraded. Alert on it rather than evicting.

## Detection at scale: gossip

In a large cluster, every node monitoring every other is too much traffic, and one monitor's broken network shouldn't evict a healthy node. **SWIM** probes one random member per interval, asks a few others to probe indirectly before suspecting, gives the suspect a chance to refute, and spreads verdicts by gossip. See [gossip protocols](/blogs/distributed-systems/data/35-gossip-protocols) for the full mechanism. Consul, Serf and Nomad detect failures this way. Cassandra combines gossip with phi accrual.

## Health checks that don't cause outages

Load balancers and orchestrators use health checks to decide where traffic goes. Getting them wrong turns a small problem into a large one.

![Flowchart: if the process is stuck and only a restart helps, use a liveness check that restarts it and checks only the process itself; if it should just stop getting traffic for a while, because it's warming up, overloaded or a dependency is down, use readiness to take it out of the load balancer while it keeps running; otherwise only report it in metrics; a liveness check that pings the database restarts every instance whenever the database blips](/diagrams/failure-detection/probes.svg)

In Kubernetes terms:

```yaml
livenessProbe:            # restart only if the process itself is wedged
  httpGet: { path: /livez, port: 8080 }
  periodSeconds: 10
  failureThreshold: 3
readinessProbe:           # stop sending traffic, but keep the pod running
  httpGet: { path: /readyz, port: 8080 }
  periodSeconds: 5
  failureThreshold: 2
startupProbe:             # give slow starters time before liveness applies
  httpGet: { path: /livez, port: 8080 }
  failureThreshold: 30
  periodSeconds: 5
```

Rules that prevent outages:

- **Liveness never checks dependencies.** If the database is down, restarting every app instance only adds a thundering herd of reconnects.
- **Readiness can check critical dependencies,** but if *every* instance becomes unready at once, the load balancer has nowhere to send traffic. Many load balancers "fail open" when all targets are unhealthy, for exactly this reason.
- **Health endpoints must be cheap** and must not depend on the request path that's overloaded.

## Gray failures

The hardest failures aren't crashes. A node with a failing disk still answers heartbeats while every real request times out. A node can reach the monitor but not its peers. A service can return `200 OK` with empty results.

Heartbeats measure "the process can send a packet", not "the service works". Catch gray failures with:

- **Signals from real traffic**: error rates and latency per instance, as seen by its callers. Outlier detection in Envoy and service meshes ejects instances whose error rate stands out from their peers.
- **Synthetic checks** that run a real operation end to end.
- **Several observers.** If one client sees errors and others don't, the problem may be the client's path, not the server.

## Acting on a suspicion

Because detection can be wrong, the action taken must be safe when it is:

- **Fence** a node declared dead before giving its work to someone else, using leases, fencing tokens or revoked credentials. See [distributed locks](/blogs/distributed-systems/data/33-distributed-locks).
- **Use a majority** for decisions like electing a new leader, so a minority that's cut off can't act on its own view. See [consensus](/blogs/distributed-systems/data/09-consensus-algorithms).
- **Rate-limit evictions.** If a third of the cluster suddenly looks dead, the more likely explanation is a network or monitoring problem. Stop evicting and alert.
- **Let nodes rejoin cleanly**, with incarnation numbers or new identities so stale verdicts don't stick.

## Key takeaways

- You can't distinguish slow from dead with certainty. Choose which mistake to make, and make the action after detection safe.
- Set timeouts from measured pauses and delays, and require several misses.
- Phi accrual adapts to each link and gives a suspicion level, not a yes or no.
- SWIM-style gossip scales detection to large clusters and avoids single-observer mistakes.
- Liveness checks the process only. Readiness controls traffic. Neither should take down the fleet when a dependency blips.
- Catch gray failures with real-traffic signals and outlier detection.
- Fence before failing over, use majorities for decisions, and stop evicting when too much looks dead at once.

## Questions to think about

1. **The heartbeat timeout is 5 seconds and JVM GC pauses reach 10. What happens, and how do you fix it?** Healthy nodes get evicted during pauses. Reduce the pauses (collector tuning, smaller heaps) and raise the timeout above them, or use phi accrual.
2. **Node A says B is dead and C says B is alive. Who's right?** Possibly both. A's path to B may be broken. Use indirect probes and require agreement, through a majority or gossip, before acting.
3. **A node's disk is full. It still sends heartbeats but every write fails. How do you detect it?** Per-instance error rates seen by callers, a readiness check that tries a small write, or outlier ejection.
4. **Every pod restarted when the database had a 30-second blip. Why?** The liveness probe checked the database. Move that check to readiness, or remove it.
5. **Two nodes both act as leader after a detection mistake. How do you prevent damage?** Fencing tokens checked by the storage, and leader election by majority.
