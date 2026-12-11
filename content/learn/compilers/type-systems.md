---
title: Type systems
summary: >-
  Static, dynamic and gradual typing, what a type checker actually proves,
  type inference, generics and variance, and why TypeScript lets some wrong
  programs through on purpose.
status: published
updated: '2026-12-11'
level: intermediate
---

# Type systems

A TypeScript service compiles cleanly, then crashes in production with `Cannot read properties of undefined (reading 'email')`. The type said `user: User`. The value came from `JSON.parse`, which returns `any`, and `any` switched the checker off for everything it touched.

Types are a promise the checker makes about your program, and it's worth knowing exactly what it promises. In TypeScript the promise stops wherever `any`, type assertions or unchecked input come in. In Rust or Haskell it covers much more. Knowing the difference tells you where to add validation, such as a schema check with Zod or Valibot on every piece of outside data.

## When types are checked

![Flowchart: when is a type error caught? At compile time with static typing, as in Go, Rust, Java, TypeScript and Kotlin; at run time with dynamic typing, as in Python, JavaScript and Ruby; adding annotations to a dynamic language gives gradual typing, as in TypeScript, mypy and Sorbet](/diagrams/cc-types/kinds.svg)

- **Static typing** checks before the program runs. A whole class of mistakes, like passing a string where a number is expected or calling a method that doesn't exist, never reaches production, and editors can offer accurate completion and safe renames.
- **Dynamic typing** checks as the program runs: every value carries its type, and a wrong operation raises an error at that moment. It's quicker to start with and more flexible, and errors show up later.
- **Gradual typing** adds optional annotations to a dynamic language: TypeScript for JavaScript, type hints with mypy or Pyright for Python, Sorbet for Ruby. Annotated code is checked, unannotated code isn't, and the edges between them are where bugs hide. A proposal to let JavaScript itself accept type annotations (and ignore them) is going through TC39, and Node.js can already run `.ts` files by stripping the types.

A separate axis is **strong versus weak**: whether the language converts values silently. JavaScript's `"5" * 2 === 10` is weak. Python's `"5" * 2 == "55"` is a defined operation, but `"5" + 2` is an error.

## What a checker proves

A type checker walks the syntax tree, works out the type of each expression, and checks every use against the rules. A type system is **sound** if a program that passes can't hit a type error at run time. Rust, OCaml and Haskell aim for soundness, with explicit escape hatches like `unsafe`.

TypeScript is **deliberately unsound** in places, so it can describe real JavaScript code comfortably: `any`, type assertions (`as User`), array indexing that assumes the element exists, and some parameter variance rules. Turn on `strict` and `noUncheckedIndexedAccess`, ban `any` in lint rules, and validate data at the boundaries.

## Inference

![Flowchart: from let n = 10 the checker infers n is a number; from fn double(x) = x * 2 it infers x is a number because * needs numbers; so double(n) checks, number in and number out; but double("hi") fails before running because a string is not a number](/diagrams/cc-types/infer.svg)

You don't have to write every type. **Type inference** works them out from how values are used. Local inference (`let n = 10`, `x := 10` in Go, `var` in Java) is everywhere. Languages from the ML family, Haskell, OCaml, F# and much of Rust, infer most types inside a function using **Hindley-Milner**-style unification, which collects constraints like "x is used with `*`, so x is a number" and solves them.

Most languages still ask you to annotate function signatures. That's a design choice, not a limit: signatures are documentation, and they keep error messages local.

## Generics and variance

**Generics** let one function work for many types while keeping them checked: `func Map[T, U any](xs []T, f func(T) U) []U` in Go (since 1.18), `fn first<T>(xs: &[T]) -> Option<&T>` in Rust.

**Variance** answers a subtle question: if `Cat` is a subtype of `Animal`, is a list of cats a list of animals? For reading, yes. For writing, no, because someone could add a dog. Languages handle this with variance annotations (`out T` and `in T` in Kotlin and C#, `? extends` in Java). Arrays in Java and TypeScript get it wrong on purpose for convenience, which is a known source of runtime errors.

## Questions interviewers ask

- **Static versus dynamic typing?** Static checks types before running. Dynamic checks them as each operation runs.
- **Strong versus weak typing?** Whether the language silently converts values between types.
- **What is type inference?** The compiler working out types from how values are used, so you don't have to write them.
- **What does sound mean for a type system?** A well-typed program can't hit a type error at run time.
- **Why is TypeScript unsound?** On purpose, to model real JavaScript: `any`, assertions and some variance rules let wrong programs through.
- **What is variance?** Whether a generic type follows its parameter's subtyping, for example whether a list of cats is a list of animals.
- **Where do you still need runtime checks in a typed language?** At boundaries: JSON, user input, databases and other services.
