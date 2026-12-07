---
title: Service discovery
summary: >-
  How services find each other when instances come and go every few
  minutes: service registries, self- and third-party registration,
  client-side versus server-side discovery, DNS-based discovery in
  Kubernetes, and service meshes.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Addresses that don't last

Kubernetes' documentation explains why services can't be found by a fixed address: "Kubernetes Pods are created and destroyed to match the desired state of your cluster. Pods are ephemeral resources (you should not expect that an individual Pod is reliable and durable). Each Pod gets its own IP address" ([Kubernetes docs](https://kubernetes.io/docs/concepts/services-networking/service/)). The set of instances running a service now may be different from the set a moment later.

In a monolith, parts of the application call each other with ordinary function calls. In a microservices system running in virtual machines or containers, the number of instances of each service, and where they are, changes all the time, with autoscaling, deployments and failures. A service can't keep a list of addresses in a config file; it needs to find the others by name, as they are right now. Service discovery is how services find each other on a network.

## The registry

At the centre is a **service registry**: a database of which instances of each service are running right now and where. It must itself be highly available and current, which is why registries are built on consensus clusters: etcd, Consul, ZooKeeper, or Eureka, which deliberately favours availability.

### Getting into the registry

- **Self-registration:** each instance registers itself on start-up, sends heartbeats to renew a lease, and deregisters on shutdown. If heartbeats stop, the lease expires and the registry drops it. Simple, but every service needs the registry client.
- **Third-party registration:** the platform registers instances for you, by watching the scheduler. Kubernetes does this: when a pod becomes ready, it's added to its service's endpoints automatically. Services need no registry code.

## Finding an instance

![Two flowcharts: in client-side discovery, the order service asks the registry for inventory instances, gets a list of three addresses, and picks one itself to call directly; in server-side discovery, the order service calls a load balancer at a stable name, and the load balancer, which watches the registry, forwards the call to a healthy instance](/diagrams/prep/service-discovery/discovery-modes.svg)

| | Client-side | Server-side |
|---|---|---|
| Who picks the instance | The caller, using a library | A load balancer or proxy |
| Extra network hop | No | Yes |
| Smart routing | Caller can pick by latency or zone | In the load balancer |
| Language support | A client library per language | Nothing in the caller |
| Examples | Netflix Eureka with Ribbon, gRPC client-side balancing | AWS ALB, Kubernetes Services, a service mesh |

## DNS-based discovery

The simplest discovery is a name that DNS resolves to current instances. Kubernetes gives each service a stable name (`inventory.shop.svc.cluster.local`) and a virtual IP, and routes connections to ready pods. Consul answers DNS queries too. The usual DNS caveats apply: clients that cache an answer for too long keep calling instances that are gone; see [DNS](/learn/system-design/dns).

## Health matters as much as location

Discovery is useless if it returns dead instances. Combine it with:

- **readiness checks**, so an instance receives traffic only once it can serve (connections open, caches warm);
- **liveness checks**, so stuck instances get restarted;
- **graceful shutdown**: deregister first, wait for in-flight requests to finish, then exit.

## Service meshes

As the number of services grows, every call needs discovery, load balancing, retries, timeouts, encryption and metrics. A **service mesh** (Istio, Linkerd, Consul Connect) puts a small proxy, usually Envoy, next to every service instance. The proxies get the current instance list from a control plane and handle all of that for each call, so application code just calls a name. The cost is an extra hop per call and significant operational complexity; it pays off with dozens of services across several languages. The [service discovery deep dive](/learn/distributed-systems/service-discovery) has a runnable lease registry, and the [service mesh deep dive](/learn/distributed-systems/service-mesh) covers meshes in detail.

## Examples

- [etcd](https://etcd.io/)
- [Consul](https://developer.hashicorp.com/consul)
- [Apache ZooKeeper](https://zookeeper.apache.org/)
- Kubernetes Services and DNS, built into the platform

A correction: Apache Thrift often appears in lists like this one, but it's an RPC framework for calling services, not a tool for discovering them.

## Questions interviewers ask

1. **Why do microservices need service discovery?** Instances start, stop and move constantly, so their addresses can't be configured statically.
2. **Client-side or server-side discovery?** Client-side saves a hop and allows smarter routing but needs a library per language; server-side keeps callers simple at the cost of a hop.
3. **What happens if an instance crashes without deregistering?** Its lease expires when heartbeats stop, and health checks remove it from rotation.
4. **How does Kubernetes do discovery?** Services get stable DNS names and virtual IPs, and the platform keeps their endpoints in sync with ready pods.
5. **What does a service mesh add?** A proxy beside each service that handles discovery, load balancing, retries, mTLS and metrics without code changes.

## Sources

- Kubernetes, [Service](https://kubernetes.io/docs/concepts/services-networking/service/)
