---
title: "CQRS Pattern Explained"
description: "Separating read and write models to improve scalability, performance, and maintainability."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["cqrs", "architecture", "scalability", "read-write-separation"]
date: "2024-02-20"
author: "DevSwiftTools"
readtime: "45"
---

# Module 20: CQRS Pattern

---

## 🔥 The Problem

We're building an e-commerce platform. Our orders table has 500 million rows. When customers browse their order history, they want fast responses p99 under 100ms. When customer service searches orders, they need full-text search across order notes, product names, and addresses. When finance runs reports, they need aggregations across months of data.

**The pain is real:**

- **Read/write contention**: The orders table has 2,000 writes/second during peak hours. Running complex queries blocks inserts, creating lock contention
- **Index explosion**: We added 12 indexes to support various queries. Now writes are slow because every insert updates 12 index structures
- **Suboptimal models**: Our Order entity has 47 fields. API responses serialize all of them even when the UI only needs 5
- **Scaling mismatch**: Reads outnumber writes 100:1, but we can't scale them independently
- **Query complexity**: The "order details" query joins 7 tables and takes 300ms. The normalized schema optimized for writes is terrible for reads

**Typical symptoms:**

| Metric | Before CQRS | Problem |
|--------|-------------|---------|
| Write latency | 45ms | 12 indexes to update |
| Read latency p99 | 800ms | Complex joins, lock waits |
| Database CPU | 95% | Queries and writes competing |
| Cache hit rate | 40% | Cache invalidation is complex |
| Query timeouts | 500/day | Reports blocking transactions |

The fundamental issue: **we're using one data model for two completely different purposes** capturing business intent (writes) and serving UI needs (reads).

---

## 💡 Inspiration

The term CQRS (Command Query Responsibility Segregation) was coined by Greg Young around 2010, building on Bertrand Meyer's CQS (Command Query Separation) principle from the 1980s.

**CQS states**: A method should either command (change state) or query (return data), never both. CQRS extends this to the architectural level separate the entire model for commands and queries.

**The insight came from domain-driven design**:

1. **Write models** encode business rules. An Order aggregate validates inventory, applies discounts, and enforces state transitions
2. **Read models** serve UI needs. The order list screen needs different data than the order detail screen
3. **Forcing both through one model** creates compromises that hurt both

**Real-world inspirations:**

- **Banking**: The general ledger (write model) is different from account statements (read model)
- **Warehouses**: Inventory transactions (writes) vs. stock level reports (reads)
- **Social media**: Post creation vs. news feed generation

**Evolution of the pattern:**

| Era | Approach | Limitation |
|-----|----------|------------|
| 2000s | CRUD everywhere | One-size-fits-all model |
| 2005 | ORM + lazy loading | N+1 queries, bloated entities |
| 2010 | CQRS | Separate read/write models |
| 2015 | CQRS + Event Sourcing | Events as source of truth |
| 2020s | Polyglot CQRS | Different DBs for different models |

---

## 🛠️ The Solution

CQRS splits our system into two sides:

1. **Command side**: Handles writes, enforces business rules, optimized for consistency
2. **Query side**: Handles reads, denormalized for fast queries, optimized for throughput

### Overview

| Aspect | Command Side | Query Side |
|--------|--------------|------------|
| Purpose | Change state | Return data |
| Model | Domain aggregates | Denormalized views |
| Storage | Event store or RDBMS | Read replicas, search indexes |
| Optimization | Consistency, validation | Query speed, flexibility |
| Scaling | Limited by consistency | Scales horizontally |
| Staleness | Authoritative | Eventually consistent |

### Key Components

| Component | Description |
|-----------|-------------|
| Command | Intent to change state (CreateOrder, SubmitOrder) |
| Command Handler | Processes commands, applies business logic |
| Command Bus | Routes commands to handlers |
| Domain Event | Record of what happened (OrderCreated, ItemAdded) |
| Projection | Transforms events into read models |
| Query | Request for data (GetOrderDetails, SearchOrders) |
| Query Handler | Retrieves data from read store |

---

## 🔍 Detailed Explanation

### Commands and Command Bus

Commands represent user intent. They're named imperatively: CreateOrder, not OrderCreated.

```go
package cqrs

import (
    "context"
    "fmt"
    "reflect"
    "sync"
    "time"
)

// Command represents an intent to change state.
// Commands are imperative: "do this thing."
type Command interface {
    CommandName() string
    Validate() error
}

// CommandResult contains the outcome of command processing.
// We return minimal data usually just IDs and success status.
type CommandResult struct {
    Success     bool
    AggregateID string
    Version     int64
    Error       error
}

// CreateOrderCommand requests creation of a new order.
type CreateOrderCommand struct {
    OrderID     string      `json:"order_id"`
    CustomerID  string      `json:"customer_id"`
    Items       []OrderItem `json:"items"`
    ShippingAddress Address `json:"shipping_address"`
    IdempotencyKey  string  `json:"idempotency_key"`
}

func (c CreateOrderCommand) CommandName() string { return "CreateOrder" }

func (c CreateOrderCommand) Validate() error {
    if c.OrderID == "" {
        return fmt.Errorf("order_id is required")
    }
    if c.CustomerID == "" {
        return fmt.Errorf("customer_id is required")
    }
    if len(c.Items) == 0 {
        return fmt.Errorf("at least one item is required")
    }
    for i, item := range c.Items {
        if item.Quantity <= 0 {
            return fmt.Errorf("item %d: quantity must be positive", i)
        }
        if item.PriceCents <= 0 {
            return fmt.Errorf("item %d: price must be positive", i)
        }
    }
    return nil
}

type AddItemCommand struct {
    OrderID    string `json:"order_id"`
    ProductID  string `json:"product_id"`
    ProductName string `json:"product_name"`
    Quantity   int    `json:"quantity"`
    PriceCents int64  `json:"price_cents"`
}

func (c AddItemCommand) CommandName() string { return "AddItem" }

func (c AddItemCommand) Validate() error {
    if c.OrderID == "" {
        return fmt.Errorf("order_id is required")
    }
    if c.ProductID == "" {
        return fmt.Errorf("product_id is required")
    }
    if c.Quantity <= 0 {
        return fmt.Errorf("quantity must be positive")
    }
    return nil
}

type SubmitOrderCommand struct {
    OrderID        string `json:"order_id"`
    PaymentMethod  string `json:"payment_method"`
    ExpectedTotal  int64  `json:"expected_total"` // Optimistic concurrency
}

func (c SubmitOrderCommand) CommandName() string { return "SubmitOrder" }

func (c SubmitOrderCommand) Validate() error {
    if c.OrderID == "" {
        return fmt.Errorf("order_id is required")
    }
    if c.PaymentMethod == "" {
        return fmt.Errorf("payment_method is required")
    }
    return nil
}

type CancelOrderCommand struct {
    OrderID string `json:"order_id"`
    Reason  string `json:"reason"`
}

func (c CancelOrderCommand) CommandName() string { return "CancelOrder" }

func (c CancelOrderCommand) Validate() error {
    if c.OrderID == "" {
        return fmt.Errorf("order_id is required")
    }
    if c.Reason == "" {
        return fmt.Errorf("cancellation reason is required")
    }
    return nil
}

// OrderItem represents an item in an order command.
type OrderItem struct {
    ProductID   string `json:"product_id"`
    ProductName string `json:"product_name"`
    Quantity    int    `json:"quantity"`
    PriceCents  int64  `json:"price_cents"`
}

type Address struct {
    Street  string `json:"street"`
    City    string `json:"city"`
    State   string `json:"state"`
    ZipCode string `json:"zip_code"`
    Country string `json:"country"`
}

// CommandHandler processes a specific type of command.
type CommandHandler interface {
    Handle(ctx context.Context, cmd Command) (CommandResult, error)
}

// CommandHandlerFunc adapts a function to CommandHandler interface.
type CommandHandlerFunc func(ctx context.Context, cmd Command) (CommandResult, error)

func (f CommandHandlerFunc) Handle(ctx context.Context, cmd Command) (CommandResult, error) {
    return f(ctx, cmd)
}

// CommandMiddleware wraps a handler to add cross-cutting concerns.
type CommandMiddleware func(CommandHandler) CommandHandler

// CommandBus routes commands to their handlers.
// It applies middleware in order: first registered runs outermost.
type CommandBus struct {
    handlers   map[string]CommandHandler
    middleware []CommandMiddleware
    mu         sync.RWMutex
}

func NewCommandBus() *CommandBus {
    return &CommandBus{
        handlers: make(map[string]CommandHandler),
    }
}

// Register associates a command type with its handler.
func (b *CommandBus) Register(cmd Command, handler CommandHandler) {
    b.mu.Lock()
    defer b.mu.Unlock()
    b.handlers[cmd.CommandName()] = handler
}

// Use adds middleware to the command processing pipeline.
// Middleware is applied in reverse order (last added runs first).
func (b *CommandBus) Use(mw CommandMiddleware) {
    b.middleware = append(b.middleware, mw)
}

// Dispatch sends a command to its handler after applying middleware.
func (b *CommandBus) Dispatch(ctx context.Context, cmd Command) (CommandResult, error) {
    // Validate command first
    if err := cmd.Validate(); err != nil {
        return CommandResult{Error: err}, fmt.Errorf("validation failed: %w", err)
    }

    b.mu.RLock()
    handler, ok := b.handlers[cmd.CommandName()]
    b.mu.RUnlock()

    if !ok {
        return CommandResult{}, fmt.Errorf("no handler registered for command: %s", cmd.CommandName())
    }

    // Apply middleware in reverse order (last added wraps innermost)
    for i := len(b.middleware) - 1; i >= 0; i-- {
        handler = b.middleware[i](handler)
    }

    return handler.Handle(ctx, cmd)
}

// LoggingMiddleware logs command execution with timing.
func LoggingMiddleware(logger Logger) CommandMiddleware {
    return func(next CommandHandler) CommandHandler {
        return CommandHandlerFunc(func(ctx context.Context, cmd Command) (CommandResult, error) {
            start := time.Now()

            logger.Info("executing command",
                "command", cmd.CommandName(),
                "type", reflect.TypeOf(cmd).String())

            result, err := next.Handle(ctx, cmd)

            duration := time.Since(start)

            if err != nil {
                logger.Error("command failed",
                    "command", cmd.CommandName(),
                    "duration_ms", duration.Milliseconds(),
                    "error", err)
            } else {
                logger.Info("command succeeded",
                    "command", cmd.CommandName(),
                    "duration_ms", duration.Milliseconds(),
                    "aggregate_id", result.AggregateID)
            }

            return result, err
        })
    }
}

// IdempotencyMiddleware prevents duplicate command processing.
// Critical for distributed systems where commands might be retried.
func IdempotencyMiddleware(store IdempotencyStore) CommandMiddleware {
    return func(next CommandHandler) CommandHandler {
        return CommandHandlerFunc(func(ctx context.Context, cmd Command) (CommandResult, error) {
            // Extract idempotency key if present
            type hasIdempotencyKey interface {
                GetIdempotencyKey() string
            }

            var key string
            if keyed, ok := cmd.(hasIdempotencyKey); ok {
                key = keyed.GetIdempotencyKey()
            }

            if key == "" {
                // No idempotency key, process normally
                return next.Handle(ctx, cmd)
            }

            // Check if we've seen this key before
            if result, found := store.Get(ctx, key); found {
                return result, nil // Return cached result
            }

            // Process command
            result, err := next.Handle(ctx, cmd)

            if err == nil {
                // Store result for future duplicate requests
                store.Set(ctx, key, result, 24*time.Hour)
            }

            return result, err
        })
    }
}

func (c CreateOrderCommand) GetIdempotencyKey() string {
    return c.IdempotencyKey
}

type IdempotencyStore interface {
    Get(ctx context.Context, key string) (CommandResult, bool)
    Set(ctx context.Context, key string, result CommandResult, ttl time.Duration)
}

// TransactionMiddleware wraps command handling in a database transaction.
func TransactionMiddleware(db Database) CommandMiddleware {
    return func(next CommandHandler) CommandHandler {
        return CommandHandlerFunc(func(ctx context.Context, cmd Command) (CommandResult, error) {
            tx, err := db.BeginTx(ctx)
            if err != nil {
                return CommandResult{}, fmt.Errorf("failed to begin transaction: %w", err)
            }

            // Add transaction to context for handlers to use
            ctx = context.WithValue(ctx, txContextKey, tx)

            result, err := next.Handle(ctx, cmd)

            if err != nil {
                if rbErr := tx.Rollback(); rbErr != nil {
                    return result, fmt.Errorf("command failed: %w (rollback also failed: %v)", err, rbErr)
                }
                return result, err
            }

            if err := tx.Commit(); err != nil {
                return result, fmt.Errorf("failed to commit transaction: %w", err)
            }

            return result, nil
        })
    }
}

type contextKey string
const txContextKey contextKey = "tx"

type Database interface {
    BeginTx(ctx context.Context) (Transaction, error)
}

type Transaction interface {
    Commit() error
    Rollback() error
}

type Logger interface {
    Info(msg string, keysAndValues ...interface{})
    Error(msg string, keysAndValues ...interface{})
}
```

### Write Side: Domain Aggregates

The write side uses rich domain models that enforce business invariants.

```go
package cqrs

import (
    "fmt"
    "time"
)

// DomainEvent represents something that happened in the domain.
// Events are named in past tense: OrderCreated, not CreateOrder.
type DomainEvent interface {
    EventName() string
    AggregateID() string
    OccurredAt() time.Time
    EventVersion() int // For schema evolution
}

// BaseEvent provides common event fields.
type BaseEvent struct {
    ID          string    `json:"id"`
    AggID       string    `json:"aggregate_id"`
    Timestamp   time.Time `json:"timestamp"`
    Version     int       `json:"version"`
}

func (e BaseEvent) AggregateID() string  { return e.AggID }
func (e BaseEvent) OccurredAt() time.Time { return e.Timestamp }
func (e BaseEvent) EventVersion() int     { return e.Version }

// OrderCreated is emitted when a new order is created.
type OrderCreated struct {
    BaseEvent
    CustomerID      string   `json:"customer_id"`
    ShippingAddress Address  `json:"shipping_address"`
}
func (e OrderCreated) EventName() string { return "OrderCreated" }

// ItemAdded is emitted when an item is added to an order.
type ItemAdded struct {
    BaseEvent
    ProductID   string `json:"product_id"`
    ProductName string `json:"product_name"`
    Quantity    int    `json:"quantity"`
    PriceCents  int64  `json:"price_cents"`
}
func (e ItemAdded) EventName() string { return "ItemAdded" }

// ItemRemoved is emitted when an item is removed from an order.
type ItemRemoved struct {
    BaseEvent
    ProductID string `json:"product_id"`
    Quantity  int    `json:"quantity"`
}
func (e ItemRemoved) EventName() string { return "ItemRemoved" }

// OrderSubmitted is emitted when an order is submitted for processing.
type OrderSubmitted struct {
    BaseEvent
    TotalCents    int64  `json:"total_cents"`
    PaymentMethod string `json:"payment_method"`
}
func (e OrderSubmitted) EventName() string { return "OrderSubmitted" }

// OrderShipped is emitted when an order ships.
type OrderShipped struct {
    BaseEvent
    TrackingNumber string `json:"tracking_number"`
    Carrier        string `json:"carrier"`
}
func (e OrderShipped) EventName() string { return "OrderShipped" }

// OrderCancelled is emitted when an order is cancelled.
type OrderCancelled struct {
    BaseEvent
    Reason string `json:"reason"`
}
func (e OrderCancelled) EventName() string { return "OrderCancelled" }

// OrderStatus represents the state of an order.
type OrderStatus string

const (
    OrderStatusDraft     OrderStatus = "draft"
    OrderStatusSubmitted OrderStatus = "submitted"
    OrderStatusPaid      OrderStatus = "paid"
    OrderStatusShipped   OrderStatus = "shipped"
    OrderStatusDelivered OrderStatus = "delivered"
    OrderStatusCancelled OrderStatus = "cancelled"
)

// Order is the aggregate root for order operations.
// It encapsulates all business rules for orders.
type Order struct {
    id              string
    customerID      string
    items           []OrderLineItem
    status          OrderStatus
    shippingAddress Address
    createdAt       time.Time
    updatedAt       time.Time
    version         int64 // For optimistic concurrency

    // Uncommitted events generated by this aggregate
    events []DomainEvent
}

type OrderLineItem struct {
    ProductID   string
    ProductName string
    Quantity    int
    PriceCents  int64
}

// NewOrder creates a new order aggregate.
// This is the only way to create an Order ensuring validation.
func NewOrder(id, customerID string, address Address) (*Order, error) {
    if id == "" {
        return nil, fmt.Errorf("order ID is required")
    }
    if customerID == "" {
        return nil, fmt.Errorf("customer ID is required")
    }

    order := &Order{
        id:              id,
        customerID:      customerID,
        items:           make([]OrderLineItem, 0),
        status:          OrderStatusDraft,
        shippingAddress: address,
        createdAt:       time.Now(),
        updatedAt:       time.Now(),
        version:         0,
    }

    order.recordEvent(OrderCreated{
        BaseEvent: BaseEvent{
            AggID:     id,
            Timestamp: time.Now(),
            Version:   1,
        },
        CustomerID:      customerID,
        ShippingAddress: address,
    })

    return order, nil
}

// AddItem adds a product to the order.
// Business rule: Can only add items to draft orders.
func (o *Order) AddItem(productID, productName string, quantity int, priceCents int64) error {
    if o.status != OrderStatusDraft {
        return fmt.Errorf("cannot add items to %s order", o.status)
    }
    if quantity <= 0 {
        return fmt.Errorf("quantity must be positive")
    }
    if priceCents <= 0 {
        return fmt.Errorf("price must be positive")
    }

    // Check if item already exists
    for i, item := range o.items {
        if item.ProductID == productID {
            // Update existing item quantity
            o.items[i].Quantity += quantity
            o.updatedAt = time.Now()

            o.recordEvent(ItemAdded{
                BaseEvent: BaseEvent{
                    AggID:     o.id,
                    Timestamp: time.Now(),
                    Version:   1,
                },
                ProductID:   productID,
                ProductName: productName,
                Quantity:    quantity,
                PriceCents:  priceCents,
            })
            return nil
        }
    }

    // Add new item
    o.items = append(o.items, OrderLineItem{
        ProductID:   productID,
        ProductName: productName,
        Quantity:    quantity,
        PriceCents:  priceCents,
    })
    o.updatedAt = time.Now()

    o.recordEvent(ItemAdded{
        BaseEvent: BaseEvent{
            AggID:     o.id,
            Timestamp: time.Now(),
            Version:   1,
        },
        ProductID:   productID,
        ProductName: productName,
        Quantity:    quantity,
        PriceCents:  priceCents,
    })

    return nil
}

// RemoveItem removes a product from the order.
func (o *Order) RemoveItem(productID string, quantity int) error {
    if o.status != OrderStatusDraft {
        return fmt.Errorf("cannot remove items from %s order", o.status)
    }

    for i, item := range o.items {
        if item.ProductID == productID {
            if item.Quantity < quantity {
                return fmt.Errorf("cannot remove %d items, only %d in order", quantity, item.Quantity)
            }

            o.items[i].Quantity -= quantity
            if o.items[i].Quantity == 0 {
                // Remove item entirely
                o.items = append(o.items[:i], o.items[i+1:]...)
            }
            o.updatedAt = time.Now()

            o.recordEvent(ItemRemoved{
                BaseEvent: BaseEvent{
                    AggID:     o.id,
                    Timestamp: time.Now(),
                    Version:   1,
                },
                ProductID: productID,
                Quantity:  quantity,
            })
            return nil
        }
    }

    return fmt.Errorf("product %s not found in order", productID)
}

// Submit transitions the order from draft to submitted.
// Business rules enforced here:
// - Order must have items
// - Order must be in draft status
// - Total must match expected (optimistic concurrency)
func (o *Order) Submit(paymentMethod string, expectedTotal int64) error {
    if o.status != OrderStatusDraft {
        return fmt.Errorf("can only submit draft orders, current status: %s", o.status)
    }
    if len(o.items) == 0 {
        return fmt.Errorf("cannot submit empty order")
    }

    total := o.Total()
    if expectedTotal > 0 && total != expectedTotal {
        return fmt.Errorf("order total changed: expected %d, actual %d", expectedTotal, total)
    }

    o.status = OrderStatusSubmitted
    o.updatedAt = time.Now()

    o.recordEvent(OrderSubmitted{
        BaseEvent: BaseEvent{
            AggID:     o.id,
            Timestamp: time.Now(),
            Version:   1,
        },
        TotalCents:    total,
        PaymentMethod: paymentMethod,
    })

    return nil
}

// Ship marks the order as shipped.
func (o *Order) Ship(trackingNumber, carrier string) error {
    if o.status != OrderStatusPaid {
        return fmt.Errorf("can only ship paid orders, current status: %s", o.status)
    }

    o.status = OrderStatusShipped
    o.updatedAt = time.Now()

    o.recordEvent(OrderShipped{
        BaseEvent: BaseEvent{
            AggID:     o.id,
            Timestamp: time.Now(),
            Version:   1,
        },
        TrackingNumber: trackingNumber,
        Carrier:        carrier,
    })

    return nil
}

// Cancel cancels the order.
// Business rule: Cannot cancel shipped or delivered orders.
func (o *Order) Cancel(reason string) error {
    if o.status == OrderStatusShipped || o.status == OrderStatusDelivered {
        return fmt.Errorf("cannot cancel %s order", o.status)
    }
    if o.status == OrderStatusCancelled {
        return fmt.Errorf("order already cancelled")
    }

    o.status = OrderStatusCancelled
    o.updatedAt = time.Now()

    o.recordEvent(OrderCancelled{
        BaseEvent: BaseEvent{
            AggID:     o.id,
            Timestamp: time.Now(),
            Version:   1,
        },
        Reason: reason,
    })

    return nil
}

// Total calculates the order total in cents.
func (o *Order) Total() int64 {
    var total int64
    for _, item := range o.items {
        total += item.PriceCents * int64(item.Quantity)
    }
    return total
}

// ID returns the order's unique identifier.
func (o *Order) ID() string { return o.id }

// Status returns the current order status.
func (o *Order) Status() OrderStatus { return o.status }

// Version returns the aggregate version for optimistic concurrency.
func (o *Order) Version() int64 { return o.version }

// recordEvent adds an event to the uncommitted events list.
func (o *Order) recordEvent(event DomainEvent) {
    o.events = append(o.events, event)
}

// PullEvents returns and clears uncommitted events.
// Called after successfully persisting the aggregate.
func (o *Order) PullEvents() []DomainEvent {
    events := o.events
    o.events = nil
    return events
}

// OrderRepository persists and retrieves Order aggregates.
type OrderRepository interface {
    Save(ctx context.Context, order *Order) error
    GetByID(ctx context.Context, id string) (*Order, error)
}
```

### Command Handlers

Command handlers orchestrate the write operation: load aggregate, apply command, save, publish events.

```go
package cqrs

import (
    "context"
    "fmt"
)

// CreateOrderHandler processes CreateOrderCommand.
type CreateOrderHandler struct {
    repo      OrderRepository
    publisher EventPublisher
}

func NewCreateOrderHandler(repo OrderRepository, publisher EventPublisher) *CreateOrderHandler {
    return &CreateOrderHandler{repo: repo, publisher: publisher}
}

func (h *CreateOrderHandler) Handle(ctx context.Context, cmd Command) (CommandResult, error) {
    c, ok := cmd.(CreateOrderCommand)
    if !ok {
        return CommandResult{}, fmt.Errorf("expected CreateOrderCommand, got %T", cmd)
    }

    // Create the aggregate
    order, err := NewOrder(c.OrderID, c.CustomerID, c.ShippingAddress)
    if err != nil {
        return CommandResult{Error: err}, err
    }

    // Add items
    for _, item := range c.Items {
        if err := order.AddItem(item.ProductID, item.ProductName, item.Quantity, item.PriceCents); err != nil {
            return CommandResult{Error: err}, err
        }
    }

    // Persist
    if err := h.repo.Save(ctx, order); err != nil {
        return CommandResult{Error: err}, fmt.Errorf("failed to save order: %w", err)
    }

    // Publish events for read side
    for _, event := range order.PullEvents() {
        if err := h.publisher.Publish(ctx, event); err != nil {
            // Log but don't fail events will be picked up by outbox processor
            // In production, use transactional outbox pattern
        }
    }

    return CommandResult{
        Success:     true,
        AggregateID: order.ID(),
        Version:     order.Version(),
    }, nil
}

// AddItemHandler processes AddItemCommand.
type AddItemHandler struct {
    repo      OrderRepository
    publisher EventPublisher
}

func NewAddItemHandler(repo OrderRepository, publisher EventPublisher) *AddItemHandler {
    return &AddItemHandler{repo: repo, publisher: publisher}
}

func (h *AddItemHandler) Handle(ctx context.Context, cmd Command) (CommandResult, error) {
    c, ok := cmd.(AddItemCommand)
    if !ok {
        return CommandResult{}, fmt.Errorf("expected AddItemCommand, got %T", cmd)
    }

    // Load existing aggregate
    order, err := h.repo.GetByID(ctx, c.OrderID)
    if err != nil {
        return CommandResult{Error: err}, fmt.Errorf("order not found: %w", err)
    }

    // Apply command
    if err := order.AddItem(c.ProductID, c.ProductName, c.Quantity, c.PriceCents); err != nil {
        return CommandResult{Error: err}, err
    }

    // Persist
    if err := h.repo.Save(ctx, order); err != nil {
        return CommandResult{Error: err}, fmt.Errorf("failed to save order: %w", err)
    }

    // Publish events
    for _, event := range order.PullEvents() {
        h.publisher.Publish(ctx, event)
    }

    return CommandResult{
        Success:     true,
        AggregateID: order.ID(),
        Version:     order.Version(),
    }, nil
}

// SubmitOrderHandler processes SubmitOrderCommand.
type SubmitOrderHandler struct {
    repo           OrderRepository
    publisher      EventPublisher
    paymentService PaymentService
}

func NewSubmitOrderHandler(repo OrderRepository, publisher EventPublisher, payment PaymentService) *SubmitOrderHandler {
    return &SubmitOrderHandler{
        repo:           repo,
        publisher:      publisher,
        paymentService: payment,
    }
}

func (h *SubmitOrderHandler) Handle(ctx context.Context, cmd Command) (CommandResult, error) {
    c, ok := cmd.(SubmitOrderCommand)
    if !ok {
        return CommandResult{}, fmt.Errorf("expected SubmitOrderCommand, got %T", cmd)
    }

    order, err := h.repo.GetByID(ctx, c.OrderID)
    if err != nil {
        return CommandResult{Error: err}, fmt.Errorf("order not found: %w", err)
    }

    // Submit with optimistic concurrency check
    if err := order.Submit(c.PaymentMethod, c.ExpectedTotal); err != nil {
        return CommandResult{Error: err}, err
    }

    // Persist
    if err := h.repo.Save(ctx, order); err != nil {
        return CommandResult{Error: err}, fmt.Errorf("failed to save order: %w", err)
    }

    // Publish events
    for _, event := range order.PullEvents() {
        h.publisher.Publish(ctx, event)
    }

    return CommandResult{
        Success:     true,
        AggregateID: order.ID(),
        Version:     order.Version(),
    }, nil
}

// CancelOrderHandler processes CancelOrderCommand.
type CancelOrderHandler struct {
    repo      OrderRepository
    publisher EventPublisher
}

func NewCancelOrderHandler(repo OrderRepository, publisher EventPublisher) *CancelOrderHandler {
    return &CancelOrderHandler{repo: repo, publisher: publisher}
}

func (h *CancelOrderHandler) Handle(ctx context.Context, cmd Command) (CommandResult, error) {
    c, ok := cmd.(CancelOrderCommand)
    if !ok {
        return CommandResult{}, fmt.Errorf("expected CancelOrderCommand, got %T", cmd)
    }

    order, err := h.repo.GetByID(ctx, c.OrderID)
    if err != nil {
        return CommandResult{Error: err}, fmt.Errorf("order not found: %w", err)
    }

    if err := order.Cancel(c.Reason); err != nil {
        return CommandResult{Error: err}, err
    }

    if err := h.repo.Save(ctx, order); err != nil {
        return CommandResult{Error: err}, fmt.Errorf("failed to save order: %w", err)
    }

    for _, event := range order.PullEvents() {
        h.publisher.Publish(ctx, event)
    }

    return CommandResult{
        Success:     true,
        AggregateID: order.ID(),
        Version:     order.Version(),
    }, nil
}

type EventPublisher interface {
    Publish(ctx context.Context, event DomainEvent) error
}

type PaymentService interface {
    AuthorizePayment(ctx context.Context, orderID string, amount int64, method string) error
}
```

### Read Side: Queries and Projections

The read side is optimized for queries. Read models are denormalized and may use different storage.

```go
package cqrs

import (
    "context"
    "fmt"
    "sort"
    "strings"
    "sync"
    "time"
)

// Query represents a request for data.
type Query interface {
    QueryName() string
}

// QueryHandler processes queries and returns data.
type QueryHandler interface {
    Handle(ctx context.Context, query Query) (interface{}, error)
}

// GetOrderQuery requests a single order's details.
type GetOrderQuery struct {
    OrderID string `json:"order_id"`
}
func (q GetOrderQuery) QueryName() string { return "GetOrder" }

// GetOrdersByCustomerQuery requests orders for a customer.
type GetOrdersByCustomerQuery struct {
    CustomerID string   `json:"customer_id"`
    Statuses   []string `json:"statuses"` // Filter by status
    Limit      int      `json:"limit"`
    Offset     int      `json:"offset"`
    SortBy     string   `json:"sort_by"` // created_at, updated_at, total
    SortOrder  string   `json:"sort_order"` // asc, desc
}
func (q GetOrdersByCustomerQuery) QueryName() string { return "GetOrdersByCustomer" }

// SearchOrdersQuery performs full-text search across orders.
type SearchOrdersQuery struct {
    Query    string    `json:"query"` // Search term
    DateFrom time.Time `json:"date_from"`
    DateTo   time.Time `json:"date_to"`
    MinTotal int64     `json:"min_total"`
    MaxTotal int64     `json:"max_total"`
    Limit    int       `json:"limit"`
    Offset   int       `json:"offset"`
}
func (q SearchOrdersQuery) QueryName() string { return "SearchOrders" }

// GetOrderStatsQuery requests aggregated statistics.
type GetOrderStatsQuery struct {
    CustomerID string    `json:"customer_id"`
    DateFrom   time.Time `json:"date_from"`
    DateTo     time.Time `json:"date_to"`
}
func (q GetOrderStatsQuery) QueryName() string { return "GetOrderStats" }

// Read Models - optimized for specific queries

// OrderSummaryReadModel is a compact view for list pages.
type OrderSummaryReadModel struct {
    ID           string    `json:"id"`
    CustomerID   string    `json:"customer_id"`
    CustomerName string    `json:"customer_name"` // Denormalized
    Status       string    `json:"status"`
    ItemCount    int       `json:"item_count"`
    TotalCents   int64     `json:"total_cents"`
    CreatedAt    time.Time `json:"created_at"`
    UpdatedAt    time.Time `json:"updated_at"`
}

// OrderDetailReadModel is a rich view for detail pages.
type OrderDetailReadModel struct {
    ID              string                 `json:"id"`
    CustomerID      string                 `json:"customer_id"`
    CustomerName    string                 `json:"customer_name"`
    CustomerEmail   string                 `json:"customer_email"`
    Status          string                 `json:"status"`
    Items           []OrderItemReadModel   `json:"items"`
    TotalCents      int64                  `json:"total_cents"`
    ShippingAddress AddressReadModel       `json:"shipping_address"`
    TrackingNumber  string                 `json:"tracking_number,omitempty"`
    Carrier         string                 `json:"carrier,omitempty"`
    CreatedAt       time.Time              `json:"created_at"`
    UpdatedAt       time.Time              `json:"updated_at"`
    StatusHistory   []StatusChangeReadModel `json:"status_history"`
}

type OrderItemReadModel struct {
    ProductID   string `json:"product_id"`
    ProductName string `json:"product_name"`
    ProductSKU  string `json:"product_sku"` // Denormalized from product service
    Quantity    int    `json:"quantity"`
    PriceCents  int64  `json:"price_cents"`
    TotalCents  int64  `json:"total_cents"` // Pre-calculated
}

type AddressReadModel struct {
    Street  string `json:"street"`
    City    string `json:"city"`
    State   string `json:"state"`
    ZipCode string `json:"zip_code"`
    Country string `json:"country"`
}

type StatusChangeReadModel struct {
    Status    string    `json:"status"`
    Timestamp time.Time `json:"timestamp"`
    Note      string    `json:"note,omitempty"`
}

// OrderStatsReadModel holds aggregated statistics.
type OrderStatsReadModel struct {
    TotalOrders    int   `json:"total_orders"`
    TotalRevenue   int64 `json:"total_revenue"`
    AverageOrder   int64 `json:"average_order"`
    PendingOrders  int   `json:"pending_orders"`
    CompletedOrders int  `json:"completed_orders"`
    CancelledOrders int  `json:"cancelled_orders"`
}

// OrderReadStore abstracts the read model persistence.
type OrderReadStore interface {
    // Summary operations
    SaveSummary(ctx context.Context, summary *OrderSummaryReadModel) error
    GetSummariesByCustomer(ctx context.Context, customerID string, statuses []string, limit, offset int, sortBy, sortOrder string) ([]OrderSummaryReadModel, error)

    // Detail operations
    SaveDetail(ctx context.Context, detail *OrderDetailReadModel) error
    GetDetail(ctx context.Context, orderID string) (*OrderDetailReadModel, error)

    // Search operations (might be backed by Elasticsearch)
    Search(ctx context.Context, query string, dateFrom, dateTo time.Time, minTotal, maxTotal int64, limit, offset int) ([]OrderSummaryReadModel, error)

    // Stats operations (might be backed by ClickHouse)
    GetStats(ctx context.Context, customerID string, dateFrom, dateTo time.Time) (*OrderStatsReadModel, error)
}

// InMemoryOrderReadStore implements OrderReadStore for testing.
type InMemoryOrderReadStore struct {
    mu        sync.RWMutex
    summaries map[string]*OrderSummaryReadModel
    details   map[string]*OrderDetailReadModel
}

func NewInMemoryOrderReadStore() *InMemoryOrderReadStore {
    return &InMemoryOrderReadStore{
        summaries: make(map[string]*OrderSummaryReadModel),
        details:   make(map[string]*OrderDetailReadModel),
    }
}

func (s *InMemoryOrderReadStore) SaveSummary(ctx context.Context, summary *OrderSummaryReadModel) error {
    s.mu.Lock()
    defer s.mu.Unlock()
    s.summaries[summary.ID] = summary
    return nil
}

func (s *InMemoryOrderReadStore) GetSummariesByCustomer(ctx context.Context, customerID string, statuses []string, limit, offset int, sortBy, sortOrder string) ([]OrderSummaryReadModel, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    var results []OrderSummaryReadModel
    statusSet := make(map[string]bool)
    for _, st := range statuses {
        statusSet[st] = true
    }

    for _, summary := range s.summaries {
        if summary.CustomerID != customerID {
            continue
        }
        if len(statuses) > 0 && !statusSet[summary.Status] {
            continue
        }
        results = append(results, *summary)
    }

    // Sort
    sort.Slice(results, func(i, j int) bool {
        var less bool
        switch sortBy {
        case "total":
            less = results[i].TotalCents < results[j].TotalCents
        case "updated_at":
            less = results[i].UpdatedAt.Before(results[j].UpdatedAt)
        default: // created_at
            less = results[i].CreatedAt.Before(results[j].CreatedAt)
        }
        if sortOrder == "desc" {
            return !less
        }
        return less
    })

    // Paginate
    if offset >= len(results) {
        return []OrderSummaryReadModel{}, nil
    }
    end := offset + limit
    if end > len(results) {
        end = len(results)
    }
    return results[offset:end], nil
}

func (s *InMemoryOrderReadStore) SaveDetail(ctx context.Context, detail *OrderDetailReadModel) error {
    s.mu.Lock()
    defer s.mu.Unlock()
    s.details[detail.ID] = detail
    return nil
}

func (s *InMemoryOrderReadStore) GetDetail(ctx context.Context, orderID string) (*OrderDetailReadModel, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    detail, exists := s.details[orderID]
    if !exists {
        return nil, fmt.Errorf("order %s not found", orderID)
    }
    return detail, nil
}

func (s *InMemoryOrderReadStore) Search(ctx context.Context, query string, dateFrom, dateTo time.Time, minTotal, maxTotal int64, limit, offset int) ([]OrderSummaryReadModel, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    var results []OrderSummaryReadModel
    queryLower := strings.ToLower(query)

    for _, summary := range s.summaries {
        // Simple text search
        if query != "" {
            if !strings.Contains(strings.ToLower(summary.CustomerName), queryLower) &&
               !strings.Contains(strings.ToLower(summary.ID), queryLower) {
                continue
            }
        }

        // Date filter
        if !dateFrom.IsZero() && summary.CreatedAt.Before(dateFrom) {
            continue
        }
        if !dateTo.IsZero() && summary.CreatedAt.After(dateTo) {
            continue
        }

        // Total filter
        if minTotal > 0 && summary.TotalCents < minTotal {
            continue
        }
        if maxTotal > 0 && summary.TotalCents > maxTotal {
            continue
        }

        results = append(results, *summary)
    }

    // Paginate
    if offset >= len(results) {
        return []OrderSummaryReadModel{}, nil
    }
    end := offset + limit
    if end > len(results) {
        end = len(results)
    }
    return results[offset:end], nil
}

func (s *InMemoryOrderReadStore) GetStats(ctx context.Context, customerID string, dateFrom, dateTo time.Time) (*OrderStatsReadModel, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    stats := &OrderStatsReadModel{}

    for _, summary := range s.summaries {
        if customerID != "" && summary.CustomerID != customerID {
            continue
        }
        if !dateFrom.IsZero() && summary.CreatedAt.Before(dateFrom) {
            continue
        }
        if !dateTo.IsZero() && summary.CreatedAt.After(dateTo) {
            continue
        }

        stats.TotalOrders++
        stats.TotalRevenue += summary.TotalCents

        switch summary.Status {
        case "submitted", "paid":
            stats.PendingOrders++
        case "delivered":
            stats.CompletedOrders++
        case "cancelled":
            stats.CancelledOrders++
        }
    }

    if stats.TotalOrders > 0 {
        stats.AverageOrder = stats.TotalRevenue / int64(stats.TotalOrders)
    }

    return stats, nil
}

// Query Bus routes queries to handlers.
type QueryBus struct {
    handlers map[string]QueryHandler
    mu       sync.RWMutex
}

func NewQueryBus() *QueryBus {
    return &QueryBus{
        handlers: make(map[string]QueryHandler),
    }
}

func (b *QueryBus) Register(query Query, handler QueryHandler) {
    b.mu.Lock()
    defer b.mu.Unlock()
    b.handlers[query.QueryName()] = handler
}

func (b *QueryBus) Execute(ctx context.Context, query Query) (interface{}, error) {
    b.mu.RLock()
    handler, ok := b.handlers[query.QueryName()]
    b.mu.RUnlock()

    if !ok {
        return nil, fmt.Errorf("no handler for query: %s", query.QueryName())
    }

    return handler.Handle(ctx, query)
}

// GetOrderHandler handles GetOrderQuery.
type GetOrderHandler struct {
    store OrderReadStore
}

func NewGetOrderHandler(store OrderReadStore) *GetOrderHandler {
    return &GetOrderHandler{store: store}
}

func (h *GetOrderHandler) Handle(ctx context.Context, q Query) (interface{}, error) {
    query := q.(GetOrderQuery)
    return h.store.GetDetail(ctx, query.OrderID)
}

// GetOrdersByCustomerHandler handles GetOrdersByCustomerQuery.
type GetOrdersByCustomerHandler struct {
    store OrderReadStore
}

func NewGetOrdersByCustomerHandler(store OrderReadStore) *GetOrdersByCustomerHandler {
    return &GetOrdersByCustomerHandler{store: store}
}

func (h *GetOrdersByCustomerHandler) Handle(ctx context.Context, q Query) (interface{}, error) {
    query := q.(GetOrdersByCustomerQuery)

    limit := query.Limit
    if limit <= 0 {
        limit = 20
    }
    if limit > 100 {
        limit = 100
    }

    return h.store.GetSummariesByCustomer(ctx, query.CustomerID, query.Statuses, limit, query.Offset, query.SortBy, query.SortOrder)
}

// SearchOrdersHandler handles SearchOrdersQuery.
type SearchOrdersHandler struct {
    store OrderReadStore
}

func NewSearchOrdersHandler(store OrderReadStore) *SearchOrdersHandler {
    return &SearchOrdersHandler{store: store}
}

func (h *SearchOrdersHandler) Handle(ctx context.Context, q Query) (interface{}, error) {
    query := q.(SearchOrdersQuery)

    limit := query.Limit
    if limit <= 0 {
        limit = 20
    }
    if limit > 100 {
        limit = 100
    }

    return h.store.Search(ctx, query.Query, query.DateFrom, query.DateTo, query.MinTotal, query.MaxTotal, limit, query.Offset)
}

// GetOrderStatsHandler handles GetOrderStatsQuery.
type GetOrderStatsHandler struct {
    store OrderReadStore
}

func NewGetOrderStatsHandler(store OrderReadStore) *GetOrderStatsHandler {
    return &GetOrderStatsHandler{store: store}
}

func (h *GetOrderStatsHandler) Handle(ctx context.Context, q Query) (interface{}, error) {
    query := q.(GetOrderStatsQuery)
    return h.store.GetStats(ctx, query.CustomerID, query.DateFrom, query.DateTo)
}
```

### Projections: Building Read Models from Events

Projections transform events into read models. They can be rebuilt from scratch by replaying events.

```go
package cqrs

import (
    "context"
    "log"
    "sync"
    "time"
)

// Projection updates read models in response to domain events.
type Projection interface {
    Handle(ctx context.Context, event DomainEvent) error
    Name() string
}

// ProjectionManager coordinates multiple projections.
type ProjectionManager struct {
    projections []Projection
    positions   map[string]int64 // Track last processed position per projection
    mu          sync.RWMutex
}

func NewProjectionManager() *ProjectionManager {
    return &ProjectionManager{
        positions: make(map[string]int64),
    }
}

func (pm *ProjectionManager) Register(p Projection) {
    pm.projections = append(pm.projections, p)
}

// Process handles an event through all registered projections.
func (pm *ProjectionManager) Process(ctx context.Context, event DomainEvent, position int64) error {
    for _, p := range pm.projections {
        pm.mu.RLock()
        lastPos := pm.positions[p.Name()]
        pm.mu.RUnlock()

        // Skip if already processed (idempotency)
        if position <= lastPos {
            continue
        }

        if err := p.Handle(ctx, event); err != nil {
            log.Printf("projection %s failed for event %s: %v", p.Name(), event.EventName(), err)
            return err
        }

        pm.mu.Lock()
        pm.positions[p.Name()] = position
        pm.mu.Unlock()
    }
    return nil
}

// OrderSummaryProjection maintains the OrderSummaryReadModel.
type OrderSummaryProjection struct {
    store         OrderReadStore
    customerStore CustomerLookup
}

func NewOrderSummaryProjection(store OrderReadStore, customers CustomerLookup) *OrderSummaryProjection {
    return &OrderSummaryProjection{
        store:         store,
        customerStore: customers,
    }
}

func (p *OrderSummaryProjection) Name() string { return "OrderSummary" }

func (p *OrderSummaryProjection) Handle(ctx context.Context, event DomainEvent) error {
    switch e := event.(type) {
    case OrderCreated:
        return p.handleOrderCreated(ctx, e)
    case ItemAdded:
        return p.handleItemAdded(ctx, e)
    case ItemRemoved:
        return p.handleItemRemoved(ctx, e)
    case OrderSubmitted:
        return p.handleOrderSubmitted(ctx, e)
    case OrderShipped:
        return p.handleOrderShipped(ctx, e)
    case OrderCancelled:
        return p.handleOrderCancelled(ctx, e)
    }
    return nil
}

func (p *OrderSummaryProjection) handleOrderCreated(ctx context.Context, e OrderCreated) error {
    // Denormalize customer name
    customerName := ""
    if customer, err := p.customerStore.GetByID(ctx, e.CustomerID); err == nil {
        customerName = customer.Name
    }

    summary := &OrderSummaryReadModel{
        ID:           e.AggregateID(),
        CustomerID:   e.CustomerID,
        CustomerName: customerName,
        Status:       string(OrderStatusDraft),
        ItemCount:    0,
        TotalCents:   0,
        CreatedAt:    e.OccurredAt(),
        UpdatedAt:    e.OccurredAt(),
    }

    return p.store.SaveSummary(ctx, summary)
}

func (p *OrderSummaryProjection) handleItemAdded(ctx context.Context, e ItemAdded) error {
    // Get existing summary (we need to maintain running totals)
    summaries, err := p.store.GetSummariesByCustomer(ctx, "", nil, 1, 0, "", "")
    if err != nil {
        return err
    }

    // Find the matching order
    for _, s := range summaries {
        if s.ID == e.AggregateID() {
            s.ItemCount++
            s.TotalCents += e.PriceCents * int64(e.Quantity)
            s.UpdatedAt = e.OccurredAt()
            return p.store.SaveSummary(ctx, &s)
        }
    }

    return nil
}

func (p *OrderSummaryProjection) handleItemRemoved(ctx context.Context, e ItemRemoved) error {
    // Similar to handleItemAdded but decrement
    return nil
}

func (p *OrderSummaryProjection) handleOrderSubmitted(ctx context.Context, e OrderSubmitted) error {
    detail, err := p.store.GetDetail(ctx, e.AggregateID())
    if err != nil {
        return err
    }

    summary := &OrderSummaryReadModel{
        ID:           detail.ID,
        CustomerID:   detail.CustomerID,
        CustomerName: detail.CustomerName,
        Status:       string(OrderStatusSubmitted),
        ItemCount:    len(detail.Items),
        TotalCents:   e.TotalCents,
        CreatedAt:    detail.CreatedAt,
        UpdatedAt:    e.OccurredAt(),
    }

    return p.store.SaveSummary(ctx, summary)
}

func (p *OrderSummaryProjection) handleOrderShipped(ctx context.Context, e OrderShipped) error {
    detail, err := p.store.GetDetail(ctx, e.AggregateID())
    if err != nil {
        return err
    }

    summary := &OrderSummaryReadModel{
        ID:           detail.ID,
        CustomerID:   detail.CustomerID,
        CustomerName: detail.CustomerName,
        Status:       string(OrderStatusShipped),
        ItemCount:    len(detail.Items),
        TotalCents:   detail.TotalCents,
        CreatedAt:    detail.CreatedAt,
        UpdatedAt:    e.OccurredAt(),
    }

    return p.store.SaveSummary(ctx, summary)
}

func (p *OrderSummaryProjection) handleOrderCancelled(ctx context.Context, e OrderCancelled) error {
    detail, err := p.store.GetDetail(ctx, e.AggregateID())
    if err != nil {
        return err
    }

    summary := &OrderSummaryReadModel{
        ID:           detail.ID,
        CustomerID:   detail.CustomerID,
        CustomerName: detail.CustomerName,
        Status:       string(OrderStatusCancelled),
        ItemCount:    len(detail.Items),
        TotalCents:   detail.TotalCents,
        CreatedAt:    detail.CreatedAt,
        UpdatedAt:    e.OccurredAt(),
    }

    return p.store.SaveSummary(ctx, summary)
}

// OrderDetailProjection maintains the OrderDetailReadModel.
type OrderDetailProjection struct {
    store         OrderReadStore
    customerStore CustomerLookup
    productStore  ProductLookup
}

func NewOrderDetailProjection(store OrderReadStore, customers CustomerLookup, products ProductLookup) *OrderDetailProjection {
    return &OrderDetailProjection{
        store:         store,
        customerStore: customers,
        productStore:  products,
    }
}

func (p *OrderDetailProjection) Name() string { return "OrderDetail" }

func (p *OrderDetailProjection) Handle(ctx context.Context, event DomainEvent) error {
    switch e := event.(type) {
    case OrderCreated:
        return p.handleOrderCreated(ctx, e)
    case ItemAdded:
        return p.handleItemAdded(ctx, e)
    case ItemRemoved:
        return p.handleItemRemoved(ctx, e)
    case OrderSubmitted:
        return p.handleStatusChange(ctx, e.AggregateID(), string(OrderStatusSubmitted), e.OccurredAt(), "")
    case OrderShipped:
        return p.handleOrderShipped(ctx, e)
    case OrderCancelled:
        return p.handleStatusChange(ctx, e.AggregateID(), string(OrderStatusCancelled), e.OccurredAt(), e.Reason)
    }
    return nil
}

func (p *OrderDetailProjection) handleOrderCreated(ctx context.Context, e OrderCreated) error {
    customerName := ""
    customerEmail := ""
    if customer, err := p.customerStore.GetByID(ctx, e.CustomerID); err == nil {
        customerName = customer.Name
        customerEmail = customer.Email
    }

    detail := &OrderDetailReadModel{
        ID:            e.AggregateID(),
        CustomerID:    e.CustomerID,
        CustomerName:  customerName,
        CustomerEmail: customerEmail,
        Status:        string(OrderStatusDraft),
        Items:         []OrderItemReadModel{},
        TotalCents:    0,
        ShippingAddress: AddressReadModel{
            Street:  e.ShippingAddress.Street,
            City:    e.ShippingAddress.City,
            State:   e.ShippingAddress.State,
            ZipCode: e.ShippingAddress.ZipCode,
            Country: e.ShippingAddress.Country,
        },
        CreatedAt: e.OccurredAt(),
        UpdatedAt: e.OccurredAt(),
        StatusHistory: []StatusChangeReadModel{
            {Status: string(OrderStatusDraft), Timestamp: e.OccurredAt()},
        },
    }

    return p.store.SaveDetail(ctx, detail)
}

func (p *OrderDetailProjection) handleItemAdded(ctx context.Context, e ItemAdded) error {
    detail, err := p.store.GetDetail(ctx, e.AggregateID())
    if err != nil {
        return err
    }

    // Denormalize product info
    productSKU := ""
    if product, err := p.productStore.GetByID(ctx, e.ProductID); err == nil {
        productSKU = product.SKU
    }

    // Check if item already exists
    found := false
    for i := range detail.Items {
        if detail.Items[i].ProductID == e.ProductID {
            detail.Items[i].Quantity += e.Quantity
            detail.Items[i].TotalCents = detail.Items[i].PriceCents * int64(detail.Items[i].Quantity)
            found = true
            break
        }
    }

    if !found {
        detail.Items = append(detail.Items, OrderItemReadModel{
            ProductID:   e.ProductID,
            ProductName: e.ProductName,
            ProductSKU:  productSKU,
            Quantity:    e.Quantity,
            PriceCents:  e.PriceCents,
            TotalCents:  e.PriceCents * int64(e.Quantity),
        })
    }

    // Recalculate total
    detail.TotalCents = 0
    for _, item := range detail.Items {
        detail.TotalCents += item.TotalCents
    }
    detail.UpdatedAt = e.OccurredAt()

    return p.store.SaveDetail(ctx, detail)
}

func (p *OrderDetailProjection) handleItemRemoved(ctx context.Context, e ItemRemoved) error {
    detail, err := p.store.GetDetail(ctx, e.AggregateID())
    if err != nil {
        return err
    }

    for i := range detail.Items {
        if detail.Items[i].ProductID == e.ProductID {
            detail.Items[i].Quantity -= e.Quantity
            if detail.Items[i].Quantity <= 0 {
                // Remove item
                detail.Items = append(detail.Items[:i], detail.Items[i+1:]...)
            } else {
                detail.Items[i].TotalCents = detail.Items[i].PriceCents * int64(detail.Items[i].Quantity)
            }
            break
        }
    }

    // Recalculate total
    detail.TotalCents = 0
    for _, item := range detail.Items {
        detail.TotalCents += item.TotalCents
    }
    detail.UpdatedAt = e.OccurredAt()

    return p.store.SaveDetail(ctx, detail)
}

func (p *OrderDetailProjection) handleStatusChange(ctx context.Context, orderID, status string, timestamp time.Time, note string) error {
    detail, err := p.store.GetDetail(ctx, orderID)
    if err != nil {
        return err
    }

    detail.Status = status
    detail.UpdatedAt = timestamp
    detail.StatusHistory = append(detail.StatusHistory, StatusChangeReadModel{
        Status:    status,
        Timestamp: timestamp,
        Note:      note,
    })

    return p.store.SaveDetail(ctx, detail)
}

func (p *OrderDetailProjection) handleOrderShipped(ctx context.Context, e OrderShipped) error {
    detail, err := p.store.GetDetail(ctx, e.AggregateID())
    if err != nil {
        return err
    }

    detail.Status = string(OrderStatusShipped)
    detail.TrackingNumber = e.TrackingNumber
    detail.Carrier = e.Carrier
    detail.UpdatedAt = e.OccurredAt()
    detail.StatusHistory = append(detail.StatusHistory, StatusChangeReadModel{
        Status:    string(OrderStatusShipped),
        Timestamp: e.OccurredAt(),
        Note:      fmt.Sprintf("Shipped via %s, tracking: %s", e.Carrier, e.TrackingNumber),
    })

    return p.store.SaveDetail(ctx, detail)
}

// CustomerLookup provides customer data for denormalization.
type CustomerLookup interface {
    GetByID(ctx context.Context, id string) (*Customer, error)
}

type Customer struct {
    ID    string
    Name  string
    Email string
}

// ProductLookup provides product data for denormalization.
type ProductLookup interface {
    GetByID(ctx context.Context, id string) (*Product, error)
}

type Product struct {
    ID    string
    Name  string
    SKU   string
    Price int64
}

// EventDispatcher distributes events to projections.
type EventDispatcher struct {
    projectionManager *ProjectionManager
    position          int64
    mu                sync.Mutex
}

func NewEventDispatcher(pm *ProjectionManager) *EventDispatcher {
    return &EventDispatcher{
        projectionManager: pm,
    }
}

func (d *EventDispatcher) Dispatch(ctx context.Context, event DomainEvent) error {
    d.mu.Lock()
    d.position++
    pos := d.position
    d.mu.Unlock()

    return d.projectionManager.Process(ctx, event, pos)
}
```

### Handling Eventual Consistency

With CQRS, the read model is eventually consistent. We need strategies to handle this.

```go
package cqrs

import (
    "context"
    "encoding/json"
    "fmt"
    "net/http"
    "time"
)

// ConsistencyToken tracks the version of the last write.
// Clients can use this to ensure read-your-writes consistency.
type ConsistencyToken struct {
    AggregateID string `json:"aggregate_id"`
    Version     int64  `json:"version"`
    Timestamp   int64  `json:"timestamp"` // Unix nano
}

func (t ConsistencyToken) Encode() string {
    b, _ := json.Marshal(t)
    return string(b)
}

func DecodeConsistencyToken(s string) (ConsistencyToken, error) {
    var t ConsistencyToken
    if err := json.Unmarshal([]byte(s), &t); err != nil {
        return t, err
    }
    return t, nil
}

// ConsistencyAwareQueryHandler wraps a query handler to support
// read-your-writes consistency using version checking.
type ConsistencyAwareQueryHandler struct {
    inner        QueryHandler
    versionStore VersionStore
    maxWait      time.Duration
}

func NewConsistencyAwareQueryHandler(inner QueryHandler, versions VersionStore) *ConsistencyAwareQueryHandler {
    return &ConsistencyAwareQueryHandler{
        inner:        inner,
        versionStore: versions,
        maxWait:      5 * time.Second,
    }
}

func (h *ConsistencyAwareQueryHandler) Handle(ctx context.Context, query Query) (interface{}, error) {
    // Check if query has a consistency requirement
    type hasConsistencyToken interface {
        GetConsistencyToken() ConsistencyToken
    }

    if tokenQuery, ok := query.(hasConsistencyToken); ok {
        token := tokenQuery.GetConsistencyToken()

        if token.Version > 0 {
            // Wait for read model to catch up
            if err := h.waitForVersion(ctx, token.AggregateID, token.Version); err != nil {
                return nil, fmt.Errorf("consistency requirement not met: %w", err)
            }
        }
    }

    return h.inner.Handle(ctx, query)
}

func (h *ConsistencyAwareQueryHandler) waitForVersion(ctx context.Context, aggregateID string, version int64) error {
    deadline := time.Now().Add(h.maxWait)

    for time.Now().Before(deadline) {
        currentVersion, err := h.versionStore.GetVersion(ctx, aggregateID)
        if err != nil {
            return err
        }

        if currentVersion >= version {
            return nil
        }

        // Wait a bit before checking again
        select {
        case <-ctx.Done():
            return ctx.Err()
        case <-time.After(50 * time.Millisecond):
            continue
        }
    }

    return fmt.Errorf("timeout waiting for version %d", version)
}

// VersionStore tracks the current version of each aggregate in the read model.
type VersionStore interface {
    GetVersion(ctx context.Context, aggregateID string) (int64, error)
    SetVersion(ctx context.Context, aggregateID string, version int64) error
}

// Add consistency token to GetOrderQuery
type GetOrderQueryWithConsistency struct {
    GetOrderQuery
    Token ConsistencyToken
}

func (q GetOrderQueryWithConsistency) GetConsistencyToken() ConsistencyToken {
    return q.Token
}

// CQRSHTTPHandler demonstrates HTTP endpoints for CQRS.
type CQRSHTTPHandler struct {
    commandBus *CommandBus
    queryBus   *QueryBus
}

func NewCQRSHTTPHandler(commands *CommandBus, queries *QueryBus) *CQRSHTTPHandler {
    return &CQRSHTTPHandler{
        commandBus: commands,
        queryBus:   queries,
    }
}

// CreateOrder handles POST /orders
func (h *CQRSHTTPHandler) CreateOrder(w http.ResponseWriter, r *http.Request) {
    var cmd CreateOrderCommand
    if err := json.NewDecoder(r.Body).Decode(&cmd); err != nil {
        http.Error(w, err.Error(), http.StatusBadRequest)
        return
    }

    result, err := h.commandBus.Dispatch(r.Context(), cmd)
    if err != nil {
        http.Error(w, err.Error(), http.StatusInternalServerError)
        return
    }

    // Return consistency token so client can ensure read-your-writes
    token := ConsistencyToken{
        AggregateID: result.AggregateID,
        Version:     result.Version,
        Timestamp:   time.Now().UnixNano(),
    }

    w.Header().Set("X-Consistency-Token", token.Encode())
    w.WriteHeader(http.StatusCreated)
    json.NewEncoder(w).Encode(map[string]interface{}{
        "order_id": result.AggregateID,
        "version":  result.Version,
    })
}

// GetOrder handles GET /orders/{id}
func (h *CQRSHTTPHandler) GetOrder(w http.ResponseWriter, r *http.Request) {
    orderID := r.URL.Query().Get("id")

    // Check for consistency token in header
    query := GetOrderQuery{OrderID: orderID}

    if tokenStr := r.Header.Get("X-Consistency-Token"); tokenStr != "" {
        token, err := DecodeConsistencyToken(tokenStr)
        if err == nil && token.AggregateID == orderID {
            // Use consistency-aware query
            query := GetOrderQueryWithConsistency{
                GetOrderQuery: GetOrderQuery{OrderID: orderID},
                Token:         token,
            }
            result, err := h.queryBus.Execute(r.Context(), query)
            if err != nil {
                http.Error(w, err.Error(), http.StatusInternalServerError)
                return
            }
            json.NewEncoder(w).Encode(result)
            return
        }
    }

    result, err := h.queryBus.Execute(r.Context(), query)
    if err != nil {
        http.Error(w, err.Error(), http.StatusNotFound)
        return
    }

    json.NewEncoder(w).Encode(result)
}

// OptimisticUIUpdate demonstrates how to show immediate feedback
// while waiting for the read model to catch up.
type OptimisticUIResponse struct {
    // Optimistic data to show immediately
    Optimistic interface{} `json:"optimistic"`

    // Token to use when fetching confirmed data
    ConsistencyToken string `json:"consistency_token"`

    // Suggested poll interval
    PollIntervalMs int `json:"poll_interval_ms"`
}

// SubmitOrder with optimistic response
func (h *CQRSHTTPHandler) SubmitOrderOptimistic(w http.ResponseWriter, r *http.Request) {
    var cmd SubmitOrderCommand
    if err := json.NewDecoder(r.Body).Decode(&cmd); err != nil {
        http.Error(w, err.Error(), http.StatusBadRequest)
        return
    }

    result, err := h.commandBus.Dispatch(r.Context(), cmd)
    if err != nil {
        http.Error(w, err.Error(), http.StatusInternalServerError)
        return
    }

    token := ConsistencyToken{
        AggregateID: result.AggregateID,
        Version:     result.Version,
        Timestamp:   time.Now().UnixNano(),
    }

    // Return optimistic data so UI can update immediately
    response := OptimisticUIResponse{
        Optimistic: map[string]interface{}{
            "order_id": result.AggregateID,
            "status":   "submitted",
            "message":  "Order submitted successfully",
        },
        ConsistencyToken: token.Encode(),
        PollIntervalMs:   500, // Client should poll every 500ms until confirmed
    }

    json.NewEncoder(w).Encode(response)
}
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           CQRS ARCHITECTURE                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                         API GATEWAY                                  │   │
│   │   ┌─────────────────────┐         ┌─────────────────────────────┐   │   │
│   │   │   POST /orders      │         │   GET /orders/{id}          │   │   │
│   │   │   POST /orders/submit│        │   GET /orders?customer=X    │   │   │
│   │   │   POST /orders/cancel│        │   GET /orders/search?q=...  │   │   │
│   │   └──────────┬──────────┘         └──────────────┬──────────────┘   │   │
│   └──────────────┼───────────────────────────────────┼──────────────────┘   │
│                  │                                   │                       │
│     ┌────────────▼────────────┐       ┌──────────────▼──────────────┐       │
│     │      WRITE SIDE         │       │        READ SIDE            │       │
│     │                         │       │                             │       │
│     │  ┌──────────────────┐   │       │  ┌──────────────────────┐   │       │
│     │  │   Command Bus    │   │       │  │     Query Bus        │   │       │
│     │  │  - Validation    │   │       │  │                      │   │       │
│     │  │  - Idempotency   │   │       │  └───────────┬──────────┘   │       │
│     │  │  - Logging       │   │       │              │              │       │
│     │  └────────┬─────────┘   │       │  ┌───────────▼──────────┐   │       │
│     │           │             │       │  │   Query Handlers     │   │       │
│     │  ┌────────▼─────────┐   │       │  │  - GetOrder          │   │       │
│     │  │ Command Handlers │   │       │  │  - GetOrdersByCustomer│  │       │
│     │  │  - CreateOrder   │   │       │  │  - SearchOrders      │   │       │
│     │  │  - SubmitOrder   │   │       │  │  - GetStats          │   │       │
│     │  │  - CancelOrder   │   │       │  └───────────┬──────────┘   │       │
│     │  └────────┬─────────┘   │       │              │              │       │
│     │           │             │       │  ┌───────────▼──────────┐   │       │
│     │  ┌────────▼─────────┐   │       │  │    Read Stores       │   │       │
│     │  │ Domain Aggregates│   │       │  │                      │   │       │
│     │  │  - Order         │   │       │  │  ┌────────────────┐  │   │       │
│     │  │  - Business Rules│   │       │  │  │   PostgreSQL   │  │   │       │
│     │  │  - Emit Events   │   │       │  │  │  (List views)  │  │   │       │
│     │  └────────┬─────────┘   │       │  │  └────────────────┘  │   │       │
│     │           │             │       │  │  ┌────────────────┐  │   │       │
│     │  ┌────────▼─────────┐   │       │  │  │ Elasticsearch  │  │   │       │
│     │  │   Event Store    │   │       │  │  │  (Full-text)   │  │   │       │
│     │  │   (PostgreSQL)   │───┼──Events──│  └────────────────┘  │   │       │
│     │  └──────────────────┘   │       │  │  ┌────────────────┐  │   │       │
│     │                         │       │  │  │   ClickHouse   │  │   │       │
│     └─────────────────────────┘       │  │  │  (Analytics)   │  │   │       │
│                                       │  │  └────────────────┘  │   │       │
│                                       │  └──────────────────────┘   │       │
│                                       │                             │       │
│                                       └─────────────────────────────┘       │
│                                                                              │
│                              EVENT FLOW                                      │
│     ┌─────────────────────────────────────────────────────────────────┐     │
│     │                                                                  │     │
│     │   Event Store ──► Message Queue ──► Projection Manager          │     │
│     │                        │                   │                     │     │
│     │                        │            ┌──────┼──────┐              │     │
│     │                        │            ▼      ▼      ▼              │     │
│     │                        │        Summary  Detail  Stats          │     │
│     │                        │       Projection Projection Projection │     │
│     │                        │            │      │      │              │     │
│     │                        ▼            ▼      ▼      ▼              │     │
│     │                  Other Services  Postgres  ES  ClickHouse       │     │
│     │                                                                  │     │
│     └─────────────────────────────────────────────────────────────────┘     │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Data Flow:**

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                           COMMAND FLOW                                        │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│   1. Client sends command                                                     │
│      POST /orders { customer_id: "c123", items: [...] }                       │
│                              │                                                │
│   2. Command Bus validates   │                                                │
│      - Required fields       ▼                                                │
│      - Idempotency key   ┌────────┐                                           │
│                          │Validate│                                           │
│                          └───┬────┘                                           │
│   3. Handler loads           │                                                │
│      aggregate (if exists)   ▼                                                │
│                          ┌────────┐                                           │
│                          │ Load   │◄── Repository                             │
│                          └───┬────┘                                           │
│   4. Aggregate applies       │                                                │
│      business logic          ▼                                                │
│                          ┌────────┐                                           │
│                          │Execute │ Order.AddItem()                           │
│                          └───┬────┘ Order.Submit()                            │
│   5. Events recorded         │                                                │
│                              ▼                                                │
│                          ┌────────┐                                           │
│                          │ Events │ OrderCreated                              │
│                          └───┬────┘ ItemAdded                                 │
│   6. Persist aggregate       │                                                │
│                              ▼                                                │
│                          ┌────────┐                                           │
│                          │ Save   │──► Event Store                            │
│                          └───┬────┘                                           │
│   7. Publish events          │                                                │
│                              ▼                                                │
│                          ┌────────┐                                           │
│                          │Publish │──► Message Queue                          │
│                          └───┬────┘                                           │
│   8. Return result           │                                                │
│                              ▼                                                │
│                          { order_id, version, consistency_token }             │
│                                                                               │
└──────────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────────┐
│                           PROJECTION FLOW                                     │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│   1. Event published to queue                                                 │
│      OrderCreated { order_id: "o123", customer_id: "c456" }                   │
│                              │                                                │
│   2. Projection Manager      │                                                │
│      receives event          ▼                                                │
│                          ┌────────┐                                           │
│                          │Receive │                                           │
│                          └───┬────┘                                           │
│   3. Check idempotency       │                                                │
│      (already processed?)    ▼                                                │
│                          ┌────────┐                                           │
│                          │Idempot?│ Skip if position <= last_processed        │
│                          └───┬────┘                                           │
│   4. Denormalize data        │                                                │
│                              ▼                                                │
│                          ┌────────┐                                           │
│                          │Enrich  │ Fetch customer name, product SKU          │
│                          └───┬────┘                                           │
│   5. Update read model       │                                                │
│                              ▼                                                │
│                          ┌────────┐                                           │
│                          │ Write  │──► PostgreSQL (summary)                   │
│                          │        │──► Elasticsearch (search)                 │
│                          │        │──► ClickHouse (analytics)                 │
│                          └───┬────┘                                           │
│   6. Update position         │                                                │
│                              ▼                                                │
│                          ┌────────┐                                           │
│                          │Position│ Store last_processed_position             │
│                          └────────┘                                           │
│                                                                               │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

| Aspect | Single Model (CRUD) | CQRS |
|--------|--------------------|----- |
| Complexity | Simple | Higher (two models, sync) |
| Read performance | Constrained by normalization | Optimized per use case |
| Write performance | Index overhead | Minimal indexes needed |
| Scalability | Scale together | Scale independently |
| Consistency | Immediate | Eventual (read side) |
| Query flexibility | Limited by schema | Multiple specialized views |
| Development cost | Lower initially | Higher initially |
| Operational cost | One database | Multiple stores possible |

**When CQRS adds value:**

| Scenario | Why CQRS helps |
|----------|----------------|
| Read-heavy workloads (>10:1) | Scale reads independently |
| Complex queries | Denormalized read models |
| Multiple UIs | Different read models per UI |
| Complex domain | Separate concerns |
| Event sourcing | Natural fit for projections |

**When to avoid CQRS:**

| Scenario | Why avoid |
|----------|-----------|
| Simple CRUD | Overkill |
| Strong consistency required | Eventual consistency problematic |
| Small team | Complexity burden |
| Greenfield without clear need | Premature optimization |

---

## 📝 Summary

CQRS separates read and write concerns into distinct models, enabling independent optimization and scaling.

**Key principles:**
1. **Commands** express intent to change state; **queries** request data
2. **Write model** enforces business rules; **read model** serves UI needs
3. **Projections** transform events into read models
4. **Eventual consistency** is inherent design for it

**Implementation checklist:**
- Commands validate input and return minimal data
- Aggregates encapsulate business rules and emit events
- Read models are denormalized for specific query patterns
- Projections are idempotent and track position
- Consistency tokens enable read-your-writes semantics

---

## ❓ Questions to Think About

### 1. How would you handle a read-after-write scenario where the user creates an order and immediately navigates to the order detail page?

**Answer:** We implement read-your-writes consistency using consistency tokens. When a command succeeds, we return a token containing the aggregate ID and version. The client includes this token in subsequent queries. The query handler waits (with timeout) for the read model to reach that version before returning data. If timeout occurs, we either return stale data with a warning or fetch directly from the write store. For critical flows, we might also return optimistic data in the command response so the UI can show immediate feedback while polling for confirmed state.

### 2. A projection fails halfway through processing an event batch. Some read models are updated, others aren't. How do you recover?

**Answer:** Projections must be idempotent and track their position. On failure, we resume from the last successfully committed position. Each projection maintains its own position independent of others a failure in the analytics projection doesn't affect the summary projection. We use outbox pattern or exactly-once delivery to ensure events aren't lost. For partial failures within a single projection (e.g., summary updated but detail failed), we wrap updates in a transaction or use compensating actions. In extreme cases, we rebuild the projection from scratch by replaying all events.

### 3. Your read model needs data from another service (customer names for denormalization). That service is down. What do you do?

**Answer:** We have several options: (1) Store a cached copy of customer data that's periodically refreshed, falling back to it when the service is unavailable. (2) Accept incomplete data and enrich later store customer_id now, run a background job to fill in customer_name when the service recovers. (3) Use CDC (Change Data Capture) from the customer service's database to maintain a local replica. (4) Design the read model to gracefully handle missing data, showing "Customer #12345" instead of the name. The choice depends on how critical the denormalized data is and whether showing partial information is acceptable.

### 4. How do you test a CQRS system? What's different from testing a traditional CRUD application?

**Answer:** Testing requires multiple strategies: (1) **Unit tests** for aggregates verify business rules in isolation given these events, when this command, then these new events. (2) **Unit tests** for projections verify transformations given this event, the read model should look like this. (3) **Integration tests** verify the full command → event → projection → query flow. (4) **Property-based tests** verify that any sequence of valid commands produces a consistent read model. (5) **Contract tests** ensure events maintain backward compatibility. The key difference is testing eventual consistency we need tests that verify the system converges to correct state even when events arrive out of order or are reprocessed.

### 5. You need to add a new field to the OrderSummary read model that requires data from historical events. How do you populate it?

**Answer:** We rebuild the projection from the event store. First, deploy the new projection code that handles the new field. Then, reset the projection's position to zero and replay all events. The projection processes each event in order, building the complete read model including the new field. During replay, we might use a separate "rebuilding" instance to avoid disrupting production reads. Once caught up, we switch traffic to the new read model. For very large event stores, we might use snapshots rebuild from the last snapshot plus subsequent events. Some systems maintain two versions of a projection during migration for zero-downtime updates.

### 6. The query side is getting slow because you have too many projections updating the same read store. How do you scale?

**Answer:** Several approaches: (1) **Partition projections** by aggregate ID projection instance 1 handles orders A-M, instance 2 handles N-Z. Events are routed to the correct instance via consistent hashing. (2) **Separate storage** per projection instead of one PostgreSQL, use dedicated databases per read model type. (3) **Batch updates** in projections instead of one write per event, buffer and write periodically. (4) **Async processing** with backpressure if a projection falls behind, slow down the event publisher or add instances. (5) **Different storage engines** use Elasticsearch for search projections (optimized for writes), ClickHouse for analytics (columnar). Monitor projection lag and alert when it exceeds SLO.

### 7. A critical business rule changes: orders over $10,000 now require manager approval. How do you implement this in CQRS without breaking existing flows?

**Answer:** The change lives in the write side's domain logic. We modify the Order aggregate's Submit method to check the total and emit an OrderPendingApproval event instead of OrderSubmitted when the threshold is exceeded. New command ApproveOrder handles the manager approval flow. For the read side, we add a new status "pending_approval" and update projections to handle the new event. Existing orders (already submitted) are unaffected we don't reprocess historical events with new rules. For orders created after deployment but before the rule took effect (edge case during deploy), we might need a data migration or accept the brief inconsistency. The key is that business rules live in aggregates, and projections just reflect the resulting events.

### 8. Your team wants to add real-time updates: when an order ships, the customer should see it immediately without refreshing. How does this fit into CQRS?

**Answer:** CQRS naturally supports this via event publishing. After the Ship command produces an OrderShipped event, we publish it to a real-time channel (WebSocket, Server-Sent Events, or push notification service) in addition to the projection queue. The frontend subscribes to events for orders they're viewing. When OrderShipped arrives, the UI updates immediately. We can either (1) update the UI optimistically with the event data, then fetch confirmed state, or (2) use the event as a signal to refetch via query. For consistency, include a version in the push notification so the client knows when the read model has caught up. This decouples real-time delivery from the projection pipeline.

### 9. You're migrating a legacy CRUD system to CQRS. What's your strategy for incremental adoption?

**Answer:** We use the Strangler Fig pattern. Step 1: Identify a bounded context with clear read/write separation (e.g., order history queries vs. order creation). Step 2: Introduce a read model for that context sync it from the existing database via CDC or triggers. Step 3: Route read traffic to the new read model while writes still go to the legacy system. Step 4: Once stable, introduce the command side new writes go through commands, emit events, update both legacy DB (for safety) and new read model. Step 5: Gradually route more contexts through CQRS. Step 6: Eventually decommission direct legacy DB access. Key insight: you don't need to migrate everything at once, and both models can coexist during transition.

### 10. In a multi-tenant SaaS application using CQRS, how do you ensure tenant isolation and handle tenants with vastly different data volumes?

**Answer:** We use tenant ID as a partition key throughout the system. Commands include tenant ID, validated against the authenticated user. Events include tenant ID, and projections filter by tenant. For storage: (1) **Shared storage with tenant column** simpler but requires careful indexing and query filtering. (2) **Schema-per-tenant** better isolation, harder to manage at scale. (3) **Database-per-tenant** for large tenants ultimate isolation, highest operational cost. For volume differences, large tenants might get dedicated projection instances (scale horizontally) while small tenants share. We use tenant-aware rate limiting to prevent one tenant's load from affecting others. Projection lag is tracked per tenant a large tenant falling behind shouldn't block smaller ones.

---

**Next Module: [Module 21 - Stream Processing](/output/blogs/distributed-systems-course/21-stream-processing.md)**

**Previous Module: [Module 19 - Event Sourcing](/output/blogs/distributed-systems-course/19-event-sourcing.md)**
