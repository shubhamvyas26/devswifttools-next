---
title: Build systems and caching
summary: >-
  What a build system does: modelling work as a graph of tasks, incremental
  builds, hermetic and reproducible outputs, content-addressed and remote
  caching, and the tools from Make to Bazel.
status: published
updated: '2026-12-11'
level: intermediate
---

# Build systems and caching

A team's CI runs every test and rebuilds every artifact on every pull request: 38 minutes, even for a typo fix in a README. Developers batch changes to avoid waiting, PRs get bigger, and reviews get worse. After they describe their build as a task graph and turn on remote caching, a typical PR rebuilds only what changed and finishes in 6 minutes.

A build system's job is to do as little work as possible while still getting exactly the right result. It does that by knowing what each step needs and produces, so it can skip anything whose inputs haven't changed.

## A build is a graph of tasks

![Flowchart: src/*.ts and codegen from schema.graphql both feed compile, which needs source and generated types; compile feeds test and bundle](/diagrams/tool-build/graph.svg)

Every build tool models work as a **directed acyclic graph**: tasks (compile, generate, test, bundle), each with declared **inputs** and **outputs**, and edges where one task's output is another's input. From the graph it can:

- **Order** tasks correctly: code generation before compiling.
- **Run** independent tasks in **parallel**.
- **Skip** tasks whose inputs haven't changed (incremental builds).

**Make**, from 1976, already worked this way, using file timestamps. It's still handy as a simple task runner (`make test`), as are `just` and npm scripts. Larger builds need more precise tools.

## Content-addressed caching

![Flowchart: task inputs, meaning source files, dependencies, tool version, environment and command, are hashed into a key such as 9f2c…; on a cache hit, outputs are restored in seconds from a local or remote cache; on a miss, the task runs and stores its outputs under the hash](/diagrams/tool-build/cache.svg)

Timestamps are fragile: a fresh checkout or a branch switch changes them. Modern tools instead **hash every input** of a task (file contents, dependency versions, the tool's version, relevant environment variables, the command itself) and use the hash as a cache key:

- **Hit**: restore the stored outputs and logs instead of running the task.
- **Miss**: run it and store the outputs under that hash.

With a **remote cache** shared by CI and developers, a task built once by anyone never runs again for the same inputs. That's how large monorepos keep CI fast.

The catch: the cache is only correct if the declared inputs are **complete**. A test that reads an undeclared file or environment variable can be wrongly restored from cache. Tools that enforce this run tasks **hermetically** in a sandbox that can only see declared inputs.

## Reproducible builds

A build is **reproducible** if the same source always produces bit-for-bit identical output. It requires pinned toolchains and dependencies, no timestamps or absolute paths embedded in outputs, and deterministic ordering. It makes caching reliable, and it lets anyone verify that a published binary really came from the published source, an important supply-chain defence. Go and Rust builds are close to reproducible by default.

## The tools

- **Language-native**: `go build` (with its build cache), Cargo, Gradle (with build cache and configuration cache), Maven, and `tsc --build` for TypeScript project references.
- **JavaScript bundlers and compilers**: Vite (using Rolldown, a Rust bundler), esbuild, Rspack, Turbopack, and SWC or Oxc for fast transforms. Much of the JavaScript toolchain has been rewritten in Rust or Go for speed, including TypeScript's own compiler, ported to Go in TypeScript 7.
- **Monorepo task runners**: Turborepo and Nx add task graphs and local and remote caching on top of existing package scripts.
- **Hermetic build systems**: **Bazel** (from Google), Buck2 (from Meta) and Pants model every action precisely, sandbox it, and cache and distribute it remotely. They scale to huge polyglot repositories, at the cost of significant setup and a learning curve.

Start with your language's own tooling and a task runner, and reach for Bazel-class tools only when build times genuinely limit a large organisation.

## Questions interviewers ask

- **What does a build system do?** Runs tasks in dependency order, in parallel where possible, skipping tasks whose inputs haven't changed.
- **How does content-addressed caching work?** It hashes all of a task's inputs and reuses stored outputs when the hash matches.
- **What is a remote build cache?** A shared cache so outputs built by CI or one developer are reused by everyone.
- **What is a hermetic build?** One where each action sees only its declared inputs, making caching and reproducibility trustworthy.
- **Why do reproducible builds matter?** Reliable caching, and the ability to verify a binary was built from the claimed source.
- **When would you choose Bazel?** For large, multi-language repositories where build and test time is a major bottleneck.
