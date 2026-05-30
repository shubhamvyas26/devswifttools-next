---
title: "Part 31: Message Queues with RabbitMQ and Redis"
description: "Implementing asynchronous communication patterns for scalable Node.js applications with RabbitMQ, Redis, and Bull queue"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "rabbitmq", "redis", "message-queues", "async-processing"]
difficulty: "Advanced"
readtime: "30"
---

# Part 31: Message Queues with RabbitMQ and Redis

Implementing asynchronous communication patterns for scalable Node.js applications.

## Table of Contents
1. Introduction to Message Queues
2. RabbitMQ Fundamentals
3. RabbitMQ Exchange Types
4. Redis as a Message Broker
5. Bull Queue for Job Processing
6. Message Patterns
7. Dead Letter Queues
8. Message Serialization
9. Monitoring and Management
10. Production Best Practices

## 1. Introduction to Message Queues

Message queues enable asynchronous communication between services, improving scalability and reliability.

### Message Queue Architecture

```
Producer to Consumer Flow:
+----------+      +---------+      +----------+
| Producer | ---> |  Queue  | ---> | Consumer |
+----------+      +---------+      +----------+

Publish-Subscribe Pattern:
+----------+      +----------+      +------------+
| Producer | ---> | Exchange | ---> | Queue A    | ---> Consumer A
+----------+      +----------+      +------------+
                       |
                       +--------> +------------+
                                  | Queue B    | ---> Consumer B
                                  +------------+

Work Queue Pattern:
+----------+      +---------+      +------------+
| Producer | ---> |  Queue  | ---> | Worker 1   |
+----------+      +---------+      +------------+
                       |
                       +--------> +------------+
                                  | Worker 2   |
                                  +------------+
```

### Basic Message Queue Interface

```javascript
// shared/messaging/interface.js
class MessageQueue {
  async connect() {
    throw new Error('Not implemented');
  }

  async disconnect() {
    throw new Error('Not implemented');
  }

  async publish(queue, message, options) {
    throw new Error('Not implemented');
  }

  async subscribe(queue, handler, options) {
    throw new Error('Not implemented');
  }

  async ack(message) {
    throw new Error('Not implemented');
  }

  async nack(message, requeue) {
    throw new Error('Not implemented');
  }
}

// Message wrapper
class Message {
  constructor(data) {
    this.id = data.id || generateId();
    this.type = data.type;
    this.payload = data.payload;
    this.metadata = {
      timestamp: new Date().toISOString(),
      correlationId: data.correlationId || generateId(),
      ...data.metadata
    };
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      payload: this.payload,
      metadata: this.metadata
    };
  }

  static fromJSON(json) {
    return new Message({
      id: json.id,
      type: json.type,
      payload: json.payload,
      correlationId: json.metadata?.correlationId,
      metadata: json.metadata
    });
  }
}

function generateId() {
  return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

module.exports = { MessageQueue, Message, generateId };
```

## 2. RabbitMQ Fundamentals

### Connection Management

```javascript
// shared/messaging/rabbitmq/connection.js
const amqp = require('amqplib');
const { EventEmitter } = require('events');

class RabbitMQConnection extends EventEmitter {
  constructor(options = {}) {
    super();

    this.url = options.url || process.env.RABBITMQ_URL || 'amqp://localhost';
    this.connection = null;
    this.channels = new Map();
    this.reconnecting = false;

    this.options = {
      reconnectInterval: options.reconnectInterval || 5000,
      maxReconnectAttempts: options.maxReconnectAttempts || 10,
      heartbeat: options.heartbeat || 60
    };
  }

  async connect() {
    try {
      this.connection = await amqp.connect(this.url, {
        heartbeat: this.options.heartbeat
      });

      this.setupConnectionHandlers();
      this.emit('connected');

      console.log('Connected to RabbitMQ');
      return this;
    } catch (error) {
      console.error('Failed to connect to RabbitMQ:', error.message);
      await this.reconnect();
    }
  }

  setupConnectionHandlers() {
    this.connection.on('error', (err) => {
      console.error('RabbitMQ connection error:', err.message);
      this.emit('error', err);
    });

    this.connection.on('close', () => {
      console.log('RabbitMQ connection closed');
      this.emit('disconnected');
      this.reconnect();
    });

    this.connection.on('blocked', (reason) => {
      console.warn('RabbitMQ connection blocked:', reason);
      this.emit('blocked', reason);
    });

    this.connection.on('unblocked', () => {
      console.log('RabbitMQ connection unblocked');
      this.emit('unblocked');
    });
  }

  async reconnect() {
    if (this.reconnecting) return;
    this.reconnecting = true;

    let attempts = 0;

    while (attempts < this.options.maxReconnectAttempts) {
      attempts++;
      console.log(`Reconnecting to RabbitMQ (attempt ${attempts})...`);

      try {
        await new Promise(resolve =>
          setTimeout(resolve, this.options.reconnectInterval)
        );

        await this.connect();
        this.reconnecting = false;

        // Recreate channels
        for (const [name, channelInfo] of this.channels) {
          const newChannel = await this.createChannel(name);
          channelInfo.channel = newChannel;
        }

        this.emit('reconnected');
        return;
      } catch (error) {
        console.error(`Reconnection attempt ${attempts} failed:`, error.message);
      }
    }

    console.error('Max reconnection attempts reached');
    this.emit('maxReconnectAttemptsReached');
    process.exit(1);
  }

  async createChannel(name = 'default') {
    if (!this.connection) {
      throw new Error('Not connected to RabbitMQ');
    }

    const channel = await this.connection.createChannel();

    channel.on('error', (err) => {
      console.error(`Channel ${name} error:`, err.message);
      this.emit('channelError', { name, error: err });
    });

    channel.on('close', () => {
      console.log(`Channel ${name} closed`);
      this.emit('channelClosed', { name });
    });

    this.channels.set(name, { channel, name });
    return channel;
  }

  async createConfirmChannel(name = 'confirm') {
    if (!this.connection) {
      throw new Error('Not connected to RabbitMQ');
    }

    const channel = await this.connection.createConfirmChannel();
    this.channels.set(name, { channel, name, confirm: true });
    return channel;
  }

  getChannel(name = 'default') {
    const channelInfo = this.channels.get(name);
    return channelInfo?.channel;
  }

  async close() {
    for (const [name, channelInfo] of this.channels) {
      try {
        await channelInfo.channel.close();
      } catch (error) {
        console.error(`Error closing channel ${name}:`, error.message);
      }
    }

    this.channels.clear();

    if (this.connection) {
      await this.connection.close();
      this.connection = null;
    }

    console.log('RabbitMQ connection closed');
  }
}

module.exports = { RabbitMQConnection };
```

### Producer Implementation

```javascript
// shared/messaging/rabbitmq/producer.js
const { Message } = require('../interface');

class RabbitMQProducer {
  constructor(connection, options = {}) {
    this.connection = connection;
    this.channelName = options.channelName || 'producer';
    this.confirmMode = options.confirmMode || false;
    this.channel = null;
  }

  async initialize() {
    if (this.confirmMode) {
      this.channel = await this.connection.createConfirmChannel(this.channelName);
    } else {
      this.channel = await this.connection.createChannel(this.channelName);
    }

    // Set prefetch for fair dispatch
    await this.channel.prefetch(1);

    return this;
  }

  async assertQueue(queue, options = {}) {
    return this.channel.assertQueue(queue, {
      durable: true,
      ...options
    });
  }

  async assertExchange(exchange, type = 'direct', options = {}) {
    return this.channel.assertExchange(exchange, type, {
      durable: true,
      ...options
    });
  }

  async bindQueue(queue, exchange, routingKey = '') {
    return this.channel.bindQueue(queue, exchange, routingKey);
  }

  async sendToQueue(queue, message, options = {}) {
    const msg = message instanceof Message ? message : new Message({
      type: options.type || 'message',
      payload: message,
      correlationId: options.correlationId
    });

    const content = Buffer.from(JSON.stringify(msg.toJSON()));

    const publishOptions = {
      persistent: true,
      contentType: 'application/json',
      messageId: msg.id,
      correlationId: msg.metadata.correlationId,
      timestamp: Date.now(),
      headers: options.headers || {},
      ...options
    };

    if (this.confirmMode) {
      return new Promise((resolve, reject) => {
        this.channel.sendToQueue(queue, content, publishOptions, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve({ messageId: msg.id, queue });
          }
        });
      });
    }

    const success = this.channel.sendToQueue(queue, content, publishOptions);

    if (!success) {
      // Channel buffer is full, wait for drain
      await new Promise(resolve => this.channel.once('drain', resolve));
    }

    return { messageId: msg.id, queue };
  }

  async publish(exchange, routingKey, message, options = {}) {
    const msg = message instanceof Message ? message : new Message({
      type: routingKey,
      payload: message,
      correlationId: options.correlationId
    });

    const content = Buffer.from(JSON.stringify(msg.toJSON()));

    const publishOptions = {
      persistent: true,
      contentType: 'application/json',
      messageId: msg.id,
      correlationId: msg.metadata.correlationId,
      timestamp: Date.now(),
      headers: options.headers || {},
      ...options
    };

    if (this.confirmMode) {
      return new Promise((resolve, reject) => {
        this.channel.publish(exchange, routingKey, content, publishOptions, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve({ messageId: msg.id, exchange, routingKey });
          }
        });
      });
    }

    const success = this.channel.publish(exchange, routingKey, content, publishOptions);

    if (!success) {
      await new Promise(resolve => this.channel.once('drain', resolve));
    }

    return { messageId: msg.id, exchange, routingKey };
  }

  async publishBatch(exchange, messages) {
    const results = [];

    for (const { routingKey, message, options } of messages) {
      const result = await this.publish(exchange, routingKey, message, options);
      results.push(result);
    }

    return results;
  }
}

module.exports = { RabbitMQProducer };
```

### Consumer Implementation

```javascript
// shared/messaging/rabbitmq/consumer.js
const { Message } = require('../interface');

class RabbitMQConsumer {
  constructor(connection, options = {}) {
    this.connection = connection;
    this.channelName = options.channelName || 'consumer';
    this.prefetch = options.prefetch || 10;
    this.channel = null;
    this.consumerTags = new Map();
  }

  async initialize() {
    this.channel = await this.connection.createChannel(this.channelName);
    await this.channel.prefetch(this.prefetch);
    return this;
  }

  async consume(queue, handler, options = {}) {
    // Assert queue exists
    await this.channel.assertQueue(queue, {
      durable: true,
      ...options.queueOptions
    });

    const consumerOptions = {
      noAck: options.noAck || false,
      exclusive: options.exclusive || false
    };

    const { consumerTag } = await this.channel.consume(
      queue,
      async (msg) => {
        if (!msg) {
          console.log(`Consumer cancelled for queue: ${queue}`);
          return;
        }

        const startTime = Date.now();
        let parsedMessage;

        try {
          // Parse message
          const content = msg.content.toString();
          parsedMessage = Message.fromJSON(JSON.parse(content));

          // Execute handler
          await handler(parsedMessage, {
            ack: () => this.ack(msg),
            nack: (requeue = true) => this.nack(msg, requeue),
            reject: () => this.reject(msg),
            properties: msg.properties,
            fields: msg.fields
          });

          // Auto-ack if configured
          if (options.autoAck && !consumerOptions.noAck) {
            this.ack(msg);
          }

          console.log(`Processed message ${parsedMessage.id} in ${Date.now() - startTime}ms`);
        } catch (error) {
          console.error(`Error processing message:`, error);

          if (!consumerOptions.noAck) {
            // Determine if we should requeue
            const retries = (msg.properties.headers?.['x-retry-count'] || 0);
            const maxRetries = options.maxRetries || 3;

            if (retries < maxRetries) {
              // Requeue with retry count
              await this.requeueWithRetry(queue, msg, retries + 1, options.retryDelay);
              this.ack(msg);
            } else {
              // Send to dead letter queue or reject
              if (options.onMaxRetries) {
                await options.onMaxRetries(parsedMessage || msg, error);
              }
              this.reject(msg);
            }
          }
        }
      },
      consumerOptions
    );

    this.consumerTags.set(queue, consumerTag);
    console.log(`Consuming from queue: ${queue}`);

    return consumerTag;
  }

  async requeueWithRetry(queue, originalMsg, retryCount, delay = 1000) {
    // Create delay queue if using delayed retry
    if (delay > 0) {
      const delayQueue = `${queue}.delay.${delay}`;
      await this.channel.assertQueue(delayQueue, {
        durable: true,
        deadLetterExchange: '',
        deadLetterRoutingKey: queue,
        messageTtl: delay
      });

      this.channel.sendToQueue(delayQueue, originalMsg.content, {
        ...originalMsg.properties,
        headers: {
          ...originalMsg.properties.headers,
          'x-retry-count': retryCount
        }
      });
    } else {
      this.channel.sendToQueue(queue, originalMsg.content, {
        ...originalMsg.properties,
        headers: {
          ...originalMsg.properties.headers,
          'x-retry-count': retryCount
        }
      });
    }
  }

  ack(msg) {
    this.channel.ack(msg);
  }

  nack(msg, requeue = true) {
    this.channel.nack(msg, false, requeue);
  }

  reject(msg) {
    this.channel.reject(msg, false);
  }

  async cancel(queue) {
    const consumerTag = this.consumerTags.get(queue);
    if (consumerTag) {
      await this.channel.cancel(consumerTag);
      this.consumerTags.delete(queue);
      console.log(`Cancelled consumer for queue: ${queue}`);
    }
  }

  async cancelAll() {
    for (const [queue, consumerTag] of this.consumerTags) {
      await this.channel.cancel(consumerTag);
    }
    this.consumerTags.clear();
  }
}

module.exports = { RabbitMQConsumer };
```

## 3. RabbitMQ Exchange Types

### Direct Exchange

```javascript
// examples/direct-exchange.js
const { RabbitMQConnection } = require('./connection');
const { RabbitMQProducer } = require('./producer');
const { RabbitMQConsumer } = require('./consumer');

async function setupDirectExchange() {
  const connection = new RabbitMQConnection();
  await connection.connect();

  const producer = new RabbitMQProducer(connection, { confirmMode: true });
  await producer.initialize();

  // Setup direct exchange
  const exchangeName = 'orders.direct';
  await producer.assertExchange(exchangeName, 'direct');

  // Create queues for different order statuses
  await producer.assertQueue('orders.new');
  await producer.assertQueue('orders.processing');
  await producer.assertQueue('orders.completed');

  // Bind queues to exchange with routing keys
  await producer.bindQueue('orders.new', exchangeName, 'order.created');
  await producer.bindQueue('orders.processing', exchangeName, 'order.processing');
  await producer.bindQueue('orders.completed', exchangeName, 'order.completed');

  // Publish messages with specific routing keys
  await producer.publish(exchangeName, 'order.created', {
    orderId: '123',
    items: [{ product: 'Widget', quantity: 2 }]
  });

  await producer.publish(exchangeName, 'order.processing', {
    orderId: '123',
    status: 'processing'
  });

  // Setup consumers
  const consumer = new RabbitMQConsumer(connection);
  await consumer.initialize();

  await consumer.consume('orders.new', async (message, ctx) => {
    console.log('New order received:', message.payload);
    ctx.ack();
  });

  await consumer.consume('orders.processing', async (message, ctx) => {
    console.log('Order processing:', message.payload);
    ctx.ack();
  });
}
```

### Topic Exchange

```javascript
// examples/topic-exchange.js
async function setupTopicExchange() {
  const connection = new RabbitMQConnection();
  await connection.connect();

  const producer = new RabbitMQProducer(connection);
  await producer.initialize();

  // Setup topic exchange
  const exchangeName = 'events.topic';
  await producer.assertExchange(exchangeName, 'topic');

  // Create queues with different bindings
  await producer.assertQueue('all-orders');
  await producer.assertQueue('us-orders');
  await producer.assertQueue('order-errors');

  // Bind with patterns
  // * matches exactly one word
  // # matches zero or more words
  await producer.bindQueue('all-orders', exchangeName, 'order.*.*');
  await producer.bindQueue('us-orders', exchangeName, 'order.*.us');
  await producer.bindQueue('order-errors', exchangeName, 'order.error.#');

  // Publish events
  await producer.publish(exchangeName, 'order.created.us', {
    orderId: '123',
    region: 'us'
  }); // Goes to all-orders and us-orders

  await producer.publish(exchangeName, 'order.created.eu', {
    orderId: '124',
    region: 'eu'
  }); // Goes to all-orders only

  await producer.publish(exchangeName, 'order.error.payment.failed', {
    orderId: '125',
    error: 'Payment declined'
  }); // Goes to order-errors
}
```

### Fanout Exchange

```javascript
// examples/fanout-exchange.js
async function setupFanoutExchange() {
  const connection = new RabbitMQConnection();
  await connection.connect();

  const producer = new RabbitMQProducer(connection);
  await producer.initialize();

  // Setup fanout exchange for broadcasting
  const exchangeName = 'notifications.fanout';
  await producer.assertExchange(exchangeName, 'fanout');

  // Create queues for different notification handlers
  const queues = [
    'notifications.email',
    'notifications.sms',
    'notifications.push',
    'notifications.webhook'
  ];

  for (const queue of queues) {
    await producer.assertQueue(queue);
    await producer.bindQueue(queue, exchangeName, ''); // Routing key ignored for fanout
  }

  // Broadcast notification to all handlers
  await producer.publish(exchangeName, '', {
    type: 'order_shipped',
    userId: 'user123',
    orderId: 'order456',
    message: 'Your order has been shipped!'
  });

  // Setup consumers
  const consumer = new RabbitMQConsumer(connection);
  await consumer.initialize();

  await consumer.consume('notifications.email', async (message, ctx) => {
    console.log('Sending email notification:', message.payload);
    // Send email
    ctx.ack();
  });

  await consumer.consume('notifications.sms', async (message, ctx) => {
    console.log('Sending SMS notification:', message.payload);
    // Send SMS
    ctx.ack();
  });

  await consumer.consume('notifications.push', async (message, ctx) => {
    console.log('Sending push notification:', message.payload);
    // Send push notification
    ctx.ack();
  });
}
```

### Headers Exchange

```javascript
// examples/headers-exchange.js
async function setupHeadersExchange() {
  const connection = new RabbitMQConnection();
  await connection.connect();

  const producer = new RabbitMQProducer(connection);
  await producer.initialize();

  const channel = producer.channel;

  // Setup headers exchange
  const exchangeName = 'logs.headers';
  await channel.assertExchange(exchangeName, 'headers');

  // Create queues with header bindings
  await channel.assertQueue('logs.critical');
  await channel.assertQueue('logs.errors-production');
  await channel.assertQueue('logs.all-debug');

  // Bind with header matching
  // x-match: all - all headers must match
  // x-match: any - at least one header must match
  await channel.bindQueue('logs.critical', exchangeName, '', {
    'x-match': 'all',
    'level': 'critical',
    'notify': 'true'
  });

  await channel.bindQueue('logs.errors-production', exchangeName, '', {
    'x-match': 'all',
    'level': 'error',
    'environment': 'production'
  });

  await channel.bindQueue('logs.all-debug', exchangeName, '', {
    'x-match': 'any',
    'level': 'debug'
  });

  // Publish with headers
  await producer.publish(exchangeName, '', {
    message: 'Critical system error',
    timestamp: new Date().toISOString()
  }, {
    headers: {
      'level': 'critical',
      'notify': 'true',
      'environment': 'production'
    }
  }); // Goes to logs.critical

  await producer.publish(exchangeName, '', {
    message: 'Database connection error',
    timestamp: new Date().toISOString()
  }, {
    headers: {
      'level': 'error',
      'environment': 'production'
    }
  }); // Goes to logs.errors-production
}
```

## 4. Redis as a Message Broker

### Redis Pub/Sub

```javascript
// shared/messaging/redis/pubsub.js
const Redis = require('ioredis');

class RedisPubSub {
  constructor(options = {}) {
    this.publisherOptions = {
      host: options.host || process.env.REDIS_HOST || 'localhost',
      port: options.port || process.env.REDIS_PORT || 6379,
      password: options.password || process.env.REDIS_PASSWORD,
      maxRetriesPerRequest: 3
    };

    this.publisher = null;
    this.subscriber = null;
    this.handlers = new Map();
    this.patternHandlers = new Map();
  }

  async connect() {
    this.publisher = new Redis(this.publisherOptions);
    this.subscriber = new Redis(this.publisherOptions);

    // Setup event handlers
    this.subscriber.on('message', (channel, message) => {
      this.handleMessage(channel, message);
    });

    this.subscriber.on('pmessage', (pattern, channel, message) => {
      this.handlePatternMessage(pattern, channel, message);
    });

    this.publisher.on('error', (err) => {
      console.error('Redis publisher error:', err);
    });

    this.subscriber.on('error', (err) => {
      console.error('Redis subscriber error:', err);
    });

    console.log('Connected to Redis Pub/Sub');
    return this;
  }

  handleMessage(channel, message) {
    const handler = this.handlers.get(channel);
    if (handler) {
      try {
        const parsed = JSON.parse(message);
        handler(parsed, channel);
      } catch (error) {
        console.error(`Error handling message on ${channel}:`, error);
      }
    }
  }

  handlePatternMessage(pattern, channel, message) {
    const handler = this.patternHandlers.get(pattern);
    if (handler) {
      try {
        const parsed = JSON.parse(message);
        handler(parsed, channel, pattern);
      } catch (error) {
        console.error(`Error handling pattern message on ${channel}:`, error);
      }
    }
  }

  async publish(channel, message) {
    const payload = typeof message === 'string' ? message : JSON.stringify(message);
    const count = await this.publisher.publish(channel, payload);
    return { channel, subscriberCount: count };
  }

  async subscribe(channel, handler) {
    this.handlers.set(channel, handler);
    await this.subscriber.subscribe(channel);
    console.log(`Subscribed to channel: ${channel}`);
  }

  async psubscribe(pattern, handler) {
    this.patternHandlers.set(pattern, handler);
    await this.subscriber.psubscribe(pattern);
    console.log(`Subscribed to pattern: ${pattern}`);
  }

  async unsubscribe(channel) {
    this.handlers.delete(channel);
    await this.subscriber.unsubscribe(channel);
  }

  async punsubscribe(pattern) {
    this.patternHandlers.delete(pattern);
    await this.subscriber.punsubscribe(pattern);
  }

  async disconnect() {
    await this.publisher.quit();
    await this.subscriber.quit();
    console.log('Disconnected from Redis Pub/Sub');
  }
}

module.exports = { RedisPubSub };
```

### Redis Streams

```javascript
// shared/messaging/redis/streams.js
const Redis = require('ioredis');

class RedisStreams {
  constructor(options = {}) {
    this.redis = new Redis({
      host: options.host || process.env.REDIS_HOST || 'localhost',
      port: options.port || process.env.REDIS_PORT || 6379,
      password: options.password || process.env.REDIS_PASSWORD
    });

    this.consumerGroup = options.consumerGroup || 'default-group';
    this.consumerName = options.consumerName || `consumer-${process.pid}`;
  }

  async createConsumerGroup(stream, group = this.consumerGroup) {
    try {
      await this.redis.xgroup('CREATE', stream, group, '0', 'MKSTREAM');
      console.log(`Created consumer group ${group} for stream ${stream}`);
    } catch (error) {
      if (!error.message.includes('BUSYGROUP')) {
        throw error;
      }
      // Group already exists
    }
  }

  async addMessage(stream, data, id = '*') {
    const fields = [];
    for (const [key, value] of Object.entries(data)) {
      fields.push(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
    }

    const messageId = await this.redis.xadd(stream, id, ...fields);
    return messageId;
  }

  async readMessages(stream, count = 10, block = 5000) {
    const messages = await this.redis.xread(
      'COUNT', count,
      'BLOCK', block,
      'STREAMS', stream, '$'
    );

    if (!messages) return [];

    return this.parseMessages(messages);
  }

  async readGroupMessages(stream, group = this.consumerGroup, consumer = this.consumerName, count = 10, block = 5000) {
    const messages = await this.redis.xreadgroup(
      'GROUP', group, consumer,
      'COUNT', count,
      'BLOCK', block,
      'STREAMS', stream, '>'
    );

    if (!messages) return [];

    return this.parseMessages(messages);
  }

  async readPendingMessages(stream, group = this.consumerGroup, consumer = this.consumerName, count = 10) {
    // Read messages that were delivered but not acknowledged
    const messages = await this.redis.xreadgroup(
      'GROUP', group, consumer,
      'COUNT', count,
      'STREAMS', stream, '0'
    );

    if (!messages) return [];

    return this.parseMessages(messages);
  }

  parseMessages(rawMessages) {
    const parsed = [];

    for (const [stream, entries] of rawMessages) {
      for (const [id, fields] of entries) {
        const data = {};
        for (let i = 0; i < fields.length; i += 2) {
          const key = fields[i];
          const value = fields[i + 1];
          try {
            data[key] = JSON.parse(value);
          } catch {
            data[key] = value;
          }
        }
        parsed.push({ stream, id, data });
      }
    }

    return parsed;
  }

  async ack(stream, group, ...ids) {
    return this.redis.xack(stream, group, ...ids);
  }

  async claim(stream, group, consumer, minIdleTime, ...ids) {
    // Claim pending messages from other consumers
    return this.redis.xclaim(stream, group, consumer, minIdleTime, ...ids);
  }

  async getPendingInfo(stream, group) {
    return this.redis.xpending(stream, group);
  }

  async trim(stream, maxLen) {
    return this.redis.xtrim(stream, 'MAXLEN', '~', maxLen);
  }

  async getStreamInfo(stream) {
    return this.redis.xinfo('STREAM', stream);
  }

  // Consumer loop
  async consume(stream, handler, options = {}) {
    const group = options.group || this.consumerGroup;
    const consumer = options.consumer || this.consumerName;
    const count = options.count || 10;
    const block = options.block || 5000;

    await this.createConsumerGroup(stream, group);

    let running = true;

    const processMessages = async () => {
      while (running) {
        try {
          // First, process pending messages
          const pending = await this.readPendingMessages(stream, group, consumer, count);
          for (const message of pending) {
            await this.processMessage(message, handler, stream, group);
          }

          // Then, read new messages
          const messages = await this.readGroupMessages(stream, group, consumer, count, block);
          for (const message of messages) {
            await this.processMessage(message, handler, stream, group);
          }
        } catch (error) {
          console.error('Error consuming messages:', error);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    };

    processMessages();

    return {
      stop: () => { running = false; }
    };
  }

  async processMessage(message, handler, stream, group) {
    try {
      await handler(message);
      await this.ack(stream, group, message.id);
    } catch (error) {
      console.error(`Error processing message ${message.id}:`, error);
      // Message will remain pending for retry
    }
  }

  async disconnect() {
    await this.redis.quit();
  }
}

module.exports = { RedisStreams };
```

## 5. Bull Queue for Job Processing

### Bull Queue Setup

```javascript
// shared/queues/bullQueue.js
const Queue = require('bull');
const Redis = require('ioredis');

class BullQueueManager {
  constructor(options = {}) {
    this.redisOptions = {
      host: options.host || process.env.REDIS_HOST || 'localhost',
      port: options.port || process.env.REDIS_PORT || 6379,
      password: options.password || process.env.REDIS_PASSWORD,
      maxRetriesPerRequest: null
    };

    this.queues = new Map();
    this.defaultOptions = {
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 500,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000
        }
      },
      settings: {
        stalledInterval: 30000,
        maxStalledCount: 2
      }
    };
  }

  createQueue(name, options = {}) {
    if (this.queues.has(name)) {
      return this.queues.get(name);
    }

    const queue = new Queue(name, {
      redis: this.redisOptions,
      ...this.defaultOptions,
      ...options
    });

    this.setupQueueEvents(queue, name);
    this.queues.set(name, queue);

    return queue;
  }

  setupQueueEvents(queue, name) {
    queue.on('error', (error) => {
      console.error(`Queue ${name} error:`, error);
    });

    queue.on('waiting', (jobId) => {
      console.log(`Job ${jobId} waiting in queue ${name}`);
    });

    queue.on('active', (job) => {
      console.log(`Job ${job.id} started processing in queue ${name}`);
    });

    queue.on('completed', (job, result) => {
      console.log(`Job ${job.id} completed in queue ${name}`);
    });

    queue.on('failed', (job, error) => {
      console.error(`Job ${job.id} failed in queue ${name}:`, error.message);
    });

    queue.on('stalled', (job) => {
      console.warn(`Job ${job.id} stalled in queue ${name}`);
    });
  }

  getQueue(name) {
    return this.queues.get(name);
  }

  async closeAll() {
    for (const [name, queue] of this.queues) {
      await queue.close();
      console.log(`Closed queue: ${name}`);
    }
    this.queues.clear();
  }
}

// Job processors
class JobProcessor {
  constructor(queue, options = {}) {
    this.queue = queue;
    this.concurrency = options.concurrency || 5;
    this.handlers = new Map();
  }

  register(jobType, handler) {
    this.handlers.set(jobType, handler);
  }

  start() {
    this.queue.process(this.concurrency, async (job) => {
      const handler = this.handlers.get(job.name) || this.handlers.get('*');

      if (!handler) {
        throw new Error(`No handler registered for job type: ${job.name}`);
      }

      return handler(job);
    });

    console.log(`Job processor started with concurrency ${this.concurrency}`);
  }

  async stop() {
    await this.queue.pause(true);
    await this.queue.close();
  }
}

module.exports = { BullQueueManager, JobProcessor };
```

### Email Queue Example

```javascript
// services/notification-service/queues/emailQueue.js
const { BullQueueManager, JobProcessor } = require('../../../shared/queues/bullQueue');
const nodemailer = require('nodemailer');

class EmailQueue {
  constructor() {
    this.manager = new BullQueueManager();
    this.queue = this.manager.createQueue('emails', {
      limiter: {
        max: 100,
        duration: 60000 // 100 emails per minute
      }
    });

    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  async addEmail(emailData, options = {}) {
    const job = await this.queue.add('send-email', emailData, {
      priority: options.priority || 0,
      delay: options.delay || 0,
      attempts: options.attempts || 3,
      ...options
    });

    return job.id;
  }

  async addBulkEmails(emails, options = {}) {
    const jobs = emails.map(email => ({
      name: 'send-email',
      data: email,
      opts: options
    }));

    return this.queue.addBulk(jobs);
  }

  async scheduleEmail(emailData, sendAt) {
    const delay = new Date(sendAt).getTime() - Date.now();

    if (delay < 0) {
      throw new Error('Cannot schedule email in the past');
    }

    return this.queue.add('send-email', emailData, { delay });
  }

  async addRecurringEmail(emailData, repeatOptions) {
    // repeat: { cron: '0 9 * * *' } // Daily at 9 AM
    // repeat: { every: 3600000 } // Every hour
    return this.queue.add('send-email', emailData, {
      repeat: repeatOptions
    });
  }

  startProcessor() {
    const processor = new JobProcessor(this.queue, { concurrency: 10 });

    processor.register('send-email', async (job) => {
      const { to, subject, html, text, attachments } = job.data;

      job.progress(10);

      const mailOptions = {
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html,
        text,
        attachments
      };

      job.progress(50);

      const result = await this.transporter.sendMail(mailOptions);

      job.progress(100);

      return {
        messageId: result.messageId,
        accepted: result.accepted,
        rejected: result.rejected
      };
    });

    processor.start();

    return processor;
  }

  async getJobStatus(jobId) {
    const job = await this.queue.getJob(jobId);

    if (!job) {
      return null;
    }

    const state = await job.getState();
    const progress = job.progress();

    return {
      id: job.id,
      state,
      progress,
      data: job.data,
      attemptsMade: job.attemptsMade,
      failedReason: job.failedReason,
      finishedOn: job.finishedOn,
      processedOn: job.processedOn
    };
  }

  async getQueueStats() {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
      this.queue.getDelayedCount()
    ]);

    return { waiting, active, completed, failed, delayed };
  }
}

module.exports = new EmailQueue();
```

### Task Scheduler

```javascript
// services/scheduler/taskScheduler.js
const { BullQueueManager } = require('../../shared/queues/bullQueue');

class TaskScheduler {
  constructor() {
    this.manager = new BullQueueManager();
    this.queues = {
      daily: this.manager.createQueue('scheduled-daily'),
      hourly: this.manager.createQueue('scheduled-hourly'),
      custom: this.manager.createQueue('scheduled-custom')
    };
  }

  async scheduleDailyTask(taskName, taskData, options = {}) {
    const cronTime = options.time || '0 0 * * *'; // Default: midnight

    return this.queues.daily.add(taskName, taskData, {
      repeat: { cron: cronTime },
      jobId: `daily-${taskName}`,
      ...options
    });
  }

  async scheduleHourlyTask(taskName, taskData, options = {}) {
    return this.queues.hourly.add(taskName, taskData, {
      repeat: { cron: '0 * * * *' },
      jobId: `hourly-${taskName}`,
      ...options
    });
  }

  async scheduleAtInterval(taskName, taskData, intervalMs, options = {}) {
    return this.queues.custom.add(taskName, taskData, {
      repeat: { every: intervalMs },
      jobId: `interval-${taskName}`,
      ...options
    });
  }

  async scheduleOnce(taskName, taskData, runAt, options = {}) {
    const delay = new Date(runAt).getTime() - Date.now();

    return this.queues.custom.add(taskName, taskData, {
      delay: Math.max(0, delay),
      ...options
    });
  }

  async cancelScheduledTask(queueName, jobId) {
    const queue = this.queues[queueName];
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    const jobs = await queue.getRepeatableJobs();
    const job = jobs.find(j => j.id === jobId);

    if (job) {
      await queue.removeRepeatableByKey(job.key);
      return true;
    }

    return false;
  }

  async listScheduledTasks() {
    const tasks = [];

    for (const [name, queue] of Object.entries(this.queues)) {
      const repeatableJobs = await queue.getRepeatableJobs();
      tasks.push(...repeatableJobs.map(job => ({
        queue: name,
        ...job
      })));
    }

    return tasks;
  }

  registerProcessor(queueName, taskName, handler) {
    const queue = this.queues[queueName];
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    queue.process(taskName, handler);
  }
}

// Example usage
async function setupScheduledTasks() {
  const scheduler = new TaskScheduler();

  // Schedule daily report generation
  await scheduler.scheduleDailyTask('generate-daily-report', {
    reportType: 'sales',
    format: 'pdf'
  }, { time: '0 6 * * *' }); // 6 AM daily

  // Schedule hourly cache cleanup
  await scheduler.scheduleHourlyTask('cache-cleanup', {
    maxAge: 3600000
  });

  // Schedule custom interval health check
  await scheduler.scheduleAtInterval('health-check', {
    services: ['api', 'database', 'cache']
  }, 300000); // Every 5 minutes

  // Register processors
  scheduler.registerProcessor('daily', 'generate-daily-report', async (job) => {
    console.log('Generating daily report:', job.data);
    // Generate report logic
  });

  scheduler.registerProcessor('hourly', 'cache-cleanup', async (job) => {
    console.log('Running cache cleanup:', job.data);
    // Cleanup logic
  });

  scheduler.registerProcessor('custom', 'health-check', async (job) => {
    console.log('Running health check:', job.data);
    // Health check logic
  });
}

module.exports = { TaskScheduler };
```

## 6. Message Patterns

### Request-Reply Pattern

```javascript
// shared/messaging/patterns/requestReply.js
const { v4: uuidv4 } = require('uuid');

class RequestReplyClient {
  constructor(producer, consumer) {
    this.producer = producer;
    this.consumer = consumer;
    this.pendingRequests = new Map();
    this.replyQueue = null;
    this.initialized = false;
  }

  async initialize() {
    // Create exclusive reply queue
    const result = await this.producer.assertQueue('', {
      exclusive: true,
      autoDelete: true
    });
    this.replyQueue = result.queue;

    // Start consuming replies
    await this.consumer.consume(this.replyQueue, (message, ctx) => {
      const correlationId = message.metadata.correlationId;
      const pending = this.pendingRequests.get(correlationId);

      if (pending) {
        clearTimeout(pending.timeout);
        this.pendingRequests.delete(correlationId);

        if (message.payload.error) {
          pending.reject(new Error(message.payload.error));
        } else {
          pending.resolve(message.payload);
        }
      }

      ctx.ack();
    }, { noAck: false });

    this.initialized = true;
    return this;
  }

  async request(queue, payload, options = {}) {
    if (!this.initialized) {
      await this.initialize();
    }

    const correlationId = uuidv4();
    const timeout = options.timeout || 30000;

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.pendingRequests.delete(correlationId);
        reject(new Error(`Request timeout after ${timeout}ms`));
      }, timeout);

      this.pendingRequests.set(correlationId, {
        resolve,
        reject,
        timeout: timeoutId
      });

      this.producer.sendToQueue(queue, payload, {
        correlationId,
        replyTo: this.replyQueue
      });
    });
  }
}

class RequestReplyServer {
  constructor(consumer, producer) {
    this.consumer = consumer;
    this.producer = producer;
  }

  async handle(queue, handler) {
    await this.consumer.consume(queue, async (message, ctx) => {
      const { replyTo, correlationId } = ctx.properties;

      try {
        const result = await handler(message.payload);

        if (replyTo) {
          await this.producer.sendToQueue(replyTo, result, {
            correlationId
          });
        }

        ctx.ack();
      } catch (error) {
        if (replyTo) {
          await this.producer.sendToQueue(replyTo, {
            error: error.message
          }, {
            correlationId
          });
        }

        ctx.ack(); // Or nack based on error type
      }
    });
  }
}

module.exports = { RequestReplyClient, RequestReplyServer };
```

### Saga Orchestration Pattern

```javascript
// shared/messaging/patterns/sagaOrchestrator.js
class SagaOrchestrator {
  constructor(producer, consumer) {
    this.producer = producer;
    this.consumer = consumer;
    this.sagas = new Map();
    this.sagaDefinitions = new Map();
  }

  defineSaga(name, steps) {
    this.sagaDefinitions.set(name, steps);
  }

  async startSaga(name, data) {
    const definition = this.sagaDefinitions.get(name);
    if (!definition) {
      throw new Error(`Saga ${name} not defined`);
    }

    const sagaId = `saga_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const sagaState = {
      id: sagaId,
      name,
      data,
      currentStep: 0,
      completedSteps: [],
      status: 'running',
      startedAt: new Date(),
      updatedAt: new Date()
    };

    this.sagas.set(sagaId, sagaState);

    // Start first step
    await this.executeStep(sagaId);

    return sagaId;
  }

  async executeStep(sagaId) {
    const saga = this.sagas.get(sagaId);
    if (!saga || saga.status !== 'running') return;

    const definition = this.sagaDefinitions.get(saga.name);
    const step = definition[saga.currentStep];

    if (!step) {
      // Saga completed
      saga.status = 'completed';
      saga.completedAt = new Date();
      return;
    }

    try {
      // Send command to execute step
      await this.producer.publish('saga.commands', step.command, {
        sagaId,
        stepIndex: saga.currentStep,
        data: saga.data
      });

    } catch (error) {
      console.error(`Error executing saga step:`, error);
      await this.compensate(sagaId, error);
    }
  }

  async handleStepResult(sagaId, stepIndex, result) {
    const saga = this.sagas.get(sagaId);
    if (!saga) return;

    const definition = this.sagaDefinitions.get(saga.name);
    const step = definition[stepIndex];

    if (result.success) {
      saga.completedSteps.push({
        index: stepIndex,
        command: step.command,
        result: result.data,
        completedAt: new Date()
      });

      saga.data = { ...saga.data, ...result.data };
      saga.currentStep++;
      saga.updatedAt = new Date();

      // Execute next step
      await this.executeStep(sagaId);
    } else {
      // Step failed, start compensation
      await this.compensate(sagaId, new Error(result.error));
    }
  }

  async compensate(sagaId, error) {
    const saga = this.sagas.get(sagaId);
    if (!saga) return;

    saga.status = 'compensating';
    saga.error = error.message;
    saga.updatedAt = new Date();

    const definition = this.sagaDefinitions.get(saga.name);

    // Execute compensations in reverse order
    for (let i = saga.completedSteps.length - 1; i >= 0; i--) {
      const completedStep = saga.completedSteps[i];
      const stepDef = definition[completedStep.index];

      if (stepDef.compensation) {
        try {
          await this.producer.publish('saga.compensations', stepDef.compensation, {
            sagaId,
            stepIndex: completedStep.index,
            data: saga.data,
            stepResult: completedStep.result
          });
        } catch (compError) {
          console.error(`Compensation failed for step ${completedStep.index}:`, compError);
        }
      }
    }

    saga.status = 'compensated';
    saga.completedAt = new Date();
  }

  getSagaStatus(sagaId) {
    return this.sagas.get(sagaId);
  }
}

// Example usage
async function setupOrderSaga(orchestrator) {
  orchestrator.defineSaga('create-order', [
    {
      command: 'validate-customer',
      compensation: 'rollback-customer-validation'
    },
    {
      command: 'reserve-inventory',
      compensation: 'release-inventory'
    },
    {
      command: 'process-payment',
      compensation: 'refund-payment'
    },
    {
      command: 'create-order-record',
      compensation: 'delete-order-record'
    },
    {
      command: 'send-confirmation',
      compensation: null // No compensation needed
    }
  ]);
}

module.exports = { SagaOrchestrator };
```

## 7. Dead Letter Queues

### DLQ Handler

```javascript
// shared/messaging/dlq/handler.js
class DeadLetterHandler {
  constructor(producer, consumer, options = {}) {
    this.producer = producer;
    this.consumer = consumer;
    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 5000;
    this.alertThreshold = options.alertThreshold || 100;
    this.alertCallback = options.onAlert || console.warn;
  }

  async setupDLQ(mainQueue, options = {}) {
    const dlqName = `${mainQueue}.dlq`;
    const retryQueue = `${mainQueue}.retry`;

    // Create DLQ
    await this.producer.assertQueue(dlqName, {
      durable: true,
      arguments: {
        'x-message-ttl': options.ttl || 7 * 24 * 60 * 60 * 1000 // 7 days
      }
    });

    // Create retry queue with DLX back to main queue
    await this.producer.assertQueue(retryQueue, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': '',
        'x-dead-letter-routing-key': mainQueue,
        'x-message-ttl': this.retryDelay
      }
    });

    // Setup main queue with DLX to DLQ
    await this.producer.assertQueue(mainQueue, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': '',
        'x-dead-letter-routing-key': dlqName
      }
    });

    return { mainQueue, dlqName, retryQueue };
  }

  async processDLQ(dlqName, handler) {
    await this.consumer.consume(dlqName, async (message, ctx) => {
      const retryCount = message.metadata.retryCount || 0;
      const originalQueue = ctx.properties.headers?.['x-original-queue'];
      const error = ctx.properties.headers?.['x-error'];

      console.log(`Processing DLQ message: ${message.id}, retries: ${retryCount}`);

      try {
        const action = await handler({
          message,
          retryCount,
          originalQueue,
          error,
          properties: ctx.properties
        });

        switch (action.type) {
          case 'retry':
            await this.retryMessage(message, originalQueue || action.queue, retryCount);
            break;

          case 'discard':
            console.log(`Discarding message ${message.id}`);
            break;

          case 'archive':
            await this.archiveMessage(message, action.archiveQueue);
            break;

          case 'reprocess':
            await this.reprocessMessage(message, action.queue || originalQueue);
            break;

          default:
            console.log(`Unknown action for message ${message.id}`);
        }

        ctx.ack();
      } catch (error) {
        console.error(`Error processing DLQ message:`, error);
        ctx.nack(false); // Don't requeue
      }
    });
  }

  async retryMessage(message, queue, currentRetries) {
    if (currentRetries >= this.maxRetries) {
      console.log(`Max retries reached for message ${message.id}`);
      return;
    }

    await this.producer.sendToQueue(queue, message.payload, {
      correlationId: message.metadata.correlationId,
      headers: {
        'x-retry-count': currentRetries + 1,
        'x-original-timestamp': message.metadata.timestamp
      }
    });

    console.log(`Retrying message ${message.id}, attempt ${currentRetries + 1}`);
  }

  async archiveMessage(message, archiveQueue) {
    await this.producer.sendToQueue(archiveQueue || 'messages.archive', {
      originalMessage: message,
      archivedAt: new Date().toISOString()
    });
  }

  async reprocessMessage(message, queue) {
    // Reset retry count and reprocess
    await this.producer.sendToQueue(queue, message.payload, {
      correlationId: message.metadata.correlationId,
      headers: {
        'x-retry-count': 0,
        'x-reprocessed': 'true',
        'x-original-timestamp': message.metadata.timestamp
      }
    });
  }

  async monitorDLQ(dlqName, interval = 60000) {
    setInterval(async () => {
      try {
        const stats = await this.getDLQStats(dlqName);

        if (stats.messageCount > this.alertThreshold) {
          this.alertCallback({
            queue: dlqName,
            messageCount: stats.messageCount,
            threshold: this.alertThreshold
          });
        }
      } catch (error) {
        console.error('Error monitoring DLQ:', error);
      }
    }, interval);
  }

  async getDLQStats(dlqName) {
    // This would use RabbitMQ management API
    const queue = await this.producer.channel.checkQueue(dlqName);
    return {
      messageCount: queue.messageCount,
      consumerCount: queue.consumerCount
    };
  }
}

module.exports = { DeadLetterHandler };
```

## 8. Message Serialization

### Serialization Strategies

```javascript
// shared/messaging/serialization/index.js
const msgpack = require('msgpack-lite');
const avro = require('avsc');
const protobuf = require('protobufjs');

class JSONSerializer {
  static contentType = 'application/json';

  serialize(data) {
    return Buffer.from(JSON.stringify(data));
  }

  deserialize(buffer) {
    return JSON.parse(buffer.toString());
  }
}

class MsgPackSerializer {
  static contentType = 'application/msgpack';

  serialize(data) {
    return msgpack.encode(data);
  }

  deserialize(buffer) {
    return msgpack.decode(buffer);
  }
}

class AvroSerializer {
  constructor(schemaDefinition) {
    this.type = avro.Type.forSchema(schemaDefinition);
  }

  static contentType = 'application/avro';

  serialize(data) {
    return this.type.toBuffer(data);
  }

  deserialize(buffer) {
    return this.type.fromBuffer(buffer);
  }

  isValid(data) {
    return this.type.isValid(data);
  }
}

// Schema registry for versioned messages
class SchemaRegistry {
  constructor() {
    this.schemas = new Map();
    this.serializers = new Map();
  }

  register(name, version, schema, SerializerClass = AvroSerializer) {
    const key = `${name}:${version}`;
    this.schemas.set(key, schema);
    this.serializers.set(key, new SerializerClass(schema));
    return key;
  }

  getSerializer(name, version) {
    const key = `${name}:${version}`;
    return this.serializers.get(key);
  }

  serialize(name, version, data) {
    const serializer = this.getSerializer(name, version);
    if (!serializer) {
      throw new Error(`Schema not found: ${name}:${version}`);
    }

    const buffer = serializer.serialize(data);

    // Prepend schema info
    const header = Buffer.from(JSON.stringify({ name, version }));
    const headerLength = Buffer.alloc(4);
    headerLength.writeUInt32BE(header.length);

    return Buffer.concat([headerLength, header, buffer]);
  }

  deserialize(buffer) {
    const headerLength = buffer.readUInt32BE(0);
    const header = JSON.parse(buffer.slice(4, 4 + headerLength).toString());
    const data = buffer.slice(4 + headerLength);

    const serializer = this.getSerializer(header.name, header.version);
    if (!serializer) {
      throw new Error(`Schema not found: ${header.name}:${header.version}`);
    }

    return {
      schema: header,
      data: serializer.deserialize(data)
    };
  }
}

// Example schemas
const orderSchema = {
  type: 'record',
  name: 'Order',
  fields: [
    { name: 'id', type: 'string' },
    { name: 'customerId', type: 'string' },
    { name: 'items', type: {
      type: 'array',
      items: {
        type: 'record',
        name: 'OrderItem',
        fields: [
          { name: 'productId', type: 'string' },
          { name: 'quantity', type: 'int' },
          { name: 'price', type: 'double' }
        ]
      }
    }},
    { name: 'totalAmount', type: 'double' },
    { name: 'status', type: {
      type: 'enum',
      name: 'OrderStatus',
      symbols: ['PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED']
    }},
    { name: 'createdAt', type: { type: 'long', logicalType: 'timestamp-millis' } }
  ]
};

// Usage
const registry = new SchemaRegistry();
registry.register('order', '1.0', orderSchema);

module.exports = {
  JSONSerializer,
  MsgPackSerializer,
  AvroSerializer,
  SchemaRegistry,
  orderSchema
};
```

## 9. Monitoring and Management

### Queue Metrics

```javascript
// shared/messaging/monitoring/metrics.js
const client = require('prom-client');

class QueueMetrics {
  constructor(prefix = 'mq') {
    this.prefix = prefix;

    // Message counters
    this.messagesPublished = new client.Counter({
      name: `${prefix}_messages_published_total`,
      help: 'Total messages published',
      labelNames: ['queue', 'exchange', 'status']
    });

    this.messagesConsumed = new client.Counter({
      name: `${prefix}_messages_consumed_total`,
      help: 'Total messages consumed',
      labelNames: ['queue', 'status']
    });

    // Processing metrics
    this.processingDuration = new client.Histogram({
      name: `${prefix}_message_processing_duration_seconds`,
      help: 'Message processing duration',
      labelNames: ['queue', 'messageType'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5]
    });

    // Queue depth
    this.queueDepth = new client.Gauge({
      name: `${prefix}_queue_depth`,
      help: 'Number of messages in queue',
      labelNames: ['queue']
    });

    // Consumer count
    this.consumerCount = new client.Gauge({
      name: `${prefix}_consumer_count`,
      help: 'Number of active consumers',
      labelNames: ['queue']
    });

    // DLQ metrics
    this.dlqMessages = new client.Counter({
      name: `${prefix}_dlq_messages_total`,
      help: 'Messages sent to dead letter queue',
      labelNames: ['queue', 'reason']
    });

    // Retry metrics
    this.retryCount = new client.Counter({
      name: `${prefix}_message_retries_total`,
      help: 'Message retry attempts',
      labelNames: ['queue']
    });
  }

  recordPublish(queue, exchange, success) {
    this.messagesPublished.inc({
      queue,
      exchange: exchange || 'direct',
      status: success ? 'success' : 'failure'
    });
  }

  recordConsume(queue, success) {
    this.messagesConsumed.inc({
      queue,
      status: success ? 'success' : 'failure'
    });
  }

  recordProcessingTime(queue, messageType, durationMs) {
    this.processingDuration.observe(
      { queue, messageType },
      durationMs / 1000
    );
  }

  setQueueDepth(queue, depth) {
    this.queueDepth.set({ queue }, depth);
  }

  setConsumerCount(queue, count) {
    this.consumerCount.set({ queue }, count);
  }

  recordDLQ(queue, reason) {
    this.dlqMessages.inc({ queue, reason });
  }

  recordRetry(queue) {
    this.retryCount.inc({ queue });
  }
}

// Instrumented consumer
class InstrumentedConsumer {
  constructor(consumer, metrics) {
    this.consumer = consumer;
    this.metrics = metrics;
  }

  async consume(queue, handler, options = {}) {
    return this.consumer.consume(queue, async (message, ctx) => {
      const startTime = Date.now();

      try {
        await handler(message, ctx);
        this.metrics.recordConsume(queue, true);
        this.metrics.recordProcessingTime(
          queue,
          message.type,
          Date.now() - startTime
        );
      } catch (error) {
        this.metrics.recordConsume(queue, false);
        throw error;
      }
    }, options);
  }
}

module.exports = { QueueMetrics, InstrumentedConsumer };
```

### Health Checks

```javascript
// shared/messaging/monitoring/health.js
class MessageQueueHealthCheck {
  constructor(connection, options = {}) {
    this.connection = connection;
    this.timeout = options.timeout || 5000;
    this.criticalQueues = options.criticalQueues || [];
  }

  async check() {
    const results = {
      status: 'healthy',
      connection: null,
      queues: [],
      timestamp: new Date().toISOString()
    };

    try {
      // Check connection
      results.connection = await this.checkConnection();

      // Check critical queues
      for (const queue of this.criticalQueues) {
        const queueHealth = await this.checkQueue(queue);
        results.queues.push(queueHealth);

        if (queueHealth.status !== 'healthy') {
          results.status = 'degraded';
        }
      }
    } catch (error) {
      results.status = 'unhealthy';
      results.error = error.message;
    }

    return results;
  }

  async checkConnection() {
    const start = Date.now();

    try {
      // Try to create a temporary channel
      const channel = await Promise.race([
        this.connection.createChannel('health-check'),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Connection timeout')), this.timeout)
        )
      ]);

      await channel.close();

      return {
        status: 'healthy',
        latency: Date.now() - start
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message
      };
    }
  }

  async checkQueue(queueName) {
    try {
      const channel = this.connection.getChannel();
      const info = await channel.checkQueue(queueName);

      const status = this.evaluateQueueHealth(info);

      return {
        name: queueName,
        status,
        messageCount: info.messageCount,
        consumerCount: info.consumerCount
      };
    } catch (error) {
      return {
        name: queueName,
        status: 'unhealthy',
        error: error.message
      };
    }
  }

  evaluateQueueHealth(info) {
    // No consumers and messages waiting
    if (info.consumerCount === 0 && info.messageCount > 0) {
      return 'degraded';
    }

    // Too many messages queued
    if (info.messageCount > 10000) {
      return 'degraded';
    }

    return 'healthy';
  }

  // Express middleware
  middleware() {
    return async (req, res) => {
      const health = await this.check();

      const statusCode = health.status === 'healthy' ? 200 :
        health.status === 'degraded' ? 200 : 503;

      res.status(statusCode).json(health);
    };
  }
}

module.exports = { MessageQueueHealthCheck };
```

## 10. Production Best Practices

### Configuration Management

```javascript
// shared/messaging/config.js
const Joi = require('joi');

const configSchema = Joi.object({
  rabbitmq: Joi.object({
    url: Joi.string().uri().required(),
    heartbeat: Joi.number().default(60),
    prefetch: Joi.number().default(10),
    reconnectInterval: Joi.number().default(5000),
    maxReconnectAttempts: Joi.number().default(10)
  }),

  redis: Joi.object({
    host: Joi.string().default('localhost'),
    port: Joi.number().default(6379),
    password: Joi.string().allow(''),
    db: Joi.number().default(0),
    maxRetriesPerRequest: Joi.number().default(3)
  }),

  queues: Joi.object({
    defaultTTL: Joi.number().default(86400000),
    maxRetries: Joi.number().default(3),
    retryDelay: Joi.number().default(5000),
    deadLetterEnabled: Joi.boolean().default(true)
  }),

  monitoring: Joi.object({
    metricsEnabled: Joi.boolean().default(true),
    healthCheckInterval: Joi.number().default(30000),
    alertThreshold: Joi.number().default(1000)
  })
});

function loadConfig() {
  const config = {
    rabbitmq: {
      url: process.env.RABBITMQ_URL || 'amqp://localhost',
      heartbeat: parseInt(process.env.RABBITMQ_HEARTBEAT) || 60,
      prefetch: parseInt(process.env.RABBITMQ_PREFETCH) || 10,
      reconnectInterval: parseInt(process.env.RABBITMQ_RECONNECT_INTERVAL) || 5000,
      maxReconnectAttempts: parseInt(process.env.RABBITMQ_MAX_RECONNECT) || 10
    },
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || '',
      db: parseInt(process.env.REDIS_DB) || 0
    },
    queues: {
      defaultTTL: parseInt(process.env.QUEUE_DEFAULT_TTL) || 86400000,
      maxRetries: parseInt(process.env.QUEUE_MAX_RETRIES) || 3,
      retryDelay: parseInt(process.env.QUEUE_RETRY_DELAY) || 5000,
      deadLetterEnabled: process.env.QUEUE_DLQ_ENABLED !== 'false'
    },
    monitoring: {
      metricsEnabled: process.env.METRICS_ENABLED !== 'false',
      healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000,
      alertThreshold: parseInt(process.env.ALERT_THRESHOLD) || 1000
    }
  };

  const { error, value } = configSchema.validate(config);
  if (error) {
    throw new Error(`Invalid configuration: ${error.message}`);
  }

  return value;
}

module.exports = { loadConfig, configSchema };
```

### Graceful Shutdown

```javascript
// shared/messaging/shutdown.js
class GracefulShutdown {
  constructor() {
    this.handlers = [];
    this.isShuttingDown = false;
    this.shutdownTimeout = 30000;

    this.setupSignalHandlers();
  }

  setupSignalHandlers() {
    const signals = ['SIGTERM', 'SIGINT', 'SIGUSR2'];

    signals.forEach(signal => {
      process.on(signal, async () => {
        if (this.isShuttingDown) return;

        console.log(`Received ${signal}, starting graceful shutdown...`);
        await this.shutdown();
      });
    });
  }

  register(name, handler, priority = 0) {
    this.handlers.push({ name, handler, priority });
    this.handlers.sort((a, b) => b.priority - a.priority);
  }

  async shutdown() {
    this.isShuttingDown = true;

    const timeout = setTimeout(() => {
      console.error('Shutdown timeout, forcing exit');
      process.exit(1);
    }, this.shutdownTimeout);

    for (const { name, handler } of this.handlers) {
      try {
        console.log(`Shutting down: ${name}`);
        await handler();
        console.log(`Shutdown complete: ${name}`);
      } catch (error) {
        console.error(`Error shutting down ${name}:`, error);
      }
    }

    clearTimeout(timeout);
    console.log('Graceful shutdown complete');
    process.exit(0);
  }
}

// Usage
const shutdown = new GracefulShutdown();

// Register shutdown handlers with priorities
shutdown.register('stop-consumers', async () => {
  await consumer.cancelAll();
}, 100);

shutdown.register('flush-messages', async () => {
  await producer.channel.waitForConfirms();
}, 90);

shutdown.register('close-connections', async () => {
  await connection.close();
}, 50);

shutdown.register('close-database', async () => {
  await mongoose.connection.close();
}, 40);

module.exports = { GracefulShutdown };
```

## Summary

Message queues in Node.js enable:

1. Asynchronous communication between services
2. Multiple messaging patterns (pub/sub, work queues, request/reply)
3. RabbitMQ for complex routing with exchanges
4. Redis for simple pub/sub and streams
5. Bull for job scheduling and processing
6. Dead letter queues for failed message handling
7. Efficient serialization with Avro or MessagePack
8. Comprehensive monitoring and health checks
9. Graceful shutdown and error handling

## Questions to Consider

1. How do you choose between RabbitMQ and Redis for your messaging needs?
2. What strategies do you use for handling message ordering in distributed systems?
3. How do you ensure exactly-once message processing?
4. What are your approaches for testing message-driven architectures?
5. How do you handle schema evolution in message contracts?
