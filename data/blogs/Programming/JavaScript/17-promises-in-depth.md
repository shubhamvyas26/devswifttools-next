---
title: "Part 17: Promises In-Depth"
description: "Mastering Promise states, chaining, error handling, combinators, and advanced patterns"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "promises", "async", "error-handling", "concurrency"]
difficulty: "Intermediate"
readtime: "30"
---

# Part 17: Promises In-Depth

## Managing Asynchronous Operations with Promises

---

## What Are Promises?

A Promise is an object representing the eventual completion or failure of an asynchronous operation. It's a proxy for a value that may not be known when the promise is created.

```javascript
// Creating a promise
const promise = new Promise((resolve, reject) => {
    // Async operation
    setTimeout(() => {
        const success = Math.random() > 0.5;
        if (success) {
            resolve('Operation succeeded!');
        } else {
            reject(new Error('Operation failed!'));
        }
    }, 1000);
});

// Consuming the promise
promise
    .then(result => console.log(result))
    .catch(error => console.error(error.message));
```

---

## Promise States

A Promise is always in one of three states:

```
Promise States:

┌─────────────┐
│   pending   │  Initial state
└──────┬──────┘
       │
       │ (async operation completes)
       │
   ┌───┴───┐
   ▼       ▼
┌──────┐  ┌──────────┐
│ ful- │  │ rejected │  Final states (settled)
│filled│  │          │
└──────┘  └──────────┘

Once settled, a promise cannot change state.
```

```javascript
// Pending - initial state
const pending = new Promise(() => {});
console.log(pending);  // Promise { <pending> }

// Fulfilled - operation completed successfully
const fulfilled = Promise.resolve('success');
console.log(fulfilled);  // Promise { 'success' }

// Rejected - operation failed
const rejected = Promise.reject(new Error('failure'));
console.log(rejected);  // Promise { <rejected> Error: failure }
```

---

## Creating Promises

### The Promise Constructor

```javascript
// Basic pattern
function fetchData(url) {
    return new Promise((resolve, reject) => {
        // Simulate network request
        setTimeout(() => {
            if (url.startsWith('http')) {
                resolve({ data: 'Some data from ' + url });
            } else {
                reject(new Error('Invalid URL'));
            }
        }, 1000);
    });
}

// The executor runs immediately
new Promise((resolve, reject) => {
    console.log('Executor runs synchronously');
    resolve('done');
});
console.log('After promise creation');
// Output:
// Executor runs synchronously
// After promise creation
```

### Static Methods for Creation

```javascript
// Immediately fulfilled promise
const resolved = Promise.resolve(42);

// Immediately rejected promise
const rejected = Promise.reject(new Error('Oops'));

// Resolve with another promise (unwrapped)
const inner = Promise.resolve('inner value');
const outer = Promise.resolve(inner);
outer.then(value => console.log(value));  // 'inner value'

// Thenable conversion
const thenable = {
    then(resolve) {
        resolve('from thenable');
    }
};
Promise.resolve(thenable).then(console.log);  // 'from thenable'
```

---

## Consuming Promises

### then, catch, finally

```javascript
const promise = fetchData('https://api.example.com');

// .then() handles fulfillment
promise.then(result => {
    console.log('Success:', result);
});

// .catch() handles rejection
promise.catch(error => {
    console.error('Error:', error.message);
});

// .finally() runs regardless of outcome
promise.finally(() => {
    console.log('Cleanup');
});

// Combined
promise
    .then(result => console.log(result))
    .catch(error => console.error(error))
    .finally(() => console.log('Done'));

// .then() with both handlers
promise.then(
    result => console.log('Success:', result),
    error => console.error('Error:', error)
);
```

### Chaining

```javascript
// Each .then() returns a new promise
fetchUser(userId)
    .then(user => {
        console.log('Got user:', user.name);
        return fetchPosts(user.id);  // Return promise
    })
    .then(posts => {
        console.log('Got posts:', posts.length);
        return posts.filter(p => p.published);  // Return value
    })
    .then(publishedPosts => {
        console.log('Published:', publishedPosts.length);
    })
    .catch(error => {
        // Catches any error in the chain
        console.error('Error:', error);
    });

// Return value becomes next promise's resolution
Promise.resolve(1)
    .then(x => x + 1)   // 2
    .then(x => x * 2)   // 4
    .then(x => x + 10)  // 14
    .then(console.log); // logs 14
```

---

## Error Handling

### Catching Errors

```javascript
// Error propagates down the chain
Promise.resolve()
    .then(() => {
        throw new Error('Error in first then');
    })
    .then(() => {
        console.log('Never runs');
    })
    .catch(error => {
        console.log('Caught:', error.message);
        return 'recovered';  // Can recover
    })
    .then(value => {
        console.log('Continues with:', value);
    });
// Output:
// Caught: Error in first then
// Continues with: recovered
```

### Rethrowing Errors

```javascript
fetchData(url)
    .catch(error => {
        // Log and rethrow
        console.error('Logging error:', error);
        throw error;  // Propagates to next catch
    })
    .then(data => processData(data))
    .catch(error => {
        // Final catch handles all errors
        showErrorUI(error);
    });
```

### Error Types

```javascript
function fetchUserData(userId) {
    return fetch(`/api/users/${userId}`)
        .then(response => {
            if (!response.ok) {
                if (response.status === 404) {
                    throw new NotFoundError(`User ${userId} not found`);
                }
                if (response.status === 401) {
                    throw new UnauthorizedError('Please log in');
                }
                throw new Error(`HTTP error: ${response.status}`);
            }
            return response.json();
        });
}

// Handle specific errors
fetchUserData(123)
    .then(user => displayUser(user))
    .catch(error => {
        if (error instanceof NotFoundError) {
            showNotFound();
        } else if (error instanceof UnauthorizedError) {
            redirectToLogin();
        } else {
            showGenericError();
        }
    });
```

---

## Promise Combinators

### Promise.all()

Waits for all promises to fulfill, or rejects on first rejection.

```javascript
const promise1 = fetch('/api/users');
const promise2 = fetch('/api/posts');
const promise3 = fetch('/api/comments');

Promise.all([promise1, promise2, promise3])
    .then(([users, posts, comments]) => {
        // All succeeded
        console.log('Users:', users);
        console.log('Posts:', posts);
        console.log('Comments:', comments);
    })
    .catch(error => {
        // Any one failed
        console.error('At least one request failed:', error);
    });

// With different value types
Promise.all([
    Promise.resolve(1),
    Promise.resolve('two'),
    Promise.resolve({ three: 3 })
])
.then(([num, str, obj]) => {
    console.log(num, str, obj);  // 1 'two' { three: 3 }
});

// Empty array resolves immediately
Promise.all([]).then(results => {
    console.log(results);  // []
});
```

### Promise.allSettled()

Waits for all promises to settle (fulfill or reject).

```javascript
const promises = [
    Promise.resolve('success'),
    Promise.reject(new Error('failure')),
    Promise.resolve('another success')
];

Promise.allSettled(promises).then(results => {
    results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
            console.log(`Promise ${index}: ${result.value}`);
        } else {
            console.log(`Promise ${index}: ${result.reason.message}`);
        }
    });
});
// Promise 0: success
// Promise 1: failure
// Promise 2: another success

// Useful for batch operations where partial success is OK
async function sendNotifications(users) {
    const results = await Promise.allSettled(
        users.map(user => sendEmail(user.email))
    );

    const succeeded = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;

    console.log(`Sent ${succeeded}, failed ${failed}`);
}
```

### Promise.race()

Returns the first promise to settle (fulfill or reject).

```javascript
const fast = new Promise(resolve => setTimeout(() => resolve('fast'), 100));
const slow = new Promise(resolve => setTimeout(() => resolve('slow'), 500));

Promise.race([fast, slow]).then(result => {
    console.log(result);  // 'fast'
});

// Timeout pattern
function fetchWithTimeout(url, timeout) {
    const fetchPromise = fetch(url);
    const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Timeout')), timeout);
    });

    return Promise.race([fetchPromise, timeoutPromise]);
}

fetchWithTimeout('/api/data', 5000)
    .then(response => response.json())
    .catch(error => {
        if (error.message === 'Timeout') {
            console.log('Request timed out');
        }
    });
```

### Promise.any()

Returns the first promise to fulfill, rejects if all reject.

```javascript
const promises = [
    fetch('https://primary.api.com').then(r => r.json()),
    fetch('https://fallback1.api.com').then(r => r.json()),
    fetch('https://fallback2.api.com').then(r => r.json())
];

Promise.any(promises)
    .then(result => {
        console.log('First successful response:', result);
    })
    .catch(error => {
        // AggregateError if all rejected
        console.log('All failed:', error.errors);
    });

// Useful for redundancy
async function fetchFromAnyMirror(mirrors) {
    try {
        return await Promise.any(
            mirrors.map(url => fetch(url).then(r => r.text()))
        );
    } catch (error) {
        throw new Error('All mirrors failed');
    }
}
```

---

## Advanced Patterns

### Sequential Execution

```javascript
// Process items one at a time
async function processSequentially(items, processor) {
    const results = [];
    for (const item of items) {
        results.push(await processor(item));
    }
    return results;
}

// Using reduce
function processSequentially2(items, processor) {
    return items.reduce(
        (promise, item) => promise.then(results =>
            processor(item).then(result => [...results, result])
        ),
        Promise.resolve([])
    );
}
```

### Parallel with Limit

```javascript
async function parallelLimit(items, limit, processor) {
    const results = [];
    const executing = new Set();

    for (const [index, item] of items.entries()) {
        const promise = processor(item).then(result => {
            executing.delete(promise);
            return result;
        });

        executing.add(promise);
        results[index] = promise;

        if (executing.size >= limit) {
            await Promise.race(executing);
        }
    }

    return Promise.all(results);
}

// Usage
const urls = ['url1', 'url2', 'url3', 'url4', 'url5'];
const results = await parallelLimit(urls, 2, fetch);
```

### Retry Pattern

```javascript
function retry(fn, retries = 3, delay = 1000) {
    return fn().catch(error => {
        if (retries === 0) {
            throw error;
        }
        return new Promise(resolve => {
            setTimeout(resolve, delay);
        }).then(() => retry(fn, retries - 1, delay * 2));
    });
}

// Usage
retry(() => fetch('/api/data'), 3, 1000)
    .then(response => response.json())
    .catch(error => console.error('All retries failed:', error));

// With exponential backoff
function retryWithBackoff(fn, maxRetries = 3) {
    return fn().catch(error => {
        if (maxRetries <= 0) throw error;

        const delay = Math.pow(2, 4 - maxRetries) * 1000 + Math.random() * 1000;
        console.log(`Retrying in ${delay}ms...`);

        return new Promise(r => setTimeout(r, delay))
            .then(() => retryWithBackoff(fn, maxRetries - 1));
    });
}
```

### Promise Queue

```javascript
class PromiseQueue {
    constructor(concurrency = 1) {
        this.concurrency = concurrency;
        this.queue = [];
        this.running = 0;
    }

    add(fn) {
        return new Promise((resolve, reject) => {
            this.queue.push({ fn, resolve, reject });
            this.process();
        });
    }

    process() {
        while (this.running < this.concurrency && this.queue.length > 0) {
            const { fn, resolve, reject } = this.queue.shift();
            this.running++;

            fn()
                .then(resolve)
                .catch(reject)
                .finally(() => {
                    this.running--;
                    this.process();
                });
        }
    }
}

// Usage
const queue = new PromiseQueue(3);

urls.forEach(url => {
    queue.add(() => fetch(url)).then(handleResponse);
});
```

---

## Promisifying Callbacks

```javascript
// Convert callback-based function to promise
function promisify(fn) {
    return function(...args) {
        return new Promise((resolve, reject) => {
            fn(...args, (error, result) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(result);
                }
            });
        });
    };
}

// Usage
const fs = require('fs');
const readFileAsync = promisify(fs.readFile);

readFileAsync('./file.txt', 'utf8')
    .then(content => console.log(content))
    .catch(error => console.error(error));

// Node.js built-in
const { promisify: nodePromisify } = require('util');
const readFile = nodePromisify(fs.readFile);
```

---

## Common Mistakes

### Forgetting to Return

```javascript
// WRONG: Lost promise
fetchUser(id)
    .then(user => {
        fetchPosts(user.id);  // Not returned!
    })
    .then(posts => {
        console.log(posts);  // undefined!
    });

// CORRECT: Return the promise
fetchUser(id)
    .then(user => {
        return fetchPosts(user.id);
    })
    .then(posts => {
        console.log(posts);  // Actual posts
    });
```

### Creating Unnecessary Promises

```javascript
// WRONG: Promise constructor anti-pattern
function fetchData() {
    return new Promise((resolve, reject) => {
        fetch('/api/data')
            .then(response => resolve(response.json()))
            .catch(reject);
    });
}

// CORRECT: Just return the promise chain
function fetchData() {
    return fetch('/api/data').then(response => response.json());
}
```

### Unhandled Rejections

```javascript
// WRONG: Unhandled rejection
fetchData().then(processData);

// CORRECT: Always handle errors
fetchData()
    .then(processData)
    .catch(handleError);

// Or with async/await and try/catch
```

---

## Summary

Promise states:
- **Pending** - initial state
- **Fulfilled** - operation succeeded
- **Rejected** - operation failed

Creating promises:
- `new Promise(executor)`
- `Promise.resolve()`, `Promise.reject()`

Consuming promises:
- `.then()`, `.catch()`, `.finally()`
- Chain for sequential operations

Combinators:
- `Promise.all()` - all must succeed
- `Promise.allSettled()` - wait for all, get all results
- `Promise.race()` - first to settle
- `Promise.any()` - first to fulfill

---

## Questions to Think About

1. **Why do promise callbacks always run asynchronously?**

Even `Promise.resolve().then(fn)` runs `fn` asynchronously. This ensures consistent behavior - you can rely on code after the promise setup running first. It prevents race conditions and makes promises predictable.

2. **When should you use Promise.all vs Promise.allSettled?**

Use `Promise.all` when you need all operations to succeed (fail-fast). Use `Promise.allSettled` when you want results from all operations regardless of individual failures (like sending notifications to multiple users).

3. **What's the difference between Promise.race and Promise.any?**

`race` returns on first settlement (fulfill OR reject). `any` returns on first fulfillment only, rejecting only if ALL promises reject. Use `race` for timeouts, `any` for fallbacks.

4. **How do you handle errors in promise chains?**

Place `.catch()` at the end of chains for centralized handling. For specific handling, catch earlier but re-throw unexpected errors. Always return from catch handlers if continuing the chain.

5. **What are common anti-patterns with promises?**

Forgetting to return promises in chains, the promise constructor anti-pattern (wrapping promises in new Promise), not handling rejections, and creating promises for synchronous values.

---

*Next: Part 18 - Async/Await Mastery, where we explore async functions, error handling, and advanced patterns.*
