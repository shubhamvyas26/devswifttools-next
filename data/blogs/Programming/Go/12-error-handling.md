---
title: "Chapter 12: Go Error Handling - From Basics to Production-Grade Patterns"
description: "Master Go error handling with custom errors, wrapping, sentinel errors, and error inspection. Write code that fails gracefully and debugs easily."
topic: "golang"
category: "best-practices"
difficulty: "intermediate"
tags: ["golang", "error-handling", "best-practices", "debugging"]
date: "2024-01-26"
author: "DevSwiftTools Team"
readtime: "28"
---

# Chapter 12: Go Error Handling - From Basics to Production-Grade Patterns

---

## Introduction

Your service returns "something went wrong" to users. You check the logs. They say "error occurred." Which error? Where? Why? You spend hours adding log statements, redeploying, and guessing.

This happens when error handling is an afterthought. You catch errors, sure but you don't provide context. You don't distinguish recoverable from fatal. You don't help the next developer (or your future self) understand what went wrong.

Go's explicit error handling looks verbose at first glance. Every function that can fail returns an error, and you must check it. But this explicitness is a feature, not a bug. It forces you to think about failure modes. Done right, errors become a debugging roadmap, not a mystery.

**Why Go handles errors differently:**

- **Explicit over implicit**: No hidden exception flows
- **Errors are values**: Inspect, wrap, compare them
- **Caller decides**: Each layer chooses how to handle
- **No surprises**: You see which functions can fail

---

## Core Concepts

![Go blog diagram 1](/diagrams/go-blogs/error-handling/diagram-01.png)

### The Exception Problem

Many languages use exceptions. Code throws; something catches maybe. The problem? You can't see which functions might fail by looking at signatures.

```python
# Python: Which calls might raise exceptions?
def process_order(order):
    user = get_user(order.user_id)    # Might throw?
    items = validate_items(order)      # Might throw?
    payment = charge_card(order.total) # Might throw?
    return create_order(user, items)   # Might throw?
```

Exceptions can fly past multiple layers before someone catches them or doesn't. This implicit flow makes reasoning about failure difficult.

### Go's Explicit Approach

In Go, failures are explicit:

```go
// Go: Clearly shows what can fail
func ProcessOrder(order Order) (*Result, error) {
    user, err := GetUser(order.UserID)  // Can fail
    if err != nil {
        return nil, fmt.Errorf("getting user: %w", err)
    }

    items, err := ValidateItems(order)  // Can fail
    if err != nil {
        return nil, fmt.Errorf("validating items: %w", err)
    }

    // ... continue with handling
}
```

Every potential failure is visible. Every failure is handled explicitly. No surprises.

### The Package Delivery Analogy

Think of error handling like package delivery:

- When you send a package, you get tracking updates at each step
- At each transfer point, the carrier reports status
- If something goes wrong, you know exactly where and why
- "Lost in transit" isn't acceptable you want specifics

Go errors work the same way. Each function reports what happened. You decide how to handle it. Context accumulates as errors propagate.

---

## Detailed Explanation: The Error Interface

### The Simplest Interface

Go's error type is remarkably simple:

```go
type error interface {
    Error() string
}
```

One method. Return a string describing what went wrong. Any type implementing this method can be used as an error.

### Creating Basic Errors

```go
// Filename: basic_errors.go
package main

import (
    "errors"
    "fmt"
)

func divide(a, b float64) (float64, error) {
    if b == 0 {
        return 0, errors.New("division by zero")
    }
    return a / b, nil
}

func main() {
    result, err := divide(10, 0)
    if err != nil {
        fmt.Println("Error:", err)
        return
    }
    fmt.Println("Result:", result)
}
```

### The Standard Pattern

```go
result, err := someFunction()
if err != nil {
    // Handle error
    return err  // or wrap, or log, or recover
}
// Use result
```

This pattern appears thousands of times in Go code. It's explicit, clear, and forces you to think about failure.

---

## Detailed Explanation: Custom Error Types

### Why Custom Errors?

Basic errors are just strings. Sometimes you need structured information:
- Error codes for API responses
- Field names for validation errors
- Line numbers for parsing errors

### Creating Custom Errors

```go
// Filename: custom_errors.go
package main

import "fmt"

// ValidationError provides field-level error details
type ValidationError struct {
    Field   string
    Message string
}

func (e *ValidationError) Error() string {
    return fmt.Sprintf("validation error on %s: %s", e.Field, e.Message)
}

// ParseError includes position information
type ParseError struct {
    Line   int
    Column int
    Reason string
}

func (e *ParseError) Error() string {
    return fmt.Sprintf("parse error at %d:%d: %s", e.Line, e.Column, e.Reason)
}

func validateEmail(email string) error {
    if len(email) == 0 {
        return &ValidationError{
            Field:   "email",
            Message: "cannot be empty",
        }
    }
    return nil
}

func main() {
    err := validateEmail("")
    if err != nil {
        fmt.Println(err)

        // Type assertion to access structured data
        if ve, ok := err.(*ValidationError); ok {
            fmt.Printf("Failed field: %s\n", ve.Field)
        }
    }
}
```

### When to Use Custom Errors

- API consumers need machine-readable error codes
- You need to check error types programmatically
- Errors carry context beyond a simple message

---

## Detailed Explanation: Error Wrapping

![Go blog diagram 2](/diagrams/go-blogs/error-handling/diagram-02.png)

### Adding Context

As errors propagate up the call stack, add context at each layer:

```go
// Filename: error_wrapping.go
package main

import (
    "errors"
    "fmt"
    "os"
)

func readConfig(path string) ([]byte, error) {
    data, err := os.ReadFile(path)
    if err != nil {
        // Wrap with context using %w
        return nil, fmt.Errorf("reading config file: %w", err)
    }
    return data, nil
}

func loadSettings() error {
    _, err := readConfig("/etc/app/config.yaml")
    if err != nil {
        // Add another layer of context
        return fmt.Errorf("loading settings: %w", err)
    }
    return nil
}

func initApp() error {
    if err := loadSettings(); err != nil {
        return fmt.Errorf("initializing app: %w", err)
    }
    return nil
}

func main() {
    err := initApp()
    if err != nil {
        fmt.Println("Error:", err)
        // Output: Error: initializing app: loading settings: reading config file: open /etc/app/config.yaml: no such file or directory

        // Can still check the original error
        if errors.Is(err, os.ErrNotExist) {
            fmt.Println("The config file doesn't exist")
        }
    }
}
```

### The %w Verb

The `%w` verb in `fmt.Errorf` wraps the error, preserving the chain:

```go
// %v: Includes error message but breaks the chain
return fmt.Errorf("failed: %v", err)  // Can't use errors.Is/As

// %w: Wraps error, preserves chain
return fmt.Errorf("failed: %w", err)  // errors.Is/As work
```

---

## Detailed Explanation: Error Inspection

### errors.Is: Checking Error Identity

`errors.Is` checks if an error (or any error in its chain) matches a target:

```go
// Filename: errors_is.go
package main

import (
    "errors"
    "fmt"
    "os"
)

var ErrNotFound = errors.New("not found")

func findUser(id int) error {
    // Wrapped error
    return fmt.Errorf("user %d: %w", id, ErrNotFound)
}

func main() {
    err := findUser(123)

    // Checks entire chain
    if errors.Is(err, ErrNotFound) {
        fmt.Println("User not found")
    }

    // Also works with standard library errors
    err2 := fmt.Errorf("operation failed: %w", os.ErrPermission)
    if errors.Is(err2, os.ErrPermission) {
        fmt.Println("Permission denied")
    }
}
```

### errors.As: Extracting Error Types

`errors.As` extracts a specific error type from the chain:

```go
// Filename: errors_as.go
package main

import (
    "errors"
    "fmt"
)

type NetworkError struct {
    Operation string
    Err       error
}

func (e *NetworkError) Error() string {
    return fmt.Sprintf("network error during %s: %v", e.Operation, e.Err)
}

func (e *NetworkError) Unwrap() error {
    return e.Err
}

func fetchData() error {
    return &NetworkError{
        Operation: "GET /api/users",
        Err:       errors.New("connection refused"),
    }
}

func main() {
    err := fetchData()

    // Extract the specific error type
    var netErr *NetworkError
    if errors.As(err, &netErr) {
        fmt.Printf("Failed operation: %s\n", netErr.Operation)
        fmt.Printf("Underlying error: %v\n", netErr.Err)
    }
}
```

---

## Detailed Explanation: Sentinel Errors

### What Are Sentinel Errors?

Sentinel errors are predefined error values representing specific conditions:

```go
// Filename: sentinel_errors.go
package main

import (
    "errors"
    "fmt"
)

// Package-level sentinel errors
var (
    ErrNotFound     = errors.New("not found")
    ErrUnauthorized = errors.New("unauthorized")
    ErrInvalidInput = errors.New("invalid input")
)

type UserRepository struct {
    users map[int]string
}

func (r *UserRepository) Get(id int) (string, error) {
    user, exists := r.users[id]
    if !exists {
        return "", ErrNotFound
    }
    return user, nil
}

func main() {
    repo := &UserRepository{
        users: map[int]string{1: "Alice", 2: "Bob"},
    }

    _, err := repo.Get(999)

    switch {
    case errors.Is(err, ErrNotFound):
        fmt.Println("User not found - return 404")
    case errors.Is(err, ErrUnauthorized):
        fmt.Println("Not authorized - return 401")
    case err != nil:
        fmt.Println("Unknown error:", err)
    }
}
```

### Sentinel Error Guidelines

- Use sparingly for truly common conditions
- Name with `Err` prefix: `ErrNotFound`, `ErrTimeout`
- Don't compare error strings; use `errors.Is`

---

## Best Practices

### The Error Handling Pyramid

1. **Return early**: Check and handle errors immediately
2. **Add context**: Wrap with relevant information
3. **Don't log and return**: Choose one
4. **Handle at the right level**: Not too early, not too late

### Pattern: Early Return

```go
func processData(data []byte) error {
    if len(data) == 0 {
        return errors.New("empty data")
    }

    parsed, err := parse(data)
    if err != nil {
        return fmt.Errorf("parsing: %w", err)
    }

    if err := validate(parsed); err != nil {
        return fmt.Errorf("validation: %w", err)
    }

    if err := save(parsed); err != nil {
        return fmt.Errorf("saving: %w", err)
    }

    return nil
}
```

### Pattern: Error Handler

```go
func handleErrors(err error) {
    if err == nil {
        return
    }

    var netErr *NetworkError
    var valErr *ValidationError

    switch {
    case errors.As(err, &netErr):
        logNetworkError(netErr)
        scheduleRetry()
    case errors.As(err, &valErr):
        sendUserFeedback(valErr)
    default:
        logUnknownError(err)
        alertOncall()
    }
}
```

---

![Go blog diagram 3](/diagrams/go-blogs/error-handling/diagram-03.png)

## Common Mistakes

### Mistake 1: Ignoring Errors

```go
// DANGEROUS: Silently ignores error
result, _ := someFunction()

// CORRECT: Always handle
result, err := someFunction()
if err != nil {
    return fmt.Errorf("calling someFunction: %w", err)
}
```

### Mistake 2: Losing the Error Chain

```go
// BROKEN: %v doesn't preserve chain
return fmt.Errorf("failed: %v", err)

// CORRECT: %w wraps and preserves
return fmt.Errorf("failed: %w", err)
```

### Mistake 3: Checking Error Strings

```go
// FRAGILE: Breaks on message changes
if err.Error() == "not found" {
    // ...
}

// ROBUST: Use sentinel or type checking
if errors.Is(err, ErrNotFound) {
    // ...
}
```

### Mistake 4: Panicking for Expected Errors

```go
// WRONG: Panic for business logic
if user == nil {
    panic("user not found")
}

// CORRECT: Return error
if user == nil {
    return nil, ErrNotFound
}
```

---

## Summary

**Key takeaways from this chapter:**

- **Errors are values**: The error interface is just one method

- **Check errors explicitly**: The `if err != nil` pattern is intentional

- **Wrap with context**: Use `%w` to preserve the error chain

- **Use errors.Is for matching**: Works through wrapped layers

- **Use errors.As for extraction**: Get structured error data

- **Sentinel errors for known conditions**: `ErrNotFound`, `ErrTimeout`

- **Don't ignore errors**: Handle or return them

---

## Interview Questions

1. Why does Go use explicit error returns instead of exceptions?

2. Explain the error interface. How would you implement a custom error type?

3. What's the difference between `%v` and `%w` in `fmt.Errorf`?

4. Explain `errors.Is` and `errors.As`. When would you use each?

5. What is a sentinel error? When should you define one?

6. A colleague writes `result, _ := someFunc()`. What's wrong with this?

7. How does error wrapping help with debugging production issues?

8. When should you log an error vs return it? Can you do both?

9. Explain the Unwrap method. When do you need to implement it?

10. How would you handle errors differently in a library vs an application?

11. What makes a good error message? What should it include?

12. When would you use panic vs returning an error?

13. How do you test error handling code?

14. Describe a multi-error accumulation pattern for batch operations.

15. How does Go 1.20's `errors.Join` change error handling patterns?
