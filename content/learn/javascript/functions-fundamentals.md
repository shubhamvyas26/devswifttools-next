---
title: Functions
summary: >-
  Declarations, expressions and arrow functions and how they differ;
  hoisting; parameters, defaults that ignore null, rest parameters and
  the old arguments object; returning values; functions as values; and
  pure functions.
status: published
updated: '2026-12-06'
level: beginner
---

# Functions

A paging function has a sensible default:

```js
function listOrders(pageSize = 20) {
  return db.query("SELECT * FROM orders LIMIT ?", [pageSize]);
}
```

A settings screen stores the user's page size, and users who never set it have `null` in the database. For them, `listOrders(settings.pageSize)` sends `LIMIT NULL`, which the database treats as "no limit", and the page tries to load 300,000 orders.

Default parameters apply only when the argument is `undefined`. `null` is a value, so it's passed through. If `null` should also mean "use the default", say so: `listOrders(settings.pageSize ?? undefined)`, or `pageSize ??= 20` inside the function.

Functions are the centre of JavaScript: they're values you can pass around, they carry their surroundings with them as closures, and they're how everything from event handlers to promises is built. This lesson covers the basics.

## Three ways to write a function

```js
function add(a, b) {            // declaration
  return a + b;
}

const sub = function (a, b) {   // expression
  return a - b;
};

const mul = (a, b) => a * b;    // arrow function
```

| | Declaration | Expression | Arrow |
|---|---|---|---|
| Hoisted (callable before its line) | Yes | No | No |
| Own `this` | Yes | Yes | No: uses the surrounding `this` |
| `arguments` object | Yes | Yes | No |
| Usable with `new` | Yes | Yes | No |

**Hoisting** means a declaration is available in its whole scope, so you can call `hoisted()` above where it's written. A function stored in `const` exists only after its line runs; calling it earlier throws `Cannot access 'arrow' before initialization`.

**Arrow functions** are the default for short callbacks. Because they don't have their own `this`, they're ideal inside methods:

```js
const cart = {
  rate: 1.18,
  totals(prices) {
    return prices.map(p => p * this.rate); // this is cart
  },
};
```

Don't use an arrow function *as* a method, though: `{ total: () => this.rate }` gets the outer `this`, not the object. The [this lesson](/learn/javascript/the-this-keyword) explains why.

## Parameters

```js
function connect(host, port = 5432, ...options) {
  // connect("db", undefined, "ssl", "pool") → port 5432, options ["ssl", "pool"]
}
```

- Missing arguments are `undefined`. Extra arguments are allowed and ignored, unless you collect them.
- **Defaults** (`port = 5432`) apply only for `undefined`, as the opening shows. A default can use earlier parameters: `(a, b = a * 2)`.
- **Rest parameters** (`...options`) collect the remaining arguments into a real array.
- The old `arguments` object (array-like, not an array; missing in arrow functions) is legacy. Use rest parameters.

For more than two or three parameters, take an options object, so calls name their arguments:

```js
function createUser({ name, email, role = "viewer", notify = true }) { … }

createUser({ name: "Asha", email: "a@example.com", notify: false });
```

`fn.length` is the number of parameters before the first default or rest parameter, and `fn.name` is the function's name, which shows up in stack traces. Named functions make debugging easier.

## Returning

A function returns `undefined` unless it executes `return value`. An arrow function with an expression body returns that expression; to return an object literal, wrap it in parentheses:

```js
const toPoint = (x, y) => ({ x, y });
```

A `return` on its own line, followed by the value on the next, returns `undefined`: automatic semicolon insertion ends the statement after `return`. Keep the value on the same line.

## Functions are values

Functions can be stored, passed and returned like any other value:

```js
const handlers = { click: onClick, key: onKey };
button.addEventListener("click", onClick);
const double = makeMultiplier(2);
```

Functions that take or return functions are **higher-order functions**, and functions remember the variables around where they were created: **closures**. Both get their own lessons: [higher-order functions](/learn/javascript/higher-order-functions) and [scope and closures](/learn/javascript/scope-and-closures).

## Pure functions

![Diagram: a pure function like total(items) reads only its arguments and returns a value; an impure one reads a global tax rate, writes to a log and mutates its input, so the same call can give different results](/diagrams/javascript/functions-fundamentals.svg)

A pure function's result depends only on its arguments, and it changes nothing outside itself:

```js
const withTax = (cents, rate) => Math.round(cents * (1 + rate)); // pure

function addItem(cart, item) {                                   // impure: changes cart
  cart.items.push(item);
}
const addItemPure = (cart, item) => ({ ...cart, items: [...cart.items, item] });
```

Pure functions are easy to test, safe to call twice, and easy to reason about. Keep business logic pure and push side effects (network, storage, DOM) to the edges.

## Questions interviewers ask

- **What's the difference between a function declaration and a function expression?** Declarations are hoisted and callable anywhere in their scope; expressions exist only after their line runs.
- **How are arrow functions different?** No own `this`, `arguments` or `new`; they use the surrounding `this`.
- **When does a default parameter apply?** Only when the argument is `undefined`, not `null`.
- **Rest parameters or `arguments`?** Rest parameters: a real array, and they work in arrow functions.
- **How do you return an object literal from an arrow function?** Wrap it in parentheses: `() => ({ a: 1 })`.
- **What is a pure function?** One whose output depends only on its inputs and which has no side effects.
- **Why use an options object for many parameters?** Calls become self-describing and order-independent.
