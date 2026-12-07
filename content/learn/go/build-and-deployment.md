---
title: Build and deployment
summary: >-
  From source to a running Go service: static binaries and cgo,
  cross-compiling, linker flags and version stamping, reproducible builds,
  small multi-stage container images, signals and PID 1, and the
  Kubernetes settings that matter for a Go process.
status: published
updated: '2026-12-06'
level: intermediate
---

# Build and deployment

A team's Go service handles `SIGTERM` carefully: it stops accepting requests, drains the ones in flight, and closes its database pool. In staging, every deploy still drops requests, and each pod takes exactly 30 seconds to terminate. The Dockerfile ends with:

```dockerfile
ENTRYPOINT /api
```

That's the *shell form*. The container's PID 1 is `/bin/sh`, which runs `/api` as a child and doesn't forward signals. Kubernetes sends `SIGTERM` to the shell, the shell ignores it, and after the 30-second grace period `SIGKILL` takes everything down mid-request. The careful shutdown code never ran. The fix is the exec form, `ENTRYPOINT ["/api"]`, which makes the Go binary PID 1.

Go's deployment story is unusually simple, because the build produces one self-contained file. Most problems come from the few places where it touches the outside world: C libraries, certificates, signals, and the container's limits.

## One binary

```bash
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
  go build -trimpath -ldflags="-s -w -X main.version=$(git describe --tags)" -o bin/api ./cmd/api

go version -m bin/api   # Go version, module versions, VCS commit, build settings
```

`go build` resolves the module graph, compiles packages in parallel with caching, and links them with the runtime into one executable. A pure-Go build is **static**: it runs on any machine with the same OS and CPU architecture, with nothing else installed.

## cgo and static binaries

cgo lets Go call C (`import "C"`). It costs a C toolchain at build time, harder cross-compilation, slower builds, C memory the garbage collector doesn't manage, and calls that are much more expensive than Go calls (Go 1.26 cut that overhead by about 30%). It also makes the binary **dynamically linked** against libc.

By default on Linux, the `net` and `os/user` packages use cgo when a C compiler is available. `CGO_ENABLED=0` switches them to pure-Go implementations and gives a fully static binary that cross-compiles trivially. It's the usual choice for containers. Keep cgo only when you need a C library.

## Cross-compiling

Set `GOOS` and `GOARCH`; `go tool dist list` prints every supported pair. Building for `linux/arm64` on a Mac is one environment variable away, with no emulator.

**Build tags** select files guarded by `//go:build` lines, for per-platform code, optional features or integration tests: `go build -tags integration`.

## Linker flags

| Flag | Effect |
|---|---|
| `-X pkg.var=value` | Sets a string variable at link time, typically the version and commit. |
| `-s` | Drops the symbol table. |
| `-w` | Drops DWARF debug information. |

`-s -w` shrinks a binary noticeably; on a small program here it went from 2.4 MB to 1.6 MB. Panics and stack traces still work, because they use Go's own tables, but debuggers lose detail. Since Go 1.18 the binary already records the VCS commit and whether the tree was dirty, which `go version -m` and `debug.ReadBuildInfo` read back, so `-X` is only needed for values like a release tag.

## Reproducible builds

The same source and toolchain should produce a byte-identical binary. `-trimpath` removes local file paths; `go.sum` pins dependencies; the `toolchain` line in `go.mod` pins the Go version. Reproducibility lets others verify a release and makes caching reliable.

## Container images

A multi-stage build compiles with the full toolchain and ships only the binary:

```dockerfile
# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM golang:1.27 AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download                 # cached while dependencies don't change
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
USER nonroot:nonroot
EXPOSE 8080
ENTRYPOINT ["/api"]
```

![Flowchart: a multi-stage build downloads modules and compiles a static binary in a golang build stage, then copies only that binary into a distroless image that runs as a non-root user, giving an image of 10 to 20 megabytes](/diagrams/go/build-and-deployment.svg)

- Images are 10–20 MB instead of around 1 GB, with almost nothing for an attacker to use.
- `--platform=$BUILDPLATFORM` plus `GOARCH=$TARGETARCH` builds multi-architecture images (`docker buildx build --platform linux/amd64,linux/arm64`) by cross-compiling natively instead of emulating.
- Run as non-root with a read-only filesystem.
- With `scratch` as the base, you must add CA certificates yourself, or every HTTPS call fails with `x509: certificate signed by unknown authority`. Time-zone data is also missing; `import _ "time/tzdata"` embeds it in the binary. `distroless/static` includes both.

## Signals and shutdown

Kubernetes and systemd send `SIGTERM`, wait a grace period (30 seconds by default in Kubernetes), then send `SIGKILL`. Catch the signal with `signal.NotifyContext`, and make sure your binary is PID 1 (exec-form `ENTRYPOINT`) so it receives it. Then: fail readiness, wait briefly for load balancers, `server.Shutdown`, finish background work, flush logs and traces, close pools, exit 0. The [backend architecture lesson](/learn/go/backend-architecture) has the full sequence.

## Kubernetes, for a Go service

```yaml
resources:
  requests: { cpu: "500m", memory: "256Mi" }
  limits:   { memory: "512Mi" }
env:
  - name: GOMEMLIMIT
    valueFrom: { resourceFieldRef: { resource: limits.memory, divisor: "1" } }
```

- **Memory**: set `GOMEMLIMIT` a little below the container's memory limit so the GC works harder before the kernel's OOM killer acts ([GC lesson](/learn/go/garbage-collector)). Many teams set it to about 90% of the limit.
- **CPU**: since Go 1.25, `GOMAXPROCS` follows the container's CPU limit automatically ([scheduler lesson](/learn/go/go-scheduler)). Many teams set no CPU limit at all, only a request, to avoid throttling.
- **Probes**: liveness trivial, readiness checking critical dependencies.
- A **Deployment** runs replicas, a **Service** load-balances them, **ConfigMaps** and **Secrets** supply configuration, and an **HPA** scales on load. **Helm** or **Kustomize** template it per environment.

Build one image and promote it from dev to staging to production; only configuration should differ.

## Without containers

A Go binary runs perfectly well under systemd: copy the file, run it as a dedicated user with `Restart=on-failure`, raise `LimitNOFILE`, and let journald collect the logs.

## Questions interviewers ask

- **Why are Go binaries easy to deploy?** A pure-Go build is one static file with no runtime dependencies.
- **What does `CGO_ENABLED=0` do?** Disables cgo, so `net` and `os/user` use pure-Go code and the binary is fully static and easy to cross-compile.
- **How do you embed a version in a binary?** `-ldflags "-X main.version=..."`; VCS details are already recorded and readable with `go version -m`.
- **Why might a Go service in a container never see SIGTERM?** A shell-form `ENTRYPOINT` makes the shell PID 1, and it doesn't forward signals.
- **What breaks in a `scratch` image?** HTTPS, without CA certificates, and time zones, without tzdata.
- **How do you build multi-architecture images efficiently?** Cross-compile with `GOARCH=$TARGETARCH` on the build platform instead of emulating.
- **What Go settings matter in Kubernetes?** `GOMEMLIMIT` below the memory limit; `GOMAXPROCS` is container-aware since Go 1.25.
- **What makes a build reproducible?** `-trimpath`, pinned dependencies in `go.sum`, and a pinned toolchain.
