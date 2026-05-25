---
title: "Distributed Logging and Log Aggregation - Making Sense of Billions of Log Lines"
description: "Structured logging, log aggregation pipelines, ELK stack, Loki, correlation IDs, and building searchable log infrastructure at scale."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["logging", "observability", "elk-stack", "loki", "log-aggregation"]
date: "2024-03-15"
author: "DevSwiftTools"
readtime: "65"
---

# Part 44: Distributed Logging and Log Aggregation - Making Sense of Billions of Log Lines

## 🔥 The Problem

Your distributed system runs 500 microservices across 2,000 containers. Each container generates logs. A single user request touches 12 services on average.

**The scale of chaos:**

```
Services:                    500
Containers:                  2,000
Log lines per container/sec: 50
Total log lines per second:  100,000
Log lines per day:           8.64 billion
Storage per day (avg 500B):  4.32 TB

Finding one request:         "Finding your car keys
                              in a warehouse full of keys"
```

**What your logs look like without structure:**

```
[2024-01-15 10:23:45] INFO: User logged in
[2024-01-15 10:23:45] Processing payment
ERROR - something went wrong in OrderService
Jan 15 10:23:46 payment-service-7b8c Payment processed
{"level":"debug","msg":"cache miss"}
2024/01/15 10:23:46 [WARNING] Retrying connection
```

Every service has its own log format. Different timestamps. Different severity levels. Different field names. Some are JSON, some are plain text, some are whatever the developer felt like that day.

**The investigation nightmare:**

A customer complains that their order failed at 10:23 AM.

Your journey:
1. SSH into API gateway container → grep for user ID → find request ID
2. SSH into order service container (which one? there are 50 replicas) → grep for request ID → nothing found
3. Realize request ID wasn't propagated correctly
4. Grep by timestamp → 500,000 log lines in that second
5. Try to correlate by user ID → service doesn't log user ID
6. Give up → tell customer "it should work now, please try again"

**The downstream effects:**

```
Investigation time per incident:       2-4 hours (should be minutes)
Mean Time to Recovery (MTTR):          45 minutes (should be 5)
Engineering hours wasted per month:    200+ hours
Customer trust:                        Declining
On-call engineer sanity:               Critical
```

---

## 💡 Inspiration

**The Unix Philosophy (1970s):**

Unix established that logs should be text streams. Programs write to stdout/stderr, and operators redirect to files. This worked beautifully for single machines:

```bash
tail -f /var/log/application.log | grep ERROR
```

Simple. Elegant. Completely inadequate for distributed systems.

**The Splunk Revolution (2003):**

Splunk realized that logs are data, and data should be searchable. They built a search engine for machine data, allowing operators to query across millions of log lines in seconds.

Key insight: If you index logs like search engines index web pages, you can find anything instantly.

**The ELK Stack (2012):**

Elasticsearch, Logstash, and Kibana emerged as an open-source alternative to Splunk:
- **Elasticsearch**: Distributed search and analytics engine
- **Logstash**: Log collection and transformation pipeline
- **Kibana**: Visualization and exploration UI

The ELK stack democratized log aggregation, making it accessible to organizations without Splunk budgets.

**Cloud-Native Logging (2017):**

Kubernetes and containers created new challenges:
- Containers are ephemeral logs disappear when containers die
- Thousands of containers generate massive log volumes
- Traditional log files don't work in orchestrated environments

Solutions emerged:
- **Fluentd/Fluent Bit**: Lightweight log collectors for containers
- **Loki**: Prometheus-inspired log aggregation (index labels, not content)
- **Vector**: High-performance log pipeline

**OpenTelemetry Logging (2023):**

The industry converged on OpenTelemetry as the standard for observability data, including logs. Logs are now correlated with traces and metrics through common context.

---

## 🛠️ The Solution

We need to build a comprehensive logging infrastructure that:
1. Structures logs consistently across all services
2. Collects logs from all containers centrally
3. Correlates logs across service boundaries
4. Enables fast search and analysis
5. Stores logs cost-effectively at scale

| Component | Purpose | Implementation |
|-----------|---------|----------------|
| Structured Logger | Consistent log format | JSON with standard fields |
| Context Propagation | Request correlation | Trace ID, span ID, request ID |
| Log Collector | Container log collection | Fluent Bit sidecar/DaemonSet |
| Log Pipeline | Transformation and routing | Vector/Logstash |
| Log Storage | Searchable persistence | Elasticsearch/Loki |
| Log Query | Investigation interface | Kibana/Grafana |

---

## 🔍 Detailed Explanation

### 1. Structured Logger - The Foundation

Every log line must be machine-parseable JSON with consistent fields. No more `fmt.Println` or string concatenation.

```go
package logging

import (
    "context"
    "encoding/json"
    "fmt"
    "io"
    "os"
    "runtime"
    "sync"
    "time"
)

// LogLevel represents the severity of a log entry
type LogLevel int

const (
    LevelDebug LogLevel = iota
    LevelInfo
    LevelWarn
    LevelError
    LevelFatal
)

func (l LogLevel) String() string {
    switch l {
    case LevelDebug:
        return "debug"
    case LevelInfo:
        return "info"
    case LevelWarn:
        return "warn"
    case LevelError:
        return "error"
    case LevelFatal:
        return "fatal"
    default:
        return "unknown"
    }
}

// LogEntry represents a structured log entry
// Every field has a purpose for search and correlation
type LogEntry struct {
    // When did this happen? ISO 8601 with nanoseconds
    Timestamp string `json:"timestamp"`

    // Severity level for filtering
    Level string `json:"level"`

    // Human-readable message
    Message string `json:"message"`

    // Service identification
    Service   string `json:"service"`
    Version   string `json:"version"`
    Instance  string `json:"instance"`

    // Request correlation - THE MOST IMPORTANT FIELDS
    TraceID   string `json:"trace_id,omitempty"`
    SpanID    string `json:"span_id,omitempty"`
    RequestID string `json:"request_id,omitempty"`
    UserID    string `json:"user_id,omitempty"`
    SessionID string `json:"session_id,omitempty"`

    // Source location for debugging
    Caller string `json:"caller,omitempty"`

    // Structured fields - anything else relevant
    Fields map[string]interface{} `json:"fields,omitempty"`

    // Error details if this is an error log
    Error *ErrorInfo `json:"error,omitempty"`
}

// ErrorInfo provides structured error information
type ErrorInfo struct {
    Type       string   `json:"type"`
    Message    string   `json:"message"`
    StackTrace []string `json:"stack_trace,omitempty"`
}

// Logger provides structured logging with context propagation
type Logger struct {
    service   string
    version   string
    instance  string
    level     LogLevel
    output    io.Writer
    mu        sync.Mutex

    // Pre-computed base fields to avoid allocation
    baseEntry LogEntry
}

// LoggerConfig holds logger configuration
type LoggerConfig struct {
    Service  string
    Version  string
    Instance string
    Level    LogLevel
    Output   io.Writer
}

// NewLogger creates a new structured logger
func NewLogger(config LoggerConfig) *Logger {
    if config.Output == nil {
        config.Output = os.Stdout
    }

    if config.Instance == "" {
        // Use hostname as instance identifier
        hostname, _ := os.Hostname()
        config.Instance = hostname
    }

    return &Logger{
        service:  config.Service,
        version:  config.Version,
        instance: config.Instance,
        level:    config.Level,
        output:   config.Output,
        baseEntry: LogEntry{
            Service:  config.Service,
            Version:  config.Version,
            Instance: config.Instance,
        },
    }
}

// Context keys for log correlation
type contextKey string

const (
    TraceIDKey   contextKey = "trace_id"
    SpanIDKey    contextKey = "span_id"
    RequestIDKey contextKey = "request_id"
    UserIDKey    contextKey = "user_id"
    SessionIDKey contextKey = "session_id"
)

// WithTraceID adds trace ID to context
func WithTraceID(ctx context.Context, traceID string) context.Context {
    return context.WithValue(ctx, TraceIDKey, traceID)
}

// WithRequestID adds request ID to context
func WithRequestID(ctx context.Context, requestID string) context.Context {
    return context.WithValue(ctx, RequestIDKey, requestID)
}

// WithUserID adds user ID to context
func WithUserID(ctx context.Context, userID string) context.Context {
    return context.WithValue(ctx, UserIDKey, userID)
}

// extractContext extracts correlation IDs from context
func (l *Logger) extractContext(ctx context.Context) (traceID, spanID, requestID, userID, sessionID string) {
    if v := ctx.Value(TraceIDKey); v != nil {
        traceID = v.(string)
    }
    if v := ctx.Value(SpanIDKey); v != nil {
        spanID = v.(string)
    }
    if v := ctx.Value(RequestIDKey); v != nil {
        requestID = v.(string)
    }
    if v := ctx.Value(UserIDKey); v != nil {
        userID = v.(string)
    }
    if v := ctx.Value(SessionIDKey); v != nil {
        sessionID = v.(string)
    }
    return
}

// getCaller returns the file and line number of the caller
func getCaller(skip int) string {
    _, file, line, ok := runtime.Caller(skip)
    if !ok {
        return "unknown"
    }

    // Extract just the filename, not the full path
    short := file
    for i := len(file) - 1; i > 0; i-- {
        if file[i] == '/' {
            short = file[i+1:]
            break
        }
    }
    return fmt.Sprintf("%s:%d", short, line)
}

// log writes a log entry
func (l *Logger) log(ctx context.Context, level LogLevel, msg string, fields map[string]interface{}, err error) {
    if level < l.level {
        return
    }

    traceID, spanID, requestID, userID, sessionID := l.extractContext(ctx)

    entry := LogEntry{
        Timestamp: time.Now().UTC().Format(time.RFC3339Nano),
        Level:     level.String(),
        Message:   msg,
        Service:   l.service,
        Version:   l.version,
        Instance:  l.instance,
        TraceID:   traceID,
        SpanID:    spanID,
        RequestID: requestID,
        UserID:    userID,
        SessionID: sessionID,
        Caller:    getCaller(3),
        Fields:    fields,
    }

    if err != nil {
        entry.Error = &ErrorInfo{
            Type:    fmt.Sprintf("%T", err),
            Message: err.Error(),
        }
    }

    // Serialize to JSON
    data, jsonErr := json.Marshal(entry)
    if jsonErr != nil {
        // Fallback if JSON marshaling fails
        fmt.Fprintf(l.output, `{"timestamp":"%s","level":"error","message":"failed to marshal log entry","error":"%v"}`+"\n",
            time.Now().UTC().Format(time.RFC3339Nano), jsonErr)
        return
    }

    l.mu.Lock()
    l.output.Write(data)
    l.output.Write([]byte("\n"))
    l.mu.Unlock()
}

// Debug logs a debug message
func (l *Logger) Debug(ctx context.Context, msg string, fields ...map[string]interface{}) {
    var f map[string]interface{}
    if len(fields) > 0 {
        f = fields[0]
    }
    l.log(ctx, LevelDebug, msg, f, nil)
}

// Info logs an info message
func (l *Logger) Info(ctx context.Context, msg string, fields ...map[string]interface{}) {
    var f map[string]interface{}
    if len(fields) > 0 {
        f = fields[0]
    }
    l.log(ctx, LevelInfo, msg, f, nil)
}

// Warn logs a warning message
func (l *Logger) Warn(ctx context.Context, msg string, fields ...map[string]interface{}) {
    var f map[string]interface{}
    if len(fields) > 0 {
        f = fields[0]
    }
    l.log(ctx, LevelWarn, msg, f, nil)
}

// Error logs an error message
func (l *Logger) Error(ctx context.Context, msg string, err error, fields ...map[string]interface{}) {
    var f map[string]interface{}
    if len(fields) > 0 {
        f = fields[0]
    }
    l.log(ctx, LevelError, msg, f, err)
}

// Fatal logs a fatal message and exits
func (l *Logger) Fatal(ctx context.Context, msg string, err error, fields ...map[string]interface{}) {
    var f map[string]interface{}
    if len(fields) > 0 {
        f = fields[0]
    }
    l.log(ctx, LevelFatal, msg, f, err)
    os.Exit(1)
}

// With returns a new logger with additional base fields
func (l *Logger) With(fields map[string]interface{}) *Logger {
    newLogger := *l
    if newLogger.baseEntry.Fields == nil {
        newLogger.baseEntry.Fields = make(map[string]interface{})
    }
    for k, v := range fields {
        newLogger.baseEntry.Fields[k] = v
    }
    return &newLogger
}
```

### 2. HTTP Middleware for Request Correlation

Every incoming request must have correlation IDs that flow through the entire system.

```go
package logging

import (
    "context"
    "net/http"
    "time"

    "github.com/google/uuid"
)

// RequestLogger is HTTP middleware that ensures every request has correlation IDs
// and logs the request lifecycle
type RequestLogger struct {
    logger *Logger
    next   http.Handler
}

// NewRequestLogger creates logging middleware
func NewRequestLogger(logger *Logger, next http.Handler) *RequestLogger {
    return &RequestLogger{
        logger: logger,
        next:   next,
    }
}

// ServeHTTP implements http.Handler
func (rl *RequestLogger) ServeHTTP(w http.ResponseWriter, r *http.Request) {
    start := time.Now()

    // Extract or generate correlation IDs
    // These headers should be set by the API gateway or upstream service
    traceID := r.Header.Get("X-Trace-ID")
    if traceID == "" {
        traceID = uuid.New().String()
    }

    requestID := r.Header.Get("X-Request-ID")
    if requestID == "" {
        requestID = uuid.New().String()
    }

    spanID := uuid.New().String() // New span for this service

    userID := r.Header.Get("X-User-ID")       // Set by auth middleware
    sessionID := r.Header.Get("X-Session-ID") // Set by session middleware

    // Create enriched context with all correlation IDs
    ctx := r.Context()
    ctx = context.WithValue(ctx, TraceIDKey, traceID)
    ctx = context.WithValue(ctx, SpanIDKey, spanID)
    ctx = context.WithValue(ctx, RequestIDKey, requestID)
    if userID != "" {
        ctx = context.WithValue(ctx, UserIDKey, userID)
    }
    if sessionID != "" {
        ctx = context.WithValue(ctx, SessionIDKey, sessionID)
    }

    // Log request start
    rl.logger.Info(ctx, "request_started", map[string]interface{}{
        "method":       r.Method,
        "path":         r.URL.Path,
        "query":        r.URL.RawQuery,
        "remote_addr":  r.RemoteAddr,
        "user_agent":   r.UserAgent(),
        "content_type": r.Header.Get("Content-Type"),
    })

    // Wrap response writer to capture status code
    wrapped := &responseWriter{ResponseWriter: w, statusCode: http.StatusOK}

    // Propagate correlation headers to response (useful for debugging)
    w.Header().Set("X-Trace-ID", traceID)
    w.Header().Set("X-Request-ID", requestID)

    // Process request
    rl.next.ServeHTTP(wrapped, r.WithContext(ctx))

    // Log request completion
    duration := time.Since(start)
    fields := map[string]interface{}{
        "method":        r.Method,
        "path":          r.URL.Path,
        "status_code":   wrapped.statusCode,
        "duration_ms":   duration.Milliseconds(),
        "bytes_written": wrapped.bytesWritten,
    }

    // Use appropriate log level based on status code
    if wrapped.statusCode >= 500 {
        rl.logger.Error(ctx, "request_completed", nil, fields)
    } else if wrapped.statusCode >= 400 {
        rl.logger.Warn(ctx, "request_completed", fields)
    } else {
        rl.logger.Info(ctx, "request_completed", fields)
    }
}

// responseWriter wraps http.ResponseWriter to capture status code and bytes
type responseWriter struct {
    http.ResponseWriter
    statusCode   int
    bytesWritten int64
}

func (rw *responseWriter) WriteHeader(code int) {
    rw.statusCode = code
    rw.ResponseWriter.WriteHeader(code)
}

func (rw *responseWriter) Write(b []byte) (int, error) {
    n, err := rw.ResponseWriter.Write(b)
    rw.bytesWritten += int64(n)
    return n, err
}

// PropagateContext creates an HTTP client that propagates correlation IDs
type PropagatingClient struct {
    client *http.Client
}

// NewPropagatingClient creates a client that propagates context
func NewPropagatingClient(client *http.Client) *PropagatingClient {
    if client == nil {
        client = http.DefaultClient
    }
    return &PropagatingClient{client: client}
}

// Do executes a request with correlation headers propagated from context
func (pc *PropagatingClient) Do(ctx context.Context, req *http.Request) (*http.Response, error) {
    // Propagate correlation IDs to downstream services
    if traceID := ctx.Value(TraceIDKey); traceID != nil {
        req.Header.Set("X-Trace-ID", traceID.(string))
    }
    if spanID := ctx.Value(SpanIDKey); spanID != nil {
        req.Header.Set("X-Parent-Span-ID", spanID.(string))
    }
    if requestID := ctx.Value(RequestIDKey); requestID != nil {
        req.Header.Set("X-Request-ID", requestID.(string))
    }
    if userID := ctx.Value(UserIDKey); userID != nil {
        req.Header.Set("X-User-ID", userID.(string))
    }
    if sessionID := ctx.Value(SessionIDKey); sessionID != nil {
        req.Header.Set("X-Session-ID", sessionID.(string))
    }

    return pc.client.Do(req.WithContext(ctx))
}
```

### 3. Log Collector - Fluent Bit Configuration

Fluent Bit runs as a DaemonSet in Kubernetes, collecting logs from all containers on each node.

```go
package logging

import (
    "bytes"
    "context"
    "encoding/json"
    "fmt"
    "io"
    "net/http"
    "os"
    "path/filepath"
    "sync"
    "time"
)

// FluentBitConfig represents Fluent Bit configuration
// This would typically be a ConfigMap in Kubernetes
type FluentBitConfig struct {
    // Input configuration
    Inputs []FluentBitInput `json:"inputs"`

    // Filters for parsing and enrichment
    Filters []FluentBitFilter `json:"filters"`

    // Output destinations
    Outputs []FluentBitOutput `json:"outputs"`
}

type FluentBitInput struct {
    Name         string            `json:"name"`
    Tag          string            `json:"tag"`
    Path         string            `json:"path,omitempty"`
    Parser       string            `json:"parser,omitempty"`
    MemBuffLimit string            `json:"mem_buf_limit,omitempty"`
    Options      map[string]string `json:"options,omitempty"`
}

type FluentBitFilter struct {
    Name    string            `json:"name"`
    Match   string            `json:"match"`
    Options map[string]string `json:"options"`
}

type FluentBitOutput struct {
    Name    string            `json:"name"`
    Match   string            `json:"match"`
    Host    string            `json:"host,omitempty"`
    Port    int               `json:"port,omitempty"`
    Index   string            `json:"index,omitempty"`
    Options map[string]string `json:"options,omitempty"`
}

// GenerateFluentBitConfig generates a production Fluent Bit configuration
func GenerateFluentBitConfig() *FluentBitConfig {
    return &FluentBitConfig{
        Inputs: []FluentBitInput{
            {
                // Tail container logs from Kubernetes
                Name:         "tail",
                Tag:          "kube.*",
                Path:         "/var/log/containers/*.log",
                Parser:       "docker",
                MemBuffLimit: "5MB",
                Options: map[string]string{
                    "Skip_Long_Lines":  "On",
                    "Refresh_Interval": "10",
                    "Rotate_Wait":      "30",
                    "DB":               "/var/log/flb_kube.db",
                    "DB.Sync":          "Normal",
                },
            },
            {
                // System logs
                Name: "systemd",
                Tag:  "systemd.*",
                Options: map[string]string{
                    "Read_From_Tail": "On",
                },
            },
        },
        Filters: []FluentBitFilter{
            {
                // Enrich with Kubernetes metadata
                Name:  "kubernetes",
                Match: "kube.*",
                Options: map[string]string{
                    "Kube_URL":          "https://kubernetes.default.svc:443",
                    "Kube_CA_File":      "/var/run/secrets/kubernetes.io/serviceaccount/ca.crt",
                    "Kube_Token_File":   "/var/run/secrets/kubernetes.io/serviceaccount/token",
                    "Merge_Log":         "On",
                    "Merge_Log_Key":     "log_processed",
                    "K8S-Logging.Parser": "On",
                    "K8S-Logging.Exclude": "On",
                    "Labels":            "On",
                    "Annotations":       "Off",
                },
            },
            {
                // Parse JSON logs
                Name:  "parser",
                Match: "kube.*",
                Options: map[string]string{
                    "Key_Name":   "log",
                    "Parser":     "json",
                    "Reserve_Data": "On",
                },
            },
            {
                // Add environment label
                Name:  "modify",
                Match: "*",
                Options: map[string]string{
                    "Add": "environment production",
                },
            },
        },
        Outputs: []FluentBitOutput{
            {
                // Send to Elasticsearch
                Name:  "es",
                Match: "*",
                Host:  "elasticsearch.logging.svc.cluster.local",
                Port:  9200,
                Index: "logs",
                Options: map[string]string{
                    "Logstash_Format":   "On",
                    "Logstash_Prefix":   "logs",
                    "Retry_Limit":       "False",
                    "Replace_Dots":      "On",
                    "Suppress_Type_Name": "On",
                    "Buffer_Size":       "512KB",
                    "HTTP_User":         "${ELASTICSEARCH_USER}",
                    "HTTP_Passwd":       "${ELASTICSEARCH_PASSWORD}",
                    "tls":               "On",
                    "tls.verify":        "On",
                },
            },
            {
                // Also send to Loki for Grafana
                Name:  "loki",
                Match: "*",
                Host:  "loki.logging.svc.cluster.local",
                Port:  3100,
                Options: map[string]string{
                    "labels":        "job=fluentbit,env=production",
                    "label_keys":    "kubernetes_namespace_name,kubernetes_pod_name,level",
                    "remove_keys":   "kubernetes",
                    "line_format":   "json",
                    "batch_wait":    "1",
                    "batch_size":    "1048576",
                },
            },
        },
    }
}

// LogForwarder provides programmatic log forwarding
// Useful for sidecar patterns or direct log shipping
type LogForwarder struct {
    buffer     []LogEntry
    bufferSize int
    flushInterval time.Duration
    endpoints  []string
    client     *http.Client
    mu         sync.Mutex
    stopCh     chan struct{}
}

// NewLogForwarder creates a log forwarder
func NewLogForwarder(endpoints []string, bufferSize int, flushInterval time.Duration) *LogForwarder {
    lf := &LogForwarder{
        buffer:        make([]LogEntry, 0, bufferSize),
        bufferSize:    bufferSize,
        flushInterval: flushInterval,
        endpoints:     endpoints,
        client: &http.Client{
            Timeout: 10 * time.Second,
        },
        stopCh: make(chan struct{}),
    }

    go lf.periodicFlush()
    return lf
}

// Forward adds a log entry to the buffer
func (lf *LogForwarder) Forward(entry LogEntry) {
    lf.mu.Lock()
    defer lf.mu.Unlock()

    lf.buffer = append(lf.buffer, entry)

    if len(lf.buffer) >= lf.bufferSize {
        lf.flushLocked()
    }
}

func (lf *LogForwarder) periodicFlush() {
    ticker := time.NewTicker(lf.flushInterval)
    defer ticker.Stop()

    for {
        select {
        case <-ticker.C:
            lf.Flush()
        case <-lf.stopCh:
            return
        }
    }
}

// Flush sends buffered logs to endpoints
func (lf *LogForwarder) Flush() {
    lf.mu.Lock()
    defer lf.mu.Unlock()
    lf.flushLocked()
}

func (lf *LogForwarder) flushLocked() {
    if len(lf.buffer) == 0 {
        return
    }

    // Create batch payload
    payload, err := json.Marshal(lf.buffer)
    if err != nil {
        fmt.Fprintf(os.Stderr, "failed to marshal log buffer: %v\n", err)
        return
    }

    // Send to all endpoints (fan-out for redundancy)
    for _, endpoint := range lf.endpoints {
        go lf.sendToEndpoint(endpoint, payload)
    }

    // Clear buffer
    lf.buffer = lf.buffer[:0]
}

func (lf *LogForwarder) sendToEndpoint(endpoint string, payload []byte) {
    resp, err := lf.client.Post(endpoint, "application/json", bytes.NewReader(payload))
    if err != nil {
        fmt.Fprintf(os.Stderr, "failed to send logs to %s: %v\n", endpoint, err)
        return
    }
    defer resp.Body.Close()

    if resp.StatusCode >= 400 {
        body, _ := io.ReadAll(resp.Body)
        fmt.Fprintf(os.Stderr, "log endpoint %s returned error: %d %s\n", endpoint, resp.StatusCode, string(body))
    }
}

// Stop stops the log forwarder
func (lf *LogForwarder) Stop() {
    close(lf.stopCh)
    lf.Flush()
}
```

### 4. Log Aggregation Backend - Elasticsearch Client

```go
package logging

import (
    "bytes"
    "context"
    "encoding/json"
    "fmt"
    "io"
    "net/http"
    "strings"
    "time"
)

// ElasticsearchClient provides log storage and querying
type ElasticsearchClient struct {
    endpoints []string
    username  string
    password  string
    client    *http.Client
    index     string
}

// ElasticsearchConfig holds ES configuration
type ElasticsearchConfig struct {
    Endpoints []string
    Username  string
    Password  string
    Index     string
    Timeout   time.Duration
}

// NewElasticsearchClient creates an ES client
func NewElasticsearchClient(config ElasticsearchConfig) *ElasticsearchClient {
    return &ElasticsearchClient{
        endpoints: config.Endpoints,
        username:  config.Username,
        password:  config.Password,
        index:     config.Index,
        client: &http.Client{
            Timeout: config.Timeout,
        },
    }
}

// IndexLog indexes a single log entry
func (es *ElasticsearchClient) IndexLog(ctx context.Context, entry LogEntry) error {
    // Generate index name with date for rotation
    // e.g., logs-2024.01.15
    timestamp, _ := time.Parse(time.RFC3339Nano, entry.Timestamp)
    indexName := fmt.Sprintf("%s-%s", es.index, timestamp.Format("2006.01.02"))

    payload, err := json.Marshal(entry)
    if err != nil {
        return fmt.Errorf("failed to marshal log entry: %w", err)
    }

    // Use _doc endpoint for indexing
    url := fmt.Sprintf("%s/%s/_doc", es.endpoints[0], indexName)

    req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewReader(payload))
    if err != nil {
        return fmt.Errorf("failed to create request: %w", err)
    }

    req.Header.Set("Content-Type", "application/json")
    if es.username != "" {
        req.SetBasicAuth(es.username, es.password)
    }

    resp, err := es.client.Do(req)
    if err != nil {
        return fmt.Errorf("failed to index log: %w", err)
    }
    defer resp.Body.Close()

    if resp.StatusCode >= 400 {
        body, _ := io.ReadAll(resp.Body)
        return fmt.Errorf("elasticsearch error: %d %s", resp.StatusCode, string(body))
    }

    return nil
}

// BulkIndex indexes multiple log entries efficiently
func (es *ElasticsearchClient) BulkIndex(ctx context.Context, entries []LogEntry) error {
    if len(entries) == 0 {
        return nil
    }

    var buf bytes.Buffer

    for _, entry := range entries {
        // Generate index name
        timestamp, _ := time.Parse(time.RFC3339Nano, entry.Timestamp)
        indexName := fmt.Sprintf("%s-%s", es.index, timestamp.Format("2006.01.02"))

        // Action line
        action := map[string]interface{}{
            "index": map[string]interface{}{
                "_index": indexName,
            },
        }
        actionBytes, _ := json.Marshal(action)
        buf.Write(actionBytes)
        buf.WriteByte('\n')

        // Document line
        docBytes, _ := json.Marshal(entry)
        buf.Write(docBytes)
        buf.WriteByte('\n')
    }

    url := fmt.Sprintf("%s/_bulk", es.endpoints[0])

    req, err := http.NewRequestWithContext(ctx, "POST", url, &buf)
    if err != nil {
        return fmt.Errorf("failed to create bulk request: %w", err)
    }

    req.Header.Set("Content-Type", "application/x-ndjson")
    if es.username != "" {
        req.SetBasicAuth(es.username, es.password)
    }

    resp, err := es.client.Do(req)
    if err != nil {
        return fmt.Errorf("failed to bulk index: %w", err)
    }
    defer resp.Body.Close()

    if resp.StatusCode >= 400 {
        body, _ := io.ReadAll(resp.Body)
        return fmt.Errorf("elasticsearch bulk error: %d %s", resp.StatusCode, string(body))
    }

    return nil
}

// LogQuery represents a log search query
type LogQuery struct {
    // Time range
    StartTime time.Time
    EndTime   time.Time

    // Filters
    TraceID   string
    RequestID string
    UserID    string
    Service   string
    Level     string

    // Full-text search
    Message string

    // Pagination
    From int
    Size int

    // Sort
    SortField string
    SortOrder string // "asc" or "desc"
}

// LogSearchResult represents search results
type LogSearchResult struct {
    Total    int64
    Entries  []LogEntry
    Took     int64 // milliseconds
    ScrollID string
}

// Search searches logs with filters
func (es *ElasticsearchClient) Search(ctx context.Context, query LogQuery) (*LogSearchResult, error) {
    // Build Elasticsearch query
    must := []map[string]interface{}{
        {
            "range": map[string]interface{}{
                "timestamp": map[string]interface{}{
                    "gte": query.StartTime.Format(time.RFC3339Nano),
                    "lte": query.EndTime.Format(time.RFC3339Nano),
                },
            },
        },
    }

    // Add filters
    if query.TraceID != "" {
        must = append(must, map[string]interface{}{
            "term": map[string]interface{}{"trace_id": query.TraceID},
        })
    }
    if query.RequestID != "" {
        must = append(must, map[string]interface{}{
            "term": map[string]interface{}{"request_id": query.RequestID},
        })
    }
    if query.UserID != "" {
        must = append(must, map[string]interface{}{
            "term": map[string]interface{}{"user_id": query.UserID},
        })
    }
    if query.Service != "" {
        must = append(must, map[string]interface{}{
            "term": map[string]interface{}{"service": query.Service},
        })
    }
    if query.Level != "" {
        must = append(must, map[string]interface{}{
            "term": map[string]interface{}{"level": query.Level},
        })
    }
    if query.Message != "" {
        must = append(must, map[string]interface{}{
            "match": map[string]interface{}{"message": query.Message},
        })
    }

    esQuery := map[string]interface{}{
        "query": map[string]interface{}{
            "bool": map[string]interface{}{
                "must": must,
            },
        },
        "from": query.From,
        "size": query.Size,
        "sort": []map[string]interface{}{
            {
                "timestamp": map[string]interface{}{
                    "order": "desc",
                },
            },
        },
    }

    payload, _ := json.Marshal(esQuery)

    // Search across date-based indices
    url := fmt.Sprintf("%s/%s-*/_search", es.endpoints[0], es.index)

    req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewReader(payload))
    if err != nil {
        return nil, fmt.Errorf("failed to create search request: %w", err)
    }

    req.Header.Set("Content-Type", "application/json")
    if es.username != "" {
        req.SetBasicAuth(es.username, es.password)
    }

    resp, err := es.client.Do(req)
    if err != nil {
        return nil, fmt.Errorf("failed to search: %w", err)
    }
    defer resp.Body.Close()

    body, _ := io.ReadAll(resp.Body)

    if resp.StatusCode >= 400 {
        return nil, fmt.Errorf("elasticsearch search error: %d %s", resp.StatusCode, string(body))
    }

    // Parse response
    var esResp struct {
        Took int64 `json:"took"`
        Hits struct {
            Total struct {
                Value int64 `json:"value"`
            } `json:"total"`
            Hits []struct {
                Source LogEntry `json:"_source"`
            } `json:"hits"`
        } `json:"hits"`
    }

    if err := json.Unmarshal(body, &esResp); err != nil {
        return nil, fmt.Errorf("failed to parse response: %w", err)
    }

    entries := make([]LogEntry, len(esResp.Hits.Hits))
    for i, hit := range esResp.Hits.Hits {
        entries[i] = hit.Source
    }

    return &LogSearchResult{
        Total:   esResp.Hits.Total.Value,
        Entries: entries,
        Took:    esResp.Took,
    }, nil
}

// GetLogsByTraceID retrieves all logs for a trace
func (es *ElasticsearchClient) GetLogsByTraceID(ctx context.Context, traceID string, startTime, endTime time.Time) ([]LogEntry, error) {
    result, err := es.Search(ctx, LogQuery{
        StartTime: startTime,
        EndTime:   endTime,
        TraceID:   traceID,
        Size:      10000, // Adjust based on expected trace size
    })
    if err != nil {
        return nil, err
    }
    return result.Entries, nil
}
```

### 5. Log Analysis and Alerting

```go
package logging

import (
    "context"
    "fmt"
    "regexp"
    "sync"
    "time"
)

// LogAnalyzer provides real-time log analysis and alerting
type LogAnalyzer struct {
    rules      []AlertRule
    es         *ElasticsearchClient
    alertSink  AlertSink
    logger     *Logger
    mu         sync.RWMutex

    // Rate limiting for alerts
    alertCounts map[string]int
    resetTime   time.Time
}

// AlertRule defines when to generate an alert
type AlertRule struct {
    Name        string
    Description string

    // Matching criteria
    Service     string         // Match specific service
    Level       string         // Match log level (error, fatal)
    MessageRegex *regexp.Regexp // Match message pattern

    // Thresholds
    Threshold   int           // Number of matches to trigger
    Window      time.Duration // Time window for threshold

    // Alert configuration
    Severity    AlertSeverity
    Labels      map[string]string
}

type AlertSeverity string

const (
    SeverityInfo     AlertSeverity = "info"
    SeverityWarning  AlertSeverity = "warning"
    SeverityCritical AlertSeverity = "critical"
)

// Alert represents a generated alert
type Alert struct {
    Name        string            `json:"name"`
    Description string            `json:"description"`
    Severity    AlertSeverity     `json:"severity"`
    Service     string            `json:"service"`
    Message     string            `json:"message"`
    Count       int               `json:"count"`
    Window      time.Duration     `json:"window"`
    Timestamp   time.Time         `json:"timestamp"`
    Labels      map[string]string `json:"labels"`
    SampleLogs  []LogEntry        `json:"sample_logs"`
}

// AlertSink is the destination for alerts
type AlertSink interface {
    Send(ctx context.Context, alert Alert) error
}

// NewLogAnalyzer creates a log analyzer
func NewLogAnalyzer(es *ElasticsearchClient, alertSink AlertSink, logger *Logger) *LogAnalyzer {
    return &LogAnalyzer{
        rules:       make([]AlertRule, 0),
        es:          es,
        alertSink:   alertSink,
        logger:      logger,
        alertCounts: make(map[string]int),
        resetTime:   time.Now().Add(time.Minute),
    }
}

// AddRule adds an alert rule
func (la *LogAnalyzer) AddRule(rule AlertRule) {
    la.mu.Lock()
    defer la.mu.Unlock()
    la.rules = append(la.rules, rule)
}

// CreateDefaultRules creates common alerting rules
func (la *LogAnalyzer) CreateDefaultRules() {
    la.AddRule(AlertRule{
        Name:        "high_error_rate",
        Description: "High rate of error logs detected",
        Level:       "error",
        Threshold:   100,
        Window:      time.Minute,
        Severity:    SeverityWarning,
    })

    la.AddRule(AlertRule{
        Name:        "fatal_errors",
        Description: "Fatal errors detected - immediate attention required",
        Level:       "fatal",
        Threshold:   1,
        Window:      time.Minute,
        Severity:    SeverityCritical,
    })

    la.AddRule(AlertRule{
        Name:        "database_connection_errors",
        Description: "Database connection errors detected",
        MessageRegex: regexp.MustCompile(`(?i)(database|db|postgres|mysql|mongo).*connection.*(fail|error|refused|timeout)`),
        Threshold:   5,
        Window:      time.Minute,
        Severity:    SeverityCritical,
    })

    la.AddRule(AlertRule{
        Name:        "out_of_memory",
        Description: "Out of memory conditions detected",
        MessageRegex: regexp.MustCompile(`(?i)(out of memory|OOM|memory exhausted|cannot allocate)`),
        Threshold:   1,
        Window:      time.Minute,
        Severity:    SeverityCritical,
    })

    la.AddRule(AlertRule{
        Name:        "authentication_failures",
        Description: "High rate of authentication failures",
        MessageRegex: regexp.MustCompile(`(?i)(auth|login|authentication).*(fail|denied|invalid|error)`),
        Threshold:   50,
        Window:      time.Minute,
        Severity:    SeverityWarning,
    })

    la.AddRule(AlertRule{
        Name:        "rate_limiting_active",
        Description: "Rate limiting is being applied",
        MessageRegex: regexp.MustCompile(`(?i)rate.?limit(ed|ing)?`),
        Threshold:   100,
        Window:      time.Minute,
        Severity:    SeverityInfo,
    })
}

// Analyze checks a log entry against all rules
func (la *LogAnalyzer) Analyze(ctx context.Context, entry LogEntry) {
    la.mu.RLock()
    rules := la.rules
    la.mu.RUnlock()

    for _, rule := range rules {
        if la.matches(entry, rule) {
            la.recordMatch(ctx, entry, rule)
        }
    }
}

// matches checks if a log entry matches a rule
func (la *LogAnalyzer) matches(entry LogEntry, rule AlertRule) bool {
    // Check service
    if rule.Service != "" && entry.Service != rule.Service {
        return false
    }

    // Check level
    if rule.Level != "" && entry.Level != rule.Level {
        return false
    }

    // Check message regex
    if rule.MessageRegex != nil && !rule.MessageRegex.MatchString(entry.Message) {
        return false
    }

    return true
}

// recordMatch records a rule match and potentially fires an alert
func (la *LogAnalyzer) recordMatch(ctx context.Context, entry LogEntry, rule AlertRule) {
    la.mu.Lock()
    defer la.mu.Unlock()

    // Reset counters if window has passed
    if time.Now().After(la.resetTime) {
        la.alertCounts = make(map[string]int)
        la.resetTime = time.Now().Add(rule.Window)
    }

    key := fmt.Sprintf("%s:%s", rule.Name, entry.Service)
    la.alertCounts[key]++

    if la.alertCounts[key] == rule.Threshold {
        // Threshold reached, fire alert
        alert := Alert{
            Name:        rule.Name,
            Description: rule.Description,
            Severity:    rule.Severity,
            Service:     entry.Service,
            Message:     entry.Message,
            Count:       rule.Threshold,
            Window:      rule.Window,
            Timestamp:   time.Now(),
            Labels:      rule.Labels,
            SampleLogs:  []LogEntry{entry},
        }

        go func() {
            if err := la.alertSink.Send(ctx, alert); err != nil {
                la.logger.Error(ctx, "failed to send alert", err, map[string]interface{}{
                    "rule": rule.Name,
                })
            }
        }()
    }
}

// RunPeriodicAnalysis runs scheduled log analysis queries
func (la *LogAnalyzer) RunPeriodicAnalysis(ctx context.Context) {
    ticker := time.NewTicker(time.Minute)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            la.runAnalysis(ctx)
        }
    }
}

func (la *LogAnalyzer) runAnalysis(ctx context.Context) {
    endTime := time.Now()
    startTime := endTime.Add(-time.Minute)

    la.mu.RLock()
    rules := la.rules
    la.mu.RUnlock()

    for _, rule := range rules {
        query := LogQuery{
            StartTime: startTime,
            EndTime:   endTime,
            Level:     rule.Level,
            Service:   rule.Service,
            Size:      0, // We only need count
        }

        result, err := la.es.Search(ctx, query)
        if err != nil {
            la.logger.Error(ctx, "analysis query failed", err, map[string]interface{}{
                "rule": rule.Name,
            })
            continue
        }

        if result.Total >= int64(rule.Threshold) {
            alert := Alert{
                Name:        rule.Name,
                Description: rule.Description,
                Severity:    rule.Severity,
                Count:       int(result.Total),
                Window:      rule.Window,
                Timestamp:   time.Now(),
                Labels:      rule.Labels,
            }

            if err := la.alertSink.Send(ctx, alert); err != nil {
                la.logger.Error(ctx, "failed to send alert", err)
            }
        }
    }
}

// LogAnomalyDetector detects unusual log patterns
type LogAnomalyDetector struct {
    baselineCounts map[string][]int // Historical counts per hour
    es             *ElasticsearchClient
    logger         *Logger
    mu             sync.RWMutex
}

// DetectAnomalies compares current log volume to baseline
func (lad *LogAnomalyDetector) DetectAnomalies(ctx context.Context) ([]Anomaly, error) {
    var anomalies []Anomaly

    endTime := time.Now()
    startTime := endTime.Add(-time.Hour)
    currentHour := endTime.Hour()

    // Query error counts per service
    result, err := lad.es.Search(ctx, LogQuery{
        StartTime: startTime,
        EndTime:   endTime,
        Level:     "error",
        Size:      0,
    })
    if err != nil {
        return nil, err
    }

    // Compare to baseline for this hour
    lad.mu.RLock()
    baseline := lad.baselineCounts["error"]
    lad.mu.RUnlock()

    if len(baseline) > currentHour {
        expectedCount := baseline[currentHour]
        actualCount := int(result.Total)

        // Alert if 2x baseline
        if actualCount > expectedCount*2 {
            anomalies = append(anomalies, Anomaly{
                Type:     "elevated_errors",
                Expected: expectedCount,
                Actual:   actualCount,
                Ratio:    float64(actualCount) / float64(expectedCount),
            })
        }
    }

    return anomalies, nil
}

type Anomaly struct {
    Type     string
    Expected int
    Actual   int
    Ratio    float64
}
```

### 6. Log Retention and Lifecycle Management

```go
package logging

import (
    "bytes"
    "context"
    "encoding/json"
    "fmt"
    "io"
    "net/http"
    "time"
)

// LogLifecycleManager manages log retention and archival
type LogLifecycleManager struct {
    es       *ElasticsearchClient
    policies []RetentionPolicy
    logger   *Logger
}

// RetentionPolicy defines how long to keep logs
type RetentionPolicy struct {
    Name        string
    IndexPattern string        // e.g., "logs-*"

    // Lifecycle phases
    HotDays     int           // Days in hot storage (SSD)
    WarmDays    int           // Days in warm storage (HDD)
    ColdDays    int           // Days in cold storage (S3)
    DeleteAfter int           // Total retention days

    // Optimization
    ForceMergeSegments int    // Merge to N segments when moving to warm
}

// NewLogLifecycleManager creates a lifecycle manager
func NewLogLifecycleManager(es *ElasticsearchClient, logger *Logger) *LogLifecycleManager {
    return &LogLifecycleManager{
        es:     es,
        logger: logger,
    }
}

// CreateDefaultPolicies creates standard retention policies
func (llm *LogLifecycleManager) CreateDefaultPolicies() {
    llm.policies = []RetentionPolicy{
        {
            Name:         "application-logs",
            IndexPattern: "logs-*",
            HotDays:      7,
            WarmDays:     30,
            ColdDays:     90,
            DeleteAfter:  365,
            ForceMergeSegments: 1,
        },
        {
            Name:         "audit-logs",
            IndexPattern: "audit-*",
            HotDays:      30,
            WarmDays:     180,
            ColdDays:     365,
            DeleteAfter:  2555, // 7 years for compliance
            ForceMergeSegments: 1,
        },
        {
            Name:         "debug-logs",
            IndexPattern: "debug-*",
            HotDays:      1,
            WarmDays:     0,
            ColdDays:     0,
            DeleteAfter:  7,
            ForceMergeSegments: 1,
        },
    }
}

// CreateILMPolicy creates an Elasticsearch ILM policy
func (llm *LogLifecycleManager) CreateILMPolicy(ctx context.Context, policy RetentionPolicy) error {
    ilmPolicy := map[string]interface{}{
        "policy": map[string]interface{}{
            "phases": map[string]interface{}{
                "hot": map[string]interface{}{
                    "min_age": "0ms",
                    "actions": map[string]interface{}{
                        "rollover": map[string]interface{}{
                            "max_size":    "50GB",
                            "max_age":     "1d",
                            "max_primary_shard_size": "25GB",
                        },
                        "set_priority": map[string]interface{}{
                            "priority": 100,
                        },
                    },
                },
                "warm": map[string]interface{}{
                    "min_age": fmt.Sprintf("%dd", policy.HotDays),
                    "actions": map[string]interface{}{
                        "shrink": map[string]interface{}{
                            "number_of_shards": 1,
                        },
                        "forcemerge": map[string]interface{}{
                            "max_num_segments": policy.ForceMergeSegments,
                        },
                        "allocate": map[string]interface{}{
                            "require": map[string]interface{}{
                                "data": "warm",
                            },
                        },
                        "set_priority": map[string]interface{}{
                            "priority": 50,
                        },
                    },
                },
                "cold": map[string]interface{}{
                    "min_age": fmt.Sprintf("%dd", policy.HotDays+policy.WarmDays),
                    "actions": map[string]interface{}{
                        "allocate": map[string]interface{}{
                            "require": map[string]interface{}{
                                "data": "cold",
                            },
                        },
                        "set_priority": map[string]interface{}{
                            "priority": 0,
                        },
                    },
                },
                "delete": map[string]interface{}{
                    "min_age": fmt.Sprintf("%dd", policy.DeleteAfter),
                    "actions": map[string]interface{}{
                        "delete": map[string]interface{}{},
                    },
                },
            },
        },
    }

    payload, _ := json.Marshal(ilmPolicy)

    url := fmt.Sprintf("%s/_ilm/policy/%s", llm.es.endpoints[0], policy.Name)

    req, err := http.NewRequestWithContext(ctx, "PUT", url, bytes.NewReader(payload))
    if err != nil {
        return fmt.Errorf("failed to create request: %w", err)
    }

    req.Header.Set("Content-Type", "application/json")
    if llm.es.username != "" {
        req.SetBasicAuth(llm.es.username, llm.es.password)
    }

    resp, err := llm.es.client.Do(req)
    if err != nil {
        return fmt.Errorf("failed to create ILM policy: %w", err)
    }
    defer resp.Body.Close()

    if resp.StatusCode >= 400 {
        body, _ := io.ReadAll(resp.Body)
        return fmt.Errorf("ILM policy error: %d %s", resp.StatusCode, string(body))
    }

    llm.logger.Info(ctx, "created ILM policy", map[string]interface{}{
        "policy": policy.Name,
        "hot_days": policy.HotDays,
        "warm_days": policy.WarmDays,
        "cold_days": policy.ColdDays,
        "delete_after": policy.DeleteAfter,
    })

    return nil
}

// ApplyPolicyToIndex applies an ILM policy to an index template
func (llm *LogLifecycleManager) ApplyPolicyToIndex(ctx context.Context, policyName, indexPattern string) error {
    template := map[string]interface{}{
        "index_patterns": []string{indexPattern},
        "template": map[string]interface{}{
            "settings": map[string]interface{}{
                "index.lifecycle.name":      policyName,
                "index.lifecycle.rollover_alias": indexPattern[:len(indexPattern)-1], // Remove *
                "number_of_shards":          3,
                "number_of_replicas":        1,
                "codec":                     "best_compression",
            },
        },
    }

    payload, _ := json.Marshal(template)

    url := fmt.Sprintf("%s/_index_template/%s", llm.es.endpoints[0], policyName)

    req, err := http.NewRequestWithContext(ctx, "PUT", url, bytes.NewReader(payload))
    if err != nil {
        return fmt.Errorf("failed to create request: %w", err)
    }

    req.Header.Set("Content-Type", "application/json")
    if llm.es.username != "" {
        req.SetBasicAuth(llm.es.username, llm.es.password)
    }

    resp, err := llm.es.client.Do(req)
    if err != nil {
        return fmt.Errorf("failed to apply index template: %w", err)
    }
    defer resp.Body.Close()

    if resp.StatusCode >= 400 {
        body, _ := io.ReadAll(resp.Body)
        return fmt.Errorf("index template error: %d %s", resp.StatusCode, string(body))
    }

    return nil
}

// CalculateStorageCosts estimates storage costs based on retention
func (llm *LogLifecycleManager) CalculateStorageCosts(dailyLogVolumeGB float64, policy RetentionPolicy) StorageCostEstimate {
    // Typical storage costs (AWS pricing as reference)
    const (
        hotCostPerGBMonth  = 0.10  // SSD storage
        warmCostPerGBMonth = 0.03  // HDD storage
        coldCostPerGBMonth = 0.01  // S3 storage
    )

    hotVolumeGB := dailyLogVolumeGB * float64(policy.HotDays)
    warmVolumeGB := dailyLogVolumeGB * float64(policy.WarmDays)
    coldVolumeGB := dailyLogVolumeGB * float64(policy.ColdDays)

    // Compression ratios
    const (
        warmCompression = 0.5 // 50% compression in warm
        coldCompression = 0.3 // 70% compression in cold
    )

    warmVolumeGB *= warmCompression
    coldVolumeGB *= coldCompression

    hotCost := hotVolumeGB * hotCostPerGBMonth
    warmCost := warmVolumeGB * warmCostPerGBMonth
    coldCost := coldVolumeGB * coldCostPerGBMonth

    return StorageCostEstimate{
        HotStorageGB:   hotVolumeGB,
        WarmStorageGB:  warmVolumeGB,
        ColdStorageGB:  coldVolumeGB,
        HotCostMonth:   hotCost,
        WarmCostMonth:  warmCost,
        ColdCostMonth:  coldCost,
        TotalCostMonth: hotCost + warmCost + coldCost,
    }
}

type StorageCostEstimate struct {
    HotStorageGB   float64
    WarmStorageGB  float64
    ColdStorageGB  float64
    HotCostMonth   float64
    WarmCostMonth  float64
    ColdCostMonth  float64
    TotalCostMonth float64
}
```

---

## 🏗️ Architecture

### Distributed Logging Pipeline

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                    DISTRIBUTED LOGGING ARCHITECTURE                          │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              APPLICATION LAYER                                        │   │
│  │                                                                                       │   │
│  │   ┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐      │   │
│  │   │   Service   │     │   Service   │     │   Service   │     │   Service   │      │   │
│  │   │      A      │     │      B      │     │      C      │     │      D      │      │   │
│  │   └──────┬──────┘     └──────┬──────┘     └──────┬──────┘     └──────┬──────┘      │   │
│  │          │                   │                   │                   │              │   │
│  │          │ Structured Logger (JSON + Correlation IDs)                │              │   │
│  │          │                   │                   │                   │              │   │
│  │          ▼                   ▼                   ▼                   ▼              │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────┐      │   │
│  │   │                           STDOUT/STDERR                                  │      │   │
│  │   └─────────────────────────────────────────────────────────────────────────┘      │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                              │                                              │
│                                              ▼                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              COLLECTION LAYER                                        │   │
│  │                                                                                       │   │
│  │   ┌───────────────────────────────────────────────────────────────────────────┐      │   │
│  │   │                    Fluent Bit DaemonSet                                    │      │   │
│  │   │                                                                            │      │   │
│  │   │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐       │      │   │
│  │   │  │   Node 1    │  │   Node 2    │  │   Node 3    │  │   Node N    │       │      │   │
│  │   │  │  FluentBit  │  │  FluentBit  │  │  FluentBit  │  │  FluentBit  │       │      │   │
│  │   │  │             │  │             │  │             │  │             │       │      │   │
│  │   │  │ • Tail logs │  │ • Tail logs │  │ • Tail logs │  │ • Tail logs │       │      │   │
│  │   │  │ • Parse     │  │ • Parse     │  │ • Parse     │  │ • Parse     │       │      │   │
│  │   │  │ • K8s meta  │  │ • K8s meta  │  │ • K8s meta  │  │ • K8s meta  │       │      │   │
│  │   │  │ • Buffer    │  │ • Buffer    │  │ • Buffer    │  │ • Buffer    │       │      │   │
│  │   │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘       │      │   │
│  │   │         │                │                │                │               │      │   │
│  │   └─────────┼────────────────┼────────────────┼────────────────┼───────────────┘      │   │
│  └─────────────┼────────────────┼────────────────┼────────────────┼─────────────────────┘   │
│                │                │                │                │                         │
│                └────────────────┼────────────────┼────────────────┘                         │
│                                 │                │                                          │
│                                 ▼                ▼                                          │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              STREAMING LAYER                                         │   │
│  │                                                                                       │   │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │   │
│  │   │                              Kafka Cluster                                    │   │   │
│  │   │                                                                               │   │   │
│  │   │   ┌─────────────────────────────────────────────────────────────────────┐   │   │   │
│  │   │   │  Topic: logs-raw                                                     │   │   │   │
│  │   │   │  Partitions: 12  │  Retention: 3 days  │  Replication: 3            │   │   │   │
│  │   │   └─────────────────────────────────────────────────────────────────────┘   │   │   │
│  │   │                                     │                                        │   │   │
│  │   └─────────────────────────────────────┼────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────┼────────────────────────────────────────────┘   │
│                                            │                                               │
│                    ┌───────────────────────┼───────────────────────┐                       │
│                    │                       │                       │                       │
│                    ▼                       ▼                       ▼                       │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              STORAGE LAYER                                           │   │
│  │                                                                                       │   │
│  │   ┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐      │   │
│  │   │    Elasticsearch     │  │        Loki          │  │    S3 (Archive)      │      │   │
│  │   │                      │  │                      │  │                      │      │   │
│  │   │  • Full-text search  │  │  • Label-indexed     │  │  • Long-term         │      │   │
│  │   │  • Aggregations      │  │  • Cost-effective    │  │  • Compliance        │      │   │
│  │   │  • Complex queries   │  │  • Grafana native    │  │  • Glacier tiering   │      │   │
│  │   │                      │  │                      │  │                      │      │   │
│  │   │  HOT → WARM → COLD   │  │  Retention: 30 days  │  │  Retention: 7 years  │      │   │
│  │   └──────────┬───────────┘  └──────────┬───────────┘  └──────────────────────┘      │   │
│  │              │                         │                                             │   │
│  └──────────────┼─────────────────────────┼─────────────────────────────────────────────┘   │
│                 │                         │                                                │
│                 ▼                         ▼                                                │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              QUERY LAYER                                             │   │
│  │                                                                                       │   │
│  │   ┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐      │   │
│  │   │       Kibana         │  │       Grafana        │  │      Log API         │      │   │
│  │   │                      │  │                      │  │                      │      │   │
│  │   │  • Dashboards        │  │  • Loki explorer     │  │  • Programmatic      │      │   │
│  │   │  • Discover          │  │  • Unified view      │  │  • Integration       │      │   │
│  │   │  • Alerting          │  │  • Alerts            │  │  • Automation        │      │   │
│  │   └──────────────────────┘  └──────────────────────┘  └──────────────────────┘      │   │
│  │                                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                             │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Request Correlation Flow

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                           REQUEST CORRELATION FLOW                                       │
├─────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                          │
│  User Request                                                                            │
│       │                                                                                  │
│       ▼                                                                                  │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐   │
│  │                           API Gateway                                              │   │
│  │  • Generate Trace ID:    trace-abc123                                             │   │
│  │  • Generate Request ID:  req-xyz789                                               │   │
│  │  • Extract User ID:      user-456                                                 │   │
│  │                                                                                    │   │
│  │  Log: {"trace_id":"trace-abc123","request_id":"req-xyz789","user_id":"user-456", │   │
│  │        "message":"request_started","path":"/api/orders"}                          │   │
│  └───────────────────────────────────┬──────────────────────────────────────────────┘   │
│                                      │                                                   │
│                    Headers: X-Trace-ID, X-Request-ID, X-User-ID                         │
│                                      │                                                   │
│               ┌──────────────────────┼──────────────────────┐                           │
│               │                      │                      │                           │
│               ▼                      ▼                      ▼                           │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐             │
│  │   Order Service     │  │  Payment Service    │  │  Inventory Service  │             │
│  │                     │  │                     │  │                     │             │
│  │ trace-abc123        │  │ trace-abc123        │  │ trace-abc123        │             │
│  │ span-order-001      │  │ span-payment-002    │  │ span-inventory-003  │             │
│  │ req-xyz789          │  │ req-xyz789          │  │ req-xyz789          │             │
│  │ user-456            │  │ user-456            │  │ user-456            │             │
│  └─────────────────────┘  └─────────────────────┘  └─────────────────────┘             │
│                                                                                          │
│  QUERY: trace_id:trace-abc123                                                           │
│                                                                                          │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐   │
│  │  SEARCH RESULTS                                                                    │   │
│  │                                                                                    │   │
│  │  10:23:45.001  api-gateway       request_started                                  │   │
│  │  10:23:45.015  order-service     creating_order                                   │   │
│  │  10:23:45.023  payment-service   processing_payment                               │   │
│  │  10:23:45.045  inventory-service checking_stock                                   │   │
│  │  10:23:45.089  inventory-service stock_reserved                                   │   │
│  │  10:23:45.156  payment-service   payment_completed                                │   │
│  │  10:23:45.178  order-service     order_created                                    │   │
│  │  10:23:45.189  api-gateway       request_completed (188ms)                        │   │
│  │                                                                                    │   │
│  │  Total: 8 log entries across 4 services                                           │   │
│  └──────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                          │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Log Storage Solutions

| Solution | Strengths | Weaknesses | Best For |
|----------|-----------|------------|----------|
| **Elasticsearch** | Full-text search, aggregations, mature | Resource-heavy, complex operations | Complex queries, dashboards |
| **Loki** | Cost-effective, Grafana native, simple | No full-text index, label-based only | Kubernetes, Prometheus shops |
| **Splunk** | Enterprise features, compliance | Very expensive, vendor lock-in | Enterprise with budget |
| **CloudWatch Logs** | AWS native, low ops overhead | Expensive at scale, limited queries | AWS-centric, small scale |
| **Datadog Logs** | Great UX, unified platform | Expensive, cloud-only | Teams valuing DX |

### Structured vs Unstructured Logging

| Aspect | Structured (JSON) | Unstructured (Text) |
|--------|-------------------|---------------------|
| **Parseability** | Always machine-readable | Requires custom parsers |
| **Query performance** | Fast field-based search | Requires full-text scan |
| **Storage size** | 20-50% larger | Smaller |
| **Human readability** | Requires tooling | Directly readable |
| **Schema evolution** | Add fields freely | Format changes break parsers |
| **Aggregations** | Easy | Difficult to impossible |
| **Context propagation** | Natural fit | Awkward string formatting |

### Centralized vs Distributed Logging

| Aspect | Centralized | Distributed |
|--------|-------------|-------------|
| **Query experience** | Single pane of glass | Multiple systems |
| **Reliability** | Single point of failure | No SPOF |
| **Cost** | Higher (central cluster) | Lower (edge storage) |
| **Compliance** | Easier to secure | Complex access control |
| **Latency** | Higher (network hop) | Local queries fast |

---

## 📝 Summary

Distributed logging is the foundation of observability in distributed systems. Without centralized, structured, and correlated logs, debugging production issues becomes an exercise in frustration.

**Key principles:**

1. **Structure everything**: JSON with consistent fields, never free-form text
2. **Correlate across services**: Trace ID, request ID, user ID in every log line
3. **Collect centrally**: Fluent Bit DaemonSet collecting from all containers
4. **Store intelligently**: Hot/warm/cold tiers with appropriate retention
5. **Query efficiently**: Proper indexing and time-bounded queries
6. **Alert proactively**: Pattern detection before customers report issues

**The logging maturity model:**

| Level | Description | Capabilities |
|-------|-------------|--------------|
| **1. Chaos** | `fmt.Println` everywhere | Grep individual containers |
| **2. Structured** | JSON logging with fields | Local queries work |
| **3. Centralized** | All logs in one place | Cross-service queries |
| **4. Correlated** | Trace IDs everywhere | Follow requests |
| **5. Analyzed** | Anomaly detection, alerting | Proactive issue detection |

Start at Level 3. You can retrofit structure (Level 2) later, but you cannot debug production without centralization. Correlation (Level 4) should be your immediate next step it transforms logging from "we have logs" to "we can use logs."

---

## ❓ Questions to Think About

### 1. How do we handle log correlation when services use different programming languages and frameworks?

When your distributed system spans Go, Python, Java, and Node.js services, maintaining consistent correlation requires a language-agnostic approach.

**The solution is standardizing on HTTP headers for context propagation:**

All services must:
1. Read `X-Trace-ID`, `X-Request-ID`, `X-User-ID` from incoming requests
2. Include these IDs in every log line
3. Propagate these headers to downstream HTTP calls
4. Propagate context through async messaging (Kafka headers, SQS attributes)

Each language has different logging libraries, but they all support structured JSON output. Create a thin wrapper in each language that ensures consistent field names:

```go
// Go: {"trace_id":"abc","level":"info","message":"..."}
// Python: {"trace_id":"abc","level":"info","message":"..."}
// Java: {"trace_id":"abc","level":"info","message":"..."}
```

The key is that field names match exactly `trace_id`, not `traceId` or `TraceID`. Different serialization of the same field name breaks aggregation queries.

For async messaging, embed correlation context in message headers or envelope. When a Kafka consumer picks up a message, it extracts the trace ID from Kafka headers and sets it in the processing context.

---

### 2. What's the cost-effective approach to log retention when compliance requires 7 years of audit logs?

Seven years of logs at modern application scale (100GB/day) equals 255TB. Storing this in Elasticsearch would cost millions annually.

**The tiered approach:**

1. **Hot (7 days)**: Full-featured Elasticsearch on SSD. Fast queries, full text search. Cost: $0.10/GB/month
2. **Warm (30 days)**: Elasticsearch on HDD with force-merged segments. Slower but searchable. Cost: $0.03/GB/month
3. **Cold (90 days)**: S3 with Elasticsearch searchable snapshots. Minutes to restore. Cost: $0.01/GB/month
4. **Archive (7 years)**: S3 Glacier Deep Archive. Hours to restore, rarely accessed. Cost: $0.00099/GB/month

**Key optimizations:**
- Enable best_compression codec (reduces size 30-40%)
- Aggregate old logs (hourly summaries instead of individual entries)
- Keep only audit logs for compliance; delete debug logs after 7 days
- Use index lifecycle management (ILM) to automate transitions

The compliance trick: You don't need to query 7-year-old logs instantly. Archive them with metadata (date range, services) that lets you restore specific time periods when auditors request them.

---

### 3. How do we prevent logging from impacting application performance?

Synchronous logging can block your application's critical path. At 10,000 requests per second, even 1ms logging overhead adds 10 seconds of latency per second.

**Async logging with back-pressure:**

```go
type AsyncLogger struct {
    buffer   chan LogEntry
    overflow atomic.Int64
}

func (l *AsyncLogger) Log(entry LogEntry) {
    select {
    case l.buffer <- entry:
        // Logged successfully
    default:
        // Buffer full, increment drop counter
        l.overflow.Add(1)
    }
}
```

The buffer provides non-blocking writes. A background goroutine drains the buffer and writes to stdout. If the buffer fills (back-pressure), we drop logs rather than block the application.

**Performance guidelines:**
- Buffer size: 10,000-100,000 entries
- Flush interval: 100ms
- Drop policy: Always drop rather than block
- Monitor: Track `overflow` counter as a metric
- Sampling: At extreme scale, sample DEBUG logs (1 in 100)

The dropped log counter is itself a signal if you're dropping logs, either reduce logging volume or scale log collection.

---

### 4. How should we handle sensitive data (PII, credentials) in logs?

Logs containing unredacted passwords, credit card numbers, or personal data create security incidents and compliance violations.

**Defense in depth:**

1. **Prevention at source**: Never pass sensitive data to log functions
2. **Field redaction**: Identify sensitive fields and mask them
3. **Scanning**: Post-process logs to detect accidental exposure
4. **Access control**: Restrict who can query production logs

```go
var sensitivePatterns = []struct {
    Pattern *regexp.Regexp
    Replace string
}{
    {regexp.MustCompile(`\b\d{16}\b`), "[CARD_REDACTED]"},
    {regexp.MustCompile(`password["\s:=]+\S+`), "password=[REDACTED]"},
    {regexp.MustCompile(`\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b`), "[EMAIL_REDACTED]"},
}

func Sanitize(logLine string) string {
    for _, s := range sensitivePatterns {
        logLine = s.Pattern.ReplaceAllString(logLine, s.Replace)
    }
    return logLine
}
```

For high-compliance environments, consider tokenization: replace sensitive values with tokens that map back to the original values in a separate, heavily secured system.

---

### 5. How do we handle log volume spikes during incidents?

The irony of logging: when you need logs most (during incidents), you generate the most logs (error storms), which overwhelms your logging infrastructure.

**Adaptive sampling:**

```go
type AdaptiveSampler struct {
    baseRate    float64
    currentRate float64
    mu          sync.RWMutex
}

func (s *AdaptiveSampler) AdjustRate(currentQPS, targetQPS float64) {
    s.mu.Lock()
    defer s.mu.Unlock()

    if currentQPS > targetQPS {
        // Reduce sampling rate proportionally
        s.currentRate = s.baseRate * (targetQPS / currentQPS)
    } else {
        s.currentRate = s.baseRate
    }
}

func (s *AdaptiveSampler) ShouldLog() bool {
    s.mu.RLock()
    rate := s.currentRate
    s.mu.RUnlock()
    return rand.Float64() < rate
}
```

**Additional strategies:**
- **Deduplication**: Group identical error messages, log once with count
- **Priority queues**: ERROR/FATAL logs bypass sampling
- **Circuit breaker**: If log storage fails, buffer locally and retry
- **Edge aggregation**: Aggregate logs on nodes before shipping

The goal is graceful degradation: lose some DEBUG/INFO logs during spikes but never lose ERROR/FATAL logs that explain the incident.

---

### 6. What's the right granularity for log levels?

Teams often abuse log levels DEBUG everywhere in development, then change to INFO in production and lose visibility.

**Level semantics that work:**

| Level | Meaning | Production Use |
|-------|---------|----------------|
| **DEBUG** | Developer troubleshooting | Sampled or off |
| **INFO** | Business events, request lifecycle | Always on |
| **WARN** | Recoverable issues, degraded service | Always on |
| **ERROR** | Failed operations, requires attention | Always on, alerts |
| **FATAL** | Process cannot continue | Always on, pages |

**The test**: If production never logs a particular line, it's DEBUG. If operators need it during incidents, it's INFO or above.

**Dynamic log levels**: Support runtime level changes without restarting:

```go
func (l *Logger) SetLevel(level LogLevel) {
    atomic.StoreInt32((*int32)(&l.level), int32(level))
}
```

This allows temporarily enabling DEBUG for specific services during incident investigation without redeployment.

---

### 7. How do we correlate logs with metrics and traces (the three pillars of observability)?

Logs, metrics, and traces should reference each other. When you see a latency spike in metrics, you should jump to traces for that time window, then to logs for the slow spans.

**The correlation key is time + identifiers:**

```go
type UnifiedContext struct {
    TraceID     string
    SpanID      string
    RequestID   string

    // Same fields used in:
    // - Prometheus labels
    // - Trace span tags
    // - Log fields
}
```

**Implementation:**
1. **Exemplars**: Prometheus metrics can include trace IDs as exemplars. When you see a spike, click to see trace.
2. **Trace-to-logs**: Jaeger/Tempo can link to Loki/ES logs using trace ID.
3. **Logs-to-trace**: Log entries with trace IDs are clickable links to trace UI.

**Grafana as unified UI**: Grafana can query Prometheus (metrics), Tempo (traces), and Loki (logs), providing a single interface that correlates across all three.

The key investment is consistent labeling: service name, environment, and version must be identical across logs, metrics, and traces.

---

### 8. How do we ensure logs survive container restarts and node failures?

Container logs stored locally are lost when containers restart. Nodes can fail, losing all container logs on that node.

**The reliable pipeline:**

1. **Stdout to container runtime**: Applications write to stdout, captured by containerd/Docker
2. **Container runtime to local file**: `/var/log/containers/*.log`
3. **DaemonSet to buffer**: Fluent Bit tails files, buffers in memory and local disk
4. **Buffer to Kafka**: Kafka provides durability with replication
5. **Kafka to storage**: Consumers write to ES/Loki

**Key durability features:**
- **Fluent Bit disk buffer**: Survives Fluent Bit restarts
- **Kafka replication**: Survives broker failures
- **ES replication**: Survives node failures

**The edge case**: If a node fails catastrophically (power loss), any logs in Fluent Bit's memory buffer are lost. For zero-loss guarantees, applications must write to persistent volume, but this sacrifices performance.

Practical compromise: Accept that 0-5 seconds of logs may be lost in catastrophic node failures. The cost of truly durable logging (persistent volumes, sync writes) is rarely worth it.

---

### 9. How should log formats evolve without breaking downstream systems?

Your log format will change as you add fields, rename fields, or change field types. If downstream systems (Elasticsearch mappings, alert rules, dashboards) expect specific formats, changes break them.

**Schema evolution strategies:**

1. **Additive only**: Only add new fields, never remove or rename
2. **Versioning**: Include `log_version` field, support multiple versions in consumers
3. **Aliasing**: In Elasticsearch, use aliases for field names that may change
4. **Deprecation periods**: Mark old fields as deprecated, remove after N months

```go
type LogEntry struct {
    // Version for schema evolution
    Version int `json:"log_version"`

    // Old field (deprecated, will be removed 2024-06)
    OldField string `json:"old_field,omitempty"`

    // New field (replaces old_field)
    NewField string `json:"new_field,omitempty"`
}
```

**Testing log changes:**
- Parse production logs with new schema before deployment
- Run dashboards against shadow index with new format
- Alert on parse failures as a canary

The key is treating log format as a public API contract with deprecation policies.

---

### 10. What logging strategy should small teams adopt before investing in full infrastructure?

Full logging infrastructure (ELK, Loki, Fluent Bit) requires operational expertise. Small teams can start simpler.

**Minimum viable logging:**

1. **Structured JSON to stdout**: This never becomes technical debt
2. **CloudWatch Logs or Datadog**: Managed services, zero ops overhead
3. **Correlation IDs**: Add trace ID header propagation from day one
4. **Centralized search**: Even CloudWatch Insights beats `kubectl logs`

**Growth path:**

| Team Size | Log Volume | Solution |
|-----------|------------|----------|
| 1-5 engineers | <10GB/day | CloudWatch Logs, Datadog |
| 5-15 engineers | 10-100GB/day | Managed Elasticsearch, Loki on EKS |
| 15+ engineers | >100GB/day | Self-managed ELK, dedicated team |

**The trap to avoid**: Don't build custom log infrastructure until you've exhausted managed options. The operational cost of running Elasticsearch in production is substantial.

Start with structure and correlation. These are cheap to implement and provide 80% of the debugging value. Infrastructure scale can come later.

---

*Next in Part 45: We'll explore metrics and monitoring the quantitative counterpart to logging that enables dashboards, alerting, and capacity planning.*
