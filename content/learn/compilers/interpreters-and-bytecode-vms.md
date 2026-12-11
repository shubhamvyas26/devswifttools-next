---
title: Interpreters and bytecode virtual machines
summary: >-
  Tree-walking interpreters, why most real interpreters compile to bytecode
  first, how a stack-based VM executes it, and what CPython's dis module
  shows about your own code.
status: published
updated: '2026-12-11'
level: intermediate
---

# Interpreters and bytecode virtual machines

You add a formula feature to your app: users type expressions like `(price - cost) / price`, and your tree-walking interpreter evaluates them. It's fine for one formula. Then a report runs a formula over 5 million rows and takes 40 seconds, most of it inside your `eval` function.

Each evaluation walks the same tree again: a function call per node, a type switch per node, pointers chased all over memory. Real interpreters avoid that by compiling the tree **once** into a flat list of simple instructions, **bytecode**, and running that in a tight loop. The same change, done in an afternoon, usually makes this kind of code several times faster.

## Two designs

![Flowchart comparing two designs: a tree-walking interpreter calls eval recursively on syntax tree nodes scattered in memory, simple but slow; a bytecode VM compiles the tree once into flat instructions such as PUSH 1, PUSH 2, PUSH 3, MUL, ADD, then runs them in a fetch-dispatch loop, as in CPython, Lua and the JVM](/diagrams/cc-interp/tree.svg)

A **tree-walking interpreter** is the simplest correct design: `eval(node)` switches on the node type and calls itself on the children. It's perfect for config languages, templates and small DSLs, and it's where most language projects start.

A **bytecode VM** adds a compile step. The compiler walks the tree once and emits instructions into an array. The VM then runs a loop: fetch the next instruction, dispatch on its opcode, repeat. That's faster because:

- instructions sit next to each other in memory, so the CPU caches love them
- there's no recursion and no tree to chase
- work like resolving variable names to slots happens once, at compile time

CPython, Ruby (YARV), Lua, Erlang (BEAM), the JVM and .NET all use bytecode.

## A stack machine

![Sequence diagram of a stack machine running 1 + 2 * 3: PUSH 1 gives [1]; PUSH 2 gives [1, 2]; PUSH 3 gives [1, 2, 3]; MUL pops 2 and 3 and pushes 6, giving [1, 6]; ADD pops 1 and 6 and pushes 7](/diagrams/cc-interp/stack.svg)

Most bytecode VMs are **stack machines**: instructions take their operands from a stack and push results back. Compiling an expression is a post-order walk: emit the children, then the operator. It's simple to compile for and gives compact code. **Register machines** (Lua since 5.0, Android's Dalvik and ART) name their operands instead, which means fewer instructions per operation, at the cost of a more complex compiler.

The core of a VM is a loop and a switch:

```go
for {
	op := code[ip]; ip++
	switch op {
	case PUSH: stack = append(stack, consts[code[ip]]); ip++
	case ADD:  b, a := pop(), pop(); push(a + b)
	case MUL:  b, a := pop(), pop(); push(a * b)
	case RET:  return pop()
	}
}
```

Production VMs speed up the dispatch itself (computed gotos in C, threaded code) and add **superinstructions** that fuse common pairs.

## Seeing real bytecode

Python lets you look:

```python
import dis
dis.dis(lambda price, cost: (price - cost) / price)
#  LOAD_FAST_LOAD_FAST  (price, cost)
#  BINARY_OP            10 (-)
#  LOAD_FAST            0 (price)
#  BINARY_OP            11 (/)
#  RETURN_VALUE
```

(Exact opcodes change between Python versions.) Since 3.11, CPython also **specialises** instructions as they run: a `BINARY_OP` that keeps seeing two floats is rewritten in place into a float-only version, one of the reasons 3.11 was 25% faster than 3.10. CPython 3.13 added an experimental JIT on top. The JVM equivalent is `javap -c`, and for Lua it's `luac -l`.

## Mistakes that bite

### Re-parsing on every call

Parse and compile a formula once, cache the result, and run it many times. Most of the 40 seconds above can go to repeated parsing alone.

### Building your own language when one exists

For user-defined expressions, a sandboxed embeddable language is usually safer and faster than your own: **CEL** (used by Kubernetes and Envoy for policies), **Lua**, **Starlark** (Bazel's Python dialect) or **expr** in Go. They come with limits on run time and memory, which matters when the code comes from users.

### No limits on untrusted code

An interpreter that runs user input needs a step or time budget and a memory limit, or one `while true` takes your service down.

## Questions interviewers ask

- **Tree-walking interpreter versus bytecode VM?** Walking evaluates the AST directly. A VM compiles to a flat instruction list first, which runs much faster.
- **What is a stack machine?** A VM whose instructions pop operands from a stack and push results, like PUSH, PUSH, ADD.
- **Stack VM versus register VM?** Register VMs need fewer instructions per operation but a more complex compiler.
- **What does CPython do with your source?** Compiles it to bytecode (cached in `.pyc` files) and runs it in its VM, specialising hot instructions since 3.11.
- **How do you run user-written expressions safely?** Use a sandboxed language like CEL or Lua with time and memory limits, and compile once.
