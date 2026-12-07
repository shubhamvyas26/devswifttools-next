---
title: Distributed systems
summary: >-
  What changes when a program spans machines: CAP and PACELC, consistency
  models, consensus and leader election, locks with fencing tokens, 2PC
  versus sagas, retries with backoff and jitter, circuit breakers,
  replication, sharding and availability targets.
status: published
updated: '2026-12-06'
level: advanced
---

# Distributed systems

A payment provider has a 30-second outage. Five hundred client services are calling it, and each retries a failed call after exactly one second, then two, then four. When the provider comes back, it's hit by every client's retry in the same millisecond, falls over again, and the cycle repeats. The outage lasts forty minutes instead of thirty seconds.

Each client's retry logic was reasonable on its own. Together, they synchronised into waves. The fix is one line: **jitter**, a random wait instead of a fixed one, so retries spread out. Distributed systems are full of failures like this, which exist only in the interaction between machines. This lesson covers the ideas you need to reason about them.

## The basic problem

A distributed system is several computers cooperating over a network that can delay, drop, duplicate or reorder messages. Machines fail independently, and their clocks disagree. The central difficulty: **when a call times out, you can't know whether it happened.** The request may have been lost, or processed with the reply lost. Everything below is a way of living with that.

## CAP and PACELC

During a network **partition**, a system must choose between staying **consistent** (refusing some requests) and staying **available** (answering, possibly with stale data). Partitions will happen, so the real choice is CP or AP while partitioned.

**PACELC** adds the everyday case: if Partitioned, choose Availability or Consistency; **E**lse, choose **L**atency or **C**onsistency. Even without failures, stronger consistency costs latency, because more replicas must agree before answering.

## Consistency models

| Model | Guarantee |
|---|---|
| **Linearizable** | Every operation appears to happen instantly at one point between its start and end, in real-time order. Behaves like a single copy. |
| **Strong** (informally) | After a write completes, every read sees it. |
| **Read-your-writes** | You always see your own writes; others may not yet. |
| **Monotonic reads** | You never see data go backwards in time. |
| **Eventual** | If writes stop, replicas converge. Reads may be stale meanwhile. |

Pick per use case: an account balance needs strong consistency; a like counter is fine eventually.

## Consensus and leader election

**Consensus** gets a group of nodes to agree on a value or an order of operations despite failures. Raft and Paxos do it with a majority quorum: three nodes tolerate one failure, five tolerate two. etcd, Consul, Kafka (KRaft) and CockroachDB use it internally. Use those systems rather than writing your own; `hashicorp/raft` and `etcd-io/raft` exist if you truly must embed one.

**Leader election** picks one node to coordinate, built on consensus or on a lease in a consistent store such as an etcd key or a Kubernetes `Lease`. Always assume two nodes might briefly both believe they lead.

## Distributed locks need fencing

A lock held across processes is a lease in etcd, ZooKeeper, Redis or a database row. The danger: the holder pauses (a long GC, a network stall) past its lease, another process takes the lock, and the first one wakes up and writes anyway, believing it still holds it.

The fix is a **fencing token**: every time the lock is granted, it comes with a number that only increases. The protected resource remembers the highest token it has seen and rejects writes carrying a lower one. Without fencing, a distributed lock is a performance hint, not a safety guarantee.

![Sequence diagram: client 1 gets the lock with fencing token 33, then pauses for a long GC and its lease expires; client 2 gets the lock with token 34 and writes with it; client 1 wakes and writes with token 33, and storage rejects it because it has already seen 34](/diagrams/go/distributed-systems.svg)

## Transactions across services

| Approach | How | Trade-off |
|---|---|---|
| **Two-phase commit** | A coordinator asks every participant to prepare; if all vote yes, it tells them to commit. | Atomic, but participants hold locks while waiting and are stuck if the coordinator dies. Rare between microservices. |
| **Saga, orchestrated** | A central orchestrator drives each step and triggers compensations on failure. | Explicit, observable flow. Workflow engines such as Temporal help. |
| **Saga, choreographed** | Each service reacts to the previous service's event. | Loosely coupled, but the overall flow is implicit and hard to follow as it grows. |

Sagas trade atomicity for availability: intermediate states are visible, and failures are undone by explicit compensating actions. See [messaging](/learn/go/messaging) for the outbox that makes each step reliable.

## Retrying safely

Retries are how distributed systems survive transient failures, and also how they turn small outages into big ones. The rules:

- Retry only **transient** errors: timeouts, `503`, connection resets.
- Retry only **idempotent** operations, or make them idempotent with an **idempotency key** stored under a unique constraint.
- Use **exponential backoff** with a cap, and **jitter**.
- Stop at a deadline, and keep a **retry budget** (say, retries at most 10% of requests) so retries can't multiply load during an outage.

```go
func retry(ctx context.Context, attempts int, fn func(context.Context) error) error {
	const base, maxDelay = 100 * time.Millisecond, 5 * time.Second
	var err error
	for i := range attempts {
		if err = fn(ctx); err == nil || !isTransient(err) {
			return err
		}
		if i == attempts-1 {
			break
		}
		delay := min(base<<i, maxDelay)
		select {
		case <-time.After(rand.N(delay + 1)): // full jitter: uniform in [0, delay]
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	return fmt.Errorf("after %d attempts: %w", attempts, err)
}
```

`rand.N` from `math/rand/v2` works directly on `time.Duration`. Jitter isn't a secret; it just doesn't need to be cryptographically random.

## Protecting yourself from dependencies

| Technique | What it does |
|---|---|
| **Timeouts** | Every network call has a deadline. The most important item on this list. |
| **Circuit breaker** | After repeated failures, stop calling the dependency for a while and fail fast; probe occasionally to see if it's back. |
| **Bulkhead** | Separate pools or concurrency limits per dependency, so one slow dependency can't use up every goroutine and connection. |
| **Rate limiting** | Cap request rates per client or globally. Distributed limiters keep their counters in Redis. |
| **Graceful degradation** | Serve a reduced response (no recommendations, cached prices) instead of an error. |

## Load balancing

Round robin, least connections, **power of two choices** (pick two instances at random and use the less loaded one, which is simple and very effective), and consistent hashing when requests for the same key should hit the same instance. L4 balancers spread *connections*; L7 balancers spread *requests*, which matters for HTTP/2 and gRPC, where one long-lived connection carries many requests and would otherwise pin a client to one server.

## Replication and sharding

**Replication** keeps copies on several nodes for availability and read scaling:

| Style | Notes |
|---|---|
| Single leader | Simple; followers lag behind |
| Multi-leader | Writes in several places; conflicts must be resolved |
| Leaderless | Quorum reads and writes (Cassandra, DynamoDB style) |

Synchronous replication is safer and slower; asynchronous is faster and can lose the last writes on failover.

**Sharding** splits data so each node holds a subset, to scale writes and size. By key range, scans are efficient but hot ranges appear. By hash, load spreads evenly but range scans are gone. **Consistent hashing** limits how much data moves when nodes join or leave. The hard parts are cross-shard queries, rebalancing, and hot keys.

## Availability and recovery

Availability is measured in nines:

| Target | Downtime a year |
|---|---|
| 99.9% | about 8.8 hours |
| 99.99% | about 53 minutes |
| 99.999% | about 5 minutes |

You get there by removing single points of failure across zones, health checks and automatic failover. A service can't be more available than the dependencies it needs on every request, multiplied together.

**Disaster recovery** covers losing a whole region or data store, defined by **RPO** (how much data you can afford to lose) and **RTO** (how long recovery may take). Backups only count once you've actually restored from them.

## Questions interviewers ask

- **What does the CAP theorem say?** During a partition, a system must choose between consistency and availability.
- **What does PACELC add?** Even without partitions, there's a trade-off between latency and consistency.
- **Why add jitter to retries?** Without it, clients retry in synchronised waves and knock a recovering service down again.
- **What is a fencing token?** A monotonically increasing number issued with a lock, which the resource uses to reject writes from stale lock holders.
- **2PC or sagas between microservices?** Usually sagas: 2PC blocks on coordinator failure and holds locks.
- **How many nodes does Raft need to tolerate two failures?** Five: a majority must survive.
- **What's a circuit breaker for?** Failing fast when a dependency is down instead of piling up waiting calls.
- **Why do gRPC services need L7 load balancing?** Requests are multiplexed on long-lived connections, so connection-level balancing pins clients to one server.
- **What are RPO and RTO?** How much data you may lose, and how long recovery may take.
