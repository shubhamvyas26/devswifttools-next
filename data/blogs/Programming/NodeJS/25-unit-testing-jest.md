---
title: "Part 25: Unit Testing with Jest"
description: "Master Jest testing framework with assertions, matchers, mocking, spies, async testing, and code coverage for Node.js applications"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "jest", "unit-testing", "mocking", "tdd", "coverage"]
difficulty: "Intermediate"
readtime: "30"
---

# Part 25: Unit Testing with Jest

Unit testing is essential for building reliable, maintainable applications. This module covers Jest fundamentals, testing patterns, mocking strategies, and best practices for testing Node.js applications effectively.

## Table of Contents
1. Jest Fundamentals
2. Test Structure and Organization
3. Assertions and Matchers
4. Mocking and Spies
5. Testing Asynchronous Code
6. Testing Classes and Modules
7. Code Coverage
8. Test Patterns and Anti-Patterns
9. Testing Database Operations
10. Best Practices

## 1. Jest Fundamentals

### Testing Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Testing Pyramid                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│                        /\                                       │
│                       /  \                                      │
│                      / E2E\     Few, Slow, Expensive            │
│                     /______\                                    │
│                    /        \                                   │
│                   /Integration\   Some, Medium Speed            │
│                  /______________\                               │
│                 /                \                              │
│                /    Unit Tests    \  Many, Fast, Cheap          │
│               /____________________\                            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

Unit Test Anatomy:

┌─────────────────────────────────────────────────────────────────┐
│  Arrange    │  Set up test data and dependencies                │
├─────────────┼───────────────────────────────────────────────────┤
│  Act        │  Execute the code under test                      │
├─────────────┼───────────────────────────────────────────────────┤
│  Assert     │  Verify the expected outcome                      │
└─────────────┴───────────────────────────────────────────────────┘
```

### Project Setup

```bash
# Initialize project
npm init -y

# Install Jest
npm install --save-dev jest @types/jest

# For TypeScript support
npm install --save-dev ts-jest typescript @types/node

# Initialize Jest config
npx jest --init
```

### Jest Configuration

```javascript
// jest.config.js
module.exports = {
  // Test environment
  testEnvironment: 'node',

  // File extensions
  moduleFileExtensions: ['js', 'json', 'ts'],

  // Test file patterns
  testMatch: [
    '**/__tests__/**/*.[jt]s?(x)',
    '**/?(*.)+(spec|test).[jt]s?(x)',
  ],

  // Ignore patterns
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
  ],

  // Transform files
  transform: {
    '^.+\\.(ts|tsx)$': 'ts-jest',
  },

  // Coverage configuration
  collectCoverage: true,
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  collectCoverageFrom: [
    'src/**/*.{js,ts}',
    '!src/**/*.d.ts',
    '!src/**/*.test.{js,ts}',
    '!src/**/index.{js,ts}',
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },

  // Setup files
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],

  // Module aliases
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@test/(.*)$': '<rootDir>/tests/$1',
  },

  // Timeouts
  testTimeout: 10000,

  // Verbose output
  verbose: true,

  // Clear mocks between tests
  clearMocks: true,
  restoreMocks: true,

  // Parallel execution
  maxWorkers: '50%',
};
```

### Jest Setup File

```javascript
// jest.setup.js

// Extend Jest matchers
expect.extend({
  toBeWithinRange(received, floor, ceiling) {
    const pass = received >= floor && received <= ceiling;
    if (pass) {
      return {
        message: () =>
          `expected ${received} not to be within range ${floor} - ${ceiling}`,
        pass: true,
      };
    } else {
      return {
        message: () =>
          `expected ${received} to be within range ${floor} - ${ceiling}`,
        pass: false,
      };
    }
  },
});

// Global test utilities
global.wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Suppress console during tests (optional)
if (process.env.SUPPRESS_CONSOLE) {
  global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
}

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

// Cleanup after all tests
afterAll(async () => {
  // Close any open handles
});
```

## 2. Test Structure and Organization

### Basic Test Structure

```javascript
// src/utils/math.js
function add(a, b) {
  return a + b;
}

function subtract(a, b) {
  return a - b;
}

function multiply(a, b) {
  return a * b;
}

function divide(a, b) {
  if (b === 0) {
    throw new Error('Division by zero');
  }
  return a / b;
}

module.exports = { add, subtract, multiply, divide };
```

```javascript
// src/utils/__tests__/math.test.js
const { add, subtract, multiply, divide } = require('../math');

describe('Math utilities', () => {
  describe('add', () => {
    it('should add two positive numbers', () => {
      expect(add(2, 3)).toBe(5);
    });

    it('should add negative numbers', () => {
      expect(add(-2, -3)).toBe(-5);
    });

    it('should add zero', () => {
      expect(add(5, 0)).toBe(5);
    });

    it('should handle floating point numbers', () => {
      expect(add(0.1, 0.2)).toBeCloseTo(0.3);
    });
  });

  describe('subtract', () => {
    it('should subtract two numbers', () => {
      expect(subtract(5, 3)).toBe(2);
    });

    it('should return negative when subtracting larger from smaller', () => {
      expect(subtract(3, 5)).toBe(-2);
    });
  });

  describe('multiply', () => {
    it('should multiply two numbers', () => {
      expect(multiply(4, 5)).toBe(20);
    });

    it('should return zero when multiplying by zero', () => {
      expect(multiply(5, 0)).toBe(0);
    });

    it('should handle negative numbers', () => {
      expect(multiply(-4, 5)).toBe(-20);
      expect(multiply(-4, -5)).toBe(20);
    });
  });

  describe('divide', () => {
    it('should divide two numbers', () => {
      expect(divide(10, 2)).toBe(5);
    });

    it('should handle decimal results', () => {
      expect(divide(5, 2)).toBe(2.5);
    });

    it('should throw error when dividing by zero', () => {
      expect(() => divide(10, 0)).toThrow('Division by zero');
    });
  });
});
```

### Test Lifecycle Hooks

```javascript
// src/services/__tests__/userService.test.js
const UserService = require('../userService');
const db = require('../../lib/database');

describe('UserService', () => {
  let userService;
  let testUser;

  // Run once before all tests
  beforeAll(async () => {
    await db.connect();
    console.log('Database connected');
  });

  // Run once after all tests
  afterAll(async () => {
    await db.disconnect();
    console.log('Database disconnected');
  });

  // Run before each test
  beforeEach(async () => {
    userService = new UserService();
    testUser = {
      email: 'test@example.com',
      name: 'Test User',
      password: 'password123',
    };
    await db.clear('users');
  });

  // Run after each test
  afterEach(async () => {
    // Cleanup
    jest.clearAllMocks();
  });

  describe('createUser', () => {
    it('should create a new user', async () => {
      const user = await userService.createUser(testUser);

      expect(user).toHaveProperty('id');
      expect(user.email).toBe(testUser.email);
      expect(user.name).toBe(testUser.name);
      expect(user).not.toHaveProperty('password');
    });

    it('should throw error for duplicate email', async () => {
      await userService.createUser(testUser);

      await expect(userService.createUser(testUser))
        .rejects.toThrow('Email already exists');
    });
  });
});
```

### Organizing Tests

```
project/
├── src/
│   ├── controllers/
│   │   ├── userController.js
│   │   └── __tests__/
│   │       └── userController.test.js
│   ├── services/
│   │   ├── userService.js
│   │   └── __tests__/
│   │       └── userService.test.js
│   └── utils/
│       ├── validation.js
│       └── __tests__/
│           └── validation.test.js
├── tests/
│   ├── integration/
│   │   └── api.test.js
│   ├── fixtures/
│   │   └── users.json
│   └── helpers/
│       └── testUtils.js
├── jest.config.js
└── jest.setup.js
```

## 3. Assertions and Matchers

### Common Matchers

```javascript
// src/__tests__/matchers.test.js

describe('Jest Matchers', () => {
  // Equality
  describe('Equality matchers', () => {
    it('toBe - strict equality', () => {
      expect(2 + 2).toBe(4);
      expect('hello').toBe('hello');
    });

    it('toEqual - deep equality', () => {
      const obj1 = { a: 1, b: { c: 2 } };
      const obj2 = { a: 1, b: { c: 2 } };
      expect(obj1).toEqual(obj2);
    });

    it('toStrictEqual - strict deep equality', () => {
      const obj = { a: 1, b: undefined };
      expect(obj).toStrictEqual({ a: 1, b: undefined });
      // Does not ignore undefined properties
    });
  });

  // Truthiness
  describe('Truthiness matchers', () => {
    it('toBeNull', () => {
      expect(null).toBeNull();
    });

    it('toBeUndefined', () => {
      expect(undefined).toBeUndefined();
    });

    it('toBeDefined', () => {
      expect('value').toBeDefined();
    });

    it('toBeTruthy', () => {
      expect(1).toBeTruthy();
      expect('string').toBeTruthy();
      expect([]).toBeTruthy();
    });

    it('toBeFalsy', () => {
      expect(0).toBeFalsy();
      expect('').toBeFalsy();
      expect(null).toBeFalsy();
    });
  });

  // Numbers
  describe('Number matchers', () => {
    it('toBeGreaterThan', () => {
      expect(10).toBeGreaterThan(5);
    });

    it('toBeGreaterThanOrEqual', () => {
      expect(10).toBeGreaterThanOrEqual(10);
    });

    it('toBeLessThan', () => {
      expect(5).toBeLessThan(10);
    });

    it('toBeLessThanOrEqual', () => {
      expect(5).toBeLessThanOrEqual(5);
    });

    it('toBeCloseTo - floating point', () => {
      expect(0.1 + 0.2).toBeCloseTo(0.3, 5);
    });

    it('toBeNaN', () => {
      expect(NaN).toBeNaN();
    });
  });

  // Strings
  describe('String matchers', () => {
    it('toMatch - regex', () => {
      expect('hello world').toMatch(/world/);
      expect('test@example.com').toMatch(/^[\w.-]+@[\w.-]+\.\w+$/);
    });

    it('toContain', () => {
      expect('hello world').toContain('world');
    });

    it('toHaveLength', () => {
      expect('hello').toHaveLength(5);
    });
  });

  // Arrays
  describe('Array matchers', () => {
    const fruits = ['apple', 'banana', 'orange'];

    it('toContain', () => {
      expect(fruits).toContain('banana');
    });

    it('toContainEqual', () => {
      const items = [{ id: 1 }, { id: 2 }];
      expect(items).toContainEqual({ id: 1 });
    });

    it('toHaveLength', () => {
      expect(fruits).toHaveLength(3);
    });

    it('arrayContaining', () => {
      expect(fruits).toEqual(expect.arrayContaining(['apple', 'orange']));
    });
  });

  // Objects
  describe('Object matchers', () => {
    const user = {
      id: 1,
      name: 'John',
      email: 'john@example.com',
      role: 'admin',
    };

    it('toHaveProperty', () => {
      expect(user).toHaveProperty('name');
      expect(user).toHaveProperty('name', 'John');
      expect(user).toHaveProperty('role', 'admin');
    });

    it('toMatchObject', () => {
      expect(user).toMatchObject({
        name: 'John',
        role: 'admin',
      });
    });

    it('objectContaining', () => {
      expect(user).toEqual(expect.objectContaining({
        id: expect.any(Number),
        name: expect.any(String),
      }));
    });
  });

  // Exceptions
  describe('Exception matchers', () => {
    const throwError = () => {
      throw new Error('Something went wrong');
    };

    const throwCustomError = () => {
      const error = new Error('Custom error');
      error.code = 'CUSTOM_ERROR';
      throw error;
    };

    it('toThrow', () => {
      expect(throwError).toThrow();
    });

    it('toThrow with message', () => {
      expect(throwError).toThrow('Something went wrong');
    });

    it('toThrow with regex', () => {
      expect(throwError).toThrow(/went wrong/);
    });

    it('toThrow with error type', () => {
      expect(throwError).toThrow(Error);
    });

    it('toThrowErrorMatchingSnapshot', () => {
      expect(throwError).toThrowErrorMatchingSnapshot();
    });
  });

  // Asymmetric matchers
  describe('Asymmetric matchers', () => {
    it('expect.anything', () => {
      expect({ a: 1 }).toEqual({ a: expect.anything() });
    });

    it('expect.any', () => {
      expect({ id: 123 }).toEqual({ id: expect.any(Number) });
      expect({ name: 'John' }).toEqual({ name: expect.any(String) });
    });

    it('expect.stringContaining', () => {
      expect({ message: 'Hello World' }).toEqual({
        message: expect.stringContaining('World'),
      });
    });

    it('expect.stringMatching', () => {
      expect({ email: 'test@example.com' }).toEqual({
        email: expect.stringMatching(/@example\.com$/),
      });
    });
  });
});
```

### Custom Matchers

```javascript
// tests/matchers/customMatchers.js
expect.extend({
  toBeValidEmail(received) {
    const emailRegex = /^[\w.-]+@[\w.-]+\.\w+$/;
    const pass = emailRegex.test(received);

    return {
      pass,
      message: () =>
        pass
          ? `expected ${received} not to be a valid email`
          : `expected ${received} to be a valid email`,
    };
  },

  toBeValidUUID(received) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const pass = uuidRegex.test(received);

    return {
      pass,
      message: () =>
        pass
          ? `expected ${received} not to be a valid UUID`
          : `expected ${received} to be a valid UUID`,
    };
  },

  toHaveBeenCalledWithMatch(received, ...expectedArgs) {
    const calls = received.mock.calls;
    const pass = calls.some((call) =>
      expectedArgs.every((expected, index) => {
        if (typeof expected === 'object') {
          return expect(call[index]).toMatchObject(expected);
        }
        return call[index] === expected;
      })
    );

    return {
      pass,
      message: () =>
        pass
          ? `expected function not to have been called with matching arguments`
          : `expected function to have been called with matching arguments`,
    };
  },
});

// Usage
describe('Custom matchers', () => {
  it('should validate email', () => {
    expect('test@example.com').toBeValidEmail();
    expect('invalid-email').not.toBeValidEmail();
  });

  it('should validate UUID', () => {
    expect('550e8400-e29b-41d4-a716-446655440000').toBeValidUUID();
    expect('not-a-uuid').not.toBeValidUUID();
  });
});
```

## 4. Mocking and Spies

### Function Mocks

```javascript
// src/services/__tests__/emailService.test.js
const emailService = require('../emailService');
const emailProvider = require('../../providers/emailProvider');

// Mock the entire module
jest.mock('../../providers/emailProvider');

describe('EmailService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('sendWelcomeEmail', () => {
    it('should send welcome email with correct parameters', async () => {
      // Arrange
      const user = { email: 'user@example.com', name: 'John' };
      emailProvider.send.mockResolvedValue({ messageId: '123' });

      // Act
      await emailService.sendWelcomeEmail(user);

      // Assert
      expect(emailProvider.send).toHaveBeenCalledTimes(1);
      expect(emailProvider.send).toHaveBeenCalledWith({
        to: user.email,
        subject: 'Welcome to our platform',
        template: 'welcome',
        data: { name: user.name },
      });
    });

    it('should throw error when email provider fails', async () => {
      // Arrange
      const user = { email: 'user@example.com', name: 'John' };
      emailProvider.send.mockRejectedValue(new Error('SMTP error'));

      // Act & Assert
      await expect(emailService.sendWelcomeEmail(user))
        .rejects.toThrow('Failed to send welcome email');
    });
  });
});
```

### Mock Implementations

```javascript
// src/services/__tests__/paymentService.test.js
const PaymentService = require('../paymentService');

describe('PaymentService', () => {
  let paymentService;
  let mockPaymentGateway;

  beforeEach(() => {
    // Create mock with implementation
    mockPaymentGateway = {
      charge: jest.fn(),
      refund: jest.fn(),
      getTransaction: jest.fn(),
    };

    paymentService = new PaymentService(mockPaymentGateway);
  });

  describe('processPayment', () => {
    it('should process payment successfully', async () => {
      // Mock implementation for this test
      mockPaymentGateway.charge.mockImplementation(async (amount, card) => ({
        transactionId: 'txn_123',
        amount,
        status: 'completed',
      }));

      const result = await paymentService.processPayment(100, {
        number: '4111111111111111',
        exp: '12/25',
        cvv: '123',
      });

      expect(result.transactionId).toBe('txn_123');
      expect(result.status).toBe('completed');
    });

    it('should retry on temporary failure', async () => {
      // Mock to fail first, then succeed
      mockPaymentGateway.charge
        .mockRejectedValueOnce(new Error('Temporary failure'))
        .mockResolvedValueOnce({
          transactionId: 'txn_456',
          status: 'completed',
        });

      const result = await paymentService.processPayment(100, {
        number: '4111111111111111',
      });

      expect(mockPaymentGateway.charge).toHaveBeenCalledTimes(2);
      expect(result.transactionId).toBe('txn_456');
    });

    it('should use mockImplementationOnce for sequential calls', async () => {
      mockPaymentGateway.charge
        .mockImplementationOnce(async () => ({ status: 'pending' }))
        .mockImplementationOnce(async () => ({ status: 'completed' }));

      const result1 = await paymentService.processPayment(50, {});
      const result2 = await paymentService.processPayment(100, {});

      expect(result1.status).toBe('pending');
      expect(result2.status).toBe('completed');
    });
  });
});
```

### Spying on Methods

```javascript
// src/services/__tests__/orderService.test.js
const OrderService = require('../orderService');
const inventoryService = require('../inventoryService');
const notificationService = require('../notificationService');

describe('OrderService', () => {
  let orderService;

  beforeEach(() => {
    orderService = new OrderService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('createOrder', () => {
    it('should check inventory before creating order', async () => {
      // Spy on method
      const checkInventorySpy = jest.spyOn(inventoryService, 'checkAvailability')
        .mockResolvedValue({ available: true, quantity: 10 });

      await orderService.createOrder({
        items: [{ productId: 1, quantity: 2 }],
      });

      expect(checkInventorySpy).toHaveBeenCalledWith(1, 2);
    });

    it('should send notification after order created', async () => {
      jest.spyOn(inventoryService, 'checkAvailability')
        .mockResolvedValue({ available: true });
      jest.spyOn(inventoryService, 'reserve')
        .mockResolvedValue(true);

      const sendSpy = jest.spyOn(notificationService, 'send')
        .mockResolvedValue(true);

      await orderService.createOrder({
        userId: 1,
        items: [{ productId: 1, quantity: 1 }],
      });

      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'order_confirmation',
          userId: 1,
        })
      );
    });

    it('should spy on internal method', async () => {
      const validateSpy = jest.spyOn(orderService, 'validateOrder');

      await orderService.createOrder({
        items: [{ productId: 1, quantity: 1 }],
      });

      expect(validateSpy).toHaveBeenCalled();
    });
  });
});
```

### Module Mocking

```javascript
// src/services/__tests__/fileService.test.js
const fs = require('fs');
const path = require('path');
const FileService = require('../fileService');

// Mock fs module
jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn(),
    unlink: jest.fn(),
    mkdir: jest.fn(),
    readdir: jest.fn(),
    stat: jest.fn(),
  },
  existsSync: jest.fn(),
  createReadStream: jest.fn(),
  createWriteStream: jest.fn(),
}));

describe('FileService', () => {
  let fileService;

  beforeEach(() => {
    fileService = new FileService();
    jest.clearAllMocks();
  });

  describe('readFile', () => {
    it('should read file content', async () => {
      const content = 'file content';
      fs.promises.readFile.mockResolvedValue(content);

      const result = await fileService.readFile('/path/to/file.txt');

      expect(result).toBe(content);
      expect(fs.promises.readFile).toHaveBeenCalledWith(
        '/path/to/file.txt',
        'utf-8'
      );
    });

    it('should handle file not found', async () => {
      const error = new Error('ENOENT');
      error.code = 'ENOENT';
      fs.promises.readFile.mockRejectedValue(error);

      await expect(fileService.readFile('/nonexistent'))
        .rejects.toThrow('File not found');
    });
  });

  describe('writeFile', () => {
    it('should write content to file', async () => {
      fs.promises.writeFile.mockResolvedValue();

      await fileService.writeFile('/path/to/file.txt', 'content');

      expect(fs.promises.writeFile).toHaveBeenCalledWith(
        '/path/to/file.txt',
        'content',
        'utf-8'
      );
    });
  });
});
```

### Partial Mocking

```javascript
// src/utils/__tests__/helpers.test.js
const helpers = require('../helpers');

// Partial mock - only mock specific functions
jest.mock('../helpers', () => {
  const actual = jest.requireActual('../helpers');
  return {
    ...actual,
    // Only mock the external call
    fetchExternalData: jest.fn(),
  };
});

describe('Helpers with partial mock', () => {
  it('should use actual formatDate', () => {
    const date = new Date('2024-01-15');
    // Uses actual implementation
    expect(helpers.formatDate(date)).toBe('2024-01-15');
  });

  it('should use mocked fetchExternalData', async () => {
    helpers.fetchExternalData.mockResolvedValue({ data: 'mocked' });

    const result = await helpers.fetchExternalData();
    expect(result.data).toBe('mocked');
  });
});
```

## 5. Testing Asynchronous Code

### Testing Promises

```javascript
// src/services/__tests__/asyncService.test.js
const asyncService = require('../asyncService');

describe('Async Service', () => {
  // Using async/await
  describe('fetchData', () => {
    it('should fetch data successfully', async () => {
      const data = await asyncService.fetchData(1);
      expect(data).toHaveProperty('id', 1);
    });

    it('should handle errors with async/await', async () => {
      await expect(asyncService.fetchData(-1))
        .rejects.toThrow('Invalid ID');
    });
  });

  // Using promises
  describe('fetchData with promises', () => {
    it('should resolve with data', () => {
      return asyncService.fetchData(1).then((data) => {
        expect(data).toHaveProperty('id', 1);
      });
    });

    it('should reject with error', () => {
      return expect(asyncService.fetchData(-1))
        .rejects.toThrow('Invalid ID');
    });
  });

  // Using resolves/rejects
  describe('fetchData with matchers', () => {
    it('should resolve to object with id', async () => {
      await expect(asyncService.fetchData(1))
        .resolves.toHaveProperty('id', 1);
    });

    it('should reject for invalid id', async () => {
      await expect(asyncService.fetchData(-1))
        .rejects.toThrow();
    });
  });
});
```

### Testing Callbacks

```javascript
// src/services/__tests__/callbackService.test.js
const callbackService = require('../callbackService');

describe('Callback Service', () => {
  // Using done callback
  it('should call callback with data', (done) => {
    callbackService.getData(1, (error, data) => {
      try {
        expect(error).toBeNull();
        expect(data).toHaveProperty('id', 1);
        done();
      } catch (e) {
        done(e);
      }
    });
  });

  // Converting to promise
  it('should work when promisified', async () => {
    const getData = (id) => {
      return new Promise((resolve, reject) => {
        callbackService.getData(id, (error, data) => {
          if (error) reject(error);
          else resolve(data);
        });
      });
    };

    const data = await getData(1);
    expect(data).toHaveProperty('id', 1);
  });
});
```

### Testing Timers

```javascript
// src/services/__tests__/timerService.test.js
const timerService = require('../timerService');

describe('Timer Service', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('debounce', () => {
    it('should debounce function calls', () => {
      const callback = jest.fn();
      const debounced = timerService.debounce(callback, 1000);

      // Call multiple times
      debounced();
      debounced();
      debounced();

      // Callback not called yet
      expect(callback).not.toHaveBeenCalled();

      // Fast-forward time
      jest.advanceTimersByTime(1000);

      // Now called once
      expect(callback).toHaveBeenCalledTimes(1);
    });
  });

  describe('throttle', () => {
    it('should throttle function calls', () => {
      const callback = jest.fn();
      const throttled = timerService.throttle(callback, 1000);

      // First call executes immediately
      throttled();
      expect(callback).toHaveBeenCalledTimes(1);

      // Subsequent calls within window are ignored
      throttled();
      throttled();
      expect(callback).toHaveBeenCalledTimes(1);

      // After window passes
      jest.advanceTimersByTime(1000);
      throttled();
      expect(callback).toHaveBeenCalledTimes(2);
    });
  });

  describe('delay', () => {
    it('should delay execution', async () => {
      const promise = timerService.delay(5000);

      // Promise is pending
      jest.advanceTimersByTime(4999);

      // Still pending
      let resolved = false;
      promise.then(() => { resolved = true; });

      // Run pending promises
      await Promise.resolve();
      expect(resolved).toBe(false);

      // Complete the delay
      jest.advanceTimersByTime(1);
      await Promise.resolve();
      expect(resolved).toBe(true);
    });
  });

  describe('retry with backoff', () => {
    it('should retry with exponential backoff', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockRejectedValueOnce(new Error('Fail 2'))
        .mockResolvedValue('success');

      const promise = timerService.retryWithBackoff(operation, 3, 100);

      // First attempt fails immediately
      await Promise.resolve();
      expect(operation).toHaveBeenCalledTimes(1);

      // Wait for first backoff (100ms)
      jest.advanceTimersByTime(100);
      await Promise.resolve();
      expect(operation).toHaveBeenCalledTimes(2);

      // Wait for second backoff (200ms)
      jest.advanceTimersByTime(200);
      await Promise.resolve();
      expect(operation).toHaveBeenCalledTimes(3);

      const result = await promise;
      expect(result).toBe('success');
    });
  });
});
```

## 6. Testing Classes and Modules

### Testing Classes

```javascript
// src/models/User.js
class User {
  constructor(data) {
    this.id = data.id;
    this.email = data.email;
    this.name = data.name;
    this.role = data.role || 'user';
    this.createdAt = data.createdAt || new Date();
  }

  get isAdmin() {
    return this.role === 'admin';
  }

  hasPermission(permission) {
    const permissions = {
      admin: ['read', 'write', 'delete', 'admin'],
      editor: ['read', 'write'],
      user: ['read'],
    };

    return permissions[this.role]?.includes(permission) || false;
  }

  toJSON() {
    return {
      id: this.id,
      email: this.email,
      name: this.name,
      role: this.role,
    };
  }

  static fromJSON(json) {
    return new User(json);
  }
}

module.exports = User;
```

```javascript
// src/models/__tests__/User.test.js
const User = require('../User');

describe('User', () => {
  describe('constructor', () => {
    it('should create user with provided data', () => {
      const data = {
        id: 1,
        email: 'test@example.com',
        name: 'Test User',
        role: 'admin',
      };

      const user = new User(data);

      expect(user.id).toBe(1);
      expect(user.email).toBe('test@example.com');
      expect(user.name).toBe('Test User');
      expect(user.role).toBe('admin');
    });

    it('should set default role to user', () => {
      const user = new User({ id: 1, email: 'test@example.com' });
      expect(user.role).toBe('user');
    });

    it('should set createdAt to current date by default', () => {
      const before = new Date();
      const user = new User({ id: 1 });
      const after = new Date();

      expect(user.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(user.createdAt.getTime()).toBeLessThanOrEqual(after.getTime());
    });
  });

  describe('isAdmin getter', () => {
    it('should return true for admin role', () => {
      const user = new User({ id: 1, role: 'admin' });
      expect(user.isAdmin).toBe(true);
    });

    it('should return false for non-admin roles', () => {
      const user = new User({ id: 1, role: 'user' });
      expect(user.isAdmin).toBe(false);
    });
  });

  describe('hasPermission', () => {
    it('should return true for valid permissions', () => {
      const admin = new User({ id: 1, role: 'admin' });
      const editor = new User({ id: 2, role: 'editor' });
      const user = new User({ id: 3, role: 'user' });

      expect(admin.hasPermission('delete')).toBe(true);
      expect(editor.hasPermission('write')).toBe(true);
      expect(user.hasPermission('read')).toBe(true);
    });

    it('should return false for invalid permissions', () => {
      const user = new User({ id: 1, role: 'user' });
      expect(user.hasPermission('write')).toBe(false);
      expect(user.hasPermission('delete')).toBe(false);
    });

    it('should return false for unknown roles', () => {
      const user = new User({ id: 1, role: 'unknown' });
      expect(user.hasPermission('read')).toBe(false);
    });
  });

  describe('toJSON', () => {
    it('should return JSON representation', () => {
      const user = new User({
        id: 1,
        email: 'test@example.com',
        name: 'Test',
        role: 'user',
      });

      expect(user.toJSON()).toEqual({
        id: 1,
        email: 'test@example.com',
        name: 'Test',
        role: 'user',
      });
    });

    it('should not include createdAt', () => {
      const user = new User({ id: 1 });
      expect(user.toJSON()).not.toHaveProperty('createdAt');
    });
  });

  describe('fromJSON static method', () => {
    it('should create User instance from JSON', () => {
      const json = { id: 1, email: 'test@example.com', name: 'Test' };
      const user = User.fromJSON(json);

      expect(user).toBeInstanceOf(User);
      expect(user.id).toBe(1);
    });
  });
});
```

### Testing Service Layer

```javascript
// src/services/__tests__/orderService.test.js
const OrderService = require('../orderService');

describe('OrderService', () => {
  let orderService;
  let mockOrderRepository;
  let mockProductRepository;
  let mockPaymentService;

  beforeEach(() => {
    // Create mocks
    mockOrderRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      findByUserId: jest.fn(),
    };

    mockProductRepository = {
      findById: jest.fn(),
      updateStock: jest.fn(),
    };

    mockPaymentService = {
      processPayment: jest.fn(),
      refund: jest.fn(),
    };

    // Inject dependencies
    orderService = new OrderService({
      orderRepository: mockOrderRepository,
      productRepository: mockProductRepository,
      paymentService: mockPaymentService,
    });
  });

  describe('createOrder', () => {
    const orderData = {
      userId: 1,
      items: [
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 1 },
      ],
      paymentMethod: 'card',
    };

    it('should create order successfully', async () => {
      // Arrange
      mockProductRepository.findById
        .mockResolvedValueOnce({ id: 1, price: 10, stock: 10 })
        .mockResolvedValueOnce({ id: 2, price: 20, stock: 5 });

      mockPaymentService.processPayment.mockResolvedValue({
        transactionId: 'txn_123',
        status: 'completed',
      });

      mockOrderRepository.create.mockResolvedValue({
        id: 1,
        ...orderData,
        total: 40,
        status: 'confirmed',
      });

      // Act
      const order = await orderService.createOrder(orderData);

      // Assert
      expect(order.id).toBe(1);
      expect(order.total).toBe(40);
      expect(order.status).toBe('confirmed');
      expect(mockPaymentService.processPayment).toHaveBeenCalledWith(40, 'card');
      expect(mockProductRepository.updateStock).toHaveBeenCalledTimes(2);
    });

    it('should throw error if product not found', async () => {
      mockProductRepository.findById.mockResolvedValue(null);

      await expect(orderService.createOrder(orderData))
        .rejects.toThrow('Product not found');
    });

    it('should throw error if insufficient stock', async () => {
      mockProductRepository.findById.mockResolvedValue({
        id: 1,
        price: 10,
        stock: 1, // Less than requested
      });

      await expect(orderService.createOrder(orderData))
        .rejects.toThrow('Insufficient stock');
    });

    it('should rollback on payment failure', async () => {
      mockProductRepository.findById.mockResolvedValue({
        id: 1,
        price: 10,
        stock: 10,
      });

      mockPaymentService.processPayment.mockRejectedValue(
        new Error('Payment declined')
      );

      await expect(orderService.createOrder(orderData))
        .rejects.toThrow('Payment declined');

      // Stock should not be updated
      expect(mockProductRepository.updateStock).not.toHaveBeenCalled();
    });
  });
});
```

## 7. Code Coverage

### Coverage Configuration

```javascript
// jest.config.js
module.exports = {
  // Enable coverage collection
  collectCoverage: true,

  // Coverage output directory
  coverageDirectory: 'coverage',

  // Coverage report formats
  coverageReporters: [
    'text',           // Console output
    'text-summary',   // Summary in console
    'lcov',           // For CI tools
    'html',           // Browser viewable
    'json',           // Machine readable
  ],

  // Files to collect coverage from
  collectCoverageFrom: [
    'src/**/*.{js,ts}',
    '!src/**/*.d.ts',
    '!src/**/*.test.{js,ts}',
    '!src/**/*.spec.{js,ts}',
    '!src/**/index.{js,ts}',
    '!src/types/**',
    '!src/migrations/**',
  ],

  // Coverage thresholds
  coverageThreshold: {
    // Global thresholds
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
    // Per-file thresholds
    './src/services/': {
      branches: 90,
      functions: 90,
      lines: 90,
    },
    './src/utils/': {
      branches: 100,
      functions: 100,
      lines: 100,
    },
  },
};
```

### Running Coverage

```bash
# Run tests with coverage
npm test -- --coverage

# Run with specific coverage reporter
npm test -- --coverage --coverageReporters=text-summary

# Watch mode with coverage
npm test -- --watch --coverage

# Update snapshots and run coverage
npm test -- -u --coverage
```

### Interpreting Coverage

```javascript
// Example coverage output
/*
--------------------|---------|----------|---------|---------|-------------------
File                | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
--------------------|---------|----------|---------|---------|-------------------
All files           |   85.71 |    78.57 |   88.89 |   85.71 |
 services           |   90.00 |    85.71 |   100.0 |   90.00 |
  userService.js    |   90.00 |    85.71 |   100.0 |   90.00 | 45-48
 utils              |   80.00 |    66.67 |   75.00 |   80.00 |
  validation.js     |   80.00 |    66.67 |   75.00 |   80.00 | 22-25,34
--------------------|---------|----------|---------|---------|-------------------

Coverage types:
- Statements: Individual statements executed
- Branches: Decision points (if/else, switch, ternary)
- Functions: Functions that were called
- Lines: Lines of code executed
*/
```

## 8. Test Patterns and Anti-Patterns

### Good Patterns

```javascript
// Pattern: Arrange-Act-Assert
describe('Good Patterns', () => {
  describe('Arrange-Act-Assert', () => {
    it('should follow AAA pattern', async () => {
      // Arrange
      const userService = new UserService();
      const userData = { email: 'test@example.com', name: 'Test' };

      // Act
      const user = await userService.createUser(userData);

      // Assert
      expect(user.email).toBe(userData.email);
    });
  });

  // Pattern: One assertion per test (logical grouping)
  describe('Focused assertions', () => {
    it('should create user with correct email', async () => {
      const user = await userService.createUser({ email: 'test@example.com' });
      expect(user.email).toBe('test@example.com');
    });

    it('should create user with generated id', async () => {
      const user = await userService.createUser({ email: 'test@example.com' });
      expect(user.id).toBeDefined();
    });
  });

  // Pattern: Descriptive test names
  describe('Descriptive names', () => {
    // Good: describes the scenario and expected outcome
    it('should return null when user is not found', async () => {
      const user = await userService.findById(999);
      expect(user).toBeNull();
    });

    // Good: describes the context
    describe('when user is admin', () => {
      it('should have delete permission', () => {
        const admin = new User({ role: 'admin' });
        expect(admin.hasPermission('delete')).toBe(true);
      });
    });
  });

  // Pattern: Test data builders
  describe('Test data builders', () => {
    const createTestUser = (overrides = {}) => ({
      id: 1,
      email: 'test@example.com',
      name: 'Test User',
      role: 'user',
      ...overrides,
    });

    it('should use builder for test data', () => {
      const adminUser = createTestUser({ role: 'admin' });
      expect(adminUser.role).toBe('admin');
      expect(adminUser.email).toBe('test@example.com');
    });
  });
});
```

### Anti-Patterns to Avoid

```javascript
// Anti-patterns to avoid
describe('Anti-Patterns', () => {
  // Anti-pattern: Testing implementation details
  describe('Testing implementation', () => {
    // Bad: Testing private method
    it('AVOID: testing private method directly', () => {
      // const result = userService._hashPassword('password');
      // Better: Test through public interface
    });

    // Good: Test behavior, not implementation
    it('should hash password when creating user', async () => {
      const user = await userService.createUser({
        email: 'test@example.com',
        password: 'password123',
      });
      // Password should not be stored in plain text
      expect(user.passwordHash).not.toBe('password123');
    });
  });

  // Anti-pattern: Interdependent tests
  describe('Interdependent tests', () => {
    // Bad: Tests depend on each other
    let sharedUser;

    // AVOID: This creates coupling
    // it('should create user', async () => {
    //   sharedUser = await userService.createUser({...});
    // });
    //
    // it('should update the created user', async () => {
    //   await userService.updateUser(sharedUser.id, {...});
    // });

    // Good: Each test is independent
    it('should update user', async () => {
      // Create fresh data for this test
      const user = await userService.createUser({ email: 'test@example.com' });
      const updated = await userService.updateUser(user.id, { name: 'Updated' });
      expect(updated.name).toBe('Updated');
    });
  });

  // Anti-pattern: Testing too much in one test
  describe('Testing too much', () => {
    // Bad: Multiple unrelated assertions
    // it('should test everything', async () => {
    //   const user = await userService.createUser({...});
    //   expect(user.id).toBeDefined();
    //   expect(user.email).toBe(...);
    //   expect(user.createdAt).toBeDefined();
    //   expect(await userService.findById(user.id)).toEqual(user);
    //   expect(await userService.findByEmail(user.email)).toEqual(user);
    // });

    // Good: Focused tests
    it('should generate id for new user', async () => {
      const user = await userService.createUser({ email: 'test@example.com' });
      expect(user.id).toBeDefined();
    });
  });

  // Anti-pattern: Magic numbers/strings
  describe('Magic values', () => {
    // Bad: Magic numbers
    // expect(result.length).toBe(10);

    // Good: Named constants
    const MAX_RESULTS = 10;
    it('should return maximum allowed results', async () => {
      const results = await service.search('query');
      expect(results.length).toBeLessThanOrEqual(MAX_RESULTS);
    });
  });
});
```

## 9. Testing Database Operations

### Database Test Setup

```javascript
// tests/helpers/database.js
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Clean database between tests
async function cleanDatabase() {
  const tablenames = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname='public'
  `;

  const tables = tablenames
    .map(({ tablename }) => tablename)
    .filter((name) => name !== '_prisma_migrations')
    .map((name) => `"public"."${name}"`);

  if (tables.length > 0) {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE ${tables.join(', ')} CASCADE;`
    );
  }
}

// Create test data
async function seedTestData() {
  const user = await prisma.user.create({
    data: {
      email: 'test@example.com',
      name: 'Test User',
      role: 'USER',
    },
  });

  return { user };
}

module.exports = {
  prisma,
  cleanDatabase,
  seedTestData,
};
```

### Repository Tests

```javascript
// src/repositories/__tests__/userRepository.test.js
const { prisma, cleanDatabase } = require('../../../tests/helpers/database');
const UserRepository = require('../userRepository');

describe('UserRepository', () => {
  let userRepository;

  beforeAll(async () => {
    userRepository = new UserRepository(prisma);
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('create', () => {
    it('should create a new user', async () => {
      const userData = {
        email: 'new@example.com',
        name: 'New User',
      };

      const user = await userRepository.create(userData);

      expect(user.id).toBeDefined();
      expect(user.email).toBe(userData.email);
      expect(user.name).toBe(userData.name);
    });

    it('should throw error for duplicate email', async () => {
      const userData = { email: 'duplicate@example.com', name: 'User' };

      await userRepository.create(userData);

      await expect(userRepository.create(userData))
        .rejects.toThrow();
    });
  });

  describe('findById', () => {
    it('should find user by id', async () => {
      const created = await userRepository.create({
        email: 'find@example.com',
        name: 'Find User',
      });

      const found = await userRepository.findById(created.id);

      expect(found).toEqual(created);
    });

    it('should return null for non-existent id', async () => {
      const found = await userRepository.findById(99999);
      expect(found).toBeNull();
    });
  });

  describe('findByEmail', () => {
    it('should find user by email (case-insensitive)', async () => {
      await userRepository.create({
        email: 'Test@Example.com',
        name: 'Test',
      });

      const found = await userRepository.findByEmail('test@example.com');

      expect(found).not.toBeNull();
      expect(found.email).toBe('Test@Example.com');
    });
  });

  describe('update', () => {
    it('should update user fields', async () => {
      const user = await userRepository.create({
        email: 'update@example.com',
        name: 'Original Name',
      });

      const updated = await userRepository.update(user.id, {
        name: 'Updated Name',
      });

      expect(updated.name).toBe('Updated Name');
      expect(updated.email).toBe(user.email);
    });
  });

  describe('delete', () => {
    it('should delete user', async () => {
      const user = await userRepository.create({
        email: 'delete@example.com',
        name: 'Delete User',
      });

      await userRepository.delete(user.id);

      const found = await userRepository.findById(user.id);
      expect(found).toBeNull();
    });
  });

  describe('findMany with pagination', () => {
    beforeEach(async () => {
      // Create 15 users
      for (let i = 1; i <= 15; i++) {
        await userRepository.create({
          email: `user${i}@example.com`,
          name: `User ${i}`,
        });
      }
    });

    it('should paginate results', async () => {
      const page1 = await userRepository.findMany({ page: 1, limit: 10 });
      const page2 = await userRepository.findMany({ page: 2, limit: 10 });

      expect(page1.data).toHaveLength(10);
      expect(page2.data).toHaveLength(5);
      expect(page1.meta.total).toBe(15);
    });
  });
});
```

## 10. Best Practices

### Test Utilities

```javascript
// tests/helpers/testUtils.js

// Factory functions
const factories = {
  user: (overrides = {}) => ({
    id: Math.floor(Math.random() * 10000),
    email: `user-${Date.now()}@example.com`,
    name: 'Test User',
    role: 'user',
    createdAt: new Date(),
    ...overrides,
  }),

  order: (overrides = {}) => ({
    id: Math.floor(Math.random() * 10000),
    userId: 1,
    items: [],
    total: 0,
    status: 'pending',
    createdAt: new Date(),
    ...overrides,
  }),

  product: (overrides = {}) => ({
    id: Math.floor(Math.random() * 10000),
    name: 'Test Product',
    price: 9.99,
    stock: 100,
    ...overrides,
  }),
};

// Async test helpers
const waitFor = async (condition, timeout = 5000, interval = 100) => {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }

  throw new Error('Condition not met within timeout');
};

// Mock response helper
const mockResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.set = jest.fn().mockReturnValue(res);
  res.cookie = jest.fn().mockReturnValue(res);
  res.clearCookie = jest.fn().mockReturnValue(res);
  return res;
};

// Mock request helper
const mockRequest = (overrides = {}) => ({
  body: {},
  params: {},
  query: {},
  headers: {},
  cookies: {},
  user: null,
  ...overrides,
});

module.exports = {
  factories,
  waitFor,
  mockResponse,
  mockRequest,
};
```

### Complete Test File Example

```javascript
// src/controllers/__tests__/userController.test.js
const UserController = require('../userController');
const UserService = require('../../services/userService');
const { mockRequest, mockResponse, factories } = require('../../../tests/helpers/testUtils');

jest.mock('../../services/userService');

describe('UserController', () => {
  let userController;
  let req;
  let res;
  let next;

  beforeEach(() => {
    userController = new UserController();
    req = mockRequest();
    res = mockResponse();
    next = jest.fn();
    jest.clearAllMocks();
  });

  describe('GET /users/:id', () => {
    it('should return user when found', async () => {
      const user = factories.user({ id: 1 });
      req.params.id = '1';

      UserService.prototype.findById.mockResolvedValue(user);

      await userController.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ user });
    });

    it('should return 404 when user not found', async () => {
      req.params.id = '999';

      UserService.prototype.findById.mockResolvedValue(null);

      await userController.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        error: 'User not found',
      });
    });

    it('should pass errors to next middleware', async () => {
      req.params.id = '1';
      const error = new Error('Database error');

      UserService.prototype.findById.mockRejectedValue(error);

      await userController.getById(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('POST /users', () => {
    it('should create user and return 201', async () => {
      const userData = { email: 'new@example.com', name: 'New User' };
      const createdUser = factories.user(userData);
      req.body = userData;

      UserService.prototype.create.mockResolvedValue(createdUser);

      await userController.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({ user: createdUser });
    });

    it('should validate required fields', async () => {
      req.body = { email: '' };

      await userController.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Validation failed',
        errors: expect.arrayContaining([
          expect.objectContaining({ field: 'email' }),
        ]),
      });
    });
  });
});
```

## Questions to Consider

1. How would you test code that depends on environment variables?
2. What strategies would you use for testing third-party API integrations?
3. How would you handle flaky tests in your test suite?
4. What approaches would you use for testing error handling paths?
5. How would you structure tests for complex business logic?
6. What strategies would you use for maintaining test data?
7. How would you test code with complex dependencies?
8. What approaches would you use for testing security-sensitive code?
