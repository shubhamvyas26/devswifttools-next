---
title: CI/CD pipelines
summary: >-
  Continuous integration and delivery in practice: fast pipelines that run
  on every change, building one artifact and promoting it, caching, secrets
  in CI, GitOps with Argo CD and Flux, and the DORA metrics that show if it
  works.
status: published
updated: '2026-12-11'
level: intermediate
---

# CI/CD pipelines

A team deploys every two weeks, on Friday afternoons. Each deploy rebuilds the code on a production server, takes an hour, and about one in three needs a hotfix by Monday. After six months of investing in automation, they deploy several times a day, each deploy takes eight minutes, and failures roll back in one command.

Deploying more often sounds riskier, and it's the opposite: small changes are easy to review, test and undo, and a pipeline that runs identically every time removes the manual steps where most deploy failures come from. **CI/CD** is that pipeline.

## A pipeline from commit to production

![Flowchart: a push or pull request triggers lint, type-check and tests in parallel in minutes; the code is built once into an image tagged with the commit SHA; it is deployed to staging with smoke tests; then the same image is promoted to production](/diagrams/ops-ci/pipeline.svg)

- **Continuous integration** (CI): every push and pull request runs formatting, linting, type checks and tests automatically, and results gate merging.
- **Continuous delivery**: every change that passes is packaged and *could* be deployed at the push of a button. **Continuous deployment** goes further: it deploys automatically.

Principles that make pipelines trustworthy:

- **Build once, promote the same artifact**: build the container image once, tag it with the commit SHA (or reference it by digest), and deploy that exact image to staging and then production. Rebuilding per environment means production runs something you didn't test.
- **Keep it fast**: aim for CI feedback in under ten minutes. Run jobs in parallel, cache dependencies (`actions/cache`, Docker layer caching), split tests across runners, and only run what changed in monorepos (Turborepo, Nx, Bazel).
- **Configuration per environment** comes from the environment, not from different builds.
- **Pipelines as code**: the workflow lives in the repo (`.github/workflows/*.yml`, `.gitlab-ci.yml`), reviewed like any other change.
- **Secure the pipeline**: minimal token permissions, third-party actions pinned to commit SHAs, and short-lived cloud credentials through OIDC instead of stored keys, as the security lessons describe.

GitHub Actions, GitLab CI, CircleCI, Buildkite and Jenkins all implement these ideas. The tool matters less than the practices.

## GitOps: Git is the desired state

![Flowchart: a config repo states the image api@sha256:… for prod; Argo CD or Flux watches the repo; the cluster is reconciled to match Git; a rollback is a git revert](/diagrams/ops-ci/gitops.svg)

With **GitOps**, the desired state of each environment (which image version, how many replicas, which config) lives in a Git repository. An agent in the cluster, **Argo CD** or **Flux**, continuously compares the cluster with Git and applies any difference. CI's final step becomes "open a PR that bumps the image tag" rather than "run kubectl against production".

Benefits: every change is reviewed and audited in Git, rollbacks are `git revert`, drift is detected and corrected automatically, and nobody needs production credentials on their laptop.

## Measuring delivery

The **DORA metrics**, from years of research into software delivery, measure whether it's working:

- **Deployment frequency**: how often you deploy to production.
- **Lead time for changes**: from commit to running in production.
- **Change failure rate**: the share of deploys that cause a failure needing a fix.
- **Time to restore service** (failed deployment recovery time): how quickly you recover.

High performers are good at all four at once. Speed and stability aren't a trade-off: both come from small batches, automation and fast feedback.

## Questions interviewers ask

- **CI versus continuous delivery versus continuous deployment?** Automated integration and tests, always-deployable artifacts, and automatic deployment of every passing change.
- **Why build once and promote?** So the exact artifact tested in staging is what runs in production.
- **How do you speed up a slow pipeline?** Parallel jobs, dependency and layer caching, test splitting, and running only affected targets.
- **What is GitOps?** Declaring environment state in Git and letting an agent reconcile the system to match it.
- **What are the DORA metrics?** Deployment frequency, lead time, change failure rate and time to restore.
