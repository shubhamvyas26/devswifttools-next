---
title: "Chapter 17: Go Metrics and Instrumentation with Prometheus"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming Language"
description: "Implement comprehensive metrics collection and monitoring for Go applications using Prometheus"
tags: ["go", "golang", "prometheus", "metrics", "monitoring", "instrumentation"]
difficulty: "Advanced"
readtime: "25"
---

# Chapter 17: Go Metrics and Instrumentation with Prometheus

Metrics are the foundation of observability. They tell you how your system is performing, help you detect problems before they affect users, and provide data for capacity planning. This chapter covers implementing production-grade metrics in Go using Prometheus.

## Introduction

Prometheus has become the de facto standard for metrics in cloud-native applications. Go and Prometheus share the same heritage (both originated at Google), making the integration natural and efficient. We will cover metric types, instrumentation patterns, and best practices for production systems.

## Prometheus Fundamentals

### Metric Types

```
Prometheus Metric Types:

Counter     Gauge       Histogram       Summary
   |          |            |              |
   v          v            v              v
+-----+    +-----+    +---------+    +---------+
| 0   |    | 42  |    | bucket1 |    | quantile|
| 1   |    | 38  |    | bucket2 |    | 0.5     |
| 2   |    | 45  |    | bucket3 |    | 0.9     |
| ... |    | ... |    | ...     |    | 0.99    |
+-----+    +-----+    +---------+    +---------+

Counter: Only goes up (requests, errors)
Gauge: Goes up and down (temperature, connections)
Histogram: Distribution with buckets (latency)
Summary: Distribution with quantiles (client-side)
```

### Setting Up Prometheus Client

```go
package main

import (
    "net/http"
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promhttp"
)

func main() {
    // Expose metrics endpoint
    http.Handle("/metrics", promhttp.Handler())
    http.ListenAndServe(":8080", nil)
}
```

## Counter Metrics

Counters are cumulative metrics that only increase. Use them for counting events.

### Basic Counter

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promauto"
)

var (
    // Simple counter
    requestsTotal = promauto.NewCounter(prometheus.CounterOpts{
        Namespace: "myapp",
        Subsystem: "http",
        Name:      "requests_total",
        Help:      "Total number of HTTP requests",
    })

    // Counter with labels
    requestsByStatus = promauto.NewCounterVec(
        prometheus.CounterOpts{
            Namespace: "myapp",
            Subsystem: "http",
            Name:      "requests_by_status_total",
            Help:      "Total HTTP requests by status code",
        },
        []string{"method", "path", "status"},
    )

    // Error counter
    errorsTotal = promauto.NewCounterVec(
        prometheus.CounterOpts{
            Namespace: "myapp",
            Name:      "errors_total",
            Help:      "Total number of errors",
        },
        []string{"type", "operation"},
    )
)

// Using counters
func handleRequest(method, path string, status int) {
    requestsTotal.Inc()
    requestsByStatus.WithLabelValues(
        method,
        path,
        fmt.Sprintf("%d", status),
    ).Inc()
}

func recordError(errorType, operation string) {
    errorsTotal.WithLabelValues(errorType, operation).Inc()
}
```

### Counter with Automatic Registration

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
)

type Counters struct {
    Requests     prometheus.Counter
    RequestsVec  *prometheus.CounterVec
    registry     *prometheus.Registry
}

func NewCounters(registry *prometheus.Registry) *Counters {
    c := &Counters{
        registry: registry,
    }

    c.Requests = prometheus.NewCounter(prometheus.CounterOpts{
        Name: "app_requests_total",
        Help: "Total requests",
    })

    c.RequestsVec = prometheus.NewCounterVec(
        prometheus.CounterOpts{
            Name: "app_requests_labeled_total",
            Help: "Total requests with labels",
        },
        []string{"endpoint", "method"},
    )

    registry.MustRegister(c.Requests)
    registry.MustRegister(c.RequestsVec)

    return c
}
```

## Gauge Metrics

Gauges represent values that can go up and down.

### Basic Gauge

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promauto"
    "runtime"
)

var (
    // Current connections
    activeConnections = promauto.NewGauge(prometheus.GaugeOpts{
        Namespace: "myapp",
        Name:      "active_connections",
        Help:      "Number of active connections",
    })

    // Gauge with labels
    queueSize = promauto.NewGaugeVec(
        prometheus.GaugeOpts{
            Namespace: "myapp",
            Name:      "queue_size",
            Help:      "Current queue size",
        },
        []string{"queue_name"},
    )

    // Memory gauge
    memoryUsage = promauto.NewGaugeVec(
        prometheus.GaugeOpts{
            Namespace: "myapp",
            Name:      "memory_bytes",
            Help:      "Memory usage in bytes",
        },
        []string{"type"},
    )
)

// Using gauges
func connectionOpened() {
    activeConnections.Inc()
}

func connectionClosed() {
    activeConnections.Dec()
}

func setQueueSize(name string, size int) {
    queueSize.WithLabelValues(name).Set(float64(size))
}

// Collector for runtime metrics
func updateMemoryMetrics() {
    var m runtime.MemStats
    runtime.ReadMemStats(&m)

    memoryUsage.WithLabelValues("heap_alloc").Set(float64(m.HeapAlloc))
    memoryUsage.WithLabelValues("heap_sys").Set(float64(m.HeapSys))
    memoryUsage.WithLabelValues("stack_inuse").Set(float64(m.StackInuse))
}
```

### Gauge Functions

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promauto"
    "runtime"
    "time"
)

var (
    // GaugeFunc for values that are computed on scrape
    goroutineCount = promauto.NewGaugeFunc(
        prometheus.GaugeOpts{
            Namespace: "myapp",
            Name:      "goroutines",
            Help:      "Number of goroutines",
        },
        func() float64 {
            return float64(runtime.NumGoroutine())
        },
    )

    // GaugeFunc for system time
    systemTime = promauto.NewGaugeFunc(
        prometheus.GaugeOpts{
            Namespace: "myapp",
            Name:      "system_time_seconds",
            Help:      "Current system time as Unix timestamp",
        },
        func() float64 {
            return float64(time.Now().Unix())
        },
    )
)
```

## Histogram Metrics

Histograms track the distribution of values in configurable buckets.

### Basic Histogram

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promauto"
    "time"
)

var (
    // Request duration histogram
    requestDuration = promauto.NewHistogramVec(
        prometheus.HistogramOpts{
            Namespace: "myapp",
            Subsystem: "http",
            Name:      "request_duration_seconds",
            Help:      "HTTP request duration in seconds",
            // Default buckets: .005, .01, .025, .05, .1, .25, .5, 1, 2.5, 5, 10
            Buckets: prometheus.DefBuckets,
        },
        []string{"method", "path", "status"},
    )

    // Custom buckets for specific use cases
    dbQueryDuration = promauto.NewHistogramVec(
        prometheus.HistogramOpts{
            Namespace: "myapp",
            Subsystem: "database",
            Name:      "query_duration_seconds",
            Help:      "Database query duration",
            // Custom buckets for fast queries
            Buckets: []float64{.001, .005, .01, .025, .05, .1, .25, .5, 1},
        },
        []string{"query_type", "table"},
    )

    // Response size histogram
    responseSize = promauto.NewHistogramVec(
        prometheus.HistogramOpts{
            Namespace: "myapp",
            Subsystem: "http",
            Name:      "response_size_bytes",
            Help:      "HTTP response size in bytes",
            // Exponential buckets for sizes
            Buckets: prometheus.ExponentialBuckets(100, 2, 10),
        },
        []string{"endpoint"},
    )
)

// Timer helper
func timeRequest(method, path, status string) func() {
    start := time.Now()
    return func() {
        duration := time.Since(start).Seconds()
        requestDuration.WithLabelValues(method, path, status).Observe(duration)
    }
}

// Usage
func handler(w http.ResponseWriter, r *http.Request) {
    defer timeRequest(r.Method, r.URL.Path, "200")()
    // Handle request
}
```

### Histogram with Timer

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
    "time"
)

type Timer struct {
    histogram *prometheus.HistogramVec
    labels    []string
    start     time.Time
}

func NewTimer(histogram *prometheus.HistogramVec, labels ...string) *Timer {
    return &Timer{
        histogram: histogram,
        labels:    labels,
        start:     time.Now(),
    }
}

func (t *Timer) ObserveDuration() {
    t.histogram.WithLabelValues(t.labels...).Observe(time.Since(t.start).Seconds())
}

// Using prometheus.Timer
func measureWithTimer() {
    timer := prometheus.NewTimer(requestDuration.WithLabelValues("GET", "/api", "200"))
    defer timer.ObserveDuration()

    // Do work
}
```

## Summary Metrics

Summaries calculate quantiles on the client side.

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promauto"
)

var (
    // Summary with quantiles
    requestLatency = promauto.NewSummaryVec(
        prometheus.SummaryOpts{
            Namespace:  "myapp",
            Name:       "request_latency_seconds",
            Help:       "Request latency in seconds",
            Objectives: map[float64]float64{
                0.5:  0.05,  // 50th percentile with 5% error
                0.9:  0.01,  // 90th percentile with 1% error
                0.99: 0.001, // 99th percentile with 0.1% error
            },
            MaxAge: time.Minute * 5,
        },
        []string{"operation"},
    )
)

func recordLatency(operation string, duration float64) {
    requestLatency.WithLabelValues(operation).Observe(duration)
}
```

### Histogram vs Summary

```
Histogram:
+ Server-side aggregation (can aggregate across instances)
+ Can calculate any percentile after the fact
- Less accurate for extreme percentiles
- Bucket configuration required

Summary:
+ Client-side calculation (accurate percentiles)
+ No bucket configuration needed
- Cannot aggregate across instances
- Quantiles must be predefined
- More memory intensive
```

## HTTP Middleware

### Complete HTTP Instrumentation

```go
package middleware

import (
    "net/http"
    "strconv"
    "time"

    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promauto"
)

var (
    httpRequestsTotal = promauto.NewCounterVec(
        prometheus.CounterOpts{
            Namespace: "http",
            Name:      "requests_total",
            Help:      "Total HTTP requests",
        },
        []string{"method", "path", "status"},
    )

    httpRequestDuration = promauto.NewHistogramVec(
        prometheus.HistogramOpts{
            Namespace: "http",
            Name:      "request_duration_seconds",
            Help:      "HTTP request duration",
            Buckets:   []float64{.001, .005, .01, .025, .05, .1, .25, .5, 1, 2.5, 5},
        },
        []string{"method", "path"},
    )

    httpRequestsInFlight = promauto.NewGauge(prometheus.GaugeOpts{
        Namespace: "http",
        Name:      "requests_in_flight",
        Help:      "HTTP requests currently being processed",
    })

    httpResponseSize = promauto.NewHistogramVec(
        prometheus.HistogramOpts{
            Namespace: "http",
            Name:      "response_size_bytes",
            Help:      "HTTP response size",
            Buckets:   prometheus.ExponentialBuckets(100, 2, 10),
        },
        []string{"method", "path"},
    )
)

// ResponseWriter wrapper to capture status and size
type responseWriter struct {
    http.ResponseWriter
    status int
    size   int
}

func (rw *responseWriter) WriteHeader(status int) {
    rw.status = status
    rw.ResponseWriter.WriteHeader(status)
}

func (rw *responseWriter) Write(b []byte) (int, error) {
    size, err := rw.ResponseWriter.Write(b)
    rw.size += size
    return size, err
}

// Metrics middleware
func MetricsMiddleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        start := time.Now()

        httpRequestsInFlight.Inc()
        defer httpRequestsInFlight.Dec()

        wrapped := &responseWriter{
            ResponseWriter: w,
            status:         http.StatusOK,
        }

        next.ServeHTTP(wrapped, r)

        duration := time.Since(start).Seconds()
        path := normalizePath(r.URL.Path)
        status := strconv.Itoa(wrapped.status)

        httpRequestsTotal.WithLabelValues(r.Method, path, status).Inc()
        httpRequestDuration.WithLabelValues(r.Method, path).Observe(duration)
        httpResponseSize.WithLabelValues(r.Method, path).Observe(float64(wrapped.size))
    })
}

// Normalize paths to avoid high cardinality
func normalizePath(path string) string {
    // Replace IDs with placeholders
    // /users/123 -> /users/:id
    // Implement based on your routing
    return path
}
```

### Chi Router Integration

```go
package middleware

import (
    "net/http"
    "github.com/go-chi/chi/v5"
)

func ChiMetricsMiddleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        start := time.Now()

        wrapped := &responseWriter{
            ResponseWriter: w,
            status:         http.StatusOK,
        }

        next.ServeHTTP(wrapped, r)

        // Get route pattern from chi context
        rctx := chi.RouteContext(r.Context())
        routePattern := rctx.RoutePattern()
        if routePattern == "" {
            routePattern = r.URL.Path
        }

        duration := time.Since(start).Seconds()
        status := strconv.Itoa(wrapped.status)

        httpRequestsTotal.WithLabelValues(r.Method, routePattern, status).Inc()
        httpRequestDuration.WithLabelValues(r.Method, routePattern).Observe(duration)
    })
}
```

## Database Metrics

### SQL Database Instrumentation

```go
package metrics

import (
    "context"
    "database/sql"
    "time"

    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promauto"
)

var (
    dbQueriesTotal = promauto.NewCounterVec(
        prometheus.CounterOpts{
            Namespace: "db",
            Name:      "queries_total",
            Help:      "Total database queries",
        },
        []string{"operation", "table", "status"},
    )

    dbQueryDuration = promauto.NewHistogramVec(
        prometheus.HistogramOpts{
            Namespace: "db",
            Name:      "query_duration_seconds",
            Help:      "Database query duration",
            Buckets:   []float64{.001, .005, .01, .025, .05, .1, .25, .5, 1, 2.5, 5},
        },
        []string{"operation", "table"},
    )

    dbConnectionsOpen = promauto.NewGaugeFunc(
        prometheus.GaugeOpts{
            Namespace: "db",
            Name:      "connections_open",
            Help:      "Number of open database connections",
        },
        func() float64 {
            return float64(db.Stats().OpenConnections)
        },
    )

    dbConnectionsInUse = promauto.NewGaugeFunc(
        prometheus.GaugeOpts{
            Namespace: "db",
            Name:      "connections_in_use",
            Help:      "Number of database connections in use",
        },
        func() float64 {
            return float64(db.Stats().InUse)
        },
    )

    dbConnectionsIdle = promauto.NewGaugeFunc(
        prometheus.GaugeOpts{
            Namespace: "db",
            Name:      "connections_idle",
            Help:      "Number of idle database connections",
        },
        func() float64 {
            return float64(db.Stats().Idle)
        },
    )
)

var db *sql.DB

// Instrumented database wrapper
type InstrumentedDB struct {
    *sql.DB
}

func (idb *InstrumentedDB) QueryContext(ctx context.Context, query string, args ...interface{}) (*sql.Rows, error) {
    start := time.Now()
    operation, table := parseQuery(query)

    rows, err := idb.DB.QueryContext(ctx, query, args...)

    duration := time.Since(start).Seconds()
    status := "success"
    if err != nil {
        status = "error"
    }

    dbQueriesTotal.WithLabelValues(operation, table, status).Inc()
    dbQueryDuration.WithLabelValues(operation, table).Observe(duration)

    return rows, err
}

func (idb *InstrumentedDB) ExecContext(ctx context.Context, query string, args ...interface{}) (sql.Result, error) {
    start := time.Now()
    operation, table := parseQuery(query)

    result, err := idb.DB.ExecContext(ctx, query, args...)

    duration := time.Since(start).Seconds()
    status := "success"
    if err != nil {
        status = "error"
    }

    dbQueriesTotal.WithLabelValues(operation, table, status).Inc()
    dbQueryDuration.WithLabelValues(operation, table).Observe(duration)

    return result, err
}

func parseQuery(query string) (operation, table string) {
    // Simple parser - use a proper SQL parser for production
    query = strings.ToUpper(strings.TrimSpace(query))

    if strings.HasPrefix(query, "SELECT") {
        operation = "select"
    } else if strings.HasPrefix(query, "INSERT") {
        operation = "insert"
    } else if strings.HasPrefix(query, "UPDATE") {
        operation = "update"
    } else if strings.HasPrefix(query, "DELETE") {
        operation = "delete"
    } else {
        operation = "other"
    }

    // Extract table name (simplified)
    table = "unknown"

    return operation, table
}
```

## Custom Collectors

### Implementing Custom Collector

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
)

// Custom collector for dynamic metrics
type BusinessMetricsCollector struct {
    orderCount      *prometheus.Desc
    revenueTotal    *prometheus.Desc
    inventoryLevel  *prometheus.Desc
    dataSource      DataSource
}

type DataSource interface {
    GetOrderCount() int64
    GetRevenue() float64
    GetInventoryLevels() map[string]int
}

func NewBusinessMetricsCollector(ds DataSource) *BusinessMetricsCollector {
    return &BusinessMetricsCollector{
        orderCount: prometheus.NewDesc(
            "business_orders_total",
            "Total number of orders",
            nil, nil,
        ),
        revenueTotal: prometheus.NewDesc(
            "business_revenue_total",
            "Total revenue in dollars",
            nil, nil,
        ),
        inventoryLevel: prometheus.NewDesc(
            "business_inventory_level",
            "Current inventory level",
            []string{"product"}, nil,
        ),
        dataSource: ds,
    }
}

func (c *BusinessMetricsCollector) Describe(ch chan<- *prometheus.Desc) {
    ch <- c.orderCount
    ch <- c.revenueTotal
    ch <- c.inventoryLevel
}

func (c *BusinessMetricsCollector) Collect(ch chan<- prometheus.Metric) {
    ch <- prometheus.MustNewConstMetric(
        c.orderCount,
        prometheus.CounterValue,
        float64(c.dataSource.GetOrderCount()),
    )

    ch <- prometheus.MustNewConstMetric(
        c.revenueTotal,
        prometheus.CounterValue,
        c.dataSource.GetRevenue(),
    )

    for product, level := range c.dataSource.GetInventoryLevels() {
        ch <- prometheus.MustNewConstMetric(
            c.inventoryLevel,
            prometheus.GaugeValue,
            float64(level),
            product,
        )
    }
}

// Register collector
func init() {
    prometheus.MustRegister(NewBusinessMetricsCollector(dataSource))
}
```

## Best Practices

### Label Cardinality

```go
package metrics

// BAD: High cardinality labels
var badMetric = promauto.NewCounterVec(
    prometheus.CounterOpts{
        Name: "requests_total",
    },
    []string{"user_id", "request_id"}, // Unbounded values
)

// GOOD: Bounded label values
var goodMetric = promauto.NewCounterVec(
    prometheus.CounterOpts{
        Name: "requests_total",
    },
    []string{"method", "status_code", "endpoint"}, // Bounded values
)

// Limit label values
func normalizeStatusCode(code int) string {
    switch {
    case code >= 200 && code < 300:
        return "2xx"
    case code >= 300 && code < 400:
        return "3xx"
    case code >= 400 && code < 500:
        return "4xx"
    case code >= 500:
        return "5xx"
    default:
        return "other"
    }
}
```

### Metric Naming Conventions

```go
// Format: namespace_subsystem_name_unit
// Units: seconds, bytes, total, ratio

// Good names
var (
    httpRequestsTotal          = "http_requests_total"           // Counter
    httpRequestDurationSeconds = "http_request_duration_seconds" // Histogram
    processMemoryBytes         = "process_memory_bytes"          // Gauge
    cacheHitRatio              = "cache_hit_ratio"               // Gauge (0-1)
)

// Avoid
var (
    bad1 = "request_count"        // Missing namespace, use _total suffix
    bad2 = "http_request_latency" // Should be _seconds
    bad3 = "memoryUsage"          // camelCase, missing unit
)
```

### Registry Management

```go
package metrics

import (
    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promhttp"
    "net/http"
)

// Create custom registry (excludes default Go metrics)
func NewRegistry() *prometheus.Registry {
    reg := prometheus.NewRegistry()

    // Optional: Add Go runtime metrics
    reg.MustRegister(prometheus.NewGoCollector())
    reg.MustRegister(prometheus.NewProcessCollector(prometheus.ProcessCollectorOpts{}))

    return reg
}

// Handler with custom registry
func MetricsHandler(reg *prometheus.Registry) http.Handler {
    return promhttp.HandlerFor(reg, promhttp.HandlerOpts{
        EnableOpenMetrics: true,
    })
}

// Testing with isolated registry
func TestMetrics(t *testing.T) {
    reg := prometheus.NewRegistry()
    counter := prometheus.NewCounter(prometheus.CounterOpts{
        Name: "test_counter",
    })
    reg.MustRegister(counter)

    counter.Inc()

    // Gather and verify metrics
    mfs, _ := reg.Gather()
    // Assert on mfs
}
```

## Alerting Rules

### Prometheus Alert Examples

```yaml
# alerts.yml
groups:
  - name: application
    rules:
      - alert: HighErrorRate
        expr: |
          sum(rate(http_requests_total{status=~"5.."}[5m]))
          /
          sum(rate(http_requests_total[5m]))
          > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value | printf \"%.2f\" }}%"

      - alert: HighLatency
        expr: |
          histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))
          > 1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High latency detected"
          description: "P95 latency is {{ $value | printf \"%.2f\" }}s"

      - alert: TooManyGoroutines
        expr: go_goroutines > 10000
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Too many goroutines"

      - alert: DatabaseConnectionsExhausted
        expr: db_connections_in_use / db_connections_max > 0.9
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "Database connections nearly exhausted"
```

## Summary

Effective metrics implementation in Go requires:

1. **Choose the right metric type**: Counters for events, Gauges for current values, Histograms for distributions
2. **Control label cardinality**: Keep label values bounded to prevent memory explosion
3. **Follow naming conventions**: namespace_subsystem_name_unit format
4. **Instrument at the right level**: Middleware for HTTP, wrappers for databases
5. **Use custom collectors** for dynamic or expensive metrics
6. **Set up proper alerting** based on your SLOs

## Questions to Consider

1. How do you handle metric cardinality in multi-tenant systems?
2. When should you use Histograms versus Summaries?
3. How do you test metrics in your application?
4. What is your strategy for metric retention and aggregation?
5. How do you handle metrics in distributed systems with many instances?
