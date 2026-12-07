---
title: Scope and closures
summary: >-
  How JavaScript decides which variable a name refers to: global, module,
  function and block scope, hoisting and the temporal dead zone, and
  closures, the functions that remember their surroundings, with the bugs
  and patterns that follow from them, including stale closures.
status: published
updated: '2026-12-06'
level: intermediate
---

# Scope and closures

An old piece of code attaches click handlers in a loop:

```js
for (var i = 0; i < buttons.length; i++) {
  buttons[i].addEventListener("click", () => {
    console.log("clicked button", i);
  });
}
```

Every button logs the same number: the length of the list. With three buttons, each logs `3`. The handlers don't run until a click, long after the loop finished, and they all refer to the same `i`, which by then is `3`. Change `var` to `let` and each logs its own index.

That small difference is about **scope** (which variable a name refers to) and **closures** (functions that keep access to variables from where they were created). Both are central to JavaScript: every callback, event handler, module and React hook depends on them.

## Kinds of scope

| Scope | Created by | Holds |
|---|---|---|
| Global | The top level of a classic script | `var` and function declarations become properties of `globalThis` |
| Module | Each ES module file | Top-level names, private to the module |
| Function | Every function call | Parameters, `var`, inner declarations |
| Block | `{ }`: `if`, loops, bare blocks | `let`, `const`, `class` |

Scope is **lexical**: it's decided by where code is written, not where it's called. To resolve a name, JavaScript looks in the current scope, then the enclosing one, and so on out to the global scope; if it finds nothing, it throws a `ReferenceError`. An inner declaration with the same name **shadows** the outer one inside its block.

## Hoisting and the temporal dead zone

Declarations are processed before a scope's code runs, but differently:

| Declaration | Before its line runs |
|---|---|
| `function f() {}` | Fully usable |
| `var x` | Exists, value `undefined` |
| `let`, `const`, `class` | Exists but throws if touched: the temporal dead zone |

```js
console.log(a); // undefined
var a = 1;

console.log(b); // ReferenceError: Cannot access 'b' before initialization
let b = 2;
```

The TDZ turns "used too early" into a clear error rather than a silent `undefined`, which is one reason `let` and `const` replaced `var`.

## Closures

![Diagram: makeCounter returns increment, which keeps a reference to the count variable in makeCounter's scope; each call to makeCounter creates a new scope, so two counters count separately](/diagrams/javascript/scope-and-closures.svg)

A function keeps a reference to the scope it was created in, even after that scope's function has returned:

```js
function makeCounter() {
  let count = 0;
  return {
    increment: () => ++count,
    value: () => count,
  };
}

const counter = makeCounter();
counter.increment();
counter.increment();
counter.value(); // 2
counter.count;   // undefined: there is no way in except through the functions
```

`count` lives on because the returned functions still refer to it. That's a closure. It gives you:

- **Private state**, as above, without classes.
- **Function factories**: `const double = multiplier(2)`.
- **Callbacks that remember context**: event handlers, timers and promise callbacks all use the variables around them.

### Back to the loop

`var` has function scope, so the loop in the opening has one `i` for all iterations, and every closure sees its final value. `let` in a `for` header creates a **fresh binding per iteration**, so each closure captures its own `i`:

```js
for (let i = 0; i < 3; i++) handlers.push(() => i);
handlers.map(f => f()); // [0, 1, 2]   (with var: [3, 3, 3])
```

### Stale closures

A closure captures variables, and in frameworks a "variable" is often a snapshot from one render. A React effect that sets up an interval once, reading `count` from its closure, keeps seeing the first render's `count` forever:

```js
useEffect(() => {
  const id = setInterval(() => setCount(count + 1), 1000); // count is always 0 here
  return () => clearInterval(id);
}, []);
```

The fix is to not depend on the captured value: `setCount(c => c + 1)`, or list `count` as a dependency. The same issue appears in any long-lived callback that reads a value you expected to update.

### Closures and memory

A closure keeps its whole environment reachable for as long as the closure itself is reachable. A long-lived event listener that closes over a large object keeps that object alive. Remove listeners you no longer need (an `AbortSignal` passed to `addEventListener` makes that easy), and see [memory management](/learn/javascript/memory-management).

## Modules replace the old patterns

Before modules, code used an immediately invoked function expression (IIFE) to get a private scope:

```js
const counterModule = (function () {
  let count = 0;
  return { increment: () => ++count };
})();
```

ES modules give every file its own scope, so this is now only seen in older code and bundler output. See [modules](/learn/javascript/modules).

## Questions interviewers ask

- **What is a closure?** A function together with the scope it was created in, which it keeps access to after that scope has finished.
- **Why does a `var` loop with callbacks log the final value every time?** `var` creates one variable for the whole function; `let` creates one per iteration.
- **What is lexical scope?** Scope determined by where code is written, not where it's called from.
- **What is hoisting?** Declarations being processed before code runs: functions fully, `var` as `undefined`, `let`/`const` into the temporal dead zone.
- **What is the temporal dead zone?** The region before a `let`/`const` declaration where accessing the variable throws.
- **How can closures cause memory leaks?** A long-lived closure keeps everything it references reachable.
- **What is a stale closure?** A callback that captured an old value and keeps using it after the value has changed.
- **How do you create private state without classes?** Variables in a function scope exposed only through returned closures.
