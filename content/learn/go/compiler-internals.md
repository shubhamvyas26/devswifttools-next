---
title: How the Go compiler works
summary: >-
  From source text to a single binary: parsing, type checking, inlining,
  devirtualisation, escape analysis, SSA and its optimisation passes,
  bounds-check elimination, the linker and the build cache, and the
  commands that let you watch each step.
status: published
updated: '2026-12-06'
level: advanced
---

# How the Go compiler works

A hot function gets 15% slower after a one-line change: someone added a debug log call to it. The log never prints in production. But the extra call pushed the function over the compiler's inlining budget, so every caller now pays for a real function call, and the optimisations inlining used to unlock are gone too.

You don't need to know the compiler to write Go. You need to know it when a profile points somewhere and the code looks fine. Then a few flags tell you exactly what the compiler did and why.

## The pipeline

The compiler (`cmd/compile`, often called "gc") turns one package at a time into an object file. The linker (`cmd/link`) joins all the object files and the runtime into one executable. Both are written in Go.

| Stage | What happens |
|---|---|
| **Scanning** | Source text becomes tokens: identifiers, keywords, literals, operators. Automatic semicolons are inserted here, which is why `{` can't start a new line. |
| **Parsing** | Tokens become a syntax tree. Syntax errors come from here. |
| **Type checking** | The `types2` checker resolves every name, computes every type, checks assignments, evaluates constants and instantiates generics. Type errors come from here. |
| **IR construction** | The typed tree becomes the compiler's own intermediate representation, which is easier to optimise. |
| **Inlining** | Small functions are copied into their callers. |
| **Devirtualisation** | Interface calls whose concrete type is known become direct calls. |
| **Escape analysis** | Stack or heap, for every variable. Runs after inlining, so an inlined constructor's result can stay on the stack. |
| **SSA** | Each function is rewritten so every value is assigned exactly once, then about fifty optimisation passes run. |
| **Code generation** | SSA is lowered to machine instructions for the target (amd64, arm64, riscv64…), registers are allocated, and Go's assembler encodes them. |
| **Linking** | Symbols are resolved, unreachable functions removed, run-time tables written, and an ELF, Mach-O or PE file produced. |

The public `go/ast`, `go/parser` and `go/types` packages do the front half of this for tools like `gofmt`, `gopls` and linters.

![Flowchart: the Go compiler scans source into tokens, parses them into a syntax tree, type checks it, builds its own IR, inlines small functions, devirtualises interface calls, runs escape analysis, converts to SSA with about fifty passes, and generates machine code; the linker then joins the object files and the runtime into one executable](/diagrams/go/compiler-internals.svg)

## Inlining

Inlining copies a small function's body into its caller. It saves the call, but the real benefit is what it enables: escape analysis, constant folding and bounds-check elimination can now see through the boundary.

A function is inlined when its estimated cost is under a budget of 80 "nodes", roughly 80 simple operations. Loops, `defer`, `recover` and calls that themselves can't be inlined push the cost up. That's what happened in the opening story: the logging call cost more than the rest of the function.

```bash
go build -gcflags=-m ./...
# ./price.go:12:6: can inline applyDiscount
# ./order.go:40:21: inlining call to applyDiscount
```

`-gcflags='-m -m'` also prints why a function wasn't inlined, including its cost. The usual fix is to move the rare, expensive part (logging, error formatting) into a separate function so the hot path stays small.

## Devirtualisation and PGO

A call through an interface is indirect, which blocks inlining. When the compiler can prove which concrete type the interface holds, it replaces the call with a direct one, which can then be inlined.

**Profile-guided optimisation** (PGO, Go 1.21) takes this further. Put a CPU profile from production in the main package directory as `default.pgo`, and `go build` uses it automatically: hot call sites get a much bigger inlining budget, and hot interface calls get a fast path for the type the profile says is most common. Typical gains are 2–14% with no code change. The [profiling lesson](/learn/go/profiling-optimization) shows how to collect the profile.

## SSA and its passes

In SSA form, every value is assigned once, which makes data flow explicit and most optimisations straightforward. Among the passes:

| Pass | Effect |
|---|---|
| Constant folding | `60 * 60 * 24` becomes `86400` at compile time. |
| Dead code elimination | `if debug { … }` with `const debug = false` disappears from the binary. Values never used are removed. |
| Common subexpression elimination | The same computation done twice is done once. |
| Nil check elimination | A pointer already checked isn't checked again. |
| Bounds check elimination | Index checks the compiler can prove safe are removed. |

### Bounds checks

Every `s[i]` is checked against `len(s)`, and an out-of-range index panics. The "prove" pass removes checks it can show are redundant, such as `s[i]` inside `for i := range s`. You can see the ones that remain:

```go
func sum4(s []int) int { return s[0] + s[1] + s[2] + s[3] } // 4 checks

func sum4hint(s []int) int {
	_ = s[3] // one check up front...
	return s[0] + s[1] + s[2] + s[3] // ...proves the other four safe
}
```

```bash
go build -gcflags=-d=ssa/check_bce/debug=1 .
# ./main.go:7:34: Found IsInBounds   (four of these for sum4)
# ./main.go:10:7: Found IsInBounds   (one for sum4hint)
```

This matters only in the tightest loops, such as parsers, hashing and codecs. Everywhere else, bounds checks are cheap and worth keeping.

## Calling convention and code generation

Since Go 1.17, function arguments and results are passed in registers rather than on the stack, which made typical programs about 5% faster. `go build -gcflags=-S` prints the generated assembly, and `GOSSAFUNC=sum4 go build` writes `ssa.html`, an interactive page showing the function after every pass.

Go 1.27 added size-specialised allocation: for objects under 80 bytes, the compiler calls an allocation routine specialised for that size, which makes those allocations up to 30% cheaper.

## The linker and the build cache

The linker resolves references between packages, drops unreachable functions, writes the tables the runtime needs (`pclntab` for stack traces, type metadata, GC pointer maps), and emits debug information.

```bash
go build -ldflags="-s -w -X main.version=1.4.0" # strip symbols, set a variable
go version -m ./app                               # modules and settings baked into a binary
go tool nm -size -sort size ./app | head          # what makes it big
```

Compiled packages and test results are cached under `go env GOCACHE`, keyed by a hash of every input: source, flags, toolchain version. Only packages whose inputs changed are recompiled, in parallel and in dependency order, which is why a second build is nearly instant. `go clean -cache` empties the cache.

Cross-compiling pure Go code needs no extra toolchain: `GOOS=linux GOARCH=arm64 go build` works from any machine. Code that uses cgo needs a C cross-compiler too.

## Questions interviewers ask

- **What are the main stages of the Go compiler?** Parse, type check, build IR, inline, devirtualise, escape analysis, SSA optimisation, code generation, then linking.
- **What decides whether a function is inlined?** Its estimated cost against a budget of 80 nodes. Loops, `defer` and non-inlinable calls add cost; PGO raises the budget for hot call sites.
- **Why does inlining matter beyond saving a call?** It lets escape analysis and other optimisations see across the call, so values can stay on the stack.
- **What is devirtualisation?** Replacing an interface call with a direct call when the concrete type is known, which also allows inlining.
- **What is PGO and how do you use it?** Profile-guided optimisation: put a production CPU profile in `default.pgo` and `go build` uses it to inline and devirtualise hot paths.
- **What is SSA?** A form where every value is assigned once, used by the compiler's optimisation passes.
- **How do you see which bounds checks remain?** `-gcflags=-d=ssa/check_bce/debug=1`.
- **How are arguments passed since Go 1.17?** In registers.
