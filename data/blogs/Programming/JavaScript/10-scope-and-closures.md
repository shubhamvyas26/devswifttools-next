---
title: "Part 10: Scope and Closures"
description: "Deep dive into lexical scope, closure patterns, memory considerations, and practical closure applications"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "scope", "closures", "lexical-scope", "memory"]
difficulty: "Intermediate"
readtime: "25"
---

# Part 10: Scope and Closures

## Understanding Variable Visibility and Function Memory

---

## What is Scope?

Scope determines where variables are accessible in your code. JavaScript uses lexical (static) scoping, meaning scope is determined by where code is written, not where it's called.

```javascript
const globalVar = 'global';

function outer() {
    const outerVar = 'outer';

    function inner() {
        const innerVar = 'inner';
        console.log(globalVar);  // Accessible
        console.log(outerVar);   // Accessible
        console.log(innerVar);   // Accessible
    }

    inner();
    // console.log(innerVar);   // ReferenceError
}

outer();
// console.log(outerVar);       // ReferenceError
```

---

## Types of Scope

### Global Scope

```javascript
// Variables declared outside any function/block
var globalVar = 'var global';
let globalLet = 'let global';
const globalConst = 'const global';

// In browsers, var creates window property
console.log(window.globalVar);  // 'var global' (browser)
console.log(window.globalLet);  // undefined

// Implicit globals (bad practice)
function createGlobal() {
    implicitGlobal = 'oops';  // No var/let/const - global!
}
createGlobal();
console.log(implicitGlobal);  // 'oops'

// Use strict mode to catch this
'use strict';
function strictMode() {
    // strictGlobal = 'error';  // ReferenceError in strict mode
}
```

### Function Scope

```javascript
function myFunction() {
    var functionScoped = 'I am function-scoped';

    if (true) {
        var alsoFunctionScoped = 'Still function-scoped';
    }

    console.log(alsoFunctionScoped);  // Accessible!
}

myFunction();
// console.log(functionScoped);  // ReferenceError
```

### Block Scope

```javascript
if (true) {
    let blockLet = 'block scoped';
    const blockConst = 'also block scoped';
    var notBlockScoped = 'function scoped';
}

// console.log(blockLet);    // ReferenceError
// console.log(blockConst);  // ReferenceError
console.log(notBlockScoped); // 'function scoped'

// Block scope in loops
for (let i = 0; i < 3; i++) {
    // Each iteration has its own 'i'
    setTimeout(() => console.log(i), 100);
}
// 0, 1, 2

for (var j = 0; j < 3; j++) {
    // Single 'j' shared across iterations
    setTimeout(() => console.log(j), 100);
}
// 3, 3, 3
```

### Module Scope

```javascript
// In ES modules, top-level is module-scoped, not global
// module.js
const privateVar = 'not exported';
export const publicVar = 'exported';

// main.js
import { publicVar } from './module.js';
console.log(publicVar);     // 'exported'
// console.log(privateVar);  // ReferenceError
```

---

## Scope Chain

When accessing a variable, JavaScript searches up the scope chain.

```javascript
const a = 'global a';

function first() {
    const b = 'first b';

    function second() {
        const c = 'second c';

        function third() {
            const d = 'third d';

            // Scope chain: third -> second -> first -> global
            console.log(a);  // Found in global
            console.log(b);  // Found in first
            console.log(c);  // Found in second
            console.log(d);  // Found in third
        }

        third();
    }

    second();
}

first();
```

### Variable Shadowing

```javascript
const name = 'global';

function outer() {
    const name = 'outer';  // Shadows global

    function inner() {
        const name = 'inner';  // Shadows outer
        console.log(name);     // 'inner'
    }

    inner();
    console.log(name);  // 'outer'
}

outer();
console.log(name);  // 'global'
```

---

## Hoisting

### Variable Hoisting

```javascript
// var is hoisted (declaration, not initialization)
console.log(x);  // undefined (not ReferenceError)
var x = 5;

// What actually happens:
// var x;
// console.log(x);
// x = 5;

// let and const have Temporal Dead Zone (TDZ)
// console.log(y);  // ReferenceError: Cannot access 'y' before initialization
let y = 5;

// TDZ exists from start of block until declaration
{
    // TDZ starts
    // console.log(z);  // ReferenceError
    let z = 10;  // TDZ ends
    console.log(z);  // 10
}
```

### Function Hoisting

```javascript
// Function declarations are fully hoisted
sayHello();  // "Hello!" - works!

function sayHello() {
    console.log('Hello!');
}

// Function expressions are NOT fully hoisted
// sayGoodbye();  // TypeError: sayGoodbye is not a function

var sayGoodbye = function() {
    console.log('Goodbye!');
};

// With let/const - ReferenceError
// greet();  // ReferenceError
const greet = () => console.log('Hi!');
```

---

## Closures

A closure is a function that remembers its lexical scope even when executed outside that scope.

```javascript
function createGreeter(greeting) {
    // 'greeting' is captured by the inner function
    return function(name) {
        console.log(`${greeting}, ${name}!`);
    };
}

const sayHello = createGreeter('Hello');
const sayHi = createGreeter('Hi');

// createGreeter has finished, but greeting is still accessible
sayHello('Alice');  // "Hello, Alice!"
sayHi('Bob');       // "Hi, Bob!"
```

### How Closures Work

```javascript
function outer() {
    let count = 0;  // Captured by closure

    return function inner() {
        count++;
        return count;
    };
}

const counter = outer();  // outer() finishes, but count persists

console.log(counter());  // 1
console.log(counter());  // 2
console.log(counter());  // 3

// Each call to outer creates a new closure
const counter2 = outer();
console.log(counter2()); // 1 (independent count)
```

### Closure Scope

```javascript
function createFunctions() {
    const functions = [];

    for (var i = 0; i < 3; i++) {
        functions.push(function() {
            return i;  // Captures 'i' variable, not value
        });
    }

    return functions;
}

const fns = createFunctions();
console.log(fns[0]());  // 3 (not 0!)
console.log(fns[1]());  // 3
console.log(fns[2]());  // 3

// Fix with let (block scope)
function createFunctionsFixed() {
    const functions = [];

    for (let i = 0; i < 3; i++) {
        functions.push(function() {
            return i;  // Each iteration has its own 'i'
        });
    }

    return functions;
}

const fnsFixed = createFunctionsFixed();
console.log(fnsFixed[0]());  // 0
console.log(fnsFixed[1]());  // 1
console.log(fnsFixed[2]());  // 2

// Fix with IIFE (pre-ES6)
function createFunctionsIIFE() {
    const functions = [];

    for (var i = 0; i < 3; i++) {
        (function(index) {
            functions.push(function() {
                return index;  // Captures 'index' from IIFE
            });
        })(i);
    }

    return functions;
}
```

---

## Practical Closure Patterns

### Data Privacy / Encapsulation

```javascript
function createBankAccount(initialBalance) {
    let balance = initialBalance;  // Private

    return {
        deposit(amount) {
            if (amount > 0) {
                balance += amount;
            }
            return balance;
        },
        withdraw(amount) {
            if (amount > 0 && amount <= balance) {
                balance -= amount;
            }
            return balance;
        },
        getBalance() {
            return balance;
        }
    };
}

const account = createBankAccount(100);
account.deposit(50);         // 150
account.withdraw(30);        // 120
console.log(account.balance); // undefined (private!)
console.log(account.getBalance()); // 120
```

### Function Factories

```javascript
// Create specialized functions
function createMultiplier(factor) {
    return function(number) {
        return number * factor;
    };
}

const double = createMultiplier(2);
const triple = createMultiplier(3);
const half = createMultiplier(0.5);

console.log(double(5));  // 10
console.log(triple(5));  // 15
console.log(half(10));   // 5

// With configuration
function createValidator(rules) {
    return function(value) {
        return rules.every(rule => rule(value));
    };
}

const isValidPassword = createValidator([
    pwd => pwd.length >= 8,
    pwd => /[A-Z]/.test(pwd),
    pwd => /[0-9]/.test(pwd)
]);

console.log(isValidPassword('Abc12345'));  // true
console.log(isValidPassword('abc'));       // false
```

### Memoization

```javascript
function memoize(fn) {
    const cache = new Map();

    return function(...args) {
        const key = JSON.stringify(args);

        if (cache.has(key)) {
            console.log('Cache hit');
            return cache.get(key);
        }

        console.log('Computing...');
        const result = fn.apply(this, args);
        cache.set(key, result);
        return result;
    };
}

function slowFibonacci(n) {
    if (n <= 1) return n;
    return slowFibonacci(n - 1) + slowFibonacci(n - 2);
}

const fastFibonacci = memoize(function fib(n) {
    if (n <= 1) return n;
    return fastFibonacci(n - 1) + fastFibonacci(n - 2);
});

console.log(fastFibonacci(40));  // Fast due to memoization
```

### Partial Application

```javascript
function partial(fn, ...presetArgs) {
    return function(...laterArgs) {
        return fn(...presetArgs, ...laterArgs);
    };
}

function greet(greeting, punctuation, name) {
    return `${greeting}, ${name}${punctuation}`;
}

const sayHello = partial(greet, 'Hello', '!');
console.log(sayHello('Alice'));  // "Hello, Alice!"

const askQuestion = partial(greet, 'How are you', '?');
console.log(askQuestion('Bob'));  // "How are you, Bob?"
```

### Event Handlers with State

```javascript
function createClickHandler(element, maxClicks) {
    let clicks = 0;

    return function(event) {
        clicks++;

        if (clicks >= maxClicks) {
            element.disabled = true;
            console.log(`Max clicks (${maxClicks}) reached`);
        } else {
            console.log(`Click ${clicks} of ${maxClicks}`);
        }
    };
}

const button = document.querySelector('button');
button.addEventListener('click', createClickHandler(button, 3));
```

### Module Pattern

```javascript
const Calculator = (function() {
    // Private state
    let memory = 0;

    // Private function
    function validate(n) {
        return typeof n === 'number' && !isNaN(n);
    }

    // Public API
    return {
        add(a, b) {
            if (!validate(a) || !validate(b)) {
                throw new Error('Invalid input');
            }
            return a + b;
        },
        subtract(a, b) {
            return a - b;
        },
        store(value) {
            memory = value;
        },
        recall() {
            return memory;
        },
        clear() {
            memory = 0;
        }
    };
})();

Calculator.add(5, 3);     // 8
Calculator.store(100);
Calculator.recall();      // 100
// Calculator.memory;     // undefined (private)
// Calculator.validate;   // undefined (private)
```

---

## Memory Considerations

### Closure Memory Leaks

```javascript
// Potential memory leak
function setupHandler() {
    const largeData = new Array(1000000).fill('x');

    return function handler() {
        // largeData is kept in memory even if not used
        console.log('Handler called');
    };
}

const handler = setupHandler();
// largeData cannot be garbage collected

// Fix: Only capture what you need
function setupHandlerFixed() {
    const largeData = new Array(1000000).fill('x');
    const neededValue = largeData.length;

    return function handler() {
        console.log(`Length: ${neededValue}`);
    };
}
// Now largeData can be garbage collected
```

### Event Listener Leaks

```javascript
// Memory leak with closures in event listeners
class Component {
    constructor() {
        this.data = new Array(10000).fill('data');
    }

    setup() {
        document.addEventListener('click', () => {
            // 'this' and 'this.data' kept in memory
            console.log(this.data.length);
        });
    }

    // Fix: Store handler reference and remove later
    setupFixed() {
        this.clickHandler = () => {
            console.log(this.data.length);
        };
        document.addEventListener('click', this.clickHandler);
    }

    cleanup() {
        document.removeEventListener('click', this.clickHandler);
    }
}
```

### WeakMap for Private Data

```javascript
// Using WeakMap to avoid memory leaks
const privateData = new WeakMap();

class Person {
    constructor(name, ssn) {
        this.name = name;
        // Store sensitive data in WeakMap
        privateData.set(this, { ssn });
    }

    getSSN() {
        return privateData.get(this).ssn;
    }
}

const person = new Person('Alice', '123-45-6789');
console.log(person.name);     // 'Alice'
console.log(person.ssn);      // undefined
console.log(person.getSSN()); // '123-45-6789'

// When person is garbage collected, WeakMap entry is too
```

---

## Summary

Scope types:
- **Global** - accessible everywhere
- **Function** - created by function declarations
- **Block** - created by let/const in { }
- **Module** - top-level in ES modules

Hoisting:
- `var` declarations hoisted (value undefined)
- `let`/`const` have Temporal Dead Zone
- Function declarations fully hoisted
- Function expressions not fully hoisted

Closures:
- Functions that remember their scope
- Enable data privacy and encapsulation
- Power memoization, factories, partial application
- Require careful memory management

---

## Questions to Think About

1. **Why does let solve the loop closure problem?**

`let` is block-scoped, so each loop iteration creates a new binding. With `var`, there's one shared binding for all iterations. When callbacks execute later, they all see the same final value.

2. **What are the pros and cons of closures for data privacy?**

Pros: True privacy (no way to access from outside), clean public API. Cons: Slightly more memory per instance, harder to debug/inspect, each instance gets its own method copies.

3. **How can closures cause memory leaks?**

If a closure captures large objects but only needs small parts, the entire object is retained. Event listeners with closures prevent garbage collection if not properly removed.

4. **When would you choose closure over class private fields?**

Closures for functional patterns, factories, and when you need privacy in older environments. Class private fields (#) for OOP patterns and when you want cleaner syntax with inheritance.

5. **What is the Temporal Dead Zone (TDZ)?**

The period between entering a scope and the point where a variable is declared. Accessing `let`/`const` variables in the TDZ throws a ReferenceError. This prevents using variables before they're properly initialized.

---

*Next: Part 11 - Higher-Order Functions, where we explore callbacks, function composition, and functional programming patterns.*
