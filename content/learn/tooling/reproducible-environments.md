---
title: Reproducible development environments
summary: >-
  Ending "works on my machine": pinning tool versions with mise, dev
  containers and cloud workspaces, Nix for fully declared environments,
  configuration and secrets, and one-command onboarding.
status: published
updated: '2026-12-11'
level: beginner
---

# Reproducible development environments

A bug only appears in CI. After a day of digging, it turns out CI uses Node 24 while two developers are still on Node 22 from an old install, and a date-formatting function behaves differently between the two. Nothing in the repository said which Node version the project needed, so everyone had whatever was on their machine.

"Works on my machine" usually means the machines differ in something nobody wrote down. Writing it all down, in files the tools read automatically, makes every laptop, cloud workspace and CI runner run the same thing.

## Pin every layer of the environment

![Flowchart: pin the OS and system libraries with a dev container or Nix; tool versions with mise, asdf, .nvmrc or rust-toolchain.toml; dependencies with lock files; and config and secrets with .env.example and a secret manager](/diagrams/tool-env/layers.svg)

Work from the bottom up:

- **Language and tool versions**: one file in the repo states them, and a version manager switches automatically when you enter the directory. **mise** handles Node, Python, Go, Java, Terraform and hundreds more from a `mise.toml`, and also runs tasks and loads environment variables. Language-specific files work too: `.nvmrc`, `.python-version` (which uv reads), `rust-toolchain.toml`, and the `go` and `toolchain` lines in `go.mod`, which Go uses to download the right toolchain itself.
- **Dependencies**: lock files, installed in frozen mode (the package managers lesson).
- **System libraries and services**: containers (dev containers, Compose for databases) or Nix.
- **Configuration**: commit a `.env.example` listing every variable with safe defaults. Keep real secrets out of Git, in a secret manager or a tool such as 1Password CLI, Doppler or Infisical that injects them at runtime.

## One definition, every machine

![Flowchart: a .devcontainer/devcontainer.json file defining image, features, extensions and ports is used on a laptop with VS Code or JetBrains plus Docker, in cloud workspaces such as Codespaces, Gitpod or DevPod, and in CI, where the same image runs the checks](/diagrams/tool-env/devcontainer.svg)

**Dev containers** describe the whole development environment in `.devcontainer/devcontainer.json`: a base image, extra tools added as "features", editor extensions and settings, forwarded ports, and setup commands. VS Code, JetBrains IDEs and the `devcontainer` CLI open the project inside that container. **GitHub Codespaces**, Gitpod and DevPod run the same definition in the cloud, so a new contributor can start coding from a browser in minutes, and CI can run checks in the identical image.

```json
{
  "image": "mcr.microsoft.com/devcontainers/typescript-node:24",
  "features": { "ghcr.io/devcontainers/features/docker-in-docker:2": {} },
  "postCreateCommand": "npm ci",
  "forwardPorts": [3000]
}
```

Trade-offs: file-system performance on macOS can be slower inside containers, and some tools (mobile simulators, GPU work) don't fit well.

## Nix: everything declared

**Nix** builds every package from a precise, hashed description of all its inputs, so an environment declared in a `flake.nix` is identical on every Linux and macOS machine, down to system libraries, without containers. Tools like **devenv** and **Devbox** wrap Nix in a friendlier interface. The trade-off is a steep learning curve for the Nix language and its concepts.

## One-command onboarding

The goal is that a new developer runs a clone and one command:

```bash
git clone … && cd app && mise install && mise run setup
```

where `setup` installs dependencies, starts services with Compose, runs migrations and seeds data. Document it in the README, test it in CI by running it on a clean machine, and treat a broken onboarding as a bug.

## Questions interviewers ask

- **What causes "works on my machine"?** Undeclared differences in tool versions, dependencies, system libraries or configuration.
- **How do you pin a project's tool versions?** A version file such as mise.toml, .nvmrc or rust-toolchain.toml, read automatically by a version manager.
- **What is a dev container?** A container-based development environment defined in the repo and used by editors, cloud workspaces and CI.
- **What does Nix provide?** Fully declared, reproducible environments built from hashed inputs, without containers.
- **How should a project handle secrets in development?** A committed .env.example, with real values injected from a secret manager, never committed.
