---
title: "Part 33: Error Handling and Debugging in Node.js"
description: "Building robust applications with comprehensive error handling strategies and effective debugging techniques"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "error-handling", "debugging", "async-errors", "production"]
difficulty: "Intermediate"
readtime: "25"
---

# Part 33: Error Handling and Debugging in Node.js

Building robust applications with comprehensive error handling strategies and effective debugging techniques.

## Table of Contents
1. Error Types in Node.js
2. Custom Error Classes
3. Async Error Handling
4. Express Error Middleware
5. Global Error Handlers
6. Debugging Techniques
7. Memory Leak Detection
8. Performance Profiling
9. Error Recovery Strategies
10. Production Debugging

## 1. Error Types in Node.js

Understanding different error types helps in handling them appropriately.

### Built-in Error Types

```javascript
// Standard JavaScript errors
const errors = {
  // General error
  error: new Error('Something went wrong'),

  // Type errors (wrong data type)
  typeError: new TypeError('Expected a string but got number'),

  // Range errors (value out of range)
  rangeError: new RangeError('Value must be between 0 and 100'),

  // Reference errors (undefined variable)
  referenceError: new ReferenceError('Variable is not defined'),

  // Syntax errors (invalid syntax)
  syntaxError: new SyntaxError('Unexpected token'),

  // URI errors (invalid URI)
  uriError: new URIError('Invalid URI')
};

// Node.js specific errors
const nodeErrors = {
  // System errors
  systemError: (() => {
    const err = new Error('ENOENT: no such file or directory');
    err.code = 'ENOENT';
    err.syscall = 'open';
    err.path = '/nonexistent/file';
    return err;
  })(),

  // Assertion errors
  assertionError: new require('assert').AssertionError({
    message: 'Assertion failed',
    actual: 1,
    expected: 2,
    operator: 'strictEqual'
  })
};

// Error anatomy
class ErrorAnatomy {
  static inspect(error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
      code: error.code,          // For system errors
      syscall: error.syscall,    // System call that failed
      errno: error.errno,        // Error number
      path: error.path,          // File path (if applicable)
      cause: error.cause         // ES2022: linked error
    };
  }
}
```

### Error Categorization

```
+------------------+------------------+------------------+
|  Operational     |  Programmer      |   System         |
|  Errors          |  Errors          |   Errors         |
+------------------+------------------+------------------+
| - Invalid input  | - Type errors    | - ENOENT         |
| - Auth failures  | - Reference err  | - ECONNREFUSED   |
| - Network issues | - Syntax errors  | - ETIMEDOUT      |
| - Timeouts       | - Logic errors   | - EPERM          |
| - Rate limits    | - Null pointer   | - EACCES         |
+------------------+------------------+------------------+
|                  |                  |                  |
| Handle & Recover | Fix in Code      | Retry or Fail    |
+------------------+------------------+------------------+
```

## 2. Custom Error Classes

### Error Class Hierarchy

```javascript
// src/errors/BaseError.js
class BaseError extends Error {
  constructor(message, options = {}) {
    super(message);

    this.name = this.constructor.name;
    this.statusCode = options.statusCode || 500;
    this.code = options.code || 'INTERNAL_ERROR';
    this.isOperational = options.isOperational !== false;
    this.context = options.context || {};
    this.timestamp = new Date().toISOString();

    // ES2022: Error cause chain
    if (options.cause) {
      this.cause = options.cause;
    }

    // Capture stack trace
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      context: this.context,
      timestamp: this.timestamp,
      ...(process.env.NODE_ENV !== 'production' && { stack: this.stack })
    };
  }

  static fromError(error, options = {}) {
    if (error instanceof BaseError) {
      return error;
    }

    return new BaseError(error.message, {
      cause: error,
      ...options
    });
  }
}

// HTTP Errors
class HttpError extends BaseError {
  constructor(message, statusCode, options = {}) {
    super(message, {
      statusCode,
      ...options
    });
  }
}

class BadRequestError extends HttpError {
  constructor(message = 'Bad Request', options = {}) {
    super(message, 400, {
      code: 'BAD_REQUEST',
      ...options
    });
  }
}

class UnauthorizedError extends HttpError {
  constructor(message = 'Unauthorized', options = {}) {
    super(message, 401, {
      code: 'UNAUTHORIZED',
      ...options
    });
  }
}

class ForbiddenError extends HttpError {
  constructor(message = 'Forbidden', options = {}) {
    super(message, 403, {
      code: 'FORBIDDEN',
      ...options
    });
  }
}

class NotFoundError extends HttpError {
  constructor(message = 'Not Found', options = {}) {
    super(message, 404, {
      code: 'NOT_FOUND',
      ...options
    });
  }
}

class ConflictError extends HttpError {
  constructor(message = 'Conflict', options = {}) {
    super(message, 409, {
      code: 'CONFLICT',
      ...options
    });
  }
}

class ValidationError extends HttpError {
  constructor(message = 'Validation Error', errors = [], options = {}) {
    super(message, 422, {
      code: 'VALIDATION_ERROR',
      context: { errors },
      ...options
    });
    this.errors = errors;
  }
}

class TooManyRequestsError extends HttpError {
  constructor(message = 'Too Many Requests', options = {}) {
    super(message, 429, {
      code: 'TOO_MANY_REQUESTS',
      ...options
    });
    this.retryAfter = options.retryAfter;
  }
}

class InternalServerError extends HttpError {
  constructor(message = 'Internal Server Error', options = {}) {
    super(message, 500, {
      code: 'INTERNAL_SERVER_ERROR',
      isOperational: false,
      ...options
    });
  }
}

class ServiceUnavailableError extends HttpError {
  constructor(message = 'Service Unavailable', options = {}) {
    super(message, 503, {
      code: 'SERVICE_UNAVAILABLE',
      ...options
    });
  }
}

module.exports = {
  BaseError,
  HttpError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ValidationError,
  TooManyRequestsError,
  InternalServerError,
  ServiceUnavailableError
};
```

### Domain-Specific Errors

```javascript
// src/errors/DomainErrors.js
const { BaseError } = require('./BaseError');

// Database errors
class DatabaseError extends BaseError {
  constructor(message, options = {}) {
    super(message, {
      code: 'DATABASE_ERROR',
      statusCode: 500,
      ...options
    });
  }
}

class DuplicateKeyError extends DatabaseError {
  constructor(field, value, options = {}) {
    super(`Duplicate value for field: ${field}`, {
      code: 'DUPLICATE_KEY',
      statusCode: 409,
      context: { field, value },
      ...options
    });
  }
}

class RecordNotFoundError extends DatabaseError {
  constructor(entity, id, options = {}) {
    super(`${entity} with id ${id} not found`, {
      code: 'RECORD_NOT_FOUND',
      statusCode: 404,
      context: { entity, id },
      ...options
    });
  }
}

// External service errors
class ExternalServiceError extends BaseError {
  constructor(service, message, options = {}) {
    super(`${service}: ${message}`, {
      code: 'EXTERNAL_SERVICE_ERROR',
      statusCode: 502,
      context: { service },
      ...options
    });
    this.service = service;
  }
}

class TimeoutError extends ExternalServiceError {
  constructor(service, timeout, options = {}) {
    super(service, `Request timed out after ${timeout}ms`, {
      code: 'TIMEOUT_ERROR',
      statusCode: 504,
      context: { timeout },
      ...options
    });
  }
}

// Business logic errors
class BusinessError extends BaseError {
  constructor(message, options = {}) {
    super(message, {
      code: 'BUSINESS_ERROR',
      statusCode: 400,
      isOperational: true,
      ...options
    });
  }
}

class InsufficientFundsError extends BusinessError {
  constructor(available, required, options = {}) {
    super(`Insufficient funds: available ${available}, required ${required}`, {
      code: 'INSUFFICIENT_FUNDS',
      context: { available, required },
      ...options
    });
  }
}

class InvalidStateError extends BusinessError {
  constructor(entity, currentState, requiredState, options = {}) {
    super(`${entity} is in ${currentState} state, expected ${requiredState}`, {
      code: 'INVALID_STATE',
      context: { entity, currentState, requiredState },
      ...options
    });
  }
}

module.exports = {
  DatabaseError,
  DuplicateKeyError,
  RecordNotFoundError,
  ExternalServiceError,
  TimeoutError,
  BusinessError,
  InsufficientFundsError,
  InvalidStateError
};
```

## 3. Async Error Handling

### Promise Error Patterns

```javascript
// src/utils/asyncHandler.js

// Wrap async route handlers
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Alternative: Higher-order function with error transformation
const asyncHandlerWithTransform = (fn, transformError) => {
  return async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      next(transformError ? transformError(error) : error);
    }
  };
};

// Promise timeout wrapper
const withTimeout = (promise, ms, message = 'Operation timed out') => {
  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new TimeoutError('operation', ms)), ms);
  });

  return Promise.race([promise, timeout]);
};

// Retry with exponential backoff
const retryWithBackoff = async (fn, options = {}) => {
  const {
    maxRetries = 3,
    baseDelay = 1000,
    maxDelay = 10000,
    shouldRetry = () => true
  } = options;

  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;

      if (attempt === maxRetries || !shouldRetry(error, attempt)) {
        throw error;
      }

      const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
      const jitter = delay * 0.1 * Math.random();

      await new Promise(resolve => setTimeout(resolve, delay + jitter));
    }
  }

  throw lastError;
};

// Safe Promise.all - continues even if some promises fail
const allSettledWithErrors = async (promises) => {
  const results = await Promise.allSettled(promises);

  const successes = [];
  const errors = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      successes.push({ index, value: result.value });
    } else {
      errors.push({ index, error: result.reason });
    }
  });

  return { successes, errors };
};

// Sequential execution with error collection
const sequentialWithErrors = async (tasks) => {
  const results = [];
  const errors = [];

  for (let i = 0; i < tasks.length; i++) {
    try {
      const result = await tasks[i]();
      results.push({ index: i, value: result });
    } catch (error) {
      errors.push({ index: i, error });
    }
  }

  return { results, errors };
};

module.exports = {
  asyncHandler,
  asyncHandlerWithTransform,
  withTimeout,
  retryWithBackoff,
  allSettledWithErrors,
  sequentialWithErrors
};
```

### Async Error Boundaries

```javascript
// src/utils/errorBoundary.js
class AsyncErrorBoundary {
  constructor(options = {}) {
    this.onError = options.onError || console.error;
    this.defaultValue = options.defaultValue;
    this.shouldRecover = options.shouldRecover || (() => true);
  }

  async execute(fn) {
    try {
      return await fn();
    } catch (error) {
      this.onError(error);

      if (this.shouldRecover(error)) {
        return this.defaultValue;
      }

      throw error;
    }
  }

  wrap(fn) {
    return async (...args) => {
      return this.execute(() => fn(...args));
    };
  }
}

// Circuit breaker pattern
class CircuitBreaker {
  constructor(options = {}) {
    this.failureThreshold = options.failureThreshold || 5;
    this.resetTimeout = options.resetTimeout || 30000;
    this.monitorTimeout = options.monitorTimeout || 10000;

    this.failures = 0;
    this.lastFailure = null;
    this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
  }

  async execute(fn) {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailure > this.resetTimeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  onSuccess() {
    this.failures = 0;
    this.state = 'CLOSED';
  }

  onFailure() {
    this.failures++;
    this.lastFailure = Date.now();

    if (this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
    }
  }

  getState() {
    return {
      state: this.state,
      failures: this.failures,
      lastFailure: this.lastFailure
    };
  }
}

module.exports = { AsyncErrorBoundary, CircuitBreaker };
```

## 4. Express Error Middleware

### Comprehensive Error Handler

```javascript
// src/middleware/errorHandler.js
const { BaseError } = require('../errors/BaseError');

function errorHandler(options = {}) {
  const logger = options.logger || console;
  const isDevelopment = process.env.NODE_ENV !== 'production';

  return (err, req, res, next) => {
    // Already sent response
    if (res.headersSent) {
      return next(err);
    }

    // Normalize error
    const error = normalizeError(err);

    // Log error
    logError(logger, error, req);

    // Send response
    const response = formatErrorResponse(error, isDevelopment);
    res.status(error.statusCode).json(response);
  };
}

function normalizeError(err) {
  // Already a BaseError
  if (err instanceof BaseError) {
    return err;
  }

  // Mongoose validation error
  if (err.name === 'ValidationError' && err.errors) {
    const errors = Object.values(err.errors).map(e => ({
      field: e.path,
      message: e.message,
      value: e.value
    }));
    return new ValidationError('Validation failed', errors);
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return new DuplicateKeyError(field, err.keyValue[field]);
  }

  // Mongoose cast error
  if (err.name === 'CastError') {
    return new BadRequestError(`Invalid ${err.path}: ${err.value}`);
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return new UnauthorizedError('Invalid token');
  }

  if (err.name === 'TokenExpiredError') {
    return new UnauthorizedError('Token expired');
  }

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return new BadRequestError('File too large');
  }

  // Axios errors
  if (err.isAxiosError) {
    const status = err.response?.status || 502;
    const message = err.response?.data?.message || err.message;
    return new ExternalServiceError(err.config?.baseURL, message, {
      statusCode: status
    });
  }

  // Default: Internal server error
  return new InternalServerError(err.message, { cause: err });
}

function logError(logger, error, req) {
  const logData = {
    error: {
      name: error.name,
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      stack: error.stack,
      cause: error.cause?.message
    },
    request: {
      method: req.method,
      url: req.originalUrl,
      params: req.params,
      query: req.query,
      body: sanitizeBody(req.body),
      headers: sanitizeHeaders(req.headers),
      ip: req.ip,
      userId: req.user?.id
    },
    correlationId: req.correlationId
  };

  if (error.isOperational) {
    logger.warn('Operational error', logData);
  } else {
    logger.error('Programming error', logData);
  }
}

function formatErrorResponse(error, isDevelopment) {
  const response = {
    success: false,
    error: {
      code: error.code,
      message: error.message
    }
  };

  // Add validation errors
  if (error.errors) {
    response.error.errors = error.errors;
  }

  // Add stack trace in development
  if (isDevelopment) {
    response.error.stack = error.stack;
    response.error.context = error.context;
  }

  return response;
}

function sanitizeBody(body) {
  if (!body) return body;

  const sanitized = { ...body };
  const sensitiveFields = ['password', 'token', 'secret', 'apiKey'];

  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });

  return sanitized;
}

function sanitizeHeaders(headers) {
  const sanitized = { ...headers };
  delete sanitized.authorization;
  delete sanitized.cookie;
  return sanitized;
}

module.exports = { errorHandler };
```

### Not Found Handler

```javascript
// src/middleware/notFoundHandler.js
const { NotFoundError } = require('../errors/BaseError');

function notFoundHandler(req, res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}

module.exports = { notFoundHandler };
```

## 5. Global Error Handlers

### Process Error Handlers

```javascript
// src/errors/globalHandlers.js
class GlobalErrorHandler {
  constructor(options = {}) {
    this.logger = options.logger || console;
    this.onShutdown = options.onShutdown || (() => {});
    this.exitOnUncaught = options.exitOnUncaught !== false;
    this.gracefulShutdownTimeout = options.gracefulShutdownTimeout || 30000;
  }

  setup() {
    // Uncaught exceptions
    process.on('uncaughtException', (error, origin) => {
      this.handleUncaughtException(error, origin);
    });

    // Unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      this.handleUnhandledRejection(reason, promise);
    });

    // Warnings
    process.on('warning', (warning) => {
      this.handleWarning(warning);
    });

    // Graceful shutdown signals
    process.on('SIGTERM', () => this.handleSignal('SIGTERM'));
    process.on('SIGINT', () => this.handleSignal('SIGINT'));

    this.logger.info('Global error handlers initialized');
  }

  handleUncaughtException(error, origin) {
    this.logger.error('Uncaught Exception', {
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack
      },
      origin
    });

    // Send to error tracking service
    this.reportError(error, { type: 'uncaughtException', origin });

    if (this.exitOnUncaught) {
      this.gracefulShutdown(1);
    }
  }

  handleUnhandledRejection(reason, promise) {
    this.logger.error('Unhandled Rejection', {
      reason: reason instanceof Error ? {
        name: reason.name,
        message: reason.message,
        stack: reason.stack
      } : reason
    });

    // Send to error tracking service
    this.reportError(reason, { type: 'unhandledRejection' });

    // Node.js 15+ default behavior is to exit
    // We handle it consistently across versions
    if (this.exitOnUncaught) {
      this.gracefulShutdown(1);
    }
  }

  handleWarning(warning) {
    this.logger.warn('Process Warning', {
      name: warning.name,
      message: warning.message,
      stack: warning.stack
    });
  }

  handleSignal(signal) {
    this.logger.info(`Received ${signal}, starting graceful shutdown`);
    this.gracefulShutdown(0);
  }

  async gracefulShutdown(exitCode) {
    try {
      // Set timeout for forced exit
      const forceExitTimeout = setTimeout(() => {
        this.logger.error('Forced shutdown due to timeout');
        process.exit(exitCode);
      }, this.gracefulShutdownTimeout);

      // Execute cleanup
      await this.onShutdown();

      clearTimeout(forceExitTimeout);
      process.exit(exitCode);
    } catch (error) {
      this.logger.error('Error during shutdown', error);
      process.exit(1);
    }
  }

  reportError(error, context = {}) {
    // Implement error reporting (Sentry, etc.)
    if (process.env.SENTRY_DSN) {
      const Sentry = require('@sentry/node');
      Sentry.captureException(error, { extra: context });
    }
  }
}

// Domain-based error isolation (deprecated but still useful)
const domain = require('domain');

function createRequestDomain(req, res, next) {
  const requestDomain = domain.create();

  requestDomain.add(req);
  requestDomain.add(res);

  requestDomain.on('error', (error) => {
    console.error('Domain error:', error);
    next(error);
  });

  requestDomain.run(next);
}

module.exports = { GlobalErrorHandler, createRequestDomain };
```

## 6. Debugging Techniques

### Node.js Inspector

```javascript
// debugging/inspector.js
const inspector = require('inspector');
const fs = require('fs');
const path = require('path');

class DebugSession {
  constructor() {
    this.session = new inspector.Session();
    this.connected = false;
  }

  connect() {
    this.session.connect();
    this.connected = true;
  }

  disconnect() {
    if (this.connected) {
      this.session.disconnect();
      this.connected = false;
    }
  }

  // Take heap snapshot
  async takeHeapSnapshot(filename) {
    return new Promise((resolve, reject) => {
      const chunks = [];

      this.session.on('HeapProfiler.addHeapSnapshotChunk', (message) => {
        chunks.push(message.params.chunk);
      });

      this.session.post('HeapProfiler.takeHeapSnapshot', null, (err) => {
        if (err) {
          reject(err);
          return;
        }

        const snapshotPath = path.join(process.cwd(), filename || `heap-${Date.now()}.heapsnapshot`);
        fs.writeFileSync(snapshotPath, chunks.join(''));
        resolve(snapshotPath);
      });
    });
  }

  // CPU profiling
  async startCPUProfiler() {
    return new Promise((resolve, reject) => {
      this.session.post('Profiler.enable', (err) => {
        if (err) reject(err);
        else {
          this.session.post('Profiler.start', (err) => {
            if (err) reject(err);
            else resolve();
          });
        }
      });
    });
  }

  async stopCPUProfiler(filename) {
    return new Promise((resolve, reject) => {
      this.session.post('Profiler.stop', (err, { profile }) => {
        if (err) {
          reject(err);
          return;
        }

        const profilePath = path.join(process.cwd(), filename || `cpu-${Date.now()}.cpuprofile`);
        fs.writeFileSync(profilePath, JSON.stringify(profile));
        resolve(profilePath);
      });
    });
  }

  // Get heap statistics
  getHeapStatistics() {
    return process.memoryUsage();
  }
}

// Debug utilities
const debug = {
  // Conditional logging based on DEBUG env
  log: (namespace) => {
    const debugEnabled = (process.env.DEBUG || '').split(',').some(
      pattern => new RegExp(pattern.replace('*', '.*')).test(namespace)
    );

    return (...args) => {
      if (debugEnabled) {
        console.log(`[${namespace}]`, ...args);
      }
    };
  },

  // Time measurement
  time: (label) => {
    const start = process.hrtime.bigint();
    return () => {
      const end = process.hrtime.bigint();
      const durationMs = Number(end - start) / 1e6;
      console.log(`[TIMER] ${label}: ${durationMs.toFixed(2)}ms`);
      return durationMs;
    };
  },

  // Memory tracking
  trackMemory: (label) => {
    const before = process.memoryUsage();
    return () => {
      const after = process.memoryUsage();
      const diff = {
        heapUsed: (after.heapUsed - before.heapUsed) / 1024 / 1024,
        heapTotal: (after.heapTotal - before.heapTotal) / 1024 / 1024,
        external: (after.external - before.external) / 1024 / 1024,
        rss: (after.rss - before.rss) / 1024 / 1024
      };
      console.log(`[MEMORY] ${label}:`, diff);
      return diff;
    };
  },

  // Async stack traces
  enableAsyncStackTraces: () => {
    Error.stackTraceLimit = 50;
  }
};

module.exports = { DebugSession, debug };
```

### Debug Middleware

```javascript
// debugging/middleware.js
function debugMiddleware(options = {}) {
  const namespace = options.namespace || 'app:debug';
  const log = require('./inspector').debug.log(namespace);

  return (req, res, next) => {
    const startTime = process.hrtime.bigint();
    const startMemory = process.memoryUsage();

    // Log request
    log('Request:', {
      method: req.method,
      url: req.originalUrl,
      headers: req.headers,
      body: req.body
    });

    // Capture response
    const originalSend = res.send;
    res.send = function(body) {
      const endTime = process.hrtime.bigint();
      const endMemory = process.memoryUsage();

      log('Response:', {
        statusCode: res.statusCode,
        duration: `${Number(endTime - startTime) / 1e6}ms`,
        memoryDelta: `${(endMemory.heapUsed - startMemory.heapUsed) / 1024}KB`,
        bodySize: body?.length || 0
      });

      return originalSend.call(this, body);
    };

    next();
  };
}

// Query debugging for Mongoose
function debugMongoose(mongoose) {
  mongoose.set('debug', (collectionName, method, query, doc) => {
    console.log(`[MONGOOSE] ${collectionName}.${method}`, JSON.stringify(query), doc || '');
  });
}

// SQL query debugging
function createQueryLogger(queryRunner) {
  const originalQuery = queryRunner.query.bind(queryRunner);

  queryRunner.query = async function(query, parameters) {
    const start = Date.now();
    try {
      const result = await originalQuery(query, parameters);
      console.log(`[SQL] ${Date.now() - start}ms`, query, parameters);
      return result;
    } catch (error) {
      console.error(`[SQL ERROR]`, query, parameters, error);
      throw error;
    }
  };

  return queryRunner;
}

module.exports = { debugMiddleware, debugMongoose, createQueryLogger };
```

## 7. Memory Leak Detection

### Memory Monitoring

```javascript
// debugging/memoryMonitor.js
const v8 = require('v8');

class MemoryMonitor {
  constructor(options = {}) {
    this.threshold = options.threshold || 0.9; // 90% of heap
    this.checkInterval = options.checkInterval || 30000;
    this.onThresholdExceeded = options.onThresholdExceeded || console.warn;
    this.snapshots = [];
    this.intervalId = null;
  }

  start() {
    this.intervalId = setInterval(() => {
      this.check();
    }, this.checkInterval);

    console.log('Memory monitor started');
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  check() {
    const stats = this.getStats();

    // Store snapshot for trend analysis
    this.snapshots.push({
      timestamp: Date.now(),
      ...stats
    });

    // Keep only last 100 snapshots
    if (this.snapshots.length > 100) {
      this.snapshots.shift();
    }

    // Check threshold
    if (stats.heapUsedPercent > this.threshold * 100) {
      this.onThresholdExceeded({
        message: 'Heap usage threshold exceeded',
        stats,
        trend: this.calculateTrend()
      });
    }
  }

  getStats() {
    const memUsage = process.memoryUsage();
    const heapStats = v8.getHeapStatistics();

    return {
      rss: memUsage.rss,
      heapTotal: memUsage.heapTotal,
      heapUsed: memUsage.heapUsed,
      external: memUsage.external,
      arrayBuffers: memUsage.arrayBuffers,
      heapUsedPercent: (memUsage.heapUsed / memUsage.heapTotal) * 100,
      heapSizeLimit: heapStats.heap_size_limit,
      mallocedMemory: heapStats.malloced_memory,
      peakMallocedMemory: heapStats.peak_malloced_memory,
      totalAvailableSize: heapStats.total_available_size
    };
  }

  calculateTrend() {
    if (this.snapshots.length < 2) {
      return { direction: 'stable', rate: 0 };
    }

    const recent = this.snapshots.slice(-10);
    const first = recent[0];
    const last = recent[recent.length - 1];

    const timeDiff = (last.timestamp - first.timestamp) / 1000; // seconds
    const heapDiff = last.heapUsed - first.heapUsed;
    const rate = heapDiff / timeDiff; // bytes per second

    return {
      direction: rate > 0 ? 'increasing' : rate < 0 ? 'decreasing' : 'stable',
      rate: Math.abs(rate),
      ratePerMinute: Math.abs(rate * 60)
    };
  }

  // Find potential leaks
  async analyzeForLeaks() {
    // Force garbage collection if available
    if (global.gc) {
      global.gc();
      await new Promise(resolve => setTimeout(resolve, 1000));
      global.gc();
    }

    const beforeGC = this.getStats();

    // Wait and measure again
    await new Promise(resolve => setTimeout(resolve, 5000));

    const afterWait = this.getStats();

    const potentialLeak = afterWait.heapUsed > beforeGC.heapUsed * 1.1;

    return {
      potentialLeak,
      beforeGC,
      afterWait,
      heapGrowth: afterWait.heapUsed - beforeGC.heapUsed
    };
  }

  getReport() {
    const current = this.getStats();
    const trend = this.calculateTrend();

    return {
      current,
      trend,
      history: this.snapshots.slice(-10)
    };
  }
}

// Detect specific leak patterns
class LeakDetector {
  constructor() {
    this.eventListenerCounts = new Map();
    this.timerCounts = { timeouts: 0, intervals: 0 };
  }

  // Track event listeners
  trackEventEmitter(emitter, name) {
    const originalOn = emitter.on.bind(emitter);
    const originalOff = emitter.off?.bind(emitter) || emitter.removeListener.bind(emitter);

    let count = this.eventListenerCounts.get(name) || 0;

    emitter.on = (event, listener) => {
      count++;
      this.eventListenerCounts.set(name, count);
      return originalOn(event, listener);
    };

    emitter.off = (event, listener) => {
      count--;
      this.eventListenerCounts.set(name, count);
      return originalOff(event, listener);
    };
  }

  // Track timers
  trackTimers() {
    const originalSetTimeout = global.setTimeout;
    const originalClearTimeout = global.clearTimeout;
    const originalSetInterval = global.setInterval;
    const originalClearInterval = global.clearInterval;

    global.setTimeout = (...args) => {
      this.timerCounts.timeouts++;
      const id = originalSetTimeout(...args);
      return id;
    };

    global.clearTimeout = (id) => {
      this.timerCounts.timeouts--;
      return originalClearTimeout(id);
    };

    global.setInterval = (...args) => {
      this.timerCounts.intervals++;
      return originalSetInterval(...args);
    };

    global.clearInterval = (id) => {
      this.timerCounts.intervals--;
      return originalClearInterval(id);
    };
  }

  getReport() {
    return {
      eventListeners: Object.fromEntries(this.eventListenerCounts),
      timers: this.timerCounts
    };
  }
}

module.exports = { MemoryMonitor, LeakDetector };
```

## 8. Performance Profiling

### Performance Hooks

```javascript
// debugging/performance.js
const { performance, PerformanceObserver } = require('perf_hooks');

class PerformanceProfiler {
  constructor() {
    this.measurements = new Map();
    this.observer = null;
  }

  start() {
    this.observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        this.recordEntry(entry);
      }
    });

    this.observer.observe({ entryTypes: ['measure', 'function', 'gc'] });
  }

  stop() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  recordEntry(entry) {
    const key = entry.name;
    if (!this.measurements.has(key)) {
      this.measurements.set(key, []);
    }
    this.measurements.get(key).push({
      duration: entry.duration,
      startTime: entry.startTime,
      timestamp: Date.now()
    });
  }

  // Measure function execution
  measure(name, fn) {
    const wrapped = async (...args) => {
      const start = `${name}-start-${Date.now()}`;
      const end = `${name}-end-${Date.now()}`;

      performance.mark(start);
      try {
        return await fn(...args);
      } finally {
        performance.mark(end);
        performance.measure(name, start, end);
      }
    };

    return wrapped;
  }

  // Measure sync function
  measureSync(name, fn) {
    return (...args) => {
      const start = `${name}-start-${Date.now()}`;
      const end = `${name}-end-${Date.now()}`;

      performance.mark(start);
      try {
        return fn(...args);
      } finally {
        performance.mark(end);
        performance.measure(name, start, end);
      }
    };
  }

  // Get statistics
  getStats(name) {
    const measurements = this.measurements.get(name);
    if (!measurements || measurements.length === 0) {
      return null;
    }

    const durations = measurements.map(m => m.duration);
    durations.sort((a, b) => a - b);

    return {
      count: durations.length,
      min: durations[0],
      max: durations[durations.length - 1],
      mean: durations.reduce((a, b) => a + b, 0) / durations.length,
      median: durations[Math.floor(durations.length / 2)],
      p95: durations[Math.floor(durations.length * 0.95)],
      p99: durations[Math.floor(durations.length * 0.99)]
    };
  }

  getAllStats() {
    const stats = {};
    for (const [name] of this.measurements) {
      stats[name] = this.getStats(name);
    }
    return stats;
  }

  clear() {
    this.measurements.clear();
    performance.clearMarks();
    performance.clearMeasures();
  }
}

// Function wrapper for automatic profiling
function profile(target, propertyKey, descriptor) {
  const originalMethod = descriptor.value;
  const profiler = new PerformanceProfiler();

  descriptor.value = profiler.measure(
    `${target.constructor.name}.${propertyKey}`,
    originalMethod
  );

  return descriptor;
}

// Express middleware profiler
function profileMiddleware(name) {
  return (req, res, next) => {
    const startMark = `${name}-${req.id}-start`;
    const endMark = `${name}-${req.id}-end`;

    performance.mark(startMark);

    res.on('finish', () => {
      performance.mark(endMark);
      performance.measure(`middleware:${name}`, startMark, endMark);
    });

    next();
  };
}

module.exports = { PerformanceProfiler, profile, profileMiddleware };
```

## 9. Error Recovery Strategies

### Retry Mechanisms

```javascript
// src/utils/retry.js
class RetryStrategy {
  // Exponential backoff
  static exponentialBackoff(options = {}) {
    const {
      baseDelay = 1000,
      maxDelay = 30000,
      maxRetries = 5,
      jitter = true
    } = options;

    return {
      shouldRetry: (error, attempt) => attempt < maxRetries,
      getDelay: (attempt) => {
        let delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
        if (jitter) {
          delay += Math.random() * delay * 0.1;
        }
        return delay;
      }
    };
  }

  // Linear backoff
  static linearBackoff(options = {}) {
    const {
      baseDelay = 1000,
      increment = 1000,
      maxDelay = 30000,
      maxRetries = 5
    } = options;

    return {
      shouldRetry: (error, attempt) => attempt < maxRetries,
      getDelay: (attempt) => Math.min(baseDelay + (attempt * increment), maxDelay)
    };
  }

  // Fixed delay
  static fixedDelay(options = {}) {
    const { delay = 1000, maxRetries = 3 } = options;

    return {
      shouldRetry: (error, attempt) => attempt < maxRetries,
      getDelay: () => delay
    };
  }

  // Custom retry based on error type
  static errorBased(options = {}) {
    const {
      retryableErrors = ['ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED'],
      maxRetries = 3,
      baseDelay = 1000
    } = options;

    return {
      shouldRetry: (error, attempt) => {
        if (attempt >= maxRetries) return false;
        return retryableErrors.includes(error.code) ||
               error.statusCode >= 500 ||
               error.statusCode === 429;
      },
      getDelay: (attempt, error) => {
        // Respect Retry-After header
        if (error.headers?.['retry-after']) {
          return parseInt(error.headers['retry-after']) * 1000;
        }
        return baseDelay * Math.pow(2, attempt);
      }
    };
  }
}

// Retry executor
async function executeWithRetry(fn, strategy, options = {}) {
  const logger = options.logger || console;
  let lastError;

  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;

      if (!strategy.shouldRetry(error, attempt)) {
        throw error;
      }

      const delay = strategy.getDelay(attempt, error);

      logger.warn(`Retry attempt ${attempt + 1} after ${delay}ms`, {
        error: error.message,
        code: error.code
      });

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

module.exports = { RetryStrategy, executeWithRetry };
```

### Fallback Patterns

```javascript
// src/utils/fallback.js
class FallbackChain {
  constructor() {
    this.handlers = [];
  }

  add(handler, options = {}) {
    this.handlers.push({
      handler,
      name: options.name || `handler-${this.handlers.length}`,
      timeout: options.timeout
    });
    return this;
  }

  async execute(context = {}) {
    const errors = [];

    for (const { handler, name, timeout } of this.handlers) {
      try {
        let result;

        if (timeout) {
          result = await Promise.race([
            handler(context),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('Timeout')), timeout)
            )
          ]);
        } else {
          result = await handler(context);
        }

        return { result, handlerUsed: name };
      } catch (error) {
        errors.push({ handler: name, error });
      }
    }

    throw new AggregateError(errors.map(e => e.error), 'All handlers failed');
  }
}

// Cache fallback
class CacheFallback {
  constructor(primaryFn, cache, options = {}) {
    this.primaryFn = primaryFn;
    this.cache = cache;
    this.keyFn = options.keyFn || ((...args) => JSON.stringify(args));
    this.ttl = options.ttl || 3600;
    this.staleWhileRevalidate = options.staleWhileRevalidate || false;
  }

  async execute(...args) {
    const cacheKey = this.keyFn(...args);

    try {
      // Try primary function
      const result = await this.primaryFn(...args);

      // Update cache
      await this.cache.set(cacheKey, result, this.ttl);

      return { result, source: 'primary' };
    } catch (error) {
      // Try cache fallback
      const cached = await this.cache.get(cacheKey);

      if (cached !== null) {
        // Optionally revalidate in background
        if (this.staleWhileRevalidate) {
          this.revalidateInBackground(cacheKey, args);
        }

        return { result: cached, source: 'cache', error };
      }

      throw error;
    }
  }

  async revalidateInBackground(cacheKey, args) {
    try {
      const result = await this.primaryFn(...args);
      await this.cache.set(cacheKey, result, this.ttl);
    } catch (error) {
      // Silent failure for background revalidation
      console.warn('Background revalidation failed:', error);
    }
  }
}

// Graceful degradation
class GracefulDegrader {
  constructor(options = {}) {
    this.degradedMode = false;
    this.healthCheck = options.healthCheck;
    this.checkInterval = options.checkInterval || 30000;
    this.degradedBehavior = options.degradedBehavior;
    this.normalBehavior = options.normalBehavior;
  }

  start() {
    this.intervalId = setInterval(async () => {
      try {
        const healthy = await this.healthCheck();
        if (healthy && this.degradedMode) {
          this.degradedMode = false;
          console.log('Service recovered, exiting degraded mode');
        }
      } catch (error) {
        if (!this.degradedMode) {
          this.degradedMode = true;
          console.warn('Service unhealthy, entering degraded mode');
        }
      }
    }, this.checkInterval);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }

  async execute(...args) {
    if (this.degradedMode) {
      return this.degradedBehavior(...args);
    }

    try {
      return await this.normalBehavior(...args);
    } catch (error) {
      this.degradedMode = true;
      return this.degradedBehavior(...args);
    }
  }
}

module.exports = { FallbackChain, CacheFallback, GracefulDegrader };
```

## 10. Production Debugging

### Remote Debugging Setup

```javascript
// debugging/remote.js
const inspector = require('inspector');
const http = require('http');

class RemoteDebugger {
  constructor(options = {}) {
    this.port = options.port || 9229;
    this.host = options.host || '127.0.0.1';
    this.enabled = false;
  }

  enable() {
    if (this.enabled) return;

    inspector.open(this.port, this.host, true);
    this.enabled = true;

    console.log(`Debugger listening on ws://${this.host}:${this.port}`);
  }

  disable() {
    if (!this.enabled) return;

    inspector.close();
    this.enabled = false;

    console.log('Debugger disabled');
  }

  // HTTP endpoint for dynamic debugging
  createEndpoint() {
    return http.createServer((req, res) => {
      if (req.method === 'POST' && req.url === '/debug/enable') {
        this.enable();
        res.end('Debugger enabled');
      } else if (req.method === 'POST' && req.url === '/debug/disable') {
        this.disable();
        res.end('Debugger disabled');
      } else if (req.method === 'GET' && req.url === '/debug/status') {
        res.end(JSON.stringify({ enabled: this.enabled }));
      } else {
        res.statusCode = 404;
        res.end('Not found');
      }
    });
  }
}

// Production-safe debugging middleware
function productionDebugMiddleware(options = {}) {
  const secretHeader = options.secretHeader || 'X-Debug-Secret';
  const secret = options.secret || process.env.DEBUG_SECRET;

  return (req, res, next) => {
    if (!secret || req.headers[secretHeader.toLowerCase()] !== secret) {
      return next();
    }

    // Add debug info to response
    const debugInfo = {
      requestId: req.id,
      timestamp: new Date().toISOString(),
      process: {
        pid: process.pid,
        uptime: process.uptime(),
        memoryUsage: process.memoryUsage()
      }
    };

    res.on('finish', () => {
      debugInfo.response = {
        statusCode: res.statusCode,
        headers: res.getHeaders()
      };

      console.log('[DEBUG]', JSON.stringify(debugInfo, null, 2));
    });

    // Add debug header to response
    res.setHeader('X-Debug-Info', JSON.stringify({
      requestId: debugInfo.requestId,
      pid: debugInfo.process.pid
    }));

    next();
  };
}

// Diagnostic endpoint
function createDiagnosticEndpoint(options = {}) {
  const express = require('express');
  const router = express.Router();

  // Require authentication for all diagnostic endpoints
  router.use((req, res, next) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token !== process.env.DIAGNOSTIC_TOKEN) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
  });

  // Memory stats
  router.get('/memory', (req, res) => {
    const v8 = require('v8');
    res.json({
      processMemory: process.memoryUsage(),
      heapStatistics: v8.getHeapStatistics(),
      heapSpaceStatistics: v8.getHeapSpaceStatistics()
    });
  });

  // CPU profile
  router.post('/cpu-profile', async (req, res) => {
    const { DebugSession } = require('./inspector');
    const session = new DebugSession();
    session.connect();

    const duration = parseInt(req.query.duration) || 5000;

    await session.startCPUProfiler();
    await new Promise(resolve => setTimeout(resolve, duration));
    const profilePath = await session.stopCPUProfiler();

    session.disconnect();
    res.json({ profilePath });
  });

  // Heap snapshot
  router.post('/heap-snapshot', async (req, res) => {
    const { DebugSession } = require('./inspector');
    const session = new DebugSession();
    session.connect();

    const snapshotPath = await session.takeHeapSnapshot();

    session.disconnect();
    res.json({ snapshotPath });
  });

  // Active handles and requests
  router.get('/handles', (req, res) => {
    res.json({
      activeHandles: process._getActiveHandles().length,
      activeRequests: process._getActiveRequests().length
    });
  });

  return router;
}

module.exports = { RemoteDebugger, productionDebugMiddleware, createDiagnosticEndpoint };
```

## Summary

Error handling and debugging in Node.js involves:

1. Understanding different error types and their handling strategies
2. Creating custom error classes for domain-specific errors
3. Proper async error handling with promises and async/await
4. Comprehensive Express error middleware
5. Global error handlers for uncaught exceptions
6. Debugging techniques using Node.js inspector
7. Memory leak detection and monitoring
8. Performance profiling with perf_hooks
9. Error recovery with retry and fallback patterns
10. Production-safe debugging practices

## Questions to Consider

1. How do you distinguish between operational and programmer errors?
2. What strategies do you use for error recovery in distributed systems?
3. How do you handle errors in event-driven architectures?
4. What debugging tools do you use in production environments?
5. How do you balance detailed error logging with security concerns?
