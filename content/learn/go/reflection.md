---
title: Reflection in Go
summary: >-
  The reflect package lets code inspect and change values whose types it
  doesn't know until run time. How encoding/json and validators use it, the
  rules for setting values, the newer iterator APIs, and why most code should
  stay away from it.
status: published
updated: '2026-12-06'
level: advanced
---

# Reflection in Go

`json.Marshal` turns a `User` struct into `{"name":"Alice","age":30}`. It was written years before your `User` existed, and it doesn't take a `User` parameter: it takes `any`. Yet it finds your fields, reads their `json:"name"` tags, skips unexported ones and formats each value correctly. It does that with reflection: code that looks at a value's type and contents while the program runs.

Reflection is how libraries handle types they've never seen: encoders, ORMs, validators, dependency injection, `fmt.Printf("%v")`. In application code it's rarely the right tool. This lesson covers both how it works and how to tell when to avoid it.

## Type and Value

Everything in `reflect` starts from two functions:

```go
u := User{Name: "Alice", Age: 30}

t := reflect.TypeOf(u)  // describes the type: name, kind, fields, methods
v := reflect.ValueOf(u) // holds the value: read it, and sometimes change it
```

When you know the type at compile time but want its `reflect.Type`, Go 1.22 added a shorter, allocation-free form:

```go
t := reflect.TypeFor[User]()
```

Two words need keeping apart. The **type** is the exact named type, like `main.ID`. The **kind** is the basic category it's built from, like `int`:

```go
type ID int
reflect.TypeFor[ID]().Name() // "ID"
reflect.TypeFor[ID]().Kind() // reflect.Int
```

Libraries usually switch on the kind. An encoder doesn't care that you called it `ID`; it cares that it's an integer.

## Walking a struct

Struct fields are where most reflection happens. Since Go 1.26, `Type.Fields` and `Value.Fields` are iterators, so you can range over them directly. Here's a tiny validator that reports empty fields tagged `validate:"required"`:

```go
type User struct {
	Name  string `validate:"required"`
	Email string `validate:"required"`
	Age   int
}

func missing(v any) []string {
	rv := reflect.ValueOf(v)
	if rv.Kind() == reflect.Pointer {
		rv = rv.Elem()
	}
	var out []string
	for f, fv := range rv.Fields() {
		if f.Tag.Get("validate") == "required" && fv.IsZero() {
			out = append(out, f.Name)
		}
	}
	return out
}

missing(User{Name: "Alice"}) // [Email]
```

Each step is something a real library does. It follows a pointer with `Elem`, reads the field's tag with `f.Tag.Get`, and asks the value whether it's the zero value with `IsZero`. On Go versions before 1.26, you'd write the same loop with an index: `for i := 0; i < rv.NumField(); i++`, `rv.Type().Field(i)` and `rv.Field(i)`.

Struct tags are plain strings that reflection parses. A typo like `json:"name,omitemty"` compiles fine and silently does nothing. `go vet` catches broken tag syntax, such as a missing quote, but not a misspelled option like this one, so test the output you depend on.

## Changing values

Reading is the easy half. To set a value through reflection, you need a `Value` that refers to the original, not a copy:

![reflect.ValueOf on a struct gives a read-only copy: CanSet is false. reflect.ValueOf on a pointer, followed by Elem, gives the original struct, where CanSet is true and SetString, SetInt and friends work.](/diagrams/go-blogs/reflection/diagram-03.svg)

```go
u := User{Name: "Alice"}

v := reflect.ValueOf(&u).Elem() // the User that &u points at
v.FieldByName("Name").SetString("Bob")
fmt.Println(u.Name)             // Bob
```

`reflect.ValueOf(u)` copies `u`, exactly as passing it to any function would. Setting a field on that copy would change nothing, so reflect refuses with a panic. Pass a pointer and call `Elem()` to reach the original. That's why `json.Unmarshal(data, &u)` needs the `&`.

A field also has to be exported to be set. Reflection can see unexported fields but not change them. Before calling a setter on data you don't control, check `CanSet()`, because the alternative is a panic.

## Getting a plain value back out

`v.Interface()` returns the value as an `any`, which you then type-assert. Go 1.25 added a direct form that avoids the allocation `Interface` can cause:

```go
name, ok := reflect.TypeAssert[string](v.Field(0))
```

The same iterator style covers collections and methods. `Value.Seq` and `Value.Seq2` (Go 1.23) range over slices, maps and other iterable values, and `Type.Methods`, `Type.Ins` and `Type.Outs` (Go 1.26) range over methods and function signatures.

## The costs

Reflection gives up the three things Go normally guarantees:

- **Type checking.** A wrong field name or kind is a run-time panic, not a compile error. `FieldByName("Nmae")` returns an invalid `Value`, and the next call on it panics.
- **Speed.** Every field access goes through type descriptors and checks. Reflective code is often an order of magnitude slower than direct access, and it allocates more. That's fine for parsing a config once at startup, but it shows in a hot loop.
- **Readability.** Reflective code is hard to follow and hard to refactor. Rename a field, and nothing tells you which reflection strings relied on it.

Libraries that use reflection in hot paths cache the expensive part: they inspect a type once and remember which fields, tags and offsets it has. `encoding/json` does exactly this per type.

## Before you reach for it

Most things that look like they need reflection have a cheaper answer:

| You want to | Try first |
|---|---|
| Handle several known types | A type switch, or an interface they all satisfy |
| Write one function for many types | Generics with a constraint |
| Read config or JSON into a struct | `encoding/json` (or another decoder), which already does the reflection |
| Generate repetitive code | `go generate` with a code generator, checked at compile time |
| Call methods by name from user input | A `map[string]func(...)` you fill in yourself |

Reflection is the right tool when you're writing the library: an encoder, a validator, an ORM, a test helper that compares arbitrary structs. Even then, keep it at the edges. Do the reflection once, turn the result into ordinary typed data, and let the rest of the code be plain Go.

## Questions interviewers ask

- **What's the difference between `reflect.Type` and `reflect.Value`?** `Type` describes the type (name, kind, fields, methods); `Value` holds a specific value you can read and sometimes set.
- **What's the difference between a type and its kind?** The type is the exact named type (`main.ID`); the kind is the underlying category (`int`).
- **Why does `reflect.ValueOf(x).SetInt(1)` panic?** `x` was copied, so the value isn't settable. Pass `&x` and call `Elem()`.
- **Can reflection change unexported fields?** It can read them, but it can't set them.
- **How does `encoding/json` find field names?** Reflection over the struct's fields and their `json` tags, cached per type.
- **When should you use reflection?** When writing general-purpose libraries over unknown types. In application code, prefer interfaces, generics or code generation.
