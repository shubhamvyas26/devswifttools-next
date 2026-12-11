---
title: How a CPU runs your code
summary: >-
  What actually executes when your program runs: machine instructions,
  registers, pipelines and branch prediction, and why the same code builds
  differently for x86-64 and ARM64.
status: published
updated: '2026-12-11'
level: beginner
---

# How a CPU runs your code

You move a service from Intel machines to cheaper ARM instances (AWS Graviton, or an Apple Silicon laptop for development). The Go service starts fine. The Docker image for the Python service crashes at once with `exec format error`.

Nothing is wrong with the code. The image contains a binary compiled for x86-64, and the new CPU only understands ARM64 instructions. A CPU can't run "a program". It runs machine instructions from one specific instruction set, and everything above that, every language and runtime, exists to turn your code into those instructions.

## From your code to instructions

![Flowchart: source code such as total += price * qty goes through a compiler or JIT, ahead of time for Go, Rust and C or at run time for Java and JavaScript, and becomes machine code such as imul and add instructions; machine code operates on registers, a few dozen of the fastest storage there is, and targets one architecture, x86-64 or ARM64, so the same program needs a build per architecture](/diagrams/os-cpu/compile.svg)

A line like `total += price * qty` becomes a handful of instructions: load `price` and `qty` into **registers**, multiply them, add to `total`, store the result. Registers are tiny storage slots inside the core, a few dozen of them, and nearly every instruction works on them.

Who does the translation depends on the language:

- **Go, Rust, C, C++ and Swift** compile ahead of time to machine code for one architecture. You build once per target: `GOARCH=arm64 go build`.
- **Java, C# and JavaScript** compile to bytecode or ship source, then a **JIT** compiler inside the runtime turns hot code into machine code while the program runs. The same JAR runs anywhere a JVM exists.
- **Python and Ruby** are mostly interpreted, but their C extensions (NumPy, database drivers) are machine code and must match the CPU. That's the binary that crashed above. Build multi-architecture images with `docker buildx build --platform linux/amd64,linux/arm64`.

There are two instruction sets that matter for servers and laptops today: **x86-64** (Intel, AMD) and **ARM64** (Apple M-series, AWS Graviton, Google Axion, Microsoft Cobalt, nearly every phone). RISC-V is growing in embedded chips and is worth knowing about, but you're unlikely to deploy a backend on it yet.

## What a core does

![Flowchart: a core fetches the next instruction at the program counter, decodes which operation and registers it uses, executes it in the ALU, does any memory load or store via the caches, and writes the result back to a register, then moves to the next instruction. Real cores overlap these stages for many instructions and run them out of order](/diagrams/os-cpu/cycle.svg)

In the simple picture, a core repeats five steps: **fetch** the instruction the program counter points to, **decode** it, **execute** it, access **memory** if needed, and **write back** the result. A modern core runs at 3 to 5 GHz, so each cycle is a fraction of a nanosecond.

Real cores are far cleverer than that loop, and the tricks explain some surprising performance behaviour:

- **Pipelining.** Different instructions are in different stages at the same moment, like an assembly line.
- **Superscalar, out-of-order execution.** A core can start several instructions per cycle and reorder them when one is waiting for data, as long as the result looks the same.
- **Branch prediction.** At an `if`, the core guesses which way it will go and runs ahead speculatively. A wrong guess throws that work away and costs around 15 to 20 cycles. In a tight loop over unpredictable data, those misses can dominate.
- **SIMD.** Vector instructions (AVX on x86, NEON and SVE on ARM) apply one operation to 4, 8 or 16 values at once. Compilers and libraries like NumPy use them for you.

Speculation also has a security cost. **Spectre** and **Meltdown** (2018) showed that speculative work leaves traces in the caches that can leak secrets between programs. Operating systems and browsers still carry mitigations for them, some of which cost performance on system calls.

## Many cores, not faster cores

Clock speeds stopped climbing around 2005, because of heat. Since then, chips get faster mostly by adding cores: 8 to 16 on a laptop, 64 to 192 on a server. A single-threaded program can't use them. That's why concurrency, the topic of a later lesson, matters so much: your program only gets faster on new hardware if it can run work in parallel.

Many CPUs also mix core types. Apple's chips and recent Intel ones combine performance and efficiency cores, and the operating system decides which work goes where.

## Mistakes that bite

### Assuming one architecture

Native dependencies, prebuilt binaries in `node_modules`, and base images all have an architecture. Build and test images for every platform you deploy to, and check `uname -m` when something mysteriously won't start.

### Micro-optimising without measuring

The CPU reorders and predicts so aggressively that "obviously faster" code often isn't. Measure with a profiler or benchmark first. Usually, memory access patterns, the next lesson, matter far more than instruction counts.

## Questions interviewers ask

- **What is an instruction set architecture?** The set of machine instructions a CPU understands, such as x86-64 or ARM64. Binaries are built for one.
- **What are registers?** A few dozen small, extremely fast storage slots inside each core that instructions operate on.
- **Compiled versus JIT versus interpreted?** Compiled ahead of time to machine code, compiled to machine code at run time, or executed by an interpreter step by step.
- **What is branch prediction?** The core guessing the outcome of a branch and running ahead. A wrong guess wastes the work.
- **Why do we have many cores instead of faster ones?** Heat and power limit clock speeds, so extra transistors go into more cores.
- **What was Spectre?** An attack that uses speculative execution's side effects on caches to read memory the attacker shouldn't see.
