---
title: Structs and methods in depth
summary: >-
  How structs are laid out in memory, padding and how field order changes a
  struct's size, zero-sized types, what embedding really does with methods,
  and why there's no "super" or virtual dispatch.
status: published
updated: '2026-12-06'
level: intermediate
---

# Structs and methods in depth

You build a base type with a `Describe` method that calls `Speak`, then "override" `Speak` in a type that embeds it:

```go
type Animal struct{ Name string }

func (a Animal) Speak() string    { return a.Name + " makes a sound" }
func (a Animal) Describe() string { return "I say: " + a.Speak() }

type Dog struct{ Animal }

func (d Dog) Speak() string { return d.Name + " barks" }

d := Dog{Animal{"Rex"}}
d.Speak()    // "Rex barks"
d.Describe() // "I say: Rex makes a sound"
```

In Java, `Describe` would call the dog's `Speak`. In Go it calls the animal's, because `Describe`'s receiver is the embedded `Animal`, and an `Animal` knows nothing about the `Dog` around it. Embedding isn't inheritance, and the difference shows up exactly here. This lesson covers what a struct is in memory and what embedding really does.

## Layout, alignment and padding

A struct's fields sit in memory in the order you declare them. CPUs read a value fastest when it starts at an address that's a multiple of its size, so every type has an alignment: 1 for `bool` and `byte`, 2 for `int16`, 4 for `int32`, 8 for `int64`, pointers and strings on 64-bit systems. The compiler inserts unused padding bytes so each field is aligned, and pads the end so the total size is a multiple of the largest alignment.

```go
type Bad struct {
	a bool  // 1 byte + 7 padding
	b int64 // 8
	c bool  // 1 byte + 7 padding
} // 24 bytes

type Good struct {
	b int64 // 8
	a bool  // 1
	c bool  // 1 + 6 padding
} // 16 bytes
```

![Diagram: Bad has bool, 7 bytes of padding, int64, bool and 7 more bytes of padding, 24 bytes in all; Good puts the int64 first, then both bools and 6 bytes of padding, 16 bytes](/diagrams/go/structs-internals.svg)

Same fields, a third less memory. Go never reorders fields for you. You can measure all of this with the `unsafe` package, which reads these as compile-time constants:

| Function | Returns |
|---|---|
| `unsafe.Sizeof(x)` | Size of the type in bytes. For a slice it's 24 (the header), not the elements. |
| `unsafe.Alignof(x)` | Required alignment. |
| `unsafe.Offsetof(s.f)` | Offset of field `f` from the start of the struct. |

Is reordering worth it? For a struct allocated millions of times, such as a node in a big in-memory index, yes: ordering fields from largest to smallest alignment removes the holes, and the `fieldalignment` analyzer suggests an order. For a config struct created once, keep the order that reads best. Grouping fields that are used together, so they land in the same cache line, can matter more than padding.

## Zero-sized types

`struct{}` takes no space. That makes `map[string]struct{}` a set with no value storage, and `chan struct{}` a pure signal that carries no data.

One quirk: a zero-sized field as the *last* field of a struct gets padded, so a pointer to it can't point past the end of the object:

```go
type Tail struct { n int64; z struct{} } // 16 bytes
type Head struct { z struct{}; n int64 } // 8 bytes
```

Put zero-sized fields first.

## Copying structs

Passing a struct by value copies all its bytes. For a struct of a few words, that's often *cheaper* than a pointer: no heap allocation, no pointer to follow, and the copy stays in registers or on the stack. For large structs, or ones a method must change, use a pointer. Structs containing a `sync.Mutex` must always be passed by pointer, since a copy would get a separate lock.

## Embedding is a field with a shortcut

An embedded type is stored inline as an ordinary field whose name is its type name. `Dog{Animal}` is laid out exactly like `Dog{Animal Animal}`. What embedding adds is promotion: the inner type's fields and methods can be used directly on the outer value.

```go
type Logger struct{ prefix string }

func (l *Logger) Log(msg string) { fmt.Println(l.prefix, msg) }

type Service struct {
	*Logger // embedded pointer
	Name    string
}

s := Service{Logger: &Logger{"[svc]"}, Name: "orders"}
s.Log("started") // same as s.Logger.Log("started")
```

A promoted call is rewritten by the compiler into a call on the inner field. The receiver is the inner value, so:

- **There's no virtual dispatch.** The inner type's methods call the inner type's other methods, as `Describe` did. No method on the outer type can intercept them.
- **There's no `super`.** An outer method with the same name *shadows* the promoted one; to call the inner one, name it: `d.Animal.Speak()`.
- **Promotion can be ambiguous.** If two embedded types at the same depth both have `Close`, calling `s.Close()` doesn't compile until you pick one or define `Close` on the outer type.

When you need the "base calls the override" behaviour, pass the behaviour in explicitly, as an interface or a function field:

```go
type Speaker interface{ Speak() string }

func Describe(s Speaker) string { return "I say: " + s.Speak() }

Describe(d) // "I say: Rex barks"
```

## Method sets

The method set decides which interfaces a type satisfies:

| Type | Its method set |
|---|---|
| `T` | Methods with receiver `T` |
| `*T` | Methods with receiver `T` and `*T` |
| Struct embedding `T` | Promotes `T`'s value-receiver methods (and, through `&outer`, all of them) |
| Struct embedding `*T` | Promotes both sets |

That's why a `Counter` value doesn't satisfy an interface whose method has a `*Counter` receiver, while `&Counter{}` does.

Choose pointer receivers when a method changes the value, when the struct is large, or when it contains a lock. Choose value receivers for small immutable values such as `time.Time`. Don't mix both on one type.

## Questions interviewers ask

- **Why can reordering struct fields change its size?** Each field is padded to its alignment. Ordering from largest to smallest alignment removes the gaps.
- **Does Go reorder fields to save space?** No. Declaration order is memory order.
- **What does `unsafe.Sizeof` return for a slice?** 24 on 64-bit systems: the header, not the elements.
- **How much space does `struct{}` take?** None, except as the final field of a struct, where it's padded.
- **Is embedding inheritance?** No. It's a field plus promotion. There's no virtual dispatch and no `super`.
- **If an embedded type's method calls another method that the outer type redefines, which runs?** The embedded type's own version.
- **What's the method set of `T` versus `*T`?** `T` has value-receiver methods; `*T` has both value- and pointer-receiver methods.
