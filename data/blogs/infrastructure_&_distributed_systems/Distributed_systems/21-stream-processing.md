---
title: "Stream Processing in Distributed Systems"
description: "Real-time data processing using streaming architectures, windowing, stateful operators, and fault tolerance."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["stream-processing", "real-time", "kafka", "distributed-computing"]
date: "2024-02-21"
author: "DevSwiftTools"
readtime: "50"
---

# Module 21: Stream Processing

---

## 🔥 The Problem

We're building a fraud detection system for a payment processor. They handle 50,000 transactions per second. When a fraudulent transaction occurs, they need to block it in real-time not after a nightly batch job discovers it. By then, the money is gone.

**The batch processing problem:**

Our current system runs hourly MapReduce jobs. A fraud pattern detected at 2:47 PM won't trigger an alert until the 3:00 PM batch completes at 3:23 PM. In those 36 minutes, a compromised card can rack up $50,000 in charges across 200 transactions.

**Real-time requirements we face:**

| Scenario | Latency requirement | Why batch fails |
|----------|---------------------|-----------------|
| Fraud detection | < 100ms | Money lost before detection |
| Stock trading | < 10ms | Price moved, opportunity gone |
| IoT monitoring | < 1 second | Equipment damage before alert |
| Ad bidding | < 50ms | Auction closes, bid lost |
| Live dashboards | < 5 seconds | Stale data misleads decisions |

**The challenges of real-time:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     STREAM PROCESSING CHALLENGES                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. UNBOUNDED DATA                                                       │
│     Batch: Process 1 million records, done.                             │
│     Stream: Records keep coming forever. When do we "finish"?           │
│                                                                          │
│  2. OUT-OF-ORDER ARRIVAL                                                 │
│     Event A happened at 10:00:00                                        │
│     Event B happened at 10:00:01                                        │
│     But B arrives first due to network delay.                           │
│     How do we compute "events in the last minute" correctly?            │
│                                                                          │
│  3. LATE DATA                                                            │
│     Mobile user goes through tunnel at 10:00:00                         │
│     Phone reconnects at 10:05:00, sends events from 10:00               │
│     Our 10:00 window already closed. What do we do?                     │
│                                                                          │
│  4. EXACTLY-ONCE SEMANTICS                                               │
│     Processor crashes after writing to DB, before acknowledging.        │
│     On restart, do we reprocess? What if that means duplicate charges?  │
│                                                                          │
│  5. STATEFUL OPERATIONS                                                  │
│     "Alert if user makes > 5 purchases in 10 minutes"                   │
│     We need to remember previous purchases. Where? How?                 │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 💡 Inspiration

Stream processing evolved from multiple lineages:

**1970s-1980s: Complex Event Processing (CEP)**
Financial institutions needed to detect patterns in market data streams. Rule-based engines processed events to trigger alerts.

**2000s: Data Stream Management Systems (DSMS)**
Academic research (Aurora, Borealis, STREAM) explored continuous queries over data streams. Key concepts: windows, watermarks, out-of-order handling.

**2004: Google MapReduce**
Revolutionized batch processing but couldn't handle real-time. This highlighted the need for a streaming equivalent.

**2011: Apache Storm (Twitter)**
First widely-adopted open-source stream processor. Introduced "at-least-once" processing with tuples and bolts. Fast but no exactly-once guarantees.

**2014: Apache Kafka + Kafka Streams**
Log-based architecture enables replay and exactly-once semantics. "The database inside-out."

**2015: Apache Flink**
Unified batch and streaming with proper event-time handling, watermarks, and exactly-once state management. Set the modern standard.

**Key insight**: The streaming world borrowed concepts from databases (joins, aggregations, consistency) but adapted them for unbounded, continuously arriving data.

| Concept | Batch equivalent | Stream adaptation |
|---------|-----------------|-------------------|
| Dataset | Bounded file | Unbounded stream |
| Query | Run once, complete | Continuous, never ends |
| Aggregation | GROUP BY all data | Windowed aggregation |
| Join | Full join | Temporal join (within window) |
| Consistency | Read committed | At-least-once / exactly-once |

---

## 🛠️ The Solution

Stream processing treats data as a continuous flow of events. Instead of "process this file," we define transformations that run forever, processing each event as it arrives.

### Overview

| Component | Purpose |
|-----------|---------|
| Source | Ingests events (Kafka, Kinesis, Pulsar) |
| Operator | Transforms events (map, filter, aggregate) |
| State | Stores intermediate results (windowed counts) |
| Sink | Outputs results (database, API, another stream) |
| Checkpoint | Saves state for fault tolerance |
| Watermark | Tracks event-time progress |

### Processing Guarantees

| Guarantee | Meaning | Use case |
|-----------|---------|----------|
| At-most-once | May lose events | Logging, metrics (acceptable loss) |
| At-least-once | No loss, may duplicate | Default for most systems |
| Exactly-once | No loss, no duplicates | Financial transactions |

### Window Types

| Window | Description | Use case |
|--------|-------------|----------|
| Tumbling | Fixed-size, non-overlapping | Hourly reports |
| Sliding | Fixed-size, overlapping | Moving averages |
| Session | Activity-based, variable size | User sessions |
| Global | All data | Lifetime aggregations |

---

## 🔍 Detailed Explanation

### Core Types and Interfaces

```go
package stream

import (
    "context"
    "encoding/json"
    "fmt"
    "sync"
    "time"
)

// Event represents a single record in the stream.
// Every event has a key (for partitioning), value (the data),
// and timestamp (when it actually occurred, not when we received it).
type Event struct {
    Key       string      `json:"key"`
    Value     interface{} `json:"value"`
    Timestamp time.Time   `json:"timestamp"`
    Headers   map[string]string `json:"headers,omitempty"`
}

// EventTime returns the event's timestamp for windowing.
func (e Event) EventTime() time.Time {
    return e.Timestamp
}

// Source produces events from an external system.
type Source interface {
    // Open initializes the source (connect to Kafka, etc.)
    Open(ctx context.Context) error

    // Read returns a channel of events. Closes when ctx is cancelled.
    Read(ctx context.Context) (<-chan Event, error)

    // Commit acknowledges successful processing up to this offset.
    Commit(ctx context.Context, offset Offset) error

    // Close releases resources.
    Close() error
}

// Offset represents a position in the source stream.
type Offset struct {
    Partition int   `json:"partition"`
    Position  int64 `json:"position"`
}

// Sink writes processed events to an external system.
type Sink interface {
    Open(ctx context.Context) error
    Write(ctx context.Context, events []Event) error
    Flush(ctx context.Context) error
    Close() error
}

// Processor transforms events. Stateless or stateful.
type Processor interface {
    Process(ctx context.Context, event Event) ([]Event, error)
}

// ProcessorFunc adapts a function to the Processor interface.
type ProcessorFunc func(ctx context.Context, event Event) ([]Event, error)

func (f ProcessorFunc) Process(ctx context.Context, event Event) ([]Event, error) {
    return f(ctx, event)
}

// Watermark indicates that all events with timestamp <= Watermark have arrived.
// Used to trigger window computations and handle late data.
type Watermark struct {
    Timestamp time.Time
}

// WatermarkGenerator produces watermarks based on observed events.
type WatermarkGenerator interface {
    // OnEvent updates internal state based on observed event timestamp.
    OnEvent(eventTime time.Time)

    // CurrentWatermark returns the current watermark.
    CurrentWatermark() Watermark

    // AllowedLateness returns how late an event can be and still be processed.
    AllowedLateness() time.Duration
}

// BoundedOutOfOrdernessWatermarkGenerator allows events to arrive
// out of order within a bounded lateness.
type BoundedOutOfOrdernessWatermarkGenerator struct {
    maxLateness     time.Duration
    maxObservedTime time.Time
    mu              sync.Mutex
}

func NewBoundedOutOfOrdernessWatermarkGenerator(maxLateness time.Duration) *BoundedOutOfOrdernessWatermarkGenerator {
    return &BoundedOutOfOrdernessWatermarkGenerator{
        maxLateness: maxLateness,
    }
}

func (g *BoundedOutOfOrdernessWatermarkGenerator) OnEvent(eventTime time.Time) {
    g.mu.Lock()
    defer g.mu.Unlock()

    if eventTime.After(g.maxObservedTime) {
        g.maxObservedTime = eventTime
    }
}

func (g *BoundedOutOfOrdernessWatermarkGenerator) CurrentWatermark() Watermark {
    g.mu.Lock()
    defer g.mu.Unlock()

    // Watermark = max observed time - max lateness
    // Events older than this are considered late
    watermarkTime := g.maxObservedTime.Add(-g.maxLateness)
    return Watermark{Timestamp: watermarkTime}
}

func (g *BoundedOutOfOrdernessWatermarkGenerator) AllowedLateness() time.Duration {
    return g.maxLateness
}
```

### Stream Processor with Parallelism

```go
package stream

import (
    "context"
    "fmt"
    "hash/fnv"
    "log"
    "sync"
    "time"
)

// StreamProcessor orchestrates the processing pipeline.
type StreamProcessor struct {
    source      Source
    processors  []Processor
    sink        Sink
    parallelism int
    watermarkGen WatermarkGenerator

    // Checkpointing
    checkpointInterval time.Duration
    checkpointStore    CheckpointStore

    // Metrics
    eventsProcessed int64
    processingLag   time.Duration
    mu              sync.Mutex
}

type StreamProcessorConfig struct {
    Parallelism        int
    CheckpointInterval time.Duration
    MaxLateness        time.Duration
}

func NewStreamProcessor(
    source Source,
    sink Sink,
    config StreamProcessorConfig,
    processors ...Processor,
) *StreamProcessor {
    return &StreamProcessor{
        source:             source,
        processors:         processors,
        sink:               sink,
        parallelism:        config.Parallelism,
        checkpointInterval: config.CheckpointInterval,
        watermarkGen:       NewBoundedOutOfOrdernessWatermarkGenerator(config.MaxLateness),
    }
}

// Run starts the stream processor. Blocks until ctx is cancelled.
func (sp *StreamProcessor) Run(ctx context.Context) error {
    // Open source and sink
    if err := sp.source.Open(ctx); err != nil {
        return fmt.Errorf("failed to open source: %w", err)
    }
    defer sp.source.Close()

    if err := sp.sink.Open(ctx); err != nil {
        return fmt.Errorf("failed to open sink: %w", err)
    }
    defer sp.sink.Close()

    // Read events from source
    events, err := sp.source.Read(ctx)
    if err != nil {
        return fmt.Errorf("failed to read from source: %w", err)
    }

    // Partition events to workers by key
    workerChans := make([]chan Event, sp.parallelism)
    for i := 0; i < sp.parallelism; i++ {
        workerChans[i] = make(chan Event, 1000)
    }

    // Start workers
    var wg sync.WaitGroup
    for i := 0; i < sp.parallelism; i++ {
        wg.Add(1)
        go func(workerID int, input <-chan Event) {
            defer wg.Done()
            sp.worker(ctx, workerID, input)
        }(i, workerChans[i])
    }

    // Start checkpointing goroutine
    go sp.checkpointLoop(ctx)

    // Distribute events to workers by key
    go func() {
        for event := range events {
            // Update watermark
            sp.watermarkGen.OnEvent(event.Timestamp)

            // Partition by key hash
            partition := sp.partitionByKey(event.Key)
            select {
            case workerChans[partition] <- event:
            case <-ctx.Done():
                return
            }
        }
        // Close worker channels when source is exhausted
        for _, ch := range workerChans {
            close(ch)
        }
    }()

    wg.Wait()
    return sp.sink.Flush(ctx)
}

func (sp *StreamProcessor) partitionByKey(key string) int {
    h := fnv.New32a()
    h.Write([]byte(key))
    return int(h.Sum32()) % sp.parallelism
}

func (sp *StreamProcessor) worker(ctx context.Context, id int, events <-chan Event) {
    batch := make([]Event, 0, 100)
    flushInterval := time.NewTicker(100 * time.Millisecond)
    defer flushInterval.Stop()

    for {
        select {
        case <-ctx.Done():
            sp.flushBatch(ctx, batch)
            return

        case event, ok := <-events:
            if !ok {
                sp.flushBatch(ctx, batch)
                return
            }

            // Process through all processors
            results := []Event{event}
            for _, proc := range sp.processors {
                var newResults []Event
                for _, e := range results {
                    output, err := proc.Process(ctx, e)
                    if err != nil {
                        log.Printf("worker %d: processor error: %v", id, err)
                        continue
                    }
                    newResults = append(newResults, output...)
                }
                results = newResults
            }

            // Add to batch
            batch = append(batch, results...)

            // Flush if batch is large enough
            if len(batch) >= 100 {
                sp.flushBatch(ctx, batch)
                batch = batch[:0]
            }

        case <-flushInterval.C:
            if len(batch) > 0 {
                sp.flushBatch(ctx, batch)
                batch = batch[:0]
            }
        }
    }
}

func (sp *StreamProcessor) flushBatch(ctx context.Context, batch []Event) {
    if len(batch) == 0 {
        return
    }

    if err := sp.sink.Write(ctx, batch); err != nil {
        log.Printf("sink write error: %v", err)
    }

    sp.mu.Lock()
    sp.eventsProcessed += int64(len(batch))
    sp.mu.Unlock()
}

func (sp *StreamProcessor) checkpointLoop(ctx context.Context) {
    ticker := time.NewTicker(sp.checkpointInterval)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            sp.checkpoint(ctx)
        }
    }
}

func (sp *StreamProcessor) checkpoint(ctx context.Context) {
    // Save current state and offset to durable storage
    // This enables exactly-once semantics on recovery
    if sp.checkpointStore != nil {
        // Implementation depends on state and sink
    }
}

type CheckpointStore interface {
    Save(ctx context.Context, checkpoint Checkpoint) error
    Load(ctx context.Context) (*Checkpoint, error)
}

type Checkpoint struct {
    Offset     Offset
    State      []byte
    Timestamp  time.Time
}
```

### Windowing Implementation

Windows group unbounded streams into bounded chunks for aggregation.

```go
package stream

import (
    "context"
    "fmt"
    "sort"
    "sync"
    "time"
)

// Window represents a bounded collection of events.
type Window interface {
    // Start returns the window's start time.
    Start() time.Time

    // End returns the window's end time.
    End() time.Time

    // Add adds an event to this window.
    Add(event Event)

    // Events returns all events in this window.
    Events() []Event

    // Clear removes all events.
    Clear()
}

// WindowAssigner determines which windows an event belongs to.
type WindowAssigner interface {
    // AssignWindows returns the windows this event belongs to.
    AssignWindows(event Event) []TimeWindow

    // GetWindowSize returns the window size (for tumbling/sliding).
    GetWindowSize() time.Duration
}

// TimeWindow represents a window bounded by start and end times.
type TimeWindow struct {
    StartTime time.Time
    EndTime   time.Time
    events    []Event
    mu        sync.Mutex
}

func NewTimeWindow(start, end time.Time) *TimeWindow {
    return &TimeWindow{
        StartTime: start,
        EndTime:   end,
    }
}

func (w *TimeWindow) Start() time.Time { return w.StartTime }
func (w *TimeWindow) End() time.Time   { return w.EndTime }

func (w *TimeWindow) Add(event Event) {
    w.mu.Lock()
    defer w.mu.Unlock()
    w.events = append(w.events, event)
}

func (w *TimeWindow) Events() []Event {
    w.mu.Lock()
    defer w.mu.Unlock()
    result := make([]Event, len(w.events))
    copy(result, w.events)
    return result
}

func (w *TimeWindow) Clear() {
    w.mu.Lock()
    defer w.mu.Unlock()
    w.events = nil
}

func (w *TimeWindow) Contains(t time.Time) bool {
    return !t.Before(w.StartTime) && t.Before(w.EndTime)
}

func (w *TimeWindow) Key() string {
    return fmt.Sprintf("%d-%d", w.StartTime.UnixNano(), w.EndTime.UnixNano())
}

// TumblingWindowAssigner assigns each event to exactly one window.
// Windows are fixed-size and non-overlapping.
//
// Example: 5-minute tumbling windows
// [00:00-00:05) [00:05-00:10) [00:10-00:15) ...
type TumblingWindowAssigner struct {
    size time.Duration
}

func NewTumblingWindowAssigner(size time.Duration) *TumblingWindowAssigner {
    return &TumblingWindowAssigner{size: size}
}

func (a *TumblingWindowAssigner) AssignWindows(event Event) []TimeWindow {
    // Calculate window start by truncating to window size
    windowStart := event.Timestamp.Truncate(a.size)
    windowEnd := windowStart.Add(a.size)

    return []TimeWindow{
        {StartTime: windowStart, EndTime: windowEnd},
    }
}

func (a *TumblingWindowAssigner) GetWindowSize() time.Duration {
    return a.size
}

// SlidingWindowAssigner assigns events to multiple overlapping windows.
// Windows have a fixed size and slide by a fixed interval.
//
// Example: 10-minute windows, 5-minute slide
// [00:00-00:10) [00:05-00:15) [00:10-00:20) ...
// Event at 00:07 belongs to both [00:00-00:10) and [00:05-00:15)
type SlidingWindowAssigner struct {
    size  time.Duration
    slide time.Duration
}

func NewSlidingWindowAssigner(size, slide time.Duration) *SlidingWindowAssigner {
    return &SlidingWindowAssigner{size: size, slide: slide}
}

func (a *SlidingWindowAssigner) AssignWindows(event Event) []TimeWindow {
    var windows []TimeWindow

    // Find all windows that contain this event
    // Last window that could contain this event starts at:
    // event.Timestamp - (event.Timestamp mod slide)
    lastStart := event.Timestamp.Truncate(a.slide)

    // First window that could contain this event ends at:
    // lastStart + size
    // So first window starts at: lastStart + size - size = lastStart - (size - slide)

    for windowStart := lastStart.Add(-(a.size - a.slide)); ; windowStart = windowStart.Add(a.slide) {
        windowEnd := windowStart.Add(a.size)

        if windowStart.After(event.Timestamp) {
            break
        }

        if !windowEnd.Before(event.Timestamp) && !windowEnd.Equal(event.Timestamp) {
            windows = append(windows, TimeWindow{
                StartTime: windowStart,
                EndTime:   windowEnd,
            })
        }

        if windowStart.After(event.Timestamp) {
            break
        }
    }

    return windows
}

func (a *SlidingWindowAssigner) GetWindowSize() time.Duration {
    return a.size
}

// SessionWindowAssigner groups events by activity sessions.
// A session ends when there's a gap of more than the specified duration.
//
// Example: 30-minute session gap
// User clicks at 10:00, 10:05, 10:10, 10:45, 10:50
// Results in two sessions: [10:00-10:10] and [10:45-10:50]
type SessionWindowAssigner struct {
    gap time.Duration
}

func NewSessionWindowAssigner(gap time.Duration) *SessionWindowAssigner {
    return &SessionWindowAssigner{gap: gap}
}

// For sessions, we need a different approach we merge windows dynamically.
// This returns a "seed" window that will be merged with adjacent windows.
func (a *SessionWindowAssigner) AssignWindows(event Event) []TimeWindow {
    // Create a point window that will be merged with others
    return []TimeWindow{
        {
            StartTime: event.Timestamp,
            EndTime:   event.Timestamp.Add(a.gap),
        },
    }
}

func (a *SessionWindowAssigner) GetWindowSize() time.Duration {
    return a.gap
}

// SessionWindowMerger handles the dynamic merging of session windows.
type SessionWindowMerger struct {
    gap      time.Duration
    sessions map[string]*SessionState // key -> session
    mu       sync.Mutex
}

type SessionState struct {
    Key       string
    StartTime time.Time
    EndTime   time.Time
    Events    []Event
}

func NewSessionWindowMerger(gap time.Duration) *SessionWindowMerger {
    return &SessionWindowMerger{
        gap:      gap,
        sessions: make(map[string]*SessionState),
    }
}

func (m *SessionWindowMerger) Add(event Event) *SessionState {
    m.mu.Lock()
    defer m.mu.Unlock()

    session, exists := m.sessions[event.Key]

    if !exists {
        // New session
        session = &SessionState{
            Key:       event.Key,
            StartTime: event.Timestamp,
            EndTime:   event.Timestamp.Add(m.gap),
            Events:    []Event{event},
        }
        m.sessions[event.Key] = session
        return nil // No completed session yet
    }

    // Check if event extends current session
    if event.Timestamp.Before(session.EndTime) {
        // Within session gap, extend session
        session.Events = append(session.Events, event)
        if event.Timestamp.Add(m.gap).After(session.EndTime) {
            session.EndTime = event.Timestamp.Add(m.gap)
        }
        if event.Timestamp.Before(session.StartTime) {
            session.StartTime = event.Timestamp
        }
        return nil
    }

    // Gap exceeded, complete old session and start new one
    completedSession := session
    m.sessions[event.Key] = &SessionState{
        Key:       event.Key,
        StartTime: event.Timestamp,
        EndTime:   event.Timestamp.Add(m.gap),
        Events:    []Event{event},
    }

    return completedSession
}

// GetExpiredSessions returns sessions that haven't received events
// for longer than the session gap.
func (m *SessionWindowMerger) GetExpiredSessions(currentWatermark time.Time) []*SessionState {
    m.mu.Lock()
    defer m.mu.Unlock()

    var expired []*SessionState
    for key, session := range m.sessions {
        if session.EndTime.Before(currentWatermark) {
            expired = append(expired, session)
            delete(m.sessions, key)
        }
    }
    return expired
}

// WindowOperator applies a window function to events.
type WindowOperator struct {
    assigner    WindowAssigner
    aggregator  WindowAggregator
    trigger     WindowTrigger
    watermarkGen WatermarkGenerator

    windows map[string]map[string]*TimeWindow // key -> windowKey -> window
    mu      sync.Mutex
}

// WindowAggregator computes a result from a window's events.
type WindowAggregator interface {
    Aggregate(key string, window Window) Event
}

// WindowTrigger determines when to emit a window's results.
type WindowTrigger interface {
    // OnElement is called for each element added to a window.
    OnElement(event Event, window Window) TriggerResult

    // OnProcessingTime is called when a processing-time timer fires.
    OnProcessingTime(time time.Time, window Window) TriggerResult

    // OnEventTime is called when the watermark passes the window end.
    OnEventTime(watermark Watermark, window Window) TriggerResult
}

type TriggerResult int

const (
    TriggerContinue TriggerResult = iota // Don't emit yet
    TriggerFire                          // Emit window result
    TriggerFireAndPurge                  // Emit and clear window
)

func NewWindowOperator(
    assigner WindowAssigner,
    aggregator WindowAggregator,
    trigger WindowTrigger,
    watermarkGen WatermarkGenerator,
) *WindowOperator {
    return &WindowOperator{
        assigner:     assigner,
        aggregator:   aggregator,
        trigger:      trigger,
        watermarkGen: watermarkGen,
        windows:      make(map[string]map[string]*TimeWindow),
    }
}

func (wo *WindowOperator) Process(ctx context.Context, event Event) ([]Event, error) {
    wo.mu.Lock()
    defer wo.mu.Unlock()

    // Update watermark
    wo.watermarkGen.OnEvent(event.Timestamp)
    watermark := wo.watermarkGen.CurrentWatermark()

    // Check for late data
    if event.Timestamp.Before(watermark.Timestamp) {
        // Event is late. Options:
        // 1. Drop it (simplest)
        // 2. Send to side output for later processing
        // 3. Update window if within allowed lateness
        allowedLateness := wo.watermarkGen.AllowedLateness()
        if event.Timestamp.Before(watermark.Timestamp.Add(-allowedLateness)) {
            // Too late, drop
            return nil, nil
        }
        // Within allowed lateness, continue processing
    }

    // Assign event to windows
    assignedWindows := wo.assigner.AssignWindows(event)

    // Get or create windows for this key
    keyWindows, ok := wo.windows[event.Key]
    if !ok {
        keyWindows = make(map[string]*TimeWindow)
        wo.windows[event.Key] = keyWindows
    }

    // Add event to each assigned window
    for _, w := range assignedWindows {
        windowKey := w.Key()
        window, exists := keyWindows[windowKey]
        if !exists {
            window = NewTimeWindow(w.StartTime, w.EndTime)
            keyWindows[windowKey] = window
        }
        window.Add(event)

        // Check trigger
        wo.trigger.OnElement(event, window)
    }

    // Check which windows should fire based on watermark
    var results []Event
    for key, keyWindows := range wo.windows {
        for windowKey, window := range keyWindows {
            result := wo.trigger.OnEventTime(watermark, window)
            if result == TriggerFire || result == TriggerFireAndPurge {
                // Aggregate and emit
                outputEvent := wo.aggregator.Aggregate(key, window)
                results = append(results, outputEvent)

                if result == TriggerFireAndPurge {
                    delete(keyWindows, windowKey)
                }
            }
        }
    }

    return results, nil
}

// EventTimeTrigger fires when watermark passes window end.
type EventTimeTrigger struct{}

func (t *EventTimeTrigger) OnElement(event Event, window Window) TriggerResult {
    return TriggerContinue
}

func (t *EventTimeTrigger) OnProcessingTime(time time.Time, window Window) TriggerResult {
    return TriggerContinue
}

func (t *EventTimeTrigger) OnEventTime(watermark Watermark, window Window) TriggerResult {
    if watermark.Timestamp.After(window.End()) || watermark.Timestamp.Equal(window.End()) {
        return TriggerFireAndPurge
    }
    return TriggerContinue
}

// CountAggregator counts events in a window.
type CountAggregator struct{}

func (a *CountAggregator) Aggregate(key string, window Window) Event {
    events := window.Events()
    return Event{
        Key:       key,
        Value:     map[string]interface{}{"count": len(events)},
        Timestamp: window.End(),
    }
}

// SumAggregator sums a numeric field.
type SumAggregator struct {
    Field string
}

func (a *SumAggregator) Aggregate(key string, window Window) Event {
    var sum float64
    for _, e := range window.Events() {
        if m, ok := e.Value.(map[string]interface{}); ok {
            if v, ok := m[a.Field].(float64); ok {
                sum += v
            }
        }
    }
    return Event{
        Key: key,
        Value: map[string]interface{}{
            "sum":          sum,
            "window_start": window.Start(),
            "window_end":   window.End(),
        },
        Timestamp: window.End(),
    }
}
```

### Stateful Processing

Stateful operators maintain information across events critical for deduplication, sessionization, and pattern detection.

```go
package stream

import (
    "context"
    "encoding/json"
    "sync"
    "time"
)

// StateStore provides keyed state for stateful processors.
type StateStore interface {
    // Get retrieves a value by key.
    Get(key string) ([]byte, error)

    // Put stores a value.
    Put(key string, value []byte) error

    // Delete removes a key.
    Delete(key string) error

    // Range iterates over keys with a given prefix.
    Range(prefix string, fn func(key string, value []byte) bool) error
}

// RocksDBStateStore would be the production implementation.
// For illustration, we use an in-memory store.
type InMemoryStateStore struct {
    data map[string][]byte
    mu   sync.RWMutex
}

func NewInMemoryStateStore() *InMemoryStateStore {
    return &InMemoryStateStore{
        data: make(map[string][]byte),
    }
}

func (s *InMemoryStateStore) Get(key string) ([]byte, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()
    return s.data[key], nil
}

func (s *InMemoryStateStore) Put(key string, value []byte) error {
    s.mu.Lock()
    defer s.mu.Unlock()
    s.data[key] = value
    return nil
}

func (s *InMemoryStateStore) Delete(key string) error {
    s.mu.Lock()
    defer s.mu.Unlock()
    delete(s.data, key)
    return nil
}

func (s *InMemoryStateStore) Range(prefix string, fn func(key string, value []byte) bool) error {
    s.mu.RLock()
    defer s.mu.RUnlock()
    for k, v := range s.data {
        if len(k) >= len(prefix) && k[:len(prefix)] == prefix {
            if !fn(k, v) {
                break
            }
        }
    }
    return nil
}

// StatefulProcessor wraps a processor with state access.
type StatefulProcessor struct {
    store StateStore
    fn    func(ctx context.Context, event Event, state StateStore) ([]Event, error)
}

func NewStatefulProcessor(
    store StateStore,
    fn func(ctx context.Context, event Event, state StateStore) ([]Event, error),
) *StatefulProcessor {
    return &StatefulProcessor{store: store, fn: fn}
}

func (p *StatefulProcessor) Process(ctx context.Context, event Event) ([]Event, error) {
    return p.fn(ctx, event, p.store)
}

// DeduplicationProcessor filters duplicate events within a time window.
// Uses state to track seen event IDs.
func NewDeduplicationProcessor(store StateStore, ttl time.Duration) *StatefulProcessor {
    return NewStatefulProcessor(store, func(ctx context.Context, event Event, state StateStore) ([]Event, error) {
        // Create dedup key from event
        type dedupableEvent interface {
            DeduplicationKey() string
        }

        var dedupKey string
        if de, ok := event.Value.(dedupableEvent); ok {
            dedupKey = de.DeduplicationKey()
        } else {
            // Use JSON hash as fallback
            data, _ := json.Marshal(event.Value)
            dedupKey = event.Key + ":" + string(data)
        }

        // Check if seen
        stateKey := "dedup:" + dedupKey
        existing, _ := state.Get(stateKey)
        if existing != nil {
            // Duplicate, filter out
            return nil, nil
        }

        // Mark as seen with expiry timestamp
        expiry := time.Now().Add(ttl)
        state.Put(stateKey, []byte(expiry.Format(time.RFC3339)))

        return []Event{event}, nil
    })
}

// RunningCountProcessor maintains a running count per key.
func NewRunningCountProcessor(store StateStore) *StatefulProcessor {
    return NewStatefulProcessor(store, func(ctx context.Context, event Event, state StateStore) ([]Event, error) {
        stateKey := "count:" + event.Key

        // Get current count
        var count int64
        if existing, _ := state.Get(stateKey); existing != nil {
            json.Unmarshal(existing, &count)
        }

        // Increment
        count++

        // Store
        data, _ := json.Marshal(count)
        state.Put(stateKey, data)

        // Emit updated count
        return []Event{{
            Key: event.Key,
            Value: map[string]interface{}{
                "count": count,
                "event": event.Value,
            },
            Timestamp: event.Timestamp,
        }}, nil
    })
}

// FraudDetectionProcessor detects suspicious patterns.
// Example: Alert if more than 5 transactions in 10 minutes.
func NewFraudDetectionProcessor(
    store StateStore,
    maxTransactions int,
    timeWindow time.Duration,
) *StatefulProcessor {
    return NewStatefulProcessor(store, func(ctx context.Context, event Event, state StateStore) ([]Event, error) {
        stateKey := "fraud:" + event.Key

        // State: list of transaction timestamps
        var timestamps []time.Time
        if existing, _ := state.Get(stateKey); existing != nil {
            json.Unmarshal(existing, &timestamps)
        }

        // Add current transaction
        timestamps = append(timestamps, event.Timestamp)

        // Remove old transactions outside window
        cutoff := event.Timestamp.Add(-timeWindow)
        var recent []time.Time
        for _, ts := range timestamps {
            if ts.After(cutoff) {
                recent = append(recent, ts)
            }
        }
        timestamps = recent

        // Store updated state
        data, _ := json.Marshal(timestamps)
        state.Put(stateKey, data)

        // Check threshold
        var results []Event
        if len(timestamps) > maxTransactions {
            results = append(results, Event{
                Key: event.Key,
                Value: map[string]interface{}{
                    "alert":        "fraud_suspected",
                    "transactions": len(timestamps),
                    "window":       timeWindow.String(),
                    "event":        event.Value,
                },
                Timestamp: event.Timestamp,
            })
        }

        // Always pass through original event
        results = append(results, event)
        return results, nil
    })
}

// PatternDetector detects sequences of events.
// Example: Detect login -> failed_purchase -> customer_service_call pattern.
type PatternDetector struct {
    store   StateStore
    pattern []string
    timeout time.Duration
}

type PatternState struct {
    MatchedEvents []PatternEvent `json:"matched_events"`
    NextIndex     int            `json:"next_index"`
    StartTime     time.Time      `json:"start_time"`
}

type PatternEvent struct {
    Type      string    `json:"type"`
    Timestamp time.Time `json:"timestamp"`
}

func NewPatternDetector(store StateStore, pattern []string, timeout time.Duration) *StatefulProcessor {
    return NewStatefulProcessor(store, func(ctx context.Context, event Event, state StateStore) ([]Event, error) {
        eventType := ""
        if m, ok := event.Value.(map[string]interface{}); ok {
            if t, ok := m["type"].(string); ok {
                eventType = t
            }
        }

        stateKey := "pattern:" + event.Key

        // Load current pattern state
        var patternState PatternState
        if existing, _ := state.Get(stateKey); existing != nil {
            json.Unmarshal(existing, &patternState)
        }

        // Check for timeout (pattern must complete within timeout)
        if !patternState.StartTime.IsZero() &&
            event.Timestamp.Sub(patternState.StartTime) > timeout {
            // Reset pattern
            patternState = PatternState{}
        }

        // Check if current event matches next expected event
        if patternState.NextIndex < len(pattern) &&
            pattern[patternState.NextIndex] == eventType {

            if patternState.NextIndex == 0 {
                patternState.StartTime = event.Timestamp
            }

            patternState.MatchedEvents = append(patternState.MatchedEvents, PatternEvent{
                Type:      eventType,
                Timestamp: event.Timestamp,
            })
            patternState.NextIndex++

            // Check if pattern complete
            if patternState.NextIndex == len(pattern) {
                // Pattern matched! Emit alert.
                alertEvent := Event{
                    Key: event.Key,
                    Value: map[string]interface{}{
                        "alert":    "pattern_matched",
                        "pattern":  pattern,
                        "events":   patternState.MatchedEvents,
                        "duration": event.Timestamp.Sub(patternState.StartTime).String(),
                    },
                    Timestamp: event.Timestamp,
                }

                // Reset pattern state
                state.Delete(stateKey)

                return []Event{alertEvent, event}, nil
            }
        }

        // Save state
        data, _ := json.Marshal(patternState)
        state.Put(stateKey, data)

        return []Event{event}, nil
    })
}
```

### Stream Joins

Join two streams based on matching keys within a time window.

```go
package stream

import (
    "context"
    "sync"
    "time"
)

// StreamJoiner joins two streams within a time window.
type StreamJoiner struct {
    leftBuffer  map[string][]TimestampedEvent
    rightBuffer map[string][]TimestampedEvent
    mu          sync.Mutex
    windowSize  time.Duration
    joinFn      JoinFunction
    outputCh    chan Event
}

type TimestampedEvent struct {
    Event     Event
    Timestamp time.Time
}

type JoinFunction func(left, right Event) Event

func NewStreamJoiner(windowSize time.Duration, joinFn JoinFunction) *StreamJoiner {
    sj := &StreamJoiner{
        leftBuffer:  make(map[string][]TimestampedEvent),
        rightBuffer: make(map[string][]TimestampedEvent),
        windowSize:  windowSize,
        joinFn:      joinFn,
        outputCh:    make(chan Event, 1000),
    }
    go sj.cleanupLoop()
    return sj
}

// AddLeft adds an event from the left stream.
func (j *StreamJoiner) AddLeft(event Event) []Event {
    j.mu.Lock()
    defer j.mu.Unlock()

    // Store in left buffer
    j.leftBuffer[event.Key] = append(j.leftBuffer[event.Key], TimestampedEvent{
        Event:     event,
        Timestamp: event.Timestamp,
    })

    // Check for matches in right buffer
    var results []Event
    if rightEvents, ok := j.rightBuffer[event.Key]; ok {
        for _, rightEvent := range rightEvents {
            if j.inWindow(event.Timestamp, rightEvent.Timestamp) {
                result := j.joinFn(event, rightEvent.Event)
                results = append(results, result)
            }
        }
    }

    return results
}

// AddRight adds an event from the right stream.
func (j *StreamJoiner) AddRight(event Event) []Event {
    j.mu.Lock()
    defer j.mu.Unlock()

    // Store in right buffer
    j.rightBuffer[event.Key] = append(j.rightBuffer[event.Key], TimestampedEvent{
        Event:     event,
        Timestamp: event.Timestamp,
    })

    // Check for matches in left buffer
    var results []Event
    if leftEvents, ok := j.leftBuffer[event.Key]; ok {
        for _, leftEvent := range leftEvents {
            if j.inWindow(leftEvent.Timestamp, event.Timestamp) {
                result := j.joinFn(leftEvent.Event, event)
                results = append(results, result)
            }
        }
    }

    return results
}

func (j *StreamJoiner) inWindow(t1, t2 time.Time) bool {
    diff := t1.Sub(t2)
    if diff < 0 {
        diff = -diff
    }
    return diff <= j.windowSize
}

func (j *StreamJoiner) cleanupLoop() {
    ticker := time.NewTicker(j.windowSize / 2)
    defer ticker.Stop()

    for range ticker.C {
        j.cleanup()
    }
}

func (j *StreamJoiner) cleanup() {
    j.mu.Lock()
    defer j.mu.Unlock()

    cutoff := time.Now().Add(-j.windowSize * 2)

    for key, events := range j.leftBuffer {
        var remaining []TimestampedEvent
        for _, e := range events {
            if e.Timestamp.After(cutoff) {
                remaining = append(remaining, e)
            }
        }
        if len(remaining) == 0 {
            delete(j.leftBuffer, key)
        } else {
            j.leftBuffer[key] = remaining
        }
    }

    for key, events := range j.rightBuffer {
        var remaining []TimestampedEvent
        for _, e := range events {
            if e.Timestamp.After(cutoff) {
                remaining = append(remaining, e)
            }
        }
        if len(remaining) == 0 {
            delete(j.rightBuffer, key)
        } else {
            j.rightBuffer[key] = remaining
        }
    }
}

// IntervalJoin joins events where left.timestamp is within [right.timestamp - before, right.timestamp + after].
// More flexible than symmetric window join.
type IntervalJoin struct {
    leftBuffer  map[string][]TimestampedEvent
    rightBuffer map[string][]TimestampedEvent
    mu          sync.Mutex
    lowerBound  time.Duration // How far before right event
    upperBound  time.Duration // How far after right event
    joinFn      JoinFunction
}

func NewIntervalJoin(lowerBound, upperBound time.Duration, joinFn JoinFunction) *IntervalJoin {
    return &IntervalJoin{
        leftBuffer:  make(map[string][]TimestampedEvent),
        rightBuffer: make(map[string][]TimestampedEvent),
        lowerBound:  lowerBound,
        upperBound:  upperBound,
        joinFn:      joinFn,
    }
}

func (j *IntervalJoin) AddLeft(event Event) []Event {
    j.mu.Lock()
    defer j.mu.Unlock()

    j.leftBuffer[event.Key] = append(j.leftBuffer[event.Key], TimestampedEvent{
        Event:     event,
        Timestamp: event.Timestamp,
    })

    var results []Event
    if rightEvents, ok := j.rightBuffer[event.Key]; ok {
        for _, rightEvent := range rightEvents {
            // Check if left.timestamp in [right.timestamp - lowerBound, right.timestamp + upperBound]
            lowerTime := rightEvent.Timestamp.Add(-j.lowerBound)
            upperTime := rightEvent.Timestamp.Add(j.upperBound)

            if !event.Timestamp.Before(lowerTime) && !event.Timestamp.After(upperTime) {
                result := j.joinFn(event, rightEvent.Event)
                results = append(results, result)
            }
        }
    }

    return results
}

func (j *IntervalJoin) AddRight(event Event) []Event {
    j.mu.Lock()
    defer j.mu.Unlock()

    j.rightBuffer[event.Key] = append(j.rightBuffer[event.Key], TimestampedEvent{
        Event:     event,
        Timestamp: event.Timestamp,
    })

    var results []Event
    if leftEvents, ok := j.leftBuffer[event.Key]; ok {
        for _, leftEvent := range leftEvents {
            lowerTime := event.Timestamp.Add(-j.lowerBound)
            upperTime := event.Timestamp.Add(j.upperBound)

            if !leftEvent.Timestamp.Before(lowerTime) && !leftEvent.Timestamp.After(upperTime) {
                result := j.joinFn(leftEvent.Event, event)
                results = append(results, result)
            }
        }
    }

    return results
}

// Example: Join orders with shipments
// Order at 10:00, shipment could come 0-7 days later
func OrderShipmentJoin() *IntervalJoin {
    return NewIntervalJoin(
        0,                      // Shipment can't come before order
        7*24*time.Hour,         // Shipment within 7 days
        func(order, shipment Event) Event {
            orderData := order.Value.(map[string]interface{})
            shipmentData := shipment.Value.(map[string]interface{})

            return Event{
                Key: order.Key,
                Value: map[string]interface{}{
                    "order_id":        orderData["order_id"],
                    "order_time":      order.Timestamp,
                    "shipment_id":     shipmentData["shipment_id"],
                    "shipment_time":   shipment.Timestamp,
                    "delivery_days":   shipment.Timestamp.Sub(order.Timestamp).Hours() / 24,
                },
                Timestamp: shipment.Timestamp,
            }
        },
    )
}
```

### Exactly-Once Processing with Checkpointing

```go
package stream

import (
    "context"
    "encoding/json"
    "fmt"
    "sync"
    "time"
)

// ExactlyOnceProcessor ensures no data loss and no duplicates.
// Achieves this through coordinated checkpointing.
type ExactlyOnceProcessor struct {
    source          Source
    processors      []Processor
    sink            TransactionalSink
    stateStore      StateStore
    checkpointStore CheckpointStore

    checkpointInterval time.Duration
    currentOffset      Offset
    mu                 sync.Mutex
}

// TransactionalSink supports transactional writes.
type TransactionalSink interface {
    Sink
    BeginTransaction(ctx context.Context) (Transaction, error)
}

type Transaction interface {
    Write(ctx context.Context, events []Event) error
    Commit(ctx context.Context) error
    Abort(ctx context.Context) error
}

func NewExactlyOnceProcessor(
    source Source,
    sink TransactionalSink,
    stateStore StateStore,
    checkpointStore CheckpointStore,
    interval time.Duration,
) *ExactlyOnceProcessor {
    return &ExactlyOnceProcessor{
        source:             source,
        sink:               sink,
        stateStore:         stateStore,
        checkpointStore:    checkpointStore,
        checkpointInterval: interval,
    }
}

func (p *ExactlyOnceProcessor) Run(ctx context.Context) error {
    // Recover from last checkpoint
    if err := p.recover(ctx); err != nil {
        return fmt.Errorf("recovery failed: %w", err)
    }

    // Open source from recovered offset
    if err := p.source.Open(ctx); err != nil {
        return err
    }
    defer p.source.Close()

    events, err := p.source.Read(ctx)
    if err != nil {
        return err
    }

    // Checkpoint timer
    checkpointTicker := time.NewTicker(p.checkpointInterval)
    defer checkpointTicker.Stop()

    var batch []Event
    batchOffset := p.currentOffset

    for {
        select {
        case <-ctx.Done():
            return p.checkpoint(ctx, batchOffset)

        case event, ok := <-events:
            if !ok {
                return p.checkpoint(ctx, batchOffset)
            }

            // Process event
            results, err := p.processEvent(ctx, event)
            if err != nil {
                continue // Log error, continue processing
            }

            batch = append(batch, results...)

            // Flush batch if large enough
            if len(batch) >= 100 {
                if err := p.flushBatch(ctx, batch, batchOffset); err != nil {
                    return err
                }
                batch = batch[:0]
                batchOffset = p.currentOffset
            }

        case <-checkpointTicker.C:
            if err := p.checkpoint(ctx, batchOffset); err != nil {
                return err
            }
        }
    }
}

func (p *ExactlyOnceProcessor) processEvent(ctx context.Context, event Event) ([]Event, error) {
    results := []Event{event}
    for _, proc := range p.processors {
        var newResults []Event
        for _, e := range results {
            output, err := proc.Process(ctx, e)
            if err != nil {
                return nil, err
            }
            newResults = append(newResults, output...)
        }
        results = newResults
    }
    return results, nil
}

func (p *ExactlyOnceProcessor) flushBatch(ctx context.Context, batch []Event, offset Offset) error {
    // Begin transaction
    tx, err := p.sink.BeginTransaction(ctx)
    if err != nil {
        return err
    }

    // Write events
    if err := tx.Write(ctx, batch); err != nil {
        tx.Abort(ctx)
        return err
    }

    // Commit transaction
    if err := tx.Commit(ctx); err != nil {
        tx.Abort(ctx)
        return err
    }

    return nil
}

func (p *ExactlyOnceProcessor) checkpoint(ctx context.Context, offset Offset) error {
    p.mu.Lock()
    defer p.mu.Unlock()

    // Serialize state
    // In production, this would snapshot RocksDB or similar
    stateData := []byte{} // Simplified

    checkpoint := Checkpoint{
        Offset:    offset,
        State:     stateData,
        Timestamp: time.Now(),
    }

    // Save checkpoint atomically
    if err := p.checkpointStore.Save(ctx, checkpoint); err != nil {
        return fmt.Errorf("failed to save checkpoint: %w", err)
    }

    // Commit offset to source
    if err := p.source.Commit(ctx, offset); err != nil {
        return fmt.Errorf("failed to commit offset: %w", err)
    }

    return nil
}

func (p *ExactlyOnceProcessor) recover(ctx context.Context) error {
    checkpoint, err := p.checkpointStore.Load(ctx)
    if err != nil {
        // No checkpoint, start fresh
        return nil
    }

    // Restore state
    // In production, restore RocksDB snapshot

    // Set offset to resume from
    p.currentOffset = checkpoint.Offset

    return nil
}

// TwoPhaseCommitSink coordinates commits across multiple sinks.
// Used when writing to both a database and Kafka.
type TwoPhaseCommitSink struct {
    participants []TransactionalSink
}

func NewTwoPhaseCommitSink(participants ...TransactionalSink) *TwoPhaseCommitSink {
    return &TwoPhaseCommitSink{participants: participants}
}

func (s *TwoPhaseCommitSink) Open(ctx context.Context) error {
    for _, p := range s.participants {
        if err := p.Open(ctx); err != nil {
            return err
        }
    }
    return nil
}

func (s *TwoPhaseCommitSink) Write(ctx context.Context, events []Event) error {
    // Phase 1: Prepare all participants
    var transactions []Transaction
    for _, p := range s.participants {
        tx, err := p.BeginTransaction(ctx)
        if err != nil {
            // Abort all started transactions
            for _, t := range transactions {
                t.Abort(ctx)
            }
            return err
        }

        if err := tx.Write(ctx, events); err != nil {
            for _, t := range transactions {
                t.Abort(ctx)
            }
            tx.Abort(ctx)
            return err
        }

        transactions = append(transactions, tx)
    }

    // Phase 2: Commit all participants
    for _, tx := range transactions {
        if err := tx.Commit(ctx); err != nil {
            // In production, log for manual recovery
            // 2PC has edge cases that require operator intervention
            return err
        }
    }

    return nil
}

func (s *TwoPhaseCommitSink) Flush(ctx context.Context) error {
    for _, p := range s.participants {
        if err := p.Flush(ctx); err != nil {
            return err
        }
    }
    return nil
}

func (s *TwoPhaseCommitSink) Close() error {
    for _, p := range s.participants {
        p.Close()
    }
    return nil
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      STREAM PROCESSING ARCHITECTURE                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                         DATA SOURCES                                 │   │
│   │   ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐           │   │
│   │   │  Kafka   │  │ Kinesis  │  │   IoT    │  │   API    │           │   │
│   │   │  Topics  │  │ Streams  │  │ Devices  │  │ Webhooks │           │   │
│   │   └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘           │   │
│   └────────┼─────────────┼─────────────┼─────────────┼──────────────────┘   │
│            │             │             │             │                       │
│            └─────────────┴─────────────┴─────────────┘                       │
│                                    │                                         │
│                                    ▼                                         │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                      STREAM PROCESSOR                                │   │
│   │                                                                      │   │
│   │   ┌────────────────────────────────────────────────────────────┐    │   │
│   │   │                    SOURCE CONNECTOR                         │    │   │
│   │   │   • Deserialize events                                     │    │   │
│   │   │   • Extract timestamps                                     │    │   │
│   │   │   • Generate watermarks                                    │    │   │
│   │   └──────────────────────────┬─────────────────────────────────┘    │   │
│   │                              │                                       │   │
│   │   ┌──────────────────────────▼─────────────────────────────────┐    │   │
│   │   │                    OPERATORS                                │    │   │
│   │   │                                                             │    │   │
│   │   │   ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐       │    │   │
│   │   │   │   Map   │─►│ Filter  │─►│ KeyBy   │─►│ Window  │       │    │   │
│   │   │   └─────────┘  └─────────┘  └─────────┘  └────┬────┘       │    │   │
│   │   │                                               │             │    │   │
│   │   │                              ┌────────────────▼────────┐    │    │   │
│   │   │                              │     Aggregate          │    │    │   │
│   │   │                              │   (count, sum, avg)    │    │    │   │
│   │   │                              └────────────────┬────────┘    │    │   │
│   │   └──────────────────────────────────────────────┼──────────────┘    │   │
│   │                                                  │                   │   │
│   │   ┌──────────────────────────────────────────────▼──────────────┐   │   │
│   │   │                    STATE BACKEND                             │   │   │
│   │   │   ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │   │   │
│   │   │   │  RocksDB    │  │ Checkpoints │  │  Savepoints │         │   │   │
│   │   │   │  (Local)    │  │ (HDFS/S3)   │  │   (Manual)  │         │   │   │
│   │   │   └─────────────┘  └─────────────┘  └─────────────┘         │   │   │
│   │   └─────────────────────────────────────────────────────────────┘   │   │
│   │                                                                      │   │
│   │   ┌─────────────────────────────────────────────────────────────┐   │   │
│   │   │                    SINK CONNECTOR                            │   │   │
│   │   │   • Serialize results                                       │   │   │
│   │   │   • Write to external systems                               │   │   │
│   │   │   • Handle backpressure                                     │   │   │
│   │   └──────────────────────────┬──────────────────────────────────┘   │   │
│   │                              │                                       │   │
│   └──────────────────────────────┼───────────────────────────────────────┘   │
│                                  │                                           │
│                                  ▼                                           │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                         DATA SINKS                                   │   │
│   │   ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐           │   │
│   │   │  Kafka   │  │PostgreSQL│  │   S3     │  │   API    │           │   │
│   │   │  Topics  │  │   Redis  │  │   GCS    │  │ Webhooks │           │   │
│   │   └──────────┘  └──────────┘  └──────────┘  └──────────┘           │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Event Time vs Processing Time:**

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                    EVENT TIME vs PROCESSING TIME                              │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│   Event occurs    Network delay    Event received    Event processed          │
│       │               │                 │                 │                   │
│       ▼               │                 ▼                 ▼                   │
│   ────●───────────~~~~│~~~~─────────────●─────────────────●──────────► time   │
│    10:00:00                          10:00:15          10:00:20                │
│       │                                 │                 │                   │
│   Event Time                     Ingestion Time    Processing Time            │
│                                                                               │
│   Example: Mobile user in tunnel                                              │
│   ┌────────────────────────────────────────────────────────────────────────┐ │
│   │                                                                        │ │
│   │   User clicks at 10:00 ──► Phone goes offline (tunnel)                │ │
│   │                                         │                              │ │
│   │                              10:05 ◄────┘ Phone reconnects             │ │
│   │                                         │                              │ │
│   │                              Events arrive with 10:00 timestamp        │ │
│   │                                         │                              │ │
│   │   Question: Which window do they belong to?                           │ │
│   │                                                                        │ │
│   │   • Processing time: 10:05 window (wrong!)                            │ │
│   │   • Event time: 10:00 window (correct!)                               │ │
│   │                                                                        │ │
│   └────────────────────────────────────────────────────────────────────────┘ │
│                                                                               │
│   Watermark: "I believe all events <= 10:03 have arrived"                    │
│                                                                               │
│   Late events: Events with timestamp < watermark                             │
│   • Drop them (simple)                                                        │
│   • Allow within grace period (more correct)                                  │
│   • Emit corrections (complex, most correct)                                  │
│                                                                               │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Aspect | Stream Processing | Batch Processing |
|--------|------------------|------------------|
| Latency | Milliseconds to seconds | Minutes to hours |
| Throughput | Lower per-record | Higher per-record |
| Complexity | Higher | Lower |
| State management | Challenging | Simple (process all data) |
| Exactly-once | Difficult | Easier (rerun job) |
| Cost | Higher (always running) | Lower (run periodically) |
| Completeness | Eventually (with late data) | Complete (bounded data) |

**When to use streaming:**

| Scenario | Why streaming |
|----------|---------------|
| Fraud detection | Must block bad transactions instantly |
| Real-time dashboards | Stale data is misleading |
| Alerting | Late alerts are useless |
| IoT monitoring | Equipment damage happens fast |
| Session tracking | Users are active now |

**When batch is fine:**

| Scenario | Why batch |
|----------|-----------|
| Daily reports | Don't need real-time |
| ML training | Need complete dataset |
| Data warehouse loads | Scheduled ETL |
| Historical analysis | Looking at past data |

---

## 📝 Summary

Stream processing handles unbounded, continuously arriving data with low latency.

**Key concepts:**
1. **Event time** vs **processing time** use event time for correctness
2. **Watermarks** track progress and handle late data
3. **Windows** bound infinite streams for aggregation
4. **State** enables complex operations but requires checkpointing
5. **Exactly-once** requires coordination between source, processor, and sink

**Operator types:**
- Stateless: map, filter, flatMap
- Stateful: aggregations, joins, pattern detection
- Windowed: tumbling, sliding, session

---

## ❓ Questions to Think About

### 1. Your fraud detection system uses 5-minute tumbling windows to count transactions. A user makes 4 transactions at 9:58, 9:59, 10:01, 10:02. How many transactions does each window show? Is this a problem?

**Answer:** The [9:55-10:00) window contains 2 transactions (9:58, 9:59). The [10:00-10:05) window contains 2 transactions (10:01, 10:02). Neither window shows 4 transactions, so the fraud threshold of 5 isn't triggered. This is the "boundary problem" with tumbling windows. Solutions: (1) Use sliding windows that overlap (e.g., 5-minute windows every 1 minute), so at least one window captures all 4. (2) Use session windows that group by user activity. (3) Lower the threshold to account for boundary effects. (4) Use Count-Min Sketch with multiple time offsets. The "correct" solution depends on your tolerance for false negatives vs. complexity.

### 2. Events arrive out of order: event A (timestamp 10:00:05) arrives before event B (timestamp 10:00:00). Your watermark generator uses max observed timestamp minus 10 seconds. What's the watermark after each event? Can B still be processed?

**Answer:** After A arrives: watermark = 10:00:05 - 10s = 09:59:55. After B arrives: watermark stays at 09:59:55 (B's timestamp 10:00:00 is less than max observed 10:00:05). Event B can still be processed because its timestamp (10:00:00) is after the watermark (09:59:55). The 10-second lateness allowance gives B time to arrive. If instead B arrived with timestamp 09:59:50 (before watermark 09:59:55), it would be considered late. The watermark essentially says "I'm confident all events before this time have arrived" events arriving with timestamps before the watermark are late.

### 3. You're processing 1 million events/second across 100 partitions. Each partition maintains windowed counts. A machine fails. How do you recover without losing data or duplicating counts?

**Answer:** Exactly-once recovery requires: (1) **Checkpointing**: Periodically snapshot operator state (window contents, counts) and source offsets to durable storage (S3, HDFS). (2) **Coordinated checkpoints**: Use barriers to ensure all operators checkpoint at consistent points no operator should be "ahead" of another. (3) **Recovery**: On failure, restore state from last successful checkpoint and replay from corresponding source offset. (4) **Idempotent sinks**: If sink already wrote some events before crash, it must deduplicate on recovery (using sequence numbers or exactly-once Kafka transactions). Flink uses Chandy-Lamport distributed snapshots. Kafka Streams uses changelog topics. The key insight: checkpoint state + source offset atomically, so we can restore to a consistent point.

### 4. Your session window has a 30-minute gap timeout. A user is active from 10:00-10:15, goes idle, then returns at 10:50. How many sessions? What if they return at 10:40?

**Answer:** With activity 10:00-10:15, the session window extends until 10:45 (last activity + 30 min gap). If user returns at 10:50 (after 10:45), that's 2 sessions: [10:00-10:45) and [10:50-...). If user returns at 10:40 (before 10:45), that's 1 session: the 10:40 activity extends the session to 11:10. Session windows are dynamic they grow as activity continues within the gap. This is powerful for analytics ("average session duration") but tricky to implement because windows merge when events arrive. The merger must handle events arriving out of order and potentially bridging previously separate sessions.

### 5. You're joining a high-volume stream (clicks, 100K/sec) with a low-volume stream (purchases, 1K/sec) within a 1-hour window. The click buffer grows huge. How do you optimize?

**Answer:** Several approaches: (1) **Asymmetric windowing**: Keep full 1-hour buffer for the smaller stream (purchases), but use a bloom filter or summary for the larger stream. When a purchase arrives, scan clicks; when a click arrives, check bloom filter first. (2) **Pre-aggregate clicks**: Instead of buffering individual clicks, maintain counts per user per minute. Join purchases with aggregated click data. (3) **Broadcast the smaller stream**: Replicate purchase stream to all click partitions. Each partition joins locally. (4) **State TTL**: If many clicks never match (most users don't purchase), expire them earlier than 1 hour based on likelihood of match. (5) **RocksDB**: Use disk-based state store that can handle larger-than-memory state with SSD performance.

### 6. Late data arrives 2 minutes after the window closed. Your watermark advanced past the window. How do you handle it without recomputing the entire window?

**Answer:** Options in order of complexity: (1) **Drop it**: Log for monitoring, accept the inaccuracy. Works if late data is rare and impact is small. (2) **Side output**: Route late events to a separate stream for manual review or batch correction. (3) **Allowed lateness**: Configure window to stay open for additional time after watermark passes. Emit early result when watermark passes, emit updated result when late data arrives. Requires downstream to handle retractions/updates. (4) **Retractions**: Emit a "retract" message for the old result followed by a new result incorporating late data. Downstream must support this protocol. (5) **Accumulating windows**: Keep window state forever, emit cumulative results. Works for some use cases (lifetime totals) but not others (distinct counts).

### 7. Your stream processor maintains 100GB of state across 50 workers. How do you take a consistent checkpoint without stopping processing?

**Answer:** Use Chandy-Lamport distributed snapshots: (1) **Inject barrier**: Source injects a special "checkpoint barrier" event. (2) **Barrier propagation**: When an operator receives a barrier on one input, it blocks that input until barriers arrive on all inputs. This ensures consistent cut. (3) **Snapshot on barrier alignment**: When barriers from all inputs arrive, operator snapshots its state to durable storage asynchronously. (4) **Continue processing**: After triggering snapshot, operator resumes processing from all inputs. Barriers flow downstream. (5) **Completion**: Checkpoint is complete when all operators have acknowledged their snapshots. This achieves consistency without stopping operators briefly buffer during barrier alignment. Flink does this; checkpoints take seconds for 100GB state with minimal latency impact.

### 8. You're implementing exactly-once semantics writing to both Kafka and PostgreSQL. A crash happens after Kafka commit but before PostgreSQL commit. On restart, what happens?

**Answer:** This is the classic "dual write" problem. Without coordination, you'll have data in Kafka but not PostgreSQL inconsistency. Solutions: (1) **Transactional outbox**: Write to PostgreSQL with an outbox table in the same transaction. A separate process reads the outbox and writes to Kafka, then marks as processed. PostgreSQL is source of truth. (2) **Kafka as source of truth**: Write to Kafka first (with exactly-once producer). A separate consumer reads Kafka and writes to PostgreSQL idempotently. Use sequence numbers for deduplication. (3) **Two-phase commit**: Prepare both, commit both. But PostgreSQL doesn't support distributed 2PC well. (4) **Change Data Capture**: Write only to PostgreSQL. Use CDC (Debezium) to capture changes and publish to Kafka. One source of truth, derived streams.

### 9. Events have timestamps but some producers have clock skew (up to 30 seconds fast or slow). How does this affect your watermarks and windowing?

**Answer:** Clock skew causes events to appear out-of-order even when sent in order. If producer A is 30 seconds fast and producer B is 30 seconds slow, an event from B might have timestamp 60 seconds earlier than A's event even if they occurred simultaneously. Impacts: (1) **Watermarks**: Max observed timestamp - lateness might be too aggressive. Events from slow clocks arrive "late". (2) **Windows**: Events might land in wrong windows. (3) **Joins**: Events that should match might fall outside the join window. Solutions: (1) Increase allowed lateness to cover max expected skew (60+ seconds). (2) Use ingestion time as fallback when event time is suspicious. (3) Normalize timestamps server-side before publishing. (4) Use hybrid logical clocks that combine wall time with sequence numbers. Monitor clock skew per producer and alert.

### 10. Your streaming job needs to process historical data (backfill) and then switch to real-time processing seamlessly. How do you handle the transition without duplicates or gaps?

**Answer:** This is the "Kappa architecture" challenge unifying batch and stream. Approach: (1) **Source with replay**: Use Kafka with sufficient retention (or tiered storage). Historical data and real-time data are in the same topic. (2) **Start from beginning**: New job starts consuming from earliest offset (historical). (3) **Process at max speed**: During backfill, events arrive faster than real-time. Process as fast as possible. (4) **Use event time**: Windows and watermarks based on event timestamps, not processing time. Historical windows fire when watermarks advance. (5) **Catch up**: Job eventually catches up to real-time. Latency drops from "hours behind" to "seconds behind". (6) **Same logic**: Identical processing for historical and real-time no "batch mode" vs "streaming mode". The transition is seamless because event-time processing doesn't care whether events are historical or live.

---

**Next Module: [Module 22 - Failure Detection](/output/blogs/distributed-systems-course/22-failure-detection.md)**

**Previous Module: [Module 20 - CQRS Pattern](/output/blogs/distributed-systems-course/20-cqrs-pattern.md)**
