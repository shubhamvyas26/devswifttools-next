---
title: Variables and constants
summary: >-
  var, :=, zero values, typed and untyped constants, iota, scope, and the
  shadowing bug that silently swallows errors.
status: published
updated: '2026-12-06'
level: beginner
---

# Variables and constants

A config loader fails, but the function returns `nil` and the service starts with an empty config:

```go
func loadConfig(path string) (*Config, error) {
	var cfg *Config
	var err error
	if path != "" {
		cfg, err := parse(path) // := makes NEW cfg and err inside the if
		if err != nil {
			log.Print(err)
		}
		_ = cfg
	}
	return cfg, err // the outer cfg and err: still nil
}
```

One character did it. `:=` declares new variables, and inside the `if` block it declared a second `cfg` and a second `err` that hid the outer ones. This is called shadowing. To avoid it you need to know exactly what each form of declaration does.

## Three ways to declare

```go
var count int            // type, no value: gets the zero value, 0
var name = "Asha"        // value, no type: type inferred (string)
age := 30                // short form: declare and assign, inside functions only
x, y := 10, "ten"        // several at once

var (                    // a group, common at package level
	host    = "localhost"
	port    = 8080
	verbose bool
)
```

`var` works everywhere. `:=` works only inside functions, and at least one name on its left must be new; the others are simply assigned. That rule is convenient with errors (`n, err := ...` after an earlier `err`), and it's exactly what makes shadowing easy: in a new block, every name on the left counts as new.

The fix for the bug above is to assign, not declare: `cfg, err = parse(path)`. The standard `go vet` doesn't report shadowing; the separate `shadow` analyzer (in `golang.org/x/tools`) and most linters do.

## Zero values

Every variable in Go has a value from the moment it exists. Declared without one, it gets the zero value of its type:

| Type | Zero value |
|---|---|
| Numbers | `0` |
| `bool` | `false` |
| `string` | `""` |
| Pointers, slices, maps, channels, functions, interfaces | `nil` |
| Structs | Every field set to its own zero value |

There's no uninitialised memory to read by accident. Good Go types are designed so their zero value is ready to use: a zero `sync.Mutex` is unlocked, a zero `bytes.Buffer` is empty and writable. When you design your own types, aim for the same.

The one zero value that bites is a `nil` map: reading from it works, writing to it panics. Create maps with `make` or a literal before you write.

## Constants

A constant is fixed at compile time. Only numbers, strings, runes and booleans can be constants; you can't have a constant slice or struct.

```go
const Timeout = 30 * time.Second
const KB = 1 << 10 // constant expressions are evaluated by the compiler
```

### Typed and untyped

```go
const Limit = 100            // untyped
const TaxRate float64 = 0.18 // typed

var a int = Limit      // fine
var b float64 = Limit  // also fine: Limit adapts to where it's used
```

An untyped constant has no fixed type until you use it, so the same `Limit` works as an `int` and as a `float64`. Untyped numeric constants are also exact: the compiler keeps arbitrary precision, so `const Huge = 1 << 100` is legal as long as you only use it in ways that fit. A typed constant follows the normal type rules, so `TaxRate` can't be assigned to an `int` without a conversion.

Prefer untyped constants unless the type matters to the meaning, as it does with `time.Duration` or your own enum type.

### iota

`iota` counts 0, 1, 2… down the lines of one `const` block. It's how Go writes enumerations:

```go
type Weekday int

const (
	Sunday Weekday = iota // 0
	Monday                // 1: the expression repeats on each line
	Tuesday               // 2
)
```

And bit flags:

```go
const (
	Read    = 1 << iota // 1 (001)
	Write               // 2 (010)
	Execute             // 4 (100)
)

perm := Read | Write          // combine with OR
canWrite := perm&Write != 0   // test with AND
```

One habit worth having: if the zero value of an enum shouldn't mean anything real, make it `Unknown` or skip it with `_ = iota`. Then a forgotten field shows up as "unknown" instead of quietly meaning Sunday.

## Scope and lifetime

A name declared inside `{ }` is visible until the closing brace. Package-level names are visible across the whole package, and exported if they start with a capital letter.

```go
x := 1
if true {
	x := 2  // a new x, only inside these braces
	x++
	fmt.Println(x) // 3
}
fmt.Println(x) // 1
```

![Diagram: the function scope holds x = 1; the if block inside it declares a new x = 2, which shadows the outer one until the closing brace, where it is incremented to 3; after the brace the outer x is still 1](/diagrams/go/variables-and-constants.svg)

`if`, `for` and `switch` statements can declare variables that live only for that statement. It keeps short-lived values out of the surrounding function:

```go
if n, err := strconv.Atoi(s); err == nil {
	fmt.Println(n)
}
// n and err don't exist here
```

Lifetime is different from scope. A variable lives as long as anything can still reach it, so it can outlive the function that created it, for example when you return its address. The compiler decides whether it lives on the stack or the heap; the [pointers lesson](/learn/go/pointers) shows how.

## Questions interviewers ask

- **What's the difference between `var` and `:=`?** `:=` declares with an inferred type, only inside functions, and needs at least one new name on the left. `var` works everywhere and can give a type without a value.
- **What is a zero value?** The value a variable gets when declared without one: `0`, `false`, `""`, or `nil` for reference-like types. Go has no uninitialised memory.
- **What is shadowing, and why is it dangerous?** An inner declaration hiding an outer variable of the same name. With `:=` inside a block it can silently leave the outer `err` as `nil`.
- **What's an untyped constant?** A constant without a fixed type that adapts to how it's used and keeps exact precision at compile time.
- **What does `iota` do?** Counts from 0 down the lines of a `const` block, for enums and bit flags.
- **Can you declare a constant slice or struct?** No. Constants are limited to numbers, strings, runes and booleans.
- **What happens if you write to a nil map?** It panics. Reading from one returns the zero value.
