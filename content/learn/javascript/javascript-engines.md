---
title: How JavaScript engines work
summary: >-
  What V8 and other engines do with your code: parsing, bytecode, tiered
  JIT compilation, hidden classes (shapes), inline caches, why delete
  and inconsistent object layouts slow code down, deoptimisation, and
  how to write code engines run well without micro-optimising.
status: published
updated: '2026-12-06'
level: advanced
---

# How JavaScript engines work

A data pipeline strips internal fields before sending records to a client:

```js
for (const record of records) {
  delete record.internalNotes;
}
```

Afterwards, the code that processes those records gets noticeably slower. In V8, two objects created the same way share a hidden **shape**, and fast code relies on that. `delete` doesn't just remove a property: V8 switches the object to a slower "dictionary mode" representation and it no longer shares a shape with its siblings. You can see it with V8's internal test functions (`node --allow-natives-syntax`):

```js
const a = { id: 1, price: 2, name: "x" };
const b = { id: 1, price: 2, name: "x" };
%HaveSameMap(a, b);      // true: same shape
delete a.name;
%HasFastProperties(a);   // false: now a dictionary
%HaveSameMap(a, b);      // false
```

Setting `a.name = undefined` instead keeps the fast shape; better still, build a new object without the field (`const { internalNotes, ...rest } = record`).

You don't need engine internals to write JavaScript. But knowing roughly what the engine does explains why some ordinary-looking code is slow and why "don't micro-optimise" is usually the right advice anyway.

## Engines and their pipeline

![Flowchart of V8's pipeline: source is parsed into an AST, compiled to bytecode and run by the Ignition interpreter; hot functions move up to the Sparkplug baseline compiler, then Maglev, then the TurboFan optimising compiler; when an optimisation assumption breaks, the code deoptimises back to bytecode](/diagrams/javascript/javascript-engines.svg)

| Engine | Used by |
|---|---|
| V8 | Chrome, Edge, Node.js, Deno |
| SpiderMonkey | Firefox |
| JavaScriptCore | Safari, Bun |

They differ in detail but share a design. Taking V8 as the example:

1. **Parse** the source into an abstract syntax tree. Function bodies are parsed lazily, only when first called, to speed up startup.
2. **Ignition**, the interpreter, compiles the tree to compact **bytecode** and runs it. While running, it records **type feedback**: which shapes and types each operation actually saw.
3. Functions that get warm are compiled by faster tiers: **Sparkplug** (a quick, non-optimising compiler), **Maglev** (a mid-tier optimiser) and, for the hottest code, **TurboFan**, which produces highly optimised machine code based on the feedback.
4. If an assumption turns out wrong, say a function that always saw numbers suddenly gets a string, the engine **deoptimises**: it throws the optimised code away and falls back to bytecode, to re-optimise later with better information.

This is **just-in-time (JIT) compilation**, and it's why JavaScript can run close to compiled-language speed in hot loops, as long as the code behaves consistently.

## Shapes and inline caches

JavaScript objects can gain and lose properties at any time, so a naive engine would look up every property in a hash table. Instead, engines give objects a hidden **shape** (V8 calls it a *map*, others *hidden class* or *structure*): a description of which properties exist, in which order, at which offsets. Objects built the same way share a shape, and properties are read at a fixed offset.

At each property access, the engine keeps an **inline cache**: "last time, the object had shape S, and `price` was at offset 2". If the next object has the same shape, the read is a single memory load.

| Inline cache state | Shapes seen | Speed |
|---|---|---|
| Monomorphic | 1 | Fastest |
| Polymorphic | 2–4 | Fast |
| Megamorphic | More | Generic lookup; much slower |

Shapes depend on **property order**: `{ id, price }` and `{ price, id }` have different shapes. Adding properties one at a time in different orders, or conditionally, creates many shapes.

## Writing engine-friendly code

Most of this comes down to consistency:

- **Initialise all properties up front**, in the same order. Class constructors and object literals do this naturally.
- **Don't `delete` properties** on hot objects; set them to `undefined`, or build a new object.
- **Keep types stable**: a variable or property that holds a number shouldn't sometimes hold a string.
- **Keep arrays homogeneous**: an array of small integers, an array of doubles and an array of mixed values use different internal representations ("elements kinds"), and adding one string to an array of numbers changes it for good. Avoid holes (`new Array(n)` without filling it).
- **Don't change prototypes** after creation (`Object.setPrototypeOf`).
- **Avoid `eval` and `with`**, which prevent many optimisations.

What you shouldn't do is rewrite readable code into clever tricks based on folklore. Engines change every release, and yesterday's trick may be today's slow path. Write clear code, measure with a profiler, and change what the profile shows ([performance](/learn/javascript/performance-optimization)).

## Garbage collection

Engines also manage memory. V8's collector, **Orinoco**, is generational: most objects die young, so new objects go into a small "young generation" that's collected quickly and often, and survivors are promoted to the "old generation", collected less often by a mostly concurrent mark-and-sweep. The [memory management lesson](/learn/javascript/memory-management) covers what that means for your code.

## WebAssembly

Engines also run **WebAssembly**, a compact binary format compiled from languages like C, C++, Rust and Go. It runs in the same sandbox at near-native speed and is used for heavy computation (image and video processing, games, databases in the browser). JavaScript and WebAssembly call each other; WebAssembly doesn't replace JavaScript, it complements it.

## Questions interviewers ask

- **Is JavaScript interpreted or compiled?** Both: modern engines interpret bytecode first and JIT-compile hot code to machine code.
- **What is a hidden class or shape?** An internal description of an object's layout, shared by objects with the same properties in the same order.
- **What is an inline cache?** A per-site record of the shapes seen, letting property access skip a lookup; monomorphic sites are fastest.
- **Why is `delete` slow?** It changes the object's shape, often to dictionary mode, making property access slower.
- **What is deoptimisation?** Discarding optimised code when its type assumptions fail and returning to the interpreter.
- **How does property order affect performance?** Different orders produce different shapes, making access sites polymorphic.
- **What are V8's compiler tiers?** Ignition (interpreter), Sparkplug, Maglev and TurboFan.
