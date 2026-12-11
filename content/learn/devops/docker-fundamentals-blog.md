---
title: Containers and Docker images
summary: >-
  What a container really is, how images are built from cached layers,
  writing fast and small Dockerfiles with multi-stage builds, running as
  non-root, and the volume and networking basics you need day to day.
status: published
updated: '2026-12-11'
level: beginner
---

# Containers and Docker images

A team's CI spends 9 minutes building a Docker image on every commit, even for a one-line change, and the resulting image is 1.8 GB. The Dockerfile copies the whole repository first, then installs dependencies, so any file change invalidates the dependency layer, and the final image still contains the compiler, the test fixtures and the `.git` folder.

Swapping two lines and adding a second build stage brings builds down to 40 seconds and the image to 90 MB. Docker is easy to start with, and a little understanding of how images are built pays off on every build and every deploy.

## What a container is

A container isn't a small virtual machine. It's an ordinary Linux process, isolated by kernel features: **namespaces** give it its own view of processes, network, mounts and hostname, and **cgroups** limit its CPU and memory (the operating systems lessons cover both). It shares the host's kernel, which is why containers start in milliseconds and add almost no overhead. On macOS and Windows, Docker runs a small Linux VM to provide that kernel.

An **image** is the read-only filesystem and metadata a container starts from. A **container** is a running (or stopped) instance of an image, with a thin writable layer on top. Images follow the **OCI** standard, so the same image runs under Docker, Podman, containerd and Kubernetes.

## An image is a stack of cached layers

![Flowchart: FROM node:24-slim is the base layer shared by many images; COPY package*.json and npm ci is cached until dependencies change; COPY . . changes on every commit; the running container adds a thin writable layer on top. Order layers from least to most frequently changed, so rebuilds reuse the cache](/diagrams/ops-docker/layers.svg)

Each instruction in a Dockerfile creates a layer, and the builder (**BuildKit**) reuses a cached layer if its instruction and inputs haven't changed. Once one layer changes, every layer after it is rebuilt. So:

```dockerfile
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev          # cached until the lock file changes
COPY . .                       # changes often: keep it late
CMD ["node", "server.js"]
```

- Add a **`.dockerignore`** (`.git`, `node_modules`, test data, `.env`) so they aren't sent to the builder or copied in.
- Use **cache mounts** for package managers (`RUN --mount=type=cache,target=/root/.npm npm ci`) to speed up installs further.
- **Pin base images** to a specific version, and update them regularly for security fixes.

## Multi-stage builds ship only what runs

![Flowchart: a build stage with compilers and dev dependencies weighs 1.2 GB; it produces a build output, a binary or dist folder; the final stage copies it onto a distroless or slim base, 40 MB; it runs as a non-root user with no shell, a smaller attack surface](/diagrams/ops-docker/multistage.svg)

```dockerfile
FROM golang:1.25 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
ENTRYPOINT ["/api"]
```

The final image has no compiler, no package manager and no shell, so it's small, fast to pull, and gives an attacker much less to work with. **Distroless**, **Chainguard** and Docker's hardened images are minimal bases designed for this. For interpreted languages, use the `-slim` variant of the official image and copy only runtime dependencies.

Other production habits: run as a **non-root user** (`USER app`), give the process a way to shut down gracefully on `SIGTERM`, write logs to stdout, and scan images for vulnerabilities in CI (Trivy, Grype, Docker Scout).

## Volumes and networking basics

- Containers are disposable: anything written inside is lost when the container is removed. Store data in **volumes** (managed by Docker) or **bind mounts** (a host folder, handy in development).
- `-p 8080:3000` publishes container port 3000 on host port 8080.
- Containers on the same user-defined **network** reach each other by container name, which is how Compose connects services (next lesson).
- Pass configuration through environment variables, and keep secrets out of images. Anything in a layer can be extracted, even if a later layer deletes it.

## Questions interviewers ask

- **Container versus virtual machine?** A container is an isolated process sharing the host kernel. A VM runs its own kernel on virtual hardware.
- **How does Docker layer caching work?** Each instruction is a layer reused if unchanged. A change rebuilds that layer and everything after it.
- **Why copy the dependency manifest before the source code?** So dependency installation stays cached when only source files change.
- **What is a multi-stage build?** Building in one stage and copying only the output into a minimal final image.
- **Why run containers as non-root?** To limit the damage if the application is compromised.
- **Where should persistent data live?** In volumes, not the container's writable layer.
