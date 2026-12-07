---
title: Deployment and CI/CD
summary: >-
  Shipping Node services safely and often: a CI pipeline that lints,
  type-checks, tests and builds once, migrations that don't break the
  running version (expand and contract), rolling, blue-green and canary
  deploys, feature flags, rollbacks, configuration, and where to host.
status: published
updated: '2026-12-06'
level: intermediate
---

# Deployment and CI/CD

A release renames a database column from `name` to `full_name`. The deploy runs the migration first, then rolls out the new code instance by instance. For the few minutes of the rollout, the old instances, still serving traffic, query a column that no longer exists, and every request they handle fails with a 500.

During any rolling deploy, **two versions of your code run at the same time**, against one database. Every schema change has to work with both. The standard technique is **expand and contract**, spread over several releases:

1. **Expand**: add `full_name` (nullable). Deploy code that writes both columns and reads `full_name`, falling back to `name`.
2. **Migrate**: backfill `full_name` for existing rows.
3. **Switch**: deploy code that only uses `full_name`.
4. **Contract**: once no running version reads `name`, drop it in a later release.

More steps, and no outage. The same idea applies to API changes between services and to message formats in queues.

## The pipeline

![Flowchart: a push runs lint, type-check and tests, builds one container image tagged with the commit, deploys it to staging, runs smoke tests, and promotes the same image to production](/diagrams/nodejs/deployment-cicd.svg)

A typical pipeline on every push and pull request:

```yaml
# .github/workflows/ci.yml
name: ci
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:17
        env: { POSTGRES_PASSWORD: test }
        ports: ["5432:5432"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm audit --audit-level=high
```

Then, on the main branch:

- **Build once**: produce one artefact (a container image tagged with the commit SHA) and promote **the same artefact** through staging and production. Rebuilding per environment means production runs something you never tested.
- **Deploy to staging**, run migrations and smoke tests ([end-to-end testing](/learn/nodejs/e2e-testing)).
- **Deploy to production**, automatically or with an approval step.

Keep the pipeline fast (cache dependencies, run jobs in parallel) so people don't work around it.

## Deployment strategies

| Strategy | How | Trade-off |
|---|---|---|
| **Rolling** | Replace instances a few at a time | Simple; two versions run together during the rollout |
| **Blue-green** | Start a full new environment, then switch traffic at once | Instant switch and rollback; double capacity briefly |
| **Canary** | Send a small share of traffic (say 5%) to the new version, watch metrics, then increase | Limits the blast radius of bad releases; needs good metrics |

All of them rely on [readiness checks and graceful shutdown](/learn/nodejs/clustering-load-balancing), and on watching error rates and latency during and after the deploy.

## Feature flags

Separate **deploying** code from **releasing** a feature: merge and deploy behind a flag that's off, then turn it on for staff, then for 10% of users, then everyone. A misbehaving feature is switched off in seconds without a deploy. Remove flags once a feature is fully released; old flags become confusing dead branches.

## Rollbacks

Make rolling back routine: redeploy the previous image tag. That only works if migrations are backwards compatible (above), so the previous version still runs against the current schema. Roll forward with a fix when a rollback is impossible, such as after a data migration.

## Configuration and secrets

- Configuration from environment variables, validated at startup (fail fast with a clear message if `DATABASE_URL` is missing), following the twelve-factor approach.
- Secrets from the platform's secret store or a secret manager, injected at runtime; never in the repository, the image or CI logs.
- Separate credentials per environment, with production access restricted.

## Where to run Node

| Option | Fits |
|---|---|
| **Containers on an orchestrator** (Kubernetes, ECS, Cloud Run, Fly.io) | Most services; portable, scalable |
| **Platform as a service** (Render, Railway, Heroku, App Service) | Small teams; push to deploy |
| **Serverless functions** (Lambda, Vercel, Netlify) | Spiky or low traffic, event handlers; mind cold starts and database connection limits |
| **VMs with a process manager** (systemd, PM2) | Full control, simple stacks |

## Questions interviewers ask

- **Why must migrations be backwards compatible?** During a rolling deploy, old and new code run against the same database.
- **What is expand and contract?** Add the new shape, migrate data and code in steps, and remove the old shape only once nothing uses it.
- **Why build the artefact once?** So production runs exactly what was tested in staging.
- **Rolling, blue-green or canary?** Rolling is simplest; blue-green switches instantly; canary limits risk with gradual traffic.
- **What do feature flags give you?** Releasing independently of deploying, gradual rollouts and instant switch-off.
- **How do you handle secrets in CI/CD?** A secret store injecting them at runtime; never in code, images or logs.
