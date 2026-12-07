---
title: Variables and data types
summary: >-
  let, const and var and why only two of them matter; the seven primitive
  types and objects; numbers that silently lose precision; BigInt and
  ES2026's lossless JSON parsing; typeof's quirks; and copying values
  versus sharing references.
status: published
updated: '2026-12-06'
level: beginner
---

# Variables and data types

An app loads orders from an API and links to each one by ID. Every link for one particular customer opens the wrong order. The API sends:

```json
{"id": 9007199254740993}
```

and the app sees:

```js
JSON.parse(text).id // 9007199254740992
```

Off by one, silently. Every JavaScript number is a 64-bit floating-point value, which represents integers exactly only up to 2⁵³ − 1 (`Number.MAX_SAFE_INTEGER`, about 9 quadrillion). Database IDs from other languages are often 64-bit integers and go beyond that. JSON parsing rounds them to the nearest number it can represent, and nothing warns you.

This lesson covers how JavaScript stores values: the types it has, where each one surprises people, and how variables hold them.

## Declaring variables

```js
const rate = 0.18;   // can't be reassigned
let total = 0;       // can be reassigned
total += 100;
```

| Keyword | Reassign? | Scope | Use |
|---|---|---|---|
| `const` | No | Block `{ }` | The default |
| `let` | Yes | Block | When the value really changes: counters, accumulators |
| `var` | Yes | Whole function, and hoisted | Never in new code |

`const` stops reassignment of the *variable*, not changes to an object it points at:

```js
const order = { status: "new" };
order.status = "paid"; // fine: the object changed, the binding didn't
```

`let` and `const` exist from the start of their block but can't be touched before their declaration line runs. Reading one too early throws `ReferenceError: Cannot access 'y' before initialization`; that window is called the **temporal dead zone**. `var` instead silently gives `undefined`, one of several reasons to avoid it. The [scope lesson](/learn/javascript/scope-and-closures) has the details.

## The types

JavaScript has seven **primitive** types and one structural type, `object`:

| Type | Examples | Notes |
|---|---|---|
| `number` | `42`, `3.14`, `NaN`, `Infinity` | 64-bit float for everything |
| `bigint` | `42n`, `2n ** 64n` | Integers of any size |
| `string` | `"hi"`, `` `total: ${n}` `` | Immutable UTF-16 text |
| `boolean` | `true`, `false` | |
| `undefined` | `undefined` | "No value yet": missing variables, properties, arguments |
| `null` | `null` | "Deliberately empty" |
| `symbol` | `Symbol("id")` | Unique keys; also built-in hooks like `Symbol.iterator` |
| `object` | `{}`, `[]`, functions, dates, maps | Everything else |

Primitives are immutable values. Objects are mutable and shared by reference (below).

### typeof

```js
typeof 42           // "number"
typeof 1n           // "bigint"
typeof Symbol()     // "symbol"
typeof function(){} // "function"
typeof []           // "object"   use Array.isArray
typeof null         // "object"   a bug from 1995, kept forever
```

Check for null with `x === null`, arrays with `Array.isArray(x)`, and errors with `Error.isError(x)` (ES2026), which also works across frames and realms where `instanceof` fails.

## Numbers

Because every number is a binary float:

```js
0.1 + 0.2              // 0.30000000000000004
0.1 + 0.2 === 0.3      // false
9007199254740993       // 9007199254740992
```

- **Money**: store integer cents (`1999`, not `19.99`), or use a decimal library. Format with `Intl.NumberFormat`.
- **Comparing floats**: compare within a tolerance, `Math.abs(a - b) < 1e-9`.
- **Large integers**: `Number.isSafeInteger(n)` tells you whether a number is exact.
- **`NaN`** ("not a number") results from invalid maths, such as `Number("12px")`. It isn't equal to anything, including itself; test it with `Number.isNaN(x)`.

### BigInt

`BigInt` holds integers of any size: `2n ** 64n` is `18446744073709551616n`. You can't mix it with numbers in arithmetic (`1n + 1` throws), and `JSON.stringify` refuses it: `Do not know how to serialize a BigInt`.

### Fixing the opening bug

The cleanest fix is on the API: send 64-bit IDs as strings, `"id": "9007199254740993"`. Many large APIs do exactly that. When you can't change the API, ES2026 lets a JSON reviver see the original source text before it's turned into a number:

```js
const data = JSON.parse(text, (key, value, ctx) =>
  key === "id" ? BigInt(ctx.source) : value
);
data.id // 9007199254740993n
```

And `JSON.rawJSON` goes the other way, writing exact digits into JSON output:

```js
JSON.stringify({ id: JSON.rawJSON(big.toString()) }) // {"id":9007199254740993}
```

## Strings

Strings are immutable: methods return new strings. Template literals interpolate and span lines:

```js
const msg = `Order ${id} total: ${formatCents(total)}`;
```

Strings are sequences of UTF-16 code units, so `"😀".length` is 2. The [strings lesson](/learn/javascript/strings-and-regular-expressions) covers Unicode properly.

## undefined, null and defaults

`undefined` means "nothing was ever put here"; `null` means "someone deliberately put nothing here". Code usually treats them the same, and two operators help:

```js
const name = input ?? "guest";     // only null or undefined trigger the default
const city = user?.address?.city;  // stops at null or undefined instead of throwing
```

Prefer `??` to `||` for defaults: `0 || 10` is `10`, because `||` treats every falsy value (`0`, `""`, `false`, `NaN`) as missing, while `0 ?? 10` is `0`.

## Values and references

![Diagram: copying a number copies the value, so changing b leaves a alone; copying an object copies a reference, so x and y point at the same object and a change through y shows through x](/diagrams/javascript/variables-and-data-types.svg)

Primitives are copied; objects are shared:

```js
let a = 5;
let b = a;
b++;              // a is still 5

const x = { n: 1 };
const y = x;
y.n = 2;          // x.n is 2 too: one object, two names
```

To copy an object, spread makes a **shallow** copy (`{ ...x }`, `[...arr]`), sharing nested objects. `structuredClone(x)` makes a **deep** copy, including dates, maps, sets and cycles (but not functions or class instances' methods). Passing an object to a function passes the reference, so the function can change the caller's object.

## Questions interviewers ask

- **What's the difference between `let`, `const` and `var`?** `const` can't be reassigned; `let` can; both are block-scoped. `var` is function-scoped and hoisted with `undefined`.
- **Can you change a `const` object?** Yes. `const` fixes the binding, not the object's contents.
- **What is the temporal dead zone?** The part of a block before a `let`/`const` declaration, where touching the variable throws.
- **Why is `0.1 + 0.2 !== 0.3`?** Numbers are binary floating point, which can't represent those decimals exactly.
- **What is `Number.MAX_SAFE_INTEGER`?** 2⁵³ − 1, the largest integer a number represents exactly. Use BigInt or strings beyond it.
- **Why is `typeof null` `"object"`?** A bug in the first implementation, kept for compatibility.
- **`??` or `||` for defaults?** `??`, because it only replaces `null` and `undefined`, not `0` or `""`.
- **How do you deep-copy an object?** `structuredClone`.
