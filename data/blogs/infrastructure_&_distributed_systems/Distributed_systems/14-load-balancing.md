---
title: "Load Balancing Strategies"
description: "Round robin, least connections, consistent hashing, health checks, and global traffic distribution."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate"
tags: ["load-balancing", "traffic-management", "high-availability"]
date: "2024-02-14"
author: "DevSwiftTools"
readtime: "50"
---

# Module 14: Load Balancing

---

## 🔥 The Problem

You have 10 backend servers behind a load balancer. One of them is significantly slower than the others it's running on degraded hardware and responds in 500ms instead of 50ms. With round-robin load balancing, this slow server gets 10% of all requests. But because it holds requests 10x longer, it accumulates connections. Soon, this one server is handling 50% of all active connections while 9 healthy servers sit mostly idle. Response times spike. Users complain. Your monitoring shows "all servers healthy."

This is the **load balancing problem** distributing work across servers so that no single server becomes a bottleneck, while handling failures gracefully and maintaining low latency.

**The challenge has several dimensions:**

1. **Fair distribution**: Not just equal requests, but equal load (considering that requests vary in cost)

2. **Health awareness**: Detecting and avoiding failed or degraded servers

3. **Session affinity**: When stateful applications need requests from the same user to hit the same server

4. **Geographic distribution**: Routing users to nearby servers for lower latency

5. **Protocol handling**: Different strategies for HTTP vs WebSocket vs gRPC vs raw TCP

**Real failures we've seen:**

- A load balancer kept sending traffic to a "healthy" server that was returning 200 OK but with empty responses. Health checks passed; users got broken pages.

- Sticky sessions caused one server to accumulate all traffic from a large corporate NAT, overwhelming it while others idled.

- A misconfigured health check interval (100ms) generated so much traffic that it contributed 30% of server load.

- During a deployment, the load balancer didn't wait for connection draining. In-flight requests were terminated mid-transaction.

- Round-robin to heterogeneous servers (some 4-core, some 16-core) created persistent hot spots.

**The numbers that matter:**

For a web application serving 10,000 requests/second:
- Even 1% misdirected to a failed server = 100 failed requests/second
- A 10ms latency improvement from better routing = 100 seconds saved per second
- A single server with 2x normal latency can increase overall p99 by 10x

---

## 💡 Inspiration

Load balancing has evolved from simple hardware appliances to sophisticated software-defined systems.

**Hardware load balancers (1990s-2000s)**: F5 Networks, Citrix NetScaler, and others built dedicated hardware appliances. These were expensive ($100K+), required specialized knowledge, and were single points of failure. But they were fast purpose-built silicon could handle millions of connections.

**Software load balancers (2000s)**: HAProxy (2000) and nginx (2004) proved that commodity hardware could match dedicated appliances at a fraction of the cost. They became the standard for web-scale companies.

**Layer 4 vs Layer 7 distinction**: L4 load balancers work at the TCP/UDP layer they see IP addresses and ports but not HTTP content. L7 load balancers understand HTTP they can route based on URLs, headers, and cookies. The tradeoff is speed vs intelligence.

**The Power of Two Choices (2001)**: Mitzenmacher's research showed that instead of tracking exact load on all servers (expensive), picking two random servers and choosing the less loaded one achieves near-optimal distribution with minimal overhead. This simple algorithm powers many modern load balancers.

**Service meshes (2016+)**: Istio, Linkerd, and others moved load balancing into the network fabric. Every service instance runs a sidecar proxy that handles load balancing, making it consistent across all services without centralized configuration.

**Cloud-native load balancing**: AWS ALB/NLB, Google Cloud Load Balancing, and Azure Load Balancer offer managed load balancers that scale automatically. You no longer provision capacity the cloud handles it.

**Client-side load balancing**: gRPC and modern service-to-service frameworks implement load balancing in the client. Instead of going through a central load balancer, clients directly choose which backend to call. This eliminates a hop and scales with the number of clients.

The evolution shows a shift from centralized, expensive, hardware-based solutions to distributed, software-defined, and often client-side load balancing.

---

## 🛠️ The Solution (Overview)

Load balancing requires decisions at multiple levels: which algorithm to use, at which network layer to operate, how to detect failures, and how to handle global traffic.

**Load Balancing Algorithms:**

| Algorithm | How It Works | Best For |
|-----------|--------------|----------|
| Round Robin | Rotate through servers sequentially | Equal servers, uniform requests |
| Weighted Round Robin | Some servers get more requests | Heterogeneous servers |
| Least Connections | Send to server with fewest active connections | Long-running connections |
| Least Response Time | Send to fastest responding server | Latency-sensitive workloads |
| IP Hash | Same client IP always goes to same server | Sticky sessions without cookies |
| Random | Pick a server randomly | Simple, surprisingly effective |
| Power of Two Choices | Pick two random, choose less loaded | Best balance of simplicity and efficiency |

**Network Layer Choice:**

| Layer | Sees | Speed | Use Case |
|-------|------|-------|----------|
| L4 (TCP/UDP) | IP, port | Very fast | Databases, gaming, raw TCP |
| L7 (HTTP) | URL, headers, cookies | Slower | Web apps, APIs, content routing |

**Health Check Types:**

| Type | Checks | Use When |
|------|--------|----------|
| TCP | Can connect to port? | Basic connectivity |
| HTTP | Returns 2xx? | Web servers |
| Deep | Can reach dependencies? | Full application health |

**Global vs Regional:**

| Scope | Mechanism | Example |
|-------|-----------|---------|
| Regional | Load balancer instance | AWS ALB |
| Global | DNS-based routing | AWS Route 53, Cloudflare |

---

## 🔍 Detailed Explanation

### Layer 4 vs Layer 7 Load Balancing

Understanding the OSI layer distinction is fundamental to choosing the right load balancer.

```
┌─────────────────────────────────────────────────────────────────┐
│                    LAYER 4 vs LAYER 7                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  LAYER 4 (Transport Layer):                                     │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ What it sees:                                         │     │
│  │   • Source/destination IP addresses                   │     │
│  │   • Source/destination ports                          │     │
│  │   • TCP or UDP protocol                               │     │
│  │                                                       │     │
│  │ What it CANNOT see:                                   │     │
│  │   • HTTP method (GET/POST)                            │     │
│  │   • URL paths                                         │     │
│  │   • HTTP headers                                      │     │
│  │   • Cookies                                           │     │
│  │   • Request body                                      │     │
│  │                                                       │     │
│  │ Pros:                                                 │     │
│  │   • Very fast (no packet inspection)                  │     │
│  │   • Protocol agnostic (works with anything)           │     │
│  │   • Lower latency (~100μs)                            │     │
│  │                                                       │     │
│  │ Cons:                                                 │     │
│  │   • No content-based routing                          │     │
│  │   • No request-level health checks                    │     │
│  │   • Can't modify requests/responses                   │     │
│  │                                                       │     │
│  │ Examples: AWS NLB, HAProxy (TCP mode), IPVS           │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  LAYER 7 (Application Layer):                                   │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ What it sees:                                         │     │
│  │   • Everything L4 sees, plus:                         │     │
│  │   • Full HTTP request/response                        │     │
│  │   • URLs, headers, cookies, body                      │     │
│  │   • TLS termination (can decrypt HTTPS)               │     │
│  │                                                       │     │
│  │ Capabilities:                                         │     │
│  │   • Route /api/* to API servers                       │     │
│  │   • Route /static/* to CDN                            │     │
│  │   • A/B testing based on headers                      │     │
│  │   • Add/modify headers                                │     │
│  │   • Rate limiting per endpoint                        │     │
│  │                                                       │     │
│  │ Pros:                                                 │     │
│  │   • Intelligent routing                               │     │
│  │   • SSL termination                                   │     │
│  │   • Request manipulation                              │     │
│  │   • WebSocket support                                 │     │
│  │                                                       │     │
│  │ Cons:                                                 │     │
│  │   • Higher latency (~1-5ms)                           │     │
│  │   • More resource intensive                           │     │
│  │   • HTTP/HTTPS only                                   │     │
│  │                                                       │     │
│  │ Examples: AWS ALB, nginx, HAProxy (HTTP mode)         │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Decision Tree:                                                 │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Need content-based routing? ──Yes──► Use L7          │     │
│  │         │                                             │     │
│  │        No                                             │     │
│  │         │                                             │     │
│  │ Need SSL termination? ──Yes──► Use L7                │     │
│  │         │                                             │     │
│  │        No                                             │     │
│  │         │                                             │     │
│  │ Non-HTTP protocol (DB, game)? ──Yes──► Use L4        │     │
│  │         │                                             │     │
│  │        No                                             │     │
│  │         │                                             │     │
│  │ Performance critical? ──Yes──► Use L4                │     │
│  │         │                                             │     │
│  │        No                                             │     │
│  │         ▼                                             │     │
│  │      Use L7 (more features)                           │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Load Balancing Algorithms

Each algorithm has different characteristics. The choice depends on your workload.

```
┌─────────────────────────────────────────────────────────────────┐
│               LOAD BALANCING ALGORITHMS                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. ROUND ROBIN                                                 │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Request 1 → Server A                                  │     │
│  │ Request 2 → Server B                                  │     │
│  │ Request 3 → Server C                                  │     │
│  │ Request 4 → Server A (back to start)                  │     │
│  │                                                       │     │
│  │ Pros: Dead simple, perfectly fair by request count    │     │
│  │ Cons: Ignores server capacity and current load        │     │
│  │       A slow server accumulates connections           │     │
│  │                                                       │     │
│  │ Best for: Identical servers, uniform request costs    │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  2. WEIGHTED ROUND ROBIN                                        │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Server A (weight=5): gets 5 of every 8 requests       │     │
│  │ Server B (weight=2): gets 2 of every 8 requests       │     │
│  │ Server C (weight=1): gets 1 of every 8 requests       │     │
│  │                                                       │     │
│  │ Use when: Servers have different capacities           │     │
│  │ Example: 16-core and 4-core machines in same pool    │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  3. LEAST CONNECTIONS                                           │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Current state:                                        │     │
│  │   Server A: 10 active connections                     │     │
│  │   Server B: 25 active connections                     │     │
│  │   Server C: 30 active connections                     │     │
│  │                                                       │     │
│  │ Next request → Server A (fewest connections)         │     │
│  │                                                       │     │
│  │ Use when: Request durations vary significantly        │     │
│  │ Example: Some requests take 10ms, others take 10s    │     │
│  │                                                       │     │
│  │ Note: Naturally handles slow servers (they           │     │
│  │       accumulate connections, get less traffic)       │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  4. LEAST RESPONSE TIME                                         │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Server A: 50ms average response time                  │     │
│  │ Server B: 100ms average response time                 │     │
│  │ Server C: 150ms average response time                 │     │
│  │                                                       │     │
│  │ Next request → Server A (fastest)                    │     │
│  │                                                       │     │
│  │ Use when: Latency is the primary concern              │     │
│  │ Note: Requires measuring response times continuously  │     │
│  │       Often combined with connection count            │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  5. IP HASH (Source Hash)                                       │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ server_index = hash(client_ip) % num_servers         │     │
│  │                                                       │     │
│  │ Same client IP → always same server                  │     │
│  │                                                       │     │
│  │ Use when: Need sticky sessions without cookies        │     │
│  │ Warning: NAT can funnel many users to one IP         │     │
│  │          Corporate proxies break this assumption      │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  6. POWER OF TWO CHOICES (P2C)                                  │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ 1. Randomly pick two servers                          │     │
│  │ 2. Choose the one with fewer connections              │     │
│  │                                                       │     │
│  │ Why it works:                                         │     │
│  │ - Random avoids coordination overhead                 │     │
│  │ - Comparing two gives exponential improvement         │     │
│  │   over pure random                                    │     │
│  │                                                       │     │
│  │ Math: Max load goes from O(log n / log log n)         │     │
│  │       to O(log log n) with just two choices!          │     │
│  │                                                       │     │
│  │ Used by: Envoy, many service meshes                   │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Algorithm Implementation:**

```go
package loadbalancer

import (
    "hash/fnv"
    "math/rand"
    "sync"
    "sync/atomic"
    "time"
)

// Server represents a backend server
type Server struct {
    URL          string
    Weight       int
    Alive        bool
    Connections  int64         // Active connection count
    ResponseTime time.Duration // Moving average
    mu           sync.RWMutex
}

// LoadBalancer interface - all algorithms implement this
type LoadBalancer interface {
    NextServer() *Server
}

// RoundRobin distributes requests evenly
type RoundRobin struct {
    servers []*Server
    current uint64
}

func NewRoundRobin(servers []*Server) *RoundRobin {
    return &RoundRobin{servers: servers}
}

func (r *RoundRobin) NextServer() *Server {
    // Try up to len(servers) times to find a healthy server
    for i := 0; i < len(r.servers); i++ {
        idx := atomic.AddUint64(&r.current, 1) % uint64(len(r.servers))
        server := r.servers[idx]
        if server.Alive {
            return server
        }
    }
    return nil // All servers unhealthy
}

// WeightedRoundRobin sends more traffic to higher-weight servers
type WeightedRoundRobin struct {
    servers       []*Server
    currentWeight int
    maxWeight     int
    gcd           int
    mu            sync.Mutex
}

func NewWeightedRoundRobin(servers []*Server) *WeightedRoundRobin {
    wrr := &WeightedRoundRobin{servers: servers}

    // Find GCD of all weights for efficient distribution
    wrr.gcd = servers[0].Weight
    wrr.maxWeight = servers[0].Weight

    for _, s := range servers[1:] {
        wrr.gcd = gcd(wrr.gcd, s.Weight)
        if s.Weight > wrr.maxWeight {
            wrr.maxWeight = s.Weight
        }
    }

    wrr.currentWeight = wrr.maxWeight
    return wrr
}

func gcd(a, b int) int {
    for b != 0 {
        a, b = b, a%b
    }
    return a
}

func (w *WeightedRoundRobin) NextServer() *Server {
    w.mu.Lock()
    defer w.mu.Unlock()

    for {
        for _, server := range w.servers {
            if server.Alive && server.Weight >= w.currentWeight {
                return server
            }
        }
        w.currentWeight -= w.gcd
        if w.currentWeight <= 0 {
            w.currentWeight = w.maxWeight
        }
    }
}

// LeastConnections sends to server with fewest active connections
type LeastConnections struct {
    servers []*Server
    mu      sync.Mutex
}

func NewLeastConnections(servers []*Server) *LeastConnections {
    return &LeastConnections{servers: servers}
}

func (l *LeastConnections) NextServer() *Server {
    l.mu.Lock()
    defer l.mu.Unlock()

    var selected *Server
    var minConns int64 = 1<<63 - 1 // Max int64

    for _, server := range l.servers {
        if !server.Alive {
            continue
        }
        conns := atomic.LoadInt64(&server.Connections)
        if conns < minConns {
            minConns = conns
            selected = server
        }
    }

    if selected != nil {
        atomic.AddInt64(&selected.Connections, 1)
    }
    return selected
}

func (l *LeastConnections) ReleaseConnection(server *Server) {
    atomic.AddInt64(&server.Connections, -1)
}

// LeastResponseTime sends to server with lowest latency
type LeastResponseTime struct {
    servers []*Server
    mu      sync.RWMutex
}

func NewLeastResponseTime(servers []*Server) *LeastResponseTime {
    return &LeastResponseTime{servers: servers}
}

func (l *LeastResponseTime) NextServer() *Server {
    l.mu.RLock()
    defer l.mu.RUnlock()

    var selected *Server
    var minScore time.Duration = 1<<62 - 1

    for _, server := range l.servers {
        if !server.Alive {
            continue
        }

        server.mu.RLock()
        rt := server.ResponseTime
        server.mu.RUnlock()

        // Score = response_time × (connections + 1)
        // This balances latency with current load
        conns := atomic.LoadInt64(&server.Connections)
        score := rt * time.Duration(conns+1)

        if score < minScore || selected == nil {
            minScore = score
            selected = server
        }
    }

    return selected
}

// UpdateResponseTime uses exponential moving average
func (l *LeastResponseTime) UpdateResponseTime(server *Server, duration time.Duration) {
    server.mu.Lock()
    defer server.mu.Unlock()
    // EMA with alpha=0.3 (30% new, 70% old)
    server.ResponseTime = (server.ResponseTime*7 + duration*3) / 10
}

// IPHash routes same client to same server
type IPHash struct {
    servers []*Server
}

func NewIPHash(servers []*Server) *IPHash {
    return &IPHash{servers: servers}
}

func (i *IPHash) NextServerForIP(clientIP string) *Server {
    hash := fnv.New32a()
    hash.Write([]byte(clientIP))
    idx := hash.Sum32() % uint32(len(i.servers))

    // Find alive server starting from hash position
    for j := 0; j < len(i.servers); j++ {
        server := i.servers[(int(idx)+j)%len(i.servers)]
        if server.Alive {
            return server
        }
    }
    return nil
}

// PowerOfTwoChoices picks two random servers, chooses less loaded
type PowerOfTwoChoices struct {
    servers []*Server
    rng     *rand.Rand
    mu      sync.Mutex
}

func NewP2C(servers []*Server) *PowerOfTwoChoices {
    return &PowerOfTwoChoices{
        servers: servers,
        rng:     rand.New(rand.NewSource(time.Now().UnixNano())),
    }
}

func (p *PowerOfTwoChoices) NextServer() *Server {
    p.mu.Lock()
    defer p.mu.Unlock()

    // Build list of alive servers
    var alive []*Server
    for _, s := range p.servers {
        if s.Alive {
            alive = append(alive, s)
        }
    }

    if len(alive) == 0 {
        return nil
    }
    if len(alive) == 1 {
        return alive[0]
    }

    // Pick two random servers
    idx1 := p.rng.Intn(len(alive))
    idx2 := p.rng.Intn(len(alive) - 1)
    if idx2 >= idx1 {
        idx2++ // Ensure different servers
    }

    s1 := alive[idx1]
    s2 := alive[idx2]

    // Return the one with fewer connections
    if atomic.LoadInt64(&s1.Connections) <= atomic.LoadInt64(&s2.Connections) {
        return s1
    }
    return s2
}
```

### Health Checks

Health checks are what make load balancing reliable. Without them, you're sending traffic to dead servers.

```
┌─────────────────────────────────────────────────────────────────┐
│                    HEALTH CHECKS                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Types of Health Checks:                                        │
│                                                                 │
│  1. TCP HEALTH CHECK                                            │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Question: Can we establish a TCP connection?          │     │
│  │                                                       │     │
│  │ LB ──[SYN]──► Server                                 │     │
│  │ LB ◄──[SYN-ACK]── Server → HEALTHY                   │     │
│  │ LB ◄──[RST/timeout]── → UNHEALTHY                    │     │
│  │                                                       │     │
│  │ Use for: Databases, TCP services                      │     │
│  │ Limitation: Process up but application broken        │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  2. HTTP HEALTH CHECK                                           │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Question: Does GET /health return 2xx?                │     │
│  │                                                       │     │
│  │ LB ──GET /health──► Server                           │     │
│  │ LB ◄──200 OK──── Server → HEALTHY                    │     │
│  │ LB ◄──503/5xx──── Server → UNHEALTHY                 │     │
│  │ LB ◄──timeout──── Server → UNHEALTHY                 │     │
│  │                                                       │     │
│  │ Use for: Web servers, APIs                            │     │
│  │ Common mistake: /health that just returns 200        │     │
│  │                 without checking anything             │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  3. DEEP HEALTH CHECK                                           │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Question: Can the service reach its dependencies?     │     │
│  │                                                       │     │
│  │ GET /health/deep checks:                              │     │
│  │   ✓ Can connect to database?                         │     │
│  │   ✓ Can connect to cache (Redis)?                    │     │
│  │   ✓ Can reach required microservices?                │     │
│  │   ✓ Is disk space available?                         │     │
│  │                                                       │     │
│  │ Warning: Can cause cascade failures                   │     │
│  │   If DB is slow, all health checks fail              │     │
│  │   LB marks all servers unhealthy                     │     │
│  │   Better: Separate /health (basic) from /ready       │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Health Check Parameters:                                       │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Parameter         Typical Value    Purpose            │     │
│  │ ─────────────────────────────────────────────────────│     │
│  │ interval          10s              How often to check │     │
│  │ timeout           5s               How long to wait   │     │
│  │ unhealthyThreshold 3               Failures before    │     │
│  │                                    marking unhealthy  │     │
│  │ healthyThreshold   2               Successes before  │     │
│  │                                    marking healthy    │     │
│  │                                                       │     │
│  │ Tradeoff:                                             │     │
│  │ • Short interval = faster detection, more traffic    │     │
│  │ • Long interval = slower detection, less traffic     │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Health Check Timeline:                                         │
│                                                                 │
│  Server starts           Health check passes     Ready         │
│      │                          │                   │          │
│  ────┼───────────────────────────┼───────────────────┼────►    │
│      │   Startup time           │   warmup          │          │
│      │   (app initializing)     │   threshold       │          │
│      │                          │   (e.g., 2 passes)│          │
│      │                                                          │
│  During this period, server should NOT receive traffic         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Health Check Implementation:**

```go
package loadbalancer

import (
    "context"
    "fmt"
    "net"
    "net/http"
    "sync"
    "time"
)

// HealthChecker monitors server health
type HealthChecker struct {
    servers       []*Server
    config        HealthConfig
    httpClient    *http.Client
    failureCounts map[*Server]int
    successCounts map[*Server]int
    mu            sync.Mutex
    stopCh        chan struct{}
}

type HealthConfig struct {
    Interval           time.Duration
    Timeout            time.Duration
    UnhealthyThreshold int // Failures before marking unhealthy
    HealthyThreshold   int // Successes before marking healthy
    Type               string // "tcp", "http", "deep"
    HTTPPath           string
}

func DefaultHealthConfig() HealthConfig {
    return HealthConfig{
        Interval:           10 * time.Second,
        Timeout:            5 * time.Second,
        UnhealthyThreshold: 3,
        HealthyThreshold:   2,
        Type:               "http",
        HTTPPath:           "/health",
    }
}

func NewHealthChecker(servers []*Server, config HealthConfig) *HealthChecker {
    return &HealthChecker{
        servers: servers,
        config:  config,
        httpClient: &http.Client{
            Timeout: config.Timeout,
            // Don't follow redirects for health checks
            CheckRedirect: func(req *http.Request, via []*http.Request) error {
                return http.ErrUseLastResponse
            },
        },
        failureCounts: make(map[*Server]int),
        successCounts: make(map[*Server]int),
        stopCh:        make(chan struct{}),
    }
}

func (h *HealthChecker) Start() {
    ticker := time.NewTicker(h.config.Interval)
    defer ticker.Stop()

    // Initial check
    h.checkAll()

    for {
        select {
        case <-ticker.C:
            h.checkAll()
        case <-h.stopCh:
            return
        }
    }
}

func (h *HealthChecker) Stop() {
    close(h.stopCh)
}

func (h *HealthChecker) checkAll() {
    var wg sync.WaitGroup
    for _, server := range h.servers {
        wg.Add(1)
        go func(s *Server) {
            defer wg.Done()
            h.checkServer(s)
        }(server)
    }
    wg.Wait()
}

func (h *HealthChecker) checkServer(server *Server) {
    var healthy bool

    switch h.config.Type {
    case "tcp":
        healthy = h.tcpCheck(server)
    case "http":
        healthy = h.httpCheck(server)
    case "deep":
        healthy = h.deepCheck(server)
    default:
        healthy = h.httpCheck(server)
    }

    h.mu.Lock()
    defer h.mu.Unlock()

    if healthy {
        h.failureCounts[server] = 0
        h.successCounts[server]++

        // Mark healthy only after threshold successes
        if !server.Alive && h.successCounts[server] >= h.config.HealthyThreshold {
            server.Alive = true
            fmt.Printf("[HEALTH] Server %s is now HEALTHY\n", server.URL)
        }
    } else {
        h.successCounts[server] = 0
        h.failureCounts[server]++

        // Mark unhealthy only after threshold failures
        if server.Alive && h.failureCounts[server] >= h.config.UnhealthyThreshold {
            server.Alive = false
            fmt.Printf("[HEALTH] Server %s is now UNHEALTHY (failures: %d)\n",
                server.URL, h.failureCounts[server])
        }
    }
}

func (h *HealthChecker) tcpCheck(server *Server) bool {
    conn, err := net.DialTimeout("tcp", server.URL, h.config.Timeout)
    if err != nil {
        return false
    }
    conn.Close()
    return true
}

func (h *HealthChecker) httpCheck(server *Server) bool {
    url := fmt.Sprintf("http://%s%s", server.URL, h.config.HTTPPath)

    ctx, cancel := context.WithTimeout(context.Background(), h.config.Timeout)
    defer cancel()

    req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
    if err != nil {
        return false
    }

    resp, err := h.httpClient.Do(req)
    if err != nil {
        return false
    }
    defer resp.Body.Close()

    // 2xx status codes indicate healthy
    return resp.StatusCode >= 200 && resp.StatusCode < 300
}

func (h *HealthChecker) deepCheck(server *Server) bool {
    url := fmt.Sprintf("http://%s/health/deep", server.URL)

    ctx, cancel := context.WithTimeout(context.Background(), h.config.Timeout)
    defer cancel()

    req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
    if err != nil {
        return false
    }

    resp, err := h.httpClient.Do(req)
    if err != nil {
        return false
    }
    defer resp.Body.Close()

    return resp.StatusCode == 200
}

// Server-side health endpoint implementation
func HealthHandler(db *sql.DB, redis *redis.Client) http.HandlerFunc {
    return func(w http.ResponseWriter, r *http.Request) {
        // Simple health - just return 200 if process is running
        if r.URL.Path == "/health" {
            w.WriteHeader(http.StatusOK)
            w.Write([]byte(`{"status":"ok"}`))
            return
        }

        // Deep health - check dependencies
        if r.URL.Path == "/health/deep" {
            ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
            defer cancel()

            // Check database
            if err := db.PingContext(ctx); err != nil {
                w.WriteHeader(http.StatusServiceUnavailable)
                w.Write([]byte(fmt.Sprintf(`{"status":"unhealthy","error":"database: %v"}`, err)))
                return
            }

            // Check Redis
            if err := redis.Ping(ctx).Err(); err != nil {
                w.WriteHeader(http.StatusServiceUnavailable)
                w.Write([]byte(fmt.Sprintf(`{"status":"unhealthy","error":"redis: %v"}`, err)))
                return
            }

            w.WriteHeader(http.StatusOK)
            w.Write([]byte(`{"status":"healthy","database":"ok","redis":"ok"}`))
        }
    }
}
```

### Session Persistence (Sticky Sessions)

Sometimes you need the same client to hit the same server. This is called session affinity or sticky sessions.

```
┌─────────────────────────────────────────────────────────────────┐
│                  STICKY SESSIONS                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  The Problem:                                                   │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Request 1: Client → LB → Server A (creates session)   │     │
│  │            Session stored in Server A's memory        │     │
│  │                                                       │     │
│  │ Request 2: Client → LB → Server B                    │     │
│  │            Session NOT FOUND! (it's on Server A)      │     │
│  │            User sees "Please log in again"            │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Solution 1: COOKIE-BASED AFFINITY                              │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Request 1: Client → LB                               │     │
│  │            LB picks Server A, forwards request        │     │
│  │            LB sets: Set-Cookie: SERVERID=server-a    │     │
│  │                                                       │     │
│  │ Request 2: Client sends Cookie: SERVERID=server-a    │     │
│  │            LB reads cookie, routes to Server A        │     │
│  │                                                       │     │
│  │ Pros: Simple, works across NAT                        │     │
│  │ Cons: Cookie adds overhead, breaks on server failure │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Solution 2: IP HASH                                            │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ server = servers[hash(client_ip) % len(servers)]     │     │
│  │                                                       │     │
│  │ Same IP always → Same server                         │     │
│  │                                                       │     │
│  │ Pros: No cookies needed                               │     │
│  │ Cons: Corporate NAT funnels many users to one server │     │
│  │       Mobile users change IP frequently               │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  BETTER SOLUTION: EXTERNAL SESSION STORE                        │
│  ┌───────────────────────────────────────────────────────┐     │
│  │                                                       │     │
│  │  Client ──► LB ──► Any Server ──► Redis (sessions)   │     │
│  │                                                       │     │
│  │  All servers read/write sessions from Redis           │     │
│  │  No sticky sessions needed!                           │     │
│  │  Server failure doesn't lose sessions!                │     │
│  │                                                       │     │
│  │  This is the recommended approach                     │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  When Sticky Sessions ARE Needed:                               │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ • WebSocket connections (connection is server-bound)  │     │
│  │ • Legacy applications that can't be refactored       │     │
│  │ • In-memory caching where data is server-local       │     │
│  │ • Long-running uploads/downloads                      │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Global Load Balancing (GSLB)

For global applications, you need to route users to the nearest datacenter.

```
┌─────────────────────────────────────────────────────────────────┐
│               GLOBAL SERVER LOAD BALANCING                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│                      ┌───────────────┐                         │
│                      │  User Query:  │                         │
│                      │  app.example  │                         │
│                      └───────┬───────┘                         │
│                              │                                  │
│                              ▼                                  │
│                      ┌───────────────┐                         │
│                      │  DNS Server   │                         │
│                      │  (GeoDNS)     │                         │
│                      └───────┬───────┘                         │
│                              │                                  │
│         ┌────────────────────┼────────────────────┐            │
│         │                    │                    │            │
│         ▼                    ▼                    ▼            │
│  ┌─────────────┐      ┌─────────────┐      ┌─────────────┐    │
│  │   US-East   │      │   EU-West   │      │   AP-SE     │    │
│  │  54.1.2.3   │      │  35.4.5.6   │      │  13.7.8.9   │    │
│  └──────┬──────┘      └──────┬──────┘      └──────┬──────┘    │
│         │                    │                    │            │
│         ▼                    ▼                    ▼            │
│  ┌─────────────┐      ┌─────────────┐      ┌─────────────┐    │
│  │ Regional LB │      │ Regional LB │      │ Regional LB │    │
│  │ ┌───┐ ┌───┐ │      │ ┌───┐ ┌───┐ │      │ ┌───┐ ┌───┐ │    │
│  │ │ S │ │ S │ │      │ │ S │ │ S │ │      │ │ S │ │ S │ │    │
│  │ └───┘ └───┘ │      │ └───┘ └───┘ │      │ └───┘ └───┘ │    │
│  └─────────────┘      └─────────────┘      └─────────────┘    │
│                                                                 │
│  Routing Methods:                                               │
│                                                                 │
│  1. GEOLOCATION                                                 │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ User IP → GeoIP lookup → Nearest region              │     │
│  │                                                       │     │
│  │ User in NYC → US-East                                │     │
│  │ User in Paris → EU-West                              │     │
│  │ User in Tokyo → AP-SE                                │     │
│  │                                                       │     │
│  │ Limitation: GeoIP databases aren't 100% accurate     │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  2. LATENCY-BASED                                               │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Actually measure latency to each region               │     │
│  │ Route to lowest latency                               │     │
│  │                                                       │     │
│  │ Sometimes a farther datacenter is faster              │     │
│  │ (better peering, less congested)                      │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  3. WEIGHTED                                                    │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Distribute based on capacity:                         │     │
│  │ US-East: 50%                                          │     │
│  │ EU-West: 30%                                          │     │
│  │ AP-SE: 20%                                            │     │
│  │                                                       │     │
│  │ Use for: Gradual traffic shifts, cost management     │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  4. FAILOVER                                                    │
│  ┌───────────────────────────────────────────────────────┐     │
│  │ Primary: US-East                                      │     │
│  │ If unhealthy: Route to EU-West                       │     │
│  │                                                       │     │
│  │ Use for: Disaster recovery                            │     │
│  └───────────────────────────────────────────────────────┘     │
│                                                                 │
│  Services:                                                      │
│  • AWS Route 53                                                │
│  • Cloudflare DNS                                              │
│  • Google Cloud DNS                                            │
│  • Akamai GTM                                                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Complete Load Balancer Implementation

```go
package main

import (
    "context"
    "fmt"
    "log"
    "net/http"
    "net/http/httputil"
    "net/url"
    "os"
    "os/signal"
    "sync/atomic"
    "syscall"
    "time"
)

// HTTPLoadBalancer is a full-featured HTTP load balancer
type HTTPLoadBalancer struct {
    servers       []*Server
    algorithm     LoadBalancer
    healthChecker *HealthChecker

    // Metrics
    totalRequests  uint64
    activeRequests int64
    errors         uint64
}

func NewHTTPLoadBalancer(serverURLs []string, algorithm string) *HTTPLoadBalancer {
    servers := make([]*Server, len(serverURLs))
    for i, url := range serverURLs {
        servers[i] = &Server{
            URL:    url,
            Alive:  true,
            Weight: 1,
        }
    }

    var lb LoadBalancer
    switch algorithm {
    case "round-robin":
        lb = NewRoundRobin(servers)
    case "weighted":
        lb = NewWeightedRoundRobin(servers)
    case "least-conn":
        lb = NewLeastConnections(servers)
    case "least-time":
        lb = NewLeastResponseTime(servers)
    case "p2c":
        lb = NewP2C(servers)
    default:
        lb = NewP2C(servers) // P2C is a good default
    }

    hc := NewHealthChecker(servers, DefaultHealthConfig())

    return &HTTPLoadBalancer{
        servers:       servers,
        algorithm:     lb,
        healthChecker: hc,
    }
}

func (lb *HTTPLoadBalancer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
    start := time.Now()
    atomic.AddUint64(&lb.totalRequests, 1)
    atomic.AddInt64(&lb.activeRequests, 1)
    defer atomic.AddInt64(&lb.activeRequests, -1)

    // Select backend server
    server := lb.algorithm.NextServer()
    if server == nil {
        atomic.AddUint64(&lb.errors, 1)
        http.Error(w, "No healthy servers available", http.StatusServiceUnavailable)
        return
    }

    // Track connection for least-connections algorithm
    atomic.AddInt64(&server.Connections, 1)
    defer atomic.AddInt64(&server.Connections, -1)

    // Create reverse proxy
    targetURL, _ := url.Parse("http://" + server.URL)
    proxy := httputil.NewSingleHostReverseProxy(targetURL)

    // Custom error handler
    proxy.ErrorHandler = func(w http.ResponseWriter, r *http.Request, err error) {
        atomic.AddUint64(&lb.errors, 1)
        log.Printf("[ERROR] Proxy error for %s: %v", server.URL, err)
        http.Error(w, "Backend error", http.StatusBadGateway)
    }

    // Modify outgoing request
    originalDirector := proxy.Director
    proxy.Director = func(req *http.Request) {
        originalDirector(req)
        req.Header.Set("X-Forwarded-For", r.RemoteAddr)
        req.Header.Set("X-Real-IP", r.RemoteAddr)
        req.Header.Set("X-Forwarded-Host", r.Host)
        req.Header.Set("X-Forwarded-Proto", "http")
    }

    // Wrap response writer to capture status code
    rw := &responseWriter{ResponseWriter: w, statusCode: http.StatusOK}
    proxy.ServeHTTP(rw, r)

    duration := time.Since(start)

    // Update response time for least-response-time algorithm
    if lrt, ok := lb.algorithm.(*LeastResponseTime); ok {
        lrt.UpdateResponseTime(server, duration)
    }

    // Log the request
    log.Printf("%s %s → %s [%d] %v",
        r.Method, r.URL.Path, server.URL, rw.statusCode, duration)
}

type responseWriter struct {
    http.ResponseWriter
    statusCode int
}

func (rw *responseWriter) WriteHeader(code int) {
    rw.statusCode = code
    rw.ResponseWriter.WriteHeader(code)
}

func (lb *HTTPLoadBalancer) StartHealthCheck() {
    go lb.healthChecker.Start()
}

func (lb *HTTPLoadBalancer) Stop() {
    lb.healthChecker.Stop()
}

// MetricsHandler returns Prometheus-format metrics
func (lb *HTTPLoadBalancer) MetricsHandler(w http.ResponseWriter, r *http.Request) {
    total := atomic.LoadUint64(&lb.totalRequests)
    active := atomic.LoadInt64(&lb.activeRequests)
    errors := atomic.LoadUint64(&lb.errors)

    fmt.Fprintf(w, "# HELP lb_requests_total Total requests handled\n")
    fmt.Fprintf(w, "# TYPE lb_requests_total counter\n")
    fmt.Fprintf(w, "lb_requests_total %d\n\n", total)

    fmt.Fprintf(w, "# HELP lb_requests_active Currently active requests\n")
    fmt.Fprintf(w, "# TYPE lb_requests_active gauge\n")
    fmt.Fprintf(w, "lb_requests_active %d\n\n", active)

    fmt.Fprintf(w, "# HELP lb_errors_total Total errors\n")
    fmt.Fprintf(w, "# TYPE lb_errors_total counter\n")
    fmt.Fprintf(w, "lb_errors_total %d\n\n", errors)

    fmt.Fprintf(w, "# HELP lb_backend_healthy Backend health status\n")
    fmt.Fprintf(w, "# TYPE lb_backend_healthy gauge\n")
    for _, s := range lb.servers {
        healthy := 0
        if s.Alive {
            healthy = 1
        }
        fmt.Fprintf(w, "lb_backend_healthy{backend=\"%s\"} %d\n", s.URL, healthy)
    }
    fmt.Fprintf(w, "\n")

    fmt.Fprintf(w, "# HELP lb_backend_connections Active connections per backend\n")
    fmt.Fprintf(w, "# TYPE lb_backend_connections gauge\n")
    for _, s := range lb.servers {
        conns := atomic.LoadInt64(&s.Connections)
        fmt.Fprintf(w, "lb_backend_connections{backend=\"%s\"} %d\n", s.URL, conns)
    }
}

func main() {
    backends := []string{
        "localhost:8081",
        "localhost:8082",
        "localhost:8083",
    }

    lb := NewHTTPLoadBalancer(backends, "p2c")
    lb.StartHealthCheck()

    mux := http.NewServeMux()
    mux.HandleFunc("/metrics", lb.MetricsHandler)
    mux.Handle("/", lb)

    server := &http.Server{
        Addr:         ":8080",
        Handler:      mux,
        ReadTimeout:  30 * time.Second,
        WriteTimeout: 30 * time.Second,
    }

    // Graceful shutdown
    go func() {
        sigCh := make(chan os.Signal, 1)
        signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
        <-sigCh

        log.Println("Shutting down load balancer...")
        lb.Stop()

        ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
        defer cancel()

        if err := server.Shutdown(ctx); err != nil {
            log.Printf("Shutdown error: %v", err)
        }
    }()

    log.Printf("Load balancer starting on :8080")
    log.Printf("Algorithm: Power of Two Choices (P2C)")
    log.Printf("Backends: %v", backends)

    if err := server.ListenAndServe(); err != http.ErrServerClosed {
        log.Fatalf("Server error: %v", err)
    }
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│              LOAD BALANCING ARCHITECTURE                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Global Tier (DNS-based):                                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                      Internet                            │   │
│  │                         │                                │   │
│  │                         ▼                                │   │
│  │                 ┌───────────────┐                       │   │
│  │                 │   GeoDNS      │                       │   │
│  │                 │ (Route 53)    │                       │   │
│  │                 └───────┬───────┘                       │   │
│  │           ┌─────────────┼─────────────┐                 │   │
│  │           ▼             ▼             ▼                 │   │
│  │        US-East       EU-West       AP-SE                │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Regional Tier (L4/L7 Load Balancer):                          │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                         │                                │   │
│  │                         ▼                                │   │
│  │              ┌───────────────────┐                      │   │
│  │              │  Regional LB (L7) │                      │   │
│  │              │  • SSL termination│                      │   │
│  │              │  • Path routing   │                      │   │
│  │              │  • Rate limiting  │                      │   │
│  │              └─────────┬─────────┘                      │   │
│  │           ┌────────────┼────────────┐                   │   │
│  │           ▼            ▼            ▼                   │   │
│  │      /api/*       /static/*     /ws/*                   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Service Tier (Per-service LB or Service Mesh):                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │           ▼            ▼            ▼                   │   │
│  │    ┌──────────┐  ┌──────────┐  ┌──────────┐            │   │
│  │    │ API LB   │  │ CDN      │  │ WS LB    │            │   │
│  │    └────┬─────┘  └──────────┘  └────┬─────┘            │   │
│  │   ┌─────┼─────┐               ┌─────┼─────┐            │   │
│  │   ▼     ▼     ▼               ▼     ▼     ▼            │   │
│  │ ┌───┐ ┌───┐ ┌───┐           ┌───┐ ┌───┐ ┌───┐         │   │
│  │ │API│ │API│ │API│           │WS │ │WS │ │WS │         │   │
│  │ │ 1 │ │ 2 │ │ 3 │           │ 1 │ │ 2 │ │ 3 │         │   │
│  │ └───┘ └───┘ └───┘           └───┘ └───┘ └───┘         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Data Tier (Connection Pooling):                                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │           All API servers                                │   │
│  │                │                                         │   │
│  │                ▼                                         │   │
│  │        ┌───────────────┐                                │   │
│  │        │ Connection    │                                │   │
│  │        │ Pooler (PgBouncer)                             │   │
│  │        └───────┬───────┘                                │   │
│  │                │                                         │   │
│  │                ▼                                         │   │
│  │        ┌───────────────┐                                │   │
│  │        │   Database    │                                │   │
│  │        └───────────────┘                                │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Algorithm | Pros | Cons | Best For |
|-----------|------|------|----------|
| Round Robin | Simple, fast | Ignores server capacity/load | Identical servers, uniform requests |
| Weighted RR | Handles heterogeneous servers | Doesn't adapt to current load | Mixed hardware |
| Least Connections | Adapts to slow servers | Overhead of tracking connections | Long-lived connections |
| Least Response Time | Optimal latency | Requires measuring response times | Latency-sensitive apps |
| IP Hash | Simple sticky sessions | NAT/proxy issues | Legacy stateful apps |
| P2C | Near-optimal with minimal overhead | Slightly more complex | General purpose (recommended) |

| Layer | Pros | Cons | Best For |
|-------|------|------|----------|
| L4 | Very fast, protocol agnostic | No content-based routing | Databases, TCP services |
| L7 | Rich routing, SSL termination | Higher latency, HTTP only | Web applications, APIs |

---

## 📝 Summary

Load balancing is the foundation of horizontal scaling. Key takeaways:

1. **Choose the right algorithm**: P2C is a good default. Use least-connections for long-running requests, round-robin only for truly uniform workloads.

2. **Health checks are essential**: Without them, you're sending traffic to dead servers. Check actual functionality, not just connectivity.

3. **Avoid sticky sessions if possible**: Use external session stores (Redis) instead. If you must use sticky sessions, understand the failure modes.

4. **Layer 4 vs Layer 7**: Use L7 for web applications (you'll want path routing and SSL termination). Use L4 for databases and non-HTTP protocols.

5. **Global load balancing**: For multi-region deployments, use DNS-based routing with health checks at each region.

6. **Monitor everything**: Requests per second, latency distribution, error rates, backend health, connection counts.

---

## ❓ Questions to Think About

1. **Your round-robin load balancer sends equal traffic to all servers, but one server is consistently slower. Users hitting that server complain about latency. What algorithm changes would you consider, and what are the tradeoffs?**

   *This explores the limitations of round-robin. Options: (1) Least connections automatically reduces traffic to slow servers as they accumulate connections. (2) Least response time directly optimizes for latency but requires measuring it. (3) Weighted round-robin manually reduce weight, but doesn't adapt. (4) Remove the slow server simplest, but loses capacity. The best choice depends on whether the slowness is temporary or permanent.*

2. **A corporate client with 10,000 employees all appear to come from the same IP address (corporate NAT). You're using IP hash for sticky sessions. What happens, and how would you fix it?**

   *All 10,000 users get routed to the same server potentially overwhelming it while others sit idle. Fixes: (1) Use cookie-based affinity instead of IP hash. (2) Use external session storage and remove sticky sessions entirely. (3) Use a more sophisticated hash (IP + User-Agent + other headers) to spread corporate users. The root cause is that IP hash assumes IP addresses represent individual users.*

3. **Your health check calls /health every 5 seconds. The endpoint connects to the database and cache, each with a 5-second timeout. What could go wrong?**

   *If dependencies are slow but not failing, health checks take 10+ seconds. With a 5-second interval, health checks pile up. Worse, the health check might mark the server unhealthy because it timed out, even though it's just slow. Fixes: (1) Lower the health check timeout to be less than the interval. (2) Separate /health (shallow, always fast) from /ready (deep, checks dependencies). (3) Use shorter timeouts for dependency checks within health endpoints.*

4. **During a deployment, you're replacing servers one by one. Requests in flight to the old server are being terminated mid-transaction. What mechanism is missing, and how should it work?**

   *Connection draining is missing. Proper flow: (1) Mark server as "draining" (stop sending new requests). (2) Wait for in-flight requests to complete (with timeout). (3) After drain period or when connections hit zero, remove server. (4) Deploy new server and run health checks before adding to pool. Most load balancers support this, but it must be configured correctly.*

5. **You're designing a load balancer for WebSocket connections that can last hours. Round-robin initially distributes evenly, but after a while, connections become imbalanced as servers restart. How do you handle this?**

   *WebSocket connections are sticky by nature once established, they stay on one server. Problems: (1) New server starts with zero connections while old servers are loaded. (2) Server restart loses all its connections. Solutions: (1) Use least-connections for new connection establishment. (2) Implement graceful WebSocket migration (complex). (3) Over-provision to handle imbalance. (4) Periodic rebalancing by closing long-running connections (with client reconnect logic).*

6. **Your L7 load balancer terminates SSL and routes /api/* to API servers and /static/* to CDN. It becomes a bottleneck at 50,000 requests/second. What are your options?**

   *Options: (1) Scale the load balancer horizontally (multiple LB instances behind DNS or L4 LB). (2) Move SSL termination to edge (CDN handles SSL for static content). (3) Add an L4 load balancer in front for connection distribution. (4) Optimize the L7 LB (connection keep-alive, reduce header processing). (5) Bypass LB for known-heavy paths (CDN serves /static/* directly). The L7 LB doing SSL termination is often the first bottleneck in scaling.*

7. **Your service mesh implements client-side load balancing. Each client picks a server directly. Compared to a centralized load balancer, what do you gain and what do you lose?**

   *Gains: (1) No single point of failure no central LB to fail. (2) Eliminates an extra network hop lower latency. (3) Scales with clients more clients, more LB capacity. (4) Per-client customization. Loses: (1) Global view central LB sees all traffic, client only sees its own. (2) Consistent configuration must push config to all clients. (3) Easier debugging one place to look. (4) Non-client traffic things that aren't part of the service mesh can't use it.*

8. **A global service has datacenters in US, EU, and Asia. A user in London gets routed to EU. During a partial EU outage, how should failover work? What are the latency implications?**

   *Failover approaches: (1) DNS-based: Update DNS to remove EU, users get US or Asia. Problem: DNS TTL means cached records still point to EU. (2) Anycast: EU stops announcing routes, traffic automatically goes elsewhere. Fast but requires anycast setup. (3) Edge failover: CDN/proxy in EU reroutes to other regions. Fast but adds complexity. Latency: London to US-East ~70ms vs ~20ms to EU. During failover, users experience 3-4x latency increase. Tradeoff between fast failover and cache invalidation.*

9. **You're implementing least-response-time algorithm. How do you bootstrap when you have no historical data? How do you handle response time spikes?**

   *Bootstrap: (1) Start with round-robin until you have N samples per server. (2) Use health check response time as initial estimate. (3) Assume equal response time until measured. Spikes: (1) Use exponential moving average (EMA) to smooth spikes: `new_avg = 0.7 * old_avg + 0.3 * sample`. (2) Track percentiles, not just averages median is more stable. (3) Consider a "penalty box" for servers with sustained high latency. (4) Have a floor don't drop to zero traffic.*

10. **A health check endpoint returns 200 OK, but the application is returning corrupted data to users. How would you design a more robust health check system?**

    *The health check is too shallow. Improvements: (1) Synthetic transactions: health check performs a real operation (read a known value from DB, compute a known result). (2) Canary analysis: compare responses from this server to others. (3) Output validation: health check returns known data that can be verified. (4) Error rate monitoring: even if health check passes, remove servers with high error rates. (5) End-to-end checks: external monitors that simulate real user behavior. This shifts from "can the server respond" to "is the server responding correctly."*

---

**Next Module: [Module 15 - Caching Strategies](/output/blogs/distributed-systems-course/15-caching-strategies.md)**

**Previous Module: [Module 13 - Horizontal vs Vertical Scaling](/output/blogs/distributed-systems-course/13-horizontal-vertical-scaling.md)**
