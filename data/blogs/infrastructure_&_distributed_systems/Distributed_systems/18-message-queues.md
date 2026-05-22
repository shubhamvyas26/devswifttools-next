---
title: "Message Queues and Asynchronous Communication"
description: "Designing reliable asynchronous systems using queues, delivery guarantees, ordering, dead-letter handling, and production patterns for distributed systems."
topic: "distributed-systems"
category: "system-design"
difficulty: "intermediate-to-advanced"
tags: ["message-queues", "async-processing", "reliability", "distributed-systems", "rabbitmq", "sqs"]
date: "2024-02-18"
author: "DevSwiftTools"
readtime: "50"
---

# Module 18: Message Queues and Asynchronous Communication

---

## 🔥 The Problem

Your e-commerce checkout service makes synchronous calls to payment, inventory, shipping, and notification services. A single checkout takes 2.3 seconds—500ms to payment, 300ms to inventory, 800ms to shipping estimation, 700ms to email service. But that's the happy path.

When the email service is slow (3 seconds), checkout takes 5.1 seconds. When it's down, checkout fails entirely. Your customers see errors for a service they don't even care about immediately—they just want confirmation that payment worked.

**The synchronous coupling problem:**

```
Checkout Service
    │
    ├── Payment Service (500ms) ─────► Must succeed, user waits
    │
    ├── Inventory Service (300ms) ───► Must succeed, user waits
    │
    ├── Shipping Service (800ms) ────► Nice to have, user waits
    │
    └── Email Service (700ms) ───────► Can fail, user still waits

Total: 2.3 seconds minimum
If email down: Checkout fails (user loses order)
If shipping slow: User waits extra seconds
```

**Real production scenarios:**

| Scenario | Synchronous Impact | Business Cost |
|----------|-------------------|---------------|
| Email service restart | 2 minutes of failed checkouts | Lost orders |
| Shipping API slow (10s) | 10s checkout latency | Cart abandonment |
| Payment service 99.9% | 0.1% checkout failures | Revenue loss |
| Inventory spike | Database timeout cascade | Site-wide outage |
| Black Friday surge | All services overwhelmed | Lost millions |

---

## 💡 Inspiration

Message queues solve this by decoupling services: the producer doesn't wait for the consumer. The pattern emerged from mainframe batch processing in the 1960s and evolved through IBM MQ (1993), JMS (2001), AMQP (2003), and modern systems like Kafka (2011) and cloud services.

**The asynchronous model:**

```
Checkout Service
    │
    ├── Payment Service (500ms) ─────► Synchronous (must succeed)
    │
    ├── Inventory Service (300ms) ───► Synchronous (must succeed)
    │
    └── Queue ──────────────────────► Asynchronous (fire and forget)
            │
            ├── Shipping Calculator ──► Processes when ready
            │
            └── Email Sender ─────────► Processes when ready

Total: 800ms (user sees confirmation)
Shipping/email processed within seconds, user doesn't wait
```

**Evolution of message systems:**

| Era | System | Delivery | Throughput | Use Case |
|-----|--------|----------|------------|----------|
| 1990s | IBM MQ | Guaranteed | 10K/s | Enterprise integration |
| 2000s | ActiveMQ/RabbitMQ | At-least-once | 50K/s | Application messaging |
| 2010s | Kafka | At-least-once | 1M/s | Event streaming |
| 2015+ | SQS/Cloud | At-least-once | 100K/s | Serverless, cloud-native |

---

## 🛠️ The Solution

A message queue is a buffer that stores messages until consumers process them. Producers send messages without waiting for consumers. Consumers process at their own pace.

**Core components:**

| Component | Role | Key Property |
|-----------|------|--------------|
| **Producer** | Sends messages | Fire-and-forget or wait-for-ack |
| **Broker** | Stores and routes messages | Durability, ordering |
| **Queue** | FIFO container for messages | Single consumer per message |
| **Topic** | Pub/sub fan-out | Multiple consumers per message |
| **Consumer** | Processes messages | Pull or push model |
| **Dead Letter Queue** | Failed message storage | Inspection and replay |

**Messaging patterns:**

| Pattern | Messages | Consumers | Use Case |
|---------|----------|-----------|----------|
| **Point-to-Point** | 1 → 1 | One receives | Task distribution |
| **Publish-Subscribe** | 1 → N | All receive | Event notification |
| **Request-Reply** | 2 (request + response) | Async RPC | Long-running operations |
| **Competing Consumers** | 1 → 1 of N | Load balanced | Parallel processing |

**Delivery guarantees:**

| Guarantee | Delivery Count | Data Risk | Performance |
|-----------|----------------|-----------|-------------|
| **At-most-once** | 0 or 1 | May lose messages | Highest |
| **At-least-once** | 1 or more | May duplicate | Medium |
| **Exactly-once** | Exactly 1 | None | Lowest (complex) |

---

## 🔍 Detailed Explanation

### Queue Implementation Fundamentals

Let's build a production-quality in-memory queue to understand the core concepts:

```go
package queue

import (
    "context"
    "crypto/rand"
    "encoding/hex"
    "encoding/json"
    "errors"
    "fmt"
    "sync"
    "sync/atomic"
    "time"
)

var (
    ErrQueueClosed     = errors.New("queue is closed")
    ErrMessageNotFound = errors.New("message not found")
    ErrVisibilityExpired = errors.New("visibility timeout expired")
)

// Message represents a queue message
type Message struct {
    ID            string            `json:"id"`
    Body          []byte            `json:"body"`
    Attributes    map[string]string `json:"attributes"`
    Timestamp     time.Time         `json:"timestamp"`
    DeliveryCount int               `json:"delivery_count"`
    ReceiptHandle string            `json:"receipt_handle"`

    // Internal tracking
    firstReceived time.Time
    lastReceived  time.Time
}

// NewMessage creates a message from any data
func NewMessage(data interface{}) (*Message, error) {
    body, err := json.Marshal(data)
    if err != nil {
        return nil, fmt.Errorf("marshal message: %w", err)
    }

    return &Message{
        ID:         generateID(),
        Body:       body,
        Attributes: make(map[string]string),
        Timestamp:  time.Now(),
    }, nil
}

// Decode unmarshals message body into target
func (m *Message) Decode(target interface{}) error {
    return json.Unmarshal(m.Body, target)
}

// Queue defines the message queue interface
type Queue interface {
    // Send adds a message to the queue
    Send(ctx context.Context, msg *Message) error

    // SendBatch adds multiple messages
    SendBatch(ctx context.Context, msgs []*Message) error

    // Receive retrieves up to maxMessages
    Receive(ctx context.Context, maxMessages int) ([]*Message, error)

    // Delete removes a successfully processed message
    Delete(ctx context.Context, receiptHandle string) error

    // ChangeVisibility extends or shortens visibility timeout
    ChangeVisibility(ctx context.Context, receiptHandle string, timeout time.Duration) error

    // Stats returns queue statistics
    Stats() QueueStats

    // Close shuts down the queue
    Close() error
}

// QueueStats provides queue metrics
type QueueStats struct {
    MessagesVisible   int64
    MessagesInFlight  int64
    MessagesSent      int64
    MessagesReceived  int64
    MessagesDeleted   int64
    OldestMessageAge  time.Duration
}

// InMemoryQueue implements Queue with visibility timeout and DLQ support
type InMemoryQueue struct {
    name              string
    visibilityTimeout time.Duration
    maxRetries        int
    dlq               *InMemoryQueue // Dead letter queue

    // Message storage
    visible   []*Message                   // Messages ready for delivery
    inFlight  map[string]*inFlightMessage  // Messages being processed

    // Statistics
    sent     int64
    received int64
    deleted  int64

    // Concurrency control
    mu       sync.Mutex
    closed   bool
    closeCh  chan struct{}
}

type inFlightMessage struct {
    msg        *Message
    visibleAt  time.Time
    receiptGen int // Generation to invalidate old receipt handles
}

type QueueConfig struct {
    Name              string
    VisibilityTimeout time.Duration
    MaxRetries        int
    DLQ               *InMemoryQueue
}

func NewInMemoryQueue(config QueueConfig) *InMemoryQueue {
    if config.VisibilityTimeout == 0 {
        config.VisibilityTimeout = 30 * time.Second
    }
    if config.MaxRetries == 0 {
        config.MaxRetries = 3
    }

    q := &InMemoryQueue{
        name:              config.Name,
        visibilityTimeout: config.VisibilityTimeout,
        maxRetries:        config.MaxRetries,
        dlq:               config.DLQ,
        visible:           make([]*Message, 0),
        inFlight:          make(map[string]*inFlightMessage),
        closeCh:           make(chan struct{}),
    }

    // Start visibility timeout checker
    go q.visibilityChecker()

    return q
}

func (q *InMemoryQueue) Send(ctx context.Context, msg *Message) error {
    q.mu.Lock()
    defer q.mu.Unlock()

    if q.closed {
        return ErrQueueClosed
    }

    // Ensure message has ID and timestamp
    if msg.ID == "" {
        msg.ID = generateID()
    }
    if msg.Timestamp.IsZero() {
        msg.Timestamp = time.Now()
    }
    if msg.Attributes == nil {
        msg.Attributes = make(map[string]string)
    }

    q.visible = append(q.visible, msg)
    atomic.AddInt64(&q.sent, 1)

    return nil
}

func (q *InMemoryQueue) SendBatch(ctx context.Context, msgs []*Message) error {
    q.mu.Lock()
    defer q.mu.Unlock()

    if q.closed {
        return ErrQueueClosed
    }

    for _, msg := range msgs {
        if msg.ID == "" {
            msg.ID = generateID()
        }
        if msg.Timestamp.IsZero() {
            msg.Timestamp = time.Now()
        }
        if msg.Attributes == nil {
            msg.Attributes = make(map[string]string)
        }
        q.visible = append(q.visible, msg)
    }

    atomic.AddInt64(&q.sent, int64(len(msgs)))
    return nil
}

func (q *InMemoryQueue) Receive(ctx context.Context, maxMessages int) ([]*Message, error) {
    q.mu.Lock()
    defer q.mu.Unlock()

    if q.closed {
        return nil, ErrQueueClosed
    }

    if maxMessages <= 0 {
        maxMessages = 1
    }
    if maxMessages > 10 {
        maxMessages = 10 // Common limit
    }

    var result []*Message
    var remaining []*Message

    now := time.Now()

    for _, msg := range q.visible {
        if len(result) >= maxMessages {
            remaining = append(remaining, msg)
            continue
        }

        // Generate unique receipt handle
        receiptHandle := generateReceiptHandle(msg.ID)
        msg.ReceiptHandle = receiptHandle
        msg.DeliveryCount++

        if msg.firstReceived.IsZero() {
            msg.firstReceived = now
        }
        msg.lastReceived = now

        // Move to in-flight
        q.inFlight[receiptHandle] = &inFlightMessage{
            msg:        msg,
            visibleAt:  now.Add(q.visibilityTimeout),
            receiptGen: 1,
        }

        result = append(result, msg)
        atomic.AddInt64(&q.received, 1)
    }

    q.visible = remaining
    return result, nil
}

func (q *InMemoryQueue) Delete(ctx context.Context, receiptHandle string) error {
    q.mu.Lock()
    defer q.mu.Unlock()

    if q.closed {
        return ErrQueueClosed
    }

    inFlight, ok := q.inFlight[receiptHandle]
    if !ok {
        return ErrMessageNotFound
    }

    // Check if visibility has expired (receipt handle invalid)
    if time.Now().After(inFlight.visibleAt) {
        delete(q.inFlight, receiptHandle)
        return ErrVisibilityExpired
    }

    delete(q.inFlight, receiptHandle)
    atomic.AddInt64(&q.deleted, 1)

    return nil
}

func (q *InMemoryQueue) ChangeVisibility(ctx context.Context, receiptHandle string, timeout time.Duration) error {
    q.mu.Lock()
    defer q.mu.Unlock()

    if q.closed {
        return ErrQueueClosed
    }

    inFlight, ok := q.inFlight[receiptHandle]
    if !ok {
        return ErrMessageNotFound
    }

    if timeout == 0 {
        // Make immediately visible (return to queue)
        q.visible = append(q.visible, inFlight.msg)
        delete(q.inFlight, receiptHandle)
        return nil
    }

    inFlight.visibleAt = time.Now().Add(timeout)
    return nil
}

func (q *InMemoryQueue) visibilityChecker() {
    ticker := time.NewTicker(time.Second)
    defer ticker.Stop()

    for {
        select {
        case <-q.closeCh:
            return
        case <-ticker.C:
            q.returnExpiredMessages()
        }
    }
}

func (q *InMemoryQueue) returnExpiredMessages() {
    q.mu.Lock()
    defer q.mu.Unlock()

    now := time.Now()
    var toDelete []string

    for handle, inFlight := range q.inFlight {
        if now.After(inFlight.visibleAt) {
            msg := inFlight.msg

            // Check if exceeded max retries
            if msg.DeliveryCount >= q.maxRetries {
                if q.dlq != nil {
                    // Move to DLQ
                    msg.Attributes["dlq_reason"] = "max_retries_exceeded"
                    msg.Attributes["original_queue"] = q.name
                    msg.Attributes["delivery_count"] = fmt.Sprintf("%d", msg.DeliveryCount)
                    q.dlq.Send(context.Background(), msg)
                }
                toDelete = append(toDelete, handle)
                continue
            }

            // Return to visible queue
            q.visible = append(q.visible, msg)
            toDelete = append(toDelete, handle)
        }
    }

    for _, handle := range toDelete {
        delete(q.inFlight, handle)
    }
}

func (q *InMemoryQueue) Stats() QueueStats {
    q.mu.Lock()
    defer q.mu.Unlock()

    var oldestAge time.Duration
    now := time.Now()

    for _, msg := range q.visible {
        age := now.Sub(msg.Timestamp)
        if age > oldestAge {
            oldestAge = age
        }
    }

    return QueueStats{
        MessagesVisible:  int64(len(q.visible)),
        MessagesInFlight: int64(len(q.inFlight)),
        MessagesSent:     atomic.LoadInt64(&q.sent),
        MessagesReceived: atomic.LoadInt64(&q.received),
        MessagesDeleted:  atomic.LoadInt64(&q.deleted),
        OldestMessageAge: oldestAge,
    }
}

func (q *InMemoryQueue) Close() error {
    q.mu.Lock()
    defer q.mu.Unlock()

    if q.closed {
        return nil
    }

    q.closed = true
    close(q.closeCh)
    return nil
}

func generateID() string {
    b := make([]byte, 16)
    rand.Read(b)
    return hex.EncodeToString(b)
}

func generateReceiptHandle(msgID string) string {
    b := make([]byte, 8)
    rand.Read(b)
    return fmt.Sprintf("%s:%s:%d", msgID, hex.EncodeToString(b), time.Now().UnixNano())
}
```

### Producer Patterns

Producers need to handle failures, batching, and backpressure:

```go
package queue

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// Producer sends messages to a queue with reliability features
type Producer struct {
    queue      Queue
    batchSize  int
    flushInterval time.Duration

    // Batching
    buffer    []*Message
    bufferMu  sync.Mutex
    flushCh   chan struct{}

    // Statistics
    sent      int64
    failed    int64
    batches   int64

    // Lifecycle
    wg        sync.WaitGroup
    closeCh   chan struct{}
    closed    bool
}

type ProducerConfig struct {
    BatchSize     int
    FlushInterval time.Duration
}

func NewProducer(queue Queue, config ProducerConfig) *Producer {
    if config.BatchSize == 0 {
        config.BatchSize = 10
    }
    if config.FlushInterval == 0 {
        config.FlushInterval = 100 * time.Millisecond
    }

    p := &Producer{
        queue:         queue,
        batchSize:     config.BatchSize,
        flushInterval: config.FlushInterval,
        buffer:        make([]*Message, 0, config.BatchSize),
        flushCh:       make(chan struct{}, 1),
        closeCh:       make(chan struct{}),
    }

    p.wg.Add(1)
    go p.flusher()

    return p
}

// Send queues a message for batched delivery
func (p *Producer) Send(ctx context.Context, data interface{}) error {
    msg, err := NewMessage(data)
    if err != nil {
        return err
    }

    return p.SendMessage(ctx, msg)
}

// SendMessage queues a pre-built message
func (p *Producer) SendMessage(ctx context.Context, msg *Message) error {
    p.bufferMu.Lock()
    p.buffer = append(p.buffer, msg)
    shouldFlush := len(p.buffer) >= p.batchSize
    p.bufferMu.Unlock()

    if shouldFlush {
        select {
        case p.flushCh <- struct{}{}:
        default:
        }
    }

    return nil
}

// SendSync sends a message immediately without batching
func (p *Producer) SendSync(ctx context.Context, data interface{}) error {
    msg, err := NewMessage(data)
    if err != nil {
        return err
    }

    return p.queue.Send(ctx, msg)
}

// SendWithAttributes sends a message with custom attributes
func (p *Producer) SendWithAttributes(ctx context.Context, data interface{}, attrs map[string]string) error {
    msg, err := NewMessage(data)
    if err != nil {
        return err
    }

    for k, v := range attrs {
        msg.Attributes[k] = v
    }

    return p.SendMessage(ctx, msg)
}

// SendDelayed sends a message that becomes visible after delay
func (p *Producer) SendDelayed(ctx context.Context, data interface{}, delay time.Duration) error {
    msg, err := NewMessage(data)
    if err != nil {
        return err
    }

    msg.Attributes["delay_until"] = time.Now().Add(delay).Format(time.RFC3339)
    return p.SendMessage(ctx, msg)
}

func (p *Producer) flusher() {
    defer p.wg.Done()

    ticker := time.NewTicker(p.flushInterval)
    defer ticker.Stop()

    for {
        select {
        case <-p.closeCh:
            p.flush(context.Background())
            return
        case <-ticker.C:
            p.flush(context.Background())
        case <-p.flushCh:
            p.flush(context.Background())
        }
    }
}

func (p *Producer) flush(ctx context.Context) {
    p.bufferMu.Lock()
    if len(p.buffer) == 0 {
        p.bufferMu.Unlock()
        return
    }

    batch := p.buffer
    p.buffer = make([]*Message, 0, p.batchSize)
    p.bufferMu.Unlock()

    if err := p.queue.SendBatch(ctx, batch); err != nil {
        // In production: retry with exponential backoff, or send to error handler
        p.failed += int64(len(batch))
        return
    }

    p.sent += int64(len(batch))
    p.batches++
}

// Flush forces immediate delivery of buffered messages
func (p *Producer) Flush(ctx context.Context) error {
    p.flush(ctx)
    return nil
}

// Close shuts down the producer gracefully
func (p *Producer) Close() error {
    if p.closed {
        return nil
    }
    p.closed = true
    close(p.closeCh)
    p.wg.Wait()
    return nil
}

// Stats returns producer statistics
func (p *Producer) Stats() ProducerStats {
    p.bufferMu.Lock()
    buffered := len(p.buffer)
    p.bufferMu.Unlock()

    return ProducerStats{
        Sent:     p.sent,
        Failed:   p.failed,
        Batches:  p.batches,
        Buffered: int64(buffered),
    }
}

type ProducerStats struct {
    Sent     int64
    Failed   int64
    Batches  int64
    Buffered int64
}
```

### Consumer Patterns

Consumers need graceful shutdown, concurrency control, and error handling:

```go
package queue

import (
    "context"
    "fmt"
    "log"
    "sync"
    "sync/atomic"
    "time"
)

// MessageHandler processes a single message
type MessageHandler func(ctx context.Context, msg *Message) error

// BatchHandler processes a batch of messages
type BatchHandler func(ctx context.Context, msgs []*Message) error

// Consumer processes messages from a queue
type Consumer struct {
    queue         Queue
    handler       MessageHandler
    config        ConsumerConfig

    // Concurrency
    workers       int
    msgCh         chan *Message

    // Statistics
    processed     int64
    failed        int64
    retried       int64

    // Lifecycle
    wg            sync.WaitGroup
    stopCh        chan struct{}
    stopped       bool
    stoppedMu     sync.Mutex
}

type ConsumerConfig struct {
    Workers          int
    MaxMessages      int           // Messages per poll
    PollInterval     time.Duration // Time between polls when queue is empty
    ProcessingTimeout time.Duration // Max time per message
    ShutdownTimeout  time.Duration // Time to wait for graceful shutdown
}

func DefaultConsumerConfig() ConsumerConfig {
    return ConsumerConfig{
        Workers:          5,
        MaxMessages:      10,
        PollInterval:     time.Second,
        ProcessingTimeout: 30 * time.Second,
        ShutdownTimeout:  30 * time.Second,
    }
}

func NewConsumer(queue Queue, handler MessageHandler, config ConsumerConfig) *Consumer {
    if config.Workers == 0 {
        config.Workers = 5
    }
    if config.MaxMessages == 0 {
        config.MaxMessages = 10
    }
    if config.PollInterval == 0 {
        config.PollInterval = time.Second
    }
    if config.ProcessingTimeout == 0 {
        config.ProcessingTimeout = 30 * time.Second
    }
    if config.ShutdownTimeout == 0 {
        config.ShutdownTimeout = 30 * time.Second
    }

    return &Consumer{
        queue:   queue,
        handler: handler,
        config:  config,
        workers: config.Workers,
        msgCh:   make(chan *Message, config.Workers*config.MaxMessages),
        stopCh:  make(chan struct{}),
    }
}

// Start begins consuming messages
func (c *Consumer) Start(ctx context.Context) {
    // Start worker pool
    for i := 0; i < c.workers; i++ {
        c.wg.Add(1)
        go c.worker(ctx, i)
    }

    // Start poller
    c.wg.Add(1)
    go c.poller(ctx)
}

func (c *Consumer) poller(ctx context.Context) {
    defer c.wg.Done()

    for {
        select {
        case <-ctx.Done():
            return
        case <-c.stopCh:
            return
        default:
            messages, err := c.queue.Receive(ctx, c.config.MaxMessages)
            if err != nil {
                if ctx.Err() != nil {
                    return
                }
                log.Printf("Error receiving messages: %v", err)
                time.Sleep(c.config.PollInterval)
                continue
            }

            if len(messages) == 0 {
                time.Sleep(c.config.PollInterval)
                continue
            }

            for _, msg := range messages {
                select {
                case c.msgCh <- msg:
                case <-ctx.Done():
                    return
                case <-c.stopCh:
                    return
                }
            }
        }
    }
}

func (c *Consumer) worker(ctx context.Context, id int) {
    defer c.wg.Done()

    for {
        select {
        case <-ctx.Done():
            return
        case <-c.stopCh:
            return
        case msg := <-c.msgCh:
            c.processMessage(ctx, msg)
        }
    }
}

func (c *Consumer) processMessage(ctx context.Context, msg *Message) {
    // Create processing context with timeout
    processCtx, cancel := context.WithTimeout(ctx, c.config.ProcessingTimeout)
    defer cancel()

    // Start visibility timeout extender for long-running tasks
    done := make(chan struct{})
    go c.visibilityExtender(processCtx, msg, done)

    // Process the message
    err := c.handler(processCtx, msg)

    close(done)

    if err != nil {
        atomic.AddInt64(&c.failed, 1)
        log.Printf("Error processing message %s (attempt %d): %v",
            msg.ID, msg.DeliveryCount, err)
        // Message will become visible again after timeout
        return
    }

    // Delete on success
    if err := c.queue.Delete(ctx, msg.ReceiptHandle); err != nil {
        log.Printf("Error deleting message %s: %v", msg.ID, err)
        return
    }

    atomic.AddInt64(&c.processed, 1)
}

// visibilityExtender keeps the message invisible while processing
func (c *Consumer) visibilityExtender(ctx context.Context, msg *Message, done chan struct{}) {
    // Extend at 2/3 of visibility timeout
    extendInterval := c.config.ProcessingTimeout * 2 / 3
    ticker := time.NewTicker(extendInterval)
    defer ticker.Stop()

    for {
        select {
        case <-done:
            return
        case <-ctx.Done():
            return
        case <-ticker.C:
            err := c.queue.ChangeVisibility(ctx, msg.ReceiptHandle, c.config.ProcessingTimeout)
            if err != nil {
                log.Printf("Error extending visibility for %s: %v", msg.ID, err)
                return
            }
        }
    }
}

// Stop gracefully shuts down the consumer
func (c *Consumer) Stop() error {
    c.stoppedMu.Lock()
    if c.stopped {
        c.stoppedMu.Unlock()
        return nil
    }
    c.stopped = true
    c.stoppedMu.Unlock()

    close(c.stopCh)

    // Wait with timeout
    done := make(chan struct{})
    go func() {
        c.wg.Wait()
        close(done)
    }()

    select {
    case <-done:
        return nil
    case <-time.After(c.config.ShutdownTimeout):
        return fmt.Errorf("shutdown timeout exceeded")
    }
}

// Stats returns consumer statistics
func (c *Consumer) Stats() ConsumerStats {
    return ConsumerStats{
        Processed: atomic.LoadInt64(&c.processed),
        Failed:    atomic.LoadInt64(&c.failed),
        Retried:   atomic.LoadInt64(&c.retried),
    }
}

type ConsumerStats struct {
    Processed int64
    Failed    int64
    Retried   int64
}

// BatchConsumer processes messages in batches
type BatchConsumer struct {
    queue        Queue
    handler      BatchHandler
    batchSize    int
    batchTimeout time.Duration

    wg           sync.WaitGroup
    stopCh       chan struct{}
}

type BatchConsumerConfig struct {
    BatchSize    int
    BatchTimeout time.Duration
}

func NewBatchConsumer(queue Queue, handler BatchHandler, config BatchConsumerConfig) *BatchConsumer {
    if config.BatchSize == 0 {
        config.BatchSize = 100
    }
    if config.BatchTimeout == 0 {
        config.BatchTimeout = 5 * time.Second
    }

    return &BatchConsumer{
        queue:        queue,
        handler:      handler,
        batchSize:    config.BatchSize,
        batchTimeout: config.BatchTimeout,
        stopCh:       make(chan struct{}),
    }
}

func (c *BatchConsumer) Start(ctx context.Context) {
    c.wg.Add(1)
    go c.run(ctx)
}

func (c *BatchConsumer) run(ctx context.Context) {
    defer c.wg.Done()

    batch := make([]*Message, 0, c.batchSize)
    timer := time.NewTimer(c.batchTimeout)
    defer timer.Stop()

    for {
        select {
        case <-ctx.Done():
            c.processBatch(ctx, batch)
            return
        case <-c.stopCh:
            c.processBatch(ctx, batch)
            return
        case <-timer.C:
            if len(batch) > 0 {
                c.processBatch(ctx, batch)
                batch = make([]*Message, 0, c.batchSize)
            }
            timer.Reset(c.batchTimeout)
        default:
            messages, err := c.queue.Receive(ctx, c.batchSize-len(batch))
            if err != nil {
                time.Sleep(100 * time.Millisecond)
                continue
            }

            batch = append(batch, messages...)

            if len(batch) >= c.batchSize {
                timer.Stop()
                c.processBatch(ctx, batch)
                batch = make([]*Message, 0, c.batchSize)
                timer.Reset(c.batchTimeout)
            }

            if len(messages) == 0 {
                time.Sleep(100 * time.Millisecond)
            }
        }
    }
}

func (c *BatchConsumer) processBatch(ctx context.Context, batch []*Message) {
    if len(batch) == 0 {
        return
    }

    if err := c.handler(ctx, batch); err != nil {
        log.Printf("Error processing batch of %d messages: %v", len(batch), err)
        return
    }

    // Delete all messages in batch
    for _, msg := range batch {
        c.queue.Delete(ctx, msg.ReceiptHandle)
    }
}

func (c *BatchConsumer) Stop() error {
    close(c.stopCh)
    c.wg.Wait()
    return nil
}
```

### Idempotent Processing

At-least-once delivery means consumers must handle duplicates:

```go
package queue

import (
    "context"
    "crypto/sha256"
    "encoding/hex"
    "sync"
    "time"
)

// IdempotencyStore tracks processed message IDs
type IdempotencyStore interface {
    // Check returns true if message was already processed
    Check(ctx context.Context, key string) (bool, error)
    // Mark records a message as processed
    Mark(ctx context.Context, key string, ttl time.Duration) error
}

// InMemoryIdempotencyStore implements IdempotencyStore
type InMemoryIdempotencyStore struct {
    mu      sync.RWMutex
    entries map[string]time.Time
}

func NewInMemoryIdempotencyStore() *InMemoryIdempotencyStore {
    store := &InMemoryIdempotencyStore{
        entries: make(map[string]time.Time),
    }
    go store.cleanup()
    return store
}

func (s *InMemoryIdempotencyStore) Check(ctx context.Context, key string) (bool, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    expiry, exists := s.entries[key]
    if !exists {
        return false, nil
    }

    if time.Now().After(expiry) {
        return false, nil
    }

    return true, nil
}

func (s *InMemoryIdempotencyStore) Mark(ctx context.Context, key string, ttl time.Duration) error {
    s.mu.Lock()
    defer s.mu.Unlock()

    s.entries[key] = time.Now().Add(ttl)
    return nil
}

func (s *InMemoryIdempotencyStore) cleanup() {
    ticker := time.NewTicker(time.Minute)
    for range ticker.C {
        s.mu.Lock()
        now := time.Now()
        for key, expiry := range s.entries {
            if now.After(expiry) {
                delete(s.entries, key)
            }
        }
        s.mu.Unlock()
    }
}

// IdempotentHandler wraps a handler with deduplication
type IdempotentHandler struct {
    store   IdempotencyStore
    handler MessageHandler
    ttl     time.Duration
    keyFunc func(*Message) string
}

func NewIdempotentHandler(
    store IdempotencyStore,
    handler MessageHandler,
    ttl time.Duration,
) *IdempotentHandler {
    return &IdempotentHandler{
        store:   store,
        handler: handler,
        ttl:     ttl,
        keyFunc: defaultIdempotencyKey,
    }
}

// WithKeyFunc sets custom idempotency key generator
func (h *IdempotentHandler) WithKeyFunc(keyFunc func(*Message) string) *IdempotentHandler {
    h.keyFunc = keyFunc
    return h
}

func (h *IdempotentHandler) Handle(ctx context.Context, msg *Message) error {
    key := h.keyFunc(msg)

    // Check if already processed
    processed, err := h.store.Check(ctx, key)
    if err != nil {
        return fmt.Errorf("idempotency check: %w", err)
    }

    if processed {
        // Already processed, skip
        log.Printf("Skipping duplicate message: %s", msg.ID)
        return nil
    }

    // Process the message
    if err := h.handler(ctx, msg); err != nil {
        return err
    }

    // Mark as processed
    if err := h.store.Mark(ctx, key, h.ttl); err != nil {
        // Log but don't fail - message was processed successfully
        log.Printf("Failed to mark message %s as processed: %v", msg.ID, err)
    }

    return nil
}

func defaultIdempotencyKey(msg *Message) string {
    // Use message ID
    if msg.ID != "" {
        return msg.ID
    }

    // Fall back to content hash
    hash := sha256.Sum256(msg.Body)
    return hex.EncodeToString(hash[:])
}

// Example: Using idempotency key from message content
func orderIdempotencyKey(msg *Message) string {
    var order struct {
        OrderID string `json:"order_id"`
        Action  string `json:"action"`
    }
    if err := msg.Decode(&order); err != nil {
        return msg.ID
    }
    return fmt.Sprintf("order:%s:%s", order.OrderID, order.Action)
}
```

### Dead Letter Queue Handling

DLQs store failed messages for inspection and replay:

```go
package queue

import (
    "context"
    "encoding/json"
    "fmt"
    "time"
)

// DLQEntry represents a message in the dead letter queue
type DLQEntry struct {
    OriginalMessage *Message  `json:"original_message"`
    OriginalQueue   string    `json:"original_queue"`
    FailureReason   string    `json:"failure_reason"`
    FailedAt        time.Time `json:"failed_at"`
    RetryCount      int       `json:"retry_count"`
}

// DeadLetterQueueProcessor handles DLQ operations
type DeadLetterQueueProcessor struct {
    dlq         Queue
    mainQueues  map[string]Queue
}

func NewDLQProcessor(dlq Queue) *DeadLetterQueueProcessor {
    return &DeadLetterQueueProcessor{
        dlq:        dlq,
        mainQueues: make(map[string]Queue),
    }
}

// RegisterQueue registers a main queue for replay
func (p *DeadLetterQueueProcessor) RegisterQueue(name string, queue Queue) {
    p.mainQueues[name] = queue
}

// Inspect retrieves DLQ entries for inspection
func (p *DeadLetterQueueProcessor) Inspect(ctx context.Context, limit int) ([]*DLQEntry, error) {
    messages, err := p.dlq.Receive(ctx, limit)
    if err != nil {
        return nil, err
    }

    var entries []*DLQEntry
    for _, msg := range messages {
        // Make message visible again immediately
        p.dlq.ChangeVisibility(ctx, msg.ReceiptHandle, 0)

        entry := &DLQEntry{
            OriginalMessage: msg,
            OriginalQueue:   msg.Attributes["original_queue"],
            FailureReason:   msg.Attributes["dlq_reason"],
            RetryCount:      msg.DeliveryCount,
        }

        if failedAt := msg.Attributes["failed_at"]; failedAt != "" {
            entry.FailedAt, _ = time.Parse(time.RFC3339, failedAt)
        }

        entries = append(entries, entry)
    }

    return entries, nil
}

// Replay sends a DLQ message back to its original queue
func (p *DeadLetterQueueProcessor) Replay(ctx context.Context, msg *Message) error {
    originalQueue := msg.Attributes["original_queue"]
    if originalQueue == "" {
        return fmt.Errorf("no original queue specified")
    }

    queue, ok := p.mainQueues[originalQueue]
    if !ok {
        return fmt.Errorf("unknown queue: %s", originalQueue)
    }

    // Reset message for reprocessing
    newMsg := &Message{
        ID:         msg.ID,
        Body:       msg.Body,
        Attributes: make(map[string]string),
        Timestamp:  time.Now(),
    }

    // Copy non-DLQ attributes
    for k, v := range msg.Attributes {
        if k != "dlq_reason" && k != "original_queue" && k != "failed_at" {
            newMsg.Attributes[k] = v
        }
    }
    newMsg.Attributes["replayed_from_dlq"] = "true"
    newMsg.Attributes["replayed_at"] = time.Now().Format(time.RFC3339)

    if err := queue.Send(ctx, newMsg); err != nil {
        return fmt.Errorf("replay to %s: %w", originalQueue, err)
    }

    // Delete from DLQ
    return p.dlq.Delete(ctx, msg.ReceiptHandle)
}

// ReplayAll replays all messages back to their original queues
func (p *DeadLetterQueueProcessor) ReplayAll(ctx context.Context) (int, error) {
    replayed := 0

    for {
        messages, err := p.dlq.Receive(ctx, 10)
        if err != nil {
            return replayed, err
        }

        if len(messages) == 0 {
            return replayed, nil
        }

        for _, msg := range messages {
            if err := p.Replay(ctx, msg); err != nil {
                // Return message to DLQ
                p.dlq.ChangeVisibility(ctx, msg.ReceiptHandle, 0)
                continue
            }
            replayed++
        }
    }
}

// Purge deletes all messages from the DLQ
func (p *DeadLetterQueueProcessor) Purge(ctx context.Context) (int, error) {
    purged := 0

    for {
        messages, err := p.dlq.Receive(ctx, 10)
        if err != nil {
            return purged, err
        }

        if len(messages) == 0 {
            return purged, nil
        }

        for _, msg := range messages {
            p.dlq.Delete(ctx, msg.ReceiptHandle)
            purged++
        }
    }
}

// Stats returns DLQ statistics
func (p *DeadLetterQueueProcessor) Stats(ctx context.Context) (*DLQStats, error) {
    stats := p.dlq.Stats()

    // Sample messages to get failure reasons
    messages, _ := p.dlq.Receive(ctx, 100)
    for _, msg := range messages {
        p.dlq.ChangeVisibility(ctx, msg.ReceiptHandle, 0)
    }

    reasonCounts := make(map[string]int)
    queueCounts := make(map[string]int)

    for _, msg := range messages {
        reason := msg.Attributes["dlq_reason"]
        if reason == "" {
            reason = "unknown"
        }
        reasonCounts[reason]++

        queue := msg.Attributes["original_queue"]
        if queue != "" {
            queueCounts[queue]++
        }
    }

    return &DLQStats{
        TotalMessages:    stats.MessagesVisible + stats.MessagesInFlight,
        OldestMessageAge: stats.OldestMessageAge,
        ByReason:         reasonCounts,
        ByQueue:          queueCounts,
    }, nil
}

type DLQStats struct {
    TotalMessages    int64
    OldestMessageAge time.Duration
    ByReason         map[string]int
    ByQueue          map[string]int
}
```

---

## 🏗️ Architecture

### Message Queue System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      MESSAGE QUEUE ARCHITECTURE                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  PRODUCERS                        BROKER                    CONSUMERS       │
│  ┌───────────────┐           ┌──────────────────────────┐                  │
│  │ Order Service │──┐        │                          │    ┌───────────┐ │
│  └───────────────┘  │        │  ┌──────────────────┐   │    │ Payment   │ │
│                     │        │  │   orders.queue   │───┼───►│ Processor │ │
│  ┌───────────────┐  │        │  │ ┌──┬──┬──┬──┬──┐│   │    │ (3 inst.) │ │
│  │ User Service  │──┼───────►│  │ │m1│m2│m3│m4│m5││   │    └───────────┘ │
│  └───────────────┘  │        │  │ └──┴──┴──┴──┴──┘│   │                  │
│                     │        │  └──────────────────┘   │    ┌───────────┐ │
│  ┌───────────────┐  │        │                          │    │ Inventory │ │
│  │ Payment Svc   │──┘        │  ┌──────────────────┐   │    │ Updater   │ │
│  └───────────────┘           │  │ inventory.queue  │───┼───►│ (2 inst.) │ │
│                              │  │ ┌──┬──┬──┐       │   │    └───────────┘ │
│                              │  │ │m1│m2│m3│       │   │                  │
│                              │  │ └──┴──┴──┘       │   │    ┌───────────┐ │
│                              │  └──────────────────┘   │    │ Notifier  │ │
│                              │                          │    │ Service   │ │
│                              │  ┌──────────────────┐   │───►│ (5 inst.) │ │
│                              │  │ notifications    │   │    └───────────┘ │
│                              │  │ ┌──┬──┬──┬──┬──┐│   │                  │
│                              │  │ │m1│m2│m3│m4│m5││   │                  │
│                              │  │ └──┴──┴──┴──┴──┘│   │                  │
│                              │  └──────────────────┘   │                  │
│                              │                          │                  │
│                              │  ┌──────────────────┐   │                  │
│                              │  │    DLQ           │   │    ┌───────────┐ │
│                              │  │ ┌──┬──┐          │───┼───►│ DLQ       │ │
│                              │  │ │f1│f2│          │   │    │ Processor │ │
│                              │  │ └──┴──┘          │   │    └───────────┘ │
│                              │  └──────────────────┘   │                  │
│                              └──────────────────────────┘                  │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  MESSAGE LIFECYCLE:                                                         │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │                                                                    │    │
│  │  1. SEND                    2. RECEIVE                             │    │
│  │  Producer ──► Broker        Consumer ◄── Broker                    │    │
│  │       │          │               │          │                      │    │
│  │       │ Persist  │               │ Visibility│                     │    │
│  │       │ to disk  │               │ timeout   │                     │    │
│  │       ▼          ▼               ▼ starts    │                     │    │
│  │   [Queue]────────────────────────────────────┘                     │    │
│  │                                                                    │    │
│  │  3. PROCESS                 4. ACK or FAIL                         │    │
│  │  Consumer processes         Consumer ──► Broker                    │    │
│  │       │                          │          │                      │    │
│  │       │ May extend               │ ACK:     │ FAIL/Timeout:        │    │
│  │       │ visibility               │ Delete   │ Return to queue      │    │
│  │       ▼                          ▼          ▼ (or DLQ if retries)  │    │
│  │   [Processing]──────────────[Complete]──[Retry or DLQ]            │    │
│  │                                                                    │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Pub/Sub vs Queue Pattern

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    QUEUE VS TOPIC PATTERNS                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  POINT-TO-POINT QUEUE (Competing Consumers)                                │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │                                                                    │    │
│  │  Producer ──► [Queue: m1, m2, m3, m4, m5]                         │    │
│  │                    │                                               │    │
│  │                    ├──► Consumer A receives: m1, m4               │    │
│  │                    ├──► Consumer B receives: m2, m5               │    │
│  │                    └──► Consumer C receives: m3                   │    │
│  │                                                                    │    │
│  │  • Each message delivered to ONE consumer                         │    │
│  │  • Load balanced across consumers                                 │    │
│  │  • Use for: work distribution, task queues                        │    │
│  │                                                                    │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  PUBLISH-SUBSCRIBE TOPIC (Fan-Out)                                         │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │                                                                    │    │
│  │  Publisher ──► [Topic: order.created]                             │    │
│  │                    │                                               │    │
│  │                    ├──► Subscriber A (Email): receives ALL        │    │
│  │                    ├──► Subscriber B (Analytics): receives ALL    │    │
│  │                    └──► Subscriber C (Inventory): receives ALL    │    │
│  │                                                                    │    │
│  │  • Each message delivered to ALL subscribers                      │    │
│  │  • Subscribers independent of each other                          │    │
│  │  • Use for: events, notifications, replication                    │    │
│  │                                                                    │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  HYBRID: TOPIC + QUEUE (Common Pattern)                                    │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │                                                                    │    │
│  │  Publisher ──► [Topic: order.created]                             │    │
│  │                    │                                               │    │
│  │                    ├──► [Email Queue] ──► Email Worker (3 inst.)  │    │
│  │                    │                                               │    │
│  │                    ├──► [Analytics Queue] ──► Analytics (1 inst.) │    │
│  │                    │                                               │    │
│  │                    └──► [Inventory Queue] ──► Inventory (2 inst.) │    │
│  │                                                                    │    │
│  │  • Topic fans out to per-service queues                           │    │
│  │  • Each service can scale consumers independently                 │    │
│  │  • Per-service retry/DLQ policies                                 │    │
│  │                                                                    │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Queue Technologies Comparison

| Feature | RabbitMQ | AWS SQS | Redis Streams | Kafka |
|---------|----------|---------|---------------|-------|
| **Model** | Queue + Exchange | Queue | Stream | Log |
| **Ordering** | Per-queue FIFO | Best-effort (FIFO option) | Per-stream | Per-partition |
| **Delivery** | At-least-once | At-least-once | At-least-once | At-least-once |
| **Throughput** | 50K msg/s | 3K msg/s (can scale) | 100K+ msg/s | 1M+ msg/s |
| **Latency** | <1ms | 10-50ms | <1ms | 2-5ms |
| **Retention** | Until consumed | 14 days max | Configurable | Forever |
| **Replay** | No | No | Yes | Yes |
| **Hosting** | Self or managed | AWS only | Self or managed | Self or managed |
| **Complexity** | Medium | Low | Low | High |

### Delivery Guarantee Tradeoffs

| Guarantee | Implementation | Overhead | When to Use |
|-----------|----------------|----------|-------------|
| **At-most-once** | Fire and forget | None | Metrics, logs, non-critical |
| **At-least-once** | Ack after process | 1 round-trip | Most applications |
| **Exactly-once** | Transactions + dedup | 3-5x latency | Financial, inventory |

### Batching Tradeoffs

| Aspect | No Batching | Small Batch (10) | Large Batch (1000) |
|--------|-------------|------------------|-------------------|
| **Latency** | Lowest | Low | Higher |
| **Throughput** | Low | Medium | Highest |
| **Memory** | Lowest | Low | Higher |
| **Failure impact** | 1 message | 10 messages | 1000 messages |
| **Best for** | Real-time | Balanced | Bulk processing |

---

## 📝 Summary

Message queues decouple services by enabling asynchronous communication. Producers send messages without waiting for consumers. Consumers process at their own pace with automatic retry.

**Key concepts:**

1. **Visibility timeout**: Messages become invisible during processing; return to queue if not acknowledged

2. **At-least-once delivery**: Default guarantee—consumers must be idempotent

3. **Dead letter queues**: Store failed messages for inspection and replay

4. **Batching**: Improves throughput but increases latency and failure blast radius

5. **Consumer scaling**: Add consumers to increase throughput; queue distributes work

**When to use message queues:**
- Background job processing
- Decoupling services
- Handling traffic spikes (load leveling)
- Reliable delivery requirements
- Event-driven architecture

**When NOT to use:**
- Synchronous request/response needed
- Sub-millisecond latency required
- Simple, low-volume operations
- Strong ordering across all messages

---

## ❓ Questions to Think About

### 1. Your order processing consumer is taking 45 seconds per message, but your visibility timeout is 30 seconds. What happens, and how do you fix it?

**Answer:** After 30 seconds, the message becomes visible again. Another consumer picks it up while the first is still processing, leading to duplicate processing.

Solutions:
- **Extend visibility**: Periodically call `ChangeVisibility` to extend the timeout while processing (heartbeat pattern)
- **Increase timeout**: Set visibility timeout to 2-3x expected processing time (e.g., 90-120 seconds)
- **Idempotency**: Make the consumer idempotent so duplicates are safe
- **Break up work**: Split long operations into smaller messages

Best practice: Combine visibility extension with idempotency—never rely solely on timeout.

### 2. You're processing 10,000 messages per second, but your DLQ is growing at 100 messages per second. How do you diagnose and fix this?

**Answer:** 1% failure rate indicates systematic issue. Diagnosis steps:

1. **Sample DLQ messages**: Look for patterns in failure reasons
2. **Check failure distribution**: Is it all message types or specific ones?
3. **Review consumer logs**: What errors are occurring?
4. **Check dependencies**: Is a downstream service failing?

Common causes and fixes:
- **Bad message format**: Add validation, fix producer
- **Downstream service down**: Implement circuit breaker, increase retry delay
- **Resource exhaustion**: Scale consumers, increase timeouts
- **Poison messages**: Add validation before processing
- **Bug in new code**: Rollback, fix, replay DLQ

### 3. Two consumers receive the same message ID but with different content. How is this possible, and how do you prevent it?

**Answer:** This indicates message ID reuse—the producer is generating duplicate IDs for different messages.

Causes:
- Weak ID generation (timestamp-based collision)
- Producer retry sending different content with same ID
- Message content modified after ID generation

Prevention:
- Use UUIDs or cryptographically random IDs
- Include content hash in ID: `hash(content) + timestamp + random`
- Generate ID at queue send time, not at creation time
- Idempotency key should be based on business logic (order_id + action)

### 4. Your queue has 1 million messages backed up. How do you catch up without losing messages or affecting production traffic?

**Answer:** Queue backlog recovery strategy:

1. **Don't panic**: Messages are safe in queue
2. **Identify cause**: Why did we fall behind? Fix it first
3. **Scale consumers**: Add more consumer instances
4. **Increase batch size**: Process more messages per poll
5. **Temporary dedicated consumers**: Spin up catch-up consumers
6. **Priority separation**: New messages to fast queue, backlog to slow queue

Monitoring during recovery:
- Queue depth trending down
- Consumer error rate stable
- System resources (CPU, memory, DB connections)
- Downstream service health

Avoid: Dropping messages, disabling retries, ignoring errors

### 5. You need exactly-once processing for financial transactions. How do you achieve this with at-least-once delivery?

**Answer:** Exactly-once = at-least-once + idempotent processing

Implementation:
```
1. Receive message (may be duplicate)
2. Begin database transaction
3. Check: Has this message ID been processed?
   - Yes: Skip, acknowledge message
   - No: Continue
4. Process the transaction
5. Record message ID as processed (same transaction)
6. Commit transaction
7. Acknowledge message to queue
```

Key elements:
- **Idempotency key**: Message ID or business key (transaction_id)
- **Atomic check-and-process**: Single database transaction
- **Processed message table**: Store IDs for deduplication
- **TTL on dedup records**: Clean up after safe window (e.g., 7 days)

### 6. Your message producer is getting overwhelmed during traffic spikes. How do you implement backpressure?

**Answer:** Backpressure options for producers:

1. **Bounded buffer**: Fixed-size buffer, block when full
```go
if len(buffer) >= maxSize {
    return ErrBufferFull // Let caller handle
}
```

2. **Rate limiting**: Limit messages per second
```go
limiter := rate.NewLimiter(1000, 100) // 1000/s, burst 100
limiter.Wait(ctx) // Blocks if over limit
```

3. **Circuit breaker**: Stop sending if queue is unhealthy
```go
if queueDepth > threshold || errorRate > 0.1 {
    return ErrCircuitOpen
}
```

4. **Shedding**: Drop low-priority messages
```go
if msg.Priority == "low" && queueDepth > threshold {
    metrics.Increment("messages_shed")
    return nil // Silently drop
}
```

5. **Async with bounded channel**:
```go
select {
case msgCh <- msg:
    // Sent
case <-time.After(timeout):
    return ErrTimeout
}
```

### 7. How do you ensure message ordering when using multiple consumers?

**Answer:** Ordering strategies:

1. **Single consumer**: Process sequentially (low throughput)

2. **Partition by key**: Messages with same key go to same partition/consumer
```go
partition := hash(msg.OrderID) % numPartitions
queues[partition].Send(msg)
```

3. **Sequence numbers**: Consumer reorders before processing
```go
if msg.Sequence != expected {
    buffer[msg.Sequence] = msg
    return // Wait for missing messages
}
```

4. **Saga pattern**: Each step acknowledges before next begins

5. **Accept eventual ordering**: Design system to handle out-of-order (often best)

Key insight: Strong ordering limits parallelism. Ask: Do you really need global ordering, or just ordering per entity?

### 8. Your consumer processes a message successfully but crashes before acknowledging. What happens, and how do you handle this?

**Answer:** Message becomes visible after visibility timeout, will be redelivered.

Scenarios:
- **Idempotent operation**: Reprocessing is safe, just duplicate work
- **Non-idempotent operation**: May cause duplicate side effects (double charge, double email)

Handling strategies:
1. **Make it idempotent**: Use idempotency keys, check before action
2. **Two-phase processing**:
   - Phase 1: Reserve/stage (reversible)
   - Phase 2: Commit (after ack succeeds)
3. **Outbox pattern**: Write to DB + outbox in same transaction, separate process sends
4. **Compensating transactions**: Detect and reverse duplicates later

### 9. You're designing a notification system that sends emails, push notifications, and SMS. Should you use one queue or three? Why?

**Answer:** Use three queues (one per channel). Reasons:

1. **Different SLAs**: Email can be delayed, SMS should be fast
2. **Different scaling**: SMS may need more capacity during alerts
3. **Different failure modes**: Email service down shouldn't affect SMS
4. **Different retry strategies**: SMS might retry faster than email
5. **Different DLQ handling**: SMS failures may need immediate attention
6. **Independent deployments**: Update email sender without affecting SMS

Architecture:
```
notification.created (topic)
    ├──► email.queue ──► EmailSender (3 instances)
    ├──► push.queue ──► PushSender (5 instances)
    └──► sms.queue ──► SmsSender (2 instances)
```

Each queue has its own DLQ, retry policy, and consumer scaling.

### 10. Your message processing sometimes takes 1 second, sometimes 60 seconds. How do you set the visibility timeout?

**Answer:** Variable processing time is challenging. Strategies:

1. **Visibility heartbeat**: Extend timeout periodically while processing
```go
go func() {
    ticker := time.NewTicker(20 * time.Second)
    for {
        select {
        case <-done:
            return
        case <-ticker.C:
            queue.ChangeVisibility(handle, 30*time.Second)
        }
    }
}()
```

2. **Adaptive timeout**: Set based on message type
```go
timeout := baseTimeout
if msg.Attributes["type"] == "large_report" {
    timeout = 5 * time.Minute
}
```

3. **Split long operations**: Break into smaller steps with separate messages

4. **Async processing**: Acknowledge immediately, track completion separately
```go
// Acknowledge receipt
queue.Delete(handle)
// Process asynchronously
go processAsync(msg)
```

5. **Conservative default**: Set timeout to worst case (with heartbeat for shorter ones)

---

**Next Module: [Module 19 - Event Sourcing](/output/blogs/distributed-systems-course/19-event-sourcing.md)**

**Previous Module: [Module 17 - Multi-Region Architecture](/output/blogs/distributed-systems-course/17-multi-region-architecture.md)**
