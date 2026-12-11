---
title: Deployment strategies and safe releases
summary: >-
  Rolling, blue-green and canary deployments, health checks and automated
  rollback, feature flags to separate deploy from release, and changing
  database schemas without downtime.
status: published
updated: '2026-12-11'
level: intermediate
---

# Deployment strategies and safe releases

A release removes a database column that the new code no longer uses. The migration runs first, and for the four minutes the rolling deploy takes, the *old* version of the app, still serving most traffic, crashes on every request that reads that column. The rollback makes it worse: the old code now runs everywhere, against a column that no longer exists.

During any deploy, old and new versions run side by side, against the same database, with requests flowing to both. Safe deployment is about making that overlap harmless, exposing new code to a little traffic first, and being able to undo quickly.

## Ways to roll out

- **Recreate**: stop the old version, start the new. Simple, with downtime. Fine for internal batch jobs.
- **Rolling**: replace instances a few at a time (Kubernetes Deployments do this by default). No downtime, but both versions serve traffic during the rollout.
- **Blue-green**: run the new version (green) alongside the old (blue), test it, then switch all traffic at once. Rollback is switching back. Costs double capacity briefly.
- **Canary**: send a small share of real traffic to the new version, compare it with the old, then increase gradually.

## A canary release

![Flowchart: a load balancer sends 95% of traffic to stable v41 and 5% to canary v42, comparing errors and latency; if healthy, traffic goes to 25% then 100%; if unhealthy, it rolls back automatically](/diagrams/ops-deploy/canary.svg)

A canary is only as good as its checks. Compare the canary against the stable version on the same metrics at the same time: error rate, latency percentiles, and key business events such as successful checkouts. Tools such as **Argo Rollouts**, **Flagger** and cloud deployment services automate the steps and roll back when metrics degrade.

Health checks matter at every step. In Kubernetes, a **readiness probe** keeps traffic away from a pod until it can serve, and a **liveness probe** restarts a stuck one. Make readiness check the app's own ability to serve, not every downstream dependency, or one slow database makes every pod "unready" at once.

## Separate deploy from release

**Feature flags** let you deploy code with a feature turned off, then release it separately: to employees, then 1% of users, then everyone, and turn it off instantly without a deploy if something goes wrong. **OpenFeature** provides a vendor-neutral API for flag providers. Clean up flags once a feature is fully released, because old flags become confusing dead branches.

## Database changes in a rolling deploy

![Flowchart: 1, expand by adding the new column as nullable; 2, deploy code that writes both, so old and new versions both work; 3, backfill and switch reads; 4, contract by dropping the old column in a later release](/diagrams/ops-deploy/migrate.svg)

Because old and new code overlap, every schema change must work with both. Use **expand and contract**:

1. **Expand**: add the new column or table, nullable or with a default. Old code ignores it.
2. **Migrate code**: deploy a version that writes both old and new, then backfill existing rows in batches.
3. **Switch reads** to the new structure.
4. **Contract**: once no running version uses the old column, drop it, in a later release.

Never rename or drop a column in the same release as the code change. Run migrations as a separate step before the deploy, keep them backward compatible, and avoid long table locks (create indexes concurrently, add constraints in two steps).

## Rollback and roll forward

Make rollback a single, rehearsed command: redeploy the previous image, or `git revert` in GitOps. It only works if schema changes are backward compatible, which is another reason for expand and contract. For some failures, rolling forward with a quick fix is faster, but decide that deliberately, not in a panic.

## Questions interviewers ask

- **Blue-green versus canary?** Blue-green switches all traffic at once between two environments. Canary shifts traffic gradually while comparing metrics.
- **Readiness versus liveness probes?** Readiness controls whether a pod receives traffic. Liveness restarts a stuck container.
- **Why separate deploy from release?** Feature flags let you ship code safely and turn features on or off without redeploying.
- **How do you rename a column without downtime?** Expand and contract: add the new column, write both, backfill, switch reads, then drop the old one later.
- **What makes rollback safe?** Previous artifacts are kept, and schema changes are backward compatible.
