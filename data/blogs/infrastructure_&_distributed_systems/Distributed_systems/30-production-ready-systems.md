---
title: "Building Production-Ready Distributed Systems"
description: "Combining scalability, resilience, monitoring, deployment, and operational excellence."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["production-systems", "scalability", "resilience", "architecture"]
date: "2024-03-02"
author: "DevSwiftTools"
readtime: "60"
---

# Part 30: Building Production-Ready Distributed Systems

## 🔥 The Problem

Your system works perfectly in development. Integration tests pass. Load tests show acceptable performance. You deploy to production with confidence.

**Week 1:**
- Monday: Everything runs smoothly
- Wednesday: Database connection pool exhausted during traffic spike
- Friday: Memory leak from goroutine that never exits

**Week 2:**
- Tuesday: Cascading failure when payment service is slow
- Thursday: Deployment causes 5 minutes of downtime
- Saturday: On-call engineer can't understand system state

**Week 4:**
- Full outage because circuit breaker wasn't configured for new service
- Post-mortem reveals: "We didn't know that service was calling that other service"
- CEO asks: "How could this happen?"

**The gap between "it works" and "it's production-ready":**

| "It works" | "Production-ready" |
|------------|-------------------|
| Happy path tested | Failure modes tested |
| Single server | Multi-region deployment |
| Console logs | Structured logging, metrics, tracing |
| Manual deploys | Automated CI/CD with rollback |
| "Someone will fix it" | Runbooks and on-call rotation |
| Hope for the best | Chaos engineering |

**The stakes:**

```
Downtime cost per minute (industry averages):
├── Small e-commerce:       $100-500/min
├── Mid-size SaaS:          $1,000-5,000/min
├── Large financial:        $50,000-100,000/min
└── Stock exchange:         $1,000,000+/min

Your outage duration depends on:
├── Time to detect:         (observability)
├── Time to understand:     (debuggability)
├── Time to fix:            (recoverability)
└── Time to verify:         (testability)
```

---

## 💡 Inspiration

**Google's SRE Philosophy (2003-present):**

Google formalized the concept of Site Reliability Engineering, treating operations as a software problem. Key principles:

1. **Service Level Objectives (SLOs)**: Define what "good enough" means quantitatively
2. **Error Budgets**: If you're too reliable, you're not innovating fast enough
3. **Toil Elimination**: Automate away repetitive manual work
4. **Postmortems without blame**: Learn from failures, don't punish

**Netflix's Chaos Engineering (2010):**

Netflix realized that the only way to be confident in production resilience is to test it in production. They created Chaos Monkey to randomly terminate instances, forcing engineers to build systems that survive failure.

**Amazon's Two-Pizza Teams (2002):**

Jeff Bezos mandated that teams should be small enough to feed with two pizzas (~6-10 people). Each team owns their service end-to-end: development, deployment, and on-call support. This ownership model drives production-ready thinking.

**The 12-Factor App (2011):**

Heroku engineers codified best practices for building cloud-native applications:

1. Codebase in version control
2. Explicit dependencies
3. Config in environment
4. Backing services as attached resources
5. Strict build/release/run separation
6. Stateless processes
7. Port binding
8. Concurrency via process model
9. Disposability (fast startup/graceful shutdown)
10. Dev/prod parity
11. Logs as event streams
12. Admin processes as one-off tasks

---

## 🛠️ The Solution

Production-ready systems address five pillars: reliability, scalability, observability, security, and operability.

### Production-Readiness Checklist

| Pillar | Components | Non-Negotiables |
|--------|------------|-----------------|
| **Reliability** | Circuit breakers, retries, timeouts | Graceful degradation |
| **Scalability** | Horizontal scaling, caching | No single points of failure |
| **Observability** | Logs, metrics, traces | Can debug production issues |
| **Security** | AuthN/AuthZ, encryption | Defense in depth |
| **Operability** | CI/CD, runbooks, on-call | Zero-downtime deploys |

### System Structure

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Production Service Architecture                       │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                            Load Balancer (L7)                                │
│                    (TLS termination, rate limiting)                          │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
         ┌───────────────────────┼───────────────────────┐
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│    Pod/Node 1   │    │    Pod/Node 2   │    │    Pod/Node 3   │
│                 │    │                 │    │                 │
│ ┌─────────────┐ │    │ ┌─────────────┐ │    │ ┌─────────────┐ │
│ │   Service   │ │    │ │   Service   │ │    │ │   Service   │ │
│ │             │ │    │ │             │ │    │ │             │ │
│ │ • Handlers  │ │    │ │ • Handlers  │ │    │ │ • Handlers  │ │
│ │ • Business  │ │    │ │ • Business  │ │    │ │ • Business  │ │
│ │ • Resilience│ │    │ │ • Resilience│ │    │ │ • Resilience│ │
│ └──────┬──────┘ │    │ └──────┬──────┘ │    │ └──────┬──────┘ │
│        │        │    │        │        │    │        │        │
│ ┌──────▼──────┐ │    │ ┌──────▼──────┐ │    │ ┌──────▼──────┐ │
│ │   Sidecar   │ │    │ │   Sidecar   │ │    │ │   Sidecar   │ │
│ │  (metrics,  │ │    │ │  (metrics,  │ │    │ │  (metrics,  │ │
│ │   tracing)  │ │    │ │   tracing)  │ │    │ │   tracing)  │ │
│ └─────────────┘ │    │ └─────────────┘ │    │ └─────────────┘ │
└────────┬────────┘    └────────┬────────┘    └────────┬────────┘
         │                      │                      │
         └──────────────────────┼──────────────────────┘
                                │
              ┌─────────────────┼─────────────────┐
              │                 │                 │
              ▼                 ▼                 ▼
       ┌───────────┐     ┌───────────┐     ┌───────────┐
       │ Database  │     │   Cache   │     │  Message  │
       │ (Primary/ │     │  (Redis   │     │   Queue   │
       │  Replica) │     │  Cluster) │     │           │
       └───────────┘     └───────────┘     └───────────┘
```

---

## 🔍 Detailed Explanation

### Complete Service Framework

We'll build a production-ready service framework that incorporates all best practices.

```go
package main

import (
    "context"
    "database/sql"
    "encoding/json"
    "errors"
    "fmt"
    "io"
    "net"
    "net/http"
    "os"
    "os/signal"
    "runtime"
    "runtime/debug"
    "strconv"
    "sync"
    "sync/atomic"
    "syscall"
    "time"
)

// ============================================================================
// Configuration
// ============================================================================

// Config holds all service configuration with validation and defaults.
// Configuration should come from environment variables for 12-factor compliance.
type Config struct {
    // Service identity
    ServiceName    string `env:"SERVICE_NAME" default:"order-service"`
    ServiceVersion string `env:"SERVICE_VERSION" default:"unknown"`
    Environment    string `env:"ENVIRONMENT" default:"development"`

    // HTTP server
    ServerPort         int           `env:"SERVER_PORT" default:"8080"`
    AdminPort          int           `env:"ADMIN_PORT" default:"8081"`
    ReadTimeout        time.Duration `env:"READ_TIMEOUT" default:"5s"`
    WriteTimeout       time.Duration `env:"WRITE_TIMEOUT" default:"10s"`
    IdleTimeout        time.Duration `env:"IDLE_TIMEOUT" default:"120s"`
    ShutdownTimeout    time.Duration `env:"SHUTDOWN_TIMEOUT" default:"30s"`
    MaxRequestBodySize int64         `env:"MAX_REQUEST_BODY_SIZE" default:"1048576"` // 1MB

    // Database
    DatabaseURL         string        `env:"DATABASE_URL" required:"true"`
    DatabaseMaxOpen     int           `env:"DATABASE_MAX_OPEN" default:"25"`
    DatabaseMaxIdle     int           `env:"DATABASE_MAX_IDLE" default:"10"`
    DatabaseConnMaxLife time.Duration `env:"DATABASE_CONN_MAX_LIFE" default:"5m"`
    DatabaseConnTimeout time.Duration `env:"DATABASE_CONN_TIMEOUT" default:"5s"`

    // Resilience
    CircuitBreakerFailures  int           `env:"CB_FAILURES" default:"5"`
    CircuitBreakerTimeout   time.Duration `env:"CB_TIMEOUT" default:"30s"`
    CircuitBreakerHalfOpen  int           `env:"CB_HALF_OPEN" default:"3"`
    RateLimitRPS            int           `env:"RATE_LIMIT_RPS" default:"1000"`
    RateLimitBurst          int           `env:"RATE_LIMIT_BURST" default:"2000"`
    BulkheadConcurrency     int           `env:"BULKHEAD_CONCURRENCY" default:"100"`
    BulkheadQueueSize       int           `env:"BULKHEAD_QUEUE_SIZE" default:"50"`
    RetryMaxAttempts        int           `env:"RETRY_MAX_ATTEMPTS" default:"3"`
    RetryInitialBackoff     time.Duration `env:"RETRY_INITIAL_BACKOFF" default:"100ms"`

    // Observability
    LogLevel              string  `env:"LOG_LEVEL" default:"info"`
    LogFormat             string  `env:"LOG_FORMAT" default:"json"`
    TracingEndpoint       string  `env:"TRACING_ENDPOINT"`
    TracingSampleRate     float64 `env:"TRACING_SAMPLE_RATE" default:"0.1"`
    MetricsEnabled        bool    `env:"METRICS_ENABLED" default:"true"`

    // Feature flags
    EnableMaintenanceMode bool `env:"ENABLE_MAINTENANCE_MODE" default:"false"`
    EnableDebugEndpoints  bool `env:"ENABLE_DEBUG_ENDPOINTS" default:"false"`
}

// Validate checks configuration for errors
func (c *Config) Validate() error {
    var errs []string

    if c.ServiceName == "" {
        errs = append(errs, "SERVICE_NAME is required")
    }
    if c.DatabaseURL == "" {
        errs = append(errs, "DATABASE_URL is required")
    }
    if c.ServerPort < 1 || c.ServerPort > 65535 {
        errs = append(errs, "SERVER_PORT must be 1-65535")
    }
    if c.TracingSampleRate < 0 || c.TracingSampleRate > 1 {
        errs = append(errs, "TRACING_SAMPLE_RATE must be 0.0-1.0")
    }

    if len(errs) > 0 {
        return fmt.Errorf("configuration errors: %v", errs)
    }
    return nil
}

// LoadConfig loads configuration from environment variables
func LoadConfig() (*Config, error) {
    cfg := &Config{
        ServiceName:            getEnvString("SERVICE_NAME", "order-service"),
        ServiceVersion:         getEnvString("SERVICE_VERSION", "unknown"),
        Environment:            getEnvString("ENVIRONMENT", "development"),
        ServerPort:             getEnvInt("SERVER_PORT", 8080),
        AdminPort:              getEnvInt("ADMIN_PORT", 8081),
        ReadTimeout:            getEnvDuration("READ_TIMEOUT", 5*time.Second),
        WriteTimeout:           getEnvDuration("WRITE_TIMEOUT", 10*time.Second),
        IdleTimeout:            getEnvDuration("IDLE_TIMEOUT", 120*time.Second),
        ShutdownTimeout:        getEnvDuration("SHUTDOWN_TIMEOUT", 30*time.Second),
        MaxRequestBodySize:     getEnvInt64("MAX_REQUEST_BODY_SIZE", 1<<20),
        DatabaseURL:            os.Getenv("DATABASE_URL"),
        DatabaseMaxOpen:        getEnvInt("DATABASE_MAX_OPEN", 25),
        DatabaseMaxIdle:        getEnvInt("DATABASE_MAX_IDLE", 10),
        DatabaseConnMaxLife:    getEnvDuration("DATABASE_CONN_MAX_LIFE", 5*time.Minute),
        DatabaseConnTimeout:    getEnvDuration("DATABASE_CONN_TIMEOUT", 5*time.Second),
        CircuitBreakerFailures: getEnvInt("CB_FAILURES", 5),
        CircuitBreakerTimeout:  getEnvDuration("CB_TIMEOUT", 30*time.Second),
        CircuitBreakerHalfOpen: getEnvInt("CB_HALF_OPEN", 3),
        RateLimitRPS:           getEnvInt("RATE_LIMIT_RPS", 1000),
        RateLimitBurst:         getEnvInt("RATE_LIMIT_BURST", 2000),
        BulkheadConcurrency:    getEnvInt("BULKHEAD_CONCURRENCY", 100),
        BulkheadQueueSize:      getEnvInt("BULKHEAD_QUEUE_SIZE", 50),
        RetryMaxAttempts:       getEnvInt("RETRY_MAX_ATTEMPTS", 3),
        RetryInitialBackoff:    getEnvDuration("RETRY_INITIAL_BACKOFF", 100*time.Millisecond),
        LogLevel:               getEnvString("LOG_LEVEL", "info"),
        LogFormat:              getEnvString("LOG_FORMAT", "json"),
        TracingEndpoint:        os.Getenv("TRACING_ENDPOINT"),
        TracingSampleRate:      getEnvFloat64("TRACING_SAMPLE_RATE", 0.1),
        MetricsEnabled:         getEnvBool("METRICS_ENABLED", true),
        EnableMaintenanceMode:  getEnvBool("ENABLE_MAINTENANCE_MODE", false),
        EnableDebugEndpoints:   getEnvBool("ENABLE_DEBUG_ENDPOINTS", false),
    }

    if err := cfg.Validate(); err != nil {
        return nil, err
    }

    return cfg, nil
}

// Environment variable helpers
func getEnvString(key, defaultVal string) string {
    if val := os.Getenv(key); val != "" {
        return val
    }
    return defaultVal
}

func getEnvInt(key string, defaultVal int) int {
    if val := os.Getenv(key); val != "" {
        if i, err := strconv.Atoi(val); err == nil {
            return i
        }
    }
    return defaultVal
}

func getEnvInt64(key string, defaultVal int64) int64 {
    if val := os.Getenv(key); val != "" {
        if i, err := strconv.ParseInt(val, 10, 64); err == nil {
            return i
        }
    }
    return defaultVal
}

func getEnvFloat64(key string, defaultVal float64) float64 {
    if val := os.Getenv(key); val != "" {
        if f, err := strconv.ParseFloat(val, 64); err == nil {
            return f
        }
    }
    return defaultVal
}

func getEnvBool(key string, defaultVal bool) bool {
    if val := os.Getenv(key); val != "" {
        if b, err := strconv.ParseBool(val); err == nil {
            return b
        }
    }
    return defaultVal
}

func getEnvDuration(key string, defaultVal time.Duration) time.Duration {
    if val := os.Getenv(key); val != "" {
        if d, err := time.ParseDuration(val); err == nil {
            return d
        }
    }
    return defaultVal
}
```

### Service Lifecycle Management

```go
// ============================================================================
// Service Core
// ============================================================================

// Service is the main application container that manages all components
// and their lifecycle.
type Service struct {
    config *Config

    // HTTP servers
    mainServer  *http.Server
    adminServer *http.Server

    // Infrastructure
    db     *sql.DB
    cache  *Cache
    tracer *Tracer
    logger *Logger

    // Resilience
    circuitBreakers *CircuitBreakerRegistry
    rateLimiter     *RateLimiter
    bulkhead        *Bulkhead
    retrier         *Retrier

    // Health
    health *HealthChecker

    // Metrics
    metrics *Metrics

    // Lifecycle
    ready    atomic.Bool
    stopping atomic.Bool
    shutdown chan struct{}
    wg       sync.WaitGroup
}

// NewService creates and initializes all service components.
// Returns an error if any critical component fails to initialize.
func NewService(cfg *Config) (*Service, error) {
    s := &Service{
        config:   cfg,
        shutdown: make(chan struct{}),
    }

    // Initialize in dependency order
    var err error

    // 1. Logger first (everything else needs logging)
    s.logger, err = NewLogger(cfg.ServiceName, cfg.LogLevel, cfg.LogFormat)
    if err != nil {
        return nil, fmt.Errorf("logger init: %w", err)
    }
    s.logger.Info("initializing service",
        "version", cfg.ServiceVersion,
        "environment", cfg.Environment,
    )

    // 2. Metrics (for instrumentation)
    s.metrics = NewMetrics(cfg.ServiceName)

    // 3. Tracer (for distributed tracing)
    if cfg.TracingEndpoint != "" {
        s.tracer, err = NewTracer(cfg.ServiceName, cfg.TracingEndpoint, cfg.TracingSampleRate)
        if err != nil {
            s.logger.Warn("tracing disabled", "error", err)
        }
    }

    // 4. Database connection pool
    s.db, err = s.initDatabase()
    if err != nil {
        return nil, fmt.Errorf("database init: %w", err)
    }

    // 5. Cache (optional, degrade gracefully)
    s.cache, err = NewCache("redis://localhost:6379")
    if err != nil {
        s.logger.Warn("cache unavailable, operating without cache", "error", err)
    }

    // 6. Resilience components
    s.circuitBreakers = NewCircuitBreakerRegistry(CircuitBreakerConfig{
        Failures:        cfg.CircuitBreakerFailures,
        Timeout:         cfg.CircuitBreakerTimeout,
        HalfOpenAllowed: cfg.CircuitBreakerHalfOpen,
    })

    s.rateLimiter = NewRateLimiter(cfg.RateLimitRPS, cfg.RateLimitBurst)

    s.bulkhead = NewBulkhead(cfg.BulkheadConcurrency, cfg.BulkheadQueueSize)

    s.retrier = NewRetrier(RetrierConfig{
        MaxAttempts:    cfg.RetryMaxAttempts,
        InitialBackoff: cfg.RetryInitialBackoff,
        MaxBackoff:     cfg.RetryInitialBackoff * 100,
        Multiplier:     2.0,
    })

    // 7. Health checker
    s.health = NewHealthChecker()
    s.health.AddCheck("database", s.checkDatabase)
    s.health.AddCheck("cache", s.checkCache)

    // 8. HTTP servers
    s.mainServer = s.buildMainServer()
    s.adminServer = s.buildAdminServer()

    return s, nil
}

func (s *Service) initDatabase() (*sql.DB, error) {
    db, err := sql.Open("postgres", s.config.DatabaseURL)
    if err != nil {
        return nil, err
    }

    // Configure connection pool
    db.SetMaxOpenConns(s.config.DatabaseMaxOpen)
    db.SetMaxIdleConns(s.config.DatabaseMaxIdle)
    db.SetConnMaxLifetime(s.config.DatabaseConnMaxLife)

    // Verify connectivity
    ctx, cancel := context.WithTimeout(context.Background(), s.config.DatabaseConnTimeout)
    defer cancel()

    if err := db.PingContext(ctx); err != nil {
        db.Close()
        return nil, fmt.Errorf("database ping failed: %w", err)
    }

    s.logger.Info("database connected",
        "max_open", s.config.DatabaseMaxOpen,
        "max_idle", s.config.DatabaseMaxIdle,
    )

    return db, nil
}

// Start begins all service components and blocks until shutdown.
func (s *Service) Start() error {
    s.logger.Info("starting service", "port", s.config.ServerPort)

    // Start background workers
    s.wg.Add(1)
    go s.runBackgroundWorkers()

    // Start admin server (metrics, health, debug)
    s.wg.Add(1)
    go s.runAdminServer()

    // Start main server in goroutine
    serverErr := make(chan error, 1)
    go func() {
        if err := s.mainServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
            serverErr <- err
        }
    }()

    // Mark as ready
    s.ready.Store(true)
    s.logger.Info("service ready")

    // Wait for shutdown signal or error
    select {
    case err := <-serverErr:
        return fmt.Errorf("server error: %w", err)
    case <-s.waitForSignal():
        return s.gracefulShutdown()
    }
}

func (s *Service) waitForSignal() <-chan struct{} {
    done := make(chan struct{})
    sigCh := make(chan os.Signal, 1)
    signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

    go func() {
        sig := <-sigCh
        s.logger.Info("received shutdown signal", "signal", sig.String())
        close(done)
    }()

    return done
}

func (s *Service) gracefulShutdown() error {
    s.stopping.Store(true)
    s.ready.Store(false)
    close(s.shutdown)

    s.logger.Info("starting graceful shutdown", "timeout", s.config.ShutdownTimeout)

    ctx, cancel := context.WithTimeout(context.Background(), s.config.ShutdownTimeout)
    defer cancel()

    // Phase 1: Stop accepting new requests
    // (Health checks will start failing, LB will stop routing traffic)
    s.logger.Info("stopping HTTP servers")

    var shutdownErr error

    if err := s.mainServer.Shutdown(ctx); err != nil {
        s.logger.Error("main server shutdown error", "error", err)
        shutdownErr = err
    }

    if err := s.adminServer.Shutdown(ctx); err != nil {
        s.logger.Error("admin server shutdown error", "error", err)
        shutdownErr = err
    }

    // Phase 2: Wait for in-flight requests and background workers
    done := make(chan struct{})
    go func() {
        s.wg.Wait()
        close(done)
    }()

    select {
    case <-done:
        s.logger.Info("all workers stopped")
    case <-ctx.Done():
        s.logger.Warn("shutdown timeout, forcing exit")
        shutdownErr = ctx.Err()
    }

    // Phase 3: Close external connections
    if err := s.db.Close(); err != nil {
        s.logger.Error("database close error", "error", err)
    }

    if s.cache != nil {
        s.cache.Close()
    }

    if s.tracer != nil {
        s.tracer.Shutdown(ctx)
    }

    s.logger.Info("graceful shutdown complete")
    return shutdownErr
}

func (s *Service) runBackgroundWorkers() {
    defer s.wg.Done()

    // Start multiple background tasks
    s.wg.Add(3)
    go s.runMetricsReporter()
    go s.runMaintenanceTask()
    go s.runCircuitBreakerMonitor()

    // Wait for shutdown
    <-s.shutdown
}

func (s *Service) runMetricsReporter() {
    defer s.wg.Done()

    ticker := time.NewTicker(10 * time.Second)
    defer ticker.Stop()

    for {
        select {
        case <-ticker.C:
            // Report runtime metrics
            var m runtime.MemStats
            runtime.ReadMemStats(&m)

            s.metrics.SetGauge("go_goroutines", float64(runtime.NumGoroutine()))
            s.metrics.SetGauge("go_heap_alloc_bytes", float64(m.HeapAlloc))
            s.metrics.SetGauge("go_heap_objects", float64(m.HeapObjects))

            // Report connection pool metrics
            stats := s.db.Stats()
            s.metrics.SetGauge("db_connections_open", float64(stats.OpenConnections))
            s.metrics.SetGauge("db_connections_idle", float64(stats.Idle))
            s.metrics.SetGauge("db_connections_in_use", float64(stats.InUse))

        case <-s.shutdown:
            return
        }
    }
}

func (s *Service) runMaintenanceTask() {
    defer s.wg.Done()

    ticker := time.NewTicker(5 * time.Minute)
    defer ticker.Stop()

    for {
        select {
        case <-ticker.C:
            ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
            if err := s.performMaintenance(ctx); err != nil {
                s.logger.Error("maintenance task failed", "error", err)
            }
            cancel()

        case <-s.shutdown:
            return
        }
    }
}

func (s *Service) performMaintenance(ctx context.Context) error {
    // Clean up expired sessions, orphaned records, etc.
    result, err := s.db.ExecContext(ctx,
        "DELETE FROM sessions WHERE expires_at < NOW()")
    if err != nil {
        return err
    }

    if affected, _ := result.RowsAffected(); affected > 0 {
        s.logger.Info("maintenance: cleaned sessions", "count", affected)
    }

    return nil
}

func (s *Service) runCircuitBreakerMonitor() {
    defer s.wg.Done()

    ticker := time.NewTicker(30 * time.Second)
    defer ticker.Stop()

    for {
        select {
        case <-ticker.C:
            // Report circuit breaker states
            for name, state := range s.circuitBreakers.GetAllStates() {
                s.metrics.SetGauge("circuit_breaker_state",
                    float64(state),
                    "service", name,
                )
            }

        case <-s.shutdown:
            return
        }
    }
}
```

### Middleware Stack

```go
// ============================================================================
// Middleware
// ============================================================================

// MiddlewareFunc is the standard middleware signature
type MiddlewareFunc func(http.Handler) http.Handler

// Chain applies middleware in order (first applied wraps last)
func Chain(handler http.Handler, middlewares ...MiddlewareFunc) http.Handler {
    for i := len(middlewares) - 1; i >= 0; i-- {
        handler = middlewares[i](handler)
    }
    return handler
}

// RequestIDMiddleware adds a unique request ID to each request
func RequestIDMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            requestID := r.Header.Get("X-Request-ID")
            if requestID == "" {
                requestID = generateRequestID()
            }

            // Add to context and response header
            ctx := context.WithValue(r.Context(), requestIDKey{}, requestID)
            w.Header().Set("X-Request-ID", requestID)

            next.ServeHTTP(w, r.WithContext(ctx))
        })
    }
}

type requestIDKey struct{}

func RequestIDFromContext(ctx context.Context) string {
    if id, ok := ctx.Value(requestIDKey{}).(string); ok {
        return id
    }
    return ""
}

// LoggingMiddleware logs all requests with structured fields
func (s *Service) LoggingMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            start := time.Now()

            // Wrap response writer to capture status code
            wrapped := &responseRecorder{ResponseWriter: w, statusCode: 200}

            // Process request
            next.ServeHTTP(wrapped, r)

            // Log after completion
            duration := time.Since(start)
            s.logger.Info("request",
                "request_id", RequestIDFromContext(r.Context()),
                "method", r.Method,
                "path", r.URL.Path,
                "status", wrapped.statusCode,
                "bytes", wrapped.bytesWritten,
                "duration_ms", duration.Milliseconds(),
                "client_ip", getClientIP(r),
                "user_agent", r.UserAgent(),
            )
        })
    }
}

// MetricsMiddleware records request metrics
func (s *Service) MetricsMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            start := time.Now()
            wrapped := &responseRecorder{ResponseWriter: w, statusCode: 200}

            next.ServeHTTP(wrapped, r)

            duration := time.Since(start)

            // Record histogram
            s.metrics.ObserveHistogram("http_request_duration_seconds",
                duration.Seconds(),
                "method", r.Method,
                "path", normalizePath(r.URL.Path),
                "status", strconv.Itoa(wrapped.statusCode),
            )

            // Record counter
            s.metrics.IncrementCounter("http_requests_total",
                "method", r.Method,
                "path", normalizePath(r.URL.Path),
                "status", strconv.Itoa(wrapped.statusCode),
            )
        })
    }
}

// TracingMiddleware adds distributed tracing
func (s *Service) TracingMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            if s.tracer == nil {
                next.ServeHTTP(w, r)
                return
            }

            // Extract trace context from incoming headers
            ctx := s.tracer.Extract(r.Context(), r.Header)

            // Start server span
            ctx, span := s.tracer.StartSpan(ctx,
                fmt.Sprintf("HTTP %s %s", r.Method, r.URL.Path),
                SpanKindServer,
            )
            defer span.End()

            span.SetAttribute("http.method", r.Method)
            span.SetAttribute("http.url", r.URL.String())
            span.SetAttribute("http.host", r.Host)
            span.SetAttribute("request_id", RequestIDFromContext(r.Context()))

            wrapped := &responseRecorder{ResponseWriter: w, statusCode: 200}
            next.ServeHTTP(wrapped, r.WithContext(ctx))

            span.SetAttribute("http.status_code", strconv.Itoa(wrapped.statusCode))
            if wrapped.statusCode >= 400 {
                span.SetError(fmt.Errorf("HTTP %d", wrapped.statusCode))
            }
        })
    }
}

// RateLimitMiddleware enforces rate limits
func (s *Service) RateLimitMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            clientID := getClientIP(r)

            if !s.rateLimiter.Allow(clientID) {
                s.metrics.IncrementCounter("http_rate_limited_total",
                    "client", clientID,
                )

                // Return rate limit headers
                w.Header().Set("Retry-After", "1")
                w.Header().Set("X-RateLimit-Limit", strconv.Itoa(s.config.RateLimitRPS))
                w.Header().Set("X-RateLimit-Remaining", "0")

                http.Error(w, "Rate limit exceeded", http.StatusTooManyRequests)
                return
            }

            next.ServeHTTP(w, r)
        })
    }
}

// RecoveryMiddleware catches panics and returns 500
func (s *Service) RecoveryMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            defer func() {
                if err := recover(); err != nil {
                    stack := debug.Stack()

                    s.logger.Error("panic recovered",
                        "request_id", RequestIDFromContext(r.Context()),
                        "error", err,
                        "stack", string(stack),
                    )

                    s.metrics.IncrementCounter("http_panics_total")

                    http.Error(w, "Internal Server Error", http.StatusInternalServerError)
                }
            }()

            next.ServeHTTP(w, r)
        })
    }
}

// TimeoutMiddleware adds request timeouts
func TimeoutMiddleware(timeout time.Duration) MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.TimeoutHandler(next, timeout, "Request timeout")
    }
}

// MaintenanceMiddleware returns 503 when in maintenance mode
func (s *Service) MaintenanceMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            if s.config.EnableMaintenanceMode {
                w.Header().Set("Retry-After", "300")
                http.Error(w, "Service under maintenance", http.StatusServiceUnavailable)
                return
            }
            next.ServeHTTP(w, r)
        })
    }
}

// SecurityHeadersMiddleware adds security headers
func SecurityHeadersMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            // Security headers
            w.Header().Set("X-Content-Type-Options", "nosniff")
            w.Header().Set("X-Frame-Options", "DENY")
            w.Header().Set("X-XSS-Protection", "1; mode=block")
            w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")

            // CORS (configure for your needs)
            w.Header().Set("Access-Control-Allow-Origin", "*")
            w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Request-ID")

            if r.Method == "OPTIONS" {
                w.WriteHeader(http.StatusNoContent)
                return
            }

            next.ServeHTTP(w, r)
        })
    }
}

// BodyLimitMiddleware limits request body size
func BodyLimitMiddleware(maxBytes int64) MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            r.Body = http.MaxBytesReader(w, r.Body, maxBytes)
            next.ServeHTTP(w, r)
        })
    }
}

// Helper types and functions
type responseRecorder struct {
    http.ResponseWriter
    statusCode   int
    bytesWritten int64
}

func (rr *responseRecorder) WriteHeader(code int) {
    rr.statusCode = code
    rr.ResponseWriter.WriteHeader(code)
}

func (rr *responseRecorder) Write(b []byte) (int, error) {
    n, err := rr.ResponseWriter.Write(b)
    rr.bytesWritten += int64(n)
    return n, err
}

func getClientIP(r *http.Request) string {
    // Check X-Forwarded-For first (behind load balancer)
    if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
        // Take first IP in chain
        if idx := strings.Index(xff, ","); idx != -1 {
            return strings.TrimSpace(xff[:idx])
        }
        return strings.TrimSpace(xff)
    }
    if xri := r.Header.Get("X-Real-IP"); xri != "" {
        return xri
    }
    host, _, _ := net.SplitHostPort(r.RemoteAddr)
    return host
}

func normalizePath(path string) string {
    // Normalize paths to reduce cardinality
    // /users/123 → /users/:id
    // Implementation depends on your routing
    return path
}

func generateRequestID() string {
    b := make([]byte, 16)
    rand.Read(b)
    return hex.EncodeToString(b)
}
```

### Health Checks

```go
// ============================================================================
// Health Checks
// ============================================================================

// HealthStatus represents the health of the service
type HealthStatus struct {
    Status    string                   `json:"status"`    // healthy, degraded, unhealthy
    Checks    map[string]CheckResult   `json:"checks"`
    Version   string                   `json:"version"`
    Uptime    string                   `json:"uptime"`
    Timestamp time.Time                `json:"timestamp"`
}

// CheckResult is the result of a single health check
type CheckResult struct {
    Status   string        `json:"status"`
    Message  string        `json:"message,omitempty"`
    Duration time.Duration `json:"duration"`
}

// HealthCheckFunc is a function that checks one aspect of health
type HealthCheckFunc func(ctx context.Context) error

// HealthChecker manages and runs health checks
type HealthChecker struct {
    checks    map[string]HealthCheckFunc
    startTime time.Time
    mu        sync.RWMutex
}

// NewHealthChecker creates a new health checker
func NewHealthChecker() *HealthChecker {
    return &HealthChecker{
        checks:    make(map[string]HealthCheckFunc),
        startTime: time.Now(),
    }
}

// AddCheck registers a health check
func (hc *HealthChecker) AddCheck(name string, check HealthCheckFunc) {
    hc.mu.Lock()
    defer hc.mu.Unlock()
    hc.checks[name] = check
}

// Check runs all health checks and returns aggregated status
func (hc *HealthChecker) Check(ctx context.Context) HealthStatus {
    hc.mu.RLock()
    checks := make(map[string]HealthCheckFunc, len(hc.checks))
    for k, v := range hc.checks {
        checks[k] = v
    }
    hc.mu.RUnlock()

    status := HealthStatus{
        Status:    "healthy",
        Checks:    make(map[string]CheckResult),
        Uptime:    time.Since(hc.startTime).Round(time.Second).String(),
        Timestamp: time.Now(),
    }

    var wg sync.WaitGroup
    var mu sync.Mutex

    for name, check := range checks {
        wg.Add(1)
        go func(name string, check HealthCheckFunc) {
            defer wg.Done()

            // Each check gets its own timeout
            checkCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
            defer cancel()

            start := time.Now()
            err := check(checkCtx)
            duration := time.Since(start)

            result := CheckResult{
                Status:   "healthy",
                Duration: duration,
            }

            if err != nil {
                result.Status = "unhealthy"
                result.Message = err.Error()
            }

            mu.Lock()
            status.Checks[name] = result
            if result.Status == "unhealthy" {
                status.Status = "unhealthy"
            }
            mu.Unlock()
        }(name, check)
    }

    wg.Wait()
    return status
}

// Service health check implementations
func (s *Service) checkDatabase(ctx context.Context) error {
    return s.db.PingContext(ctx)
}

func (s *Service) checkCache(ctx context.Context) error {
    if s.cache == nil {
        return nil // Cache is optional
    }
    return s.cache.Ping(ctx)
}

// Health endpoints
func (s *Service) handleHealth(w http.ResponseWriter, r *http.Request) {
    status := s.health.Check(r.Context())
    status.Version = s.config.ServiceVersion

    w.Header().Set("Content-Type", "application/json")

    if status.Status != "healthy" {
        w.WriteHeader(http.StatusServiceUnavailable)
    }

    json.NewEncoder(w).Encode(status)
}

func (s *Service) handleReady(w http.ResponseWriter, r *http.Request) {
    // Readiness = can handle traffic
    if !s.ready.Load() {
        http.Error(w, "Not ready", http.StatusServiceUnavailable)
        return
    }

    // Check critical dependencies
    ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
    defer cancel()

    if err := s.db.PingContext(ctx); err != nil {
        http.Error(w, "Database not ready", http.StatusServiceUnavailable)
        return
    }

    w.WriteHeader(http.StatusOK)
    w.Write([]byte("OK"))
}

func (s *Service) handleLive(w http.ResponseWriter, r *http.Request) {
    // Liveness = process is running
    // Should always return 200 unless process should be killed
    if s.stopping.Load() {
        http.Error(w, "Shutting down", http.StatusServiceUnavailable)
        return
    }

    w.WriteHeader(http.StatusOK)
    w.Write([]byte("OK"))
}
```

### Server Configuration

```go
// ============================================================================
// HTTP Server Setup
// ============================================================================

func (s *Service) buildMainServer() *http.Server {
    mux := http.NewServeMux()

    // Apply middleware stack (in order of execution)
    handler := Chain(mux,
        s.RecoveryMiddleware(),          // Outermost: catch panics
        RequestIDMiddleware(),            // Add request ID
        s.LoggingMiddleware(),           // Log request
        s.TracingMiddleware(),           // Distributed tracing
        s.MetricsMiddleware(),           // Record metrics
        SecurityHeadersMiddleware(),     // Security headers
        s.MaintenanceMiddleware(),       // Maintenance mode
        s.RateLimitMiddleware(),         // Rate limiting
        BodyLimitMiddleware(s.config.MaxRequestBodySize), // Body size limit
        TimeoutMiddleware(s.config.WriteTimeout),         // Request timeout
    )

    // Register routes
    s.registerRoutes(mux)

    return &http.Server{
        Addr:         fmt.Sprintf(":%d", s.config.ServerPort),
        Handler:      handler,
        ReadTimeout:  s.config.ReadTimeout,
        WriteTimeout: s.config.WriteTimeout + time.Second, // Extra second for timeout handler
        IdleTimeout:  s.config.IdleTimeout,
    }
}

func (s *Service) buildAdminServer() *http.Server {
    mux := http.NewServeMux()

    // Health endpoints (no auth, used by load balancer)
    mux.HandleFunc("/health", s.handleHealth)
    mux.HandleFunc("/ready", s.handleReady)
    mux.HandleFunc("/live", s.handleLive)

    // Metrics (Prometheus format)
    mux.HandleFunc("/metrics", s.handleMetrics)

    // Debug endpoints (protected in production)
    if s.config.EnableDebugEndpoints {
        mux.HandleFunc("/debug/pprof/", http.DefaultServeMux.ServeHTTP)
        mux.HandleFunc("/debug/vars", expvar.Handler().ServeHTTP)
    }

    return &http.Server{
        Addr:         fmt.Sprintf(":%d", s.config.AdminPort),
        Handler:      mux,
        ReadTimeout:  10 * time.Second,
        WriteTimeout: 10 * time.Second,
    }
}

func (s *Service) runAdminServer() {
    defer s.wg.Done()

    s.logger.Info("starting admin server", "port", s.config.AdminPort)

    go func() {
        if err := s.adminServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
            s.logger.Error("admin server error", "error", err)
        }
    }()

    <-s.shutdown
}

func (s *Service) registerRoutes(mux *http.ServeMux) {
    // API version prefix
    api := "/api/v1"

    // Resources
    mux.HandleFunc(api+"/orders", s.handleOrders)
    mux.HandleFunc(api+"/orders/", s.handleOrder)
    mux.HandleFunc(api+"/users", s.handleUsers)
    mux.HandleFunc(api+"/users/", s.handleUser)
}
```

### Business Logic with Resilience Patterns

```go
// ============================================================================
// Business Logic
// ============================================================================

// Order represents a domain entity
type Order struct {
    ID        string    `json:"id"`
    UserID    string    `json:"user_id"`
    Items     []Item    `json:"items"`
    Total     float64   `json:"total"`
    Status    string    `json:"status"`
    CreatedAt time.Time `json:"created_at"`
    UpdatedAt time.Time `json:"updated_at"`
}

type Item struct {
    ProductID string  `json:"product_id"`
    Quantity  int     `json:"quantity"`
    Price     float64 `json:"price"`
}

type CreateOrderRequest struct {
    UserID string `json:"user_id"`
    Items  []Item `json:"items"`
}

func (s *Service) handleOrders(w http.ResponseWriter, r *http.Request) {
    ctx := r.Context()

    switch r.Method {
    case http.MethodGet:
        s.listOrders(ctx, w, r)
    case http.MethodPost:
        s.createOrder(ctx, w, r)
    default:
        http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
    }
}

func (s *Service) createOrder(ctx context.Context, w http.ResponseWriter, r *http.Request) {
    span := SpanFromContext(ctx)

    // Parse request
    var req CreateOrderRequest
    if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
        s.writeError(w, "Invalid request body", http.StatusBadRequest)
        return
    }

    // Validate
    if req.UserID == "" {
        s.writeError(w, "user_id is required", http.StatusBadRequest)
        return
    }
    if len(req.Items) == 0 {
        s.writeError(w, "items cannot be empty", http.StatusBadRequest)
        return
    }

    // Apply bulkhead (limit concurrent order processing)
    err := s.bulkhead.Execute(ctx, func() error {
        return s.processOrder(ctx, &req)
    })

    if errors.Is(err, ErrBulkheadFull) {
        s.metrics.IncrementCounter("orders_rejected_bulkhead")
        s.writeError(w, "Service busy, please retry", http.StatusServiceUnavailable)
        return
    }

    if err != nil {
        if span != nil {
            span.SetError(err)
        }
        s.logger.Error("order creation failed",
            "request_id", RequestIDFromContext(ctx),
            "user_id", req.UserID,
            "error", err,
        )
        s.writeError(w, "Order creation failed", http.StatusInternalServerError)
        return
    }

    s.metrics.IncrementCounter("orders_created_total")
    w.WriteHeader(http.StatusCreated)
    w.Write([]byte(`{"status": "created"}`))
}

func (s *Service) processOrder(ctx context.Context, req *CreateOrderRequest) error {
    // Start transaction
    tx, err := s.db.BeginTx(ctx, nil)
    if err != nil {
        return fmt.Errorf("begin transaction: %w", err)
    }
    defer tx.Rollback()

    // Calculate total
    var total float64
    for _, item := range req.Items {
        total += item.Price * float64(item.Quantity)
    }

    // Generate order ID
    orderID := generateOrderID()

    // Insert order
    _, err = tx.ExecContext(ctx,
        `INSERT INTO orders (id, user_id, total, status, created_at, updated_at)
         VALUES ($1, $2, $3, 'pending', NOW(), NOW())`,
        orderID, req.UserID, total,
    )
    if err != nil {
        return fmt.Errorf("insert order: %w", err)
    }

    // Insert items
    for _, item := range req.Items {
        _, err = tx.ExecContext(ctx,
            `INSERT INTO order_items (order_id, product_id, quantity, price)
             VALUES ($1, $2, $3, $4)`,
            orderID, item.ProductID, item.Quantity, item.Price,
        )
        if err != nil {
            return fmt.Errorf("insert order item: %w", err)
        }
    }

    // Reserve inventory with circuit breaker and retry
    err = s.circuitBreakers.Execute("inventory-service", func() error {
        return s.retrier.Execute(ctx, func() error {
            return s.reserveInventory(ctx, req.Items)
        })
    })
    if err != nil {
        s.metrics.IncrementCounter("inventory_reserve_failures")
        return fmt.Errorf("reserve inventory: %w", err)
    }

    // Process payment with circuit breaker
    err = s.circuitBreakers.Execute("payment-service", func() error {
        return s.processPayment(ctx, req.UserID, total)
    })
    if err != nil {
        // Compensate: release inventory
        s.releaseInventory(context.Background(), req.Items)
        s.metrics.IncrementCounter("payment_failures")
        return fmt.Errorf("process payment: %w", err)
    }

    // Commit transaction
    if err := tx.Commit(); err != nil {
        // Compensate: release inventory and refund
        s.releaseInventory(context.Background(), req.Items)
        s.refundPayment(context.Background(), orderID)
        return fmt.Errorf("commit transaction: %w", err)
    }

    // Async: send notifications (fire and forget with retry)
    go s.sendOrderNotificationAsync(orderID, req.UserID)

    return nil
}

func (s *Service) reserveInventory(ctx context.Context, items []Item) error {
    // Create traced HTTP client
    client := s.tracedHTTPClient(ctx)

    body, _ := json.Marshal(items)
    req, err := http.NewRequestWithContext(ctx, "POST",
        "http://inventory-service/api/v1/reserve", bytes.NewReader(body))
    if err != nil {
        return err
    }
    req.Header.Set("Content-Type", "application/json")

    resp, err := client.Do(req)
    if err != nil {
        return err
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusOK {
        body, _ := io.ReadAll(resp.Body)
        return fmt.Errorf("inventory service returned %d: %s", resp.StatusCode, string(body))
    }

    return nil
}

func (s *Service) processPayment(ctx context.Context, userID string, amount float64) error {
    client := s.tracedHTTPClient(ctx)

    payload := map[string]interface{}{
        "user_id": userID,
        "amount":  amount,
    }
    body, _ := json.Marshal(payload)

    req, err := http.NewRequestWithContext(ctx, "POST",
        "http://payment-service/api/v1/charge", bytes.NewReader(body))
    if err != nil {
        return err
    }
    req.Header.Set("Content-Type", "application/json")

    resp, err := client.Do(req)
    if err != nil {
        return err
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusOK {
        return fmt.Errorf("payment service returned %d", resp.StatusCode)
    }

    return nil
}

func (s *Service) sendOrderNotificationAsync(orderID, userID string) {
    ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
    defer cancel()

    err := s.retrier.Execute(ctx, func() error {
        return s.sendNotification(ctx, orderID, userID)
    })

    if err != nil {
        s.logger.Error("notification failed after retries",
            "order_id", orderID,
            "error", err,
        )
        s.metrics.IncrementCounter("notifications_failed_total")
        // Could queue for later retry via message queue
    }
}

func (s *Service) tracedHTTPClient(ctx context.Context) *http.Client {
    // Return HTTP client with tracing transport
    transport := &tracingTransport{
        base:   http.DefaultTransport,
        tracer: s.tracer,
    }

    return &http.Client{
        Transport: transport,
        Timeout:   10 * time.Second,
    }
}

// Helper methods
func (s *Service) writeError(w http.ResponseWriter, message string, code int) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(code)
    json.NewEncoder(w).Encode(map[string]string{
        "error": message,
    })
}

func (s *Service) writeJSON(w http.ResponseWriter, data interface{}) {
    w.Header().Set("Content-Type", "application/json")
    json.NewEncoder(w).Encode(data)
}
```

### Main Entry Point

```go
// ============================================================================
// Main
// ============================================================================

func main() {
    // Load configuration
    cfg, err := LoadConfig()
    if err != nil {
        log.Fatalf("Failed to load config: %v", err)
    }

    // Create service
    svc, err := NewService(cfg)
    if err != nil {
        log.Fatalf("Failed to create service: %v", err)
    }

    // Start service (blocks until shutdown)
    if err := svc.Start(); err != nil {
        log.Fatalf("Service failed: %v", err)
    }
}
```

---

## 🏗️ Architecture

### Deployment Topology

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Production Deployment                                 │
└─────────────────────────────────────────────────────────────────────────────┘

                              ┌─────────────────┐
                              │   CloudFlare    │
                              │   (WAF, DDoS)   │
                              └────────┬────────┘
                                       │
                              ┌────────▼────────┐
                              │   AWS ALB/NLB   │
                              │ (TLS, Routing)  │
                              └────────┬────────┘
                                       │
              ┌────────────────────────┼────────────────────────┐
              │                        │                        │
       ┌──────▼──────┐          ┌──────▼──────┐          ┌──────▼──────┐
       │   AZ-1a     │          │   AZ-1b     │          │   AZ-1c     │
       │             │          │             │          │             │
       │ ┌─────────┐ │          │ ┌─────────┐ │          │ ┌─────────┐ │
       │ │ Service │ │          │ │ Service │ │          │ │ Service │ │
       │ │ Pod x3  │ │          │ │ Pod x3  │ │          │ │ Pod x3  │ │
       │ └────┬────┘ │          │ └────┬────┘ │          │ └────┬────┘ │
       │      │      │          │      │      │          │      │      │
       │ ┌────▼────┐ │          │ ┌────▼────┐ │          │ ┌────▼────┐ │
       │ │  Redis  │ │          │ │  Redis  │ │          │ │  Redis  │ │
       │ │ Replica │ │          │ │ Replica │ │          │ │ Primary │ │
       │ └─────────┘ │          │ └─────────┘ │          │ └─────────┘ │
       └─────────────┘          └─────────────┘          └─────────────┘
              │                        │                        │
              └────────────────────────┼────────────────────────┘
                                       │
                              ┌────────▼────────┐
                              │   Aurora/RDS    │
                              │  Multi-AZ       │
                              └─────────────────┘
```

### Request Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          Request Flow                                        │
└─────────────────────────────────────────────────────────────────────────────┘

                    ┌─────────────────────────────────────────┐
                    │              Client Request              │
                    └────────────────────┬────────────────────┘
                                         │
                                         ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                              Load Balancer                                    │
│  • TLS termination                                                           │
│  • Request routing                                                           │
│  • Health check (→ /health endpoint)                                         │
│  • Connection draining during deployments                                    │
└──────────────────────────────────────────┬───────────────────────────────────┘
                                           │
                                           ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                              Middleware Stack                                 │
│                                                                              │
│  ┌────────────────┐                                                          │
│  │   Recovery     │ ← Catch panics, return 500                               │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────┐                                                          │
│  │  Request ID    │ ← Generate/propagate request ID                          │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────┐                                                          │
│  │   Logging      │ ← Log request start/end                                  │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────┐                                                          │
│  │   Tracing      │ ← Create/continue trace span                             │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────┐                                                          │
│  │   Metrics      │ ← Record latency, status                                 │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────┐                                                          │
│  │ Rate Limiting  │ ← Enforce request limits                                 │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────┐                                                          │
│  │   Timeout      │ ← Enforce request timeout                                │
│  └───────┬────────┘                                                          │
└──────────┼───────────────────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                              Handler                                          │
│                                                                              │
│  ┌────────────────┐                                                          │
│  │ Parse Request  │                                                          │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────┐                                                          │
│  │   Validate     │                                                          │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────┐                                                          │
│  │   Bulkhead     │ ← Limit concurrent processing                            │
│  └───────┬────────┘                                                          │
│  ┌───────▼────────────────────────────────────────────────────────┐          │
│  │                    Business Logic                               │          │
│  │                                                                 │          │
│  │  ┌─────────────────┐                                            │          │
│  │  │ Circuit Breaker │ ← Per-dependency failure tracking          │          │
│  │  └────────┬────────┘                                            │          │
│  │  ┌────────▼────────┐                                            │          │
│  │  │     Retry       │ ← Exponential backoff for transient errors │          │
│  │  └────────┬────────┘                                            │          │
│  │  ┌────────▼────────┐                                            │          │
│  │  │ External Call   │ → Inventory, Payment, etc.                 │          │
│  │  └────────┬────────┘                                            │          │
│  │  ┌────────▼────────┐                                            │          │
│  │  │   Database      │ → PostgreSQL transaction                   │          │
│  │  └─────────────────┘                                            │          │
│  └─────────────────────────────────────────────────────────────────┘          │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Production-Readiness Investment

| Level | Investment | Gets You | Appropriate For |
|-------|------------|----------|-----------------|
| **Minimal** | 1 week | Logs, basic health check | Internal tools, MVP |
| **Standard** | 2-4 weeks | Metrics, tracing, circuit breakers | Production SaaS |
| **Enterprise** | 2-3 months | Multi-region, chaos testing, SOC2 | Financial, healthcare |

### Resilience vs. Complexity

| Pattern | Complexity | Benefit | When to Use |
|---------|------------|---------|-------------|
| **Timeout** | Low | Prevents hanging | Always |
| **Retry** | Low | Handles transients | Always |
| **Circuit Breaker** | Medium | Prevents cascade | External dependencies |
| **Bulkhead** | Medium | Resource isolation | Shared resources |
| **Rate Limiting** | Medium | Prevents overload | Public APIs |
| **Saga/Compensation** | High | Distributed transactions | Multi-service writes |

### Observability Depth

| Level | What You See | Debugging Time | Cost |
|-------|--------------|----------------|------|
| **Logs only** | What happened | Hours-days | $ |
| **+ Metrics** | Trends, thresholds | 30min-2hrs | $$ |
| **+ Tracing** | Request flow | 5-30min | $$$ |
| **+ Profiling** | Resource hotspots | Minutes | $$$$ |

---

## 📝 Summary

Production-ready distributed systems require:

1. **Configuration**: Environment-based, validated, with sensible defaults
2. **Lifecycle**: Graceful startup, shutdown with connection draining
3. **Resilience**: Timeouts, retries, circuit breakers, bulkheads, rate limits
4. **Observability**: Structured logging, metrics, distributed tracing
5. **Health checks**: Liveness (process ok), readiness (can serve), health (dependencies ok)
6. **Security**: TLS, input validation, authentication, secure headers
7. **Testing**: Unit, integration, load, chaos
8. **Deployment**: CI/CD, zero-downtime, rollback capability

The difference between "works" and "production-ready" is how the system behaves when things go wrong which they will.

---

## ❓ Questions to Think About

### 1. How do you decide between synchronous and asynchronous communication for a new feature?

The decision depends on: latency requirements, failure handling, and coupling.

**Use synchronous (HTTP/gRPC) when:**
- User is waiting for the response
- Need immediate confirmation (payment, login)
- Simple request-response pattern
- Strong consistency required

**Use asynchronous (queues/events) when:**
- Work can be deferred (notifications, analytics)
- Need to decouple producer and consumer
- Handling load spikes (buffer in queue)
- Fan-out to multiple consumers

**Decision framework:**

| Question | Sync | Async |
|----------|------|-------|
| User waiting for result? | ✓ | |
| Can fail silently? | | ✓ |
| Multiple consumers? | | ✓ |
| Need guaranteed delivery? | | ✓ |
| Sub-100ms latency? | ✓ | |
| Handle 10x load spike? | | ✓ |

**Hybrid example (order creation):**
```go
// Synchronous: Create order, charge payment
// User waits, needs confirmation
func createOrder(ctx context.Context, order Order) error {
    // Sync: Must complete before returning
    if err := chargePayment(ctx, order); err != nil {
        return err
    }
    if err := saveOrder(ctx, order); err != nil {
        refundPayment(ctx, order) // Compensate
        return err
    }
    return nil
}

// Async: Send notifications, update analytics
// User doesn't wait, can retry later
func afterOrderCreated(order Order) {
    // Publish event, consumers handle async
    eventBus.Publish("order.created", order)
}
```

### 2. What's the right approach when a circuit breaker opens for a critical dependency?

When a circuit breaker opens, you have several options depending on the dependency:

**Option 1: Graceful degradation**
```go
func getProductRecommendations(ctx context.Context, userID string) []Product {
    err := circuitBreaker.Execute("recommendations", func() error {
        // Try recommendation service
        return fetchRecommendations(ctx, userID)
    })

    if err != nil {
        // Degrade: return cached/default recommendations
        return getCachedRecommendations(userID)
    }
    return recommendations
}
```

**Option 2: Fail fast with clear message**
```go
func processPayment(ctx context.Context, payment Payment) error {
    err := circuitBreaker.Execute("payment-gateway", func() error {
        return gateway.Charge(ctx, payment)
    })

    if errors.Is(err, ErrCircuitOpen) {
        // Don't retry, inform user clearly
        return errors.New("Payment system temporarily unavailable. Please try again in a few minutes.")
    }
    return err
}
```

**Option 3: Queue for later processing**
```go
func submitOrder(ctx context.Context, order Order) error {
    err := circuitBreaker.Execute("inventory", func() error {
        return reserveInventory(ctx, order.Items)
    })

    if errors.Is(err, ErrCircuitOpen) {
        // Queue order for later processing
        order.Status = "pending_inventory"
        if err := queueOrder(ctx, order); err != nil {
            return err
        }
        // Notify user of delay
        return nil
    }
    return err
}
```

**Decision factors:**
- Is the feature critical (payments) or nice-to-have (recommendations)?
- Can you cache or compute an alternative?
- Will users accept delayed processing?
- What's the SLA impact?

### 3. How do you handle database migrations without downtime?

Zero-downtime migrations require careful planning because old and new code versions run simultaneously during deployment.

**The golden rule:** Every migration must be backwards compatible.

**Phase approach:**

```
Phase 1: Add new column (nullable or with default)
┌──────────────────────────────────────────────────┐
│ Old code: Ignores new column                      │
│ New code: Writes to new column                    │
│ Both work with same database                      │
└──────────────────────────────────────────────────┘

Phase 2: Backfill data
┌──────────────────────────────────────────────────┐
│ Background job populates new column               │
│ Both code versions still work                     │
└──────────────────────────────────────────────────┘

Phase 3: Deploy code that uses new column
┌──────────────────────────────────────────────────┐
│ New code: Reads from new column                   │
│ Old code: Still works (being rolled out)          │
└──────────────────────────────────────────────────┘

Phase 4: Remove old column (separate deploy)
┌──────────────────────────────────────────────────┐
│ Only after all old code is gone                   │
│ This is the "breaking" change                     │
└──────────────────────────────────────────────────┘
```

**Anti-pattern (causes downtime):**
```sql
-- DON'T: This locks the table and breaks old code
ALTER TABLE users RENAME COLUMN email TO email_address;
```

**Safe pattern:**
```sql
-- Phase 1: Add new column
ALTER TABLE users ADD COLUMN email_address VARCHAR(255);

-- Phase 2: Backfill (in batches to avoid lock)
UPDATE users SET email_address = email
WHERE email_address IS NULL
LIMIT 1000;

-- Phase 3: Deploy code that uses email_address

-- Phase 4: (Later) Drop old column
ALTER TABLE users DROP COLUMN email;
```

### 4. How do you test resilience patterns in production?

Testing resilience requires actually triggering failure conditions. This is chaos engineering.

**Start in staging:**
```go
// Chaos middleware (staging only)
func ChaosMiddleware(failureRate float64) MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            if rand.Float64() < failureRate {
                // Randomly fail requests
                http.Error(w, "Chaos: simulated failure", http.StatusInternalServerError)
                return
            }
            next.ServeHTTP(w, r)
        })
    }
}
```

**Production chaos (controlled):**
```go
// Chaos configuration (feature flag controlled)
type ChaosConfig struct {
    Enabled         bool
    LatencyMs       int     // Add artificial latency
    FailureRate     float64 // Percentage of requests to fail
    TargetEndpoints []string // Which endpoints to affect
}

func (s *Service) applyChaos(r *http.Request) error {
    if !s.chaosConfig.Enabled {
        return nil
    }

    // Only affect specific endpoints
    if !contains(s.chaosConfig.TargetEndpoints, r.URL.Path) {
        return nil
    }

    // Add latency
    if s.chaosConfig.LatencyMs > 0 {
        time.Sleep(time.Duration(s.chaosConfig.LatencyMs) * time.Millisecond)
    }

    // Random failure
    if rand.Float64() < s.chaosConfig.FailureRate {
        return errors.New("chaos: simulated failure")
    }

    return nil
}
```

**Chaos testing checklist:**
1. Start with one service, low failure rate (1%)
2. Monitor dashboards during test
3. Verify circuit breakers trip correctly
4. Verify degradation behavior
5. Verify recovery when chaos stops
6. Gradually increase failure rate
7. Document findings

### 5. What metrics should trigger an alert vs. go on a dashboard?

Not every metric deserves a 3 AM page. Alert fatigue is real.

**Alert (pages someone):**
- Error rate > 1% for 5 minutes
- Latency P99 > SLO for 10 minutes
- Zero healthy instances
- Database connection pool exhausted
- Disk > 90% full

**Dashboard (team monitors during business hours):**
- Error rate trend
- Latency percentiles (P50, P90, P99)
- Request rate and patterns
- Resource utilization (CPU, memory)
- Queue depths
- Cache hit rates

**Rule of thumb:**
```
Alert if: Customer is impacted NOW and action is required NOW
Dashboard if: Trend is concerning but not immediate
Log if: Might need for debugging later
```

**Alert design principles:**
1. Alerts should be actionable
2. Include runbook link
3. Avoid alert storms (one alert, not 100)
4. Set appropriate severity (P1 vs P3)
5. Test alert routing regularly

### 6. How do you handle secret rotation without downtime?

Secrets (API keys, database passwords, certificates) must be rotatable without service restart.

**Pattern: Dual-secret acceptance**

```go
type SecretManager struct {
    current  string
    previous string
    mu       sync.RWMutex
}

func (sm *SecretManager) Rotate(newSecret string) {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    sm.previous = sm.current
    sm.current = newSecret
}

func (sm *SecretManager) Validate(secret string) bool {
    sm.mu.RLock()
    defer sm.mu.RUnlock()

    // Accept both current and previous during rotation
    return secret == sm.current || secret == sm.previous
}
```

**Database password rotation:**
```
Step 1: Create new password in DB (don't remove old)
Step 2: Update secret in vault/secrets manager
Step 3: Services pick up new password (watch for changes)
Step 4: All services using new password (verify in logs)
Step 5: Remove old password from DB
```

**Certificate rotation:**
```go
// Watch for certificate changes
func (s *Service) watchCertificates() {
    watcher, _ := fsnotify.NewWatcher()
    watcher.Add("/etc/certs/")

    for {
        select {
        case event := <-watcher.Events:
            if event.Op&fsnotify.Write == fsnotify.Write {
                s.reloadCertificates()
            }
        }
    }
}

func (s *Service) reloadCertificates() {
    cert, err := tls.LoadX509KeyPair(certPath, keyPath)
    if err != nil {
        s.logger.Error("failed to reload certificate", "error", err)
        return
    }

    s.tlsConfig.Store(&tls.Config{
        Certificates: []tls.Certificate{cert},
    })
    s.logger.Info("certificate reloaded")
}
```

### 7. How do you handle configuration changes at runtime?

Runtime configuration allows behavior changes without deployment.

**Feature flags:**
```go
type FeatureFlags struct {
    flags map[string]bool
    mu    sync.RWMutex
}

func (ff *FeatureFlags) IsEnabled(feature string) bool {
    ff.mu.RLock()
    defer ff.mu.RUnlock()
    return ff.flags[feature]
}

func (ff *FeatureFlags) Update(newFlags map[string]bool) {
    ff.mu.Lock()
    defer ff.mu.Unlock()
    ff.flags = newFlags
}

// Usage
if features.IsEnabled("new_checkout_flow") {
    return newCheckoutHandler(ctx, req)
}
return oldCheckoutHandler(ctx, req)
```

**Dynamic configuration:**
```go
type DynamicConfig struct {
    RateLimitRPS int
    TimeoutMs    int
    // ... other tunable values
}

func (s *Service) watchConfig() {
    // Watch for config changes (from ConfigMap, Consul, etc.)
    for update := range configWatcher.Updates() {
        s.applyConfig(update)
    }
}

func (s *Service) applyConfig(cfg DynamicConfig) {
    s.rateLimiter.UpdateRate(cfg.RateLimitRPS)
    s.config.Timeout = time.Duration(cfg.TimeoutMs) * time.Millisecond
    s.logger.Info("config updated", "config", cfg)
}
```

**What should be dynamic:**
- Rate limits
- Timeouts
- Feature flags
- Circuit breaker thresholds
- Log levels

**What should require deployment:**
- Business logic
- Security settings
- Database schema

### 8. How do you handle log volume at scale without losing important information?

At 50,000 requests/second, logging everything creates terabytes of data daily.

**Strategies:**

**1. Structured logging with levels:**
```go
// DEBUG: Development only
logger.Debug("parsing request", "bytes", len(body))

// INFO: Normal operations (sample at high volume)
logger.Info("request completed", "duration", duration)

// WARN: Unusual but handled
logger.Warn("rate limited", "client_ip", clientIP)

// ERROR: Requires investigation
logger.Error("database error", "error", err, "query", query)
```

**2. Sampling at high volume:**
```go
type SamplingLogger struct {
    sampleRate float64
    inner      Logger
}

func (l *SamplingLogger) Info(msg string, fields ...interface{}) {
    if rand.Float64() < l.sampleRate {
        l.inner.Info(msg, fields...)
    }
}

// 10% sample rate = 5,000 logs/sec instead of 50,000
logger := &SamplingLogger{sampleRate: 0.1, inner: baseLogger}
```

**3. Always log with trace ID:**
```go
func (s *Service) LoggingMiddleware() MiddlewareFunc {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            // These fields on every log line
            ctx := context.WithValue(r.Context(), logFieldsKey, map[string]interface{}{
                "trace_id":   TraceIDFromContext(r.Context()),
                "request_id": RequestIDFromContext(r.Context()),
                "service":    s.config.ServiceName,
            })
            next.ServeHTTP(w, r.WithContext(ctx))
        })
    }
}
```

**4. Error logs always include context:**
```go
// BAD: Useless error log
logger.Error("query failed")

// GOOD: Actionable error log
logger.Error("query failed",
    "trace_id", traceID,
    "query", sanitizedQuery,
    "error", err,
    "duration_ms", duration.Milliseconds(),
    "table", tableName,
)
```

### 9. How do you design for multi-region deployment?

Multi-region adds latency considerations, data consistency challenges, and operational complexity.

**Data strategies:**

| Strategy | Latency | Consistency | Complexity |
|----------|---------|-------------|------------|
| **Single region** | High for remote users | Strong | Low |
| **Read replicas** | Low reads, high writes | Eventual | Medium |
| **Active-active** | Low | Eventual/conflict resolution | High |
| **Sharding by region** | Low | Strong per-shard | Medium |

**Region-aware routing:**
```go
func (s *Service) getUser(ctx context.Context, userID string) (*User, error) {
    region := RegionFromContext(ctx)

    // Try local region first
    user, err := s.db.Regional(region).GetUser(ctx, userID)
    if err == nil {
        return user, nil
    }

    // Fall back to home region
    homeRegion := s.getUserHomeRegion(userID)
    return s.db.Regional(homeRegion).GetUser(ctx, userID)
}
```

**Cross-region replication:**
```
US-EAST (Primary)          EU-WEST (Secondary)
┌─────────────────┐        ┌─────────────────┐
│   PostgreSQL    │───────►│   PostgreSQL    │
│   (Write)       │ async  │   (Read-only)   │
└─────────────────┘        └─────────────────┘

EU users read locally, writes go to US-EAST
Replication lag: typically < 100ms
```

### 10. How do you balance development velocity with production reliability?

This is the core tension in software engineering. Error budgets provide a framework.

**Error budget concept:**
```
SLO: 99.9% availability (43 minutes downtime/month allowed)

If we've used 20 minutes this month:
  → 23 minutes remaining
  → Can deploy risky changes

If we've used 40 minutes this month:
  → 3 minutes remaining
  → Focus on stability, slow down deployments
```

**Practical implementation:**

```go
// Track error budget
type ErrorBudget struct {
    SLO            float64       // e.g., 0.999
    WindowDuration time.Duration // e.g., 30 days
    ErrorMinutes   float64       // Minutes of errors this window
}

func (eb *ErrorBudget) Remaining() time.Duration {
    allowedMinutes := (1 - eb.SLO) * eb.WindowDuration.Minutes()
    remaining := allowedMinutes - eb.ErrorMinutes
    return time.Duration(remaining) * time.Minute
}

func (eb *ErrorBudget) CanDeploy() bool {
    // Need at least 10% budget remaining for deployments
    return eb.Remaining() > time.Duration(float64(eb.WindowDuration)*0.001)
}
```

**Team practices:**
1. Define SLOs collaboratively with product
2. Measure SLIs automatically (don't rely on manual reports)
3. Review error budget weekly
4. When budget exhausted: fix bugs, improve testing, add monitors
5. When budget healthy: ship new features, experiment

**The balance:**
- More testing → slower velocity, higher reliability
- More monitoring → faster detection, faster recovery
- More review → fewer bugs, slower deployment
- Canary deploys → safer releases, more complexity

There's no universal right answer it depends on your business, users, and risk tolerance.

---

## Course Summary

Over these 30 parts, we've explored the full landscape of distributed systems:

| Part | Topic | Key Concept |
|------|-------|-------------|
| 1-5 | Foundations | CAP theorem, consistency models |
| 6-10 | Communication | RPC, messaging, event streaming |
| 11-15 | Data | Replication, partitioning, transactions |
| 16-20 | Coordination | Consensus, leader election, locks |
| 21-25 | Resilience | Circuit breakers, retries, bulkheads |
| 26-27 | Traffic | Rate limiting, load balancing |
| 28-29 | Observability | Service mesh, distributed tracing |
| 30 | Production | Putting it all together |

**The core insights:**

1. **Failure is normal.** Design for it, test for it, embrace it.
2. **Consistency has costs.** Choose the right tradeoff for each use case.
3. **Observability is non-negotiable.** You can't fix what you can't see.
4. **Complexity compounds.** Add only what you need.
5. **Operations matter.** The best architecture fails without operational excellence.

---

## What's Next?

The distributed systems landscape continues to evolve:

- **eBPF and kernel-level networking** for lower overhead observability
- **WebAssembly at the edge** for edge computing
- **AI/ML infrastructure** bringing new scale challenges
- **Serverless and functions** changing deployment models
- **Multi-cloud and hybrid** adding new coordination challenges

The fundamentals we've covered will serve you well regardless of which technologies you adopt. Keep learning, keep building, and remember: every outage is a learning opportunity.

**Happy building!**
