---
title: "Part 40: Testing JavaScript"
description: "Mastering Jest, testing patterns, mocking, test-driven development, and code coverage"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "testing", "jest", "tdd", "mocking", "coverage"]
difficulty: "Advanced"
readtime: "30"
---

# Part 40: Testing JavaScript

## Writing Reliable, Maintainable Tests

---

## Why Test?

Testing provides confidence that your code works correctly, catches bugs early, documents behavior, and enables safe refactoring.

```javascript
// Without tests: manual verification
function add(a, b) {
    return a + b;
}
console.log(add(2, 3));  // 5... looks right?

// With tests: automated verification
describe('add', () => {
    test('adds two positive numbers', () => {
        expect(add(2, 3)).toBe(5);
    });

    test('handles negative numbers', () => {
        expect(add(-1, 1)).toBe(0);
    });

    test('handles decimals', () => {
        expect(add(0.1, 0.2)).toBeCloseTo(0.3);
    });
});
```

---

## Jest Basics

### Test Structure

```javascript
// Basic test
test('description of what it tests', () => {
    // Arrange
    const input = 5;

    // Act
    const result = square(input);

    // Assert
    expect(result).toBe(25);
});

// Grouped tests
describe('Calculator', () => {
    describe('add', () => {
        test('adds positive numbers', () => {
            expect(add(2, 3)).toBe(5);
        });

        test('adds negative numbers', () => {
            expect(add(-2, -3)).toBe(-5);
        });
    });

    describe('subtract', () => {
        test('subtracts numbers', () => {
            expect(subtract(5, 3)).toBe(2);
        });
    });
});
```

### Common Matchers

```javascript
// Exact equality
expect(2 + 2).toBe(4);
expect({ name: 'Alice' }).toEqual({ name: 'Alice' });

// Truthiness
expect(true).toBeTruthy();
expect(false).toBeFalsy();
expect(null).toBeNull();
expect(undefined).toBeUndefined();
expect('value').toBeDefined();

// Numbers
expect(10).toBeGreaterThan(5);
expect(5).toBeLessThanOrEqual(5);
expect(0.1 + 0.2).toBeCloseTo(0.3);

// Strings
expect('Hello World').toMatch(/World/);
expect('Hello').toContain('ell');

// Arrays
expect([1, 2, 3]).toContain(2);
expect(['a', 'b', 'c']).toHaveLength(3);

// Objects
expect({ a: 1, b: 2 }).toHaveProperty('a');
expect({ a: 1, b: 2 }).toMatchObject({ a: 1 });

// Exceptions
expect(() => throwError()).toThrow();
expect(() => throwError()).toThrow('specific message');
expect(() => throwError()).toThrow(TypeError);
```

---

## Async Testing

```javascript
// Promises
test('fetches data', () => {
    return fetchData().then(data => {
        expect(data).toBe('data');
    });
});

// Async/await
test('fetches data async', async () => {
    const data = await fetchData();
    expect(data).toBe('data');
});

// Expecting rejection
test('handles error', async () => {
    await expect(fetchBadData()).rejects.toThrow('Error');
});

// With resolves/rejects
test('resolves with data', () => {
    return expect(fetchData()).resolves.toBe('data');
});

test('rejects with error', () => {
    return expect(fetchBadData()).rejects.toThrow();
});

// Callbacks (use done)
test('callback test', done => {
    fetchData((err, data) => {
        expect(data).toBe('data');
        done();
    });
});
```

---

## Setup and Teardown

```javascript
describe('Database tests', () => {
    // Before all tests in this describe
    beforeAll(async () => {
        await database.connect();
    });

    // After all tests in this describe
    afterAll(async () => {
        await database.disconnect();
    });

    // Before each test
    beforeEach(async () => {
        await database.clear();
        await database.seed();
    });

    // After each test
    afterEach(async () => {
        await database.rollback();
    });

    test('finds user', async () => {
        const user = await database.findUser(1);
        expect(user.name).toBe('Alice');
    });
});

// Scoped setup
describe('outer', () => {
    beforeEach(() => console.log('outer before'));

    describe('inner', () => {
        beforeEach(() => console.log('inner before'));

        test('test', () => {
            // Logs: outer before, inner before
        });
    });
});
```

---

## Mocking

### Mock Functions

```javascript
// Create mock function
const mockFn = jest.fn();
mockFn('arg1', 'arg2');

// Check calls
expect(mockFn).toHaveBeenCalled();
expect(mockFn).toHaveBeenCalledTimes(1);
expect(mockFn).toHaveBeenCalledWith('arg1', 'arg2');

// Mock return values
const mockReturn = jest.fn()
    .mockReturnValue('default')
    .mockReturnValueOnce('first')
    .mockReturnValueOnce('second');

mockReturn();  // 'first'
mockReturn();  // 'second'
mockReturn();  // 'default'

// Mock implementation
const mockImpl = jest.fn(x => x * 2);
expect(mockImpl(5)).toBe(10);

// Mock async
const mockAsync = jest.fn()
    .mockResolvedValue('data')
    .mockResolvedValueOnce('first');
```

### Mocking Modules

```javascript
// Mock entire module
jest.mock('./api');

// In test file
import { fetchUser } from './api';

fetchUser.mockResolvedValue({ id: 1, name: 'Alice' });

test('uses mocked api', async () => {
    const user = await getUserData(1);
    expect(user.name).toBe('Alice');
});

// Partial mock
jest.mock('./utils', () => ({
    ...jest.requireActual('./utils'),
    specificFunction: jest.fn()
}));

// Manual mock (in __mocks__/api.js)
export const fetchUser = jest.fn();
export const saveUser = jest.fn();
```

### Spying

```javascript
// Spy on existing method
const spy = jest.spyOn(object, 'method');

// Use the object normally
object.method('arg');

// Verify
expect(spy).toHaveBeenCalledWith('arg');

// Restore original
spy.mockRestore();

// Spy with mock implementation
jest.spyOn(console, 'log').mockImplementation(() => {});

// Don't forget to restore
afterEach(() => {
    jest.restoreAllMocks();
});
```

---

## Testing Patterns

### Unit Testing

```javascript
// Pure function - easy to test
function calculateDiscount(price, percentage) {
    if (percentage < 0 || percentage > 100) {
        throw new Error('Invalid percentage');
    }
    return price * (percentage / 100);
}

describe('calculateDiscount', () => {
    test('calculates 10% discount', () => {
        expect(calculateDiscount(100, 10)).toBe(10);
    });

    test('calculates 50% discount', () => {
        expect(calculateDiscount(200, 50)).toBe(100);
    });

    test('throws on invalid percentage', () => {
        expect(() => calculateDiscount(100, -10)).toThrow('Invalid percentage');
        expect(() => calculateDiscount(100, 110)).toThrow('Invalid percentage');
    });

    test('handles zero price', () => {
        expect(calculateDiscount(0, 50)).toBe(0);
    });
});
```

### Integration Testing

```javascript
// Test multiple units working together
describe('UserService', () => {
    let userService;
    let mockDatabase;
    let mockEmailService;

    beforeEach(() => {
        mockDatabase = {
            save: jest.fn().mockResolvedValue({ id: 1 }),
            find: jest.fn()
        };
        mockEmailService = {
            sendWelcome: jest.fn().mockResolvedValue(true)
        };
        userService = new UserService(mockDatabase, mockEmailService);
    });

    test('creates user and sends welcome email', async () => {
        const userData = { name: 'Alice', email: 'alice@example.com' };

        const result = await userService.createUser(userData);

        expect(mockDatabase.save).toHaveBeenCalledWith(
            expect.objectContaining(userData)
        );
        expect(mockEmailService.sendWelcome).toHaveBeenCalledWith('alice@example.com');
        expect(result.id).toBe(1);
    });
});
```

### Testing React Components

```javascript
import { render, screen, fireEvent } from '@testing-library/react';
import Counter from './Counter';

describe('Counter', () => {
    test('renders initial count', () => {
        render(<Counter initialCount={5} />);
        expect(screen.getByText('Count: 5')).toBeInTheDocument();
    });

    test('increments when button clicked', () => {
        render(<Counter initialCount={0} />);

        fireEvent.click(screen.getByText('Increment'));

        expect(screen.getByText('Count: 1')).toBeInTheDocument();
    });

    test('calls onChange when count changes', () => {
        const onChange = jest.fn();
        render(<Counter initialCount={0} onChange={onChange} />);

        fireEvent.click(screen.getByText('Increment'));

        expect(onChange).toHaveBeenCalledWith(1);
    });
});
```

---

## Test-Driven Development (TDD)

```javascript
// 1. Write failing test first (Red)
test('reverses string', () => {
    expect(reverseString('hello')).toBe('olleh');
});
// Test fails: reverseString is not defined

// 2. Write minimal code to pass (Green)
function reverseString(str) {
    return str.split('').reverse().join('');
}
// Test passes

// 3. Refactor if needed
function reverseString(str) {
    return [...str].reverse().join('');
}
// Test still passes

// 4. Add more tests
test('handles empty string', () => {
    expect(reverseString('')).toBe('');
});

test('handles single character', () => {
    expect(reverseString('a')).toBe('a');
});

test('handles unicode', () => {
    expect(reverseString('hello 👋')).toBe('👋 olleh');
});
```

---

## Code Coverage

```javascript
// jest.config.js
module.exports = {
    collectCoverage: true,
    coverageThreshold: {
        global: {
            branches: 80,
            functions: 80,
            lines: 80,
            statements: 80
        }
    },
    coverageReporters: ['text', 'lcov', 'html']
};

// Run with: jest --coverage

// Coverage metrics:
// - Statements: % of statements executed
// - Branches: % of if/else branches taken
// - Functions: % of functions called
// - Lines: % of lines executed
```

---

## Best Practices

```javascript
// 1. Test behavior, not implementation
// BAD: Testing internal state
test('sets internal array', () => {
    cart.addItem({ id: 1 });
    expect(cart._items).toHaveLength(1);
});

// GOOD: Testing behavior
test('adds item to cart', () => {
    cart.addItem({ id: 1 });
    expect(cart.getItems()).toHaveLength(1);
    expect(cart.getTotal()).toBe(10);
});

// 2. One assertion per concept
test('user registration', () => {
    const result = registerUser(validData);
    expect(result.success).toBe(true);
    expect(result.user.id).toBeDefined();
    // All assertions relate to successful registration
});

// 3. Use descriptive test names
test('returns null when user not found', () => {});
test('throws ValidationError for invalid email', () => {});

// 4. Keep tests independent
beforeEach(() => {
    // Reset state before each test
    database.reset();
});

// 5. Avoid testing library code
// Don't test that Array.map works
// Test YOUR code that uses Array.map
```

---

## Summary

Test structure:
- `describe` for grouping
- `test`/`it` for individual tests
- Setup/teardown with before/after hooks

Matchers:
- `toBe` for primitives
- `toEqual` for objects
- `toThrow` for exceptions

Mocking:
- `jest.fn()` for mock functions
- `jest.mock()` for modules
- `jest.spyOn()` for existing methods

Patterns:
- Unit tests for individual functions
- Integration tests for components working together
- TDD: Red-Green-Refactor

---

## Questions to Think About

1. **What should you test?**

Test public API and behavior, not implementation details. Test edge cases, error conditions, and typical use cases. Focus on code you write, not library code.

2. **How much coverage is enough?**

80% is a common target. 100% isn't always practical or valuable. Focus on critical paths. Coverage doesn't guarantee quality - tests must be meaningful.

3. **When should you mock?**

Mock external dependencies (APIs, databases), slow operations, and non-deterministic behavior (random, time). Don't mock what you're testing.

4. **Unit tests vs integration tests?**

Unit tests are fast and isolated, good for logic. Integration tests verify components work together, good for catching interface issues. Use both.

5. **How do you test async code?**

Return promises, use async/await, or use the `done` callback. Test both success and error paths. Mock network requests for reliability.

---

*Congratulations! You've completed the JavaScript Mastery course. Keep practicing and building!*
