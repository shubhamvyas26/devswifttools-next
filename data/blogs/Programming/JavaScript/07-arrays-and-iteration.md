---
title: "Part 7: Arrays and Iteration"
description: "Mastering array methods, iteration protocols, typed arrays, and advanced array manipulation in JavaScript"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "arrays", "iteration", "methods", "typed-arrays"]
difficulty: "Intermediate"
readtime: "30"
---

# Part 7: Arrays and Iteration

## Working with Collections of Data

---

## Creating Arrays

```javascript
// Array literal (most common)
const numbers = [1, 2, 3, 4, 5];
const mixed = [1, 'two', true, null, { x: 1 }];
const empty = [];

// Array constructor
const arr1 = new Array(5);      // [empty × 5] (sparse array)
const arr2 = new Array(1, 2, 3); // [1, 2, 3]

// Array.of() - consistent behavior
const arr3 = Array.of(5);       // [5] (not sparse)
const arr4 = Array.of(1, 2, 3); // [1, 2, 3]

// Array.from() - from iterables or array-like
const fromString = Array.from('hello');  // ['h', 'e', 'l', 'l', 'o']
const fromSet = Array.from(new Set([1, 2, 3]));  // [1, 2, 3]

// Array.from() with mapping
const squares = Array.from({ length: 5 }, (_, i) => i * i);
console.log(squares);  // [0, 1, 4, 9, 16]

// Spread from iterables
const chars = [...'hello'];  // ['h', 'e', 'l', 'l', 'o']
```

---

## Basic Array Operations

### Accessing Elements

```javascript
const fruits = ['apple', 'banana', 'cherry', 'date'];

// By index (0-based)
console.log(fruits[0]);   // 'apple'
console.log(fruits[2]);   // 'cherry'
console.log(fruits[-1]);  // undefined (no negative indexing)

// Last element
console.log(fruits[fruits.length - 1]);  // 'date'
console.log(fruits.at(-1));              // 'date' (ES2022)
console.log(fruits.at(-2));              // 'cherry'

// Length
console.log(fruits.length);  // 4

// Modifying
fruits[1] = 'blueberry';
console.log(fruits);  // ['apple', 'blueberry', 'cherry', 'date']
```

### Adding and Removing Elements

```javascript
const arr = [1, 2, 3];

// End operations
arr.push(4);        // Add to end: [1, 2, 3, 4]
const last = arr.pop();  // Remove from end: [1, 2, 3], returns 4

// Start operations
arr.unshift(0);     // Add to start: [0, 1, 2, 3]
const first = arr.shift(); // Remove from start: [1, 2, 3], returns 0

// push/pop are faster than shift/unshift (no reindexing)

// Multiple items
arr.push(4, 5, 6);      // [1, 2, 3, 4, 5, 6]
arr.unshift(-1, 0);     // [-1, 0, 1, 2, 3, 4, 5, 6]
```

### Splice - The Swiss Army Knife

```javascript
const arr = [1, 2, 3, 4, 5];

// splice(start, deleteCount, ...items)

// Delete elements
const deleted = arr.splice(2, 2);  // Remove 2 elements starting at index 2
console.log(deleted);  // [3, 4]
console.log(arr);      // [1, 2, 5]

// Insert elements
arr.splice(2, 0, 'a', 'b');  // Insert at index 2, delete 0
console.log(arr);  // [1, 2, 'a', 'b', 5]

// Replace elements
arr.splice(2, 2, 3, 4);  // Replace 2 elements at index 2
console.log(arr);  // [1, 2, 3, 4, 5]

// Negative index
arr.splice(-1, 1);  // Remove last element
console.log(arr);   // [1, 2, 3, 4]
```

### Slice - Non-Mutating Extract

```javascript
const arr = [1, 2, 3, 4, 5];

// slice(start, end) - returns new array, doesn't modify original
console.log(arr.slice(1, 4));   // [2, 3, 4]
console.log(arr.slice(2));      // [3, 4, 5]
console.log(arr.slice(-2));     // [4, 5]
console.log(arr.slice(0, -1));  // [1, 2, 3, 4]
console.log(arr);               // [1, 2, 3, 4, 5] (unchanged)

// Copy entire array
const copy = arr.slice();
```

---

## Iteration Methods

### forEach

```javascript
const numbers = [1, 2, 3, 4, 5];

// Basic forEach
numbers.forEach(num => console.log(num));

// With index and array
numbers.forEach((num, index, array) => {
    console.log(`${index}: ${num} (of ${array.length})`);
});

// Cannot break out of forEach
// Use for...of or some/every if you need early exit
```

### map - Transform

```javascript
const numbers = [1, 2, 3, 4, 5];

// Transform each element
const doubled = numbers.map(n => n * 2);
console.log(doubled);  // [2, 4, 6, 8, 10]

// With index
const indexed = numbers.map((n, i) => ({ index: i, value: n }));
console.log(indexed);
// [{ index: 0, value: 1 }, { index: 1, value: 2 }, ...]

// Extracting property from objects
const users = [
    { name: 'Alice', age: 30 },
    { name: 'Bob', age: 25 }
];
const names = users.map(user => user.name);
console.log(names);  // ['Alice', 'Bob']
```

### filter - Select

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
console.log(activeUsers);  // [{ name: 'Alice'... }, { name: 'Charlie'... }]

// Filtering falsy values
const mixed = [0, 1, '', 'hello', null, undefined, false, true];
const truthy = mixed.filter(Boolean);
console.log(truthy);  // [1, 'hello', true]
```

### reduce - Accumulate

```javascript
// reduce(callback, initialValue)
const numbers = [1, 2, 3, 4, 5];

// Sum
const sum = numbers.reduce((acc, n) => acc + n, 0);
console.log(sum);  // 15

// Without initial value (uses first element)
const sum2 = numbers.reduce((acc, n) => acc + n);
console.log(sum2);  // 15

// Max value
const max = numbers.reduce((acc, n) => n > acc ? n : acc);
console.log(max);  // 5

// Counting occurrences
const fruits = ['apple', 'banana', 'apple', 'cherry', 'banana', 'apple'];
const counts = fruits.reduce((acc, fruit) => {
    acc[fruit] = (acc[fruit] || 0) + 1;
    return acc;
}, {});
console.log(counts);  // { apple: 3, banana: 2, cherry: 1 }

// Grouping
const users = [
    { name: 'Alice', role: 'admin' },
    { name: 'Bob', role: 'user' },
    { name: 'Charlie', role: 'admin' }
];
const byRole = users.reduce((acc, user) => {
    (acc[user.role] = acc[user.role] || []).push(user);
    return acc;
}, {});
console.log(byRole);
// { admin: [Alice, Charlie], user: [Bob] }

// Flattening
const nested = [[1, 2], [3, 4], [5, 6]];
const flat = nested.reduce((acc, arr) => acc.concat(arr), []);
console.log(flat);  // [1, 2, 3, 4, 5, 6]
```

### reduceRight

```javascript
// Same as reduce, but right-to-left
const arr = ['a', 'b', 'c', 'd'];
const result = arr.reduceRight((acc, char) => acc + char);
console.log(result);  // 'dcba'

// Useful for composing functions right-to-left
const compose = (...fns) => x => fns.reduceRight((acc, fn) => fn(acc), x);
```

---

## Searching and Finding

### indexOf / lastIndexOf

```javascript
const arr = [1, 2, 3, 2, 1];

// Find first occurrence
console.log(arr.indexOf(2));      // 1
console.log(arr.indexOf(5));      // -1 (not found)
console.log(arr.indexOf(2, 2));   // 3 (start from index 2)

// Find last occurrence
console.log(arr.lastIndexOf(2));  // 3

// Checking existence
if (arr.indexOf(3) !== -1) {
    console.log('Found!');
}
```

### includes

```javascript
const arr = [1, 2, 3, NaN];

// Check if element exists
console.log(arr.includes(2));    // true
console.log(arr.includes(5));    // false
console.log(arr.includes(NaN));  // true (unlike indexOf!)

// With starting index
console.log(arr.includes(1, 1)); // false
```

### find / findIndex

```javascript
const users = [
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' },
    { id: 3, name: 'Charlie' }
];

// Find first match
const user = users.find(u => u.id === 2);
console.log(user);  // { id: 2, name: 'Bob' }

// Find index of first match
const index = users.findIndex(u => u.id === 2);
console.log(index);  // 1

// Not found
console.log(users.find(u => u.id === 999));      // undefined
console.log(users.findIndex(u => u.id === 999)); // -1
```

### findLast / findLastIndex (ES2023)

```javascript
const numbers = [1, 2, 3, 4, 5, 4, 3, 2, 1];

// Find last match
const lastGreaterThan3 = numbers.findLast(n => n > 3);
console.log(lastGreaterThan3);  // 4

const lastIndex = numbers.findLastIndex(n => n > 3);
console.log(lastIndex);  // 5
```

### some / every

```javascript
const numbers = [1, 2, 3, 4, 5];

// some - at least one element matches
console.log(numbers.some(n => n > 3));   // true
console.log(numbers.some(n => n > 10));  // false

// every - all elements match
console.log(numbers.every(n => n > 0));  // true
console.log(numbers.every(n => n > 3));  // false

// Short-circuit evaluation
const hasNegative = numbers.some(n => {
    console.log('Checking:', n);  // Only logs until found
    return n < 0;
});
```

---

## Sorting and Reordering

### sort

```javascript
// Default sort (converts to strings!)
const numbers = [10, 2, 30, 4, 5];
console.log(numbers.sort());  // [10, 2, 30, 4, 5] - Wrong!

// Numeric sort
console.log(numbers.sort((a, b) => a - b));  // [2, 4, 5, 10, 30]

// Descending
console.log(numbers.sort((a, b) => b - a));  // [30, 10, 5, 4, 2]

// String sort (locale-aware)
const names = ['Zebra', 'apple', 'Banana'];
console.log(names.sort());  // ['Banana', 'Zebra', 'apple']
console.log(names.sort((a, b) => a.localeCompare(b)));
// ['apple', 'Banana', 'Zebra']

// Object sort
const users = [
    { name: 'Charlie', age: 25 },
    { name: 'Alice', age: 30 },
    { name: 'Bob', age: 20 }
];

users.sort((a, b) => a.age - b.age);
console.log(users);  // Bob, Charlie, Alice

users.sort((a, b) => a.name.localeCompare(b.name));
console.log(users);  // Alice, Bob, Charlie

// Note: sort modifies the original array!
const original = [3, 1, 2];
const sorted = original.sort((a, b) => a - b);
console.log(original === sorted);  // true (same array)

// Non-mutating sort with spread
const sorted2 = [...original].sort((a, b) => a - b);
```

### reverse

```javascript
const arr = [1, 2, 3, 4, 5];

// Reverses in place
arr.reverse();
console.log(arr);  // [5, 4, 3, 2, 1]

// Non-mutating reverse
const arr2 = [1, 2, 3];
const reversed = [...arr2].reverse();
console.log(arr2);     // [1, 2, 3] (unchanged)
console.log(reversed); // [3, 2, 1]

// toReversed() (ES2023) - doesn't mutate
const arr3 = [1, 2, 3];
const reversed2 = arr3.toReversed();
console.log(arr3);      // [1, 2, 3]
console.log(reversed2); // [3, 2, 1]
```

---

## Combining and Flattening

### concat

```javascript
const arr1 = [1, 2, 3];
const arr2 = [4, 5, 6];

// Combine arrays
const combined = arr1.concat(arr2);
console.log(combined);  // [1, 2, 3, 4, 5, 6]

// Multiple arrays and values
const result = arr1.concat(arr2, [7, 8], 9);
console.log(result);  // [1, 2, 3, 4, 5, 6, 7, 8, 9]

// Spread alternative
const combined2 = [...arr1, ...arr2];
```

### flat / flatMap

```javascript
// Flatten nested arrays
const nested = [1, [2, 3], [4, [5, 6]]];
console.log(nested.flat());     // [1, 2, 3, 4, [5, 6]]
console.log(nested.flat(2));    // [1, 2, 3, 4, 5, 6]
console.log(nested.flat(Infinity));  // [1, 2, 3, 4, 5, 6]

// flatMap - map then flatten one level
const sentences = ['Hello World', 'How are you'];
const words = sentences.flatMap(s => s.split(' '));
console.log(words);  // ['Hello', 'World', 'How', 'are', 'you']

// Equivalent to:
const words2 = sentences.map(s => s.split(' ')).flat();

// Filter while mapping
const numbers = [1, 2, 3, 4, 5];
const doubledEvens = numbers.flatMap(n => n % 2 === 0 ? [n * 2] : []);
console.log(doubledEvens);  // [4, 8]
```

---

## Newer Array Methods (ES2023+)

### toSorted, toReversed, toSpliced

```javascript
const arr = [3, 1, 4, 1, 5];

// Non-mutating sort
const sorted = arr.toSorted((a, b) => a - b);
console.log(arr);    // [3, 1, 4, 1, 5] (unchanged)
console.log(sorted); // [1, 1, 3, 4, 5]

// Non-mutating reverse
const reversed = arr.toReversed();
console.log(arr);      // [3, 1, 4, 1, 5] (unchanged)
console.log(reversed); // [5, 1, 4, 1, 3]

// Non-mutating splice
const spliced = arr.toSpliced(2, 1, 'x', 'y');
console.log(arr);     // [3, 1, 4, 1, 5] (unchanged)
console.log(spliced); // [3, 1, 'x', 'y', 1, 5]
```

### with - Non-mutating index assignment

```javascript
const arr = [1, 2, 3, 4, 5];

// Non-mutating update
const updated = arr.with(2, 'three');
console.log(arr);     // [1, 2, 3, 4, 5] (unchanged)
console.log(updated); // [1, 2, 'three', 4, 5]

// Negative index
const last = arr.with(-1, 'five');
console.log(last);    // [1, 2, 3, 4, 'five']
```

---

## Typed Arrays

Typed arrays work with binary data and have fixed types.

```javascript
// Types: Int8Array, Uint8Array, Int16Array, Uint16Array,
//        Int32Array, Uint32Array, Float32Array, Float64Array,
//        BigInt64Array, BigUint64Array

// Creating typed arrays
const int8 = new Int8Array(4);  // 4 elements, initialized to 0
console.log(int8);  // Int8Array [0, 0, 0, 0]

const uint8 = new Uint8Array([1, 2, 3, 4]);
console.log(uint8);  // Uint8Array [1, 2, 3, 4]

// From ArrayBuffer
const buffer = new ArrayBuffer(16);  // 16 bytes
const view1 = new Int32Array(buffer);  // 4 elements (4 bytes each)
const view2 = new Float64Array(buffer);  // 2 elements (8 bytes each)

view1[0] = 42;
console.log(view1);  // Int32Array [42, 0, 0, 0]

// Type constraints
const bytes = new Uint8Array([255, 256, -1]);
console.log(bytes);  // Uint8Array [255, 0, 255] (overflow/underflow)

// Common operations
const arr = new Float32Array([1.5, 2.5, 3.5]);
const doubled = arr.map(x => x * 2);  // Returns Float32Array
console.log(doubled);  // Float32Array [3, 5, 7]

// Use cases
// - WebGL (graphics)
// - Audio processing
// - Network protocols
// - File manipulation
// - Performance-critical numeric code
```

---

## Array-Like Objects

```javascript
// Array-like: has length and indexed elements, but not array methods
const arrayLike = {
    0: 'a',
    1: 'b',
    2: 'c',
    length: 3
};

// Cannot use array methods directly
// arrayLike.forEach(...)  // TypeError

// Convert to array
const arr = Array.from(arrayLike);
console.log(arr);  // ['a', 'b', 'c']

// Or use spread (only for iterables)
// const arr = [...arrayLike];  // TypeError (not iterable)

// Function arguments (legacy)
function example() {
    console.log(arguments.length);  // Works
    // arguments.map(...)  // TypeError
    const args = Array.from(arguments);
    return args.map(x => x * 2);
}

// DOM collections
const divs = document.querySelectorAll('div');  // NodeList
const divsArray = Array.from(divs);
divsArray.forEach(div => console.log(div));
```

---

## Summary

Array creation:
- Literals, `Array.of()`, `Array.from()`, spread

Basic operations:
- `push/pop` (end), `shift/unshift` (start)
- `splice` (modify in place), `slice` (copy portion)

Iteration methods:
- `forEach` - execute for each element
- `map` - transform elements
- `filter` - select elements
- `reduce` - accumulate to single value

Searching:
- `includes`, `indexOf` - existence/position
- `find`, `findIndex` - first match
- `some`, `every` - conditional checks

Sorting:
- `sort` - provide compare function for numbers
- ES2023: `toSorted`, `toReversed` - non-mutating

---

## Questions to Think About

1. **When should you use `forEach` vs `map`?**

Use `map` when you need to transform elements and create a new array. Use `forEach` when you're performing side effects and don't need a return value. Never use `map` if you're ignoring its return value.

2. **Why does default `sort()` convert to strings?**

Historical reasons. JavaScript's `sort()` was designed to work generically, and string comparison was the simplest default. Always provide a compare function for numeric sorting.

3. **What's the advantage of `reduce` over `forEach` with a variable?**

`reduce` is more functional and declarative. The accumulator is explicit, making the code easier to reason about. It also enables chaining and avoids mutable external state.

4. **When would you use typed arrays?**

When working with binary data (files, network), performance-critical numeric computation, WebGL graphics, audio processing, or when you need to interface with Web APIs that require them.

5. **What's the benefit of the new non-mutating methods (toSorted, etc.)?**

They preserve the original array, making code easier to reason about, especially in functional programming or React state management where immutability is important.

---

*Next: Part 8 - Strings and Regular Expressions, where we explore string methods, template literals, and RegExp.*
