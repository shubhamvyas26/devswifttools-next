---
title: "Part 30: Microservices Architecture in Node.js"
description: "Building scalable, maintainable distributed systems with microservices patterns including service design, inter-service communication, and event-driven architecture"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "microservices", "distributed-systems", "architecture", "event-driven"]
difficulty: "Advanced"
readtime: "35"
---

# Part 30: Microservices Architecture in Node.js

Building scalable, maintainable distributed systems with microservices patterns.

## Table of Contents
1. Introduction to Microservices
2. Service Design Principles
3. Inter-Service Communication
4. API Gateway Pattern
5. Service Discovery
6. Data Management Strategies
7. Event-Driven Architecture
8. Circuit Breaker Pattern
9. Distributed Tracing
10. Testing Microservices

## 1. Introduction to Microservices

Microservices architecture decomposes applications into small, independent services that communicate over networks.

### Monolith vs Microservices

```
Monolithic Architecture:
+--------------------------------------------------+
|                   Application                     |
|  +--------+  +--------+  +--------+  +--------+  |
|  |  User  |  | Order  |  |Product |  |Payment |  |
|  | Module |  | Module |  | Module |  | Module |  |
|  +--------+  +--------+  +--------+  +--------+  |
|                                                   |
|              Shared Database                      |
+--------------------------------------------------+

Microservices Architecture:
+----------+    +----------+    +----------+    +----------+
|  User    |    |  Order   |    | Product  |    | Payment  |
| Service  |    | Service  |    | Service  |    | Service  |
+----+-----+    +----+-----+    +----+-----+    +----+-----+
     |              |              |              |
+----+-----+   +----+-----+   +----+-----+   +----+-----+
| User DB  |   | Order DB |   |Product DB|   |Payment DB|
+----------+   +----------+   +----------+   +----------+
```

### Basic Microservice Structure

```javascript
// services/user-service/src/index.js
const express = require('express');
const mongoose = require('mongoose');
const { createLogger } = require('./utils/logger');
const userRoutes = require('./routes/userRoutes');
const healthRoutes = require('./routes/healthRoutes');
const errorHandler = require('./middleware/errorHandler');
const config = require('./config');

const logger = createLogger('user-service');
const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.info({
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: Date.now() - start,
      correlationId: req.headers['x-correlation-id']
    });
  });
  next();
});

// Routes
app.use('/health', healthRoutes);
app.use('/api/users', userRoutes);

// Error handling
app.use(errorHandler);

// Graceful shutdown
async function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down gracefully`);

  // Stop accepting new connections
  server.close(async () => {
    logger.info('HTTP server closed');

    // Close database connection
    await mongoose.connection.close();
    logger.info('Database connection closed');

    process.exit(0);
  });

  // Force exit after timeout
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Start server
async function start() {
  try {
    await mongoose.connect(config.mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    logger.info('Connected to MongoDB');

    const server = app.listen(config.port, () => {
      logger.info(`User service running on port ${config.port}`);
    });

    return server;
  } catch (error) {
    logger.error('Failed to start service', error);
    process.exit(1);
  }
}

start();
```

## 2. Service Design Principles

### Domain-Driven Design

```javascript
// services/order-service/src/domain/Order.js
class Order {
  constructor(data) {
    this.id = data.id;
    this.customerId = data.customerId;
    this.items = data.items.map(item => new OrderItem(item));
    this.status = data.status || OrderStatus.PENDING;
    this.shippingAddress = new Address(data.shippingAddress);
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  get totalAmount() {
    return this.items.reduce((sum, item) => sum + item.subtotal, 0);
  }

  addItem(productId, quantity, price) {
    const existingItem = this.items.find(i => i.productId === productId);

    if (existingItem) {
      existingItem.updateQuantity(existingItem.quantity + quantity);
    } else {
      this.items.push(new OrderItem({ productId, quantity, price }));
    }

    this.updatedAt = new Date();
  }

  removeItem(productId) {
    this.items = this.items.filter(i => i.productId !== productId);
    this.updatedAt = new Date();
  }

  confirm() {
    if (this.status !== OrderStatus.PENDING) {
      throw new DomainError('Can only confirm pending orders');
    }

    if (this.items.length === 0) {
      throw new DomainError('Cannot confirm empty order');
    }

    this.status = OrderStatus.CONFIRMED;
    this.updatedAt = new Date();

    return new OrderConfirmedEvent(this);
  }

  ship(trackingNumber) {
    if (this.status !== OrderStatus.CONFIRMED) {
      throw new DomainError('Can only ship confirmed orders');
    }

    this.status = OrderStatus.SHIPPED;
    this.trackingNumber = trackingNumber;
    this.updatedAt = new Date();

    return new OrderShippedEvent(this);
  }

  cancel(reason) {
    if ([OrderStatus.SHIPPED, OrderStatus.DELIVERED].includes(this.status)) {
      throw new DomainError('Cannot cancel shipped or delivered orders');
    }

    this.status = OrderStatus.CANCELLED;
    this.cancellationReason = reason;
    this.updatedAt = new Date();

    return new OrderCancelledEvent(this);
  }
}

const OrderStatus = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled'
};

class OrderItem {
  constructor(data) {
    this.productId = data.productId;
    this.quantity = data.quantity;
    this.price = data.price;
  }

  get subtotal() {
    return this.quantity * this.price;
  }

  updateQuantity(newQuantity) {
    if (newQuantity <= 0) {
      throw new DomainError('Quantity must be positive');
    }
    this.quantity = newQuantity;
  }
}

class Address {
  constructor(data) {
    this.street = data.street;
    this.city = data.city;
    this.state = data.state;
    this.zipCode = data.zipCode;
    this.country = data.country;
  }

  toString() {
    return `${this.street}, ${this.city}, ${this.state} ${this.zipCode}, ${this.country}`;
  }
}

module.exports = { Order, OrderStatus, OrderItem, Address };
```

### Repository Pattern

```javascript
// services/order-service/src/repositories/OrderRepository.js
const mongoose = require('mongoose');
const { Order } = require('../domain/Order');

const orderSchema = new mongoose.Schema({
  customerId: { type: String, required: true, index: true },
  items: [{
    productId: String,
    quantity: Number,
    price: Number
  }],
  status: { type: String, enum: Object.values(OrderStatus), default: 'pending' },
  shippingAddress: {
    street: String,
    city: String,
    state: String,
    zipCode: String,
    country: String
  },
  trackingNumber: String,
  cancellationReason: String
}, { timestamps: true });

const OrderModel = mongoose.model('Order', orderSchema);

class OrderRepository {
  async save(order) {
    const doc = await OrderModel.findByIdAndUpdate(
      order.id,
      this.toDocument(order),
      { upsert: true, new: true }
    );
    return this.toDomain(doc);
  }

  async findById(id) {
    const doc = await OrderModel.findById(id);
    return doc ? this.toDomain(doc) : null;
  }

  async findByCustomerId(customerId, options = {}) {
    const { page = 1, limit = 10, status } = options;

    const query = { customerId };
    if (status) query.status = status;

    const docs = await OrderModel
      .find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    const total = await OrderModel.countDocuments(query);

    return {
      orders: docs.map(doc => this.toDomain(doc)),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  async delete(id) {
    await OrderModel.findByIdAndDelete(id);
  }

  toDocument(order) {
    return {
      _id: order.id,
      customerId: order.customerId,
      items: order.items.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        price: item.price
      })),
      status: order.status,
      shippingAddress: {
        street: order.shippingAddress.street,
        city: order.shippingAddress.city,
        state: order.shippingAddress.state,
        zipCode: order.shippingAddress.zipCode,
        country: order.shippingAddress.country
      },
      trackingNumber: order.trackingNumber,
      cancellationReason: order.cancellationReason
    };
  }

  toDomain(doc) {
    return new Order({
      id: doc._id.toString(),
      customerId: doc.customerId,
      items: doc.items,
      status: doc.status,
      shippingAddress: doc.shippingAddress,
      trackingNumber: doc.trackingNumber,
      cancellationReason: doc.cancellationReason,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    });
  }
}

module.exports = new OrderRepository();
```

## 3. Inter-Service Communication

### HTTP Client with Retry

```javascript
// shared/http-client/index.js
const axios = require('axios');
const axiosRetry = require('axios-retry');

class ServiceClient {
  constructor(options = {}) {
    this.client = axios.create({
      timeout: options.timeout || 5000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Configure retry
    axiosRetry(this.client, {
      retries: options.retries || 3,
      retryDelay: axiosRetry.exponentialDelay,
      retryCondition: (error) => {
        return axiosRetry.isNetworkOrIdempotentRequestError(error) ||
          error.response?.status >= 500;
      },
      onRetry: (retryCount, error, requestConfig) => {
        console.log(`Retry attempt ${retryCount} for ${requestConfig.url}`);
      }
    });

    // Request interceptor
    this.client.interceptors.request.use((config) => {
      // Add correlation ID
      if (!config.headers['x-correlation-id']) {
        config.headers['x-correlation-id'] = this.generateCorrelationId();
      }

      // Add timestamp
      config.metadata = { startTime: Date.now() };

      return config;
    });

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => {
        const duration = Date.now() - response.config.metadata.startTime;
        console.log(`Request to ${response.config.url} took ${duration}ms`);
        return response;
      },
      (error) => {
        const duration = Date.now() - error.config?.metadata?.startTime;
        console.error(`Request to ${error.config?.url} failed after ${duration}ms`);
        return Promise.reject(error);
      }
    );
  }

  generateCorrelationId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  async get(url, config = {}) {
    return this.client.get(url, config);
  }

  async post(url, data, config = {}) {
    return this.client.post(url, data, config);
  }

  async put(url, data, config = {}) {
    return this.client.put(url, data, config);
  }

  async delete(url, config = {}) {
    return this.client.delete(url, config);
  }
}

// Service-specific clients
class UserServiceClient extends ServiceClient {
  constructor() {
    super({ timeout: 3000 });
    this.baseUrl = process.env.USER_SERVICE_URL || 'http://user-service:3001';
  }

  async getUser(userId, correlationId) {
    const response = await this.get(`${this.baseUrl}/api/users/${userId}`, {
      headers: { 'x-correlation-id': correlationId }
    });
    return response.data;
  }

  async validateUser(userId) {
    try {
      const response = await this.get(`${this.baseUrl}/api/users/${userId}/validate`);
      return response.data.valid;
    } catch (error) {
      if (error.response?.status === 404) {
        return false;
      }
      throw error;
    }
  }
}

class ProductServiceClient extends ServiceClient {
  constructor() {
    super({ timeout: 3000 });
    this.baseUrl = process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002';
  }

  async getProduct(productId) {
    const response = await this.get(`${this.baseUrl}/api/products/${productId}`);
    return response.data;
  }

  async checkInventory(productId, quantity) {
    const response = await this.get(
      `${this.baseUrl}/api/products/${productId}/inventory?quantity=${quantity}`
    );
    return response.data.available;
  }

  async reserveInventory(productId, quantity, orderId) {
    const response = await this.post(
      `${this.baseUrl}/api/products/${productId}/reserve`,
      { quantity, orderId }
    );
    return response.data;
  }
}

module.exports = { ServiceClient, UserServiceClient, ProductServiceClient };
```

### gRPC Communication

```javascript
// services/order-service/src/grpc/orderService.js
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

// Load proto file
const PROTO_PATH = path.join(__dirname, '../protos/order.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const orderProto = grpc.loadPackageDefinition(packageDefinition).order;

// Proto file content (order.proto):
/*
syntax = "proto3";

package order;

service OrderService {
  rpc GetOrder (GetOrderRequest) returns (OrderResponse);
  rpc CreateOrder (CreateOrderRequest) returns (OrderResponse);
  rpc ListOrders (ListOrdersRequest) returns (ListOrdersResponse);
  rpc StreamOrderUpdates (StreamOrdersRequest) returns (stream OrderUpdate);
}

message GetOrderRequest {
  string order_id = 1;
}

message CreateOrderRequest {
  string customer_id = 1;
  repeated OrderItem items = 2;
  Address shipping_address = 3;
}

message OrderItem {
  string product_id = 1;
  int32 quantity = 2;
  double price = 3;
}

message Address {
  string street = 1;
  string city = 2;
  string state = 3;
  string zip_code = 4;
  string country = 5;
}

message OrderResponse {
  string id = 1;
  string customer_id = 2;
  repeated OrderItem items = 3;
  string status = 4;
  double total_amount = 5;
}

message ListOrdersRequest {
  string customer_id = 1;
  int32 page = 2;
  int32 limit = 3;
}

message ListOrdersResponse {
  repeated OrderResponse orders = 1;
  int32 total = 2;
}

message StreamOrdersRequest {
  string customer_id = 1;
}

message OrderUpdate {
  string order_id = 1;
  string status = 2;
  string timestamp = 3;
}
*/

class OrderGrpcService {
  constructor(orderRepository, orderService) {
    this.orderRepository = orderRepository;
    this.orderService = orderService;
  }

  async getOrder(call, callback) {
    try {
      const { order_id } = call.request;
      const order = await this.orderRepository.findById(order_id);

      if (!order) {
        return callback({
          code: grpc.status.NOT_FOUND,
          message: 'Order not found'
        });
      }

      callback(null, this.toProto(order));
    } catch (error) {
      callback({
        code: grpc.status.INTERNAL,
        message: error.message
      });
    }
  }

  async createOrder(call, callback) {
    try {
      const { customer_id, items, shipping_address } = call.request;

      const order = await this.orderService.createOrder({
        customerId: customer_id,
        items: items.map(i => ({
          productId: i.product_id,
          quantity: i.quantity,
          price: i.price
        })),
        shippingAddress: {
          street: shipping_address.street,
          city: shipping_address.city,
          state: shipping_address.state,
          zipCode: shipping_address.zip_code,
          country: shipping_address.country
        }
      });

      callback(null, this.toProto(order));
    } catch (error) {
      callback({
        code: grpc.status.INTERNAL,
        message: error.message
      });
    }
  }

  async listOrders(call, callback) {
    try {
      const { customer_id, page, limit } = call.request;

      const result = await this.orderRepository.findByCustomerId(customer_id, {
        page: page || 1,
        limit: limit || 10
      });

      callback(null, {
        orders: result.orders.map(o => this.toProto(o)),
        total: result.pagination.total
      });
    } catch (error) {
      callback({
        code: grpc.status.INTERNAL,
        message: error.message
      });
    }
  }

  streamOrderUpdates(call) {
    const { customer_id } = call.request;

    // Subscribe to order updates
    const subscription = this.orderService.subscribeToUpdates(customer_id, (update) => {
      call.write({
        order_id: update.orderId,
        status: update.status,
        timestamp: update.timestamp.toISOString()
      });
    });

    call.on('cancelled', () => {
      subscription.unsubscribe();
    });
  }

  toProto(order) {
    return {
      id: order.id,
      customer_id: order.customerId,
      items: order.items.map(i => ({
        product_id: i.productId,
        quantity: i.quantity,
        price: i.price
      })),
      status: order.status,
      total_amount: order.totalAmount
    };
  }
}

// Start gRPC server
function startGrpcServer(orderRepository, orderService, port = 50051) {
  const server = new grpc.Server();
  const grpcService = new OrderGrpcService(orderRepository, orderService);

  server.addService(orderProto.OrderService.service, {
    getOrder: grpcService.getOrder.bind(grpcService),
    createOrder: grpcService.createOrder.bind(grpcService),
    listOrders: grpcService.listOrders.bind(grpcService),
    streamOrderUpdates: grpcService.streamOrderUpdates.bind(grpcService)
  });

  server.bindAsync(
    `0.0.0.0:${port}`,
    grpc.ServerCredentials.createInsecure(),
    (error, port) => {
      if (error) {
        console.error('Failed to start gRPC server:', error);
        return;
      }
      console.log(`gRPC server running on port ${port}`);
      server.start();
    }
  );

  return server;
}

module.exports = { OrderGrpcService, startGrpcServer, orderProto };
```

## 4. API Gateway Pattern

### Gateway Implementation

```javascript
// api-gateway/src/index.js
const express = require('express');
const httpProxy = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // requests per window
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

// Request logging
app.use((req, res, next) => {
  const correlationId = req.headers['x-correlation-id'] || generateId();
  req.correlationId = correlationId;
  res.setHeader('x-correlation-id', correlationId);

  const start = Date.now();
  res.on('finish', () => {
    console.log({
      correlationId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: Date.now() - start
    });
  });

  next();
});

// Authentication middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Optional authentication
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      // Ignore invalid tokens for optional auth
    }
  }

  next();
};

// Service registry
const services = {
  users: {
    target: process.env.USER_SERVICE_URL || 'http://user-service:3001',
    pathRewrite: { '^/api/users': '/api/users' }
  },
  orders: {
    target: process.env.ORDER_SERVICE_URL || 'http://order-service:3002',
    pathRewrite: { '^/api/orders': '/api/orders' }
  },
  products: {
    target: process.env.PRODUCT_SERVICE_URL || 'http://product-service:3003',
    pathRewrite: { '^/api/products': '/api/products' }
  },
  payments: {
    target: process.env.PAYMENT_SERVICE_URL || 'http://payment-service:3004',
    pathRewrite: { '^/api/payments': '/api/payments' }
  }
};

// Create proxy middleware
function createProxy(service) {
  return httpProxy.createProxyMiddleware({
    target: service.target,
    changeOrigin: true,
    pathRewrite: service.pathRewrite,
    onProxyReq: (proxyReq, req) => {
      // Forward correlation ID
      proxyReq.setHeader('x-correlation-id', req.correlationId);

      // Forward user info
      if (req.user) {
        proxyReq.setHeader('x-user-id', req.user.id);
        proxyReq.setHeader('x-user-role', req.user.role);
      }
    },
    onError: (err, req, res) => {
      console.error(`Proxy error for ${req.path}:`, err.message);
      res.status(502).json({
        error: 'Service temporarily unavailable',
        correlationId: req.correlationId
      });
    }
  });
}

// Public routes
app.use('/api/products', optionalAuth, createProxy(services.products));
app.use('/api/users/register', createProxy(services.users));
app.use('/api/users/login', createProxy(services.users));

// Protected routes
app.use('/api/users', authenticate, createProxy(services.users));
app.use('/api/orders', authenticate, createProxy(services.orders));
app.use('/api/payments', authenticate, createProxy(services.payments));

// Health check endpoint
app.get('/health', async (req, res) => {
  const healthChecks = await Promise.allSettled(
    Object.entries(services).map(async ([name, service]) => {
      try {
        const response = await fetch(`${service.target}/health`, {
          timeout: 2000
        });
        return {
          name,
          status: response.ok ? 'healthy' : 'unhealthy',
          statusCode: response.status
        };
      } catch (error) {
        return { name, status: 'unhealthy', error: error.message };
      }
    })
  );

  const services_health = healthChecks.map(result => result.value);
  const allHealthy = services_health.every(s => s.status === 'healthy');

  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'healthy' : 'degraded',
    services: services_health
  });
});

// API documentation aggregation
app.get('/api/docs', async (req, res) => {
  // Aggregate OpenAPI specs from all services
  const specs = await Promise.all(
    Object.entries(services).map(async ([name, service]) => {
      try {
        const response = await fetch(`${service.target}/api/docs/spec`);
        return { name, spec: await response.json() };
      } catch (error) {
        return { name, error: error.message };
      }
    })
  );

  res.json({ services: specs });
});

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API Gateway running on port ${PORT}`);
});
```

### Request Aggregation

```javascript
// api-gateway/src/aggregators/orderAggregator.js
const { UserServiceClient, ProductServiceClient } = require('../clients');

class OrderAggregator {
  constructor() {
    this.userClient = new UserServiceClient();
    this.productClient = new ProductServiceClient();
  }

  async getOrderDetails(order, correlationId) {
    // Fetch related data in parallel
    const [customer, products] = await Promise.all([
      this.userClient.getUser(order.customerId, correlationId),
      Promise.all(order.items.map(item =>
        this.productClient.getProduct(item.productId)
          .catch(() => ({ id: item.productId, name: 'Unknown Product' }))
      ))
    ]);

    // Create product lookup map
    const productMap = new Map(products.map(p => [p.id, p]));

    // Aggregate response
    return {
      id: order.id,
      status: order.status,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email
      },
      items: order.items.map(item => ({
        ...item,
        product: productMap.get(item.productId)
      })),
      totalAmount: order.totalAmount,
      shippingAddress: order.shippingAddress,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt
    };
  }

  async getCustomerOrderSummary(customerId, correlationId) {
    // Fetch customer and their orders
    const [customer, ordersResponse] = await Promise.all([
      this.userClient.getUser(customerId, correlationId),
      fetch(`${process.env.ORDER_SERVICE_URL}/api/orders?customerId=${customerId}`, {
        headers: { 'x-correlation-id': correlationId }
      }).then(r => r.json())
    ]);

    const orders = ordersResponse.orders;

    // Calculate summary statistics
    const summary = {
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        memberSince: customer.createdAt
      },
      stats: {
        totalOrders: orders.length,
        totalSpent: orders.reduce((sum, o) => sum + o.totalAmount, 0),
        averageOrderValue: orders.length > 0
          ? orders.reduce((sum, o) => sum + o.totalAmount, 0) / orders.length
          : 0,
        ordersByStatus: this.groupByStatus(orders)
      },
      recentOrders: orders.slice(0, 5).map(o => ({
        id: o.id,
        status: o.status,
        totalAmount: o.totalAmount,
        createdAt: o.createdAt
      }))
    };

    return summary;
  }

  groupByStatus(orders) {
    return orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {});
  }
}

module.exports = new OrderAggregator();
```

## 5. Service Discovery

### Consul Integration

```javascript
// shared/service-discovery/consul.js
const Consul = require('consul');

class ServiceRegistry {
  constructor(options = {}) {
    this.consul = new Consul({
      host: options.host || process.env.CONSUL_HOST || 'localhost',
      port: options.port || process.env.CONSUL_PORT || 8500,
      promisify: true
    });

    this.serviceName = options.serviceName;
    this.serviceId = `${options.serviceName}-${process.pid}-${Date.now()}`;
    this.servicePort = options.servicePort;
    this.checkInterval = options.checkInterval || '10s';
    this.cache = new Map();
    this.cacheTimeout = options.cacheTimeout || 30000;
  }

  async register() {
    const registration = {
      id: this.serviceId,
      name: this.serviceName,
      address: this.getLocalIp(),
      port: this.servicePort,
      check: {
        http: `http://${this.getLocalIp()}:${this.servicePort}/health`,
        interval: this.checkInterval,
        timeout: '5s',
        deregistercriticalserviceafter: '1m'
      },
      tags: [
        'nodejs',
        `version:${process.env.SERVICE_VERSION || '1.0.0'}`,
        `env:${process.env.NODE_ENV || 'development'}`
      ]
    };

    await this.consul.agent.service.register(registration);
    console.log(`Service registered: ${this.serviceId}`);

    // Handle graceful shutdown
    process.on('SIGTERM', () => this.deregister());
    process.on('SIGINT', () => this.deregister());
  }

  async deregister() {
    try {
      await this.consul.agent.service.deregister(this.serviceId);
      console.log(`Service deregistered: ${this.serviceId}`);
    } catch (error) {
      console.error('Failed to deregister service:', error);
    }
  }

  async discover(serviceName) {
    // Check cache first
    const cached = this.cache.get(serviceName);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.instances;
    }

    // Query Consul
    const services = await this.consul.health.service({
      service: serviceName,
      passing: true
    });

    const instances = services.map(entry => ({
      id: entry.Service.ID,
      address: entry.Service.Address,
      port: entry.Service.Port,
      tags: entry.Service.Tags,
      url: `http://${entry.Service.Address}:${entry.Service.Port}`
    }));

    // Update cache
    this.cache.set(serviceName, {
      instances,
      timestamp: Date.now()
    });

    return instances;
  }

  async getServiceUrl(serviceName, strategy = 'random') {
    const instances = await this.discover(serviceName);

    if (instances.length === 0) {
      throw new Error(`No healthy instances of ${serviceName} found`);
    }

    let selected;
    switch (strategy) {
      case 'random':
        selected = instances[Math.floor(Math.random() * instances.length)];
        break;
      case 'first':
        selected = instances[0];
        break;
      case 'round-robin':
        selected = this.roundRobin(serviceName, instances);
        break;
      default:
        selected = instances[0];
    }

    return selected.url;
  }

  roundRobin(serviceName, instances) {
    const key = `rr_${serviceName}`;
    const current = this.cache.get(key) || 0;
    const selected = instances[current % instances.length];
    this.cache.set(key, current + 1);
    return selected;
  }

  getLocalIp() {
    const os = require('os');
    const interfaces = os.networkInterfaces();

    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          return iface.address;
        }
      }
    }

    return '127.0.0.1';
  }

  // Watch for service changes
  watch(serviceName, callback) {
    const watcher = this.consul.watch({
      method: this.consul.health.service,
      options: { service: serviceName, passing: true }
    });

    watcher.on('change', (data) => {
      const instances = data.map(entry => ({
        id: entry.Service.ID,
        address: entry.Service.Address,
        port: entry.Service.Port,
        url: `http://${entry.Service.Address}:${entry.Service.Port}`
      }));

      // Update cache
      this.cache.set(serviceName, {
        instances,
        timestamp: Date.now()
      });

      callback(instances);
    });

    watcher.on('error', (err) => {
      console.error(`Watch error for ${serviceName}:`, err);
    });

    return watcher;
  }
}

// Service client with discovery
class DiscoveryClient {
  constructor(registry) {
    this.registry = registry;
    this.axios = require('axios').create({ timeout: 5000 });
  }

  async request(serviceName, options) {
    const url = await this.registry.getServiceUrl(serviceName);
    const fullUrl = `${url}${options.path}`;

    return this.axios({
      ...options,
      url: fullUrl
    });
  }

  async get(serviceName, path, config = {}) {
    return this.request(serviceName, { method: 'GET', path, ...config });
  }

  async post(serviceName, path, data, config = {}) {
    return this.request(serviceName, { method: 'POST', path, data, ...config });
  }
}

module.exports = { ServiceRegistry, DiscoveryClient };
```

## 6. Data Management Strategies

### Saga Pattern

```javascript
// services/order-service/src/sagas/createOrderSaga.js
const { EventEmitter } = require('events');

class SagaStep {
  constructor(name, execute, compensate) {
    this.name = name;
    this.execute = execute;
    this.compensate = compensate;
    this.result = null;
  }
}

class SagaOrchestrator extends EventEmitter {
  constructor(sagaId) {
    super();
    this.sagaId = sagaId;
    this.steps = [];
    this.executedSteps = [];
    this.state = 'pending';
    this.context = {};
  }

  addStep(name, execute, compensate) {
    this.steps.push(new SagaStep(name, execute, compensate));
    return this;
  }

  async execute(initialContext = {}) {
    this.context = { ...initialContext, sagaId: this.sagaId };
    this.state = 'running';

    console.log(`Starting saga ${this.sagaId}`);

    try {
      for (const step of this.steps) {
        console.log(`Executing step: ${step.name}`);
        this.emit('stepStarted', { step: step.name, context: this.context });

        step.result = await step.execute(this.context);
        this.context = { ...this.context, ...step.result };
        this.executedSteps.push(step);

        this.emit('stepCompleted', { step: step.name, result: step.result });
      }

      this.state = 'completed';
      this.emit('completed', { context: this.context });
      console.log(`Saga ${this.sagaId} completed successfully`);

      return { success: true, context: this.context };
    } catch (error) {
      console.error(`Saga ${this.sagaId} failed at step: ${error.step || 'unknown'}`, error);
      this.state = 'compensating';
      this.emit('failed', { error, context: this.context });

      await this.compensate(error);

      return { success: false, error: error.message, context: this.context };
    }
  }

  async compensate(originalError) {
    console.log(`Starting compensation for saga ${this.sagaId}`);

    // Execute compensations in reverse order
    for (const step of this.executedSteps.reverse()) {
      try {
        console.log(`Compensating step: ${step.name}`);
        this.emit('compensationStarted', { step: step.name });

        await step.compensate(this.context, step.result);

        this.emit('compensationCompleted', { step: step.name });
      } catch (compensationError) {
        console.error(`Compensation failed for step ${step.name}:`, compensationError);
        this.emit('compensationFailed', { step: step.name, error: compensationError });
        // Continue with other compensations
      }
    }

    this.state = 'compensated';
    this.emit('compensated', { originalError, context: this.context });
    console.log(`Saga ${this.sagaId} compensation completed`);
  }
}

// Create Order Saga Implementation
class CreateOrderSaga {
  constructor(services) {
    this.userService = services.userService;
    this.productService = services.productService;
    this.paymentService = services.paymentService;
    this.orderRepository = services.orderRepository;
    this.eventBus = services.eventBus;
  }

  create(orderData) {
    const sagaId = `order-saga-${Date.now()}`;
    const saga = new SagaOrchestrator(sagaId);

    // Step 1: Validate customer
    saga.addStep(
      'validateCustomer',
      async (ctx) => {
        const customer = await this.userService.getUser(orderData.customerId);
        if (!customer) {
          const error = new Error('Customer not found');
          error.step = 'validateCustomer';
          throw error;
        }
        return { customer };
      },
      async (ctx) => {
        // No compensation needed for validation
      }
    );

    // Step 2: Reserve inventory
    saga.addStep(
      'reserveInventory',
      async (ctx) => {
        const reservations = [];

        for (const item of orderData.items) {
          const reservation = await this.productService.reserveInventory(
            item.productId,
            item.quantity,
            ctx.sagaId
          );
          reservations.push(reservation);
        }

        return { reservations };
      },
      async (ctx, result) => {
        // Release all reservations
        for (const reservation of result.reservations) {
          await this.productService.releaseReservation(reservation.id);
        }
      }
    );

    // Step 3: Create order
    saga.addStep(
      'createOrder',
      async (ctx) => {
        const order = new Order({
          id: generateId(),
          customerId: orderData.customerId,
          items: orderData.items,
          shippingAddress: orderData.shippingAddress,
          status: 'pending'
        });

        await this.orderRepository.save(order);
        return { order };
      },
      async (ctx, result) => {
        await this.orderRepository.delete(result.order.id);
      }
    );

    // Step 4: Process payment
    saga.addStep(
      'processPayment',
      async (ctx) => {
        const payment = await this.paymentService.charge({
          customerId: orderData.customerId,
          orderId: ctx.order.id,
          amount: ctx.order.totalAmount,
          paymentMethod: orderData.paymentMethod
        });

        if (!payment.success) {
          const error = new Error('Payment failed');
          error.step = 'processPayment';
          throw error;
        }

        return { payment };
      },
      async (ctx, result) => {
        await this.paymentService.refund(result.payment.id);
      }
    );

    // Step 5: Confirm order
    saga.addStep(
      'confirmOrder',
      async (ctx) => {
        ctx.order.confirm();
        await this.orderRepository.save(ctx.order);

        // Publish event
        await this.eventBus.publish('order.confirmed', {
          orderId: ctx.order.id,
          customerId: ctx.order.customerId,
          items: ctx.order.items,
          totalAmount: ctx.order.totalAmount
        });

        return { confirmedOrder: ctx.order };
      },
      async (ctx, result) => {
        // Publish compensation event
        await this.eventBus.publish('order.cancelled', {
          orderId: result.confirmedOrder.id,
          reason: 'saga_compensation'
        });
      }
    );

    return saga;
  }
}

function generateId() {
  return `ord_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

module.exports = { SagaOrchestrator, SagaStep, CreateOrderSaga };
```

### Event Sourcing

```javascript
// services/order-service/src/eventsourcing/EventStore.js
const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  aggregateId: { type: String, required: true, index: true },
  aggregateType: { type: String, required: true },
  eventType: { type: String, required: true },
  version: { type: Number, required: true },
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  metadata: {
    correlationId: String,
    causationId: String,
    userId: String,
    timestamp: { type: Date, default: Date.now }
  }
}, { timestamps: true });

// Ensure version uniqueness per aggregate
eventSchema.index({ aggregateId: 1, version: 1 }, { unique: true });

const EventModel = mongoose.model('Event', eventSchema);

class EventStore {
  async append(aggregateId, aggregateType, events, expectedVersion, metadata = {}) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Check current version
      const lastEvent = await EventModel
        .findOne({ aggregateId })
        .sort({ version: -1 })
        .session(session);

      const currentVersion = lastEvent ? lastEvent.version : 0;

      if (expectedVersion !== null && currentVersion !== expectedVersion) {
        throw new ConcurrencyError(
          `Expected version ${expectedVersion}, but found ${currentVersion}`
        );
      }

      // Append events
      let version = currentVersion;
      const savedEvents = [];

      for (const event of events) {
        version++;
        const eventDoc = new EventModel({
          aggregateId,
          aggregateType,
          eventType: event.type,
          version,
          payload: event.payload,
          metadata: {
            ...metadata,
            timestamp: new Date()
          }
        });

        await eventDoc.save({ session });
        savedEvents.push(eventDoc);
      }

      await session.commitTransaction();

      // Publish events
      for (const event of savedEvents) {
        await this.publish(event);
      }

      return savedEvents;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async getEvents(aggregateId, fromVersion = 0) {
    return EventModel
      .find({
        aggregateId,
        version: { $gt: fromVersion }
      })
      .sort({ version: 1 });
  }

  async getAllEvents(aggregateType, fromTimestamp = null) {
    const query = { aggregateType };
    if (fromTimestamp) {
      query['metadata.timestamp'] = { $gt: fromTimestamp };
    }

    return EventModel
      .find(query)
      .sort({ 'metadata.timestamp': 1 });
  }

  async publish(event) {
    // Publish to message broker
    if (this.eventBus) {
      await this.eventBus.publish(`${event.aggregateType}.${event.eventType}`, {
        aggregateId: event.aggregateId,
        version: event.version,
        payload: event.payload,
        metadata: event.metadata
      });
    }
  }

  setEventBus(eventBus) {
    this.eventBus = eventBus;
  }
}

// Aggregate base class
class Aggregate {
  constructor(id) {
    this.id = id;
    this.version = 0;
    this.uncommittedEvents = [];
  }

  apply(event, isNew = true) {
    const handler = this[`on${event.type}`];
    if (handler) {
      handler.call(this, event.payload);
    }

    if (isNew) {
      this.uncommittedEvents.push(event);
    }

    this.version++;
  }

  loadFromHistory(events) {
    for (const event of events) {
      this.apply({ type: event.eventType, payload: event.payload }, false);
    }
  }

  getUncommittedEvents() {
    return this.uncommittedEvents;
  }

  clearUncommittedEvents() {
    this.uncommittedEvents = [];
  }
}

// Order aggregate
class OrderAggregate extends Aggregate {
  constructor(id) {
    super(id);
    this.status = null;
    this.customerId = null;
    this.items = [];
    this.totalAmount = 0;
  }

  static create(id, customerId, items, shippingAddress) {
    const order = new OrderAggregate(id);

    const totalAmount = items.reduce(
      (sum, item) => sum + item.quantity * item.price,
      0
    );

    order.apply({
      type: 'OrderCreated',
      payload: { id, customerId, items, shippingAddress, totalAmount }
    });

    return order;
  }

  confirm() {
    if (this.status !== 'pending') {
      throw new Error('Can only confirm pending orders');
    }

    this.apply({
      type: 'OrderConfirmed',
      payload: { orderId: this.id, confirmedAt: new Date() }
    });
  }

  ship(trackingNumber) {
    if (this.status !== 'confirmed') {
      throw new Error('Can only ship confirmed orders');
    }

    this.apply({
      type: 'OrderShipped',
      payload: { orderId: this.id, trackingNumber, shippedAt: new Date() }
    });
  }

  cancel(reason) {
    if (['shipped', 'delivered'].includes(this.status)) {
      throw new Error('Cannot cancel shipped or delivered orders');
    }

    this.apply({
      type: 'OrderCancelled',
      payload: { orderId: this.id, reason, cancelledAt: new Date() }
    });
  }

  // Event handlers
  onOrderCreated(payload) {
    this.customerId = payload.customerId;
    this.items = payload.items;
    this.shippingAddress = payload.shippingAddress;
    this.totalAmount = payload.totalAmount;
    this.status = 'pending';
  }

  onOrderConfirmed(payload) {
    this.status = 'confirmed';
    this.confirmedAt = payload.confirmedAt;
  }

  onOrderShipped(payload) {
    this.status = 'shipped';
    this.trackingNumber = payload.trackingNumber;
    this.shippedAt = payload.shippedAt;
  }

  onOrderCancelled(payload) {
    this.status = 'cancelled';
    this.cancellationReason = payload.reason;
    this.cancelledAt = payload.cancelledAt;
  }
}

// Repository using event sourcing
class EventSourcedOrderRepository {
  constructor(eventStore) {
    this.eventStore = eventStore;
  }

  async save(order, metadata = {}) {
    const events = order.getUncommittedEvents();

    if (events.length > 0) {
      await this.eventStore.append(
        order.id,
        'Order',
        events,
        order.version - events.length,
        metadata
      );

      order.clearUncommittedEvents();
    }

    return order;
  }

  async findById(id) {
    const events = await this.eventStore.getEvents(id);

    if (events.length === 0) {
      return null;
    }

    const order = new OrderAggregate(id);
    order.loadFromHistory(events);

    return order;
  }
}

class ConcurrencyError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConcurrencyError';
  }
}

module.exports = {
  EventStore,
  Aggregate,
  OrderAggregate,
  EventSourcedOrderRepository,
  ConcurrencyError
};
```

## 7. Event-Driven Architecture

### Message Broker Integration

```javascript
// shared/messaging/rabbitmq.js
const amqp = require('amqplib');

class RabbitMQClient {
  constructor(options = {}) {
    this.url = options.url || process.env.RABBITMQ_URL || 'amqp://localhost';
    this.connection = null;
    this.channel = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 10;
    this.reconnectDelay = options.reconnectDelay || 5000;
  }

  async connect() {
    try {
      this.connection = await amqp.connect(this.url);
      this.channel = await this.connection.createChannel();

      // Handle connection errors
      this.connection.on('error', (err) => {
        console.error('RabbitMQ connection error:', err);
        this.reconnect();
      });

      this.connection.on('close', () => {
        console.log('RabbitMQ connection closed');
        this.reconnect();
      });

      this.reconnectAttempts = 0;
      console.log('Connected to RabbitMQ');

      return this;
    } catch (error) {
      console.error('Failed to connect to RabbitMQ:', error);
      await this.reconnect();
    }
  }

  async reconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      process.exit(1);
    }

    this.reconnectAttempts++;
    console.log(`Reconnecting to RabbitMQ (attempt ${this.reconnectAttempts})...`);

    await new Promise(resolve => setTimeout(resolve, this.reconnectDelay));
    await this.connect();
  }

  async createExchange(name, type = 'topic', options = {}) {
    await this.channel.assertExchange(name, type, {
      durable: true,
      ...options
    });
    return this;
  }

  async createQueue(name, options = {}) {
    const result = await this.channel.assertQueue(name, {
      durable: true,
      ...options
    });
    return result.queue;
  }

  async bindQueue(queue, exchange, routingKey) {
    await this.channel.bindQueue(queue, exchange, routingKey);
    return this;
  }

  async publish(exchange, routingKey, message, options = {}) {
    const content = Buffer.from(JSON.stringify(message));

    return this.channel.publish(exchange, routingKey, content, {
      persistent: true,
      contentType: 'application/json',
      timestamp: Date.now(),
      ...options
    });
  }

  async subscribe(queue, handler, options = {}) {
    await this.channel.prefetch(options.prefetch || 10);

    return this.channel.consume(queue, async (msg) => {
      if (!msg) return;

      try {
        const content = JSON.parse(msg.content.toString());
        await handler(content, msg);
        this.channel.ack(msg);
      } catch (error) {
        console.error('Error processing message:', error);

        // Requeue or dead-letter based on retry count
        const retries = (msg.properties.headers?.['x-retry-count'] || 0) + 1;

        if (retries <= (options.maxRetries || 3)) {
          // Requeue with delay
          setTimeout(() => {
            this.channel.publish('', queue, msg.content, {
              ...msg.properties,
              headers: {
                ...msg.properties.headers,
                'x-retry-count': retries
              }
            });
            this.channel.ack(msg);
          }, Math.pow(2, retries) * 1000);
        } else {
          // Send to dead letter queue
          if (options.deadLetterQueue) {
            await this.channel.sendToQueue(
              options.deadLetterQueue,
              msg.content,
              {
                ...msg.properties,
                headers: {
                  ...msg.properties.headers,
                  'x-error': error.message,
                  'x-original-queue': queue
                }
              }
            );
          }
          this.channel.ack(msg);
        }
      }
    }, { noAck: false });
  }

  async close() {
    if (this.channel) await this.channel.close();
    if (this.connection) await this.connection.close();
  }
}

// Event bus abstraction
class EventBus {
  constructor(client, exchangeName = 'events') {
    this.client = client;
    this.exchangeName = exchangeName;
    this.handlers = new Map();
  }

  async initialize() {
    await this.client.createExchange(this.exchangeName, 'topic');
  }

  async publish(eventType, payload, metadata = {}) {
    const event = {
      id: generateEventId(),
      type: eventType,
      payload,
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString()
      }
    };

    await this.client.publish(this.exchangeName, eventType, event);
    console.log(`Published event: ${eventType}`);

    return event;
  }

  async subscribe(eventPattern, handler, options = {}) {
    const queueName = options.queue || `${eventPattern.replace(/[.*]/g, '_')}_queue`;

    await this.client.createQueue(queueName, {
      deadLetterExchange: 'dead-letters',
      deadLetterRoutingKey: queueName
    });

    await this.client.bindQueue(queueName, this.exchangeName, eventPattern);

    await this.client.subscribe(queueName, async (event, msg) => {
      console.log(`Received event: ${event.type}`);
      await handler(event);
    }, {
      ...options,
      deadLetterQueue: `${queueName}_dlq`
    });

    console.log(`Subscribed to ${eventPattern}`);
  }
}

function generateEventId() {
  return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

module.exports = { RabbitMQClient, EventBus };
```

### Event Handlers

```javascript
// services/notification-service/src/handlers/orderEventHandlers.js
class OrderEventHandlers {
  constructor(dependencies) {
    this.emailService = dependencies.emailService;
    this.pushService = dependencies.pushService;
    this.smsService = dependencies.smsService;
    this.userRepository = dependencies.userRepository;
    this.templateService = dependencies.templateService;
  }

  async handleOrderConfirmed(event) {
    const { orderId, customerId, items, totalAmount } = event.payload;

    const user = await this.userRepository.findById(customerId);
    if (!user) {
      console.error(`User not found: ${customerId}`);
      return;
    }

    // Send email notification
    const emailHtml = await this.templateService.render('order-confirmed', {
      orderNumber: orderId,
      items,
      total: totalAmount,
      customerName: user.name
    });

    await this.emailService.send({
      to: user.email,
      subject: `Order Confirmed - ${orderId}`,
      html: emailHtml
    });

    // Send push notification
    if (user.pushToken) {
      await this.pushService.send({
        token: user.pushToken,
        title: 'Order Confirmed',
        body: `Your order ${orderId} has been confirmed!`
      });
    }

    console.log(`Notifications sent for order ${orderId}`);
  }

  async handleOrderShipped(event) {
    const { orderId, trackingNumber, customerId } = event.payload;

    const user = await this.userRepository.findById(customerId);
    if (!user) return;

    // Send email with tracking info
    const emailHtml = await this.templateService.render('order-shipped', {
      orderNumber: orderId,
      trackingNumber,
      trackingUrl: `https://tracking.example.com/${trackingNumber}`,
      customerName: user.name
    });

    await this.emailService.send({
      to: user.email,
      subject: `Your Order Has Shipped - ${orderId}`,
      html: emailHtml
    });

    // Send SMS
    if (user.phone && user.preferences.smsNotifications) {
      await this.smsService.send({
        to: user.phone,
        message: `Your order ${orderId} has shipped! Track it: https://tracking.example.com/${trackingNumber}`
      });
    }
  }

  async handleOrderCancelled(event) {
    const { orderId, customerId, reason } = event.payload;

    const user = await this.userRepository.findById(customerId);
    if (!user) return;

    const emailHtml = await this.templateService.render('order-cancelled', {
      orderNumber: orderId,
      reason,
      customerName: user.name
    });

    await this.emailService.send({
      to: user.email,
      subject: `Order Cancelled - ${orderId}`,
      html: emailHtml
    });
  }
}

// Register handlers
async function registerOrderEventHandlers(eventBus, dependencies) {
  const handlers = new OrderEventHandlers(dependencies);

  await eventBus.subscribe('order.confirmed', (event) =>
    handlers.handleOrderConfirmed(event)
  );

  await eventBus.subscribe('order.shipped', (event) =>
    handlers.handleOrderShipped(event)
  );

  await eventBus.subscribe('order.cancelled', (event) =>
    handlers.handleOrderCancelled(event)
  );

  // Subscribe to all order events for logging
  await eventBus.subscribe('order.*', (event) => {
    console.log(`Order event received: ${event.type}`, event.payload);
  });
}

module.exports = { OrderEventHandlers, registerOrderEventHandlers };
```

## 8. Circuit Breaker Pattern

### Circuit Breaker Implementation

```javascript
// shared/resilience/circuitBreaker.js
const { EventEmitter } = require('events');

class CircuitBreaker extends EventEmitter {
  constructor(options = {}) {
    super();

    this.name = options.name || 'default';
    this.failureThreshold = options.failureThreshold || 5;
    this.successThreshold = options.successThreshold || 2;
    this.timeout = options.timeout || 10000;
    this.resetTimeout = options.resetTimeout || 30000;

    this.state = 'CLOSED';
    this.failures = 0;
    this.successes = 0;
    this.lastFailureTime = null;
    this.nextAttempt = null;
  }

  async execute(fn) {
    if (this.state === 'OPEN') {
      if (Date.now() < this.nextAttempt) {
        throw new CircuitBreakerError('Circuit breaker is OPEN', this.name);
      }

      // Try half-open
      this.state = 'HALF-OPEN';
      this.emit('halfOpen', { name: this.name });
    }

    try {
      const result = await this.callWithTimeout(fn);
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure(error);
      throw error;
    }
  }

  async callWithTimeout(fn) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Operation timed out'));
      }, this.timeout);

      Promise.resolve(fn())
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  onSuccess() {
    this.failures = 0;

    if (this.state === 'HALF-OPEN') {
      this.successes++;

      if (this.successes >= this.successThreshold) {
        this.state = 'CLOSED';
        this.successes = 0;
        this.emit('closed', { name: this.name });
      }
    }
  }

  onFailure(error) {
    this.failures++;
    this.lastFailureTime = Date.now();
    this.successes = 0;

    if (this.state === 'HALF-OPEN') {
      this.state = 'OPEN';
      this.nextAttempt = Date.now() + this.resetTimeout;
      this.emit('open', { name: this.name, error });
    } else if (this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.nextAttempt = Date.now() + this.resetTimeout;
      this.emit('open', { name: this.name, error });
    }
  }

  getState() {
    return {
      name: this.name,
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      lastFailureTime: this.lastFailureTime,
      nextAttempt: this.nextAttempt
    };
  }

  reset() {
    this.state = 'CLOSED';
    this.failures = 0;
    this.successes = 0;
    this.lastFailureTime = null;
    this.nextAttempt = null;
    this.emit('reset', { name: this.name });
  }
}

class CircuitBreakerError extends Error {
  constructor(message, circuitName) {
    super(message);
    this.name = 'CircuitBreakerError';
    this.circuitName = circuitName;
  }
}

// Circuit breaker registry
class CircuitBreakerRegistry {
  constructor() {
    this.breakers = new Map();
    this.globalListeners = [];
  }

  get(name, options = {}) {
    if (!this.breakers.has(name)) {
      const breaker = new CircuitBreaker({ name, ...options });

      // Register global listeners
      for (const listener of this.globalListeners) {
        breaker.on(listener.event, listener.handler);
      }

      this.breakers.set(name, breaker);
    }

    return this.breakers.get(name);
  }

  onAll(event, handler) {
    this.globalListeners.push({ event, handler });

    // Apply to existing breakers
    for (const breaker of this.breakers.values()) {
      breaker.on(event, handler);
    }
  }

  getStats() {
    const stats = {};
    for (const [name, breaker] of this.breakers) {
      stats[name] = breaker.getState();
    }
    return stats;
  }
}

// Service client with circuit breaker
class ResilientServiceClient {
  constructor(options = {}) {
    this.axios = require('axios').create({
      timeout: options.timeout || 5000
    });
    this.registry = options.registry || new CircuitBreakerRegistry();
    this.defaultOptions = {
      failureThreshold: 5,
      successThreshold: 2,
      timeout: 5000,
      resetTimeout: 30000
    };
  }

  async request(serviceName, config) {
    const breaker = this.registry.get(serviceName, this.defaultOptions);

    return breaker.execute(async () => {
      const response = await this.axios(config);
      return response.data;
    });
  }

  async get(serviceName, url, config = {}) {
    return this.request(serviceName, { method: 'GET', url, ...config });
  }

  async post(serviceName, url, data, config = {}) {
    return this.request(serviceName, { method: 'POST', url, data, ...config });
  }

  // With fallback
  async requestWithFallback(serviceName, config, fallback) {
    try {
      return await this.request(serviceName, config);
    } catch (error) {
      if (error instanceof CircuitBreakerError || error.code === 'ECONNREFUSED') {
        console.log(`Using fallback for ${serviceName}`);
        return typeof fallback === 'function' ? fallback(error) : fallback;
      }
      throw error;
    }
  }
}

module.exports = {
  CircuitBreaker,
  CircuitBreakerError,
  CircuitBreakerRegistry,
  ResilientServiceClient
};
```

## 9. Distributed Tracing

### OpenTelemetry Integration

```javascript
// shared/tracing/setup.js
const { NodeSDK } = require('@opentelemetry/sdk-node');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
const { JaegerExporter } = require('@opentelemetry/exporter-jaeger');
const { Resource } = require('@opentelemetry/resources');
const { SemanticResourceAttributes } = require('@opentelemetry/semantic-conventions');
const { trace, context, SpanStatusCode } = require('@opentelemetry/api');

function initTracing(serviceName) {
  const sdk = new NodeSDK({
    resource: new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: serviceName,
      [SemanticResourceAttributes.SERVICE_VERSION]: process.env.SERVICE_VERSION || '1.0.0',
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development'
    }),
    traceExporter: new JaegerExporter({
      endpoint: process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces'
    }),
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': { enabled: false },
        '@opentelemetry/instrumentation-http': {
          requestHook: (span, request) => {
            span.setAttribute('http.request_id', request.headers['x-request-id']);
          }
        },
        '@opentelemetry/instrumentation-express': { enabled: true },
        '@opentelemetry/instrumentation-mongodb': { enabled: true }
      })
    ]
  });

  sdk.start();
  console.log(`Tracing initialized for ${serviceName}`);

  // Graceful shutdown
  process.on('SIGTERM', () => {
    sdk.shutdown()
      .then(() => console.log('Tracing terminated'))
      .catch(error => console.error('Error terminating tracing', error));
  });

  return sdk;
}

// Custom span helpers
class TracingHelper {
  constructor(serviceName) {
    this.tracer = trace.getTracer(serviceName);
  }

  startSpan(name, options = {}) {
    return this.tracer.startSpan(name, options);
  }

  async withSpan(name, fn, options = {}) {
    const span = this.startSpan(name, options);

    try {
      const result = await context.with(
        trace.setSpan(context.active(), span),
        fn
      );
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error.message
      });
      span.recordException(error);
      throw error;
    } finally {
      span.end();
    }
  }

  addAttribute(key, value) {
    const span = trace.getSpan(context.active());
    if (span) {
      span.setAttribute(key, value);
    }
  }

  addEvent(name, attributes = {}) {
    const span = trace.getSpan(context.active());
    if (span) {
      span.addEvent(name, attributes);
    }
  }

  getCurrentTraceId() {
    const span = trace.getSpan(context.active());
    if (span) {
      return span.spanContext().traceId;
    }
    return null;
  }
}

// Express middleware for tracing
function tracingMiddleware(serviceName) {
  const helper = new TracingHelper(serviceName);

  return (req, res, next) => {
    const span = trace.getSpan(context.active());

    if (span) {
      // Add custom attributes
      span.setAttribute('http.route', req.route?.path || req.path);
      span.setAttribute('user.id', req.user?.id);

      // Propagate trace context
      req.traceId = span.spanContext().traceId;
      res.setHeader('x-trace-id', req.traceId);
    }

    next();
  };
}

module.exports = { initTracing, TracingHelper, tracingMiddleware };
```

### Correlation ID Propagation

```javascript
// shared/tracing/correlation.js
const { v4: uuidv4 } = require('uuid');
const { AsyncLocalStorage } = require('async_hooks');

const correlationStorage = new AsyncLocalStorage();

class CorrelationContext {
  constructor(correlationId, parentId = null) {
    this.correlationId = correlationId;
    this.parentId = parentId;
    this.spanId = uuidv4();
    this.metadata = {};
  }

  addMetadata(key, value) {
    this.metadata[key] = value;
  }
}

function getCorrelationId() {
  const context = correlationStorage.getStore();
  return context?.correlationId || null;
}

function getCorrelationContext() {
  return correlationStorage.getStore();
}

// Express middleware
function correlationMiddleware(options = {}) {
  const headerName = options.headerName || 'x-correlation-id';

  return (req, res, next) => {
    const correlationId = req.headers[headerName] || uuidv4();
    const parentId = req.headers['x-parent-id'];

    const context = new CorrelationContext(correlationId, parentId);
    context.addMetadata('path', req.path);
    context.addMetadata('method', req.method);

    // Set response header
    res.setHeader(headerName, correlationId);
    res.setHeader('x-span-id', context.spanId);

    // Make available on request
    req.correlationId = correlationId;
    req.correlationContext = context;

    correlationStorage.run(context, () => {
      next();
    });
  };
}

// Axios interceptor for propagation
function createCorrelationInterceptor() {
  return {
    request: (config) => {
      const context = getCorrelationContext();

      if (context) {
        config.headers = config.headers || {};
        config.headers['x-correlation-id'] = context.correlationId;
        config.headers['x-parent-id'] = context.spanId;
      }

      return config;
    }
  };
}

// Logger with correlation
function createCorrelationLogger(baseLogger) {
  return {
    info: (message, meta = {}) => {
      const context = getCorrelationContext();
      baseLogger.info(message, {
        ...meta,
        correlationId: context?.correlationId,
        spanId: context?.spanId
      });
    },

    error: (message, error, meta = {}) => {
      const context = getCorrelationContext();
      baseLogger.error(message, {
        ...meta,
        correlationId: context?.correlationId,
        spanId: context?.spanId,
        error: error?.message,
        stack: error?.stack
      });
    },

    warn: (message, meta = {}) => {
      const context = getCorrelationContext();
      baseLogger.warn(message, {
        ...meta,
        correlationId: context?.correlationId,
        spanId: context?.spanId
      });
    },

    debug: (message, meta = {}) => {
      const context = getCorrelationContext();
      baseLogger.debug(message, {
        ...meta,
        correlationId: context?.correlationId,
        spanId: context?.spanId
      });
    }
  };
}

module.exports = {
  correlationStorage,
  CorrelationContext,
  getCorrelationId,
  getCorrelationContext,
  correlationMiddleware,
  createCorrelationInterceptor,
  createCorrelationLogger
};
```

## 10. Testing Microservices

### Contract Testing with Pact

```javascript
// services/order-service/tests/contracts/orderConsumer.pact.js
const { Pact } = require('@pact-foundation/pact');
const { like, eachLike, term } = require('@pact-foundation/pact').Matchers;
const path = require('path');
const { UserServiceClient } = require('../../src/clients/userServiceClient');

describe('Order Service - User Service Contract', () => {
  const provider = new Pact({
    consumer: 'OrderService',
    provider: 'UserService',
    port: 1234,
    log: path.resolve(process.cwd(), 'logs', 'pact.log'),
    dir: path.resolve(process.cwd(), 'pacts'),
    logLevel: 'warn'
  });

  beforeAll(() => provider.setup());
  afterAll(() => provider.finalize());
  afterEach(() => provider.verify());

  describe('get user by id', () => {
    it('returns user when user exists', async () => {
      // Arrange
      const expectedUser = {
        id: '123',
        name: 'John Doe',
        email: 'john@example.com'
      };

      await provider.addInteraction({
        state: 'user with id 123 exists',
        uponReceiving: 'a request for user 123',
        withRequest: {
          method: 'GET',
          path: '/api/users/123',
          headers: {
            'Accept': 'application/json'
          }
        },
        willRespondWith: {
          status: 200,
          headers: {
            'Content-Type': 'application/json'
          },
          body: like(expectedUser)
        }
      });

      // Act
      const client = new UserServiceClient(`http://localhost:${provider.opts.port}`);
      const user = await client.getUser('123');

      // Assert
      expect(user).toEqual(expectedUser);
    });

    it('returns 404 when user does not exist', async () => {
      await provider.addInteraction({
        state: 'user with id 999 does not exist',
        uponReceiving: 'a request for non-existent user 999',
        withRequest: {
          method: 'GET',
          path: '/api/users/999',
          headers: {
            'Accept': 'application/json'
          }
        },
        willRespondWith: {
          status: 404,
          headers: {
            'Content-Type': 'application/json'
          },
          body: {
            error: 'User not found'
          }
        }
      });

      const client = new UserServiceClient(`http://localhost:${provider.opts.port}`);

      await expect(client.getUser('999')).rejects.toThrow('User not found');
    });
  });

  describe('validate user', () => {
    it('returns valid true for active user', async () => {
      await provider.addInteraction({
        state: 'user 123 is active',
        uponReceiving: 'a validation request for user 123',
        withRequest: {
          method: 'GET',
          path: '/api/users/123/validate'
        },
        willRespondWith: {
          status: 200,
          body: {
            valid: true,
            userId: '123'
          }
        }
      });

      const client = new UserServiceClient(`http://localhost:${provider.opts.port}`);
      const result = await client.validateUser('123');

      expect(result).toBe(true);
    });
  });
});

// Provider verification
// services/user-service/tests/contracts/userProvider.pact.js
const { Verifier } = require('@pact-foundation/pact');
const path = require('path');
const app = require('../../src/app');

describe('User Service Provider Verification', () => {
  let server;

  beforeAll(async () => {
    server = app.listen(3001);
  });

  afterAll(() => {
    server.close();
  });

  it('validates the expectations of OrderService', async () => {
    const opts = {
      provider: 'UserService',
      providerBaseUrl: 'http://localhost:3001',
      pactUrls: [
        path.resolve(process.cwd(), '../order-service/pacts/orderservice-userservice.json')
      ],
      stateHandlers: {
        'user with id 123 exists': async () => {
          // Set up test data
          await User.create({
            _id: '123',
            name: 'John Doe',
            email: 'john@example.com'
          });
        },
        'user with id 999 does not exist': async () => {
          // Ensure user doesn't exist
          await User.deleteOne({ _id: '999' });
        },
        'user 123 is active': async () => {
          await User.findByIdAndUpdate('123', { status: 'active' });
        }
      },
      publishVerificationResult: process.env.CI === 'true',
      providerVersion: process.env.GIT_COMMIT || '1.0.0'
    };

    await new Verifier(opts).verifyProvider();
  });
});
```

### Integration Testing

```javascript
// services/order-service/tests/integration/orderWorkflow.test.js
const { GenericContainer, Network } = require('testcontainers');
const mongoose = require('mongoose');
const request = require('supertest');
const nock = require('nock');
const app = require('../../src/app');

describe('Order Workflow Integration Tests', () => {
  let mongoContainer;
  let rabbitContainer;
  let network;

  beforeAll(async () => {
    // Create network
    network = await new Network().start();

    // Start MongoDB
    mongoContainer = await new GenericContainer('mongo:5')
      .withNetwork(network)
      .withExposedPorts(27017)
      .start();

    // Start RabbitMQ
    rabbitContainer = await new GenericContainer('rabbitmq:3-management')
      .withNetwork(network)
      .withExposedPorts(5672)
      .start();

    // Connect to MongoDB
    const mongoUrl = `mongodb://${mongoContainer.getHost()}:${mongoContainer.getMappedPort(27017)}/test`;
    await mongoose.connect(mongoUrl);

    // Set environment variables
    process.env.RABBITMQ_URL = `amqp://${rabbitContainer.getHost()}:${rabbitContainer.getMappedPort(5672)}`;
  }, 60000);

  afterAll(async () => {
    await mongoose.connection.close();
    await mongoContainer.stop();
    await rabbitContainer.stop();
    await network.stop();
  });

  beforeEach(async () => {
    // Clean database
    await mongoose.connection.dropDatabase();
    nock.cleanAll();
  });

  describe('Create Order Flow', () => {
    it('should create order successfully with valid data', async () => {
      // Mock user service
      nock(process.env.USER_SERVICE_URL)
        .get('/api/users/user123')
        .reply(200, { id: 'user123', name: 'Test User', email: 'test@example.com' });

      // Mock product service
      nock(process.env.PRODUCT_SERVICE_URL)
        .get('/api/products/prod1')
        .reply(200, { id: 'prod1', name: 'Product 1', price: 29.99, stock: 100 })
        .post('/api/products/prod1/reserve')
        .reply(200, { reservationId: 'res1', productId: 'prod1', quantity: 2 });

      // Mock payment service
      nock(process.env.PAYMENT_SERVICE_URL)
        .post('/api/payments/charge')
        .reply(200, { success: true, paymentId: 'pay123', amount: 59.98 });

      const orderData = {
        customerId: 'user123',
        items: [{ productId: 'prod1', quantity: 2, price: 29.99 }],
        shippingAddress: {
          street: '123 Main St',
          city: 'New York',
          state: 'NY',
          zipCode: '10001',
          country: 'USA'
        },
        paymentMethod: { type: 'card', token: 'tok_123' }
      };

      const response = await request(app)
        .post('/api/orders')
        .send(orderData)
        .expect(201);

      expect(response.body).toMatchObject({
        customerId: 'user123',
        status: 'confirmed',
        totalAmount: 59.98
      });
      expect(response.body.id).toBeDefined();
    });

    it('should rollback on payment failure', async () => {
      // Mock user service
      nock(process.env.USER_SERVICE_URL)
        .get('/api/users/user123')
        .reply(200, { id: 'user123', name: 'Test User' });

      // Mock product service - reserve succeeds
      nock(process.env.PRODUCT_SERVICE_URL)
        .get('/api/products/prod1')
        .reply(200, { id: 'prod1', name: 'Product 1', price: 29.99, stock: 100 })
        .post('/api/products/prod1/reserve')
        .reply(200, { reservationId: 'res1' })
        .delete('/api/products/reservations/res1')
        .reply(200, {}); // Compensation endpoint

      // Mock payment service - fails
      nock(process.env.PAYMENT_SERVICE_URL)
        .post('/api/payments/charge')
        .reply(400, { success: false, error: 'Insufficient funds' });

      const orderData = {
        customerId: 'user123',
        items: [{ productId: 'prod1', quantity: 2, price: 29.99 }],
        shippingAddress: {
          street: '123 Main St',
          city: 'New York',
          state: 'NY',
          zipCode: '10001',
          country: 'USA'
        },
        paymentMethod: { type: 'card', token: 'tok_123' }
      };

      const response = await request(app)
        .post('/api/orders')
        .send(orderData)
        .expect(400);

      expect(response.body.error).toContain('Payment failed');

      // Verify compensation was called
      expect(nock.isDone()).toBe(true);
    });
  });

  describe('Order Status Updates', () => {
    it('should update order status and publish events', async () => {
      // Create a confirmed order first
      const order = await createTestOrder('confirmed');

      const response = await request(app)
        .patch(`/api/orders/${order.id}/ship`)
        .send({ trackingNumber: 'TRACK123' })
        .expect(200);

      expect(response.body.status).toBe('shipped');
      expect(response.body.trackingNumber).toBe('TRACK123');

      // Verify event was published (check RabbitMQ or event store)
    });
  });
});

async function createTestOrder(status) {
  const Order = mongoose.model('Order');
  return Order.create({
    customerId: 'user123',
    items: [{ productId: 'prod1', quantity: 1, price: 29.99 }],
    status,
    shippingAddress: {
      street: '123 Main St',
      city: 'New York',
      state: 'NY',
      zipCode: '10001',
      country: 'USA'
    },
    totalAmount: 29.99
  });
}
```

## Summary

Microservices architecture in Node.js involves:

1. Service design with domain-driven principles
2. Multiple communication patterns (HTTP, gRPC, messaging)
3. API gateway for routing and aggregation
4. Service discovery for dynamic environments
5. Data management with sagas and event sourcing
6. Event-driven architecture for loose coupling
7. Resilience patterns like circuit breakers
8. Distributed tracing for observability
9. Contract and integration testing

## Questions to Consider

1. How do you handle distributed transactions across multiple services?
2. What strategies do you use for service versioning and backward compatibility?
3. How do you manage data consistency in eventual consistency scenarios?
4. What metrics and alerts are critical for monitoring microservices health?
5. How do you handle service discovery in different deployment environments?
