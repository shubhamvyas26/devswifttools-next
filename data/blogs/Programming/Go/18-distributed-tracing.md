---
title: "Chapter 18: Distributed Tracing in Go with OpenTelemetry"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming Language"
description: "Implement distributed tracing for Go microservices using OpenTelemetry"
tags: ["go", "golang", "opentelemetry", "tracing", "observability", "jaeger"]
difficulty: "Advanced"
readtime: "25"
---

# Chapter 18: Distributed Tracing in Go with OpenTelemetry

In distributed systems, a single request can traverse multiple services. Distributed tracing provides visibility into the complete request path, helping you understand latency, identify bottlenecks, and debug complex issues.

## Introduction

OpenTelemetry has become the standard for distributed tracing, replacing older solutions like OpenTracing and OpenCensus. It provides a vendor-neutral API for collecting traces, metrics, and logs. This chapter covers implementing production-grade tracing in Go.

## Tracing Fundamentals

### Tracing Concepts

```
Distributed Trace:

Service A              Service B              Service C
+----------------+     +----------------+     +----------------+
|    Span A      |---->|    Span B      |---->|    Span C      |
| (parent)       |     | (child of A)   |     | (child of B)   |
+----------------+     +----------------+     +----------------+
    |                      |                      |
    v                      v                      v
+----------------+     +----------------+     +----------------+
|   Span A.1     |     |   Span B.1     |     |   Span C.1     |
| (db query)     |     | (cache lookup) |     | (processing)   |
+----------------+     +----------------+     +----------------+

Trace: Collection of spans sharing the same trace ID
Span: Single operation within a trace
Context: Carries trace information across service boundaries
```

### Setting Up OpenTelemetry

```go
package tracing

import (
    "context"
    "log"

    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracegrpc"
    "go.opentelemetry.io/otel/propagation"
    "go.opentelemetry.io/otel/sdk/resource"
    sdktrace "go.opentelemetry.io/otel/sdk/trace"
    semconv "go.opentelemetry.io/otel/semconv/v1.24.0"
)

type Config struct {
    ServiceName    string
    ServiceVersion string
    Environment    string
    OTLPEndpoint   string
    SampleRate     float64
}

func InitTracer(ctx context.Context, cfg Config) (*sdktrace.TracerProvider, error) {
    // Create OTLP exporter
    exporter, err := otlptracegrpc.New(ctx,
        otlptracegrpc.WithEndpoint(cfg.OTLPEndpoint),
        otlptracegrpc.WithInsecure(), // Use WithTLSCredentials in production
    )
    if err != nil {
        return nil, err
    }

    // Create resource with service information
    res, err := resource.Merge(
        resource.Default(),
        resource.NewWithAttributes(
            semconv.SchemaURL,
            semconv.ServiceName(cfg.ServiceName),
            semconv.ServiceVersion(cfg.ServiceVersion),
            semconv.DeploymentEnvironment(cfg.Environment),
        ),
    )
    if err != nil {
        return nil, err
    }

    // Create tracer provider
    tp := sdktrace.NewTracerProvider(
        sdktrace.WithBatcher(exporter),
        sdktrace.WithResource(res),
        sdktrace.WithSampler(sdktrace.TraceIDRatioBased(cfg.SampleRate)),
    )

    // Set global tracer provider
    otel.SetTracerProvider(tp)

    // Set global propagator
    otel.SetTextMapPropagator(propagation.NewCompositeTextMapPropagator(
        propagation.TraceContext{},
        propagation.Baggage{},
    ))

    return tp, nil
}

// Shutdown gracefully
func Shutdown(ctx context.Context, tp *sdktrace.TracerProvider) error {
    return tp.Shutdown(ctx)
}
```

### Basic Span Creation

```go
package main

import (
    "context"

    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/attribute"
    "go.opentelemetry.io/otel/codes"
    "go.opentelemetry.io/otel/trace"
)

var tracer = otel.Tracer("myapp")

func ProcessOrder(ctx context.Context, orderID string) error {
    // Start a new span
    ctx, span := tracer.Start(ctx, "ProcessOrder",
        trace.WithAttributes(
            attribute.String("order.id", orderID),
        ),
    )
    defer span.End()

    // Add event
    span.AddEvent("order processing started")

    // Validate order
    if err := validateOrder(ctx, orderID); err != nil {
        span.RecordError(err)
        span.SetStatus(codes.Error, err.Error())
        return err
    }

    // Process payment
    if err := processPayment(ctx, orderID); err != nil {
        span.RecordError(err)
        span.SetStatus(codes.Error, err.Error())
        return err
    }

    span.SetStatus(codes.Ok, "order processed successfully")
    span.AddEvent("order processing completed")

    return nil
}

func validateOrder(ctx context.Context, orderID string) error {
    ctx, span := tracer.Start(ctx, "validateOrder")
    defer span.End()

    // Validation logic
    span.SetAttributes(attribute.Bool("valid", true))
    return nil
}

func processPayment(ctx context.Context, orderID string) error {
    ctx, span := tracer.Start(ctx, "processPayment")
    defer span.End()

    // Payment logic
    span.SetAttributes(
        attribute.String("payment.method", "card"),
        attribute.Float64("payment.amount", 99.99),
    )
    return nil
}
```

## HTTP Instrumentation

### Incoming HTTP Requests

```go
package middleware

import (
    "net/http"

    "go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"
    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/attribute"
    "go.opentelemetry.io/otel/propagation"
    "go.opentelemetry.io/otel/trace"
)

// Using otelhttp middleware
func InstrumentedHandler(handler http.Handler) http.Handler {
    return otelhttp.NewHandler(handler, "http-server",
        otelhttp.WithTracerProvider(otel.GetTracerProvider()),
        otelhttp.WithPropagators(otel.GetTextMapPropagator()),
    )
}

// Custom tracing middleware
func TracingMiddleware(next http.Handler) http.Handler {
    tracer := otel.Tracer("http-server")

    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        // Extract trace context from headers
        ctx := otel.GetTextMapPropagator().Extract(r.Context(), propagation.HeaderCarrier(r.Header))

        // Start span
        ctx, span := tracer.Start(ctx, r.Method+" "+r.URL.Path,
            trace.WithSpanKind(trace.SpanKindServer),
            trace.WithAttributes(
                attribute.String("http.method", r.Method),
                attribute.String("http.url", r.URL.String()),
                attribute.String("http.host", r.Host),
                attribute.String("http.user_agent", r.UserAgent()),
            ),
        )
        defer span.End()

        // Wrap response writer to capture status
        wrapped := &responseWriter{ResponseWriter: w, status: 200}

        // Call next handler
        next.ServeHTTP(wrapped, r.WithContext(ctx))

        // Record response status
        span.SetAttributes(attribute.Int("http.status_code", wrapped.status))

        if wrapped.status >= 400 {
            span.SetStatus(codes.Error, http.StatusText(wrapped.status))
        }
    })
}

type responseWriter struct {
    http.ResponseWriter
    status int
}

func (rw *responseWriter) WriteHeader(code int) {
    rw.status = code
    rw.ResponseWriter.WriteHeader(code)
}
```

### Outgoing HTTP Requests

```go
package httpclient

import (
    "context"
    "net/http"

    "go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"
    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/attribute"
    "go.opentelemetry.io/otel/propagation"
    "go.opentelemetry.io/otel/trace"
)

// Using otelhttp transport
func NewInstrumentedClient() *http.Client {
    return &http.Client{
        Transport: otelhttp.NewTransport(http.DefaultTransport),
    }
}

// Custom instrumented client
type TracedClient struct {
    client *http.Client
    tracer trace.Tracer
}

func NewTracedClient() *TracedClient {
    return &TracedClient{
        client: &http.Client{},
        tracer: otel.Tracer("http-client"),
    }
}

func (tc *TracedClient) Do(ctx context.Context, req *http.Request) (*http.Response, error) {
    // Start span
    ctx, span := tc.tracer.Start(ctx, "HTTP "+req.Method,
        trace.WithSpanKind(trace.SpanKindClient),
        trace.WithAttributes(
            attribute.String("http.method", req.Method),
            attribute.String("http.url", req.URL.String()),
        ),
    )
    defer span.End()

    // Inject trace context into headers
    otel.GetTextMapPropagator().Inject(ctx, propagation.HeaderCarrier(req.Header))

    // Make request
    resp, err := tc.client.Do(req.WithContext(ctx))
    if err != nil {
        span.RecordError(err)
        span.SetStatus(codes.Error, err.Error())
        return nil, err
    }

    span.SetAttributes(attribute.Int("http.status_code", resp.StatusCode))

    if resp.StatusCode >= 400 {
        span.SetStatus(codes.Error, resp.Status)
    }

    return resp, nil
}
```

## Database Tracing

### SQL Database Instrumentation

```go
package database

import (
    "context"
    "database/sql"

    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/attribute"
    "go.opentelemetry.io/otel/codes"
    "go.opentelemetry.io/otel/trace"
)

type TracedDB struct {
    db     *sql.DB
    tracer trace.Tracer
}

func NewTracedDB(db *sql.DB) *TracedDB {
    return &TracedDB{
        db:     db,
        tracer: otel.Tracer("database"),
    }
}

func (tdb *TracedDB) QueryContext(ctx context.Context, query string, args ...interface{}) (*sql.Rows, error) {
    ctx, span := tdb.tracer.Start(ctx, "db.Query",
        trace.WithSpanKind(trace.SpanKindClient),
        trace.WithAttributes(
            attribute.String("db.system", "postgresql"),
            attribute.String("db.statement", sanitizeQuery(query)),
            attribute.String("db.operation", parseOperation(query)),
        ),
    )
    defer span.End()

    rows, err := tdb.db.QueryContext(ctx, query, args...)
    if err != nil {
        span.RecordError(err)
        span.SetStatus(codes.Error, err.Error())
        return nil, err
    }

    return rows, nil
}

func (tdb *TracedDB) ExecContext(ctx context.Context, query string, args ...interface{}) (sql.Result, error) {
    ctx, span := tdb.tracer.Start(ctx, "db.Exec",
        trace.WithSpanKind(trace.SpanKindClient),
        trace.WithAttributes(
            attribute.String("db.system", "postgresql"),
            attribute.String("db.statement", sanitizeQuery(query)),
            attribute.String("db.operation", parseOperation(query)),
        ),
    )
    defer span.End()

    result, err := tdb.db.ExecContext(ctx, query, args...)
    if err != nil {
        span.RecordError(err)
        span.SetStatus(codes.Error, err.Error())
        return nil, err
    }

    rowsAffected, _ := result.RowsAffected()
    span.SetAttributes(attribute.Int64("db.rows_affected", rowsAffected))

    return result, nil
}

func sanitizeQuery(query string) string {
    // Remove sensitive data from query for logging
    // Implementation depends on your needs
    return query
}

func parseOperation(query string) string {
    query = strings.TrimSpace(strings.ToUpper(query))
    if strings.HasPrefix(query, "SELECT") {
        return "SELECT"
    } else if strings.HasPrefix(query, "INSERT") {
        return "INSERT"
    } else if strings.HasPrefix(query, "UPDATE") {
        return "UPDATE"
    } else if strings.HasPrefix(query, "DELETE") {
        return "DELETE"
    }
    return "OTHER"
}
```

### GORM Instrumentation

```go
package database

import (
    "gorm.io/gorm"
    "gorm.io/plugin/opentelemetry/tracing"
)

func NewTracedGORM(db *gorm.DB) (*gorm.DB, error) {
    if err := db.Use(tracing.NewPlugin()); err != nil {
        return nil, err
    }
    return db, nil
}

// Or manual instrumentation
func GORMTracingPlugin() gorm.Plugin {
    return &gormTracingPlugin{}
}

type gormTracingPlugin struct{}

func (p *gormTracingPlugin) Name() string {
    return "gorm-tracing"
}

func (p *gormTracingPlugin) Initialize(db *gorm.DB) error {
    tracer := otel.Tracer("gorm")

    // Before callbacks
    db.Callback().Query().Before("gorm:query").Register("tracing:before_query", func(db *gorm.DB) {
        ctx, span := tracer.Start(db.Statement.Context, "gorm.Query",
            trace.WithSpanKind(trace.SpanKindClient),
        )
        db.Statement.Context = ctx
        db.InstanceSet("tracing:span", span)
    })

    // After callbacks
    db.Callback().Query().After("gorm:query").Register("tracing:after_query", func(db *gorm.DB) {
        if span, ok := db.InstanceGet("tracing:span"); ok {
            s := span.(trace.Span)
            s.SetAttributes(
                attribute.String("db.statement", db.Statement.SQL.String()),
                attribute.Int64("db.rows_affected", db.RowsAffected),
            )
            if db.Error != nil {
                s.RecordError(db.Error)
                s.SetStatus(codes.Error, db.Error.Error())
            }
            s.End()
        }
    })

    return nil
}
```

## gRPC Tracing

### gRPC Server Instrumentation

```go
package grpc

import (
    "google.golang.org/grpc"
    "go.opentelemetry.io/contrib/instrumentation/google.golang.org/grpc/otelgrpc"
)

func NewTracedServer() *grpc.Server {
    return grpc.NewServer(
        grpc.StatsHandler(otelgrpc.NewServerHandler()),
    )
}

// Or with interceptors
func NewTracedServerWithInterceptors() *grpc.Server {
    return grpc.NewServer(
        grpc.UnaryInterceptor(otelgrpc.UnaryServerInterceptor()),
        grpc.StreamInterceptor(otelgrpc.StreamServerInterceptor()),
    )
}
```

### gRPC Client Instrumentation

```go
package grpc

import (
    "google.golang.org/grpc"
    "google.golang.org/grpc/credentials/insecure"
    "go.opentelemetry.io/contrib/instrumentation/google.golang.org/grpc/otelgrpc"
)

func NewTracedClient(target string) (*grpc.ClientConn, error) {
    return grpc.Dial(target,
        grpc.WithTransportCredentials(insecure.NewCredentials()),
        grpc.WithStatsHandler(otelgrpc.NewClientHandler()),
    )
}

// Or with interceptors
func NewTracedClientWithInterceptors(target string) (*grpc.ClientConn, error) {
    return grpc.Dial(target,
        grpc.WithTransportCredentials(insecure.NewCredentials()),
        grpc.WithUnaryInterceptor(otelgrpc.UnaryClientInterceptor()),
        grpc.WithStreamInterceptor(otelgrpc.StreamClientInterceptor()),
    )
}
```

## Context Propagation

### Extracting and Injecting Context

```go
package propagation

import (
    "context"
    "net/http"

    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/propagation"
)

// Extract from HTTP headers
func ExtractFromHTTP(ctx context.Context, headers http.Header) context.Context {
    return otel.GetTextMapPropagator().Extract(ctx, propagation.HeaderCarrier(headers))
}

// Inject into HTTP headers
func InjectToHTTP(ctx context.Context, headers http.Header) {
    otel.GetTextMapPropagator().Inject(ctx, propagation.HeaderCarrier(headers))
}

// Extract from map (for message queues, etc.)
func ExtractFromMap(ctx context.Context, carrier map[string]string) context.Context {
    return otel.GetTextMapPropagator().Extract(ctx, propagation.MapCarrier(carrier))
}

// Inject into map
func InjectToMap(ctx context.Context, carrier map[string]string) {
    otel.GetTextMapPropagator().Inject(ctx, propagation.MapCarrier(carrier))
}

// Custom carrier implementation
type KafkaHeaderCarrier []kafka.Header

func (c KafkaHeaderCarrier) Get(key string) string {
    for _, h := range c {
        if string(h.Key) == key {
            return string(h.Value)
        }
    }
    return ""
}

func (c *KafkaHeaderCarrier) Set(key, value string) {
    *c = append(*c, kafka.Header{
        Key:   key,
        Value: []byte(value),
    })
}

func (c KafkaHeaderCarrier) Keys() []string {
    keys := make([]string, len(c))
    for i, h := range c {
        keys[i] = string(h.Key)
    }
    return keys
}
```

### Message Queue Tracing

```go
package mq

import (
    "context"

    "github.com/segmentio/kafka-go"
    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/attribute"
    "go.opentelemetry.io/otel/propagation"
    "go.opentelemetry.io/otel/trace"
)

var tracer = otel.Tracer("kafka")

// Producer with tracing
func PublishMessage(ctx context.Context, writer *kafka.Writer, topic string, key, value []byte) error {
    ctx, span := tracer.Start(ctx, "kafka.Publish",
        trace.WithSpanKind(trace.SpanKindProducer),
        trace.WithAttributes(
            attribute.String("messaging.system", "kafka"),
            attribute.String("messaging.destination", topic),
        ),
    )
    defer span.End()

    // Inject trace context into headers
    headers := make([]kafka.Header, 0)
    carrier := KafkaHeaderCarrier(headers)
    otel.GetTextMapPropagator().Inject(ctx, &carrier)

    msg := kafka.Message{
        Topic:   topic,
        Key:     key,
        Value:   value,
        Headers: carrier,
    }

    if err := writer.WriteMessages(ctx, msg); err != nil {
        span.RecordError(err)
        span.SetStatus(codes.Error, err.Error())
        return err
    }

    return nil
}

// Consumer with tracing
func ConsumeMessages(ctx context.Context, reader *kafka.Reader, handler func(context.Context, kafka.Message) error) error {
    for {
        msg, err := reader.ReadMessage(ctx)
        if err != nil {
            return err
        }

        // Extract trace context from headers
        carrier := KafkaHeaderCarrier(msg.Headers)
        ctx := otel.GetTextMapPropagator().Extract(ctx, carrier)

        // Start consumer span
        ctx, span := tracer.Start(ctx, "kafka.Consume",
            trace.WithSpanKind(trace.SpanKindConsumer),
            trace.WithAttributes(
                attribute.String("messaging.system", "kafka"),
                attribute.String("messaging.destination", msg.Topic),
                attribute.Int64("messaging.kafka.partition", int64(msg.Partition)),
                attribute.Int64("messaging.kafka.offset", msg.Offset),
            ),
        )

        if err := handler(ctx, msg); err != nil {
            span.RecordError(err)
            span.SetStatus(codes.Error, err.Error())
        }

        span.End()
    }
}
```

## Sampling Strategies

### Custom Sampler

```go
package tracing

import (
    sdktrace "go.opentelemetry.io/otel/sdk/trace"
    "go.opentelemetry.io/otel/trace"
)

// Rate-based sampler
func RateSampler(rate float64) sdktrace.Sampler {
    return sdktrace.TraceIDRatioBased(rate)
}

// Always sample (for development)
func AlwaysSampler() sdktrace.Sampler {
    return sdktrace.AlwaysSample()
}

// Never sample (for testing)
func NeverSampler() sdktrace.Sampler {
    return sdktrace.NeverSample()
}

// Parent-based sampler (respects parent decision)
func ParentBasedSampler(rate float64) sdktrace.Sampler {
    return sdktrace.ParentBased(
        sdktrace.TraceIDRatioBased(rate),
    )
}

// Custom sampler based on span attributes
type AttributeSampler struct {
    base sdktrace.Sampler
}

func (s *AttributeSampler) ShouldSample(p sdktrace.SamplingParameters) sdktrace.SamplingResult {
    // Always sample errors
    for _, attr := range p.Attributes {
        if attr.Key == "error" && attr.Value.AsBool() {
            return sdktrace.SamplingResult{
                Decision:   sdktrace.RecordAndSample,
                Tracestate: trace.SpanContextFromContext(p.ParentContext).TraceState(),
            }
        }
    }

    // Always sample health checks at lower rate
    if p.Name == "healthcheck" {
        return sdktrace.TraceIDRatioBased(0.01).ShouldSample(p)
    }

    return s.base.ShouldSample(p)
}

func (s *AttributeSampler) Description() string {
    return "AttributeSampler"
}
```

## Baggage and Context

### Using Baggage

```go
package tracing

import (
    "context"

    "go.opentelemetry.io/otel/baggage"
)

// Add baggage item
func AddBaggage(ctx context.Context, key, value string) (context.Context, error) {
    member, err := baggage.NewMember(key, value)
    if err != nil {
        return ctx, err
    }

    bag, err := baggage.New(member)
    if err != nil {
        return ctx, err
    }

    return baggage.ContextWithBaggage(ctx, bag), nil
}

// Get baggage item
func GetBaggage(ctx context.Context, key string) string {
    bag := baggage.FromContext(ctx)
    member := bag.Member(key)
    return member.Value()
}

// Example: Propagate user ID through request chain
func PropagateUserID(ctx context.Context, userID string) context.Context {
    ctx, _ = AddBaggage(ctx, "user.id", userID)
    return ctx
}

func GetUserID(ctx context.Context) string {
    return GetBaggage(ctx, "user.id")
}
```

## Trace Analysis

### Logging with Trace Context

```go
package logging

import (
    "context"
    "log/slog"

    "go.opentelemetry.io/otel/trace"
)

// Logger with trace context
func LogWithTrace(ctx context.Context, logger *slog.Logger, level slog.Level, msg string, args ...any) {
    span := trace.SpanFromContext(ctx)
    if span.SpanContext().IsValid() {
        args = append(args,
            slog.String("trace_id", span.SpanContext().TraceID().String()),
            slog.String("span_id", span.SpanContext().SpanID().String()),
        )
    }

    logger.Log(ctx, level, msg, args...)
}

// Custom handler that adds trace context
type TracingHandler struct {
    slog.Handler
}

func (h *TracingHandler) Handle(ctx context.Context, r slog.Record) error {
    span := trace.SpanFromContext(ctx)
    if span.SpanContext().IsValid() {
        r.AddAttrs(
            slog.String("trace_id", span.SpanContext().TraceID().String()),
            slog.String("span_id", span.SpanContext().SpanID().String()),
        )
    }
    return h.Handler.Handle(ctx, r)
}

func NewTracingLogger(handler slog.Handler) *slog.Logger {
    return slog.New(&TracingHandler{Handler: handler})
}
```

### Exporting to Different Backends

```go
package tracing

import (
    "context"

    "go.opentelemetry.io/otel/exporters/jaeger"
    "go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracegrpc"
    "go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracehttp"
    "go.opentelemetry.io/otel/exporters/stdout/stdouttrace"
    sdktrace "go.opentelemetry.io/otel/sdk/trace"
)

// Jaeger exporter
func NewJaegerExporter(endpoint string) (sdktrace.SpanExporter, error) {
    return jaeger.New(jaeger.WithCollectorEndpoint(jaeger.WithEndpoint(endpoint)))
}

// OTLP gRPC exporter
func NewOTLPGRPCExporter(ctx context.Context, endpoint string) (sdktrace.SpanExporter, error) {
    return otlptracegrpc.New(ctx,
        otlptracegrpc.WithEndpoint(endpoint),
        otlptracegrpc.WithInsecure(),
    )
}

// OTLP HTTP exporter
func NewOTLPHTTPExporter(ctx context.Context, endpoint string) (sdktrace.SpanExporter, error) {
    return otlptracehttp.New(ctx,
        otlptracehttp.WithEndpoint(endpoint),
        otlptracehttp.WithInsecure(),
    )
}

// Stdout exporter (for development)
func NewStdoutExporter() (sdktrace.SpanExporter, error) {
    return stdouttrace.New(stdouttrace.WithPrettyPrint())
}

// Multi-exporter setup
func NewMultiExporter(ctx context.Context, endpoints []string) (*sdktrace.TracerProvider, error) {
    var exporters []sdktrace.SpanExporter

    for _, endpoint := range endpoints {
        exp, err := otlptracegrpc.New(ctx,
            otlptracegrpc.WithEndpoint(endpoint),
            otlptracegrpc.WithInsecure(),
        )
        if err != nil {
            return nil, err
        }
        exporters = append(exporters, exp)
    }

    opts := make([]sdktrace.TracerProviderOption, len(exporters))
    for i, exp := range exporters {
        opts[i] = sdktrace.WithBatcher(exp)
    }

    return sdktrace.NewTracerProvider(opts...), nil
}
```

## Production Best Practices

### Complete Setup Example

```go
package main

import (
    "context"
    "log"
    "net/http"
    "os"
    "os/signal"
    "time"

    "go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"
    "go.opentelemetry.io/otel"
)

func main() {
    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()

    // Initialize tracer
    tp, err := tracing.InitTracer(ctx, tracing.Config{
        ServiceName:    "my-service",
        ServiceVersion: "1.0.0",
        Environment:    os.Getenv("ENVIRONMENT"),
        OTLPEndpoint:   os.Getenv("OTEL_EXPORTER_OTLP_ENDPOINT"),
        SampleRate:     0.1, // 10% sampling in production
    })
    if err != nil {
        log.Fatal(err)
    }
    defer func() {
        shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        if err := tp.Shutdown(shutdownCtx); err != nil {
            log.Printf("Error shutting down tracer: %v", err)
        }
    }()

    // Create instrumented HTTP server
    mux := http.NewServeMux()
    mux.HandleFunc("/api/orders", handleOrders)

    handler := otelhttp.NewHandler(mux, "http-server")

    server := &http.Server{
        Addr:    ":8080",
        Handler: handler,
    }

    // Graceful shutdown
    go func() {
        sigCh := make(chan os.Signal, 1)
        signal.Notify(sigCh, os.Interrupt)
        <-sigCh

        shutdownCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
        defer cancel()

        server.Shutdown(shutdownCtx)
    }()

    log.Println("Starting server on :8080")
    if err := server.ListenAndServe(); err != http.ErrServerClosed {
        log.Fatal(err)
    }
}

func handleOrders(w http.ResponseWriter, r *http.Request) {
    ctx := r.Context()
    tracer := otel.Tracer("orders")

    ctx, span := tracer.Start(ctx, "handleOrders")
    defer span.End()

    // Business logic with tracing
    if err := processOrder(ctx); err != nil {
        span.RecordError(err)
        http.Error(w, err.Error(), http.StatusInternalServerError)
        return
    }

    w.WriteHeader(http.StatusOK)
}
```

## Summary

Effective distributed tracing in Go requires:

1. **Proper setup**: Initialize OpenTelemetry with appropriate exporters and samplers
2. **Consistent instrumentation**: Trace HTTP, gRPC, database, and message queue operations
3. **Context propagation**: Ensure trace context flows across service boundaries
4. **Meaningful attributes**: Add relevant business context to spans
5. **Error handling**: Record errors and set appropriate status codes
6. **Sampling strategy**: Balance observability with overhead

## Questions to Consider

1. How do you handle tracing in high-throughput systems without impacting performance?
2. What is your strategy for correlating traces with logs and metrics?
3. How do you debug issues when traces are sampled out?
4. How do you handle trace context in async operations like message queues?
5. What is your approach to testing traced code?
