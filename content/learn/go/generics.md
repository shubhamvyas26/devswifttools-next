---
title: Generics in Go
summary: >-
  Type parameters let one function or type work for many types without giving
  up type checking. Constraints, generic types, the iterator helpers in the
  standard library, what changed up to Go 1.27, and when not to bother.
status: published
updated: '2026-12-06'
level: intermediate
---

# Generics in Go

Before Go 1.18, writing "find the largest value in a slice" for both `[]int` and `[]float64` meant one of three bad options. You wrote it twice. You took `[]any`, lost type checking and converted at every call site. Or you generated code. Every Go codebase had a `utils` package full of near-identical functions like `ContainsString`, `ContainsInt` and `ContainsInt64`.

Generics fix that one problem: the same logic for different types, with the compiler still checking everything. They're not meant to replace interfaces, and most Go code still doesn't need them.

## A first generic function

```go
func Max[T cmp.Ordered](a, b T) T {
	if a > b {
		return a
	}
	return b
}

Max(3, 7)           // 7, T is int
Max("apple", "fig") // "fig", T is string
Max[float64](2, 2.5) // T given explicitly
```

`[T cmp.Ordered]` is the type parameter list. `T` is a placeholder for a type, and `cmp.Ordered` is its constraint: the set of types `T` is allowed to be. Inside the function you can only do what the constraint allows. `cmp.Ordered` covers integers, floats and strings, which all support `>`, so `a > b` compiles.

You rarely write `[int]` at the call site. The compiler infers `T` from the arguments. You only spell it out when there's nothing to infer from, as with `Max[float64](2, 2.5)`, where the untyped constants would otherwise make `T` an `int`.

## Constraints are interfaces

A constraint is an ordinary interface, used in a type parameter list. Besides methods, it can list types:

```go
type Number interface {
	~int | ~int64 | ~float64
}

func Sum[T Number](xs []T) T {
	var total T
	for _, x := range xs {
		total += x
	}
	return total
}
```

`|` means "any of these". `~int` means "int, or any type whose underlying type is int". The tilde matters more than it looks: with it, `Sum` works on your own types too.

```go
type Celsius float64
Sum([]Celsius{1.5, 2}) // 3.5, because Celsius's underlying type is float64
```

Without `~`, `Celsius` would be rejected even though it's a `float64` underneath.

The constraints you'll use most:

| Constraint | Allows | Where it lives |
|---|---|---|
| `any` | every type; you can only assign, pass and return it | built in |
| `comparable` | types that support `==` and `!=`, so they can be map keys | built in |
| `cmp.Ordered` | types that support `<` `>`: integers, floats, strings | `cmp` (Go 1.21) |
| your own | a union like `Number`, or a set of methods, or both | your package |

An interface with a type union, like `Number`, can only be used as a constraint. You can't declare a variable of type `Number`.

A constraint can also refer to the type being constrained. Since Go 1.26, this is allowed:

```go
type Lesser[T any] interface{ Less(T) bool }

func Smallest[T Lesser[T]](xs []T) T {
	m := xs[0]
	for _, x := range xs[1:] {
		if x.Less(m) {
			m = x
		}
	}
	return m
}
```

`T Lesser[T]` reads "T must have a `Less` method that takes another T". Any type you define with `func (a Version) Less(b Version) bool` now works with `Smallest`.

## Generic types

Types take parameters too. A stack that holds one kind of thing:

```go
type Stack[T any] struct {
	items []T
}

func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }

func (s *Stack[T]) Pop() (T, bool) {
	var zero T
	if len(s.items) == 0 {
		return zero, false
	}
	v := s.items[len(s.items)-1]
	s.items = s.items[:len(s.items)-1]
	return v, true
}
```

`var zero T` is how you get the zero value of an unknown type. A `Stack[int]` and a `Stack[string]` are different types, and the compiler won't let you push a string onto the first.

Until Go 1.27, a method could only use the type parameters of its type. Now a method can declare its own:

```go
func (s *Stack[T]) Map[U any](f func(T) U) []U {
	out := make([]U, 0, len(s.items))
	for _, v := range s.items {
		out = append(out, f(v))
	}
	return out
}
```

Methods in an interface still can't have type parameters, so a generic method doesn't count towards satisfying an interface.

Type aliases can be generic as well, since Go 1.24:

```go
type Set[T comparable] = map[T]struct{}
```

An alias is another name for the same type, so a `Set[string]` is a `map[string]struct{}`, with all the map operations and none of the conversions.

## Use the standard library first

Before you write a generic helper, check whether Go already has it. Since 1.21 and 1.23, most of the old `utils` functions are in the standard library:

```go
slices.Contains(names, "go")
slices.Index(names, "go")
slices.Sort(nums)
slices.Max(nums)
keys := slices.Sorted(maps.Keys(m)) // sorted map keys, Go 1.23
```

Go 1.23 added iterators: functions you can `range` over, described by `iter.Seq[V]` and `iter.Seq2[K, V]`. `maps.Keys` returns an `iter.Seq`, so the keys stream straight into `slices.Sorted` without an intermediate slice. You write your own the same way:

```go
func Filter[V any](seq iter.Seq[V], keep func(V) bool) iter.Seq[V] {
	return func(yield func(V) bool) {
		for v := range seq {
			if keep(v) && !yield(v) {
				return
			}
		}
	}
}
```

The `!yield(v)` check stops early when the caller `break`s out of their loop. Forget it and your iterator panics when the loop ends early.

## Passing generic functions around

A generic function has to be instantiated before it's a value, but you rarely write the instantiation yourself. Since Go 1.21 you can pass `Max` where a `func(int, int) int` is expected and the compiler works out `T`. Go 1.27 extends that inference to every place a generic function is assigned or converted to a function type:

```go
var pick func(string, string) string = Max // T inferred as string
```

## When to reach for generics

Use them when:

- The **logic is identical** for every type and only the element type changes: containers, `Map`/`Filter`, caches, `Max`, a set.
- You'd otherwise use **`any` and type assertions** to fake it, and lose compile-time checks.

Skip them when:

- Different types need **different behaviour**. That's an interface: `func Save(w io.Writer)` beats `func Save[W io.Writer](w W)`, which only adds noise.
- There's **only one type** today. Write the concrete function and make it generic when a second type actually shows up.
- The type parameter makes the signature **harder to read than the duplication** it removes.

A good test: if every type parameter in a signature could be replaced by an interface without losing anything, use the interface.

## How it compiles, briefly

Go doesn't generate a fully separate copy of a function for every type (C++'s approach), and it doesn't erase types (Java's). It groups types by their memory shape: all pointer types share one copy, `int` gets its own, and so on. A hidden dictionary argument supplies the type-specific details. The practical result is that generic code is usually as fast as hand-written code for plain values, but calling methods through a type parameter can cost a little more than calling the concrete type. Measure before rewriting hot paths around this.

![Flowchart: calls to a generic Max with *User and *Order share one compiled copy for the pointer shape, passed a hidden dictionary with the type details, while Max with int and Max with float64 each get their own copy](/diagrams/go/generics.svg)

## Questions interviewers ask

- **What does a constraint do?** It defines which types a type parameter may be, and so which operations the generic code can use on it.
- **What does `~` mean in `~int`?** Any type whose underlying type is `int`, including named types like `type ID int`.
- **What's the difference between `any` and `comparable`?** `any` allows every type but no `==`; `comparable` allows only types that support `==`, which is what map keys need.
- **Can a method have its own type parameters?** Since Go 1.27, yes, on concrete types. Interface methods still can't.
- **Generics or an interface?** Interface when types behave differently behind the same methods; generics when the same code runs unchanged for many types.
- **What are `iter.Seq` and range-over-func?** Since Go 1.23, a function of the right shape can be used in a `for range` loop. `iter.Seq[V]` names that shape, and `slices` and `maps` return and accept them.
