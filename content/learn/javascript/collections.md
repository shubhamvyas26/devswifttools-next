---
title: Map, Set, WeakMap and WeakSet
summary: >-
  When plain objects and arrays are the wrong container: Map for keys of
  any type, Set for uniqueness with ES2025's union and intersection,
  Map.groupBy and getOrInsert, WeakMap and WeakSet for data attached to
  objects without leaking, and WeakRef. With the JSON gotcha.
status: published
updated: '2026-12-06'
level: intermediate
---

# Map, Set, WeakMap and WeakSet

A cache stores computed results keyed by the request object:

```js
const cache = {};
cache[{ id: 1 }] = "result for 1";
cache[{ id: 2 }] = "result for 2";
cache[{ id: 1 }]; // "result for 2"
```

Every lookup returns the last result stored. Object keys can only be strings or symbols, so each object key is converted to the string `"[object Object]"`. All requests shared one key. A `Map` keys by the object itself:

```js
const cache = new Map();
cache.set(request, result);
cache.get(request); // the right result
```

JavaScript has had proper collection types since ES2015, and they keep gaining features. This lesson covers when to use each instead of objects and arrays.

## Map

| | Plain object | `Map` |
|---|---|---|
| Keys | Strings and symbols | Any value, compared by identity (like `===`, but `NaN` matches `NaN`) |
| Order | Integer-like keys first, then insertion | Insertion order |
| Size | `Object.keys(o).length` | `map.size` |
| Inherited keys | Yes (`"toString" in {}`) | None |
| Frequent adds and deletes | Slower | Designed for it |
| JSON | Natural | Needs converting |

```js
const counts = new Map();
for (const word of words) {
  counts.set(word, (counts.get(word) ?? 0) + 1);
}
for (const [word, n] of counts) console.log(word, n);
```

Use a `Map` for dictionaries: data keyed by IDs or user input, caches, counts. Use objects for records with known fields.

Object keys are compared by identity, so `map.get({ id: 2 })` with a *new* object finds nothing. Key by a primitive (`request.id`) when equal-looking objects should match.

### Newer Map methods

```js
Map.groupBy(orders, o => o.customer)          // ES2024: a Map of arrays
cache.getOrInsert(key, defaultValue)          // return existing or insert
cache.getOrInsertComputed(key, k => build(k)) // compute only when missing
```

`getOrInsert` and `getOrInsertComputed` reached stage 4 in 2026 and ship in Node 26; they replace the get-check-set dance.

### JSON

`JSON.stringify(new Map([["a", 1]]))` gives `{}`: maps have no enumerable own properties. Convert explicitly: `Object.fromEntries(map)` for string keys, or `[...map]` for an array of pairs, and rebuild with `new Map(Object.entries(obj))`.

## Set

A `Set` holds unique values, compared the same way as `Map` keys:

```js
const unique = [...new Set(tags)];
seen.has(id); // constant time, unlike array.includes
```

ES2025 added set operations:

```js
const a = new Set([1, 2, 3]);
const b = new Set([2, 3, 4]);

a.union(b)               // {1, 2, 3, 4}
a.intersection(b)        // {2, 3}
a.difference(b)          // {1}
a.symmetricDifference(b) // {1, 4}
a.isSubsetOf(b)          // false
a.isDisjointFrom(b)      // false
```

They return new sets and accept any set-like argument (something with `size`, `has` and `keys`), including a `Map`.

## WeakMap and WeakSet

![Diagram: a Map entry keeps its key object alive even after the rest of the program drops it; a WeakMap entry does not, so once nothing else refers to the key, the garbage collector can remove the key and its value](/diagrams/javascript/collections.svg)

A `WeakMap` holds its keys **weakly**: an entry doesn't keep its key object alive. When nothing else references the key, the garbage collector can remove the object and its entry.

```js
const metadata = new WeakMap();

function track(element) {
  metadata.set(element, { clicks: 0, added: Date.now() });
}
// when element is removed from the page and dropped, its metadata goes too
```

That makes it the right container for data *about* objects you don't own: DOM nodes, request objects, instances from a library. A normal `Map` would keep every key alive forever, which is a memory leak.

The price: keys must be objects (or non-registered symbols, since ES2023), and you can't iterate a `WeakMap` or ask its size, because entries can vanish at any time. `WeakSet` is the same for membership, for example "objects already processed".

## WeakRef and FinalizationRegistry

A `WeakRef` holds an object without keeping it alive; `ref.deref()` returns it, or `undefined` once it has been collected. `FinalizationRegistry` runs a callback some time after an object is collected. Both are for advanced caches and resource tracking, and their timing is unpredictable by design. The [memory management lesson](/learn/javascript/memory-management) covers when they're appropriate.

## Questions interviewers ask

- **Why use a `Map` instead of an object?** Keys of any type, guaranteed insertion order, `size`, no inherited keys, and better performance with frequent changes.
- **Why did using an object as an object key fail?** Object keys are converted to strings, so every object becomes `"[object Object]"`.
- **How do you remove duplicates from an array?** `[...new Set(arr)]`.
- **What set operations does JavaScript have?** Since ES2025: `union`, `intersection`, `difference`, `symmetricDifference`, `isSubsetOf`, `isSupersetOf`, `isDisjointFrom`.
- **What is a `WeakMap` for?** Attaching data to objects without preventing their garbage collection.
- **Why can't you iterate a `WeakMap`?** Entries can disappear whenever the garbage collector runs.
- **How do you serialise a `Map` to JSON?** Convert it first, with `Object.fromEntries(map)` or `[...map]`.
