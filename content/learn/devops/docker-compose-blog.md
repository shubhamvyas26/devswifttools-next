---
title: Docker Compose for local development
summary: >-
  Running a whole multi-service stack with one command: services, networks
  and volumes in compose.yaml, health checks and startup order, live code
  sync with watch, profiles, and where Compose stops being the right tool.
status: published
updated: '2026-12-11'
level: beginner
---

# Docker Compose for local development

A new developer's first week goes to setup: install the right Postgres version, Redis, a mail catcher and a queue, configure each, and debug why their local Postgres 14 behaves differently from production's 18. Six months later the team adds a `compose.yaml`, and onboarding becomes `git clone` and `docker compose up`.

**Docker Compose** describes a multi-container application in one file, so the whole stack starts, stops and resets with single commands, with the same versions for everyone.

## One file, the whole local stack

![Flowchart: compose.yaml defines api, built from ./api with watch syncing code; db, postgres:18 with a named volume and a healthcheck; and cache, valkey; services join a default network where they reach each other by name, such as db:5432](/diagrams/ops-compose/stack.svg)

```yaml
# compose.yaml
services:
  api:
    build: ./api
    ports: ["8080:8080"]
    environment:
      DATABASE_URL: postgres://app:app@db:5432/app
      REDIS_URL: redis://cache:6379
    depends_on:
      db: { condition: service_healthy }
    develop:
      watch:
        - action: sync
          path: ./api/src
          target: /app/src
        - action: rebuild
          path: ./api/package.json

  db:
    image: postgres:18
    environment: { POSTGRES_USER: app, POSTGRES_PASSWORD: app, POSTGRES_DB: app }
    volumes: [dbdata:/var/lib/postgresql]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 2s
      retries: 20

  cache:
    image: valkey/valkey:8

volumes:
  dbdata:
```

Key ideas:

- **Services** are containers built from a Dockerfile or pulled as images.
- Compose creates a **network** per project, and services reach each other **by service name**: the API connects to `db:5432`, not `localhost`. `localhost` inside a container means that container itself.
- **Named volumes** keep database data across restarts. `docker compose down -v` deletes them for a clean reset.
- Compose v2 is the `docker compose` command (with a space), and the old top-level `version:` field is obsolete.

## Started is not ready

![Flowchart: the db container starts; a healthcheck runs pg_isready every 2 seconds; once healthy, the api starts because of depends_on with condition service_healthy](/diagrams/ops-compose/health.svg)

`depends_on` alone only waits for a container to *start*, not for Postgres to accept connections. Add a **healthcheck** to the dependency and use `condition: service_healthy`, as above. Your application should still retry connections at startup, since dependencies can restart at any time in production too.

## Everyday workflow

- `docker compose up -d` starts everything in the background. `docker compose logs -f api` follows one service's logs.
- `docker compose exec db psql -U app` opens a shell in a running service.
- **`docker compose watch`** (or `up --watch`) syncs source changes into containers and rebuilds when dependency files change, giving fast feedback without bind-mounting the whole project.
- **Profiles** mark optional services (`profiles: [debug]` for an admin UI), started only with `--profile debug`.
- **Override files**: `compose.override.yaml` is merged automatically, which is handy for personal tweaks you don't commit. Use `env_file` or a `.env` file for local variables, and keep real secrets out of the repo.
- Use the same Compose file in CI to run integration tests against real services.

## Where Compose stops

Compose is ideal for local development, CI and simple single-host deployments. It doesn't schedule across machines, replace failed hosts, do rolling deploys across a fleet, or autoscale. For production at scale, use a container platform (Cloud Run, ECS, Fly.io) or Kubernetes, and keep Compose as the developer environment that mirrors it.

## Questions interviewers ask

- **What does Docker Compose do?** Defines and runs a multi-container application from one YAML file.
- **How do services talk to each other in Compose?** By service name over the project's network, such as `db:5432`.
- **Why does depends_on not guarantee the database is ready?** It waits for the container to start. Add a healthcheck and `condition: service_healthy`.
- **How do you keep data between restarts?** Named volumes. `down -v` removes them.
- **When would you not use Compose in production?** When you need multi-host scheduling, self-healing, rolling deploys or autoscaling.
