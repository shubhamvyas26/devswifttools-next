---
title: "Chapter 14: Go Context Package - Controlling Cancellation and Deadlines"
description: "Master Go's context package for cancellation, timeouts, and value propagation. Build responsive applications that handle interruptions gracefully."
topic: "golang"
category: "concurrency"
difficulty: "intermediate"
tags: ["golang", "context", "cancellation", "timeouts", "concurrency"]
date: "2024-01-28"
author: "DevSwiftTools Team"
readtime: "28"
---

# Chapter 14: Go Context Package - Controlling Cancellation and Deadlines

---

## Introduction

A user sends a request to your API. Your service calls a database, which calls another service, which calls another. Somewhere deep in this chain, something hangs. The user gave up and closed their browser 30 seconds ago. But your services keep working, waiting, consuming resources for a response nobody wants.

Without context, there's no way to tell downstream operations "stop, nobody cares anymore." They run until completion or timeout, wasting resources and potentially causing cascading failures.

The `context` package solves this problem. It provides a standard way to carry cancellation signals, deadlines, and request-scoped values across API boundaries.

**Why context is essential:**

- **Cancellation propagation**: Signal all operations to stop
- **Deadline enforcement**: Time limits that flow through the stack
- **Request tracing**: Carry request IDs through service calls
- **Resource cleanup**: Release resources when no longer needed
- **Graceful degradation**: Fail fast when downstream is slow

---

## Core Concepts

![Go blog diagram 1](/diagrams/go-blogs/context-package/diagram-01.png)

### The Problem Without Context

Consider a request that triggers multiple operations:

```go
func HandleRequest(userID int) {
    user := fetchUser(userID)           // Takes 100ms
    orders := fetchOrders(userID)       // Takes 200ms
    recommendations := getRecommendations(userID)  // Takes 500ms
    renderPage(user, orders, recommendations)
}
```

If the user's browser disconnects after 50ms, all three operations still run. Without context, there's no mechanism to:
- Know the request was cancelled
- Stop the database queries
- Cancel the recommendation service call

### What Context Provides

Context answers three questions:
1. **When should this operation stop?** (cancellation)
2. **What deadline is this operation working against?** (deadline)
3. **What request-specific data should be available?** (values)

### The Radio Broadcast Analogy

Think of context as a radio broadcast to all workers on a construction site:

- The foreman announces "stop work" (cancellation)
- Everyone with a radio hears it instantly
- Each worker checks their radio periodically
- When they hear "stop," they clean up and quit

Without the radio, the foreman would need to run to each worker individually. Some might never get the message.

---

## Detailed Explanation: Creating Contexts

![Go blog diagram 2](/diagrams/go-blogs/context-package/diagram-02.png)

### Root Contexts

Every context chain starts from a root:

```go
// context.Background(): The root for main, init, tests
ctx := context.Background()

// context.TODO(): Placeholder when unsure what context to use
ctx := context.TODO()
```

`Background()` is the typical starting point. `TODO()` is a placeholder signaling "I know I need context here, but I haven't figured out which one yet."

### Context with Cancellation

```go
// Filename: context_cancel.go
package main

import (
    "context"
    "fmt"
    "time"
)

func worker(ctx context.Context, name string) {
    for {
        select {
        case <-ctx.Done():
            fmt.Printf("%s: cancelled, stopping\n", name)
            return
        default:
            fmt.Printf("%s: working...\n", name)
            time.Sleep(500 * time.Millisecond)
        }
    }
}

func main() {
    // Create cancellable context
    ctx, cancel := context.WithCancel(context.Background())

    go worker(ctx, "Worker-1")
    go worker(ctx, "Worker-2")

    time.Sleep(2 * time.Second)

    fmt.Println("Main: cancelling workers")
    cancel()  // Signal all workers to stop

    time.Sleep(time.Second)
}
```

**Key points:**
- `WithCancel` returns context and cancel function
- Calling `cancel()` signals all operations using this context
- Check `ctx.Done()` channel to detect cancellation

### Context with Timeout

```go
// Filename: context_timeout.go
package main

import (
    "context"
    "fmt"
    "time"
)

func slowOperation(ctx context.Context) error {
    select {
    case <-time.After(5 * time.Second):
        return nil  // Operation completed
    case <-ctx.Done():
        return ctx.Err()  // Cancelled or timed out
    }
}

func main() {
    // Context that cancels after 2 seconds
    ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
    defer cancel()  // Always call cancel!

    fmt.Println("Starting slow operation...")
    err := slowOperation(ctx)

    if err != nil {
        fmt.Println("Operation failed:", err)
    } else {
        fmt.Println("Operation succeeded")
    }
}
```

**Output:**
```
Starting slow operation...
Operation failed: context deadline exceeded
```

### Context with Deadline

```go
// Filename: context_deadline.go
package main

import (
    "context"
    "fmt"
    "time"
)

func main() {
    // Set absolute deadline
    deadline := time.Now().Add(3 * time.Second)
    ctx, cancel := context.WithDeadline(context.Background(), deadline)
    defer cancel()

    // Check the deadline
    if d, ok := ctx.Deadline(); ok {
        fmt.Printf("Deadline: %v\n", d)
        fmt.Printf("Time until: %v\n", time.Until(d))
    }

    // Wait for deadline
    <-ctx.Done()
    fmt.Println("Deadline reached:", ctx.Err())
}
```

### Timeout vs Deadline

| WithTimeout | WithDeadline |
|-------------|--------------|
| Relative duration | Absolute time |
| `2 * time.Second` from now | `time.Date(2024, 1, 28, 12, 0, 0, 0, time.UTC)` |
| Common for single operations | Useful when coordinating multiple operations |

---

## Detailed Explanation: Context Values

![Go blog diagram 3](/diagrams/go-blogs/context-package/diagram-03.png)

### Carrying Request-Scoped Data

Context can carry request-scoped values—data that should be available throughout a request's lifecycle.

```go
// Filename: context_values.go
package main

import (
    "context"
    "fmt"
)

// Define custom key types to avoid collisions
type contextKey string

const (
    requestIDKey contextKey = "requestID"
    userIDKey    contextKey = "userID"
)

func handleRequest(ctx context.Context) {
    requestID := ctx.Value(requestIDKey)
    userID := ctx.Value(userIDKey)

    fmt.Printf("Request %v for user %v\n", requestID, userID)
    processData(ctx)
}

func processData(ctx context.Context) {
    requestID := ctx.Value(requestIDKey)
    fmt.Printf("Processing data for request %v\n", requestID)
}

func main() {
    ctx := context.Background()
    ctx = context.WithValue(ctx, requestIDKey, "req-12345")
    ctx = context.WithValue(ctx, userIDKey, 42)

    handleRequest(ctx)
}
```

### Context Values Guidelines

**Use context values for:**
- Request IDs for tracing
- Authentication tokens
- Trace/span IDs

**Do NOT use for:**
- Function parameters (pass explicitly)
- Replacing dependency injection
- Mutable state (context is immutable)

```go
// WRONG: Using context for function parameters
ctx = context.WithValue(ctx, "username", "alice")
ctx = context.WithValue(ctx, "password", "secret")  // Never!

// RIGHT: Only request-scoped metadata
ctx = context.WithValue(ctx, requestIDKey, uuid.New().String())
ctx = context.WithValue(ctx, traceIDKey, span.TraceID())
```

---

## Practical Application: HTTP Handler

```go
// Filename: http_context.go
package main

import (
    "context"
    "fmt"
    "net/http"
    "time"
)

func fetchFromDB(ctx context.Context) (string, error) {
    select {
    case <-time.After(2 * time.Second):
        return "db data", nil
    case <-ctx.Done():
        return "", ctx.Err()
    }
}

func fetchFromAPI(ctx context.Context) (string, error) {
    select {
    case <-time.After(1 * time.Second):
        return "api data", nil
    case <-ctx.Done():
        return "", ctx.Err()
    }
}

func handler(w http.ResponseWriter, r *http.Request) {
    // Request context is cancelled when client disconnects
    ctx := r.Context()

    // Add timeout
    ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
    defer cancel()

    // Parallel operations
    type result struct {
        data string
        err  error
    }

    dbCh := make(chan result, 1)
    apiCh := make(chan result, 1)

    go func() {
        data, err := fetchFromDB(ctx)
        dbCh <- result{data, err}
    }()

    go func() {
        data, err := fetchFromAPI(ctx)
        apiCh <- result{data, err}
    }()

    var dbRes, apiRes result

    for i := 0; i < 2; i++ {
        select {
        case dbRes = <-dbCh:
        case apiRes = <-apiCh:
        case <-ctx.Done():
            http.Error(w, "Request timeout", http.StatusGatewayTimeout)
            return
        }
    }

    if dbRes.err != nil || apiRes.err != nil {
        http.Error(w, "Internal error", http.StatusInternalServerError)
        return
    }

    fmt.Fprintf(w, "DB: %s, API: %s", dbRes.data, apiRes.data)
}
```

---

## Best Practices

![Go blog diagram 4](/diagrams/go-blogs/context-package/diagram-04.png)

### Always Pass Context First

```go
// CORRECT: Context is first parameter
func FetchUser(ctx context.Context, id int) (*User, error)

// WRONG: Context buried in parameters
func FetchUser(id int, ctx context.Context) (*User, error)
```

### Always Call Cancel

```go
ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
defer cancel()  // Resources released even on early return
```

Even if the operation completes before timeout, calling `cancel()` releases resources associated with the context.

### Check Done in Loops

```go
func process(ctx context.Context, items []Item) error {
    for _, item := range items {
        select {
        case <-ctx.Done():
            return ctx.Err()
        default:
        }

        if err := processItem(item); err != nil {
            return err
        }
    }
    return nil
}
```

### Don't Store Context in Structs

```go
// WRONG: Context stored in struct
type Service struct {
    ctx context.Context  // Don't do this!
}

// RIGHT: Pass context to methods
type Service struct{}

func (s *Service) Process(ctx context.Context) error {
    // Use ctx here
}
```

### Derive from Parent Context

```go
// WRONG: Breaks cancellation chain
func handler(ctx context.Context) {
    newCtx := context.Background()  // Parent cancellation ignored!
    downstream(newCtx)
}

// RIGHT: Derive from parent
func handler(ctx context.Context) {
    childCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
    defer cancel()
    downstream(childCtx)
}
```

---

## Common Mistakes

### Mistake 1: Ignoring Context in Long Operations

```go
// WRONG: Doesn't respect cancellation
func longOperation(ctx context.Context) {
    time.Sleep(10 * time.Second)  // Ignores cancellation!
}

// RIGHT: Checks context
func longOperation(ctx context.Context) error {
    select {
    case <-time.After(10 * time.Second):
        return nil
    case <-ctx.Done():
        return ctx.Err()
    }
}
```

### Mistake 2: Not Propagating Context

```go
// WRONG: Creates new background context
func handler(ctx context.Context) {
    fetchData(context.Background())  // Lost cancellation!
}

// RIGHT: Pass received context
func handler(ctx context.Context) {
    fetchData(ctx)
}
```

---

## Context Decision Guide

| Function | When to Use |
|----------|-------------|
| `Background()` | Root: main, init, tests |
| `TODO()` | Placeholder during refactoring |
| `WithCancel()` | Manual cancellation control |
| `WithTimeout()` | Relative time limit |
| `WithDeadline()` | Absolute time limit |
| `WithValue()` | Request-scoped metadata (sparingly) |

---

## Summary

**Key takeaways from this chapter:**

- **Context enables cancellation**: Signal operations to stop

- **Timeout/deadline limits duration**: Prevent runaway operations

- **Values carry metadata**: Request IDs, trace context

- **Always propagate context**: Don't break the chain

- **Always call cancel**: Even if operation completes early

- **Check Done regularly**: In loops and long operations

- **Pass context first**: Conventional parameter ordering

---

## Interview Questions

1. What problems does the context package solve?

2. Explain the difference between context.Background() and context.TODO().

3. When would you use WithTimeout vs WithDeadline?

4. What happens if you don't call the cancel function returned by WithCancel?

5. Explain why you shouldn't store context in a struct.

6. What should and shouldn't be stored in context values?

7. How does context cancellation propagate through derived contexts?

8. Write a function that respects context cancellation in a long-running loop.

9. How does http.Request provide context? What triggers its cancellation?

10. Explain the conventional parameter ordering for functions accepting context.

11. What does ctx.Err() return? What are the possible values?

12. How would you implement a timeout for multiple parallel operations?

13. Why should you derive child contexts from parent contexts rather than creating new Background contexts?

14. Describe a scenario where context value propagation is appropriate.

15. How does context integrate with goroutine leak prevention?
