---
title: Iterators and generators
summary: >-
  The iteration protocol behind for...of and spread, iterators that can be
  used only once, generator functions and yield, lazy pipelines with
  ES2025's iterator helpers, Iterator.concat, async iterators and for
  await, and making your own objects iterable.
status: published
updated: '2026-12-06'
level: intermediate
---

# Iterators and generators

A function gets the visible items and logs how many there are before rendering them:

```js
const visible = cache.values(); // a Map's values
console.log("rendering", [...visible].length, "items");
render([...visible]); // renders nothing
```

The log says 12; the page is empty. `Map.prototype.values()` returns an **iterator**, not an array. Spreading it once walks through every value and leaves it at the end; spreading it again gives nothing. Iterators are one-shot. Convert once (`const visible = [...cache.values()]`) and use the array.

Iterators are the protocol behind `for...of`, spread, destructuring, `Array.from`, `Promise.all` and more. Generators make them easy to write, and since ES2025 iterators have `map`, `filter` and friends, so you can build lazy pipelines over data of any size.

## The protocol

An **iterable** has a `[Symbol.iterator]()` method that returns an **iterator**. An iterator has a `next()` method that returns `{ value, done }`:

```js
const it = [1, 2, 3][Symbol.iterator]();
it.next(); // { value: 1, done: false }
[...it];   // [2, 3]: continues from where it was
```

Arrays, strings, `Map`, `Set`, `arguments`, typed arrays and DOM collections are iterable. Plain objects aren't; use `Object.entries(obj)`.

Arrays, maps and sets are *re-iterable*: each `for...of` asks for a fresh iterator. An iterator itself (like `map.values()`, or a generator object) returns itself from `[Symbol.iterator]()`, so it can be consumed only once.

## Generators

![Sequence diagram: the caller calls next() on a generator, which runs until its first yield and returns value 1 with done false; the next call resumes after that yield and returns 2; the last call runs to the end and returns done true](/diagrams/javascript/iterators-and-generators.svg)

A generator function (`function*`) returns an iterator, running its body only as values are requested and pausing at each `yield`:

```js
function* ids() {
  let i = 0;
  while (true) yield ++i; // infinite, but lazy: only runs when asked
}

const g = ids();
g.next().value; // 1
g.next().value; // 2
```

- `yield* other` delegates to another iterable.
- `return` (or `g.return(v)`) finishes the generator; a `finally` block inside runs, so it can clean up.
- `g.throw(err)` raises an error at the paused `yield`.

Generators make custom iterables short:

```js
class Range {
  constructor(from, to) { this.from = from; this.to = to; }
  *[Symbol.iterator]() {
    for (let i = this.from; i <= this.to; i++) yield i;
  }
}
[...new Range(1, 3)]; // [1, 2, 3]
```

## Iterator helpers (ES2025)

Iterators now have their own `map`, `filter`, `take`, `drop`, `flatMap`, `reduce`, `some`, `every`, `find`, `forEach` and `toArray`. Unlike array methods, they're **lazy**: each value flows through the whole pipeline before the next is produced, and nothing runs until something consumes the result.

```js
ids()
  .filter(n => n % 2)
  .map(n => n * 10)
  .take(3)
  .toArray(); // [10, 30, 50]
```

That works on an infinite generator, because `take(3)` stops asking after three values. Laziness also saves work on finite data: `[1, 2, 3, 4].values().map(f).take(2).toArray()` calls `f` only twice.

| Array methods | Iterator helpers |
|---|---|
| Eager: each step builds a full array | Lazy: one value at a time |
| Finite data only | Works on infinite or streamed data |
| Results are re-usable arrays | Results are one-shot iterators |

`Iterator.from(obj)` wraps any iterator-like object so it gets the helpers, and `Iterator.concat(a, b)` chains iterables one after another (stage 4, shipped in Node 26).

## Async iteration

An **async iterator**'s `next()` returns a promise. `for await...of` consumes it, and `async function*` produces it:

```js
async function* pages(url) {
  while (url) {
    const res = await fetch(url);
    const body = await res.json();
    yield body.items;
    url = body.next;
  }
}

for await (const items of pages("/api/orders")) {
  render(items);
}
```

Readable streams in browsers and Node are async iterables, so `for await (const chunk of stream)` reads a stream chunk by chunk. `Array.fromAsync` (ES2026) collects an async iterable into an array.

Breaking out of a `for await` loop calls the iterator's `return()`, so a generator's `finally` can close connections or files.

## Questions interviewers ask

- **What's the difference between an iterable and an iterator?** An iterable has `[Symbol.iterator]()`, which returns an iterator; an iterator has `next()`.
- **Why does spreading `map.values()` twice give an empty array the second time?** It's an iterator, which is consumed once.
- **What does a generator do?** Returns an iterator whose body runs lazily, pausing at each `yield`.
- **How are iterator helpers different from array methods?** They're lazy and work one value at a time, including on infinite sequences.
- **How do you make a class iterable?** Implement `*[Symbol.iterator]()` with a generator.
- **What is `for await...of` for?** Consuming async iterables such as paginated APIs and streams.
- **What happens when you `break` out of a `for...of` over a generator?** The generator's `return()` is called, so its `finally` block runs.
