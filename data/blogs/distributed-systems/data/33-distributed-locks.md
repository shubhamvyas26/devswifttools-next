---
title: "Distributed Locks: Coordination Across Machines"
description: "When several processes on different machines must not do the same thing at once: leases, why a lock alone isn't safe, fencing tokens, Redis versus etcd and ZooKeeper, the Redlock debate, and alternatives that avoid locks."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["distributed-locks", "coordination", "redis", "consensus", "zookeeper", "etcd"]
date: "2024-03-05"
author: "DevSwiftTools"
readtime: "15 min"
---

# Distributed Locks: Coordination Across Machines

## Five instances, five batches

A payment service ran five instances. Someone added an hourly job: collect pending transfers and send them to the bank as one batch. It was scheduled on every instance. At 2 a.m., all five woke up together and sent the same batch five times.

On one machine, a mutex would fix it. Across machines there's no shared memory and no shared operating system to arbitrate. You need a **distributed lock**: a way for processes on different machines to agree that only one of them may do something right now.

Every distributed lock has to survive the same problems:

- the holder crashes and never releases it;
- the holder pauses (GC, a VM migration, a slow disk) and doesn't notice that time has passed;
- the network separates the holder from the lock service;
- clocks disagree about when a lock expires.

## Leases: locks that expire

A lock that lives until it's released is lost forever when its holder crashes. Distributed locks are therefore **leases**: granted for a limited time, renewed while the holder is alive, and released automatically when that time runs out.

That fixes crashes, and creates a new problem. The holder can't always know that its lease has expired.

## Why a lock alone isn't safe

Worker A acquires a 10-second lease and then stalls for 15 seconds in a garbage-collection pause. The lease expires and worker B acquires the lock. A wakes up, still believing it holds the lock, and writes. Both workers have now acted "under the lock".

No amount of care inside A fixes this, because the pause can happen between checking the lease and doing the write. The fix has to happen at the resource being protected: **fencing tokens**.

![Sequence diagram: worker A gets the lock with token 33 and then pauses for 15 seconds; its lease expires and worker B gets token 34 and writes successfully; A wakes, still thinks it holds the lock, and tries to write with token 33, which storage rejects because it has already seen 34](/diagrams/distributed-locks/fencing.svg)

Each time the lock is granted, the lock service hands out a number that only goes up. Every write to the protected resource includes it, and the resource rejects any token lower than the highest it has seen. For a database, that's a conditional update:

```sql
UPDATE batches
SET    status = 'sent', fence = 34
WHERE  id = 'batch-2024-06-01T02' AND fence < 34;
-- 0 rows updated means a newer lock holder got here first: stop
```

etcd gives you a natural token (the key's revision), as does ZooKeeper (the znode's sequence number or zxid). A plain Redis `SET` doesn't, unless you add an `INCR` counter yourself.

## Choosing a lock service

| | Redis (single instance or primary/replica) | etcd or ZooKeeper | Database row lock or advisory lock |
|---|---|---|---|
| How | `SET key value NX PX 10000`; release with a check-and-delete script | Leases on a Raft or ZAB replicated store; ordered waiters | `SELECT … FOR UPDATE`, or `pg_advisory_lock` |
| Survives a failover | No: a lock not yet replicated can be lost and granted again | Yes: majority-replicated | Yes, as long as the database does |
| Fencing tokens | Add your own counter | Built in (revision, sequence) | The transaction itself; or a version column |
| Speed | Fastest | Milliseconds; fine for coordination | Ties up a connection while held |
| Good for | Efficiency locks, where a rare double run is merely wasteful | Correctness locks: leader election, exclusive jobs | Work that already lives in that database |

The key question is what a double execution costs:

- **Efficiency lock**: two workers occasionally both regenerate a cache or send a duplicate report. That's annoying but harmless, so Redis is fine.
- **Correctness lock**: double-paying, double-shipping, corrupting data. Use etcd or ZooKeeper **and** fencing tokens, or design the work to be idempotent so the lock is an optimisation, not the safety net.

### A Redis lock done properly

Acquire with a random value and an expiry. Release only if the value is still yours, atomically, so you never delete a lock someone else now holds:

```go
token := uuid.NewString()
ok, err := rdb.SetNX(ctx, "lock:daily-batch", token, 30*time.Second).Result()
if err != nil || !ok {
    return // someone else has it
}
defer rdb.Eval(ctx, `if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1]) else return 0 end`,
    []string{"lock:daily-batch"}, token)
runBatch(ctx)
```

```java
String token = UUID.randomUUID().toString();
String ok = jedis.set("lock:daily-batch", token, SetParams.setParams().nx().px(30_000));
if (!"OK".equals(ok)) return; // someone else has it
try {
    runBatch();
} finally {
    jedis.eval("if redis.call('get', KEYS[1]) == ARGV[1] then " +
               "return redis.call('del', KEYS[1]) else return 0 end",
               List.of("lock:daily-batch"), List.of(token));
}
```

```python
token = str(uuid.uuid4())
if not r.set("lock:daily-batch", token, nx=True, px=30_000):
    return  # someone else has it
try:
    run_batch()
finally:
    r.eval("""if redis.call('get', KEYS[1]) == ARGV[1] then
              return redis.call('del', KEYS[1]) else return 0 end""",
           1, "lock:daily-batch", token)
```

```javascript
const token = crypto.randomUUID();
const ok = await redis.set("lock:daily-batch", token, "NX", "PX", 30000);
if (ok !== "OK") return; // someone else has it
try {
  await runBatch();
} finally {
  await redis.eval(
    `if redis.call('get', KEYS[1]) == ARGV[1] then
       return redis.call('del', KEYS[1]) else return 0 end`,
    1, "lock:daily-batch", token);
}
```

If the work can run longer than the expiry, renew the lease in the background, and stop the work if renewal fails.

### etcd and ZooKeeper

Both offer leases tied to a client session: if the client stops heartbeating, the lease expires and its lock key disappears. Waiters queue in order (each watches the key just ahead of it), which avoids every waiter rushing at once when the lock frees up. Client libraries wrap this: `concurrency.NewMutex` in etcd's Go client, Apache Curator's `InterProcessMutex` for ZooKeeper.

## The Redlock debate

Redlock, proposed by Redis's creator, acquires the same lock on a majority of five independent Redis nodes to survive a node failure. In 2016 Martin Kleppmann argued that it's unsafe for correctness: it depends on bounded clock drift and pauses, and it provides no fencing tokens, so a paused client still causes double writes. Salvatore Sanfilippo replied that the timing assumptions are reasonable in practice.

The practical conclusion most teams draw: Redlock adds operational cost without making Redis suitable for correctness locks. For efficiency, one Redis is enough. For correctness, use a consensus store with fencing.

## Often you don't need a lock

- **Idempotency.** If running the batch twice produces the same result (a unique constraint on `batch_id`, or idempotency keys sent to the bank), a duplicate run does nothing harmful.
- **One owner by design.** Partition work so each item has exactly one consumer: Kafka partitions, or a queue with competing consumers.
- **Conditional writes.** `UPDATE … WHERE version = 17`, or compare-and-set in etcd or DynamoDB, protects a single record without any lock.
- **A scheduler that runs a job once.** Kubernetes CronJobs with `concurrencyPolicy: Forbid`, or a workflow engine.
- **Leader election** if one instance should do a whole category of work continuously. It's a lock held for a long time, and libraries for it exist on etcd, ZooKeeper and Kubernetes leases.

## Key takeaways

- Distributed locks are leases: they expire, and the holder may not notice.
- A paused holder can act after its lease is gone. Only fencing tokens checked by the resource prevent the double write.
- Use Redis for efficiency locks. Use etcd or ZooKeeper plus fencing for correctness.
- Release Redis locks only if the value is still yours, atomically.
- Prefer idempotency, single ownership or conditional writes, which don't need a lock at all.

## Questions to think about

1. **A worker's lease expired during a long GC pause and it still wrote. How do you stop that?** Have the storage check a fencing token and reject old ones.
2. **Your Redis primary fails over and two workers both hold the same lock. Why?** Replication is asynchronous, so the lock wasn't on the new primary yet. Use a consensus store for correctness.
3. **Why must the release be a script instead of `GET` then `DEL`?** Between the two calls the lock can expire and be taken by someone else, and you would delete their lock.
4. **How long should the lease be?** Longer than the work usually takes, with renewal for long jobs, and short enough that a crash doesn't block others for long.
5. **How could the nightly batch be made safe without any lock?** A unique batch ID enforced in the database, and idempotency keys sent to the bank.
