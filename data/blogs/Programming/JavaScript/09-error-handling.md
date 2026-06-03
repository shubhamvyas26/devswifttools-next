---
title: "Part 9: Error Handling"
description: "Mastering try/catch, custom errors, error types, and error handling patterns in JavaScript"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "error-handling", "try-catch", "exceptions", "debugging"]
difficulty: "Intermediate"
readtime: "22"
---

# Part 9: Error Handling

## Writing Robust Code That Handles Failures Gracefully

---

## Understanding Errors

Errors are objects that represent exceptional conditions. When an error occurs, JavaScript creates an Error object and "throws" it.

```javascript
// Runtime errors
console.log(undefinedVariable);  // ReferenceError
null.property;                    // TypeError
JSON.parse('invalid');           // SyntaxError

// Error object structure
const error = new Error('Something went wrong');
console.log(error.name);     // 'Error'
console.log(error.message);  // 'Something went wrong'
console.log(error.stack);    // Stack trace
```

---

## Built-in Error Types

```javascript
// Error - base error type
new Error('Generic error');

// SyntaxError - invalid JavaScript syntax
JSON.parse('{invalid}');
// eval('if (');

// ReferenceError - undefined variable
// console.log(nonExistent);

// TypeError - wrong type or null/undefined access
null.toString();
(5).toUpperCase();
const obj = {}; obj.method();

// RangeError - value out of valid range
new Array(-1);
(1).toFixed(200);

// URIError - invalid URI handling
decodeURIComponent('%');

// EvalError - deprecated, related to eval()

// AggregateError - multiple errors (ES2021)
Promise.any([
    Promise.reject(new Error('error 1')),
    Promise.reject(new Error('error 2'))
]).catch(err => {
    console.log(err instanceof AggregateError);  // true
    console.log(err.errors);  // Array of errors
});
```

---

## The try...catch Statement

```javascript
// Basic try-catch
try {
    const result = riskyOperation();
    console.log(result);
} catch (error) {
    console.error('An error occurred:', error.message);
}

// try-catch-finally
try {
    const file = openFile('data.txt');
    processFile(file);
} catch (error) {
    console.error('Error processing file:', error);
} finally {
    closeFile();  // Always runs, even after return or throw
}

// Catch binding (error variable is optional in modern JS)
try {
    doSomething();
} catch {
    console.log('An error occurred');
}
```

### The finally Block

```javascript
// finally always executes
function example() {
    try {
        return 'try';
    } finally {
        console.log('finally runs');  // This runs!
    }
}
console.log(example());  // 'finally runs', then 'try'

// Even with exceptions
function example2() {
    try {
        throw new Error('oops');
    } finally {
        console.log('cleanup');  // Still runs
    }
}

// Resource cleanup pattern
async function processData() {
    const connection = await getConnection();
    try {
        await connection.query('SELECT * FROM users');
    } finally {
        await connection.close();  // Always close
    }
}
```

---

## Throwing Errors

```javascript
// Throw built-in errors
function divide(a, b) {
    if (b === 0) {
        throw new Error('Division by zero');
    }
    return a / b;
}

// Throw specific error types
function validateAge(age) {
    if (typeof age !== 'number') {
        throw new TypeError('Age must be a number');
    }
    if (age < 0 || age > 150) {
        throw new RangeError('Age must be between 0 and 150');
    }
    return true;
}

// Throw non-Error values (not recommended)
throw 'error string';          // Works but loses stack trace
throw { message: 'error' };    // Works but no stack trace
throw 42;                      // Works but meaningless

// Always throw Error objects
throw new Error('This is better');
```

---

## Custom Error Classes

```javascript
// Basic custom error
class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ValidationError';
    }
}

// Custom error with additional properties
class HttpError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.name = 'HttpError';
        this.statusCode = statusCode;
    }
}

// Nested custom errors
class NotFoundError extends HttpError {
    constructor(resource) {
        super(`${resource} not found`, 404);
        this.name = 'NotFoundError';
        this.resource = resource;
    }
}

class UnauthorizedError extends HttpError {
    constructor(message = 'Unauthorized') {
        super(message, 401);
        this.name = 'UnauthorizedError';
    }
}

// Usage
function fetchUser(id) {
    const user = database.find(id);
    if (!user) {
        throw new NotFoundError('User');
    }
    return user;
}

try {
    fetchUser(999);
} catch (error) {
    if (error instanceof NotFoundError) {
        console.log(`${error.resource} not found`);
    } else if (error instanceof HttpError) {
        console.log(`HTTP ${error.statusCode}: ${error.message}`);
    } else {
        throw error;  // Re-throw unexpected errors
    }
}
```

### Error Cause (ES2022)

```javascript
// Chain errors with cause
async function fetchData(url) {
    try {
        const response = await fetch(url);
        return await response.json();
    } catch (error) {
        throw new Error('Failed to fetch data', { cause: error });
    }
}

try {
    await fetchData('https://invalid.url');
} catch (error) {
    console.log(error.message);       // 'Failed to fetch data'
    console.log(error.cause);         // Original fetch error
    console.log(error.cause.message); // Network error details
}
```

---

## Error Handling Patterns

### Rethrow After Logging

```javascript
function processData(data) {
    try {
        return transform(data);
    } catch (error) {
        console.error('Error in processData:', error);
        throw error;  // Re-throw for caller to handle
    }
}
```

### Wrap and Rethrow

```javascript
function readConfig(path) {
    try {
        const content = fs.readFileSync(path, 'utf8');
        return JSON.parse(content);
    } catch (error) {
        throw new Error(`Failed to read config from ${path}`, {
            cause: error
        });
    }
}
```

### Handle Specific Errors Only

```javascript
function safeParse(json) {
    try {
        return JSON.parse(json);
    } catch (error) {
        if (error instanceof SyntaxError) {
            return null;  // Handle parse errors
        }
        throw error;  // Rethrow others
    }
}
```

### Result Object Pattern

```javascript
// Return result object instead of throwing
function parseNumber(str) {
    const num = parseInt(str, 10);
    if (isNaN(num)) {
        return { success: false, error: 'Invalid number' };
    }
    return { success: true, value: num };
}

const result = parseNumber('abc');
if (result.success) {
    console.log(result.value);
} else {
    console.log(result.error);
}

// Rust-inspired Result type
class Result {
    static ok(value) {
        return { ok: true, value };
    }

    static err(error) {
        return { ok: false, error };
    }
}

function divide(a, b) {
    if (b === 0) {
        return Result.err('Division by zero');
    }
    return Result.ok(a / b);
}

const r = divide(10, 0);
if (r.ok) {
    console.log(r.value);
} else {
    console.log('Error:', r.error);
}
```

---

## Async Error Handling

### Promises

```javascript
// Promise rejection
const promise = new Promise((resolve, reject) => {
    reject(new Error('Promise failed'));
});

// .catch() handler
promise
    .then(result => console.log(result))
    .catch(error => console.error('Caught:', error.message));

// Promise chain errors
fetchUser(1)
    .then(user => fetchPosts(user.id))
    .then(posts => displayPosts(posts))
    .catch(error => {
        // Catches any error in the chain
        console.error('Error:', error);
    });

// Error in then callback
Promise.resolve('data')
    .then(data => {
        throw new Error('Processing failed');
    })
    .catch(error => console.error(error.message));
```

### Async/Await

```javascript
// try-catch with async/await
async function fetchUserData(id) {
    try {
        const response = await fetch(`/api/users/${id}`);
        if (!response.ok) {
            throw new HttpError('Failed to fetch', response.status);
        }
        return await response.json();
    } catch (error) {
        if (error instanceof HttpError) {
            console.error(`HTTP Error ${error.statusCode}`);
        } else {
            console.error('Network error:', error);
        }
        throw error;
    }
}

// Handling multiple async operations
async function processAll(items) {
    const results = [];
    const errors = [];

    for (const item of items) {
        try {
            results.push(await processItem(item));
        } catch (error) {
            errors.push({ item, error });
        }
    }

    return { results, errors };
}
```

### Promise.allSettled

```javascript
// Handle multiple promises, keeping all results
const promises = [
    fetch('/api/users'),
    fetch('/api/posts'),
    fetch('/api/invalid')  // Will fail
];

const results = await Promise.allSettled(promises);

results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
        console.log(`Promise ${index} succeeded:`, result.value);
    } else {
        console.log(`Promise ${index} failed:`, result.reason);
    }
});
```

### Unhandled Rejections

```javascript
// Browser
window.addEventListener('unhandledrejection', event => {
    console.error('Unhandled rejection:', event.reason);
    event.preventDefault();  // Prevent default error logging
});

// Node.js
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled rejection at:', promise, 'reason:', reason);
});
```

---

## Global Error Handling

### Browser

```javascript
// Catch all uncaught errors
window.onerror = function(message, source, lineno, colno, error) {
    console.error('Global error:', {
        message,
        source,
        line: lineno,
        column: colno,
        error
    });
    return true;  // Prevents default browser error handling
};

// Using addEventListener
window.addEventListener('error', event => {
    console.error('Error event:', event.error);
});
```

### Node.js

```javascript
// Uncaught exceptions
process.on('uncaughtException', (error) => {
    console.error('Uncaught exception:', error);
    // Perform cleanup
    process.exit(1);  // Exit with error code
});

// Unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled rejection:', reason);
});
```

---

## Error Handling Best Practices

### 1. Fail Fast

```javascript
// Validate inputs early
function createUser(name, email, age) {
    // Validate at the start
    if (!name || typeof name !== 'string') {
        throw new ValidationError('Invalid name');
    }
    if (!email || !email.includes('@')) {
        throw new ValidationError('Invalid email');
    }
    if (typeof age !== 'number' || age < 0) {
        throw new ValidationError('Invalid age');
    }

    // Now proceed with valid data
    return { id: generateId(), name, email, age };
}
```

### 2. Provide Context

```javascript
// Bad: Generic error
throw new Error('Operation failed');

// Good: Specific error with context
throw new Error(`Failed to save user ${userId}: database connection timeout`);

// Better: Custom error with structured data
class DatabaseError extends Error {
    constructor(operation, table, cause) {
        super(`Database ${operation} failed on ${table}`);
        this.name = 'DatabaseError';
        this.operation = operation;
        this.table = table;
        this.cause = cause;
    }
}
```

### 3. Don't Swallow Errors

```javascript
// Bad: Silently swallowing errors
try {
    riskyOperation();
} catch (error) {
    // Doing nothing - error is lost!
}

// Good: At least log the error
try {
    riskyOperation();
} catch (error) {
    console.error('Operation failed:', error);
    // Decide: retry, return default, or rethrow
}
```

### 4. Handle What You Can

```javascript
// Only catch errors you can handle
function readUserData(userId) {
    try {
        return JSON.parse(localStorage.getItem(`user_${userId}`));
    } catch (error) {
        if (error instanceof SyntaxError) {
            // We can handle corrupt data
            console.warn('Corrupt user data, returning null');
            return null;
        }
        // Unknown error - let it propagate
        throw error;
    }
}
```

### 5. Use Error Boundaries (React pattern)

```javascript
// Concept: Isolate error handling to specific areas
class ErrorBoundary {
    constructor(handler) {
        this.handler = handler;
    }

    async run(fn) {
        try {
            return await fn();
        } catch (error) {
            return this.handler(error);
        }
    }
}

const boundary = new ErrorBoundary(error => {
    console.error('Boundary caught:', error);
    return { error: error.message };
});

const result = await boundary.run(async () => {
    return await fetchData();
});
```

---

## Summary

Error types:
- `Error`, `TypeError`, `ReferenceError`, `SyntaxError`, `RangeError`
- Create custom errors by extending `Error`
- Use `error.cause` to chain errors (ES2022)

try-catch-finally:
- `try` contains code that might fail
- `catch` handles errors
- `finally` always runs (cleanup)

Async errors:
- Use `.catch()` with Promises
- Use `try-catch` with async/await
- `Promise.allSettled` for handling multiple promises

Best practices:
- Fail fast with early validation
- Provide meaningful error messages
- Don't swallow errors silently
- Only catch what you can handle
- Use custom errors for domain-specific issues

---

## Questions to Think About

1. **When should you create custom error classes?**

When you need to distinguish between different error types in catch blocks, when errors need additional context (like HTTP status codes), or when building libraries where users need to handle specific errors differently.

2. **Why is the finally block important?**

`finally` guarantees cleanup code runs regardless of success or failure. It's essential for releasing resources like file handles, database connections, or locks.

3. **Should you use try-catch everywhere?**

No. Only catch errors you can meaningfully handle. Let unexpected errors propagate to centralized error handlers. Over-catching leads to hidden bugs and difficult debugging.

4. **What's the difference between returning an error vs throwing?**

Throwing interrupts execution and requires try-catch. Returning error objects (Result pattern) makes errors part of the normal flow, encouraging explicit handling. Throwing is better for exceptional cases; return values for expected failures.

5. **How do you handle async errors properly?**

Always use `.catch()` with Promises or `try-catch` with async/await. Set up global handlers for unhandled rejections. Use `Promise.allSettled` when you need results from all promises regardless of individual failures.

---

*Next: Part 10 - Scope and Closures, where we explore lexical scope, closure patterns, and memory considerations.*
