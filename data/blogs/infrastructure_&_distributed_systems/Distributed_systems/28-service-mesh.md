---
title: "Service Mesh Architecture - Modern Service Communication"
description: "Understanding service mesh, sidecars, observability, traffic control, and secure service-to-service communication."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["service-mesh", "microservices", "observability", "security"]
date: "2024-02-28"
author: "DevSwiftTools"
readtime: "55"
---

# Part 28: Service Mesh Architecture - Modern Service Communication

## 🔥 The Problem

We have broken our monolith into 200 microservices. Each service team celebrates their autonomy. Then reality hits.

**The Monday Morning Incident:**

Payment service calls Order service which calls Inventory service which calls Shipping service. At 9:15 AM, Inventory service starts returning errors. Within 3 minutes:

- Payment service retry storms amplify the load 10x
- Order service circuit breakers trip inconsistently (some pods have them, some don't)
- Shipping service times out waiting for Inventory
- Customer-facing latency spikes from 50ms to 12 seconds
- 15% of orders fail silently—customers charged but orders not placed

**Post-mortem reveals the chaos:**

- 47 services have retry logic implemented differently
- 23 services have no circuit breakers
- 12 services have inconsistent timeout configurations
- mTLS is enabled on 60% of connections (the other 40% are plaintext)
- We cannot trace a single request through all 7 services it touched
- Each team has different logging formats—correlating events is manual

**The numbers that hurt:**

- 4 hours to identify the root cause (no distributed tracing)
- $340,000 in failed transactions
- 2,400 customer support tickets
- 3 days to coordinate timeout changes across 15 teams

**The deeper problem:**

Every service team is solving the same problems:
- Service discovery
- Load balancing
- Retries and circuit breakers
- Mutual TLS
- Metrics and tracing
- Authorization policies

They solve them differently, inconsistently, and often incorrectly. Business logic drowns in infrastructure concerns. A 50-line feature becomes 500 lines with error handling, retries, and observability.

---

## 💡 Inspiration

**The Network Engineer's Insight (2015):**

Network engineers had solved this decades ago. The physical network doesn't require each application to implement TCP/IP, routing, or encryption. The infrastructure handles it transparently.

Why should microservices be different?

**Linkerd's Birth (2016):**

Buoyant, founded by Twitter infrastructure engineers, released Linkerd—the first "service mesh." They had seen Twitter's internal infrastructure (Finagle) solve these problems at scale. The insight: extract communication logic from applications into a dedicated infrastructure layer.

**The Sidecar Revolution (2017):**

Istio introduced the sidecar proxy pattern using Envoy. Instead of a shared proxy, each service gets its own proxy container. This proxy intercepts all network traffic, adding resilience, security, and observability without application changes.

```
Traditional:   [App] ←--network--→ [App]
                ↓                    ↓
              (retries, TLS, metrics all in app code)

Service Mesh:  [App] ←→ [Proxy] ←--network--→ [Proxy] ←→ [App]
                         ↓                      ↓
                       (retries, TLS, metrics in proxy)
```

**Industry Adoption:**

- 2018: Google, IBM, Lyft adopt Istio in production
- 2019: AWS App Mesh, Microsoft OSM launched
- 2020: Linkerd 2.0 with Rust-based proxy (lower resource usage)
- 2021: Cilium service mesh using eBPF (kernel-level networking)
- 2022: 76% of organizations using or evaluating service mesh (CNCF survey)
- 2023: Ambient mesh (sidecar-less architectures) emerging

---

## 🛠️ The Solution

A service mesh is a **dedicated infrastructure layer** for service-to-service communication. It provides traffic management, security, and observability without requiring application code changes.

### Core Components

| Component | Role | Examples |
|-----------|------|----------|
| **Data Plane** | Proxies that intercept traffic | Envoy, Linkerd-proxy |
| **Control Plane** | Manages proxy configuration | Istiod, Linkerd control plane |
| **Sidecar Proxy** | Per-service proxy container | Injected via Kubernetes admission |
| **Service Discovery** | Tracks healthy endpoints | Kubernetes, Consul |
| **Certificate Authority** | Issues mTLS certificates | SPIFFE/SPIRE |

### Traffic Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        Control Plane                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐│
│  │  Config  │  │Certificate│  │  Service │  │     Policy       ││
│  │  Server  │  │ Authority │  │ Registry │  │    Enforcement   ││
│  └────┬─────┘  └─────┬─────┘  └────┬─────┘  └────────┬─────────┘│
└───────┼──────────────┼─────────────┼─────────────────┼──────────┘
        │              │             │                 │
        ▼              ▼             ▼                 ▼
   ┌─────────────────────────────────────────────────────────┐
   │                       Data Plane                         │
   │                                                          │
   │  ┌─────────────┐          mTLS           ┌─────────────┐│
   │  │   Pod A     │                         │   Pod B     ││
   │  │ ┌─────────┐ │◄───────────────────────►│ ┌─────────┐ ││
   │  │ │  App    │ │                         │ │  App    │ ││
   │  │ └────┬────┘ │                         │ └────▲────┘ ││
   │  │      │      │                         │      │      ││
   │  │ ┌────▼────┐ │                         │ ┌────┴────┐ ││
   │  │ │ Sidecar │ │═════════════════════════│ │ Sidecar │ ││
   │  │ │  Proxy  │ │    Encrypted Traffic    │ │  Proxy  │ ││
   │  │ └─────────┘ │                         │ └─────────┘ ││
   │  └─────────────┘                         └─────────────┘│
   └─────────────────────────────────────────────────────────┘
```

### Feature Summary

| Category | Features | Implementation |
|----------|----------|----------------|
| **Traffic** | Load balancing, retries, timeouts | Proxy-level |
| **Resilience** | Circuit breakers, rate limits | Proxy-level |
| **Security** | mTLS, authorization policies | Proxy + CA |
| **Observability** | Metrics, traces, access logs | Proxy + Control plane |
| **Routing** | Canary, A/B testing, mirroring | Control plane config |

---

## 🔍 Detailed Explanation

### The Sidecar Proxy Pattern

The sidecar proxy is the foundation of service mesh. It's a dedicated container that runs alongside each service instance, intercepting all inbound and outbound network traffic.

```go
package servicemesh

import (
    "context"
    "crypto/tls"
    "crypto/x509"
    "encoding/json"
    "fmt"
    "io"
    "net"
    "net/http"
    "net/http/httputil"
    "os"
    "strings"
    "sync"
    "sync/atomic"
    "time"
)

// SidecarConfig holds all configuration for the sidecar proxy.
// These values typically come from the control plane via xDS API.
type SidecarConfig struct {
    // Service identification
    ServiceName string // Name of the service this sidecar is attached to
    ServicePort int    // Port the application listens on (e.g., 8080)
    ProxyPort   int    // Port the sidecar listens on (e.g., 15001)
    AdminPort   int    // Admin endpoint for health/metrics (e.g., 15000)

    // Traffic management
    RetryAttempts     int           // Max retry attempts for failed requests
    RetryBackoff      time.Duration // Initial backoff between retries
    RequestTimeout    time.Duration // Timeout for outbound requests
    IdleTimeout       time.Duration // Keep-alive timeout for connections
    MaxConnections    int           // Max concurrent connections per upstream

    // Circuit breaker settings
    CBConsecutiveFailures int           // Failures before opening circuit
    CBTimeout             time.Duration // Time to wait before half-open
    CBMaxRequests         int           // Requests allowed in half-open state

    // Rate limiting (local to this proxy)
    InboundRateLimit  int // Requests per second for inbound traffic
    OutboundRateLimit int // Requests per second for outbound traffic

    // Security
    EnableMTLS     bool   // Whether to require mutual TLS
    CertPath       string // Path to service certificate
    KeyPath        string // Path to private key
    CAPath         string // Path to CA certificate bundle
    CertRotateTime time.Duration // How often to check for cert rotation

    // Observability
    EnableTracing       bool    // Whether to propagate trace headers
    TraceSamplingRate   float64 // Percentage of requests to trace (0.0-1.0)
    MetricsEnabled      bool    // Whether to collect metrics
    AccessLogEnabled    bool    // Whether to log all requests
}

// Sidecar represents a sidecar proxy instance. It intercepts all traffic
// to and from the service, applying policies like retries, circuit breaking,
// rate limiting, mTLS, and observability collection.
type Sidecar struct {
    config *SidecarConfig

    // Core components
    loadBalancer   *LoadBalancer      // Selects healthy backends
    circuitBreaker *CircuitBreakerRegistry // Per-service circuit breakers
    rateLimiter    *MultiRateLimiter  // Rate limiting for inbound/outbound
    retrier        *Retrier           // Retry logic with backoff
    tracer         *Tracer            // Distributed tracing
    metrics        *MetricsCollector  // Prometheus-style metrics

    // TLS handling
    tlsConfig   *tls.Config
    certManager *CertificateManager

    // Service discovery
    discovery ServiceDiscovery

    // Connection pools (per upstream service)
    pools sync.Map // map[string]*ConnectionPool

    // HTTP server for inbound traffic
    inboundServer *http.Server

    // Admin server for health/metrics
    adminServer *http.Server

    // Lifecycle
    ctx    context.Context
    cancel context.CancelFunc
    wg     sync.WaitGroup
}

// NewSidecar creates and initializes a sidecar proxy with all its components.
// This would typically be called by the sidecar injector when the pod starts.
func NewSidecar(cfg *SidecarConfig, discovery ServiceDiscovery) (*Sidecar, error) {
    ctx, cancel := context.WithCancel(context.Background())

    s := &Sidecar{
        config:    cfg,
        discovery: discovery,
        ctx:       ctx,
        cancel:    cancel,
    }

    // Initialize load balancer with default algorithm (P2C)
    s.loadBalancer = NewLoadBalancer(LoadBalancerP2C)

    // Initialize circuit breaker registry (one breaker per upstream service)
    s.circuitBreaker = NewCircuitBreakerRegistry(CircuitBreakerConfig{
        ConsecutiveFailures: cfg.CBConsecutiveFailures,
        Timeout:             cfg.CBTimeout,
        MaxHalfOpenRequests: cfg.CBMaxRequests,
    })

    // Initialize rate limiters for inbound and outbound traffic
    s.rateLimiter = NewMultiRateLimiter(
        cfg.InboundRateLimit,
        cfg.OutboundRateLimit,
    )

    // Initialize retrier with exponential backoff
    s.retrier = NewRetrier(RetrierConfig{
        MaxAttempts:  cfg.RetryAttempts,
        InitialDelay: cfg.RetryBackoff,
        MaxDelay:     cfg.RetryBackoff * 10,
        Multiplier:   2.0,
    })

    // Initialize tracer
    s.tracer = NewTracer(cfg.ServiceName, cfg.TraceSamplingRate)

    // Initialize metrics collector
    s.metrics = NewMetricsCollector(cfg.ServiceName)

    // Setup mTLS if enabled
    if cfg.EnableMTLS {
        certManager, err := NewCertificateManager(cfg.CertPath, cfg.KeyPath, cfg.CAPath)
        if err != nil {
            cancel()
            return nil, fmt.Errorf("failed to initialize certificate manager: %w", err)
        }
        s.certManager = certManager
        s.tlsConfig = certManager.GetTLSConfig()
    }

    return s, nil
}

// Start begins the sidecar proxy, listening for inbound and admin traffic.
func (s *Sidecar) Start() error {
    // Start inbound traffic listener
    inboundMux := http.NewServeMux()
    inboundMux.HandleFunc("/", s.handleInbound)

    s.inboundServer = &http.Server{
        Addr:         fmt.Sprintf(":%d", s.config.ProxyPort),
        Handler:      inboundMux,
        TLSConfig:    s.tlsConfig,
        ReadTimeout:  30 * time.Second,
        WriteTimeout: 30 * time.Second,
        IdleTimeout:  s.config.IdleTimeout,
    }

    // Start admin server (health checks, metrics, config dump)
    adminMux := http.NewServeMux()
    adminMux.HandleFunc("/healthz", s.handleHealth)
    adminMux.HandleFunc("/ready", s.handleReady)
    adminMux.HandleFunc("/metrics", s.handleMetrics)
    adminMux.HandleFunc("/config_dump", s.handleConfigDump)

    s.adminServer = &http.Server{
        Addr:    fmt.Sprintf(":%d", s.config.AdminPort),
        Handler: adminMux,
    }

    // Start service discovery watcher
    s.wg.Add(1)
    go s.watchServiceDiscovery()

    // Start certificate rotation watcher if mTLS enabled
    if s.config.EnableMTLS {
        s.wg.Add(1)
        go s.watchCertificateRotation()
    }

    // Start metrics pusher (pushes to control plane)
    s.wg.Add(1)
    go s.pushMetricsPeriodically()

    // Start admin server in goroutine
    s.wg.Add(1)
    go func() {
        defer s.wg.Done()
        if err := s.adminServer.ListenAndServe(); err != http.ErrServerClosed {
            fmt.Printf("Admin server error: %v\n", err)
        }
    }()

    // Start inbound server (blocks)
    if s.config.EnableMTLS {
        return s.inboundServer.ListenAndServeTLS("", "")
    }
    return s.inboundServer.ListenAndServe()
}

// handleInbound processes all incoming requests to the service.
// It applies rate limiting, extracts trace context, forwards to the app,
// and records metrics.
func (s *Sidecar) handleInbound(w http.ResponseWriter, r *http.Request) {
    start := time.Now()

    // Check if this is an outbound proxy request (to another service)
    if strings.HasPrefix(r.URL.Path, "/proxy/") {
        s.handleOutbound(w, r)
        return
    }

    // Extract or create trace context
    ctx := s.tracer.ExtractContext(r.Context(), r.Header)
    span := s.tracer.StartSpan(ctx, "inbound", map[string]string{
        "http.method": r.Method,
        "http.url":    r.URL.String(),
    })
    defer span.End()

    // Apply inbound rate limiting
    if !s.rateLimiter.AllowInbound() {
        s.metrics.IncrementCounter("inbound_rate_limited_total", nil)
        span.SetTag("error", "rate_limited")
        http.Error(w, "Rate limit exceeded", http.StatusTooManyRequests)
        return
    }

    // Verify client certificate if mTLS enabled
    if s.config.EnableMTLS {
        if r.TLS == nil || len(r.TLS.PeerCertificates) == 0 {
            s.metrics.IncrementCounter("inbound_mtls_failed_total", nil)
            span.SetTag("error", "mtls_required")
            http.Error(w, "Client certificate required", http.StatusForbidden)
            return
        }
        // Extract service identity from certificate
        clientService := extractServiceIdentity(r.TLS.PeerCertificates[0])
        span.SetTag("source.service", clientService)
    }

    // Forward request to local application
    targetURL := fmt.Sprintf("http://localhost:%d%s", s.config.ServicePort, r.URL.RequestURI())
    proxyReq, err := http.NewRequestWithContext(ctx, r.Method, targetURL, r.Body)
    if err != nil {
        s.metrics.IncrementCounter("inbound_error_total", map[string]string{"error": "request_creation"})
        http.Error(w, "Internal error", http.StatusInternalServerError)
        return
    }

    // Copy headers from original request
    copyHeaders(proxyReq.Header, r.Header)

    // Inject trace headers for the application
    s.tracer.InjectHeaders(span, proxyReq.Header)

    // Forward to local service
    client := &http.Client{Timeout: s.config.RequestTimeout}
    resp, err := client.Do(proxyReq)

    // Record metrics
    duration := time.Since(start)
    labels := map[string]string{
        "method":      r.Method,
        "status_code": "0",
    }

    if err != nil {
        s.metrics.IncrementCounter("inbound_error_total", map[string]string{"error": "upstream_error"})
        span.SetTag("error", err.Error())
        http.Error(w, "Service unavailable", http.StatusBadGateway)
        return
    }
    defer resp.Body.Close()

    labels["status_code"] = fmt.Sprintf("%d", resp.StatusCode)
    s.metrics.IncrementCounter("inbound_request_total", labels)
    s.metrics.ObserveHistogram("inbound_request_duration_seconds", duration.Seconds(), labels)

    // Copy response headers
    copyHeaders(w.Header(), resp.Header)
    w.WriteHeader(resp.StatusCode)
    io.Copy(w, resp.Body)

    span.SetTag("http.status_code", resp.StatusCode)
}

// handleOutbound processes outgoing requests from the service to other services.
// It handles service discovery, load balancing, retries, circuit breaking, and mTLS.
func (s *Sidecar) handleOutbound(w http.ResponseWriter, r *http.Request) {
    start := time.Now()

    // Parse target service from path: /proxy/{service}/{path...}
    pathParts := strings.SplitN(strings.TrimPrefix(r.URL.Path, "/proxy/"), "/", 2)
    if len(pathParts) == 0 || pathParts[0] == "" {
        http.Error(w, "Invalid proxy path", http.StatusBadRequest)
        return
    }

    targetService := pathParts[0]
    targetPath := "/"
    if len(pathParts) > 1 {
        targetPath = "/" + pathParts[1]
    }

    // Extract or create trace context
    ctx := s.tracer.ExtractContext(r.Context(), r.Header)
    span := s.tracer.StartSpan(ctx, fmt.Sprintf("outbound:%s", targetService), map[string]string{
        "http.method":     r.Method,
        "target.service":  targetService,
        "target.path":     targetPath,
    })
    defer span.End()

    // Apply outbound rate limiting
    if !s.rateLimiter.AllowOutbound() {
        s.metrics.IncrementCounter("outbound_rate_limited_total", map[string]string{"service": targetService})
        span.SetTag("error", "rate_limited")
        http.Error(w, "Rate limit exceeded", http.StatusTooManyRequests)
        return
    }

    // Check circuit breaker
    if !s.circuitBreaker.Allow(targetService) {
        s.metrics.IncrementCounter("outbound_circuit_open_total", map[string]string{"service": targetService})
        span.SetTag("error", "circuit_open")
        http.Error(w, "Service unavailable (circuit open)", http.StatusServiceUnavailable)
        return
    }

    // Discover service endpoints
    endpoints, err := s.discovery.GetEndpoints(ctx, targetService)
    if err != nil || len(endpoints) == 0 {
        s.metrics.IncrementCounter("outbound_discovery_failed_total", map[string]string{"service": targetService})
        span.SetTag("error", "service_not_found")
        http.Error(w, "Service not found", http.StatusServiceUnavailable)
        return
    }

    // Read request body (needed for retries)
    bodyBytes, err := io.ReadAll(r.Body)
    if err != nil {
        http.Error(w, "Failed to read request body", http.StatusBadRequest)
        return
    }

    // Execute with retries
    var lastErr error
    var lastResp *http.Response

    err = s.retrier.Execute(ctx, func(attempt int) error {
        // Select endpoint using load balancer
        endpoint := s.loadBalancer.Select(endpoints)
        span.Log(fmt.Sprintf("Attempt %d: trying endpoint %s", attempt, endpoint))

        // Build target URL
        scheme := "http"
        if s.config.EnableMTLS {
            scheme = "https"
        }
        targetURL := fmt.Sprintf("%s://%s%s", scheme, endpoint, targetPath)
        if r.URL.RawQuery != "" {
            targetURL += "?" + r.URL.RawQuery
        }

        // Create outbound request
        outReq, err := http.NewRequestWithContext(ctx, r.Method, targetURL, strings.NewReader(string(bodyBytes)))
        if err != nil {
            return fmt.Errorf("failed to create request: %w", err)
        }

        // Copy headers
        copyHeaders(outReq.Header, r.Header)

        // Remove hop-by-hop headers
        removeHopByHopHeaders(outReq.Header)

        // Inject trace headers
        s.tracer.InjectHeaders(span, outReq.Header)

        // Get or create connection pool for this service
        pool := s.getConnectionPool(targetService)
        client := pool.GetClient(s.tlsConfig)

        // Execute request
        resp, err := client.Do(outReq)
        if err != nil {
            s.circuitBreaker.RecordFailure(targetService)
            s.loadBalancer.RecordFailure(endpoint)
            lastErr = err
            return err
        }

        // Check if response indicates retry-able error
        if resp.StatusCode >= 500 && resp.StatusCode != 501 {
            resp.Body.Close()
            s.circuitBreaker.RecordFailure(targetService)
            s.loadBalancer.RecordFailure(endpoint)
            lastErr = fmt.Errorf("server error: %d", resp.StatusCode)
            return lastErr
        }

        // Success
        s.circuitBreaker.RecordSuccess(targetService)
        s.loadBalancer.RecordSuccess(endpoint)
        lastResp = resp
        return nil
    })

    // Record metrics
    duration := time.Since(start)
    labels := map[string]string{
        "service":     targetService,
        "method":      r.Method,
        "status_code": "0",
    }

    if lastResp != nil {
        labels["status_code"] = fmt.Sprintf("%d", lastResp.StatusCode)
        s.metrics.IncrementCounter("outbound_request_total", labels)
        s.metrics.ObserveHistogram("outbound_request_duration_seconds", duration.Seconds(), labels)

        // Copy response to client
        copyHeaders(w.Header(), lastResp.Header)
        w.WriteHeader(lastResp.StatusCode)
        io.Copy(w, lastResp.Body)
        lastResp.Body.Close()

        span.SetTag("http.status_code", lastResp.StatusCode)
    } else {
        s.metrics.IncrementCounter("outbound_error_total", map[string]string{
            "service": targetService,
            "error":   "all_retries_failed",
        })
        span.SetTag("error", lastErr.Error())
        http.Error(w, fmt.Sprintf("All retries failed: %v", lastErr), http.StatusBadGateway)
    }
}
```

### Load Balancer with Health-Aware Selection

The load balancer tracks endpoint health and uses algorithms that account for latency and error rates.

```go
// LoadBalancerAlgorithm defines the load balancing strategy
type LoadBalancerAlgorithm int

const (
    LoadBalancerRoundRobin LoadBalancerAlgorithm = iota
    LoadBalancerLeastConnections
    LoadBalancerP2C // Power of Two Choices
    LoadBalancerWeightedRoundRobin
)

// EndpointStats tracks health and performance metrics for an endpoint
type EndpointStats struct {
    Address           string
    ActiveConnections int64
    TotalRequests     int64
    TotalFailures     int64
    AvgLatencyMs      float64
    LastFailure       time.Time
    Weight            int // For weighted algorithms
    Healthy           bool
    mu                sync.RWMutex
}

// LoadBalancer selects healthy endpoints using configurable algorithms.
// It maintains per-endpoint statistics to make informed decisions.
type LoadBalancer struct {
    algorithm LoadBalancerAlgorithm
    endpoints sync.Map // map[string]*EndpointStats
    counter   uint64   // For round-robin
    mu        sync.RWMutex
}

// NewLoadBalancer creates a load balancer with the specified algorithm
func NewLoadBalancer(algo LoadBalancerAlgorithm) *LoadBalancer {
    return &LoadBalancer{
        algorithm: algo,
    }
}

// Select chooses an endpoint from the given list using the configured algorithm
func (lb *LoadBalancer) Select(endpoints []string) string {
    if len(endpoints) == 0 {
        return ""
    }
    if len(endpoints) == 1 {
        return endpoints[0]
    }

    // Ensure we have stats for all endpoints
    for _, ep := range endpoints {
        lb.endpoints.LoadOrStore(ep, &EndpointStats{
            Address: ep,
            Weight:  100,
            Healthy: true,
        })
    }

    switch lb.algorithm {
    case LoadBalancerRoundRobin:
        return lb.selectRoundRobin(endpoints)
    case LoadBalancerLeastConnections:
        return lb.selectLeastConnections(endpoints)
    case LoadBalancerP2C:
        return lb.selectP2C(endpoints)
    case LoadBalancerWeightedRoundRobin:
        return lb.selectWeightedRoundRobin(endpoints)
    default:
        return lb.selectRoundRobin(endpoints)
    }
}

// selectRoundRobin distributes requests evenly across all endpoints
func (lb *LoadBalancer) selectRoundRobin(endpoints []string) string {
    // Filter healthy endpoints
    healthy := lb.filterHealthy(endpoints)
    if len(healthy) == 0 {
        // Fall back to all endpoints if none healthy
        healthy = endpoints
    }

    idx := atomic.AddUint64(&lb.counter, 1) - 1
    return healthy[idx%uint64(len(healthy))]
}

// selectLeastConnections picks the endpoint with fewest active connections
func (lb *LoadBalancer) selectLeastConnections(endpoints []string) string {
    healthy := lb.filterHealthy(endpoints)
    if len(healthy) == 0 {
        healthy = endpoints
    }

    var minConn int64 = -1
    var selected string

    for _, ep := range healthy {
        if stats, ok := lb.endpoints.Load(ep); ok {
            s := stats.(*EndpointStats)
            conn := atomic.LoadInt64(&s.ActiveConnections)
            if minConn == -1 || conn < minConn {
                minConn = conn
                selected = ep
            }
        }
    }

    if selected == "" {
        return healthy[0]
    }
    return selected
}

// selectP2C implements Power of Two Choices algorithm.
// It randomly selects two endpoints and picks the better one.
// This provides better load distribution than random while avoiding
// the thundering herd problem of least-connections.
func (lb *LoadBalancer) selectP2C(endpoints []string) string {
    healthy := lb.filterHealthy(endpoints)
    if len(healthy) == 0 {
        healthy = endpoints
    }
    if len(healthy) == 1 {
        return healthy[0]
    }

    // Pick two random endpoints
    idx1 := int(atomic.AddUint64(&lb.counter, 1)) % len(healthy)
    idx2 := (idx1 + 1 + int(time.Now().UnixNano())%len(healthy)) % len(healthy)
    if idx2 == idx1 {
        idx2 = (idx1 + 1) % len(healthy)
    }

    ep1 := healthy[idx1]
    ep2 := healthy[idx2]

    // Compare and pick the better one
    stats1, _ := lb.endpoints.Load(ep1)
    stats2, _ := lb.endpoints.Load(ep2)

    s1 := stats1.(*EndpointStats)
    s2 := stats2.(*EndpointStats)

    // Score based on connections and latency
    score1 := float64(atomic.LoadInt64(&s1.ActiveConnections)) + s1.AvgLatencyMs/100
    score2 := float64(atomic.LoadInt64(&s2.ActiveConnections)) + s2.AvgLatencyMs/100

    if score1 <= score2 {
        return ep1
    }
    return ep2
}

// filterHealthy returns only healthy endpoints
func (lb *LoadBalancer) filterHealthy(endpoints []string) []string {
    var healthy []string
    for _, ep := range endpoints {
        if stats, ok := lb.endpoints.Load(ep); ok {
            s := stats.(*EndpointStats)
            s.mu.RLock()
            isHealthy := s.Healthy
            s.mu.RUnlock()
            if isHealthy {
                healthy = append(healthy, ep)
            }
        } else {
            // Unknown endpoint, assume healthy
            healthy = append(healthy, ep)
        }
    }
    return healthy
}

// RecordSuccess updates endpoint stats after a successful request
func (lb *LoadBalancer) RecordSuccess(endpoint string) {
    if stats, ok := lb.endpoints.Load(endpoint); ok {
        s := stats.(*EndpointStats)
        atomic.AddInt64(&s.TotalRequests, 1)
        s.mu.Lock()
        s.Healthy = true
        s.mu.Unlock()
    }
}

// RecordFailure updates endpoint stats after a failed request
func (lb *LoadBalancer) RecordFailure(endpoint string) {
    if stats, ok := lb.endpoints.Load(endpoint); ok {
        s := stats.(*EndpointStats)
        atomic.AddInt64(&s.TotalRequests, 1)
        atomic.AddInt64(&s.TotalFailures, 1)

        s.mu.Lock()
        s.LastFailure = time.Now()
        // Mark unhealthy if failure rate exceeds threshold
        total := atomic.LoadInt64(&s.TotalRequests)
        failures := atomic.LoadInt64(&s.TotalFailures)
        if total > 10 && float64(failures)/float64(total) > 0.5 {
            s.Healthy = false
        }
        s.mu.Unlock()
    }
}

// RecordLatency updates the average latency for an endpoint
func (lb *LoadBalancer) RecordLatency(endpoint string, latency time.Duration) {
    if stats, ok := lb.endpoints.Load(endpoint); ok {
        s := stats.(*EndpointStats)
        s.mu.Lock()
        // Exponential moving average
        alpha := 0.1
        s.AvgLatencyMs = alpha*float64(latency.Milliseconds()) + (1-alpha)*s.AvgLatencyMs
        s.mu.Unlock()
    }
}

// IncrementConnections increases the active connection count
func (lb *LoadBalancer) IncrementConnections(endpoint string) {
    if stats, ok := lb.endpoints.Load(endpoint); ok {
        s := stats.(*EndpointStats)
        atomic.AddInt64(&s.ActiveConnections, 1)
    }
}

// DecrementConnections decreases the active connection count
func (lb *LoadBalancer) DecrementConnections(endpoint string) {
    if stats, ok := lb.endpoints.Load(endpoint); ok {
        s := stats.(*EndpointStats)
        atomic.AddInt64(&s.ActiveConnections, -1)
    }
}
```

### Circuit Breaker Registry

Each upstream service gets its own circuit breaker to prevent cascading failures.

```go
// CircuitState represents the current state of a circuit breaker
type CircuitState int

const (
    CircuitClosed   CircuitState = iota // Normal operation, requests flow through
    CircuitOpen                          // Failures detected, requests rejected
    CircuitHalfOpen                      // Testing if service recovered
)

func (s CircuitState) String() string {
    switch s {
    case CircuitClosed:
        return "closed"
    case CircuitOpen:
        return "open"
    case CircuitHalfOpen:
        return "half-open"
    default:
        return "unknown"
    }
}

// CircuitBreakerConfig defines circuit breaker parameters
type CircuitBreakerConfig struct {
    ConsecutiveFailures int           // Failures to trigger open state
    Timeout             time.Duration // Time before attempting half-open
    MaxHalfOpenRequests int           // Requests allowed in half-open state
    SuccessThreshold    int           // Successes in half-open to close circuit
}

// CircuitBreaker implements the circuit breaker pattern for a single service.
// It tracks failures and opens the circuit to prevent cascade failures.
type CircuitBreaker struct {
    config CircuitBreakerConfig

    state              CircuitState
    consecutiveFailures int
    consecutiveSuccesses int
    lastFailure        time.Time
    halfOpenRequests   int

    mu sync.RWMutex
}

// NewCircuitBreaker creates a circuit breaker with the given config
func NewCircuitBreaker(cfg CircuitBreakerConfig) *CircuitBreaker {
    return &CircuitBreaker{
        config: cfg,
        state:  CircuitClosed,
    }
}

// Allow checks if a request should be allowed through.
// Returns false if circuit is open.
func (cb *CircuitBreaker) Allow() bool {
    cb.mu.Lock()
    defer cb.mu.Unlock()

    switch cb.state {
    case CircuitClosed:
        return true

    case CircuitOpen:
        // Check if timeout has elapsed
        if time.Since(cb.lastFailure) > cb.config.Timeout {
            cb.state = CircuitHalfOpen
            cb.halfOpenRequests = 0
            cb.consecutiveSuccesses = 0
            return true
        }
        return false

    case CircuitHalfOpen:
        // Allow limited requests in half-open state
        if cb.halfOpenRequests < cb.config.MaxHalfOpenRequests {
            cb.halfOpenRequests++
            return true
        }
        return false

    default:
        return true
    }
}

// RecordSuccess records a successful request
func (cb *CircuitBreaker) RecordSuccess() {
    cb.mu.Lock()
    defer cb.mu.Unlock()

    cb.consecutiveFailures = 0

    if cb.state == CircuitHalfOpen {
        cb.consecutiveSuccesses++
        if cb.consecutiveSuccesses >= cb.config.SuccessThreshold {
            // Service recovered, close circuit
            cb.state = CircuitClosed
            cb.consecutiveSuccesses = 0
        }
    }
}

// RecordFailure records a failed request
func (cb *CircuitBreaker) RecordFailure() {
    cb.mu.Lock()
    defer cb.mu.Unlock()

    cb.consecutiveFailures++
    cb.lastFailure = time.Now()
    cb.consecutiveSuccesses = 0

    switch cb.state {
    case CircuitClosed:
        if cb.consecutiveFailures >= cb.config.ConsecutiveFailures {
            cb.state = CircuitOpen
        }

    case CircuitHalfOpen:
        // Any failure in half-open state reopens the circuit
        cb.state = CircuitOpen
    }
}

// State returns the current circuit state
func (cb *CircuitBreaker) State() CircuitState {
    cb.mu.RLock()
    defer cb.mu.RUnlock()
    return cb.state
}

// CircuitBreakerRegistry manages circuit breakers for multiple services
type CircuitBreakerRegistry struct {
    config   CircuitBreakerConfig
    breakers sync.Map // map[string]*CircuitBreaker
}

// NewCircuitBreakerRegistry creates a registry with default config
func NewCircuitBreakerRegistry(cfg CircuitBreakerConfig) *CircuitBreakerRegistry {
    return &CircuitBreakerRegistry{
        config: cfg,
    }
}

// Allow checks if request to service should be allowed
func (r *CircuitBreakerRegistry) Allow(service string) bool {
    cb := r.getOrCreate(service)
    return cb.Allow()
}

// RecordSuccess records successful request to service
func (r *CircuitBreakerRegistry) RecordSuccess(service string) {
    cb := r.getOrCreate(service)
    cb.RecordSuccess()
}

// RecordFailure records failed request to service
func (r *CircuitBreakerRegistry) RecordFailure(service string) {
    cb := r.getOrCreate(service)
    cb.RecordFailure()
}

// GetState returns circuit state for a service
func (r *CircuitBreakerRegistry) GetState(service string) CircuitState {
    cb := r.getOrCreate(service)
    return cb.State()
}

// getOrCreate returns existing circuit breaker or creates new one
func (r *CircuitBreakerRegistry) getOrCreate(service string) *CircuitBreaker {
    if cb, ok := r.breakers.Load(service); ok {
        return cb.(*CircuitBreaker)
    }

    cb := NewCircuitBreaker(r.config)
    actual, _ := r.breakers.LoadOrStore(service, cb)
    return actual.(*CircuitBreaker)
}
```

### Traffic Routing and Canary Deployments

The service mesh enables sophisticated traffic routing for progressive deployments.

```go
// TrafficRule defines how to route traffic to a service
type TrafficRule struct {
    Service     string            // Target service name
    Subset      string            // Version or subset (e.g., "v1", "canary")
    Weight      int               // Traffic percentage (0-100)
    Headers     map[string]string // Header-based routing conditions
    Endpoints   []string          // Resolved endpoints for this subset
    Priority    int               // Higher priority rules evaluated first
}

// TrafficRouter manages routing rules and selects appropriate endpoints
// based on headers, weights, and other conditions.
type TrafficRouter struct {
    rules []TrafficRule
    mu    sync.RWMutex
}

// NewTrafficRouter creates an empty traffic router
func NewTrafficRouter() *TrafficRouter {
    return &TrafficRouter{
        rules: make([]TrafficRule, 0),
    }
}

// AddRule adds a routing rule to the router
func (tr *TrafficRouter) AddRule(rule TrafficRule) {
    tr.mu.Lock()
    defer tr.mu.Unlock()

    tr.rules = append(tr.rules, rule)

    // Sort by priority (higher first)
    sort.Slice(tr.rules, func(i, j int) bool {
        return tr.rules[i].Priority > tr.rules[j].Priority
    })
}

// RemoveRule removes rules matching service and subset
func (tr *TrafficRouter) RemoveRule(service, subset string) {
    tr.mu.Lock()
    defer tr.mu.Unlock()

    filtered := make([]TrafficRule, 0, len(tr.rules))
    for _, rule := range tr.rules {
        if rule.Service != service || rule.Subset != subset {
            filtered = append(filtered, rule)
        }
    }
    tr.rules = filtered
}

// Route selects endpoints based on service and request headers.
// It first checks header-based rules (for specific user targeting),
// then falls back to weighted routing.
func (tr *TrafficRouter) Route(service string, headers http.Header) ([]string, string) {
    tr.mu.RLock()
    defer tr.mu.RUnlock()

    // First pass: check header-based rules (high priority routing)
    for _, rule := range tr.rules {
        if rule.Service != service {
            continue
        }

        if len(rule.Headers) > 0 && tr.matchHeaders(rule.Headers, headers) {
            return rule.Endpoints, rule.Subset
        }
    }

    // Second pass: weighted routing among rules without headers
    return tr.selectWeighted(service)
}

// matchHeaders checks if request headers match rule conditions
func (tr *TrafficRouter) matchHeaders(conditions map[string]string, headers http.Header) bool {
    for key, expectedValue := range conditions {
        actualValue := headers.Get(key)

        // Support wildcard and prefix matching
        if expectedValue == "*" && actualValue != "" {
            continue
        }
        if strings.HasSuffix(expectedValue, "*") {
            prefix := strings.TrimSuffix(expectedValue, "*")
            if strings.HasPrefix(actualValue, prefix) {
                continue
            }
        }
        if actualValue != expectedValue {
            return false
        }
    }
    return true
}

// selectWeighted performs weighted random selection among rules
func (tr *TrafficRouter) selectWeighted(service string) ([]string, string) {
    var weightedRules []TrafficRule
    totalWeight := 0

    for _, rule := range tr.rules {
        if rule.Service == service && len(rule.Headers) == 0 {
            weightedRules = append(weightedRules, rule)
            totalWeight += rule.Weight
        }
    }

    if len(weightedRules) == 0 {
        return nil, ""
    }

    // Random selection based on weights
    r := int(time.Now().UnixNano() % int64(totalWeight))
    cumulative := 0

    for _, rule := range weightedRules {
        cumulative += rule.Weight
        if r < cumulative {
            return rule.Endpoints, rule.Subset
        }
    }

    return weightedRules[0].Endpoints, weightedRules[0].Subset
}

// ConfigureCanary sets up a canary deployment with gradual traffic shifting.
// Example: 5% to canary, 95% to stable.
func ConfigureCanary(router *TrafficRouter, service string, stableEndpoints, canaryEndpoints []string, canaryPercent int) {
    // Remove existing rules for this service
    router.RemoveRule(service, "stable")
    router.RemoveRule(service, "canary")

    // Add stable rule
    router.AddRule(TrafficRule{
        Service:   service,
        Subset:    "stable",
        Weight:    100 - canaryPercent,
        Endpoints: stableEndpoints,
        Priority:  0,
    })

    // Add canary rule
    router.AddRule(TrafficRule{
        Service:   service,
        Subset:    "canary",
        Weight:    canaryPercent,
        Endpoints: canaryEndpoints,
        Priority:  0,
    })
}

// ConfigureHeaderBasedRouting routes specific users to a subset.
// Useful for beta testing with specific users.
func ConfigureHeaderBasedRouting(router *TrafficRouter, service, subset string, headers map[string]string, endpoints []string) {
    router.AddRule(TrafficRule{
        Service:   service,
        Subset:    subset,
        Headers:   headers,
        Endpoints: endpoints,
        Priority:  100, // Higher priority than weighted rules
    })
}

// Example usage for canary deployment:
func exampleCanarySetup() {
    router := NewTrafficRouter()

    // Configure 10% canary for payment service
    ConfigureCanary(router, "payment-service",
        []string{"payment-v1-pod1:8080", "payment-v1-pod2:8080", "payment-v1-pod3:8080"},
        []string{"payment-v2-pod1:8080"},
        10,
    )

    // Beta users always get canary
    ConfigureHeaderBasedRouting(router, "payment-service", "canary",
        map[string]string{"X-Beta-User": "true"},
        []string{"payment-v2-pod1:8080"},
    )

    // Internal employees get canary
    ConfigureHeaderBasedRouting(router, "payment-service", "canary",
        map[string]string{"X-Employee": "*"},
        []string{"payment-v2-pod1:8080"},
    )
}
```

### Request Mirroring (Shadow Traffic)

Mirror production traffic to test new versions without affecting users.

```go
// RequestMirror duplicates requests to secondary endpoints for testing.
// The primary request is always served; mirror responses are ignored.
type RequestMirror struct {
    primary          string   // Primary endpoint (serves response)
    mirrors          []string // Mirror endpoints (responses ignored)
    mirrorPercentage int      // Percentage of requests to mirror (0-100)

    client    *http.Client
    metrics   *MetricsCollector
}

// NewRequestMirror creates a request mirror
func NewRequestMirror(primary string, mirrors []string, percentage int) *RequestMirror {
    return &RequestMirror{
        primary:          primary,
        mirrors:          mirrors,
        mirrorPercentage: percentage,
        client: &http.Client{
            Timeout: 30 * time.Second,
            Transport: &http.Transport{
                MaxIdleConns:        100,
                MaxIdleConnsPerHost: 10,
                IdleConnTimeout:     90 * time.Second,
            },
        },
    }
}

// Forward sends request to primary and optionally mirrors to secondary endpoints.
// Mirroring is fire-and-forget; it never affects the primary response.
func (rm *RequestMirror) Forward(ctx context.Context, req *http.Request) (*http.Response, error) {
    // Read body for potential mirroring
    bodyBytes, err := io.ReadAll(req.Body)
    if err != nil {
        return nil, fmt.Errorf("failed to read request body: %w", err)
    }
    req.Body.Close()

    // Decide whether to mirror this request
    shouldMirror := rm.mirrorPercentage > 0 &&
        int(time.Now().UnixNano()%100) < rm.mirrorPercentage

    // Send mirror requests asynchronously (fire and forget)
    if shouldMirror {
        for _, mirror := range rm.mirrors {
            go rm.sendMirrorRequest(mirror, req, bodyBytes)
        }
    }

    // Build primary request
    primaryReq := req.Clone(ctx)
    primaryReq.URL.Host = rm.primary
    primaryReq.Host = rm.primary
    primaryReq.Body = io.NopCloser(strings.NewReader(string(bodyBytes)))

    // Execute primary request
    return rm.client.Do(primaryReq)
}

// sendMirrorRequest sends a copy of the request to a mirror endpoint.
// Errors are logged but not returned (fire and forget).
func (rm *RequestMirror) sendMirrorRequest(mirror string, originalReq *http.Request, body []byte) {
    // Create independent context with timeout
    ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
    defer cancel()

    // Clone and modify request for mirror
    mirrorReq := originalReq.Clone(ctx)
    mirrorReq.URL.Host = mirror
    mirrorReq.Host = mirror
    mirrorReq.Body = io.NopCloser(strings.NewReader(string(body)))

    // Mark as mirror request (so mirror can identify and possibly handle differently)
    mirrorReq.Header.Set("X-Mirror-Request", "true")
    mirrorReq.Header.Set("X-Original-Host", originalReq.Host)

    start := time.Now()
    resp, err := rm.client.Do(mirrorReq)
    duration := time.Since(start)

    if err != nil {
        // Log error but don't fail
        if rm.metrics != nil {
            rm.metrics.IncrementCounter("mirror_request_error_total", map[string]string{
                "mirror": mirror,
            })
        }
        return
    }
    defer resp.Body.Close()

    // Drain response body (important for connection reuse)
    io.Copy(io.Discard, resp.Body)

    // Record metrics
    if rm.metrics != nil {
        rm.metrics.IncrementCounter("mirror_request_total", map[string]string{
            "mirror":      mirror,
            "status_code": fmt.Sprintf("%d", resp.StatusCode),
        })
        rm.metrics.ObserveHistogram("mirror_request_duration_seconds", duration.Seconds(), map[string]string{
            "mirror": mirror,
        })
    }
}
```

### mTLS Certificate Management

Automatic certificate issuance and rotation for service-to-service encryption.

```go
// CertificateManager handles TLS certificates for the sidecar.
// It manages certificate loading, rotation, and mTLS configuration.
type CertificateManager struct {
    certPath string
    keyPath  string
    caPath   string

    certificate *tls.Certificate
    caCertPool  *x509.CertPool

    tlsConfig *tls.Config

    mu sync.RWMutex
}

// NewCertificateManager creates a certificate manager and loads initial certificates
func NewCertificateManager(certPath, keyPath, caPath string) (*CertificateManager, error) {
    cm := &CertificateManager{
        certPath: certPath,
        keyPath:  keyPath,
        caPath:   caPath,
    }

    if err := cm.loadCertificates(); err != nil {
        return nil, err
    }

    cm.buildTLSConfig()

    return cm, nil
}

// loadCertificates loads certificate, key, and CA from files
func (cm *CertificateManager) loadCertificates() error {
    // Load service certificate and private key
    cert, err := tls.LoadX509KeyPair(cm.certPath, cm.keyPath)
    if err != nil {
        return fmt.Errorf("failed to load certificate: %w", err)
    }

    // Parse certificate to get expiry
    if len(cert.Certificate) > 0 {
        x509Cert, err := x509.ParseCertificate(cert.Certificate[0])
        if err == nil {
            fmt.Printf("Certificate loaded: subject=%s, expires=%s\n",
                x509Cert.Subject.CommonName,
                x509Cert.NotAfter.Format(time.RFC3339))
        }
    }

    cm.mu.Lock()
    cm.certificate = &cert
    cm.mu.Unlock()

    // Load CA certificate pool
    caCert, err := os.ReadFile(cm.caPath)
    if err != nil {
        return fmt.Errorf("failed to load CA certificate: %w", err)
    }

    caCertPool := x509.NewCertPool()
    if !caCertPool.AppendCertsFromPEM(caCert) {
        return fmt.Errorf("failed to parse CA certificate")
    }

    cm.mu.Lock()
    cm.caCertPool = caCertPool
    cm.mu.Unlock()

    return nil
}

// buildTLSConfig creates TLS configuration for mTLS
func (cm *CertificateManager) buildTLSConfig() {
    cm.mu.Lock()
    defer cm.mu.Unlock()

    cm.tlsConfig = &tls.Config{
        // GetCertificate allows dynamic certificate loading (for rotation)
        GetCertificate: func(info *tls.ClientHelloInfo) (*tls.Certificate, error) {
            cm.mu.RLock()
            defer cm.mu.RUnlock()
            return cm.certificate, nil
        },

        // GetClientCertificate for outbound mTLS
        GetClientCertificate: func(info *tls.CertificateRequestInfo) (*tls.Certificate, error) {
            cm.mu.RLock()
            defer cm.mu.RUnlock()
            return cm.certificate, nil
        },

        // Verify client certificates
        ClientCAs:  cm.caCertPool,
        ClientAuth: tls.RequireAndVerifyClientCert,

        // Verify server certificates
        RootCAs: cm.caCertPool,

        // Security settings
        MinVersion: tls.VersionTLS12,
        CipherSuites: []uint16{
            tls.TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384,
            tls.TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256,
            tls.TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384,
            tls.TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256,
        },
    }
}

// GetTLSConfig returns the current TLS configuration
func (cm *CertificateManager) GetTLSConfig() *tls.Config {
    cm.mu.RLock()
    defer cm.mu.RUnlock()
    return cm.tlsConfig
}

// Reload reloads certificates from disk (for rotation)
func (cm *CertificateManager) Reload() error {
    if err := cm.loadCertificates(); err != nil {
        return err
    }
    cm.buildTLSConfig()
    return nil
}

// extractServiceIdentity extracts the service name from a client certificate.
// In SPIFFE, this would be the SPIFFE ID from the URI SAN.
func extractServiceIdentity(cert *x509.Certificate) string {
    // Check SPIFFE ID in URI SANs
    for _, uri := range cert.URIs {
        if strings.HasPrefix(uri.String(), "spiffe://") {
            // Extract service name from SPIFFE ID
            // Format: spiffe://trust-domain/ns/namespace/sa/service-account
            parts := strings.Split(uri.Path, "/")
            if len(parts) >= 5 {
                return parts[4] // Service account name
            }
        }
    }

    // Fall back to Common Name
    return cert.Subject.CommonName
}
```

### Authorization Policies

Fine-grained access control between services.

```go
// AuthorizationPolicy defines access rules for a service
type AuthorizationPolicy struct {
    Name      string     // Policy name
    Namespace string     // Kubernetes namespace
    Selector  string     // Service this policy applies to
    Action    AuthAction // ALLOW or DENY
    Rules     []AuthRule // Rules to evaluate
}

// AuthAction determines what happens when rules match
type AuthAction int

const (
    AuthActionAllow AuthAction = iota
    AuthActionDeny
)

// AuthRule defines conditions for authorization
type AuthRule struct {
    Sources     []AuthSource     // Who can make requests
    Operations  []AuthOperation  // What operations are allowed
    Conditions  []AuthCondition  // Additional conditions
}

// AuthSource identifies the caller
type AuthSource struct {
    Principals []string // Service identities (from mTLS cert)
    Namespaces []string // Source namespaces
    IpBlocks   []string // Source IP CIDR blocks
}

// AuthOperation specifies allowed HTTP operations
type AuthOperation struct {
    Methods []string // HTTP methods (GET, POST, etc.)
    Paths   []string // URL paths (supports wildcards)
    Ports   []int    // Target ports
}

// AuthCondition specifies additional conditions
type AuthCondition struct {
    Key    string   // Header key or other attribute
    Values []string // Allowed values
}

// AuthRequest contains information about the incoming request
type AuthRequest struct {
    // Source identity (from mTLS)
    SourceService   string
    SourceNamespace string
    SourceIP        string

    // Target
    TargetService   string
    TargetNamespace string

    // Request details
    Method  string
    Path    string
    Port    int
    Headers http.Header
}

// AuthorizationEnforcer evaluates authorization policies
type AuthorizationEnforcer struct {
    policies []AuthorizationPolicy
    mu       sync.RWMutex
}

// NewAuthorizationEnforcer creates an authorization enforcer
func NewAuthorizationEnforcer() *AuthorizationEnforcer {
    return &AuthorizationEnforcer{
        policies: make([]AuthorizationPolicy, 0),
    }
}

// AddPolicy adds an authorization policy
func (ae *AuthorizationEnforcer) AddPolicy(policy AuthorizationPolicy) {
    ae.mu.Lock()
    defer ae.mu.Unlock()
    ae.policies = append(ae.policies, policy)
}

// Authorize checks if a request is authorized.
// It evaluates DENY policies first (any match denies), then ALLOW policies.
func (ae *AuthorizationEnforcer) Authorize(req *AuthRequest) (bool, string) {
    ae.mu.RLock()
    defer ae.mu.RUnlock()

    // No policies means allow all (permissive mode)
    if len(ae.policies) == 0 {
        return true, "no policies configured"
    }

    // Check DENY policies first
    for _, policy := range ae.policies {
        if policy.Action != AuthActionDeny {
            continue
        }
        if !ae.matchesSelector(policy, req) {
            continue
        }
        if ae.matchesAnyRule(policy.Rules, req) {
            return false, fmt.Sprintf("denied by policy: %s", policy.Name)
        }
    }

    // Check ALLOW policies
    for _, policy := range ae.policies {
        if policy.Action != AuthActionAllow {
            continue
        }
        if !ae.matchesSelector(policy, req) {
            continue
        }
        if ae.matchesAnyRule(policy.Rules, req) {
            return true, fmt.Sprintf("allowed by policy: %s", policy.Name)
        }
    }

    // Default deny
    return false, "no matching allow policy"
}

// matchesSelector checks if policy applies to this target
func (ae *AuthorizationEnforcer) matchesSelector(policy AuthorizationPolicy, req *AuthRequest) bool {
    if policy.Namespace != "" && policy.Namespace != "*" && policy.Namespace != req.TargetNamespace {
        return false
    }
    if policy.Selector != "" && policy.Selector != "*" && policy.Selector != req.TargetService {
        return false
    }
    return true
}

// matchesAnyRule checks if any rule matches the request
func (ae *AuthorizationEnforcer) matchesAnyRule(rules []AuthRule, req *AuthRequest) bool {
    for _, rule := range rules {
        if ae.matchesRule(rule, req) {
            return true
        }
    }
    return false
}

// matchesRule checks if a specific rule matches
func (ae *AuthorizationEnforcer) matchesRule(rule AuthRule, req *AuthRequest) bool {
    // Check sources (if specified, at least one must match)
    if len(rule.Sources) > 0 {
        sourceMatched := false
        for _, source := range rule.Sources {
            if ae.matchesSource(source, req) {
                sourceMatched = true
                break
            }
        }
        if !sourceMatched {
            return false
        }
    }

    // Check operations (if specified, at least one must match)
    if len(rule.Operations) > 0 {
        opMatched := false
        for _, op := range rule.Operations {
            if ae.matchesOperation(op, req) {
                opMatched = true
                break
            }
        }
        if !opMatched {
            return false
        }
    }

    // Check conditions (all must match)
    for _, cond := range rule.Conditions {
        if !ae.matchesCondition(cond, req) {
            return false
        }
    }

    return true
}

// matchesSource checks if source identity matches
func (ae *AuthorizationEnforcer) matchesSource(source AuthSource, req *AuthRequest) bool {
    // Check principals (service identities)
    if len(source.Principals) > 0 {
        matched := false
        for _, p := range source.Principals {
            if p == "*" || p == req.SourceService {
                matched = true
                break
            }
            // Support wildcard suffix
            if strings.HasSuffix(p, "*") {
                prefix := strings.TrimSuffix(p, "*")
                if strings.HasPrefix(req.SourceService, prefix) {
                    matched = true
                    break
                }
            }
        }
        if !matched {
            return false
        }
    }

    // Check namespaces
    if len(source.Namespaces) > 0 {
        matched := false
        for _, ns := range source.Namespaces {
            if ns == "*" || ns == req.SourceNamespace {
                matched = true
                break
            }
        }
        if !matched {
            return false
        }
    }

    // Check IP blocks
    if len(source.IpBlocks) > 0 {
        matched := false
        srcIP := net.ParseIP(req.SourceIP)
        for _, block := range source.IpBlocks {
            _, cidr, err := net.ParseCIDR(block)
            if err != nil {
                continue
            }
            if cidr.Contains(srcIP) {
                matched = true
                break
            }
        }
        if !matched {
            return false
        }
    }

    return true
}

// matchesOperation checks if HTTP operation matches
func (ae *AuthorizationEnforcer) matchesOperation(op AuthOperation, req *AuthRequest) bool {
    // Check methods
    if len(op.Methods) > 0 {
        matched := false
        for _, m := range op.Methods {
            if m == "*" || m == req.Method {
                matched = true
                break
            }
        }
        if !matched {
            return false
        }
    }

    // Check paths
    if len(op.Paths) > 0 {
        matched := false
        for _, p := range op.Paths {
            if p == "*" {
                matched = true
                break
            }
            // Support prefix matching
            if strings.HasSuffix(p, "*") {
                prefix := strings.TrimSuffix(p, "*")
                if strings.HasPrefix(req.Path, prefix) {
                    matched = true
                    break
                }
            }
            if p == req.Path {
                matched = true
                break
            }
        }
        if !matched {
            return false
        }
    }

    // Check ports
    if len(op.Ports) > 0 {
        matched := false
        for _, port := range op.Ports {
            if port == req.Port {
                matched = true
                break
            }
        }
        if !matched {
            return false
        }
    }

    return true
}

// matchesCondition checks if header condition matches
func (ae *AuthorizationEnforcer) matchesCondition(cond AuthCondition, req *AuthRequest) bool {
    headerValue := req.Headers.Get(cond.Key)

    for _, v := range cond.Values {
        if v == "*" && headerValue != "" {
            return true
        }
        if v == headerValue {
            return true
        }
    }

    return false
}
```

### Distributed Tracing Integration

Trace context propagation for end-to-end request visibility.

```go
// Span represents a single operation in a distributed trace.
// It captures timing, metadata, and relationships to other spans.
type Span struct {
    TraceID      string            // Unique trace identifier (shared across services)
    SpanID       string            // Unique span identifier
    ParentSpanID string            // Parent span (empty for root span)
    ServiceName  string            // Service that generated this span
    OperationName string           // Name of the operation (e.g., "GET /users")
    StartTime    time.Time         // When the span started
    EndTime      time.Time         // When the span ended
    Tags         map[string]string // Metadata tags
    Logs         []SpanLog         // Timestamped log entries
    Status       SpanStatus        // Success, error, etc.

    mu sync.Mutex
}

// SpanLog is a timestamped log entry within a span
type SpanLog struct {
    Timestamp time.Time
    Message   string
    Fields    map[string]interface{}
}

// SpanStatus indicates span completion status
type SpanStatus int

const (
    SpanStatusUnset SpanStatus = iota
    SpanStatusOK
    SpanStatusError
)

// Tracer manages span creation and context propagation.
// It implements W3C Trace Context standard for header propagation.
type Tracer struct {
    serviceName   string
    samplingRate  float64 // 0.0 to 1.0
    spans         sync.Map // Active spans
    spanExporter  SpanExporter
}

// SpanExporter sends completed spans to a tracing backend (Jaeger, Zipkin, etc.)
type SpanExporter interface {
    Export(span *Span) error
}

// NewTracer creates a tracer for the given service
func NewTracer(serviceName string, samplingRate float64) *Tracer {
    return &Tracer{
        serviceName:  serviceName,
        samplingRate: samplingRate,
    }
}

// StartSpan creates a new span, potentially as child of existing span in context
func (t *Tracer) StartSpan(ctx context.Context, operationName string, tags map[string]string) *Span {
    span := &Span{
        ServiceName:   t.serviceName,
        OperationName: operationName,
        StartTime:     time.Now(),
        Tags:          make(map[string]string),
        Logs:          make([]SpanLog, 0),
    }

    // Copy provided tags
    for k, v := range tags {
        span.Tags[k] = v
    }

    // Extract trace context from context
    if traceID := ctx.Value(traceIDKey); traceID != nil {
        span.TraceID = traceID.(string)
    } else {
        // New trace
        span.TraceID = generateTraceID()
    }

    if parentSpanID := ctx.Value(spanIDKey); parentSpanID != nil {
        span.ParentSpanID = parentSpanID.(string)
    }

    span.SpanID = generateSpanID()

    // Apply sampling decision
    if !t.shouldSample(span.TraceID) {
        span.Tags["sampled"] = "false"
    } else {
        span.Tags["sampled"] = "true"
    }

    t.spans.Store(span.SpanID, span)

    return span
}

// shouldSample determines if this trace should be sampled
func (t *Tracer) shouldSample(traceID string) bool {
    // Deterministic sampling based on trace ID
    // This ensures all spans in a trace are sampled consistently
    h := fnv.New64a()
    h.Write([]byte(traceID))
    hashValue := h.Sum64()

    threshold := uint64(t.samplingRate * float64(^uint64(0)))
    return hashValue < threshold
}

// ExtractContext extracts trace context from HTTP headers.
// Supports W3C Trace Context standard (traceparent header).
func (t *Tracer) ExtractContext(ctx context.Context, headers http.Header) context.Context {
    // Try W3C Trace Context format first
    traceparent := headers.Get("traceparent")
    if traceparent != "" {
        // Format: version-traceid-parentid-flags
        // Example: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01
        parts := strings.Split(traceparent, "-")
        if len(parts) >= 4 {
            ctx = context.WithValue(ctx, traceIDKey, parts[1])
            ctx = context.WithValue(ctx, spanIDKey, parts[2])
            return ctx
        }
    }

    // Fall back to custom headers
    if traceID := headers.Get("X-Trace-ID"); traceID != "" {
        ctx = context.WithValue(ctx, traceIDKey, traceID)
    }
    if spanID := headers.Get("X-Span-ID"); spanID != "" {
        ctx = context.WithValue(ctx, spanIDKey, spanID)
    }

    return ctx
}

// InjectHeaders adds trace context to outgoing request headers.
// Uses W3C Trace Context standard.
func (t *Tracer) InjectHeaders(span *Span, headers http.Header) {
    // W3C Trace Context format
    traceparent := fmt.Sprintf("00-%s-%s-01", span.TraceID, span.SpanID)
    headers.Set("traceparent", traceparent)

    // Also set custom headers for compatibility
    headers.Set("X-Trace-ID", span.TraceID)
    headers.Set("X-Span-ID", span.SpanID)
    if span.ParentSpanID != "" {
        headers.Set("X-Parent-Span-ID", span.ParentSpanID)
    }
}

// End completes a span and exports it
func (s *Span) End() {
    s.mu.Lock()
    s.EndTime = time.Now()
    s.mu.Unlock()
}

// SetTag adds a tag to the span
func (s *Span) SetTag(key, value interface{}) {
    s.mu.Lock()
    defer s.mu.Unlock()
    s.Tags[fmt.Sprintf("%v", key)] = fmt.Sprintf("%v", value)
}

// Log adds a timestamped log entry
func (s *Span) Log(message string, fields ...map[string]interface{}) {
    s.mu.Lock()
    defer s.mu.Unlock()

    log := SpanLog{
        Timestamp: time.Now(),
        Message:   message,
    }
    if len(fields) > 0 {
        log.Fields = fields[0]
    }
    s.Logs = append(s.Logs, log)
}

// SetError marks the span as error and adds error information
func (s *Span) SetError(err error) {
    s.mu.Lock()
    defer s.mu.Unlock()

    s.Status = SpanStatusError
    s.Tags["error"] = "true"
    s.Tags["error.message"] = err.Error()
}

// Context keys for trace propagation
type contextKey string

const (
    traceIDKey contextKey = "trace_id"
    spanIDKey  contextKey = "span_id"
)

// generateTraceID creates a 32-character hex trace ID
func generateTraceID() string {
    b := make([]byte, 16)
    rand.Read(b)
    return hex.EncodeToString(b)
}

// generateSpanID creates a 16-character hex span ID
func generateSpanID() string {
    b := make([]byte, 8)
    rand.Read(b)
    return hex.EncodeToString(b)
}
```

### Control Plane Configuration Distribution

The control plane pushes configuration to all sidecar proxies.

```go
// ControlPlane manages mesh-wide configuration and distributes it to proxies.
// It maintains service registry, routing rules, policies, and certificates.
type ControlPlane struct {
    // Configuration stores
    routingRules   sync.Map // map[string][]TrafficRule
    authPolicies   sync.Map // map[string]AuthorizationPolicy
    rateLimitRules sync.Map // map[string]RateLimitConfig

    // Service registry
    services sync.Map // map[string]*ServiceInfo

    // Connected proxies
    proxies sync.Map // map[string]*ProxyConnection

    // Certificate authority
    ca *CertificateAuthority

    // Configuration version (for change detection)
    configVersion atomic.Uint64

    // Metrics aggregation
    metricsStore *MetricsStore
}

// ServiceInfo describes a service in the mesh
type ServiceInfo struct {
    Name      string
    Namespace string
    Endpoints []Endpoint
    Port      int
    Protocol  string // http, grpc, tcp
    Labels    map[string]string
}

// Endpoint represents a single service instance
type Endpoint struct {
    Address string // IP:Port
    Weight  int
    Healthy bool
    Zone    string // For locality-aware routing
}

// ProxyConnection represents a connected sidecar proxy
type ProxyConnection struct {
    ProxyID     string
    ServiceName string
    PodName     string
    Namespace   string
    IPAddress   string
    Version     string
    LastSeen    time.Time
    ConfigHash  string // Hash of last pushed config

    // For config push
    stream    chan *ProxyConfig
}

// ProxyConfig is the configuration bundle pushed to proxies
type ProxyConfig struct {
    Version        uint64
    RoutingRules   map[string][]TrafficRule
    AuthPolicies   []AuthorizationPolicy
    RateLimits     map[string]RateLimitConfig
    Services       map[string]*ServiceInfo
    Certificate    []byte // Service certificate (PEM)
    PrivateKey     []byte // Private key (PEM)
    CACertificate  []byte // CA certificate (PEM)
}

// RateLimitConfig defines rate limits for a service
type RateLimitConfig struct {
    RequestsPerSecond int
    BurstSize         int
    PerSourceLimit    bool // If true, limit per source service
}

// NewControlPlane creates a control plane instance
func NewControlPlane(caPath, caKeyPath string) (*ControlPlane, error) {
    ca, err := NewCertificateAuthority(caPath, caKeyPath)
    if err != nil {
        return nil, fmt.Errorf("failed to initialize CA: %w", err)
    }

    cp := &ControlPlane{
        ca:           ca,
        metricsStore: NewMetricsStore(),
    }

    return cp, nil
}

// RegisterProxy registers a sidecar proxy and returns initial configuration
func (cp *ControlPlane) RegisterProxy(info ProxyRegistration) (*ProxyConfig, error) {
    // Generate certificate for this service
    cert, key, err := cp.ca.GenerateCertificate(info.ServiceName, info.Namespace)
    if err != nil {
        return nil, fmt.Errorf("failed to generate certificate: %w", err)
    }

    // Create proxy connection
    conn := &ProxyConnection{
        ProxyID:     info.ProxyID,
        ServiceName: info.ServiceName,
        PodName:     info.PodName,
        Namespace:   info.Namespace,
        IPAddress:   info.IPAddress,
        Version:     info.Version,
        LastSeen:    time.Now(),
        stream:      make(chan *ProxyConfig, 10),
    }

    cp.proxies.Store(info.ProxyID, conn)

    // Build and return config
    config := cp.buildConfig()
    config.Certificate = cert
    config.PrivateKey = key
    config.CACertificate = cp.ca.GetCACertificate()

    return config, nil
}

// ProxyRegistration contains info about a registering proxy
type ProxyRegistration struct {
    ProxyID     string
    ServiceName string
    PodName     string
    Namespace   string
    IPAddress   string
    Version     string
}

// UpdateRoutingRules updates routing rules and pushes to all proxies
func (cp *ControlPlane) UpdateRoutingRules(service string, rules []TrafficRule) {
    cp.routingRules.Store(service, rules)
    cp.configVersion.Add(1)
    cp.pushConfigToAll()
}

// UpdateAuthPolicy updates authorization policy
func (cp *ControlPlane) UpdateAuthPolicy(policy AuthorizationPolicy) {
    key := fmt.Sprintf("%s/%s", policy.Namespace, policy.Name)
    cp.authPolicies.Store(key, policy)
    cp.configVersion.Add(1)
    cp.pushConfigToAll()
}

// UpdateService updates service registry
func (cp *ControlPlane) UpdateService(info *ServiceInfo) {
    key := fmt.Sprintf("%s/%s", info.Namespace, info.Name)
    cp.services.Store(key, info)
    cp.configVersion.Add(1)
    cp.pushConfigToAll()
}

// buildConfig creates a configuration bundle for proxies
func (cp *ControlPlane) buildConfig() *ProxyConfig {
    config := &ProxyConfig{
        Version:      cp.configVersion.Load(),
        RoutingRules: make(map[string][]TrafficRule),
        AuthPolicies: make([]AuthorizationPolicy, 0),
        RateLimits:   make(map[string]RateLimitConfig),
        Services:     make(map[string]*ServiceInfo),
    }

    // Collect routing rules
    cp.routingRules.Range(func(key, value interface{}) bool {
        config.RoutingRules[key.(string)] = value.([]TrafficRule)
        return true
    })

    // Collect auth policies
    cp.authPolicies.Range(func(key, value interface{}) bool {
        config.AuthPolicies = append(config.AuthPolicies, value.(AuthorizationPolicy))
        return true
    })

    // Collect rate limits
    cp.rateLimitRules.Range(func(key, value interface{}) bool {
        config.RateLimits[key.(string)] = value.(RateLimitConfig)
        return true
    })

    // Collect services
    cp.services.Range(func(key, value interface{}) bool {
        config.Services[key.(string)] = value.(*ServiceInfo)
        return true
    })

    return config
}

// pushConfigToAll sends updated configuration to all connected proxies
func (cp *ControlPlane) pushConfigToAll() {
    config := cp.buildConfig()

    cp.proxies.Range(func(key, value interface{}) bool {
        conn := value.(*ProxyConnection)
        select {
        case conn.stream <- config:
            // Config sent
        default:
            // Channel full, proxy may be slow
            fmt.Printf("Warning: config push to %s dropped (queue full)\n", conn.ProxyID)
        }
        return true
    })
}

// StreamConfig opens a config stream for a proxy (xDS-like)
func (cp *ControlPlane) StreamConfig(proxyID string) <-chan *ProxyConfig {
    if conn, ok := cp.proxies.Load(proxyID); ok {
        return conn.(*ProxyConnection).stream
    }
    return nil
}

// CertificateAuthority manages certificate issuance
type CertificateAuthority struct {
    caCert    *x509.Certificate
    caKey     crypto.Signer
    caCertPEM []byte
}

// NewCertificateAuthority loads CA certificate and key
func NewCertificateAuthority(certPath, keyPath string) (*CertificateAuthority, error) {
    // Implementation similar to CertificateManager
    // but focuses on signing new certificates
    return &CertificateAuthority{}, nil
}

// GenerateCertificate creates a new certificate for a service
func (ca *CertificateAuthority) GenerateCertificate(serviceName, namespace string) (cert, key []byte, err error) {
    // Generate ECDSA key pair
    privateKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
    if err != nil {
        return nil, nil, err
    }

    // Create certificate template with SPIFFE ID
    spiffeID := fmt.Sprintf("spiffe://cluster.local/ns/%s/sa/%s", namespace, serviceName)

    template := &x509.Certificate{
        SerialNumber: big.NewInt(time.Now().UnixNano()),
        Subject: pkix.Name{
            CommonName:   serviceName,
            Organization: []string{"ServiceMesh"},
        },
        NotBefore: time.Now(),
        NotAfter:  time.Now().Add(24 * time.Hour),
        KeyUsage:  x509.KeyUsageDigitalSignature | x509.KeyUsageKeyEncipherment,
        ExtKeyUsage: []x509.ExtKeyUsage{
            x509.ExtKeyUsageClientAuth,
            x509.ExtKeyUsageServerAuth,
        },
        DNSNames: []string{
            serviceName,
            fmt.Sprintf("%s.%s", serviceName, namespace),
            fmt.Sprintf("%s.%s.svc", serviceName, namespace),
            fmt.Sprintf("%s.%s.svc.cluster.local", serviceName, namespace),
        },
    }

    // Add SPIFFE ID as URI SAN
    spiffeURI, _ := url.Parse(spiffeID)
    template.URIs = []*url.URL{spiffeURI}

    // Sign certificate with CA
    certDER, err := x509.CreateCertificate(rand.Reader, template, ca.caCert, &privateKey.PublicKey, ca.caKey)
    if err != nil {
        return nil, nil, err
    }

    // Encode to PEM
    certPEM := pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: certDER})
    keyDER, _ := x509.MarshalECPrivateKey(privateKey)
    keyPEM := pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: keyDER})

    return certPEM, keyPEM, nil
}

// GetCACertificate returns the CA certificate in PEM format
func (ca *CertificateAuthority) GetCACertificate() []byte {
    return ca.caCertPEM
}
```

---

## 🏗️ Architecture

### Service Mesh Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Control Plane                                   │
│                                                                             │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐                │
│  │   Config API   │  │  Certificate   │  │    Service     │                │
│  │   (Istiod)     │  │   Authority    │  │   Discovery    │                │
│  └───────┬────────┘  └───────┬────────┘  └───────┬────────┘                │
│          │                   │                   │                          │
│          └───────────────────┼───────────────────┘                          │
│                              │                                              │
│                         xDS Protocol                                        │
│                              │                                              │
└──────────────────────────────┼──────────────────────────────────────────────┘
                               │
        ┌──────────────────────┼──────────────────────┐
        │                      │                      │
        ▼                      ▼                      ▼
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│     Pod A        │  │     Pod B        │  │     Pod C        │
│                  │  │                  │  │                  │
│  ┌────────────┐  │  │  ┌────────────┐  │  │  ┌────────────┐  │
│  │  App       │  │  │  │  App       │  │  │  │  App       │  │
│  │ Container  │  │  │  │ Container  │  │  │  │ Container  │  │
│  └─────┬──────┘  │  │  └─────┬──────┘  │  │  └─────┬──────┘  │
│        │         │  │        │         │  │        │         │
│  ┌─────▼──────┐  │  │  ┌─────▼──────┐  │  │  ┌─────▼──────┐  │
│  │  Sidecar   │  │  │  │  Sidecar   │  │  │  │  Sidecar   │  │
│  │  (Envoy)   │◄─┼──┼──►  (Envoy)   │◄─┼──┼──►  (Envoy)   │  │
│  │            │  │  │  │            │  │  │  │            │  │
│  │ • mTLS     │  │  │  │ • mTLS     │  │  │  │ • mTLS     │  │
│  │ • Retry    │  │  │  │ • Retry    │  │  │  │ • Retry    │  │
│  │ • CB       │  │  │  │ • CB       │  │  │  │ • CB       │  │
│  │ • Metrics  │  │  │  │ • Metrics  │  │  │  │ • Metrics  │  │
│  └────────────┘  │  │  └────────────┘  │  │  └────────────┘  │
└──────────────────┘  └──────────────────┘  └──────────────────┘
```

### Request Flow Through Sidecar

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         Request Flow: Service A → Service B                  │
└─────────────────────────────────────────────────────────────────────────────┘

   Service A Pod                                          Service B Pod
┌─────────────────────────────────────┐        ┌─────────────────────────────────────┐
│                                     │        │                                     │
│  ┌─────────────┐                    │        │                    ┌─────────────┐  │
│  │   App A     │                    │        │                    │   App B     │  │
│  │             │                    │        │                    │             │  │
│  │ http://svc-b│                    │        │                    │ :8080       │  │
│  └──────┬──────┘                    │        │                    └──────▲──────┘  │
│         │ 1. Outbound request       │        │    10. Forward to app    │         │
│         ▼                           │        │                          │         │
│  ┌──────────────────────────────┐   │        │   ┌──────────────────────────────┐  │
│  │      Sidecar Proxy A         │   │        │   │      Sidecar Proxy B         │  │
│  │                              │   │        │   │                              │  │
│  │  2. Extract trace context    │   │        │   │  7. Verify client cert       │  │
│  │  3. Check circuit breaker    │   │        │   │  8. Check rate limit         │  │
│  │  4. Service discovery        │   │        │   │  9. Extract trace context    │  │
│  │  5. Load balance endpoint    │   │        │   │                              │  │
│  │  6. TLS handshake (mTLS)     │   │        │   │                              │  │
│  │                              │   │        │   │                              │  │
│  └──────────────┬───────────────┘   │        │   └──────────────▲───────────────┘  │
│                 │                   │        │                  │                  │
└─────────────────┼───────────────────┘        └──────────────────┼──────────────────┘
                  │                                               │
                  │         6. Encrypted mTLS Connection          │
                  └───────────────────────────────────────────────┘

Processing at each stage:

┌─────────────────────────────────────────────────────────────────┐
│ Outbound Proxy (Service A):                                     │
│                                                                 │
│  1. App sends HTTP request to service-b:8080                    │
│  2. iptables redirects to sidecar (port 15001)                  │
│  3. Sidecar extracts/creates trace ID                           │
│  4. Checks circuit breaker state for service-b                  │
│  5. Resolves service-b endpoints via xDS                        │
│  6. Selects endpoint (P2C algorithm)                            │
│  7. Establishes mTLS using SPIFFE identity                      │
│  8. Sends request with trace headers                            │
│  9. Records latency, updates circuit breaker                    │
│ 10. Retries on 5xx (up to 3 attempts)                           │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ Inbound Proxy (Service B):                                      │
│                                                                 │
│  1. Receives mTLS connection on port 15006                      │
│  2. Verifies client certificate (SPIFFE ID)                     │
│  3. Checks authorization policy                                 │
│  4. Applies rate limiting                                       │
│  5. Extracts trace context from headers                         │
│  6. Forwards to app on localhost:8080                           │
│  7. Records metrics (latency, status code)                      │
│  8. Returns response through same path                          │
└─────────────────────────────────────────────────────────────────┘
```

### Traffic Management Scenarios

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            Canary Deployment                                 │
└─────────────────────────────────────────────────────────────────────────────┘

                    Traffic Router
                         │
          ┌──────────────┴──────────────┐
          │                             │
          │ 90% traffic                 │ 10% traffic
          ▼                             ▼
   ┌─────────────────┐           ┌─────────────────┐
   │   Stable (v1)   │           │   Canary (v2)   │
   │                 │           │                 │
   │  ┌───┐ ┌───┐    │           │  ┌───┐          │
   │  │Pod│ │Pod│    │           │  │Pod│          │
   │  └───┘ └───┘    │           │  └───┘          │
   │  ┌───┐          │           │                 │
   │  │Pod│          │           │                 │
   │  └───┘          │           │                 │
   └─────────────────┘           └─────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                         Header-Based Routing                                 │
└─────────────────────────────────────────────────────────────────────────────┘

   Request with                                Request without
   X-Beta-User: true                           special headers
         │                                            │
         │                                            │
         ▼                                            ▼
  ┌─────────────────────────────────────────────────────────────┐
  │                      Traffic Router                          │
  │                                                              │
  │  Rule 1: If X-Beta-User=true → canary pods (priority: 100)  │
  │  Rule 2: If X-Employee=* → canary pods (priority: 100)      │
  │  Rule 3: Default → 90% stable, 10% canary (priority: 0)     │
  │                                                              │
  └─────────────────────────────────────────────────────────────┘
         │                                            │
         │ Always canary                              │ Weighted selection
         ▼                                            ▼
  ┌─────────────────┐                         ┌─────────────────┐
  │  Canary (v2)    │                         │  Stable (v1)    │
  └─────────────────┘                         └─────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                          Request Mirroring                                   │
└─────────────────────────────────────────────────────────────────────────────┘

                      ┌─────────────────┐
                      │  Incoming       │
                      │  Request        │
                      └────────┬────────┘
                               │
                               ▼
                      ┌─────────────────┐
                      │  Request        │
                      │  Mirror         │
                      └────────┬────────┘
                               │
              ┌────────────────┼────────────────┐
              │                │                │
              │ Primary        │ Mirror (async) │
              │ (wait)         │ (fire-forget)  │
              ▼                ▼                │
       ┌─────────────┐  ┌─────────────┐         │
       │ Production  │  │ Shadow      │         │
       │ Service     │  │ Service     │         │
       │ (v1)        │  │ (v2)        │         │
       └──────┬──────┘  └─────────────┘         │
              │                                 │
              │ Response returned               │
              ▼                                 │
       ┌─────────────┐                          │
       │  Response   │  Mirror response ignored │
       │  to Client  │ ◄────────────────────────┘
       └─────────────┘
```

---

## ⚖️ Tradeoffs

### Service Mesh vs. Application Libraries

| Aspect | Service Mesh | Application Libraries |
|--------|--------------|----------------------|
| **Language agnostic** | Yes - any language | No - per-language implementation |
| **Deployment** | Sidecar injection | Import into each app |
| **Resource overhead** | 50-100MB per pod | Minimal |
| **Latency overhead** | 1-5ms per hop | Near zero |
| **Consistency** | Uniform across services | Varies by team |
| **Debugging** | More complex (2 hops) | Simpler (app-level) |
| **Upgrade path** | Control plane upgrade | Each app redeploy |
| **Feature velocity** | Mesh team controls | App team controls |

### When Service Mesh Makes Sense

| Scenario | Recommendation | Rationale |
|----------|----------------|-----------|
| **10-50 microservices** | Maybe | Overhead may exceed benefits |
| **50+ microservices** | Yes | Consistency value outweighs cost |
| **Polyglot environment** | Yes | Language-agnostic features |
| **Strong security requirements** | Yes | mTLS without app changes |
| **Complex traffic management** | Yes | Canary, A/B testing, mirroring |
| **Simple architecture** | No | Added complexity not justified |
| **Resource-constrained** | No | Memory/CPU overhead per pod |

### Service Mesh Implementations Compared

| Feature | Istio | Linkerd | Cilium |
|---------|-------|---------|--------|
| **Proxy** | Envoy | linkerd2-proxy | eBPF |
| **Memory per pod** | ~50-100MB | ~10-20MB | Minimal |
| **Latency overhead** | 2-5ms | 1-2ms | <1ms |
| **Learning curve** | High | Medium | High (eBPF) |
| **Feature richness** | Most complete | Core features | Network-focused |
| **Multi-cluster** | Yes | Yes | Yes |
| **Protocol support** | HTTP, gRPC, TCP | HTTP, gRPC, TCP | All L4-L7 |
| **Observability** | Comprehensive | Good | Network-level |

---

## 📝 Summary

Service mesh extracts cross-cutting communication concerns from application code into a dedicated infrastructure layer:

1. **Sidecar proxies** intercept all traffic, applying policies transparently
2. **mTLS** encrypts all service-to-service communication automatically
3. **Circuit breakers** prevent cascade failures across the mesh
4. **Traffic routing** enables canary deployments, A/B testing, and mirroring
5. **Authorization policies** enforce fine-grained access control
6. **Distributed tracing** provides end-to-end request visibility
7. **Control plane** manages configuration distribution to all proxies

The overhead (50-100MB memory, 2-5ms latency per hop) is justified for organizations with many microservices, polyglot environments, or strong security requirements. For simpler architectures, application libraries may be more appropriate.

---

## ❓ Questions to Think About

### 1. How does service mesh handle the "sidecar injection" in Kubernetes, and what happens if the injection fails?

In Kubernetes, service mesh typically uses a **mutating admission webhook**. When a pod is created, the webhook intercepts the API call and modifies the pod spec to add the sidecar container. The injection process:

**How it works:**
1. Admin labels namespace: `istio-injection: enabled`
2. Pod creation request hits API server
3. Mutating webhook (istiod) intercepts
4. Webhook adds sidecar container, init container (for iptables rules), and volumes
5. Modified pod spec continues to scheduler

**If injection fails:**
- **Webhook unavailable**: Pod creation fails entirely (by default) or proceeds without sidecar (if webhook configured with `failurePolicy: Ignore`)
- **Init container fails**: Pod stays in Init:CrashLoopBackOff—traffic rules not set up
- **Sidecar crashes**: App container may work but without mesh features (depends on iptables rules)

**Mitigation:**
- Configure webhook with appropriate failure policy
- Use pod disruption budgets for webhook deployment
- Monitor injection success rate
- Some meshes support ambient mode (sidecar-less) as fallback

### 2. What is the "thundering herd" problem in service discovery, and how do service meshes mitigate it?

The **thundering herd** occurs when many clients simultaneously discover a change and react identically—for example, all clients simultaneously connecting to a newly healthy endpoint or abandoning a marked-unhealthy one.

**The problem:**
1. Service B has 3 instances: B1, B2, B3 (B1 marked unhealthy)
2. B1 recovers, marked healthy
3. All 1000 clients of Service A see update simultaneously
4. All 1000 try to connect to B1 at once
5. B1 overwhelmed, becomes unhealthy again
6. Cycle repeats

**Mesh mitigations:**

1. **Staggered updates**: Control plane pushes config changes gradually, not all at once
2. **Jittered health checks**: Each proxy checks health at random intervals within a window
3. **P2C load balancing**: Even when all see same endpoints, random selection of 2 distributes load
4. **Slow start**: New endpoints receive gradually increasing traffic (warm-up period)
5. **Connection limits**: Circuit breakers limit connections per endpoint

```go
// Slow start implementation
func (lb *LoadBalancer) getEffectiveWeight(ep *Endpoint) int {
    timeSinceHealthy := time.Since(ep.LastHealthyTime)
    if timeSinceHealthy < slowStartDuration {
        // Linearly increase weight over slow start period
        progress := float64(timeSinceHealthy) / float64(slowStartDuration)
        return int(float64(ep.Weight) * progress)
    }
    return ep.Weight
}
```

### 3. How do you debug latency issues when requests traverse multiple sidecars?

Debugging multi-hop latency requires systematic isolation of each component. The mesh adds observability but also adds potential latency sources.

**Step-by-step approach:**

1. **Check distributed trace**: Identify which span is slow
   ```
   Trace: A → A-sidecar → B-sidecar → B → B-sidecar → A-sidecar → A
          2ms   15ms        1ms      50ms    1ms         1ms      2ms

   Total: 72ms, B processing is the bottleneck (50ms)
   ```

2. **Examine sidecar metrics**: Each proxy exports detailed latency breakdown
   - `envoy_cluster_upstream_rq_time`: Time to upstream
   - `envoy_http_downstream_rq_time`: Total downstream handling
   - `envoy_cluster_upstream_cx_connect_ms`: Connection establishment time

3. **Check for retry amplification**: Multiple retries compound latency
   ```
   Original: 100ms timeout
   With 3 retries: potentially 300ms if all fail
   ```

4. **Verify circuit breaker state**: Open circuits add ~0ms but return 503
   ```bash
   # Istio: Check circuit breaker statistics
   curl localhost:15000/clusters | grep circuit_breakers
   ```

5. **Review connection pool exhaustion**: Queuing at connection pool adds latency
   ```
   Max connections per host: 100
   Pending requests queue: 50 (these wait for available connection)
   ```

6. **Compare with direct call** (bypass mesh for testing):
   ```yaml
   # Temporarily disable sidecar
   annotations:
     sidecar.istio.io/inject: "false"
   ```

### 4. How do service meshes handle stateful protocols like WebSocket or gRPC streaming?

Long-lived connections require special handling because they don't fit the request-response model.

**Challenges:**
1. Load balancing happens at connection time, not per-message
2. Connection draining during deployments
3. Idle timeout management
4. Health check doesn't reflect message-level health

**Mesh solutions:**

**For WebSocket:**
```yaml
# Istio VirtualService
spec:
  http:
  - match:
    - headers:
        upgrade:
          exact: websocket
    route:
    - destination:
        host: websocket-service
    timeout: 0s  # Disable timeout for long-lived connections
```

**For gRPC streaming:**
- Envoy supports HTTP/2 multiplexing natively
- Per-stream load balancing (not per-connection)
- Separate timeout for stream vs. idle

**Connection draining:**
```
1. Pod receives SIGTERM
2. Sidecar stops accepting new connections
3. Existing connections allowed to complete (grace period)
4. GOAWAY frame sent to HTTP/2 clients
5. Clients reconnect to new pods
```

**Best practices:**
- Use gRPC health checking (at stream level)
- Configure appropriate idle timeouts
- Implement client-side reconnection logic
- Monitor connection duration metrics

### 5. What happens when the control plane becomes unavailable? How do proxies continue operating?

Service meshes are designed to survive control plane outages, but with degraded functionality.

**What continues working:**
1. **Existing configuration**: Proxies cache last-known config
2. **Established connections**: mTLS connections remain valid
3. **Service discovery cache**: Last-known endpoints used
4. **Metrics collection**: Local buffering (may overflow)

**What breaks:**
1. **New pods**: Can't get certificates, may fail to start
2. **Config updates**: Routing changes don't propagate
3. **Certificate rotation**: Expiring certs can't be renewed
4. **New service discovery**: Removed endpoints still cached

**Mitigation strategies:**

1. **Long-lived certificates**: Issue certs with 24h+ validity
   ```yaml
   # Istio: Configure cert TTL
   meshConfig:
     defaultConfig:
       proxyMetadata:
         ISTIO_META_CERT_TTL: 86400s  # 24 hours
   ```

2. **Control plane HA**: Multiple replicas across zones
3. **Local xDS cache**: Persistent storage for config
4. **Circuit breaker for control plane**: Don't let proxy fail if control plane slow

**Degraded mode behavior:**
```
Time 0:     Control plane healthy, config version 100
Time 1h:    Control plane fails
Time 1h+1s: Proxy continues with config version 100
Time 2h:    Service B adds new pod—not discovered
Time 3h:    Cert expires—mTLS fails (if TTL < 3h)
Time 4h:    Control plane recovers, config pushes resume
```

### 6. How do you implement zero-downtime certificate rotation in a service mesh?

Certificate rotation must be seamless—no connection failures during the transition period.

**The challenge:**
- Old cert: Valid until T+24h
- New cert: Valid from T+23h
- Transition must handle both simultaneously

**Solution: Overlapping validity with dual certificate support**

```
Timeline:
─────────────────────────────────────────────────────────────────►
     │           │               │           │
     │           │               │           │
  T  │ T+23h     │ T+24h         │ T+47h     │ T+48h
  Old cert       │ Old expires   │           │ New expires
  issued         │               │           │
                 │               │           │
                 New cert        │           │
                 issued          │           │
                                 Next cert
                                 issued

Overlap period: T+23h to T+24h (both certs valid)
```

**Implementation:**

```go
// Certificate rotation manager
type CertRotator struct {
    currentCert  *tls.Certificate
    previousCert *tls.Certificate
    mu           sync.RWMutex
}

// GetCertificate returns appropriate cert for TLS handshake
func (r *CertRotator) GetCertificate(hello *tls.ClientHelloInfo) (*tls.Certificate, error) {
    r.mu.RLock()
    defer r.mu.RUnlock()
    return r.currentCert, nil
}

// VerifyPeerCertificate accepts both current and previous CA
func (r *CertRotator) VerifyPeerCertificate(rawCerts [][]byte, _ [][]*x509.Certificate) error {
    cert, err := x509.ParseCertificate(rawCerts[0])
    if err != nil {
        return err
    }

    // Try current CA first, then previous CA
    if r.verifyCert(cert, r.currentCA) == nil {
        return nil
    }
    if r.previousCA != nil && r.verifyCert(cert, r.previousCA) == nil {
        return nil
    }
    return errors.New("certificate not trusted")
}
```

**Mesh approach (Istio):**
1. Citadel generates new cert 1 hour before expiry
2. Pushes to pilot → envoy via SDS (Secret Discovery Service)
3. Envoy hot-reloads certificate without connection drop
4. Old connections continue with old cert until naturally closed

### 7. How do you prevent a "poison pill" service from affecting the entire mesh?

A misbehaving service can impact others through retry storms, resource exhaustion, or cascade failures. The mesh provides isolation mechanisms.

**Defense in depth:**

**1. Rate limiting at source:**
```yaml
# Limit outbound requests from any service to payment-service
apiVersion: networking.istio.io/v1alpha3
kind: DestinationRule
spec:
  host: payment-service
  trafficPolicy:
    connectionPool:
      http:
        h2UpgradePolicy: UPGRADE
        http1MaxPendingRequests: 100
        http2MaxRequests: 1000
```

**2. Circuit breakers per service:**
```go
// Each service gets independent circuit breaker
cb := circuitBreakerRegistry.GetOrCreate("payment-service")
if !cb.Allow() {
    return ErrCircuitOpen
}
```

**3. Outlier detection (automatic):**
```yaml
# Automatically eject unhealthy instances
outlierDetection:
  consecutive5xxErrors: 5
  interval: 10s
  baseEjectionTime: 30s
  maxEjectionPercent: 50  # Never eject more than half
```

**4. Authorization policies:**
```yaml
# Limit which services can call payment-service
apiVersion: security.istio.io/v1beta1
kind: AuthorizationPolicy
spec:
  selector:
    matchLabels:
      app: payment-service
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/default/sa/order-service"]
```

**5. Resource quotas (Kubernetes level):**
```yaml
# Limit CPU/memory so one service can't starve others
resources:
  limits:
    cpu: "2"
    memory: "4Gi"
```

### 8. How do you handle service mesh upgrades without service disruption?

Mesh upgrades involve both control plane and data plane (sidecars). Coordination is essential.

**Control plane upgrade (relatively safe):**
1. Deploy new control plane version alongside old
2. Canary test with subset of proxies
3. Gradually migrate proxies to new control plane
4. Decommission old control plane

**Data plane upgrade (requires pod restarts):**

**Option 1: Rolling restart**
```bash
# Restart pods to pick up new sidecar
kubectl rollout restart deployment/my-app
```

**Option 2: In-place upgrade (Istio 1.15+)**
- New sidecar version deployed without pod restart
- Uses Kubernetes ephemeral containers or hot restart

**Option 3: Canary data plane**
```yaml
# Use revision tags to control which sidecar version
apiVersion: install.istio.io/v1alpha1
kind: IstioOperator
spec:
  revision: canary

# Label namespace for canary sidecar
kubectl label namespace test istio.io/rev=canary
```

**Migration sequence:**
```
Day 1: Deploy new control plane (revision: 1-15)
Day 2: Canary 5% of pods with new sidecar
Day 3: Monitor error rates, latency
Day 4: Expand to 25%
Day 5: Expand to 100%
Day 6: Remove old control plane
```

**Rollback plan:**
- Keep old control plane running until fully migrated
- Label namespaces back to old revision if issues
- Both control plane versions can coexist

### 9. How do you implement multi-cluster service mesh for disaster recovery?

Multi-cluster mesh allows services to communicate across clusters as if they were local, enabling geographic redundancy.

**Architecture patterns:**

**1. Shared control plane (single mesh):**
```
                    ┌─────────────────┐
                    │  Control Plane  │
                    │   (Primary DC)  │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
              ▼              ▼              ▼
       ┌──────────┐   ┌──────────┐   ┌──────────┐
       │ Cluster  │   │ Cluster  │   │ Cluster  │
       │ US-East  │   │ US-West  │   │ EU-West  │
       └──────────┘   └──────────┘   └──────────┘
```

**2. Replicated control planes (federation):**
```
       ┌───────────┐         ┌───────────┐         ┌───────────┐
       │  Control  │◄───────►│  Control  │◄───────►│  Control  │
       │  Plane 1  │  Sync   │  Plane 2  │  Sync   │  Plane 3  │
       └─────┬─────┘         └─────┬─────┘         └─────┬─────┘
             │                     │                     │
       ┌─────▼─────┐         ┌─────▼─────┐         ┌─────▼─────┐
       │ Cluster 1 │         │ Cluster 2 │         │ Cluster 3 │
       └───────────┘         └───────────┘         └───────────┘
```

**Service discovery across clusters:**
```go
// Multi-cluster service discovery
func (mc *MultiClusterDiscovery) GetEndpoints(service string) []Endpoint {
    var allEndpoints []Endpoint

    // Local cluster endpoints (preferred)
    local := mc.localDiscovery.GetEndpoints(service)
    for _, ep := range local {
        ep.Priority = 1  // Higher priority
        allEndpoints = append(allEndpoints, ep)
    }

    // Remote cluster endpoints (fallback)
    for _, remote := range mc.remoteDiscoveries {
        remote := remote.GetEndpoints(service)
        for _, ep := range remote {
            ep.Priority = 2  // Lower priority
            allEndpoints = append(allEndpoints, ep)
        }
    }

    return allEndpoints
}
```

**Locality-aware routing:**
```yaml
# Prefer local endpoints, failover to remote
trafficPolicy:
  loadBalancer:
    localityLbSetting:
      enabled: true
      failover:
      - from: us-east
        to: us-west
      - from: us-west
        to: eu-west
```

### 10. What are the security implications of running without a service mesh versus with one?

Service mesh provides defense-in-depth but also introduces new attack surfaces.

**Without mesh (direct service communication):**

| Risk | Impact |
|------|--------|
| Plaintext traffic | Data exposed on network |
| No service identity | Any pod can impersonate any service |
| Per-app security | Inconsistent implementation |
| No authorization | Services trust all callers |
| No audit trail | Hard to investigate breaches |

**With mesh:**

| Benefit | How |
|---------|-----|
| Encrypted traffic | Automatic mTLS |
| Cryptographic identity | SPIFFE certificates |
| Centralized policy | Uniform authorization |
| Deep visibility | Per-request tracing |
| Zero-trust network | Default deny policies |

**New attack surfaces introduced by mesh:**

1. **Control plane compromise**: Attacker gains ability to:
   - Issue rogue certificates
   - Modify routing (redirect traffic)
   - Change authorization policies

2. **Sidecar escape**: Container escape from sidecar gives:
   - Access to service's network namespace
   - Ability to intercept traffic
   - Access to mounted secrets

3. **xDS protocol attacks**: Man-in-middle on control plane connection:
   - Inject malicious configuration
   - Intercept service discovery

**Mitigation:**
```yaml
# Secure control plane communication
meshConfig:
  enableAutoMtls: true
  trustDomain: cluster.local

# Restrict who can modify mesh config
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: mesh-admin
rules:
- apiGroups: ["networking.istio.io"]
  resources: ["*"]
  verbs: ["*"]
```

**Security comparison summary:**

| Aspect | No Mesh | With Mesh |
|--------|---------|-----------|
| Traffic encryption | Manual, often missing | Automatic mTLS |
| Service identity | None or weak | Cryptographic (SPIFFE) |
| Authorization | Per-app or none | Centralized policies |
| Audit logging | Inconsistent | Uniform access logs |
| Attack surface | App-level only | App + mesh components |
| Blast radius | Per-app | Potentially mesh-wide |

The mesh significantly improves security posture but requires securing the mesh infrastructure itself.

---

## What's Next?

In Part 29, we'll explore **Distributed Tracing Deep Dive** - implementing comprehensive tracing across your distributed system, including trace context propagation, sampling strategies, and trace analysis.
