---
title: "Metrics and Monitoring - The Quantitative View of Distributed Systems"
description: "Prometheus, Grafana, dimensional metrics, histograms, alerting, SLOs, and building observable systems that tell you what's happening."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["metrics", "monitoring", "prometheus", "grafana", "observability", "slos"]
date: "2024-03-16"
author: "DevSwiftTools"
readtime: "70"
---

# Part 45: Metrics and Monitoring - The Quantitative View of Distributed Systems

## 🔥 The Problem

Your e-commerce platform handles 10,000 orders per day. One day, revenue drops 40%. You check:
- Servers: All healthy, green lights everywhere
- Error rate: 0.1% (normal)
- Latency: p50 = 150ms (normal)

Everything looks fine. What's happening?

**The invisible failure:**

```
What you measured:
├── Server health:           ✓ All instances responding
├── Error rate:              ✓ 0.1% (within SLA)
├── Average latency:         ✓ 150ms (within SLA)
└── Throughput:              ✓ 1000 req/sec (normal)

What you didn't measure:
├── Checkout conversion:     ✗ Dropped from 3% to 0.5%
├── Add-to-cart success:     ✗ 60% failing silently
├── Payment page latency:    ✗ p99 spiked to 30 seconds
└── Specific user segments:  ✗ Mobile users completely broken
```

The payment service was returning success (200 OK) but with empty responses. The frontend silently failed. Error rate metrics showed healthy because HTTP status was 200.

**The cost of not knowing:**

```
Time to detect:              4 hours (customer complaints)
Time to diagnose:            2 hours (no metrics to query)
Time to fix:                 30 minutes (once found)
Total duration:              6.5 hours
Revenue lost:                $180,000

With proper metrics:
Time to detect:              2 minutes (automatic alert)
Time to diagnose:            10 minutes (dashboard drill-down)
Time to fix:                 30 minutes
Total duration:              42 minutes
Revenue lost:                $4,600

Difference:                  $175,400 per incident
```

**The scale of modern monitoring:**

```
Services to monitor:         500
Instances per service:       5-50
Metrics per instance:        500+
Total metric series:         2-5 million
Data points per second:      500,000+
Storage per month:           10+ TB

Alert rules:                 5,000
Dashboard panels:            10,000
Query load:                  1,000/sec

Questions per incident:
├── Is it broken?
├── What's broken?
├── When did it break?
├── What changed?
├── Who's affected?
└── How bad is it?
```

---

## 💡 Inspiration

**The Origins: SNMP and Nagios (1990s):**

Early monitoring focused on infrastructure: is the server up? Is the disk full? Is the network reachable? SNMP (Simple Network Management Protocol) and Nagios defined the check-based model:

```
Check: Is host reachable?
Result: UP or DOWN
Action: Page someone if DOWN
```

This worked for simple infrastructure but failed for distributed applications where "up" doesn't mean "working."

**Google's Borgmon (2003):**

Google built Borgmon to monitor their massive Borg clusters. Key innovations:
- **Time series database**: Store metrics over time, not just current state
- **Labels/dimensions**: Identify metrics by multiple attributes (service, instance, region)
- **Expression language**: Query and aggregate metrics programmatically
- **Recording rules**: Pre-compute expensive queries

Borgmon's concepts directly influenced Prometheus.

**Prometheus and the CNCF (2012-2016):**

SoundCloud built Prometheus, inspired by Borgmon. It became the de facto monitoring system for cloud-native applications:
- **Pull model**: Prometheus scrapes metrics from services
- **Multi-dimensional data**: Labels enable flexible querying
- **PromQL**: Powerful query language for aggregation
- **Alertmanager**: Sophisticated alert routing and silencing

Prometheus joined the CNCF in 2016, ensuring long-term governance.

**The Golden Signals (Google SRE, 2016):**

Google's SRE book defined four golden signals that every service should measure:

1. **Latency**: How long requests take
2. **Traffic**: How much demand the system receives
3. **Errors**: Rate of failed requests
4. **Saturation**: How "full" the system is

These four metrics, properly measured, catch most production issues.

**The Rise of SLOs (2018-present):**

The industry shifted from "monitoring everything" to "measuring what matters to users." Service Level Objectives (SLOs) define target reliability:

```
SLO: 99.9% of requests complete successfully within 500ms
Error budget: 0.1% = 43.2 minutes of downtime per month

If error budget is exhausted:
└── Stop deploying new features
└── Focus on reliability
```

---

## 🛠️ The Solution

We need to build a comprehensive metrics infrastructure that:
1. Collects dimensional metrics from all services
2. Stores time-series data efficiently
3. Enables powerful querying and aggregation
4. Triggers alerts based on conditions
5. Visualizes system behavior through dashboards

| Component | Purpose | Implementation |
|-----------|---------|----------------|
| Metrics Client | Instrument applications | Prometheus client library |
| Metrics Server | Scrape and store metrics | Prometheus |
| Alert Manager | Route and dedupe alerts | Alertmanager |
| Visualization | Dashboards and exploration | Grafana |
| Long-term Storage | Multi-year retention | Thanos/Cortex |

---

## 🔍 Detailed Explanation

### 1. Prometheus Metrics Client - Instrumenting Applications

Every service must expose metrics that Prometheus can scrape. We instrument four metric types: counters, gauges, histograms, and summaries.

```go
package metrics

import (
    "context"
    "net/http"
    "runtime"
    "sync"
    "time"

    "github.com/prometheus/client_golang/prometheus"
    "github.com/prometheus/client_golang/prometheus/promhttp"
)

// MetricsCollector provides application metrics instrumentation
type MetricsCollector struct {
    // Request metrics - the golden signals
    requestCounter   *prometheus.CounterVec
    requestDuration  *prometheus.HistogramVec
    requestsInFlight prometheus.Gauge

    // Business metrics
    ordersTotal      *prometheus.CounterVec
    orderValue       prometheus.Histogram
    activeUsers      prometheus.Gauge

    // System metrics
    goroutines       prometheus.Gauge
    memoryUsed       prometheus.Gauge
    gcDuration       prometheus.Histogram

    // Custom metrics registry
    registry *prometheus.Registry
}

// MetricsConfig configures the metrics collector
type MetricsConfig struct {
    ServiceName    string
    ServiceVersion string
    Environment    string

    // Histogram bucket configuration
    LatencyBuckets []float64
}

// DefaultLatencyBuckets provides sensible defaults for HTTP latency
// Buckets: 5ms, 10ms, 25ms, 50ms, 100ms, 250ms, 500ms, 1s, 2.5s, 5s, 10s
var DefaultLatencyBuckets = []float64{
    0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10,
}

// NewMetricsCollector creates a new metrics collector
func NewMetricsCollector(config MetricsConfig) *MetricsCollector {
    if config.LatencyBuckets == nil {
        config.LatencyBuckets = DefaultLatencyBuckets
    }

    registry := prometheus.NewRegistry()

    // Standard labels for all metrics
    constLabels := prometheus.Labels{
        "service":     config.ServiceName,
        "version":     config.ServiceVersion,
        "environment": config.Environment,
    }

    mc := &MetricsCollector{
        registry: registry,

        // Counter: Total requests, increments only
        // Labels: method, path, status_code enable drill-down
        requestCounter: prometheus.NewCounterVec(
            prometheus.CounterOpts{
                Name:        "http_requests_total",
                Help:        "Total number of HTTP requests",
                ConstLabels: constLabels,
            },
            []string{"method", "path", "status_code"},
        ),

        // Histogram: Request duration distribution
        // This is the most important metric - latency affects user experience
        requestDuration: prometheus.NewHistogramVec(
            prometheus.HistogramOpts{
                Name:        "http_request_duration_seconds",
                Help:        "HTTP request duration in seconds",
                ConstLabels: constLabels,
                Buckets:     config.LatencyBuckets,
            },
            []string{"method", "path"},
        ),

        // Gauge: Current requests in flight (saturation signal)
        requestsInFlight: prometheus.NewGauge(
            prometheus.GaugeOpts{
                Name:        "http_requests_in_flight",
                Help:        "Number of HTTP requests currently being processed",
                ConstLabels: constLabels,
            },
        ),

        // Business metrics - what actually matters to the business
        ordersTotal: prometheus.NewCounterVec(
            prometheus.CounterOpts{
                Name:        "orders_total",
                Help:        "Total number of orders",
                ConstLabels: constLabels,
            },
            []string{"status", "payment_method", "region"},
        ),

        orderValue: prometheus.NewHistogram(
            prometheus.HistogramOpts{
                Name:        "order_value_dollars",
                Help:        "Order value in dollars",
                ConstLabels: constLabels,
                Buckets:     []float64{10, 25, 50, 100, 250, 500, 1000, 2500, 5000},
            },
        ),

        activeUsers: prometheus.NewGauge(
            prometheus.GaugeOpts{
                Name:        "active_users",
                Help:        "Number of currently active users",
                ConstLabels: constLabels,
            },
        ),

        // System metrics
        goroutines: prometheus.NewGauge(
            prometheus.GaugeOpts{
                Name:        "go_goroutines_current",
                Help:        "Current number of goroutines",
                ConstLabels: constLabels,
            },
        ),

        memoryUsed: prometheus.NewGauge(
            prometheus.GaugeOpts{
                Name:        "process_memory_bytes",
                Help:        "Process memory usage in bytes",
                ConstLabels: constLabels,
            },
        ),

        gcDuration: prometheus.NewHistogram(
            prometheus.HistogramOpts{
                Name:        "go_gc_duration_seconds",
                Help:        "GC duration in seconds",
                ConstLabels: constLabels,
                Buckets:     []float64{0.0001, 0.0005, 0.001, 0.005, 0.01, 0.05, 0.1},
            },
        ),
    }

    // Register all metrics
    registry.MustRegister(
        mc.requestCounter,
        mc.requestDuration,
        mc.requestsInFlight,
        mc.ordersTotal,
        mc.orderValue,
        mc.activeUsers,
        mc.goroutines,
        mc.memoryUsed,
        mc.gcDuration,
    )

    // Start system metrics collection
    go mc.collectSystemMetrics()

    return mc
}

// collectSystemMetrics periodically updates system metrics
func (mc *MetricsCollector) collectSystemMetrics() {
    ticker := time.NewTicker(10 * time.Second)
    defer ticker.Stop()

    var lastNumGC uint32
    var lastPauseNs uint64

    for range ticker.C {
        // Goroutine count
        mc.goroutines.Set(float64(runtime.NumGoroutine()))

        // Memory stats
        var memStats runtime.MemStats
        runtime.ReadMemStats(&memStats)
        mc.memoryUsed.Set(float64(memStats.Alloc))

        // GC pause duration (differential)
        if memStats.NumGC > lastNumGC {
            // Calculate average pause time for new GCs
            pauseDiff := memStats.PauseTotalNs - lastPauseNs
            gcCount := memStats.NumGC - lastNumGC
            avgPause := float64(pauseDiff) / float64(gcCount) / 1e9 // Convert to seconds

            mc.gcDuration.Observe(avgPause)

            lastNumGC = memStats.NumGC
            lastPauseNs = memStats.PauseTotalNs
        }
    }
}

// HTTPHandler returns the metrics HTTP handler
func (mc *MetricsCollector) HTTPHandler() http.Handler {
    return promhttp.HandlerFor(mc.registry, promhttp.HandlerOpts{
        EnableOpenMetrics: true,
    })
}

// ObserveRequest records metrics for an HTTP request
func (mc *MetricsCollector) ObserveRequest(method, path string, statusCode int, duration time.Duration) {
    mc.requestCounter.WithLabelValues(method, path, statusCodeToString(statusCode)).Inc()
    mc.requestDuration.WithLabelValues(method, path).Observe(duration.Seconds())
}

// IncrementInFlight increments the in-flight request counter
func (mc *MetricsCollector) IncrementInFlight() {
    mc.requestsInFlight.Inc()
}

// DecrementInFlight decrements the in-flight request counter
func (mc *MetricsCollector) DecrementInFlight() {
    mc.requestsInFlight.Dec()
}

// RecordOrder records an order metric
func (mc *MetricsCollector) RecordOrder(status, paymentMethod, region string, value float64) {
    mc.ordersTotal.WithLabelValues(status, paymentMethod, region).Inc()
    mc.orderValue.Observe(value)
}

// SetActiveUsers sets the current active user count
func (mc *MetricsCollector) SetActiveUsers(count int) {
    mc.activeUsers.Set(float64(count))
}

func statusCodeToString(code int) string {
    switch {
    case code >= 500:
        return "5xx"
    case code >= 400:
        return "4xx"
    case code >= 300:
        return "3xx"
    case code >= 200:
        return "2xx"
    default:
        return "other"
    }
}

// InstrumentHandler wraps an HTTP handler with metrics
func (mc *MetricsCollector) InstrumentHandler(handler http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        mc.IncrementInFlight()
        defer mc.DecrementInFlight()

        start := time.Now()

        // Wrap response writer to capture status code
        wrapped := &responseWriter{ResponseWriter: w, statusCode: http.StatusOK}

        handler.ServeHTTP(wrapped, r)

        mc.ObserveRequest(r.Method, r.URL.Path, wrapped.statusCode, time.Since(start))
    })
}

type responseWriter struct {
    http.ResponseWriter
    statusCode int
}

func (rw *responseWriter) WriteHeader(code int) {
    rw.statusCode = code
    rw.ResponseWriter.WriteHeader(code)
}
```

### 2. Custom Histogram Implementation

Understanding how histograms work is crucial for correct metric analysis.

```go
package metrics

import (
    "math"
    "sort"
    "sync"
    "sync/atomic"
    "time"
)

// Histogram tracks the distribution of values
// This implementation shows how Prometheus histograms work internally
type Histogram struct {
    buckets      []float64     // Upper bounds for each bucket
    counts       []uint64      // Count of observations per bucket
    sum          float64       // Sum of all observations
    count        uint64        // Total count of observations
    mu           sync.RWMutex
}

// NewHistogram creates a histogram with the given bucket boundaries
func NewHistogram(buckets []float64) *Histogram {
    // Sort buckets and ensure +Inf is the last bucket
    sorted := make([]float64, len(buckets))
    copy(sorted, buckets)
    sort.Float64s(sorted)

    if sorted[len(sorted)-1] != math.Inf(1) {
        sorted = append(sorted, math.Inf(1))
    }

    return &Histogram{
        buckets: sorted,
        counts:  make([]uint64, len(sorted)),
    }
}

// Observe records a value in the histogram
func (h *Histogram) Observe(value float64) {
    h.mu.Lock()
    defer h.mu.Unlock()

    // Find the bucket for this value
    // A value belongs to the smallest bucket where value <= bucket_bound
    for i, bound := range h.buckets {
        if value <= bound {
            h.counts[i]++
            break
        }
    }

    h.sum += value
    h.count++
}

// Percentile calculates the estimated percentile value
// This is an approximation because histograms lose precision
func (h *Histogram) Percentile(p float64) float64 {
    h.mu.RLock()
    defer h.mu.RUnlock()

    if h.count == 0 {
        return 0
    }

    // Target count for the percentile
    target := p * float64(h.count)

    // Find the bucket containing the target
    var cumulative uint64
    for i, count := range h.counts {
        cumulative += count
        if float64(cumulative) >= target {
            // Linear interpolation within the bucket
            lowerBound := float64(0)
            if i > 0 {
                lowerBound = h.buckets[i-1]
            }
            upperBound := h.buckets[i]

            // If upper bound is +Inf, use the lower bound
            if math.IsInf(upperBound, 1) {
                return lowerBound
            }

            // Estimate position within bucket
            prevCumulative := cumulative - count
            bucketFraction := (target - float64(prevCumulative)) / float64(count)

            return lowerBound + bucketFraction*(upperBound-lowerBound)
        }
    }

    return h.buckets[len(h.buckets)-2] // Return highest finite bucket
}

// GetMetrics returns the current histogram state in Prometheus format
func (h *Histogram) GetMetrics() HistogramMetrics {
    h.mu.RLock()
    defer h.mu.RUnlock()

    bucketValues := make([]BucketValue, len(h.buckets))
    var cumulative uint64

    for i, bound := range h.buckets {
        cumulative += h.counts[i]
        bucketValues[i] = BucketValue{
            UpperBound:      bound,
            CumulativeCount: cumulative,
        }
    }

    return HistogramMetrics{
        Buckets: bucketValues,
        Sum:     h.sum,
        Count:   h.count,
    }
}

type HistogramMetrics struct {
    Buckets []BucketValue
    Sum     float64
    Count   uint64
}

type BucketValue struct {
    UpperBound      float64
    CumulativeCount uint64
}

// SlidingWindowHistogram maintains histograms for recent time windows
// This enables calculating rates and detecting recent changes
type SlidingWindowHistogram struct {
    windowSize time.Duration
    bucketSize time.Duration
    windows    []*windowBucket
    current    int
    buckets    []float64
    mu         sync.RWMutex
}

type windowBucket struct {
    histogram *Histogram
    timestamp time.Time
}

// NewSlidingWindowHistogram creates a sliding window histogram
func NewSlidingWindowHistogram(windowSize, bucketSize time.Duration, histBuckets []float64) *SlidingWindowHistogram {
    numBuckets := int(windowSize / bucketSize)
    if numBuckets < 1 {
        numBuckets = 1
    }

    swh := &SlidingWindowHistogram{
        windowSize: windowSize,
        bucketSize: bucketSize,
        windows:    make([]*windowBucket, numBuckets),
        buckets:    histBuckets,
    }

    // Initialize windows
    now := time.Now()
    for i := range swh.windows {
        swh.windows[i] = &windowBucket{
            histogram: NewHistogram(histBuckets),
            timestamp: now.Add(-time.Duration(numBuckets-i-1) * bucketSize),
        }
    }

    return swh
}

// Observe records a value
func (swh *SlidingWindowHistogram) Observe(value float64) {
    swh.mu.Lock()
    defer swh.mu.Unlock()

    swh.rotateIfNeeded()
    swh.windows[swh.current].histogram.Observe(value)
}

func (swh *SlidingWindowHistogram) rotateIfNeeded() {
    now := time.Now()
    current := swh.windows[swh.current]

    if now.Sub(current.timestamp) >= swh.bucketSize {
        // Move to next bucket
        swh.current = (swh.current + 1) % len(swh.windows)

        // Reset the new current bucket
        swh.windows[swh.current] = &windowBucket{
            histogram: NewHistogram(swh.buckets),
            timestamp: now,
        }
    }
}

// GetRecentPercentile calculates percentile over the entire window
func (swh *SlidingWindowHistogram) GetRecentPercentile(p float64) float64 {
    swh.mu.RLock()
    defer swh.mu.RUnlock()

    // Aggregate all windows into a single histogram
    combined := NewHistogram(swh.buckets)

    for _, w := range swh.windows {
        metrics := w.histogram.GetMetrics()
        // Add each bucket's count to combined
        for i := range metrics.Buckets {
            var bucketCount uint64
            if i == 0 {
                bucketCount = metrics.Buckets[i].CumulativeCount
            } else {
                bucketCount = metrics.Buckets[i].CumulativeCount - metrics.Buckets[i-1].CumulativeCount
            }
            for j := uint64(0); j < bucketCount; j++ {
                // Approximate by using bucket midpoint
                combined.counts[i] += bucketCount
            }
        }
        combined.sum += metrics.Sum
        combined.count += metrics.Count
    }

    return combined.Percentile(p)
}
```

### 3. SLO-Based Alerting

Instead of alerting on raw metrics, we alert on Service Level Objectives.

```go
package metrics

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// SLODefinition defines a Service Level Objective
type SLODefinition struct {
    Name        string
    Description string

    // What we're measuring
    Service     string
    Indicator   SLIType

    // Target
    Target      float64       // e.g., 0.999 for 99.9%
    Window      time.Duration // e.g., 30 days

    // Alerting thresholds
    // Alert when error budget consumption rate suggests we'll miss SLO
    BurnRateThresholds []BurnRateThreshold
}

type SLIType string

const (
    SLIAvailability SLIType = "availability" // Successful requests / total requests
    SLILatency      SLIType = "latency"      // Requests under threshold / total requests
    SLIThroughput   SLIType = "throughput"   // Actual throughput / expected throughput
)

// BurnRateThreshold defines when to alert based on error budget consumption
type BurnRateThreshold struct {
    // Burn rate: how fast we're consuming error budget
    // 1.0 = consuming at exactly the sustainable rate
    // 2.0 = consuming 2x faster than sustainable
    BurnRate float64

    // Window: how long the burn rate must persist
    Window time.Duration

    // Severity of alert
    Severity AlertSeverity
}

type AlertSeverity string

const (
    SeverityPage   AlertSeverity = "page"   // Wake someone up
    SeverityTicket AlertSeverity = "ticket" // Create a ticket for next business day
)

// SLOMonitor tracks SLO compliance
type SLOMonitor struct {
    definition     SLODefinition
    metrics        *MetricsCollector
    alertCallback  AlertCallback

    // State
    measurements   []measurement
    mu             sync.RWMutex
}

type measurement struct {
    timestamp time.Time
    good      uint64
    total     uint64
}

type AlertCallback func(alert SLOAlert)

type SLOAlert struct {
    SLO            string
    Service        string
    Severity       AlertSeverity
    BurnRate       float64
    Window         time.Duration
    CurrentSLI     float64
    Target         float64
    ErrorBudgetLeft float64
    Message        string
}

// NewSLOMonitor creates an SLO monitor
func NewSLOMonitor(definition SLODefinition, metrics *MetricsCollector, alertCallback AlertCallback) *SLOMonitor {
    return &SLOMonitor{
        definition:    definition,
        metrics:       metrics,
        alertCallback: alertCallback,
        measurements:  make([]measurement, 0),
    }
}

// Record records a measurement (called periodically, e.g., every minute)
func (sm *SLOMonitor) Record(good, total uint64) {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    sm.measurements = append(sm.measurements, measurement{
        timestamp: time.Now(),
        good:      good,
        total:     total,
    })

    // Trim old measurements
    cutoff := time.Now().Add(-sm.definition.Window)
    for len(sm.measurements) > 0 && sm.measurements[0].timestamp.Before(cutoff) {
        sm.measurements = sm.measurements[1:]
    }
}

// GetCurrentSLI calculates the current SLI over the window
func (sm *SLOMonitor) GetCurrentSLI() float64 {
    sm.mu.RLock()
    defer sm.mu.RUnlock()

    var totalGood, totalAll uint64
    for _, m := range sm.measurements {
        totalGood += m.good
        totalAll += m.total
    }

    if totalAll == 0 {
        return 1.0 // No data, assume healthy
    }

    return float64(totalGood) / float64(totalAll)
}

// GetErrorBudgetRemaining returns the remaining error budget as a percentage
func (sm *SLOMonitor) GetErrorBudgetRemaining() float64 {
    currentSLI := sm.GetCurrentSLI()

    // Error budget = 1 - SLO target
    // e.g., 99.9% SLO = 0.1% error budget
    errorBudget := 1.0 - sm.definition.Target

    // Current error rate
    currentErrorRate := 1.0 - currentSLI

    // Remaining budget as percentage
    if errorBudget == 0 {
        return 0
    }

    remaining := 1.0 - (currentErrorRate / errorBudget)
    if remaining < 0 {
        return 0
    }
    return remaining
}

// CheckBurnRate checks if any burn rate thresholds are exceeded
func (sm *SLOMonitor) CheckBurnRate() {
    for _, threshold := range sm.definition.BurnRateThresholds {
        burnRate := sm.calculateBurnRate(threshold.Window)

        if burnRate >= threshold.BurnRate {
            alert := SLOAlert{
                SLO:             sm.definition.Name,
                Service:         sm.definition.Service,
                Severity:        threshold.Severity,
                BurnRate:        burnRate,
                Window:          threshold.Window,
                CurrentSLI:      sm.GetCurrentSLI(),
                Target:          sm.definition.Target,
                ErrorBudgetLeft: sm.GetErrorBudgetRemaining(),
                Message: fmt.Sprintf(
                    "SLO %s is burning error budget at %.1fx rate over %v window",
                    sm.definition.Name, burnRate, threshold.Window,
                ),
            }

            if sm.alertCallback != nil {
                sm.alertCallback(alert)
            }
        }
    }
}

// calculateBurnRate calculates the error budget burn rate for a window
func (sm *SLOMonitor) calculateBurnRate(window time.Duration) float64 {
    sm.mu.RLock()
    defer sm.mu.RUnlock()

    cutoff := time.Now().Add(-window)

    var goodInWindow, totalInWindow uint64
    for _, m := range sm.measurements {
        if m.timestamp.After(cutoff) {
            goodInWindow += m.good
            totalInWindow += m.total
        }
    }

    if totalInWindow == 0 {
        return 0
    }

    // Error rate in window
    errorRate := 1.0 - (float64(goodInWindow) / float64(totalInWindow))

    // Sustainable error rate = error budget / window duration
    // For a 30-day SLO window with 99.9% target:
    // Error budget = 0.1%
    // In a 1-hour window, sustainable consumption = 0.1% * (1h / 30d) = 0.000139%
    sustainableErrorRate := (1.0 - sm.definition.Target) * (float64(window) / float64(sm.definition.Window))

    if sustainableErrorRate == 0 {
        return 0
    }

    return errorRate / sustainableErrorRate
}

// CreateMultiBurnRateAlerts sets up standard multi-burn-rate alerts
// Based on Google SRE workbook recommendations
func CreateMultiBurnRateAlerts() []BurnRateThreshold {
    return []BurnRateThreshold{
        // Fast burn, short window - page immediately
        // 14.4x burn rate for 1 hour = 2% budget consumed
        {BurnRate: 14.4, Window: 1 * time.Hour, Severity: SeverityPage},

        // Fast burn, longer window - confirm it's real, then page
        // 14.4x burn rate for 5 minutes (confirmed by 1-hour check)
        {BurnRate: 6.0, Window: 6 * time.Hour, Severity: SeverityPage},

        // Slow burn - create ticket
        // 3x burn rate for 1 day = 10% budget consumed per day
        {BurnRate: 3.0, Window: 24 * time.Hour, Severity: SeverityTicket},

        // Very slow burn over long window
        // 1x burn rate for 3 days = normal consumption, just approaching SLO
        {BurnRate: 1.0, Window: 72 * time.Hour, Severity: SeverityTicket},
    }
}

// SLODashboard generates SLO status for dashboards
type SLODashboard struct {
    monitors map[string]*SLOMonitor
    mu       sync.RWMutex
}

// NewSLODashboard creates an SLO dashboard
func NewSLODashboard() *SLODashboard {
    return &SLODashboard{
        monitors: make(map[string]*SLOMonitor),
    }
}

// Register adds an SLO monitor
func (sd *SLODashboard) Register(name string, monitor *SLOMonitor) {
    sd.mu.Lock()
    defer sd.mu.Unlock()
    sd.monitors[name] = monitor
}

// GetStatus returns status for all SLOs
func (sd *SLODashboard) GetStatus() []SLOStatus {
    sd.mu.RLock()
    defer sd.mu.RUnlock()

    statuses := make([]SLOStatus, 0, len(sd.monitors))

    for name, monitor := range sd.monitors {
        currentSLI := monitor.GetCurrentSLI()
        budgetRemaining := monitor.GetErrorBudgetRemaining()

        status := SLOStatus{
            Name:               name,
            Service:            monitor.definition.Service,
            Target:             monitor.definition.Target,
            Current:            currentSLI,
            ErrorBudgetRemaining: budgetRemaining,
            Window:             monitor.definition.Window,
        }

        // Determine status
        if budgetRemaining <= 0 {
            status.Status = "exhausted"
        } else if budgetRemaining <= 0.25 {
            status.Status = "critical"
        } else if budgetRemaining <= 0.50 {
            status.Status = "warning"
        } else {
            status.Status = "healthy"
        }

        statuses = append(statuses, status)
    }

    return statuses
}

type SLOStatus struct {
    Name                 string
    Service              string
    Target               float64
    Current              float64
    ErrorBudgetRemaining float64
    Window               time.Duration
    Status               string // "healthy", "warning", "critical", "exhausted"
}
```

### 4. Prometheus Query Engine

Understanding how PromQL works helps you write better queries.

```go
package metrics

import (
    "fmt"
    "math"
    "regexp"
    "sort"
    "time"
)

// MetricSample represents a single metric data point
type MetricSample struct {
    Labels    map[string]string
    Value     float64
    Timestamp time.Time
}

// TimeSeries represents a series of samples for one label set
type TimeSeries struct {
    Labels  map[string]string
    Samples []Sample
}

type Sample struct {
    Timestamp time.Time
    Value     float64
}

// QueryEngine evaluates PromQL-like queries
// This is a simplified implementation to demonstrate concepts
type QueryEngine struct {
    storage TimeSeriesStorage
}

// TimeSeriesStorage interface for accessing metric data
type TimeSeriesStorage interface {
    // Query returns all series matching the label matchers in the time range
    Query(matchers []LabelMatcher, start, end time.Time) ([]TimeSeries, error)
}

type LabelMatcher struct {
    Name    string
    Value   string
    Type    MatchType
}

type MatchType int

const (
    MatchEqual MatchType = iota
    MatchNotEqual
    MatchRegexp
    MatchNotRegexp
)

// NewQueryEngine creates a query engine
func NewQueryEngine(storage TimeSeriesStorage) *QueryEngine {
    return &QueryEngine{storage: storage}
}

// InstantQuery evaluates a query at a single point in time
func (qe *QueryEngine) InstantQuery(query string, timestamp time.Time) ([]MetricSample, error) {
    // Parse query (simplified - real PromQL parser is more complex)
    parsed, err := parseSimpleQuery(query)
    if err != nil {
        return nil, err
    }

    // Fetch data
    series, err := qe.storage.Query(parsed.Matchers, timestamp.Add(-5*time.Minute), timestamp)
    if err != nil {
        return nil, err
    }

    // Apply function if any
    results := make([]MetricSample, 0)

    switch parsed.Function {
    case "rate":
        // Calculate per-second rate over range
        for _, ts := range series {
            rate := calculateRate(ts.Samples, parsed.Range)
            if !math.IsNaN(rate) {
                results = append(results, MetricSample{
                    Labels:    ts.Labels,
                    Value:     rate,
                    Timestamp: timestamp,
                })
            }
        }

    case "histogram_quantile":
        // Calculate quantile from histogram buckets
        quantile := parsed.Args[0]
        results = qe.calculateHistogramQuantile(series, quantile, timestamp)

    case "sum":
        // Aggregate by labels
        results = qe.aggregate(series, timestamp, "sum", parsed.By)

    case "avg":
        results = qe.aggregate(series, timestamp, "avg", parsed.By)

    case "max":
        results = qe.aggregate(series, timestamp, "max", parsed.By)

    case "min":
        results = qe.aggregate(series, timestamp, "min", parsed.By)

    case "":
        // No function, return raw values
        for _, ts := range series {
            if len(ts.Samples) > 0 {
                lastSample := ts.Samples[len(ts.Samples)-1]
                results = append(results, MetricSample{
                    Labels:    ts.Labels,
                    Value:     lastSample.Value,
                    Timestamp: lastSample.Timestamp,
                })
            }
        }
    }

    return results, nil
}

// calculateRate computes the per-second rate of increase
func calculateRate(samples []Sample, rangeWindow time.Duration) float64 {
    if len(samples) < 2 {
        return math.NaN()
    }

    // Find first and last samples within the range
    first := samples[0]
    last := samples[len(samples)-1]

    timeDelta := last.Timestamp.Sub(first.Timestamp).Seconds()
    if timeDelta <= 0 {
        return math.NaN()
    }

    valueDelta := last.Value - first.Value

    // Handle counter resets
    if valueDelta < 0 {
        valueDelta = last.Value // Counter reset, assume it reset to 0
    }

    return valueDelta / timeDelta
}

// calculateHistogramQuantile calculates the quantile from histogram buckets
func (qe *QueryEngine) calculateHistogramQuantile(series []TimeSeries, quantile float64, timestamp time.Time) []MetricSample {
    // Group series by labels (excluding "le" bucket label)
    groups := make(map[string][]bucketData)

    for _, ts := range series {
        // Extract bucket bound from "le" label
        le, ok := ts.Labels["le"]
        if !ok {
            continue
        }

        bound := parseLe(le)

        // Create group key from labels without "le"
        groupLabels := make(map[string]string)
        for k, v := range ts.Labels {
            if k != "le" {
                groupLabels[k] = v
            }
        }
        groupKey := labelsToString(groupLabels)

        // Get the latest value
        var count float64
        if len(ts.Samples) > 0 {
            count = ts.Samples[len(ts.Samples)-1].Value
        }

        groups[groupKey] = append(groups[groupKey], bucketData{
            upperBound: bound,
            count:      count,
            labels:     groupLabels,
        })
    }

    results := make([]MetricSample, 0, len(groups))

    for _, buckets := range groups {
        // Sort buckets by upper bound
        sort.Slice(buckets, func(i, j int) bool {
            return buckets[i].upperBound < buckets[j].upperBound
        })

        // Calculate quantile
        value := calculateQuantileFromBuckets(buckets, quantile)

        results = append(results, MetricSample{
            Labels:    buckets[0].labels,
            Value:     value,
            Timestamp: timestamp,
        })
    }

    return results
}

type bucketData struct {
    upperBound float64
    count      float64
    labels     map[string]string
}

func calculateQuantileFromBuckets(buckets []bucketData, quantile float64) float64 {
    if len(buckets) == 0 {
        return math.NaN()
    }

    // Total count is the +Inf bucket
    var total float64
    for _, b := range buckets {
        if math.IsInf(b.upperBound, 1) {
            total = b.count
            break
        }
    }

    if total == 0 {
        return math.NaN()
    }

    target := quantile * total

    // Find the bucket containing the target
    var prevBound float64
    var prevCount float64

    for _, b := range buckets {
        if b.count >= target {
            // Linear interpolation
            bucketCount := b.count - prevCount
            if bucketCount == 0 {
                return prevBound
            }

            position := (target - prevCount) / bucketCount
            return prevBound + position*(b.upperBound-prevBound)
        }

        prevBound = b.upperBound
        prevCount = b.count
    }

    // Return highest finite bucket bound
    for i := len(buckets) - 1; i >= 0; i-- {
        if !math.IsInf(buckets[i].upperBound, 1) {
            return buckets[i].upperBound
        }
    }

    return math.NaN()
}

// aggregate performs aggregation across series
func (qe *QueryEngine) aggregate(series []TimeSeries, timestamp time.Time, fn string, byLabels []string) []MetricSample {
    // Group series by the specified labels
    groups := make(map[string][]float64)
    groupLabels := make(map[string]map[string]string)

    for _, ts := range series {
        // Create group key from specified labels
        key := ""
        labels := make(map[string]string)
        for _, label := range byLabels {
            if val, ok := ts.Labels[label]; ok {
                key += label + "=" + val + ","
                labels[label] = val
            }
        }

        // Get latest value
        var value float64
        if len(ts.Samples) > 0 {
            value = ts.Samples[len(ts.Samples)-1].Value
        }

        groups[key] = append(groups[key], value)
        groupLabels[key] = labels
    }

    results := make([]MetricSample, 0, len(groups))

    for key, values := range groups {
        var result float64

        switch fn {
        case "sum":
            for _, v := range values {
                result += v
            }
        case "avg":
            for _, v := range values {
                result += v
            }
            result /= float64(len(values))
        case "max":
            result = math.Inf(-1)
            for _, v := range values {
                if v > result {
                    result = v
                }
            }
        case "min":
            result = math.Inf(1)
            for _, v := range values {
                if v < result {
                    result = v
                }
            }
        }

        results = append(results, MetricSample{
            Labels:    groupLabels[key],
            Value:     result,
            Timestamp: timestamp,
        })
    }

    return results
}

// ParsedQuery represents a parsed PromQL query
type ParsedQuery struct {
    MetricName string
    Matchers   []LabelMatcher
    Function   string
    Range      time.Duration
    Args       []float64
    By         []string
}

func parseSimpleQuery(query string) (*ParsedQuery, error) {
    // This is a very simplified parser
    // Real PromQL parsing is much more complex
    parsed := &ParsedQuery{}

    // Check for function wrapper
    functionPattern := regexp.MustCompile(`^(\w+)\((.+)\)$`)
    if matches := functionPattern.FindStringSubmatch(query); len(matches) > 0 {
        parsed.Function = matches[1]
        query = matches[2]
    }

    // Check for range vector
    rangePattern := regexp.MustCompile(`\[(\d+)([smhd])\]`)
    if matches := rangePattern.FindStringSubmatch(query); len(matches) > 0 {
        value := 0
        fmt.Sscanf(matches[1], "%d", &value)
        switch matches[2] {
        case "s":
            parsed.Range = time.Duration(value) * time.Second
        case "m":
            parsed.Range = time.Duration(value) * time.Minute
        case "h":
            parsed.Range = time.Duration(value) * time.Hour
        case "d":
            parsed.Range = time.Duration(value) * 24 * time.Hour
        }
        query = rangePattern.ReplaceAllString(query, "")
    }

    // Parse metric name and labels
    labelPattern := regexp.MustCompile(`^(\w+)\{(.+)\}$`)
    if matches := labelPattern.FindStringSubmatch(query); len(matches) > 0 {
        parsed.MetricName = matches[1]
        // Parse label matchers
        labelPairs := regexp.MustCompile(`(\w+)([=~!]+)"([^"]+)"`).FindAllStringSubmatch(matches[2], -1)
        for _, pair := range labelPairs {
            matcher := LabelMatcher{
                Name:  pair[1],
                Value: pair[3],
            }
            switch pair[2] {
            case "=":
                matcher.Type = MatchEqual
            case "!=":
                matcher.Type = MatchNotEqual
            case "=~":
                matcher.Type = MatchRegexp
            case "!~":
                matcher.Type = MatchNotRegexp
            }
            parsed.Matchers = append(parsed.Matchers, matcher)
        }
    } else {
        parsed.MetricName = query
    }

    // Add metric name as __name__ matcher
    parsed.Matchers = append(parsed.Matchers, LabelMatcher{
        Name:  "__name__",
        Value: parsed.MetricName,
        Type:  MatchEqual,
    })

    return parsed, nil
}

func parseLe(le string) float64 {
    if le == "+Inf" {
        return math.Inf(1)
    }
    var value float64
    fmt.Sscanf(le, "%f", &value)
    return value
}

func labelsToString(labels map[string]string) string {
    keys := make([]string, 0, len(labels))
    for k := range labels {
        keys = append(keys, k)
    }
    sort.Strings(keys)

    result := ""
    for _, k := range keys {
        result += k + "=" + labels[k] + ","
    }
    return result
}
```

### 5. Alertmanager Client

```go
package metrics

import (
    "bytes"
    "context"
    "encoding/json"
    "fmt"
    "net/http"
    "sync"
    "time"
)

// AlertManager handles alert routing, grouping, and deduplication
type AlertManager struct {
    receivers      map[string]AlertReceiver
    routes         []AlertRoute
    silences       []Silence
    inhibitions    []Inhibition
    activeAlerts   map[string]*Alert
    mu             sync.RWMutex
    groupWait      time.Duration
    groupInterval  time.Duration
    repeatInterval time.Duration
}

// AlertReceiver handles alert notification
type AlertReceiver interface {
    Notify(ctx context.Context, alerts []Alert) error
}

// AlertRoute defines how alerts are routed to receivers
type AlertRoute struct {
    Match      map[string]string
    MatchRegex map[string]string
    Receiver   string
    Continue   bool
    Routes     []AlertRoute // Nested routes
}

// Silence suppresses alerts matching certain criteria
type Silence struct {
    ID        string
    Matchers  []LabelMatcher
    StartsAt  time.Time
    EndsAt    time.Time
    CreatedBy string
    Comment   string
}

// Inhibition suppresses alerts when other alerts are firing
type Inhibition struct {
    SourceMatchers []LabelMatcher
    TargetMatchers []LabelMatcher
    Equal          []string // Labels that must match
}

// Alert represents an alert
type Alert struct {
    Labels       map[string]string
    Annotations  map[string]string
    StartsAt     time.Time
    EndsAt       time.Time
    GeneratorURL string
    Fingerprint  string
    Status       AlertStatus
}

type AlertStatus string

const (
    AlertStatusFiring   AlertStatus = "firing"
    AlertStatusResolved AlertStatus = "resolved"
)

// NewAlertManager creates an alert manager
func NewAlertManager() *AlertManager {
    return &AlertManager{
        receivers:      make(map[string]AlertReceiver),
        activeAlerts:   make(map[string]*Alert),
        groupWait:      30 * time.Second,
        groupInterval:  5 * time.Minute,
        repeatInterval: 4 * time.Hour,
    }
}

// AddReceiver registers a notification receiver
func (am *AlertManager) AddReceiver(name string, receiver AlertReceiver) {
    am.mu.Lock()
    defer am.mu.Unlock()
    am.receivers[name] = receiver
}

// AddRoute adds an alert routing rule
func (am *AlertManager) AddRoute(route AlertRoute) {
    am.mu.Lock()
    defer am.mu.Unlock()
    am.routes = append(am.routes, route)
}

// AddSilence creates a silence
func (am *AlertManager) AddSilence(silence Silence) {
    am.mu.Lock()
    defer am.mu.Unlock()
    am.silences = append(am.silences, silence)
}

// ProcessAlerts handles incoming alerts
func (am *AlertManager) ProcessAlerts(ctx context.Context, alerts []Alert) error {
    am.mu.Lock()
    defer am.mu.Unlock()

    for _, alert := range alerts {
        fingerprint := am.calculateFingerprint(alert)
        alert.Fingerprint = fingerprint

        // Check if silenced
        if am.isSilenced(alert) {
            continue
        }

        // Check if inhibited
        if am.isInhibited(alert) {
            continue
        }

        // Update or create alert
        existing, exists := am.activeAlerts[fingerprint]
        if exists {
            // Update existing alert
            existing.EndsAt = alert.EndsAt
            existing.Status = alert.Status
        } else {
            // New alert
            am.activeAlerts[fingerprint] = &alert
        }
    }

    // Route and notify
    return am.routeAndNotify(ctx)
}

// calculateFingerprint generates a unique ID for an alert based on its labels
func (am *AlertManager) calculateFingerprint(alert Alert) string {
    // Sort labels and create a string
    keys := make([]string, 0, len(alert.Labels))
    for k := range alert.Labels {
        keys = append(keys, k)
    }

    result := ""
    for _, k := range keys {
        result += k + "=" + alert.Labels[k] + ","
    }
    return result
}

// isSilenced checks if an alert is silenced
func (am *AlertManager) isSilenced(alert Alert) bool {
    now := time.Now()

    for _, silence := range am.silences {
        if now.Before(silence.StartsAt) || now.After(silence.EndsAt) {
            continue
        }

        if am.matchesMatchers(alert.Labels, silence.Matchers) {
            return true
        }
    }

    return false
}

// isInhibited checks if an alert is inhibited by another firing alert
func (am *AlertManager) isInhibited(alert Alert) bool {
    for _, inhibition := range am.inhibitions {
        // Check if alert matches target matchers
        if !am.matchesMatchers(alert.Labels, inhibition.TargetMatchers) {
            continue
        }

        // Check if any active alert matches source matchers
        for _, active := range am.activeAlerts {
            if active.Status != AlertStatusFiring {
                continue
            }

            if !am.matchesMatchers(active.Labels, inhibition.SourceMatchers) {
                continue
            }

            // Check that Equal labels match
            allEqual := true
            for _, label := range inhibition.Equal {
                if alert.Labels[label] != active.Labels[label] {
                    allEqual = false
                    break
                }
            }

            if allEqual {
                return true
            }
        }
    }

    return false
}

// matchesMatchers checks if labels match all matchers
func (am *AlertManager) matchesMatchers(labels map[string]string, matchers []LabelMatcher) bool {
    for _, matcher := range matchers {
        value, exists := labels[matcher.Name]

        switch matcher.Type {
        case MatchEqual:
            if !exists || value != matcher.Value {
                return false
            }
        case MatchNotEqual:
            if exists && value == matcher.Value {
                return false
            }
        }
    }

    return true
}

// routeAndNotify routes alerts to receivers
func (am *AlertManager) routeAndNotify(ctx context.Context) error {
    // Group alerts by route
    routedAlerts := make(map[string][]Alert)

    for _, alert := range am.activeAlerts {
        receiver := am.findReceiver(*alert)
        routedAlerts[receiver] = append(routedAlerts[receiver], *alert)
    }

    // Notify each receiver
    for receiverName, alerts := range routedAlerts {
        receiver, exists := am.receivers[receiverName]
        if !exists {
            continue
        }

        if err := receiver.Notify(ctx, alerts); err != nil {
            return fmt.Errorf("failed to notify %s: %w", receiverName, err)
        }
    }

    return nil
}

// findReceiver finds the receiver for an alert
func (am *AlertManager) findReceiver(alert Alert) string {
    for _, route := range am.routes {
        if am.matchesRoute(alert.Labels, route) {
            return route.Receiver
        }
    }

    return "default"
}

// matchesRoute checks if labels match a route
func (am *AlertManager) matchesRoute(labels map[string]string, route AlertRoute) bool {
    for key, value := range route.Match {
        if labels[key] != value {
            return false
        }
    }
    return true
}

// SlackReceiver sends alerts to Slack
type SlackReceiver struct {
    WebhookURL string
    Channel    string
    Username   string
    client     *http.Client
}

// NewSlackReceiver creates a Slack receiver
func NewSlackReceiver(webhookURL, channel string) *SlackReceiver {
    return &SlackReceiver{
        WebhookURL: webhookURL,
        Channel:    channel,
        Username:   "Alertmanager",
        client:     &http.Client{Timeout: 10 * time.Second},
    }
}

// Notify sends alerts to Slack
func (sr *SlackReceiver) Notify(ctx context.Context, alerts []Alert) error {
    // Group by status
    firing := make([]Alert, 0)
    resolved := make([]Alert, 0)

    for _, alert := range alerts {
        if alert.Status == AlertStatusFiring {
            firing = append(firing, alert)
        } else {
            resolved = append(resolved, alert)
        }
    }

    // Build message
    var message string
    if len(firing) > 0 {
        message += fmt.Sprintf("🔥 *%d Firing*\n", len(firing))
        for _, alert := range firing {
            message += fmt.Sprintf("• %s: %s\n", alert.Labels["alertname"], alert.Annotations["summary"])
        }
    }
    if len(resolved) > 0 {
        message += fmt.Sprintf("✅ *%d Resolved*\n", len(resolved))
        for _, alert := range resolved {
            message += fmt.Sprintf("• %s\n", alert.Labels["alertname"])
        }
    }

    payload := map[string]interface{}{
        "channel":  sr.Channel,
        "username": sr.Username,
        "text":     message,
    }

    body, _ := json.Marshal(payload)

    req, err := http.NewRequestWithContext(ctx, "POST", sr.WebhookURL, bytes.NewReader(body))
    if err != nil {
        return err
    }
    req.Header.Set("Content-Type", "application/json")

    resp, err := sr.client.Do(req)
    if err != nil {
        return err
    }
    defer resp.Body.Close()

    if resp.StatusCode >= 400 {
        return fmt.Errorf("slack returned %d", resp.StatusCode)
    }

    return nil
}

// PagerDutyReceiver sends alerts to PagerDuty
type PagerDutyReceiver struct {
    RoutingKey string
    client     *http.Client
}

// NewPagerDutyReceiver creates a PagerDuty receiver
func NewPagerDutyReceiver(routingKey string) *PagerDutyReceiver {
    return &PagerDutyReceiver{
        RoutingKey: routingKey,
        client:     &http.Client{Timeout: 10 * time.Second},
    }
}

// Notify sends alerts to PagerDuty
func (pdr *PagerDutyReceiver) Notify(ctx context.Context, alerts []Alert) error {
    for _, alert := range alerts {
        eventAction := "trigger"
        if alert.Status == AlertStatusResolved {
            eventAction = "resolve"
        }

        payload := map[string]interface{}{
            "routing_key":  pdr.RoutingKey,
            "event_action": eventAction,
            "dedup_key":    alert.Fingerprint,
            "payload": map[string]interface{}{
                "summary":   alert.Annotations["summary"],
                "severity":  alert.Labels["severity"],
                "source":    alert.Labels["service"],
                "component": alert.Labels["component"],
                "custom_details": alert.Labels,
            },
        }

        body, _ := json.Marshal(payload)

        req, err := http.NewRequestWithContext(ctx, "POST", "https://events.pagerduty.com/v2/enqueue", bytes.NewReader(body))
        if err != nil {
            return err
        }
        req.Header.Set("Content-Type", "application/json")

        resp, err := pdr.client.Do(req)
        if err != nil {
            return err
        }
        resp.Body.Close()

        if resp.StatusCode >= 400 {
            return fmt.Errorf("pagerduty returned %d", resp.StatusCode)
        }
    }

    return nil
}
```

---

## 🏗️ Architecture

### Prometheus Monitoring Stack

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                              PROMETHEUS MONITORING ARCHITECTURE                              │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              APPLICATION LAYER                                        │   │
│  │                                                                                       │   │
│  │   ┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐      │   │
│  │   │   Service   │     │   Service   │     │   Service   │     │   Service   │      │   │
│  │   │      A      │     │      B      │     │      C      │     │      D      │      │   │
│  │   │             │     │             │     │             │     │             │      │   │
│  │   │  /metrics   │     │  /metrics   │     │  /metrics   │     │  /metrics   │      │   │
│  │   │  :9090      │     │  :9090      │     │  :9090      │     │  :9090      │      │   │
│  │   └──────┬──────┘     └──────┬──────┘     └──────┬──────┘     └──────┬──────┘      │   │
│  │          │                   │                   │                   │              │   │
│  └──────────┼───────────────────┼───────────────────┼───────────────────┼──────────────┘   │
│             │                   │                   │                   │                   │
│             │     ┌─────────────┴───────────────────┴───────────────────┘                   │
│             │     │                                                                         │
│             ▼     ▼                                                                         │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              SERVICE DISCOVERY                                        │   │
│  │                                                                                       │   │
│  │   ┌──────────────────────────────────────────────────────────────────────────────┐  │   │
│  │   │  Kubernetes Service Discovery                                                 │  │   │
│  │   │                                                                               │  │   │
│  │   │  • Watches Kubernetes API for Pods, Services, Endpoints                      │  │   │
│  │   │  • Discovers targets with prometheus.io/scrape: "true" annotation            │  │   │
│  │   │  • Extracts labels: namespace, pod, service, container                       │  │   │
│  │   │  • Auto-updates when pods scale or restart                                   │  │   │
│  │   └──────────────────────────────────────────────────────────────────────────────┘  │   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                              │                                              │
│                                              │ Target List                                  │
│                                              ▼                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              PROMETHEUS                                              │   │
│  │                                                                                       │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │   │
│  │   │                         SCRAPE ENGINE                                        │   │   │
│  │   │                                                                              │   │   │
│  │   │   • Scrapes /metrics endpoints every 15s                                    │   │   │
│  │   │   • Parses Prometheus exposition format                                     │   │   │
│  │   │   • Adds job, instance labels                                               │   │   │
│  │   │   • Handles timeouts and retries                                            │   │   │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │   │
│  │                                       │                                              │   │
│  │                                       ▼                                              │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │   │
│  │   │                         TSDB (Time Series Database)                          │   │   │
│  │   │                                                                              │   │   │
│  │   │   Head Block (Recent 2h)          Compacted Blocks (Older)                  │   │   │
│  │   │   ┌──────────────────┐            ┌──────────────────┐                      │   │   │
│  │   │   │  In-memory       │            │  On-disk         │                      │   │   │
│  │   │   │  • WAL-backed    │───────────▶│  • Compressed    │                      │   │   │
│  │   │   │  • Fast ingestion│  Compact   │  • Indexed       │                      │   │   │
│  │   │   │  • ~100k series  │            │  • 2h-24h blocks │                      │   │   │
│  │   │   └──────────────────┘            └──────────────────┘                      │   │   │
│  │   │                                                                              │   │   │
│  │   │   Retention: 15 days │ Storage: ~2 bytes/sample │ Cardinality: 5M series   │   │   │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │   │
│  │                                       │                                              │   │
│  │                                       ▼                                              │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │   │
│  │   │                         QUERY ENGINE (PromQL)                                │   │   │
│  │   │                                                                              │   │   │
│  │   │   rate(http_requests_total{job="api"}[5m])                                  │   │   │
│  │   │   histogram_quantile(0.99, http_request_duration_seconds_bucket)            │   │   │
│  │   │   sum by (service) (rate(errors_total[5m]) / rate(requests_total[5m]))      │   │   │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │   │
│  │                                       │                                              │   │
│  │                                       ▼                                              │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │   │
│  │   │                         RULE EVALUATION                                      │   │   │
│  │   │                                                                              │   │   │
│  │   │   Recording Rules:                                                          │   │   │
│  │   │   • Pre-compute expensive queries                                           │   │   │
│  │   │   • job:http_request_duration:p99 = histogram_quantile(0.99, ...)           │   │   │
│  │   │                                                                              │   │   │
│  │   │   Alerting Rules:                                                           │   │   │
│  │   │   • Evaluate conditions every 15s                                           │   │   │
│  │   │   • Fire alerts when threshold exceeded for duration                        │   │   │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                              │                                              │
│                     ┌────────────────────────┼────────────────────────┐                    │
│                     │                        │                        │                    │
│                     ▼                        ▼                        ▼                    │
│  ┌───────────────────────────┐  ┌───────────────────────────┐  ┌───────────────────────┐  │
│  │      ALERTMANAGER         │  │         GRAFANA           │  │     THANOS/CORTEX     │  │
│  │                           │  │                           │  │                       │  │
│  │  • Deduplication          │  │  • Dashboards            │  │  • Long-term storage  │  │
│  │  • Grouping               │  │  • Exploration           │  │  • Global view        │  │
│  │  • Silencing              │  │  • Alerts                │  │  • Downsampling       │  │
│  │  • Routing                │  │  • Variables             │  │  • HA queries         │  │
│  │                           │  │                           │  │                       │  │
│  │  ┌─────────────────────┐  │  │  ┌─────────────────────┐  │  │  ┌─────────────────┐  │  │
│  │  │ Routes:             │  │  │  │ Panels:             │  │  │  │ Components:     │  │  │
│  │  │ severity=critical   │  │  │  │ • Graph             │  │  │  │ • Sidecar       │  │  │
│  │  │   → PagerDuty       │  │  │  │ • Stat              │  │  │  │ • Store         │  │  │
│  │  │ severity=warning    │  │  │  │ • Heatmap           │  │  │  │ • Compactor     │  │  │
│  │  │   → Slack           │  │  │  │ • Table             │  │  │  │ • Query         │  │  │
│  │  │ team=platform       │  │  │  │ • Alert list        │  │  │  │ • Ruler         │  │  │
│  │  │   → #platform-alerts│  │  │  └─────────────────────┘  │  │  └─────────────────┘  │  │
│  │  └─────────────────────┘  │  │                           │  │                       │  │
│  └───────────────────────────┘  └───────────────────────────┘  └───────────────────────┘  │
│                                                                                             │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

### SLO Monitoring Flow

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   SLO MONITORING FLOW                                        │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                              │
│  ┌───────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                              SLO DEFINITION                                            │  │
│  │                                                                                        │  │
│  │   Name:           api_availability                                                    │  │
│  │   Target:         99.9% (3 nines)                                                     │  │
│  │   Window:         30 days (rolling)                                                   │  │
│  │   Error Budget:   0.1% = 43.2 minutes of downtime                                     │  │
│  │                                                                                        │  │
│  │   SLI Formula:    successful_requests / total_requests                                │  │
│  │   PromQL:         sum(rate(http_requests_total{status!~"5.."}[5m]))                   │  │
│  │                   / sum(rate(http_requests_total[5m]))                                │  │
│  │                                                                                        │  │
│  └───────────────────────────────────────────────────────────────────────────────────────┘  │
│                                              │                                               │
│                                              ▼                                               │
│  ┌───────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                           ERROR BUDGET CALCULATION                                     │  │
│  │                                                                                        │  │
│  │   Last 30 days:                                                                       │  │
│  │   ├── Total requests:      1,296,000,000 (30 days × 500 req/sec)                     │  │
│  │   ├── Successful requests: 1,295,352,000                                              │  │
│  │   ├── Failed requests:     648,000                                                    │  │
│  │   └── Current SLI:         99.95%                                                     │  │
│  │                                                                                        │  │
│  │   Error Budget:                                                                       │  │
│  │   ├── Total budget:        1,296,000 requests (0.1%)                                  │  │
│  │   ├── Budget consumed:     648,000 requests (50%)                                     │  │
│  │   ├── Budget remaining:    648,000 requests (50%)                                     │  │
│  │   └── Time equivalent:     21.6 minutes of downtime remaining                        │  │
│  │                                                                                        │  │
│  │   [████████████░░░░░░░░░░░░] 50% consumed │ 50% remaining                            │  │
│  │                                                                                        │  │
│  └───────────────────────────────────────────────────────────────────────────────────────┘  │
│                                              │                                               │
│                                              ▼                                               │
│  ┌───────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                           MULTI-BURN-RATE ALERTING                                     │  │
│  │                                                                                        │  │
│  │   Burn Rate Calculation:                                                              │  │
│  │   ├── Current error rate (1h window):    0.05%                                        │  │
│  │   ├── Sustainable error rate:            0.1% / 30 days                               │  │
│  │   ├── Burn rate:                         0.05% / (0.1% × 1h/720h) = 3.6x              │  │
│  │   └── At this rate, budget exhausted in: 8.3 days                                    │  │
│  │                                                                                        │  │
│  │   ┌───────────────────────────────────────────────────────────────────────────────┐   │  │
│  │   │  Threshold         │  Window   │  Budget Consumed  │  Severity   │  Status   │   │  │
│  │   ├───────────────────┼───────────┼───────────────────┼─────────────┼───────────┤   │  │
│  │   │  14.4x burn rate  │  1 hour   │  2% in 1 hour     │  PAGE       │  ⚪ OK    │   │  │
│  │   │  6x burn rate     │  6 hours  │  5% in 6 hours    │  PAGE       │  ⚪ OK    │   │  │
│  │   │  3x burn rate     │  1 day    │  10% in 1 day     │  TICKET     │  🟡 WARN  │   │  │
│  │   │  1x burn rate     │  3 days   │  10% in 3 days    │  TICKET     │  ⚪ OK    │   │  │
│  │   └───────────────────────────────────────────────────────────────────────────────┘   │  │
│  │                                                                                        │  │
│  └───────────────────────────────────────────────────────────────────────────────────────┘  │
│                                              │                                               │
│                                              ▼                                               │
│  ┌───────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                              SLO DASHBOARD                                             │  │
│  │                                                                                        │  │
│  │   ┌─────────────────────────────────────────────────────────────────────────────────┐ │  │
│  │   │  SLO               │ Target  │ Current │ Budget   │ Status    │ Trend          │ │  │
│  │   ├───────────────────┼─────────┼─────────┼──────────┼───────────┼────────────────┤ │  │
│  │   │  API Availability │ 99.9%   │ 99.95%  │ 50%      │ 🟢 HEALTHY│ ↗ Improving    │ │  │
│  │   │  API Latency p99  │ 500ms   │ 320ms   │ 75%      │ 🟢 HEALTHY│ → Stable       │ │  │
│  │   │  Checkout Success │ 99.5%   │ 99.2%   │ 15%      │ 🟡 WARNING│ ↘ Degrading    │ │  │
│  │   │  Payment Success  │ 99.99%  │ 99.97%  │ 0%       │ 🔴 EXHAUST│ ↘ Critical     │ │  │
│  │   └─────────────────────────────────────────────────────────────────────────────────┘ │  │
│  │                                                                                        │  │
│  │   When budget < 25%:  Stop feature development, focus on reliability                  │  │
│  │   When budget = 0%:   Feature freeze until budget regenerates                        │  │
│  │                                                                                        │  │
│  └───────────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                              │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Metric Types

| Type | Use Case | Example | Tradeoff |
|------|----------|---------|----------|
| **Counter** | Events that only increase | Requests, errors, bytes | Cannot decrease; requires rate() for usefulness |
| **Gauge** | Current value | Temperature, queue depth | Can spike/drop; misses events between scrapes |
| **Histogram** | Distribution | Latency, sizes | Pre-defined buckets lose precision |
| **Summary** | Distribution | Latency percentiles | Computed client-side; cannot aggregate across instances |

### Push vs Pull Metrics

| Aspect | Pull (Prometheus) | Push (StatsD, Datadog) |
|--------|-------------------|------------------------|
| **Discovery** | Prometheus discovers targets | Agents must know collector |
| **Networking** | Collector initiates connection | Agents initiate connection |
| **Ephemeral services** | Must use pushgateway | Natural fit |
| **Debugging** | Can manually curl /metrics | Must trust agent |
| **Load** | Predictable (scrape interval) | Can spike during events |
| **Firewall** | Collector needs inbound access | Outbound only |

### Cardinality Management

| Approach | Pro | Con |
|----------|-----|-----|
| **Few labels, low cardinality** | Fast queries, low storage | Less drill-down capability |
| **Many labels, high cardinality** | Flexible analysis | Slow queries, high storage |
| **Recording rules** | Pre-compute expensive queries | Stale data, more rules to maintain |
| **Label value limits** | Prevents explosions | May lose important data |

---

## 📝 Summary

Metrics are the quantitative backbone of observability. While logs tell you what happened, metrics tell you how much, how fast, and how often. Properly instrumented systems answer questions before you know to ask them.

**The four golden signals:**

1. **Latency**: How long requests take (use histograms, measure percentiles)
2. **Traffic**: How much demand the system receives (use counters)
3. **Errors**: Rate of failed requests (use counters with status labels)
4. **Saturation**: How "full" the system is (use gauges)

**Metric instrumentation principles:**

1. **Measure at the boundaries**: Incoming requests, outgoing calls, queue depths
2. **Use consistent naming**: `{namespace}_{subsystem}_{name}_{unit}`
3. **Add business metrics**: Orders, revenue, user actions matter more than CPU
4. **Control cardinality**: Every unique label combination is a new time series

**SLO-based alerting:**

Traditional alerting: "Alert if error rate > 1%"
SLO alerting: "Alert if we're burning error budget too fast"

The SLO approach prevents alert fatigue (no false alarms when budget is healthy) while catching real issues early (fast burn rates predict future problems).

**The monitoring maturity model:**

| Level | Description | Capabilities |
|-------|-------------|--------------|
| **1. Blind** | No metrics | Flying blind |
| **2. Basic** | CPU, memory, uptime | Infrastructure health |
| **3. Request** | Latency, errors, traffic | Application health |
| **4. Business** | Orders, revenue, conversions | Business health |
| **5. SLO-driven** | Error budgets, burn rates | Reliability management |

Most organizations are at Level 3. Level 5 requires organizational commitment—engineering velocity tied to reliability outcomes.

---

## ❓ Questions to Think About

### 1. How do we handle high-cardinality labels without exploding storage and query times?

Labels like `user_id`, `request_id`, or `ip_address` create millions of unique time series. Prometheus stores each unique label combination as a separate series, and queries must scan all matching series.

**The cardinality explosion:**

```
Labels: {service, method, status, user_id}
Services: 50
Methods: 20
Statuses: 5
Users: 1,000,000

Total series: 50 × 20 × 5 × 1,000,000 = 5 billion
```

At 2 bytes per sample and 15-second scrape interval, that's 300GB per day just for this one metric.

**Solutions:**

1. **Don't use high-cardinality labels**: Use logs for per-user data, metrics for aggregates
2. **Sampling**: Record 1% of requests, extrapolate totals
3. **Bucketing**: Convert `user_id` to `user_tier` (free/paid/enterprise)
4. **Recording rules**: Pre-aggregate to remove high-cardinality labels

```yaml
# Instead of querying millions of series
# Pre-compute the aggregate
- record: job:http_requests:rate5m
  expr: sum by (job, method, status) (rate(http_requests_total[5m]))
```

The principle: Use metrics for "how many" and "how fast." Use traces and logs for "which one" and "what happened."

---

### 2. Why do histograms use cumulative bucket counts instead of individual bucket counts?

Prometheus histograms report cumulative counts: `le="0.1"` includes all requests ≤100ms, not just requests between the previous bucket and 100ms.

**The reason is scrape tolerance:**

If Prometheus misses a scrape or scrapes services slightly out of sync, cumulative counts remain valid for percentile calculation. Individual bucket counts would become inconsistent.

**Example:**

```
# Cumulative (correct)
requests_bucket{le="0.1"} 100
requests_bucket{le="0.5"} 150
requests_bucket{le="1.0"} 175
requests_bucket{le="+Inf"} 200

# If we miss the le="0.5" bucket somehow,
# we can still interpolate: between 100 and 175
```

**Trade-off**: Cumulative counts mean you must subtract to get individual bucket counts:
- Bucket 0-100ms: 100 requests
- Bucket 100-500ms: 150 - 100 = 50 requests
- Bucket 500ms-1s: 175 - 150 = 25 requests

The PromQL function `histogram_quantile()` handles this automatically.

---

### 3. How do we measure latency correctly when requests have vastly different characteristics?

A dashboard showing p99 latency of 500ms might hide that:
- Cached reads: p99 = 5ms
- Database reads: p99 = 200ms
- Complex reports: p99 = 30 seconds

Aggregating these together produces a misleading number.

**Solution: Segment by operation type**

```go
requestDuration.WithLabelValues(method, operationType).Observe(duration)
```

Create labels that capture meaningful categories:
- `operation_type`: "cached", "database", "compute"
- `payload_size`: "small", "medium", "large"
- `user_tier`: "free", "paid" (different SLOs)

**Then set different SLOs per segment:**

```yaml
# Different targets for different operations
- name: cached_reads_latency
  target: 99.9% < 50ms

- name: database_reads_latency
  target: 99% < 500ms

- name: reports_latency
  target: 95% < 60s
```

The key is meaningful segmentation. Don't create segments that are too granular (cardinality explosion) or too coarse (hiding problems).

---

### 4. When should we use recording rules instead of querying raw metrics?

Recording rules pre-compute query results and store them as new time series. Use them when:

1. **Dashboard load time is unacceptable**: Complex queries over millions of series
2. **Alerting rules are expensive**: Same query evaluated every 15 seconds
3. **Historical queries span long time ranges**: Aggregating 30 days of high-resolution data

**Example:**

```yaml
groups:
  - name: aggregations
    interval: 30s
    rules:
      # Pre-compute rate per service
      - record: service:http_request_duration_seconds:p99
        expr: histogram_quantile(0.99, sum by (service, le) (rate(http_request_duration_seconds_bucket[5m])))

      # Pre-compute error rates
      - record: service:http_requests:error_rate
        expr: sum by (service) (rate(http_requests_total{status=~"5.."}[5m])) / sum by (service) (rate(http_requests_total[5m]))
```

**Downside**: Recording rules create additional time series and introduce staleness. If the raw data has 15s resolution but the recording rule runs every 30s, you lose precision.

**Guideline**: Record aggregates that remove high-cardinality labels. Don't record raw metrics—they already exist.

---

### 5. How do we prevent alert fatigue while ensuring real issues are caught?

Alert fatigue happens when too many non-actionable alerts train operators to ignore all alerts.

**The actionable alert test:**

Every alert should answer "yes" to all of these:
1. Does this require human intervention?
2. Is the remediation well-defined?
3. Does this impact users or will it soon?
4. Is this alert urgent (can't wait until business hours)?

**Strategies to reduce fatigue:**

1. **Multi-window burn rates**: Don't alert on brief spikes
2. **Silences for known issues**: Scheduled maintenance, known bugs
3. **Inhibitions**: Don't alert on symptoms when cause is known
4. **Alert grouping**: 100 pod failures become one alert

**Example burn rate configuration:**

```yaml
# Alert only if fast burn sustains
# Catches real issues, ignores spikes
- alert: HighErrorRate
  expr: |
    (
      # Fast burn in short window
      slo:error_rate:ratio_rate5m > 14.4 * 0.001
      and
      # Confirmed over longer window
      slo:error_rate:ratio_rate1h > 14.4 * 0.001
    )
    or
    (
      # Slow burn over long window
      slo:error_rate:ratio_rate6h > 6 * 0.001
    )
```

The SLO approach inherently reduces fatigue: if you're within error budget, no alert. This eliminates alerts for "normal" error rates.

---

### 6. What's the right scrape interval, and what happens if we miss scrapes?

The scrape interval (typically 15s or 30s) affects:
- **Resolution**: Shorter intervals catch brief spikes
- **Storage**: 2× interval = 0.5× storage
- **Load**: More scrapes = more network and CPU

**15s vs 30s comparison:**

| Aspect | 15s | 30s |
|--------|-----|-----|
| Storage | 2× | 1× |
| Spike detection | Sub-minute | 1-2 minute |
| Query speed | Slower (more points) | Faster |
| Scrape load | 2× | 1× |

**Missing scrapes:**

If Prometheus can't scrape a target:
- `up` metric shows 0
- Counter rates become inaccurate (gap in data)
- Gauges have stale data

For counters, `rate()` handles this gracefully—it only considers samples that exist. For gauges, you may see outdated values until the next successful scrape.

**Recommendation**: 15s for production services, 30s for batch jobs and infrastructure. Use 1m+ for expensive-to-scrape targets.

---

### 7. How do we monitor monitors—ensuring our monitoring stack is reliable?

If Prometheus goes down, you don't see alerts. This is the meta-monitoring problem.

**Strategies:**

1. **Multiple Prometheus instances**: Run 2+ Prometheus servers scraping the same targets. Alert if they diverge.

2. **Cross-monitoring**: Prometheus A monitors Prometheus B, and vice versa.

3. **External synthetic monitoring**: Pingdom, Datadog Synthetics, etc. check your endpoints from outside.

4. **Dead man's switch**: An alert that always fires. If you stop receiving it, monitoring is broken.

```yaml
# Heartbeat alert - always fires
- alert: Heartbeat
  expr: vector(1)
  labels:
    severity: none

# In alertmanager, route Heartbeat to a dead-man-switch service
# If the service stops receiving, it alerts via separate channel
```

5. **Dual path alerting**: Critical alerts go through both Prometheus and a separate system (CloudWatch, Datadog).

The principle: Monitoring failure should be loud. Use external systems that don't share infrastructure with your primary monitoring.

---

### 8. How do we correlate metrics with logs and traces for faster debugging?

The three pillars of observability—logs, metrics, traces—should link together:
- See latency spike in metrics → jump to traces for that time window
- See slow trace → jump to logs for that trace ID
- See error logs → see corresponding metrics impact

**Implementation:**

1. **Exemplars**: Prometheus can attach trace IDs to metric samples

```go
requestDuration.WithLabelValues(method, path).
    (ExemplarObserver).
    ObserveWithExemplar(duration, prometheus.Labels{
        "trace_id": traceID,
    })
```

2. **Grafana correlation**: Configure data sources to link:
   - Metric panel click → Tempo/Jaeger trace search
   - Trace span click → Loki log query

3. **Common labels**: Ensure service, environment, version are consistent across all telemetry

4. **Time alignment**: Use the same time source (NTP) across all systems

**The debugging flow:**

```
1. Dashboard shows p99 latency spike at 10:23
2. Click spike → Tempo shows slow traces in that window
3. Click slowest trace → see 5-second database query
4. Click database span → Loki shows "connection timeout" log
5. Root cause: connection pool exhausted
```

The goal is click-through debugging, not copy-pasting IDs between UIs.

---

### 9. How do we scale Prometheus for very large deployments?

A single Prometheus instance has limits:
- ~10 million active series
- ~1 million samples/second ingestion
- ~100GB/day storage (compressed)

**Scaling strategies:**

1. **Functional sharding**: Separate Prometheus per environment, region, or team
   - Dev Prometheus, Prod Prometheus
   - US Prometheus, EU Prometheus

2. **Hierarchical federation**: Regional Prometheus instances federate up to a global Prometheus that stores aggregates only

3. **Thanos/Cortex**: Long-term storage with query deduplication
   - Thanos Sidecar uploads blocks to object storage
   - Thanos Query queries across all Prometheus instances
   - Thanos Compactor downsamples old data

4. **Remote write**: Push to a scalable backend (Cortex, M3, Victoria Metrics)

**Thanos architecture:**

```
┌─────────────┐     ┌─────────────┐
│ Prometheus  │     │ Prometheus  │
│  (region A) │     │  (region B) │
└──────┬──────┘     └──────┬──────┘
       │                   │
       ▼                   ▼
┌──────────────────────────────────┐
│          Object Storage          │
│         (S3 / GCS / Azure)       │
└──────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────┐
│          Thanos Query            │
│   (Queries all Prometheus +      │
│    historical data from S3)      │
└──────────────────────────────────┘
```

---

### 10. What metrics should every service expose from day one?

Start with these metrics and expand based on what questions you can't answer:

**Essential metrics:**

```go
// Request metrics (RED method)
http_requests_total{method, path, status}           // Rate
http_request_duration_seconds{method, path}         // Duration (histogram)
http_requests_in_flight                              // Saturation

// Dependency metrics
outgoing_requests_total{service, method, status}    // Downstream errors
outgoing_request_duration_seconds{service, method}  // Downstream latency

// Resource metrics
process_resident_memory_bytes                       // Memory
process_cpu_seconds_total                           // CPU
go_goroutines                                       // Goroutine count
pool_connections{pool}                              // Connection pools

// Business metrics (example for e-commerce)
orders_total{status, payment_method}                // Order success/failure
order_value_dollars                                 // Order value distribution
cart_abandonment_total                              // Abandoned carts
```

**The RED method for every service:**
- **R**ate: Request rate
- **E**rrors: Error rate
- **D**uration: Latency distribution

**The USE method for every resource:**
- **U**tilization: % resource busy
- **S**aturation: Queue depth, wait time
- **E**rrors: Error count

Start with RED for services and USE for resources. Add business metrics as you learn what questions matter.

---

*Next in Part 46: We'll explore service discovery and configuration management—how services find each other and manage configuration in dynamic environments.*
