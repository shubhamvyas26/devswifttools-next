---
title: "Part 20: Destructuring and Spread"
description: "Mastering array/object destructuring, rest parameters, and spread operators in JavaScript"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "destructuring", "spread", "rest", "es6"]
difficulty: "Intermediate"
readtime: "22"
---

# Part 20: Destructuring and Spread

## Elegant Data Extraction and Combination

---

## Array Destructuring

```javascript
// Basic destructuring
const [a, b, c] = [1, 2, 3];
console.log(a, b, c);  // 1 2 3

// Skip elements
const [first, , third] = [1, 2, 3];
console.log(first, third);  // 1 3

// Rest pattern
const [head, ...tail] = [1, 2, 3, 4, 5];
console.log(head);  // 1
console.log(tail);  // [2, 3, 4, 5]

// Default values
const [x = 10, y = 20] = [5];
console.log(x, y);  // 5 20

// Swapping variables
let m = 1, n = 2;
[m, n] = [n, m];
console.log(m, n);  // 2 1

// Nested destructuring
const [[a1, a2], [b1, b2]] = [[1, 2], [3, 4]];
console.log(a1, a2, b1, b2);  // 1 2 3 4
```

---

## Object Destructuring

```javascript
// Basic destructuring
const { name, age } = { name: 'Alice', age: 30 };
console.log(name, age);  // Alice 30

// Renaming
const { name: userName, age: userAge } = { name: 'Bob', age: 25 };
console.log(userName, userAge);  // Bob 25

// Default values
const { name: n = 'Guest', role = 'user' } = { name: 'Alice' };
console.log(n, role);  // Alice user

// Rest pattern
const { a, ...rest } = { a: 1, b: 2, c: 3 };
console.log(a);     // 1
console.log(rest);  // { b: 2, c: 3 }

// Nested destructuring
const { address: { city, zip } } = {
    name: 'Alice',
    address: { city: 'Boston', zip: '02101' }
};
console.log(city, zip);  // Boston 02101

// Computed property names
const key = 'dynamicKey';
const { [key]: value } = { dynamicKey: 42 };
console.log(value);  // 42
```

---

## Function Parameter Destructuring

```javascript
// Array parameters
function sum([a, b, c]) {
    return a + b + c;
}
sum([1, 2, 3]);  // 6

// Object parameters
function greet({ name, greeting = 'Hello' }) {
    console.log(`${greeting}, ${name}!`);
}
greet({ name: 'Alice' });  // Hello, Alice!

// With rest
function logAll({ first, ...others }) {
    console.log('First:', first);
    console.log('Others:', others);
}
logAll({ first: 1, second: 2, third: 3 });
// First: 1
// Others: { second: 2, third: 3 }

// Default parameter with destructuring
function createUser({ name = 'Guest', role = 'user' } = {}) {
    return { name, role };
}
createUser();  // { name: 'Guest', role: 'user' }
createUser({ name: 'Admin' });  // { name: 'Admin', role: 'user' }
```

---

## Spread Operator

### Array Spread

```javascript
// Copy array
const original = [1, 2, 3];
const copy = [...original];
console.log(copy);  // [1, 2, 3]

// Concatenate arrays
const arr1 = [1, 2];
const arr2 = [3, 4];
const combined = [...arr1, ...arr2];
console.log(combined);  // [1, 2, 3, 4]

// Add elements
const withNew = [0, ...original, 4, 5];
console.log(withNew);  // [0, 1, 2, 3, 4, 5]

// Convert iterable to array
const str = 'hello';
const chars = [...str];
console.log(chars);  // ['h', 'e', 'l', 'l', 'o']

// Function arguments
const numbers = [1, 2, 3];
console.log(Math.max(...numbers));  // 3
```

### Object Spread

```javascript
// Copy object
const original = { a: 1, b: 2 };
const copy = { ...original };
console.log(copy);  // { a: 1, b: 2 }

// Merge objects
const defaults = { theme: 'light', lang: 'en' };
const userPrefs = { theme: 'dark' };
const config = { ...defaults, ...userPrefs };
console.log(config);  // { theme: 'dark', lang: 'en' }

// Add/override properties
const updated = { ...original, b: 20, c: 30 };
console.log(updated);  // { a: 1, b: 20, c: 30 }

// Order matters (later overrides earlier)
const merged = { x: 1, ...{ x: 2 }, x: 3 };
console.log(merged);  // { x: 3 }
```

---

## Rest Parameters

```javascript
// Collect remaining arguments
function sum(...numbers) {
    return numbers.reduce((a, b) => a + b, 0);
}
console.log(sum(1, 2, 3, 4));  // 10

// With other parameters
function log(level, ...messages) {
    console.log(`[${level}]`, ...messages);
}
log('ERROR', 'Something', 'went', 'wrong');
// [ERROR] Something went wrong

// Rest must be last
// function invalid(a, ...rest, b) {}  // SyntaxError

// Destructuring with rest
const [first, second, ...remaining] = [1, 2, 3, 4, 5];
console.log(remaining);  // [3, 4, 5]
```

---

## Practical Examples

### Configuration Merging

```javascript
function createConfig(options = {}) {
    const defaults = {
        debug: false,
        timeout: 5000,
        retries: 3,
        cache: true
    };

    return {
        ...defaults,
        ...options,
        // Computed properties
        isDevelopment: options.debug ?? defaults.debug
    };
}

const config = createConfig({ debug: true, timeout: 10000 });
// { debug: true, timeout: 10000, retries: 3, cache: true, isDevelopment: true }
```

### Immutable Updates

```javascript
// Immutable array update
const todos = [
    { id: 1, text: 'Learn JS', done: false },
    { id: 2, text: 'Learn React', done: false }
];

const updatedTodos = todos.map(todo =>
    todo.id === 1
        ? { ...todo, done: true }
        : todo
);

// Immutable object update
const state = {
    user: { name: 'Alice', settings: { theme: 'light' } },
    posts: []
};

const newState = {
    ...state,
    user: {
        ...state.user,
        settings: {
            ...state.user.settings,
            theme: 'dark'
        }
    }
};
```

### Function Composition

```javascript
function pick(obj, ...keys) {
    return keys.reduce((result, key) => {
        if (key in obj) {
            result[key] = obj[key];
        }
        return result;
    }, {});
}

function omit(obj, ...keys) {
    const keySet = new Set(keys);
    return Object.fromEntries(
        Object.entries(obj).filter(([k]) => !keySet.has(k))
    );
}

const user = { id: 1, name: 'Alice', password: 'secret', email: 'a@b.com' };
pick(user, 'id', 'name');  // { id: 1, name: 'Alice' }
omit(user, 'password');    // { id: 1, name: 'Alice', email: 'a@b.com' }
```

---

## Summary

Destructuring:
- Extract values from arrays/objects
- Use defaults for missing values
- Rename variables while destructuring
- Works in function parameters

Spread operator (`...`):
- Copy arrays and objects (shallow)
- Merge arrays and objects
- Convert iterables to arrays
- Pass arrays as function arguments

Rest pattern (`...`):
- Collect remaining elements
- Must be last in pattern
- Creates real arrays (not array-like)

---

## Questions to Think About

1. **Is spread/destructuring a deep or shallow operation?**

Shallow. Nested objects/arrays are still referenced, not copied. Use deep clone utilities for nested structures.

2. **When should you use destructuring in parameters?**

When functions receive configuration objects. Makes required options visible in the signature and enables defaults.

3. **What's the difference between rest and spread?**

Rest collects multiple items into an array (in parameters/destructuring). Spread expands an iterable into individual items.

4. **How do you handle missing nested properties?**

Use default values at each level, or optional chaining before destructuring: `const { a } = obj?.nested ?? {}`.

5. **Why prefer spread over Object.assign?**

Cleaner syntax, works with arrays, more readable for multiple sources. `Object.assign` mutates the target; spread creates new objects.

---

*Next: Part 21 - Modules, where we explore ES Modules, CommonJS, and dynamic imports.*
