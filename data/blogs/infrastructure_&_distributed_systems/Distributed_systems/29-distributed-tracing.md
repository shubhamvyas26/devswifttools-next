---
title: "Distributed Tracing Deep Dive - Following Requests Across Services"
description: "Tracing distributed requests, context propagation, latency debugging, and observability patterns."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["distributed-tracing", "observability", "debugging", "microservices"]
date: "2024-03-01"
author: "DevSwiftTools"
readtime: "55"
---

# Part 29: Distributed Tracing Deep Dive - Following Requests Across Services

## 🔥 The Problem

It's 3 AM. A customer reports their checkout took 45 seconds. Your monitoring shows:
- API gateway: 200 OK
- Order service: 200 OK
- Payment service: 200 OK
- Inventory service: 200 OK
- Notification service: 200 OK

Every service reports success. Where did 45 seconds go?

**The debugging nightmare begins:**

You have logs. Millions of them.

```
[order-service] 2024-01-15 03:12:45.123 INFO Processing order for user-123
[payment-service] 2024-01-15 03:12:45.234 INFO Payment request received
[inventory-service] 2024-01-15 03:12:45.156 INFO Checking stock
[order-service] 2024-01-15 03:12:46.789 INFO Order created order-456
[notification-service] 2024-01-15 03:12:47.012 INFO Sending email
```

**Questions you cannot answer:**
- Which log lines belong to the same request?
- What's the order of operations across services?
- Which service caused the 45-second delay?
- Was there retry amplification?
- Did the request fan out? How wide?

**The scale of the problem:**

```
Service count:           150
Requests per second:     50,000
Log lines per request:   ~20 (across all services)
Log lines per day:       86.4 billion

Finding one request:     "Finding a specific grain of sand on a beach"
```

**Failed approaches:**

1. **Grep by user ID**: Works until one service doesn't log user ID
2. **Grep by timestamp**: Off by milliseconds across services
3. **Correlate manually**: 8 services × 20 logs each = hours per investigation
4. **Pray**: Surprisingly common, surprisingly ineffective

---

## 💡 Inspiration

**The Call Stack Analogy (2010):**

Google engineers realized that debugging distributed systems was like debugging programs without stack traces. In single-process applications, when something fails, you get a stack trace showing exactly how you got there:

```
Exception in thread "main"
    at PaymentProcessor.charge(PaymentProcessor.java:45)
    at OrderService.processOrder(OrderService.java:123)
    at APIGateway.handleRequest(APIGateway.java:78)
```

In distributed systems, each service is a black box. The "stack" is scattered across machines, logs, and time zones.

**Dapper: Google's Solution (2010):**

Google built Dapper, an always-on tracing infrastructure that:
- Assigned unique IDs to each request
- Propagated IDs through all service calls
- Collected timing data at each hop
- Reconstructed the full request path

Key insight: The cost of adding a trace ID header is negligible compared to the cost of debugging without it.

**The OpenTracing Standard (2016):**

Multiple companies built their own tracing systems:
- Zipkin (Twitter)
- Jaeger (Uber)
- X-Ray (AWS)
- Stackdriver Trace (Google Cloud)

OpenTracing emerged as a vendor-neutral API, allowing instrumentation once, export anywhere.

**W3C Trace Context (2020):**

The web standards body defined a standard format for trace propagation:

```
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             ├── ├─────────────────────────────── ├─────────────── ├──
             │   │                                 │                │
           version  trace-id (32 hex)           span-id (16 hex)  flags
```

This means traces can flow across any system, vendor, or cloud provider.

**OpenTelemetry Unification (2019-2023):**

OpenTracing merged with OpenCensus (Google's tracing project) to form OpenTelemetry now the CNCF's second-most active project after Kubernetes. It provides unified APIs for:
- Traces (request paths)
- Metrics (aggregated measurements)
- Logs (events with context)

---

## 🛠️ The Solution

Distributed tracing reconstructs the full journey of a request across services by propagating context and collecting timing information at each step.

### Core Terminology

| Term | Definition | Analogy |
|------|------------|---------|
| **Trace** | Complete journey of a request | A trip from NYC to LA |
| **Span** | Single operation within a trace | One flight segment |
| **Trace ID** | Unique identifier for entire trace | Your itinerary number |
| **Span ID** | Unique identifier for one span | One boarding pass |
| **Parent Span ID** | Link to calling span | "This flight follows that flight" |
| **Context** | Trace metadata passed between services | Your ticket showing full itinerary |
| **Baggage** | Custom data propagated with trace | Notes attached to your luggage |

### Trace Structure

```
Trace ID: abc123

                    ┌─────────────────────────────────────────────────────┐
                    │                   Request Journey                    │
                    └─────────────────────────────────────────────────────┘

Time ─────────────────────────────────────────────────────────────────────►

[API Gateway]  ═══════════════════════════════════════════════════════════
Span ID: span1     │                                                    │
                   │                                                    │
[Order Service]    └──═══════════════════════════════════════════╗      │
Span ID: span2           │           │           │               ║      │
Parent: span1            │           │           │               ║      │
                         │           │           │               ║      │
[Payment Service]        └──═════════╗           │               ║      │
Span ID: span3                       ║           │               ║      │
Parent: span2                        ║           │               ║      │
                                     ║           │               ║      │
[Inventory Service]                  ║    └──════╗               ║      │
Span ID: span4                       ║           ║               ║      │
Parent: span2                        ║           ║               ║      │
                                     ║           ║               ║      │
[Database]                           ║           ║     └──═══════╗      │
Span ID: span5                       ║           ║               ║      │
Parent: span4                        ║           ║               ║      │
                                     ║           ║               ║      │
```

### What Tracing Reveals

| Metric | How to Calculate | Example |
|--------|------------------|---------|
| **Total latency** | Root span duration | 450ms |
| **Service latency** | Individual span duration | Payment: 120ms |
| **Network latency** | Gap between spans | 15ms between services |
| **Fan-out** | Number of child spans | Order calls 3 services |
| **Critical path** | Longest sequential chain | Gateway→Order→Payment |
| **Retry count** | Repeated spans with same operation | Payment retried 2x |

---

## 🔍 Detailed Explanation

### The Span: Building Block of Traces

A span represents a single unit of work. It captures everything needed to understand what happened during that operation.

```go
package tracing

import (
    "context"
    "crypto/rand"
    "encoding/hex"
    "fmt"
    "hash/fnv"
    "net/http"
    "sync"
    "sync/atomic"
    "time"
)

// TraceID uniquely identifies a complete trace (request journey).
// Format: 32 hexadecimal characters (128 bits).
type TraceID string

// SpanID uniquely identifies a span within a trace.
// Format: 16 hexadecimal characters (64 bits).
type SpanID string

// SpanStatus indicates the outcome of a span
type SpanStatus int

const (
    SpanStatusUnset SpanStatus = iota
    SpanStatusOK
    SpanStatusError
)

func (s SpanStatus) String() string {
    switch s {
    case SpanStatusOK:
        return "OK"
    case SpanStatusError:
        return "ERROR"
    default:
        return "UNSET"
    }
}

// SpanKind distinguishes different types of spans
type SpanKind int

const (
    SpanKindInternal SpanKind = iota // Default, internal operation
    SpanKindServer                   // Server handling incoming request
    SpanKindClient                   // Client making outgoing request
    SpanKindProducer                 // Message queue producer
    SpanKindConsumer                 // Message queue consumer
)

func (k SpanKind) String() string {
    kinds := []string{"internal", "server", "client", "producer", "consumer"}
    if int(k) < len(kinds) {
        return kinds[k]
    }
    return "unknown"
}

// SpanLog represents a timestamped event within a span.
// Logs capture discrete events that occurred during the span's lifetime.
type SpanLog struct {
    Timestamp time.Time
    Message   string
    Fields    map[string]interface{}
}

// SpanEvent represents a named event with attributes.
// Events are more structured than logs.
type SpanEvent struct {
    Name       string
    Timestamp  time.Time
    Attributes map[string]string
}

// SpanLink represents a causal relationship to another span.
// Used when spans are related but not in a parent-child relationship.
type SpanLink struct {
    TraceID    TraceID
    SpanID     SpanID
    Attributes map[string]string
}

// Span represents a single operation in a distributed trace.
// It captures timing, metadata, and relationships to other spans.
type Span struct {
    // Identity
    TraceID      TraceID // Shared across all spans in trace
    SpanID       SpanID  // Unique within trace
    ParentSpanID SpanID  // Empty for root span

    // Metadata
    Name        string            // Operation name (e.g., "HTTP GET /users")
    ServiceName string            // Service that created this span
    Kind        SpanKind          // Server, client, internal, etc.
    Attributes  map[string]string // Key-value metadata

    // Timing
    StartTime time.Time
    EndTime   time.Time

    // Outcome
    Status       SpanStatus
    StatusMessage string

    // Events and logs
    Events []SpanEvent
    Logs   []SpanLog
    Links  []SpanLink

    // Internal state
    tracer   *Tracer
    sampled  bool
    finished bool
    mu       sync.Mutex
}

// NewTraceID generates a new random trace ID (128 bits = 32 hex chars)
func NewTraceID() TraceID {
    b := make([]byte, 16)
    rand.Read(b)
    return TraceID(hex.EncodeToString(b))
}

// NewSpanID generates a new random span ID (64 bits = 16 hex chars)
func NewSpanID() SpanID {
    b := make([]byte, 8)
    rand.Read(b)
    return SpanID(hex.EncodeToString(b))
}

// SetAttribute adds a key-value attribute to the span.
// Common semantic conventions:
//   - http.method, http.url, http.status_code
//   - db.system, db.statement, db.operation
//   - rpc.system, rpc.service, rpc.method
func (s *Span) SetAttribute(key, value string) *Span {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.finished {
        return s
    }

    if s.Attributes == nil {
        s.Attributes = make(map[string]string)
    }
    s.Attributes[key] = value
    return s
}

// SetAttributes adds multiple attributes at once
func (s *Span) SetAttributes(attrs map[string]string) *Span {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.finished {
        return s
    }

    if s.Attributes == nil {
        s.Attributes = make(map[string]string)
    }
    for k, v := range attrs {
        s.Attributes[k] = v
    }
    return s
}

// SetStatus sets the span's outcome status
func (s *Span) SetStatus(status SpanStatus, message string) *Span {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.finished {
        return s
    }

    s.Status = status
    s.StatusMessage = message
    return s
}

// RecordError records an error and sets span status to error.
// This is a convenience method that sets error attributes and status.
func (s *Span) RecordError(err error) *Span {
    if err == nil {
        return s
    }

    s.mu.Lock()
    defer s.mu.Unlock()

    if s.finished {
        return s
    }

    s.Status = SpanStatusError
    s.StatusMessage = err.Error()

    if s.Attributes == nil {
        s.Attributes = make(map[string]string)
    }
    s.Attributes["error"] = "true"
    s.Attributes["error.type"] = fmt.Sprintf("%T", err)
    s.Attributes["error.message"] = err.Error()

    // Add error event
    s.Events = append(s.Events, SpanEvent{
        Name:      "exception",
        Timestamp: time.Now(),
        Attributes: map[string]string{
            "exception.type":    fmt.Sprintf("%T", err),
            "exception.message": err.Error(),
        },
    })

    return s
}

// AddEvent adds a named event with attributes
func (s *Span) AddEvent(name string, attrs map[string]string) *Span {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.finished {
        return s
    }

    s.Events = append(s.Events, SpanEvent{
        Name:       name,
        Timestamp:  time.Now(),
        Attributes: attrs,
    })
    return s
}

// Log adds a timestamped log entry
func (s *Span) Log(message string, fields map[string]interface{}) *Span {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.finished {
        return s
    }

    s.Logs = append(s.Logs, SpanLog{
        Timestamp: time.Now(),
        Message:   message,
        Fields:    fields,
    })
    return s
}

// AddLink adds a causal link to another span
func (s *Span) AddLink(traceID TraceID, spanID SpanID, attrs map[string]string) *Span {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.finished {
        return s
    }

    s.Links = append(s.Links, SpanLink{
        TraceID:    traceID,
        SpanID:     spanID,
        Attributes: attrs,
    })
    return s
}

// End completes the span and exports it.
// After End is called, the span cannot be modified.
func (s *Span) End() {
    s.mu.Lock()
    if s.finished {
        s.mu.Unlock()
        return
    }
    s.finished = true
    s.EndTime = time.Now()
    tracer := s.tracer
    sampled := s.sampled
    s.mu.Unlock()

    // Export if sampled
    if sampled && tracer != nil && tracer.exporter != nil {
        tracer.exporter.Export(s)
    }
}

// Duration returns the span's duration (0 if not ended)
func (s *Span) Duration() time.Duration {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.EndTime.IsZero() {
        return time.Since(s.StartTime)
    }
    return s.EndTime.Sub(s.StartTime)
}
```

### The Tracer: Creating and Managing Spans

The tracer is responsible for creating spans, managing context, and coordinating with sampling and export.

```go
// TracerConfig configures a Tracer instance
type TracerConfig struct {
    ServiceName    string       // Name of this service
    ServiceVersion string       // Version of this service
    Environment    string       // Deployment environment (prod, staging, dev)
    Exporter       SpanExporter // Where to send spans
    Sampler        Sampler      // Sampling decision maker
    Propagator     Propagator   // Context propagation format
}

// Tracer creates and manages spans for a service.
// It's the main entry point for instrumentation.
type Tracer struct {
    serviceName    string
    serviceVersion string
    environment    string
    exporter       SpanExporter
    sampler        Sampler
    propagator     Propagator

    // Metrics
    spansCreated atomic.Int64
    spansExported atomic.Int64
    spansSampled atomic.Int64
}

// NewTracer creates a new tracer with the given configuration
func NewTracer(cfg TracerConfig) *Tracer {
    t := &Tracer{
        serviceName:    cfg.ServiceName,
        serviceVersion: cfg.ServiceVersion,
        environment:    cfg.Environment,
        exporter:       cfg.Exporter,
        sampler:        cfg.Sampler,
        propagator:     cfg.Propagator,
    }

    // Defaults
    if t.sampler == nil {
        t.sampler = AlwaysSample()
    }
    if t.propagator == nil {
        t.propagator = NewW3CTraceContextPropagator()
    }

    return t
}

// SpanOption configures a span at creation time
type SpanOption func(*spanOptions)

type spanOptions struct {
    kind       SpanKind
    attributes map[string]string
    links      []SpanLink
    startTime  time.Time
}

// WithSpanKind sets the span kind
func WithSpanKind(kind SpanKind) SpanOption {
    return func(o *spanOptions) {
        o.kind = kind
    }
}

// WithAttributes sets initial attributes
func WithAttributes(attrs map[string]string) SpanOption {
    return func(o *spanOptions) {
        o.attributes = attrs
    }
}

// WithLinks adds span links
func WithLinks(links []SpanLink) SpanOption {
    return func(o *spanOptions) {
        o.links = links
    }
}

// WithStartTime sets a custom start time
func WithStartTime(t time.Time) SpanOption {
    return func(o *spanOptions) {
        o.startTime = t
    }
}

// StartSpan creates a new span as a child of any span in the context.
// If no parent span exists, this becomes a root span with a new trace.
func (t *Tracer) StartSpan(ctx context.Context, name string, opts ...SpanOption) (context.Context, *Span) {
    t.spansCreated.Add(1)

    // Apply options
    options := &spanOptions{
        kind:      SpanKindInternal,
        startTime: time.Now(),
    }
    for _, opt := range opts {
        opt(options)
    }

    // Determine trace context
    var traceID TraceID
    var parentSpanID SpanID
    var sampled bool

    if parent := SpanFromContext(ctx); parent != nil {
        // Continue existing trace
        traceID = parent.TraceID
        parentSpanID = parent.SpanID
        sampled = parent.sampled
    } else if spanCtx := SpanContextFromContext(ctx); spanCtx != nil {
        // Context from propagation (incoming request)
        traceID = spanCtx.TraceID
        parentSpanID = spanCtx.SpanID
        sampled = spanCtx.Sampled
    } else {
        // New trace - make sampling decision
        traceID = NewTraceID()
        sampled = t.sampler.ShouldSample(traceID, name)
    }

    if sampled {
        t.spansSampled.Add(1)
    }

    // Create span
    span := &Span{
        TraceID:      traceID,
        SpanID:       NewSpanID(),
        ParentSpanID: parentSpanID,
        Name:         name,
        ServiceName:  t.serviceName,
        Kind:         options.kind,
        StartTime:    options.startTime,
        Attributes:   make(map[string]string),
        tracer:       t,
        sampled:      sampled,
    }

    // Add default attributes
    span.Attributes["service.name"] = t.serviceName
    if t.serviceVersion != "" {
        span.Attributes["service.version"] = t.serviceVersion
    }
    if t.environment != "" {
        span.Attributes["deployment.environment"] = t.environment
    }
    span.Attributes["span.kind"] = options.kind.String()

    // Add custom attributes
    for k, v := range options.attributes {
        span.Attributes[k] = v
    }

    // Add links
    span.Links = options.links

    return ContextWithSpan(ctx, span), span
}

// Context key for storing spans
type spanContextKey struct{}

// ContextWithSpan returns a context containing the span
func ContextWithSpan(ctx context.Context, span *Span) context.Context {
    return context.WithValue(ctx, spanContextKey{}, span)
}

// SpanFromContext retrieves a span from the context
func SpanFromContext(ctx context.Context) *Span {
    if span, ok := ctx.Value(spanContextKey{}).(*Span); ok {
        return span
    }
    return nil
}

// SpanContext contains trace context for propagation
type SpanContext struct {
    TraceID    TraceID
    SpanID     SpanID
    Sampled    bool
    TraceState string // W3C tracestate header value
}

// Context key for span context (from propagation)
type spanContextCtxKey struct{}

// ContextWithSpanContext returns a context containing span context
func ContextWithSpanContext(ctx context.Context, sc *SpanContext) context.Context {
    return context.WithValue(ctx, spanContextCtxKey{}, sc)
}

// SpanContextFromContext retrieves span context from context
func SpanContextFromContext(ctx context.Context) *SpanContext {
    if sc, ok := ctx.Value(spanContextCtxKey{}).(*SpanContext); ok {
        return sc
    }
    return nil
}
```

### Context Propagation: W3C Trace Context

Propagation allows traces to flow across service boundaries. W3C Trace Context is the industry standard.

```go
// Propagator handles injecting and extracting trace context
type Propagator interface {
    // Inject adds trace context to a carrier (e.g., HTTP headers)
    Inject(ctx context.Context, carrier Carrier)

    // Extract retrieves trace context from a carrier
    Extract(ctx context.Context, carrier Carrier) context.Context
}

// Carrier is the interface for accessing trace context in transport
type Carrier interface {
    Get(key string) string
    Set(key, value string)
    Keys() []string
}

// HTTPHeaderCarrier adapts http.Header to Carrier interface
type HTTPHeaderCarrier http.Header

func (c HTTPHeaderCarrier) Get(key string) string {
    return http.Header(c).Get(key)
}

func (c HTTPHeaderCarrier) Set(key, value string) {
    http.Header(c).Set(key, value)
}

func (c HTTPHeaderCarrier) Keys() []string {
    keys := make([]string, 0, len(c))
    for k := range c {
        keys = append(keys, k)
    }
    return keys
}

// W3C Trace Context header names
const (
    TraceparentHeader = "traceparent"
    TracestateHeader  = "tracestate"
)

// W3CTraceContextPropagator implements W3C Trace Context standard.
// Format: version-traceid-parentid-flags
// Example: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
type W3CTraceContextPropagator struct{}

// NewW3CTraceContextPropagator creates a W3C Trace Context propagator
func NewW3CTraceContextPropagator() *W3CTraceContextPropagator {
    return &W3CTraceContextPropagator{}
}

// Inject adds trace context to the carrier
func (p *W3CTraceContextPropagator) Inject(ctx context.Context, carrier Carrier) {
    span := SpanFromContext(ctx)
    if span == nil {
        return
    }

    // Build traceparent header
    // Format: version-traceid-spanid-flags
    flags := byte(0x00)
    if span.sampled {
        flags = 0x01 // sampled flag
    }

    traceparent := fmt.Sprintf("00-%s-%s-%02x",
        span.TraceID,
        span.SpanID,
        flags,
    )
    carrier.Set(TraceparentHeader, traceparent)

    // Optionally add tracestate for vendor-specific data
    // Format: key1=value1,key2=value2
    if span.tracer != nil && span.tracer.serviceName != "" {
        tracestate := fmt.Sprintf("service=%s", span.tracer.serviceName)
        carrier.Set(TracestateHeader, tracestate)
    }
}

// Extract retrieves trace context from the carrier
func (p *W3CTraceContextPropagator) Extract(ctx context.Context, carrier Carrier) context.Context {
    traceparent := carrier.Get(TraceparentHeader)
    if traceparent == "" {
        return ctx
    }

    // Parse traceparent: 00-traceid-spanid-flags
    // Example: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
    parts := splitByDash(traceparent)
    if len(parts) != 4 {
        return ctx // Invalid format
    }

    version := parts[0]
    if version != "00" {
        // Unknown version, but we should still try to parse
        // Future versions should be backwards compatible
    }

    traceID := TraceID(parts[1])
    spanID := SpanID(parts[2])
    flags := parseFlags(parts[3])

    // Validate lengths
    if len(traceID) != 32 || len(spanID) != 16 {
        return ctx // Invalid IDs
    }

    // Check for all-zero IDs (invalid)
    if traceID == "00000000000000000000000000000000" {
        return ctx
    }

    spanCtx := &SpanContext{
        TraceID: traceID,
        SpanID:  spanID,
        Sampled: (flags & 0x01) == 0x01,
    }

    // Parse tracestate if present
    if tracestate := carrier.Get(TracestateHeader); tracestate != "" {
        spanCtx.TraceState = tracestate
    }

    return ContextWithSpanContext(ctx, spanCtx)
}

func splitByDash(s string) []string {
    var parts []string
    var current string
    for _, c := range s {
        if c == '-' {
            parts = append(parts, current)
            current = ""
        } else {
            current += string(c)
        }
    }
    parts = append(parts, current)
    return parts
}

func parseFlags(s string) byte {
    if len(s) < 2 {
        return 0
    }
    b, err := hex.DecodeString(s[:2])
    if err != nil || len(b) == 0 {
        return 0
    }
    return b[0]
}

// B3Propagator implements Zipkin B3 propagation.
// Supports both single-header and multi-header formats.
type B3Propagator struct {
    singleHeader bool
}

// NewB3Propagator creates a B3 propagator
func NewB3Propagator(singleHeader bool) *B3Propagator {
    return &B3Propagator{singleHeader: singleHeader}
}

func (p *B3Propagator) Inject(ctx context.Context, carrier Carrier) {
    span := SpanFromContext(ctx)
    if span == nil {
        return
    }

    if p.singleHeader {
        // Single header format: {traceid}-{spanid}-{sampling}-{parentspanid}
        sampled := "0"
        if span.sampled {
            sampled = "1"
        }
        b3 := fmt.Sprintf("%s-%s-%s", span.TraceID, span.SpanID, sampled)
        if span.ParentSpanID != "" {
            b3 += fmt.Sprintf("-%s", span.ParentSpanID)
        }
        carrier.Set("b3", b3)
    } else {
        // Multi-header format
        carrier.Set("X-B3-TraceId", string(span.TraceID))
        carrier.Set("X-B3-SpanId", string(span.SpanID))
        if span.sampled {
            carrier.Set("X-B3-Sampled", "1")
        } else {
            carrier.Set("X-B3-Sampled", "0")
        }
        if span.ParentSpanID != "" {
            carrier.Set("X-B3-ParentSpanId", string(span.ParentSpanID))
        }
    }
}

func (p *B3Propagator) Extract(ctx context.Context, carrier Carrier) context.Context {
    var traceID, spanID string
    var sampled bool

    if p.singleHeader {
        b3 := carrier.Get("b3")
        if b3 == "" {
            return ctx
        }
        // Parse: traceid-spanid-sampling[-parentspanid]
        parts := splitByDash(b3)
        if len(parts) < 3 {
            return ctx
        }
        traceID = parts[0]
        spanID = parts[1]
        sampled = parts[2] == "1"
    } else {
        traceID = carrier.Get("X-B3-TraceId")
        spanID = carrier.Get("X-B3-SpanId")
        sampled = carrier.Get("X-B3-Sampled") == "1"
    }

    if traceID == "" || spanID == "" {
        return ctx
    }

    return ContextWithSpanContext(ctx, &SpanContext{
        TraceID: TraceID(traceID),
        SpanID:  SpanID(spanID),
        Sampled: sampled,
    })
}

// CompositePropagator combines multiple propagators.
// It injects/extracts using all propagators, useful for interoperability.
type CompositePropagator struct {
    propagators []Propagator
}

// NewCompositePropagator creates a propagator that uses multiple formats
func NewCompositePropagator(propagators ...Propagator) *CompositePropagator {
    return &CompositePropagator{propagators: propagators}
}

func (p *CompositePropagator) Inject(ctx context.Context, carrier Carrier) {
    for _, prop := range p.propagators {
        prop.Inject(ctx, carrier)
    }
}

func (p *CompositePropagator) Extract(ctx context.Context, carrier Carrier) context.Context {
    for _, prop := range p.propagators {
        ctx = prop.Extract(ctx, carrier)
        // If we found context, stop
        if SpanContextFromContext(ctx) != nil {
            break
        }
    }
    return ctx
}
```

### Sampling Strategies

Sampling determines which traces to collect. At high throughput, sampling 100% is neither necessary nor practical.

```go
// Sampler decides whether to record a trace
type Sampler interface {
    // ShouldSample returns true if trace should be recorded
    ShouldSample(traceID TraceID, operationName string) bool

    // Description returns a human-readable description
    Description() string
}

// AlwaysOnSampler samples every trace
type AlwaysOnSampler struct{}

func AlwaysSample() Sampler {
    return &AlwaysOnSampler{}
}

func (s *AlwaysOnSampler) ShouldSample(traceID TraceID, _ string) bool {
    return true
}

func (s *AlwaysOnSampler) Description() string {
    return "AlwaysOnSampler"
}

// AlwaysOffSampler never samples
type AlwaysOffSampler struct{}

func NeverSample() Sampler {
    return &AlwaysOffSampler{}
}

func (s *AlwaysOffSampler) ShouldSample(traceID TraceID, _ string) bool {
    return false
}

func (s *AlwaysOffSampler) Description() string {
    return "AlwaysOffSampler"
}

// ProbabilisticSampler samples based on a probability.
// Uses trace ID hash for deterministic sampling (all spans in a trace
// get the same decision across all services).
type ProbabilisticSampler struct {
    probability float64
    threshold   uint64
}

// NewProbabilisticSampler creates a sampler with given probability (0.0-1.0)
func NewProbabilisticSampler(probability float64) Sampler {
    if probability <= 0 {
        return NeverSample()
    }
    if probability >= 1 {
        return AlwaysSample()
    }

    return &ProbabilisticSampler{
        probability: probability,
        // Calculate threshold: trace IDs below this value are sampled
        threshold: uint64(probability * float64(^uint64(0))),
    }
}

func (s *ProbabilisticSampler) ShouldSample(traceID TraceID, _ string) bool {
    // Hash trace ID for deterministic sampling
    h := fnv.New64a()
    h.Write([]byte(traceID))
    return h.Sum64() < s.threshold
}

func (s *ProbabilisticSampler) Description() string {
    return fmt.Sprintf("ProbabilisticSampler{probability=%.4f}", s.probability)
}

// RateLimitingSampler limits to a maximum traces per second.
// Useful for cost control while ensuring some traces are always collected.
type RateLimitingSampler struct {
    maxTracesPerSecond float64
    tokens             float64
    lastRefill         time.Time
    mu                 sync.Mutex
}

// NewRateLimitingSampler creates a sampler that limits traces per second
func NewRateLimitingSampler(maxTracesPerSecond float64) Sampler {
    return &RateLimitingSampler{
        maxTracesPerSecond: maxTracesPerSecond,
        tokens:             maxTracesPerSecond,
        lastRefill:         time.Now(),
    }
}

func (s *RateLimitingSampler) ShouldSample(traceID TraceID, _ string) bool {
    s.mu.Lock()
    defer s.mu.Unlock()

    // Refill tokens based on elapsed time
    now := time.Now()
    elapsed := now.Sub(s.lastRefill).Seconds()
    s.tokens += elapsed * s.maxTracesPerSecond
    if s.tokens > s.maxTracesPerSecond {
        s.tokens = s.maxTracesPerSecond // Cap at max
    }
    s.lastRefill = now

    // Try to consume a token
    if s.tokens >= 1.0 {
        s.tokens -= 1.0
        return true
    }
    return false
}

func (s *RateLimitingSampler) Description() string {
    return fmt.Sprintf("RateLimitingSampler{maxTracesPerSecond=%.2f}", s.maxTracesPerSecond)
}

// AdaptiveSampler adjusts sampling rate based on throughput.
// Targets a specific number of samples per second, regardless of traffic.
type AdaptiveSampler struct {
    targetSamplesPerSecond float64
    minProbability         float64
    maxProbability         float64

    currentProbability float64
    windowCount        int64
    windowStart        time.Time
    windowDuration     time.Duration

    mu sync.Mutex
}

// NewAdaptiveSampler creates a sampler that adjusts to maintain target rate
func NewAdaptiveSampler(targetSamplesPerSecond, minProb, maxProb float64) Sampler {
    return &AdaptiveSampler{
        targetSamplesPerSecond: targetSamplesPerSecond,
        minProbability:         minProb,
        maxProbability:         maxProb,
        currentProbability:     maxProb,
        windowStart:            time.Now(),
        windowDuration:         time.Second,
    }
}

func (s *AdaptiveSampler) ShouldSample(traceID TraceID, _ string) bool {
    s.mu.Lock()
    defer s.mu.Unlock()

    s.windowCount++

    // Check if window expired
    if time.Since(s.windowStart) >= s.windowDuration {
        // Calculate new probability based on observed rate
        observedRate := float64(s.windowCount)
        if observedRate > 0 {
            desiredProbability := s.targetSamplesPerSecond / observedRate

            // Smooth adjustment (exponential moving average)
            s.currentProbability = 0.7*s.currentProbability + 0.3*desiredProbability

            // Clamp to bounds
            if s.currentProbability < s.minProbability {
                s.currentProbability = s.minProbability
            }
            if s.currentProbability > s.maxProbability {
                s.currentProbability = s.maxProbability
            }
        }

        // Reset window
        s.windowCount = 0
        s.windowStart = time.Now()
    }

    // Apply current probability using deterministic hash
    h := fnv.New64a()
    h.Write([]byte(traceID))
    threshold := uint64(s.currentProbability * float64(^uint64(0)))
    return h.Sum64() < threshold
}

func (s *AdaptiveSampler) Description() string {
    s.mu.Lock()
    prob := s.currentProbability
    s.mu.Unlock()
    return fmt.Sprintf("AdaptiveSampler{target=%.0f/s, current=%.4f}",
        s.targetSamplesPerSecond, prob)
}

// ParentBasedSampler respects the parent's sampling decision.
// If parent is sampled, child is sampled. For root spans, uses fallback sampler.
type ParentBasedSampler struct {
    rootSampler Sampler
}

// NewParentBasedSampler creates a sampler that follows parent's decision
func NewParentBasedSampler(rootSampler Sampler) Sampler {
    return &ParentBasedSampler{rootSampler: rootSampler}
}

func (s *ParentBasedSampler) ShouldSample(traceID TraceID, operationName string) bool {
    // Note: In practice, this would check parent's sampling decision from context
    // For root spans (no parent), use the root sampler
    return s.rootSampler.ShouldSample(traceID, operationName)
}

func (s *ParentBasedSampler) Description() string {
    return fmt.Sprintf("ParentBasedSampler{root=%s}", s.rootSampler.Description())
}
```

### Span Exporters

Exporters send completed spans to tracing backends for storage and analysis.

```go
// SpanExporter sends spans to a tracing backend
type SpanExporter interface {
    Export(span *Span) error
    ExportBatch(spans []*Span) error
    Shutdown(ctx context.Context) error
}

// ConsoleExporter prints spans to stdout (useful for development)
type ConsoleExporter struct {
    pretty bool
}

func NewConsoleExporter(pretty bool) *ConsoleExporter {
    return &ConsoleExporter{pretty: pretty}
}

func (e *ConsoleExporter) Export(span *Span) error {
    output := fmt.Sprintf("[TRACE] %s | %s | %s | %v\n",
        span.TraceID,
        span.Name,
        span.Status,
        span.Duration(),
    )
    fmt.Print(output)
    return nil
}

func (e *ConsoleExporter) ExportBatch(spans []*Span) error {
    for _, span := range spans {
        if err := e.Export(span); err != nil {
            return err
        }
    }
    return nil
}

func (e *ConsoleExporter) Shutdown(ctx context.Context) error {
    return nil
}

// BatchExporter batches spans before export for efficiency.
// It reduces network calls by grouping spans together.
type BatchExporter struct {
    inner         SpanExporter
    batchSize     int
    flushInterval time.Duration
    maxQueueSize  int

    queue  []*Span
    mu     sync.Mutex
    stopCh chan struct{}
    doneCh chan struct{}
}

// NewBatchExporter creates a batching exporter
func NewBatchExporter(inner SpanExporter, batchSize int, flushInterval time.Duration) *BatchExporter {
    e := &BatchExporter{
        inner:         inner,
        batchSize:     batchSize,
        flushInterval: flushInterval,
        maxQueueSize:  batchSize * 10,
        queue:         make([]*Span, 0, batchSize),
        stopCh:        make(chan struct{}),
        doneCh:        make(chan struct{}),
    }

    go e.flushLoop()

    return e
}

func (e *BatchExporter) Export(span *Span) error {
    e.mu.Lock()
    defer e.mu.Unlock()

    // Drop oldest if queue full
    if len(e.queue) >= e.maxQueueSize {
        e.queue = e.queue[1:]
    }

    e.queue = append(e.queue, span)

    // Flush if batch full
    if len(e.queue) >= e.batchSize {
        batch := e.queue
        e.queue = make([]*Span, 0, e.batchSize)
        go e.inner.ExportBatch(batch)
    }

    return nil
}

func (e *BatchExporter) ExportBatch(spans []*Span) error {
    for _, span := range spans {
        if err := e.Export(span); err != nil {
            return err
        }
    }
    return nil
}

func (e *BatchExporter) flushLoop() {
    defer close(e.doneCh)

    ticker := time.NewTicker(e.flushInterval)
    defer ticker.Stop()

    for {
        select {
        case <-ticker.C:
            e.flush()
        case <-e.stopCh:
            e.flush() // Final flush
            return
        }
    }
}

func (e *BatchExporter) flush() {
    e.mu.Lock()
    if len(e.queue) == 0 {
        e.mu.Unlock()
        return
    }
    batch := e.queue
    e.queue = make([]*Span, 0, e.batchSize)
    e.mu.Unlock()

    e.inner.ExportBatch(batch)
}

func (e *BatchExporter) Shutdown(ctx context.Context) error {
    close(e.stopCh)

    select {
    case <-e.doneCh:
        return e.inner.Shutdown(ctx)
    case <-ctx.Done():
        return ctx.Err()
    }
}

// OTLPExporter exports spans using OpenTelemetry Protocol.
// OTLP is the standard protocol for OpenTelemetry backends.
type OTLPExporter struct {
    endpoint string
    headers  map[string]string
    client   *http.Client
}

// NewOTLPExporter creates an OTLP exporter
func NewOTLPExporter(endpoint string, headers map[string]string) *OTLPExporter {
    return &OTLPExporter{
        endpoint: endpoint,
        headers:  headers,
        client: &http.Client{
            Timeout: 10 * time.Second,
        },
    }
}

func (e *OTLPExporter) Export(span *Span) error {
    return e.ExportBatch([]*Span{span})
}

func (e *OTLPExporter) ExportBatch(spans []*Span) error {
    if len(spans) == 0 {
        return nil
    }

    // Convert to OTLP format
    payload := e.convertToOTLP(spans)

    data, err := json.Marshal(payload)
    if err != nil {
        return fmt.Errorf("failed to marshal spans: %w", err)
    }

    req, err := http.NewRequest("POST", e.endpoint, bytes.NewReader(data))
    if err != nil {
        return fmt.Errorf("failed to create request: %w", err)
    }

    req.Header.Set("Content-Type", "application/json")
    for k, v := range e.headers {
        req.Header.Set(k, v)
    }

    resp, err := e.client.Do(req)
    if err != nil {
        return fmt.Errorf("failed to send spans: %w", err)
    }
    defer resp.Body.Close()

    if resp.StatusCode >= 400 {
        body, _ := io.ReadAll(resp.Body)
        return fmt.Errorf("export failed with status %d: %s", resp.StatusCode, string(body))
    }

    return nil
}

func (e *OTLPExporter) convertToOTLP(spans []*Span) map[string]interface{} {
    // Group spans by service
    resourceSpans := make(map[string][]map[string]interface{})

    for _, span := range spans {
        otlpSpan := map[string]interface{}{
            "traceId":           string(span.TraceID),
            "spanId":            string(span.SpanID),
            "parentSpanId":      string(span.ParentSpanID),
            "name":              span.Name,
            "kind":              span.Kind + 1, // OTLP uses 1-based enum
            "startTimeUnixNano": span.StartTime.UnixNano(),
            "endTimeUnixNano":   span.EndTime.UnixNano(),
            "attributes":        convertAttributes(span.Attributes),
            "status": map[string]interface{}{
                "code":    span.Status,
                "message": span.StatusMessage,
            },
        }

        // Add events
        if len(span.Events) > 0 {
            events := make([]map[string]interface{}, len(span.Events))
            for i, event := range span.Events {
                events[i] = map[string]interface{}{
                    "name":              event.Name,
                    "timeUnixNano":      event.Timestamp.UnixNano(),
                    "attributes":        convertAttributes(event.Attributes),
                }
            }
            otlpSpan["events"] = events
        }

        resourceSpans[span.ServiceName] = append(resourceSpans[span.ServiceName], otlpSpan)
    }

    // Build OTLP structure
    var resources []map[string]interface{}
    for serviceName, spans := range resourceSpans {
        resources = append(resources, map[string]interface{}{
            "resource": map[string]interface{}{
                "attributes": []map[string]interface{}{
                    {"key": "service.name", "value": map[string]string{"stringValue": serviceName}},
                },
            },
            "scopeSpans": []map[string]interface{}{
                {
                    "scope": map[string]interface{}{
                        "name":    "tracing",
                        "version": "1.0.0",
                    },
                    "spans": spans,
                },
            },
        })
    }

    return map[string]interface{}{
        "resourceSpans": resources,
    }
}

func convertAttributes(attrs map[string]string) []map[string]interface{} {
    result := make([]map[string]interface{}, 0, len(attrs))
    for k, v := range attrs {
        result = append(result, map[string]interface{}{
            "key":   k,
            "value": map[string]string{"stringValue": v},
        })
    }
    return result
}

func (e *OTLPExporter) Shutdown(ctx context.Context) error {
    return nil
}
```

### HTTP and Database Instrumentation

Auto-instrumentation wrappers for common components.

```go
// TracingMiddleware adds tracing to HTTP handlers
func TracingMiddleware(tracer *Tracer) func(http.Handler) http.Handler {
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            // Extract trace context from incoming headers
            ctx := tracer.propagator.Extract(r.Context(), HTTPHeaderCarrier(r.Header))

            // Start server span
            operationName := fmt.Sprintf("%s %s", r.Method, r.URL.Path)
            ctx, span := tracer.StartSpan(ctx, operationName,
                WithSpanKind(SpanKindServer),
                WithAttributes(map[string]string{
                    "http.method":       r.Method,
                    "http.url":          r.URL.String(),
                    "http.host":         r.Host,
                    "http.scheme":       r.URL.Scheme,
                    "http.target":       r.URL.RequestURI(),
                    "http.user_agent":   r.UserAgent(),
                    "http.client_ip":    r.RemoteAddr,
                    "http.request_content_length": fmt.Sprintf("%d", r.ContentLength),
                }),
            )
            defer span.End()

            // Wrap response writer to capture status code
            wrapped := &responseWriter{ResponseWriter: w, statusCode: 200}

            // Handle request
            next.ServeHTTP(wrapped, r.WithContext(ctx))

            // Record response info
            span.SetAttribute("http.status_code", fmt.Sprintf("%d", wrapped.statusCode))
            span.SetAttribute("http.response_content_length", fmt.Sprintf("%d", wrapped.bytesWritten))

            if wrapped.statusCode >= 400 {
                span.SetStatus(SpanStatusError, fmt.Sprintf("HTTP %d", wrapped.statusCode))
            } else {
                span.SetStatus(SpanStatusOK, "")
            }
        })
    }
}

type responseWriter struct {
    http.ResponseWriter
    statusCode   int
    bytesWritten int64
}

func (w *responseWriter) WriteHeader(code int) {
    w.statusCode = code
    w.ResponseWriter.WriteHeader(code)
}

func (w *responseWriter) Write(b []byte) (int, error) {
    n, err := w.ResponseWriter.Write(b)
    w.bytesWritten += int64(n)
    return n, err
}

// TracingHTTPClient wraps http.Client with tracing
type TracingHTTPClient struct {
    client     *http.Client
    tracer     *Tracer
}

func NewTracingHTTPClient(tracer *Tracer, client *http.Client) *TracingHTTPClient {
    if client == nil {
        client = &http.Client{Timeout: 30 * time.Second}
    }
    return &TracingHTTPClient{
        client: client,
        tracer: tracer,
    }
}

func (c *TracingHTTPClient) Do(ctx context.Context, req *http.Request) (*http.Response, error) {
    // Start client span
    operationName := fmt.Sprintf("%s %s", req.Method, req.URL.Host)
    ctx, span := c.tracer.StartSpan(ctx, operationName,
        WithSpanKind(SpanKindClient),
        WithAttributes(map[string]string{
            "http.method": req.Method,
            "http.url":    req.URL.String(),
            "http.host":   req.URL.Host,
            "net.peer.name": req.URL.Hostname(),
            "net.peer.port": req.URL.Port(),
        }),
    )
    defer span.End()

    // Inject trace context into outgoing headers
    c.tracer.propagator.Inject(ctx, HTTPHeaderCarrier(req.Header))

    // Make request
    resp, err := c.client.Do(req.WithContext(ctx))

    if err != nil {
        span.RecordError(err)
        return nil, err
    }

    // Record response
    span.SetAttribute("http.status_code", fmt.Sprintf("%d", resp.StatusCode))

    if resp.StatusCode >= 400 {
        span.SetStatus(SpanStatusError, fmt.Sprintf("HTTP %d", resp.StatusCode))
    } else {
        span.SetStatus(SpanStatusOK, "")
    }

    return resp, nil
}

// TracingDB wraps database operations with tracing
type TracingDB struct {
    db     *sql.DB
    tracer *Tracer
    dbName string
}

func NewTracingDB(db *sql.DB, tracer *Tracer, dbName string) *TracingDB {
    return &TracingDB{
        db:     db,
        tracer: tracer,
        dbName: dbName,
    }
}

func (t *TracingDB) QueryContext(ctx context.Context, query string, args ...interface{}) (*sql.Rows, error) {
    ctx, span := t.tracer.StartSpan(ctx, "db.query",
        WithSpanKind(SpanKindClient),
        WithAttributes(map[string]string{
            "db.system":    "postgresql", // or mysql, etc.
            "db.name":      t.dbName,
            "db.statement": sanitizeQuery(query),
            "db.operation": extractOperation(query),
        }),
    )
    defer span.End()

    rows, err := t.db.QueryContext(ctx, query, args...)
    if err != nil {
        span.RecordError(err)
        return nil, err
    }

    span.SetStatus(SpanStatusOK, "")
    return rows, nil
}

func (t *TracingDB) ExecContext(ctx context.Context, query string, args ...interface{}) (sql.Result, error) {
    ctx, span := t.tracer.StartSpan(ctx, "db.exec",
        WithSpanKind(SpanKindClient),
        WithAttributes(map[string]string{
            "db.system":    "postgresql",
            "db.name":      t.dbName,
            "db.statement": sanitizeQuery(query),
            "db.operation": extractOperation(query),
        }),
    )
    defer span.End()

    result, err := t.db.ExecContext(ctx, query, args...)
    if err != nil {
        span.RecordError(err)
        return nil, err
    }

    span.SetStatus(SpanStatusOK, "")
    if rowsAffected, err := result.RowsAffected(); err == nil {
        span.SetAttribute("db.rows_affected", fmt.Sprintf("%d", rowsAffected))
    }

    return result, nil
}

// sanitizeQuery removes sensitive data from SQL queries
func sanitizeQuery(query string) string {
    // Truncate long queries
    if len(query) > 200 {
        return query[:200] + "..."
    }
    // In production, also remove literals: "WHERE id = 123" → "WHERE id = ?"
    return query
}

// extractOperation gets the SQL operation type
func extractOperation(query string) string {
    query = strings.TrimSpace(strings.ToUpper(query))
    if strings.HasPrefix(query, "SELECT") {
        return "SELECT"
    }
    if strings.HasPrefix(query, "INSERT") {
        return "INSERT"
    }
    if strings.HasPrefix(query, "UPDATE") {
        return "UPDATE"
    }
    if strings.HasPrefix(query, "DELETE") {
        return "DELETE"
    }
    return "OTHER"
}
```

---

## 🏗️ Architecture

### Trace Collection Pipeline

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         Trace Collection Pipeline                            │
└─────────────────────────────────────────────────────────────────────────────┘

    Service A               Service B               Service C
   ┌─────────┐             ┌─────────┐             ┌─────────┐
   │   App   │────────────►│   App   │────────────►│   App   │
   └────┬────┘             └────┬────┘             └────┬────┘
        │                       │                       │
        │ Spans                 │ Spans                 │ Spans
        ▼                       ▼                       ▼
   ┌─────────┐             ┌─────────┐             ┌─────────┐
   │ Tracer  │             │ Tracer  │             │ Tracer  │
   │ Library │             │ Library │             │ Library │
   └────┬────┘             └────┬────┘             └────┬────┘
        │                       │                       │
        │ Batch                 │ Batch                 │ Batch
        ▼                       ▼                       ▼
   ┌─────────────────────────────────────────────────────────┐
   │                   Collector / Agent                      │
   │    (Aggregation, Sampling, Enrichment, Routing)         │
   └─────────────────────────────┬───────────────────────────┘
                                 │
                                 │ OTLP/Jaeger/Zipkin
                                 ▼
   ┌─────────────────────────────────────────────────────────┐
   │                    Tracing Backend                       │
   │                                                          │
   │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │
   │  │  Ingest     │  │   Storage   │  │   Query/UI      │  │
   │  │  Pipeline   │──►│ (Time Series│──►│   (Jaeger,     │  │
   │  │             │  │  Database)  │  │   Tempo, etc.)  │  │
   │  └─────────────┘  └─────────────┘  └─────────────────┘  │
   └─────────────────────────────────────────────────────────┘
```

### Trace Context Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    Request: User places order                                │
│                    Trace ID: abc123                                          │
└─────────────────────────────────────────────────────────────────────────────┘

1. Request arrives at API Gateway
   ┌─────────────────────────────────────────────────┐
   │  Headers: (no trace headers - new trace)        │
   │                                                 │
   │  Creates: traceparent: 00-abc123-span1-01       │
   │                                                 │
   │  Span: span1                                    │
   │  Name: "HTTP POST /orders"                      │
   │  Kind: server                                   │
   │  Parent: (none - root span)                     │
   └─────────────────────────────────────────────────┘
                          │
                          │ HTTP call with traceparent header
                          ▼
2. Order Service receives request
   ┌─────────────────────────────────────────────────┐
   │  Headers: traceparent: 00-abc123-span1-01       │
   │                                                 │
   │  Extracts: trace_id=abc123, parent_span=span1   │
   │  Creates: traceparent: 00-abc123-span2-01       │
   │                                                 │
   │  Span: span2                                    │
   │  Name: "ProcessOrder"                           │
   │  Kind: server                                   │
   │  Parent: span1                                  │
   └─────────────────────────────────────────────────┘
                          │
          ┌───────────────┴───────────────┐
          │                               │
          ▼                               ▼
3a. Payment Service              3b. Inventory Service
   ┌─────────────────────┐          ┌─────────────────────┐
   │  Span: span3        │          │  Span: span4        │
   │  Parent: span2      │          │  Parent: span2      │
   │  Name: "ChargeCard" │          │  Name: "ReserveStock│
   └─────────────────────┘          └─────────────────────┘
                                               │
                                               ▼
                                    4. Database Query
                                       ┌─────────────────────┐
                                       │  Span: span5        │
                                       │  Parent: span4      │
                                       │  Name: "SELECT..."  │
                                       └─────────────────────┘

Resulting Trace Structure:

span1 (API Gateway)      ═══════════════════════════════════════
  └─ span2 (Order)         ═══════════════════════════════════
       ├─ span3 (Payment)    ═══════════════
       └─ span4 (Inventory)        ══════════════════
            └─ span5 (DB)                ════════

Timeline: 0ms                                              200ms
```

### Sampling Decision Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Sampling Decision Flow                                │
└─────────────────────────────────────────────────────────────────────────────┘

            Request arrives
                  │
                  ▼
        ┌─────────────────────┐
        │ Check for existing  │
        │ trace context       │
        └──────────┬──────────┘
                   │
       ┌───────────┴───────────┐
       │                       │
       ▼                       ▼
Has context?              No context
(child span)              (root span)
       │                       │
       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐
│ Honor parent's  │    │ Apply sampler   │
│ decision        │    │                 │
│                 │    │ ┌─────────────┐ │
│ sampled=true?   │    │ │Probabilistic│ │
│  → sample       │    │ │    10%      │ │
│ sampled=false?  │    │ └─────────────┘ │
│  → don't sample │    │       OR        │
└─────────────────┘    │ ┌─────────────┐ │
                       │ │Rate Limiting│ │
                       │ │  100/sec    │ │
                       │ └─────────────┘ │
                       │       OR        │
                       │ ┌─────────────┐ │
                       │ │  Adaptive   │ │
                       │ │ target 1000 │ │
                       │ └─────────────┘ │
                       └────────┬────────┘
                                │
                                ▼
                      ┌─────────────────┐
                      │ Sample decision │
                      │ is deterministic│
                      │ based on trace  │
                      │ ID hash         │
                      └────────┬────────┘
                               │
           ┌───────────────────┴───────────────────┐
           │                                       │
           ▼                                       ▼
    ┌─────────────┐                        ┌─────────────┐
    │  Sampled    │                        │Not Sampled  │
    │             │                        │             │
    │ • Create    │                        │ • Create    │
    │   real span │                        │   noop span │
    │ • Export to │                        │ • No export │
    │   backend   │                        │ • Still     │
    │ • Set flag  │                        │   propagate │
    │   sampled=1 │                        │   sampled=0 │
    └─────────────┘                        └─────────────┘
```

---

## ⚖️ Tradeoffs

### Sampling Strategies Compared

| Strategy | Use Case | Pros | Cons |
|----------|----------|------|------|
| **Always On** | Development, low traffic | Complete visibility | High cost, storage |
| **Probabilistic** | General production | Predictable, simple | May miss rare errors |
| **Rate Limiting** | Cost control | Fixed budget | Bursty traffic loses traces |
| **Adaptive** | Variable traffic | Self-adjusting | More complex |
| **Parent-Based** | Microservices | Consistent traces | Depends on root decision |

### Tracing Backends Compared

| Backend | Deployment | Storage | Query | Cost Model |
|---------|------------|---------|-------|------------|
| **Jaeger** | Self-hosted | Cassandra/ES | Good | Infrastructure |
| **Zipkin** | Self-hosted | MySQL/Cassandra | Basic | Infrastructure |
| **Tempo** | Self-hosted | Object storage | Good | Storage only |
| **Datadog** | SaaS | Managed | Excellent | Per span |
| **Honeycomb** | SaaS | Managed | Excellent | Per event |
| **X-Ray** | AWS managed | DynamoDB | AWS-focused | Per trace |

### Context Propagation Formats

| Format | Standard | Adoption | Features |
|--------|----------|----------|----------|
| **W3C Trace Context** | W3C | Highest | Standard, future-proof |
| **B3** | De facto | High (Zipkin) | Simple, multi-header |
| **Jaeger** | Uber | Medium | Baggage support |
| **X-Ray** | AWS | Medium | AWS ecosystem |

---

## 📝 Summary

Distributed tracing provides the "stack trace" for distributed systems:

1. **Traces** represent complete request journeys across services
2. **Spans** capture individual operations with timing and metadata
3. **Context propagation** links spans across service boundaries
4. **Sampling** balances visibility with cost at scale
5. **Exporters** send data to backends for storage and analysis

Key implementation points:
- Use W3C Trace Context for maximum interoperability
- Apply sampling deterministically using trace ID hash
- Batch exports to reduce overhead
- Instrument at framework level for automatic coverage
- Add business context through span attributes

---

## ❓ Questions to Think About

### 1. How does deterministic sampling ensure all spans in a trace are either sampled or not?

Deterministic sampling uses the **trace ID hash** to make sampling decisions, not random number generation. Since the trace ID is shared across all spans in a trace:

```go
func (s *ProbabilisticSampler) ShouldSample(traceID TraceID, _ string) bool {
    h := fnv.New64a()
    h.Write([]byte(traceID))
    return h.Sum64() < s.threshold
}
```

**How it works:**
1. Root span generates trace ID: `abc123`
2. Service A hashes `abc123` → decides to sample
3. Service B receives trace ID `abc123` in headers
4. Service B hashes `abc123` → same hash → same decision
5. All 15 services in the trace get the same decision

**Without determinism:**
```
Service A: sample (random: 0.05 < 0.1)
Service B: don't sample (random: 0.15 > 0.1)
Service C: sample (random: 0.08 < 0.1)

Result: Broken trace with gaps
```

**With determinism:**
```
All services: hash("abc123") = 0.03
0.03 < 0.1 threshold → ALL sample

Result: Complete trace
```

This is why parent-based sampling exists child spans should honor the parent's decision, which was made deterministically.

### 2. What happens to trace context when a message goes through a queue (async processing)?

Message queues break the synchronous request-response model. The trace must be preserved across the async boundary.

**The challenge:**
```
Producer → [Queue] → Consumer
   ↓           ?          ↓
span-1     (delay)     span-2

How to link span-2 to span-1?
```

**Solution: Embed trace context in message headers**

```go
// Producer side
func (p *Producer) Send(ctx context.Context, topic string, message []byte) error {
    span := SpanFromContext(ctx)

    // Embed trace context in message headers
    headers := map[string]string{
        "traceparent": formatTraceparent(span),
    }

    return p.client.Publish(topic, message, headers)
}

// Consumer side
func (c *Consumer) Handle(msg *Message) error {
    // Extract trace context from message
    ctx := c.tracer.propagator.Extract(context.Background(),
        MessageHeaderCarrier(msg.Headers))

    // Start consumer span linked to producer
    ctx, span := c.tracer.StartSpan(ctx, "process-message",
        WithSpanKind(SpanKindConsumer),
    )
    defer span.End()

    // Process message
    return c.handler(ctx, msg.Body)
}
```

**Alternative: Span Links for batched processing**

When one consumer processes many messages from different traces:

```go
// Consumer receives batch of 100 messages from different traces
func (c *Consumer) HandleBatch(messages []*Message) error {
    // Create one span for batch processing
    ctx, span := c.tracer.StartSpan(context.Background(), "process-batch",
        WithSpanKind(SpanKindConsumer),
    )
    defer span.End()

    // Link to all source traces (but not as parent)
    for _, msg := range messages {
        spanCtx := extractContext(msg.Headers)
        span.AddLink(spanCtx.TraceID, spanCtx.SpanID, map[string]string{
            "messaging.message_id": msg.ID,
        })
    }

    // Process batch
    return c.processBatch(ctx, messages)
}
```

### 3. How do you debug a trace that's partially missing (some services didn't report)?

Partial traces happen due to: sampling inconsistency, export failures, clock skew, or uninstrumented services.

**Debugging approach:**

**1. Check sampling flags:**
```
traceparent: 00-abc123-span1-00
                             ^^
                             Sampled flag = 00 (not sampled)
```
If flag is `00`, downstream services may not sample.

**2. Look for gaps in span timeline:**
```
span1: 0-100ms
span2: 150-200ms  ← 50ms gap! What happened 100-150ms?

Possible causes:
- Uninstrumented service
- Export failure
- Network latency not captured
```

**3. Check span attributes for errors:**
```json
{
  "span_id": "span3",
  "attributes": {
    "error": "true",
    "error.message": "exporter connection refused"
  }
}
```

**4. Verify collector health:**
```bash
# Check OTEL collector metrics
curl localhost:8888/metrics | grep otelcol_exporter

otelcol_exporter_sent_spans{exporter="jaeger"} 15000
otelcol_exporter_failed_spans{exporter="jaeger"} 500  ← Export failures!
```

**5. Use trace ID to search logs:**
```bash
# Find all logs for this trace
grep "abc123" /var/log/services/*.log

# May reveal uninstrumented service activity
service-x.log: "Processing order abc123" ← No span, but log exists
```

**Prevention:**
- Use parent-based sampling for consistency
- Monitor exporter success rates
- Add fallback exporters
- Instrument all services, even partially

### 4. How do you handle high-cardinality attributes without exploding storage costs?

High-cardinality attributes (user IDs, request IDs, session IDs) can cause:
- Index explosion in backends
- Query performance degradation
- Massive storage costs

**Strategies:**

**1. Use baggage instead of span attributes:**
```go
// Don't do this (creates unique attribute values)
span.SetAttribute("user_id", "user-12345678")

// Do this (baggage doesn't affect indexing)
ctx = baggage.Set(ctx, "user_id", "user-12345678")
```

**2. Aggregate to lower cardinality:**
```go
// Instead of exact user ID
span.SetAttribute("user_id", userID)

// Use bucketed attribute
span.SetAttribute("user_tier", getUserTier(userID)) // "free", "pro", "enterprise"
span.SetAttribute("user_region", getUserRegion(userID)) // "us-east", "eu-west"
```

**3. Configure backend sampling by attribute:**
```yaml
# Honeycomb: sample high-cardinality traces differently
samplers:
  - name: user-traces
    rules:
      - field: user_id
        operator: exists
        sampleRate: 100  # 1% of user-tagged traces
```

**4. Use span links instead of attributes:**
```go
// Link to user's identity span instead of storing user_id everywhere
span.AddLink(userTraceID, userSpanID, nil)
```

**5. Post-process before storage:**
```go
// Exporter that redacts high-cardinality fields
func (e *RedactingExporter) Export(span *Span) error {
    // Remove high-cardinality attributes before export
    delete(span.Attributes, "request_id")
    delete(span.Attributes, "session_id")

    // Hash user_id for privacy
    if userID, ok := span.Attributes["user_id"]; ok {
        span.Attributes["user_id_hash"] = hash(userID)[:8]
        delete(span.Attributes, "user_id")
    }

    return e.inner.Export(span)
}
```

### 5. How do you correlate traces with logs and metrics (the three pillars of observability)?

The goal is seamless navigation: trace → logs that happened during that span → metrics for that time window.

**Correlation via trace ID:**

**Logs:**
```go
// Inject trace ID into structured logs
func LogWithTrace(ctx context.Context, msg string, fields map[string]interface{}) {
    span := SpanFromContext(ctx)
    if span != nil {
        fields["trace_id"] = string(span.TraceID)
        fields["span_id"] = string(span.SpanID)
    }
    logger.Info(msg, fields)
}

// Log output:
// {"msg": "Processing order", "trace_id": "abc123", "span_id": "span2", "order_id": "456"}
```

**Metrics (exemplars):**
```go
// Attach trace ID to metrics as exemplar
histogram.Record(ctx, latency, attribute.String("trace_id", traceID))

// In Prometheus:
http_request_duration_seconds{method="POST",path="/orders"} 0.25
# with exemplar: trace_id="abc123"
```

**Query flow:**
```
1. Alert fires: "P99 latency > 500ms for /orders"

2. Click metric → see exemplars
   trace_id=abc123 (took 520ms)
   trace_id=def456 (took 510ms)

3. Click trace_id → open in Jaeger
   See full request path, find slow span

4. Click span → "View logs"
   Query Loki: {trace_id="abc123"}
   See all logs for this request
```

**Implementation with OpenTelemetry:**
```go
// Configure log-trace correlation
import "go.opentelemetry.io/otel/bridge/otelslog"

// Wrap standard logger
logger := otelslog.NewLogger(
    slog.NewJSONHandler(os.Stdout, nil),
)

// Logs automatically include trace context
logger.InfoContext(ctx, "Processing order")
// Output: {"msg":"Processing order","trace_id":"abc123","span_id":"span2"}
```

### 6. What are the performance implications of always-on tracing in a high-throughput system?

At 100,000 requests/second, always-on tracing creates significant overhead.

**CPU overhead:**
- Span creation: ~500ns per span
- Context propagation: ~200ns per inject/extract
- JSON serialization: ~5μs per span

```
100,000 req/s × 5 spans/req × 6μs/span = 3,000,000 μs/s = 3 seconds of CPU/second
```

**Memory overhead:**
- Span object: ~500 bytes
- Active spans: 100,000 × 5 × 500B = 250MB in-flight
- Export buffer: 1,000,000 spans × 500B = 500MB

**Network overhead:**
- Span JSON: ~1KB per span
- 100,000 req/s × 5 spans × 1KB = 500MB/s to collector

**Mitigation strategies:**

**1. Head-based sampling:**
```go
// Only create span if sampled
sampler := NewProbabilisticSampler(0.01) // 1%

// 99% of requests: no spans created, minimal overhead
```

**2. Tail-based sampling (collector-side):**
```yaml
# OTEL Collector config
processors:
  tail_sampling:
    decision_wait: 10s
    policies:
      - name: error-traces
        type: status_code
        status_code: {status_codes: [ERROR]}
      - name: slow-traces
        type: latency
        latency: {threshold_ms: 1000}
      - name: sample-rest
        type: probabilistic
        probabilistic: {sampling_percentage: 1}
```

**3. Async export with backpressure:**
```go
// Drop spans if export queue is full
func (e *AsyncExporter) Export(span *Span) error {
    select {
    case e.queue <- span:
        return nil
    default:
        // Queue full, drop span
        e.droppedSpans.Add(1)
        return nil
    }
}
```

### 7. How do you trace requests that span multiple organizations (cross-tenant tracing)?

When your service calls a partner API, or a customer's system calls yours, trace context must flow while respecting security boundaries.

**Challenges:**
- Trust: Do you trust incoming trace IDs?
- Privacy: Does trace ID reveal information?
- Blame: Whose span is whose?

**Approach 1: Trust but verify (internal partner)**
```go
// Accept external trace context but record source
func (t *Tracer) StartSpanFromExternal(ctx context.Context, name string) (context.Context, *Span) {
    ctx, span := t.StartSpan(ctx, name)

    // Record that context came from external source
    span.SetAttribute("trace.origin", "external")
    span.SetAttribute("trace.external_source", "partner-api")

    return ctx, span
}
```

**Approach 2: Link but don't continue (untrusted)**
```go
// Don't trust external trace ID, create new trace but link
func (t *Tracer) StartSpanWithExternalLink(ctx context.Context, name string) (context.Context, *Span) {
    // Extract external context
    externalCtx := t.propagator.Extract(ctx, carrier)

    // Start NEW trace (don't continue external trace)
    ctx, span := t.StartSpan(context.Background(), name)

    // Link to external trace (for correlation) but we own this trace
    if sc := SpanContextFromContext(externalCtx); sc != nil {
        span.AddLink(sc.TraceID, sc.SpanID, map[string]string{
            "link.type": "external_trigger",
            "link.source": "customer-api",
        })
    }

    return ctx, span
}
```

**Approach 3: Trace boundary with correlation ID**
```go
// Use separate correlation ID for cross-org linking
func (t *Tracer) HandleCrossOrgRequest(ctx context.Context, correlationID string) {
    ctx, span := t.StartSpan(ctx, "handle-external-request")

    // Don't use their trace ID, but store correlation ID
    span.SetAttribute("external.correlation_id", correlationID)

    // They can query their traces by correlation ID
    // We can query our traces by correlation ID
    // No direct trace continuation
}
```

### 8. How do you implement trace-based testing (verifying traces in integration tests)?

Traces are behavior they should be tested like any other contract.

**Approach:**

**1. Create test exporter:**
```go
type TestExporter struct {
    spans []*Span
    mu    sync.Mutex
}

func (e *TestExporter) Export(span *Span) error {
    e.mu.Lock()
    defer e.mu.Unlock()
    e.spans = append(e.spans, span)
    return nil
}

func (e *TestExporter) GetSpans() []*Span {
    e.mu.Lock()
    defer e.mu.Unlock()
    return append([]*Span{}, e.spans...)
}

func (e *TestExporter) Reset() {
    e.mu.Lock()
    defer e.mu.Unlock()
    e.spans = nil
}
```

**2. Write trace assertions:**
```go
func TestOrderCreationTrace(t *testing.T) {
    exporter := &TestExporter{}
    tracer := NewTracer(TracerConfig{
        ServiceName: "order-service",
        Exporter:    exporter,
        Sampler:     AlwaysSample(),
    })

    // Make request
    ctx := context.Background()
    createOrder(ctx, tracer, Order{ID: "123"})

    // Verify trace structure
    spans := exporter.GetSpans()

    // Should have 3 spans: handler, validation, database
    assert.Equal(t, 3, len(spans))

    // Find root span
    root := findSpan(spans, "HTTP POST /orders")
    assert.NotNil(t, root)
    assert.Equal(t, SpanKindServer, root.Kind)

    // Verify child spans
    validation := findSpan(spans, "validate-order")
    assert.Equal(t, root.SpanID, validation.ParentSpanID)

    dbSpan := findSpan(spans, "db.insert")
    assert.Equal(t, validation.SpanID, dbSpan.ParentSpanID)
    assert.Equal(t, "INSERT", dbSpan.Attributes["db.operation"])

    // Verify no errors
    for _, span := range spans {
        assert.NotEqual(t, SpanStatusError, span.Status)
    }
}

func findSpan(spans []*Span, name string) *Span {
    for _, s := range spans {
        if s.Name == name {
            return s
        }
    }
    return nil
}
```

**3. Test context propagation:**
```go
func TestContextPropagation(t *testing.T) {
    exporter := &TestExporter{}
    tracer := NewTracer(TracerConfig{
        ServiceName: "test",
        Exporter:    exporter,
        Sampler:     AlwaysSample(),
    })

    // Create parent span
    ctx, parent := tracer.StartSpan(context.Background(), "parent")

    // Simulate HTTP call (inject → extract)
    headers := make(http.Header)
    tracer.propagator.Inject(ctx, HTTPHeaderCarrier(headers))

    // Verify headers contain trace context
    traceparent := headers.Get("traceparent")
    assert.Contains(t, traceparent, string(parent.TraceID))

    // Extract on "receiving service"
    newCtx := tracer.propagator.Extract(context.Background(), HTTPHeaderCarrier(headers))
    _, child := tracer.StartSpan(newCtx, "child")

    // Verify parent-child relationship
    assert.Equal(t, parent.TraceID, child.TraceID)
    assert.Equal(t, parent.SpanID, child.ParentSpanID)

    parent.End()
    child.End()
}
```

### 9. How do you handle clock skew between services when ordering spans?

Services have different clocks. A child span might appear to start before its parent.

**The problem:**
```
Service A (clock: 12:00:00.000): Creates parent span
Service B (clock: 11:59:59.990): Creates child span

In backend:
Child started: 11:59:59.990
Parent started: 12:00:00.000

Child appears to start 10ms BEFORE parent! (impossible)
```

**Solutions:**

**1. Use logical ordering (parent-child relationship):**
```go
// Backend should sort by relationship, not timestamp
type TraceRenderer struct{}

func (r *TraceRenderer) OrderSpans(spans []*Span) []*Span {
    // Build parent-child tree
    children := make(map[SpanID][]*Span)
    var roots []*Span

    for _, span := range spans {
        if span.ParentSpanID == "" {
            roots = append(roots, span)
        } else {
            children[span.ParentSpanID] = append(children[span.ParentSpanID], span)
        }
    }

    // DFS to order spans (parent always before children)
    var ordered []*Span
    var dfs func(span *Span)
    dfs = func(span *Span) {
        ordered = append(ordered, span)
        for _, child := range children[span.SpanID] {
            dfs(child)
        }
    }

    for _, root := range roots {
        dfs(root)
    }

    return ordered
}
```

**2. Clock correction based on network latency:**
```go
// Adjust child start time if it's before parent
func adjustClockSkew(parent, child *Span) {
    if child.StartTime.Before(parent.StartTime) {
        // Child claims to start before parent - impossible
        // Estimate: child started when parent made the call

        // Assume network latency is ~1-5ms
        estimatedCallTime := parent.StartTime.Add(2 * time.Millisecond)

        // Adjust child timestamps
        skew := estimatedCallTime.Sub(child.StartTime)
        child.StartTime = child.StartTime.Add(skew)
        child.EndTime = child.EndTime.Add(skew)
    }
}
```

**3. Use NTP or hybrid logical clocks:**
```go
// Hybrid Logical Clock combines wall clock + logical counter
type HLC struct {
    wallClock time.Time
    logical   uint32
    mu        sync.Mutex
}

func (h *HLC) Now() HLCTime {
    h.mu.Lock()
    defer h.mu.Unlock()

    now := time.Now()
    if now.After(h.wallClock) {
        h.wallClock = now
        h.logical = 0
    } else {
        h.logical++
    }

    return HLCTime{Wall: h.wallClock, Logical: h.logical}
}

// HLCTime is always ordered correctly
type HLCTime struct {
    Wall    time.Time
    Logical uint32
}

func (t HLCTime) Before(other HLCTime) bool {
    if t.Wall.Before(other.Wall) {
        return true
    }
    if t.Wall.Equal(other.Wall) {
        return t.Logical < other.Logical
    }
    return false
}
```

### 10. What's the difference between tracing, profiling, and debugging, and when should you use each?

| Tool | What it shows | Granularity | Overhead | When to use |
|------|---------------|-------------|----------|-------------|
| **Tracing** | Request flow across services | Per-request | Low (~1%) | Understanding distributed behavior |
| **Profiling** | CPU/memory usage within process | Per-function | Medium (10-20%) | Finding hotspots in code |
| **Debugging** | Step-by-step execution | Per-line | High (100x slower) | Finding exact bug cause |

**Tracing:**
```
Use when: "Why is this API slow sometimes?"
Shows: Request A took 500ms because Service B was slow (300ms)
Doesn't show: WHY Service B was slow internally
```

**Profiling:**
```
Use when: "Service B is using too much CPU"
Shows: 60% CPU time in JSON parsing, 30% in database queries
Doesn't show: Which requests caused the CPU usage
```

**Debugging:**
```
Use when: "This function returns wrong value for input X"
Shows: Variable values at each line, control flow
Doesn't work: In production, for intermittent issues
```

**Combined workflow:**
```
1. Alert: "API latency increased"
2. Tracing: Find slow traces, identify Service B as bottleneck
3. Metrics: Service B CPU at 95%, memory normal
4. Profiling: CPU flame graph shows JSON parsing dominating
5. Code review: Find inefficient JSON parsing code
6. Fix: Use streaming JSON parser
7. Tracing: Verify latency improved
```

**Continuous profiling with trace correlation:**
```go
// Modern approach: link profiles to traces
import "cloud.google.com/go/profiler"

func main() {
    // Start continuous profiler
    profiler.Start(profiler.Config{
        Service:        "order-service",
        ServiceVersion: "1.0.0",
    })

    // Profiles are automatically correlated with traces
    // In Cloud Profiler UI: click trace → see CPU profile for that request
}
```

---

## What's Next?

In Part 30, we'll explore **Building Production-Ready Systems** - bringing together everything we've learned to create robust distributed systems with proper error handling, deployment strategies, and operational practices.
