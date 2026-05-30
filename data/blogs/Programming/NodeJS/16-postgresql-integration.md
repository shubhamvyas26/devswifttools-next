---
title: "Part 16: PostgreSQL Integration"
description: "Connect Node.js to PostgreSQL with node-postgres, master query building, transactions, connection pooling, and production patterns"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "postgresql", "database", "sql", "transactions", "pooling"]
difficulty: "Intermediate"
readtime: "28"
---

# Part 16: PostgreSQL Integration

PostgreSQL is a powerful, open-source relational database. This guide covers connecting Node.js to PostgreSQL, query building, transactions, connection pooling, and advanced patterns for production applications.

## Table of Contents
1. PostgreSQL Fundamentals
2. Connecting with node-postgres
3. Query Building and Execution
4. Transactions and Concurrency
5. Connection Pooling
6. Migrations and Schema Management
7. Advanced Patterns
8. Performance Optimization

## PostgreSQL Fundamentals

### Why PostgreSQL

```
PostgreSQL Features:

+------------------+----------------------------------------+
| Feature          | Description                            |
+------------------+----------------------------------------+
| ACID Compliant   | Full transaction support               |
| JSON/JSONB       | Native JSON storage and querying       |
| Full-Text Search | Built-in search capabilities           |
| Extensions       | PostGIS, pg_trgm, uuid-ossp, etc.      |
| Partitioning     | Table partitioning for large datasets  |
| Replication      | Streaming and logical replication      |
| CTEs             | Common Table Expressions               |
| Window Functions | Advanced analytical queries            |
+------------------+----------------------------------------+
```

### Database Setup

```sql
-- Create database
CREATE DATABASE myapp;

-- Create user
CREATE USER myapp_user WITH ENCRYPTED PASSWORD 'secure_password';

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE myapp TO myapp_user;

-- Connect to database
\c myapp

-- Create tables
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(20) DEFAULT 'user',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE posts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    content TEXT,
    status VARCHAR(20) DEFAULT 'draft',
    tags TEXT[],
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_posts_user_id ON posts(user_id);
CREATE INDEX idx_posts_status ON posts(status);
CREATE INDEX idx_posts_tags ON posts USING GIN(tags);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER posts_updated_at
    BEFORE UPDATE ON posts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

## Connecting with node-postgres

### Basic Connection

```javascript
const { Client, Pool } = require('pg');

// Single client connection
async function connectWithClient() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    database: 'myapp',
    user: 'myapp_user',
    password: 'secure_password'
  });

  try {
    await client.connect();
    console.log('Connected to PostgreSQL');

    const result = await client.query('SELECT NOW()');
    console.log('Current time:', result.rows[0].now);

  } finally {
    await client.end();
  }
}

// Connection with URL
async function connectWithURL() {
  const client = new Client({
    connectionString: 'postgresql://myapp_user:secure_password@localhost:5432/myapp'
  });

  await client.connect();
  return client;
}

// SSL connection
async function connectWithSSL() {
  const client = new Client({
    host: 'db.example.com',
    port: 5432,
    database: 'myapp',
    user: 'myapp_user',
    password: 'secure_password',
    ssl: {
      rejectUnauthorized: true,
      ca: fs.readFileSync('/path/to/ca-certificate.crt').toString()
    }
  });

  await client.connect();
  return client;
}
```

### Connection Pool

```javascript
const { Pool } = require('pg');

class Database {
  constructor(config) {
    this.pool = new Pool({
      host: config.host || 'localhost',
      port: config.port || 5432,
      database: config.database,
      user: config.user,
      password: config.password,

      // Pool configuration
      min: config.minConnections || 2,
      max: config.maxConnections || 10,
      idleTimeoutMillis: config.idleTimeout || 30000,
      connectionTimeoutMillis: config.connectionTimeout || 10000,
      maxUses: config.maxUses || 7500 // Close after N uses

    });

    // Pool events
    this.pool.on('connect', (client) => {
      console.log('New client connected to pool');
    });

    this.pool.on('acquire', (client) => {
      console.log('Client acquired from pool');
    });

    this.pool.on('release', (client) => {
      console.log('Client released to pool');
    });

    this.pool.on('remove', (client) => {
      console.log('Client removed from pool');
    });

    this.pool.on('error', (err, client) => {
      console.error('Unexpected error on idle client:', err);
    });
  }

  // Execute query using pool
  async query(text, params) {
    const start = Date.now();

    try {
      const result = await this.pool.query(text, params);
      const duration = Date.now() - start;

      console.log('Query executed', {
        text: text.substring(0, 100),
        duration,
        rows: result.rowCount
      });

      return result;
    } catch (err) {
      console.error('Query error:', {
        text: text.substring(0, 100),
        error: err.message
      });
      throw err;
    }
  }

  // Get client for transaction
  async getClient() {
    const client = await this.pool.connect();

    // Monkey patch to track release
    const originalRelease = client.release.bind(client);
    let released = false;

    client.release = () => {
      if (released) {
        console.warn('Client already released');
        return;
      }
      released = true;
      originalRelease();
    };

    return client;
  }

  // Pool statistics
  getStats() {
    return {
      totalCount: this.pool.totalCount,
      idleCount: this.pool.idleCount,
      waitingCount: this.pool.waitingCount
    };
  }

  // Health check
  async healthCheck() {
    try {
      const result = await this.query('SELECT 1 as health');
      return { healthy: true, result: result.rows[0] };
    } catch (err) {
      return { healthy: false, error: err.message };
    }
  }

  // Close pool
  async close() {
    await this.pool.end();
    console.log('Database pool closed');
  }
}

// Singleton instance
let db = null;

function getDatabase() {
  if (!db) {
    db = new Database({
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      maxConnections: 20
    });
  }
  return db;
}

module.exports = { Database, getDatabase };
```

## Query Building and Execution

### Basic Queries

```javascript
const db = getDatabase();

// SELECT queries
async function getUsers() {
  const result = await db.query('SELECT * FROM users ORDER BY created_at DESC');
  return result.rows;
}

async function getUserById(id) {
  const result = await db.query(
    'SELECT * FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0];
}

async function getUserByEmail(email) {
  const result = await db.query(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0];
}

// INSERT queries
async function createUser(data) {
  const result = await db.query(
    `INSERT INTO users (email, password_hash, name, role, metadata)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [data.email, data.passwordHash, data.name, data.role || 'user', data.metadata || {}]
  );
  return result.rows[0];
}

// UPDATE queries
async function updateUser(id, data) {
  const result = await db.query(
    `UPDATE users
     SET name = COALESCE($2, name),
         role = COALESCE($3, role),
         metadata = COALESCE($4, metadata)
     WHERE id = $1
     RETURNING *`,
    [id, data.name, data.role, data.metadata]
  );
  return result.rows[0];
}

// DELETE queries
async function deleteUser(id) {
  const result = await db.query(
    'DELETE FROM users WHERE id = $1 RETURNING id',
    [id]
  );
  return result.rowCount > 0;
}

// Upsert (INSERT ... ON CONFLICT)
async function upsertUser(email, data) {
  const result = await db.query(
    `INSERT INTO users (email, password_hash, name)
     VALUES ($1, $2, $3)
     ON CONFLICT (email)
     DO UPDATE SET
       name = EXCLUDED.name,
       updated_at = NOW()
     RETURNING *`,
    [email, data.passwordHash, data.name]
  );
  return result.rows[0];
}
```

### Dynamic Query Builder

```javascript
class QueryBuilder {
  constructor(table) {
    this.table = table;
    this.selectColumns = ['*'];
    this.whereClauses = [];
    this.whereParams = [];
    this.orderByClause = null;
    this.limitValue = null;
    this.offsetValue = null;
    this.joinClauses = [];
  }

  select(...columns) {
    this.selectColumns = columns.length > 0 ? columns : ['*'];
    return this;
  }

  where(column, operator, value) {
    const paramIndex = this.whereParams.length + 1;
    this.whereClauses.push(`${column} ${operator} $${paramIndex}`);
    this.whereParams.push(value);
    return this;
  }

  whereIn(column, values) {
    const startIndex = this.whereParams.length + 1;
    const placeholders = values.map((_, i) => `$${startIndex + i}`).join(', ');
    this.whereClauses.push(`${column} IN (${placeholders})`);
    this.whereParams.push(...values);
    return this;
  }

  whereNull(column) {
    this.whereClauses.push(`${column} IS NULL`);
    return this;
  }

  whereNotNull(column) {
    this.whereClauses.push(`${column} IS NOT NULL`);
    return this;
  }

  whereBetween(column, min, max) {
    const startIndex = this.whereParams.length + 1;
    this.whereClauses.push(`${column} BETWEEN $${startIndex} AND $${startIndex + 1}`);
    this.whereParams.push(min, max);
    return this;
  }

  whereLike(column, pattern) {
    const paramIndex = this.whereParams.length + 1;
    this.whereClauses.push(`${column} ILIKE $${paramIndex}`);
    this.whereParams.push(pattern);
    return this;
  }

  whereJson(column, path, value) {
    const paramIndex = this.whereParams.length + 1;
    this.whereClauses.push(`${column}->>'${path}' = $${paramIndex}`);
    this.whereParams.push(value);
    return this;
  }

  join(table, column1, operator, column2) {
    this.joinClauses.push(`JOIN ${table} ON ${column1} ${operator} ${column2}`);
    return this;
  }

  leftJoin(table, column1, operator, column2) {
    this.joinClauses.push(`LEFT JOIN ${table} ON ${column1} ${operator} ${column2}`);
    return this;
  }

  orderBy(column, direction = 'ASC') {
    this.orderByClause = `ORDER BY ${column} ${direction}`;
    return this;
  }

  limit(value) {
    this.limitValue = value;
    return this;
  }

  offset(value) {
    this.offsetValue = value;
    return this;
  }

  buildSelect() {
    let query = `SELECT ${this.selectColumns.join(', ')} FROM ${this.table}`;

    if (this.joinClauses.length > 0) {
      query += ' ' + this.joinClauses.join(' ');
    }

    if (this.whereClauses.length > 0) {
      query += ' WHERE ' + this.whereClauses.join(' AND ');
    }

    if (this.orderByClause) {
      query += ' ' + this.orderByClause;
    }

    if (this.limitValue !== null) {
      query += ` LIMIT ${this.limitValue}`;
    }

    if (this.offsetValue !== null) {
      query += ` OFFSET ${this.offsetValue}`;
    }

    return { text: query, params: this.whereParams };
  }

  async get(db) {
    const { text, params } = this.buildSelect();
    const result = await db.query(text, params);
    return result.rows;
  }

  async first(db) {
    this.limit(1);
    const rows = await this.get(db);
    return rows[0];
  }

  async count(db) {
    const originalSelect = this.selectColumns;
    this.selectColumns = ['COUNT(*) as count'];

    const { text, params } = this.buildSelect();
    const result = await db.query(text, params);

    this.selectColumns = originalSelect;
    return parseInt(result.rows[0].count);
  }

  // Static factory
  static table(name) {
    return new QueryBuilder(name);
  }
}

// Usage
async function queryBuilderExamples() {
  const db = getDatabase();

  // Simple query
  const users = await QueryBuilder.table('users')
    .select('id', 'name', 'email')
    .where('role', '=', 'admin')
    .orderBy('created_at', 'DESC')
    .limit(10)
    .get(db);

  // Complex query
  const posts = await QueryBuilder.table('posts')
    .select('posts.*', 'users.name as author_name')
    .leftJoin('users', 'posts.user_id', '=', 'users.id')
    .where('posts.status', '=', 'published')
    .whereNotNull('posts.published_at')
    .orderBy('posts.published_at', 'DESC')
    .limit(20)
    .offset(0)
    .get(db);

  // Count
  const count = await QueryBuilder.table('posts')
    .where('status', '=', 'published')
    .count(db);

  console.log('Published posts:', count);
}
```

### Prepared Statements

```javascript
class PreparedStatements {
  constructor(db) {
    this.db = db;
    this.statements = new Map();
  }

  async prepare(name, text) {
    if (this.statements.has(name)) {
      return;
    }

    // PostgreSQL prepares statements automatically
    // We just store the query text
    this.statements.set(name, text);
  }

  async execute(name, params = []) {
    const text = this.statements.get(name);
    if (!text) {
      throw new Error(`Prepared statement '${name}' not found`);
    }

    return this.db.query({
      name,
      text,
      values: params
    });
  }

  // Pre-define common statements
  async init() {
    await this.prepare('getUserById',
      'SELECT * FROM users WHERE id = $1'
    );

    await this.prepare('getUserByEmail',
      'SELECT * FROM users WHERE email = $1'
    );

    await this.prepare('createUser',
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING *`
    );

    await this.prepare('updateUser',
      `UPDATE users SET name = $2, role = $3, updated_at = NOW()
       WHERE id = $1
       RETURNING *`
    );

    await this.prepare('deleteUser',
      'DELETE FROM users WHERE id = $1'
    );
  }
}

// Usage
const statements = new PreparedStatements(db);
await statements.init();

const user = await statements.execute('getUserByEmail', ['john@example.com']);
```

## Transactions and Concurrency

### Basic Transactions

```javascript
async function transferFunds(fromAccountId, toAccountId, amount) {
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    // Deduct from source account
    const deductResult = await client.query(
      `UPDATE accounts
       SET balance = balance - $2
       WHERE id = $1 AND balance >= $2
       RETURNING balance`,
      [fromAccountId, amount]
    );

    if (deductResult.rowCount === 0) {
      throw new Error('Insufficient funds');
    }

    // Add to destination account
    await client.query(
      `UPDATE accounts
       SET balance = balance + $2
       WHERE id = $1`,
      [toAccountId, amount]
    );

    // Record transaction
    await client.query(
      `INSERT INTO transactions (from_account, to_account, amount, type)
       VALUES ($1, $2, $3, 'transfer')`,
      [fromAccountId, toAccountId, amount]
    );

    await client.query('COMMIT');

    return { success: true, newBalance: deductResult.rows[0].balance };

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

### Transaction Helper

```javascript
class TransactionManager {
  constructor(db) {
    this.db = db;
  }

  async run(callback) {
    const client = await this.db.getClient();

    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // With isolation level
  async runWithIsolation(isolationLevel, callback) {
    const client = await this.db.getClient();

    try {
      await client.query(`BEGIN ISOLATION LEVEL ${isolationLevel}`);
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // Serializable transaction with retry
  async runSerializable(callback, maxRetries = 3) {
    let retries = 0;

    while (retries < maxRetries) {
      try {
        return await this.runWithIsolation('SERIALIZABLE', callback);
      } catch (err) {
        // Serialization failure - retry
        if (err.code === '40001') {
          retries++;
          if (retries >= maxRetries) {
            throw new Error('Transaction failed after max retries');
          }
          // Exponential backoff
          await new Promise(r => setTimeout(r, Math.pow(2, retries) * 100));
          continue;
        }
        throw err;
      }
    }
  }

  // Savepoints
  async runWithSavepoints(callback) {
    const client = await this.db.getClient();

    try {
      await client.query('BEGIN');

      const savepoint = async (name, fn) => {
        await client.query(`SAVEPOINT ${name}`);
        try {
          return await fn();
        } catch (err) {
          await client.query(`ROLLBACK TO SAVEPOINT ${name}`);
          throw err;
        }
      };

      const result = await callback(client, savepoint);
      await client.query('COMMIT');
      return result;

    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

// Usage
const txManager = new TransactionManager(db);

// Simple transaction
await txManager.run(async (client) => {
  await client.query('INSERT INTO orders (user_id, total) VALUES ($1, $2)', [1, 100]);
  await client.query('INSERT INTO order_items (order_id, product_id, quantity) VALUES ($1, $2, $3)', [1, 5, 2]);
  return { orderId: 1 };
});

// With savepoints
await txManager.runWithSavepoints(async (client, savepoint) => {
  await client.query('INSERT INTO users (email, name) VALUES ($1, $2)', ['test@example.com', 'Test']);

  try {
    await savepoint('optional_operation', async () => {
      await client.query('INSERT INTO notifications (user_id, message) VALUES ($1, $2)', [1, 'Welcome']);
    });
  } catch (err) {
    console.log('Optional operation failed, continuing');
  }

  return { success: true };
});
```

### Row-Level Locking

```javascript
// SELECT FOR UPDATE - exclusive lock
async function processOrder(orderId) {
  return txManager.run(async (client) => {
    // Lock the order row
    const orderResult = await client.query(
      `SELECT * FROM orders
       WHERE id = $1 AND status = 'pending'
       FOR UPDATE`,
      [orderId]
    );

    if (orderResult.rowCount === 0) {
      throw new Error('Order not found or already processed');
    }

    const order = orderResult.rows[0];

    // Process the order...

    // Update status
    await client.query(
      `UPDATE orders SET status = 'processed' WHERE id = $1`,
      [orderId]
    );

    return order;
  });
}

// SELECT FOR UPDATE SKIP LOCKED - skip locked rows
async function processNextPendingOrder() {
  return txManager.run(async (client) => {
    const result = await client.query(
      `SELECT * FROM orders
       WHERE status = 'pending'
       ORDER BY created_at
       LIMIT 1
       FOR UPDATE SKIP LOCKED`
    );

    if (result.rowCount === 0) {
      return null; // No pending orders
    }

    const order = result.rows[0];

    await client.query(
      `UPDATE orders SET status = 'processing' WHERE id = $1`,
      [order.id]
    );

    return order;
  });
}

// Advisory locks
async function withAdvisoryLock(lockId, callback) {
  const client = await db.getClient();

  try {
    // Acquire lock (blocks until available)
    await client.query('SELECT pg_advisory_lock($1)', [lockId]);

    return await callback(client);

  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [lockId]);
    client.release();
  }
}

// Try advisory lock (non-blocking)
async function tryWithAdvisoryLock(lockId, callback) {
  const client = await db.getClient();

  try {
    const result = await client.query(
      'SELECT pg_try_advisory_lock($1) as acquired',
      [lockId]
    );

    if (!result.rows[0].acquired) {
      return { acquired: false };
    }

    const callbackResult = await callback(client);
    return { acquired: true, result: callbackResult };

  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [lockId]);
    client.release();
  }
}
```

## Connection Pooling

### Advanced Pool Configuration

```javascript
const { Pool } = require('pg');

function createOptimizedPool(config) {
  const pool = new Pool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,

    // Connection limits
    max: config.maxConnections || 20,
    min: config.minConnections || 5,

    // Timeouts
    connectionTimeoutMillis: 10000,  // Wait for connection
    idleTimeoutMillis: 30000,        // Close idle connections
    query_timeout: 30000,            // Query timeout

    // Connection reuse
    maxUses: 7500,                   // Recycle after N queries

    // Statement timeout at connection level
    statement_timeout: 30000,

    // Application name for monitoring
    application_name: 'myapp'
  });

  // Monitor pool health
  setInterval(() => {
    console.log('Pool stats:', {
      total: pool.totalCount,
      idle: pool.idleCount,
      waiting: pool.waitingCount
    });
  }, 30000);

  return pool;
}

// Connection pool with read replicas
class ReadWritePool {
  constructor(writeConfig, readConfigs) {
    this.writePool = new Pool(writeConfig);
    this.readPools = readConfigs.map(config => new Pool(config));
    this.currentReadIndex = 0;
  }

  // Write operations use primary
  async write(text, params) {
    return this.writePool.query(text, params);
  }

  // Read operations use replicas (round-robin)
  async read(text, params) {
    const pool = this.readPools[this.currentReadIndex];
    this.currentReadIndex = (this.currentReadIndex + 1) % this.readPools.length;
    return pool.query(text, params);
  }

  // Transaction always uses write pool
  async transaction(callback) {
    const client = await this.writePool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close() {
    await this.writePool.end();
    await Promise.all(this.readPools.map(p => p.end()));
  }
}
```

## Migrations and Schema Management

### Migration System

```javascript
const fs = require('fs').promises;
const path = require('path');

class MigrationRunner {
  constructor(db, migrationsPath) {
    this.db = db;
    this.migrationsPath = migrationsPath;
  }

  async init() {
    // Create migrations table
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
  }

  async getExecutedMigrations() {
    const result = await this.db.query(
      'SELECT name FROM migrations ORDER BY id'
    );
    return result.rows.map(r => r.name);
  }

  async getPendingMigrations() {
    const files = await fs.readdir(this.migrationsPath);
    const migrationFiles = files
      .filter(f => f.endsWith('.js'))
      .sort();

    const executed = await this.getExecutedMigrations();

    return migrationFiles.filter(f => !executed.includes(f));
  }

  async runMigration(filename) {
    const migrationPath = path.join(this.migrationsPath, filename);
    const migration = require(migrationPath);

    const client = await this.db.getClient();

    try {
      await client.query('BEGIN');

      console.log(`Running migration: ${filename}`);
      await migration.up(client);

      await client.query(
        'INSERT INTO migrations (name) VALUES ($1)',
        [filename]
      );

      await client.query('COMMIT');
      console.log(`Migration completed: ${filename}`);

    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`Migration failed: ${filename}`, err);
      throw err;
    } finally {
      client.release();
    }
  }

  async rollbackMigration(filename) {
    const migrationPath = path.join(this.migrationsPath, filename);
    const migration = require(migrationPath);

    const client = await this.db.getClient();

    try {
      await client.query('BEGIN');

      console.log(`Rolling back: ${filename}`);
      await migration.down(client);

      await client.query(
        'DELETE FROM migrations WHERE name = $1',
        [filename]
      );

      await client.query('COMMIT');
      console.log(`Rollback completed: ${filename}`);

    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`Rollback failed: ${filename}`, err);
      throw err;
    } finally {
      client.release();
    }
  }

  async migrate() {
    await this.init();

    const pending = await this.getPendingMigrations();

    if (pending.length === 0) {
      console.log('No pending migrations');
      return;
    }

    for (const migration of pending) {
      await this.runMigration(migration);
    }

    console.log(`Executed ${pending.length} migrations`);
  }

  async rollback(steps = 1) {
    const executed = await this.getExecutedMigrations();

    if (executed.length === 0) {
      console.log('No migrations to rollback');
      return;
    }

    const toRollback = executed.slice(-steps).reverse();

    for (const migration of toRollback) {
      await this.rollbackMigration(migration);
    }
  }
}

// Migration file example: migrations/001_create_users.js
/*
module.exports = {
  async up(client) {
    await client.query(`
      CREATE TABLE users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(100) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);

    await client.query(`
      CREATE INDEX idx_users_email ON users(email)
    `);
  },

  async down(client) {
    await client.query('DROP TABLE IF EXISTS users');
  }
};
*/

// Usage
const migrator = new MigrationRunner(db, './migrations');
await migrator.migrate();
```

## Advanced Patterns

### Repository Pattern

```javascript
class BaseRepository {
  constructor(db, tableName) {
    this.db = db;
    this.tableName = tableName;
  }

  async findById(id) {
    const result = await this.db.query(
      `SELECT * FROM ${this.tableName} WHERE id = $1`,
      [id]
    );
    return result.rows[0];
  }

  async findAll(options = {}) {
    const { limit = 100, offset = 0, orderBy = 'id', order = 'ASC' } = options;

    const result = await this.db.query(
      `SELECT * FROM ${this.tableName}
       ORDER BY ${orderBy} ${order}
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return result.rows;
  }

  async findWhere(conditions, options = {}) {
    const { limit = 100, offset = 0 } = options;
    const keys = Object.keys(conditions);
    const values = Object.values(conditions);

    const whereClause = keys
      .map((key, i) => `${key} = $${i + 1}`)
      .join(' AND ');

    const result = await this.db.query(
      `SELECT * FROM ${this.tableName}
       WHERE ${whereClause}
       LIMIT $${keys.length + 1} OFFSET $${keys.length + 2}`,
      [...values, limit, offset]
    );
    return result.rows;
  }

  async create(data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');

    const result = await this.db.query(
      `INSERT INTO ${this.tableName} (${keys.join(', ')})
       VALUES (${placeholders})
       RETURNING *`,
      values
    );
    return result.rows[0];
  }

  async update(id, data) {
    const keys = Object.keys(data);
    const values = Object.values(data);

    const setClause = keys
      .map((key, i) => `${key} = $${i + 2}`)
      .join(', ');

    const result = await this.db.query(
      `UPDATE ${this.tableName}
       SET ${setClause}
       WHERE id = $1
       RETURNING *`,
      [id, ...values]
    );
    return result.rows[0];
  }

  async delete(id) {
    const result = await this.db.query(
      `DELETE FROM ${this.tableName} WHERE id = $1`,
      [id]
    );
    return result.rowCount > 0;
  }

  async count(conditions = {}) {
    if (Object.keys(conditions).length === 0) {
      const result = await this.db.query(
        `SELECT COUNT(*) FROM ${this.tableName}`
      );
      return parseInt(result.rows[0].count);
    }

    const keys = Object.keys(conditions);
    const values = Object.values(conditions);
    const whereClause = keys
      .map((key, i) => `${key} = $${i + 1}`)
      .join(' AND ');

    const result = await this.db.query(
      `SELECT COUNT(*) FROM ${this.tableName} WHERE ${whereClause}`,
      values
    );
    return parseInt(result.rows[0].count);
  }
}

class UserRepository extends BaseRepository {
  constructor(db) {
    super(db, 'users');
  }

  async findByEmail(email) {
    const result = await this.db.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );
    return result.rows[0];
  }

  async findWithPosts(userId) {
    const result = await this.db.query(
      `SELECT u.*, json_agg(p.*) as posts
       FROM users u
       LEFT JOIN posts p ON p.user_id = u.id
       WHERE u.id = $1
       GROUP BY u.id`,
      [userId]
    );
    return result.rows[0];
  }

  async updatePassword(userId, passwordHash) {
    return this.update(userId, { password_hash: passwordHash });
  }

  async findActive() {
    const result = await this.db.query(
      `SELECT * FROM users
       WHERE last_login > NOW() - INTERVAL '30 days'
       ORDER BY last_login DESC`
    );
    return result.rows;
  }
}
```

### JSONB Operations

```javascript
class JsonbOperations {
  constructor(db) {
    this.db = db;
  }

  // Get JSON field
  async getJsonField(table, id, path) {
    const result = await this.db.query(
      `SELECT metadata->>$2 as value
       FROM ${table}
       WHERE id = $1`,
      [id, path]
    );
    return result.rows[0]?.value;
  }

  // Set JSON field
  async setJsonField(table, id, path, value) {
    const result = await this.db.query(
      `UPDATE ${table}
       SET metadata = jsonb_set(metadata, $2, $3)
       WHERE id = $1
       RETURNING metadata`,
      [id, `{${path}}`, JSON.stringify(value)]
    );
    return result.rows[0]?.metadata;
  }

  // Merge JSON
  async mergeJson(table, id, data) {
    const result = await this.db.query(
      `UPDATE ${table}
       SET metadata = metadata || $2
       WHERE id = $1
       RETURNING metadata`,
      [id, JSON.stringify(data)]
    );
    return result.rows[0]?.metadata;
  }

  // Remove JSON key
  async removeJsonKey(table, id, key) {
    const result = await this.db.query(
      `UPDATE ${table}
       SET metadata = metadata - $2
       WHERE id = $1
       RETURNING metadata`,
      [id, key]
    );
    return result.rows[0]?.metadata;
  }

  // Query by JSON field
  async findByJsonField(table, path, value) {
    const result = await this.db.query(
      `SELECT * FROM ${table}
       WHERE metadata->>$1 = $2`,
      [path, value]
    );
    return result.rows;
  }

  // Query JSON contains
  async findByJsonContains(table, data) {
    const result = await this.db.query(
      `SELECT * FROM ${table}
       WHERE metadata @> $1`,
      [JSON.stringify(data)]
    );
    return result.rows;
  }

  // Query JSON array contains
  async findByJsonArrayContains(table, path, value) {
    const result = await this.db.query(
      `SELECT * FROM ${table}
       WHERE metadata->$1 ? $2`,
      [path, value]
    );
    return result.rows;
  }
}
```

## Performance Optimization

### Query Optimization

```javascript
// EXPLAIN ANALYZE wrapper
async function explainQuery(db, text, params) {
  const result = await db.query(
    `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${text}`,
    params
  );
  return result.rows[0]['QUERY PLAN'][0];
}

// Batch insert
async function batchInsert(db, table, rows, batchSize = 1000) {
  if (rows.length === 0) return;

  const columns = Object.keys(rows[0]);
  let inserted = 0;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);

    const values = [];
    const placeholders = [];

    batch.forEach((row, rowIndex) => {
      const rowPlaceholders = columns.map((_, colIndex) => {
        return `$${rowIndex * columns.length + colIndex + 1}`;
      });
      placeholders.push(`(${rowPlaceholders.join(', ')})`);
      values.push(...columns.map(col => row[col]));
    });

    await db.query(
      `INSERT INTO ${table} (${columns.join(', ')})
       VALUES ${placeholders.join(', ')}`,
      values
    );

    inserted += batch.length;
  }

  return inserted;
}

// Cursor-based pagination
async function cursorPaginate(db, table, options = {}) {
  const { limit = 20, cursor, orderBy = 'id', order = 'ASC' } = options;

  let query = `SELECT * FROM ${table}`;
  const params = [];

  if (cursor) {
    const operator = order === 'ASC' ? '>' : '<';
    query += ` WHERE ${orderBy} ${operator} $1`;
    params.push(cursor);
  }

  query += ` ORDER BY ${orderBy} ${order} LIMIT $${params.length + 1}`;
  params.push(limit + 1); // Fetch one extra to check for more

  const result = await db.query(query, params);
  const rows = result.rows;

  const hasMore = rows.length > limit;
  if (hasMore) {
    rows.pop();
  }

  return {
    data: rows,
    nextCursor: hasMore ? rows[rows.length - 1][orderBy] : null,
    hasMore
  };
}

// Connection warm-up
async function warmUpPool(pool, warmUpQueries = 5) {
  const promises = [];

  for (let i = 0; i < warmUpQueries; i++) {
    promises.push(pool.query('SELECT 1'));
  }

  await Promise.all(promises);
  console.log('Connection pool warmed up');
}
```

## Summary

Key concepts covered:
- PostgreSQL setup and connection management
- Query building and parameterized queries
- Transactions with various isolation levels
- Row-level locking and advisory locks
- Connection pooling and read replicas
- Migration management
- Repository pattern implementation
- JSONB operations
- Performance optimization techniques

Best practices:
1. Always use parameterized queries to prevent SQL injection
2. Use connection pooling for production
3. Handle transactions properly with rollback on error
4. Use appropriate isolation levels for your use case
5. Index columns used in WHERE clauses
6. Use EXPLAIN ANALYZE to optimize queries
7. Implement proper migration management
8. Use batch operations for bulk inserts

## Questions to Consider

1. When should you use SERIALIZABLE isolation level?
2. How do you handle connection pool exhaustion?
3. What strategies prevent N+1 query problems?
4. When is advisory locking preferred over row locking?
5. How do you handle schema changes in production?
