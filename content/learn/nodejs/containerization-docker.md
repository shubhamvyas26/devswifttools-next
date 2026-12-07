---
title: Node in Docker
summary: >-
  Containerising Node services properly: .dockerignore and native
  modules built for the wrong OS, multi-stage builds, npm ci and layer
  caching, small and secure base images, running as a non-root user,
  PID 1 and SIGTERM, memory limits, health checks, and compose for
  local development.
status: published
updated: '2026-12-06'
level: intermediate
---

# Node in Docker

A developer on a Mac builds an image for a service that resizes images with `sharp`. The Dockerfile runs `npm ci`, then `COPY . .`. The container crashes on startup:

```text
Error: Could not load the "sharp" module using the linux-x64 runtime
```

`COPY . .` copied the developer's own `node_modules` over the one `npm ci` had just built, including `sharp`'s native binary **compiled for macOS**. Native modules are built for one operating system and CPU, and the container runs Linux.

The fix is one file, `.dockerignore`, so the build context never includes local build output or secrets:

```text
node_modules
.git
.env*
coverage
dist
```

It also makes builds faster (less to send to the Docker daemon) and keeps `.env` files out of images, where anyone with the image could read them.

## A production Dockerfile

```dockerfile
# syntax=docker/dockerfile:1
FROM node:26-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps  --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

What each choice buys:

| Choice | Why |
|---|---|
| **Multi-stage build** | Compilers, dev dependencies and source stay out of the final image |
| **Copy lockfiles first, then `npm ci`** | The dependency layer is cached until the lockfile changes; code edits rebuild only the last steps |
| **`npm ci --omit=dev`** | Exact versions from the lockfile, production dependencies only |
| **`-slim` base, pinned major** | Smaller and fewer vulnerabilities than the full image; reproducible. Alpine is smaller still but uses musl, which some native modules don't support well |
| **`USER node`** | The official images include an unprivileged `node` user; a compromised app isn't root in the container |
| **`CMD ["node", …]`**, exec form | Node receives signals directly (below) |

Distroless images (`gcr.io/distroless/nodejs`) go further, with no shell or package manager at all, at the cost of harder debugging.

## PID 1 and SIGTERM

![Sequence diagram: docker stop sends SIGTERM to PID 1; with node or tini as PID 1 and a handler, Node stops accepting connections, finishes in-flight requests and exits; if it is still running after 10 seconds, Docker sends SIGKILL](/diagrams/nodejs/containerization-docker.svg)

When an orchestrator stops a container, it sends `SIGTERM`, waits a grace period (10 seconds in Docker, 30 in Kubernetes by default), then `SIGKILL`s it. Two things commonly go wrong:

- **The shell form** (`CMD node server.js`) or `CMD ["npm", "start"]` puts a shell or npm in front of Node, and the signal may never reach your process.
- **Node as PID 1** gets no default signal handling from the kernel: without a `SIGTERM` handler, it ignores the signal and is killed after the grace period, dropping in-flight requests.

Run Node directly with the exec form, handle `SIGTERM` with a graceful shutdown ([errors](/learn/nodejs/error-handling-debugging)), and consider `docker run --init` (or `tini`) so a minimal init process reaps zombie child processes.

## Memory and CPU limits

Node reads the container's memory limit when sizing its heap, but the heap isn't all the memory a process uses: buffers, native modules and thread stacks live outside it. Leave headroom (for example, `--max-old-space-size` at about 75% of the limit if you set it explicitly), and watch RSS, not just heap. For CPU, one Node process mainly uses one core; scale replicas rather than giving one container many cores ([clustering](/learn/nodejs/clustering-load-balancing)).

## Health checks and configuration

- Expose liveness and readiness endpoints and point the orchestrator at them; Docker's own `HEALTHCHECK` is useful outside orchestrators.
- Pass configuration as **environment variables** and secrets from the platform's secret store, never baked into the image. The same image should run in every environment.
- Log to stdout and stderr ([logging](/learn/nodejs/logging-monitoring)).

## Local development with compose

```yaml
services:
  api:
    build: .
    ports: ["3000:3000"]
    environment:
      DATABASE_URL: postgres://app:app@db:5432/app
    depends_on:
      db: { condition: service_healthy }
  db:
    image: postgres:17
    environment: { POSTGRES_USER: app, POSTGRES_PASSWORD: app, POSTGRES_DB: app }
    healthcheck: { test: ["CMD", "pg_isready", "-U", "app"], interval: 2s }
```

`docker compose up` starts the app with its real dependencies; `docker compose watch` can sync code changes into the running container.

## Image hygiene

Scan images for known vulnerabilities (Docker Scout, Trivy, Grype) in CI, rebuild regularly to pick up base image patches, and pin base images by digest when reproducibility matters.

## Questions interviewers ask

- **Why use `.dockerignore`?** To keep local `node_modules`, `.git` and secrets out of the build context and image.
- **Why copy `package-lock.json` before the source?** So the dependency install layer is cached until dependencies change.
- **What does a multi-stage build achieve?** A small final image without build tools, dev dependencies or source.
- **Why run as a non-root user?** To limit the damage if the application is compromised.
- **Why does `CMD ["npm", "start"]` cause slow shutdowns?** Signals may not reach Node, so the container is killed after the grace period.
- **Alpine or slim?** Slim (glibc) avoids native-module surprises; Alpine (musl) is smaller.
- **How should configuration reach a container?** Environment variables and platform secrets, not files baked into the image.
