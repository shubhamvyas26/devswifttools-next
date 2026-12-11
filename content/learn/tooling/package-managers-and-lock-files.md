---
title: Package managers and lock files
summary: >-
  How dependency resolution works, semantic versioning and ranges, why lock
  files matter, choosing between npm, pnpm, Bun and uv, keeping
  dependencies updated, and the supply-chain risks to watch.
status: published
updated: '2026-12-11'
level: beginner
---

# Package managers and lock files

A build that passed on Friday fails on Monday with no code changes. The project's `package.json` says `"date-lib": "^3.2.0"`, there's no lock file in the repo, and over the weekend version 3.3.0 was published with a bug. CI resolved the range to the newest version and got the broken one. Everyone's laptop still has 3.2.4 installed, so nobody can reproduce it.

A package manager decides which exact code your project runs. Understanding how it resolves versions, and committing the result, is what makes builds repeatable.

## What a version number promises

![Flowchart: version 4.1.12 means major 4, breaking changes, so read the notes; minor 1, new features that stay compatible; and patch 12, bug fixes only](/diagrams/tool-pkg/semver.svg)

**Semantic versioning** (semver) is a promise from the author: patch releases fix bugs, minor releases add compatible features, major releases may break you. Ranges in manifests rely on that promise:

- `^4.1.0` allows `4.x.y` at or above 4.1.0 (no new major). The npm default.
- `~4.1.0` allows `4.1.y` only.
- `4.1.12` is exact.
- Versions `0.x` are treated as unstable: `^0.3.0` allows only `0.3.y`.

It's only a promise. Mistakes happen, which is why you also need the lock file.

## Manifest ranges, lock file exact versions

![Flowchart: package.json declares "zod": "^4.1.0", a range; the resolver picks versions that satisfy every range; the lock file records zod 4.1.12 with an integrity hash, for every transitive dependency; npm ci installs exactly the lock file, in CI and production](/diagrams/tool-pkg/resolve.svg)

- The **manifest** (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`) states what you need.
- The **resolver** finds a set of versions that satisfies every range, including your dependencies' own dependencies (transitive ones, often hundreds).
- The **lock file** (`package-lock.json`, `pnpm-lock.yaml`, `bun.lock`, `uv.lock`, `Cargo.lock`) records the exact version and a **checksum** for every package. **Commit it**, for applications and libraries alike.
- In CI and production, install exactly what the lock file says and fail if it's out of date: `npm ci`, `pnpm install --frozen-lockfile`, `uv sync --locked`, `cargo build --locked`. Go's `go.sum` plays the same checksum role.

## Choosing a package manager

- **JavaScript**: npm ships with Node. **pnpm** is faster and saves disk space with a content-addressed store, and it's strict about undeclared dependencies. **Bun** is very fast and also a runtime. Pin which manager and version a project uses with the `packageManager` field in `package.json`, so lock files don't churn between teammates.
- **Python**: **uv** has quickly become the standard: it's very fast, and manages Python versions, virtual environments, `pyproject.toml` projects and lock files in one tool, replacing pip, pip-tools, virtualenv and pyenv for most uses.
- **Rust** has Cargo, and **Go** has modules built in. Both are excellent.

## Keeping dependencies healthy

- **Update regularly, in small steps**: Renovate or Dependabot opens PRs for updates, with your tests as the safety net. Group minor and patch updates, and review majors individually with their release notes.
- **Fewer dependencies** means less to update and less risk. Don't add a package for a few lines of code.
- **Watch for vulnerabilities**: `npm audit`, `pip-audit`, `cargo audit`, `govulncheck` (which checks whether you actually call the vulnerable code), or OSV-Scanner.
- **Supply-chain attacks** are real: typosquatted names, hijacked maintainer accounts and malicious install scripts have all hit npm and PyPI. Wait a few days before adopting brand-new releases (pnpm and Renovate can enforce a minimum release age), restrict install scripts where your tool allows (pnpm and Bun don't run dependencies' scripts by default), and see the security lessons on provenance and SBOMs.

## Questions interviewers ask

- **What does the caret in ^1.2.3 mean?** Any version at or above 1.2.3 and below 2.0.0.
- **Why commit a lock file?** So every install, everywhere, uses the exact same versions and verified checksums.
- **npm install versus npm ci?** Install may update the lock file. ci installs exactly what the lock file says and fails if it doesn't match.
- **What is a transitive dependency?** A dependency of one of your dependencies.
- **How do you keep dependencies up to date safely?** Automated update PRs, small regular steps, tests in CI, and careful review of major versions.
- **What is a supply-chain attack?** Compromising a dependency or the build pipeline so malicious code reaches every user of it.
