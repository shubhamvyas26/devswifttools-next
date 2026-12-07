---
title: The Go ecosystem
summary: >-
  The third-party libraries you'll meet in real Go code and how to choose
  between them: routers and frameworks, RPC, database tools, messaging,
  configuration, CLIs, testing and observability, the golang.org/x
  modules, and how to judge a dependency before adding it.
status: published
updated: '2026-12-06'
level: intermediate
---

# The Go ecosystem

A developer needs a function to convert strings to snake case. They find a popular "utilities" module, add it, and move on. A month later `govulncheck` flags a vulnerability in a YAML parser. Nobody on the team has heard of it: it came in through the utilities module, along with 30 other transitive dependencies, all for one ten-line function.

Go culture is to reach for the standard library first, and the standard library covers a lot: HTTP routing with methods and wildcards, structured logging, JSON, SQL, crypto, testing. When you do need a third-party library, the choice matters, because every dependency is code you'll have to keep updated. This lesson is a map of the libraries you'll meet, and how to choose.

## Choosing a dependency

Before adding one, check:

- **Maintained**: recent commits and releases, issues answered.
- **Widely used**: other serious projects depend on it.
- **Small footprint**: few transitive dependencies (`go mod graph`, or look at its `go.mod`).
- **Compatible licence.**
- **Clean `govulncheck` report.**
- **Needed at all**: if it saves ten lines, copy the ten lines.

![Flowchart: before adding a dependency, ask whether you need it at all, whether it is maintained and widely used, whether it has few transitive dependencies and a compatible licence, and whether govulncheck is clean; a no at any step means copy the few lines or look elsewhere](/diagrams/go/ecosystem.svg)

## Web and RPC

| Library | Choose it when |
|---|---|
| `net/http` | The default. Since Go 1.22 the router handles methods and path wildcards; enough for most services, with no dependencies. |
| **Chi** | You want route groups and sub-routers while staying 100% compatible with `net/http` handlers and middleware. The natural step up. |
| **Gin** | The most widely used framework: its own `Context`, binding and validation, a large middleware ecosystem. |
| **Echo** | Similar to Gin; handlers return `error`, with central error handling. |
| **Fiber** | Express-style API on `fasthttp`. Very fast, but incompatible with standard handlers and middleware, with limited HTTP/2. Think twice. |
| **gRPC** | Contract-first RPC between services ([gRPC lesson](/learn/go/grpc-protobuf)). |
| **Connect** | Protobuf RPC on `net/http` that speaks gRPC, gRPC-Web and plain HTTP/JSON from one handler, so browsers and `curl` can call it. |

## Data

| Library | Notes |
|---|---|
| **pgx** | The leading PostgreSQL driver: native protocol, `pgxpool`, batching, `COPY`. Standalone or under `database/sql`. |
| **sqlc** | Write SQL; get type-safe Go generated from it. A strong default. |
| **sqlx** | Small extensions to `database/sql`: scanning into structs, named parameters. |
| **GORM** | Full ORM. Productive for CRUD, but hides the SQL and relies on reflection; read the queries it generates. |
| **Ent** | Schema as code with generated type-safe query builders; good for graph-shaped data. |
| **go-redis** | The standard Redis client: pooling, pipelines, pub/sub, Cluster, streams. |
| **golang-migrate**, **Goose** | Versioned schema migrations. |
| Official drivers | MongoDB, Elasticsearch, and the AWS and Google Cloud SDKs, all context-aware and modular: import only the services you use. |

The [database packages lesson](/learn/go/database-packages) compares these in more depth.

## Messaging and background work

| Library | Notes |
|---|---|
| **franz-go** | Pure-Go Kafka client with transactions and modern protocol support. Often the best choice for new projects. |
| **confluent-kafka-go** | Wraps `librdkafka` through cgo: battle-tested and commercially supported, but needs cgo. |
| **kafka-go** | Pure Go with a simple API; fewer advanced features. |
| **amqp091-go** | The RabbitMQ team's client. You write your own reconnect logic. |
| **Asynq** | Redis-backed task queue with retries, scheduling, uniqueness and a web UI. |
| **robfig/cron** | Cron schedules inside a process. With several replicas, add leader election so each job runs once. |

## Application plumbing

| Need | Options |
|---|---|
| Logging | `log/slog` first. Zap and Zerolog for extreme throughput; both can sit behind `slog`. |
| Configuration | Environment variables parsed into a struct are often enough. `koanf` is a lighter alternative to the heavyweight **Viper**. |
| Validation | `go-playground/validator`, with struct tags such as `validate:"required,email"`. |
| Dependency injection | Wire by hand in `main`. **Wire** (code generation) or **Fx** (runtime container) only for very large graphs. |
| Resilience | `sony/gobreaker` for circuit breakers; `cenkalti/backoff` for backoff with jitter. |
| CLIs | `flag` for small tools; **Cobra** (used by `kubectl`, `docker`, `gh`) for commands and completion; `urfave/cli` as a simpler alternative. |
| Serialisation | `google.golang.org/protobuf`; MessagePack for schema-less binary. |

## Testing and observability

| Library | Notes |
|---|---|
| **go-cmp** | Readable diffs of complex values. |
| **Testify** | `assert` and `require`, suites, mocks. |
| **go.uber.org/mock** | Generated strict mocks (`mockgen`). |
| **Ginkgo + Gomega** | BDD-style specs, common around Kubernetes. |
| **testcontainers-go** | Real databases and brokers in Docker from tests. |
| **goleak** | Fails tests that leak goroutines. |
| **OpenTelemetry** | Traces, metrics and logs, with HTTP, gRPC and SQL instrumentation. |
| **Prometheus client_golang** | Metrics on `/metrics`. |

## The golang.org/x modules

Maintained by the Go team, but outside the Go 1 compatibility promise, so they can change:

| Module | Contents |
|---|---|
| `x/sync` | `errgroup`, `singleflight`, `semaphore` |
| `x/time/rate` | Token-bucket rate limiter |
| `x/crypto` | `bcrypt`, `argon2`, `ssh`, `acme/autocert`, `chacha20poly1305` |
| `x/net` | HTTP/2 internals, websocket helpers, `netutil` |
| `x/oauth2` | OAuth 2.0 client flows |
| `x/tools` | `gopls`, `goimports`, the analysis framework |
| `x/perf` | `benchstat` |
| `x/vuln` | `govulncheck` |
| `x/exp` | Experiments that may move into the standard library |

Several standard packages started here: `slices`, `maps`, `log/slog` and `crypto/hkdf` all began in `x/exp` or `x/crypto`. When one graduates, prefer the standard library version.

## Questions interviewers ask

- **Gin, Chi or the standard library?** The standard library for most services; Chi if you need groups and sub-routers while staying `net/http`-compatible; Gin when the team wants a full framework.
- **Why be cautious with Fiber?** It's built on `fasthttp`, so standard handlers and middleware don't work with it.
- **sqlc or GORM?** sqlc for type-safe code generated from real SQL; GORM for fast CRUD at the cost of hidden queries.
- **What's in `golang.org/x/sync`?** `errgroup`, `singleflight` and `semaphore`.
- **How do you evaluate a new dependency?** Maintenance, adoption, transitive dependencies, licence and `govulncheck`, and whether you need it at all.
- **What's the difference between the standard library and `golang.org/x`?** Both come from the Go team, but `x` modules aren't covered by the Go 1 compatibility promise.
