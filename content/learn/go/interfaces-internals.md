---
title: Interfaces in depth
summary: >-
  What an interface value is in memory, itabs and dynamic dispatch, why
  putting a value in an interface can allocate, what type assertions cost,
  and when the compiler can skip the interface altogether.
status: published
updated: '2026-12-06'
level: intermediate
---

# Interfaces in depth

A metrics library records a counter on every request. The profile shows millions of tiny allocations coming from one line:

```go
func (r *Recorder) Record(name string, value any) { ... }

r.Record("latency_ms", elapsed) // elapsed is an int64
```

Nothing here calls `new` or `make`. The allocation is hidden in the conversion: to store an `int64` in an `any`, Go copies it to the heap. Interfaces are cheap, but not free, and knowing what an interface value is in memory tells you exactly where the cost is. The [methods and interfaces lesson](/learn/go/interfaces) covers how to use them; this one covers how they work.

## Two words

Every interface value is two machine words, 16 bytes on a 64-bit system. For `var w io.Writer = os.Stdout`, the first word points at an itab saying "`*os.File` as an `io.Writer`, and here is the address of `(*File).Write`"; the second points at the `*os.File` value.

| Kind | Word 1 | Word 2 |
|---|---|---|
| Empty interface, `any` (runtime name `eface`) | Pointer to the concrete type's descriptor | Pointer to the data |
| Interface with methods (`iface`) | Pointer to an **itab** | Pointer to the data |

![Diagram: var w io.Writer = os.Stdout is two words: the first points at an itab recording *os.File as an io.Writer with the address of (*File).Write; the second points at the *os.File value](/diagrams/go/interfaces-internals.svg)

An **itab** is a small table built once for each (interface type, concrete type) pair and cached. It records both types and holds the addresses of the concrete type's methods, in the order the interface declares them.

The *dynamic type* and *dynamic value* are what the interface holds right now. The *static type* is the interface type written in the source.

## Dynamic dispatch

Calling `w.Write(b)` on an `io.Writer` loads the method's address from the itab and makes an indirect call. The call itself costs a nanosecond or two. The bigger cost is what it prevents: the compiler can't inline a call when it doesn't know which function it's calling, so small methods called through an interface lose the optimisations inlining would bring.

The compiler can sometimes undo this. When it can see the concrete type at the call site, it calls the method directly (devirtualisation). With profile-guided optimisation, it also adds a fast path for the concrete type the profile says is most common. The [performance module](/learn/go/profiling-optimization) covers PGO.

## Boxing: when putting a value in an interface allocates

The data word must be a pointer. A pointer-shaped value, such as a pointer, map, channel or function, fits in the word directly. Anything else is copied to the heap first and the interface points at the copy. That copy is the allocation in the opening example.

```go
var sink any

sink = n   // int that changes: 1 allocation
sink = p   // struct value: 1 allocation
sink = &p  // pointer: 0 allocations
```

The runtime avoids the allocation in a few cases: zero-sized values, single-byte values, integers from 0 to 255 (it keeps a static table of them), and constants. Everything else allocates when it escapes.

So for hot paths, avoid funnelling values through `any`:

- Take a concrete type when there's only one: `Record(name string, value int64)`.
- Use generics, which keep the concrete type: `func Record[T int64 | float64](name string, v T)`.
- `log/slog` has typed attributes such as `slog.Int64` for exactly this reason.

## Type assertions and conversions

| Operation | Cost |
|---|---|
| Concrete → interface | A possible heap copy, plus an itab (looked up once, then cached) |
| Interface → concrete, `x.(T)` | One pointer comparison of type descriptors: very cheap |
| Interface → interface, `x.(io.Reader)` | An itab lookup in a global cache |
| Type switch | A sequence of the checks above |

`x.(T)` panics if the type doesn't match; `v, ok := x.(T)` never does.

## Comparing interfaces

`a == b` is true when both hold the same dynamic type and equal dynamic values. `any(10) == any(int64(10))` is false: different types. If the dynamic type isn't comparable, the comparison compiles but panics at run time:

```go
var a, b any = []int{1}, []int{1}
a == b // panic: runtime error: comparing uncomparable type []int
```

The same panic happens when such a value is used as a key in a `map[any]V`.

## The typed nil, explained by the layout

An interface is `nil` only when *both* words are nil. Store a nil `*MyErr` in an `error`, and word 1 points at `*MyErr`'s type information, so the interface isn't nil:

```go
func validate(name string) error {
	var err *ValidationError // nil pointer
	if name == "" {
		err = &ValidationError{Field: "name"}
	}
	return err // (type=*ValidationError, value=nil) is not nil
}
```

The caller's `if err != nil` fires even though nothing failed. Return the literal `nil` on success. The [methods and interfaces lesson](/learn/go/interfaces) walks through this trap.

## Checking satisfaction at compile time

A blank assignment makes the compiler confirm that a type satisfies an interface, at no run-time cost:

```go
var _ io.Writer = (*Buffer)(nil)
```

If someone later changes `Write`'s signature, the build fails right there instead of somewhere far away.

## Questions interviewers ask

- **What does an interface value contain?** Two words: a type pointer (or itab, for interfaces with methods) and a data pointer.
- **What is an itab?** A cached table for one interface/concrete type pair, holding both types and the method addresses used for dispatch.
- **Why can converting a value to `any` allocate?** The data word must be a pointer, so a non-pointer value is copied to the heap, except for small special cases like 0–255 and zero-sized values.
- **What does a type assertion to a concrete type cost?** One comparison of type pointers.
- **Why can interface calls be slower than direct calls?** The indirect call blocks inlining. Devirtualisation and PGO can recover it.
- **When does comparing two interfaces panic?** When their dynamic type is the same but not comparable, such as two slices.
- **Why isn't an interface holding a nil pointer equal to nil?** Its type word is set; only an interface with both words nil equals nil.
