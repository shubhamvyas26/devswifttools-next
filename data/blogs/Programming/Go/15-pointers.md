---
title: "Chapter 15: Go Pointers - When, Why, and How to Use Them"
description: "Understand Go pointers from the ground up. Learn when to use *string, performance implications, and avoid common pointer mistakes."
topic: "golang"
category: "fundamentals"
difficulty: "intermediate"
tags: ["golang", "pointers", "memory", "performance", "best-practices"]
date: "2024-01-29"
author: "DevSwiftTools Team"
readtime: "28"
---

# Chapter 15: Go Pointers - When, Why, and How to Use Them

---

## Introduction

You write a function to update a user's name. You call it. You print the user. The name is unchanged. You stare at the code. The logic is correct. The function runs. But the change doesn't stick.

This is the classic "pass by value" confusion. Go copies values when passing to functions. Your function updated a copy, not the original. The original never knew.

Understanding pointers is understanding *when you want the original* and *when a copy is fine*. It's about control: who owns the data, and who can modify it.

**Why pointer knowledge is essential:**

- **Modifying data**: Change the original, not a copy
- **Efficiency**: Avoid copying large structures
- **Optional fields**: Distinguish "not set" from "empty value"
- **Memory management**: Understand stack vs heap allocation
- **API design**: Signal intent through parameter types

---

## Core Concepts

![Go blog diagram 1](/diagrams/go-blogs/pointers/diagram-01.png)

### What Is a Pointer?

A pointer is a variable that stores the memory address of another variable. Instead of holding a value directly, it holds the *location* where a value lives.

```go
name := "Alice"    // name holds "Alice"
ptr := &name       // ptr holds the address of name

fmt.Println(name)  // "Alice"
fmt.Println(ptr)   // 0x14000102050 (memory address)
fmt.Println(*ptr)  // "Alice" (value at that address)
```

**Key operators:**
- `&` (address-of): Gets the memory address of a variable
- `*` (dereference): Gets the value at a memory address

### The Home Address Analogy

When you give someone your home address instead of a photo of your house, they can visit and make changes. If you give them just a photo (a copy), they can look but can't change your actual house.

- **Pointer**: Like giving your address—changes affect the real thing
- **Value**: Like giving a photo—changes only affect the copy

---

## Detailed Explanation: Pass by Value

### Go's Default Behavior

Go passes everything by value. When you call a function with a variable, the function receives a *copy*.

```go
// Filename: pass_by_value.go
package main

import "fmt"

type User struct {
    Name  string
    Email string
}

// This receives a COPY of the user
func updateNameValue(u User, newName string) {
    u.Name = newName
    fmt.Println("Inside function:", u.Name)
}

func main() {
    user := User{Name: "Alice", Email: "alice@example.com"}

    updateNameValue(user, "Bob")

    // Original UNCHANGED!
    fmt.Println("After function:", user.Name)
}
```

**Output:**
```
Inside function: Bob
After function: Alice
```

The function modified its copy. The original `user` was never touched.

---

## Detailed Explanation: Pass by Pointer

![Go blog diagram 2](/diagrams/go-blogs/pointers/diagram-02.png)

### Modifying the Original

To modify the original, pass a pointer:

```go
// Filename: pass_by_pointer.go
package main

import "fmt"

type User struct {
    Name  string
    Email string
}

// This receives a pointer to the user
func updateNamePointer(u *User, newName string) {
    u.Name = newName  // Go automatically dereferences for struct fields
    fmt.Println("Inside function:", u.Name)
}

func main() {
    user := User{Name: "Alice", Email: "alice@example.com"}

    updateNamePointer(&user, "Bob")

    // Original CHANGED!
    fmt.Println("After function:", user.Name)
}
```

**Output:**
```
Inside function: Bob
After function: Bob
```

The function received a pointer to the original user. Modifications affected the real struct.

### Automatic Dereferencing

Go automatically dereferences pointers for struct fields:

```go
u.Name = newName     // Automatic
(*u).Name = newName  // Explicit (same thing)
```

Both lines do the same thing. Go's automatic dereferencing makes pointer syntax cleaner.

---

## The *string Question

![Go blog diagram 3](/diagrams/go-blogs/pointers/diagram-03.png)

### When Pointer Types Make Sense

One common confusion: when should a field be `*string` instead of `string`?

**The problem with plain strings:**

```go
type Config struct {
    Host    string
    Timeout string  // Is "" intentional or not set?
}

cfg := Config{Host: "localhost"}
// cfg.Timeout is "" - is that "use default" or "disable timeout"?
```

**The solution with pointer strings:**

```go
type Config struct {
    Host    string
    Timeout *string  // nil = not set, "" = explicitly empty
}

cfg := Config{Host: "localhost"}
if cfg.Timeout == nil {
    fmt.Println("Timeout not set, use default")
} else if *cfg.Timeout == "" {
    fmt.Println("Timeout explicitly disabled")
} else {
    fmt.Println("Timeout:", *cfg.Timeout)
}
```

### JSON with Optional Fields

```go
// Filename: json_optional.go
package main

import (
    "encoding/json"
    "fmt"
)

type User struct {
    Name     string  `json:"name"`
    Nickname *string `json:"nickname,omitempty"`  // Omitted if nil
    Age      *int    `json:"age,omitempty"`
}

func main() {
    // Without optional fields
    u1 := User{Name: "Alice"}
    data1, _ := json.Marshal(u1)
    fmt.Println(string(data1))  // {"name":"Alice"}

    // With optional fields
    nickname := "Ally"
    age := 30
    u2 := User{Name: "Alice", Nickname: &nickname, Age: &age}
    data2, _ := json.Marshal(u2)
    fmt.Println(string(data2))  // {"name":"Alice","nickname":"Ally","age":30}
}
```

---

## Performance Considerations

### Small Structs: Value Often Wins

For small structs, copying is cheap and cache-friendly:

```go
// Small struct (24 bytes on 64-bit)
type Point struct {
    X, Y, Z float64
}

// Value receiver: no indirection, cache-friendly
func (p Point) Distance() float64 {
    return p.X*p.X + p.Y*p.Y + p.Z*p.Z
}

// Pointer receiver: indirection, potential cache miss
func (p *Point) DistancePtr() float64 {
    return p.X*p.X + p.Y*p.Y + p.Z*p.Z
}
```

For structs under ~64 bytes, value receivers often perform better:
- No heap allocation
- No pointer dereferencing
- Better cache locality

### Large Structs: Pointer Avoids Copying

```go
// Large struct
type BigData struct {
    Records [1000]Record
    Index   map[string]int
}

// INEFFICIENT: Copies entire struct (~MB)
func ProcessValue(b BigData) { ... }

// EFFICIENT: Only copies 8 bytes (pointer)
func ProcessPointer(b *BigData) { ... }
```

### Decision Guide

| Scenario | Recommendation |
|----------|----------------|
| Modify original | Use pointer |
| Large struct (>64 bytes) | Use pointer |
| Optional field (nil matters) | Use pointer |
| Small struct, read-only | Use value |
| Primitives (int, bool) | Usually value |
| Slice, map, channel | Already reference types |

---

## Nil Pointer Danger

### The Panic

Dereferencing a nil pointer crashes your program:

```go
var u *User  // nil pointer

fmt.Println(u.Name)  // PANIC: nil pointer dereference
```

### Safe Access Patterns

```go
// Check before accessing
if u != nil {
    fmt.Println(u.Name)
}

// Getter method with nil check
func (u *User) GetName() string {
    if u == nil {
        return ""
    }
    return u.Name
}
```

---

## Pointer vs Value Receivers

### Choosing Receiver Type

```go
type Counter struct {
    count int
}

// Value receiver: doesn't modify original
func (c Counter) GetCount() int {
    return c.count
}

// Pointer receiver: modifies original
func (c *Counter) Increment() {
    c.count++
}
```

### Guidelines

1. **If any method needs pointer receiver, use pointer for all** (consistency)
2. **If method modifies receiver, use pointer**
3. **If struct is large, use pointer** (avoid copying)
4. **For small, immutable structs, value is fine**

---

## Escape Analysis

Go's compiler decides whether variables live on stack (fast) or heap (GC'd):

```go
// Returns pointer to local - escapes to heap
func createOnHeap() *User {
    u := User{Name: "Alice"}  // Escapes to heap
    return &u
}

// Returns value - stays on stack
func createOnStack() User {
    u := User{Name: "Bob"}  // Stays on stack
    return u
}
```

**Check with:**
```bash
go build -gcflags="-m" main.go
# Output: ./main.go:5:2: moved to heap: u
```

**Implications:**
- Heap allocation requires garbage collection
- Stack is faster (automatic cleanup)
- Returning pointers forces heap allocation

---

![Go blog diagram 4](/diagrams/go-blogs/pointers/diagram-04.png)

## Common Mistakes

### Mistake 1: Loop Variable Capture

```go
// WRONG: All pointers point to same memory
var users []*User
for _, u := range userList {
    users = append(users, &u)  // u is reused!
}

// RIGHT: Create local copy
var users []*User
for _, u := range userList {
    u := u  // Shadow with local copy
    users = append(users, &u)
}
```

### Mistake 2: Nil Pointer on Optional Field

```go
// DANGEROUS: Panics if Address is nil
func PrintCity(u *User) {
    fmt.Println(u.Address.City)
}

// SAFE: Check for nil
func PrintCity(u *User) {
    if u != nil && u.Address != nil {
        fmt.Println(u.Address.City)
    }
}
```

### Mistake 3: Pointer to Interface

```go
// WRONG: Interface already contains pointer
func process(r *io.Reader) { ... }

// RIGHT: Interface directly
func process(r io.Reader) { ... }
```

Interfaces have internal pointer semantics. Pointer-to-interface is rarely needed.

### Mistake 4: Unnecessary Pointer for Slices

```go
// WRONG: Slice header is already small
func processSlice(items *[]int) { ... }

// RIGHT: Pass slice directly
func processSlice(items []int) { ... }

// EXCEPTION: Need to grow slice in function
func appendItem(items *[]int, item int) {
    *items = append(*items, item)
}
```

---

## Summary

**Key takeaways from this chapter:**

- **Pointers store addresses**: `&` gets address, `*` dereferences

- **Go passes by value**: Functions get copies unless you use pointers

- **\*string distinguishes nil from empty**: Useful for optional fields

- **Small structs copy cheaply**: Pointers aren't always faster

- **Large structs should use pointers**: Avoid copying overhead

- **Nil pointers panic on dereference**: Always check before accessing

- **Consistency in receiver types**: Mix pointer/value receivers cautiously

- **Escape analysis determines allocation**: Returning pointers forces heap

---

## Interview Questions

1. What is a pointer? Explain the `&` and `*` operators.

2. Go is "pass by value." What does this mean? How do pointers change this?

3. When would you use `*string` instead of `string` for a struct field?

4. Explain the performance trade-offs between pointer and value receivers.

5. What happens when you dereference a nil pointer?

6. How does Go's escape analysis determine stack vs heap allocation?

7. Explain the loop variable capture bug with pointers.

8. Why should you not typically use `*[]int` or `*map[string]int`?

9. When would all methods on a type use pointer receivers?

10. What's wrong with `*io.Reader` as a function parameter?

11. How do you safely access a potentially nil pointer?

12. Explain why returning a pointer from a function causes heap allocation.

13. What's the typical size threshold for choosing pointer vs value receivers?

14. How does `omitempty` behave differently for pointers in JSON?

15. Design a struct where some fields should be pointers and explain why.
