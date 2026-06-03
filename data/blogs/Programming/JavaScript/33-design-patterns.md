---
title: "Part 33: Design Patterns"
description: "Implementing classic design patterns in JavaScript: Singleton, Factory, Observer, Module, and more"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "design-patterns", "singleton", "factory", "observer", "architecture"]
difficulty: "Advanced"
readtime: "35"
---

# Part 33: Design Patterns

## Proven Solutions to Common Problems

---

## What Are Design Patterns?

Design patterns are reusable solutions to common software design problems. They're templates that can be applied in many situations to write more maintainable, flexible code.

```
Pattern Categories:

┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│   Creational    │  │   Structural    │  │   Behavioral    │
├─────────────────┤  ├─────────────────┤  ├─────────────────┤
│ Singleton       │  │ Adapter         │  │ Observer        │
│ Factory         │  │ Decorator       │  │ Strategy        │
│ Builder         │  │ Facade          │  │ Command         │
│ Prototype       │  │ Proxy           │  │ Iterator        │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

---

## Creational Patterns

### Singleton

Ensures a class has only one instance and provides global access to it.

```javascript
// Class-based Singleton
class Database {
    constructor() {
        if (Database.instance) {
            return Database.instance;
        }
        this.connection = null;
        Database.instance = this;
    }

    connect(url) {
        if (!this.connection) {
            this.connection = { url, connected: true };
            console.log('Connected to:', url);
        }
        return this.connection;
    }

    query(sql) {
        if (!this.connection) throw new Error('Not connected');
        console.log('Executing:', sql);
    }
}

const db1 = new Database();
const db2 = new Database();
console.log(db1 === db2);  // true

// Module-based Singleton (simpler)
const database = (() => {
    let connection = null;

    return {
        connect(url) {
            if (!connection) {
                connection = { url, connected: true };
                console.log('Connected to:', url);
            }
            return connection;
        },
        query(sql) {
            if (!connection) throw new Error('Not connected');
            console.log('Executing:', sql);
        }
    };
})();

// ES Module Singleton (simplest)
// database.js
let connection = null;

export function connect(url) {
    if (!connection) {
        connection = { url, connected: true };
    }
    return connection;
}

export function query(sql) {
    if (!connection) throw new Error('Not connected');
    return sql;
}
// Module is evaluated once, exports are shared
```

### Factory

Creates objects without exposing creation logic.

```javascript
// Simple Factory
class Car {
    constructor(type) {
        this.type = type;
    }
}

class Truck {
    constructor(type) {
        this.type = type;
    }
}

class VehicleFactory {
    createVehicle(type) {
        switch (type) {
            case 'car':
                return new Car(type);
            case 'truck':
                return new Truck(type);
            default:
                throw new Error(`Unknown vehicle type: ${type}`);
        }
    }
}

const factory = new VehicleFactory();
const car = factory.createVehicle('car');
const truck = factory.createVehicle('truck');

// Factory Function (more JavaScripty)
function createUser(type) {
    const baseUser = {
        created: new Date(),
        isActive: true
    };

    const types = {
        admin: {
            ...baseUser,
            role: 'admin',
            permissions: ['read', 'write', 'delete', 'admin']
        },
        editor: {
            ...baseUser,
            role: 'editor',
            permissions: ['read', 'write']
        },
        viewer: {
            ...baseUser,
            role: 'viewer',
            permissions: ['read']
        }
    };

    return types[type] || types.viewer;
}

const admin = createUser('admin');
const editor = createUser('editor');

// Abstract Factory
const UIFactory = {
    windows: {
        createButton: () => ({ render: () => 'Windows Button' }),
        createCheckbox: () => ({ render: () => 'Windows Checkbox' })
    },
    mac: {
        createButton: () => ({ render: () => 'Mac Button' }),
        createCheckbox: () => ({ render: () => 'Mac Checkbox' })
    }
};

function createUI(os) {
    const factory = UIFactory[os];
    return {
        button: factory.createButton(),
        checkbox: factory.createCheckbox()
    };
}
```

### Builder

Constructs complex objects step by step.

```javascript
class QueryBuilder {
    constructor() {
        this.query = {
            select: '*',
            from: '',
            where: [],
            orderBy: null,
            limit: null
        };
    }

    select(fields) {
        this.query.select = Array.isArray(fields) ? fields.join(', ') : fields;
        return this;
    }

    from(table) {
        this.query.from = table;
        return this;
    }

    where(condition) {
        this.query.where.push(condition);
        return this;
    }

    orderBy(field, direction = 'ASC') {
        this.query.orderBy = `${field} ${direction}`;
        return this;
    }

    limit(count) {
        this.query.limit = count;
        return this;
    }

    build() {
        let sql = `SELECT ${this.query.select} FROM ${this.query.from}`;

        if (this.query.where.length) {
            sql += ` WHERE ${this.query.where.join(' AND ')}`;
        }

        if (this.query.orderBy) {
            sql += ` ORDER BY ${this.query.orderBy}`;
        }

        if (this.query.limit) {
            sql += ` LIMIT ${this.query.limit}`;
        }

        return sql;
    }
}

// Usage with chaining
const query = new QueryBuilder()
    .select(['name', 'email', 'age'])
    .from('users')
    .where('age > 18')
    .where('active = true')
    .orderBy('name')
    .limit(10)
    .build();

console.log(query);
// SELECT name, email, age FROM users WHERE age > 18 AND active = true ORDER BY name ASC LIMIT 10
```

---

## Structural Patterns

### Module Pattern

Encapsulates code and exposes a public API.

```javascript
// IIFE Module
const Calculator = (function() {
    // Private
    let result = 0;

    function validateNumber(n) {
        if (typeof n !== 'number') {
            throw new Error('Invalid number');
        }
    }

    // Public API
    return {
        add(n) {
            validateNumber(n);
            result += n;
            return this;
        },
        subtract(n) {
            validateNumber(n);
            result -= n;
            return this;
        },
        multiply(n) {
            validateNumber(n);
            result *= n;
            return this;
        },
        getResult() {
            return result;
        },
        reset() {
            result = 0;
            return this;
        }
    };
})();

Calculator.add(10).multiply(2).subtract(5);
console.log(Calculator.getResult());  // 15

// Revealing Module Pattern
const UserService = (function() {
    const users = [];

    function findById(id) {
        return users.find(u => u.id === id);
    }

    function add(user) {
        users.push(user);
        return user;
    }

    function remove(id) {
        const index = users.findIndex(u => u.id === id);
        if (index > -1) {
            return users.splice(index, 1)[0];
        }
        return null;
    }

    function getAll() {
        return [...users];
    }

    // Reveal public methods
    return {
        find: findById,
        add,
        remove,
        getAll
    };
})();
```

### Decorator Pattern

Adds behavior to objects dynamically.

```javascript
// Function decorator
function withLogging(fn) {
    return function(...args) {
        console.log(`Calling ${fn.name} with:`, args);
        const result = fn.apply(this, args);
        console.log(`${fn.name} returned:`, result);
        return result;
    };
}

function add(a, b) {
    return a + b;
}

const loggedAdd = withLogging(add);
loggedAdd(2, 3);
// Calling add with: [2, 3]
// add returned: 5

// Class decorator (conceptual - using composition)
class Coffee {
    cost() { return 5; }
    description() { return 'Coffee'; }
}

class MilkDecorator {
    constructor(coffee) {
        this.coffee = coffee;
    }
    cost() { return this.coffee.cost() + 1; }
    description() { return `${this.coffee.description()} + Milk`; }
}

class SugarDecorator {
    constructor(coffee) {
        this.coffee = coffee;
    }
    cost() { return this.coffee.cost() + 0.5; }
    description() { return `${this.coffee.description()} + Sugar`; }
}

let order = new Coffee();
order = new MilkDecorator(order);
order = new SugarDecorator(order);
console.log(order.description());  // Coffee + Milk + Sugar
console.log(order.cost());         // 6.5

// Modern decorator syntax (Stage 3 proposal)
function logged(target, name, descriptor) {
    const original = descriptor.value;
    descriptor.value = function(...args) {
        console.log(`Calling ${name}`);
        return original.apply(this, args);
    };
    return descriptor;
}
```

### Facade Pattern

Provides a simplified interface to a complex system.

```javascript
// Complex subsystems
class CPU {
    freeze() { console.log('CPU frozen'); }
    jump(address) { console.log(`Jump to ${address}`); }
    execute() { console.log('CPU executing'); }
}

class Memory {
    load(address, data) {
        console.log(`Loading ${data} at ${address}`);
    }
}

class HardDrive {
    read(sector, size) {
        console.log(`Reading ${size} from sector ${sector}`);
        return 'boot data';
    }
}

// Facade
class ComputerFacade {
    constructor() {
        this.cpu = new CPU();
        this.memory = new Memory();
        this.hardDrive = new HardDrive();
    }

    start() {
        this.cpu.freeze();
        const bootData = this.hardDrive.read(0, 1024);
        this.memory.load(0, bootData);
        this.cpu.jump(0);
        this.cpu.execute();
        console.log('Computer started!');
    }
}

// Simple interface
const computer = new ComputerFacade();
computer.start();

// API Facade example
class APIFacade {
    constructor(baseUrl) {
        this.baseUrl = baseUrl;
    }

    async get(endpoint) {
        const response = await fetch(`${this.baseUrl}${endpoint}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    }

    async post(endpoint, data) {
        const response = await fetch(`${this.baseUrl}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    }

    async getUser(id) {
        return this.get(`/users/${id}`);
    }

    async createUser(data) {
        return this.post('/users', data);
    }
}
```

### Proxy Pattern

Controls access to an object.

```javascript
// Logging proxy
function createLoggingProxy(target) {
    return new Proxy(target, {
        get(obj, prop) {
            console.log(`Getting ${prop}`);
            return obj[prop];
        },
        set(obj, prop, value) {
            console.log(`Setting ${prop} = ${value}`);
            obj[prop] = value;
            return true;
        }
    });
}

const user = createLoggingProxy({ name: 'Alice', age: 30 });
user.name;      // Getting name
user.age = 31;  // Setting age = 31

// Validation proxy
function createValidatedObject(validations) {
    return new Proxy({}, {
        set(obj, prop, value) {
            if (validations[prop]) {
                if (!validations[prop](value)) {
                    throw new Error(`Invalid value for ${prop}`);
                }
            }
            obj[prop] = value;
            return true;
        }
    });
}

const person = createValidatedObject({
    age: (v) => typeof v === 'number' && v >= 0 && v <= 150,
    email: (v) => typeof v === 'string' && v.includes('@')
});

person.age = 25;      // OK
person.email = 'a@b'; // OK
// person.age = -5;   // Error: Invalid value for age

// Lazy loading proxy
function createLazyLoader(loader) {
    let data = null;
    let loaded = false;

    return new Proxy({}, {
        get(obj, prop) {
            if (!loaded) {
                data = loader();
                loaded = true;
            }
            return data[prop];
        }
    });
}
```

---

## Behavioral Patterns

### Observer Pattern

Defines a subscription mechanism to notify objects about events.

```javascript
class EventEmitter {
    constructor() {
        this.events = {};
    }

    on(event, listener) {
        if (!this.events[event]) {
            this.events[event] = [];
        }
        this.events[event].push(listener);
        return () => this.off(event, listener);
    }

    off(event, listener) {
        if (!this.events[event]) return;
        this.events[event] = this.events[event].filter(l => l !== listener);
    }

    emit(event, ...args) {
        if (!this.events[event]) return;
        this.events[event].forEach(listener => listener(...args));
    }

    once(event, listener) {
        const wrapper = (...args) => {
            listener(...args);
            this.off(event, wrapper);
        };
        return this.on(event, wrapper);
    }
}

// Usage
const emitter = new EventEmitter();

const unsubscribe = emitter.on('userLoggedIn', (user) => {
    console.log(`Welcome, ${user.name}!`);
});

emitter.on('userLoggedIn', (user) => {
    console.log(`Logging login for ${user.id}`);
});

emitter.emit('userLoggedIn', { id: 1, name: 'Alice' });
// Welcome, Alice!
// Logging login for 1

unsubscribe();  // Remove first listener

// Observable pattern
class Observable {
    constructor(initialValue) {
        this._value = initialValue;
        this._subscribers = [];
    }

    get value() {
        return this._value;
    }

    set value(newValue) {
        if (this._value !== newValue) {
            this._value = newValue;
            this._notify();
        }
    }

    subscribe(callback) {
        this._subscribers.push(callback);
        return () => {
            this._subscribers = this._subscribers.filter(cb => cb !== callback);
        };
    }

    _notify() {
        this._subscribers.forEach(cb => cb(this._value));
    }
}

const count = new Observable(0);
count.subscribe(value => console.log('Count:', value));
count.value = 1;  // Count: 1
count.value = 2;  // Count: 2
```

### Strategy Pattern

Defines a family of algorithms and makes them interchangeable.

```javascript
// Payment strategies
const paymentStrategies = {
    creditCard: {
        pay(amount) {
            console.log(`Paying $${amount} with credit card`);
            return { success: true, method: 'creditCard' };
        }
    },
    paypal: {
        pay(amount) {
            console.log(`Paying $${amount} with PayPal`);
            return { success: true, method: 'paypal' };
        }
    },
    crypto: {
        pay(amount) {
            console.log(`Paying $${amount} with cryptocurrency`);
            return { success: true, method: 'crypto' };
        }
    }
};

class ShoppingCart {
    constructor() {
        this.items = [];
        this.paymentStrategy = null;
    }

    addItem(item) {
        this.items.push(item);
    }

    setPaymentStrategy(strategy) {
        this.paymentStrategy = strategy;
    }

    checkout() {
        const total = this.items.reduce((sum, item) => sum + item.price, 0);
        if (!this.paymentStrategy) {
            throw new Error('No payment method selected');
        }
        return this.paymentStrategy.pay(total);
    }
}

const cart = new ShoppingCart();
cart.addItem({ name: 'Book', price: 20 });
cart.addItem({ name: 'Pen', price: 5 });
cart.setPaymentStrategy(paymentStrategies.paypal);
cart.checkout();  // Paying $25 with PayPal

// Validation strategies
const validators = {
    required: (value) => value != null && value !== '',
    email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    minLength: (min) => (value) => value.length >= min,
    maxLength: (max) => (value) => value.length <= max
};

function validate(value, rules) {
    return rules.every(rule => rule(value));
}

const isValidEmail = validate('test@example.com', [
    validators.required,
    validators.email,
    validators.maxLength(50)
]);
```

### Command Pattern

Encapsulates a request as an object.

```javascript
class Command {
    execute() { throw new Error('Must implement execute'); }
    undo() { throw new Error('Must implement undo'); }
}

class AddTextCommand extends Command {
    constructor(editor, text) {
        super();
        this.editor = editor;
        this.text = text;
    }

    execute() {
        this.editor.content += this.text;
    }

    undo() {
        this.editor.content = this.editor.content.slice(0, -this.text.length);
    }
}

class DeleteTextCommand extends Command {
    constructor(editor, count) {
        super();
        this.editor = editor;
        this.count = count;
        this.deletedText = '';
    }

    execute() {
        this.deletedText = this.editor.content.slice(-this.count);
        this.editor.content = this.editor.content.slice(0, -this.count);
    }

    undo() {
        this.editor.content += this.deletedText;
    }
}

class TextEditor {
    constructor() {
        this.content = '';
        this.history = [];
        this.redoStack = [];
    }

    executeCommand(command) {
        command.execute();
        this.history.push(command);
        this.redoStack = [];
    }

    undo() {
        const command = this.history.pop();
        if (command) {
            command.undo();
            this.redoStack.push(command);
        }
    }

    redo() {
        const command = this.redoStack.pop();
        if (command) {
            command.execute();
            this.history.push(command);
        }
    }
}

const editor = new TextEditor();
editor.executeCommand(new AddTextCommand(editor, 'Hello'));
editor.executeCommand(new AddTextCommand(editor, ' World'));
console.log(editor.content);  // 'Hello World'

editor.undo();
console.log(editor.content);  // 'Hello'

editor.redo();
console.log(editor.content);  // 'Hello World'
```

---

## Modern JavaScript Patterns

### Middleware Pattern

```javascript
class Pipeline {
    constructor() {
        this.middlewares = [];
    }

    use(fn) {
        this.middlewares.push(fn);
        return this;
    }

    async execute(context) {
        const dispatch = async (index) => {
            if (index >= this.middlewares.length) return;

            const middleware = this.middlewares[index];
            await middleware(context, () => dispatch(index + 1));
        };

        await dispatch(0);
        return context;
    }
}

// Usage
const pipeline = new Pipeline()
    .use(async (ctx, next) => {
        console.log('Start');
        ctx.startTime = Date.now();
        await next();
        console.log(`Duration: ${Date.now() - ctx.startTime}ms`);
    })
    .use(async (ctx, next) => {
        ctx.user = await fetchUser(ctx.userId);
        await next();
    })
    .use(async (ctx, next) => {
        ctx.result = process(ctx.user);
        await next();
    });

await pipeline.execute({ userId: 1 });
```

### Repository Pattern

```javascript
class UserRepository {
    constructor(database) {
        this.db = database;
    }

    async findById(id) {
        return this.db.query('SELECT * FROM users WHERE id = ?', [id]);
    }

    async findByEmail(email) {
        return this.db.query('SELECT * FROM users WHERE email = ?', [email]);
    }

    async create(user) {
        const result = await this.db.query(
            'INSERT INTO users (name, email) VALUES (?, ?)',
            [user.name, user.email]
        );
        return { id: result.insertId, ...user };
    }

    async update(id, data) {
        await this.db.query(
            'UPDATE users SET name = ?, email = ? WHERE id = ?',
            [data.name, data.email, id]
        );
        return this.findById(id);
    }

    async delete(id) {
        await this.db.query('DELETE FROM users WHERE id = ?', [id]);
    }

    async findAll(options = {}) {
        const { limit = 10, offset = 0 } = options;
        return this.db.query(
            'SELECT * FROM users LIMIT ? OFFSET ?',
            [limit, offset]
        );
    }
}
```

---

## Summary

Creational patterns:
- **Singleton**: Single instance, global access
- **Factory**: Create objects without exposing creation logic
- **Builder**: Construct complex objects step by step

Structural patterns:
- **Module**: Encapsulate code, expose public API
- **Decorator**: Add behavior dynamically
- **Facade**: Simplified interface to complex systems
- **Proxy**: Control access to objects

Behavioral patterns:
- **Observer**: Subscription/notification mechanism
- **Strategy**: Interchangeable algorithms
- **Command**: Encapsulate requests, enable undo/redo

---

## Questions to Think About

1. **When should you use the Singleton pattern?**

Use sparingly - only when exactly one instance makes sense (database connections, configuration). Overuse leads to global state and testing difficulties. Consider dependency injection instead.

2. **What's the difference between Decorator and Proxy?**

Decorator adds functionality; Proxy controls access. Decorator changes what an object does; Proxy intercepts operations on the object. Both wrap objects but for different purposes.

3. **Why is the Observer pattern so common in JavaScript?**

JavaScript is event-driven. The DOM uses observers (event listeners), Node.js is built on events, and reactive frameworks (Vue, RxJS) are fundamentally observer-based.

4. **When should you use Strategy vs simple conditionals?**

Use Strategy when: behaviors are complex, you need to switch at runtime, you want to add new behaviors without changing existing code, or you want to test strategies independently.

5. **How do design patterns relate to SOLID principles?**

Patterns often implement SOLID: Factory = Dependency Inversion, Strategy = Open/Closed, Observer = Single Responsibility. Patterns are concrete implementations of abstract principles.

---

*Next: Part 34 - Functional Programming, where we explore pure functions, immutability, and composition.*
