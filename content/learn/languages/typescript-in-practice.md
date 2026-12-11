---
title: TypeScript in practice
summary: >-
  Using TypeScript's type system to prevent real bugs: strict mode, unknown
  over any, discriminated unions and exhaustive checks, validating data at
  the edges, and where the tooling is going with Node type stripping and the
  Go-based compiler.
status: published
updated: '2026-12-11'
level: intermediate
---

# TypeScript in practice

A new payment status, `"refunded"`, is added to the API. The checkout page has a `switch` over the status that renders a badge, and nobody remembers to update it. For a week, refunded orders show no badge at all, and support gets confused calls. The code compiled the whole time.

TypeScript could have caught it at compile time, with one helper and a type that lists every status. Most of TypeScript's value comes from a handful of patterns like this one, plus the discipline to keep `any` out.

## Settings that matter

Turn on `"strict": true`, which enables null checks, `noImplicitAny` and more. Then add:

- `noUncheckedIndexedAccess`: `arr[i]` and `record[key]` include `undefined`, which is what they really return.
- `exactOptionalPropertyTypes`: an optional property can't be set to `undefined` by accident.
- A lint rule that bans `any` (typescript-eslint's `no-explicit-any`, or Biome's equivalent).

Use **`unknown`** instead of `any` for values you don't know yet. `unknown` forces you to check before use. `any` silently turns the checker off for everything it touches.

## Unions and exhaustive checks

![Flowchart: a result of type Ok or Err goes through if result.ok, which checks the discriminant; when true, result is narrowed to Ok and result.value is available; when false, result is Err and result.error is available; a default branch calling assertNever(result) gives a compile error if a case is added later](/diagrams/lang-ts/narrow.svg)

A **discriminated union** gives each variant a literal tag, and TypeScript **narrows** the type inside each branch:

```ts
type Status = 'pending' | 'paid' | 'failed' | 'refunded'

function badge(s: Status): string {
  switch (s) {
    case 'pending': return 'Waiting'
    case 'paid': return 'Paid'
    case 'failed': return 'Failed'
    default: return assertNever(s) // error: 'refunded' is not assignable to never
  }
}
const assertNever = (x: never): never => { throw new Error(`unexpected ${x}`) }
```

When a new status is added, every `switch` that forgot it stops compiling. That's the fix for the bug above. Model state the same way: `{ state: 'loading' } | { state: 'ok'; data: User } | { state: 'error'; error: string }` makes impossible states, like having data and an error at once, impossible to write.

Other tools worth knowing: `satisfies` checks a value against a type without widening it, `as const` keeps literal types, and `Readonly<T>` and `readonly` arrays stop accidental mutation.

## Types stop at the edges

![Flowchart: JSON, environment variables and form input arrive as unknown; a schema check with Zod, Valibot or ArkType parses it; valid data becomes a typed User value trusted from then on; invalid data is rejected with a clear error](/diagrams/lang-ts/boundary.svg)

Types are erased when TypeScript compiles, so nothing checks a value at run time unless you do. `const user = (await res.json()) as User` is a promise you haven't kept. Parse outside data with a schema library and get the type from the schema, so the two can't drift apart:

```ts
const User = z.object({ id: z.string(), email: z.string().email() })
type User = z.infer<typeof User>
const user = User.parse(await res.json()) // throws with a clear message if wrong
```

Do this for API responses, request bodies, environment variables, `localStorage` and messages from queues.

## Where the tooling is going

- **Node.js runs TypeScript directly** by stripping the types (on by default since Node 23.6 and 22.18), as do Deno and Bun. Type checking is still a separate `tsc --noEmit` step in CI. Enable `erasableSyntaxOnly` (TypeScript 5.8+) to avoid features like `enum` and namespaces that can't simply be stripped.
- **TypeScript 7** is a port of the compiler to Go, about ten times faster on large codebases, with the same type system. Large monorepos are the big winners.
- Bundlers and linters around it are now mostly written in Rust or Go (esbuild, SWC, Oxc, Biome, Rolldown in Vite).

## Questions interviewers ask

- **`any` versus `unknown`?** `any` disables checking. `unknown` accepts anything but must be narrowed before use.
- **What is a discriminated union?** A union whose variants share a literal tag field, so TypeScript can narrow by checking it.
- **How do you make a switch exhaustive?** Narrow to `never` in the default branch, so a missing case fails to compile.
- **Do TypeScript types exist at run time?** No. They're erased. Validate outside data with a schema.
- **`interface` versus `type`?** Mostly interchangeable for objects. Interfaces can be merged and extended. `type` also covers unions and mapped types.
- **What does `satisfies` do?** It checks a value against a type while keeping the value's more specific inferred type.
