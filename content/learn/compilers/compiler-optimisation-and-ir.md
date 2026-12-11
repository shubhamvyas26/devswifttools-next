---
title: Compiler optimisation and IR
summary: >-
  What compilers do between the syntax tree and machine code: intermediate
  representations, SSA form, inlining, constant folding, escape analysis and
  vectorisation, and how to see what yours did.
status: published
updated: '2026-12-11'
level: advanced
---

# Compiler optimisation and IR

You "optimise" a hot Go function by hand-caching a length in a local variable, unrolling a loop, and replacing a small helper with inline code. The benchmark doesn't move. Then you change one line, returning a struct by value instead of by pointer, and it gets 30% faster.

The compiler had already done the first three: it hoists invariant loads, unrolls where it helps, and inlines small helpers on its own. What it couldn't do was keep the struct off the heap while you returned a pointer to it. Knowing what optimisers do well, and where they're stuck, is how you spend effort where it counts.

## From tree to IR

Optimisers don't work on syntax trees. The compiler first **lowers** the tree into an **intermediate representation**: simple instructions, each doing one operation, grouped into **basic blocks** (straight-line code) joined by jumps. Most modern compilers, including LLVM, Go, V8's TurboFan and the JVM's C2, use **SSA form**:

![Flowchart: x1 = a + b flows into a then branch that sets x2 = x1 * 2 and an else branch that sets x3 = 0; both flow into x4 = φ(x2, x3), which picks the value from whichever branch ran. With one definition per name, the optimiser can see at a glance where each value comes from](/diagrams/cc-opt/ssa.svg)

In **static single assignment** (SSA), every variable is assigned exactly once. A reassignment becomes a new name, and where branches merge, a **φ (phi) function** picks the right version. That makes the data flow explicit, so questions like "is this value constant?" or "is this result ever used?" become simple lookups.

## The usual passes

![Flowchart: a function area(r) = 3.14159 * r * r called in a loop goes through inlining, which copies the body into the caller; constant folding, where 60 * 60 * 24 becomes 86400; dead code removal, where unused results disappear; loop-invariant code motion, where work that never changes moves out of the loop; and vectorisation, running 8 iterations per SIMD instruction](/diagrams/cc-opt/passes.svg)

- **Inlining** copies a small function's body into its caller. It removes the call overhead, but more importantly it exposes the body to every other pass, in the caller's context. It's the most important optimisation, and the reason small helper functions are free.
- **Constant folding and propagation** compute what's known at compile time.
- **Dead code elimination** removes results nobody uses and branches that can't run.
- **Common subexpression elimination** computes a repeated expression once.
- **Loop-invariant code motion** moves work that's the same on every iteration out of the loop: the "cache the length" trick, done for you.
- **Vectorisation** turns a loop into SIMD instructions that handle 4 to 16 elements at once.
- **Escape analysis** decides whether a value can live on the stack. If a pointer to it never escapes the function, no heap allocation and no garbage collector work are needed. Returning a pointer often makes it escape, and that was the 30% in the bug above.

Passes run many times, each enabling the next: inlining exposes constants, folding exposes dead code, and so on.

## Seeing what happened

Don't guess. Every major toolchain will show you:

- **Go**: `go build -gcflags='-m'` prints inlining and escape decisions. `go build -gcflags='-m -m'` explains why.
- **Rust and C**: **Compiler Explorer** (godbolt.org) shows the assembly for any snippet, side by side with the source.
- **LLVM**: `-Rpass=inline` and `-Rpass-missed=loop-vectorize` report what was done and what wasn't.
- **Java**: `-XX:+PrintCompilation`, and JITWatch for C2's inlining decisions.

**Profile-guided optimisation** (PGO) feeds a production profile back into the compiler so it optimises the paths that are actually hot. Go has supported it since 1.21 (put a `default.pgo` file next to `main`), typically for a 2 to 14% gain, and it's long been standard in C++, Rust and .NET.

## Where optimisers get stuck

- **Calls through interfaces or function pointers** can't be inlined unless the compiler can prove the target. PGO and JITs help here.
- **Possible aliasing**: if two pointers might point to the same memory, the compiler has to reload values. Rust's ownership rules give it this information for free.
- **Allocation that escapes**, as above.
- **Floating point**: `(a + b) + c` isn't always equal to `a + (b + c)`, so compilers won't reorder float maths, and that blocks vectorising some reductions unless you allow it with flags like `-ffast-math`.

## Questions interviewers ask

- **What is an IR?** A simpler representation between the syntax tree and machine code that optimisers work on.
- **What is SSA, and why use it?** Every variable is assigned once, with φ functions at merges, which makes data flow explicit and optimisations simpler.
- **Which optimisation matters most?** Inlining, because it removes call overhead and exposes code to every other pass.
- **What is escape analysis?** Working out whether a value's lifetime is limited to its function, so it can live on the stack.
- **What is PGO?** Profile-guided optimisation: the compiler uses a real profile to focus on hot paths.
- **How do you check what the compiler did?** Its flags (`-gcflags=-m` in Go) or Compiler Explorer for the assembly.
