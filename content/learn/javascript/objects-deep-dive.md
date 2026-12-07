---
title: Objects
summary: >-
  JavaScript objects in depth: literals and shorthand, property access,
  key order, getters and setters, property descriptors, freezing,
  copying and merging, Object.entries and fromEntries, null-prototype
  objects, and how merging untrusted JSON enables prototype pollution.
status: published
updated: '2026-12-06'
level: beginner
---

# Objects

A settings endpoint merges the request body into a defaults object:

```js
const settings = Object.assign({}, JSON.parse(body));
```

An attacker sends:

```json
{"__proto__": {"isAdmin": true}}
```

`JSON.parse` creates an ordinary property named `__proto__`. `Object.assign` then *assigns* it to the new object, and assigning to `__proto__` sets the object's prototype. Now `settings.isAdmin` is `true`, inherited from an object the attacker supplied. With a deep-merge helper that walks into `__proto__`, the attacker can modify `Object.prototype` itself, and every object in the process gains `isAdmin`. This is **prototype pollution**, a real class of vulnerabilities in popular npm packages.

Objects are JavaScript's main data structure, and their flexibility, including prototypes, is behind both its power and bugs like this. This lesson covers how they work.

## Creating and reading

```js
const name = "Asha";
const user = {
  name,                         // shorthand for name: name
  ["role_" + id]: "admin",      // computed key
  greet() { return `Hi ${this.name}`; }, // method shorthand
};

user.name          // dot access
user["role_" + id] // bracket access, for computed or unusual keys
user.missing       // undefined, not an error
delete user.name   // remove a property
```

Property keys are strings or symbols. Other values used as keys are converted to strings: `obj[1]` and `obj["1"]` are the same property. When you need keys of any type, use a `Map` ([collections](/learn/javascript/collections)).

### Key order

Keys are ordered: integer-like keys first in ascending order, then string keys in insertion order, then symbols:

```js
Object.keys({ b: 1, a: 2, 2: "x", 1: "y" }) // ["1", "2", "b", "a"]
```

## Checking for properties

| Check | Own? | Inherited? |
|---|---|---|
| `Object.hasOwn(obj, "k")` (ES2022) | Yes | No |
| `"k" in obj` | Yes | Yes |
| `obj.k !== undefined` | Can't distinguish missing from a property set to `undefined` | |

Prefer `Object.hasOwn` over the older `obj.hasOwnProperty("k")`, which fails on objects without a prototype.

## Iterating and transforming

```js
Object.keys(prices)     // ["tea", "cake"]
Object.values(prices)   // [300, 450]
Object.entries(prices)  // [["tea", 300], ["cake", 450]]

const discounted = Object.fromEntries(
  Object.entries(prices).map(([k, v]) => [k, Math.round(v * 0.9)])
);
```

`Object.groupBy(items, fn)` (ES2024) groups an array into an object of arrays by a computed key.

## Getters and setters

```js
const temp = {
  celsius: 20,
  get fahrenheit() { return this.celsius * 9 / 5 + 32; },
  set fahrenheit(f) { this.celsius = (f - 32) * 5 / 9; },
};
temp.fahrenheit = 212; // temp.celsius is 100
```

Use them for derived values and validation, and keep them cheap: a getter that does network work surprises everyone.

## Descriptors, freezing and sealing

Every property has a descriptor: `value`, `writable`, `enumerable`, `configurable` (or `get`/`set`). `Object.defineProperty` sets them, which is how libraries make hidden or read-only properties.

| Function | New properties | Delete | Change values |
|---|---|---|---|
| `Object.preventExtensions` | No | Yes | Yes |
| `Object.seal` | No | No | Yes |
| `Object.freeze` | No | No | No |

All three are **shallow**: `Object.freeze({ n: { m: 1 } })` still lets you change `n.m`. In strict mode (and so in modules), writing to a frozen property throws; in sloppy scripts it fails silently.

## Copying and merging

![Diagram: a spread copy of user gets its own top-level properties but shares the nested address object with the original, while structuredClone copies the nested object too](/diagrams/javascript/objects-deep-dive.svg)

| Method | Depth | Notes |
|---|---|---|
| `{ ...a, ...b }` | Shallow | Later keys win. Defines properties, so `__proto__` from JSON stays an ordinary key. |
| `Object.assign(target, a, b)` | Shallow | Assigns, so it runs setters and treats `__proto__` specially. Mutates `target`. |
| `structuredClone(obj)` | Deep | Handles dates, maps, sets, cycles; not functions or class methods. |

Spread is the better default for merging. In the opening, `{ ...JSON.parse(body) }` gives an object whose `isAdmin` is `undefined`, because spread defines the `__proto__` key as a plain property instead of setting the prototype.

## Defending against prototype pollution

- Never merge untrusted objects into your own with a recursive "deep merge" that follows `__proto__`, `constructor` or `prototype` keys.
- **Validate input against a schema** and copy only the fields you expect.
- Use a `Map` for dictionaries keyed by user data, or create objects without a prototype:

```js
const dict = Object.create(null);
"toString" in dict // false: no inherited properties at all
```

- `node --disable-proto=delete` removes the `__proto__` accessor entirely in Node.

## Objects are compared and passed by reference

`{ a: 1 } === { a: 1 }` is `false`; two objects are equal only if they're the same object. Assigning or passing an object shares it, as covered in [variables and data types](/learn/javascript/variables-and-data-types).

## Questions interviewers ask

- **What is prototype pollution?** Untrusted input setting properties on an object's prototype (often `Object.prototype`), so every object inherits them.
- **Why does `Object.assign` behave differently from spread with `__proto__`?** `assign` uses assignment, which triggers the `__proto__` setter; spread defines a plain own property.
- **`in` versus `Object.hasOwn`?** `in` includes inherited properties; `hasOwn` checks only the object's own.
- **Is `Object.freeze` deep?** No, it's shallow.
- **What order do object keys come in?** Integer-like keys ascending, then strings in insertion order, then symbols.
- **How do you make an object with no prototype?** `Object.create(null)`.
- **How do you transform an object's values?** `Object.fromEntries(Object.entries(obj).map(...))`.
