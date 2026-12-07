---
title: The unsafe package
summary: >-
  Go's deliberate escape hatch from memory safety: unsafe.Pointer versus
  uintptr, the zero-copy string tricks and how they corrupt data, the
  modern helpers that replaced pointer arithmetic, and how to check unsafe
  code.
status: published
updated: '2026-12-06'
level: advanced
---

# The unsafe package

A cache keyed by request path got faster after someone removed a copy: they turned each request's byte buffer into a string with `unsafe.String` instead of `string(b)`. A week later, lookups started returning other users' entries. The buffers came from a pool. When a buffer was reused for the next request, the bytes under every string built from it changed, including the keys already stored in the map.

That's `unsafe` in one story. Go normally guarantees you can't read past an array, use freed memory, or treat an integer as a pointer, and that strings never change. The `unsafe` package lets you break those guarantees, and when you do, the bugs show up far from the code that caused them.

## What it's for

The runtime, the `syscall` layer and a handful of very hot libraries need to step outside the type system. Everyone else almost never does. Code that imports `unsafe` isn't covered by the Go 1 compatibility promise, and it can break when the compiler or garbage collector changes. Use it only after a profile proves the safe version is the bottleneck, and wrap it in a small, well-tested function.

## unsafe.Pointer and uintptr

| Type | What it is | Does the GC see it? |
|---|---|---|
| `unsafe.Pointer` | A pointer to anything. Any `*T` converts to it and back to any `*U`. | Yes: it keeps the target alive. |
| `uintptr` | An integer that happens to hold an address. | No: it's just a number. |

![Diagram: an unsafe.Pointer to an object is seen by the garbage collector and keeps the object alive; a uintptr holding the same address is just a number, so the object can be freed or its stack moved, leaving the uintptr pointing at garbage](/diagrams/go/unsafe.svg)

That difference is the root of most `unsafe` bugs. An object referenced only by a `uintptr` can be freed, and a goroutine's stack can move to a new address when it grows, leaving the number pointing at garbage.

So address arithmetic must happen inside one expression, where the compiler keeps the object alive:

```go
p2 := unsafe.Pointer(uintptr(p) + off) // valid: one expression

addr := uintptr(p) // BUG: the object may be freed or moved here
p2 := unsafe.Pointer(addr + off)
```

Better still, use `unsafe.Add(p, off)` (Go 1.17), which can't be split by mistake. The result must stay inside the original allocation.

## Reinterpreting memory

`(*U)(unsafe.Pointer(p))` reads the bytes of a `T` as a `U`. It's valid only if `U` is no larger than `T`, the layouts are compatible, and the pointer is aligned for `U`. Casting an odd address to `*uint64` and using it with atomics can crash on some CPUs.

Most reasons to do this have safe replacements:

| Instead of | Use |
|---|---|
| Reading a `float64`'s bits through a cast | `math.Float64bits(f)` |
| Decoding integers from a byte slice with a cast | `binary.LittleEndian.Uint32(b)` |
| Writing a struct field through offset arithmetic | Ordinary field access, or `reflect` if the field is only known at run time |

## Zero-copy strings and slices

Converting between `[]byte` and `string` normally copies, because strings must never change. Since Go 1.20, `unsafe` has helpers to skip the copy:

```go
func bytesToString(b []byte) string {
	return unsafe.String(unsafe.SliceData(b), len(b))
}

func stringToBytes(s string) []byte {
	return unsafe.Slice(unsafe.StringData(s), len(s)) // read-only!
}
```

Both carry a rule the compiler can't check:

- After `bytesToString`, the byte slice must never be modified again, by anyone, for as long as the string exists. That's the rule the cache in the opening story broke.
- The slice from `stringToBytes` must never be written. String data may live in read-only memory, and writing to it crashes the program.

Before reaching for either, check whether the compiler already avoids the copy. It does for `m[string(b)]` map lookups, for comparisons like `string(b) == "GET"`, and for `for range []byte(s)`. In most code, `string(b)` is free exactly where it matters.

The other helpers: `unsafe.Slice(ptr, n)` builds a slice over memory you got from somewhere else, such as C; `unsafe.SliceData` and `unsafe.StringData` return the pointer behind a slice or string.

## Keeping objects alive

An object lives only while a real pointer references it. When you pass an address to a system call or C code as a number, the GC can't see that reference. Two tools exist for this:

- `runtime.KeepAlive(x)` after the call marks `x` as live until that point.
- `runtime.Pinner` pins an object so it can't move or be freed while C holds a pointer to it.

## go:linkname

`//go:linkname` lets a package reach a private function in another package, such as one inside the runtime. Many old libraries did this. Since Go 1.23 the linker rejects new references into the standard library's internals unless the target is explicitly marked, with an allow-list that keeps popular existing libraries working. Don't use it in new code.

## Checking unsafe code

- `go vet` includes an `unsafeptr` check for invalid `uintptr` to `unsafe.Pointer` conversions.
- `-race` turns on `checkptr` automatically, which checks at run time that converted pointers are aligned and stay inside their allocation. You can enable it on its own with `-gcflags=all=-d=checkptr`.
- The race detector can't see races through memory you reach only by `unsafe` tricks, so keep that code small and single-owner.

## Questions interviewers ask

- **What's the difference between `unsafe.Pointer` and `uintptr`?** `unsafe.Pointer` is a real pointer the GC tracks; `uintptr` is an integer the GC ignores.
- **Why must pointer arithmetic be in one expression?** Between expressions the object could be freed or moved, since a `uintptr` doesn't keep it alive. `unsafe.Add` avoids the problem.
- **How do you convert `[]byte` to `string` without copying, and what's the catch?** `unsafe.String(unsafe.SliceData(b), len(b))`; the bytes must never change afterwards.
- **When is `string(b)` already free?** In map lookups, comparisons and `range`, where the compiler skips the copy.
- **Is code using `unsafe` covered by the compatibility promise?** No.
- **How do you check unsafe code?** `go vet`'s `unsafeptr` check and `checkptr`, which `-race` enables.
- **What is `runtime.KeepAlive` for?** Keeping an object alive until a point where the GC can't see your reference to it, such as after a system call.
