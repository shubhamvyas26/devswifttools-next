---
title: Arrays
summary: >-
  Working with arrays: which methods mutate and which copy, the ES2023
  change-by-copy methods, map, filter, reduce and friends, searching,
  at(), flat, Array.from and fromAsync, grouping, and the traps around
  sort, fill and holes.
status: published
updated: '2026-12-06'
level: beginner
---

# Arrays

A dashboard shows a "top sellers" panel next to a table of all products in catalogue order. A helper prepares the panel:

```js
function topSellers(products) {
  return products.sort((a, b) => b.sold - a.sold).slice(0, 5);
}
```

After the panel renders, the catalogue table is also sorted by sales. `sort` doesn't return a sorted copy; it sorts the array **in place** and returns the same array. The helper reordered the caller's data, which the table was still using.

Since ES2023, `toSorted` does what most people expect `sort` to do:

```js
return products.toSorted((a, b) => b.sold - a.sold).slice(0, 5);
```

Knowing which array methods change the array and which return a new one is the single most useful thing to know about arrays.

## Mutate or copy

![Diagram: arr.sort() reorders the original array in place and returns it, so every other reference sees the change; arr.toSorted() returns a new sorted array and leaves the original untouched](/diagrams/javascript/arrays-and-iteration.svg)

| Mutates the array | Returns a new array instead |
|---|---|
| `sort(fn)` | `toSorted(fn)` (ES2023) |
| `reverse()` | `toReversed()` (ES2023) |
| `splice(i, n, ...items)` | `toSpliced(i, n, ...items)` (ES2023) |
| `arr[i] = x` | `with(i, x)` (ES2023) |
| `push`, `pop`, `shift`, `unshift` | `[...arr, x]`, `arr.slice(1)` |
| `fill`, `copyWithin` | `map`, `filter`, `slice`, `concat`, `flat` |

Use the copying versions by default, especially on data you were given or data that frameworks such as React compare by reference.

## Transforming

```js
const prices = items.map(it => it.price);                 // same length, transformed
const inStock = items.filter(it => it.stock > 0);         // subset
const total = items.reduce((sum, it) => sum + it.price, 0); // one value
```

- Always give `reduce` an initial value. Without one, an empty array throws `Reduce of empty array with no initial value`.
- `flatMap(fn)` maps and flattens one level: useful when each item produces zero or more results.
- Chaining is fine for clarity. If a hot path chains many steps over a huge array, a single loop does one pass instead of several.
- `forEach` is for side effects only; it returns `undefined` and can't be stopped early.

## Searching and testing

| Method | Returns |
|---|---|
| `find(fn)`, `findLast(fn)` | The first or last matching element, or `undefined` |
| `findIndex(fn)`, `findLastIndex(fn)` | Its index, or `-1` |
| `includes(x)` | Whether `x` is present (finds `NaN`) |
| `indexOf(x)` | Index by `===`, or `-1` |
| `some(fn)`, `every(fn)` | Whether any or all match; stop early |

`arr.at(-1)` gets the last element, replacing `arr[arr.length - 1]`.

## Sorting

`sort` with no comparator converts elements to strings: `[10, 9, 1].sort()` gives `[1, 10, 9]`. Always pass one:

```js
nums.toSorted((a, b) => a - b);                       // numbers ascending
users.toSorted((a, b) => a.name.localeCompare(b.name)); // text
```

Sorting is stable (since ES2019): equal elements keep their order, so you can sort by one key and then another.

## Creating arrays

```js
Array.from({ length: 3 }, (_, i) => i * i) // [0, 1, 4]
Array.from(new Set(ids))                   // from any iterable
[...document.querySelectorAll("li")]       // spread an iterable
await Array.fromAsync(asyncIterable)       // ES2026: collect an async iterable
```

Two traps:

- `new Array(3).map(() => 1)` gives `[ <3 empty items> ]`: `new Array(3)` creates **holes**, which array methods skip. Use `Array.from` or `fill` first.
- `Array(2).fill([])` puts the **same** array in every slot; pushing into one changes "both". Use `Array.from({ length: 2 }, () => [])`.

## Flattening and grouping

```js
[[1, [2]], 3].flat(Infinity)  // [1, 2, 3]

Object.groupBy(orders, o => o.status)
// { paid: [...], pending: [...] }, ES2024
```

`Object.groupBy` returns a null-prototype object. `Map.groupBy` returns a `Map`, for keys that aren't strings.

## Iterating

`for...of` gives values; `arr.entries()` gives `[index, value]` pairs; `arr.keys()` gives indices. Arrays are iterable, and since ES2025 their iterators have helper methods too (`arr.values().filter(...).take(5).toArray()`), which work lazily. See [iterators and generators](/learn/javascript/iterators-and-generators).

## Array-likes and typed arrays

Some objects have `length` and indices but aren't arrays: `arguments`, `NodeList`, strings. Convert them with `Array.from`. **Typed arrays** (`Uint8Array`, `Float64Array`, and `Float16Array` from ES2025) are fixed-length arrays of raw numbers over an `ArrayBuffer`, used for binary data, graphics and audio.

## Questions interviewers ask

- **Does `sort` return a new array?** No, it sorts in place. `toSorted` (ES2023) returns a copy.
- **Why does `[10, 9, 1].sort()` give `[1, 10, 9]`?** Without a comparator, elements are compared as strings.
- **What's the difference between `map` and `forEach`?** `map` returns a new array of results; `forEach` returns nothing.
- **Why give `reduce` an initial value?** An empty array without one throws, and the initial value fixes the result's type.
- **`find` or `filter`?** `find` returns the first match and stops; `filter` returns all matches.
- **What's wrong with `Array(3).fill([])`?** Every slot holds the same array.
- **How do you get the last element?** `arr.at(-1)`.
- **How do you group an array by a key?** `Object.groupBy` or `Map.groupBy` (ES2024).
