---
title: Kubernetes fundamentals
summary: >-
  What Kubernetes does and when you need it: pods, deployments, services and
  the Gateway API, the reconciliation loop, resource requests and limits,
  configuration and secrets, and the mistakes that cause most outages.
status: published
updated: '2026-12-11'
level: intermediate
---

# Kubernetes fundamentals

A service on Kubernetes keeps getting restarted at peak traffic. The pods are being **OOMKilled**: their memory limit is 512 MiB, and the JVM inside was sized for the whole node's memory. The team raises the limit and sets the JVM to size itself from the container's limit. The restarts stop.

Kubernetes runs containers across a fleet of machines and keeps them in the state you declare. It's powerful and has many moving parts, but a handful of objects and one central idea, reconciliation, explain most of what it does, and most of what goes wrong.

## The objects behind one web service

![Flowchart: a Gateway and HTTPRoute send api.example.com to a Service, which gives a stable name and IP and load-balances pods; a Deployment manages 3 replicas of image v42 with rolling updates; pods contain containers with requests, limits and probes](/diagrams/ops-k8s/objects.svg)

- **Pod**: one or more containers that run together on one node and share a network address. The unit of scheduling. Pods are disposable.
- **Deployment**: keeps N identical pods running from a template and performs rolling updates. **StatefulSet** is the variant for stable identities and storage, such as databases. **DaemonSet** runs one pod per node, for log agents. **Job** and **CronJob** run to completion.
- **Service**: a stable DNS name and virtual IP in front of a changing set of pods, selected by labels.
- **Gateway API** (with `HTTPRoute`): the modern way to route external HTTP traffic into services, replacing the older Ingress. The widely used community ingress-nginx controller is being retired, so new setups should use a Gateway API implementation.
- **ConfigMap** and **Secret**: configuration injected as environment variables or files. Secrets are only base64-encoded by default, so enable encryption at rest and consider External Secrets or a secrets-store driver backed by your cloud's secret manager.
- **Namespace**: a scope for names, access control and quotas.

## Controllers reconcile desired and actual state

![Flowchart: the desired state says replicas: 3; the actual state is 2 pods running because a node died; the controller loop compares, acts and repeats; it creates 1 pod, which the scheduler places on a healthy node](/diagrams/ops-k8s/reconcile.svg)

You declare **desired state** in YAML and submit it to the API server. **Controllers** watch the difference between desired and actual state and act to close it: start pods, replace failed ones, roll out a new version. The **scheduler** places pods on nodes with enough free resources. This loop is why Kubernetes self-heals, and why you change things by editing the declaration, ideally through Git, not by poking at pods.

## Requests, limits and probes

Most production problems come from these settings:

- **Requests** reserve CPU and memory, used for scheduling. Set them from observed usage.
- **Limits** cap usage. Exceeding a **memory** limit kills the container (OOMKilled). Exceeding a **CPU** limit throttles it, which shows up as latency. Many teams set memory limits equal to requests and leave CPU limits off, or high, to avoid throttling.
- Make runtimes **container-aware**: modern JVMs, Node and .NET read container limits. Go 1.25+ sets `GOMAXPROCS` from the CPU limit, and `GOMEMLIMIT` helps the garbage collector stay under memory limits.
- **Readiness, liveness and startup probes**: readiness controls traffic, liveness restarts stuck containers, startup gives slow starters time. A liveness probe that checks the database restarts every pod when the database blips. Keep it to the process itself.
- **PodDisruptionBudgets** and multiple replicas spread across zones keep the service up during node upgrades.
- **HorizontalPodAutoscaler** adds pods on CPU or custom metrics. KEDA scales on queue length and other events.

## When you need Kubernetes

It earns its complexity when you run many services, need portable deployment across clouds, or have a platform team to run it, and managed services (EKS, GKE, AKS) remove much of the burden. For a few services, a container platform such as Cloud Run, AWS App Runner or ECS on Fargate, Fly.io or Render gives you most of the benefits with far less to operate.

## Questions interviewers ask

- **What is a pod?** One or more co-located containers sharing network and storage, the smallest schedulable unit.
- **Deployment versus StatefulSet?** Interchangeable replicas versus pods with stable identities and persistent storage.
- **What does a Service do?** Gives a stable name and IP that load-balances across the matching pods.
- **What happens when a container exceeds its memory limit? Its CPU limit?** It's OOMKilled. It's throttled.
- **What is reconciliation?** Controllers continuously moving actual state towards declared desired state.
- **Why shouldn't a liveness probe check the database?** A database problem would restart every pod, making the outage worse.
