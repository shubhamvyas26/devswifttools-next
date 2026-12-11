---
title: Monorepos
summary: >-
  Keeping many projects in one repository: what it gives you and what it
  costs, workspaces and internal packages, affected-only builds and tests,
  code ownership, and when separate repositories are the better choice.
status: published
updated: '2026-12-11'
level: intermediate
---

# Monorepos

A company has its web app, mobile app and API in three repositories, plus a fourth for a shared component library. Changing a button means a PR to the library, publishing a new version, then three more PRs to bump it, then discovering the mobile app was two majors behind and can't upgrade. A cross-cutting change takes a week, and the apps drift apart.

A **monorepo** keeps many projects in one repository, so a single commit can change a library and every user of it together. Done well, it makes large changes easy and consistent. Done naively, it makes every build and test run slow.

## A typical workspace layout

![Flowchart: the repo root has one lock file and shared config; apps/ holds deployable web, api and mobile apps; packages/ holds shared libraries such as ui, config and db; Turborepo, Nx or Bazel manages the task graph and caching](/diagrams/tool-mono/layout.svg)

- **apps/** for deployable things, **packages/** for shared libraries, with one lock file and shared tooling config (TypeScript, lint, formatting) at the root.
- **Workspaces** in the package manager (`pnpm-workspace.yaml`, npm or Bun workspaces, Cargo workspaces, Go workspaces, uv workspaces) link internal packages directly, with no publishing: `"@acme/ui": "workspace:*"`.
- Keep package boundaries real: each package declares its own dependencies and exports a public API. Lint rules or Nx's module boundaries stop apps importing each other's internals.

## What you gain and what it costs

Gains:

- **Atomic changes** across library and callers in one PR, reviewed and tested together.
- **One version** of each dependency and one set of tooling, so no drift between projects.
- **Easier refactoring and code sharing**, and visibility into who uses what.

Costs:

- **Build and CI time** grows with the repo unless you only build what's affected.
- **Tooling and Git scale**: very large repos need sparse checkout, partial clones and file-system monitoring (Git supports all three), or custom tooling like Google's.
- **Ownership and permissions** are coarser. Everyone can see everything.
- **Deploys** must be per app, triggered by what changed.

## Only build what a change affects

![Flowchart: packages/ui changed in this PR; apps/web and apps/docs depend on ui, so they are rebuilt and tested; apps/api is unaffected and skipped](/diagrams/tool-mono/affected.svg)

The key technique: compute the **project graph** from package dependencies, find the packages changed since the base branch, and run tasks only for those and everything that depends on them:

```bash
turbo run test --filter='...[origin/main]'
nx affected -t test
```

Combine that with **remote caching** (from the build systems lesson) so unchanged tasks are restored rather than rerun, and CI time stays roughly proportional to the size of the change, not the size of the repo.

## Ownership and review

Use a **CODEOWNERS** file to route reviews to the team that owns each directory, and require their approval for changes there. Keep a clear owner for every package, and treat shared packages like internal open source: a changelog, careful API changes, and tests that protect their users.

## Monorepo or many repos?

A monorepo suits a team or company whose projects change together and share code, especially a web app, an API and their shared types. Separate repositories suit independent products, open-source projects with their own communities, or strict access boundaries. Many organisations land in between: a few monorepos, each around a product or platform.

## Questions interviewers ask

- **What is a monorepo?** One repository holding multiple projects, usually with shared tooling and dependencies.
- **What are the main benefits?** Atomic cross-project changes, a single dependency version set, and easier sharing and refactoring.
- **How do you keep CI fast in a monorepo?** Run tasks only for affected projects, in parallel, with remote caching.
- **What are workspaces?** Package-manager support for linking local packages to each other without publishing.
- **How do you manage ownership in a monorepo?** CODEOWNERS for review routing, and enforced module boundaries.
- **When would you avoid a monorepo?** For unrelated products, strict access separation, or independent open-source projects.
