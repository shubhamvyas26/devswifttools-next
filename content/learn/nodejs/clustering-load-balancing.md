---
title: Clustering and scaling out
summary: >-
  Using every core and every machine: the cluster module and how it
  shares a port, why per-process memory (rate limits, sessions, caches)
  breaks when you scale, stateless services, load balancers and health
  checks, PM2, containers as the unit of scale, and zero-downtime
  restarts.
status: published
updated: '2026-12-06'
level: intermediate
---

# Clustering and scaling out

An API rate-limits each client to 100 requests per minute, counting in a `Map` in memory. To use all four cores, the team starts it with the `cluster` module. Afterwards, clients can make 400 requests a minute.

Each worker is a separate process with its own memory and its own `Map`. The primary hands connections out **round-robin**: in a test with four workers, 400 requests landed exactly 100, 100, 100, 100. Each worker saw 100 requests from the client and allowed them all.

The same thing happens to in-memory sessions (users logged out at random, depending on which worker they reach), in-process caches (four copies, four times the misses), and WebSocket broadcasts. The fix is the same for all of them: **shared state goes in a shared store**, usually Redis or the database ([Redis](/learn/nodejs/redis-caching)). A service that keeps nothing important in process memory can run as one process or a hundred.

## The cluster module

![Diagram: the primary process forks one worker per CPU core; incoming connections on port 3000 are handed out across the workers, and the primary forks a replacement when a worker dies](/diagrams/nodejs/clustering-load-balancing.svg)

```js
import cluster from "node:cluster";
import { availableParallelism } from "node:os";

if (cluster.isPrimary) {
  for (let i = 0; i < availableParallelism(); i++) cluster.fork();
  cluster.on("exit", (worker, code) => {
    console.error(`worker ${worker.process.pid} exited (${code}); starting another`);
    cluster.fork();
  });
} else {
  startServer(); // every worker listens on the same port
}
```

The primary process accepts connections and distributes them to workers (round-robin by default everywhere except Windows). Workers are full Node processes: each has its own event loop, heap and memory cost.

## Do you need cluster?

| Running on | Use |
|---|---|
| A single VM or bare server | `cluster`, or PM2's cluster mode, to use every core |
| Kubernetes, ECS, Cloud Run, other orchestrators | **One Node process per container**, and scale containers. The orchestrator restarts, balances and places them. |
| Serverless functions | Neither; the platform runs instances for you |

With containers, give each one a CPU limit around one core and run several replicas. Running cluster inside containers works but duplicates what the orchestrator does, and makes memory limits and restarts harder to reason about.

## Stateless services

To scale horizontally, any instance must be able to handle any request:

- Sessions in Redis or the database, or signed cookies ([sessions](/learn/nodejs/session-security)).
- Rate limits and locks in Redis.
- Uploaded files in object storage (S3), not the local disk.
- Scheduled jobs run by one instance (a leader, a lock, or a separate worker service), not by every replica at once.
- WebSocket broadcasts through pub/sub ([WebSockets](/learn/nodejs/websockets-realtime)).

## Load balancers

A load balancer (nginx, HAProxy, a cloud load balancer, a Kubernetes Service and Ingress) spreads requests across instances.

- **Algorithms**: round-robin, least connections (better for uneven request costs), consistent hashing (when the same key should reach the same instance, such as for caches).
- **Health checks**: a **liveness** endpoint (the process works) and a **readiness** endpoint (it can serve now: connected to the database, warmed up). Take instances out of rotation when readiness fails.
- **Timeouts**: set Node's `keepAliveTimeout` above the balancer's idle timeout, or clients see sporadic 502s ([HTTP](/learn/nodejs/http-https-fundamentals)).
- **Sticky sessions** pin a client to an instance. They're a workaround for state that should be shared; avoid them unless a protocol needs them.

## Zero-downtime deploys

Replace instances gradually (a rolling deploy):

1. Start new instances; wait until they're ready.
2. Mark old instances not-ready so the balancer stops sending them traffic.
3. On `SIGTERM`, old instances stop accepting connections, finish in-flight requests, close pools, and exit ([errors](/learn/nodejs/error-handling-debugging)).

PM2 does a version of this with `pm2 reload`; orchestrators do it with rolling updates.

## Questions interviewers ask

- **How does the cluster module share one port?** The primary accepts connections and distributes them to workers, round-robin by default.
- **Why does an in-memory rate limiter break with cluster?** Each worker has its own memory, so each enforces the limit separately.
- **What makes a service horizontally scalable?** No important state in process memory; shared state in shared stores.
- **Cluster or containers?** On orchestrators, one process per container and scale replicas; cluster for single machines.
- **Liveness versus readiness checks?** Liveness: the process is alive. Readiness: it can serve traffic right now.
- **Why avoid sticky sessions?** They hide shared-state problems and spread load unevenly.
- **How do you deploy without downtime?** Rolling replacement with readiness checks and graceful shutdown on SIGTERM.
