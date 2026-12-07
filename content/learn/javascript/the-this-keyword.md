---
title: The this keyword
summary: >-
  How this is decided at call time, not where a function is written: the
  four binding rules, arrow functions that borrow this, losing this when
  passing methods as callbacks, call, apply and bind, class field arrows,
  and this in event handlers and modules.
status: published
updated: '2026-12-06'
level: intermediate
---

# The this keyword

A logger class buffers lines and flushes them every second:

```js
class Logger {
  lines = [];
  flush() {
    send(this.lines);
    this.lines = [];
  }
  start() {
    setInterval(this.flush, 1000);
  }
}
```

A second after `start()`, it crashes: `Cannot read properties of undefined (reading 'lines')`, or in some environments it quietly reads the wrong object. `this.flush` hands `setInterval` the function alone. When the timer calls it later, it's a plain call with no object in front of the dot, so `this` isn't the logger.

In most languages `this` means "the object this method belongs to". In JavaScript, for ordinary functions, `this` is decided **each time the function is called**, by how it's called. Learn the four rules and the arrow-function exception, and `this` stops being mysterious.

## The rules, in order of precedence

![Flowchart: to find this, ask in order: was the function called with new, then this is the new object; was it called with call, apply or bind, then this is the given object; was it called as obj.method(), then this is obj; otherwise this is undefined in strict mode; arrow functions skip all of this and use the surrounding this](/diagrams/javascript/the-this-keyword.svg)

| Call | `this` is |
|---|---|
| `new Fn()` | The newly created object |
| `fn.call(obj)`, `fn.apply(obj)`, `fn.bind(obj)()` | `obj`, explicitly |
| `obj.method()` | `obj`: whatever is before the dot at the call |
| `fn()` | `undefined` in strict mode and modules; the global object in sloppy scripts |

```js
const user = { name: "Asha", hi() { return this.name; } };

user.hi();                 // "Asha": called on user
const hi = user.hi;
hi();                      // TypeError in strict code: this is undefined
hi.call({ name: "Ben" });  // "Ben"
```

The function is the same in every line. Only the call differs.

## Arrow functions don't have their own this

An arrow function uses the `this` of the scope it was written in, forever. `call`, `bind` and the dot don't change it:

```js
class Cart {
  rate = 1.18;
  totals(prices) {
    return prices.map(p => p * this.rate); // the arrow sees totals' this: the cart
  }
}
```

With a regular `function` callback there, `this` inside it would be `undefined`. That's why arrow functions replaced the old `const self = this` workaround.

The flip side: don't write methods as arrow functions in object literals. `{ name: "A", hi: () => this.name }` takes `this` from around the literal, usually `undefined`.

## Fixing lost this

When you pass a method somewhere that will call it later (timers, event listeners, promise callbacks, array methods), it loses its object. Three fixes:

```js
setInterval(() => this.flush(), 1000);   // 1. wrap in an arrow: a real method call
setInterval(this.flush.bind(this), 1000); // 2. bind a copy to this object

class Logger {
  flush = () => {                         // 3. class field arrow: bound per instance
    send(this.lines);
    this.lines = [];
  };
}
```

A class-field arrow is convenient for event handlers, but it creates a new function per instance and isn't on the prototype, so subclasses can't call it with `super.flush()`. The inline arrow is usually the simplest choice.

`bind` returns a new function with `this` fixed permanently; calling it with `call` or binding it again doesn't change `this`. It can also pre-fill arguments: `const greet = hello.bind(null, "Hi")`.

## call and apply

Both call a function with an explicit `this`; they differ only in how arguments are passed:

```js
fn.call(obj, a, b);
fn.apply(obj, [a, b]);
```

Spread syntax has replaced most uses of `apply` (`Math.max(...nums)`). `call` still appears when borrowing methods, as in `Object.prototype.toString.call(value)`.

## this in other places

| Where | `this` |
|---|---|
| Top level of an ES module | `undefined` |
| Top level of a classic browser script | `window` |
| Top level of a CommonJS module in Node | `module.exports` |
| DOM listener written as a regular function | The element (`event.currentTarget`) |
| Class constructor | The new instance; in a subclass, only after `super()` |
| Static method called as `Class.m()` | The class itself |

In DOM handlers, prefer `event.currentTarget` to `this`: it works the same in arrow functions and is clearer.

## Questions interviewers ask

- **How is `this` determined?** At call time: `new`, then explicit `call`/`apply`/`bind`, then the object before the dot, then the default (`undefined` in strict mode).
- **Why does a method lose `this` when passed as a callback?** The callback is later called as a plain function, with no object before the dot.
- **How do arrow functions treat `this`?** They don't have their own; they use the surrounding scope's `this`, and it can't be changed.
- **What's the difference between `call`, `apply` and `bind`?** `call` and `apply` invoke immediately (arguments listed or as an array); `bind` returns a new function with `this` fixed.
- **Can you rebind a bound function?** No. Its `this` is fixed permanently.
- **What is `this` at the top level of an ES module?** `undefined`.
- **Why avoid arrow functions as object-literal methods?** They take `this` from the surrounding scope, not the object.
