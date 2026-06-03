---
title: "Part 13: Prototypes and Inheritance"
description: "Understanding the prototype chain, Object.create, inheritance patterns, and prototype-based OOP"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "prototypes", "inheritance", "oop", "prototype-chain"]
difficulty: "Intermediate"
readtime: "26"
---

# Part 13: Prototypes and Inheritance

## JavaScript's Unique Object System

---

## What Are Prototypes?

Every JavaScript object has an internal link to another object called its prototype. When you access a property that doesn't exist on an object, JavaScript looks up the prototype chain.

```javascript
const obj = { name: 'Alice' };

// obj has prototype methods
console.log(obj.toString());  // "[object Object]"
console.log(obj.hasOwnProperty('name'));  // true

// These methods come from Object.prototype
console.log(Object.getPrototypeOf(obj) === Object.prototype);  // true
```

---

## The Prototype Chain

```
Prototype Chain Visualization:

const person = { name: 'Alice' };

    person
    ┌─────────────────┐
    │ name: 'Alice'   │
    │ [[Prototype]] ──┼──▶ Object.prototype
    └─────────────────┘    ┌────────────────────────┐
                           │ toString()             │
                           │ hasOwnProperty()       │
                           │ valueOf()              │
                           │ [[Prototype]] ────────┼──▶ null
                           └────────────────────────┘
```

```javascript
const person = { name: 'Alice' };

// Property lookup
console.log(person.name);        // 'Alice' - own property
console.log(person.toString);    // function - from prototype
console.log(person.nonexistent); // undefined - not found

// Checking prototype chain
console.log(Object.getPrototypeOf(person) === Object.prototype);  // true
console.log(Object.getPrototypeOf(Object.prototype));  // null
```

---

## Creating Objects with Prototypes

### Object.create()

```javascript
// Create object with specific prototype
const animal = {
    speak() {
        console.log(`${this.name} makes a sound`);
    },
    eat() {
        console.log(`${this.name} is eating`);
    }
};

const dog = Object.create(animal);
dog.name = 'Rex';
dog.bark = function() {
    console.log(`${this.name} barks!`);
};

dog.speak();  // "Rex makes a sound"
dog.bark();   // "Rex barks!"

// Check prototype
console.log(Object.getPrototypeOf(dog) === animal);  // true
console.log(dog.hasOwnProperty('name'));   // true
console.log(dog.hasOwnProperty('speak'));  // false

// Create with no prototype
const noProto = Object.create(null);
console.log(noProto.toString);  // undefined
```

### Constructor Functions

```javascript
function Person(name, age) {
    this.name = name;
    this.age = age;
}

// Methods on prototype (shared by all instances)
Person.prototype.greet = function() {
    console.log(`Hello, I'm ${this.name}`);
};

Person.prototype.birthday = function() {
    this.age++;
};

const alice = new Person('Alice', 30);
const bob = new Person('Bob', 25);

alice.greet();  // "Hello, I'm Alice"
bob.greet();    // "Hello, I'm Bob"

// Both share the same prototype methods
console.log(alice.greet === bob.greet);  // true

// Prototype chain
console.log(alice instanceof Person);  // true
console.log(Object.getPrototypeOf(alice) === Person.prototype);  // true
```

### What `new` Does

```javascript
function Person(name) {
    this.name = name;
}

// new Person('Alice') is equivalent to:
function simulateNew(Constructor, ...args) {
    // 1. Create new object with Constructor.prototype as prototype
    const obj = Object.create(Constructor.prototype);

    // 2. Call constructor with new object as this
    const result = Constructor.apply(obj, args);

    // 3. Return the object (unless constructor returns object)
    return result instanceof Object ? result : obj;
}

const person = simulateNew(Person, 'Alice');
console.log(person.name);  // 'Alice'
console.log(person instanceof Person);  // true
```

---

## Property Shadowing

```javascript
const parent = {
    value: 1,
    getValue() {
        return this.value;
    }
};

const child = Object.create(parent);

// Reading uses prototype chain
console.log(child.value);  // 1 (from parent)

// Writing creates own property (shadowing)
child.value = 2;
console.log(child.value);   // 2 (own property)
console.log(parent.value);  // 1 (unchanged)

// Check ownership
console.log(child.hasOwnProperty('value'));  // true

// Delete removes own property, reveals prototype
delete child.value;
console.log(child.value);  // 1 (back to prototype)
```

---

## Prototypal Inheritance

### Simple Inheritance

```javascript
// Parent constructor
function Animal(name) {
    this.name = name;
}

Animal.prototype.speak = function() {
    console.log(`${this.name} makes a sound`);
};

// Child constructor
function Dog(name, breed) {
    Animal.call(this, name);  // Call parent constructor
    this.breed = breed;
}

// Set up prototype chain
Dog.prototype = Object.create(Animal.prototype);
Dog.prototype.constructor = Dog;

// Add Dog-specific methods
Dog.prototype.bark = function() {
    console.log(`${this.name} barks!`);
};

// Override parent method
Dog.prototype.speak = function() {
    console.log(`${this.name} woofs!`);
};

const rex = new Dog('Rex', 'German Shepherd');
rex.speak();  // "Rex woofs!"
rex.bark();   // "Rex barks!"

console.log(rex instanceof Dog);     // true
console.log(rex instanceof Animal);  // true
```

### Calling Parent Methods

```javascript
Dog.prototype.speak = function() {
    // Call parent's speak
    Animal.prototype.speak.call(this);
    // Add dog-specific behavior
    console.log('Woof!');
};

rex.speak();
// "Rex makes a sound"
// "Woof!"
```

---

## Object.prototype Methods

```javascript
const obj = { a: 1, b: 2 };

// hasOwnProperty - check own property
obj.hasOwnProperty('a');  // true
obj.hasOwnProperty('toString');  // false

// isPrototypeOf - check prototype chain
Object.prototype.isPrototypeOf(obj);  // true

// propertyIsEnumerable
obj.propertyIsEnumerable('a');  // true

// toString - string representation
obj.toString();  // "[object Object]"

// Customizing toString
const person = {
    name: 'Alice',
    toString() {
        return `Person: ${this.name}`;
    }
};
String(person);  // "Person: Alice"

// valueOf - primitive value
const num = {
    value: 42,
    valueOf() {
        return this.value;
    }
};
num + 1;  // 43
```

---

## Property Enumeration

```javascript
const parent = { inherited: true };
const child = Object.create(parent);
child.own = true;

// for...in includes inherited enumerable
for (const key in child) {
    console.log(key);  // 'own', 'inherited'
}

// Filter to own properties
for (const key in child) {
    if (child.hasOwnProperty(key)) {
        console.log(key);  // 'own'
    }
}

// Object.keys - own enumerable only
Object.keys(child);  // ['own']

// Object.getOwnPropertyNames - own (including non-enumerable)
Object.getOwnPropertyNames(child);  // ['own']

// Object.entries, Object.values - own enumerable only
Object.entries(child);  // [['own', true]]
```

---

## Modifying Prototypes

```javascript
// Adding to built-in prototypes (BE CAREFUL!)
Array.prototype.first = function() {
    return this[0];
};

[1, 2, 3].first();  // 1

// Why this is dangerous:
// 1. Can conflict with future JS features
// 2. Can conflict with other libraries
// 3. Unexpected behavior in for...in loops

// Safer: Use symbols
const first = Symbol('first');
Array.prototype[first] = function() {
    return this[0];
};

[1, 2, 3][first]();  // 1
// Won't conflict with string keys

// Freezing prototypes
Object.freeze(Object.prototype);  // Prevents modifications
```

---

## Prototype Patterns

### Delegation Pattern

```javascript
const calculator = {
    init(a, b) {
        this.a = a;
        this.b = b;
        return this;
    },
    add() {
        return this.a + this.b;
    },
    multiply() {
        return this.a * this.b;
    }
};

// Create objects that delegate to calculator
const calc1 = Object.create(calculator).init(5, 3);
console.log(calc1.add());       // 8
console.log(calc1.multiply());  // 15

const calc2 = Object.create(calculator).init(10, 2);
console.log(calc2.add());       // 12
```

### Mixin Pattern

```javascript
const canWalk = {
    walk() {
        console.log(`${this.name} is walking`);
    }
};

const canSwim = {
    swim() {
        console.log(`${this.name} is swimming`);
    }
};

const canFly = {
    fly() {
        console.log(`${this.name} is flying`);
    }
};

// Compose multiple behaviors
function createDuck(name) {
    return Object.assign(
        Object.create(null),
        canWalk,
        canSwim,
        canFly,
        { name }
    );
}

const duck = createDuck('Donald');
duck.walk();  // "Donald is walking"
duck.swim();  // "Donald is swimming"
duck.fly();   // "Donald is flying"
```

---

## Prototype vs Class Syntax

```javascript
// Prototype-based
function PersonProto(name) {
    this.name = name;
}
PersonProto.prototype.greet = function() {
    console.log(`Hello, I'm ${this.name}`);
};

// Class syntax (same underlying prototype)
class PersonClass {
    constructor(name) {
        this.name = name;
    }

    greet() {
        console.log(`Hello, I'm ${this.name}`);
    }
}

// They work the same way!
const p1 = new PersonProto('Alice');
const p2 = new PersonClass('Bob');

console.log(typeof PersonProto);  // 'function'
console.log(typeof PersonClass);  // 'function'

console.log(p1.greet === PersonProto.prototype.greet);  // true
console.log(p2.greet === PersonClass.prototype.greet);  // true
```

---

## Summary

Prototypes:
- Every object has an internal [[Prototype]] link
- Property lookup follows the prototype chain
- Chain ends at `null` (Object.prototype's prototype)

Creating objects:
- `Object.create()` - explicit prototype
- Constructor functions with `new`
- Factory functions

Inheritance:
- Set child's prototype to `Object.create(Parent.prototype)`
- Call parent constructor in child with `.call(this)`
- Can override and call parent methods

Best practices:
- Use `Object.create()` for prototype setup
- Put shared methods on prototype
- Put instance data in constructor
- Consider classes for cleaner syntax

---

## Questions to Think About

1. **Why does JavaScript use prototypes instead of classical inheritance?**

Prototypes are more flexible - objects can inherit directly from other objects. There's no need for class definitions. This enables patterns like mixins and delegation that are awkward in classical OOP.

2. **What's the difference between `__proto__` and `prototype`?**

`__proto__` is the internal prototype link (deprecated way to access it). `prototype` is a property on constructor functions used to set up the prototype chain for instances. Use `Object.getPrototypeOf()` instead of `__proto__`.

3. **When should methods go on the prototype vs in the constructor?**

Methods on prototype are shared (memory efficient). Methods in constructor are per-instance (needed if they use closure over constructor variables). Almost always put methods on prototype.

4. **How do ES6 classes relate to prototypes?**

Classes are syntactic sugar over prototype-based inheritance. They provide cleaner syntax but use the same prototype mechanism underneath. Understanding prototypes helps debug class-based code.

5. **What are the dangers of modifying built-in prototypes?**

Future JavaScript versions might add conflicting methods. Other libraries might do the same. It can cause unexpected behavior in for...in loops. Use symbols if you must extend built-ins.

---

*Next: Part 14 - ES6 Classes, where we explore class syntax, inheritance, static methods, and private fields.*
