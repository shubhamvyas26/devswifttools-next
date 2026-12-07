---
title: Higher-order functions
summary: >-
  Functions that take or return functions: callbacks and the argument
  mismatch behind map(parseInt), function factories, composition with
  pipe, currying and partial application, and the everyday utilities
  built this way: memoize, once, debounce and throttle.
status: published
updated: '2026-12-06'
level: intermediate
---

# Higher-order functions

A CSV import converts a column of strings to numbers:

```js
["1", "2", "3"].map(parseInt) // [1, NaN, NaN]
```

`map` calls its callback with three arguments: the element, its **index**, and the array. `parseInt` takes two: a string and a **radix**. So the calls are `parseInt("1", 0)`, `parseInt("2", 1)` and `parseInt("3", 2)`. Radix 0 means "guess", which gives 1; radix 1 is invalid; and "3" isn't a digit in binary. Both functions are fine on their own; passing one straight into the other wasn't.

```js
["1", "2", "3"].map(Number)               // [1, 2, 3]
["1", "2", "3"].map(s => parseInt(s, 10)) // [1, 2, 3]
```

A **higher-order function** takes a function as an argument or returns one. JavaScript is built around them, from array methods to event listeners to React hooks, and the opening shows their main hazard: you must know exactly how the function you pass in will be called.

## Functions as arguments

```js
const expensive = products.filter(p => p.price > 100);
button.addEventListener("click", onClick);
setTimeout(retry, 1000);
items.sort((a, b) => a.price - b.price);
```

A function passed in is a **callback**. Before passing one, check what arguments the caller supplies and what it expects back. Passing a named function directly (`map(Number)`) is tidy, but only safe when its parameters match. An inline arrow that forwards exactly the arguments you mean is always safe.

## Functions that return functions

![Diagram: calling multiplier(2) returns a new function that remembers factor 2; calling that double(5) gives 10; multiplier(3) returns a separate function with its own factor](/diagrams/javascript/higher-order-functions.svg)

A **factory** returns a function configured by its arguments, keeping them in a closure:

```js
const multiplier = factor => n => n * factor;
const double = multiplier(2);
double(21); // 42

const hasRole = role => user => user.roles.includes(role);
admins = users.filter(hasRole("admin"));
```

### Partial application and currying

**Partial application** fixes some arguments now and supplies the rest later. `bind` can do it (`log.bind(null, "warn")`), and so can a small arrow: `const warn = msg => log("warn", msg)`.

**Currying** turns a function of several arguments into a chain of one-argument functions: `add(a)(b)` instead of `add(a, b)`. It's central in some functional libraries, but in everyday JavaScript a plain arrow that fixes what you need is clearer.

### Composition

Small functions combine into a pipeline:

```js
const pipe = (...fns) => x => fns.reduce((value, fn) => fn(value), x);

const slugify = pipe(
  s => s.trim(),
  s => s.toLowerCase(),
  s => s.replace(/[^a-z0-9]+/g, "-"),
);
slugify("  Hello World! "); // "hello-world-"
```

Use it where it genuinely reads better. A plain function with three lines is often easier to debug than a composition.

## Utilities built from higher-order functions

These wrap a function and return a new function with extra behaviour. They appear in every codebase, often from a library, but they're short enough to write and worth understanding.

**memoize** caches results by argument:

```js
function memoize(fn) {
  const cache = new Map();
  return n => {
    if (!cache.has(n)) cache.set(n, fn(n));
    return cache.get(n);
  };
}
```

Only memoize pure functions, and think about cache size: an unbounded cache keyed by user input is a memory leak.

**once** runs a function a single time and returns the same result afterwards; it's useful for initialisation.

**debounce** waits until calls stop for a while, then runs once with the last arguments:

```js
function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

search.addEventListener("input", debounce(e => runSearch(e.target.value), 300));
```

**throttle** runs at most once per interval, however often it's called. Use it for scroll and resize handlers and progress updates.

| Utility | Runs | Typical use |
|---|---|---|
| `debounce` | After calls stop | Search-as-you-type, autosave |
| `throttle` | At most every N ms | Scroll, resize, mouse move |
| `once` | First call only | Setup, connecting |
| `memoize` | Once per distinct input | Expensive pure calculations |

## Array methods are higher-order functions

`map`, `filter`, `reduce`, `find`, `some`, `every`, `flatMap` and `sort` all take callbacks. They're covered in [arrays](/learn/javascript/arrays-and-iteration). Since ES2025, iterators have the same helpers, lazily ([iterators and generators](/learn/javascript/iterators-and-generators)).

## Questions interviewers ask

- **What is a higher-order function?** A function that takes a function as an argument or returns one.
- **Why does `["1","2","3"].map(parseInt)` give `[1, NaN, NaN]`?** `map` passes the index as the second argument, which `parseInt` treats as the radix.
- **What's the difference between debounce and throttle?** Debounce runs after calls stop; throttle runs at most once per interval.
- **Implement `memoize`.** Wrap the function, cache results in a `Map` keyed by argument, and return the cached value when present.
- **What's the difference between currying and partial application?** Currying splits a function into one-argument functions; partial application fixes some arguments of the original.
- **How do you compose functions?** `pipe`/`compose` with `reduce`, applying each function to the previous result.
- **What are the risks of memoization?** Caching impure functions gives stale results, and unbounded caches leak memory.
