---
title: Production operations
summary: >-
  Running Go services day to day: debugging from evidence, incident
  response and blameless post-mortems, finding leaks and slow
  dependencies in a live process, capacity and autoscaling, rolling,
  blue-green and canary releases, feature flags, and rollbacks that
  actually work.
status: published
updated: '2026-12-06'
level: advanced
---

# Production operations

A release goes out at 4 p.m. It includes a migration that renames the `phone` column to `phone_number` and code that uses the new name. Error rates climb, so the on-call engineer rolls back to the previous version, just as the runbook says. The old version starts, queries `phone`, gets `column "phone" does not exist`, and the errors go from some requests to all of them. The rollback made it worse.

Rollback was the right instinct, but the system had made it impossible: the migration wasn't backward compatible, so the old code couldn't run against the new schema. Production operations is mostly about preparing for moments like this before they happen: releases you can undo, evidence you can read, and a calm process when things go wrong.

## Debug from evidence

Work from dashboards, logs, traces and profiles, never by editing code on a server. Keep `net/http/pprof` available on an internal-only port on every service ([profiling](/learn/go/profiling-optimization)). A debugger (`dlv attach`) pauses the process, so it's a last resort in production.

| Problem | Where to look |
|---|---|
| **Memory leak** | Confirm with heap or RSS rising over hours. Diff two heap profiles taken some time apart (`go tool pprof -diff_base heap1.pb.gz heap2.pb.gz`, `inuse_space`). Check the goroutine count first: leaked goroutines are the commonest cause. If the Go heap is flat but RSS grows, suspect cgo, memory-mapped files or thread stacks. |
| **High CPU** | A 30-second CPU profile from a live instance, as a flame graph. A few percent overhead; safe in production. |
| **Goroutine leak** | `/debug/pprof/goroutine?debug=1` groups goroutines by stack; the big group is the leak. Go 1.27's `goroutineleak` profile points straight at provably stuck goroutines. |
| **Slow database** | Slow-query log, `EXPLAIN ANALYZE`, `pg_stat_statements` and `pg_stat_activity`, lock waits, `db.Stats()` wait counts, per-query spans. |
| **Network** | `dig`, `curl -v`, `ss`, `tcpdump`, `mtr`. In Go, `net/http/httptrace`. |
| **Logs** | Centralised, filtered by trace or request ID. Watch the *rate* of each error type rather than reading lines. |

`httptrace` splits one outbound request into its phases, which tells you whether slowness is DNS, connecting, TLS or the server:

```go
start := time.Now()
trace := &httptrace.ClientTrace{
	DNSDone:              func(httptrace.DNSDoneInfo) { log.Println("dns", time.Since(start)) },
	ConnectDone:          func(_, _ string, err error) { log.Println("connect", time.Since(start), err) },
	TLSHandshakeDone:     func(tls.ConnectionState, error) { log.Println("tls", time.Since(start)) },
	GotFirstResponseByte: func() { log.Println("first byte", time.Since(start)) },
}
req = req.WithContext(httptrace.WithClientTrace(req.Context(), trace))
```

## Incidents

1. **Declare it** and assign roles: an incident commander who coordinates, a communicator who keeps stakeholders informed, and responders who work the problem.
2. **Mitigate first, diagnose later.** Roll back, fail over, shed load, flip a feature flag. Restoring service matters more than understanding it in the moment.
3. **Keep a timeline** as you go: what was seen, what was tried, when.
4. **Write a blameless post-mortem** afterwards: what happened, the impact, how it was detected, the contributing causes (keep asking "why?"), and concrete follow-up actions with owners. The goal is to fix the system, not to find someone to blame; people hide information from processes that punish them.

## Capacity and scaling

Load-test to learn what one instance serves within its SLO, forecast demand, and keep headroom. A useful target: survive losing a whole zone at peak.

| Approach | Notes |
|---|---|
| **Horizontal** | Add instances. Needs stateless services, with state in databases, caches and queues. The default for Go services. |
| **Vertical** | Bigger instances. Simple, but limited by the largest machine, and still one point of failure. |
| **Autoscaling** | Kubernetes HPA on CPU, memory or custom metrics such as requests per second or queue lag; KEDA for event-driven scaling. Scale out fast and in slowly. |

Two scaling traps specific to services: startup time (a pod that takes 60 seconds to warm up can't absorb a spike), and connection pools, where 50 pods each with a pool of 25 is 1,250 database connections.

## Releasing safely

| Strategy | How | Trade-off |
|---|---|---|
| **Rolling** | Replace pods a few at a time | No extra capacity; both versions run together, so changes must be compatible. The Kubernetes default. |
| **Blue-green** | Run the new version as a full second fleet, test it, switch all traffic at once | Instant rollback; double the cost during the switch |
| **Canary** | Send 1–5% of real traffic to the new version, compare its errors and latency, then widen or abort automatically | Catches problems with real traffic at small blast radius. Argo Rollouts, Flagger. |

![Diagram of three release strategies: rolling replaces pods a few at a time so both versions serve together; blue-green runs a full second fleet and switches all traffic at once; canary sends 1 to 5 percent of real traffic to the new version and widens or aborts based on its errors and latency](/diagrams/go/production-operations.svg)

**Feature flags** separate *deploying* code from *releasing* behaviour: ship code switched off, turn it on gradually, and keep a kill switch. Remove flags once they've served their purpose; old flags become a maze of untested combinations.

## Rollbacks that work

Rolling back must be quick and rehearsed, which only works if every release is compatible with the version before it:

- **Schema changes use expand and contract**: add the new column, deploy code that writes both and reads the new, backfill, and remove the old column only in a later release ([databases](/learn/go/database-programming)). The rename in the opening would have been safe this way.
- **API and message changes are additive**: new optional fields, never removed or renumbered ones ([gRPC](/learn/go/grpc-protobuf)).
- **Some data changes can't be reversed.** Then you roll *forward* with a fix, and you should know in advance which releases are like that.

## Disaster recovery

Backups that are restored regularly in tests, replication to another region, infrastructure as code so an environment can be rebuilt from scratch, documented RPO and RTO, and periodic game days where the team rehearses losing something important.

## Questions interviewers ask

- **What do you do first in an incident?** Mitigate: roll back, fail over, shed load or flip a flag. Diagnose after service is restored.
- **What is a blameless post-mortem?** A review focused on contributing causes and system fixes, not on who made a mistake.
- **How do you investigate a memory leak in a Go service?** Check the goroutine count, then diff two heap profiles taken some time apart.
- **Rolling, blue-green or canary?** Rolling by default; blue-green for instant switch-back; canary to test with a small share of real traffic.
- **Why can a rollback fail?** The previous version can't run against changes made since, most often a non-backward-compatible schema migration.
- **What do feature flags give you?** Separation of deploy from release, gradual roll-outs, and kill switches.
- **Why isn't horizontal scaling free?** Services must be stateless, startup time limits reaction speed, and connection totals grow with instance count.
- **How do you find which phase of an HTTP call is slow?** `net/http/httptrace` timings for DNS, connect, TLS and first byte.
