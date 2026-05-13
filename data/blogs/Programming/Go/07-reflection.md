---
title: "Chapter 7: Go Reflection - When Your Code Needs to Examine Itself"
description: "Master Go reflection with the reflect package. Learn Type, Value, and practical use cases like JSON marshaling, ORM mapping, and validation."
topic: "golang"
category: "advanced"
difficulty: "advanced"
tags: ["golang", "reflection", "reflect-package", "metaprogramming"]
date: "2024-01-21"
author: "DevSwiftTools Team"
readtime: "30"
---

# Chapter 7: Go Reflection - When Your Code Needs to Examine Itself

---

## Introduction

You're building a JSON library. Users pass you arbitrary structs. You need to read their fields, check their types, convert values to JSON format. But at compile time, you don't know what structs users will create. The type isn't defined in your code.

Or you're building a validation framework. Users tag struct fields with rules like `validate:"required,min=5"`. You need to read those tags at runtime and enforce the rules. At compile time, you have no idea what fields or tags exist.

This is where **reflection** enters. It lets your code examine and manipulate itself at runtime—inspecting types, reading fields, invoking methods, all without knowing the concrete types in advance.

**Why reflection matters in real-world Go:**

- **Serialization libraries**: `encoding/json`, `encoding/xml` read struct fields dynamically
- **ORM frameworks**: Map database rows to struct fields automatically
- **Validation libraries**: Read tags and validate field values
- **Dependency injection**: Wire dependencies based on types
- **Testing utilities**: Compare complex structures, mock interfaces

Reflection is powerful but comes with costs. This chapter teaches you when and how to wield it effectively.

---

## Core Concepts

![Go blog diagram 1](/diagrams/go-blogs/reflection/diagram-01.png)

### The Static Typing Challenge

Go is statically typed. The compiler knows every type at compile time. This provides safety and performance but creates a challenge: how do you write code that handles *any* type?

Consider a print function that handles multiple types:

```go
func PrintAnything(v interface{}) {
    // What is v? An int? A string? A struct?
    // How many fields does it have? What are their names?
}
```

With `interface{}`, you can accept any value, but you can't *do* anything with it without knowing its type. Reflection bridges this gap.

### The Mirror Analogy

Think of reflection as looking in a mirror to examine yourself. Normally, you just act—you walk, talk, move. With a mirror, you can see what you look like, count your fingers, check your clothes. You gain self-awareness.

Reflection lets your code do the same. Instead of just working with values, it can step back and ask:
- "What type is this?"
- "What fields does this struct have?"
- "What methods can I call?"
- "What's the value of this field?"

### The Two Pillars: Type and Value

Everything in reflection revolves around two concepts:

**reflect.Type**: Describes *what kind of thing* something is
- Name, kind (struct, int, slice, etc.)
- For structs: field names, types, tags
- For functions: parameter and return types

**reflect.Value**: Represents *the actual data*
- The value contained in a variable
- Methods to read and (sometimes) modify the data

```go
import "reflect"

var x int = 42

t := reflect.TypeOf(x)   // Information about int type
v := reflect.ValueOf(x)  // The value 42

fmt.Println(t)           // int
fmt.Println(v)           // 42
```

---

## Detailed Explanation: reflect.TypeOf

![Go blog diagram 2](/diagrams/go-blogs/reflection/diagram-02.png)

### Basic Type Inspection

```go
// Filename: type_inspection.go
package main

import (
    "fmt"
    "reflect"
)

type Person struct {
    Name string
    Age  int
}

func main() {
    p := Person{Name: "Alice", Age: 30}

    t := reflect.TypeOf(p)

    fmt.Println("Type:", t)           // main.Person
    fmt.Println("Name:", t.Name())    // Person
    fmt.Println("Kind:", t.Kind())    // struct
    fmt.Println("Package:", t.PkgPath())  // main

    // Check the kind for conditional logic
    switch t.Kind() {
    case reflect.Struct:
        fmt.Println("It's a struct!")
    case reflect.Int:
        fmt.Println("It's an int!")
    }
}
```

### Kind vs Type

This distinction is crucial:

- **Type**: The specific named type (`main.Person`, `MyInt`)
- **Kind**: The underlying category (`struct`, `int`, `slice`)

```go
// Filename: kind_vs_type.go
package main

import (
    "fmt"
    "reflect"
)

type MyInt int
type MyString string

func main() {
    var a MyInt = 42
    var b MyString = "hello"
    var c int = 42
    var d []int = []int{1, 2, 3}

    // MyInt: Type is MyInt, Kind is int
    ta := reflect.TypeOf(a)
    fmt.Printf("MyInt:    Type=%v, Kind=%v\n", ta, ta.Kind())

    // MyString: Type is MyString, Kind is string
    tb := reflect.TypeOf(b)
    fmt.Printf("MyString: Type=%v, Kind=%v\n", tb, tb.Kind())

    // int: Type is int, Kind is int
    tc := reflect.TypeOf(c)
    fmt.Printf("int:      Type=%v, Kind=%v\n", tc, tc.Kind())

    // []int: Type is []int, Kind is slice
    td := reflect.TypeOf(d)
    fmt.Printf("[]int:    Type=%v, Kind=%v\n", td, td.Kind())
}
```

**Output:**
```
MyInt:    Type=main.MyInt, Kind=int
MyString: Type=main.MyString, Kind=string
int:      Type=int, Kind=int
[]int:    Type=[]int, Kind=slice
```

### Exploring Struct Fields

```go
// Filename: struct_fields.go
package main

import (
    "fmt"
    "reflect"
)

type User struct {
    ID       int    `json:"id" db:"user_id"`
    Name     string `json:"name" validate:"required,min=2"`
    Email    string `json:"email" validate:"required,email"`
    Password string `json:"-"` // Ignored in JSON
}

func main() {
    t := reflect.TypeOf(User{})

    fmt.Printf("Type: %s\n", t.Name())
    fmt.Printf("Number of fields: %d\n\n", t.NumField())

    for i := 0; i < t.NumField(); i++ {
        field := t.Field(i)

        fmt.Printf("Field %d: %s\n", i, field.Name)
        fmt.Printf("  Type:     %s\n", field.Type)
        fmt.Printf("  Kind:     %s\n", field.Type.Kind())
        fmt.Printf("  Tag:      %s\n", field.Tag)
        fmt.Printf("  json tag: %s\n", field.Tag.Get("json"))
        fmt.Printf("  validate: %s\n", field.Tag.Get("validate"))
        fmt.Println()
    }
}
```

**Output:**
```
Type: User
Number of fields: 4

Field 0: ID
  Type:     int
  Kind:     int
  Tag:      json:"id" db:"user_id"
  json tag: id
  validate:

Field 1: Name
  Type:     string
  Kind:     string
  Tag:      json:"name" validate:"required,min=2"
  json tag: name
  validate: required,min=2

...
```

---

## Detailed Explanation: reflect.ValueOf

![Go blog diagram 3](/diagrams/go-blogs/reflection/diagram-03.png)

### Reading Values

```go
// Filename: read_values.go
package main

import (
    "fmt"
    "reflect"
)

type Person struct {
    Name string
    Age  int
}

func main() {
    p := Person{Name: "Alice", Age: 30}

    v := reflect.ValueOf(p)

    fmt.Println("Value:", v)
    fmt.Println("Type:", v.Type())
    fmt.Println("Kind:", v.Kind())

    // Access field values
    for i := 0; i < v.NumField(); i++ {
        fieldValue := v.Field(i)
        fieldType := v.Type().Field(i)

        fmt.Printf("%s = %v\n", fieldType.Name, fieldValue)
    }

    // Access by name
    nameField := v.FieldByName("Name")
    fmt.Println("Name field:", nameField.String())

    ageField := v.FieldByName("Age")
    fmt.Println("Age field:", ageField.Int())
}
```

### Modifying Values

To modify values, you must:
1. Pass a pointer to `ValueOf`
2. Use `Elem()` to get the pointed-to value
3. Check `CanSet()` before setting

```go
// Filename: modify_values.go
package main

import (
    "fmt"
    "reflect"
)

type Config struct {
    Host string
    Port int
}

func main() {
    cfg := Config{Host: "localhost", Port: 8080}
    fmt.Println("Before:", cfg)

    // Must use pointer to modify
    v := reflect.ValueOf(&cfg).Elem()

    // Check if we can modify
    fmt.Println("CanSet:", v.CanSet())

    // Modify fields
    hostField := v.FieldByName("Host")
    if hostField.CanSet() {
        hostField.SetString("production.example.com")
    }

    portField := v.FieldByName("Port")
    if portField.CanSet() {
        portField.SetInt(443)
    }

    fmt.Println("After:", cfg)
}
```

**Output:**
```
Before: {localhost 8080}
CanSet: true
After: {production.example.com 443}
```

### Why Elem() Is Required

`reflect.ValueOf(&cfg)` gives you a Value representing the *pointer*, not the *struct*. `Elem()` dereferences the pointer to get the struct value.

```go
ptr := reflect.ValueOf(&cfg)  // Value holding *Config
elem := ptr.Elem()            // Value holding Config (addressable)

// Without Elem():
// ptr.FieldByName("Host") would panic - pointers don't have fields
```

---

## Practical Applications

### Simple Validator

```go
// Filename: validator.go
package main

import (
    "fmt"
    "reflect"
    "strings"
)

// Validate checks struct fields against their validate tags
func Validate(v interface{}) []string {
    var errors []string

    val := reflect.ValueOf(v)
    typ := reflect.TypeOf(v)

    // Handle pointers
    if val.Kind() == reflect.Ptr {
        val = val.Elem()
        typ = typ.Elem()
    }

    for i := 0; i < typ.NumField(); i++ {
        field := typ.Field(i)
        value := val.Field(i)
        tag := field.Tag.Get("validate")

        if tag == "" {
            continue
        }

        rules := strings.Split(tag, ",")
        for _, rule := range rules {
            if rule == "required" && isZero(value) {
                errors = append(errors,
                    fmt.Sprintf("%s is required", field.Name))
            }

            if strings.HasPrefix(rule, "min=") {
                var minLen int
                fmt.Sscanf(rule, "min=%d", &minLen)

                if value.Kind() == reflect.String && value.Len() < minLen {
                    errors = append(errors,
                        fmt.Sprintf("%s must be at least %d characters", field.Name, minLen))
                }
            }
        }
    }

    return errors
}

func isZero(v reflect.Value) bool {
    switch v.Kind() {
    case reflect.String:
        return v.Len() == 0
    case reflect.Int, reflect.Int64:
        return v.Int() == 0
    case reflect.Bool:
        return !v.Bool()
    case reflect.Ptr, reflect.Interface:
        return v.IsNil()
    default:
        return false
    }
}

type User struct {
    Name  string `validate:"required,min=2"`
    Email string `validate:"required"`
    Age   int    `validate:"required"`
}

func main() {
    user1 := User{Name: "Alice", Email: "alice@example.com", Age: 30}
    errors := Validate(user1)
    fmt.Println("User1 errors:", errors)

    user2 := User{Name: "A", Email: "", Age: 0}
    errors = Validate(user2)
    fmt.Println("User2 errors:", errors)
}
```

### Calling Methods Dynamically

![Go blog diagram 4](/diagrams/go-blogs/reflection/diagram-04.png)

```go
// Filename: call_methods.go
package main

import (
    "fmt"
    "reflect"
)

type Calculator struct {
    Value int
}

func (c *Calculator) Add(n int) int {
    c.Value += n
    return c.Value
}

func (c *Calculator) Multiply(n int) int {
    c.Value *= n
    return c.Value
}

func main() {
    calc := &Calculator{Value: 10}
    v := reflect.ValueOf(calc)

    // Find the Add method
    addMethod := v.MethodByName("Add")

    // Call Add(5)
    args := []reflect.Value{reflect.ValueOf(5)}
    result := addMethod.Call(args)

    fmt.Println("After Add(5):", result[0].Int())  // 15

    // Call Multiply(3)
    multMethod := v.MethodByName("Multiply")
    result = multMethod.Call([]reflect.Value{reflect.ValueOf(3)})

    fmt.Println("After Multiply(3):", result[0].Int())  // 45
}
```

### Creating Values Dynamically

```go
// Filename: create_dynamically.go
package main

import (
    "fmt"
    "reflect"
)

type Person struct {
    Name string
    Age  int
}

func main() {
    // Get the type
    personType := reflect.TypeOf(Person{})

    // Create a new instance
    newPerson := reflect.New(personType).Elem()

    // Set field values
    newPerson.FieldByName("Name").SetString("Bob")
    newPerson.FieldByName("Age").SetInt(25)

    // Convert to concrete type
    person := newPerson.Interface().(Person)
    fmt.Printf("Created: %+v\n", person)
}
```

---

## Performance Considerations

Reflection is slow compared to direct access:

| Operation | Direct | Reflection | Slowdown |
|-----------|--------|------------|----------|
| Field read | ~1ns | ~50-100ns | 50-100x |
| Method call | ~2ns | ~100-200ns | 50-100x |
| New instance | ~5ns | ~200-500ns | 40-100x |

### When to Use Reflection

**Good use cases:**
- Framework code (JSON marshaling, ORM, validation)
- One-time initialization
- Testing utilities
- Configuration loading

**Avoid reflection for:**
- Hot paths (tight loops, high-frequency calls)
- Code where generics or interfaces work
- Simple type-specific logic

### Optimization Strategies

1. **Cache type information**: Parse struct metadata once, reuse
2. **Avoid in hot paths**: Do reflection at startup, not per request
3. **Consider code generation**: For truly performance-critical paths

---

## Common Mistakes and Misconceptions

### Mistake 1: Forgetting Elem() for Modification

```go
// BROKEN: Can't modify, not addressable
v := reflect.ValueOf(myStruct)
v.FieldByName("Name").SetString("new")  // Panic!

// CORRECT: Use pointer and Elem()
v := reflect.ValueOf(&myStruct).Elem()
v.FieldByName("Name").SetString("new")  // Works
```

### Mistake 2: Not Checking CanSet()

```go
// RISKY: Might panic
field.SetString("value")

// SAFE: Check first
if field.CanSet() {
    field.SetString("value")
}
```

### Mistake 3: Wrong Type Assertions

```go
// RISKY: Panics if wrong type
value := v.Interface().(string)

// SAFE: Use comma-ok idiom
if str, ok := v.Interface().(string); ok {
    // Use str
} else {
    // Handle error
}
```

### Mistake 4: Using Reflection When Interfaces Suffice

```go
// OVER-ENGINEERED: Using reflection for known interface
func PrintName(v interface{}) {
    val := reflect.ValueOf(v)
    name := val.FieldByName("Name")
    fmt.Println(name.String())
}

// SIMPLER: Use an interface
type Named interface {
    GetName() string
}

func PrintName(n Named) {
    fmt.Println(n.GetName())
}
```

---

## Summary

**Key takeaways from this chapter:**

- **reflect.TypeOf provides metadata**: Field names, types, tags, methods

- **reflect.ValueOf provides data access**: Read and modify values

- **Elem() dereferences pointers**: Required for modification

- **CanSet() prevents panics**: Always check before setting

- **Reflection is slow**: 50-100x slower than direct access

- **Struct tags require reflection**: The only way to read them at runtime

- **Use sparingly**: Prefer interfaces and generics when possible

---

## Interview Questions

1. Explain the difference between `reflect.Type` and `reflect.Value`. When would you use each?

2. What is the difference between `Kind()` and `Type()` in reflection?

3. Why must you pass a pointer and call `Elem()` to modify values with reflection?

4. What does `CanSet()` check? Give an example where it returns false.

5. How do struct tags work? Why is reflection the only way to read them at runtime?

6. Write a function that copies all fields from one struct to another using reflection.

7. What is the performance overhead of reflection compared to direct field access?

8. When would you choose reflection over generics? When would you choose generics?

9. Explain how `encoding/json` uses reflection to marshal structs.

10. How would you invoke a method by name on an unknown type using reflection?

11. What happens if you call `reflect.ValueOf(nil)`?

12. How would you create a new instance of a type known only at runtime?

13. Explain the relationship between interfaces and reflection in Go.

14. What are some strategies for reducing reflection overhead in performance-critical code?

15. Write a simple dependency injection container using reflection.
