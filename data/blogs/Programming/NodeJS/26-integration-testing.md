---
title: "Part 26: Integration Testing"
description: "Test APIs with Supertest, database integrations, external services, authentication flows, and complete request lifecycles"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "integration-testing", "supertest", "database", "api-testing"]
difficulty: "Intermediate"
readtime: "28"
---

# Part 26: Integration Testing

Integration testing verifies that different parts of your application work together correctly. This module covers testing APIs, databases, external services, and complete request flows in Node.js applications.

## Table of Contents
1. Integration Testing Fundamentals
2. Testing HTTP APIs with Supertest
3. Database Integration Testing
4. Testing External Services
5. Testing Authentication Flows
6. Testing Middleware
7. Contract Testing
8. Test Environment Management
9. CI/CD Integration
10. Best Practices

## 1. Integration Testing Fundamentals

### Testing Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                 Integration Testing Scope                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    HTTP Request                          │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│  ┌────────────────────────v────────────────────────────────┐   │
│  │                     Router                               │   │
│  │    (Route matching, parameter parsing)                   │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│  ┌────────────────────────v────────────────────────────────┐   │
│  │                   Middleware                             │   │
│  │    (Auth, validation, rate limiting)                     │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│  ┌────────────────────────v────────────────────────────────┐   │
│  │                   Controller                             │   │
│  │    (Request handling, response formatting)               │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│  ┌────────────────────────v────────────────────────────────┐   │
│  │                    Service                               │   │
│  │    (Business logic)                                      │   │
│  └────────────────────────┬────────────────────────────────┘   │
│                           │                                     │
│  ┌────────────────────────v────────────────────────────────┐   │
│  │              Repository / Database                       │   │
│  │    (Data persistence)                                    │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Project Setup

```bash
# Install testing dependencies
npm install --save-dev jest supertest
npm install --save-dev @types/supertest

# For database testing
npm install --save-dev testcontainers

# For mocking external services
npm install --save-dev nock
```

### Test Configuration

```javascript
// jest.integration.config.js
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/*.integration.test.js'],
  testTimeout: 30000,
  setupFilesAfterEnv: ['<rootDir>/tests/integration/setup.js'],
  globalSetup: '<rootDir>/tests/integration/globalSetup.js',
  globalTeardown: '<rootDir>/tests/integration/globalTeardown.js',
  maxWorkers: 1, // Run sequentially for database tests
  verbose: true,
};
```

### Integration Test Setup

```javascript
// tests/integration/setup.js
const { prisma } = require('../../src/lib/prisma');

// Clean database before each test
beforeEach(async () => {
  await cleanDatabase();
});

// Disconnect after all tests
afterAll(async () => {
  await prisma.$disconnect();
});

async function cleanDatabase() {
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
    AND tablename != '_prisma_migrations'
  `;

  for (const { tablename } of tables) {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE "${tablename}" CASCADE`
    );
  }
}

module.exports = { cleanDatabase };
```

## 2. Testing HTTP APIs with Supertest

### Basic API Testing

```javascript
// tests/integration/api/users.integration.test.js
const request = require('supertest');
const app = require('../../../src/app');
const { prisma } = require('../../../src/lib/prisma');

describe('Users API', () => {
  describe('GET /api/users', () => {
    it('should return empty array when no users exist', async () => {
      const response = await request(app)
        .get('/api/users')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        users: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        },
      });
    });

    it('should return paginated users', async () => {
      // Create test users
      await prisma.user.createMany({
        data: [
          { email: 'user1@example.com', name: 'User 1' },
          { email: 'user2@example.com', name: 'User 2' },
          { email: 'user3@example.com', name: 'User 3' },
        ],
      });

      const response = await request(app)
        .get('/api/users')
        .query({ page: 1, limit: 2 })
        .expect(200);

      expect(response.body.users).toHaveLength(2);
      expect(response.body.pagination.total).toBe(3);
      expect(response.body.pagination.totalPages).toBe(2);
    });

    it('should filter users by search term', async () => {
      await prisma.user.createMany({
        data: [
          { email: 'john@example.com', name: 'John Doe' },
          { email: 'jane@example.com', name: 'Jane Smith' },
        ],
      });

      const response = await request(app)
        .get('/api/users')
        .query({ search: 'john' })
        .expect(200);

      expect(response.body.users).toHaveLength(1);
      expect(response.body.users[0].name).toBe('John Doe');
    });
  });

  describe('GET /api/users/:id', () => {
    it('should return user by id', async () => {
      const user = await prisma.user.create({
        data: { email: 'test@example.com', name: 'Test User' },
      });

      const response = await request(app)
        .get(`/api/users/${user.id}`)
        .expect(200);

      expect(response.body.user).toMatchObject({
        id: user.id,
        email: 'test@example.com',
        name: 'Test User',
      });
    });

    it('should return 404 for non-existent user', async () => {
      const response = await request(app)
        .get('/api/users/99999')
        .expect(404);

      expect(response.body).toEqual({
        error: 'NotFound',
        message: 'User not found',
      });
    });

    it('should return 400 for invalid id', async () => {
      const response = await request(app)
        .get('/api/users/invalid')
        .expect(400);

      expect(response.body.error).toBe('ValidationError');
    });
  });

  describe('POST /api/users', () => {
    it('should create a new user', async () => {
      const userData = {
        email: 'new@example.com',
        name: 'New User',
        password: 'Password123!',
      };

      const response = await request(app)
        .post('/api/users')
        .send(userData)
        .expect('Content-Type', /json/)
        .expect(201);

      expect(response.body.user).toMatchObject({
        email: userData.email,
        name: userData.name,
      });
      expect(response.body.user).not.toHaveProperty('password');
      expect(response.body.user.id).toBeDefined();

      // Verify user was created in database
      const dbUser = await prisma.user.findUnique({
        where: { email: userData.email },
      });
      expect(dbUser).not.toBeNull();
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/api/users')
        .send({ name: 'No Email' })
        .expect(400);

      expect(response.body.error).toBe('ValidationError');
      expect(response.body.errors).toContainEqual(
        expect.objectContaining({ field: 'email' })
      );
    });

    it('should return 409 for duplicate email', async () => {
      await prisma.user.create({
        data: { email: 'existing@example.com', name: 'Existing' },
      });

      const response = await request(app)
        .post('/api/users')
        .send({
          email: 'existing@example.com',
          name: 'New User',
          password: 'Password123!',
        })
        .expect(409);

      expect(response.body.error).toBe('ConflictError');
    });
  });

  describe('PUT /api/users/:id', () => {
    it('should update user', async () => {
      const user = await prisma.user.create({
        data: { email: 'update@example.com', name: 'Original' },
      });

      const response = await request(app)
        .put(`/api/users/${user.id}`)
        .send({ name: 'Updated Name' })
        .expect(200);

      expect(response.body.user.name).toBe('Updated Name');

      // Verify database was updated
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
      });
      expect(dbUser.name).toBe('Updated Name');
    });

    it('should not update email to existing email', async () => {
      await prisma.user.create({
        data: { email: 'taken@example.com', name: 'Taken' },
      });

      const user = await prisma.user.create({
        data: { email: 'original@example.com', name: 'Original' },
      });

      const response = await request(app)
        .put(`/api/users/${user.id}`)
        .send({ email: 'taken@example.com' })
        .expect(409);

      expect(response.body.error).toBe('ConflictError');
    });
  });

  describe('DELETE /api/users/:id', () => {
    it('should delete user', async () => {
      const user = await prisma.user.create({
        data: { email: 'delete@example.com', name: 'Delete Me' },
      });

      await request(app)
        .delete(`/api/users/${user.id}`)
        .expect(204);

      // Verify user was deleted
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
      });
      expect(dbUser).toBeNull();
    });

    it('should return 404 for non-existent user', async () => {
      await request(app)
        .delete('/api/users/99999')
        .expect(404);
    });
  });
});
```

### Testing Request Headers and Cookies

```javascript
// tests/integration/api/headers.integration.test.js
const request = require('supertest');
const app = require('../../../src/app');

describe('Request Headers', () => {
  describe('Content-Type handling', () => {
    it('should accept JSON content', async () => {
      await request(app)
        .post('/api/users')
        .set('Content-Type', 'application/json')
        .send({ email: 'test@example.com', name: 'Test' })
        .expect(201);
    });

    it('should reject non-JSON content for JSON endpoints', async () => {
      await request(app)
        .post('/api/users')
        .set('Content-Type', 'text/plain')
        .send('not json')
        .expect(415);
    });
  });

  describe('Custom headers', () => {
    it('should return request ID in response', async () => {
      const response = await request(app)
        .get('/api/health')
        .set('X-Request-ID', 'test-123');

      expect(response.headers['x-request-id']).toBe('test-123');
    });

    it('should generate request ID if not provided', async () => {
      const response = await request(app).get('/api/health');

      expect(response.headers['x-request-id']).toBeDefined();
    });
  });

  describe('Cookies', () => {
    it('should set session cookie on login', async () => {
      // Create user first
      await request(app)
        .post('/api/users')
        .send({
          email: 'cookie@example.com',
          name: 'Cookie User',
          password: 'Password123!',
        });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'cookie@example.com',
          password: 'Password123!',
        });

      expect(response.headers['set-cookie']).toBeDefined();
      expect(response.headers['set-cookie'][0]).toMatch(/sid=/);
    });

    it('should maintain session across requests', async () => {
      const agent = request.agent(app);

      // Login
      await agent
        .post('/api/auth/login')
        .send({
          email: 'session@example.com',
          password: 'Password123!',
        });

      // Access protected route with session
      const response = await agent
        .get('/api/users/me')
        .expect(200);

      expect(response.body.user).toBeDefined();
    });
  });
});
```

## 3. Database Integration Testing

### Testing with Real Database

```javascript
// tests/integration/database/transactions.integration.test.js
const { prisma } = require('../../../src/lib/prisma');
const OrderService = require('../../../src/services/orderService');

describe('Database Transactions', () => {
  let orderService;

  beforeEach(() => {
    orderService = new OrderService(prisma);
  });

  describe('Order creation transaction', () => {
    it('should create order and update inventory atomically', async () => {
      // Setup
      const user = await prisma.user.create({
        data: { email: 'order@example.com', name: 'Order User' },
      });

      const product = await prisma.product.create({
        data: { name: 'Test Product', price: 10.00, stock: 100 },
      });

      // Execute
      const order = await orderService.createOrder({
        userId: user.id,
        items: [{ productId: product.id, quantity: 5 }],
      });

      // Verify order created
      expect(order.id).toBeDefined();
      expect(order.total).toBe(50);

      // Verify inventory updated
      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });
      expect(updatedProduct.stock).toBe(95);
    });

    it('should rollback on payment failure', async () => {
      const user = await prisma.user.create({
        data: { email: 'rollback@example.com', name: 'Rollback User' },
      });

      const product = await prisma.product.create({
        data: { name: 'Rollback Product', price: 10.00, stock: 100 },
      });

      // Mock payment to fail
      jest.spyOn(orderService.paymentService, 'process')
        .mockRejectedValue(new Error('Payment declined'));

      // Execute and expect failure
      await expect(
        orderService.createOrder({
          userId: user.id,
          items: [{ productId: product.id, quantity: 5 }],
        })
      ).rejects.toThrow('Payment declined');

      // Verify inventory not changed
      const unchangedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });
      expect(unchangedProduct.stock).toBe(100);

      // Verify no order created
      const orders = await prisma.order.findMany({
        where: { userId: user.id },
      });
      expect(orders).toHaveLength(0);
    });
  });

  describe('Concurrent operations', () => {
    it('should handle concurrent inventory updates', async () => {
      const product = await prisma.product.create({
        data: { name: 'Concurrent Product', price: 10.00, stock: 10 },
      });

      // Attempt concurrent purchases
      const purchases = await Promise.allSettled([
        orderService.purchaseItem(product.id, 3),
        orderService.purchaseItem(product.id, 3),
        orderService.purchaseItem(product.id, 3),
        orderService.purchaseItem(product.id, 3),
      ]);

      // Some should succeed, some should fail
      const successes = purchases.filter(p => p.status === 'fulfilled');
      const failures = purchases.filter(p => p.status === 'rejected');

      expect(successes.length).toBe(3); // 3 * 3 = 9 items
      expect(failures.length).toBe(1);  // Would exceed stock

      // Verify final stock
      const finalProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });
      expect(finalProduct.stock).toBe(1);
    });
  });
});
```

### Testing with Test Containers

```javascript
// tests/integration/database/testcontainers.integration.test.js
const { GenericContainer } = require('testcontainers');
const { PrismaClient } = require('@prisma/client');
const { execSync } = require('child_process');

describe('Database with TestContainers', () => {
  let container;
  let prisma;

  beforeAll(async () => {
    // Start PostgreSQL container
    container = await new GenericContainer('postgres:15')
      .withExposedPorts(5432)
      .withEnvironment({
        POSTGRES_USER: 'test',
        POSTGRES_PASSWORD: 'test',
        POSTGRES_DB: 'testdb',
      })
      .withStartupTimeout(60000)
      .start();

    const port = container.getMappedPort(5432);
    const host = container.getHost();

    // Set database URL
    process.env.DATABASE_URL = `postgresql://test:test@${host}:${port}/testdb`;

    // Run migrations
    execSync('npx prisma migrate deploy', {
      env: { ...process.env },
    });

    // Create Prisma client
    prisma = new PrismaClient();
    await prisma.$connect();
  }, 120000);

  afterAll(async () => {
    await prisma.$disconnect();
    await container.stop();
  });

  it('should work with real PostgreSQL', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'container@example.com',
        name: 'Container User',
      },
    });

    expect(user.id).toBeDefined();

    const found = await prisma.user.findUnique({
      where: { id: user.id },
    });

    expect(found.email).toBe('container@example.com');
  });
});
```

## 4. Testing External Services

### Mocking HTTP Services with Nock

```javascript
// tests/integration/external/paymentGateway.integration.test.js
const nock = require('nock');
const PaymentService = require('../../../src/services/paymentService');

describe('Payment Gateway Integration', () => {
  let paymentService;

  beforeEach(() => {
    paymentService = new PaymentService();
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  describe('processPayment', () => {
    it('should process payment successfully', async () => {
      // Mock external payment API
      nock('https://api.payment-gateway.com')
        .post('/v1/charges')
        .reply(200, {
          id: 'ch_123',
          status: 'succeeded',
          amount: 1000,
          currency: 'usd',
        });

      const result = await paymentService.processPayment({
        amount: 1000,
        currency: 'usd',
        source: 'tok_visa',
      });

      expect(result.status).toBe('succeeded');
      expect(result.id).toBe('ch_123');
    });

    it('should handle declined card', async () => {
      nock('https://api.payment-gateway.com')
        .post('/v1/charges')
        .reply(402, {
          error: {
            type: 'card_error',
            code: 'card_declined',
            message: 'Your card was declined.',
          },
        });

      await expect(
        paymentService.processPayment({
          amount: 1000,
          currency: 'usd',
          source: 'tok_declined',
        })
      ).rejects.toThrow('Your card was declined');
    });

    it('should retry on network error', async () => {
      // First request fails
      nock('https://api.payment-gateway.com')
        .post('/v1/charges')
        .replyWithError('Network error');

      // Second request succeeds
      nock('https://api.payment-gateway.com')
        .post('/v1/charges')
        .reply(200, {
          id: 'ch_456',
          status: 'succeeded',
        });

      const result = await paymentService.processPayment({
        amount: 1000,
        currency: 'usd',
        source: 'tok_visa',
      });

      expect(result.status).toBe('succeeded');
    });

    it('should timeout after max retries', async () => {
      // All requests fail
      nock('https://api.payment-gateway.com')
        .post('/v1/charges')
        .times(3)
        .replyWithError('Network error');

      await expect(
        paymentService.processPayment({
          amount: 1000,
          currency: 'usd',
          source: 'tok_visa',
        })
      ).rejects.toThrow('Payment failed after 3 attempts');
    });
  });

  describe('Webhook handling', () => {
    it('should verify webhook signature', async () => {
      const payload = {
        type: 'payment_intent.succeeded',
        data: { object: { id: 'pi_123' } },
      };

      const signature = paymentService.generateWebhookSignature(
        JSON.stringify(payload),
        'whsec_test_secret'
      );

      const result = await paymentService.handleWebhook(
        JSON.stringify(payload),
        signature
      );

      expect(result.received).toBe(true);
    });
  });
});
```

### Testing Email Service

```javascript
// tests/integration/external/emailService.integration.test.js
const nock = require('nock');
const EmailService = require('../../../src/services/emailService');

describe('Email Service Integration', () => {
  let emailService;

  beforeEach(() => {
    emailService = new EmailService();
    nock.cleanAll();
  });

  describe('sendEmail', () => {
    it('should send email via API', async () => {
      nock('https://api.sendgrid.com')
        .post('/v3/mail/send')
        .reply(202, {}, { 'X-Message-Id': 'msg_123' });

      const result = await emailService.sendEmail({
        to: 'user@example.com',
        subject: 'Test Email',
        html: '<p>Hello</p>',
      });

      expect(result.messageId).toBe('msg_123');
    });

    it('should handle rate limiting', async () => {
      nock('https://api.sendgrid.com')
        .post('/v3/mail/send')
        .reply(429, {
          errors: [{ message: 'Rate limit exceeded' }],
        });

      await expect(
        emailService.sendEmail({
          to: 'user@example.com',
          subject: 'Test',
          html: '<p>Test</p>',
        })
      ).rejects.toThrow('Rate limit exceeded');
    });

    it('should queue emails when rate limited', async () => {
      // First batch hits rate limit
      nock('https://api.sendgrid.com')
        .post('/v3/mail/send')
        .times(5)
        .reply(429, { errors: [{ message: 'Rate limit exceeded' }] });

      // After delay, succeeds
      nock('https://api.sendgrid.com')
        .post('/v3/mail/send')
        .times(5)
        .reply(202);

      const emails = Array(5).fill({
        to: 'user@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
      });

      const results = await emailService.sendBatch(emails);

      expect(results.filter(r => r.success)).toHaveLength(5);
    });
  });
});
```

## 5. Testing Authentication Flows

### Complete Auth Flow Testing

```javascript
// tests/integration/auth/authFlow.integration.test.js
const request = require('supertest');
const app = require('../../../src/app');
const { prisma } = require('../../../src/lib/prisma');

describe('Authentication Flow', () => {
  describe('Registration and Login', () => {
    it('should complete registration flow', async () => {
      // 1. Register
      const registerResponse = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'newuser@example.com',
          password: 'SecurePass123!',
          name: 'New User',
        })
        .expect(201);

      expect(registerResponse.body.user.email).toBe('newuser@example.com');
      expect(registerResponse.body.user.isVerified).toBe(false);

      // 2. Verify email (get token from database)
      const user = await prisma.user.findUnique({
        where: { email: 'newuser@example.com' },
        include: { verificationToken: true },
      });

      await request(app)
        .post('/api/auth/verify-email')
        .send({ token: user.verificationToken.token })
        .expect(200);

      // 3. Login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'newuser@example.com',
          password: 'SecurePass123!',
        })
        .expect(200);

      expect(loginResponse.body.accessToken).toBeDefined();
      expect(loginResponse.body.user.isVerified).toBe(true);
    });

    it('should reject login with wrong password', async () => {
      await prisma.user.create({
        data: {
          email: 'existing@example.com',
          name: 'Existing User',
          passwordHash: await require('bcrypt').hash('correct', 10),
        },
      });

      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'existing@example.com',
          password: 'wrong',
        })
        .expect(401);
    });

    it('should lock account after multiple failed attempts', async () => {
      await prisma.user.create({
        data: {
          email: 'locktest@example.com',
          name: 'Lock Test',
          passwordHash: await require('bcrypt').hash('correct', 10),
        },
      });

      // 5 failed attempts
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/auth/login')
          .send({
            email: 'locktest@example.com',
            password: 'wrong',
          });
      }

      // 6th attempt should indicate locked
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'locktest@example.com',
          password: 'wrong',
        })
        .expect(423);

      expect(response.body.error).toBe('AccountLocked');
    });
  });

  describe('Token Refresh', () => {
    let accessToken;
    let refreshToken;

    beforeEach(async () => {
      await prisma.user.create({
        data: {
          email: 'refresh@example.com',
          name: 'Refresh User',
          passwordHash: await require('bcrypt').hash('password', 10),
          isVerified: true,
        },
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'refresh@example.com',
          password: 'password',
        });

      accessToken = response.body.accessToken;
      refreshToken = response.headers['set-cookie']
        .find(c => c.startsWith('refreshToken'))
        .split(';')[0]
        .split('=')[1];
    });

    it('should refresh access token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `refreshToken=${refreshToken}`)
        .expect(200);

      expect(response.body.accessToken).toBeDefined();
      expect(response.body.accessToken).not.toBe(accessToken);
    });

    it('should reject expired refresh token', async () => {
      // Manually expire the token in database
      await prisma.refreshToken.updateMany({
        where: { userId: expect.any(Number) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `refreshToken=${refreshToken}`)
        .expect(401);
    });
  });

  describe('Password Reset', () => {
    it('should complete password reset flow', async () => {
      // Create user
      await prisma.user.create({
        data: {
          email: 'reset@example.com',
          name: 'Reset User',
          passwordHash: await require('bcrypt').hash('oldpassword', 10),
          isVerified: true,
        },
      });

      // 1. Request reset
      await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'reset@example.com' })
        .expect(200);

      // 2. Get reset token from database
      const resetToken = await prisma.passwordReset.findFirst({
        where: { user: { email: 'reset@example.com' } },
      });

      // 3. Reset password
      await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: resetToken.token,
          password: 'NewSecurePass123!',
        })
        .expect(200);

      // 4. Login with new password
      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'reset@example.com',
          password: 'NewSecurePass123!',
        })
        .expect(200);
    });
  });

  describe('Protected Routes', () => {
    let authToken;

    beforeEach(async () => {
      await prisma.user.create({
        data: {
          email: 'protected@example.com',
          name: 'Protected User',
          passwordHash: await require('bcrypt').hash('password', 10),
          isVerified: true,
        },
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'protected@example.com',
          password: 'password',
        });

      authToken = response.body.accessToken;
    });

    it('should access protected route with valid token', async () => {
      await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });

    it('should reject without token', async () => {
      await request(app)
        .get('/api/users/me')
        .expect(401);
    });

    it('should reject with invalid token', async () => {
      await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });
  });
});
```

## 6. Testing Middleware

### Middleware Integration Tests

```javascript
// tests/integration/middleware/middleware.integration.test.js
const request = require('supertest');
const app = require('../../../src/app');
const { prisma } = require('../../../src/lib/prisma');

describe('Middleware Integration', () => {
  describe('Rate Limiting', () => {
    it('should enforce rate limits', async () => {
      // Make requests up to limit
      for (let i = 0; i < 100; i++) {
        await request(app).get('/api/health');
      }

      // Next request should be rate limited
      const response = await request(app)
        .get('/api/health')
        .expect(429);

      expect(response.body.error).toBe('TooManyRequests');
      expect(response.headers['retry-after']).toBeDefined();
    });
  });

  describe('CORS', () => {
    it('should allow requests from allowed origins', async () => {
      const response = await request(app)
        .options('/api/users')
        .set('Origin', 'http://localhost:3000')
        .set('Access-Control-Request-Method', 'POST');

      expect(response.headers['access-control-allow-origin'])
        .toBe('http://localhost:3000');
    });

    it('should reject requests from disallowed origins', async () => {
      const response = await request(app)
        .options('/api/users')
        .set('Origin', 'http://evil-site.com')
        .set('Access-Control-Request-Method', 'POST');

      expect(response.headers['access-control-allow-origin'])
        .toBeUndefined();
    });
  });

  describe('Request Validation', () => {
    it('should validate request body', async () => {
      const response = await request(app)
        .post('/api/users')
        .send({
          email: 'not-an-email',
          name: '',
        })
        .expect(400);

      expect(response.body.errors).toContainEqual(
        expect.objectContaining({ field: 'email' })
      );
      expect(response.body.errors).toContainEqual(
        expect.objectContaining({ field: 'name' })
      );
    });

    it('should sanitize input', async () => {
      const response = await request(app)
        .post('/api/users')
        .send({
          email: 'test@example.com',
          name: '<script>alert("xss")</script>User',
          password: 'Password123!',
        })
        .expect(201);

      // Script tags should be escaped/removed
      expect(response.body.user.name).not.toContain('<script>');
    });
  });

  describe('Error Handling', () => {
    it('should handle errors gracefully', async () => {
      // Trigger an error (e.g., by requesting invalid endpoint)
      const response = await request(app)
        .get('/api/nonexistent')
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body).toHaveProperty('message');
      expect(response.body).not.toHaveProperty('stack');
    });

    it('should include request ID in error response', async () => {
      const response = await request(app)
        .get('/api/nonexistent')
        .expect(404);

      expect(response.body.requestId).toBeDefined();
    });
  });

  describe('Security Headers', () => {
    it('should set security headers', async () => {
      const response = await request(app).get('/api/health');

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('DENY');
      expect(response.headers['content-security-policy']).toBeDefined();
      expect(response.headers['strict-transport-security']).toBeDefined();
    });
  });
});
```

## 7. Contract Testing

### API Contract Tests

```javascript
// tests/integration/contracts/userApi.contract.test.js
const request = require('supertest');
const app = require('../../../src/app');
const { prisma } = require('../../../src/lib/prisma');

describe('User API Contract', () => {
  describe('GET /api/users/:id response contract', () => {
    it('should match user schema', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'contract@example.com',
          name: 'Contract User',
        },
      });

      const response = await request(app)
        .get(`/api/users/${user.id}`)
        .expect(200);

      // Verify response structure
      expect(response.body).toMatchObject({
        user: {
          id: expect.any(Number),
          email: expect.any(String),
          name: expect.any(String),
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      });

      // Verify no extra fields
      const allowedFields = ['id', 'email', 'name', 'role', 'avatar', 'createdAt', 'updatedAt'];
      const actualFields = Object.keys(response.body.user);
      expect(actualFields.every(f => allowedFields.includes(f))).toBe(true);
    });

    it('should match error schema for 404', async () => {
      const response = await request(app)
        .get('/api/users/99999')
        .expect(404);

      expect(response.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });
  });

  describe('POST /api/users request contract', () => {
    it('should accept valid request body', async () => {
      const validBody = {
        email: 'valid@example.com',
        name: 'Valid User',
        password: 'Password123!',
      };

      await request(app)
        .post('/api/users')
        .send(validBody)
        .expect(201);
    });

    it('should reject request with extra fields', async () => {
      const response = await request(app)
        .post('/api/users')
        .send({
          email: 'extra@example.com',
          name: 'Extra User',
          password: 'Password123!',
          isAdmin: true, // Extra field
        })
        .expect(400);

      expect(response.body.error).toBe('ValidationError');
    });
  });

  describe('Pagination contract', () => {
    it('should match pagination schema', async () => {
      // Create some users
      await prisma.user.createMany({
        data: [
          { email: 'page1@example.com', name: 'User 1' },
          { email: 'page2@example.com', name: 'User 2' },
        ],
      });

      const response = await request(app)
        .get('/api/users')
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(response.body).toMatchObject({
        users: expect.any(Array),
        pagination: {
          page: expect.any(Number),
          limit: expect.any(Number),
          total: expect.any(Number),
          totalPages: expect.any(Number),
        },
      });
    });
  });
});
```

## 8. Test Environment Management

### Environment Configuration

```javascript
// tests/integration/globalSetup.js
const { execSync } = require('child_process');
const { GenericContainer } = require('testcontainers');

module.exports = async () => {
  console.log('Setting up integration test environment...');

  // Start PostgreSQL container
  const postgres = await new GenericContainer('postgres:15')
    .withExposedPorts(5432)
    .withEnvironment({
      POSTGRES_USER: 'test',
      POSTGRES_PASSWORD: 'test',
      POSTGRES_DB: 'test_db',
    })
    .start();

  // Start Redis container
  const redis = await new GenericContainer('redis:7')
    .withExposedPorts(6379)
    .start();

  // Store container references for cleanup
  global.__POSTGRES__ = postgres;
  global.__REDIS__ = redis;

  // Set environment variables
  process.env.DATABASE_URL = `postgresql://test:test@${postgres.getHost()}:${postgres.getMappedPort(5432)}/test_db`;
  process.env.REDIS_URL = `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`;

  // Run database migrations
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: process.env,
  });

  console.log('Integration test environment ready');
};
```

```javascript
// tests/integration/globalTeardown.js
module.exports = async () => {
  console.log('Tearing down integration test environment...');

  // Stop containers
  if (global.__POSTGRES__) {
    await global.__POSTGRES__.stop();
  }

  if (global.__REDIS__) {
    await global.__REDIS__.stop();
  }

  console.log('Integration test environment cleaned up');
};
```

### Fixtures and Factories

```javascript
// tests/integration/fixtures/index.js
const { prisma } = require('../../../src/lib/prisma');
const bcrypt = require('bcrypt');

const fixtures = {
  // Create a basic user
  async createUser(overrides = {}) {
    return prisma.user.create({
      data: {
        email: `user-${Date.now()}@example.com`,
        name: 'Test User',
        passwordHash: await bcrypt.hash('password', 10),
        isVerified: true,
        ...overrides,
      },
    });
  },

  // Create admin user
  async createAdmin(overrides = {}) {
    return this.createUser({
      role: 'ADMIN',
      ...overrides,
    });
  },

  // Create user with posts
  async createUserWithPosts(userOverrides = {}, postCount = 3) {
    const user = await this.createUser(userOverrides);

    const posts = await Promise.all(
      Array(postCount).fill(null).map((_, i) =>
        prisma.post.create({
          data: {
            title: `Post ${i + 1}`,
            content: `Content for post ${i + 1}`,
            authorId: user.id,
          },
        })
      )
    );

    return { user, posts };
  },

  // Create complete order setup
  async createOrderSetup() {
    const user = await this.createUser();

    const products = await Promise.all([
      prisma.product.create({
        data: { name: 'Product 1', price: 10.00, stock: 100 },
      }),
      prisma.product.create({
        data: { name: 'Product 2', price: 20.00, stock: 50 },
      }),
    ]);

    return { user, products };
  },
};

module.exports = fixtures;
```

## 9. CI/CD Integration

### GitHub Actions Configuration

```yaml
# .github/workflows/integration-tests.yml
name: Integration Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  integration-tests:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: test_db
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

      redis:
        image: redis:7
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run database migrations
        run: npx prisma migrate deploy
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/test_db

      - name: Run integration tests
        run: npm run test:integration
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/test_db
          REDIS_URL: redis://localhost:6379
          JWT_SECRET: test-secret
          NODE_ENV: test

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info
          flags: integration
```

### NPM Scripts

```json
{
  "scripts": {
    "test": "jest",
    "test:unit": "jest --config jest.config.js",
    "test:integration": "jest --config jest.integration.config.js --runInBand",
    "test:all": "npm run test:unit && npm run test:integration",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:ci": "jest --ci --coverage --runInBand"
  }
}
```

## 10. Best Practices

### Integration Test Checklist

```javascript
// tests/integration/checklist.integration.test.js

describe('Integration Test Best Practices', () => {
  // 1. Test realistic scenarios
  describe('Real-world scenarios', () => {
    it('should handle complete user journey', async () => {
      // Register -> Verify -> Login -> Use App -> Logout
    });
  });

  // 2. Test error scenarios
  describe('Error handling', () => {
    it('should handle database connection failure gracefully', async () => {
      // Simulate database failure and verify error response
    });

    it('should handle external service timeout', async () => {
      // Mock timeout and verify retry/fallback behavior
    });
  });

  // 3. Test edge cases
  describe('Edge cases', () => {
    it('should handle concurrent requests correctly', async () => {
      // Simulate concurrent operations
    });

    it('should handle large payloads', async () => {
      // Test with maximum allowed payload size
    });
  });

  // 4. Test security
  describe('Security', () => {
    it('should prevent SQL injection', async () => {
      // Attempt SQL injection and verify it fails
    });

    it('should prevent XSS', async () => {
      // Submit XSS payload and verify sanitization
    });
  });

  // 5. Test performance boundaries
  describe('Performance', () => {
    it('should respond within acceptable time', async () => {
      const start = Date.now();
      await request(app).get('/api/users');
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(200); // 200ms threshold
    });
  });
});
```

## Questions to Consider

1. How would you test microservices communication?
2. What strategies would you use for testing long-running processes?
3. How would you handle testing with time-sensitive data?
4. What approaches would you use for testing file upload/download?
5. How would you test WebSocket connections?
6. What strategies would you use for testing scheduled jobs?
7. How would you handle testing across different environments?
8. What approaches would you use for load testing integration?
