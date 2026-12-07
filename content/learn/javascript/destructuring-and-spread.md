---
title: Destructuring, spread and rest
summary: >-
  Unpacking arrays and objects into variables with defaults, renaming and
  nesting; the crash when a nested part is missing; rest to collect the
  remainder; spread to copy, merge and pass arguments; and why every copy
  spread makes is shallow.
status: published
updated: '2026-12-06'
level: intermediate
---

# Destructuring, spread and rest

A profile page unpacks the user's address in one tidy line:

```js
const { name, address: { city } } = user;
```

It works for every test user. In production it crashes for anyone who never entered an address:

```text
TypeError: Cannot read properties of undefined (reading 'city')
```

Nested destructuring reads `user.address.city`, and `user.address` is `undefined`. A default for the nested object fixes it:

```js
const { name, address: { city } = {} } = user; // city is undefined, no crash
```

Destructuring and spread make code shorter and clearer, and they're everywhere in modern JavaScript, from function parameters to React props. Their edge cases are about missing values and shallow copies.

## Destructuring objects

```js
const { id, name: fullName, role = "viewer", ...rest } = user;
```

- `id` takes `user.id`.
- `name: fullName` renames: the variable is `fullName`.
- `role = "viewer"` is a default, used only when the value is `undefined`. A `null` passes straight through: `const { p = 5 } = { p: null }` gives `p === null`.
- `...rest` collects the remaining own properties into a new object, which is a neat way to remove keys without mutating: `const { password, ...safeUser } = user`.
- Computed names work too: `const { [field]: value } = obj`.

## Destructuring arrays

```js
const [first, , third = 0, ...others] = values; // skip with an empty slot
[a, b] = [b, a];                                 // swap without a temporary
```

Array destructuring works on any iterable: strings, `Map` entries, generators.

```js
for (const [key, value] of Object.entries(prices)) { … }
for (const [i, item] of items.entries()) { … }
```

## In parameters

Destructuring in a parameter list gives functions named, optional arguments:

```js
function createUser({ name, email, role = "viewer" } = {}) {
  // ...
}
createUser({ name: "Asha", email: "a@example.com" });
```

The `= {}` default for the whole parameter matters: without it, calling `createUser()` with no argument tries to destructure `undefined` and throws.

## Rest: collecting

![Diagram: calling log("warn", 1, 2, 3) on a function declared as log(level, ...values) puts "warn" into level and collects the remaining arguments into the real array values [1, 2, 3]; spreading that array in a call expands it back into separate arguments](/diagrams/javascript/destructuring-and-spread.svg)

The same `...` syntax collects in three places:

| Where | Collects into |
|---|---|
| Function parameters `(first, ...others)` | An array of the remaining arguments |
| Array destructuring `[head, ...tail]` | An array |
| Object destructuring `{ id, ...rest }` | A new object |

A rest element must be last.

## Spread: expanding

Spread is the opposite: it expands an iterable or object in place.

```js
const all = [...defaults, ...extras];       // join arrays
const copy = [...items];                    // copy an array
const merged = { ...defaults, ...options }; // later keys win
const updated = { ...user, name: "Ben" };   // copy with one change
Math.max(...numbers);                       // pass array items as arguments
new Set([...a, ...b]);                      // combine collections
```

Spreading into an array needs an **iterable** (arrays, strings, sets, maps). Spreading into an object copies **own enumerable** properties; it ignores `null` and `undefined`, so `{ ...maybeOptions }` is safe.

## Spread copies are shallow

```js
const original = { prefs: { theme: "dark" } };
const copy = { ...original };
copy.prefs.theme = "light";
original.prefs.theme; // "light": both share one prefs object
```

Spread copies the top level only. Nested objects and arrays are shared. To update nested data immutably, spread each level you change:

```js
const next = { ...state, prefs: { ...state.prefs, theme: "light" } };
```

For a full independent copy, use `structuredClone`.

Two more notes. Spread doesn't copy getters as getters; it calls them and copies the values. And spreading a very large array into function arguments (`Math.max(...hugeArray)`) can exceed the engine's argument limit; use a loop or `reduce` there.

## Questions interviewers ask

- **When does a destructuring default apply?** Only when the value is `undefined`, not `null`.
- **How do you avoid a crash destructuring a missing nested object?** Give the nested pattern a default: `{ address: { city } = {} }`.
- **What's the difference between rest and spread?** Same syntax: rest collects values into an array or object; spread expands them.
- **Is a spread copy deep?** No, it's shallow. Nested objects are shared; use `structuredClone` for a deep copy.
- **How do you remove a property without mutating?** `const { removed, ...rest } = obj`.
- **How do you swap two variables?** `[a, b] = [b, a]`.
- **Why add `= {}` to a destructured parameter?** So calling the function with no argument doesn't throw.
