---
title: Classes
summary: >-
  Modern JavaScript classes: constructors, methods, getters, public and
  #private fields, static members and static blocks, inheritance with
  extends and super, the brand check #x in obj, toJSON, and when a plain
  function or object is the better tool.
status: published
updated: '2026-12-06'
level: intermediate
---

# Classes

An API returns account objects built from a class:

```js
class Account {
  #balance = 0;
  constructor(owner) { this.owner = owner; }
  deposit(n) { this.#balance += n; return this; }
  get balance() { return this.#balance; }
}

res.json(new Account("Asha").deposit(500));
```

The client receives `{"owner":"Asha"}`. No balance. `JSON.stringify` serialises only an object's own enumerable properties. `#balance` is private and invisible to it, and `balance` is a getter on the prototype, not a property of the object. Everything worked in the debugger, where getters show up, so it took a while to notice.

The fix is to say what the JSON form is:

```js
toJSON() {
  return { owner: this.owner, balance: this.#balance };
}
```

Classes in JavaScript are a clearer syntax for [prototypes](/learn/javascript/prototypes-and-inheritance), with some real additions, such as private fields. Knowing which parts live on the instance and which on the prototype explains surprises like this one.

## The anatomy of a class

```js
class Account {
  static count = 0;            // on the class itself
  #balance = 0;                // private, per instance
  currency = "USD";            // public field, per instance

  static {                     // static initialisation block (ES2022)
    Account.registry = new Map();
  }

  constructor(owner) {
    this.owner = owner;
    Account.count++;
  }

  deposit(amount) {            // method: on Account.prototype, shared
    if (amount <= 0) throw new RangeError("amount must be positive");
    this.#balance += amount;
    return this;
  }

  get balance() {              // getter: on the prototype
    return this.#balance;
  }

  static isAccount(obj) {      // static method: Account.isAccount(x)
    return #balance in obj;    // brand check (ES2022)
  }
}
```

| Member | Lives on | Visible to `JSON.stringify` / `Object.keys` |
|---|---|---|
| Public field, `this.x = …` | Each instance | Yes |
| `#private` field | Each instance, hidden | No |
| Method, getter, setter | The prototype | No |
| `static` member | The class | No |

## Private fields

`#name` fields and `#method()`s are truly private: code outside the class body can't read them, not even with reflection, and a typo like `this.#balnce` is a syntax error rather than a silent `undefined`. Each class's privates are separate from a subclass's.

`#balance in obj` checks whether an object was constructed by this class without throwing. Calling a method that uses a private field on a different object throws `Cannot read private member #balance from an object whose class did not declare it`.

Before private fields, the convention was an underscore prefix, `_balance`, which is only a hint. TypeScript's `private` keyword is also only checked at compile time; `#` is enforced at run time.

## Inheritance

```js
class Savings extends Account {
  constructor(owner, rate) {
    super(owner);           // must run before touching this
    this.rate = rate;
  }
  deposit(amount) {
    return super.deposit(amount * (1 + this.rate)); // call the parent's version
  }
}
```

- A subclass constructor must call `super(...)` before using `this`; otherwise it throws.
- `super.method()` calls the parent's implementation.
- You can extend built-ins: `class HttpError extends Error`, `class Registry extends Map`.

Keep hierarchies shallow. Deep inheritance trees are hard to change; composition (an object that holds other objects and delegates to them) is usually more flexible.

![Flowchart: new Dog("Rex") runs Dog's constructor, which must call super(name) before using this; super runs Animal's constructor, which creates and initialises the object; then Dog adds its own fields](/diagrams/javascript/es6-classes.svg)

## Classes differ from constructor functions

- Class bodies are always in strict mode.
- A class must be called with `new`: `Account("x")` throws `Class constructor Account cannot be invoked without 'new'`.
- Class declarations are in the temporal dead zone until their line runs, unlike function declarations.
- Methods aren't enumerable, so they don't appear in `for...in`.
- `typeof Account` is still `"function"`.

## Methods and this

Methods are ordinary functions on the prototype, so they lose `this` when passed as callbacks: `setTimeout(account.report, 0)` calls `report` without an object. Wrap the call in an arrow, or define the method as an arrow-function field when it's used as a handler. The [this lesson](/learn/javascript/the-this-keyword) covers the options.

## When not to write a class

Classes fit things with identity, state and behaviour together: a connection, a cache, a game entity, an error type. For data, a plain object is simpler and serialises naturally. For a single operation, a function is enough. For private state without `this`, a closure works ([scope and closures](/learn/javascript/scope-and-closures)). Many modern codebases, React components included, use classes only where they clearly help.

## Questions interviewers ask

- **Are JavaScript classes just syntax over prototypes?** Mostly: methods live on the prototype. But they add strict mode, required `new`, fields and real `#private` members.
- **Why doesn't `JSON.stringify` include private fields or getters?** It serialises own enumerable properties only; define `toJSON` to control the output.
- **How are `#private` fields different from `_underscore` or TypeScript `private`?** They're enforced at run time and invisible outside the class.
- **What does `#field in obj` do?** Checks whether `obj` has that private field, meaning it was built by the class.
- **Why must `super()` come first in a subclass constructor?** The parent creates and initialises `this`; using it earlier throws.
- **What is a static block?** Code that runs once when the class is defined, for complex static initialisation.
- **When would you avoid classes?** For plain data and single operations, where objects and functions are simpler.
