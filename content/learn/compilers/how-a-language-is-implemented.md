---
title: How a programming language is implemented
summary: >-
  The five stages every compiler and interpreter shares, from source text to
  something a machine can run, and why knowing them makes you better at
  reading error messages, writing tooling and choosing languages.
status: published
updated: '2026-12-11'
level: beginner
---

# How a programming language is implemented

You write a config file in a small rules language your team invented. One day a rule like `price > 10 and not discounted or vip` starts matching the wrong customers. Nobody can say how the evaluator reads it: is it `(a and not b) or c`, or `a and not (b or c)`? The answer lives in a 600-line function of string splits and regexes that nobody wants to touch.

That function was a language implementation built without the standard parts. Every real one, from a JSON parser to the Go compiler, is built from the same few stages, and each stage answers one question cleanly. Learn the stages and you can build small languages safely, write linters and code generators, and make sense of what your compiler is complaining about.

## The five stages

![Flowchart: source text such as let total = price * 2 goes to the lexer, which turns characters into tokens; the parser turns tokens into a syntax tree; the checker resolves names and checks types; the back end interprets the tree, emits bytecode or emits machine code](/diagrams/cc-pipeline/stages.svg)

1. **Lexing** turns a string of characters into **tokens**: `let`, `total`, `=`, `price`, `*`, `2`. It answers "what are the words?"
2. **Parsing** turns tokens into a **syntax tree** (AST) according to a grammar. It answers "how do the words group?", which is exactly the question the rules language got wrong.
3. **Checking** walks the tree to resolve names (which `total` is this?) and check types. It answers "does this make sense?"
4. **Lowering and optimising** turn the tree into a simpler **intermediate representation** (IR) and improve it.
5. **The back end** produces something runnable: it interprets the IR directly, emits **bytecode** for a virtual machine, or emits **machine code**.

The first three are the **front end**, which knows the language. The last two are the **back end**, which knows the target. Keeping them apart is the most important design idea in the field.

## Where real languages end up

![Flowchart: front ends for Rust, Swift, C via Clang and Zig all produce LLVM IR, one shared optimiser, which produces machine code for x86-64 and ARM64 and also WebAssembly, which runs in browsers and servers](/diagrams/cc-pipeline/targets.svg)

Because front and back ends meet at an IR, they can be shared. **LLVM** is the best-known example: Clang (C and C++), Rust, Swift and Zig all produce LLVM IR, and reuse its optimiser and code generators for every CPU. Writing a new language then mostly means writing a front end.

Not everyone shares. Go has its own back end, which is a big part of why it compiles so fast. The JVM and V8 compile at run time instead (the JIT lesson covers that). **WebAssembly** has become a target in its own right: version 3.0 (2025) added garbage collection, 64-bit memory and exceptions, which lets languages like Kotlin, Dart and Java compile to it without shipping their own collector.

## Compiler or interpreter?

The difference is just which stage runs at the end:

- A **compiler** translates the whole program ahead of time and stops. You run its output later. Go, Rust, C.
- An **interpreter** runs the program as it reads it, from the tree or from bytecode. Python, Ruby, Lua.
- Most popular runtimes do both: they interpret first, then **JIT-compile** hot code to machine code. Java, C#, JavaScript, and since 3.13 an experimental JIT in CPython.

"Is Python compiled or interpreted?" really has the answer "both": CPython compiles your source to bytecode (the `.pyc` files) and interprets that.

## Where you'll use this

Most developers never write a production compiler, but the same stages show up everywhere:

- **Linters, formatters and codemods** are parse, inspect the tree, then print. ESLint, Prettier, `gofmt`, Ruff and Biome all work on syntax trees.
- **Editors** parse as you type. **Tree-sitter** gives syntax trees for highlighting in Neovim, Zed, Helix and GitHub, and **language servers** (LSP) run a compiler's front end to give completion and errors.
- **Query languages and config DSLs**: SQL, GraphQL, CEL, jq and your team's rules language all need a lexer and a parser.
- **Faster tooling**: much of the JavaScript toolchain was rewritten in Go and Rust for speed (esbuild, SWC, Biome, Oxc), and Microsoft is porting the TypeScript compiler itself to Go (TypeScript 7), around ten times faster.

## Questions interviewers ask

- **What are the stages of a compiler?** Lexing, parsing, semantic checking, optimisation on an IR, and code generation.
- **Front end versus back end?** The front end understands the source language. The back end understands the target machine. They meet at an IR.
- **Compiler versus interpreter?** A compiler translates ahead of time. An interpreter executes as it goes. Many runtimes interpret first and JIT-compile hot code.
- **What is an AST?** A tree that captures the structure of the program, without punctuation and whitespace.
- **Why is LLVM so widely used?** It's a shared optimiser and code generator, so a new language only needs a front end.
- **Is Python compiled or interpreted?** CPython compiles source to bytecode, then interprets the bytecode.
