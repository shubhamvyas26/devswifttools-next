---
title: "Part 14: Express.js Framework Deep Dive"
description: "Master Express.js from basics to advanced patterns including routing, middleware architecture, error handling, and production configurations"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "express", "middleware", "routing", "web-framework"]
difficulty: "Intermediate"
readtime: "35"
---

# Part 14: Express.js Framework Deep Dive

Express.js is the most popular Node.js web framework. This guide covers everything from basic setup to advanced patterns, middleware architecture, and production configurations.

## Table of Contents
1. Express Fundamentals
2. Routing Deep Dive
3. Middleware Architecture
4. Request and Response Objects
5. Error Handling
6. Template Engines
7. Security Best Practices
8. Production Configuration

## Express Fundamentals

### Basic Application Setup

```javascript
const express = require('express');
const app = express();

// Basic route
app.get('/', (req, res) => {
  res.send('Hello, World!');
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

### Application Configuration

```javascript
const express = require('express');
const path = require('path');

const app = express();

// Application settings
app.set('env', process.env.NODE_ENV || 'development');
app.set('port', process.env.PORT || 3000);
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Trust proxy (for reverse proxies)
app.set('trust proxy', 1);

// Disable x-powered-by header
app.disable('x-powered-by');

// Enable strict routing (/foo and /foo/ are different)
app.enable('strict routing');

// Case sensitive routing
app.enable('case sensitive routing');

// JSON formatting
app.set('json spaces', 2);
app.set('json replacer', (key, value) => {
  if (key === 'password') return undefined;
  return value;
});

// Custom settings
app.set('appName', 'My Application');
app.set('version', '1.0.0');

// Access settings
console.log('Environment:', app.get('env'));
console.log('App name:', app.get('appName'));
```

### Application Structure

```
project/
├── src/
│   ├── app.js              # Express app setup
│   ├── server.js           # Server startup
│   ├── config/
│   │   ├── index.js        # Configuration loader
│   │   ├── database.js     # Database config
│   │   └── express.js      # Express config
│   ├── routes/
│   │   ├── index.js        # Route aggregator
│   │   ├── users.js        # User routes
│   │   └── posts.js        # Post routes
│   ├── controllers/
│   │   ├── userController.js
│   │   └── postController.js
│   ├── middleware/
│   │   ├── auth.js         # Authentication
│   │   ├── validate.js     # Validation
│   │   └── errorHandler.js # Error handling
│   ├── models/
│   │   ├── User.js
│   │   └── Post.js
│   ├── services/
│   │   ├── userService.js
│   │   └── emailService.js
│   └── utils/
│       ├── logger.js
│       └── helpers.js
├── tests/
├── public/
├── views/
├── package.json
└── .env
```

```javascript
// src/app.js
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(cors());

  // Request parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Logging
  app.use(morgan('combined'));

  // Static files
  app.use(express.static('public'));

  // API routes
  app.use('/api', routes);

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Not Found' });
  });

  // Error handler
  app.use(errorHandler);

  return app;
}

module.exports = createApp;

// src/server.js
const createApp = require('./app');
const config = require('./config');

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
```

## Routing Deep Dive

### Basic Routing

```javascript
const express = require('express');
const router = express.Router();

// HTTP methods
router.get('/users', (req, res) => {
  res.json({ users: [] });
});

router.post('/users', (req, res) => {
  res.status(201).json({ user: req.body });
});

router.put('/users/:id', (req, res) => {
  res.json({ user: { id: req.params.id, ...req.body } });
});

router.patch('/users/:id', (req, res) => {
  res.json({ updated: true });
});

router.delete('/users/:id', (req, res) => {
  res.status(204).end();
});

// All methods
router.all('/users', (req, res, next) => {
  console.log('Request to /users');
  next();
});

// Multiple handlers
router.get('/users/:id',
  validateId,
  checkAuth,
  (req, res) => {
    res.json({ user: { id: req.params.id } });
  }
);

// Array of handlers
const handlers = [validateId, checkAuth, getUser];
router.get('/users/:id', handlers);
```

### Route Parameters

```javascript
const router = express.Router();

// Basic parameters
router.get('/users/:id', (req, res) => {
  console.log('User ID:', req.params.id);
  res.json({ id: req.params.id });
});

// Multiple parameters
router.get('/users/:userId/posts/:postId', (req, res) => {
  const { userId, postId } = req.params;
  res.json({ userId, postId });
});

// Optional parameters (use regex or separate routes)
router.get('/users/:id?', (req, res) => {
  if (req.params.id) {
    res.json({ user: { id: req.params.id } });
  } else {
    res.json({ users: [] });
  }
});

// Parameter with regex constraint
router.get('/users/:id(\\d+)', (req, res) => {
  // Only matches numeric IDs
  res.json({ id: parseInt(req.params.id) });
});

// Parameter preprocessing
router.param('userId', async (req, res, next, id) => {
  try {
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
});

router.get('/users/:userId', (req, res) => {
  res.json({ user: req.user });
});

router.get('/users/:userId/posts', (req, res) => {
  res.json({ posts: req.user.posts });
});
```

### Router Organization

```javascript
// routes/users.js
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateUser } = require('../middleware/validate');

// Public routes
router.post('/register', validateUser, userController.register);
router.post('/login', userController.login);

// Protected routes
router.use(authenticate);

router.get('/me', userController.getProfile);
router.put('/me', validateUser, userController.updateProfile);

// Admin routes
router.get('/', authorize('admin'), userController.listUsers);
router.get('/:id', authorize('admin'), userController.getUser);
router.delete('/:id', authorize('admin'), userController.deleteUser);

module.exports = router;

// routes/posts.js
const express = require('express');
const router = express.Router({ mergeParams: true }); // Access parent params
const postController = require('../controllers/postController');

router.get('/', postController.list);
router.get('/:postId', postController.get);
router.post('/', postController.create);
router.put('/:postId', postController.update);
router.delete('/:postId', postController.delete);

module.exports = router;

// routes/index.js
const express = require('express');
const router = express.Router();

const userRoutes = require('./users');
const postRoutes = require('./posts');

router.use('/users', userRoutes);
router.use('/users/:userId/posts', postRoutes);
router.use('/posts', postRoutes);

module.exports = router;
```

### Route Patterns

```javascript
const router = express.Router();

// Wildcard routes
router.get('/files/*', (req, res) => {
  const filePath = req.params[0]; // Everything after /files/
  res.send(`File path: ${filePath}`);
});

// Multiple wildcards
router.get('/*/edit/*', (req, res) => {
  res.send(`Wildcards: ${req.params[0]}, ${req.params[1]}`);
});

// Regex routes
router.get(/.*fly$/, (req, res) => {
  res.send('Matched path ending with "fly"');
});

// Mixed regex and string
router.get('/users/:id([0-9a-f]{24})', (req, res) => {
  // MongoDB ObjectId pattern
  res.json({ id: req.params.id });
});
```

## Middleware Architecture

### Understanding Middleware

```
Request -> Middleware 1 -> Middleware 2 -> ... -> Route Handler
                |              |                       |
                v              v                       v
Response <- Middleware 1 <- Middleware 2 <- ... <- Route Handler


Middleware Signature:
function middleware(req, res, next) {
  // Do something
  next(); // Pass to next middleware
}

Error Middleware Signature:
function errorMiddleware(err, req, res, next) {
  // Handle error
  res.status(500).json({ error: err.message });
}
```

### Built-in Middleware

```javascript
const express = require('express');
const path = require('path');

const app = express();

// JSON body parser
app.use(express.json({
  limit: '10mb',
  strict: true,
  type: 'application/json',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));

// URL-encoded body parser
app.use(express.urlencoded({
  extended: true, // Use qs library
  limit: '10mb',
  parameterLimit: 1000
}));

// Raw body parser
app.use('/webhook', express.raw({
  type: 'application/octet-stream',
  limit: '1mb'
}));

// Text body parser
app.use('/text', express.text({
  type: 'text/plain',
  limit: '1mb'
}));

// Static files
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',
  etag: true,
  lastModified: true,
  index: 'index.html',
  dotfiles: 'ignore',
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// Multiple static directories
app.use('/assets', express.static('assets'));
app.use('/uploads', express.static('uploads'));
```

### Custom Middleware

```javascript
// Logging middleware
function requestLogger(options = {}) {
  const format = options.format || 'combined';

  return (req, res, next) => {
    const start = Date.now();

    // Capture response finish
    res.on('finish', () => {
      const duration = Date.now() - start;
      const logData = {
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        duration: `${duration}ms`,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      };

      console.log(JSON.stringify(logData));
    });

    next();
  };
}

// Request ID middleware
function requestId() {
  const { v4: uuid } = require('uuid');

  return (req, res, next) => {
    req.id = req.get('X-Request-ID') || uuid();
    res.set('X-Request-ID', req.id);
    next();
  };
}

// Rate limiting middleware
function rateLimit(options = {}) {
  const windowMs = options.windowMs || 60000;
  const max = options.max || 100;
  const message = options.message || 'Too many requests';
  const requests = new Map();

  // Cleanup old entries
  setInterval(() => {
    const now = Date.now();
    for (const [key, data] of requests) {
      if (now - data.start > windowMs) {
        requests.delete(key);
      }
    }
  }, windowMs);

  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();

    if (!requests.has(key)) {
      requests.set(key, { count: 1, start: now });
      return next();
    }

    const data = requests.get(key);

    if (now - data.start > windowMs) {
      data.count = 1;
      data.start = now;
      return next();
    }

    data.count++;

    if (data.count > max) {
      res.set('Retry-After', Math.ceil((windowMs - (now - data.start)) / 1000));
      return res.status(429).json({ error: message });
    }

    next();
  };
}

// CORS middleware
function corsMiddleware(options = {}) {
  const allowedOrigins = options.origins || ['*'];
  const allowedMethods = options.methods || ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
  const allowedHeaders = options.headers || ['Content-Type', 'Authorization'];
  const credentials = options.credentials || false;
  const maxAge = options.maxAge || 86400;

  return (req, res, next) => {
    const origin = req.get('Origin');

    // Check if origin is allowed
    const isAllowed = allowedOrigins.includes('*') ||
                      allowedOrigins.includes(origin);

    if (isAllowed) {
      res.set('Access-Control-Allow-Origin', origin || '*');
    }

    if (credentials) {
      res.set('Access-Control-Allow-Credentials', 'true');
    }

    // Handle preflight
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', allowedMethods.join(', '));
      res.set('Access-Control-Allow-Headers', allowedHeaders.join(', '));
      res.set('Access-Control-Max-Age', maxAge);
      return res.status(204).end();
    }

    next();
  };
}

// Usage
const app = express();

app.use(requestId());
app.use(requestLogger());
app.use(corsMiddleware({ origins: ['http://localhost:3000'] }));
app.use('/api', rateLimit({ windowMs: 60000, max: 100 }));
```

### Middleware Composition

```javascript
// Compose multiple middleware into one
function compose(...middlewares) {
  return (req, res, next) => {
    let index = 0;

    function dispatch() {
      if (index >= middlewares.length) {
        return next();
      }

      const middleware = middlewares[index++];

      try {
        middleware(req, res, dispatch);
      } catch (err) {
        next(err);
      }
    }

    dispatch();
  };
}

// Conditional middleware
function when(condition, middleware) {
  return (req, res, next) => {
    if (condition(req)) {
      middleware(req, res, next);
    } else {
      next();
    }
  };
}

// Usage
const adminMiddleware = compose(
  authenticate,
  authorize('admin'),
  requestLogger({ format: 'detailed' })
);

app.use('/admin', adminMiddleware);

// Apply middleware conditionally
app.use(when(
  req => req.path.startsWith('/api'),
  rateLimit({ max: 100 })
));
```

## Request and Response Objects

### Request Object Extensions

```javascript
const app = express();

// req properties
app.get('/info', (req, res) => {
  const info = {
    // URL info
    originalUrl: req.originalUrl,  // /api/users?page=1
    baseUrl: req.baseUrl,          // /api
    path: req.path,                // /users
    url: req.url,                  // /users?page=1

    // HTTP info
    method: req.method,
    protocol: req.protocol,        // http or https
    secure: req.secure,            // true if https
    httpVersion: req.httpVersion,

    // Host info
    hostname: req.hostname,        // example.com
    ip: req.ip,                    // Client IP
    ips: req.ips,                  // Proxy chain IPs

    // Headers
    headers: req.headers,
    host: req.get('Host'),
    contentType: req.get('Content-Type'),
    userAgent: req.get('User-Agent'),

    // Body (if parsed)
    body: req.body,

    // Query string
    query: req.query,              // { page: '1' }

    // Route parameters
    params: req.params,

    // Cookies (if cookie-parser used)
    cookies: req.cookies,
    signedCookies: req.signedCookies,

    // Session (if express-session used)
    session: req.session,

    // Fresh/stale
    fresh: req.fresh,              // Cache validation
    stale: req.stale,

    // XHR detection
    xhr: req.xhr,                  // true if X-Requested-With: XMLHttpRequest

    // Accepts
    acceptsHtml: req.accepts('html'),
    acceptsJson: req.accepts('json')
  };

  res.json(info);
});

// Custom request properties via middleware
app.use((req, res, next) => {
  req.startTime = Date.now();
  req.isApi = req.path.startsWith('/api');
  next();
});
```

### Response Object Extensions

```javascript
const app = express();

app.get('/response-demo', (req, res) => {
  // Status
  res.status(200);
  res.statusCode; // Get current status

  // Headers
  res.set('X-Custom-Header', 'value');
  res.set({ 'X-Header-1': 'value1', 'X-Header-2': 'value2' });
  res.get('Content-Type'); // Get response header
  res.append('Set-Cookie', 'cookie1=value1');
  res.append('Set-Cookie', 'cookie2=value2');

  // Remove header
  res.removeHeader('X-Powered-By');

  // Content-Type shortcuts
  res.type('json'); // application/json
  res.type('html'); // text/html
  res.type('application/xml');

  // Location header
  res.location('/new-path');
  res.location('back'); // Referrer or /

  // Links header
  res.links({
    next: 'http://api.example.com/users?page=2',
    last: 'http://api.example.com/users?page=5'
  });

  // Vary header
  res.vary('Accept-Encoding');
  res.vary('User-Agent');
});

// Response methods
app.get('/send-demo', (req, res) => {
  // Send various types
  res.send('String body');
  res.send(Buffer.from('Buffer body'));
  res.send({ json: 'object' });
  res.send([1, 2, 3]);

  // JSON specifically
  res.json({ data: 'value' });
  res.jsonp({ data: 'value' }); // With callback

  // End without body
  res.end();
  res.status(204).end();
});

// Redirects
app.get('/redirect-demo', (req, res) => {
  res.redirect('/new-path');            // 302
  res.redirect(301, '/permanent');      // 301
  res.redirect('back');                 // To referrer
  res.redirect('http://example.com');   // External
});

// File responses
app.get('/file-demo', (req, res) => {
  // Send file
  res.sendFile('/absolute/path/to/file.pdf', {
    root: __dirname,
    dotfiles: 'deny',
    headers: {
      'x-timestamp': Date.now()
    }
  }, (err) => {
    if (err) {
      res.status(404).end();
    }
  });

  // Download (sets Content-Disposition)
  res.download('/path/to/file.pdf', 'custom-name.pdf', (err) => {
    if (err) {
      // Handle error
    }
  });

  // Attachment header only
  res.attachment('filename.pdf');
});

// Cookies
app.get('/cookie-demo', (req, res) => {
  // Set cookie
  res.cookie('name', 'value', {
    maxAge: 900000,
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    domain: 'example.com',
    path: '/'
  });

  // Signed cookie
  res.cookie('signed', 'value', { signed: true });

  // Clear cookie
  res.clearCookie('name', { path: '/' });

  res.send('Cookies set');
});

// Rendering views
app.get('/render-demo', (req, res) => {
  res.render('template', {
    title: 'Page Title',
    user: req.user
  }, (err, html) => {
    if (err) {
      return res.status(500).send('Render error');
    }
    res.send(html);
  });
});

// Format negotiation
app.get('/format-demo', (req, res) => {
  res.format({
    'text/plain': () => {
      res.send('Plain text response');
    },
    'text/html': () => {
      res.send('<p>HTML response</p>');
    },
    'application/json': () => {
      res.json({ format: 'json' });
    },
    default: () => {
      res.status(406).send('Not Acceptable');
    }
  });
});
```

## Error Handling

### Error Handling Patterns

```javascript
// Custom error class
class AppError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message) {
    return new AppError(message, 400, 'BAD_REQUEST');
  }

  static unauthorized(message = 'Unauthorized') {
    return new AppError(message, 401, 'UNAUTHORIZED');
  }

  static forbidden(message = 'Forbidden') {
    return new AppError(message, 403, 'FORBIDDEN');
  }

  static notFound(resource = 'Resource') {
    return new AppError(`${resource} not found`, 404, 'NOT_FOUND');
  }

  static conflict(message) {
    return new AppError(message, 409, 'CONFLICT');
  }

  static validation(message, errors) {
    const error = new AppError(message, 422, 'VALIDATION_ERROR');
    error.errors = errors;
    return error;
  }
}

// Async handler wrapper
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Usage
app.get('/users/:id', asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw AppError.notFound('User');
  }
  res.json({ user });
}));

// Error handler middleware
function errorHandler(err, req, res, next) {
  // Log error
  console.error('Error:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    body: req.body,
    user: req.user?.id
  });

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(e => ({
      field: e.path,
      message: e.message
    }));
    return res.status(422).json({
      status: 'error',
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      errors
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return res.status(409).json({
      status: 'error',
      code: 'DUPLICATE_KEY',
      message: `${field} already exists`
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      status: 'error',
      code: 'INVALID_TOKEN',
      message: 'Invalid token'
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      status: 'error',
      code: 'TOKEN_EXPIRED',
      message: 'Token expired'
    });
  }

  // Operational errors (our custom errors)
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      status: 'error',
      code: err.code,
      message: err.message,
      ...(err.errors && { errors: err.errors })
    });
  }

  // Unknown errors in production
  if (process.env.NODE_ENV === 'production') {
    return res.status(500).json({
      status: 'error',
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong'
    });
  }

  // Development: full error
  res.status(500).json({
    status: 'error',
    code: 'INTERNAL_ERROR',
    message: err.message,
    stack: err.stack
  });
}

// 404 handler
function notFoundHandler(req, res) {
  res.status(404).json({
    status: 'error',
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} not found`
  });
}

// Apply handlers
app.use(notFoundHandler);
app.use(errorHandler);
```

### Handling Uncaught Errors

```javascript
// Uncaught exception handler
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION:', err);

  // Perform cleanup
  // Close database connections, etc.

  // Exit process (let process manager restart)
  process.exit(1);
});

// Unhandled promise rejection
process.on('unhandledRejection', (reason, promise) => {
  console.error('UNHANDLED REJECTION:', reason);

  // Optionally throw to trigger uncaughtException
  throw reason;
});

// Graceful shutdown
function gracefulShutdown(server) {
  return (signal) => {
    console.log(`${signal} received, shutting down gracefully`);

    server.close(() => {
      console.log('HTTP server closed');

      // Close database connections
      // Close other resources

      process.exit(0);
    });

    // Force close after timeout
    setTimeout(() => {
      console.error('Forced shutdown after timeout');
      process.exit(1);
    }, 30000);
  };
}

const server = app.listen(3000);

process.on('SIGTERM', gracefulShutdown(server));
process.on('SIGINT', gracefulShutdown(server));
```

## Template Engines

### Using EJS

```javascript
const express = require('express');
const path = require('path');

const app = express();

// Configure EJS
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Render view
app.get('/', (req, res) => {
  res.render('index', {
    title: 'Home Page',
    user: req.user,
    items: ['Item 1', 'Item 2', 'Item 3']
  });
});

// views/index.ejs
/*
<!DOCTYPE html>
<html>
<head>
  <title><%= title %></title>
</head>
<body>
  <%- include('partials/header') %>

  <h1><%= title %></h1>

  <% if (user) { %>
    <p>Welcome, <%= user.name %></p>
  <% } else { %>
    <p>Please log in</p>
  <% } %>

  <ul>
    <% items.forEach(item => { %>
      <li><%= item %></li>
    <% }); %>
  </ul>

  <%- include('partials/footer') %>
</body>
</html>
*/
```

### Using Handlebars

```javascript
const express = require('express');
const exphbs = require('express-handlebars');

const app = express();

// Configure Handlebars
app.engine('hbs', exphbs.engine({
  extname: '.hbs',
  defaultLayout: 'main',
  layoutsDir: 'views/layouts',
  partialsDir: 'views/partials',
  helpers: {
    formatDate: (date) => {
      return new Date(date).toLocaleDateString();
    },
    eq: (a, b) => a === b,
    json: (obj) => JSON.stringify(obj)
  }
}));

app.set('view engine', 'hbs');

// views/layouts/main.hbs
/*
<!DOCTYPE html>
<html>
<head>
  <title>{{title}}</title>
</head>
<body>
  {{> header}}
  {{{body}}}
  {{> footer}}
</body>
</html>
*/

// views/index.hbs
/*
<h1>{{title}}</h1>

{{#if user}}
  <p>Welcome, {{user.name}}</p>
{{else}}
  <p>Please log in</p>
{{/if}}

<ul>
  {{#each items}}
    <li>{{this}}</li>
  {{/each}}
</ul>

<p>Date: {{formatDate createdAt}}</p>
*/
```

## Security Best Practices

### Security Middleware

```javascript
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');

const app = express();

// Helmet - security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    }
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: { policy: 'same-site' },
  dnsPrefetchControl: true,
  frameguard: { action: 'deny' },
  hsts: { maxAge: 31536000, includeSubDomains: true },
  ieNoOpen: true,
  noSniff: true,
  originAgentCluster: true,
  permittedCrossDomainPolicies: { permittedPolicies: 'none' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  xssFilter: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api', limiter);

// Stricter rate limit for auth routes
const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  message: 'Too many login attempts, please try again later'
});

app.use('/api/auth', authLimiter);

// Body parser with limits
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Data sanitization against NoSQL injection
app.use(mongoSanitize());

// Data sanitization against XSS
app.use(xss());

// Prevent HTTP Parameter Pollution
app.use(hpp({
  whitelist: ['sort', 'fields', 'page', 'limit']
}));

// Trust proxy (if behind reverse proxy)
app.set('trust proxy', 1);

// Disable x-powered-by header
app.disable('x-powered-by');
```

### Input Validation

```javascript
const { body, param, query, validationResult } = require('express-validator');

// Validation middleware
const validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    res.status(422).json({
      status: 'error',
      code: 'VALIDATION_ERROR',
      errors: errors.array().map(err => ({
        field: err.path,
        message: err.msg
      }))
    });
  };
};

// Usage
app.post('/api/users',
  validate([
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Invalid email address'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters')
      .matches(/[a-z]/)
      .withMessage('Password must contain lowercase letter')
      .matches(/[A-Z]/)
      .withMessage('Password must contain uppercase letter')
      .matches(/[0-9]/)
      .withMessage('Password must contain number'),
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Name is required')
      .isLength({ max: 100 })
      .withMessage('Name too long')
      .escape()
  ]),
  async (req, res) => {
    // Validated data
    const { email, password, name } = req.body;
    // Create user
  }
);

app.get('/api/users/:id',
  validate([
    param('id')
      .isMongoId()
      .withMessage('Invalid user ID')
  ]),
  async (req, res) => {
    // Fetch user
  }
);

app.get('/api/posts',
  validate([
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100')
  ]),
  async (req, res) => {
    // List posts
  }
);
```

## Production Configuration

### Production Setup

```javascript
const express = require('express');
const compression = require('compression');
const morgan = require('morgan');
const fs = require('fs');
const path = require('path');

function createProductionApp() {
  const app = express();

  // Trust proxy
  app.set('trust proxy', 1);

  // Compression
  app.use(compression({
    level: 6,
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) {
        return false;
      }
      return compression.filter(req, res);
    }
  }));

  // Logging to file
  const accessLogStream = fs.createWriteStream(
    path.join(__dirname, 'logs', 'access.log'),
    { flags: 'a' }
  );

  app.use(morgan('combined', { stream: accessLogStream }));

  // Conditional logging in console
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('short'));
  }

  // Static files with caching
  app.use(express.static('public', {
    maxAge: '1y',
    etag: true,
    lastModified: true,
    setHeaders: (res, filePath) => {
      if (filePath.match(/\.(html|json)$/)) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    }
  }));

  // Health check for load balancers
  app.get('/health', (req, res) => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage()
    });
  });

  // Readiness check
  app.get('/ready', async (req, res) => {
    try {
      // Check database connection
      await checkDatabase();
      // Check other dependencies
      await checkRedis();

      res.json({ status: 'ready' });
    } catch (err) {
      res.status(503).json({ status: 'not ready', error: err.message });
    }
  });

  return app;
}

// Cluster mode
const cluster = require('cluster');
const os = require('os');

if (cluster.isPrimary) {
  const numCPUs = os.cpus().length;

  console.log(`Primary ${process.pid} is running`);
  console.log(`Forking ${numCPUs} workers`);

  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  cluster.on('exit', (worker, code, signal) => {
    console.log(`Worker ${worker.process.pid} died (${signal || code})`);
    console.log('Forking new worker');
    cluster.fork();
  });

} else {
  const app = createProductionApp();

  app.listen(process.env.PORT || 3000, () => {
    console.log(`Worker ${process.pid} listening on port ${process.env.PORT || 3000}`);
  });
}
```

## Summary

Key concepts covered:
- Express application setup and configuration
- Advanced routing patterns
- Middleware architecture and composition
- Request and response object extensions
- Comprehensive error handling
- Template engine integration
- Security best practices
- Production configuration

Best practices:
1. Use middleware for cross-cutting concerns
2. Organize routes in separate modules
3. Handle errors centrally
4. Validate all input
5. Use security middleware
6. Enable compression in production
7. Implement proper logging
8. Use cluster mode for performance

## Questions to Consider

1. When should you create custom middleware vs use existing packages?
2. How do you handle file uploads securely?
3. What's the best way to version your API in Express?
4. How do you implement graceful shutdown?
5. When should you use template engines vs client-side rendering?
