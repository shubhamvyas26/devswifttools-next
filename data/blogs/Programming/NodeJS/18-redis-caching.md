---
title: "Part 18: Redis and Caching Strategies"
description: "Master Redis integration with Node.js including caching patterns, pub/sub messaging, session management, and production strategies"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "redis", "caching", "pub-sub", "session", "performance"]
difficulty: "Intermediate"
readtime: "28"
---

# Part 18: Redis and Caching Strategies

Redis is an in-memory data structure store used as a database, cache, message broker, and queue. This guide covers Redis integration with Node.js, caching patterns, pub/sub messaging, and production strategies.

## Table of Contents
1. Redis Fundamentals
2. Connecting with Node.js
3. Data Structures and Operations
4. Caching Patterns
5. Session Management
6. Pub/Sub Messaging
7. Rate Limiting and Queues
8. Production Best Practices

## Redis Fundamentals

### Understanding Redis

```
Redis Data Structures:

+---------------+------------------------------------------+
| Type          | Use Cases                                |
+---------------+------------------------------------------+
| String        | Simple caching, counters, flags          |
| Hash          | Object storage, user sessions            |
| List          | Queues, recent items, timelines          |
| Set           | Unique collections, tags, relationships  |
| Sorted Set    | Leaderboards, time-series, priority queue|
| Stream        | Event sourcing, message queue            |
| HyperLogLog   | Unique count estimation                  |
| Bitmap        | Flags, presence tracking                 |
+---------------+------------------------------------------+

Memory Hierarchy:
┌─────────────────────────────────────────┐
│ L1 Cache: ~1ns                          │
├─────────────────────────────────────────┤
│ L2 Cache: ~4ns                          │
├─────────────────────────────────────────┤
│ RAM: ~100ns                             │
├─────────────────────────────────────────┤
│ Redis (Network + RAM): ~0.5ms           │
├─────────────────────────────────────────┤
│ SSD: ~100μs                             │
├─────────────────────────────────────────┤
│ HDD: ~10ms                              │
├─────────────────────────────────────────┤
│ Database Query: ~10-100ms               │
└─────────────────────────────────────────┘
```

## Connecting with Node.js

### Using ioredis

```javascript
const Redis = require('ioredis');

// Basic connection
const redis = new Redis({
  host: 'localhost',
  port: 6379,
  password: 'your-password',
  db: 0
});

// Connection with URL
const redis2 = new Redis('redis://:password@localhost:6379/0');

// Advanced configuration
const redis3 = new Redis({
  host: 'localhost',
  port: 6379,
  password: 'your-password',
  db: 0,

  // Connection
  connectTimeout: 10000,
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },

  // Performance
  enableReadyCheck: true,
  enableOfflineQueue: true,
  lazyConnect: false,

  // TLS
  tls: process.env.REDIS_TLS === 'true' ? {} : undefined
});

// Event handlers
redis.on('connect', () => {
  console.log('Redis connected');
});

redis.on('ready', () => {
  console.log('Redis ready');
});

redis.on('error', (err) => {
  console.error('Redis error:', err);
});

redis.on('close', () => {
  console.log('Redis connection closed');
});

redis.on('reconnecting', () => {
  console.log('Redis reconnecting');
});
```

### Redis Client Class

```javascript
const Redis = require('ioredis');

class RedisClient {
  constructor(config = {}) {
    this.config = {
      host: config.host || 'localhost',
      port: config.port || 6379,
      password: config.password,
      db: config.db || 0,
      keyPrefix: config.keyPrefix || '',
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => Math.min(times * 100, 3000)
    };

    this.client = null;
    this.subscriber = null;
  }

  async connect() {
    this.client = new Redis(this.config);

    await new Promise((resolve, reject) => {
      this.client.once('ready', resolve);
      this.client.once('error', reject);
    });

    console.log('Redis connected');
    return this.client;
  }

  getClient() {
    if (!this.client) {
      throw new Error('Redis not connected');
    }
    return this.client;
  }

  // Create subscriber connection
  getSubscriber() {
    if (!this.subscriber) {
      this.subscriber = this.client.duplicate();
    }
    return this.subscriber;
  }

  // Health check
  async ping() {
    const result = await this.client.ping();
    return result === 'PONG';
  }

  // Get info
  async getInfo() {
    const info = await this.client.info();
    return this.parseInfo(info);
  }

  parseInfo(info) {
    const result = {};
    const lines = info.split('\r\n');

    let section = 'default';
    for (const line of lines) {
      if (line.startsWith('#')) {
        section = line.slice(2).toLowerCase();
        result[section] = {};
      } else if (line.includes(':')) {
        const [key, value] = line.split(':');
        result[section][key] = value;
      }
    }

    return result;
  }

  // Memory usage
  async getMemoryUsage(key) {
    return this.client.memory('USAGE', key);
  }

  // Flush database
  async flushDb() {
    return this.client.flushdb();
  }

  async close() {
    if (this.subscriber) {
      await this.subscriber.quit();
    }
    if (this.client) {
      await this.client.quit();
    }
    console.log('Redis connections closed');
  }
}

// Singleton
let redisClient = null;

async function getRedis() {
  if (!redisClient) {
    redisClient = new RedisClient({
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
      password: process.env.REDIS_PASSWORD
    });
    await redisClient.connect();
  }
  return redisClient;
}

module.exports = { RedisClient, getRedis };
```

### Redis Cluster

```javascript
const Redis = require('ioredis');

// Cluster connection
const cluster = new Redis.Cluster([
  { host: 'node1', port: 6379 },
  { host: 'node2', port: 6379 },
  { host: 'node3', port: 6379 }
], {
  redisOptions: {
    password: 'your-password'
  },
  scaleReads: 'slave',
  maxRedirections: 16,
  retryDelayOnFailover: 100,
  retryDelayOnClusterDown: 100
});

// Sentinel connection (high availability)
const sentinel = new Redis({
  sentinels: [
    { host: 'sentinel1', port: 26379 },
    { host: 'sentinel2', port: 26379 },
    { host: 'sentinel3', port: 26379 }
  ],
  name: 'mymaster',
  password: 'your-password',
  sentinelPassword: 'sentinel-password'
});
```

## Data Structures and Operations

### String Operations

```javascript
class StringOperations {
  constructor(redis) {
    this.redis = redis;
  }

  // Basic set/get
  async set(key, value, ttl = null) {
    if (ttl) {
      return this.redis.setex(key, ttl, value);
    }
    return this.redis.set(key, value);
  }

  async get(key) {
    return this.redis.get(key);
  }

  // Set with options
  async setWithOptions(key, value, options = {}) {
    const args = [key, value];

    if (options.ex) args.push('EX', options.ex);      // Seconds
    if (options.px) args.push('PX', options.px);      // Milliseconds
    if (options.exat) args.push('EXAT', options.exat); // Unix timestamp seconds
    if (options.pxat) args.push('PXAT', options.pxat); // Unix timestamp ms
    if (options.nx) args.push('NX');                   // Only if not exists
    if (options.xx) args.push('XX');                   // Only if exists

    return this.redis.set(...args);
  }

  // Set if not exists
  async setNX(key, value, ttl = null) {
    if (ttl) {
      // SET key value EX ttl NX
      return this.redis.set(key, value, 'EX', ttl, 'NX');
    }
    return this.redis.setnx(key, value);
  }

  // Get and set
  async getSet(key, value) {
    return this.redis.getset(key, value);
  }

  // Multiple set/get
  async mset(keyValues) {
    const args = [];
    for (const [key, value] of Object.entries(keyValues)) {
      args.push(key, value);
    }
    return this.redis.mset(...args);
  }

  async mget(keys) {
    const values = await this.redis.mget(...keys);
    const result = {};
    keys.forEach((key, index) => {
      result[key] = values[index];
    });
    return result;
  }

  // Increment/Decrement
  async incr(key) {
    return this.redis.incr(key);
  }

  async incrBy(key, amount) {
    return this.redis.incrby(key, amount);
  }

  async incrByFloat(key, amount) {
    return this.redis.incrbyfloat(key, amount);
  }

  async decr(key) {
    return this.redis.decr(key);
  }

  async decrBy(key, amount) {
    return this.redis.decrby(key, amount);
  }

  // Append
  async append(key, value) {
    return this.redis.append(key, value);
  }

  // String length
  async strlen(key) {
    return this.redis.strlen(key);
  }
}
```

### Hash Operations

```javascript
class HashOperations {
  constructor(redis) {
    this.redis = redis;
  }

  // Set field
  async hset(key, field, value) {
    return this.redis.hset(key, field, value);
  }

  // Set multiple fields
  async hmset(key, data) {
    return this.redis.hmset(key, data);
  }

  // Get field
  async hget(key, field) {
    return this.redis.hget(key, field);
  }

  // Get multiple fields
  async hmget(key, fields) {
    const values = await this.redis.hmget(key, ...fields);
    const result = {};
    fields.forEach((field, index) => {
      result[field] = values[index];
    });
    return result;
  }

  // Get all fields
  async hgetall(key) {
    return this.redis.hgetall(key);
  }

  // Check field exists
  async hexists(key, field) {
    return this.redis.hexists(key, field);
  }

  // Delete fields
  async hdel(key, ...fields) {
    return this.redis.hdel(key, ...fields);
  }

  // Get all field names
  async hkeys(key) {
    return this.redis.hkeys(key);
  }

  // Get all values
  async hvals(key) {
    return this.redis.hvals(key);
  }

  // Count fields
  async hlen(key) {
    return this.redis.hlen(key);
  }

  // Increment field
  async hincrby(key, field, amount) {
    return this.redis.hincrby(key, field, amount);
  }

  // Set if not exists
  async hsetnx(key, field, value) {
    return this.redis.hsetnx(key, field, value);
  }

  // Scan hash (for large hashes)
  async *hscan(key, pattern = '*', count = 100) {
    let cursor = '0';
    do {
      const [newCursor, results] = await this.redis.hscan(
        key, cursor, 'MATCH', pattern, 'COUNT', count
      );
      cursor = newCursor;

      for (let i = 0; i < results.length; i += 2) {
        yield { field: results[i], value: results[i + 1] };
      }
    } while (cursor !== '0');
  }
}

// Store objects as hashes
class ObjectStore {
  constructor(redis, prefix = '') {
    this.redis = redis;
    this.prefix = prefix;
  }

  key(id) {
    return this.prefix ? `${this.prefix}:${id}` : id;
  }

  async save(id, object) {
    const key = this.key(id);
    const data = {};

    for (const [field, value] of Object.entries(object)) {
      data[field] = typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
    }

    await this.redis.hmset(key, data);
    return id;
  }

  async get(id) {
    const key = this.key(id);
    const data = await this.redis.hgetall(key);

    if (!data || Object.keys(data).length === 0) {
      return null;
    }

    // Try to parse JSON fields
    for (const [field, value] of Object.entries(data)) {
      try {
        data[field] = JSON.parse(value);
      } catch {
        // Keep as string
      }
    }

    return data;
  }

  async update(id, updates) {
    const key = this.key(id);
    const data = {};

    for (const [field, value] of Object.entries(updates)) {
      data[field] = typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
    }

    return this.redis.hmset(key, data);
  }

  async delete(id) {
    return this.redis.del(this.key(id));
  }
}
```

### List Operations

```javascript
class ListOperations {
  constructor(redis) {
    this.redis = redis;
  }

  // Push to left (head)
  async lpush(key, ...values) {
    return this.redis.lpush(key, ...values);
  }

  // Push to right (tail)
  async rpush(key, ...values) {
    return this.redis.rpush(key, ...values);
  }

  // Pop from left
  async lpop(key) {
    return this.redis.lpop(key);
  }

  // Pop from right
  async rpop(key) {
    return this.redis.rpop(key);
  }

  // Blocking pop
  async blpop(keys, timeout = 0) {
    return this.redis.blpop(...keys, timeout);
  }

  async brpop(keys, timeout = 0) {
    return this.redis.brpop(...keys, timeout);
  }

  // Get range
  async lrange(key, start = 0, stop = -1) {
    return this.redis.lrange(key, start, stop);
  }

  // Get by index
  async lindex(key, index) {
    return this.redis.lindex(key, index);
  }

  // Set by index
  async lset(key, index, value) {
    return this.redis.lset(key, index, value);
  }

  // List length
  async llen(key) {
    return this.redis.llen(key);
  }

  // Trim list
  async ltrim(key, start, stop) {
    return this.redis.ltrim(key, start, stop);
  }

  // Remove elements
  async lrem(key, count, value) {
    return this.redis.lrem(key, count, value);
  }

  // Insert before/after
  async linsert(key, position, pivot, value) {
    return this.redis.linsert(key, position, pivot, value);
  }

  // Move element between lists
  async lmove(source, destination, srcDir, destDir) {
    return this.redis.lmove(source, destination, srcDir, destDir);
  }
}

// Queue implementation
class RedisQueue {
  constructor(redis, name) {
    this.redis = redis;
    this.name = name;
    this.processingKey = `${name}:processing`;
  }

  async enqueue(item) {
    const data = JSON.stringify({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      data: item,
      enqueuedAt: Date.now()
    });
    return this.redis.rpush(this.name, data);
  }

  async dequeue() {
    const item = await this.redis.lpop(this.name);
    return item ? JSON.parse(item) : null;
  }

  async dequeueBlocking(timeout = 0) {
    const result = await this.redis.blpop(this.name, timeout);
    if (!result) return null;
    return JSON.parse(result[1]);
  }

  // Reliable dequeue (move to processing list)
  async reliableDequeue(timeout = 0) {
    const item = await this.redis.brpoplpush(
      this.name,
      this.processingKey,
      timeout
    );
    return item ? JSON.parse(item) : null;
  }

  async acknowledge(item) {
    return this.redis.lrem(this.processingKey, 1, JSON.stringify(item));
  }

  async requeue(item) {
    await this.redis.lrem(this.processingKey, 1, JSON.stringify(item));
    return this.redis.rpush(this.name, JSON.stringify(item));
  }

  async length() {
    return this.redis.llen(this.name);
  }

  async processingLength() {
    return this.redis.llen(this.processingKey);
  }
}
```

### Sorted Set Operations

```javascript
class SortedSetOperations {
  constructor(redis) {
    this.redis = redis;
  }

  // Add members
  async zadd(key, scoreMembers) {
    const args = [key];
    for (const [member, score] of Object.entries(scoreMembers)) {
      args.push(score, member);
    }
    return this.redis.zadd(...args);
  }

  // Get score
  async zscore(key, member) {
    return this.redis.zscore(key, member);
  }

  // Increment score
  async zincrby(key, increment, member) {
    return this.redis.zincrby(key, increment, member);
  }

  // Get rank (0-based, low to high)
  async zrank(key, member) {
    return this.redis.zrank(key, member);
  }

  // Get reverse rank (high to low)
  async zrevrank(key, member) {
    return this.redis.zrevrank(key, member);
  }

  // Get range by rank
  async zrange(key, start, stop, withScores = false) {
    if (withScores) {
      return this.redis.zrange(key, start, stop, 'WITHSCORES');
    }
    return this.redis.zrange(key, start, stop);
  }

  // Get reverse range
  async zrevrange(key, start, stop, withScores = false) {
    if (withScores) {
      return this.redis.zrevrange(key, start, stop, 'WITHSCORES');
    }
    return this.redis.zrevrange(key, start, stop);
  }

  // Get range by score
  async zrangebyscore(key, min, max, options = {}) {
    const args = [key, min, max];
    if (options.withScores) args.push('WITHSCORES');
    if (options.limit) args.push('LIMIT', options.offset || 0, options.limit);
    return this.redis.zrangebyscore(...args);
  }

  // Remove members
  async zrem(key, ...members) {
    return this.redis.zrem(key, ...members);
  }

  // Remove by rank
  async zremrangebyrank(key, start, stop) {
    return this.redis.zremrangebyrank(key, start, stop);
  }

  // Remove by score
  async zremrangebyscore(key, min, max) {
    return this.redis.zremrangebyscore(key, min, max);
  }

  // Count members
  async zcard(key) {
    return this.redis.zcard(key);
  }

  // Count by score range
  async zcount(key, min, max) {
    return this.redis.zcount(key, min, max);
  }
}

// Leaderboard implementation
class Leaderboard {
  constructor(redis, name) {
    this.redis = redis;
    this.name = name;
  }

  async addScore(userId, score) {
    return this.redis.zadd(this.name, score, userId);
  }

  async incrementScore(userId, amount) {
    return this.redis.zincrby(this.name, amount, userId);
  }

  async getScore(userId) {
    return this.redis.zscore(this.name, userId);
  }

  async getRank(userId) {
    const rank = await this.redis.zrevrank(this.name, userId);
    return rank !== null ? rank + 1 : null; // 1-based rank
  }

  async getTop(count = 10) {
    const results = await this.redis.zrevrange(
      this.name, 0, count - 1, 'WITHSCORES'
    );

    const leaderboard = [];
    for (let i = 0; i < results.length; i += 2) {
      leaderboard.push({
        rank: Math.floor(i / 2) + 1,
        userId: results[i],
        score: parseFloat(results[i + 1])
      });
    }
    return leaderboard;
  }

  async getAroundUser(userId, range = 5) {
    const rank = await this.redis.zrevrank(this.name, userId);
    if (rank === null) return [];

    const start = Math.max(0, rank - range);
    const stop = rank + range;

    const results = await this.redis.zrevrange(
      this.name, start, stop, 'WITHSCORES'
    );

    const leaderboard = [];
    for (let i = 0; i < results.length; i += 2) {
      leaderboard.push({
        rank: start + Math.floor(i / 2) + 1,
        userId: results[i],
        score: parseFloat(results[i + 1])
      });
    }
    return leaderboard;
  }

  async getTotalPlayers() {
    return this.redis.zcard(this.name);
  }

  async removePlayer(userId) {
    return this.redis.zrem(this.name, userId);
  }
}
```

## Caching Patterns

### Cache-Aside Pattern

```javascript
class CacheAside {
  constructor(redis, options = {}) {
    this.redis = redis;
    this.defaultTTL = options.ttl || 3600;
    this.prefix = options.prefix || 'cache';
  }

  key(name) {
    return `${this.prefix}:${name}`;
  }

  async get(name, fetchFn, options = {}) {
    const cacheKey = this.key(name);
    const ttl = options.ttl || this.defaultTTL;

    // Try cache
    const cached = await this.redis.get(cacheKey);
    if (cached !== null) {
      return JSON.parse(cached);
    }

    // Fetch from source
    const data = await fetchFn();

    // Store in cache
    if (data !== null && data !== undefined) {
      await this.redis.setex(cacheKey, ttl, JSON.stringify(data));
    }

    return data;
  }

  async invalidate(name) {
    return this.redis.del(this.key(name));
  }

  async invalidatePattern(pattern) {
    const keys = await this.redis.keys(this.key(pattern));
    if (keys.length > 0) {
      return this.redis.del(...keys);
    }
    return 0;
  }

  async refresh(name, fetchFn, options = {}) {
    await this.invalidate(name);
    return this.get(name, fetchFn, options);
  }
}

// Usage
const cache = new CacheAside(redis, { ttl: 300 });

async function getUser(userId) {
  return cache.get(`user:${userId}`, async () => {
    return db.query('SELECT * FROM users WHERE id = $1', [userId]);
  });
}

async function updateUser(userId, data) {
  await db.query('UPDATE users SET ... WHERE id = $1', [userId]);
  await cache.invalidate(`user:${userId}`);
}
```

### Write-Through Cache

```javascript
class WriteThroughCache {
  constructor(redis, db, options = {}) {
    this.redis = redis;
    this.db = db;
    this.ttl = options.ttl || 3600;
    this.prefix = options.prefix || 'wt';
  }

  key(entity, id) {
    return `${this.prefix}:${entity}:${id}`;
  }

  async read(entity, id) {
    const cacheKey = this.key(entity, id);

    // Try cache
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    // Read from database
    const data = await this.db.findById(entity, id);

    // Update cache
    if (data) {
      await this.redis.setex(cacheKey, this.ttl, JSON.stringify(data));
    }

    return data;
  }

  async write(entity, id, data) {
    // Write to database first
    await this.db.update(entity, id, data);

    // Update cache
    const cacheKey = this.key(entity, id);
    await this.redis.setex(cacheKey, this.ttl, JSON.stringify(data));

    return data;
  }

  async delete(entity, id) {
    // Delete from database
    await this.db.delete(entity, id);

    // Delete from cache
    await this.redis.del(this.key(entity, id));
  }
}
```

### Cache with Stale-While-Revalidate

```javascript
class SWRCache {
  constructor(redis, options = {}) {
    this.redis = redis;
    this.ttl = options.ttl || 300;
    this.staleTTL = options.staleTTL || 3600;
    this.prefix = options.prefix || 'swr';
    this.refreshing = new Set();
  }

  key(name) {
    return `${this.prefix}:${name}`;
  }

  async get(name, fetchFn) {
    const cacheKey = this.key(name);
    const cached = await this.redis.get(cacheKey);

    if (cached) {
      const { data, expiresAt, staleAt } = JSON.parse(cached);
      const now = Date.now();

      // Fresh data
      if (now < staleAt) {
        return data;
      }

      // Stale but valid - return and refresh in background
      if (now < expiresAt) {
        this.refreshInBackground(name, fetchFn);
        return data;
      }
    }

    // No cache or expired - fetch synchronously
    return this.refresh(name, fetchFn);
  }

  async refresh(name, fetchFn) {
    const data = await fetchFn();

    const cacheKey = this.key(name);
    const now = Date.now();

    await this.redis.set(cacheKey, JSON.stringify({
      data,
      staleAt: now + this.ttl * 1000,
      expiresAt: now + this.staleTTL * 1000
    }));

    return data;
  }

  async refreshInBackground(name, fetchFn) {
    if (this.refreshing.has(name)) {
      return;
    }

    this.refreshing.add(name);

    try {
      await this.refresh(name, fetchFn);
    } catch (err) {
      console.error(`Background refresh failed for ${name}:`, err);
    } finally {
      this.refreshing.delete(name);
    }
  }

  async invalidate(name) {
    return this.redis.del(this.key(name));
  }
}
```

### Multi-Level Cache

```javascript
class MultiLevelCache {
  constructor(redis, options = {}) {
    this.redis = redis;
    this.localCache = new Map();
    this.localTTL = options.localTTL || 60;    // 1 minute
    this.redisTTL = options.redisTTL || 3600;  // 1 hour
    this.maxLocalSize = options.maxLocalSize || 1000;
    this.prefix = options.prefix || 'ml';

    // Cleanup expired local cache entries
    setInterval(() => this.cleanupLocal(), 60000);
  }

  key(name) {
    return `${this.prefix}:${name}`;
  }

  async get(name, fetchFn) {
    // L1: Local cache
    const localEntry = this.localCache.get(name);
    if (localEntry && localEntry.expiresAt > Date.now()) {
      return localEntry.data;
    }

    // L2: Redis cache
    const cacheKey = this.key(name);
    const redisData = await this.redis.get(cacheKey);

    if (redisData) {
      const data = JSON.parse(redisData);
      this.setLocal(name, data);
      return data;
    }

    // L3: Source
    const data = await fetchFn();

    // Populate both caches
    await this.set(name, data);

    return data;
  }

  async set(name, data) {
    // Set in Redis
    const cacheKey = this.key(name);
    await this.redis.setex(cacheKey, this.redisTTL, JSON.stringify(data));

    // Set in local
    this.setLocal(name, data);
  }

  setLocal(name, data) {
    // Evict if at capacity
    if (this.localCache.size >= this.maxLocalSize) {
      const firstKey = this.localCache.keys().next().value;
      this.localCache.delete(firstKey);
    }

    this.localCache.set(name, {
      data,
      expiresAt: Date.now() + this.localTTL * 1000
    });
  }

  async invalidate(name) {
    this.localCache.delete(name);
    return this.redis.del(this.key(name));
  }

  cleanupLocal() {
    const now = Date.now();
    for (const [key, entry] of this.localCache) {
      if (entry.expiresAt <= now) {
        this.localCache.delete(key);
      }
    }
  }
}
```

## Session Management

### Redis Session Store

```javascript
class RedisSessionStore {
  constructor(redis, options = {}) {
    this.redis = redis;
    this.prefix = options.prefix || 'sess';
    this.ttl = options.ttl || 86400; // 24 hours
  }

  key(sessionId) {
    return `${this.prefix}:${sessionId}`;
  }

  async create(data = {}) {
    const sessionId = this.generateId();
    const session = {
      id: sessionId,
      data,
      createdAt: Date.now(),
      lastAccess: Date.now()
    };

    await this.redis.setex(
      this.key(sessionId),
      this.ttl,
      JSON.stringify(session)
    );

    return session;
  }

  async get(sessionId) {
    const session = await this.redis.get(this.key(sessionId));
    if (!session) return null;

    const parsed = JSON.parse(session);

    // Update last access
    parsed.lastAccess = Date.now();
    await this.touch(sessionId);

    return parsed;
  }

  async set(sessionId, data) {
    const session = await this.get(sessionId);
    if (!session) return null;

    session.data = { ...session.data, ...data };
    session.lastAccess = Date.now();

    await this.redis.setex(
      this.key(sessionId),
      this.ttl,
      JSON.stringify(session)
    );

    return session;
  }

  async destroy(sessionId) {
    return this.redis.del(this.key(sessionId));
  }

  async touch(sessionId) {
    return this.redis.expire(this.key(sessionId), this.ttl);
  }

  async exists(sessionId) {
    return this.redis.exists(this.key(sessionId));
  }

  async all() {
    const keys = await this.redis.keys(`${this.prefix}:*`);
    if (keys.length === 0) return [];

    const sessions = await this.redis.mget(...keys);
    return sessions
      .filter(Boolean)
      .map(s => JSON.parse(s));
  }

  async clear() {
    const keys = await this.redis.keys(`${this.prefix}:*`);
    if (keys.length > 0) {
      return this.redis.del(...keys);
    }
    return 0;
  }

  generateId() {
    return require('crypto').randomBytes(32).toString('hex');
  }
}

// Express middleware
function sessionMiddleware(store) {
  return async (req, res, next) => {
    const sessionId = req.cookies?.sessionId;

    if (sessionId) {
      req.session = await store.get(sessionId);
    }

    if (!req.session) {
      req.session = await store.create();
      res.cookie('sessionId', req.session.id, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: store.ttl * 1000
      });
    }

    // Save session on response
    const originalEnd = res.end.bind(res);
    res.end = async (...args) => {
      await store.set(req.session.id, req.session.data);
      originalEnd(...args);
    };

    next();
  };
}
```

## Pub/Sub Messaging

### Pub/Sub Implementation

```javascript
class RedisPubSub {
  constructor(redis) {
    this.publisher = redis;
    this.subscriber = redis.duplicate();
    this.handlers = new Map();
    this.patterns = new Map();
  }

  async subscribe(channel, handler) {
    if (!this.handlers.has(channel)) {
      this.handlers.set(channel, new Set());
      await this.subscriber.subscribe(channel);
    }
    this.handlers.get(channel).add(handler);

    // Set up message handler once
    if (this.handlers.size === 1 && this.patterns.size === 0) {
      this.setupMessageHandler();
    }

    return () => this.unsubscribe(channel, handler);
  }

  async psubscribe(pattern, handler) {
    if (!this.patterns.has(pattern)) {
      this.patterns.set(pattern, new Set());
      await this.subscriber.psubscribe(pattern);
    }
    this.patterns.get(pattern).add(handler);

    if (this.handlers.size === 0 && this.patterns.size === 1) {
      this.setupMessageHandler();
    }

    return () => this.punsubscribe(pattern, handler);
  }

  setupMessageHandler() {
    this.subscriber.on('message', (channel, message) => {
      const handlers = this.handlers.get(channel);
      if (handlers) {
        const data = this.parseMessage(message);
        handlers.forEach(handler => handler(data, channel));
      }
    });

    this.subscriber.on('pmessage', (pattern, channel, message) => {
      const handlers = this.patterns.get(pattern);
      if (handlers) {
        const data = this.parseMessage(message);
        handlers.forEach(handler => handler(data, channel, pattern));
      }
    });
  }

  parseMessage(message) {
    try {
      return JSON.parse(message);
    } catch {
      return message;
    }
  }

  async unsubscribe(channel, handler) {
    const handlers = this.handlers.get(channel);
    if (handlers) {
      handlers.delete(handler);
      if (handlers.size === 0) {
        this.handlers.delete(channel);
        await this.subscriber.unsubscribe(channel);
      }
    }
  }

  async punsubscribe(pattern, handler) {
    const handlers = this.patterns.get(pattern);
    if (handlers) {
      handlers.delete(handler);
      if (handlers.size === 0) {
        this.patterns.delete(pattern);
        await this.subscriber.punsubscribe(pattern);
      }
    }
  }

  async publish(channel, data) {
    const message = typeof data === 'string' ? data : JSON.stringify(data);
    return this.publisher.publish(channel, message);
  }

  async close() {
    await this.subscriber.quit();
  }
}

// Event emitter wrapper
class RedisEventEmitter {
  constructor(redis, namespace = 'events') {
    this.pubsub = new RedisPubSub(redis);
    this.namespace = namespace;
  }

  channel(event) {
    return `${this.namespace}:${event}`;
  }

  async emit(event, data) {
    return this.pubsub.publish(this.channel(event), {
      event,
      data,
      timestamp: Date.now()
    });
  }

  async on(event, handler) {
    return this.pubsub.subscribe(this.channel(event), (message) => {
      handler(message.data, message);
    });
  }

  async onAny(handler) {
    return this.pubsub.psubscribe(`${this.namespace}:*`, (message, channel) => {
      handler(message.event, message.data, message);
    });
  }
}
```

## Rate Limiting and Queues

### Rate Limiter

```javascript
class RateLimiter {
  constructor(redis, options = {}) {
    this.redis = redis;
    this.prefix = options.prefix || 'rl';
  }

  // Fixed window rate limiting
  async fixedWindow(key, limit, windowSec) {
    const redisKey = `${this.prefix}:fw:${key}`;
    const current = await this.redis.incr(redisKey);

    if (current === 1) {
      await this.redis.expire(redisKey, windowSec);
    }

    const ttl = await this.redis.ttl(redisKey);

    return {
      allowed: current <= limit,
      current,
      limit,
      remaining: Math.max(0, limit - current),
      resetIn: ttl
    };
  }

  // Sliding window rate limiting
  async slidingWindow(key, limit, windowMs) {
    const redisKey = `${this.prefix}:sw:${key}`;
    const now = Date.now();
    const windowStart = now - windowMs;

    const pipeline = this.redis.pipeline();

    // Remove old entries
    pipeline.zremrangebyscore(redisKey, 0, windowStart);

    // Add current request
    pipeline.zadd(redisKey, now, `${now}-${Math.random()}`);

    // Count requests in window
    pipeline.zcard(redisKey);

    // Set TTL
    pipeline.expire(redisKey, Math.ceil(windowMs / 1000));

    const results = await pipeline.exec();
    const count = results[2][1];

    return {
      allowed: count <= limit,
      current: count,
      limit,
      remaining: Math.max(0, limit - count)
    };
  }

  // Token bucket algorithm
  async tokenBucket(key, bucketSize, refillRate, refillInterval) {
    const redisKey = `${this.prefix}:tb:${key}`;
    const now = Date.now();

    const script = `
      local key = KEYS[1]
      local bucket_size = tonumber(ARGV[1])
      local refill_rate = tonumber(ARGV[2])
      local refill_interval = tonumber(ARGV[3])
      local now = tonumber(ARGV[4])

      local bucket = redis.call('HMGET', key, 'tokens', 'last_refill')
      local tokens = tonumber(bucket[1]) or bucket_size
      local last_refill = tonumber(bucket[2]) or now

      -- Calculate refill
      local elapsed = now - last_refill
      local refills = math.floor(elapsed / refill_interval)
      tokens = math.min(bucket_size, tokens + refills * refill_rate)

      if tokens >= 1 then
        tokens = tokens - 1
        redis.call('HMSET', key, 'tokens', tokens, 'last_refill', now)
        redis.call('EXPIRE', key, refill_interval * 10)
        return {1, tokens}
      else
        redis.call('HMSET', key, 'tokens', tokens, 'last_refill', last_refill + refills * refill_interval)
        redis.call('EXPIRE', key, refill_interval * 10)
        return {0, tokens}
      end
    `;

    const result = await this.redis.eval(
      script,
      1,
      redisKey,
      bucketSize,
      refillRate,
      refillInterval,
      now
    );

    return {
      allowed: result[0] === 1,
      remaining: result[1],
      limit: bucketSize
    };
  }
}

// Express middleware
function rateLimitMiddleware(limiter, options = {}) {
  const { limit = 100, window = 60, keyFn = (req) => req.ip } = options;

  return async (req, res, next) => {
    const key = keyFn(req);
    const result = await limiter.slidingWindow(key, limit, window * 1000);

    res.set({
      'X-RateLimit-Limit': result.limit,
      'X-RateLimit-Remaining': result.remaining,
      'X-RateLimit-Reset': Math.ceil(Date.now() / 1000) + window
    });

    if (!result.allowed) {
      return res.status(429).json({
        error: 'Too Many Requests',
        retryAfter: window
      });
    }

    next();
  };
}
```

## Production Best Practices

### Connection Management

```javascript
class ProductionRedis {
  constructor(config) {
    this.config = config;
    this.client = null;
  }

  async connect() {
    this.client = new Redis({
      host: this.config.host,
      port: this.config.port,
      password: this.config.password,

      // Retry configuration
      retryStrategy: (times) => {
        if (times > 10) {
          console.error('Redis: Max retries exceeded');
          return null; // Stop retrying
        }
        return Math.min(times * 100, 3000);
      },

      // Reconnect on error
      reconnectOnError: (err) => {
        const targetErrors = ['READONLY', 'ECONNRESET'];
        return targetErrors.some(e => err.message.includes(e));
      },

      // Connection settings
      connectTimeout: 10000,
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      enableOfflineQueue: true,

      // Keep alive
      keepAlive: 30000
    });

    // Monitor events
    this.setupEventHandlers();

    await new Promise((resolve, reject) => {
      this.client.once('ready', resolve);
      this.client.once('error', reject);
    });

    return this.client;
  }

  setupEventHandlers() {
    this.client.on('connect', () => {
      console.log('Redis: Connected');
    });

    this.client.on('ready', () => {
      console.log('Redis: Ready');
    });

    this.client.on('error', (err) => {
      console.error('Redis: Error', err.message);
    });

    this.client.on('close', () => {
      console.log('Redis: Connection closed');
    });

    this.client.on('reconnecting', (delay) => {
      console.log(`Redis: Reconnecting in ${delay}ms`);
    });

    this.client.on('end', () => {
      console.log('Redis: Connection ended');
    });
  }

  // Health check
  async healthCheck() {
    try {
      const start = Date.now();
      await this.client.ping();
      return {
        healthy: true,
        latency: Date.now() - start
      };
    } catch (err) {
      return {
        healthy: false,
        error: err.message
      };
    }
  }

  async close() {
    if (this.client) {
      await this.client.quit();
    }
  }
}
```

## Summary

Key concepts covered:
- Redis data structures and their use cases
- Connection management and clustering
- Caching patterns (cache-aside, write-through, SWR)
- Multi-level caching strategies
- Session management
- Pub/Sub messaging
- Rate limiting algorithms
- Production best practices

Best practices:
1. Use connection pooling
2. Set appropriate TTLs for cached data
3. Use pipelines for multiple operations
4. Implement proper error handling
5. Monitor memory usage
6. Use appropriate data structures
7. Implement cache invalidation strategies
8. Consider Redis Cluster for scaling

## Questions to Consider

1. When should you use Redis vs in-memory caching?
2. How do you handle cache stampede?
3. What data structures fit your use case best?
4. How do you implement cache invalidation?
5. What monitoring metrics are important for Redis?
