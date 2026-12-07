---
title: Prototypes and inheritance
summary: >-
  How JavaScript objects really inherit: the prototype chain, property
  lookup and shadowing, constructor functions and their prototype
  property, Object.create, why mutable state on a prototype is shared by
  every instance, and how classes sit on top of all of it.
status: published
updated: '2026-12-06'
level: intermediate
---

# Prototypes and inheritance

An older widget library defines defaults on the prototype so every widget starts with them:

```js
function Widget(name) {
  this.name = name;
}
Widget.prototype.handlers = [];

const a = new Widget("a");
const b = new Widget("b");
a.handlers.push(onClick);
b.handlers; // [onClick]: b got a's handler
```

Every widget shares one `handlers` array, because there's only one: it lives on `Widget.prototype`, and every widget reads it from there. Adding a handler to one adds it to all. Assigning `a.handlers = [...]` would have created a separate array on `a`, but `push` modifies the shared one.

JavaScript doesn't copy behaviour into objects from a class. Each object has a link to another object, its **prototype**, and missing properties are looked up along that chain. Classes, covered next, are a clearer syntax for the same mechanism, so understanding prototypes explains how classes behave.

## The prototype chain

![Diagram: looking up rex.toString checks the rex object, then Dog.prototype, then Animal.prototype, then Object.prototype, where it is found; a lookup that reaches null returns undefined](/diagrams/javascript/prototypes-and-inheritance.svg)

Every object has an internal link to its prototype (or `null`). Reading a property checks the object itself, then its prototype, then the prototype's prototype, until it finds the property or reaches `null`:

```js
const arr = [1, 2];
arr.map         // not on arr → found on Array.prototype
arr.hasOwnProperty // not on Array.prototype → found on Object.prototype
Object.getPrototypeOf(Object.prototype) // null: the end of the chain
```

| Operation | Uses the chain? |
|---|---|
| Reading `obj.x` | Yes |
| Writing `obj.x = 1` | No: creates or updates an own property on `obj` (unless a setter is inherited) |
| `"x" in obj`, `for...in` | Yes |
| `Object.hasOwn`, `Object.keys` | No: own properties only |

Writing a property that exists further up the chain **shadows** it: the object gets its own copy, and the prototype's value is untouched. *Mutating* an inherited object or array, as in the opening, never shadows: it changes the shared one. The rule that follows: put **methods** on prototypes, and put **state** on each instance.

## Constructor functions

Before classes, objects were built with constructor functions and `new`:

```js
function Animal(name) {
  this.name = name;                 // instance state
}
Animal.prototype.speak = function () {  // shared method
  return `${this.name} makes a sound`;
};

const rex = new Animal("Rex");
rex.speak();                                         // "Rex makes a sound"
Object.getPrototypeOf(rex) === Animal.prototype;     // true
```

`new Animal("Rex")`:

1. creates an empty object whose prototype is `Animal.prototype`,
2. calls `Animal` with `this` set to it,
3. returns it (unless the constructor returns another object).

Note the two different things named "prototype": `Animal.prototype` is an ordinary property of the function, holding the object that instances link to. An object's own prototype link is read with `Object.getPrototypeOf(obj)`. The old `obj.__proto__` accessor does the same, but is legacy.

## Object.create

`Object.create(proto)` makes an object with the given prototype, with no constructor involved:

```js
const base = { greet() { return `hi ${this.name}`; } };
const user = Object.create(base);
user.name = "Asha";
user.greet(); // "hi Asha"
```

`Object.create(null)` makes an object with no prototype at all, which is useful for dictionaries that must not inherit anything ([objects](/learn/javascript/objects-deep-dive)).

## Inheritance between types

Chaining prototypes gives inheritance. The old way:

```js
function Dog(name) {
  Animal.call(this, name);                              // run the parent constructor
}
Object.setPrototypeOf(Dog.prototype, Animal.prototype); // link the prototypes
Dog.prototype.speak = function () { return `${this.name} barks`; };
```

A dog's chain is now `dog → Dog.prototype → Animal.prototype → Object.prototype → null`. `instanceof` walks exactly this chain: `dog instanceof Animal` is true because `Animal.prototype` appears in it.

Classes do all of this with `extends` and `super`, and handle the details correctly. Write classes; read prototypes when you need to understand what they do ([classes](/learn/javascript/es6-classes)).

## Don't modify built-in prototypes

Adding methods to `Array.prototype` or `Object.prototype` affects every array or object in the program, including other libraries' code, and can collide with future standard methods. Several proposed names (`Array.prototype.flatten`, `contains`) had to be renamed because old websites had patched those names in. Use plain functions or subclasses instead.

Prototype lookups are fast in modern engines as long as objects keep consistent shapes, which [JavaScript engines](/learn/javascript/javascript-engines) explains. Changing an object's prototype after creation with `Object.setPrototypeOf` can deoptimise code that uses it; set prototypes at creation time.

## Questions interviewers ask

- **What is the prototype chain?** The linked series of objects JavaScript searches when a property isn't found on the object itself.
- **What does `new` do?** Creates an object linked to the constructor's `prototype`, calls the constructor with it as `this`, and returns it.
- **What's the difference between `F.prototype` and an object's prototype?** `F.prototype` is the object instances of `F` will link to; an object's prototype is its own link, read with `Object.getPrototypeOf`.
- **Why is putting an array on a prototype a bug?** Every instance shares the same array; mutating it through one affects all.
- **How does `instanceof` work?** It checks whether `C.prototype` appears in the object's prototype chain.
- **Are JavaScript classes real classes?** They're syntax over prototypes, with extra rules (strict mode, required `new`, private fields).
- **Why not add methods to `Array.prototype`?** It affects all code globally and can clash with future standard methods.
