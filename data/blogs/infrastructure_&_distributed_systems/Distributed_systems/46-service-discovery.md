---
title: "Service Discovery - How Services Find Each Other in Dynamic Environments"
description: "DNS-based discovery, service registries, Consul, etcd, Kubernetes service discovery, health checking, and building resilient service mesh foundations."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["service-discovery", "consul", "etcd", "kubernetes", "dns"]
date: "2024-03-17"
author: "DevSwiftTools"
readtime: "65"
---

# Part 46: Service Discovery - How Services Find Each Other in Dynamic Environments

## 🔥 The Problem

Your payment service needs to call the fraud detection service. In the old world, you'd configure an IP address:

```yaml
fraud_service:
  host: 10.0.1.45
  port: 8080
```

Deploy. Works. Ship it.

**Then reality happens:**

Monday: Server 10.0.1.45 crashes. Fraud detection is now on 10.0.1.67. All payments fail. Change config. Redeploy payment service.

Tuesday: You scale fraud detection to 3 instances for load. Which IP do you configure? Change config. Redeploy.

Wednesday: Auto-scaling adds 2 more instances during Black Friday traffic. They're not in the config. 40% of capacity is unused.

Thursday: An instance becomes unhealthy but keeps its IP. 20% of requests timeout.

**The static configuration problem:**

```
┌──────────────────────────────────────────────────────────────────┐
│                     STATIC CONFIGURATION                          │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│   payment-service.yaml:                                           │
│     dependencies:                                                 │
│       fraud: 10.0.1.45:8080                                       │
│       inventory: 10.0.2.23:8080        ← Hardcoded IPs            │
│       notification: 10.0.3.12:8080     ← Manual updates           │
│       user: 10.0.1.89:8080             ← Requires redeploy        │
│                                                                   │
│   Problems:                                                       │
│   ├── Server failure → Manual IP update → Redeploy → Downtime    │
│   ├── Scaling → Manual config change → Partial capacity           │
│   ├── Instance unhealthy → Still receives traffic → Errors        │
│   └── New environment → Different IPs → Environment-specific config│
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

**Scale of the problem:**

```
Services:                          200
Instances per service:             5-50
Total instances:                   3,000
Configuration entries:             200 × 10 dependencies = 2,000
Changes per day:                   500 (deploys, scaling, failures)
Manual updates required:           500/day
Time per update (config + deploy): 10 minutes
Engineering hours wasted:          83 hours/day
```

This doesn't scale. We need services to discover each other automatically.

---

## 💡 Inspiration

**DNS: The Original Service Discovery (1983):**

The Domain Name System solved service discovery for the internet. Instead of remembering 142.250.185.46, you remember google.com. DNS servers maintain the mapping and update when IPs change.

But DNS has limitations for microservices:
- **TTL caching**: Clients cache DNS responses. Changes take minutes to propagate.
- **No health checking**: DNS returns IPs regardless of service health.
- **Limited metadata**: Can't express "this instance handles EU traffic."

**ZooKeeper and Curator (2010):**

Apache ZooKeeper, originally built for Hadoop coordination, became popular for service discovery. Services register themselves as ephemeral znodes. When a service dies, its znode disappears, and watchers are notified.

ZooKeeper proved that consensus-based service registries work but was complex to operate—requiring careful attention to session timeouts, watches, and quorum configuration.

**Consul by HashiCorp (2014):**

Consul combined service discovery with health checking, key-value storage, and service mesh capabilities. Its DNS interface meant applications could use standard DNS resolution while Consul provided dynamic discovery.

Consul introduced the "sidecar" model for service mesh, later popularized by Istio and Linkerd.

**Kubernetes Service Discovery (2015):**

Kubernetes baked service discovery into the platform. The Kubernetes DNS server (CoreDNS) automatically creates DNS entries for services. Combined with kube-proxy for load balancing, services discover each other through DNS names like `fraud-service.payments.svc.cluster.local`.

Kubernetes proved that service discovery should be infrastructure, not application, responsibility.

**Service Mesh Evolution (2017-present):**

Istio, Linkerd, and other service meshes extended discovery with traffic management, observability, and security. The sidecar proxy intercepts all traffic, enabling features without application changes.

---

## 🛠️ The Solution

We need a service discovery system that:
1. Tracks all service instances automatically
2. Removes unhealthy instances from discovery
3. Provides fast, low-latency lookups
4. Supports client-side and server-side load balancing
5. Works across multiple data centers

| Component | Purpose | Implementation |
|-----------|---------|----------------|
| Service Registry | Track service instances | Consul, etcd, ZooKeeper |
| Registration | Services register themselves | Sidecar, SDK, orchestrator |
| Health Check | Remove unhealthy instances | TCP, HTTP, gRPC checks |
| DNS Interface | Standard discovery protocol | Consul DNS, CoreDNS |
| Client Library | Application integration | SDK with caching |

---

## 🔍 Detailed Explanation

### 1. Service Registry Implementation

The registry maintains the source of truth for all service instances.

```go
package discovery

import (
    "context"
    "encoding/json"
    "fmt"
    "sync"
    "time"
)

// ServiceInstance represents a running instance of a service
type ServiceInstance struct {
    ID          string            `json:"id"`
    ServiceName string            `json:"service_name"`
    Host        string            `json:"host"`
    Port        int               `json:"port"`
    Tags        []string          `json:"tags,omitempty"`
    Metadata    map[string]string `json:"metadata,omitempty"`

    // Health information
    Status      HealthStatus      `json:"status"`
    LastCheck   time.Time         `json:"last_check"`

    // Registration information
    RegisteredAt time.Time        `json:"registered_at"`
    TTL          time.Duration    `json:"ttl"`
}

type HealthStatus string

const (
    HealthPassing  HealthStatus = "passing"
    HealthWarning  HealthStatus = "warning"
    HealthCritical HealthStatus = "critical"
)

// ServiceRegistry manages service registration and discovery
type ServiceRegistry struct {
    // Services indexed by name, then by instance ID
    services map[string]map[string]*ServiceInstance

    // Watchers for service changes
    watchers map[string][]chan ServiceEvent

    // Health checker
    healthChecker *HealthChecker

    // TTL reaper
    reaper *TTLReaper

    mu sync.RWMutex
}

// ServiceEvent represents a change in service state
type ServiceEvent struct {
    Type      EventType
    Service   string
    Instance  *ServiceInstance
    Timestamp time.Time
}

type EventType string

const (
    EventRegister   EventType = "register"
    EventDeregister EventType = "deregister"
    EventHealthChange EventType = "health_change"
)

// NewServiceRegistry creates a service registry
func NewServiceRegistry() *ServiceRegistry {
    sr := &ServiceRegistry{
        services: make(map[string]map[string]*ServiceInstance),
        watchers: make(map[string][]chan ServiceEvent),
    }

    sr.healthChecker = NewHealthChecker(sr)
    sr.reaper = NewTTLReaper(sr)

    return sr
}

// Start starts background goroutines
func (sr *ServiceRegistry) Start(ctx context.Context) {
    go sr.healthChecker.Run(ctx)
    go sr.reaper.Run(ctx)
}

// Register adds a service instance to the registry
func (sr *ServiceRegistry) Register(instance *ServiceInstance) error {
    sr.mu.Lock()
    defer sr.mu.Unlock()

    if instance.ID == "" {
        instance.ID = generateInstanceID(instance)
    }

    instance.RegisteredAt = time.Now()
    instance.Status = HealthPassing
    instance.LastCheck = time.Now()

    if _, exists := sr.services[instance.ServiceName]; !exists {
        sr.services[instance.ServiceName] = make(map[string]*ServiceInstance)
    }

    sr.services[instance.ServiceName][instance.ID] = instance

    // Notify watchers
    sr.notifyWatchers(instance.ServiceName, ServiceEvent{
        Type:      EventRegister,
        Service:   instance.ServiceName,
        Instance:  instance,
        Timestamp: time.Now(),
    })

    return nil
}

// Deregister removes a service instance
func (sr *ServiceRegistry) Deregister(serviceName, instanceID string) error {
    sr.mu.Lock()
    defer sr.mu.Unlock()

    instances, exists := sr.services[serviceName]
    if !exists {
        return fmt.Errorf("service %s not found", serviceName)
    }

    instance, exists := instances[instanceID]
    if !exists {
        return fmt.Errorf("instance %s not found", instanceID)
    }

    delete(instances, instanceID)

    // Clean up empty service
    if len(instances) == 0 {
        delete(sr.services, serviceName)
    }

    // Notify watchers
    sr.notifyWatchers(serviceName, ServiceEvent{
        Type:      EventDeregister,
        Service:   serviceName,
        Instance:  instance,
        Timestamp: time.Now(),
    })

    return nil
}

// GetInstances returns all healthy instances of a service
func (sr *ServiceRegistry) GetInstances(serviceName string) []*ServiceInstance {
    sr.mu.RLock()
    defer sr.mu.RUnlock()

    instances, exists := sr.services[serviceName]
    if !exists {
        return nil
    }

    // Return only healthy instances
    healthy := make([]*ServiceInstance, 0, len(instances))
    for _, instance := range instances {
        if instance.Status == HealthPassing || instance.Status == HealthWarning {
            healthy = append(healthy, instance)
        }
    }

    return healthy
}

// GetInstancesWithTags returns instances matching all specified tags
func (sr *ServiceRegistry) GetInstancesWithTags(serviceName string, tags []string) []*ServiceInstance {
    instances := sr.GetInstances(serviceName)

    matching := make([]*ServiceInstance, 0)
    for _, instance := range instances {
        if hasAllTags(instance.Tags, tags) {
            matching = append(matching, instance)
        }
    }

    return matching
}

func hasAllTags(instanceTags, requiredTags []string) bool {
    tagSet := make(map[string]bool)
    for _, tag := range instanceTags {
        tagSet[tag] = true
    }

    for _, required := range requiredTags {
        if !tagSet[required] {
            return false
        }
    }

    return true
}

// UpdateHealth updates the health status of an instance
func (sr *ServiceRegistry) UpdateHealth(serviceName, instanceID string, status HealthStatus) {
    sr.mu.Lock()
    defer sr.mu.Unlock()

    instances, exists := sr.services[serviceName]
    if !exists {
        return
    }

    instance, exists := instances[instanceID]
    if !exists {
        return
    }

    oldStatus := instance.Status
    instance.Status = status
    instance.LastCheck = time.Now()

    if oldStatus != status {
        sr.notifyWatchers(serviceName, ServiceEvent{
            Type:      EventHealthChange,
            Service:   serviceName,
            Instance:  instance,
            Timestamp: time.Now(),
        })
    }
}

// Watch returns a channel that receives service events
func (sr *ServiceRegistry) Watch(serviceName string) <-chan ServiceEvent {
    sr.mu.Lock()
    defer sr.mu.Unlock()

    ch := make(chan ServiceEvent, 100)
    sr.watchers[serviceName] = append(sr.watchers[serviceName], ch)

    return ch
}

func (sr *ServiceRegistry) notifyWatchers(serviceName string, event ServiceEvent) {
    // Notify service-specific watchers
    for _, ch := range sr.watchers[serviceName] {
        select {
        case ch <- event:
        default:
            // Channel full, skip
        }
    }

    // Notify wildcard watchers (watching all services)
    for _, ch := range sr.watchers["*"] {
        select {
        case ch <- event:
        default:
        }
    }
}

// RenewTTL renews the TTL for an instance (heartbeat)
func (sr *ServiceRegistry) RenewTTL(serviceName, instanceID string) error {
    sr.mu.Lock()
    defer sr.mu.Unlock()

    instances, exists := sr.services[serviceName]
    if !exists {
        return fmt.Errorf("service %s not found", serviceName)
    }

    instance, exists := instances[instanceID]
    if !exists {
        return fmt.Errorf("instance %s not found", instanceID)
    }

    instance.RegisteredAt = time.Now()
    return nil
}

func generateInstanceID(instance *ServiceInstance) string {
    return fmt.Sprintf("%s-%s-%d", instance.ServiceName, instance.Host, instance.Port)
}
```

### 2. Health Checker

Active health checking ensures only healthy instances receive traffic.

```go
package discovery

import (
    "context"
    "fmt"
    "net"
    "net/http"
    "sync"
    "time"
)

// HealthCheck defines how to check an instance's health
type HealthCheck struct {
    Type     HealthCheckType
    Endpoint string        // For HTTP checks
    Interval time.Duration
    Timeout  time.Duration

    // Thresholds
    HealthyThreshold   int // Consecutive successes to become healthy
    UnhealthyThreshold int // Consecutive failures to become unhealthy
}

type HealthCheckType string

const (
    HealthCheckTCP   HealthCheckType = "tcp"
    HealthCheckHTTP  HealthCheckType = "http"
    HealthCheckGRPC  HealthCheckType = "grpc"
    HealthCheckTTL   HealthCheckType = "ttl" // Client heartbeat
)

// HealthChecker performs health checks on registered instances
type HealthChecker struct {
    registry *ServiceRegistry
    checks   map[string]*HealthCheck // instanceID -> check config
    state    map[string]*checkState  // instanceID -> current state
    client   *http.Client
    mu       sync.RWMutex
}

type checkState struct {
    consecutiveSuccesses int
    consecutiveFailures  int
    lastResult           bool
    lastError            error
}

// NewHealthChecker creates a health checker
func NewHealthChecker(registry *ServiceRegistry) *HealthChecker {
    return &HealthChecker{
        registry: registry,
        checks:   make(map[string]*HealthCheck),
        state:    make(map[string]*checkState),
        client: &http.Client{
            Timeout: 5 * time.Second,
            Transport: &http.Transport{
                MaxIdleConns:        100,
                MaxIdleConnsPerHost: 10,
            },
        },
    }
}

// RegisterCheck adds a health check for an instance
func (hc *HealthChecker) RegisterCheck(instanceID string, check *HealthCheck) {
    hc.mu.Lock()
    defer hc.mu.Unlock()

    if check.Interval == 0 {
        check.Interval = 10 * time.Second
    }
    if check.Timeout == 0 {
        check.Timeout = 5 * time.Second
    }
    if check.HealthyThreshold == 0 {
        check.HealthyThreshold = 2
    }
    if check.UnhealthyThreshold == 0 {
        check.UnhealthyThreshold = 3
    }

    hc.checks[instanceID] = check
    hc.state[instanceID] = &checkState{}
}

// Run starts the health checking loop
func (hc *HealthChecker) Run(ctx context.Context) {
    ticker := time.NewTicker(time.Second)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            hc.runChecks(ctx)
        }
    }
}

func (hc *HealthChecker) runChecks(ctx context.Context) {
    hc.mu.RLock()
    checks := make(map[string]*HealthCheck)
    for k, v := range hc.checks {
        checks[k] = v
    }
    hc.mu.RUnlock()

    var wg sync.WaitGroup

    for instanceID, check := range checks {
        // Get instance details
        // In real implementation, this would come from the registry
        wg.Add(1)
        go func(id string, c *HealthCheck) {
            defer wg.Done()
            hc.runSingleCheck(ctx, id, c)
        }(instanceID, check)
    }

    wg.Wait()
}

func (hc *HealthChecker) runSingleCheck(ctx context.Context, instanceID string, check *HealthCheck) {
    var success bool
    var err error

    switch check.Type {
    case HealthCheckTCP:
        success, err = hc.checkTCP(ctx, check)
    case HealthCheckHTTP:
        success, err = hc.checkHTTP(ctx, check)
    case HealthCheckGRPC:
        success, err = hc.checkGRPC(ctx, check)
    case HealthCheckTTL:
        // TTL checks are passive - handled by RenewTTL
        return
    }

    hc.updateState(instanceID, success, err)
}

func (hc *HealthChecker) checkTCP(ctx context.Context, check *HealthCheck) (bool, error) {
    dialer := net.Dialer{Timeout: check.Timeout}
    conn, err := dialer.DialContext(ctx, "tcp", check.Endpoint)
    if err != nil {
        return false, err
    }
    conn.Close()
    return true, nil
}

func (hc *HealthChecker) checkHTTP(ctx context.Context, check *HealthCheck) (bool, error) {
    req, err := http.NewRequestWithContext(ctx, "GET", check.Endpoint, nil)
    if err != nil {
        return false, err
    }

    resp, err := hc.client.Do(req)
    if err != nil {
        return false, err
    }
    defer resp.Body.Close()

    // Consider 2xx as healthy
    if resp.StatusCode >= 200 && resp.StatusCode < 300 {
        return true, nil
    }

    return false, fmt.Errorf("unhealthy status: %d", resp.StatusCode)
}

func (hc *HealthChecker) checkGRPC(ctx context.Context, check *HealthCheck) (bool, error) {
    // Implement gRPC health check protocol
    // https://github.com/grpc/grpc/blob/master/doc/health-checking.md

    // Simplified: just check TCP connectivity
    return hc.checkTCP(ctx, check)
}

func (hc *HealthChecker) updateState(instanceID string, success bool, err error) {
    hc.mu.Lock()
    defer hc.mu.Unlock()

    state, exists := hc.state[instanceID]
    if !exists {
        state = &checkState{}
        hc.state[instanceID] = state
    }

    check := hc.checks[instanceID]

    state.lastResult = success
    state.lastError = err

    if success {
        state.consecutiveSuccesses++
        state.consecutiveFailures = 0

        if state.consecutiveSuccesses >= check.HealthyThreshold {
            // Parse instanceID to get serviceName
            // In real implementation, we'd store this mapping
            hc.registry.UpdateHealth("", instanceID, HealthPassing)
        }
    } else {
        state.consecutiveFailures++
        state.consecutiveSuccesses = 0

        if state.consecutiveFailures >= check.UnhealthyThreshold {
            hc.registry.UpdateHealth("", instanceID, HealthCritical)
        }
    }
}

// TTLReaper removes instances that haven't renewed their TTL
type TTLReaper struct {
    registry *ServiceRegistry
}

// NewTTLReaper creates a TTL reaper
func NewTTLReaper(registry *ServiceRegistry) *TTLReaper {
    return &TTLReaper{registry: registry}
}

// Run starts the reaper loop
func (tr *TTLReaper) Run(ctx context.Context) {
    ticker := time.NewTicker(10 * time.Second)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            tr.reap()
        }
    }
}

func (tr *TTLReaper) reap() {
    tr.registry.mu.Lock()
    defer tr.registry.mu.Unlock()

    now := time.Now()

    for serviceName, instances := range tr.registry.services {
        for instanceID, instance := range instances {
            if instance.TTL > 0 && now.Sub(instance.RegisteredAt) > instance.TTL {
                // TTL expired, remove instance
                delete(instances, instanceID)

                tr.registry.notifyWatchers(serviceName, ServiceEvent{
                    Type:      EventDeregister,
                    Service:   serviceName,
                    Instance:  instance,
                    Timestamp: now,
                })
            }
        }

        if len(instances) == 0 {
            delete(tr.registry.services, serviceName)
        }
    }
}
```

### 3. DNS-Based Service Discovery

Integrating with DNS allows standard tooling to work with our registry.

```go
package discovery

import (
    "fmt"
    "net"
    "strings"
    "sync"

    "github.com/miekg/dns"
)

// DNSServer provides DNS interface to the service registry
type DNSServer struct {
    registry *ServiceRegistry
    domain   string // e.g., "service.consul"
    ttl      uint32
    server   *dns.Server
}

// NewDNSServer creates a DNS server
func NewDNSServer(registry *ServiceRegistry, domain string, addr string) *DNSServer {
    ds := &DNSServer{
        registry: registry,
        domain:   domain,
        ttl:      10, // 10 second TTL for dynamic services
    }

    ds.server = &dns.Server{
        Addr:    addr,
        Net:     "udp",
        Handler: ds,
    }

    return ds
}

// Start starts the DNS server
func (ds *DNSServer) Start() error {
    return ds.server.ListenAndServe()
}

// ServeDNS handles DNS queries
func (ds *DNSServer) ServeDNS(w dns.ResponseWriter, r *dns.Msg) {
    msg := new(dns.Msg)
    msg.SetReply(r)
    msg.Authoritative = true

    for _, question := range r.Question {
        switch question.Qtype {
        case dns.TypeA:
            ds.handleA(msg, question)
        case dns.TypeSRV:
            ds.handleSRV(msg, question)
        case dns.TypeANY:
            ds.handleA(msg, question)
            ds.handleSRV(msg, question)
        }
    }

    w.WriteMsg(msg)
}

// handleA responds to A record queries
// Query: fraud-service.service.consul
// Response: IP addresses of all healthy instances
func (ds *DNSServer) handleA(msg *dns.Msg, question dns.Question) {
    serviceName := ds.extractServiceName(question.Name)
    if serviceName == "" {
        return
    }

    instances := ds.registry.GetInstances(serviceName)

    for _, instance := range instances {
        ip := net.ParseIP(instance.Host)
        if ip == nil {
            continue
        }

        // Only add IPv4 for A records
        if ip.To4() != nil {
            rr := &dns.A{
                Hdr: dns.RR_Header{
                    Name:   question.Name,
                    Rrtype: dns.TypeA,
                    Class:  dns.ClassINET,
                    Ttl:    ds.ttl,
                },
                A: ip,
            }
            msg.Answer = append(msg.Answer, rr)
        }
    }
}

// handleSRV responds to SRV record queries
// Query: _http._tcp.fraud-service.service.consul
// Response: hostname and port of all healthy instances
func (ds *DNSServer) handleSRV(msg *dns.Msg, question dns.Question) {
    serviceName := ds.extractServiceNameFromSRV(question.Name)
    if serviceName == "" {
        return
    }

    instances := ds.registry.GetInstances(serviceName)

    for _, instance := range instances {
        // SRV record
        srv := &dns.SRV{
            Hdr: dns.RR_Header{
                Name:   question.Name,
                Rrtype: dns.TypeSRV,
                Class:  dns.ClassINET,
                Ttl:    ds.ttl,
            },
            Priority: 1,
            Weight:   1,
            Port:     uint16(instance.Port),
            Target:   fmt.Sprintf("%s.node.%s.", instance.ID, ds.domain),
        }
        msg.Answer = append(msg.Answer, srv)

        // Additional A record for the target
        ip := net.ParseIP(instance.Host)
        if ip != nil && ip.To4() != nil {
            a := &dns.A{
                Hdr: dns.RR_Header{
                    Name:   srv.Target,
                    Rrtype: dns.TypeA,
                    Class:  dns.ClassINET,
                    Ttl:    ds.ttl,
                },
                A: ip,
            }
            msg.Extra = append(msg.Extra, a)
        }
    }
}

// extractServiceName extracts service name from DNS query
// "fraud-service.service.consul." -> "fraud-service"
func (ds *DNSServer) extractServiceName(name string) string {
    suffix := ".service." + ds.domain + "."
    if !strings.HasSuffix(name, suffix) {
        return ""
    }

    return strings.TrimSuffix(name, suffix)
}

// extractServiceNameFromSRV extracts service name from SRV query
// "_http._tcp.fraud-service.service.consul." -> "fraud-service"
func (ds *DNSServer) extractServiceNameFromSRV(name string) string {
    // Remove protocol prefix
    parts := strings.SplitN(name, ".", 3)
    if len(parts) < 3 {
        return ""
    }

    // parts[0] = "_http", parts[1] = "_tcp", parts[2] = "fraud-service.service.consul."
    return ds.extractServiceName(parts[2])
}

// ServiceResolver resolves service names to addresses using DNS
type ServiceResolver struct {
    dnsServer string
    domain    string
    cache     map[string]*cacheEntry
    cacheTTL  time.Duration
    mu        sync.RWMutex
}

type cacheEntry struct {
    instances []*ResolvedInstance
    expiresAt time.Time
}

type ResolvedInstance struct {
    Host string
    Port int
}

// NewServiceResolver creates a resolver
func NewServiceResolver(dnsServer, domain string) *ServiceResolver {
    return &ServiceResolver{
        dnsServer: dnsServer,
        domain:    domain,
        cache:     make(map[string]*cacheEntry),
        cacheTTL:  10 * time.Second,
    }
}

// Resolve returns addresses for a service
func (sr *ServiceResolver) Resolve(serviceName string) ([]*ResolvedInstance, error) {
    // Check cache first
    sr.mu.RLock()
    entry, exists := sr.cache[serviceName]
    if exists && time.Now().Before(entry.expiresAt) {
        sr.mu.RUnlock()
        return entry.instances, nil
    }
    sr.mu.RUnlock()

    // Query DNS
    instances, err := sr.resolveDNS(serviceName)
    if err != nil {
        return nil, err
    }

    // Update cache
    sr.mu.Lock()
    sr.cache[serviceName] = &cacheEntry{
        instances: instances,
        expiresAt: time.Now().Add(sr.cacheTTL),
    }
    sr.mu.Unlock()

    return instances, nil
}

func (sr *ServiceResolver) resolveDNS(serviceName string) ([]*ResolvedInstance, error) {
    // Query SRV records
    fqdn := fmt.Sprintf("_http._tcp.%s.service.%s.", serviceName, sr.domain)

    client := &dns.Client{}
    msg := &dns.Msg{}
    msg.SetQuestion(fqdn, dns.TypeSRV)

    resp, _, err := client.Exchange(msg, sr.dnsServer)
    if err != nil {
        return nil, fmt.Errorf("DNS query failed: %w", err)
    }

    instances := make([]*ResolvedInstance, 0)

    // Build map of additional records for IP lookup
    additionalIPs := make(map[string]string)
    for _, extra := range resp.Extra {
        if a, ok := extra.(*dns.A); ok {
            additionalIPs[a.Hdr.Name] = a.A.String()
        }
    }

    for _, answer := range resp.Answer {
        if srv, ok := answer.(*dns.SRV); ok {
            instance := &ResolvedInstance{
                Port: int(srv.Port),
            }

            // Get IP from additional records
            if ip, exists := additionalIPs[srv.Target]; exists {
                instance.Host = ip
            } else {
                instance.Host = strings.TrimSuffix(srv.Target, ".")
            }

            instances = append(instances, instance)
        }
    }

    return instances, nil
}
```

### 4. Client-Side Load Balancing

The discovery client includes load balancing to distribute requests across instances.

```go
package discovery

import (
    "context"
    "errors"
    "math/rand"
    "sync"
    "sync/atomic"
    "time"
)

// LoadBalancer selects instances for requests
type LoadBalancer interface {
    Select(instances []*ServiceInstance) *ServiceInstance
    Report(instance *ServiceInstance, success bool, latency time.Duration)
}

// RoundRobinBalancer distributes requests evenly
type RoundRobinBalancer struct {
    counter uint64
}

func NewRoundRobinBalancer() *RoundRobinBalancer {
    return &RoundRobinBalancer{}
}

func (rb *RoundRobinBalancer) Select(instances []*ServiceInstance) *ServiceInstance {
    if len(instances) == 0 {
        return nil
    }

    index := atomic.AddUint64(&rb.counter, 1) % uint64(len(instances))
    return instances[index]
}

func (rb *RoundRobinBalancer) Report(instance *ServiceInstance, success bool, latency time.Duration) {
    // Round robin doesn't use feedback
}

// WeightedRandomBalancer selects based on weights
type WeightedRandomBalancer struct {
    weights map[string]int
    mu      sync.RWMutex
}

func NewWeightedRandomBalancer() *WeightedRandomBalancer {
    return &WeightedRandomBalancer{
        weights: make(map[string]int),
    }
}

func (wb *WeightedRandomBalancer) SetWeight(instanceID string, weight int) {
    wb.mu.Lock()
    defer wb.mu.Unlock()
    wb.weights[instanceID] = weight
}

func (wb *WeightedRandomBalancer) Select(instances []*ServiceInstance) *ServiceInstance {
    if len(instances) == 0 {
        return nil
    }

    wb.mu.RLock()
    defer wb.mu.RUnlock()

    // Calculate total weight
    totalWeight := 0
    for _, inst := range instances {
        weight := wb.weights[inst.ID]
        if weight <= 0 {
            weight = 100 // Default weight
        }
        totalWeight += weight
    }

    // Select random point
    point := rand.Intn(totalWeight)

    // Find instance at that point
    cumulative := 0
    for _, inst := range instances {
        weight := wb.weights[inst.ID]
        if weight <= 0 {
            weight = 100
        }
        cumulative += weight
        if point < cumulative {
            return inst
        }
    }

    return instances[0]
}

func (wb *WeightedRandomBalancer) Report(instance *ServiceInstance, success bool, latency time.Duration) {
    // Could adjust weights based on success/latency
}

// LeastConnectionsBalancer routes to instance with fewest active requests
type LeastConnectionsBalancer struct {
    connections map[string]int64
    mu          sync.RWMutex
}

func NewLeastConnectionsBalancer() *LeastConnectionsBalancer {
    return &LeastConnectionsBalancer{
        connections: make(map[string]int64),
    }
}

func (lc *LeastConnectionsBalancer) Select(instances []*ServiceInstance) *ServiceInstance {
    if len(instances) == 0 {
        return nil
    }

    lc.mu.RLock()
    defer lc.mu.RUnlock()

    var selected *ServiceInstance
    minConns := int64(1<<63 - 1)

    for _, inst := range instances {
        conns := lc.connections[inst.ID]
        if conns < minConns {
            minConns = conns
            selected = inst
        }
    }

    if selected != nil {
        lc.mu.RUnlock()
        lc.mu.Lock()
        lc.connections[selected.ID]++
        lc.mu.Unlock()
        lc.mu.RLock()
    }

    return selected
}

func (lc *LeastConnectionsBalancer) Report(instance *ServiceInstance, success bool, latency time.Duration) {
    lc.mu.Lock()
    defer lc.mu.Unlock()
    lc.connections[instance.ID]--
}

// AdaptiveBalancer adjusts weights based on response times
type AdaptiveBalancer struct {
    latencies   map[string]*latencyWindow
    successRate map[string]*successWindow
    mu          sync.RWMutex
}

type latencyWindow struct {
    samples []time.Duration
    index   int
    size    int
}

type successWindow struct {
    successes int
    total     int
}

func NewAdaptiveBalancer() *AdaptiveBalancer {
    return &AdaptiveBalancer{
        latencies:   make(map[string]*latencyWindow),
        successRate: make(map[string]*successWindow),
    }
}

func (ab *AdaptiveBalancer) Select(instances []*ServiceInstance) *ServiceInstance {
    if len(instances) == 0 {
        return nil
    }

    ab.mu.RLock()
    defer ab.mu.RUnlock()

    // Calculate scores based on latency and success rate
    type scored struct {
        instance *ServiceInstance
        score    float64
    }

    scores := make([]scored, 0, len(instances))
    totalScore := 0.0

    for _, inst := range instances {
        score := ab.calculateScore(inst.ID)
        scores = append(scores, scored{inst, score})
        totalScore += score
    }

    // Weighted random selection
    point := rand.Float64() * totalScore
    cumulative := 0.0

    for _, s := range scores {
        cumulative += s.score
        if point <= cumulative {
            return s.instance
        }
    }

    return instances[0]
}

func (ab *AdaptiveBalancer) calculateScore(instanceID string) float64 {
    // Base score
    score := 100.0

    // Adjust for latency
    if lw, exists := ab.latencies[instanceID]; exists && lw.size > 0 {
        avgLatency := ab.averageLatency(lw)
        // Lower latency = higher score
        // At 100ms, no adjustment. At 200ms, score halved.
        score *= 100.0 / (100.0 + float64(avgLatency.Milliseconds()))
    }

    // Adjust for success rate
    if sw, exists := ab.successRate[instanceID]; exists && sw.total > 0 {
        rate := float64(sw.successes) / float64(sw.total)
        score *= rate
    }

    // Minimum score to avoid starvation
    if score < 1 {
        score = 1
    }

    return score
}

func (ab *AdaptiveBalancer) averageLatency(lw *latencyWindow) time.Duration {
    var total time.Duration
    for i := 0; i < lw.size; i++ {
        total += lw.samples[i]
    }
    return total / time.Duration(lw.size)
}

func (ab *AdaptiveBalancer) Report(instance *ServiceInstance, success bool, latency time.Duration) {
    ab.mu.Lock()
    defer ab.mu.Unlock()

    // Update latency window
    lw, exists := ab.latencies[instance.ID]
    if !exists {
        lw = &latencyWindow{
            samples: make([]time.Duration, 100),
        }
        ab.latencies[instance.ID] = lw
    }

    lw.samples[lw.index] = latency
    lw.index = (lw.index + 1) % len(lw.samples)
    if lw.size < len(lw.samples) {
        lw.size++
    }

    // Update success rate
    sw, exists := ab.successRate[instance.ID]
    if !exists {
        sw = &successWindow{}
        ab.successRate[instance.ID] = sw
    }

    sw.total++
    if success {
        sw.successes++
    }

    // Decay old data
    if sw.total > 100 {
        sw.total = 50
        sw.successes = sw.successes / 2
    }
}

// ServiceClient combines discovery with load balancing
type ServiceClient struct {
    resolver    *ServiceResolver
    balancer    LoadBalancer
    serviceName string

    // Circuit breaker per instance
    breakers    map[string]*CircuitBreaker
    mu          sync.RWMutex
}

// CircuitBreaker prevents requests to failing instances
type CircuitBreaker struct {
    failures    int
    lastFailure time.Time
    state       BreakerState
    threshold   int
    timeout     time.Duration
}

type BreakerState int

const (
    BreakerClosed BreakerState = iota
    BreakerOpen
    BreakerHalfOpen
)

func NewServiceClient(resolver *ServiceResolver, balancer LoadBalancer, serviceName string) *ServiceClient {
    return &ServiceClient{
        resolver:    resolver,
        balancer:    balancer,
        serviceName: serviceName,
        breakers:    make(map[string]*CircuitBreaker),
    }
}

// GetInstance returns a healthy instance for the service
func (sc *ServiceClient) GetInstance(ctx context.Context) (*ServiceInstance, error) {
    resolved, err := sc.resolver.Resolve(sc.serviceName)
    if err != nil {
        return nil, fmt.Errorf("resolution failed: %w", err)
    }

    if len(resolved) == 0 {
        return nil, errors.New("no instances available")
    }

    // Convert to ServiceInstance for balancer
    instances := make([]*ServiceInstance, 0, len(resolved))
    for _, r := range resolved {
        inst := &ServiceInstance{
            ID:   fmt.Sprintf("%s:%d", r.Host, r.Port),
            Host: r.Host,
            Port: r.Port,
        }

        // Check circuit breaker
        if sc.isOpen(inst.ID) {
            continue
        }

        instances = append(instances, inst)
    }

    if len(instances) == 0 {
        return nil, errors.New("all instances are circuit broken")
    }

    return sc.balancer.Select(instances), nil
}

func (sc *ServiceClient) isOpen(instanceID string) bool {
    sc.mu.RLock()
    breaker, exists := sc.breakers[instanceID]
    sc.mu.RUnlock()

    if !exists {
        return false
    }

    switch breaker.state {
    case BreakerOpen:
        if time.Since(breaker.lastFailure) > breaker.timeout {
            breaker.state = BreakerHalfOpen
            return false
        }
        return true
    case BreakerHalfOpen:
        return false
    default:
        return false
    }
}

// ReportResult reports the result of a request to an instance
func (sc *ServiceClient) ReportResult(instance *ServiceInstance, success bool, latency time.Duration) {
    sc.balancer.Report(instance, success, latency)

    sc.mu.Lock()
    defer sc.mu.Unlock()

    breaker, exists := sc.breakers[instance.ID]
    if !exists {
        breaker = &CircuitBreaker{
            threshold: 5,
            timeout:   30 * time.Second,
        }
        sc.breakers[instance.ID] = breaker
    }

    if success {
        breaker.failures = 0
        breaker.state = BreakerClosed
    } else {
        breaker.failures++
        breaker.lastFailure = time.Now()

        if breaker.failures >= breaker.threshold {
            breaker.state = BreakerOpen
        }
    }
}
```

### 5. Kubernetes Service Discovery Integration

For Kubernetes environments, we can watch the API server for service endpoints.

```go
package discovery

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// KubernetesDiscovery watches Kubernetes for service endpoints
type KubernetesDiscovery struct {
    registry    *ServiceRegistry
    namespace   string
    kubeClient  KubernetesClient
    stopCh      chan struct{}
}

// KubernetesClient abstracts Kubernetes API
type KubernetesClient interface {
    WatchEndpoints(ctx context.Context, namespace string) (<-chan EndpointEvent, error)
    GetEndpoints(ctx context.Context, namespace, serviceName string) (*Endpoints, error)
}

// Endpoints represents Kubernetes Endpoints resource
type Endpoints struct {
    Name      string
    Namespace string
    Subsets   []EndpointSubset
}

type EndpointSubset struct {
    Addresses []EndpointAddress
    Ports     []EndpointPort
}

type EndpointAddress struct {
    IP       string
    Hostname string
    NodeName string
    TargetRef *ObjectReference
}

type EndpointPort struct {
    Name     string
    Port     int32
    Protocol string
}

type ObjectReference struct {
    Kind      string
    Name      string
    Namespace string
}

type EndpointEvent struct {
    Type      WatchEventType
    Endpoints *Endpoints
}

type WatchEventType string

const (
    WatchAdded    WatchEventType = "ADDED"
    WatchModified WatchEventType = "MODIFIED"
    WatchDeleted  WatchEventType = "DELETED"
)

// NewKubernetesDiscovery creates a Kubernetes discovery provider
func NewKubernetesDiscovery(registry *ServiceRegistry, kubeClient KubernetesClient, namespace string) *KubernetesDiscovery {
    return &KubernetesDiscovery{
        registry:   registry,
        namespace:  namespace,
        kubeClient: kubeClient,
        stopCh:     make(chan struct{}),
    }
}

// Start begins watching Kubernetes endpoints
func (kd *KubernetesDiscovery) Start(ctx context.Context) error {
    events, err := kd.kubeClient.WatchEndpoints(ctx, kd.namespace)
    if err != nil {
        return fmt.Errorf("failed to watch endpoints: %w", err)
    }

    go kd.processEvents(ctx, events)

    return nil
}

func (kd *KubernetesDiscovery) processEvents(ctx context.Context, events <-chan EndpointEvent) {
    for {
        select {
        case <-ctx.Done():
            return
        case <-kd.stopCh:
            return
        case event := <-events:
            kd.handleEvent(event)
        }
    }
}

func (kd *KubernetesDiscovery) handleEvent(event EndpointEvent) {
    endpoints := event.Endpoints

    switch event.Type {
    case WatchAdded, WatchModified:
        // Sync endpoints to registry
        kd.syncEndpoints(endpoints)

    case WatchDeleted:
        // Remove all instances for this service
        kd.removeService(endpoints.Name)
    }
}

func (kd *KubernetesDiscovery) syncEndpoints(endpoints *Endpoints) {
    serviceName := endpoints.Name

    // Build set of current instances from Kubernetes
    currentInstances := make(map[string]*ServiceInstance)

    for _, subset := range endpoints.Subsets {
        for _, addr := range subset.Addresses {
            for _, port := range subset.Ports {
                instanceID := fmt.Sprintf("%s-%s-%d", serviceName, addr.IP, port.Port)

                instance := &ServiceInstance{
                    ID:          instanceID,
                    ServiceName: serviceName,
                    Host:        addr.IP,
                    Port:        int(port.Port),
                    Status:      HealthPassing,
                    Metadata:    make(map[string]string),
                }

                if addr.NodeName != "" {
                    instance.Metadata["node"] = addr.NodeName
                }
                if port.Name != "" {
                    instance.Metadata["port_name"] = port.Name
                }
                if addr.TargetRef != nil {
                    instance.Metadata["pod"] = addr.TargetRef.Name
                }

                currentInstances[instanceID] = instance
            }
        }
    }

    // Get existing instances from registry
    existingInstances := kd.registry.GetInstances(serviceName)
    existingMap := make(map[string]bool)
    for _, inst := range existingInstances {
        existingMap[inst.ID] = true
    }

    // Add new instances
    for id, instance := range currentInstances {
        if !existingMap[id] {
            kd.registry.Register(instance)
        }
    }

    // Remove stale instances
    for _, inst := range existingInstances {
        if _, exists := currentInstances[inst.ID]; !exists {
            kd.registry.Deregister(serviceName, inst.ID)
        }
    }
}

func (kd *KubernetesDiscovery) removeService(serviceName string) {
    instances := kd.registry.GetInstances(serviceName)
    for _, inst := range instances {
        kd.registry.Deregister(serviceName, inst.ID)
    }
}

// Stop stops the discovery provider
func (kd *KubernetesDiscovery) Stop() {
    close(kd.stopCh)
}

// ServiceMesh provides service discovery with advanced features
type ServiceMesh struct {
    registry       *ServiceRegistry
    loadBalancers  map[string]LoadBalancer
    retryPolicies  map[string]*RetryPolicy
    timeouts       map[string]time.Duration
    mu             sync.RWMutex
}

type RetryPolicy struct {
    MaxRetries      int
    PerTryTimeout   time.Duration
    RetryOn         []string // "5xx", "connection-error", etc.
    BackoffBase     time.Duration
    BackoffMax      time.Duration
}

// NewServiceMesh creates a service mesh
func NewServiceMesh(registry *ServiceRegistry) *ServiceMesh {
    return &ServiceMesh{
        registry:      registry,
        loadBalancers: make(map[string]LoadBalancer),
        retryPolicies: make(map[string]*RetryPolicy),
        timeouts:      make(map[string]time.Duration),
    }
}

// ConfigureService sets up policies for a service
func (sm *ServiceMesh) ConfigureService(serviceName string, lb LoadBalancer, retry *RetryPolicy, timeout time.Duration) {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    sm.loadBalancers[serviceName] = lb
    sm.retryPolicies[serviceName] = retry
    sm.timeouts[serviceName] = timeout
}

// Call makes a service call with retry and timeout
func (sm *ServiceMesh) Call(ctx context.Context, serviceName string, fn func(instance *ServiceInstance) error) error {
    sm.mu.RLock()
    lb := sm.loadBalancers[serviceName]
    retry := sm.retryPolicies[serviceName]
    timeout := sm.timeouts[serviceName]
    sm.mu.RUnlock()

    if lb == nil {
        lb = NewRoundRobinBalancer()
    }
    if retry == nil {
        retry = &RetryPolicy{MaxRetries: 3}
    }
    if timeout == 0 {
        timeout = 30 * time.Second
    }

    instances := sm.registry.GetInstances(serviceName)
    if len(instances) == 0 {
        return fmt.Errorf("no instances available for %s", serviceName)
    }

    var lastErr error
    backoff := retry.BackoffBase

    for attempt := 0; attempt <= retry.MaxRetries; attempt++ {
        // Select instance
        instance := lb.Select(instances)
        if instance == nil {
            return fmt.Errorf("no instance selected")
        }

        // Create timeout context
        callCtx, cancel := context.WithTimeout(ctx, timeout)

        // Make the call
        start := time.Now()
        err := fn(instance)
        duration := time.Since(start)
        cancel()

        if err == nil {
            lb.Report(instance, true, duration)
            return nil
        }

        lb.Report(instance, false, duration)
        lastErr = err

        // Check if we should retry
        if !sm.shouldRetry(err, retry) {
            return err
        }

        // Backoff before retry
        if attempt < retry.MaxRetries {
            time.Sleep(backoff)
            backoff *= 2
            if backoff > retry.BackoffMax {
                backoff = retry.BackoffMax
            }
        }
    }

    return fmt.Errorf("max retries exceeded: %w", lastErr)
}

func (sm *ServiceMesh) shouldRetry(err error, policy *RetryPolicy) bool {
    // Simplified retry logic
    // In real implementation, check error type against policy.RetryOn
    return true
}
```

---

## 🏗️ Architecture

### Service Discovery Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                              SERVICE DISCOVERY ARCHITECTURE                                  │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              SERVICE INSTANCES                                        │   │
│  │                                                                                       │   │
│  │   ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐               │   │
│  │   │  Payment-1  │  │  Payment-2  │  │  Payment-3  │  │  Payment-N  │               │   │
│  │   │  10.0.1.10  │  │  10.0.1.11  │  │  10.0.1.12  │  │  10.0.1.XX  │               │   │
│  │   │  :8080      │  │  :8080      │  │  :8080      │  │  :8080      │               │   │
│  │   └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘               │   │
│  │          │                │                │                │                       │   │
│  │          │    Register    │    Register    │    Register    │                       │   │
│  │          │    + Heartbeat │    + Heartbeat │    + Heartbeat │                       │   │
│  │          │                │                │                │                       │   │
│  └──────────┼────────────────┼────────────────┼────────────────┼───────────────────────┘   │
│             │                │                │                │                            │
│             └────────────────┼────────────────┼────────────────┘                            │
│                              │                │                                             │
│                              ▼                ▼                                             │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              SERVICE REGISTRY (Consul/etcd)                          │   │
│  │                                                                                       │   │
│  │   ┌──────────────────────────────────────────────────────────────────────────────┐  │   │
│  │   │  Registered Services                                                          │  │   │
│  │   │                                                                               │  │   │
│  │   │  payment-service:                                                             │  │   │
│  │   │    ├── payment-1: {host: 10.0.1.10, port: 8080, status: passing}             │  │   │
│  │   │    ├── payment-2: {host: 10.0.1.11, port: 8080, status: passing}             │  │   │
│  │   │    ├── payment-3: {host: 10.0.1.12, port: 8080, status: critical} ← Excluded │  │   │
│  │   │    └── payment-n: {host: 10.0.1.XX, port: 8080, status: passing}             │  │   │
│  │   │                                                                               │  │   │
│  │   │  fraud-service:                                                               │  │   │
│  │   │    ├── fraud-1: {host: 10.0.2.10, port: 8080, status: passing}               │  │   │
│  │   │    └── fraud-2: {host: 10.0.2.11, port: 8080, status: passing}               │  │   │
│  │   │                                                                               │  │   │
│  │   └──────────────────────────────────────────────────────────────────────────────┘  │   │
│  │                                                                                       │   │
│  │   ┌──────────────────────────────────────────────────────────────────────────────┐  │   │
│  │   │  Health Checker                                                               │  │   │
│  │   │    • Runs TCP/HTTP/gRPC checks every 10s                                     │  │   │
│  │   │    • Marks instances critical after 3 failures                               │  │   │
│  │   │    • Restores after 2 successes                                              │  │   │
│  │   └──────────────────────────────────────────────────────────────────────────────┘  │   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                              │                            │                                 │
│             DNS Interface    │                            │  Watch API                      │
│                              ▼                            ▼                                 │
│  ┌───────────────────────────────────────┐  ┌───────────────────────────────────────┐     │
│  │           DNS RESOLUTION              │  │           WATCH UPDATES               │     │
│  │                                       │  │                                       │     │
│  │  Query: payment-service.consul        │  │  Client watches for changes:          │     │
│  │                                       │  │  • New instance registered            │     │
│  │  Response:                            │  │  • Instance deregistered              │     │
│  │  A: 10.0.1.10                         │  │  • Health status changed              │     │
│  │  A: 10.0.1.11                         │  │                                       │     │
│  │  A: 10.0.1.XX                         │  │  Client updates local cache           │     │
│  │  (excludes 10.0.1.12 - critical)      │  │                                       │     │
│  │                                       │  │                                       │     │
│  └───────────────────────────────────────┘  └───────────────────────────────────────┘     │
│                              │                            │                                 │
│                              └──────────────┬─────────────┘                                 │
│                                             │                                               │
│                                             ▼                                               │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              CLIENT SERVICE                                          │   │
│  │                                                                                       │   │
│  │   ┌──────────────────────────────────────────────────────────────────────────────┐  │   │
│  │   │  Order Service                                                                │  │   │
│  │   │                                                                               │  │   │
│  │   │  // Discover payment service                                                  │  │   │
│  │   │  instances := resolver.Resolve("payment-service")                             │  │   │
│  │   │  // Returns: [10.0.1.10:8080, 10.0.1.11:8080, 10.0.1.XX:8080]                 │  │   │
│  │   │                                                                               │  │   │
│  │   │  // Load balance across instances                                             │  │   │
│  │   │  instance := loadBalancer.Select(instances)                                   │  │   │
│  │   │                                                                               │  │   │
│  │   │  // Make request                                                              │  │   │
│  │   │  response := http.Get(fmt.Sprintf("http://%s/process", instance))             │  │   │
│  │   │                                                                               │  │   │
│  │   └──────────────────────────────────────────────────────────────────────────────┘  │   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                             │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Kubernetes Service Discovery

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                           KUBERNETES SERVICE DISCOVERY                                       │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              KUBERNETES CLUSTER                                       │   │
│  │                                                                                       │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │   │
│  │   │  Pods (payment-service)                                                      │   │   │
│  │   │                                                                              │   │   │
│  │   │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                          │   │   │
│  │   │  │ payment-abc │  │ payment-def │  │ payment-ghi │                          │   │   │
│  │   │  │ 10.244.1.5  │  │ 10.244.2.8  │  │ 10.244.3.2  │                          │   │   │
│  │   │  │ Ready: true │  │ Ready: true │  │ Ready: false│ ← Not in Endpoints       │   │   │
│  │   │  └─────────────┘  └─────────────┘  └─────────────┘                          │   │   │
│  │   │                                                                              │   │   │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │   │
│  │                                       │                                              │   │
│  │                       Kubelet reports readiness                                     │   │
│  │                                       │                                              │   │
│  │                                       ▼                                              │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │   │
│  │   │  Endpoints Controller                                                        │   │   │
│  │   │                                                                              │   │   │
│  │   │  Watches: Pods, Services                                                    │   │   │
│  │   │  Creates: Endpoints resources                                               │   │   │
│  │   │                                                                              │   │   │
│  │   │  endpoints/payment-service:                                                  │   │   │
│  │   │    subsets:                                                                  │   │   │
│  │   │    - addresses:                                                              │   │   │
│  │   │      - ip: 10.244.1.5                                                        │   │   │
│  │   │        nodeName: node-1                                                      │   │   │
│  │   │      - ip: 10.244.2.8                                                        │   │   │
│  │   │        nodeName: node-2                                                      │   │   │
│  │   │      ports:                                                                  │   │   │
│  │   │      - port: 8080                                                            │   │   │
│  │   │                                                                              │   │   │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │   │
│  │                                       │                                              │   │
│  │               ┌───────────────────────┴───────────────────────┐                    │   │
│  │               │                                               │                    │   │
│  │               ▼                                               ▼                    │   │
│  │   ┌──────────────────────────────────┐  ┌──────────────────────────────────┐      │   │
│  │   │  CoreDNS                         │  │  kube-proxy                       │      │   │
│  │   │                                  │  │                                   │      │   │
│  │   │  Watches Endpoints               │  │  Watches Endpoints                │      │   │
│  │   │  Serves DNS queries              │  │  Programs iptables/IPVS           │      │   │
│  │   │                                  │  │                                   │      │   │
│  │   │  Query:                          │  │  ClusterIP: 10.96.0.100           │      │   │
│  │   │  payment-service.payments.       │  │                                   │      │   │
│  │   │    svc.cluster.local             │  │  iptables rules:                  │      │   │
│  │   │                                  │  │  10.96.0.100 → 10.244.1.5 (50%)   │      │   │
│  │   │  Response:                       │  │  10.96.0.100 → 10.244.2.8 (50%)   │      │   │
│  │   │  A: 10.96.0.100 (ClusterIP)      │  │                                   │      │   │
│  │   │                                  │  │                                   │      │   │
│  │   └──────────────────────────────────┘  └──────────────────────────────────┘      │   │
│  │                                                                                      │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              CLIENT POD                                              │   │
│  │                                                                                       │   │
│  │   // DNS resolution                                                                  │   │
│  │   resp, _ := http.Get("http://payment-service.payments.svc.cluster.local/api")      │   │
│  │                                                                                       │   │
│  │   // DNS returns ClusterIP: 10.96.0.100                                              │   │
│  │   // kube-proxy NATs to pod IP: 10.244.1.5 or 10.244.2.8                            │   │
│  │   // Request reaches healthy pod                                                     │   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                             │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Service Discovery Mechanisms

| Mechanism | Pros | Cons | Best For |
|-----------|------|------|----------|
| **DNS** | Universal support, simple | TTL caching delays, no health | Static services |
| **Client-side (SDK)** | Fast, direct connections | Library per language, complex | High-performance |
| **Server-side (Load Balancer)** | Language agnostic, simple clients | Extra hop, single point | Simple architectures |
| **Service Mesh (Sidecar)** | Feature-rich, language agnostic | Resource overhead, complexity | Kubernetes, polyglot |

### Consistency vs Availability

| Approach | Consistency | Availability | Latency |
|----------|-------------|--------------|---------|
| **Strong (Raft consensus)** | All nodes see same state | Unavailable during partition | Higher (quorum) |
| **Eventual (Gossip)** | May see stale data | Always available | Low |
| **Cached DNS** | Stale until TTL expires | Very high | Very low |

### Health Check Strategies

| Strategy | Accuracy | Overhead | Failure Detection |
|----------|----------|----------|-------------------|
| **Active (server pulls)** | High | High network load | Fast (check interval) |
| **Passive (TTL heartbeat)** | Medium | Low | Slow (TTL expiry) |
| **Hybrid** | High | Medium | Fast |

---

## 📝 Summary

Service discovery transforms static, fragile configurations into dynamic, resilient systems. Instead of hardcoding IP addresses, services register themselves and discover each other through a central registry or DNS.

**Core components:**

1. **Service Registry**: Source of truth for all service instances
2. **Registration**: Services announce themselves (self-registration or orchestrator)
3. **Health Checking**: Remove unhealthy instances from discovery
4. **Discovery**: Clients query registry for available instances
5. **Load Balancing**: Distribute requests across healthy instances

**Key patterns:**

| Pattern | Description | Use When |
|---------|-------------|----------|
| **Client-side discovery** | Clients query registry directly | Maximum performance |
| **Server-side discovery** | Load balancer queries registry | Simple clients |
| **DNS-based** | Registry exposes DNS interface | Existing DNS infrastructure |
| **Sidecar proxy** | Proxy handles discovery | Service mesh |

**The discovery hierarchy:**

```
Kubernetes:     CoreDNS + kube-proxy (built-in)
Consul:         Registry + DNS + Health + KV (full-featured)
etcd:           Registry + Watch (building block)
Cloud:          AWS Service Discovery, Cloud Map (managed)
DIY:            Custom registry (last resort)
```

Start with what your platform provides (Kubernetes service discovery is excellent). Add Consul or similar only when you need multi-cluster discovery, non-Kubernetes workloads, or advanced traffic management.

---

## ❓ Questions to Think About

### 1. How do we handle service discovery across multiple data centers?

When services span data centers (US-East, US-West, EU), clients need to discover instances in both local and remote regions.

**Strategies:**

1. **Federated registries**: Each DC has its own Consul cluster. They federate to share service information. Clients prefer local instances but can fail over to remote.

2. **Global load balancer**: DNS-based global load balancing (Route53, Cloud DNS) routes to the nearest region. Within each region, local discovery handles instance selection.

3. **Consul WAN federation**: Consul supports WAN gossip between datacenters. Services register in their local DC but are discoverable globally.

**Locality-aware routing:**

```go
func selectInstance(instances []*ServiceInstance, clientRegion string) *ServiceInstance {
    // First, try local region
    local := filterByRegion(instances, clientRegion)
    if len(local) > 0 {
        return loadBalancer.Select(local)
    }

    // Fall back to any region
    return loadBalancer.Select(instances)
}
```

The key trade-off is latency vs availability. Local-only discovery is faster but fails if the local region is down. Global discovery is more resilient but adds cross-region latency.

---

### 2. What happens when the service registry itself becomes unavailable?

If Consul or etcd goes down, services can't discover each other. This is the meta-discovery problem.

**Mitigation strategies:**

1. **Local caching**: Clients cache discovery results. Stale data is better than no data. TTL of 30-60 seconds is reasonable.

2. **Registry clustering**: Run 3-5 registry nodes with Raft consensus. Can survive minority failures.

3. **Fallback to static config**: If discovery fails, fall back to a static list of known instances.

4. **Embedded registry**: Some service meshes embed discovery in the sidecar. No central registry needed.

```go
func resolveWithFallback(serviceName string) ([]*ServiceInstance, error) {
    // Try dynamic discovery
    instances, err := registry.GetInstances(serviceName)
    if err == nil && len(instances) > 0 {
        cache.Set(serviceName, instances)
        return instances, nil
    }

    // Try cache
    if cached := cache.Get(serviceName); cached != nil {
        return cached, nil
    }

    // Fall back to static config
    return staticConfig.GetInstances(serviceName)
}
```

**Design principle**: Service discovery should degrade gracefully, not fail catastrophically. Stale data is almost always better than no data.

---

### 3. How do we handle version routing—sending traffic to specific service versions?

When deploying a new version, you often want to route specific traffic (canary users, beta testers) to the new version while others use the stable version.

**Tag-based routing:**

Services register with version tags:
```go
registry.Register(&ServiceInstance{
    ServiceName: "payment-service",
    Tags:        []string{"version:v2.1.0", "canary:true"},
    Host:        "10.0.1.10",
    Port:        8080,
})
```

Clients request specific versions:
```go
instances := registry.GetInstancesWithTags("payment-service", []string{"version:v2.1.0"})
```

**Header-based routing (service mesh):**

With Istio or similar:
```yaml
apiVersion: networking.istio.io/v1alpha3
kind: VirtualService
spec:
  http:
  - match:
    - headers:
        x-user-group:
          exact: "canary"
    route:
    - destination:
        host: payment-service
        subset: v2
  - route:
    - destination:
        host: payment-service
        subset: v1
```

The service mesh routes based on request headers, enabling fine-grained traffic splitting without application changes.

---

### 4. How should services handle discovery failures gracefully?

When a resolved instance is actually unreachable, the client needs a strategy beyond "fail immediately."

**Retry with failover:**

```go
func callWithFailover(serviceName string, fn func(addr string) error) error {
    instances := resolver.Resolve(serviceName)

    for attempt := 0; attempt < 3; attempt++ {
        instance := loadBalancer.Select(instances)
        err := fn(instance.Address())

        if err == nil {
            return nil
        }

        // Mark instance as unhealthy
        loadBalancer.MarkUnhealthy(instance)

        // Remove from consideration
        instances = removeInstance(instances, instance)
    }

    return errors.New("all instances failed")
}
```

**The key elements:**

1. **Retry on different instances**: Don't retry on the same failing instance
2. **Circuit breaking**: Stop trying instances with high failure rates
3. **Outlier detection**: Automatically eject consistently failing instances
4. **Health feedback**: Report failures back to discovery system

---

### 5. How do we secure service-to-service discovery?

Without security, any service can discover and call any other service. This violates the principle of least privilege.

**Security measures:**

1. **mTLS**: Services authenticate via certificates. Only services with valid certs can register and discover.

2. **ACLs**: Consul ACLs restrict which services can read/write service information.

3. **Intentions**: Consul Connect defines which services can communicate.

```hcl
# Only order-service can call payment-service
service {
  name = "payment-service"
  intentions {
    destination_name = "payment-service"
    source_name      = "order-service"
    action           = "allow"
  }
  intentions {
    destination_name = "payment-service"
    source_name      = "*"
    action           = "deny"
  }
}
```

4. **Network policies**: Kubernetes NetworkPolicies restrict pod-to-pod communication.

The principle: Discovery should only return services the caller is authorized to access.

---

### 6. How do we handle "thundering herd" when a new instance registers?

When a new instance registers, all clients might simultaneously discover it and send traffic, overwhelming the fresh instance.

**Gradual warm-up:**

1. **Delayed registration**: New instance registers but health check initially fails. Passes after warm-up period.

2. **Weight ramping**: New instances start with low weight in load balancer, gradually increasing.

```go
func (lb *WeightedBalancer) OnNewInstance(instance *ServiceInstance) {
    // Start at 10% weight
    lb.SetWeight(instance.ID, 10)

    // Ramp up over 60 seconds
    go func() {
        for weight := 10; weight <= 100; weight += 10 {
            time.Sleep(6 * time.Second)
            lb.SetWeight(instance.ID, weight)
        }
    }()
}
```

3. **Connection pooling**: Clients maintain connection pools. New connections are added gradually, not all at once.

---

### 7. What's the right TTL for cached discovery results?

Short TTLs mean fresher data but more load on the registry. Long TTLs mean stale data but better performance.

**Factors to consider:**

| Factor | Shorter TTL | Longer TTL |
|--------|------------|------------|
| Health check interval | If checks run every 10s, TTL < 10s wastes bandwidth | TTL ≥ check interval |
| Scaling frequency | Frequent scaling needs fresh data | Stable services can cache longer |
| Failure detection | Want fast detection | Can tolerate delayed detection |
| Registry load | High load | Low load |

**Recommended approach:**

- **Active watching**: Use watch/subscribe instead of polling. Get instant updates.
- **Short TTL with jitter**: 10-30 seconds with random jitter prevents thundering herd on cache expiry.
- **Background refresh**: Refresh cache before TTL expires.

```go
func refreshLoop(serviceName string) {
    ttl := 30 * time.Second
    jitter := time.Duration(rand.Intn(5)) * time.Second

    for {
        time.Sleep(ttl - 5*time.Second + jitter) // Refresh before expiry

        instances, err := registry.GetInstances(serviceName)
        if err == nil {
            cache.Set(serviceName, instances)
        }
    }
}
```

---

### 8. How do we debug service discovery issues in production?

"Service A can't reach Service B" is a common support request. How do you diagnose?

**Debugging toolkit:**

1. **DNS verification**: `dig payment-service.consul @consul-dns:8600`
2. **Registry state**: `consul catalog services`, `consul catalog nodes`
3. **Health check status**: `consul health checks payment-service`
4. **Client logs**: Log resolved addresses, selected instances, errors
5. **Network connectivity**: `curl` from client to resolved address

**Common issues:**

| Symptom | Cause | Fix |
|---------|-------|-----|
| No instances returned | Service not registered | Check registration |
| All instances critical | Health checks failing | Check health endpoint |
| Stale instances | TTL not expiring | Check heartbeat |
| Wrong instances | Namespace/tag mismatch | Verify query parameters |
| Intermittent failures | One instance unhealthy | Check individual health |

**Observability integration:**

Log discovery events as structured data:
```json
{
  "event": "service_resolved",
  "service": "payment-service",
  "instances_found": 3,
  "selected_instance": "10.0.1.10:8080",
  "trace_id": "abc123"
}
```

---

### 9. Should we use DNS-based or API-based service discovery?

Both have trade-offs.

**DNS-based (Consul DNS, CoreDNS):**

Pros:
- Works with any language, no SDK needed
- Standard tooling (dig, nslookup)
- Existing application code works

Cons:
- TTL caching causes staleness
- No rich metadata (tags, weights)
- No watch capability

**API-based (Consul HTTP, Kubernetes client):**

Pros:
- Instant updates via watch
- Rich metadata and filtering
- Fine-grained control

Cons:
- Requires client library
- More complex integration
- Language-specific implementations

**Recommendation:**

Use DNS for:
- Legacy applications
- Simple discovery needs
- Quick prototyping

Use API for:
- New microservices
- Need for tags, metadata
- Client-side load balancing

Many systems use both: DNS for simple cases, API for advanced features.

---

### 10. How does service discovery integrate with service mesh?

In service mesh architectures (Istio, Linkerd), the sidecar proxy handles discovery.

**The flow:**

1. Application calls `http://payment-service/api` (no port, no IP)
2. Sidecar intercepts the request
3. Sidecar queries discovery (Kubernetes API, Consul)
4. Sidecar selects instance with load balancing
5. Sidecar establishes mTLS connection to destination sidecar
6. Request reaches payment-service

**Application changes:**

```go
// Before service mesh
resp, _ := http.Get("http://10.0.1.10:8080/api")

// With service mesh
resp, _ := http.Get("http://payment-service/api")
// Sidecar handles the rest
```

**Benefits:**

- Language-agnostic (proxy handles everything)
- Consistent policies (retries, timeouts, mTLS)
- Rich observability (proxy reports metrics)

**Trade-offs:**

- Resource overhead (sidecar per pod)
- Latency overhead (extra hop)
- Operational complexity (proxy configuration)

Service mesh is the modern approach for Kubernetes environments, but simpler discovery may suffice for smaller deployments.

---

*Next in Part 47: We'll explore configuration management—how to manage distributed configuration, feature flags, and secrets at scale.*
