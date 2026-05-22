---
title: "The Saga Pattern - Managing Long-Running Distributed Transactions"
description: "Coordinating distributed workflows using orchestration and choreography-based saga implementations."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["saga-pattern", "distributed-transactions", "microservices"]
date: "2024-03-03"
author: "DevSwiftTools"
readtime: "55"
---

# Part 31: The Saga Pattern - Managing Long-Running Distributed Transactions

## 🔥 The Problem

Customer clicks "Place Order." In a monolith, this is simple:

```sql
BEGIN TRANSACTION;
  INSERT INTO orders ...;
  UPDATE inventory SET quantity = quantity - 1 WHERE ...;
  INSERT INTO payments ...;
  INSERT INTO shipments ...;
COMMIT;
```

If anything fails, the entire transaction rolls back. The database guarantees atomicity.

**But we're in microservices land now:**

```
Order Service    → orders database
Payment Service  → payments database
Inventory Service → inventory database
Shipping Service → shipping database
```

Each service owns its data. We can't wrap four databases in one transaction. What happens when:

1. Order created ✓
2. Payment charged ✓
3. Inventory reserved ✗ (out of stock!)

**The customer's credit card is charged, but they can't get the item.**

**Traditional distributed transactions (2PC) don't work here:**

| Problem | Impact |
|---------|--------|
| Lock duration | Minutes while waiting for payment processor |
| Network partition | Coordinator unavailable = all blocked |
| Heterogeneous systems | Payment gateway doesn't support 2PC |
| Performance | Throughput drops 10-100x |

**Real incident:**

E-commerce company implemented 2PC for orders. Payment processor response times vary from 100ms to 30 seconds. During Black Friday:
- Transaction locks held for 30 seconds
- Database connection pool exhausted
- Entire system frozen
- $2.3M in lost orders

**The question:** How do we maintain consistency across services without distributed locking?

---

## 💡 Inspiration

**The Database Paper (1987):**

Hector Garcia-Molina and Kenneth Salem published "Sagas" at Princeton. They observed that long-running transactions (LRTs) in databases—batch jobs running for hours—couldn't hold locks that long. Their solution: break LRTs into a sequence of smaller transactions, with compensating transactions to undo completed work if needed.

**The insight:** Replace atomic transactions with eventual consistency through compensation.

**Microservices Adoption (2015-2018):**

As companies decomposed monoliths into microservices, they rediscovered this pattern. Chris Richardson popularized "Saga" as a microservices pattern in his work on microservices.io and the book "Microservices Patterns."

**Two coordination approaches emerged:**

**Choreography (Event-driven):**
```
Order Service publishes "OrderCreated"
Payment Service hears it, charges card, publishes "PaymentCompleted"
Inventory Service hears it, reserves stock, publishes "InventoryReserved"
Shipping Service hears it, schedules delivery
```

Services react to events. No central coordinator.

**Orchestration (Command-driven):**
```
Saga Orchestrator:
  1. Tell Order Service: "Create order"
  2. Tell Payment Service: "Charge card"
  3. Tell Inventory Service: "Reserve stock"
  4. Tell Shipping Service: "Schedule delivery"
```

Central orchestrator commands each service.

**Industry patterns:**

- AWS Step Functions: Orchestration as a service
- Netflix Conductor: Open-source saga orchestrator
- Temporal: Workflow engine with saga support
- Axon Framework: Event-sourced sagas

---

## 🛠️ The Solution

A saga is a sequence of local transactions where:
1. Each transaction updates data in one service
2. Each transaction publishes events/messages to trigger the next step
3. If any transaction fails, compensating transactions undo previous changes

### Saga Concepts

| Term | Definition | Example |
|------|------------|---------|
| **Saga** | Sequence of local transactions | Order placement saga |
| **Step** | One local transaction | "Charge payment" |
| **Compensating Transaction** | Undoes a completed step | "Refund payment" |
| **Orchestrator** | Central coordinator (orchestration) | Saga state machine |
| **Pivot Transaction** | Point of no return | "Ship package" |

### Choreography vs Orchestration

| Aspect | Choreography | Orchestration |
|--------|--------------|---------------|
| **Coordination** | Decentralized (events) | Centralized (commands) |
| **Coupling** | Loose | Tighter to orchestrator |
| **Visibility** | Scattered across services | Single view |
| **Adding steps** | Add subscriber | Modify orchestrator |
| **Debugging** | Harder (distributed) | Easier (centralized) |
| **Single point of failure** | None | Orchestrator |

### Order Saga Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Order Saga - Happy Path                               │
└─────────────────────────────────────────────────────────────────────────────┘

Step 1          Step 2           Step 3           Step 4
Create Order    Charge Payment   Reserve Stock    Schedule Ship
    │               │                │                │
    ▼               ▼                ▼                ▼
┌───────┐      ┌───────┐        ┌───────┐        ┌───────┐
│ Order │ ───► │Payment│ ─────► │ Inven │ ─────► │ Ship  │
│Service│      │Service│        │Service│        │Service│
└───────┘      └───────┘        └───────┘        └───────┘
    │               │                │                │
    ▼               ▼                ▼                ▼
"PENDING"      "CHARGED"        "RESERVED"       "SCHEDULED"

┌─────────────────────────────────────────────────────────────────────────────┐
│                        Order Saga - Compensation                             │
└─────────────────────────────────────────────────────────────────────────────┘

Step 1 ✓        Step 2 ✓         Step 3 ✗
Create Order    Charge Payment   Reserve Stock    ← FAILS (out of stock)
    │               │                │
    ▼               ▼                ▼
┌───────┐      ┌───────┐        ┌───────┐
│ Order │ ◄─── │Payment│ ◄───── │ Inven │ ← Error returned
│Service│      │Service│        │Service│
└───────┘      └───────┘        └───────┘
    │               │
    ▼               ▼
"CANCELLED"    "REFUNDED"

Compensation:
  1. Inventory: Nothing to undo (failed)
  2. Payment: Refund the charge
  3. Order: Mark as cancelled
```

---

## 🔍 Detailed Explanation

### Saga Orchestrator Implementation

The orchestrator manages saga state and coordinates step execution.

```go
package saga

import (
    "context"
    "encoding/json"
    "errors"
    "fmt"
    "sync"
    "time"
)

// ============================================================================
// Core Types
// ============================================================================

// SagaState represents the current state of a saga execution
type SagaState string

const (
    SagaStatePending     SagaState = "PENDING"
    SagaStateRunning     SagaState = "RUNNING"
    SagaStateCompleted   SagaState = "COMPLETED"
    SagaStateCompensating SagaState = "COMPENSATING"
    SagaStateFailed      SagaState = "FAILED"
    SagaStateCompensated SagaState = "COMPENSATED"
)

// StepState represents the state of an individual step
type StepState string

const (
    StepStatePending     StepState = "PENDING"
    StepStateRunning     StepState = "RUNNING"
    StepStateCompleted   StepState = "COMPLETED"
    StepStateFailed      StepState = "FAILED"
    StepStateCompensating StepState = "COMPENSATING"
    StepStateCompensated StepState = "COMPENSATED"
    StepStateSkipped     StepState = "SKIPPED"
)

// SagaID is a unique identifier for a saga instance
type SagaID string

// StepResult contains the outcome of a step execution
type StepResult struct {
    Success bool
    Data    map[string]interface{} // Data to pass to subsequent steps
    Error   error
}

// Step defines a single step in a saga
type Step struct {
    Name           string
    Execute        func(ctx context.Context, data map[string]interface{}) StepResult
    Compensate     func(ctx context.Context, data map[string]interface{}) error
    Retryable      bool          // Can this step be retried on failure?
    MaxRetries     int           // Maximum retry attempts
    RetryBackoff   time.Duration // Initial backoff between retries
    Timeout        time.Duration // Step execution timeout
    IsPivot        bool          // If true, no compensation possible after this step
}

// SagaDefinition defines the structure of a saga
type SagaDefinition struct {
    Name  string
    Steps []Step
}

// SagaInstance represents a running saga instance
type SagaInstance struct {
    ID           SagaID                 `json:"id"`
    DefinitionName string               `json:"definition_name"`
    State        SagaState              `json:"state"`
    CurrentStep  int                    `json:"current_step"`
    StepStates   []StepState            `json:"step_states"`
    Data         map[string]interface{} `json:"data"` // Accumulated step data
    StartTime    time.Time              `json:"start_time"`
    EndTime      *time.Time             `json:"end_time,omitempty"`
    Error        string                 `json:"error,omitempty"`
    Retries      map[int]int            `json:"retries"` // Step index -> retry count
}

// ============================================================================
// Saga Orchestrator
// ============================================================================

// Orchestrator coordinates saga execution
type Orchestrator struct {
    definitions map[string]*SagaDefinition
    store       SagaStore
    logger      Logger
    metrics     *Metrics
    mu          sync.RWMutex
}

// SagaStore persists saga state for recovery
type SagaStore interface {
    Save(ctx context.Context, instance *SagaInstance) error
    Load(ctx context.Context, id SagaID) (*SagaInstance, error)
    LoadIncomplete(ctx context.Context) ([]*SagaInstance, error)
    Delete(ctx context.Context, id SagaID) error
}

// Logger interface for saga logging
type Logger interface {
    Info(msg string, fields ...interface{})
    Error(msg string, fields ...interface{})
    Warn(msg string, fields ...interface{})
}

// NewOrchestrator creates a new saga orchestrator
func NewOrchestrator(store SagaStore, logger Logger) *Orchestrator {
    return &Orchestrator{
        definitions: make(map[string]*SagaDefinition),
        store:       store,
        logger:      logger,
        metrics:     NewMetrics(),
    }
}

// RegisterSaga registers a saga definition
func (o *Orchestrator) RegisterSaga(def *SagaDefinition) error {
    o.mu.Lock()
    defer o.mu.Unlock()

    if _, exists := o.definitions[def.Name]; exists {
        return fmt.Errorf("saga %s already registered", def.Name)
    }

    // Validate definition
    for i, step := range def.Steps {
        if step.Execute == nil {
            return fmt.Errorf("step %d (%s) missing Execute function", i, step.Name)
        }
        if step.Compensate == nil && !step.IsPivot {
            return fmt.Errorf("step %d (%s) missing Compensate function (and is not pivot)", i, step.Name)
        }
    }

    o.definitions[def.Name] = def
    o.logger.Info("saga registered", "name", def.Name, "steps", len(def.Steps))
    return nil
}

// StartSaga begins executing a new saga instance
func (o *Orchestrator) StartSaga(ctx context.Context, sagaName string, initialData map[string]interface{}) (SagaID, error) {
    o.mu.RLock()
    def, exists := o.definitions[sagaName]
    o.mu.RUnlock()

    if !exists {
        return "", fmt.Errorf("saga %s not found", sagaName)
    }

    // Create saga instance
    instance := &SagaInstance{
        ID:             SagaID(generateID()),
        DefinitionName: sagaName,
        State:          SagaStatePending,
        CurrentStep:    0,
        StepStates:     make([]StepState, len(def.Steps)),
        Data:           initialData,
        StartTime:      time.Now(),
        Retries:        make(map[int]int),
    }

    // Initialize step states
    for i := range instance.StepStates {
        instance.StepStates[i] = StepStatePending
    }

    // Persist initial state
    if err := o.store.Save(ctx, instance); err != nil {
        return "", fmt.Errorf("failed to save saga: %w", err)
    }

    o.logger.Info("saga started",
        "saga_id", instance.ID,
        "name", sagaName,
        "data", initialData,
    )

    // Execute saga asynchronously
    go o.execute(context.Background(), def, instance)

    return instance.ID, nil
}

// execute runs the saga to completion
func (o *Orchestrator) execute(ctx context.Context, def *SagaDefinition, instance *SagaInstance) {
    instance.State = SagaStateRunning

    // Execute steps forward
    for i := instance.CurrentStep; i < len(def.Steps); i++ {
        step := def.Steps[i]
        instance.CurrentStep = i
        instance.StepStates[i] = StepStateRunning

        if err := o.store.Save(ctx, instance); err != nil {
            o.logger.Error("failed to save saga state", "error", err)
        }

        o.logger.Info("executing step",
            "saga_id", instance.ID,
            "step", step.Name,
            "index", i,
        )

        // Execute step with retries
        result := o.executeStepWithRetry(ctx, step, instance, i)

        if result.Success {
            instance.StepStates[i] = StepStateCompleted

            // Merge step data into saga data
            for k, v := range result.Data {
                instance.Data[k] = v
            }

            o.logger.Info("step completed",
                "saga_id", instance.ID,
                "step", step.Name,
            )

            o.metrics.StepCompleted(def.Name, step.Name, true)
        } else {
            instance.StepStates[i] = StepStateFailed
            instance.Error = result.Error.Error()

            o.logger.Error("step failed",
                "saga_id", instance.ID,
                "step", step.Name,
                "error", result.Error,
            )

            o.metrics.StepCompleted(def.Name, step.Name, false)

            // Start compensation
            o.compensate(ctx, def, instance, i-1)
            return
        }

        if err := o.store.Save(ctx, instance); err != nil {
            o.logger.Error("failed to save saga state", "error", err)
        }
    }

    // All steps completed successfully
    instance.State = SagaStateCompleted
    now := time.Now()
    instance.EndTime = &now

    if err := o.store.Save(ctx, instance); err != nil {
        o.logger.Error("failed to save saga state", "error", err)
    }

    o.logger.Info("saga completed",
        "saga_id", instance.ID,
        "duration", time.Since(instance.StartTime),
    )

    o.metrics.SagaCompleted(def.Name, true)
}

// executeStepWithRetry executes a step with retry logic
func (o *Orchestrator) executeStepWithRetry(ctx context.Context, step Step, instance *SagaInstance, stepIndex int) StepResult {
    maxRetries := step.MaxRetries
    if !step.Retryable {
        maxRetries = 0
    }

    backoff := step.RetryBackoff
    if backoff == 0 {
        backoff = 100 * time.Millisecond
    }

    for attempt := 0; attempt <= maxRetries; attempt++ {
        if attempt > 0 {
            o.logger.Info("retrying step",
                "saga_id", instance.ID,
                "step", step.Name,
                "attempt", attempt,
            )
            time.Sleep(backoff)
            backoff *= 2 // Exponential backoff
        }

        // Create timeout context
        stepCtx := ctx
        if step.Timeout > 0 {
            var cancel context.CancelFunc
            stepCtx, cancel = context.WithTimeout(ctx, step.Timeout)
            defer cancel()
        }

        result := step.Execute(stepCtx, instance.Data)

        if result.Success {
            return result
        }

        // Check if error is retryable
        if !isRetryableError(result.Error) {
            return result
        }

        instance.Retries[stepIndex] = attempt + 1
    }

    return StepResult{
        Success: false,
        Error:   fmt.Errorf("step failed after %d retries", maxRetries+1),
    }
}

// compensate runs compensating transactions in reverse order
func (o *Orchestrator) compensate(ctx context.Context, def *SagaDefinition, instance *SagaInstance, fromStep int) {
    instance.State = SagaStateCompensating

    o.logger.Info("starting compensation",
        "saga_id", instance.ID,
        "from_step", fromStep,
    )

    // Run compensations in reverse order
    for i := fromStep; i >= 0; i-- {
        step := def.Steps[i]

        // Skip if step was not completed
        if instance.StepStates[i] != StepStateCompleted {
            instance.StepStates[i] = StepStateSkipped
            continue
        }

        // Skip pivot transactions (cannot be compensated)
        if step.IsPivot {
            o.logger.Warn("skipping pivot transaction compensation",
                "saga_id", instance.ID,
                "step", step.Name,
            )
            continue
        }

        instance.StepStates[i] = StepStateCompensating

        if err := o.store.Save(ctx, instance); err != nil {
            o.logger.Error("failed to save saga state", "error", err)
        }

        o.logger.Info("compensating step",
            "saga_id", instance.ID,
            "step", step.Name,
        )

        // Execute compensation with retries
        err := o.compensateStepWithRetry(ctx, step, instance)

        if err != nil {
            // Compensation failed - this is serious
            o.logger.Error("compensation failed",
                "saga_id", instance.ID,
                "step", step.Name,
                "error", err,
            )

            instance.State = SagaStateFailed
            instance.Error = fmt.Sprintf("compensation failed at step %s: %v", step.Name, err)

            o.metrics.CompensationFailed(def.Name, step.Name)
        } else {
            instance.StepStates[i] = StepStateCompensated

            o.logger.Info("step compensated",
                "saga_id", instance.ID,
                "step", step.Name,
            )
        }
    }

    // Mark saga as compensated if no errors
    if instance.State == SagaStateCompensating {
        instance.State = SagaStateCompensated
    }

    now := time.Now()
    instance.EndTime = &now

    if err := o.store.Save(ctx, instance); err != nil {
        o.logger.Error("failed to save saga state", "error", err)
    }

    o.logger.Info("compensation complete",
        "saga_id", instance.ID,
        "final_state", instance.State,
    )

    o.metrics.SagaCompleted(def.Name, false)
}

// compensateStepWithRetry runs compensation with retry
func (o *Orchestrator) compensateStepWithRetry(ctx context.Context, step Step, instance *SagaInstance) error {
    maxRetries := 5 // Compensations should always retry aggressively
    backoff := 100 * time.Millisecond

    for attempt := 0; attempt <= maxRetries; attempt++ {
        if attempt > 0 {
            time.Sleep(backoff)
            backoff *= 2
        }

        err := step.Compensate(ctx, instance.Data)
        if err == nil {
            return nil
        }

        o.logger.Warn("compensation attempt failed",
            "saga_id", instance.ID,
            "step", step.Name,
            "attempt", attempt,
            "error", err,
        )
    }

    return fmt.Errorf("compensation failed after %d attempts", maxRetries+1)
}

// RecoverIncomplete finds and resumes incomplete sagas
func (o *Orchestrator) RecoverIncomplete(ctx context.Context) error {
    instances, err := o.store.LoadIncomplete(ctx)
    if err != nil {
        return fmt.Errorf("failed to load incomplete sagas: %w", err)
    }

    o.logger.Info("recovering incomplete sagas", "count", len(instances))

    for _, instance := range instances {
        o.mu.RLock()
        def, exists := o.definitions[instance.DefinitionName]
        o.mu.RUnlock()

        if !exists {
            o.logger.Error("saga definition not found for recovery",
                "saga_id", instance.ID,
                "definition", instance.DefinitionName,
            )
            continue
        }

        switch instance.State {
        case SagaStateRunning:
            // Resume from current step
            go o.execute(ctx, def, instance)

        case SagaStateCompensating:
            // Resume compensation from last compensated step
            lastCompletedStep := -1
            for i, state := range instance.StepStates {
                if state == StepStateCompleted {
                    lastCompletedStep = i
                }
            }
            go o.compensate(ctx, def, instance, lastCompletedStep)
        }
    }

    return nil
}

// GetSagaStatus returns the current status of a saga
func (o *Orchestrator) GetSagaStatus(ctx context.Context, id SagaID) (*SagaInstance, error) {
    return o.store.Load(ctx, id)
}

// Helper functions
func isRetryableError(err error) bool {
    // Network errors, timeouts are retryable
    // Business logic errors (insufficient funds) are not
    var netErr interface{ Temporary() bool }
    if errors.As(err, &netErr) && netErr.Temporary() {
        return true
    }
    return errors.Is(err, context.DeadlineExceeded)
}

func generateID() string {
    return fmt.Sprintf("saga_%d", time.Now().UnixNano())
}
```

### Order Saga Definition

```go
// ============================================================================
// Order Saga Definition
// ============================================================================

// OrderSagaData contains data flowing through the order saga
type OrderSagaData struct {
    OrderID       string    `json:"order_id"`
    UserID        string    `json:"user_id"`
    Items         []Item    `json:"items"`
    TotalAmount   float64   `json:"total_amount"`
    PaymentID     string    `json:"payment_id"`
    ReservationID string    `json:"reservation_id"`
    ShipmentID    string    `json:"shipment_id"`
}

type Item struct {
    ProductID string  `json:"product_id"`
    Quantity  int     `json:"quantity"`
    Price     float64 `json:"price"`
}

// NewOrderSaga creates the order saga definition
func NewOrderSaga(
    orderService OrderService,
    paymentService PaymentService,
    inventoryService InventoryService,
    shippingService ShippingService,
) *SagaDefinition {
    return &SagaDefinition{
        Name: "order_saga",
        Steps: []Step{
            // Step 1: Create Order
            {
                Name: "create_order",
                Execute: func(ctx context.Context, data map[string]interface{}) StepResult {
                    orderData := extractOrderData(data)

                    orderID, err := orderService.CreateOrder(ctx, CreateOrderRequest{
                        UserID: orderData.UserID,
                        Items:  orderData.Items,
                        Total:  orderData.TotalAmount,
                    })
                    if err != nil {
                        return StepResult{Success: false, Error: err}
                    }

                    return StepResult{
                        Success: true,
                        Data:    map[string]interface{}{"order_id": orderID},
                    }
                },
                Compensate: func(ctx context.Context, data map[string]interface{}) error {
                    orderID := data["order_id"].(string)
                    return orderService.CancelOrder(ctx, orderID)
                },
                Retryable:    true,
                MaxRetries:   3,
                RetryBackoff: 100 * time.Millisecond,
                Timeout:      5 * time.Second,
            },

            // Step 2: Process Payment
            {
                Name: "process_payment",
                Execute: func(ctx context.Context, data map[string]interface{}) StepResult {
                    orderData := extractOrderData(data)
                    orderID := data["order_id"].(string)

                    paymentID, err := paymentService.ProcessPayment(ctx, PaymentRequest{
                        OrderID: orderID,
                        UserID:  orderData.UserID,
                        Amount:  orderData.TotalAmount,
                    })
                    if err != nil {
                        return StepResult{Success: false, Error: err}
                    }

                    return StepResult{
                        Success: true,
                        Data:    map[string]interface{}{"payment_id": paymentID},
                    }
                },
                Compensate: func(ctx context.Context, data map[string]interface{}) error {
                    paymentID := data["payment_id"].(string)
                    return paymentService.RefundPayment(ctx, paymentID)
                },
                Retryable:    true,
                MaxRetries:   2, // Payment failures often aren't transient
                RetryBackoff: 500 * time.Millisecond,
                Timeout:      30 * time.Second, // Payment can be slow
            },

            // Step 3: Reserve Inventory
            {
                Name: "reserve_inventory",
                Execute: func(ctx context.Context, data map[string]interface{}) StepResult {
                    orderData := extractOrderData(data)
                    orderID := data["order_id"].(string)

                    reservationID, err := inventoryService.ReserveItems(ctx, ReservationRequest{
                        OrderID: orderID,
                        Items:   orderData.Items,
                    })
                    if err != nil {
                        return StepResult{Success: false, Error: err}
                    }

                    return StepResult{
                        Success: true,
                        Data:    map[string]interface{}{"reservation_id": reservationID},
                    }
                },
                Compensate: func(ctx context.Context, data map[string]interface{}) error {
                    reservationID := data["reservation_id"].(string)
                    return inventoryService.ReleaseReservation(ctx, reservationID)
                },
                Retryable:    true,
                MaxRetries:   3,
                RetryBackoff: 100 * time.Millisecond,
                Timeout:      10 * time.Second,
            },

            // Step 4: Schedule Shipping (Pivot - after this, compensation is limited)
            {
                Name: "schedule_shipping",
                Execute: func(ctx context.Context, data map[string]interface{}) StepResult {
                    orderID := data["order_id"].(string)
                    orderData := extractOrderData(data)

                    shipmentID, err := shippingService.ScheduleShipment(ctx, ShipmentRequest{
                        OrderID: orderID,
                        Items:   orderData.Items,
                    })
                    if err != nil {
                        return StepResult{Success: false, Error: err}
                    }

                    return StepResult{
                        Success: true,
                        Data:    map[string]interface{}{"shipment_id": shipmentID},
                    }
                },
                Compensate: func(ctx context.Context, data map[string]interface{}) error {
                    // Can cancel if not yet shipped
                    shipmentID := data["shipment_id"].(string)
                    return shippingService.CancelShipment(ctx, shipmentID)
                },
                Retryable:    true,
                MaxRetries:   3,
                RetryBackoff: 200 * time.Millisecond,
                Timeout:      15 * time.Second,
            },

            // Step 5: Complete Order
            {
                Name: "complete_order",
                Execute: func(ctx context.Context, data map[string]interface{}) StepResult {
                    orderID := data["order_id"].(string)

                    err := orderService.ConfirmOrder(ctx, orderID)
                    if err != nil {
                        return StepResult{Success: false, Error: err}
                    }

                    return StepResult{Success: true}
                },
                Compensate: func(ctx context.Context, data map[string]interface{}) error {
                    // Order confirmation is not compensatable in the same way
                    // We'd need to handle this as a separate cancellation flow
                    return nil
                },
                IsPivot:      true, // Once confirmed, standard compensation doesn't apply
                Retryable:    true,
                MaxRetries:   5,
                RetryBackoff: 100 * time.Millisecond,
                Timeout:      5 * time.Second,
            },
        },
    }
}

func extractOrderData(data map[string]interface{}) OrderSagaData {
    // Extract and type-assert order data from saga data map
    var orderData OrderSagaData
    if v, ok := data["user_id"].(string); ok {
        orderData.UserID = v
    }
    if v, ok := data["items"].([]Item); ok {
        orderData.Items = v
    }
    if v, ok := data["total_amount"].(float64); ok {
        orderData.TotalAmount = v
    }
    return orderData
}
```

### Choreography-Based Saga

For comparison, here's an event-driven choreography implementation.

```go
// ============================================================================
// Choreography-Based Saga
// ============================================================================

// Event types for order saga
type EventType string

const (
    EventOrderCreated       EventType = "order.created"
    EventOrderCancelled     EventType = "order.cancelled"
    EventPaymentCompleted   EventType = "payment.completed"
    EventPaymentFailed      EventType = "payment.failed"
    EventPaymentRefunded    EventType = "payment.refunded"
    EventInventoryReserved  EventType = "inventory.reserved"
    EventInventoryFailed    EventType = "inventory.failed"
    EventInventoryReleased  EventType = "inventory.released"
    EventShippingScheduled  EventType = "shipping.scheduled"
    EventShippingCancelled  EventType = "shipping.cancelled"
)

// SagaEvent is published by each service
type SagaEvent struct {
    Type          EventType              `json:"type"`
    CorrelationID string                 `json:"correlation_id"` // Saga instance ID
    Timestamp     time.Time              `json:"timestamp"`
    Data          map[string]interface{} `json:"data"`
}

// EventBus interface for publishing and subscribing to events
type EventBus interface {
    Publish(ctx context.Context, event SagaEvent) error
    Subscribe(eventType EventType, handler func(event SagaEvent) error) error
}

// ChoreographyOrderService handles order events and coordinates via events
type ChoreographyOrderService struct {
    db       OrderRepository
    eventBus EventBus
    logger   Logger
}

// CreateOrder creates order and publishes event
func (s *ChoreographyOrderService) CreateOrder(ctx context.Context, req CreateOrderRequest) (string, error) {
    // Create order in local database
    order := &Order{
        ID:     generateOrderID(),
        UserID: req.UserID,
        Items:  req.Items,
        Total:  req.Total,
        Status: OrderStatusPending,
    }

    if err := s.db.Save(ctx, order); err != nil {
        return "", err
    }

    // Publish event to trigger next step
    event := SagaEvent{
        Type:          EventOrderCreated,
        CorrelationID: order.ID,
        Timestamp:     time.Now(),
        Data: map[string]interface{}{
            "order_id":     order.ID,
            "user_id":      order.UserID,
            "items":        order.Items,
            "total_amount": order.Total,
        },
    }

    if err := s.eventBus.Publish(ctx, event); err != nil {
        // Order created but event not published - need to handle
        s.logger.Error("failed to publish order created event", "order_id", order.ID, "error", err)
        // Could use outbox pattern to ensure event is published
    }

    return order.ID, nil
}

// OnPaymentCompleted handles successful payment
func (s *ChoreographyOrderService) OnPaymentCompleted(event SagaEvent) error {
    orderID := event.CorrelationID

    // Update order status
    return s.db.UpdateStatus(context.Background(), orderID, OrderStatusPaymentCompleted)
}

// OnPaymentFailed handles failed payment - trigger compensation
func (s *ChoreographyOrderService) OnPaymentFailed(event SagaEvent) error {
    orderID := event.CorrelationID

    // Update order status to cancelled
    if err := s.db.UpdateStatus(context.Background(), orderID, OrderStatusCancelled); err != nil {
        return err
    }

    // Publish cancellation event
    return s.eventBus.Publish(context.Background(), SagaEvent{
        Type:          EventOrderCancelled,
        CorrelationID: orderID,
        Timestamp:     time.Now(),
        Data: map[string]interface{}{
            "order_id": orderID,
            "reason":   "payment_failed",
        },
    })
}

// ChoreographyPaymentService handles payment in choreographed saga
type ChoreographyPaymentService struct {
    gateway  PaymentGateway
    db       PaymentRepository
    eventBus EventBus
    logger   Logger
}

// OnOrderCreated processes payment when order is created
func (s *ChoreographyPaymentService) OnOrderCreated(event SagaEvent) error {
    ctx := context.Background()
    orderID := event.CorrelationID
    userID := event.Data["user_id"].(string)
    amount := event.Data["total_amount"].(float64)

    // Process payment
    paymentID := generatePaymentID()
    err := s.gateway.Charge(ctx, ChargeRequest{
        PaymentID: paymentID,
        UserID:    userID,
        Amount:    amount,
    })

    if err != nil {
        // Payment failed - publish failure event
        s.logger.Error("payment failed", "order_id", orderID, "error", err)

        return s.eventBus.Publish(ctx, SagaEvent{
            Type:          EventPaymentFailed,
            CorrelationID: orderID,
            Timestamp:     time.Now(),
            Data: map[string]interface{}{
                "order_id": orderID,
                "error":    err.Error(),
            },
        })
    }

    // Save payment record
    payment := &Payment{
        ID:      paymentID,
        OrderID: orderID,
        Amount:  amount,
        Status:  PaymentStatusCompleted,
    }
    if err := s.db.Save(ctx, payment); err != nil {
        // Payment charged but not recorded - critical issue
        s.logger.Error("failed to save payment", "payment_id", paymentID, "error", err)
    }

    // Publish success event
    return s.eventBus.Publish(ctx, SagaEvent{
        Type:          EventPaymentCompleted,
        CorrelationID: orderID,
        Timestamp:     time.Now(),
        Data: map[string]interface{}{
            "order_id":   orderID,
            "payment_id": paymentID,
            "amount":     amount,
        },
    })
}

// OnInventoryFailed handles inventory failure - refund payment
func (s *ChoreographyPaymentService) OnInventoryFailed(event SagaEvent) error {
    ctx := context.Background()
    orderID := event.CorrelationID

    // Find payment for this order
    payment, err := s.db.FindByOrderID(ctx, orderID)
    if err != nil {
        return err
    }

    // Process refund
    if err := s.gateway.Refund(ctx, payment.ID); err != nil {
        s.logger.Error("refund failed", "payment_id", payment.ID, "error", err)
        return err
    }

    // Update payment status
    payment.Status = PaymentStatusRefunded
    if err := s.db.Save(ctx, payment); err != nil {
        s.logger.Error("failed to update payment status", "payment_id", payment.ID, "error", err)
    }

    // Publish refund event
    return s.eventBus.Publish(ctx, SagaEvent{
        Type:          EventPaymentRefunded,
        CorrelationID: orderID,
        Timestamp:     time.Now(),
        Data: map[string]interface{}{
            "order_id":   orderID,
            "payment_id": payment.ID,
        },
    })
}

// SetupChoreographySaga wires up event handlers
func SetupChoreographySaga(
    eventBus EventBus,
    orderService *ChoreographyOrderService,
    paymentService *ChoreographyPaymentService,
    inventoryService *ChoreographyInventoryService,
    shippingService *ChoreographyShippingService,
) {
    // Order service reactions
    eventBus.Subscribe(EventPaymentCompleted, orderService.OnPaymentCompleted)
    eventBus.Subscribe(EventPaymentFailed, orderService.OnPaymentFailed)

    // Payment service reactions
    eventBus.Subscribe(EventOrderCreated, paymentService.OnOrderCreated)
    eventBus.Subscribe(EventInventoryFailed, paymentService.OnInventoryFailed)

    // Inventory service reactions
    eventBus.Subscribe(EventPaymentCompleted, inventoryService.OnPaymentCompleted)
    eventBus.Subscribe(EventOrderCancelled, inventoryService.OnOrderCancelled)

    // Shipping service reactions
    eventBus.Subscribe(EventInventoryReserved, shippingService.OnInventoryReserved)
    eventBus.Subscribe(EventOrderCancelled, shippingService.OnOrderCancelled)
}
```

### Saga State Machine

```go
// ============================================================================
// Saga State Machine
// ============================================================================

// SagaStateMachine models valid state transitions for a saga
type SagaStateMachine struct {
    currentState SagaState
    transitions  map[SagaState][]SagaState
    callbacks    map[SagaState][]func(old, new SagaState)
    mu           sync.RWMutex
}

// NewSagaStateMachine creates a state machine for saga states
func NewSagaStateMachine() *SagaStateMachine {
    sm := &SagaStateMachine{
        currentState: SagaStatePending,
        transitions: map[SagaState][]SagaState{
            SagaStatePending:      {SagaStateRunning},
            SagaStateRunning:      {SagaStateCompleted, SagaStateCompensating},
            SagaStateCompensating: {SagaStateCompensated, SagaStateFailed},
            SagaStateCompleted:    {}, // Terminal state
            SagaStateCompensated:  {}, // Terminal state
            SagaStateFailed:       {}, // Terminal state
        },
        callbacks: make(map[SagaState][]func(old, new SagaState)),
    }
    return sm
}

// Transition attempts to move to a new state
func (sm *SagaStateMachine) Transition(newState SagaState) error {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    // Check if transition is valid
    validTargets, ok := sm.transitions[sm.currentState]
    if !ok {
        return fmt.Errorf("unknown current state: %s", sm.currentState)
    }

    valid := false
    for _, target := range validTargets {
        if target == newState {
            valid = true
            break
        }
    }

    if !valid {
        return fmt.Errorf("invalid transition from %s to %s", sm.currentState, newState)
    }

    oldState := sm.currentState
    sm.currentState = newState

    // Trigger callbacks
    for _, callback := range sm.callbacks[newState] {
        callback(oldState, newState)
    }

    return nil
}

// OnEnter registers a callback for entering a state
func (sm *SagaStateMachine) OnEnter(state SagaState, callback func(old, new SagaState)) {
    sm.mu.Lock()
    defer sm.mu.Unlock()
    sm.callbacks[state] = append(sm.callbacks[state], callback)
}

// CurrentState returns the current state
func (sm *SagaStateMachine) CurrentState() SagaState {
    sm.mu.RLock()
    defer sm.mu.RUnlock()
    return sm.currentState
}

// IsTerminal returns true if current state is terminal
func (sm *SagaStateMachine) IsTerminal() bool {
    sm.mu.RLock()
    defer sm.mu.RUnlock()

    return sm.currentState == SagaStateCompleted ||
        sm.currentState == SagaStateCompensated ||
        sm.currentState == SagaStateFailed
}
```

---

## 🏗️ Architecture

### Orchestration Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Orchestration-Based Saga                              │
└─────────────────────────────────────────────────────────────────────────────┘

                         ┌─────────────────────────┐
                         │     API Gateway         │
                         └───────────┬─────────────┘
                                     │ POST /orders
                                     ▼
                         ┌─────────────────────────┐
                         │   Saga Orchestrator     │
                         │                         │
                         │ ┌─────────────────────┐ │
                         │ │   Saga Instance     │ │
                         │ │   State Machine     │ │
                         │ └─────────────────────┘ │
                         │           │             │
                         │ ┌─────────▼───────────┐ │
                         │ │    Saga Store       │ │
                         │ │  (Postgres/Redis)   │ │
                         │ └─────────────────────┘ │
                         └───────────┬─────────────┘
                                     │
         ┌───────────────┬───────────┼───────────┬───────────────┐
         │               │           │           │               │
         ▼               ▼           ▼           ▼               ▼
   ┌───────────┐   ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐
   │  Order    │   │ Payment   │ │ Inventory │ │ Shipping  │ │Notification│
   │ Service   │   │ Service   │ │ Service   │ │ Service   │ │  Service  │
   └─────┬─────┘   └─────┬─────┘ └─────┬─────┘ └─────┬─────┘ └─────┬─────┘
         │               │           │           │               │
         ▼               ▼           ▼           ▼               ▼
   ┌───────────┐   ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐
   │ Orders DB │   │Payments DB│ │Inventory  │ │Shipments  │ │ Email     │
   │           │   │           │ │    DB     │ │    DB     │ │ Provider  │
   └───────────┘   └───────────┘ └───────────┘ └───────────┘ └───────────┘

Communication: Synchronous HTTP/gRPC calls
Coordination: Centralized orchestrator
State: Persisted in saga store
```

### Choreography Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Choreography-Based Saga                               │
└─────────────────────────────────────────────────────────────────────────────┘

                         ┌─────────────────────────┐
                         │     API Gateway         │
                         └───────────┬─────────────┘
                                     │ POST /orders
                                     ▼
                         ┌─────────────────────────┐
                         │    Order Service        │
                         └───────────┬─────────────┘
                                     │
                                     │ publish: order.created
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            Message Broker                                    │
│                         (Kafka / RabbitMQ)                                  │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │
     ┌───────────────────────────────┼───────────────────────────────┐
     │                               │                               │
     ▼                               ▼                               ▼
┌─────────────┐               ┌─────────────┐               ┌─────────────┐
│  Payment    │               │  Inventory  │               │  Shipping   │
│  Service    │               │  Service    │               │  Service    │
│             │               │             │               │             │
│ subscribe:  │               │ subscribe:  │               │ subscribe:  │
│ order.      │               │ payment.    │               │ inventory.  │
│ created     │               │ completed   │               │ reserved    │
│             │               │             │               │             │
│ publish:    │               │ publish:    │               │ publish:    │
│ payment.    │               │ inventory.  │               │ shipping.   │
│ completed   │               │ reserved    │               │ scheduled   │
│ payment.    │               │ inventory.  │               │             │
│ failed      │               │ failed      │               │             │
└─────────────┘               └─────────────┘               └─────────────┘

Communication: Asynchronous events through message broker
Coordination: Decentralized (each service reacts to events)
State: Each service maintains its own saga state
```

### Compensation Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Compensation Flow Example                             │
└─────────────────────────────────────────────────────────────────────────────┘

Normal flow:
Step 1          Step 2           Step 3           Step 4
──────►         ──────►          ──────►          ──────►
Create Order    Charge Payment   Reserve Stock    Schedule Ship
   ✓               ✓                 ✗ FAIL

Compensation triggers at Step 3:

Step 3          Step 2           Step 1
◄──────         ◄──────          ◄──────
No action       Refund Payment   Cancel Order
(nothing to     (reverse charge) (mark cancelled)
compensate)

Timeline:
═══════════════════════════════════════════════════════════════════════════►

T0: Order created (PENDING)
T1: Payment charged (PAYMENT_COMPLETED)
T2: Inventory check fails (INVENTORY_FAILED)
T3: Payment refunded (PAYMENT_REFUNDED)
T4: Order cancelled (CANCELLED)

During T1-T2: System is inconsistent (payment exists, no reservation)
During T2-T3: System is inconsistent (cancelled order, payment not refunded)
After T4: System is consistent (all compensations complete)
```

---

## ⚖️ Tradeoffs

### Orchestration vs Choreography

| Aspect | Orchestration | Choreography |
|--------|---------------|--------------|
| **Complexity location** | Orchestrator | Distributed |
| **Understanding flow** | Read orchestrator | Read all services |
| **Adding steps** | Modify orchestrator | Add subscribers |
| **Coupling** | Services coupled to orchestrator | Services coupled to events |
| **Failure handling** | Centralized | Distributed |
| **Testing** | Test orchestrator | Test event flows |
| **Debugging** | Single point to inspect | Correlate across services |
| **Performance** | Sync calls (slower) | Async events (faster) |
| **Best for** | Complex flows with decisions | Simple linear flows |

### Saga vs Two-Phase Commit

| Aspect | Saga | 2PC |
|--------|------|-----|
| **Consistency** | Eventual | Strong |
| **Lock duration** | None | Until commit |
| **Failure mode** | Compensate | Abort |
| **Performance** | High | Lower |
| **Complexity** | High (compensation logic) | Medium |
| **Heterogeneous systems** | Yes | Must support 2PC |
| **Long-running** | Yes | Not recommended |

---

## 📝 Summary

The Saga pattern enables distributed transactions across microservices:

1. **Break transactions into steps**: Each step is a local transaction
2. **Design compensating transactions**: Every step needs a way to undo
3. **Choose coordination style**: Orchestration (central) or choreography (events)
4. **Handle failures**: Retry transient errors, compensate permanent failures
5. **Persist saga state**: Enable recovery from orchestrator failures
6. **Order steps carefully**: Put difficult-to-compensate steps last

Key implementation concerns:
- Idempotency for retries
- State machine for valid transitions
- Monitoring for stuck sagas
- Manual intervention for failed compensations

---

## ❓ Questions to Think About

### 1. How do you handle a compensation that fails permanently?

When a compensation cannot complete (e.g., payment gateway down for hours, external service deprecated), you need an escalation path.

**Strategies:**

**1. Retry with increasing intervals:**
```go
// Compensation retry with very long timeout
retryIntervals := []time.Duration{
    1 * time.Minute,
    5 * time.Minute,
    30 * time.Minute,
    2 * time.Hour,
    24 * time.Hour,
}

for i, interval := range retryIntervals {
    if err := compensate(ctx); err == nil {
        return nil
    }
    logger.Warn("compensation failed, will retry",
        "attempt", i+1,
        "next_retry_in", interval,
    )
    time.Sleep(interval)
}
```

**2. Dead letter queue for manual handling:**
```go
func handleFailedCompensation(saga *SagaInstance) {
    // Move to dead letter queue
    dlq.Enqueue(FailedCompensation{
        SagaID:     saga.ID,
        FailedStep: saga.CurrentStep,
        Data:       saga.Data,
        FailedAt:   time.Now(),
    })

    // Alert operations team
    alerts.Send(Alert{
        Severity: Critical,
        Message:  fmt.Sprintf("Saga %s compensation failed, manual intervention required", saga.ID),
    })
}
```

**3. Manual resolution workflow:**
- Dashboard shows stuck sagas
- Operator can manually execute compensations
- Operator can mark saga as "manually resolved"
- Audit trail for compliance

**4. Business process for unrecoverable cases:**
- If payment cannot be refunded programmatically
- Generate manual refund request for finance team
- Customer service proactively contacts customer

### 2. What happens if the orchestrator crashes mid-saga?

The orchestrator must persist state before each action so it can recover.

**Pattern: Write-ahead logging**

```go
func (o *Orchestrator) executeStep(ctx context.Context, saga *SagaInstance, step Step) error {
    // 1. Write intent to log BEFORE executing
    if err := o.store.SaveIntent(ctx, saga.ID, step.Name, "executing"); err != nil {
        return err
    }

    // 2. Execute step
    result := step.Execute(ctx, saga.Data)

    // 3. Write result AFTER executing
    if err := o.store.SaveResult(ctx, saga.ID, step.Name, result); err != nil {
        return err
    }

    return nil
}

// On recovery
func (o *Orchestrator) recover(ctx context.Context) {
    sagas, _ := o.store.LoadIncomplete(ctx)

    for _, saga := range sagas {
        intent, _ := o.store.LoadLastIntent(ctx, saga.ID)

        switch intent.Status {
        case "executing":
            // Step may or may not have completed
            // Need idempotent retry
            o.retryStep(ctx, saga, intent.StepName)

        case "compensating":
            // Resume compensation
            o.resumeCompensation(ctx, saga)
        }
    }
}
```

**Idempotency is crucial:** Since we don't know if the step completed before the crash, we must be able to safely retry.

### 3. How do you ensure idempotency for saga steps?

Each step must produce the same result whether executed once or multiple times.

**Pattern: Idempotency key**

```go
func (s *PaymentService) ProcessPayment(ctx context.Context, req PaymentRequest) (string, error) {
    // Check if we've already processed this request
    existing, err := s.db.FindByIdempotencyKey(ctx, req.IdempotencyKey)
    if err == nil && existing != nil {
        // Already processed, return previous result
        return existing.PaymentID, nil
    }

    // Process payment
    paymentID := generatePaymentID()
    err = s.gateway.Charge(ctx, paymentID, req.Amount)
    if err != nil {
        return "", err
    }

    // Store result with idempotency key
    payment := &Payment{
        ID:             paymentID,
        IdempotencyKey: req.IdempotencyKey,
        Amount:         req.Amount,
        Status:         "completed",
    }
    s.db.Save(ctx, payment)

    return paymentID, nil
}

// Saga passes unique key per saga instance + step
idempotencyKey := fmt.Sprintf("%s:process_payment", sagaID)
```

**For external services without idempotency support:**
```go
func (s *Service) CallExternalWithIdempotency(ctx context.Context, sagaID, operation string, call func() error) error {
    key := fmt.Sprintf("%s:%s", sagaID, operation)

    // Check if already completed
    if s.completedOps.Has(key) {
        return nil
    }

    // Execute
    if err := call(); err != nil {
        return err
    }

    // Mark as completed
    s.completedOps.Set(key, true)
    return nil
}
```

### 4. How do you design compensating transactions for operations that send emails or external notifications?

Some operations have effects that cannot be truly undone.

**The honest approach: Compensation = damage control**

```go
// Step: Send order confirmation email
func sendConfirmationEmail(ctx context.Context, data map[string]interface{}) StepResult {
    orderID := data["order_id"].(string)
    email := data["user_email"].(string)

    err := emailService.Send(ctx, EmailRequest{
        To:       email,
        Template: "order_confirmation",
        Data:     map[string]interface{}{"order_id": orderID},
    })
    if err != nil {
        return StepResult{Success: false, Error: err}
    }

    return StepResult{
        Success: true,
        Data:    map[string]interface{}{"confirmation_email_sent": true},
    }
}

// Compensation: Send apology/correction email
func compensateSendConfirmationEmail(ctx context.Context, data map[string]interface{}) error {
    orderID := data["order_id"].(string)
    email := data["user_email"].(string)

    return emailService.Send(ctx, EmailRequest{
        To:       email,
        Template: "order_cancelled",
        Data: map[string]interface{}{
            "order_id": orderID,
            "message":  "We apologize, but your order could not be processed.",
        },
    })
}
```

**Design principle: Order steps to minimize external effects before point of no return**

```
Good order:
1. Create order record (easy to delete)
2. Reserve inventory (easy to release)
3. Process payment (reversible via refund)
4. Send confirmation email (hard to undo) ← Put last

Bad order:
1. Send confirmation email (already told customer!)
2. Process payment (may fail)
3. Reserve inventory (may be out of stock)
```

### 5. How do you handle concurrent sagas that affect the same resources?

Two orders for the same limited-stock item create a race condition.

**Pattern 1: Pessimistic locking at resource level**
```go
func (s *InventoryService) ReserveItems(ctx context.Context, req ReservationRequest) error {
    // Lock inventory rows for update
    tx, _ := s.db.BeginTx(ctx, nil)
    defer tx.Rollback()

    for _, item := range req.Items {
        // SELECT FOR UPDATE prevents concurrent modifications
        row := tx.QueryRow(`
            SELECT quantity FROM inventory
            WHERE product_id = $1
            FOR UPDATE`, item.ProductID)

        var available int
        row.Scan(&available)

        if available < item.Quantity {
            return ErrInsufficientStock
        }

        tx.Exec(`UPDATE inventory SET quantity = quantity - $1 WHERE product_id = $2`,
            item.Quantity, item.ProductID)
    }

    return tx.Commit()
}
```

**Pattern 2: Optimistic locking with version**
```go
func (s *InventoryService) ReserveItems(ctx context.Context, req ReservationRequest) error {
    for _, item := range req.Items {
        for attempt := 0; attempt < 3; attempt++ {
            // Read current version
            inv, _ := s.db.GetInventory(ctx, item.ProductID)

            if inv.Quantity < item.Quantity {
                return ErrInsufficientStock
            }

            // Update with version check
            result, err := s.db.Exec(`
                UPDATE inventory
                SET quantity = quantity - $1, version = version + 1
                WHERE product_id = $2 AND version = $3`,
                item.Quantity, item.ProductID, inv.Version)

            if result.RowsAffected() == 1 {
                return nil // Success
            }

            // Version changed, retry
            time.Sleep(time.Duration(attempt) * 10 * time.Millisecond)
        }
        return ErrConcurrentModification
    }
    return nil
}
```

**Pattern 3: Saga-level deduplication**
```go
// Prevent same user from starting multiple concurrent order sagas
func (o *Orchestrator) StartSaga(ctx context.Context, sagaName string, data map[string]interface{}) (SagaID, error) {
    userID := data["user_id"].(string)

    // Check for existing active saga
    lock := fmt.Sprintf("saga:order:%s", userID)
    if !o.locks.TryAcquire(lock, 5*time.Minute) {
        return "", ErrSagaAlreadyInProgress
    }
    defer o.locks.Release(lock)

    // Start saga...
}
```

### 6. What's the difference between a "pivot transaction" and a regular step?

A pivot transaction is the point of no return. After it completes, the saga cannot be fully compensated.

**Example: Order fulfillment saga**

```
Steps:
1. Create order         ← Can be cancelled
2. Charge payment       ← Can be refunded
3. Reserve inventory    ← Can be released
4. Print shipping label ← Can be voided
5. Hand to courier      ← PIVOT: Package is out of our hands
6. Update tracking      ← Compensation is now very different

Before pivot: Compensation = undo everything
After pivot: Compensation = different business process (return, exchange)
```

**Implementation:**

```go
// Mark pivot steps in definition
{
    Name:    "hand_to_courier",
    IsPivot: true,
    Execute: func(ctx context.Context, data map[string]interface{}) StepResult {
        // Once this succeeds, no going back
        return courierService.Handoff(ctx, data["package_id"].(string))
    },
    Compensate: func(ctx context.Context, data map[string]interface{}) error {
        // This compensation is different - initiate return
        return returnService.InitiateReturn(ctx, ReturnRequest{
            PackageID: data["package_id"].(string),
            Reason:    "order_compensation",
        })
    },
}

// Orchestrator handles pivot specially
func (o *Orchestrator) compensate(ctx context.Context, def *SagaDefinition, instance *SagaInstance, fromStep int) {
    for i := fromStep; i >= 0; i-- {
        step := def.Steps[i]

        if step.IsPivot && instance.StepStates[i] == StepStateCompleted {
            // Log that we hit a pivot - compensation is limited
            o.logger.Warn("compensation hit pivot transaction",
                "saga_id", instance.ID,
                "pivot_step", step.Name,
            )
            // Still execute "compensation" but it's really a different process
        }

        step.Compensate(ctx, instance.Data)
    }
}
```

### 7. How do you monitor and alert on saga health?

Sagas have unique monitoring needs: duration, stuck states, compensation rates.

**Key metrics:**

```go
type SagaMetrics struct {
    // Counters
    SagasStarted      *prometheus.CounterVec   // by saga name
    SagasCompleted    *prometheus.CounterVec   // by saga name, outcome (success/compensated/failed)
    StepsExecuted     *prometheus.CounterVec   // by saga name, step name, outcome
    CompensationsRun  *prometheus.CounterVec   // by saga name, step name

    // Histograms
    SagaDuration      *prometheus.HistogramVec // by saga name, outcome
    StepDuration      *prometheus.HistogramVec // by saga name, step name

    // Gauges
    ActiveSagas       *prometheus.GaugeVec     // by saga name, state
    CompensationQueue *prometheus.Gauge        // compensations pending
}

// Alert conditions
alerts:
  - name: SagasStuckCompensating
    condition: saga_state{state="compensating"} > 0 for 10m
    severity: critical

  - name: HighCompensationRate
    condition: rate(sagas_completed{outcome="compensated"}[5m]) / rate(sagas_started[5m]) > 0.1
    severity: warning

  - name: SagaDurationHigh
    condition: histogram_quantile(0.99, saga_duration_seconds) > 60
    severity: warning

  - name: CompensationQueueGrowing
    condition: delta(compensation_queue[10m]) > 10
    severity: critical
```

**Dashboard queries:**

```
# Saga completion rate
sum(rate(sagas_completed{outcome="success"}[5m])) / sum(rate(sagas_started[5m]))

# Average saga duration by type
histogram_quantile(0.50, sum(rate(saga_duration_seconds_bucket[5m])) by (saga_name, le))

# Currently stuck sagas
saga_state{state="compensating"} or saga_state{state="running"} > 300s

# Step failure rates
sum(rate(steps_executed{outcome="failed"}[5m])) by (saga_name, step_name)
```

### 8. How do you test sagas, including compensation paths?

Saga testing requires testing both happy paths and all failure/compensation scenarios.

**Unit tests for individual steps:**
```go
func TestProcessPaymentStep(t *testing.T) {
    mockGateway := &MockPaymentGateway{}
    service := NewPaymentService(mockGateway)

    t.Run("success", func(t *testing.T) {
        mockGateway.ChargeFunc = func(ctx context.Context, req ChargeRequest) error {
            return nil
        }

        result := step.Execute(context.Background(), map[string]interface{}{
            "user_id": "user-1",
            "amount":  100.0,
        })

        assert.True(t, result.Success)
        assert.NotEmpty(t, result.Data["payment_id"])
    })

    t.Run("failure triggers compensation", func(t *testing.T) {
        mockGateway.ChargeFunc = func(ctx context.Context, req ChargeRequest) error {
            return errors.New("declined")
        }

        result := step.Execute(context.Background(), map[string]interface{}{
            "user_id": "user-1",
            "amount":  100.0,
        })

        assert.False(t, result.Success)
        assert.Contains(t, result.Error.Error(), "declined")
    })
}
```

**Integration tests for full saga flow:**
```go
func TestOrderSagaFullFlow(t *testing.T) {
    orchestrator := setupTestOrchestrator(t)

    t.Run("happy path completes all steps", func(t *testing.T) {
        sagaID, err := orchestrator.StartSaga(context.Background(), "order_saga", map[string]interface{}{
            "user_id": "user-1",
            "items":   []Item{{ProductID: "prod-1", Quantity: 1, Price: 10.0}},
        })
        require.NoError(t, err)

        // Wait for completion
        saga := waitForSagaCompletion(t, orchestrator, sagaID, 10*time.Second)

        assert.Equal(t, SagaStateCompleted, saga.State)
        assert.NotEmpty(t, saga.Data["order_id"])
        assert.NotEmpty(t, saga.Data["payment_id"])
    })

    t.Run("inventory failure compensates payment", func(t *testing.T) {
        // Configure inventory to fail
        inventoryService.SetFailMode(true)
        defer inventoryService.SetFailMode(false)

        sagaID, _ := orchestrator.StartSaga(context.Background(), "order_saga", map[string]interface{}{
            "user_id": "user-1",
            "items":   []Item{{ProductID: "out-of-stock", Quantity: 1, Price: 10.0}},
        })

        saga := waitForSagaCompletion(t, orchestrator, sagaID, 10*time.Second)

        assert.Equal(t, SagaStateCompensated, saga.State)

        // Verify payment was refunded
        payment := paymentService.GetPayment(saga.Data["payment_id"].(string))
        assert.Equal(t, "refunded", payment.Status)

        // Verify order was cancelled
        order := orderService.GetOrder(saga.Data["order_id"].(string))
        assert.Equal(t, "cancelled", order.Status)
    })
}
```

**Chaos testing for compensation reliability:**
```go
func TestCompensationResilience(t *testing.T) {
    orchestrator := setupTestOrchestrator(t)

    t.Run("compensation retries on transient failure", func(t *testing.T) {
        // Payment refund fails twice, succeeds on third try
        attempts := 0
        paymentService.RefundFunc = func(ctx context.Context, id string) error {
            attempts++
            if attempts < 3 {
                return errors.New("temporary error")
            }
            return nil
        }

        // Trigger saga that will need compensation
        inventoryService.SetFailMode(true)

        sagaID, _ := orchestrator.StartSaga(context.Background(), "order_saga", testOrderData)

        saga := waitForSagaCompletion(t, orchestrator, sagaID, 30*time.Second)

        assert.Equal(t, SagaStateCompensated, saga.State)
        assert.Equal(t, 3, attempts) // Retried compensation
    })
}
```

### 9. How do you handle sagas that involve human approval steps?

Some business processes require human decisions mid-saga.

**Pattern: External task / wait state**

```go
// Step that waits for external input
{
    Name: "await_approval",
    Execute: func(ctx context.Context, data map[string]interface{}) StepResult {
        orderID := data["order_id"].(string)
        amount := data["total_amount"].(float64)

        // Orders over $10,000 need manager approval
        if amount < 10000 {
            return StepResult{Success: true, Data: map[string]interface{}{"approved": true}}
        }

        // Create approval request
        approvalID, err := approvalService.CreateRequest(ctx, ApprovalRequest{
            Type:      "high_value_order",
            OrderID:   orderID,
            Amount:    amount,
            Requester: data["user_id"].(string),
        })
        if err != nil {
            return StepResult{Success: false, Error: err}
        }

        // Return "pending" - orchestrator will pause saga
        return StepResult{
            Success: true,
            Data: map[string]interface{}{
                "approval_id":     approvalID,
                "awaiting_human":  true,
            },
        }
    },
    // Long timeout for human steps
    Timeout: 72 * time.Hour,
}

// Orchestrator handles waiting
func (o *Orchestrator) execute(ctx context.Context, def *SagaDefinition, instance *SagaInstance) {
    // ...
    result := step.Execute(stepCtx, instance.Data)

    if result.Data["awaiting_human"] == true {
        instance.State = SagaStateAwaitingHuman
        o.store.Save(ctx, instance)
        return // Pause execution
    }
    // ...
}

// External callback when human approves/rejects
func (o *Orchestrator) ResumeWithApproval(ctx context.Context, sagaID SagaID, approved bool) error {
    instance, _ := o.store.Load(ctx, sagaID)

    if instance.State != SagaStateAwaitingHuman {
        return errors.New("saga not awaiting approval")
    }

    if approved {
        instance.Data["approved"] = true
        instance.State = SagaStateRunning
        // Continue to next step
        go o.execute(ctx, o.definitions[instance.DefinitionName], instance)
    } else {
        instance.Data["approved"] = false
        // Trigger compensation
        go o.compensate(ctx, o.definitions[instance.DefinitionName], instance, instance.CurrentStep-1)
    }

    return nil
}
```

### 10. When should you NOT use the saga pattern?

Sagas add complexity. They're not always the right choice.

**Don't use sagas when:**

**1. Single-service operation:**
```go
// DON'T: Saga for operations in one database
// Just use a database transaction
func createUserWithProfile(ctx context.Context, user User, profile Profile) error {
    tx, _ := db.BeginTx(ctx, nil)
    defer tx.Rollback()

    tx.Exec("INSERT INTO users ...")
    tx.Exec("INSERT INTO profiles ...")

    return tx.Commit()
}
```

**2. Strong consistency is required:**
```go
// DON'T: Saga for bank transfer where both accounts must update atomically
// Use 2PC or single-database transaction
// Saga's eventual consistency isn't acceptable for money transfer
```

**3. Simple operations:**
```go
// DON'T: Saga for read-only or single-write operations
// Just call the service directly
func getOrderDetails(ctx context.Context, orderID string) (*Order, error) {
    return orderService.GetOrder(ctx, orderID) // No saga needed
}
```

**4. Compensation is impossible:**
```go
// DON'T: Saga where compensation can't restore consistency
// Example: Trading system where price changes make compensation meaningless
// You sold at $100, compensation can't sell at $100 again
```

**Use sagas when:**
- Multiple services must coordinate
- Operations take significant time
- External systems don't support 2PC
- Business can tolerate eventual consistency
- You have well-defined compensation logic

---

## What's Next?

In Part 32, we'll explore **Chaos Engineering** - the practice of deliberately introducing failures to test the resilience of our systems, including the sagas we've designed.
