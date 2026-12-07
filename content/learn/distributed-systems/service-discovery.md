---
title: Service discovery
summary: >-
  How services find each other when instances come and go: DNS, service
  registries with health checks and leases, client-side versus server-side
  discovery, Kubernetes Services, and stale-entry pitfalls, with a runnable
  lease-based registry in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## The hard-coded IP address

An orders service called the inventory service at `10.0.3.17:8080`, written in a config file. It worked for months. Then inventory moved to autoscaling: instances started and stopped through the day, with new addresses each time. The first scale-in removed `10.0.3.17`, and every order failed until someone edited the config by hand.

In a dynamic system, addresses change constantly: autoscaling, deploys, crashed instances replaced, containers rescheduled to other machines. **Service discovery** answers "where are the healthy instances of service X right now?" automatically.

## The parts

- A **registry**: the up-to-date list of instances for each service. Examples include Consul, etcd, ZooKeeper, Eureka, and in Kubernetes, the API server's EndpointSlices.
- **Registration**: instances add themselves when they start (self-registration), or a platform adds them (the orchestrator registers each pod).
- **Health**: entries must disappear when an instance dies. Either the registry checks each instance (health checks), or each instance renews a **lease** with periodic heartbeats and is removed when the lease expires.
- **Lookup**: callers ask the registry, directly or through DNS or a proxy.

![Flowchart: inventory instances register with the registry, such as Consul, etcd or Kubernetes EndpointSlices, and renew a lease with heartbeats; a crashed instance stops renewing, its lease expires and it is removed; the orders service asks the registry where inventory is and calls a live instance](/diagrams/service-discovery/registry.svg)

## Client-side or server-side discovery

| | Client-side | Server-side |
|---|---|---|
| How | the caller queries the registry and picks an instance itself | the caller sends to a load balancer or proxy that knows the instances |
| Examples | Eureka with a client library, gRPC with xDS | AWS ALB, Kubernetes Service (kube-proxy), a service-mesh sidecar |
| Pros | no extra hop; caller can choose smartly (zone-aware, least-loaded) | callers stay simple and language-independent |
| Cons | needs a library in every language | an extra hop, and the proxy must scale and stay healthy |

A **service mesh** blends the two: each instance's sidecar proxy does client-side discovery and balancing, so application code just calls `http://inventory`; see [service mesh](/learn/distributed-systems/service-mesh).

## DNS-based discovery

DNS is the oldest registry. A service name resolves to the current instance addresses (A records), or to host and port pairs (SRV records). It works with every language and tool. Its weakness is **caching**: resolvers, operating systems and language runtimes cache answers, sometimes ignoring short TTLs, so callers can keep using removed addresses for minutes. Java's JVM, for instance, historically cached DNS indefinitely when a security manager was installed. Keep TTLs short and connection lifetimes bounded when relying on DNS.

## In Kubernetes

A **Service** gives a stable name and virtual IP (`inventory.shop.svc.cluster.local`) to a changing set of pods selected by label. The control plane keeps **EndpointSlices** listing the ready pods, using each pod's **readiness probe**, and kube-proxy (or an eBPF data plane such as Cilium) routes the virtual IP to them. A **headless** Service (no virtual IP) returns the pod addresses from DNS directly, for clients that want to choose themselves, such as database drivers.

## A lease-based registry

The registry below stores instances with a lease. Instances heartbeat to renew it; a lookup returns only instances whose lease hasn't expired, so a crashed instance drops out without anyone deregistering it. A clean shutdown deregisters at once. The clock is passed in. The tests register three instances with a 10-second lease, keep two heartbeating, and check the silent one disappears after its lease expires.


```go
package main

import (
	"fmt"
	"slices"
	"sync"
)

type Registry struct {
	mu      sync.Mutex
	leaseMs int64
	// service -> instance address -> lease expiry
	services map[string]map[string]int64
}

func NewRegistry(leaseMs int64) *Registry {
	return &Registry{leaseMs: leaseMs, services: map[string]map[string]int64{}}
}

// Heartbeat registers or renews an instance's lease.
func (r *Registry) Heartbeat(service, addr string, nowMs int64) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.services[service] == nil {
		r.services[service] = map[string]int64{}
	}
	r.services[service][addr] = nowMs + r.leaseMs
}

// Deregister removes an instance at once, on a clean shutdown.
func (r *Registry) Deregister(service, addr string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	delete(r.services[service], addr)
}

// Lookup returns the instances whose lease is still valid, sorted.
func (r *Registry) Lookup(service string, nowMs int64) []string {
	r.mu.Lock()
	defer r.mu.Unlock()
	var live []string
	for addr, expires := range r.services[service] {
		if nowMs < expires {
			live = append(live, addr)
		} else {
			delete(r.services[service], addr) // expired: the instance stopped heartbeating
		}
	}
	slices.Sort(live)
	return live
}

// --- tests ---
func main() {
	r := NewRegistry(10_000)
	for _, a := range []string{"10.0.1.5:8080", "10.0.2.9:8080", "10.0.3.17:8080"} {
		r.Heartbeat("inventory", a, 0)
	}
	if len(r.Lookup("inventory", 5_000)) != 3 {
		panic("all three are live")
	}
	r.Heartbeat("inventory", "10.0.1.5:8080", 8_000) // 10.0.3.17 has crashed and stays silent
	r.Heartbeat("inventory", "10.0.2.9:8080", 8_000)
	got := r.Lookup("inventory", 12_000)
	if fmt.Sprint(got) != "[10.0.1.5:8080 10.0.2.9:8080]" {
		panic(fmt.Sprint("the silent instance's lease expired: ", got))
	}
	r.Deregister("inventory", "10.0.2.9:8080")
	if fmt.Sprint(r.Lookup("inventory", 12_000)) != "[10.0.1.5:8080]" {
		panic("deregistered at once")
	}
	if len(r.Lookup("payments", 0)) != 0 {
		panic("an unknown service has no instances")
	}
	fmt.Println("ok")
}
```

```java
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Registry {
    private final long leaseMs;
    private final Map<String, Map<String, Long>> services = new HashMap<>(); // service -> address -> lease expiry

    Registry(long leaseMs) { this.leaseMs = leaseMs; }

    /** Registers or renews an instance's lease. */
    synchronized void heartbeat(String service, String addr, long nowMs) {
        services.computeIfAbsent(service, k -> new HashMap<>()).put(addr, nowMs + leaseMs);
    }

    /** Removes an instance at once, on a clean shutdown. */
    synchronized void deregister(String service, String addr) {
        services.getOrDefault(service, new HashMap<>()).remove(addr);
    }

    /** Returns the instances whose lease is still valid, sorted. */
    synchronized List<String> lookup(String service, long nowMs) {
        Map<String, Long> instances = services.getOrDefault(service, new HashMap<>());
        instances.values().removeIf(expires -> nowMs >= expires); // expired: stopped heartbeating
        return instances.keySet().stream().sorted().toList();
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Registry r = new Registry(10_000);
        for (String a : List.of("10.0.1.5:8080", "10.0.2.9:8080", "10.0.3.17:8080")) r.heartbeat("inventory", a, 0);
        if (r.lookup("inventory", 5_000).size() != 3) throw new RuntimeException("all three are live");
        r.heartbeat("inventory", "10.0.1.5:8080", 8_000); // 10.0.3.17 has crashed and stays silent
        r.heartbeat("inventory", "10.0.2.9:8080", 8_000);
        if (!r.lookup("inventory", 12_000).equals(List.of("10.0.1.5:8080", "10.0.2.9:8080"))) throw new RuntimeException("lease expiry");
        r.deregister("inventory", "10.0.2.9:8080");
        if (!r.lookup("inventory", 12_000).equals(List.of("10.0.1.5:8080"))) throw new RuntimeException("deregister");
        if (!r.lookup("payments", 0).isEmpty()) throw new RuntimeException("unknown service");
        System.out.println("ok");
    }
}
```

```python
import threading


class Registry:
    def __init__(self, lease_ms):
        self.lease_ms = lease_ms
        self.services = {}  # service -> address -> lease expiry
        self._lock = threading.Lock()

    def heartbeat(self, service, addr, now_ms):
        """Registers or renews an instance's lease."""
        with self._lock:
            self.services.setdefault(service, {})[addr] = now_ms + self.lease_ms

    def deregister(self, service, addr):
        """Removes an instance at once, on a clean shutdown."""
        with self._lock:
            self.services.get(service, {}).pop(addr, None)

    def lookup(self, service, now_ms):
        """Returns the instances whose lease is still valid, sorted."""
        with self._lock:
            instances = self.services.get(service, {})
            for addr in [a for a, expires in instances.items() if now_ms >= expires]:
                del instances[addr]  # expired: stopped heartbeating
            return sorted(instances)

# --- tests ---
r = Registry(10_000)
for a in ["10.0.1.5:8080", "10.0.2.9:8080", "10.0.3.17:8080"]:
    r.heartbeat("inventory", a, 0)
assert len(r.lookup("inventory", 5_000)) == 3
r.heartbeat("inventory", "10.0.1.5:8080", 8_000)  # 10.0.3.17 has crashed and stays silent
r.heartbeat("inventory", "10.0.2.9:8080", 8_000)
assert r.lookup("inventory", 12_000) == ["10.0.1.5:8080", "10.0.2.9:8080"]
r.deregister("inventory", "10.0.2.9:8080")
assert r.lookup("inventory", 12_000) == ["10.0.1.5:8080"]
assert r.lookup("payments", 0) == []
print("ok")
```

```javascript
class Registry {
  #services = new Map(); // service -> Map(address -> lease expiry)
  constructor(leaseMs) {
    this.leaseMs = leaseMs;
  }

  // Registers or renews an instance's lease.
  heartbeat(service, addr, nowMs) {
    if (!this.#services.has(service)) this.#services.set(service, new Map());
    this.#services.get(service).set(addr, nowMs + this.leaseMs);
  }

  // Removes an instance at once, on a clean shutdown.
  deregister(service, addr) {
    this.#services.get(service)?.delete(addr);
  }

  // Returns the instances whose lease is still valid, sorted.
  lookup(service, nowMs) {
    const instances = this.#services.get(service) ?? new Map();
    for (const [addr, expires] of instances) if (nowMs >= expires) instances.delete(addr); // stopped heartbeating
    return [...instances.keys()].sort();
  }
}

// --- tests ---
const r = new Registry(10_000);
for (const a of ['10.0.1.5:8080', '10.0.2.9:8080', '10.0.3.17:8080']) r.heartbeat('inventory', a, 0);
if (r.lookup('inventory', 5_000).length !== 3) throw new Error('all three are live');
r.heartbeat('inventory', '10.0.1.5:8080', 8_000); // 10.0.3.17 has crashed and stays silent
r.heartbeat('inventory', '10.0.2.9:8080', 8_000);
if (r.lookup('inventory', 12_000).join() !== '10.0.1.5:8080,10.0.2.9:8080') throw new Error('lease expiry');
r.deregister('inventory', '10.0.2.9:8080');
if (r.lookup('inventory', 12_000).join() !== '10.0.1.5:8080') throw new Error('deregister');
if (r.lookup('payments', 0).length !== 0) throw new Error('unknown service');
console.log('ok');
```

The lease length is a trade-off: short leases remove dead instances quickly but need frequent heartbeats and risk removing healthy instances during a brief network blip; long leases are cheap but leave dead entries longer. A common choice is heartbeats every few seconds and a lease of three missed heartbeats. Real registries run as a replicated cluster ([consensus](/learn/distributed-systems/consensus-algorithms) in Consul, etcd and ZooKeeper) so the registry itself isn't a single point of failure.

## Pitfalls

- **Stale entries.** Between an instance dying and its entry expiring, callers can still pick it. Callers need timeouts, retries on another instance, and passive health checking (ejecting an instance after consecutive errors, which Envoy calls outlier detection).
- **Registered before ready.** An instance that registers before its caches are warm or its database connections open gets traffic it can't serve. Register, or report ready, only after start-up completes.
- **No draining on shutdown.** Deregister first, wait for callers to notice, finish in-flight requests, then exit; otherwise every deploy causes errors.
- **Registry outage.** Clients should cache the last known list and keep using it if the registry is unreachable, rather than failing every call.
- **Zone-unaware picks.** Prefer instances in the caller's own zone to save latency and cross-zone transfer costs, falling back to other zones when local ones are unhealthy.

## Key takeaways

- Addresses change constantly; a registry tracks the healthy instances of each service.
- Health is kept by health checks or by leases renewed with heartbeats.
- Client-side discovery skips a hop; server-side discovery keeps clients simple; meshes do both.
- DNS works everywhere but caching makes it slow to notice changes.
- Register only when ready, drain on shutdown, and handle stale entries with timeouts and retries.

## Questions interviewers ask

- **What problem does service discovery solve?** Finding the current healthy instances of a service whose addresses keep changing.
- **Client-side or server-side discovery?** Client-side avoids a hop and allows smarter choices; server-side keeps clients simple and language-independent.
- **How does a registry know an instance has died?** Health checks fail, or its lease expires because heartbeats stopped.
- **What's the problem with DNS for discovery?** Caching at many layers means removed instances keep getting traffic.
- **How does Kubernetes do it?** A Service gives a stable name; EndpointSlices list ready pods; kube-proxy or eBPF routes to them.
- **What if the registry is down?** Clients keep using their cached list; the registry itself runs replicated with consensus.
