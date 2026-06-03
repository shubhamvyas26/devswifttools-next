---
title: "Part 14: ES6 Classes"
description: "Understanding class syntax, inheritance, static methods, private fields, and class patterns"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "classes", "oop", "inheritance", "es6"]
difficulty: "Intermediate"
readtime: "24"
---

# Part 14: ES6 Classes

## Modern Object-Oriented JavaScript

---

## Class Declaration

Classes provide cleaner syntax for creating objects and implementing inheritance.

```javascript
class Person {
    constructor(name, age) {
        this.name = name;
        this.age = age;
    }

    greet() {
        console.log(`Hello, I'm ${this.name}`);
    }

    birthday() {
        this.age++;
        console.log(`Happy birthday! Now ${this.age} years old`);
    }
}

const alice = new Person('Alice', 30);
alice.greet();     // "Hello, I'm Alice"
alice.birthday();  // "Happy birthday! Now 31 years old"

// Classes are just functions
console.log(typeof Person);  // "function"
```

---

## Class Expressions

```javascript
// Named class expression
const MyClass = class NamedClass {
    constructor() {
        console.log(NamedClass.name);
    }
};

// Anonymous class expression
const AnotherClass = class {
    constructor() {}
};

// Immediately used
const instance = new class {
    constructor(value) {
        this.value = value;
    }
}(42);
console.log(instance.value);  // 42
```

---

## Constructor

```javascript
class Rectangle {
    constructor(width, height) {
        // Initialize instance properties
        this.width = width;
        this.height = height;
    }

    // Computed property
    get area() {
        return this.width * this.height;
    }
}

const rect = new Rectangle(10, 5);
console.log(rect.area);  // 50

// Without constructor - implicit empty constructor
class EmptyClass {
    method() {}
}
// Same as: constructor() {}
```

---

## Methods

```javascript
class Calculator {
    // Instance method
    add(a, b) {
        return a + b;
    }

    // Method with computed name
    ['sub' + 'tract'](a, b) {
        return a - b;
    }

    // Generator method
    *range(start, end) {
        for (let i = start; i <= end; i++) {
            yield i;
        }
    }

    // Async method
    async fetchData(url) {
        const response = await fetch(url);
        return response.json();
    }
}

const calc = new Calculator();
console.log(calc.add(2, 3));       // 5
console.log(calc.subtract(5, 2));  // 3
console.log([...calc.range(1, 5)]); // [1, 2, 3, 4, 5]
```

---

## Getters and Setters

```javascript
class Temperature {
    constructor(celsius) {
        this._celsius = celsius;
    }

    // Getter
    get celsius() {
        return this._celsius;
    }

    // Setter with validation
    set celsius(value) {
        if (value < -273.15) {
            throw new Error('Temperature below absolute zero');
        }
        this._celsius = value;
    }

    // Computed property
    get fahrenheit() {
        return this._celsius * 9/5 + 32;
    }

    set fahrenheit(value) {
        this._celsius = (value - 32) * 5/9;
    }
}

const temp = new Temperature(25);
console.log(temp.celsius);     // 25
console.log(temp.fahrenheit);  // 77

temp.fahrenheit = 100;
console.log(temp.celsius);     // 37.78
```

---

## Static Methods and Properties

```javascript
class MathUtils {
    // Static property
    static PI = 3.14159;

    // Static method
    static square(x) {
        return x * x;
    }

    static cube(x) {
        return x * x * x;
    }

    // Can call other static methods
    static sumOfSquares(a, b) {
        return this.square(a) + this.square(b);
    }
}

// Access without instantiation
console.log(MathUtils.PI);            // 3.14159
console.log(MathUtils.square(4));     // 16
console.log(MathUtils.sumOfSquares(3, 4));  // 25

// Instance cannot access static directly
const utils = new MathUtils();
// utils.square(4);  // TypeError

// Factory pattern with static method
class User {
    constructor(name, email) {
        this.name = name;
        this.email = email;
    }

    static fromObject(obj) {
        return new User(obj.name, obj.email);
    }

    static fromJSON(json) {
        const obj = JSON.parse(json);
        return User.fromObject(obj);
    }
}

const user = User.fromJSON('{"name":"Alice","email":"a@b.com"}');
```

---

## Private Fields and Methods

```javascript
class BankAccount {
    // Private fields (start with #)
    #balance;
    #transactions = [];

    constructor(initialBalance) {
        this.#balance = initialBalance;
    }

    // Private method
    #log(message) {
        console.log(`[LOG] ${message}`);
    }

    deposit(amount) {
        if (amount <= 0) throw new Error('Invalid amount');
        this.#balance += amount;
        this.#transactions.push({ type: 'deposit', amount });
        this.#log(`Deposited ${amount}`);
    }

    withdraw(amount) {
        if (amount > this.#balance) {
            throw new Error('Insufficient funds');
        }
        this.#balance -= amount;
        this.#transactions.push({ type: 'withdraw', amount });
        this.#log(`Withdrew ${amount}`);
    }

    get balance() {
        return this.#balance;
    }
}

const account = new BankAccount(100);
account.deposit(50);
console.log(account.balance);  // 150
// account.#balance;  // SyntaxError: Private field
// account.#log();    // SyntaxError: Private method
```

---

## Inheritance with extends

```javascript
class Animal {
    constructor(name) {
        this.name = name;
    }

    speak() {
        console.log(`${this.name} makes a sound`);
    }
}

class Dog extends Animal {
    constructor(name, breed) {
        super(name);  // Must call super before using this
        this.breed = breed;
    }

    speak() {
        console.log(`${this.name} barks`);
    }

    fetch() {
        console.log(`${this.name} fetches the ball`);
    }
}

const rex = new Dog('Rex', 'German Shepherd');
rex.speak();  // "Rex barks"
rex.fetch();  // "Rex fetches the ball"

console.log(rex instanceof Dog);     // true
console.log(rex instanceof Animal);  // true
```

### super Keyword

```javascript
class Parent {
    constructor(name) {
        this.name = name;
    }

    greet() {
        return `Hello from ${this.name}`;
    }
}

class Child extends Parent {
    constructor(name, age) {
        // super() must be called before using this
        super(name);
        this.age = age;
    }

    greet() {
        // Call parent method
        const parentGreeting = super.greet();
        return `${parentGreeting}, age ${this.age}`;
    }
}

const child = new Child('Alice', 10);
console.log(child.greet());  // "Hello from Alice, age 10"
```

---

## Abstract Classes Pattern

```javascript
class Shape {
    constructor() {
        if (new.target === Shape) {
            throw new Error('Shape is abstract');
        }
    }

    // Abstract method
    area() {
        throw new Error('area() must be implemented');
    }

    // Concrete method
    describe() {
        return `A shape with area ${this.area()}`;
    }
}

class Circle extends Shape {
    constructor(radius) {
        super();
        this.radius = radius;
    }

    area() {
        return Math.PI * this.radius ** 2;
    }
}

class Rectangle extends Shape {
    constructor(width, height) {
        super();
        this.width = width;
        this.height = height;
    }

    area() {
        return this.width * this.height;
    }
}

// const shape = new Shape();  // Error: Shape is abstract
const circle = new Circle(5);
console.log(circle.describe());  // "A shape with area 78.54..."
```

---

## Mixins

```javascript
// Mixin functions
const Flyable = (Base) => class extends Base {
    fly() {
        console.log(`${this.name} is flying`);
    }
};

const Swimmable = (Base) => class extends Base {
    swim() {
        console.log(`${this.name} is swimming`);
    }
};

class Animal {
    constructor(name) {
        this.name = name;
    }
}

// Compose mixins
class Duck extends Swimmable(Flyable(Animal)) {
    quack() {
        console.log(`${this.name} quacks`);
    }
}

const donald = new Duck('Donald');
donald.fly();    // "Donald is flying"
donald.swim();   // "Donald is swimming"
donald.quack();  // "Donald quacks"
```

---

## Class Fields

```javascript
class Counter {
    // Public field with default
    count = 0;

    // Private field
    #maxCount = 100;

    // Static field
    static instances = 0;

    constructor() {
        Counter.instances++;
    }

    increment() {
        if (this.count < this.#maxCount) {
            this.count++;
        }
    }

    // Arrow function as field (auto-binds this)
    decrement = () => {
        if (this.count > 0) {
            this.count--;
        }
    }
}

const counter = new Counter();
counter.increment();
console.log(counter.count);  // 1

// Arrow method preserves this
const dec = counter.decrement;
dec();  // Works! this is bound
console.log(counter.count);  // 0
```

---

## Checking Instance Types

```javascript
class Animal {}
class Dog extends Animal {}
class Cat extends Animal {}

const dog = new Dog();

// instanceof
console.log(dog instanceof Dog);     // true
console.log(dog instanceof Animal);  // true
console.log(dog instanceof Cat);     // false

// constructor
console.log(dog.constructor === Dog);  // true

// Custom instanceof behavior with Symbol.hasInstance
class Even {
    static [Symbol.hasInstance](obj) {
        return typeof obj === 'number' && obj % 2 === 0;
    }
}

console.log(2 instanceof Even);   // true
console.log(3 instanceof Even);   // false
```

---

## Summary

Class syntax:
- `class` declaration creates constructor function
- `constructor` initializes instance
- Methods are added to prototype
- Getters/setters for computed properties

Static members:
- Accessed on class, not instances
- Useful for utility methods and factories

Private members:
- `#` prefix for private fields and methods
- True encapsulation (not just convention)

Inheritance:
- `extends` sets up prototype chain
- `super()` calls parent constructor
- `super.method()` calls parent method

Best practices:
- Use classes for OOP patterns
- Use private fields for encapsulation
- Prefer composition over deep inheritance

---

## Questions to Think About

1. **Are ES6 classes "real" classes?**

No, they're syntactic sugar over JavaScript's prototype-based inheritance. The underlying mechanism is the same. Understanding prototypes helps understand class behavior.

2. **When should you use static methods?**

For utility functions that don't need instance data, factory methods, and singleton patterns. If a method doesn't use `this`, it might belong as static.

3. **How are private fields different from closures?**

Private fields (`#field`) are true privacy enforced by the language. Closures require creating functions in the constructor (more memory). Private fields are more efficient and cleaner.

4. **Why must super() be called before this in constructors?**

JavaScript needs to create the parent's portion of the object first. The child constructor builds on top of what parent creates. This ensures proper initialization order.

5. **When should you use class vs factory function?**

Classes for OOP with inheritance, when you need `instanceof`, or when working with frameworks expecting classes. Factory functions for functional patterns, when you need true privacy (pre-ES2022), or simpler composition.

---

*Next: Part 15 - Event Loop and Call Stack, where we explore JavaScript's execution model and asynchronous behavior.*
