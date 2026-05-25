---
title: "Event Sourcing Pattern"
description: "Building systems where state is derived from events, ensuring auditability, replayability, temporal queries, and enabling powerful architectural patterns."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["event-sourcing", "events", "architecture", "distributed-systems", "cqrs", "audit"]
date: "2024-02-19"
author: "DevSwiftTools"
readtime: "55"
---

# Module 19: Event Sourcing

---

## 🔥 The Problem

Your banking application stores account balances in a database. A customer calls claiming they made a $500 deposit last Tuesday that never appeared. You check the database: balance is $2,300. But what was the balance before? When did it change? Who changed it? Your only answer is "current balance is $2,300" you can't reconstruct the history.

Then regulators arrive demanding a complete audit trail of all transactions for the past 7 years. You have monthly statements, but they want every single state change, with timestamps, who made it, and why.

**The problem with traditional state storage:**

```
Traditional Database:
┌─────────────────────────────────────────────────────────┐
│ accounts                                                │
├──────────┬─────────┬──────────────┬───────────────────┐
│ id       │ balance │ updated_at   │ updated_by        │
├──────────┼─────────┼──────────────┼───────────────────┤
│ acc-123  │ 2300.00 │ 2024-01-15   │ system            │
└──────────┴─────────┴──────────────┴───────────────────┘

Questions we can't answer:
- What was the balance on January 10th?
- How did we get to $2,300?
- Was there ever a $500 deposit last Tuesday?
- Why did the balance change from $2,800 to $2,300?
```

**Real-world consequences:**

| Scenario | Impact | With Event Sourcing |
|----------|--------|---------------------|
| Customer dispute | Can't prove what happened | Complete audit trail |
| Regulatory audit | Fail compliance | Instant reconstruction |
| Bug investigation | "Current state looks fine" | Replay and debug |
| Refund processing | Manual investigation | Compensating event |
| Fraud detection | Limited visibility | Pattern analysis on events |

---

## 💡 Inspiration

Event sourcing stores every state change as an immutable event. Instead of "balance is $2,300", we store "account created", "deposited $1000", "withdrew $200", etc. The current state is computed by replaying all events.

**The event sourcing model:**

```
Event Store:
┌─────────────────────────────────────────────────────────────────────┐
│ events                                                              │
├─────┬──────────────────┬──────────────────────────┬────────────────┤
│ seq │ type             │ data                     │ timestamp      │
├─────┼──────────────────┼──────────────────────────┼────────────────┤
│ 1   │ AccountCreated   │ {owner: "John"}          │ 2024-01-01     │
│ 2   │ MoneyDeposited   │ {amount: 1000}           │ 2024-01-02     │
│ 3   │ MoneyDeposited   │ {amount: 1500}           │ 2024-01-08     │
│ 4   │ MoneyWithdrawn   │ {amount: 200}            │ 2024-01-15     │
└─────┴──────────────────┴──────────────────────────┴────────────────┘

Current balance = 0 + 1000 + 1500 - 200 = $2,300 ✓
Balance on Jan 10 = 0 + 1000 + 1500 = $2,500 ✓
Full audit trail = All events ✓
```

**Historical adoption:**

| Domain | Why Event Sourcing | Example |
|--------|-------------------|---------|
| **Banking** | Regulatory audit, dispute resolution | Every transaction is an event |
| **Accounting** | Double-entry ledger is event log | General ledger |
| **Version Control** | Git stores commits, not files | Every commit is an event |
| **Healthcare** | Medical history is immutable | Patient records |
| **Legal** | Evidence must be preserved | Court records |

**Key insight**: Many critical domains already work this way accounting ledgers, legal records, medical histories. Event sourcing formalizes this pattern for software systems.

---

## 🛠️ The Solution

Event sourcing stores application state as a sequence of events. Events are immutable facts that describe what happened. Current state is derived by replaying events.

**Core components:**

| Component | Role | Key Property |
|-----------|------|--------------|
| **Event** | Immutable fact that happened | Past tense (OrderPlaced, not PlaceOrder) |
| **Event Store** | Append-only log of events | Ordered, durable |
| **Aggregate** | Domain object that produces events | Business logic |
| **Stream** | Sequence of events for one entity | Ordered per entity |
| **Projection** | Read model built from events | Optimized for queries |
| **Snapshot** | Cached state at a point in time | Performance optimization |

**Event sourcing vs traditional storage:**

| Aspect | Traditional CRUD | Event Sourcing |
|--------|-----------------|----------------|
| **Storage** | Current state only | Complete history |
| **Updates** | Overwrite in place | Append new event |
| **Audit trail** | Requires separate logging | Built-in |
| **Temporal queries** | Not possible | Native support |
| **Debugging** | Limited to current state | Replay events |
| **Complexity** | Lower | Higher |
| **Storage size** | Smaller | Larger |

---

## 🔍 Detailed Explanation

### Event Store Implementation

The event store is an append-only log that stores events ordered by sequence number:

```go
package eventsourcing

import (
    "context"
    "encoding/json"
    "errors"
    "fmt"
    "sync"
    "sync/atomic"
    "time"
)

var (
    ErrConcurrencyConflict = errors.New("concurrency conflict: expected version mismatch")
    ErrStreamNotFound      = errors.New("stream not found")
)

// Event represents an immutable domain event
type Event struct {
    ID        string            `json:"id"`
    StreamID  string            `json:"stream_id"`
    Type      string            `json:"type"`
    Data      json.RawMessage   `json:"data"`
    Metadata  map[string]string `json:"metadata"`
    Version   int64             `json:"version"`   // Position within stream
    Position  int64             `json:"position"`  // Global position
    Timestamp time.Time         `json:"timestamp"`
}

// NewEvent creates an event from typed data
func NewEvent(eventType string, data interface{}) (*Event, error) {
    payload, err := json.Marshal(data)
    if err != nil {
        return nil, fmt.Errorf("marshal event data: %w", err)
    }

    return &Event{
        Type:      eventType,
        Data:      payload,
        Metadata:  make(map[string]string),
        Timestamp: time.Now(),
    }, nil
}

// Decode unmarshals event data into target struct
func (e *Event) Decode(target interface{}) error {
    return json.Unmarshal(e.Data, target)
}

// EventStore defines the event storage interface
type EventStore interface {
    // Append adds events to a stream with optimistic concurrency
    // expectedVersion: -1 for any, 0 for new stream, N for specific version
    Append(ctx context.Context, streamID string, events []*Event, expectedVersion int64) error

    // ReadStream reads events from a stream starting at version
    ReadStream(ctx context.Context, streamID string, fromVersion int64) ([]*Event, error)

    // ReadAll reads events across all streams from global position
    ReadAll(ctx context.Context, fromPosition int64, limit int) ([]*Event, error)

    // Subscribe creates a real-time subscription to new events
    Subscribe(ctx context.Context, fromPosition int64) (<-chan *Event, error)

    // GetStreamVersion returns current version of a stream
    GetStreamVersion(ctx context.Context, streamID string) (int64, error)
}

// InMemoryEventStore implements EventStore for development/testing
type InMemoryEventStore struct {
    mu       sync.RWMutex
    streams  map[string][]*Event
    allEvents []*Event
    position int64

    // Subscriptions
    subMu       sync.RWMutex
    subscribers []chan *Event
}

func NewInMemoryEventStore() *InMemoryEventStore {
    return &InMemoryEventStore{
        streams:     make(map[string][]*Event),
        allEvents:   make([]*Event, 0),
        subscribers: make([]chan *Event, 0),
    }
}

func (s *InMemoryEventStore) Append(
    ctx context.Context,
    streamID string,
    events []*Event,
    expectedVersion int64,
) error {
    if len(events) == 0 {
        return nil
    }

    s.mu.Lock()
    defer s.mu.Unlock()

    stream := s.streams[streamID]
    currentVersion := int64(len(stream))

    // Optimistic concurrency check
    switch expectedVersion {
    case -1:
        // Any version accepted
    case 0:
        // New stream expected
        if currentVersion != 0 {
            return fmt.Errorf("%w: stream exists with version %d",
                ErrConcurrencyConflict, currentVersion)
        }
    default:
        // Specific version expected
        if currentVersion != expectedVersion {
            return fmt.Errorf("%w: expected %d, got %d",
                ErrConcurrencyConflict, expectedVersion, currentVersion)
        }
    }

    // Append events
    now := time.Now()
    for i, event := range events {
        s.position++

        event.StreamID = streamID
        event.Version = currentVersion + int64(i) + 1
        event.Position = s.position
        if event.Timestamp.IsZero() {
            event.Timestamp = now
        }
        if event.ID == "" {
            event.ID = fmt.Sprintf("%s-%d", streamID, event.Version)
        }
        if event.Metadata == nil {
            event.Metadata = make(map[string]string)
        }

        stream = append(stream, event)
        s.allEvents = append(s.allEvents, event)

        // Notify subscribers (non-blocking)
        s.notifySubscribers(event)
    }

    s.streams[streamID] = stream
    return nil
}

func (s *InMemoryEventStore) ReadStream(
    ctx context.Context,
    streamID string,
    fromVersion int64,
) ([]*Event, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    stream, exists := s.streams[streamID]
    if !exists {
        return nil, nil
    }

    result := make([]*Event, 0)
    for _, event := range stream {
        if event.Version > fromVersion {
            result = append(result, event)
        }
    }

    return result, nil
}

func (s *InMemoryEventStore) ReadAll(
    ctx context.Context,
    fromPosition int64,
    limit int,
) ([]*Event, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    result := make([]*Event, 0, limit)
    for _, event := range s.allEvents {
        if event.Position > fromPosition {
            result = append(result, event)
            if len(result) >= limit {
                break
            }
        }
    }

    return result, nil
}

func (s *InMemoryEventStore) Subscribe(
    ctx context.Context,
    fromPosition int64,
) (<-chan *Event, error) {
    ch := make(chan *Event, 1000)

    // Send historical events
    go func() {
        s.mu.RLock()
        for _, event := range s.allEvents {
            if event.Position > fromPosition {
                select {
                case ch <- event:
                case <-ctx.Done():
                    s.mu.RUnlock()
                    return
                }
            }
        }
        s.mu.RUnlock()
    }()

    // Register for future events
    s.subMu.Lock()
    s.subscribers = append(s.subscribers, ch)
    s.subMu.Unlock()

    // Cleanup on context cancellation
    go func() {
        <-ctx.Done()
        s.subMu.Lock()
        for i, sub := range s.subscribers {
            if sub == ch {
                s.subscribers = append(s.subscribers[:i], s.subscribers[i+1:]...)
                break
            }
        }
        s.subMu.Unlock()
        close(ch)
    }()

    return ch, nil
}

func (s *InMemoryEventStore) GetStreamVersion(ctx context.Context, streamID string) (int64, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    stream := s.streams[streamID]
    return int64(len(stream)), nil
}

func (s *InMemoryEventStore) notifySubscribers(event *Event) {
    s.subMu.RLock()
    defer s.subMu.RUnlock()

    for _, ch := range s.subscribers {
        select {
        case ch <- event:
        default:
            // Channel full, skip (subscriber should drain faster)
        }
    }
}
```

### Aggregates: Domain Objects with Events

Aggregates encapsulate domain logic and produce events:

```go
package eventsourcing

import (
    "encoding/json"
    "fmt"
    "time"
)

// Aggregate is a domain object that produces events
type Aggregate interface {
    ID() string
    Version() int64
    ApplyEvent(event *Event) error
    UncommittedEvents() []*Event
    ClearUncommittedEvents()
}

// BaseAggregate provides common aggregate functionality
type BaseAggregate struct {
    id                string
    version           int64
    uncommittedEvents []*Event
}

func (a *BaseAggregate) ID() string                     { return a.id }
func (a *BaseAggregate) Version() int64                 { return a.version }
func (a *BaseAggregate) UncommittedEvents() []*Event    { return a.uncommittedEvents }
func (a *BaseAggregate) ClearUncommittedEvents()        { a.uncommittedEvents = nil }
func (a *BaseAggregate) SetID(id string)                { a.id = id }
func (a *BaseAggregate) SetVersion(v int64)             { a.version = v }

func (a *BaseAggregate) RaiseEvent(eventType string, data interface{}) error {
    event, err := NewEvent(eventType, data)
    if err != nil {
        return err
    }
    a.uncommittedEvents = append(a.uncommittedEvents, event)
    return nil
}

// BankAccount demonstrates an event-sourced aggregate
type BankAccount struct {
    BaseAggregate

    // State derived from events
    ownerID     string
    ownerName   string
    balance     int64     // Stored in cents
    isBlocked   bool
    blockedAt   time.Time
    blockReason string
    createdAt   time.Time
}

// Event data structures
type AccountCreatedEvent struct {
    OwnerID   string `json:"owner_id"`
    OwnerName string `json:"owner_name"`
}

type MoneyDepositedEvent struct {
    Amount      int64  `json:"amount"`
    Description string `json:"description"`
    Reference   string `json:"reference"`
}

type MoneyWithdrawnEvent struct {
    Amount      int64  `json:"amount"`
    Description string `json:"description"`
    Reference   string `json:"reference"`
}

type AccountBlockedEvent struct {
    Reason string `json:"reason"`
}

type AccountUnblockedEvent struct {
    Reason string `json:"reason"`
}

type BalanceCorrectedEvent struct {
    OldBalance  int64  `json:"old_balance"`
    NewBalance  int64  `json:"new_balance"`
    Reason      string `json:"reason"`
    AuthorizedBy string `json:"authorized_by"`
}

// CreateBankAccount creates a new account (factory method)
func CreateBankAccount(id, ownerID, ownerName string) (*BankAccount, error) {
    if id == "" {
        return nil, fmt.Errorf("account ID is required")
    }
    if ownerID == "" {
        return nil, fmt.Errorf("owner ID is required")
    }

    account := &BankAccount{}
    account.SetID(id)

    if err := account.RaiseEvent("AccountCreated", AccountCreatedEvent{
        OwnerID:   ownerID,
        OwnerName: ownerName,
    }); err != nil {
        return nil, err
    }

    // Apply the event immediately to update state
    for _, event := range account.UncommittedEvents() {
        account.ApplyEvent(event)
    }

    return account, nil
}

// Deposit adds money to the account
func (a *BankAccount) Deposit(amount int64, description, reference string) error {
    if amount <= 0 {
        return fmt.Errorf("deposit amount must be positive, got %d", amount)
    }
    if a.isBlocked {
        return fmt.Errorf("cannot deposit: account is blocked since %s: %s",
            a.blockedAt.Format(time.RFC3339), a.blockReason)
    }

    if err := a.RaiseEvent("MoneyDeposited", MoneyDepositedEvent{
        Amount:      amount,
        Description: description,
        Reference:   reference,
    }); err != nil {
        return err
    }

    return nil
}

// Withdraw removes money from the account
func (a *BankAccount) Withdraw(amount int64, description, reference string) error {
    if amount <= 0 {
        return fmt.Errorf("withdrawal amount must be positive, got %d", amount)
    }
    if a.isBlocked {
        return fmt.Errorf("cannot withdraw: account is blocked since %s: %s",
            a.blockedAt.Format(time.RFC3339), a.blockReason)
    }
    if a.balance < amount {
        return fmt.Errorf("insufficient funds: balance %d, requested %d", a.balance, amount)
    }

    if err := a.RaiseEvent("MoneyWithdrawn", MoneyWithdrawnEvent{
        Amount:      amount,
        Description: description,
        Reference:   reference,
    }); err != nil {
        return err
    }

    return nil
}

// Transfer moves money to another account
func (a *BankAccount) Transfer(amount int64, toAccountID, description string) error {
    // Withdrawal from this account
    reference := fmt.Sprintf("TRANSFER-TO-%s-%d", toAccountID, time.Now().UnixNano())
    return a.Withdraw(amount, fmt.Sprintf("Transfer to %s: %s", toAccountID, description), reference)
}

// Block blocks the account
func (a *BankAccount) Block(reason string) error {
    if a.isBlocked {
        return fmt.Errorf("account is already blocked")
    }
    if reason == "" {
        return fmt.Errorf("block reason is required")
    }

    return a.RaiseEvent("AccountBlocked", AccountBlockedEvent{
        Reason: reason,
    })
}

// Unblock unblocks the account
func (a *BankAccount) Unblock(reason string) error {
    if !a.isBlocked {
        return fmt.Errorf("account is not blocked")
    }

    return a.RaiseEvent("AccountUnblocked", AccountUnblockedEvent{
        Reason: reason,
    })
}

// CorrectBalance applies a manual balance correction (for audit purposes)
func (a *BankAccount) CorrectBalance(newBalance int64, reason, authorizedBy string) error {
    if reason == "" {
        return fmt.Errorf("correction reason is required")
    }
    if authorizedBy == "" {
        return fmt.Errorf("authorized by is required")
    }

    return a.RaiseEvent("BalanceCorrected", BalanceCorrectedEvent{
        OldBalance:   a.balance,
        NewBalance:   newBalance,
        Reason:       reason,
        AuthorizedBy: authorizedBy,
    })
}

// ApplyEvent updates aggregate state from an event
func (a *BankAccount) ApplyEvent(event *Event) error {
    switch event.Type {
    case "AccountCreated":
        var data AccountCreatedEvent
        if err := event.Decode(&data); err != nil {
            return fmt.Errorf("decode AccountCreated: %w", err)
        }
        a.ownerID = data.OwnerID
        a.ownerName = data.OwnerName
        a.createdAt = event.Timestamp
        a.balance = 0

    case "MoneyDeposited":
        var data MoneyDepositedEvent
        if err := event.Decode(&data); err != nil {
            return fmt.Errorf("decode MoneyDeposited: %w", err)
        }
        a.balance += data.Amount

    case "MoneyWithdrawn":
        var data MoneyWithdrawnEvent
        if err := event.Decode(&data); err != nil {
            return fmt.Errorf("decode MoneyWithdrawn: %w", err)
        }
        a.balance -= data.Amount

    case "AccountBlocked":
        var data AccountBlockedEvent
        if err := event.Decode(&data); err != nil {
            return fmt.Errorf("decode AccountBlocked: %w", err)
        }
        a.isBlocked = true
        a.blockedAt = event.Timestamp
        a.blockReason = data.Reason

    case "AccountUnblocked":
        a.isBlocked = false
        a.blockedAt = time.Time{}
        a.blockReason = ""

    case "BalanceCorrected":
        var data BalanceCorrectedEvent
        if err := event.Decode(&data); err != nil {
            return fmt.Errorf("decode BalanceCorrected: %w", err)
        }
        a.balance = data.NewBalance
    }

    a.version = event.Version
    return nil
}

// Getters
func (a *BankAccount) Balance() int64       { return a.balance }
func (a *BankAccount) IsBlocked() bool      { return a.isBlocked }
func (a *BankAccount) OwnerID() string      { return a.ownerID }
func (a *BankAccount) OwnerName() string    { return a.ownerName }
func (a *BankAccount) CreatedAt() time.Time { return a.createdAt }
```

### Repository Pattern

The repository handles loading and saving aggregates:

```go
package eventsourcing

import (
    "context"
    "fmt"
)

// AggregateFactory creates new aggregate instances
type AggregateFactory func(id string) Aggregate

// Repository handles aggregate persistence
type Repository struct {
    store   EventStore
    factory AggregateFactory
}

func NewRepository(store EventStore, factory AggregateFactory) *Repository {
    return &Repository{
        store:   store,
        factory: factory,
    }
}

// Load retrieves an aggregate by replaying its events
func (r *Repository) Load(ctx context.Context, aggregateID string) (Aggregate, error) {
    // Read all events for this aggregate
    events, err := r.store.ReadStream(ctx, aggregateID, 0)
    if err != nil {
        return nil, fmt.Errorf("read stream: %w", err)
    }

    if len(events) == 0 {
        return nil, fmt.Errorf("%w: %s", ErrStreamNotFound, aggregateID)
    }

    // Create new aggregate instance
    aggregate := r.factory(aggregateID)

    // Replay events to rebuild state
    for _, event := range events {
        if err := aggregate.ApplyEvent(event); err != nil {
            return nil, fmt.Errorf("apply event %s: %w", event.ID, err)
        }
    }

    return aggregate, nil
}

// Save persists an aggregate's uncommitted events
func (r *Repository) Save(ctx context.Context, aggregate Aggregate) error {
    events := aggregate.UncommittedEvents()
    if len(events) == 0 {
        return nil // Nothing to save
    }

    // Calculate expected version
    expectedVersion := aggregate.Version()
    if len(events) > 0 {
        // Events haven't been applied yet, so subtract them
        expectedVersion = aggregate.Version()
    }

    // Append events with optimistic concurrency
    if err := r.store.Append(ctx, aggregate.ID(), events, expectedVersion); err != nil {
        return fmt.Errorf("append events: %w", err)
    }

    // Apply events to update aggregate state
    for _, event := range events {
        if err := aggregate.ApplyEvent(event); err != nil {
            return fmt.Errorf("apply uncommitted event: %w", err)
        }
    }

    aggregate.ClearUncommittedEvents()
    return nil
}

// Exists checks if an aggregate exists
func (r *Repository) Exists(ctx context.Context, aggregateID string) (bool, error) {
    version, err := r.store.GetStreamVersion(ctx, aggregateID)
    if err != nil {
        return false, err
    }
    return version > 0, nil
}

// BankAccountRepository is a typed repository for BankAccount
type BankAccountRepository struct {
    *Repository
}

func NewBankAccountRepository(store EventStore) *BankAccountRepository {
    factory := func(id string) Aggregate {
        account := &BankAccount{}
        account.SetID(id)
        return account
    }

    return &BankAccountRepository{
        Repository: NewRepository(store, factory),
    }
}

func (r *BankAccountRepository) Load(ctx context.Context, accountID string) (*BankAccount, error) {
    aggregate, err := r.Repository.Load(ctx, accountID)
    if err != nil {
        return nil, err
    }
    return aggregate.(*BankAccount), nil
}

func (r *BankAccountRepository) Save(ctx context.Context, account *BankAccount) error {
    return r.Repository.Save(ctx, account)
}
```

### Projections: Building Read Models

Projections consume events to build optimized read models:

```go
package eventsourcing

import (
    "context"
    "encoding/json"
    "fmt"
    "sync"
    "time"
)

// Projection processes events to build a read model
type Projection interface {
    Name() string
    Handle(ctx context.Context, event *Event) error
    Position() int64
}

// ProjectionManager coordinates multiple projections
type ProjectionManager struct {
    store       EventStore
    projections []Projection
    positions   map[string]int64
    mu          sync.Mutex

    stopCh      chan struct{}
    wg          sync.WaitGroup
}

func NewProjectionManager(store EventStore) *ProjectionManager {
    return &ProjectionManager{
        store:     store,
        positions: make(map[string]int64),
        stopCh:    make(chan struct{}),
    }
}

func (m *ProjectionManager) Register(projection Projection) {
    m.projections = append(m.projections, projection)
    m.positions[projection.Name()] = projection.Position()
}

// Start begins processing events for all projections
func (m *ProjectionManager) Start(ctx context.Context) error {
    // Find lowest position across all projections
    fromPosition := int64(0)
    for _, p := range m.projections {
        pos := m.positions[p.Name()]
        if fromPosition == 0 || pos < fromPosition {
            fromPosition = pos
        }
    }

    // Subscribe to events
    events, err := m.store.Subscribe(ctx, fromPosition)
    if err != nil {
        return err
    }

    m.wg.Add(1)
    go func() {
        defer m.wg.Done()
        for {
            select {
            case <-ctx.Done():
                return
            case <-m.stopCh:
                return
            case event, ok := <-events:
                if !ok {
                    return
                }
                m.processEvent(ctx, event)
            }
        }
    }()

    return nil
}

func (m *ProjectionManager) Stop() {
    close(m.stopCh)
    m.wg.Wait()
}

func (m *ProjectionManager) processEvent(ctx context.Context, event *Event) {
    for _, projection := range m.projections {
        m.mu.Lock()
        lastPosition := m.positions[projection.Name()]
        m.mu.Unlock()

        if event.Position <= lastPosition {
            continue // Already processed
        }

        if err := projection.Handle(ctx, event); err != nil {
            // Log error, could implement retry
            fmt.Printf("Projection %s error: %v\n", projection.Name(), err)
            continue
        }

        m.mu.Lock()
        m.positions[projection.Name()] = event.Position
        m.mu.Unlock()
    }
}

// Rebuild replays all events through a projection from scratch
func (m *ProjectionManager) Rebuild(ctx context.Context, projection Projection) error {
    position := int64(0)
    batchSize := 1000

    for {
        events, err := m.store.ReadAll(ctx, position, batchSize)
        if err != nil {
            return fmt.Errorf("read events: %w", err)
        }

        if len(events) == 0 {
            break
        }

        for _, event := range events {
            if err := projection.Handle(ctx, event); err != nil {
                return fmt.Errorf("handle event %s: %w", event.ID, err)
            }
            position = event.Position
        }

        if len(events) < batchSize {
            break
        }
    }

    m.mu.Lock()
    m.positions[projection.Name()] = position
    m.mu.Unlock()

    return nil
}

// AccountBalanceProjection maintains current account balances
type AccountBalanceProjection struct {
    mu       sync.RWMutex
    balances map[string]*AccountBalance
    position int64
}

type AccountBalance struct {
    AccountID   string    `json:"account_id"`
    OwnerName   string    `json:"owner_name"`
    Balance     int64     `json:"balance"`
    IsBlocked   bool      `json:"is_blocked"`
    LastUpdated time.Time `json:"last_updated"`
}

func NewAccountBalanceProjection() *AccountBalanceProjection {
    return &AccountBalanceProjection{
        balances: make(map[string]*AccountBalance),
    }
}

func (p *AccountBalanceProjection) Name() string     { return "account_balances" }
func (p *AccountBalanceProjection) Position() int64  { return p.position }

func (p *AccountBalanceProjection) Handle(ctx context.Context, event *Event) error {
    p.mu.Lock()
    defer p.mu.Unlock()

    switch event.Type {
    case "AccountCreated":
        var data AccountCreatedEvent
        if err := event.Decode(&data); err != nil {
            return err
        }
        p.balances[event.StreamID] = &AccountBalance{
            AccountID:   event.StreamID,
            OwnerName:   data.OwnerName,
            Balance:     0,
            LastUpdated: event.Timestamp,
        }

    case "MoneyDeposited":
        var data MoneyDepositedEvent
        if err := event.Decode(&data); err != nil {
            return err
        }
        if balance, ok := p.balances[event.StreamID]; ok {
            balance.Balance += data.Amount
            balance.LastUpdated = event.Timestamp
        }

    case "MoneyWithdrawn":
        var data MoneyWithdrawnEvent
        if err := event.Decode(&data); err != nil {
            return err
        }
        if balance, ok := p.balances[event.StreamID]; ok {
            balance.Balance -= data.Amount
            balance.LastUpdated = event.Timestamp
        }

    case "AccountBlocked":
        if balance, ok := p.balances[event.StreamID]; ok {
            balance.IsBlocked = true
            balance.LastUpdated = event.Timestamp
        }

    case "AccountUnblocked":
        if balance, ok := p.balances[event.StreamID]; ok {
            balance.IsBlocked = false
            balance.LastUpdated = event.Timestamp
        }

    case "BalanceCorrected":
        var data BalanceCorrectedEvent
        if err := event.Decode(&data); err != nil {
            return err
        }
        if balance, ok := p.balances[event.StreamID]; ok {
            balance.Balance = data.NewBalance
            balance.LastUpdated = event.Timestamp
        }
    }

    p.position = event.Position
    return nil
}

func (p *AccountBalanceProjection) GetBalance(accountID string) *AccountBalance {
    p.mu.RLock()
    defer p.mu.RUnlock()
    return p.balances[accountID]
}

func (p *AccountBalanceProjection) GetAllBalances() []*AccountBalance {
    p.mu.RLock()
    defer p.mu.RUnlock()

    result := make([]*AccountBalance, 0, len(p.balances))
    for _, balance := range p.balances {
        result = append(result, balance)
    }
    return result
}

// TransactionHistoryProjection maintains transaction history per account
type TransactionHistoryProjection struct {
    mu           sync.RWMutex
    transactions map[string][]*Transaction
    position     int64
}

type Transaction struct {
    ID          string    `json:"id"`
    AccountID   string    `json:"account_id"`
    Type        string    `json:"type"`
    Amount      int64     `json:"amount"`
    Description string    `json:"description"`
    Reference   string    `json:"reference"`
    Timestamp   time.Time `json:"timestamp"`
}

func NewTransactionHistoryProjection() *TransactionHistoryProjection {
    return &TransactionHistoryProjection{
        transactions: make(map[string][]*Transaction),
    }
}

func (p *TransactionHistoryProjection) Name() string     { return "transaction_history" }
func (p *TransactionHistoryProjection) Position() int64  { return p.position }

func (p *TransactionHistoryProjection) Handle(ctx context.Context, event *Event) error {
    p.mu.Lock()
    defer p.mu.Unlock()

    var tx *Transaction

    switch event.Type {
    case "MoneyDeposited":
        var data MoneyDepositedEvent
        if err := event.Decode(&data); err != nil {
            return err
        }
        tx = &Transaction{
            ID:          event.ID,
            AccountID:   event.StreamID,
            Type:        "deposit",
            Amount:      data.Amount,
            Description: data.Description,
            Reference:   data.Reference,
            Timestamp:   event.Timestamp,
        }

    case "MoneyWithdrawn":
        var data MoneyWithdrawnEvent
        if err := event.Decode(&data); err != nil {
            return err
        }
        tx = &Transaction{
            ID:          event.ID,
            AccountID:   event.StreamID,
            Type:        "withdrawal",
            Amount:      -data.Amount,
            Description: data.Description,
            Reference:   data.Reference,
            Timestamp:   event.Timestamp,
        }

    case "BalanceCorrected":
        var data BalanceCorrectedEvent
        if err := event.Decode(&data); err != nil {
            return err
        }
        tx = &Transaction{
            ID:          event.ID,
            AccountID:   event.StreamID,
            Type:        "correction",
            Amount:      data.NewBalance - data.OldBalance,
            Description: data.Reason,
            Reference:   data.AuthorizedBy,
            Timestamp:   event.Timestamp,
        }
    }

    if tx != nil {
        p.transactions[event.StreamID] = append(p.transactions[event.StreamID], tx)
    }

    p.position = event.Position
    return nil
}

func (p *TransactionHistoryProjection) GetHistory(accountID string, limit int) []*Transaction {
    p.mu.RLock()
    defer p.mu.RUnlock()

    txs := p.transactions[accountID]
    if len(txs) <= limit {
        return txs
    }

    // Return most recent transactions
    return txs[len(txs)-limit:]
}
```

### Snapshots: Performance Optimization

Snapshots cache aggregate state to avoid replaying all events:

```go
package eventsourcing

import (
    "context"
    "encoding/json"
    "fmt"
    "sync"
)

// Snapshot stores aggregate state at a point in time
type Snapshot struct {
    AggregateID string          `json:"aggregate_id"`
    Version     int64           `json:"version"`
    State       json.RawMessage `json:"state"`
}

// SnapshotStore persists snapshots
type SnapshotStore interface {
    Save(ctx context.Context, snapshot *Snapshot) error
    Load(ctx context.Context, aggregateID string) (*Snapshot, error)
}

// InMemorySnapshotStore implements SnapshotStore
type InMemorySnapshotStore struct {
    mu        sync.RWMutex
    snapshots map[string]*Snapshot
}

func NewInMemorySnapshotStore() *InMemorySnapshotStore {
    return &InMemorySnapshotStore{
        snapshots: make(map[string]*Snapshot),
    }
}

func (s *InMemorySnapshotStore) Save(ctx context.Context, snapshot *Snapshot) error {
    s.mu.Lock()
    defer s.mu.Unlock()
    s.snapshots[snapshot.AggregateID] = snapshot
    return nil
}

func (s *InMemorySnapshotStore) Load(ctx context.Context, aggregateID string) (*Snapshot, error) {
    s.mu.RLock()
    defer s.mu.RUnlock()
    snapshot, ok := s.snapshots[aggregateID]
    if !ok {
        return nil, nil
    }
    return snapshot, nil
}

// Snapshotable interface for aggregates that support snapshots
type Snapshotable interface {
    Aggregate
    ToSnapshot() (json.RawMessage, error)
    FromSnapshot(data json.RawMessage) error
}

// SnapshotRepository adds snapshot support to Repository
type SnapshotRepository struct {
    eventStore     EventStore
    snapshotStore  SnapshotStore
    factory        func(id string) Snapshotable
    snapshotEvery  int64 // Create snapshot every N events
}

func NewSnapshotRepository(
    eventStore EventStore,
    snapshotStore SnapshotStore,
    factory func(id string) Snapshotable,
    snapshotEvery int64,
) *SnapshotRepository {
    if snapshotEvery <= 0 {
        snapshotEvery = 100 // Default: snapshot every 100 events
    }

    return &SnapshotRepository{
        eventStore:    eventStore,
        snapshotStore: snapshotStore,
        factory:       factory,
        snapshotEvery: snapshotEvery,
    }
}

// Load retrieves an aggregate using snapshot if available
func (r *SnapshotRepository) Load(ctx context.Context, aggregateID string) (Snapshotable, error) {
    aggregate := r.factory(aggregateID)

    // Try to load snapshot
    snapshot, err := r.snapshotStore.Load(ctx, aggregateID)
    if err != nil {
        return nil, fmt.Errorf("load snapshot: %w", err)
    }

    fromVersion := int64(0)
    if snapshot != nil {
        // Restore from snapshot
        if err := aggregate.FromSnapshot(snapshot.State); err != nil {
            return nil, fmt.Errorf("restore from snapshot: %w", err)
        }
        fromVersion = snapshot.Version
    }

    // Load events after snapshot
    events, err := r.eventStore.ReadStream(ctx, aggregateID, fromVersion)
    if err != nil {
        return nil, fmt.Errorf("read events: %w", err)
    }

    if snapshot == nil && len(events) == 0 {
        return nil, fmt.Errorf("%w: %s", ErrStreamNotFound, aggregateID)
    }

    // Replay events
    for _, event := range events {
        if err := aggregate.ApplyEvent(event); err != nil {
            return nil, fmt.Errorf("apply event: %w", err)
        }
    }

    return aggregate, nil
}

// Save persists aggregate and creates snapshot if needed
func (r *SnapshotRepository) Save(ctx context.Context, aggregate Snapshotable) error {
    events := aggregate.UncommittedEvents()
    if len(events) == 0 {
        return nil
    }

    // Save events
    expectedVersion := aggregate.Version()
    if err := r.eventStore.Append(ctx, aggregate.ID(), events, expectedVersion); err != nil {
        return fmt.Errorf("append events: %w", err)
    }

    // Apply events
    for _, event := range events {
        if err := aggregate.ApplyEvent(event); err != nil {
            return fmt.Errorf("apply event: %w", err)
        }
    }
    aggregate.ClearUncommittedEvents()

    // Create snapshot if needed
    if aggregate.Version()%r.snapshotEvery == 0 {
        state, err := aggregate.ToSnapshot()
        if err != nil {
            // Log error but don't fail the save
            fmt.Printf("Warning: failed to create snapshot: %v\n", err)
            return nil
        }

        snapshot := &Snapshot{
            AggregateID: aggregate.ID(),
            Version:     aggregate.Version(),
            State:       state,
        }

        if err := r.snapshotStore.Save(ctx, snapshot); err != nil {
            fmt.Printf("Warning: failed to save snapshot: %v\n", err)
        }
    }

    return nil
}

// BankAccount snapshot support
func (a *BankAccount) ToSnapshot() (json.RawMessage, error) {
    state := map[string]interface{}{
        "owner_id":     a.ownerID,
        "owner_name":   a.ownerName,
        "balance":      a.balance,
        "is_blocked":   a.isBlocked,
        "blocked_at":   a.blockedAt,
        "block_reason": a.blockReason,
        "created_at":   a.createdAt,
        "version":      a.version,
    }
    return json.Marshal(state)
}

func (a *BankAccount) FromSnapshot(data json.RawMessage) error {
    var state map[string]interface{}
    if err := json.Unmarshal(data, &state); err != nil {
        return err
    }

    a.ownerID = state["owner_id"].(string)
    a.ownerName = state["owner_name"].(string)
    a.balance = int64(state["balance"].(float64))
    a.isBlocked = state["is_blocked"].(bool)
    a.version = int64(state["version"].(float64))

    if blockedAt, ok := state["blocked_at"].(string); ok && blockedAt != "" {
        a.blockedAt, _ = time.Parse(time.RFC3339, blockedAt)
    }
    if blockReason, ok := state["block_reason"].(string); ok {
        a.blockReason = blockReason
    }
    if createdAt, ok := state["created_at"].(string); ok && createdAt != "" {
        a.createdAt, _ = time.Parse(time.RFC3339, createdAt)
    }

    return nil
}
```

---

## 🏗️ Architecture

### Event Sourcing System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     EVENT SOURCING ARCHITECTURE                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  COMMAND SIDE (Write)                    QUERY SIDE (Read)                  │
│  ┌─────────────────────────┐            ┌─────────────────────────┐        │
│  │                         │            │                         │        │
│  │  ┌─────────────────┐   │            │  ┌─────────────────┐   │        │
│  │  │   API Handler   │   │            │  │   API Handler   │   │        │
│  │  └────────┬────────┘   │            │  └────────┬────────┘   │        │
│  │           │             │            │           │             │        │
│  │           ▼             │            │           ▼             │        │
│  │  ┌─────────────────┐   │            │  ┌─────────────────┐   │        │
│  │  │   Aggregate     │   │            │  │   Read Model    │   │        │
│  │  │   (Domain)      │   │            │  │   (Projection)  │   │        │
│  │  └────────┬────────┘   │            │  └────────┬────────┘   │        │
│  │           │             │            │           │             │        │
│  │           ▼             │            │           ▼             │        │
│  │  ┌─────────────────┐   │            │  ┌─────────────────┐   │        │
│  │  │   Repository    │   │            │  │   Query Store   │   │        │
│  │  └────────┬────────┘   │            │  │   (Optimized)   │   │        │
│  │           │             │            │  └─────────────────┘   │        │
│  └───────────┼─────────────┘            └─────────────────────────┘        │
│              │                                     ▲                        │
│              │ Append                              │                        │
│              ▼                                     │ Subscribe              │
│  ┌───────────────────────────────────────────────────────────────────────┐ │
│  │                          EVENT STORE                                   │ │
│  │  ┌─────────────────────────────────────────────────────────────────┐ │ │
│  │  │ Stream: account-123                                             │ │ │
│  │  │ ┌─────┬───────────────────┬─────────────────────┬────────────┐ │ │ │
│  │  │ │ Ver │ Type              │ Data                │ Timestamp  │ │ │ │
│  │  │ ├─────┼───────────────────┼─────────────────────┼────────────┤ │ │ │
│  │  │ │ 1   │ AccountCreated    │ {owner: "John"}     │ 2024-01-01 │ │ │ │
│  │  │ │ 2   │ MoneyDeposited    │ {amount: 1000}      │ 2024-01-02 │ │ │ │
│  │  │ │ 3   │ MoneyWithdrawn    │ {amount: 200}       │ 2024-01-05 │ │ │ │
│  │  │ └─────┴───────────────────┴─────────────────────┴────────────┘ │ │ │
│  │  └─────────────────────────────────────────────────────────────────┘ │ │
│  │                                                                       │ │
│  │  ┌─────────────────────────────────────────────────────────────────┐ │ │
│  │  │ Global Position: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → ...           │ │ │
│  │  │ (For ordered processing across all streams)                      │ │ │
│  │  └─────────────────────────────────────────────────────────────────┘ │ │
│  └───────────────────────────────────────────────────────────────────────┘ │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  DATA FLOW:                                                                 │
│  1. Command arrives (Deposit $100 to account-123)                          │
│  2. Load aggregate from events (or snapshot + events)                      │
│  3. Execute business logic, produce events                                 │
│  4. Append events to stream with optimistic concurrency                    │
│  5. Projections consume events, update read models                         │
│  6. Queries read from optimized read models                                │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Temporal Query Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        TEMPORAL QUERY EXAMPLE                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Query: "What was the balance on January 15th?"                            │
│                                                                             │
│  Events for account-123:                                                    │
│  ┌──────┬───────────────────┬──────────┬────────────────────────────────┐  │
│  │ Ver  │ Type              │ Date     │ Data                           │  │
│  ├──────┼───────────────────┼──────────┼────────────────────────────────┤  │
│  │ 1    │ AccountCreated    │ Jan 1    │ {owner: "John"}                │  │
│  │ 2    │ MoneyDeposited    │ Jan 5    │ {amount: 1000}                 │  │
│  │ 3    │ MoneyDeposited    │ Jan 10   │ {amount: 500}                  │  │
│  │ 4    │ MoneyWithdrawn    │ Jan 20   │ {amount: 200}      ← AFTER     │  │
│  │ 5    │ MoneyDeposited    │ Jan 25   │ {amount: 300}      ← AFTER     │  │
│  └──────┴───────────────────┴──────────┴────────────────────────────────┘  │
│                                                                             │
│  Replay events up to Jan 15:                                               │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ Balance = 0                         (Initial)                      │    │
│  │ Balance = 0 + 1000 = 1000           (After Jan 5 deposit)          │    │
│  │ Balance = 1000 + 500 = 1500         (After Jan 10 deposit)         │    │
│  │ Stop: Jan 15                                                       │    │
│  │                                                                    │    │
│  │ Answer: Balance on Jan 15 was $1,500                              │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  Current balance (replay all):                                             │
│  Balance = 0 + 1000 + 500 - 200 + 300 = $1,600                            │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Event Sourcing vs Traditional CRUD

| Aspect | Event Sourcing | Traditional CRUD |
|--------|---------------|------------------|
| **Audit trail** | Built-in, complete | Requires separate logging |
| **Temporal queries** | Native support | Requires versioning system |
| **Storage size** | Larger (all events) | Smaller (current state) |
| **Read performance** | Requires projections | Direct queries |
| **Write complexity** | Higher (event design) | Lower (just update) |
| **Debugging** | Replay and inspect | Limited to current state |
| **Schema evolution** | Complex (event versioning) | Simpler (migrations) |
| **Learning curve** | Steep | Gentle |

### When to Use Event Sourcing

| Scenario | Event Sourcing? | Why |
|----------|----------------|-----|
| **Financial systems** | Yes | Audit requirements, dispute resolution |
| **Healthcare** | Yes | Medical history is immutable |
| **Collaborative editing** | Yes | Track all changes, conflict resolution |
| **Simple CRUD app** | No | Overkill, adds complexity |
| **Gaming (player actions)** | Yes | Replay, anti-cheat, debugging |
| **IoT sensor data** | Maybe | Time-series databases may be better |
| **E-commerce orders** | Yes | Order history, status tracking |

### Projection Strategy Tradeoffs

| Strategy | Consistency | Performance | Complexity |
|----------|-------------|-------------|------------|
| **Synchronous** | Strong | Lower | Lower |
| **Async (same process)** | Eventual (ms) | Higher | Medium |
| **Async (separate process)** | Eventual (seconds) | Highest | Higher |

---

## 📝 Summary

Event sourcing stores state as a sequence of immutable events rather than current state. This provides complete audit trails, temporal queries, and debugging capabilities at the cost of increased complexity.

**Key concepts:**

1. **Events are immutable facts**: Never modify events; add compensating events to fix mistakes

2. **Aggregates enforce business rules**: Domain objects validate commands and produce events

3. **Projections build read models**: Optimized views derived from events

4. **Snapshots improve performance**: Cache state to avoid replaying entire history

5. **Schema evolution is critical**: Plan for event versioning from the start

**When to use:**
- Audit requirements are non-negotiable
- Need to answer "what was the state at time T?"
- Complex domain with business rules that change
- Event-driven architecture is natural fit

**When to avoid:**
- Simple CRUD applications
- Team inexperienced with pattern
- No audit/temporal requirements
- High write volume with simple state

---

## ❓ Questions to Think About

### 1. A customer disputes a transaction from 6 months ago. With event sourcing, how do you investigate and potentially reverse it?

**Answer:** Event sourcing makes this straightforward:

1. **Investigate**: Query events for the customer's account around that date. You see exactly what happened, when, and what the state was before/after.

2. **Reconstruct state**: Replay events up to the disputed transaction to see the exact balance before.

3. **Verify**: Compare with customer's claim. The event log is authoritative.

4. **Reverse if needed**: Don't modify the event. Add a compensating event:
```go
account.RaiseEvent("TransactionReversed", TransactionReversedEvent{
    OriginalEventID: "evt-123",
    Amount:          500,
    Reason:          "Customer dispute resolved in favor of customer",
    AuthorizedBy:    "supervisor-456",
})
```

5. **Audit trail preserved**: Both the original transaction and reversal are in the log.

### 2. Your event store has 100 million events. Loading an aggregate with 50,000 events takes 30 seconds. How do you fix this?

**Answer:** Multiple strategies:

1. **Snapshots**: Save aggregate state every N events (e.g., every 100)
```go
// Load: snapshot (version 49,900) + 100 events = fast
```

2. **Aggregate design review**: If an aggregate has 50,000 events, it might be too large. Split it:
   - Instead of one "Order" with 50K events
   - Use "OrderHeader" + "OrderItems" + "OrderPayments"

3. **Event archival**: Move old events to cold storage, keep recent events hot

4. **Projection for reads**: Use projections for queries; only load aggregates for writes

5. **Parallel loading**: Load events in batches, apply in parallel (if aggregate supports it)

### 3. You need to change the event schema MoneyDeposited now needs a "currency" field that wasn't there before. How do you handle this?

**Answer:** Event schema evolution strategies:

1. **Upcaster**: Transform old events when reading
```go
func upcastMoneyDeposited(event *Event) *Event {
    var data map[string]interface{}
    json.Unmarshal(event.Data, &data)

    if _, ok := data["currency"]; !ok {
        data["currency"] = "USD" // Default for old events
    }

    event.Data, _ = json.Marshal(data)
    return event
}
```

2. **New event type**: Create `MoneyDepositedV2` with currency, handle both in aggregate

3. **Optional fields**: Add currency as optional with default
```go
type MoneyDepositedEvent struct {
    Amount   int64  `json:"amount"`
    Currency string `json:"currency,omitempty"` // Empty = USD
}
```

4. **Event migration**: One-time job to rewrite all events with new schema (risky, breaks immutability)

Best practice: Use upcasters for backward-compatible changes, new event types for breaking changes.

### 4. Two users simultaneously try to withdraw money from the same account, and the total exceeds the balance. How does event sourcing handle this?

**Answer:** Optimistic concurrency control:

1. **Both load**: Both load aggregate at version 5 (balance $1000)
2. **Both validate**: Both see sufficient balance
3. **First wins**: First appends event with expectedVersion=5 → succeeds, version becomes 6
4. **Second fails**: Second appends with expectedVersion=5 → conflict error (current is 6)
5. **Second retries**: Reload aggregate (now $500), validate (fails: insufficient funds)

```go
func (r *Repository) Save(ctx context.Context, aggregate Aggregate) error {
    err := r.store.Append(ctx, aggregate.ID(), events, expectedVersion)
    if errors.Is(err, ErrConcurrencyConflict) {
        // Reload and retry
        return ErrRetryRequired
    }
    return err
}
```

This is exactly how event sourcing prevents race conditions without distributed locks.

### 5. You have 10 projections, and one is failing. Should you stop all event processing, or let the others continue?

**Answer:** It depends on the projection's criticality:

**Independent projections (recommended)**: Each projection tracks its own position. Failing projection doesn't block others.
```go
for _, projection := range projections {
    if err := projection.Handle(event); err != nil {
        log.Error("Projection %s failed: %v", projection.Name(), err)
        // Continue with others
    }
}
```

**Critical projection**: If a projection is critical (e.g., balance cache for withdrawals), failing it should:
- Alert immediately
- Potentially block writes until fixed
- Have a fallback (read from aggregate directly)

**Best practice**:
- Design projections to be independently rebuildable
- Monitor projection lag
- Implement dead letter queue for failed events per projection
- Have runbook for "rebuild projection from scratch"

### 6. Your event store is the source of truth, but you also need fast queries. How do you ensure projections are consistent?

**Answer:** Accept eventual consistency, design for it:

1. **Consistency window**: Projections are typically milliseconds behind
```go
// After write, tell client the consistency delay
w.Header().Set("X-Consistency-Delay", "50ms")
```

2. **Read-your-writes**: After a write, read from aggregate (not projection) if consistency matters
```go
if needsImmediateConsistency {
    return r.aggregate.Load(ctx, id)
}
return r.projection.Get(ctx, id)
```

3. **Version checking**: Include version in projection, client can request minimum version
```go
func (p *Projection) Get(ctx context.Context, id string, minVersion int64) (*Model, error) {
    model := p.cache[id]
    if model.Version < minVersion {
        // Wait or return stale with warning
    }
    return model, nil
}
```

4. **Synchronous projection for critical reads**: Process projection synchronously with write (slower but consistent)

### 7. A bug in your aggregate logic has been producing incorrect events for a week. How do you fix the corrupted data?

**Answer:** Options from least to most invasive:

1. **Compensating events**: Add events that correct the state
```go
account.RaiseEvent("BalanceCorrected", BalanceCorrectedEvent{
    OldBalance:   incorrectBalance,
    NewBalance:   correctBalance,
    Reason:       "Bug fix JIRA-1234",
    AuthorizedBy: "system-admin",
})
```

2. **Fix aggregate logic, rebuild projections**: Events stay, but projections rebuilt with correct logic

3. **Event surgery** (last resort): Actually modify/delete events
   - Breaks immutability guarantee
   - Requires careful audit trail
   - May break downstream systems expecting original events
   - Document heavily

4. **Stream replacement**: Create new stream with corrected events, deprecate old stream

Best practice: Design for compensating events from the start.

### 8. You're building a real-time dashboard that shows account activity. How do you make projections update within 100ms of events?

**Answer:** Real-time projection strategies:

1. **In-process async**: Projection runs in same process, updates immediately after event append
```go
func (r *Repository) Save(ctx context.Context, agg Aggregate) error {
    err := r.store.Append(ctx, agg.ID(), events, version)
    if err == nil {
        // Synchronously update critical projections
        for _, event := range events {
            r.projection.Handle(ctx, event)
        }
    }
    return err
}
```

2. **Dedicated projection worker**: Separate process polling or subscribing to event store
```go
events, _ := store.Subscribe(ctx, lastPosition)
for event := range events {
    projection.Handle(ctx, event)
    // Update position checkpoint
}
```

3. **Push via WebSocket**: After projection updates, push to connected clients
```go
func (p *Projection) Handle(event *Event) error {
    p.update(event)
    p.websocket.Broadcast(event.StreamID, p.Get(event.StreamID))
    return nil
}
```

4. **Hybrid**: Synchronous for critical projections, async for others

### 9. How do you test event-sourced systems effectively?

**Answer:** Testing strategies:

1. **Event-based tests**: Test aggregate produces correct events
```go
func TestDeposit(t *testing.T) {
    account := CreateBankAccount("acc-1", "user-1", "Test")
    account.Deposit(100, "test")

    events := account.UncommittedEvents()
    assert.Len(t, events, 2) // Created + Deposited
    assert.Equal(t, "MoneyDeposited", events[1].Type)
}
```

2. **State-based tests**: Test state after replaying events
```go
func TestBalanceCalculation(t *testing.T) {
    events := []*Event{
        {Type: "AccountCreated", Data: ...},
        {Type: "MoneyDeposited", Data: `{"amount": 100}`},
        {Type: "MoneyWithdrawn", Data: `{"amount": 30}`},
    }

    account := &BankAccount{}
    for _, e := range events {
        account.ApplyEvent(e)
    }

    assert.Equal(t, int64(70), account.Balance())
}
```

3. **Scenario tests**: Given-When-Then with events
```go
func TestCannotWithdrawMoreThanBalance(t *testing.T) {
    // Given
    account := replayEvents(
        AccountCreated{},
        MoneyDeposited{Amount: 100},
    )

    // When
    err := account.Withdraw(150, "test")

    // Then
    assert.ErrorContains(t, err, "insufficient funds")
    assert.Empty(t, account.UncommittedEvents())
}
```

4. **Projection tests**: Test projection output from events

### 10. Your company acquires another company with a different system. How do you migrate their data into your event-sourced system?

**Answer:** Migration strategies:

1. **Import as events**: Convert historical data to events
```go
// For each account in legacy system
legacyAccount := loadFromLegacy(id)

events := []*Event{
    NewEvent("AccountMigrated", AccountMigratedEvent{
        SourceSystem: "legacy-v1",
        OriginalID:   legacyAccount.ID,
        OwnerName:    legacyAccount.Name,
        Balance:      legacyAccount.Balance,
        MigratedAt:   time.Now(),
    }),
}

store.Append(ctx, newID, events, 0)
```

2. **Synthetic history**: Create events from transaction log
```go
for _, tx := range legacyTransactions {
    if tx.Amount > 0 {
        events = append(events, NewEvent("MoneyDeposited", ...))
    } else {
        events = append(events, NewEvent("MoneyWithdrawn", ...))
    }
}
```

3. **Snapshot import**: Import as snapshot, start fresh events
```go
snapshot := &Snapshot{
    AggregateID: newID,
    Version:     0, // No events yet
    State:       marshalLegacyState(legacyAccount),
}
```

4. **Parallel run**: Run both systems, sync events, verify consistency before cutover

Best practice: Always preserve the migration event with source system reference for audit.

---

**Next Module: [Module 20 - CQRS Pattern](/output/blogs/distributed-systems-course/20-cqrs-pattern.md)**

**Previous Module: [Module 18 - Message Queues](/output/blogs/distributed-systems-course/18-message-queues.md)**
