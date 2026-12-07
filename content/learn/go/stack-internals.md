---
title: Goroutine stacks
summary: >-
  How each goroutine gets a tiny stack that grows on demand: the prologue
  check, copying stacks and fixing pointers, shrinking, why Go replaced
  segmented stacks, and how stack traces are built.
status: published
updated: '2026-12-06'
level: advanced
---

# Goroutine stacks

A type gets a `String` method so it prints nicely in logs. The first time it's logged, the service dies:

```go
type Money struct{ Cents int64 }

func (m Money) String() string { return fmt.Sprintf("$%v", m) }
```

```text
runtime: goroutine stack exceeds 1000000000-byte limit
fatal error: stack overflow
```

`%v` on a `Money` calls `String`, which formats a `Money` with `%v`, which calls `String`… The goroutine's stack grows from a few kilobytes to a gigabyte, one doubling at a time, before the runtime gives up. And it's a fatal error, not a panic: no `recover` can catch it. (`go vet` spots this exact bug: `fmt.Sprintf format %v with arg m causes recursive String method call`. The fix is `m.Cents`.)

That a stack *can* grow to a gigabyte at all is the interesting part. Threads in most languages get a fixed stack of a megabyte or more. Goroutines start tiny and grow as needed, which is how a Go program runs a hundred thousand of them.

## A stack per goroutine

Each goroutine has its own contiguous stack holding one frame per active call. The stack is allocated from the heap's page allocator in power-of-two sizes. The minimum is 2 KB; since Go 1.19, new goroutines start with the average size recent goroutines needed, so fewer of them have to grow right away.

A frame holds, from high addresses to low: the return address, the saved frame pointer (on amd64 and arm64), the function's locals and spill slots, and space for any outgoing arguments that don't fit in registers. Since Go 1.17, most arguments and results travel in registers.

## The prologue check

The compiler puts a short check at the start of nearly every function: compare the stack pointer with the goroutine's `stackguard0`, a marker near the bottom of its stack. If there isn't enough room for this function's frame, it calls `runtime.morestack` before touching the stack at all.

![Flowchart: on entry, nearly every function compares the stack pointer with stackguard0; if there is room for its frame it runs; if not, it calls runtime.morestack, which copies the stack to one twice the size, and the function starts again](/diagrams/go/stack-internals.svg)

No guard pages and no segmentation faults are involved. Tiny leaf functions marked `nosplit` skip the check and use a small reserved area below the guard. The same check doubles as the cooperative preemption point the [scheduler lesson](/learn/go/go-scheduler) describes: to preempt a goroutine, the runtime sets the guard so the next check fails.

## Growing by copying

`morestack` allocates a new stack twice the size and copies the whole old stack into it. Then it fixes every pointer that pointed into the old stack, in frames, in channel wait records, in defer records, by adding the distance between old and new. The old stack is freed and the function starts again on the new one.

This is only safe because of a guarantee escape analysis provides: **heap objects never point into a stack.** Anything whose address could be kept somewhere outside the frame is put on the heap in the first place. So the runtime only has to fix pointers on the stack itself, which the compiler's stack maps describe exactly.

The consequence for you: a stack variable's address can change while your program runs. That's invisible in normal Go, and it's why `unsafe` code must never keep an address as a `uintptr`.

## Why not segmented stacks?

Before Go 1.4, stacks grew differently: a new segment was linked to the old one instead of copying. It avoided the copy but had the **hot split** problem. A function call sitting right at a segment boundary inside a loop allocated a segment on every call and freed it on every return, making an innocent loop mysteriously slow. Contiguous, copied stacks fixed that. You'll still hear the prologue check called the "split check".

## Shrinking

Stacks also shrink. During garbage collection, a goroutine using less than a quarter of its stack gets it copied into one half the size. A goroutine that once recursed deeply doesn't hold that memory forever.

## Stack frames and the garbage collector

Values that don't escape live in their function's frame, and "allocating" them is just part of the frame size worked out at compile time. They cost nothing to allocate or free, which is why keeping hot values off the heap matters.

The garbage collector treats every goroutine's stack as a root. It walks the frames using stack maps that say which slots hold live pointers at each safe point. A goroutine is paused only while its own stack is scanned, not the whole program.

## Stack traces

To print a trace, the runtime unwinds the stack: start at the current program counter and stack pointer, look up the function in `pclntab` (a table the linker writes) to learn its frame size, find the return address, and repeat. On amd64 and arm64 Go also maintains frame pointers, which make unwinding for the profiler and execution tracer very fast.

You get traces from panics, `debug.Stack()`, `runtime.Callers`, and the goroutine profile:

```go
fmt.Printf("%s\n", debug.Stack()) // the current goroutine's trace
```

## Limits

The maximum stack size is 1 GB on 64-bit systems and 250 MB on 32-bit ones; `debug.SetMaxStack` changes it. Going over is the fatal error from the opening, and it can't be recovered. Recursion whose depth depends on input you don't control, such as deeply nested JSON or user-built trees, needs an explicit depth limit or a loop.

## Questions interviewers ask

- **How big is a new goroutine's stack?** At least 2 KB; since Go 1.19 it starts at the recent average.
- **How does a goroutine know its stack is too small?** A prologue in nearly every function compares the stack pointer with a guard and calls `morestack` if needed.
- **How does the stack grow?** A stack twice the size is allocated, the old one is copied in, and pointers into it are adjusted.
- **Why is copying stacks safe?** Escape analysis ensures no heap object points into a stack, so only the stack's own pointers need fixing.
- **What was the hot split problem?** With segmented stacks, a call on a segment boundary in a loop allocated and freed a segment every iteration.
- **Do stacks shrink?** Yes: during GC, a stack less than a quarter used is halved.
- **Can you recover from a stack overflow?** No. Exceeding the maximum (1 GB on 64-bit) is a fatal error.
