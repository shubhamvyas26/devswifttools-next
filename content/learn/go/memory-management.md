---
title: Memory management
summary: >-
  Stack or heap: how escape analysis decides, how to read its output, the
  common reasons values escape, how goroutine stacks grow, what a memory
  leak looks like in a garbage-collected language, and weak pointers,
  unique and AddCleanup from Go 1.23–1.24.
status: published
updated: '2026-12-06'
level: advanced
---

# Memory management

A pull request changes a parser from `func parse(b []byte) Result` to `func parse(b []byte) *Result`, "to avoid copying". The benchmark gets slower and allocations per request go from 3 to 4. The copy was a few words on the stack; the pointer forced `Result` onto the heap, where it costs an allocation now and garbage collector work later.

In Go you never say where a value lives. The compiler decides, and its decisions are visible if you know how to ask. That's most of memory management in Go: knowing what makes a value land on the heap, and keeping hot paths from doing it.

## Stack and heap

| | Stack | Heap |
|---|---|---|
| Owner | One goroutine | The whole program |
| Allocating | Almost free: move the stack pointer | A call into the allocator |
| Freeing | Automatic when the function returns | By the garbage collector, some time later |
| Holds | Locals, arguments, results that don't outlive the call | Anything shared, returned by pointer, too big, or of unknown size |

There's no `free` in Go. Stack frames vanish when a function returns; heap objects are reclaimed when nothing references them any more. Every heap allocation is work twice: once to allocate it, and again for the GC to find and free it.

## Escape analysis

For each variable, the compiler tries to prove that no reference to it can outlive the function. If it can, the variable stays on the stack. If it can't, the variable *escapes* to the heap.

```go
func stays() Point {
	p := Point{1, 2}
	return p // a copy goes to the caller: stays on the stack
}

func escapes() *Point {
	p := Point{1, 2}
	return &p // the address outlives the function: moved to the heap
}
```

Ask the compiler to show its decisions:

```bash
go build -gcflags=-m ./...
# ./main.go:12:2: moved to heap: p
go build -gcflags='-m -m' ./... # and explain why
```

`gopls` can show the same as editor annotations. And you can count allocations directly in a test:

```go
testing.AllocsPerRun(1000, func() { total += stays().X }) // 0
testing.AllocsPerRun(1000, func() { sink = escapes() })   // 1
```

### Why values escape

- Its address is returned, or stored somewhere that outlives the call: a global, a heap object, a map, a channel.
- It's converted to an interface that escapes. `fmt.Println(x)` boxes `x`; the [interfaces in depth lesson](/learn/go/interfaces-internals) shows when that allocates.
- A closure that outlives the function captures it, or a goroutine uses it.
- Its size isn't known at compile time, or it's too big for the stack: `make([]byte, n)` with a large or variable `n`. Since Go 1.25 the compiler keeps more small variable-sized slices on the stack.
- It's passed to a function the compiler can't see into, such as a method called through an interface.

## Goroutine stacks grow and move

A goroutine starts with a small stack, 2 KB minimum. Since Go 1.19 the starting size adapts to the average stack use of recent goroutines. Every function checks on entry that enough room remains. When it doesn't, the runtime allocates a stack twice the size, copies the frames over, and rewrites every pointer into the old stack. During garbage collection, a goroutine using under a quarter of its stack gets it halved.

![Flowchart: a goroutine starts with a small stack of at least 2 KB; when a function finds too little room on entry, the runtime allocates a stack twice the size, copies the frames and rewrites pointers into it; during garbage collection a goroutine using under a quarter of its stack gets it halved; past 1 GB the program dies with stack overflow](/diagrams/go/memory-management.svg)

This is why Go can run hundreds of thousands of goroutines, why recursion can go deep, and why a stack variable's address can change, which is the reason `uintptr` copies of addresses are unsafe. The maximum is 1 GB on 64-bit systems; going past it is a fatal `stack overflow`. The [stack internals lesson](/learn/go/stack-internals) goes deeper.

## Writing code that allocates less

Reduce the *number* of allocations before their size:

| Habit | Why |
|---|---|
| Pre-size slices and maps: `make([]T, 0, n)` | Growing a slice to 100 elements one append at a time costs about 5 allocations; pre-sized, 1. |
| Reuse buffers: `buf = buf[:0]`, `sync.Pool` | One allocation serves many operations. |
| `strings.Builder` instead of `+` | One growing buffer instead of a new string each time. |
| `strconv.AppendInt(buf, n, 10)` instead of `fmt.Sprintf` | Appends into your buffer, no boxing. |
| Pass small structs by value | Stays on the stack. |
| Keep `any` out of hot loops | Boxing allocates. |

Measure with `-benchmem` or `testing.AllocsPerRun`, and only optimise what a profile points at. Since Go 1.27, allocations under 80 bytes are up to 30% cheaper thanks to size-specialised allocation, but an allocation you avoid is still cheaper than any allocation.

## Leaks in a garbage-collected language

The GC frees memory nothing can reach. A Go memory leak is memory that's still reachable but no longer needed:

- **Blocked goroutines**, the most common one. Each holds its stack and everything it references. See [goroutine leaks](/learn/go/goroutine-leaks).
- **Global maps and caches with no eviction.** They only grow, and maps never shrink.
- **Small slices or substrings of big buffers**, which keep the whole buffer alive.
- **Unclosed HTTP response bodies**, which keep connections and buffers alive.
- **Memory allocated by C through cgo**, which the Go GC doesn't manage.

## weak, unique and AddCleanup

Three newer tools let you work *with* the garbage collector rather than around it.

**`weak.Pointer`** (Go 1.24) refers to an object without keeping it alive. It's the building block for caches that shouldn't prevent memory being reclaimed:

```go
wp := weak.Make(blob)
// later
if b := wp.Value(); b != nil {
	use(b) // still alive
} // nil once the GC has collected it
```

**`runtime.AddCleanup`** (Go 1.24) runs a function after an object becomes unreachable, for example to release a non-memory resource it represented. It replaces `runtime.SetFinalizer`, which was easy to misuse: a finalizer could resurrect its object, and a cycle with a finalizer was never collected. The cleanup function must not refer to the object itself, so pass it what it needs as an argument:

```go
runtime.AddCleanup(f, func(fd int) { syscall.Close(fd) }, f.fd)
```

Cleanups run on a background goroutine at some point after collection, maybe never if the program exits first. Don't rely on them for anything that must happen; close things explicitly and treat cleanups as a safety net.

**`unique.Make`** (Go 1.23) interns values: equal values get the same handle, stored once, and comparing two handles is a pointer comparison.

```go
h1 := unique.Make("eu-west-1")
h2 := unique.Make("eu-" + "west-1")
h1 == h2 // true, and cheap
```

It suits data with many repeats, such as region names, tags or hostnames in millions of log records. Interned values that are no longer used are freed by the GC.

## Questions interviewers ask

- **How does Go decide whether a value goes on the stack or the heap?** Escape analysis at compile time: if a reference might outlive the function, the value goes on the heap.
- **How do you see escape decisions?** `go build -gcflags=-m`, or `-m -m` for reasons.
- **Is returning a pointer faster than returning a value?** Often not. The pointer can force a heap allocation and GC work; a small value is copied on the stack.
- **Name reasons a value escapes.** Its address outlives the call, it's boxed into an escaping interface, it's captured by a long-lived closure or goroutine, or its size is unknown or too big.
- **How do goroutine stacks grow?** On overflow, the runtime allocates a stack twice the size, copies the frames and fixes up pointers.
- **How can a garbage-collected program leak memory?** By keeping it reachable: blocked goroutines, unbounded caches, slices of big buffers, unclosed bodies.
- **What is a weak pointer for?** Referring to an object without keeping it alive, for caches. `weak.Make` arrived in Go 1.24.
- **Why prefer `AddCleanup` over `SetFinalizer`?** It can't resurrect the object, works with cycles, and allows several cleanups per object.
