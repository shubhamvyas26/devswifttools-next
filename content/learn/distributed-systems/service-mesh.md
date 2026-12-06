---
title: Service mesh
summary: >-
  Move retries, timeouts, mutual TLS, traffic splitting and telemetry out
  of every service and into a shared layer of proxies: sidecars and
  ambient mode, the control plane, what a mesh costs, and a runnable
  version of Envoy-style outlier detection in four languages.
status: published
updated: '2026-12-07'
level: advanced
---
## The same library, five languages, three versions

A company's services were written in Go, Java, Python and Node. Each team had implemented retries, timeouts, circuit breaking, TLS between services and request metrics, each in its own library, with different defaults and different bugs. A security review asked a simple question, "is every service-to-service call encrypted and authenticated?", and nobody could answer it without reading forty codebases.

A **service mesh** moves that networking behaviour out of application code into a layer of proxies that every call passes through, configured centrally. The application makes a plain call to `http://inventory`; the mesh handles discovery, load balancing, retries, timeouts, encryption, identity and telemetry, the same way for every language.

## How it works

```text
              control plane (Istio istiod, Linkerd control plane)
              certificates · routing rules · service discovery
                 │ pushes config to every proxy (xDS)
     ┌───────────┴─────────────┐
┌────▼─────────────┐     ┌─────▼────────────┐
│ orders  ──▶ proxy │═mTLS═▶│ proxy ──▶ inventory │
└──────────────────┘     └──────────────────┘
   data plane: every call goes app → local proxy → remote proxy → app
```

- The **data plane** is the proxies. Istio uses **Envoy**; Linkerd uses its own lightweight Rust proxy.
- The **control plane** tells proxies about services and endpoints, routing rules and policies, and issues each workload a certificate. Envoy's configuration API, **xDS**, has become a standard that gRPC clients can also speak directly (proxyless mesh).

### Sidecars and ambient mode

Classically, every pod gets a **sidecar** proxy container, and traffic in and out of the pod is redirected through it. That's simple to reason about, but costs CPU and memory per pod, adds two proxy hops per call, and means upgrading the proxy restarts every pod.

**Istio ambient mode** (generally available since Istio 1.24, 2024) removes sidecars: a per-node proxy (ztunnel) handles mTLS and basic telemetry, and an optional shared **waypoint** proxy handles layer-7 features like retries and traffic splitting only for services that need them. Cilium offers a similar sidecar-free mesh using eBPF in the kernel. These cut resource use substantially; sidecars remain the most widely deployed and best understood option.

## What a mesh gives you

| Feature | What it does |
|---|---|
| Mutual TLS | encrypts every call and proves both sides' identity with automatically rotated certificates (SPIFFE IDs) |
| Authorization policy | "only `orders` may call `payments` on `POST /charge`", enforced by the proxy |
| Retries and timeouts | per route, consistent across languages; see [retries](/learn/distributed-systems/retry-strategies) |
| Load balancing | least-request (power of two choices), zone-aware; see [load balancing](/learn/distributed-systems/load-balancing) |
| Outlier detection | temporarily ejects instances that keep failing |
| Traffic splitting | send 5% to v2 for a [canary](/learn/distributed-systems/deployment-strategies), mirror traffic, route by header |
| Fault injection | add delays or errors for [chaos experiments](/learn/distributed-systems/chaos-engineering) |
| Telemetry | golden-signal metrics and trace spans for every call without code changes (apps must still forward trace headers) |

## Outlier detection

**Outlier detection** is passive health checking: the proxy watches real responses, and an instance that returns several consecutive 5xx errors is **ejected** from load balancing for a while. Each time the same instance is ejected again, it stays out longer. A cap on the share of instances that can be ejected stops the mesh from ejecting everything when the real problem is downstream of all of them.

The code follows Envoy's rules in simplified form: eject after 5 consecutive failures for 30 seconds multiplied by the number of times this instance has been ejected, and never eject more than half the instances. The tests show an ejection, a host whose success resets its count, the 50% cap holding, and a second ejection lasting twice as long.


```go
package main

import (
	"fmt"
	"slices"
)

type Outlier struct {
	hosts        []string
	consecutive  int
	baseEjectMs  int64
	maxEjectPct  int
	fails        map[string]int
	times        map[string]int64 // how often each host has been ejected
	ejectedUntil map[string]int64
}

func NewOutlier(hosts []string) *Outlier {
	return &Outlier{hosts: hosts, consecutive: 5, baseEjectMs: 30_000, maxEjectPct: 50,
		fails: map[string]int{}, times: map[string]int64{}, ejectedUntil: map[string]int64{}}
}

func (o *Outlier) ejected(nowMs int64) int {
	n := 0
	for _, h := range o.hosts {
		if o.ejectedUntil[h] > nowMs {
			n++
		}
	}
	return n
}

// Record notes one response from host; 5xx responses count as failures.
func (o *Outlier) Record(host string, ok bool, nowMs int64) {
	if ok {
		o.fails[host] = 0
		return
	}
	o.fails[host]++
	if o.fails[host] < o.consecutive || o.ejectedUntil[host] > nowMs {
		return
	}
	if (o.ejected(nowMs)+1)*100 > len(o.hosts)*o.maxEjectPct {
		return // ejecting this one would pass the cap
	}
	o.times[host]++
	o.ejectedUntil[host] = nowMs + o.baseEjectMs*o.times[host]
	o.fails[host] = 0
}

// Healthy lists the hosts load balancing may use now.
func (o *Outlier) Healthy(nowMs int64) []string {
	return slices.DeleteFunc(slices.Clone(o.hosts), func(h string) bool { return o.ejectedUntil[h] > nowMs })
}

// --- tests ---
func main() {
	o := NewOutlier([]string{"a", "b", "c", "d"})
	for range 5 {
		o.Record("a", false, 0)
	}
	for range 4 {
		o.Record("b", false, 0)
	}
	o.Record("b", true, 0) // a success resets b's count
	o.Record("b", false, 0)
	if fmt.Sprint(o.Healthy(1_000)) != "[b c d]" {
		panic(fmt.Sprint(o.Healthy(1_000)))
	}
	for range 5 {
		o.Record("c", false, 1_000)
		o.Record("d", false, 1_000)
	}
	if fmt.Sprint(o.Healthy(2_000)) != "[b d]" {
		panic(fmt.Sprint("at most half may be ejected: ", o.Healthy(2_000)))
	}
	if fmt.Sprint(o.Healthy(30_000)) != "[a b d]" {
		panic("a returns after 30 s")
	}
	for range 5 {
		o.Record("a", false, 40_000)
	}
	if slices.Contains(o.Healthy(99_000), "a") || !slices.Contains(o.Healthy(100_000), "a") {
		panic("the second ejection lasts 60 s")
	}
	fmt.Println("ok")
}
```

```java
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Outlier {
    private final List<String> hosts;
    private final int consecutive = 5, maxEjectPct = 50;
    private final long baseEjectMs = 30_000;
    private final Map<String, Integer> fails = new HashMap<>();
    private final Map<String, Long> times = new HashMap<>(), ejectedUntil = new HashMap<>();

    Outlier(List<String> hosts) { this.hosts = hosts; }

    private boolean isEjected(String h, long nowMs) { return ejectedUntil.getOrDefault(h, 0L) > nowMs; }

    /** Notes one response from host; 5xx responses count as failures. */
    synchronized void record(String host, boolean ok, long nowMs) {
        if (ok) {
            fails.put(host, 0);
            return;
        }
        int f = fails.merge(host, 1, Integer::sum);
        if (f < consecutive || isEjected(host, nowMs)) return;
        long ejected = hosts.stream().filter(h -> isEjected(h, nowMs)).count();
        if ((ejected + 1) * 100 > (long) hosts.size() * maxEjectPct) return; // would pass the cap
        long t = times.merge(host, 1L, Long::sum);
        ejectedUntil.put(host, nowMs + baseEjectMs * t);
        fails.put(host, 0);
    }

    /** The hosts load balancing may use now. */
    synchronized List<String> healthy(long nowMs) {
        return hosts.stream().filter(h -> !isEjected(h, nowMs)).toList();
    }
}

// --- tests ---
class Main {
    static void check(boolean c, String what) { if (!c) throw new RuntimeException(what); }

    public static void main(String[] args) {
        Outlier o = new Outlier(List.of("a", "b", "c", "d"));
        for (int i = 0; i < 5; i++) o.record("a", false, 0);
        for (int i = 0; i < 4; i++) o.record("b", false, 0);
        o.record("b", true, 0); // a success resets b's count
        o.record("b", false, 0);
        check(o.healthy(1_000).equals(List.of("b", "c", "d")), "a is ejected");
        for (int i = 0; i < 5; i++) {
            o.record("c", false, 1_000);
            o.record("d", false, 1_000);
        }
        check(o.healthy(2_000).equals(List.of("b", "d")), "at most half may be ejected");
        check(o.healthy(30_000).equals(List.of("a", "b", "d")), "a returns after 30 s");
        for (int i = 0; i < 5; i++) o.record("a", false, 40_000);
        check(!o.healthy(99_000).contains("a") && o.healthy(100_000).contains("a"), "the second ejection lasts 60 s");
        System.out.println("ok");
    }
}
```

```python
class Outlier:
    def __init__(self, hosts, consecutive=5, base_eject_ms=30_000, max_eject_pct=50):
        self.hosts = hosts
        self.consecutive, self.base_eject_ms, self.max_eject_pct = consecutive, base_eject_ms, max_eject_pct
        self.fails, self.times, self.ejected_until = {}, {}, {}

    def _ejected(self, host, now_ms):
        return self.ejected_until.get(host, 0) > now_ms

    def record(self, host, ok, now_ms):
        """Notes one response from host; 5xx responses count as failures."""
        if ok:
            self.fails[host] = 0
            return
        self.fails[host] = self.fails.get(host, 0) + 1
        if self.fails[host] < self.consecutive or self._ejected(host, now_ms):
            return
        ejected = sum(self._ejected(h, now_ms) for h in self.hosts)
        if (ejected + 1) * 100 > len(self.hosts) * self.max_eject_pct:
            return  # would pass the cap
        self.times[host] = self.times.get(host, 0) + 1
        self.ejected_until[host] = now_ms + self.base_eject_ms * self.times[host]
        self.fails[host] = 0

    def healthy(self, now_ms):
        """The hosts load balancing may use now."""
        return [h for h in self.hosts if not self._ejected(h, now_ms)]

# --- tests ---
o = Outlier(["a", "b", "c", "d"])
for _ in range(5):
    o.record("a", False, 0)
for _ in range(4):
    o.record("b", False, 0)
o.record("b", True, 0)  # a success resets b's count
o.record("b", False, 0)
assert o.healthy(1_000) == ["b", "c", "d"]
for _ in range(5):
    o.record("c", False, 1_000)
    o.record("d", False, 1_000)
assert o.healthy(2_000) == ["b", "d"], "at most half may be ejected"
assert o.healthy(30_000) == ["a", "b", "d"], "a returns after 30 s"
for _ in range(5):
    o.record("a", False, 40_000)
assert "a" not in o.healthy(99_000) and "a" in o.healthy(100_000), "the second ejection lasts 60 s"
print("ok")
```

```javascript
class Outlier {
  #fails = new Map();
  #times = new Map();
  #ejectedUntil = new Map();
  constructor(hosts, { consecutive = 5, baseEjectMs = 30_000, maxEjectPct = 50 } = {}) {
    Object.assign(this, { hosts, consecutive, baseEjectMs, maxEjectPct });
  }

  #isEjected(h, nowMs) {
    return (this.#ejectedUntil.get(h) ?? 0) > nowMs;
  }

  // Notes one response from host; 5xx responses count as failures.
  record(host, ok, nowMs) {
    if (ok) return void this.#fails.set(host, 0);
    const f = (this.#fails.get(host) ?? 0) + 1;
    this.#fails.set(host, f);
    if (f < this.consecutive || this.#isEjected(host, nowMs)) return;
    const ejected = this.hosts.filter((h) => this.#isEjected(h, nowMs)).length;
    if ((ejected + 1) * 100 > this.hosts.length * this.maxEjectPct) return; // would pass the cap
    const t = (this.#times.get(host) ?? 0) + 1;
    this.#times.set(host, t);
    this.#ejectedUntil.set(host, nowMs + this.baseEjectMs * t);
    this.#fails.set(host, 0);
  }

  // The hosts load balancing may use now.
  healthy(nowMs) {
    return this.hosts.filter((h) => !this.#isEjected(h, nowMs));
  }
}

// --- tests ---
const o = new Outlier(['a', 'b', 'c', 'd']);
for (let i = 0; i < 5; i++) o.record('a', false, 0);
for (let i = 0; i < 4; i++) o.record('b', false, 0);
o.record('b', true, 0); // a success resets b's count
o.record('b', false, 0);
if (o.healthy(1_000).join() !== 'b,c,d') throw new Error('a is ejected');
for (let i = 0; i < 5; i++) {
  o.record('c', false, 1_000);
  o.record('d', false, 1_000);
}
if (o.healthy(2_000).join() !== 'b,d') throw new Error('at most half may be ejected');
if (o.healthy(30_000).join() !== 'a,b,d') throw new Error('a returns after 30 s');
for (let i = 0; i < 5; i++) o.record('a', false, 40_000);
if (o.healthy(99_000).includes('a') || !o.healthy(100_000).includes('a')) throw new Error('second ejection lasts 60 s');
console.log('ok');
```

In Istio this is a few lines of a `DestinationRule` (`outlierDetection: consecutive5xxErrors: 5, baseEjectionTime: 30s, maxEjectionPercent: 50`); Envoy also has success-rate and latency-based variants.

## What a mesh costs

- **Latency**: each proxy hop adds a little, typically well under a millisecond at p50 but more at the tail; sidecars add two hops per call.
- **Resources**: a sidecar per pod adds up across thousands of pods; ambient mode reduces this.
- **Operational complexity**: another critical system to upgrade, debug and understand. When calls fail, you now ask whether it's the app, the proxy or the policy.
- **Not everything is covered**: apps must still forward trace headers, and calls to databases and external APIs may bypass the mesh's layer-7 features.

A mesh pays off with many services, several languages, and requirements like mTLS everywhere or fine-grained traffic control. With a handful of services in one language, a good shared library and your platform's load balancer are often enough.

## Key takeaways

- A mesh moves retries, timeouts, mTLS, routing and telemetry from app code into proxies configured by a control plane.
- Sidecars are the classic model; ambient (per-node) and eBPF meshes cut the cost.
- Outlier detection ejects instances that keep failing, with growing ejection times and a cap.
- The costs are latency, resources and operational complexity; adopt one when the number of services and languages justifies it.

## Questions interviewers ask

- **What is a service mesh?** A layer of proxies, managed by a control plane, that handles service-to-service networking for every service.
- **Data plane versus control plane?** The data plane proxies carry traffic; the control plane configures them and issues certificates.
- **What does mTLS give you in a mesh?** Encryption and verified identity for both sides of every call, with automatic certificate rotation.
- **What is outlier detection?** Ejecting an instance from load balancing after consecutive errors, for a growing time, with a cap on how many are ejected.
- **What are the downsides of sidecars?** Extra latency and resources per pod, and restarting pods to upgrade the proxy.
- **When is a mesh not worth it?** With few services in one language and no strict mTLS or traffic-control needs.
