---
title: Control flow
summary: >-
  Making decisions and repeating work: if and early returns, switch and its
  strict matching and fall-through, the five loops and which one to use,
  why for...in is wrong for arrays, labels, and looping over objects.
status: published
updated: '2026-12-06'
level: beginner
---

# Control flow

A report adds one to each row index to show 1-based line numbers:

```js
const rows = ["alpha", "beta"];
for (const i in rows) {
  console.log(i + 1, rows[i]); // "01 alpha", "11 beta"
}
```

The report shows lines 01 and 11. `for...in` loops over an object's property *names*, and property names are strings, so `i + 1` joins `"0"` and `1`. Worse, `for...in` also visits inherited enumerable properties: if any library adds a method to `Array.prototype`, the loop visits that too.

JavaScript has five loops, and picking the wrong one causes bugs like this. This lesson covers each control-flow statement and when to use it.

## if, else and early returns

```js
function shippingCost(order) {
  if (!order.items.length) return 0;
  if (order.total >= 5000) return 0; // free over $50

  return order.express ? 1500 : 500;
}
```

Conditions use truthiness: falsy values (`0`, `""`, `null`, `undefined`, `NaN`, `false`) count as false. Be careful when `0` or `""` is a valid value: `if (order.discount)` skips a discount of `0`, which may be what you want or may not. Write `if (order.discount !== undefined)` when it matters.

Prefer **early returns** for special cases over deep nesting. The main path stays at the left margin and reads top to bottom.

![Flowchart: a function checks for a missing user, then an inactive account, then a zero amount, returning early from each, so the main work at the bottom runs only with valid input and no nesting](/diagrams/javascript/control-flow.svg)

## switch

```js
switch (status) {
  case "paid":
  case "shipped":
    showTracking();
    break;
  case "cancelled":
    showRefund();
    break;
  default:
    showPending();
}
```

- Cases match with `===`, so `switch ("1")` never matches `case 1`.
- Without `break`, execution **falls through** into the next case. That's useful for grouping cases, as above, and a bug when you forget it. Linters flag unintended fall-through.
- `let` and `const` in a case are scoped to the whole `switch`. Wrap a case's body in `{ }` if it declares variables.

For mapping a value to a result, an object lookup is often clearer than a `switch`:

```js
const labels = { paid: "Paid", shipped: "On its way", cancelled: "Cancelled" };
const label = labels[status] ?? "Pending";
```

## The loops

| Loop | Use for |
|---|---|
| `for (const x of iterable)` | Values of arrays, strings, maps, sets, generators. The default. |
| `for (let i = 0; i < n; i++)` | When you need the index arithmetic, or to step unusually |
| `while (cond)` | Repeat until a condition changes: polling, reading a stream |
| `do { } while (cond)` | Same, but always runs at least once |
| `for (const key in obj)` | Property names of a plain object, including inherited ones. Avoid for arrays. |

For arrays, `for...of` gives values; `for (const [i, x] of arr.entries())` gives index and value together, with `i` a real number. Array methods like `map`, `filter` and `reduce` replace many loops ([arrays](/learn/javascript/arrays-and-iteration)).

### Looping over objects

Use `Object.keys`, `Object.values` or `Object.entries`, which return only the object's own properties:

```js
for (const [name, price] of Object.entries(prices)) {
  console.log(`${name}: ${price}`);
}
```

## break, continue and labels

`break` leaves the loop; `continue` skips to the next iteration. To break out of an outer loop from an inner one, label it:

```js
outer: for (const row of grid) {
  for (const cell of row) {
    if (cell === target) {
      found = true;
      break outer;
    }
  }
}
```

Labels are rare; often a function with an early `return` reads better.

`break` doesn't work inside `forEach`, because each iteration is a separate function call. Use `for...of`, or `some`/`find`, which stop early.

## Exceptions as control flow

`throw` and `try`/`catch` also change control flow, but they're for failures, not ordinary branching. The [error handling lesson](/learn/javascript/error-handling) covers them.

## Questions interviewers ask

- **What's the difference between `for...in` and `for...of`?** `for...in` iterates property names (strings, including inherited ones); `for...of` iterates the values of an iterable.
- **Why shouldn't you use `for...in` on arrays?** Indices come as strings, order isn't the point of the API, and inherited properties are included.
- **How does `switch` compare values?** With `===`.
- **What happens if you forget `break` in a switch?** Execution falls through into the next case.
- **How do you break out of nested loops?** A labelled `break`, or move the loops into a function and `return`.
- **Can you `break` out of `forEach`?** No. Use `for...of`, `some` or `find`.
- **How do you loop over an object's own properties?** `Object.entries` (or `keys`/`values`) with `for...of`.
