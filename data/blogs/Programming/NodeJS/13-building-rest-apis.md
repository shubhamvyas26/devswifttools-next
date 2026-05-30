---
title: "Part 13: Building REST APIs"
description: "Design and build production-ready REST APIs with proper architecture, validation, authentication, error handling, and documentation"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "rest-api", "api-design", "authentication", "validation"]
difficulty: "Intermediate"
readtime: "32"
---

# Part 13: Building REST APIs

REST (Representational State Transfer) APIs are the backbone of modern web services. This guide covers designing, building, and maintaining robust REST APIs using Node.js, from architectural principles to production-ready implementations.

## Table of Contents
1. REST Architecture Principles
2. API Design Best Practices
3. Building a REST API Framework
4. Request Validation
5. Authentication and Authorization
6. Error Handling
7. Versioning and Documentation
8. Testing REST APIs

## REST Architecture Principles

### Core Concepts

```
REST Constraints:

1. Client-Server
   - Separation of concerns
   - Independent evolution

2. Stateless
   - Each request contains all information needed
   - No session state on server

3. Cacheable
   - Responses must define cacheability
   - Improves scalability

4. Uniform Interface
   - Resource identification (URIs)
   - Resource manipulation through representations
   - Self-descriptive messages
   - HATEOAS (Hypermedia)

5. Layered System
   - Client doesn't know if connected to end server
   - Enables load balancing, caching, security

6. Code on Demand (optional)
   - Server can extend client functionality
```

### HTTP Methods Semantics

```javascript
// HTTP Method mapping to CRUD operations
const HTTP_METHODS = {
  GET: {
    description: 'Retrieve resource(s)',
    idempotent: true,
    safe: true,
    cacheable: true,
    requestBody: false
  },
  POST: {
    description: 'Create new resource',
    idempotent: false,
    safe: false,
    cacheable: false,
    requestBody: true
  },
  PUT: {
    description: 'Replace entire resource',
    idempotent: true,
    safe: false,
    cacheable: false,
    requestBody: true
  },
  PATCH: {
    description: 'Partial update',
    idempotent: false,
    safe: false,
    cacheable: false,
    requestBody: true
  },
  DELETE: {
    description: 'Remove resource',
    idempotent: true,
    safe: false,
    cacheable: false,
    requestBody: false
  },
  HEAD: {
    description: 'Get headers only (like GET)',
    idempotent: true,
    safe: true,
    cacheable: true,
    requestBody: false
  },
  OPTIONS: {
    description: 'Get supported methods',
    idempotent: true,
    safe: true,
    cacheable: false,
    requestBody: false
  }
};
```

### Resource Design

```javascript
// Good resource naming
// Resources are nouns, not verbs

// Users
GET    /users           // List users
GET    /users/:id       // Get single user
POST   /users           // Create user
PUT    /users/:id       // Replace user
PATCH  /users/:id       // Update user fields
DELETE /users/:id       // Delete user

// Nested resources
GET    /users/:userId/posts        // User's posts
POST   /users/:userId/posts        // Create post for user
GET    /users/:userId/posts/:id    // Specific post

// Relationships
GET    /posts/:id/comments         // Post's comments
GET    /posts/:id/author           // Post's author

// Actions (when unavoidable)
POST   /users/:id/activate         // Action on resource
POST   /orders/:id/cancel          // Action on resource

// Filtering, sorting, pagination
GET    /users?status=active&sort=-createdAt&page=1&limit=20
GET    /posts?author=123&tags=nodejs,api

// Field selection
GET    /users?fields=id,name,email
GET    /posts?include=author,comments
```

## API Design Best Practices

### Consistent Response Format

```javascript
// Success response structure
const successResponse = {
  status: 'success',
  data: {
    // Single resource
    user: { id: 1, name: 'John' }

    // Or collection
    // users: [...]
  },
  meta: {
    // Pagination info
    page: 1,
    limit: 20,
    total: 100,
    totalPages: 5
  }
};

// Error response structure
const errorResponse = {
  status: 'error',
  error: {
    code: 'VALIDATION_ERROR',
    message: 'Invalid input data',
    details: [
      { field: 'email', message: 'Invalid email format' },
      { field: 'age', message: 'Must be a positive number' }
    ]
  },
  meta: {
    requestId: 'req-123',
    timestamp: '2024-01-15T10:30:00Z'
  }
};

// Response helper class
class APIResponse {
  static success(res, data, meta = {}, status = 200) {
    res.status(status).json({
      status: 'success',
      data,
      meta: {
        timestamp: new Date().toISOString(),
        ...meta
      }
    });
  }

  static created(res, data, location = null) {
    if (location) {
      res.setHeader('Location', location);
    }
    this.success(res, data, {}, 201);
  }

  static noContent(res) {
    res.status(204).end();
  }

  static paginated(res, data, pagination) {
    this.success(res, data, {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages: Math.ceil(pagination.total / pagination.limit),
      hasNext: pagination.page < Math.ceil(pagination.total / pagination.limit),
      hasPrev: pagination.page > 1
    });
  }

  static error(res, code, message, details = null, status = 400) {
    res.status(status).json({
      status: 'error',
      error: {
        code,
        message,
        ...(details && { details })
      },
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  }
}
```

### Status Codes Usage

```javascript
const STATUS_CODES = {
  // Success
  OK: 200,                    // GET, PUT, PATCH success
  CREATED: 201,               // POST success
  ACCEPTED: 202,              // Async operation accepted
  NO_CONTENT: 204,            // DELETE success, no body

  // Redirection
  MOVED_PERMANENTLY: 301,     // Resource moved
  FOUND: 302,                 // Temporary redirect
  NOT_MODIFIED: 304,          // Cached response valid

  // Client Errors
  BAD_REQUEST: 400,           // Invalid syntax
  UNAUTHORIZED: 401,          // Authentication required
  FORBIDDEN: 403,             // No permission
  NOT_FOUND: 404,             // Resource not found
  METHOD_NOT_ALLOWED: 405,    // Method not supported
  CONFLICT: 409,              // Resource conflict
  GONE: 410,                  // Resource no longer available
  UNPROCESSABLE_ENTITY: 422,  // Validation failed
  TOO_MANY_REQUESTS: 429,     // Rate limited

  // Server Errors
  INTERNAL_SERVER_ERROR: 500, // Server error
  NOT_IMPLEMENTED: 501,       // Feature not implemented
  BAD_GATEWAY: 502,           // Invalid upstream response
  SERVICE_UNAVAILABLE: 503,   // Server overloaded
  GATEWAY_TIMEOUT: 504        // Upstream timeout
};

// Usage helper
class HTTPError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) {
    return new HTTPError(400, 'BAD_REQUEST', message, details);
  }

  static unauthorized(message = 'Authentication required') {
    return new HTTPError(401, 'UNAUTHORIZED', message);
  }

  static forbidden(message = 'Access denied') {
    return new HTTPError(403, 'FORBIDDEN', message);
  }

  static notFound(resource = 'Resource') {
    return new HTTPError(404, 'NOT_FOUND', `${resource} not found`);
  }

  static conflict(message) {
    return new HTTPError(409, 'CONFLICT', message);
  }

  static validation(details) {
    return new HTTPError(422, 'VALIDATION_ERROR', 'Validation failed', details);
  }

  static tooManyRequests(retryAfter) {
    const error = new HTTPError(429, 'TOO_MANY_REQUESTS', 'Rate limit exceeded');
    error.retryAfter = retryAfter;
    return error;
  }
}
```

## Building a REST API Framework

### Lightweight Router

```javascript
const http = require('http');
const { URL } = require('url');

class Router {
  constructor() {
    this.routes = [];
    this.middleware = [];
  }

  use(path, ...handlers) {
    if (typeof path === 'function') {
      this.middleware.push(path);
      return this;
    }
    handlers.forEach(h => {
      this.middleware.push((ctx, next) => {
        if (ctx.path.startsWith(path)) {
          return h(ctx, next);
        }
        return next();
      });
    });
    return this;
  }

  route(method, path, ...handlers) {
    const pattern = this.pathToRegex(path);
    this.routes.push({
      method: method.toUpperCase(),
      pattern,
      path,
      handlers
    });
    return this;
  }

  get(path, ...handlers) { return this.route('GET', path, ...handlers); }
  post(path, ...handlers) { return this.route('POST', path, ...handlers); }
  put(path, ...handlers) { return this.route('PUT', path, ...handlers); }
  patch(path, ...handlers) { return this.route('PATCH', path, ...handlers); }
  delete(path, ...handlers) { return this.route('DELETE', path, ...handlers); }

  pathToRegex(path) {
    const paramNames = [];
    const pattern = path.replace(/:(\w+)/g, (_, name) => {
      paramNames.push(name);
      return '([^/]+)';
    });
    return {
      regex: new RegExp(`^${pattern}$`),
      paramNames
    };
  }

  match(method, path) {
    for (const route of this.routes) {
      if (route.method !== method) continue;

      const match = path.match(route.pattern.regex);
      if (match) {
        const params = {};
        route.pattern.paramNames.forEach((name, i) => {
          params[name] = decodeURIComponent(match[i + 1]);
        });
        return { route, params };
      }
    }
    return null;
  }

  async handle(req, res) {
    const url = new URL(req.url, `http://${req.headers.host}`);

    // Create context
    const ctx = {
      req,
      res,
      method: req.method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      params: {},
      headers: req.headers,
      state: {},
      body: null
    };

    // Enhance response
    this.enhanceResponse(ctx);

    try {
      // Run middleware
      let middlewareIndex = 0;
      const runMiddleware = async () => {
        if (middlewareIndex < this.middleware.length) {
          await this.middleware[middlewareIndex++](ctx, runMiddleware);
        }
      };
      await runMiddleware();

      // Match route
      const matched = this.match(ctx.method, ctx.path);

      if (!matched) {
        ctx.status(404).json({
          status: 'error',
          error: { code: 'NOT_FOUND', message: 'Route not found' }
        });
        return;
      }

      ctx.params = matched.params;

      // Run route handlers
      for (const handler of matched.route.handlers) {
        await handler(ctx);
        if (ctx.res.writableEnded) break;
      }

    } catch (err) {
      this.handleError(err, ctx);
    }
  }

  enhanceResponse(ctx) {
    ctx.status = (code) => {
      ctx.res.statusCode = code;
      return ctx;
    };

    ctx.json = (data) => {
      ctx.res.setHeader('Content-Type', 'application/json');
      ctx.res.end(JSON.stringify(data));
    };

    ctx.send = (data) => {
      if (typeof data === 'object') {
        ctx.json(data);
      } else {
        ctx.res.end(String(data));
      }
    };

    ctx.set = (name, value) => {
      ctx.res.setHeader(name, value);
      return ctx;
    };
  }

  handleError(err, ctx) {
    console.error('Request error:', err);

    const status = err.status || 500;
    const code = err.code || 'INTERNAL_ERROR';
    const message = err.message || 'Internal server error';

    ctx.status(status).json({
      status: 'error',
      error: {
        code,
        message,
        ...(err.details && { details: err.details })
      }
    });
  }
}

// Application class
class Application {
  constructor() {
    this.router = new Router();
    this.server = null;
  }

  use(...args) {
    this.router.use(...args);
    return this;
  }

  get(...args) { this.router.get(...args); return this; }
  post(...args) { this.router.post(...args); return this; }
  put(...args) { this.router.put(...args); return this; }
  patch(...args) { this.router.patch(...args); return this; }
  delete(...args) { this.router.delete(...args); return this; }

  listen(port, callback) {
    this.server = http.createServer((req, res) => {
      this.router.handle(req, res);
    });

    this.server.listen(port, callback);
    return this.server;
  }

  close() {
    return new Promise(resolve => {
      this.server?.close(resolve);
    });
  }
}

// Usage
const app = new Application();

// Middleware
app.use(async (ctx, next) => {
  const start = Date.now();
  await next();
  console.log(`${ctx.method} ${ctx.path} ${ctx.res.statusCode} ${Date.now() - start}ms`);
});

// Body parser middleware
app.use(async (ctx, next) => {
  if (['POST', 'PUT', 'PATCH'].includes(ctx.method)) {
    ctx.body = await parseJSON(ctx.req);
  }
  await next();
});

// Routes
app.get('/api/users', (ctx) => {
  ctx.json({ users: [] });
});

app.get('/api/users/:id', (ctx) => {
  ctx.json({ user: { id: ctx.params.id } });
});

app.post('/api/users', (ctx) => {
  ctx.status(201).json({ user: ctx.body });
});

app.listen(3000, () => {
  console.log('Server running on port 3000');
});

// Helper
function parseJSON(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(new HTTPError(400, 'INVALID_JSON', 'Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}
```

### Resource Controller Pattern

```javascript
// Base controller class
class ResourceController {
  constructor(service) {
    this.service = service;
  }

  // GET /resources
  async index(ctx) {
    const { page = 1, limit = 20, sort, ...filters } = ctx.query;

    const options = {
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
      sort: this.parseSort(sort),
      filters
    };

    const { data, total } = await this.service.findAll(options);

    APIResponse.paginated(ctx.res, { [this.resourceName]: data }, {
      page: options.page,
      limit: options.limit,
      total
    });
  }

  // GET /resources/:id
  async show(ctx) {
    const resource = await this.service.findById(ctx.params.id);

    if (!resource) {
      throw HTTPError.notFound(this.resourceName);
    }

    APIResponse.success(ctx.res, { [this.singularName]: resource });
  }

  // POST /resources
  async create(ctx) {
    const data = await this.validateCreate(ctx.body);
    const resource = await this.service.create(data);

    APIResponse.created(
      ctx.res,
      { [this.singularName]: resource },
      `/${this.resourceName}/${resource.id}`
    );
  }

  // PUT /resources/:id
  async replace(ctx) {
    const data = await this.validateReplace(ctx.body);
    const resource = await this.service.replace(ctx.params.id, data);

    if (!resource) {
      throw HTTPError.notFound(this.resourceName);
    }

    APIResponse.success(ctx.res, { [this.singularName]: resource });
  }

  // PATCH /resources/:id
  async update(ctx) {
    const data = await this.validateUpdate(ctx.body);
    const resource = await this.service.update(ctx.params.id, data);

    if (!resource) {
      throw HTTPError.notFound(this.resourceName);
    }

    APIResponse.success(ctx.res, { [this.singularName]: resource });
  }

  // DELETE /resources/:id
  async destroy(ctx) {
    const deleted = await this.service.delete(ctx.params.id);

    if (!deleted) {
      throw HTTPError.notFound(this.resourceName);
    }

    APIResponse.noContent(ctx.res);
  }

  parseSort(sort) {
    if (!sort) return null;

    const fields = sort.split(',');
    return fields.map(field => {
      if (field.startsWith('-')) {
        return { field: field.slice(1), order: 'desc' };
      }
      return { field, order: 'asc' };
    });
  }

  // Override in subclass
  get resourceName() { return 'resources'; }
  get singularName() { return 'resource'; }

  async validateCreate(data) { return data; }
  async validateReplace(data) { return data; }
  async validateUpdate(data) { return data; }
}

// User controller implementation
class UserController extends ResourceController {
  constructor(userService, validator) {
    super(userService);
    this.validator = validator;
  }

  get resourceName() { return 'users'; }
  get singularName() { return 'user'; }

  async validateCreate(data) {
    const schema = {
      email: { type: 'email', required: true },
      password: { type: 'string', min: 8, required: true },
      name: { type: 'string', required: true }
    };
    return this.validator.validate(data, schema);
  }

  async validateUpdate(data) {
    const schema = {
      email: { type: 'email' },
      name: { type: 'string' }
    };
    return this.validator.validate(data, schema);
  }

  // Custom action
  async activate(ctx) {
    const user = await this.service.activate(ctx.params.id);

    if (!user) {
      throw HTTPError.notFound('User');
    }

    APIResponse.success(ctx.res, { user });
  }

  // Get user's posts
  async posts(ctx) {
    const posts = await this.service.getUserPosts(ctx.params.id, ctx.query);
    APIResponse.success(ctx.res, { posts });
  }
}

// Register routes
function registerResourceRoutes(app, path, controller) {
  app.get(path, ctx => controller.index(ctx));
  app.get(`${path}/:id`, ctx => controller.show(ctx));
  app.post(path, ctx => controller.create(ctx));
  app.put(`${path}/:id`, ctx => controller.replace(ctx));
  app.patch(`${path}/:id`, ctx => controller.update(ctx));
  app.delete(`${path}/:id`, ctx => controller.destroy(ctx));
}

// Usage
const userController = new UserController(userService, validator);
registerResourceRoutes(app, '/api/users', userController);

// Custom routes
app.post('/api/users/:id/activate', ctx => userController.activate(ctx));
app.get('/api/users/:id/posts', ctx => userController.posts(ctx));
```

## Request Validation

### Schema Validation

```javascript
class Validator {
  constructor() {
    this.types = {
      string: this.validateString.bind(this),
      number: this.validateNumber.bind(this),
      integer: this.validateInteger.bind(this),
      boolean: this.validateBoolean.bind(this),
      email: this.validateEmail.bind(this),
      url: this.validateURL.bind(this),
      date: this.validateDate.bind(this),
      array: this.validateArray.bind(this),
      object: this.validateObject.bind(this),
      enum: this.validateEnum.bind(this),
      uuid: this.validateUUID.bind(this)
    };
  }

  validate(data, schema) {
    const errors = [];
    const validated = {};

    for (const [field, rules] of Object.entries(schema)) {
      const value = data[field];

      // Check required
      if (rules.required && (value === undefined || value === null || value === '')) {
        errors.push({ field, message: `${field} is required` });
        continue;
      }

      // Skip if not provided and not required
      if (value === undefined || value === null) {
        if (rules.default !== undefined) {
          validated[field] = rules.default;
        }
        continue;
      }

      // Type validation
      const typeValidator = this.types[rules.type];
      if (typeValidator) {
        const result = typeValidator(value, rules, field);
        if (result.error) {
          errors.push({ field, message: result.error });
          continue;
        }
        validated[field] = result.value;
      }
    }

    if (errors.length > 0) {
      throw HTTPError.validation(errors);
    }

    return validated;
  }

  validateString(value, rules, field) {
    if (typeof value !== 'string') {
      return { error: `${field} must be a string` };
    }

    const trimmed = rules.trim !== false ? value.trim() : value;

    if (rules.min && trimmed.length < rules.min) {
      return { error: `${field} must be at least ${rules.min} characters` };
    }

    if (rules.max && trimmed.length > rules.max) {
      return { error: `${field} must be at most ${rules.max} characters` };
    }

    if (rules.pattern && !new RegExp(rules.pattern).test(trimmed)) {
      return { error: `${field} format is invalid` };
    }

    return { value: trimmed };
  }

  validateNumber(value, rules, field) {
    const num = typeof value === 'number' ? value : parseFloat(value);

    if (isNaN(num)) {
      return { error: `${field} must be a number` };
    }

    if (rules.min !== undefined && num < rules.min) {
      return { error: `${field} must be at least ${rules.min}` };
    }

    if (rules.max !== undefined && num > rules.max) {
      return { error: `${field} must be at most ${rules.max}` };
    }

    return { value: num };
  }

  validateInteger(value, rules, field) {
    const result = this.validateNumber(value, rules, field);
    if (result.error) return result;

    if (!Number.isInteger(result.value)) {
      return { error: `${field} must be an integer` };
    }

    return result;
  }

  validateBoolean(value, rules, field) {
    if (typeof value === 'boolean') {
      return { value };
    }

    if (value === 'true' || value === '1') {
      return { value: true };
    }

    if (value === 'false' || value === '0') {
      return { value: false };
    }

    return { error: `${field} must be a boolean` };
  }

  validateEmail(value, rules, field) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (typeof value !== 'string' || !emailRegex.test(value)) {
      return { error: `${field} must be a valid email` };
    }

    return { value: value.toLowerCase() };
  }

  validateURL(value, rules, field) {
    try {
      const url = new URL(value);
      return { value: url.href };
    } catch {
      return { error: `${field} must be a valid URL` };
    }
  }

  validateDate(value, rules, field) {
    const date = new Date(value);

    if (isNaN(date.getTime())) {
      return { error: `${field} must be a valid date` };
    }

    return { value: date };
  }

  validateArray(value, rules, field) {
    if (!Array.isArray(value)) {
      return { error: `${field} must be an array` };
    }

    if (rules.min && value.length < rules.min) {
      return { error: `${field} must have at least ${rules.min} items` };
    }

    if (rules.max && value.length > rules.max) {
      return { error: `${field} must have at most ${rules.max} items` };
    }

    if (rules.items) {
      const validated = [];
      for (let i = 0; i < value.length; i++) {
        const itemResult = this.types[rules.items.type](
          value[i],
          rules.items,
          `${field}[${i}]`
        );
        if (itemResult.error) {
          return itemResult;
        }
        validated.push(itemResult.value);
      }
      return { value: validated };
    }

    return { value };
  }

  validateObject(value, rules, field) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return { error: `${field} must be an object` };
    }

    if (rules.properties) {
      const validated = this.validate(value, rules.properties);
      return { value: validated };
    }

    return { value };
  }

  validateEnum(value, rules, field) {
    if (!rules.values.includes(value)) {
      return { error: `${field} must be one of: ${rules.values.join(', ')}` };
    }
    return { value };
  }

  validateUUID(value, rules, field) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (typeof value !== 'string' || !uuidRegex.test(value)) {
      return { error: `${field} must be a valid UUID` };
    }

    return { value: value.toLowerCase() };
  }
}

// Validation middleware factory
function validate(schema, source = 'body') {
  const validator = new Validator();

  return async (ctx, next) => {
    const data = source === 'body' ? ctx.body :
                 source === 'query' ? ctx.query :
                 source === 'params' ? ctx.params : ctx.body;

    ctx.validated = ctx.validated || {};
    ctx.validated[source] = validator.validate(data, schema);

    await next();
  };
}

// Usage
app.post('/api/users',
  validate({
    email: { type: 'email', required: true },
    password: { type: 'string', min: 8, required: true },
    name: { type: 'string', min: 1, max: 100, required: true },
    age: { type: 'integer', min: 0, max: 150 },
    role: { type: 'enum', values: ['user', 'admin'], default: 'user' }
  }),
  (ctx) => {
    const userData = ctx.validated.body;
    // Create user with validated data
  }
);
```

## Authentication and Authorization

### JWT Authentication

```javascript
const crypto = require('crypto');

class JWTAuth {
  constructor(secret, options = {}) {
    this.secret = secret;
    this.algorithm = options.algorithm || 'HS256';
    this.expiresIn = options.expiresIn || 3600; // 1 hour
    this.issuer = options.issuer;
  }

  // Generate token
  sign(payload, options = {}) {
    const header = {
      alg: this.algorithm,
      typ: 'JWT'
    };

    const now = Math.floor(Date.now() / 1000);
    const claims = {
      ...payload,
      iat: now,
      exp: now + (options.expiresIn || this.expiresIn),
      ...(this.issuer && { iss: this.issuer })
    };

    const headerB64 = this.base64UrlEncode(JSON.stringify(header));
    const payloadB64 = this.base64UrlEncode(JSON.stringify(claims));

    const signature = this.createSignature(`${headerB64}.${payloadB64}`);

    return `${headerB64}.${payloadB64}.${signature}`;
  }

  // Verify and decode token
  verify(token) {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid token format');
    }

    const [headerB64, payloadB64, signature] = parts;

    // Verify signature
    const expectedSignature = this.createSignature(`${headerB64}.${payloadB64}`);
    if (signature !== expectedSignature) {
      throw new Error('Invalid signature');
    }

    // Decode payload
    const payload = JSON.parse(this.base64UrlDecode(payloadB64));

    // Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      throw new Error('Token expired');
    }

    // Check not before
    if (payload.nbf && payload.nbf > now) {
      throw new Error('Token not yet valid');
    }

    return payload;
  }

  createSignature(data) {
    return crypto
      .createHmac('sha256', this.secret)
      .update(data)
      .digest('base64url');
  }

  base64UrlEncode(str) {
    return Buffer.from(str)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  base64UrlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    const pad = str.length % 4;
    if (pad) {
      str += '='.repeat(4 - pad);
    }
    return Buffer.from(str, 'base64').toString();
  }
}

// Refresh token management
class TokenService {
  constructor(jwtAuth, refreshTokenStore) {
    this.jwt = jwtAuth;
    this.store = refreshTokenStore;
  }

  async generateTokenPair(user) {
    const accessToken = this.jwt.sign({
      sub: user.id,
      email: user.email,
      role: user.role
    }, { expiresIn: 900 }); // 15 minutes

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const refreshTokenExpiry = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days

    await this.store.save(user.id, refreshToken, refreshTokenExpiry);

    return {
      accessToken,
      refreshToken,
      expiresIn: 900,
      tokenType: 'Bearer'
    };
  }

  async refreshTokens(refreshToken) {
    const stored = await this.store.find(refreshToken);

    if (!stored || stored.expiry < Date.now()) {
      throw HTTPError.unauthorized('Invalid refresh token');
    }

    // Invalidate old refresh token
    await this.store.delete(refreshToken);

    // Get user and generate new tokens
    const user = await this.getUserById(stored.userId);
    return this.generateTokenPair(user);
  }

  async revokeRefreshToken(refreshToken) {
    await this.store.delete(refreshToken);
  }

  async revokeAllUserTokens(userId) {
    await this.store.deleteAllForUser(userId);
  }
}

// Authentication middleware
function authenticate(jwt, options = {}) {
  return async (ctx, next) => {
    const authHeader = ctx.headers.authorization;

    if (!authHeader) {
      if (options.optional) {
        return next();
      }
      throw HTTPError.unauthorized('No authorization header');
    }

    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw HTTPError.unauthorized('Invalid authorization header');
    }

    try {
      ctx.user = jwt.verify(token);
      await next();
    } catch (err) {
      if (err.message === 'Token expired') {
        throw HTTPError.unauthorized('Token expired');
      }
      throw HTTPError.unauthorized('Invalid token');
    }
  };
}

// Authorization middleware
function authorize(...allowedRoles) {
  return async (ctx, next) => {
    if (!ctx.user) {
      throw HTTPError.unauthorized();
    }

    if (!allowedRoles.includes(ctx.user.role)) {
      throw HTTPError.forbidden('Insufficient permissions');
    }

    await next();
  };
}

// Resource ownership check
function ownerOnly(getResourceOwnerId) {
  return async (ctx, next) => {
    const ownerId = await getResourceOwnerId(ctx);

    if (ownerId !== ctx.user.sub && ctx.user.role !== 'admin') {
      throw HTTPError.forbidden('Not the resource owner');
    }

    await next();
  };
}

// Usage
const jwt = new JWTAuth(process.env.JWT_SECRET, {
  expiresIn: 900,
  issuer: 'my-api'
});

app.post('/api/auth/login', async (ctx) => {
  const { email, password } = ctx.body;
  const user = await userService.authenticate(email, password);

  if (!user) {
    throw HTTPError.unauthorized('Invalid credentials');
  }

  const tokens = await tokenService.generateTokenPair(user);
  ctx.json(tokens);
});

app.post('/api/auth/refresh', async (ctx) => {
  const { refreshToken } = ctx.body;
  const tokens = await tokenService.refreshTokens(refreshToken);
  ctx.json(tokens);
});

app.get('/api/users/me',
  authenticate(jwt),
  (ctx) => {
    ctx.json({ user: ctx.user });
  }
);

app.put('/api/users/:id',
  authenticate(jwt),
  ownerOnly(ctx => ctx.params.id),
  (ctx) => {
    // Update user
  }
);

app.get('/api/admin/users',
  authenticate(jwt),
  authorize('admin'),
  (ctx) => {
    // Admin only endpoint
  }
);
```

## Error Handling

### Centralized Error Handler

```javascript
class ErrorHandler {
  constructor(options = {}) {
    this.includeStack = options.includeStack || process.env.NODE_ENV === 'development';
    this.logErrors = options.logErrors !== false;
    this.handlers = new Map();
  }

  // Register handler for specific error type
  register(ErrorType, handler) {
    this.handlers.set(ErrorType, handler);
    return this;
  }

  // Handle error
  handle(err, ctx) {
    if (this.logErrors) {
      this.logError(err, ctx);
    }

    // Check for registered handlers
    for (const [ErrorType, handler] of this.handlers) {
      if (err instanceof ErrorType) {
        return handler(err, ctx);
      }
    }

    // Default handling
    return this.defaultHandler(err, ctx);
  }

  defaultHandler(err, ctx) {
    // HTTP errors
    if (err instanceof HTTPError) {
      return this.sendError(ctx, err.status, err.code, err.message, err.details);
    }

    // Validation errors
    if (err.name === 'ValidationError') {
      return this.sendError(ctx, 422, 'VALIDATION_ERROR', err.message, err.details);
    }

    // Database errors
    if (err.code === '23505') { // Postgres unique violation
      return this.sendError(ctx, 409, 'CONFLICT', 'Resource already exists');
    }

    if (err.code === '23503') { // Postgres foreign key violation
      return this.sendError(ctx, 400, 'INVALID_REFERENCE', 'Referenced resource not found');
    }

    // Default server error
    return this.sendError(
      ctx,
      500,
      'INTERNAL_ERROR',
      'An unexpected error occurred',
      this.includeStack ? { stack: err.stack } : undefined
    );
  }

  sendError(ctx, status, code, message, details) {
    ctx.status(status).json({
      status: 'error',
      error: {
        code,
        message,
        ...(details && { details })
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId: ctx.requestId
      }
    });
  }

  logError(err, ctx) {
    const logData = {
      timestamp: new Date().toISOString(),
      requestId: ctx.requestId,
      method: ctx.method,
      path: ctx.path,
      userId: ctx.user?.sub,
      error: {
        name: err.name,
        message: err.message,
        code: err.code,
        stack: err.stack
      }
    };

    console.error('Request error:', JSON.stringify(logData, null, 2));
  }

  // Middleware factory
  middleware() {
    return async (ctx, next) => {
      try {
        await next();
      } catch (err) {
        this.handle(err, ctx);
      }
    };
  }
}

// Usage
const errorHandler = new ErrorHandler({ includeStack: true });

// Register custom error handlers
errorHandler.register(SyntaxError, (err, ctx) => {
  ctx.status(400).json({
    status: 'error',
    error: { code: 'INVALID_JSON', message: 'Invalid JSON in request body' }
  });
});

app.use(errorHandler.middleware());
```

## Versioning and Documentation

### API Versioning

```javascript
// URL-based versioning
class VersionedRouter {
  constructor() {
    this.versions = new Map();
  }

  version(v) {
    if (!this.versions.has(v)) {
      this.versions.set(v, new Router());
    }
    return this.versions.get(v);
  }

  async handle(req, res) {
    // Extract version from URL: /api/v1/users -> v1
    const match = req.url.match(/^\/api\/v(\d+)(.*)/);

    if (!match) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'API version required' }));
      return;
    }

    const version = `v${match[1]}`;
    const path = match[2] || '/';

    const router = this.versions.get(version);

    if (!router) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: `API version ${version} not supported` }));
      return;
    }

    req.url = path;
    await router.handle(req, res);
  }
}

// Header-based versioning
function versionMiddleware(versions) {
  return async (ctx, next) => {
    const requestedVersion = ctx.headers['api-version'] ||
                            ctx.headers['accept-version'] ||
                            'latest';

    let version = requestedVersion;

    if (requestedVersion === 'latest') {
      version = Object.keys(versions).sort().pop();
    }

    if (!versions[version]) {
      throw HTTPError.badRequest(`API version ${requestedVersion} not supported`);
    }

    ctx.apiVersion = version;
    ctx.api = versions[version];

    ctx.res.setHeader('API-Version', version);

    await next();
  };
}

// Usage
const v1Router = new Router();
v1Router.get('/users', (ctx) => ctx.json({ version: 'v1', users: [] }));

const v2Router = new Router();
v2Router.get('/users', (ctx) => ctx.json({ version: 'v2', data: { users: [] } }));

const versionedRouter = new VersionedRouter();
versionedRouter.version('v1').use(v1Router);
versionedRouter.version('v2').use(v2Router);
```

### OpenAPI Documentation

```javascript
class APIDocGenerator {
  constructor(options = {}) {
    this.info = options.info || {};
    this.servers = options.servers || [];
    this.paths = {};
    this.schemas = {};
  }

  addPath(path, method, spec) {
    if (!this.paths[path]) {
      this.paths[path] = {};
    }

    this.paths[path][method.toLowerCase()] = {
      summary: spec.summary,
      description: spec.description,
      tags: spec.tags,
      parameters: this.buildParameters(spec.params, spec.query),
      requestBody: spec.body ? this.buildRequestBody(spec.body) : undefined,
      responses: this.buildResponses(spec.responses),
      security: spec.auth ? [{ bearerAuth: [] }] : undefined
    };
  }

  addSchema(name, schema) {
    this.schemas[name] = this.convertSchema(schema);
  }

  buildParameters(params = {}, query = {}) {
    const parameters = [];

    for (const [name, spec] of Object.entries(params)) {
      parameters.push({
        name,
        in: 'path',
        required: true,
        schema: { type: spec.type || 'string' },
        description: spec.description
      });
    }

    for (const [name, spec] of Object.entries(query)) {
      parameters.push({
        name,
        in: 'query',
        required: spec.required || false,
        schema: { type: spec.type || 'string' },
        description: spec.description
      });
    }

    return parameters.length > 0 ? parameters : undefined;
  }

  buildRequestBody(body) {
    return {
      required: true,
      content: {
        'application/json': {
          schema: this.convertSchema(body)
        }
      }
    };
  }

  buildResponses(responses = {}) {
    const result = {};

    for (const [status, spec] of Object.entries(responses)) {
      result[status] = {
        description: spec.description,
        content: spec.schema ? {
          'application/json': {
            schema: this.convertSchema(spec.schema)
          }
        } : undefined
      };
    }

    return result;
  }

  convertSchema(schema) {
    if (schema.$ref) {
      return { $ref: `#/components/schemas/${schema.$ref}` };
    }

    const result = { type: schema.type };

    if (schema.type === 'object' && schema.properties) {
      result.properties = {};
      result.required = [];

      for (const [name, prop] of Object.entries(schema.properties)) {
        result.properties[name] = this.convertSchema(prop);
        if (prop.required) {
          result.required.push(name);
        }
      }
    }

    if (schema.type === 'array' && schema.items) {
      result.items = this.convertSchema(schema.items);
    }

    return result;
  }

  generate() {
    return {
      openapi: '3.0.3',
      info: this.info,
      servers: this.servers,
      paths: this.paths,
      components: {
        schemas: this.schemas,
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT'
          }
        }
      }
    };
  }
}

// Usage
const docs = new APIDocGenerator({
  info: {
    title: 'My API',
    version: '1.0.0',
    description: 'API documentation'
  },
  servers: [
    { url: 'http://localhost:3000', description: 'Development' }
  ]
});

docs.addSchema('User', {
  type: 'object',
  properties: {
    id: { type: 'string', required: true },
    email: { type: 'string', required: true },
    name: { type: 'string', required: true }
  }
});

docs.addPath('/api/users', 'GET', {
  summary: 'List users',
  tags: ['Users'],
  query: {
    page: { type: 'integer', description: 'Page number' },
    limit: { type: 'integer', description: 'Items per page' }
  },
  responses: {
    200: {
      description: 'List of users',
      schema: {
        type: 'object',
        properties: {
          users: { type: 'array', items: { $ref: 'User' } }
        }
      }
    }
  }
});

docs.addPath('/api/users/{id}', 'GET', {
  summary: 'Get user by ID',
  tags: ['Users'],
  auth: true,
  params: {
    id: { type: 'string', description: 'User ID' }
  },
  responses: {
    200: { description: 'User found', schema: { $ref: 'User' } },
    404: { description: 'User not found' }
  }
});

// Serve documentation
app.get('/api/docs.json', (ctx) => {
  ctx.json(docs.generate());
});
```

## Testing REST APIs

### Integration Testing

```javascript
const http = require('http');

class APITester {
  constructor(app, options = {}) {
    this.app = app;
    this.baseUrl = options.baseUrl || '';
    this.server = null;
    this.port = null;
  }

  async start() {
    return new Promise((resolve) => {
      this.server = this.app.listen(0, () => {
        this.port = this.server.address().port;
        this.baseUrl = `http://localhost:${this.port}`;
        resolve();
      });
    });
  }

  async stop() {
    return new Promise((resolve) => {
      this.server?.close(resolve);
    });
  }

  request(method, path) {
    return new RequestBuilder(this.baseUrl, method, path);
  }

  get(path) { return this.request('GET', path); }
  post(path) { return this.request('POST', path); }
  put(path) { return this.request('PUT', path); }
  patch(path) { return this.request('PATCH', path); }
  delete(path) { return this.request('DELETE', path); }
}

class RequestBuilder {
  constructor(baseUrl, method, path) {
    this.baseUrl = baseUrl;
    this.method = method;
    this.path = path;
    this._headers = {};
    this._body = null;
    this._query = {};
  }

  set(name, value) {
    this._headers[name] = value;
    return this;
  }

  auth(token) {
    this._headers['Authorization'] = `Bearer ${token}`;
    return this;
  }

  query(params) {
    Object.assign(this._query, params);
    return this;
  }

  send(body) {
    this._body = body;
    return this;
  }

  async execute() {
    const url = new URL(this.path, this.baseUrl);

    for (const [key, value] of Object.entries(this._query)) {
      url.searchParams.set(key, value);
    }

    return new Promise((resolve, reject) => {
      const options = {
        method: this.method,
        headers: this._headers
      };

      if (this._body) {
        options.headers['Content-Type'] = 'application/json';
      }

      const req = http.request(url, options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          resolve(new TestResponse(res, data));
        });
      });

      req.on('error', reject);

      if (this._body) {
        req.write(JSON.stringify(this._body));
      }

      req.end();
    });
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

class TestResponse {
  constructor(res, body) {
    this.status = res.statusCode;
    this.headers = res.headers;
    this.rawBody = body;
    this._body = null;
  }

  get body() {
    if (this._body === null) {
      try {
        this._body = JSON.parse(this.rawBody);
      } catch {
        this._body = this.rawBody;
      }
    }
    return this._body;
  }

  // Assertions
  expectStatus(status) {
    if (this.status !== status) {
      throw new Error(`Expected status ${status}, got ${this.status}`);
    }
    return this;
  }

  expectHeader(name, value) {
    const actual = this.headers[name.toLowerCase()];
    if (actual !== value) {
      throw new Error(`Expected header ${name}=${value}, got ${actual}`);
    }
    return this;
  }

  expectBody(expected) {
    const actual = this.body;
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`Body mismatch: ${JSON.stringify(actual)} !== ${JSON.stringify(expected)}`);
    }
    return this;
  }

  expectBodyContains(subset) {
    const actual = this.body;
    for (const [key, value] of Object.entries(subset)) {
      if (actual[key] !== value) {
        throw new Error(`Expected ${key}=${value}, got ${actual[key]}`);
      }
    }
    return this;
  }
}

// Test suite
async function runTests() {
  const tester = new APITester(app);
  await tester.start();

  console.log('Running API tests...\n');

  try {
    // Test: List users
    console.log('Test: GET /api/users');
    const listResponse = await tester.get('/api/users')
      .query({ page: 1, limit: 10 });

    listResponse
      .expectStatus(200)
      .expectHeader('content-type', 'application/json');

    console.log('  PASS\n');

    // Test: Create user
    console.log('Test: POST /api/users');
    const createResponse = await tester.post('/api/users')
      .send({
        email: 'test@example.com',
        password: 'password123',
        name: 'Test User'
      });

    createResponse.expectStatus(201);
    const userId = createResponse.body.data.user.id;
    console.log('  PASS\n');

    // Test: Get user
    console.log('Test: GET /api/users/:id');
    const getResponse = await tester.get(`/api/users/${userId}`);

    getResponse
      .expectStatus(200)
      .expectBodyContains({ data: { user: { id: userId } } });

    console.log('  PASS\n');

    // Test: Update user
    console.log('Test: PATCH /api/users/:id');
    const updateResponse = await tester.patch(`/api/users/${userId}`)
      .auth('valid-token')
      .send({ name: 'Updated Name' });

    updateResponse.expectStatus(200);
    console.log('  PASS\n');

    // Test: Delete user
    console.log('Test: DELETE /api/users/:id');
    const deleteResponse = await tester.delete(`/api/users/${userId}`)
      .auth('valid-token');

    deleteResponse.expectStatus(204);
    console.log('  PASS\n');

    // Test: 404 for deleted user
    console.log('Test: GET deleted user returns 404');
    const notFoundResponse = await tester.get(`/api/users/${userId}`);
    notFoundResponse.expectStatus(404);
    console.log('  PASS\n');

    console.log('All tests passed!');

  } catch (err) {
    console.error('Test failed:', err.message);
    process.exit(1);
  } finally {
    await tester.stop();
  }
}

runTests();
```

## Summary

Key concepts covered:
- REST architectural principles and constraints
- Consistent API response formats
- HTTP status code semantics
- Building a lightweight REST framework
- Request validation with schemas
- JWT authentication and authorization
- Centralized error handling
- API versioning strategies
- OpenAPI documentation
- Integration testing

Best practices:
1. Use nouns for resources, not verbs
2. Return consistent response formats
3. Use appropriate HTTP status codes
4. Implement proper validation
5. Version your API from the start
6. Document all endpoints
7. Write comprehensive tests
8. Handle errors gracefully

## Questions to Consider

1. When should you use PUT vs PATCH?
2. How do you handle breaking API changes?
3. What authentication method fits your use case?
4. How do you rate limit API requests?
5. What pagination strategy works best for your data?
