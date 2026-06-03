---
title: "Part 11: Higher-Order Functions"
description: "Mastering callbacks, map, filter, reduce, function composition, and functional programming patterns"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "higher-order-functions", "functional-programming", "callbacks", "composition"]
difficulty: "Intermediate"
readtime: "26"
---

# Part 11: Higher-Order Functions

## Functions That Work with Functions

---

## What Are Higher-Order Functions?

A higher-order function is a function that either:
1. Takes one or more functions as arguments
2. Returns a function as its result

```javascript
// Takes a function as argument
function repeat(n, action) {
    for (let i = 0; i < n; i++) {
        action(i);
    }
}

repeat(3, console.log);  // 0, 1, 2

// Returns a function
function greaterThan(n) {
    return function(m) {
        return m > n;
    };
}

const greaterThan10 = greaterThan(10);
console.log(greaterThan10(15));  // true
console.log(greaterThan10(5));   // false
```

---

## Callbacks

Callbacks are functions passed as arguments to be called later.

```javascript
// Simple callback
function greet(name, callback) {
    console.log(`Hello, ${name}!`);
    callback();
}

greet('Alice', function() {
    console.log('Greeting complete');
});

// Callback with parameters
function processArray(array, callback) {
    const results = [];
    for (const item of array) {
        results.push(callback(item));
    }
    return results;
}

const numbers = [1, 2, 3, 4, 5];
const doubled = processArray(numbers, n => n * 2);
console.log(doubled);  // [2, 4, 6, 8, 10]

// Error-first callbacks (Node.js pattern)
function readFile(path, callback) {
    // Simulate async file reading
    setTimeout(() => {
        if (path === 'invalid') {
            callback(new Error('File not found'), null);
        } else {
            callback(null, 'file contents');
        }
    }, 100);
}

readFile('data.txt', (error, data) => {
    if (error) {
        console.error('Error:', error.message);
        return;
    }
    console.log('Data:', data);
});
```

---

## Array Higher-Order Methods

### forEach

```javascript
const numbers = [1, 2, 3, 4, 5];

// Basic iteration
numbers.forEach(num => console.log(num));

// With index and array
numbers.forEach((num, index, array) => {
    console.log(`${index}: ${num} of ${array.length}`);
});

// Note: forEach returns undefined, can't break early
let sum = 0;
numbers.forEach(num => sum += num);
console.log(sum);  // 15
```

### map

```javascript
const numbers = [1, 2, 3, 4, 5];

// Transform each element
const doubled = numbers.map(n => n * 2);
console.log(doubled);  // [2, 4, 6, 8, 10]

// Extract property
const users = [
    { name: 'Alice', age: 30 },
    { name: 'Bob', age: 25 }
];
const names = users.map(user => user.name);
console.log(names);  // ['Alice', 'Bob']

// Transform objects
const enhanced = users.map(user => ({
    ...user,
    fullName: `${user.name} Smith`
}));

// Map with index
const indexed = numbers.map((n, i) => ({ index: i, value: n }));
```

### filter

```javascript
const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// Filter by condition
const evens = numbers.filter(n => n % 2 === 0);
console.log(evens);  // [2, 4, 6, 8, 10]

// Filter objects
const users = [
    { name: 'Alice', active: true },
    { name: 'Bob', active: false },
    { name: 'Charlie', active: true }
];
const activeUsers = users.filter(user => user.active);

// Remove falsy values
const mixed = [0, 1, '', 'hello', null, undefined, false, true];
const truthy = mixed.filter(Boolean);
console.log(truthy);  // [1, 'hello', true]

// Unique values
const dupes = [1, 2, 2, 3, 3, 3, 4];
const unique = dupes.filter((value, index, array) =>
    array.indexOf(value) === index
);
console.log(unique);  // [1, 2, 3, 4]
```

### reduce

```javascript
// reduce(callback, initialValue)
// callback(accumulator, currentValue, index, array)

const numbers = [1, 2, 3, 4, 5];

// Sum
const sum = numbers.reduce((acc, n) => acc + n, 0);
console.log(sum);  // 15

// Product
const product = numbers.reduce((acc, n) => acc * n, 1);
console.log(product);  // 120

// Max value
const max = numbers.reduce((acc, n) => n > acc ? n : acc);
console.log(max);  // 5

// Flatten array
const nested = [[1, 2], [3, 4], [5, 6]];
const flat = nested.reduce((acc, arr) => acc.concat(arr), []);
console.log(flat);  // [1, 2, 3, 4, 5, 6]

// Count occurrences
const fruits = ['apple', 'banana', 'apple', 'cherry', 'banana', 'apple'];
const counts = fruits.reduce((acc, fruit) => {
    acc[fruit] = (acc[fruit] || 0) + 1;
    return acc;
}, {});
console.log(counts);  // { apple: 3, banana: 2, cherry: 1 }

// Group by property
const people = [
    { name: 'Alice', department: 'Engineering' },
    { name: 'Bob', department: 'Sales' },
    { name: 'Charlie', department: 'Engineering' }
];

const byDepartment = people.reduce((acc, person) => {
    const dept = person.department;
    acc[dept] = acc[dept] || [];
    acc[dept].push(person);
    return acc;
}, {});

// Transform array to object
const pairs = [['a', 1], ['b', 2], ['c', 3]];
const obj = pairs.reduce((acc, [key, value]) => {
    acc[key] = value;
    return acc;
}, {});
console.log(obj);  // { a: 1, b: 2, c: 3 }

// Pipeline of operations
const pipeline = [
    n => n * 2,
    n => n + 10,
    n => n / 2
];
const result = pipeline.reduce((value, fn) => fn(value), 5);
console.log(result);  // 10 ((5 * 2 + 10) / 2)
```

### find and findIndex

```javascript
const users = [
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' },
    { id: 3, name: 'Charlie' }
];

// Find first matching element
const user = users.find(u => u.id === 2);
console.log(user);  // { id: 2, name: 'Bob' }

// Find index
const index = users.findIndex(u => u.id === 2);
console.log(index);  // 1

// Returns undefined/-1 if not found
const notFound = users.find(u => u.id === 999);
console.log(notFound);  // undefined
```

### some and every

```javascript
const numbers = [1, 2, 3, 4, 5];

// some - at least one passes
console.log(numbers.some(n => n > 3));   // true
console.log(numbers.some(n => n > 10));  // false

// every - all pass
console.log(numbers.every(n => n > 0));  // true
console.log(numbers.every(n => n > 3));  // false

// Short-circuit evaluation
const result = numbers.some(n => {
    console.log('Checking:', n);
    return n > 3;
});
// Logs: Checking: 1, 2, 3, 4 (stops at first true)
```

---

## Method Chaining

```javascript
const users = [
    { name: 'Alice', age: 30, active: true },
    { name: 'Bob', age: 25, active: false },
    { name: 'Charlie', age: 35, active: true },
    { name: 'Diana', age: 28, active: true }
];

// Chain multiple operations
const result = users
    .filter(user => user.active)         // Active users only
    .filter(user => user.age >= 28)      // 28 or older
    .map(user => user.name)              // Extract names
    .sort();                             // Sort alphabetically

console.log(result);  // ['Alice', 'Charlie', 'Diana']

// Complex transformation
const stats = [10, 5, 20, 15, 8, 12]
    .filter(n => n >= 10)
    .map(n => n * 2)
    .reduce((sum, n) => sum + n, 0);

console.log(stats);  // 114 (10*2 + 20*2 + 15*2 + 12*2)
```

---

## Function Composition

### Basic Composition

```javascript
// Compose functions right-to-left
const compose = (...fns) => x =>
    fns.reduceRight((acc, fn) => fn(acc), x);

// Pipe functions left-to-right
const pipe = (...fns) => x =>
    fns.reduce((acc, fn) => fn(acc), x);

const addOne = x => x + 1;
const double = x => x * 2;
const square = x => x * x;

// compose: square(double(addOne(2))) = square(double(3)) = square(6) = 36
const composed = compose(square, double, addOne);
console.log(composed(2));  // 36

// pipe: square(double(addOne(2))) in reverse order
// addOne(2) = 3, double(3) = 6, square(6) = 36
const piped = pipe(addOne, double, square);
console.log(piped(2));  // 36
```

### Practical Composition

```javascript
// String processing pipeline
const trim = str => str.trim();
const toLowerCase = str => str.toLowerCase();
const splitWords = str => str.split(' ');
const joinDash = arr => arr.join('-');

const slugify = pipe(trim, toLowerCase, splitWords, joinDash);
console.log(slugify('  Hello World  '));  // 'hello-world'

// Data transformation pipeline
const filterActive = users => users.filter(u => u.active);
const sortByAge = users => [...users].sort((a, b) => a.age - b.age);
const getNames = users => users.map(u => u.name);

const getActiveUserNamesSortedByAge = pipe(
    filterActive,
    sortByAge,
    getNames
);
```

---

## Currying

Currying transforms a function with multiple arguments into a sequence of functions each taking a single argument.

```javascript
// Non-curried
function add(a, b, c) {
    return a + b + c;
}
add(1, 2, 3);  // 6

// Manually curried
function curriedAdd(a) {
    return function(b) {
        return function(c) {
            return a + b + c;
        };
    };
}
curriedAdd(1)(2)(3);  // 6

// Arrow function curry
const curriedAdd2 = a => b => c => a + b + c;
curriedAdd2(1)(2)(3);  // 6

// Partial application with currying
const add1 = curriedAdd2(1);
const add1and2 = add1(2);
console.log(add1and2(3));  // 6
```

### Generic Curry Function

```javascript
function curry(fn) {
    return function curried(...args) {
        if (args.length >= fn.length) {
            return fn.apply(this, args);
        }
        return function(...moreArgs) {
            return curried.apply(this, args.concat(moreArgs));
        };
    };
}

// Usage
const multiply = (a, b, c) => a * b * c;
const curriedMultiply = curry(multiply);

console.log(curriedMultiply(2)(3)(4));     // 24
console.log(curriedMultiply(2, 3)(4));     // 24
console.log(curriedMultiply(2)(3, 4));     // 24
console.log(curriedMultiply(2, 3, 4));     // 24

// Practical example
const log = curry((level, timestamp, message) => {
    console.log(`[${level}] ${timestamp}: ${message}`);
});

const errorLog = log('ERROR');
const errorNow = errorLog(new Date().toISOString());
errorNow('Something went wrong');
```

---

## Partial Application

```javascript
// partial applies some arguments, returns function for rest
function partial(fn, ...presetArgs) {
    return function(...laterArgs) {
        return fn(...presetArgs, ...laterArgs);
    };
}

// Usage
function greet(greeting, punctuation, name) {
    return `${greeting}, ${name}${punctuation}`;
}

const sayHello = partial(greet, 'Hello', '!');
console.log(sayHello('Alice'));  // "Hello, Alice!"

const askQuestion = partial(greet, 'How are you', '?');
console.log(askQuestion('Bob'));  // "How are you, Bob?"

// Partial from the right
function partialRight(fn, ...presetArgs) {
    return function(...laterArgs) {
        return fn(...laterArgs, ...presetArgs);
    };
}

const greetAlice = partialRight(greet, 'Alice');
console.log(greetAlice('Hi', '!'));  // "Hi, Alice!"
```

---

## Common Functional Utilities

### Identity and Constant

```javascript
// Identity - returns its argument
const identity = x => x;

// Useful for filtering
[1, 0, '', null, 'hello'].filter(identity);  // [1, 'hello']

// Constant - always returns the same value
const constant = x => () => x;

const alwaysFive = constant(5);
console.log(alwaysFive());  // 5
console.log(alwaysFive());  // 5
```

### Negation

```javascript
const negate = fn => (...args) => !fn(...args);

const isEven = n => n % 2 === 0;
const isOdd = negate(isEven);

console.log(isOdd(3));  // true
console.log(isOdd(4));  // false

// Filter with negated predicate
const numbers = [1, 2, 3, 4, 5];
const odds = numbers.filter(negate(isEven));
console.log(odds);  // [1, 3, 5]
```

### Once

```javascript
function once(fn) {
    let called = false;
    let result;

    return function(...args) {
        if (!called) {
            called = true;
            result = fn.apply(this, args);
        }
        return result;
    };
}

const initialize = once(() => {
    console.log('Initializing...');
    return { status: 'ready' };
});

console.log(initialize());  // Logs 'Initializing...', returns { status: 'ready' }
console.log(initialize());  // Just returns { status: 'ready' }
console.log(initialize());  // Just returns { status: 'ready' }
```

### Debounce and Throttle

```javascript
// Debounce - wait until calls stop
function debounce(fn, delay) {
    let timeoutId;

    return function(...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn.apply(this, args), delay);
    };
}

// Throttle - limit call frequency
function throttle(fn, limit) {
    let inThrottle;

    return function(...args) {
        if (!inThrottle) {
            fn.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// Usage
const searchHandler = debounce(query => {
    console.log('Searching:', query);
}, 300);

const scrollHandler = throttle(() => {
    console.log('Scroll event');
}, 100);
```

---

## Summary

Higher-order functions:
- Accept functions as arguments or return functions
- Enable abstraction and code reuse
- Foundation of functional programming

Array methods:
- `map` - transform elements
- `filter` - select elements
- `reduce` - accumulate to single value
- `find`/`findIndex` - search
- `some`/`every` - conditional checks

Functional patterns:
- **Composition** - combine functions
- **Currying** - transform multi-arg to single-arg chain
- **Partial application** - pre-fill some arguments

Utilities:
- `identity`, `constant`, `negate`
- `once`, `debounce`, `throttle`

---

## Questions to Think About

1. **When should you use reduce vs a for loop?**

Use `reduce` for accumulating/transforming data into a different shape. Use for loops when you need early termination, side effects, or when `reduce` would be confusing. `reduce` is powerful but can be hard to read for complex operations.

2. **What's the difference between currying and partial application?**

Currying transforms a function to take arguments one at a time, always returning a function until all arguments are provided. Partial application fixes some arguments immediately and returns a function for the rest. Currying is a special case of partial application.

3. **Why is function composition useful?**

Composition creates pipelines of transformations that are easy to read, test, and modify. Each function is small and focused. You can add, remove, or reorder steps easily. It encourages writing pure, reusable functions.

4. **When would you use debounce vs throttle?**

Debounce waits for a pause in events before calling (search input). Throttle ensures a maximum call rate (scroll handlers). Debounce: "wait until they stop typing." Throttle: "call at most once per 100ms."

5. **Why chain methods instead of nested calls?**

Chaining reads top-to-bottom, left-to-right - like reading instructions. Nested calls read inside-out, which is harder to follow. Chaining also makes it easy to add/remove steps in the pipeline.

---

*Next: Part 12 - The this Keyword, where we explore binding rules, call, apply, bind, and context.*
