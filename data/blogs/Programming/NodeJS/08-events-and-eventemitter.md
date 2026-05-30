---
title: "Part 8: Events and EventEmitter"
description: "Master the EventEmitter class, custom event patterns, listener management, and building decoupled event-driven applications"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "events", "eventemitter", "event-driven", "patterns"]
difficulty: "Intermediate"
readtime: "25"
---

# Part 8: Events and EventEmitter

The EventEmitter class is the foundation of Node.js's event-driven architecture. Understanding events deeply is essential for building scalable, decoupled applications.

## Table of Contents
1. EventEmitter Fundamentals
2. Creating Custom EventEmitters
3. Event Patterns and Best Practices
4. Error Handling in Events
5. Memory Management and Listeners
6. Advanced Event Patterns
7. Real-World Applications

## EventEmitter Fundamentals

### Basic Usage

```javascript
const EventEmitter = require('events');

// Create an emitter instance
const emitter = new EventEmitter();

// Register a listener
emitter.on('message', (data) => {
  console.log('Received:', data);
});

// Emit an event
emitter.emit('message', { text: 'Hello, World!' });
// Output: Received: { text: 'Hello, World!' }
```

### Core Methods

```javascript
const EventEmitter = require('events');

class EventDemo {
  constructor() {
    this.emitter = new EventEmitter();
    this.demonstrateMethods();
  }

  demonstrateMethods() {
    // on() - Add persistent listener
    this.emitter.on('data', (chunk) => {
      console.log('on: Received chunk');
    });

    // once() - Add one-time listener
    this.emitter.once('connect', () => {
      console.log('once: Connected (only fires once)');
    });

    // addListener() - Alias for on()
    this.emitter.addListener('data', (chunk) => {
      console.log('addListener: Processing chunk');
    });

    // prependListener() - Add to beginning of listener array
    this.emitter.prependListener('data', (chunk) => {
      console.log('prependListener: First to receive');
    });

    // prependOnceListener() - One-time listener at beginning
    this.emitter.prependOnceListener('init', () => {
      console.log('prependOnceListener: Initialize first');
    });

    // Emit events
    this.emitter.emit('connect');
    this.emitter.emit('connect'); // Won't trigger once() listener
    this.emitter.emit('data', Buffer.from('test'));
  }
}

new EventDemo();
```

### Listener Management

```javascript
const EventEmitter = require('events');
const emitter = new EventEmitter();

function handler1(data) {
  console.log('Handler 1:', data);
}

function handler2(data) {
  console.log('Handler 2:', data);
}

// Add listeners
emitter.on('event', handler1);
emitter.on('event', handler2);

// Get listener count
console.log('Listener count:', emitter.listenerCount('event')); // 2

// Get all listeners
console.log('Listeners:', emitter.listeners('event'));

// Get raw listeners (includes once wrappers)
console.log('Raw listeners:', emitter.rawListeners('event'));

// Get event names
console.log('Event names:', emitter.eventNames()); // ['event']

// Remove specific listener
emitter.removeListener('event', handler1);
// or: emitter.off('event', handler1);

// Remove all listeners for an event
emitter.removeAllListeners('event');

// Remove all listeners for all events
emitter.removeAllListeners();
```

## Creating Custom EventEmitters

### Class-Based Approach

```javascript
const EventEmitter = require('events');

class DataProcessor extends EventEmitter {
  constructor(options = {}) {
    super();
    this.batchSize = options.batchSize || 100;
    this.buffer = [];
    this.processing = false;
  }

  add(item) {
    this.buffer.push(item);
    this.emit('itemAdded', item, this.buffer.length);

    if (this.buffer.length >= this.batchSize) {
      this.processBatch();
    }
  }

  async processBatch() {
    if (this.processing || this.buffer.length === 0) {
      return;
    }

    this.processing = true;
    const batch = this.buffer.splice(0, this.batchSize);

    this.emit('batchStart', batch.length);

    try {
      const results = await this.processItems(batch);
      this.emit('batchComplete', results);
    } catch (error) {
      this.emit('error', error);
    } finally {
      this.processing = false;

      // Process remaining items
      if (this.buffer.length >= this.batchSize) {
        setImmediate(() => this.processBatch());
      }
    }
  }

  async processItems(items) {
    // Simulate processing
    const results = [];
    for (let i = 0; i < items.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 10));
      results.push({ item: items[i], processed: true });
      this.emit('itemProcessed', items[i], i + 1, items.length);
    }
    return results;
  }

  flush() {
    return this.processBatch();
  }
}

// Usage
const processor = new DataProcessor({ batchSize: 5 });

processor.on('itemAdded', (item, count) => {
  console.log(`Item added: ${item}, Buffer size: ${count}`);
});

processor.on('batchStart', (size) => {
  console.log(`Processing batch of ${size} items`);
});

processor.on('itemProcessed', (item, current, total) => {
  console.log(`Processed ${current}/${total}: ${item}`);
});

processor.on('batchComplete', (results) => {
  console.log(`Batch complete:`, results.length, 'items');
});

processor.on('error', (err) => {
  console.error('Processing error:', err);
});

// Add items
for (let i = 1; i <= 7; i++) {
  processor.add(`item-${i}`);
}

// Flush remaining
processor.flush();
```

### Composition Pattern

```javascript
const EventEmitter = require('events');

// EventEmitter as a component rather than inheritance
class TaskQueue {
  constructor() {
    this.events = new EventEmitter();
    this.queue = [];
    this.running = false;
    this.concurrency = 3;
    this.activeCount = 0;
  }

  // Expose event methods
  on(event, listener) {
    this.events.on(event, listener);
    return this;
  }

  once(event, listener) {
    this.events.once(event, listener);
    return this;
  }

  off(event, listener) {
    this.events.off(event, listener);
    return this;
  }

  add(task) {
    return new Promise((resolve, reject) => {
      const wrappedTask = {
        task,
        resolve,
        reject,
        addedAt: Date.now()
      };

      this.queue.push(wrappedTask);
      this.events.emit('taskAdded', { queueLength: this.queue.length });
      this.processNext();
    });
  }

  async processNext() {
    if (this.activeCount >= this.concurrency || this.queue.length === 0) {
      return;
    }

    const { task, resolve, reject, addedAt } = this.queue.shift();
    this.activeCount++;

    const waitTime = Date.now() - addedAt;
    this.events.emit('taskStart', { waitTime, activeCount: this.activeCount });

    try {
      const startTime = Date.now();
      const result = await task();
      const duration = Date.now() - startTime;

      this.events.emit('taskComplete', { duration, result });
      resolve(result);
    } catch (error) {
      this.events.emit('taskError', { error });
      reject(error);
    } finally {
      this.activeCount--;
      this.events.emit('taskFinish', {
        activeCount: this.activeCount,
        queueLength: this.queue.length
      });
      this.processNext();
    }
  }

  drain() {
    return new Promise((resolve) => {
      const check = () => {
        if (this.activeCount === 0 && this.queue.length === 0) {
          resolve();
        } else {
          this.events.once('taskFinish', check);
        }
      };
      check();
    });
  }
}

// Usage
async function main() {
  const queue = new TaskQueue();

  queue
    .on('taskAdded', ({ queueLength }) => {
      console.log(`Task added. Queue length: ${queueLength}`);
    })
    .on('taskStart', ({ waitTime }) => {
      console.log(`Task starting after ${waitTime}ms wait`);
    })
    .on('taskComplete', ({ duration }) => {
      console.log(`Task completed in ${duration}ms`);
    })
    .on('taskError', ({ error }) => {
      console.error('Task failed:', error.message);
    });

  // Add tasks
  const tasks = Array.from({ length: 10 }, (_, i) => {
    return queue.add(async () => {
      await new Promise(r => setTimeout(r, Math.random() * 1000));
      return `Result ${i}`;
    });
  });

  const results = await Promise.all(tasks);
  console.log('All tasks complete:', results);
}

main();
```

## Event Patterns and Best Practices

### Async Event Handlers

```javascript
const EventEmitter = require('events');

class AsyncEventEmitter extends EventEmitter {
  // Emit and wait for all async handlers
  async emitAsync(event, ...args) {
    const listeners = this.listeners(event);

    for (const listener of listeners) {
      await listener(...args);
    }
  }

  // Emit to all handlers in parallel
  async emitParallel(event, ...args) {
    const listeners = this.listeners(event);
    await Promise.all(listeners.map(listener => listener(...args)));
  }

  // Emit with timeout
  async emitWithTimeout(event, timeout, ...args) {
    const listeners = this.listeners(event);

    const results = await Promise.all(
      listeners.map(listener => {
        return Promise.race([
          listener(...args),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Listener timeout')), timeout)
          )
        ]);
      })
    );

    return results;
  }
}

// Usage
const emitter = new AsyncEventEmitter();

emitter.on('save', async (data) => {
  console.log('Saving to database...');
  await new Promise(r => setTimeout(r, 100));
  console.log('Saved to database');
});

emitter.on('save', async (data) => {
  console.log('Saving to cache...');
  await new Promise(r => setTimeout(r, 50));
  console.log('Saved to cache');
});

async function main() {
  console.log('Starting sequential save...');
  await emitter.emitAsync('save', { id: 1 });
  console.log('Sequential save complete\n');

  console.log('Starting parallel save...');
  await emitter.emitParallel('save', { id: 2 });
  console.log('Parallel save complete');
}

main();
```

### Event Namespacing

```javascript
const EventEmitter = require('events');

class NamespacedEmitter extends EventEmitter {
  constructor() {
    super();
    this.namespaces = new Map();
  }

  // Create a namespaced emitter
  namespace(name) {
    if (!this.namespaces.has(name)) {
      const ns = {
        on: (event, listener) => {
          this.on(`${name}:${event}`, listener);
          return ns;
        },
        once: (event, listener) => {
          this.once(`${name}:${event}`, listener);
          return ns;
        },
        emit: (event, ...args) => {
          return this.emit(`${name}:${event}`, ...args);
        },
        off: (event, listener) => {
          this.off(`${name}:${event}`, listener);
          return ns;
        },
        removeAll: () => {
          const prefix = `${name}:`;
          this.eventNames()
            .filter(e => e.startsWith(prefix))
            .forEach(e => this.removeAllListeners(e));
          return ns;
        }
      };
      this.namespaces.set(name, ns);
    }
    return this.namespaces.get(name);
  }

  // Wildcard support
  onAny(pattern, listener) {
    const regex = new RegExp('^' + pattern.replace('*', '.*') + '$');

    const originalEmit = this.emit.bind(this);
    this.emit = (event, ...args) => {
      if (regex.test(event)) {
        listener(event, ...args);
      }
      return originalEmit(event, ...args);
    };
  }
}

// Usage
const emitter = new NamespacedEmitter();

// Namespaced events
const userEvents = emitter.namespace('user');
const orderEvents = emitter.namespace('order');

userEvents
  .on('created', (user) => console.log('User created:', user.name))
  .on('updated', (user) => console.log('User updated:', user.name));

orderEvents
  .on('placed', (order) => console.log('Order placed:', order.id))
  .on('shipped', (order) => console.log('Order shipped:', order.id));

// Wildcard listener
emitter.onAny('user:*', (event, data) => {
  console.log(`[Audit] ${event}:`, data);
});

// Emit namespaced events
userEvents.emit('created', { name: 'John' });
userEvents.emit('updated', { name: 'John Doe' });
orderEvents.emit('placed', { id: 'ORD-001' });

// Clean up a namespace
userEvents.removeAll();
```

### Event Debouncing and Throttling

```javascript
const EventEmitter = require('events');

class EnhancedEmitter extends EventEmitter {
  constructor() {
    super();
    this.debounceTimers = new Map();
    this.throttleTimers = new Map();
    this.throttleQueued = new Map();
  }

  // Debounced event - only fires after delay with no new events
  emitDebounced(event, delay, ...args) {
    const key = event;

    if (this.debounceTimers.has(key)) {
      clearTimeout(this.debounceTimers.get(key));
    }

    const timer = setTimeout(() => {
      this.debounceTimers.delete(key);
      this.emit(event, ...args);
    }, delay);

    this.debounceTimers.set(key, timer);
  }

  // Throttled event - fires at most once per interval
  emitThrottled(event, interval, ...args) {
    const key = event;

    if (this.throttleTimers.has(key)) {
      // Queue the latest args for next emission
      this.throttleQueued.set(key, args);
      return;
    }

    // Emit immediately
    this.emit(event, ...args);

    // Set up throttle
    const timer = setTimeout(() => {
      this.throttleTimers.delete(key);

      // Emit queued event if exists
      if (this.throttleQueued.has(key)) {
        const queuedArgs = this.throttleQueued.get(key);
        this.throttleQueued.delete(key);
        this.emitThrottled(event, interval, ...queuedArgs);
      }
    }, interval);

    this.throttleTimers.set(key, timer);
  }

  // Clear all timers
  clearTimers() {
    for (const timer of this.debounceTimers.values()) {
      clearTimeout(timer);
    }
    for (const timer of this.throttleTimers.values()) {
      clearTimeout(timer);
    }
    this.debounceTimers.clear();
    this.throttleTimers.clear();
    this.throttleQueued.clear();
  }
}

// Usage example
const emitter = new EnhancedEmitter();

emitter.on('search', (query) => {
  console.log('Searching for:', query);
});

emitter.on('scroll', (position) => {
  console.log('Scroll position:', position);
});

// Simulate rapid search input
console.log('Debounced search (300ms):');
emitter.emitDebounced('search', 300, 'h');
emitter.emitDebounced('search', 300, 'he');
emitter.emitDebounced('search', 300, 'hel');
emitter.emitDebounced('search', 300, 'hello');
// Only 'hello' will be searched after 300ms

// Simulate rapid scrolling
console.log('\nThrottled scroll (100ms):');
let scrollPos = 0;
const scrollInterval = setInterval(() => {
  scrollPos += 50;
  emitter.emitThrottled('scroll', 100, scrollPos);
  if (scrollPos >= 300) clearInterval(scrollInterval);
}, 20);
```

## Error Handling in Events

### Error Event Pattern

```javascript
const EventEmitter = require('events');

class RobustEmitter extends EventEmitter {
  constructor() {
    super();

    // Default error handler to prevent crashes
    this.on('error', (err) => {
      console.error('Unhandled emitter error:', err.message);
    });
  }

  // Safe emit that catches listener errors
  safeEmit(event, ...args) {
    const listeners = this.listeners(event);

    for (const listener of listeners) {
      try {
        const result = listener(...args);

        // Handle async listeners
        if (result instanceof Promise) {
          result.catch((err) => {
            this.emit('error', err);
          });
        }
      } catch (err) {
        this.emit('error', err);
      }
    }

    return listeners.length > 0;
  }
}

// Error domain pattern
class ErrorDomain extends EventEmitter {
  constructor() {
    super();
    this.errors = [];
  }

  run(fn) {
    try {
      const result = fn();
      if (result instanceof Promise) {
        return result.catch((err) => this.handleError(err));
      }
      return result;
    } catch (err) {
      this.handleError(err);
    }
  }

  handleError(err) {
    this.errors.push(err);
    this.emit('error', err);
  }

  wrap(emitter) {
    const originalEmit = emitter.emit.bind(emitter);

    emitter.emit = (event, ...args) => {
      if (event === 'error') {
        this.handleError(args[0]);
        return true;
      }
      return originalEmit(event, ...args);
    };

    return emitter;
  }
}

// Usage
const domain = new ErrorDomain();

domain.on('error', (err) => {
  console.error('Domain caught error:', err.message);
});

const emitter = new RobustEmitter();
domain.wrap(emitter);

emitter.on('process', async (data) => {
  if (data.invalid) {
    throw new Error('Invalid data');
  }
  console.log('Processing:', data);
});

// Safe emit handles errors gracefully
emitter.safeEmit('process', { invalid: true });
emitter.safeEmit('process', { value: 42 });

console.log('Errors collected:', domain.errors.length);
```

### Error Recovery Patterns

```javascript
const EventEmitter = require('events');

class ResilientProcessor extends EventEmitter {
  constructor(options = {}) {
    super();
    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 1000;
    this.errorCounts = new Map();
  }

  async process(event, data) {
    const key = `${event}:${JSON.stringify(data)}`;
    let retries = this.errorCounts.get(key) || 0;

    while (retries <= this.maxRetries) {
      try {
        this.emit('attempt', { event, data, attempt: retries + 1 });

        // Get handlers and execute them
        const listeners = this.listeners(event);
        if (listeners.length === 0) {
          throw new Error(`No handlers for event: ${event}`);
        }

        for (const listener of listeners) {
          await listener(data);
        }

        // Success - clear retry count
        this.errorCounts.delete(key);
        this.emit('success', { event, data, attempts: retries + 1 });
        return;

      } catch (err) {
        retries++;
        this.errorCounts.set(key, retries);

        this.emit('retry', {
          event,
          data,
          error: err,
          attempt: retries,
          maxRetries: this.maxRetries
        });

        if (retries > this.maxRetries) {
          this.emit('failed', { event, data, error: err, attempts: retries });
          throw err;
        }

        // Wait before retry
        await new Promise(r => setTimeout(r, this.retryDelay * retries));
      }
    }
  }
}

// Usage
const processor = new ResilientProcessor({ maxRetries: 3, retryDelay: 500 });

let failCount = 0;

processor.on('saveData', async (data) => {
  failCount++;
  if (failCount < 3) {
    throw new Error('Database connection failed');
  }
  console.log('Data saved successfully:', data);
});

processor.on('attempt', ({ attempt }) => {
  console.log(`Attempt ${attempt}...`);
});

processor.on('retry', ({ error, attempt, maxRetries }) => {
  console.log(`Retry ${attempt}/${maxRetries}: ${error.message}`);
});

processor.on('success', ({ attempts }) => {
  console.log(`Success after ${attempts} attempts`);
});

processor.on('failed', ({ error, attempts }) => {
  console.log(`Failed after ${attempts} attempts: ${error.message}`);
});

// Process with automatic retry
processor.process('saveData', { id: 1, value: 'test' })
  .then(() => console.log('Processing complete'))
  .catch(err => console.error('Processing failed:', err.message));
```

## Memory Management and Listeners

### Preventing Memory Leaks

```javascript
const EventEmitter = require('events');

// Configure max listeners
const emitter = new EventEmitter();
emitter.setMaxListeners(20); // Default is 10

// Get current max
console.log('Max listeners:', emitter.getMaxListeners());

// Set default for all emitters
EventEmitter.defaultMaxListeners = 15;

// Listener leak detection
class LeakDetector extends EventEmitter {
  constructor() {
    super();
    this.listenerHistory = new Map();

    this.on('newListener', (event, listener) => {
      const count = this.listenerCount(event) + 1;

      if (!this.listenerHistory.has(event)) {
        this.listenerHistory.set(event, []);
      }

      this.listenerHistory.get(event).push({
        added: new Date(),
        stack: new Error().stack
      });

      if (count > this.getMaxListeners()) {
        console.warn(`Possible leak: ${count} listeners for '${event}'`);
        console.warn('Addition stack:', new Error().stack);
      }
    });

    this.on('removeListener', (event, listener) => {
      const history = this.listenerHistory.get(event);
      if (history) {
        history.pop();
      }
    });
  }

  getLeakReport() {
    const report = {};
    for (const [event, history] of this.listenerHistory) {
      if (history.length > 0) {
        report[event] = {
          count: history.length,
          oldest: history[0].added
        };
      }
    }
    return report;
  }
}
```

### Automatic Cleanup Patterns

```javascript
const EventEmitter = require('events');

class ManagedEmitter extends EventEmitter {
  constructor() {
    super();
    this.subscriptions = new Map();
  }

  // Subscribe with automatic cleanup on dispose
  subscribe(event, listener, owner = 'default') {
    if (!this.subscriptions.has(owner)) {
      this.subscriptions.set(owner, []);
    }

    this.subscriptions.get(owner).push({ event, listener });
    this.on(event, listener);

    // Return unsubscribe function
    return () => {
      this.off(event, listener);
      const subs = this.subscriptions.get(owner);
      const idx = subs.findIndex(s => s.listener === listener);
      if (idx !== -1) subs.splice(idx, 1);
    };
  }

  // Dispose all subscriptions for an owner
  dispose(owner) {
    const subs = this.subscriptions.get(owner);
    if (!subs) return;

    for (const { event, listener } of subs) {
      this.off(event, listener);
    }
    this.subscriptions.delete(owner);
  }

  // Dispose all subscriptions
  disposeAll() {
    for (const owner of this.subscriptions.keys()) {
      this.dispose(owner);
    }
  }
}

// Component-based cleanup
class Component {
  constructor(emitter) {
    this.emitter = emitter;
    this.unsubscribers = [];
  }

  initialize() {
    // Subscribe to events
    this.unsubscribers.push(
      this.emitter.subscribe('data', this.handleData.bind(this), this)
    );
    this.unsubscribers.push(
      this.emitter.subscribe('error', this.handleError.bind(this), this)
    );
  }

  handleData(data) {
    console.log('Component received data:', data);
  }

  handleError(err) {
    console.error('Component received error:', err);
  }

  destroy() {
    // Clean up all subscriptions
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    console.log('Component destroyed');
  }
}

// Usage
const emitter = new ManagedEmitter();

const comp1 = new Component(emitter);
const comp2 = new Component(emitter);

comp1.initialize();
comp2.initialize();

emitter.emit('data', { value: 42 });

// Destroy component 1
comp1.destroy();

emitter.emit('data', { value: 100 }); // Only comp2 receives this
```

### WeakRef for Automatic Garbage Collection

```javascript
const EventEmitter = require('events');

class WeakEmitter extends EventEmitter {
  constructor() {
    super();
    this.weakListeners = new Map();
  }

  // Add listener with weak reference to owner
  onWeak(event, listener, owner) {
    const weakRef = new WeakRef(owner);

    const wrappedListener = (...args) => {
      const ownerObj = weakRef.deref();
      if (ownerObj) {
        listener.call(ownerObj, ...args);
      } else {
        // Owner was garbage collected, remove listener
        this.off(event, wrappedListener);
        console.log('Listener auto-removed (owner GC\'d)');
      }
    };

    this.on(event, wrappedListener);

    // Store mapping for manual removal
    if (!this.weakListeners.has(owner)) {
      this.weakListeners.set(owner, []);
    }
    this.weakListeners.get(owner).push({ event, wrapped: wrappedListener });

    return wrappedListener;
  }

  // Clean up dead references periodically
  cleanup() {
    let cleaned = 0;

    for (const event of this.eventNames()) {
      const listeners = this.rawListeners(event);
      // Trigger each listener to check if owner exists
      // Dead refs will auto-remove
    }

    return cleaned;
  }
}
```

## Advanced Event Patterns

### Event Sourcing

```javascript
const EventEmitter = require('events');
const fs = require('fs');

class EventStore extends EventEmitter {
  constructor(logFile) {
    super();
    this.logFile = logFile;
    this.events = [];
    this.version = 0;
  }

  async append(eventType, payload) {
    const event = {
      id: ++this.version,
      type: eventType,
      payload,
      timestamp: Date.now(),
      metadata: {
        version: this.version
      }
    };

    this.events.push(event);

    // Persist to log
    await fs.promises.appendFile(
      this.logFile,
      JSON.stringify(event) + '\n'
    );

    this.emit(eventType, event);
    this.emit('*', event);

    return event;
  }

  async replay(fromVersion = 0) {
    const events = this.events.filter(e => e.metadata.version > fromVersion);

    for (const event of events) {
      this.emit(`replay:${event.type}`, event);
    }

    return events;
  }

  async load() {
    try {
      const data = await fs.promises.readFile(this.logFile, 'utf8');
      const lines = data.trim().split('\n').filter(Boolean);

      this.events = lines.map(line => JSON.parse(line));
      this.version = this.events.length;

      return this.events;
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      return [];
    }
  }

  getSnapshot() {
    return {
      version: this.version,
      events: [...this.events]
    };
  }
}

// Aggregate using events
class BankAccount {
  constructor(eventStore, accountId) {
    this.eventStore = eventStore;
    this.accountId = accountId;
    this.balance = 0;
    this.transactions = [];

    this.setupHandlers();
  }

  setupHandlers() {
    this.eventStore.on('replay:deposit', (event) => {
      if (event.payload.accountId === this.accountId) {
        this.applyDeposit(event.payload);
      }
    });

    this.eventStore.on('replay:withdraw', (event) => {
      if (event.payload.accountId === this.accountId) {
        this.applyWithdraw(event.payload);
      }
    });
  }

  async deposit(amount) {
    const payload = {
      accountId: this.accountId,
      amount,
      type: 'deposit'
    };

    await this.eventStore.append('deposit', payload);
    this.applyDeposit(payload);
  }

  async withdraw(amount) {
    if (amount > this.balance) {
      throw new Error('Insufficient funds');
    }

    const payload = {
      accountId: this.accountId,
      amount,
      type: 'withdraw'
    };

    await this.eventStore.append('withdraw', payload);
    this.applyWithdraw(payload);
  }

  applyDeposit(payload) {
    this.balance += payload.amount;
    this.transactions.push(payload);
  }

  applyWithdraw(payload) {
    this.balance -= payload.amount;
    this.transactions.push(payload);
  }
}
```

### Pub/Sub Pattern

```javascript
const EventEmitter = require('events');

class PubSub {
  constructor() {
    this.emitter = new EventEmitter();
    this.channels = new Map();
  }

  subscribe(channel, subscriber) {
    if (!this.channels.has(channel)) {
      this.channels.set(channel, new Set());
    }

    const subscribers = this.channels.get(channel);
    subscribers.add(subscriber);

    const handler = (message) => {
      subscriber.receive(channel, message);
    };

    this.emitter.on(channel, handler);

    // Return unsubscribe function
    return () => {
      subscribers.delete(subscriber);
      this.emitter.off(channel, handler);

      if (subscribers.size === 0) {
        this.channels.delete(channel);
      }
    };
  }

  publish(channel, message) {
    const event = {
      channel,
      message,
      timestamp: Date.now(),
      subscriberCount: this.channels.get(channel)?.size || 0
    };

    this.emitter.emit(channel, event);

    // Pattern matching (e.g., 'user.*' matches 'user.created')
    for (const [pattern, subscribers] of this.channels) {
      if (pattern.endsWith('.*')) {
        const prefix = pattern.slice(0, -2);
        if (channel.startsWith(prefix + '.') && channel !== pattern) {
          this.emitter.emit(pattern, event);
        }
      }
    }

    return event.subscriberCount;
  }

  getChannels() {
    return Array.from(this.channels.keys());
  }

  getSubscriberCount(channel) {
    return this.channels.get(channel)?.size || 0;
  }
}

// Subscriber interface
class Subscriber {
  constructor(name) {
    this.name = name;
    this.messages = [];
  }

  receive(channel, event) {
    this.messages.push({ channel, event });
    console.log(`[${this.name}] Received on ${channel}:`, event.message);
  }
}

// Usage
const pubsub = new PubSub();

const userService = new Subscriber('UserService');
const emailService = new Subscriber('EmailService');
const analyticsService = new Subscriber('AnalyticsService');

// Subscribe to specific channels
const unsub1 = pubsub.subscribe('user.created', userService);
const unsub2 = pubsub.subscribe('user.created', emailService);
const unsub3 = pubsub.subscribe('user.*', analyticsService); // Wildcard

// Publish messages
pubsub.publish('user.created', { userId: 1, name: 'John' });
pubsub.publish('user.updated', { userId: 1, name: 'John Doe' });

console.log('\nChannels:', pubsub.getChannels());

// Cleanup
unsub1();
unsub2();
unsub3();
```

### Observable Pattern

```javascript
const EventEmitter = require('events');

class Observable {
  constructor(subscribe) {
    this._subscribe = subscribe;
  }

  subscribe(observer) {
    // Normalize observer
    if (typeof observer === 'function') {
      observer = { next: observer };
    }

    const subscription = {
      unsubscribed: false,
      unsubscribe() {
        this.unsubscribed = true;
      }
    };

    // Wrap observer to check subscription status
    const safeObserver = {
      next: (value) => {
        if (!subscription.unsubscribed && observer.next) {
          observer.next(value);
        }
      },
      error: (err) => {
        if (!subscription.unsubscribed && observer.error) {
          observer.error(err);
        }
        subscription.unsubscribe();
      },
      complete: () => {
        if (!subscription.unsubscribed && observer.complete) {
          observer.complete();
        }
        subscription.unsubscribe();
      }
    };

    const teardown = this._subscribe(safeObserver);

    return {
      unsubscribe() {
        subscription.unsubscribe();
        if (teardown) teardown();
      }
    };
  }

  // Operators
  map(fn) {
    return new Observable((observer) => {
      const sub = this.subscribe({
        next: (value) => observer.next(fn(value)),
        error: (err) => observer.error(err),
        complete: () => observer.complete()
      });
      return () => sub.unsubscribe();
    });
  }

  filter(predicate) {
    return new Observable((observer) => {
      const sub = this.subscribe({
        next: (value) => {
          if (predicate(value)) observer.next(value);
        },
        error: (err) => observer.error(err),
        complete: () => observer.complete()
      });
      return () => sub.unsubscribe();
    });
  }

  take(count) {
    return new Observable((observer) => {
      let taken = 0;
      const sub = this.subscribe({
        next: (value) => {
          if (taken < count) {
            taken++;
            observer.next(value);
            if (taken === count) observer.complete();
          }
        },
        error: (err) => observer.error(err),
        complete: () => observer.complete()
      });
      return () => sub.unsubscribe();
    });
  }

  // Create from EventEmitter
  static fromEvent(emitter, eventName) {
    return new Observable((observer) => {
      const handler = (...args) => {
        observer.next(args.length === 1 ? args[0] : args);
      };

      emitter.on(eventName, handler);

      return () => {
        emitter.off(eventName, handler);
      };
    });
  }

  // Create from array
  static from(iterable) {
    return new Observable((observer) => {
      for (const item of iterable) {
        observer.next(item);
      }
      observer.complete();
    });
  }

  // Create interval
  static interval(ms) {
    return new Observable((observer) => {
      let count = 0;
      const id = setInterval(() => {
        observer.next(count++);
      }, ms);
      return () => clearInterval(id);
    });
  }
}

// Usage
const emitter = new EventEmitter();

const clickStream = Observable.fromEvent(emitter, 'click')
  .filter(e => e.button === 'left')
  .map(e => ({ x: e.x, y: e.y }))
  .take(5);

const sub = clickStream.subscribe({
  next: (pos) => console.log('Click at:', pos),
  complete: () => console.log('Completed after 5 clicks')
});

// Simulate clicks
emitter.emit('click', { button: 'left', x: 100, y: 200 });
emitter.emit('click', { button: 'right', x: 150, y: 250 });
emitter.emit('click', { button: 'left', x: 200, y: 300 });
```

## Real-World Applications

### HTTP Server with Events

```javascript
const EventEmitter = require('events');
const http = require('http');

class HttpServer extends EventEmitter {
  constructor(options = {}) {
    super();
    this.port = options.port || 3000;
    this.server = null;
    this.requestCount = 0;
    this.activeConnections = new Set();
  }

  start() {
    this.server = http.createServer((req, res) => {
      this.handleRequest(req, res);
    });

    this.server.on('connection', (socket) => {
      this.activeConnections.add(socket);
      this.emit('connection', {
        total: this.activeConnections.size,
        remote: socket.remoteAddress
      });

      socket.on('close', () => {
        this.activeConnections.delete(socket);
        this.emit('disconnect', {
          total: this.activeConnections.size
        });
      });
    });

    this.server.on('error', (err) => {
      this.emit('error', err);
    });

    return new Promise((resolve) => {
      this.server.listen(this.port, () => {
        this.emit('start', { port: this.port });
        resolve();
      });
    });
  }

  handleRequest(req, res) {
    const startTime = Date.now();
    this.requestCount++;

    const requestInfo = {
      id: this.requestCount,
      method: req.method,
      url: req.url,
      headers: req.headers
    };

    this.emit('request', requestInfo);

    // Collect body
    let body = '';
    req.on('data', chunk => body += chunk);

    req.on('end', () => {
      requestInfo.body = body;
      this.emit('requestComplete', requestInfo);
    });

    // Wrap response
    const originalEnd = res.end.bind(res);
    res.end = (...args) => {
      const duration = Date.now() - startTime;
      this.emit('response', {
        ...requestInfo,
        statusCode: res.statusCode,
        duration
      });
      return originalEnd(...args);
    };
  }

  async stop() {
    // Close all connections
    for (const socket of this.activeConnections) {
      socket.destroy();
    }

    return new Promise((resolve) => {
      this.server.close(() => {
        this.emit('stop');
        resolve();
      });
    });
  }
}

// Middleware-style handlers using events
class RequestLogger {
  attach(server) {
    server.on('request', (req) => {
      console.log(`--> ${req.method} ${req.url}`);
    });

    server.on('response', (res) => {
      console.log(`<-- ${res.statusCode} ${res.url} (${res.duration}ms)`);
    });
  }
}

class MetricsCollector {
  constructor() {
    this.metrics = {
      totalRequests: 0,
      totalDuration: 0,
      statusCodes: {}
    };
  }

  attach(server) {
    server.on('response', (res) => {
      this.metrics.totalRequests++;
      this.metrics.totalDuration += res.duration;

      const status = res.statusCode;
      this.metrics.statusCodes[status] =
        (this.metrics.statusCodes[status] || 0) + 1;
    });
  }

  getStats() {
    return {
      ...this.metrics,
      avgDuration: this.metrics.totalRequests > 0
        ? this.metrics.totalDuration / this.metrics.totalRequests
        : 0
    };
  }
}

// Usage
async function main() {
  const server = new HttpServer({ port: 3000 });
  const logger = new RequestLogger();
  const metrics = new MetricsCollector();

  logger.attach(server);
  metrics.attach(server);

  server.on('start', ({ port }) => {
    console.log(`Server started on port ${port}`);
  });

  server.on('connection', ({ total, remote }) => {
    console.log(`New connection from ${remote}. Total: ${total}`);
  });

  await server.start();

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nShutting down...');
    console.log('Final metrics:', metrics.getStats());
    await server.stop();
    process.exit(0);
  });
}

main();
```

### Database Connection Pool with Events

```javascript
const EventEmitter = require('events');

class ConnectionPool extends EventEmitter {
  constructor(options) {
    super();
    this.minConnections = options.min || 2;
    this.maxConnections = options.max || 10;
    this.acquireTimeout = options.acquireTimeout || 30000;
    this.idleTimeout = options.idleTimeout || 60000;

    this.pool = [];
    this.waiting = [];
    this.allConnections = new Set();

    this.createConnection = options.createConnection;
    this.validateConnection = options.validateConnection || (() => true);
  }

  async initialize() {
    this.emit('initializing', { min: this.minConnections });

    const promises = [];
    for (let i = 0; i < this.minConnections; i++) {
      promises.push(this.createNewConnection());
    }

    await Promise.all(promises);

    this.emit('ready', {
      connections: this.pool.length
    });

    // Start idle checker
    this.idleChecker = setInterval(() => {
      this.cleanupIdleConnections();
    }, this.idleTimeout / 2);
  }

  async createNewConnection() {
    if (this.allConnections.size >= this.maxConnections) {
      return null;
    }

    this.emit('creating');

    try {
      const conn = await this.createConnection();
      const wrapper = {
        connection: conn,
        createdAt: Date.now(),
        lastUsed: Date.now(),
        useCount: 0
      };

      this.allConnections.add(wrapper);
      this.pool.push(wrapper);

      this.emit('created', {
        total: this.allConnections.size
      });

      return wrapper;
    } catch (err) {
      this.emit('createError', err);
      throw err;
    }
  }

  async acquire() {
    const startTime = Date.now();

    this.emit('acquiring', {
      available: this.pool.length,
      waiting: this.waiting.length
    });

    // Try to get from pool
    while (this.pool.length > 0) {
      const wrapper = this.pool.pop();

      if (this.validateConnection(wrapper.connection)) {
        wrapper.lastUsed = Date.now();
        wrapper.useCount++;

        this.emit('acquired', {
          waitTime: Date.now() - startTime,
          useCount: wrapper.useCount
        });

        return wrapper;
      }

      // Connection invalid, remove it
      this.allConnections.delete(wrapper);
      this.emit('connectionInvalid');
    }

    // Try to create new connection
    if (this.allConnections.size < this.maxConnections) {
      const wrapper = await this.createNewConnection();
      if (wrapper) {
        wrapper.lastUsed = Date.now();
        wrapper.useCount++;

        this.emit('acquired', {
          waitTime: Date.now() - startTime,
          useCount: wrapper.useCount,
          newConnection: true
        });

        return wrapper;
      }
    }

    // Wait for available connection
    return new Promise((resolve, reject) => {
      const request = {
        resolve,
        reject,
        startTime
      };

      this.waiting.push(request);

      // Timeout handler
      const timeoutId = setTimeout(() => {
        const idx = this.waiting.indexOf(request);
        if (idx !== -1) {
          this.waiting.splice(idx, 1);
          this.emit('acquireTimeout', {
            waitTime: Date.now() - startTime
          });
          reject(new Error('Connection acquire timeout'));
        }
      }, this.acquireTimeout);

      request.timeoutId = timeoutId;
    });
  }

  release(wrapper) {
    wrapper.lastUsed = Date.now();

    // Check if anyone is waiting
    if (this.waiting.length > 0) {
      const request = this.waiting.shift();
      clearTimeout(request.timeoutId);

      wrapper.useCount++;

      this.emit('released', {
        toWaiting: true,
        waitTime: Date.now() - request.startTime
      });

      request.resolve(wrapper);
      return;
    }

    // Return to pool
    this.pool.push(wrapper);
    this.emit('released', {
      toPool: true,
      available: this.pool.length
    });
  }

  cleanupIdleConnections() {
    const now = Date.now();
    const toRemove = [];

    for (const wrapper of this.pool) {
      if (now - wrapper.lastUsed > this.idleTimeout) {
        if (this.allConnections.size > this.minConnections) {
          toRemove.push(wrapper);
        }
      }
    }

    for (const wrapper of toRemove) {
      const idx = this.pool.indexOf(wrapper);
      if (idx !== -1) {
        this.pool.splice(idx, 1);
        this.allConnections.delete(wrapper);
        this.emit('idleRemoved', {
          remaining: this.allConnections.size
        });
      }
    }
  }

  getStats() {
    return {
      total: this.allConnections.size,
      available: this.pool.length,
      waiting: this.waiting.length,
      max: this.maxConnections,
      min: this.minConnections
    };
  }

  async shutdown() {
    this.emit('shuttingDown');

    clearInterval(this.idleChecker);

    // Reject all waiting
    for (const request of this.waiting) {
      clearTimeout(request.timeoutId);
      request.reject(new Error('Pool shutting down'));
    }

    this.waiting = [];
    this.pool = [];
    this.allConnections.clear();

    this.emit('shutdown');
  }
}

// Usage
async function demo() {
  const pool = new ConnectionPool({
    min: 2,
    max: 5,
    acquireTimeout: 5000,
    idleTimeout: 30000,
    createConnection: async () => {
      // Simulate connection creation
      await new Promise(r => setTimeout(r, 100));
      return { id: Math.random().toString(36).substr(2, 9) };
    }
  });

  pool.on('ready', (info) => {
    console.log('Pool ready:', info);
  });

  pool.on('acquired', (info) => {
    console.log('Connection acquired:', info);
  });

  pool.on('released', (info) => {
    console.log('Connection released:', info);
  });

  await pool.initialize();

  // Use connections
  const conn1 = await pool.acquire();
  const conn2 = await pool.acquire();

  console.log('Stats:', pool.getStats());

  pool.release(conn1);
  pool.release(conn2);

  console.log('Final stats:', pool.getStats());
}

demo();
```

## Summary

Key concepts covered:
- EventEmitter is the foundation of Node.js event-driven architecture
- Events enable loose coupling between components
- Custom emitters extend EventEmitter or use composition
- Async event handlers require special patterns (emitAsync, emitParallel)
- Memory leaks can occur without proper listener management
- Advanced patterns include event sourcing, pub/sub, and observables
- Real-world applications combine events with streams and networking

Best practices:
1. Always handle the 'error' event
2. Remove listeners when they are no longer needed
3. Use once() for one-time events
4. Set appropriate maxListeners to detect leaks
5. Consider async patterns for async handlers
6. Use namespacing for complex applications
7. Implement proper cleanup in component lifecycles

## Questions to Consider

1. When would you choose events over callbacks or promises?
2. How would you implement event replay for debugging?
3. What strategies prevent memory leaks in long-running applications?
4. How do events compare to message queues for system communication?
5. When is the pub/sub pattern more appropriate than direct events?
