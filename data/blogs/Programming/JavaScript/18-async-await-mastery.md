---
title: "Part 18: Async/Await Mastery"
description: "Mastering async functions, error handling, patterns, and common pitfalls with async/await"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "async-await", "promises", "asynchronous", "patterns"]
difficulty: "Intermediate"
readtime: "28"
---

# Part 18: Async/Await Mastery

## Writing Clean Asynchronous Code

---

## Introduction to Async/Await

Async/await is syntactic sugar over Promises, making asynchronous code look and behave like synchronous code.

```javascript
// Promise-based
function fetchUser(id) {
    return fetch(`/api/users/${id}`)
        .then(response => response.json())
        .then(user => {
            return fetch(`/api/posts?userId=${user.id}`)
                .then(response => response.json())
                .then(posts => ({ user, posts }));
        });
}

// Async/await version
async function fetchUser(id) {
    const userResponse = await fetch(`/api/users/${id}`);
    const user = await userResponse.json();

    const postsResponse = await fetch(`/api/posts?userId=${user.id}`);
    const posts = await postsResponse.json();

    return { user, posts };
}
```

---

## Async Functions

An async function always returns a Promise.

```javascript
// Returns a promise that resolves to the return value
async function greet() {
    return 'Hello!';
}

greet().then(console.log);  // 'Hello!'

// Equivalent to:
function greetPromise() {
    return Promise.resolve('Hello!');
}

// Async arrow functions
const fetchData = async () => {
    const response = await fetch('/api/data');
    return response.json();
};

// Async methods
class UserService {
    async getUser(id) {
        const response = await fetch(`/api/users/${id}`);
        return response.json();
    }
}

// Async IIFE
(async () => {
    const data = await fetchData();
    console.log(data);
})();
```

---

## The await Keyword

`await` pauses the async function until the Promise settles.

```javascript
async function example() {
    console.log('Before await');

    const result = await Promise.resolve('Resolved!');

    console.log('After await:', result);
}

example();
console.log('After calling example');

// Output:
// Before await
// After calling example
// After await: Resolved!

// await only works inside async functions
// const data = await fetch('/api');  // SyntaxError (if at module top level)

// Top-level await (ES2022, in modules)
// In a .mjs file or type="module" script:
const data = await fetch('/api/config').then(r => r.json());
```

### Awaiting Different Values

```javascript
async function awaitExamples() {
    // Await a Promise
    const fromPromise = await Promise.resolve(42);

    // Await a non-Promise (wrapped in Promise.resolve)
    const fromValue = await 42;  // Same as await Promise.resolve(42)

    // Await a thenable
    const thenable = {
        then(resolve) {
            setTimeout(() => resolve('thenable result'), 100);
        }
    };
    const fromThenable = await thenable;

    console.log(fromPromise, fromValue, fromThenable);
}
```

---

## Error Handling

### try/catch

```javascript
async function fetchWithErrorHandling(url) {
    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Fetch failed:', error.message);
        throw error;  // Re-throw if you want caller to handle
    }
}

// Multiple operations
async function processData() {
    try {
        const user = await fetchUser(1);
        const posts = await fetchPosts(user.id);
        const comments = await fetchComments(posts[0].id);
        return { user, posts, comments };
    } catch (error) {
        // Catches any error in the chain
        console.error('Processing failed:', error);
        return null;
    }
}
```

### try/catch/finally

```javascript
async function withCleanup() {
    let connection;

    try {
        connection = await connectToDatabase();
        const result = await connection.query('SELECT * FROM users');
        return result;
    } catch (error) {
        console.error('Database error:', error);
        throw error;
    } finally {
        if (connection) {
            await connection.close();
            console.log('Connection closed');
        }
    }
}
```

### Handling Specific Errors

```javascript
class NotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = 'NotFoundError';
    }
}

class NetworkError extends Error {
    constructor(message) {
        super(message);
        this.name = 'NetworkError';
    }
}

async function fetchUser(id) {
    try {
        const response = await fetch(`/api/users/${id}`);

        if (response.status === 404) {
            throw new NotFoundError(`User ${id} not found`);
        }

        if (!response.ok) {
            throw new NetworkError(`HTTP ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        if (error instanceof NotFoundError) {
            console.log('User not found, showing default profile');
            return getDefaultUser();
        }

        if (error instanceof NetworkError) {
            console.log('Network issue, retrying...');
            return fetchUser(id);  // Simple retry
        }

        throw error;  // Unknown error
    }
}
```

### Error Handling Without try/catch

```javascript
// Use .catch() after the async function call
async function fetchData(url) {
    const response = await fetch(url);
    return response.json();
}

fetchData('/api/data')
    .then(data => console.log(data))
    .catch(error => console.error(error));

// Wrapper for safe execution
async function safeAsync(fn, fallback) {
    try {
        return await fn();
    } catch (error) {
        console.error(error);
        return fallback;
    }
}

const data = await safeAsync(() => fetchData('/api/data'), []);
```

---

## Parallel Execution

### Promise.all with await

```javascript
// Sequential (slow)
async function sequentialFetch() {
    const user = await fetch('/api/user').then(r => r.json());
    const posts = await fetch('/api/posts').then(r => r.json());
    const comments = await fetch('/api/comments').then(r => r.json());
    return { user, posts, comments };
}

// Parallel (fast)
async function parallelFetch() {
    const [user, posts, comments] = await Promise.all([
        fetch('/api/user').then(r => r.json()),
        fetch('/api/posts').then(r => r.json()),
        fetch('/api/comments').then(r => r.json())
    ]);
    return { user, posts, comments };
}

// Parallel with error handling
async function parallelFetchSafe() {
    const results = await Promise.allSettled([
        fetch('/api/user').then(r => r.json()),
        fetch('/api/posts').then(r => r.json()),
        fetch('/api/comments').then(r => r.json())
    ]);

    return {
        user: results[0].status === 'fulfilled' ? results[0].value : null,
        posts: results[1].status === 'fulfilled' ? results[1].value : [],
        comments: results[2].status === 'fulfilled' ? results[2].value : []
    };
}
```

### Starting Parallel, Awaiting Later

```javascript
async function optimizedFetch() {
    // Start all fetches immediately
    const userPromise = fetch('/api/user').then(r => r.json());
    const postsPromise = fetch('/api/posts').then(r => r.json());

    // Do some synchronous work
    const localData = processLocalData();

    // Now await the results
    const user = await userPromise;
    const posts = await postsPromise;

    return { user, posts, localData };
}
```

---

## Async Iteration

### for await...of

```javascript
// Async generator
async function* fetchPages(url) {
    let page = 1;
    let hasMore = true;

    while (hasMore) {
        const response = await fetch(`${url}?page=${page}`);
        const data = await response.json();

        yield data.items;

        hasMore = data.hasNextPage;
        page++;
    }
}

// Consuming async iterator
async function getAllItems(url) {
    const allItems = [];

    for await (const items of fetchPages(url)) {
        allItems.push(...items);
        console.log(`Fetched ${items.length} items`);
    }

    return allItems;
}

// Async iterables (objects with Symbol.asyncIterator)
const asyncIterable = {
    [Symbol.asyncIterator]() {
        let i = 0;
        return {
            async next() {
                if (i < 3) {
                    await delay(100);
                    return { value: i++, done: false };
                }
                return { done: true };
            }
        };
    }
};

for await (const num of asyncIterable) {
    console.log(num);  // 0, 1, 2
}
```

### Processing Arrays Asynchronously

```javascript
// Sequential processing
async function processSequentially(items) {
    const results = [];
    for (const item of items) {
        results.push(await processItem(item));
    }
    return results;
}

// Parallel processing
async function processParallel(items) {
    return Promise.all(items.map(item => processItem(item)));
}

// Parallel with limit
async function processWithLimit(items, limit) {
    const results = [];
    const executing = [];

    for (const item of items) {
        const promise = processItem(item).then(result => {
            executing.splice(executing.indexOf(promise), 1);
            return result;
        });

        results.push(promise);
        executing.push(promise);

        if (executing.length >= limit) {
            await Promise.race(executing);
        }
    }

    return Promise.all(results);
}
```

---

## Common Patterns

### Retry with Exponential Backoff

```javascript
async function fetchWithRetry(url, maxRetries = 3) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            if (attempt === maxRetries) {
                throw error;
            }

            const delay = Math.pow(2, attempt) * 1000;
            console.log(`Attempt ${attempt + 1} failed, retrying in ${delay}ms`);
            await new Promise(r => setTimeout(r, delay));
        }
    }
}
```

### Timeout

```javascript
async function fetchWithTimeout(url, timeout = 5000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
        const response = await fetch(url, { signal: controller.signal });
        return await response.json();
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error(`Request timed out after ${timeout}ms`);
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

// Generic timeout wrapper
async function withTimeout(promise, timeout, message = 'Operation timed out') {
    let timeoutId;

    const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(message)), timeout);
    });

    try {
        return await Promise.race([promise, timeoutPromise]);
    } finally {
        clearTimeout(timeoutId);
    }
}
```

### Caching

```javascript
function createAsyncCache(fetcher) {
    const cache = new Map();

    return async function(key) {
        if (cache.has(key)) {
            return cache.get(key);
        }

        const value = await fetcher(key);
        cache.set(key, value);
        return value;
    };
}

const cachedFetch = createAsyncCache(async (url) => {
    const response = await fetch(url);
    return response.json();
});

// First call fetches
const data1 = await cachedFetch('/api/data');
// Second call returns cached
const data2 = await cachedFetch('/api/data');
```

### Debouncing Async Functions

```javascript
function debounceAsync(fn, delay) {
    let timeoutId;
    let pending = null;

    return function(...args) {
        clearTimeout(timeoutId);

        return new Promise((resolve, reject) => {
            timeoutId = setTimeout(async () => {
                try {
                    const result = await fn.apply(this, args);
                    resolve(result);
                } catch (error) {
                    reject(error);
                }
            }, delay);
        });
    };
}

const debouncedSearch = debounceAsync(async (query) => {
    const response = await fetch(`/api/search?q=${query}`);
    return response.json();
}, 300);
```

---

## Common Mistakes

### Forgetting await

```javascript
// WRONG: Returns pending promise
async function getData() {
    const response = fetch('/api/data');  // Missing await!
    return response.json();  // Error: response.json is not a function
}

// CORRECT
async function getData() {
    const response = await fetch('/api/data');
    return response.json();
}
```

### Sequential When Parallel is Possible

```javascript
// WRONG: Unnecessarily sequential
async function slow() {
    const a = await fetchA();
    const b = await fetchB();  // Waits for fetchA to complete
    const c = await fetchC();  // Waits for fetchB to complete
}

// CORRECT: Parallel when independent
async function fast() {
    const [a, b, c] = await Promise.all([
        fetchA(),
        fetchB(),
        fetchC()
    ]);
}
```

### forEach with async

```javascript
// WRONG: forEach doesn't await
const items = [1, 2, 3];
items.forEach(async (item) => {
    await processItem(item);  // These run in parallel!
});
console.log('Done');  // Logs before processing completes

// CORRECT: Use for...of for sequential
for (const item of items) {
    await processItem(item);
}
console.log('Done');  // Logs after all complete

// CORRECT: Use map + Promise.all for parallel
await Promise.all(items.map(item => processItem(item)));
console.log('Done');
```

### Unhandled Rejections

```javascript
// WRONG: No error handling
async function riskyOperation() {
    await mightFail();
}
riskyOperation();  // Unhandled promise rejection

// CORRECT: Handle errors
async function riskyOperation() {
    try {
        await mightFail();
    } catch (error) {
        console.error(error);
    }
}

// Or handle at call site
riskyOperation().catch(console.error);
```

---

## Summary

Async functions:
- Always return Promises
- Enable use of `await` keyword
- Make async code look synchronous

await:
- Pauses execution until Promise settles
- Can await any value (non-Promises are wrapped)
- Only valid inside async functions (or at module top-level)

Error handling:
- Use try/catch blocks
- finally for cleanup
- Handle specific error types

Parallel execution:
- Use Promise.all for independent operations
- Start promises early, await later
- Consider Promise.allSettled for partial success

---

## Questions to Think About

1. **When should you use async/await vs raw Promises?**

Use async/await for sequential async operations and when readability matters. Use raw Promises for parallel operations (Promise.all), complex combinators, or when building utilities that return Promises.

2. **Why doesn't forEach work with async/await as expected?**

forEach is synchronous - it calls the callback for each item and moves on immediately. It doesn't know about the Promise returned by the async callback. Use for...of for sequential or Promise.all + map for parallel.

3. **How do you handle errors in parallel async operations?**

Use Promise.allSettled to get results from all operations regardless of failures. Or wrap individual promises with try/catch equivalent using .catch() that returns a default value.

4. **What's the difference between await at top level vs inside async functions?**

Top-level await (modules only) blocks module evaluation until the await completes. Inside async functions, await only pauses that function - other code continues. Use top-level await sparingly as it can slow module loading.

5. **How do you cancel an async operation?**

Use AbortController with fetch and other APIs that support it. For custom async operations, pass a signal or check a flag periodically. There's no built-in way to cancel a Promise.

---

*Next: Part 19 - Generators and Iterators, where we explore generator functions, iterators, and async iteration.*
