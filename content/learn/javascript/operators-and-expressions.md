---
title: Operators and expressions
summary: >-
  JavaScript's operators and the type coercion behind them: why == is
  dangerous and === isn't, + joining strings, short-circuit logic, ??, ?.,
  logical assignment, comparisons of strings and numbers, and the few
  precedence rules worth remembering.
status: published
updated: '2026-12-06'
level: beginner
---

# Operators and expressions

A checkout form has an optional "quantity" field. The handler treats zero as "remove from cart":

```js
if (form.quantity == 0) {
  removeItem(id);
}
```

A customer leaves the field empty and clicks *Update*. The item disappears from their cart. `form.quantity` is the empty string `""`, and `"" == 0` is `true`: `==` converted the string to a number first, and an empty string becomes `0`.

JavaScript converts types automatically in many operators. That conversion, called **coercion**, follows fixed rules, but they're rarely the rules you'd guess. This lesson covers the operators you use every day and where coercion sneaks into them.

## Equality: use ===

| Expression | `==` | `===` |
|---|---|---|
| `"" == 0` | `true` | `false` |
| `"0" == false` | `true` | `false` |
| `null == undefined` | `true` | `false` |
| `[] == ""` | `true` | `false` |
| `null == 0` | `false` | `false` |

`===` (strict equality) compares without converting: different types are never equal. `==` (loose equality) converts first, by rules few people remember. Use `===` and `!==` everywhere. The one common exception is `x == null`, which is true for both `null` and `undefined` and is a recognised idiom, but `x ?? fallback` usually expresses the intent better.

Two values are special even for `===`:

- `NaN === NaN` is `false`. Use `Number.isNaN(x)`.
- `-0 === 0` is `true`. `Object.is(-0, 0)` is `false`, and `Object.is(NaN, NaN)` is `true`; it's "same value", used by React and `Map` keys.

Objects compare by reference: `{} === {}` is `false`, because they're two different objects. Comparing contents needs a deep-equality function.

`array.includes(NaN)` finds `NaN`, but `array.indexOf(NaN)` doesn't: `includes` uses "same value zero" comparison, `indexOf` uses `===`.

## Arithmetic and +

```js
2 ** 10      // 1024
-7 % 3       // -1  (remainder keeps the sign of the left side)
7 / 0        // Infinity
0 / 0        // NaN
Math.trunc(-2.5) // -2
```

`+` adds numbers but **joins** if either side is a string, and it works left to right:

```js
1 + 2 + "3"  // "33"
"1" + 2 + 3  // "123"
"3" - 1      // 2   (- only means subtraction, so it converts)
```

Convert input explicitly before doing maths: `Number(str)` (strict: `Number("12px")` is `NaN`) or `parseInt(str, 10)` (lenient: `parseInt("12px", 10)` is `12`). Unary `+str` is shorthand for `Number(str)`, but note `+""` is `0`, which is how the opening bug would have happened even with `===` on a converted value. Validate that a field isn't empty first.

## Comparing

`<` and `>` compare strings alphabetically by UTF-16 code unit, and numbers numerically. Mixed, they convert to numbers:

```js
"10" < "9"   // true  (string comparison: "1" comes before "9")
10 < "9"     // false (number comparison)
```

Sorting has the same trap: `[10, 9, 1].sort()` sorts as strings, giving `[1, 10, 9]`. Pass a comparator, `(a, b) => a - b`. For human-language text, `a.localeCompare(b)` or `Intl.Collator` sort correctly for the user's language.

## Logical operators short-circuit

![Diagram: for count = 0, count || 10 gives 10 because 0 is falsy, while count ?? 10 gives 0 because ?? only replaces null and undefined](/diagrams/javascript/operators-and-expressions.svg)

`&&` and `||` return one of their operands, not necessarily a boolean, and stop as soon as the answer is known:

```js
user && user.name        // user.name, or the falsy user
input || "default"       // input, unless it's falsy
```

The **falsy** values are `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined` and `NaN`. Everything else is truthy, including `"0"`, `[]` and `{}`.

Because `||` treats `0` and `""` as missing, use the newer operators for defaults and optional access:

| Operator | Meaning | Example |
|---|---|---|
| `??` | Right side only if left is `null` or `undefined` | `count ?? 10` keeps `0` |
| `?.` | Stop and give `undefined` if the left is `null` or `undefined` | `order?.customer?.email`, `fn?.()`, `arr?.[0]` |
| `??=` | Assign if `null` or `undefined` | `opts.retries ??= 3` |
| `\|\|=` | Assign if falsy | `name \|\|= "anon"` |
| `&&=` | Assign if truthy | `user &&= sanitize(user)` |

`?.` is for values that are legitimately optional. Sprinkling it everywhere hides bugs that should have thrown.

## Other operators worth knowing

| Operator | Use |
|---|---|
| `cond ? a : b` | Choose a value. Keep it to one level; nested ternaries are hard to read. |
| `typeof x` | Type as a string; safe on undeclared names. |
| `x instanceof C` | Is `C.prototype` in `x`'s prototype chain? |
| `"key" in obj` | Does the property exist (including inherited)? `Object.hasOwn(obj, "key")` for own properties. |
| `...` | Spread into arrays, objects and calls ([destructuring and spread](/learn/javascript/destructuring-and-spread)). |
| `delete obj.key` | Remove a property. |
| `&`, `\|`, `^`, `<<`, `>>` | Bitwise; they convert to 32-bit integers, so `x \| 0` truncates. Rare outside flags and low-level code. |

## Precedence

You don't need the full table. Remember:

- `*`, `/`, `%` before `+`, `-`; `**` before both, and it's right-associative (`2 ** 3 ** 2` is `2 ** 9`).
- Comparison before `&&`, and `&&` before `||`.
- `??` can't be mixed with `&&` or `||` without parentheses: `a || b ?? c` is a syntax error, deliberately.
- When in doubt, add parentheses. They cost nothing and help the next reader.

## Questions interviewers ask

- **What's the difference between `==` and `===`?** `===` compares without type conversion; `==` converts first. Use `===`.
- **What does `"1" + 2 + 3` give?** `"123"`: once a string is involved, `+` joins.
- **What are the falsy values?** `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`.
- **What's the difference between `??` and `||`?** `??` only falls back on `null`/`undefined`; `||` on any falsy value.
- **Why is `NaN === NaN` false, and how do you test for NaN?** NaN is defined as unequal to everything; use `Number.isNaN`.
- **What does `Object.is` do differently from `===`?** It treats `NaN` as equal to itself and distinguishes `-0` from `0`.
- **Why does `[10, 9, 1].sort()` give `[1, 10, 9]`?** The default sort compares as strings; pass `(a, b) => a - b`.
- **Do `&&` and `||` return booleans?** No, they return one of their operands.
