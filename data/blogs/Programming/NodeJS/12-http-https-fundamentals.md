---
title: "Part 12: HTTP and HTTPS Fundamentals"
description: "Build HTTP servers from scratch, handle requests and responses, implement HTTPS/TLS, and understand the HTTP protocol deeply"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "http", "https", "tls", "web-server", "protocols"]
difficulty: "Intermediate"
readtime: "28"
---

# Part 12: HTTP and HTTPS Fundamentals

The HTTP module is central to Node.js web development. This guide covers building HTTP servers from scratch, handling requests and responses, implementing HTTPS, and understanding the HTTP protocol at a deep level.

## Table of Contents
1. HTTP Protocol Basics
2. Building HTTP Servers
3. Request Handling
4. Response Management
5. HTTPS and TLS
6. HTTP/2 Support
7. Proxy and Tunneling
8. Performance Optimization

## HTTP Protocol Basics

### HTTP Message Structure

```
HTTP Request:
+------------------------------------------+
| Method | Path | HTTP Version             |  Request Line
+------------------------------------------+
| Header-Name: Header-Value                |  Headers
| Header-Name: Header-Value                |
| ...                                      |
+------------------------------------------+
|                                          |  Empty Line
+------------------------------------------+
| Request Body (optional)                  |  Body
+------------------------------------------+

HTTP Response:
+------------------------------------------+
| HTTP Version | Status Code | Status Text |  Status Line
+------------------------------------------+
| Header-Name: Header-Value                |  Headers
| Header-Name: Header-Value                |
| ...                                      |
+------------------------------------------+
|                                          |  Empty Line
+------------------------------------------+
| Response Body                            |  Body
+------------------------------------------+
```

### Basic HTTP Server

```javascript
const http = require('http');

// Simple server
const server = http.createServer((req, res) => {
  console.log(`${req.method} ${req.url}`);
  console.log('Headers:', req.headers);

  res.writeHead(200, {
    'Content-Type': 'text/plain',
    'X-Custom-Header': 'value'
  });

  res.end('Hello, World!');
});

server.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});

// Using events
const server2 = http.createServer();

server2.on('request', (req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ message: 'Hello' }));
});

server2.on('connection', (socket) => {
  console.log('New connection from:', socket.remoteAddress);
});

server2.on('close', () => {
  console.log('Server closed');
});

server2.listen(3001);
```

## Building HTTP Servers

### Production HTTP Server

```javascript
const http = require('http');
const { URL } = require('url');
const { EventEmitter } = require('events');

class HTTPServer extends EventEmitter {
  constructor(options = {}) {
    super();
    this.port = options.port || 3000;
    this.host = options.host || '0.0.0.0';
    this.timeout = options.timeout || 120000;
    this.keepAliveTimeout = options.keepAliveTimeout || 5000;
    this.maxHeadersCount = options.maxHeadersCount || 100;

    this.server = null;
    this.routes = new Map();
    this.middleware = [];
    this.errorHandlers = [];
  }

  // Register middleware
  use(fn) {
    this.middleware.push(fn);
    return this;
  }

  // Register error handler
  onError(fn) {
    this.errorHandlers.push(fn);
    return this;
  }

  // Register route
  route(method, path, handler) {
    const key = `${method.toUpperCase()}:${path}`;
    this.routes.set(key, handler);
    return this;
  }

  get(path, handler) { return this.route('GET', path, handler); }
  post(path, handler) { return this.route('POST', path, handler); }
  put(path, handler) { return this.route('PUT', path, handler); }
  delete(path, handler) { return this.route('DELETE', path, handler); }
  patch(path, handler) { return this.route('PATCH', path, handler); }

  start() {
    return new Promise((resolve, reject) => {
      this.server = http.createServer();

      // Configure server
      this.server.timeout = this.timeout;
      this.server.keepAliveTimeout = this.keepAliveTimeout;
      this.server.maxHeadersCount = this.maxHeadersCount;

      this.server.on('request', (req, res) => {
        this.handleRequest(req, res);
      });

      this.server.on('error', (err) => {
        this.emit('error', err);
        reject(err);
      });

      this.server.on('clientError', (err, socket) => {
        if (err.code === 'ECONNRESET' || !socket.writable) {
          return;
        }
        socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
      });

      this.server.listen(this.port, this.host, () => {
        this.emit('listening', this.server.address());
        resolve(this.server.address());
      });
    });
  }

  async handleRequest(req, res) {
    const startTime = Date.now();

    // Parse URL
    const url = new URL(req.url, `http://${req.headers.host}`);
    req.pathname = url.pathname;
    req.query = Object.fromEntries(url.searchParams);

    // Create context
    const ctx = {
      req,
      res,
      url,
      method: req.method,
      path: url.pathname,
      query: req.query,
      headers: req.headers,
      state: {}
    };

    // Enhance response
    this.enhanceResponse(res);

    try {
      // Run middleware
      await this.runMiddleware(ctx);

      // Find and run route handler
      const handler = this.findRoute(req.method, url.pathname);

      if (handler) {
        await handler(ctx);
      } else {
        res.status(404).json({ error: 'Not Found' });
      }

    } catch (err) {
      await this.handleError(err, ctx);
    } finally {
      const duration = Date.now() - startTime;
      this.emit('request', {
        method: req.method,
        path: url.pathname,
        status: res.statusCode,
        duration
      });
    }
  }

  enhanceResponse(res) {
    // Status helper
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };

    // JSON response
    res.json = (data) => {
      const body = JSON.stringify(data);
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Length', Buffer.byteLength(body));
      res.end(body);
    };

    // HTML response
    res.html = (content) => {
      res.setHeader('Content-Type', 'text/html');
      res.setHeader('Content-Length', Buffer.byteLength(content));
      res.end(content);
    };

    // Redirect
    res.redirect = (url, status = 302) => {
      res.statusCode = status;
      res.setHeader('Location', url);
      res.end();
    };

    // Send file headers
    res.sendHeaders = (headers) => {
      for (const [key, value] of Object.entries(headers)) {
        res.setHeader(key, value);
      }
      return res;
    };
  }

  async runMiddleware(ctx) {
    let index = 0;

    const next = async () => {
      if (index < this.middleware.length) {
        const mw = this.middleware[index++];
        await mw(ctx, next);
      }
    };

    await next();
  }

  findRoute(method, path) {
    // Exact match
    const exact = this.routes.get(`${method}:${path}`);
    if (exact) return exact;

    // Pattern matching
    for (const [key, handler] of this.routes) {
      const [routeMethod, routePath] = key.split(':');

      if (routeMethod !== method) continue;

      // Simple parameter matching
      const pattern = routePath.replace(/:(\w+)/g, '([^/]+)');
      const regex = new RegExp(`^${pattern}$`);
      const match = path.match(regex);

      if (match) {
        // Extract params
        const paramNames = [...routePath.matchAll(/:(\w+)/g)].map(m => m[1]);
        const params = {};
        paramNames.forEach((name, i) => {
          params[name] = match[i + 1];
        });

        return (ctx) => {
          ctx.params = params;
          return handler(ctx);
        };
      }
    }

    return null;
  }

  async handleError(err, ctx) {
    console.error('Request error:', err);

    // Run error handlers
    for (const handler of this.errorHandlers) {
      try {
        await handler(err, ctx);
        if (ctx.res.writableEnded) return;
      } catch (e) {
        console.error('Error handler failed:', e);
      }
    }

    // Default error response
    if (!ctx.res.writableEnded) {
      ctx.res.status(500).json({
        error: 'Internal Server Error',
        message: process.env.NODE_ENV === 'development' ? err.message : undefined
      });
    }
  }

  stop() {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(resolve);
      } else {
        resolve();
      }
    });
  }
}

// Usage
async function runServer() {
  const server = new HTTPServer({ port: 3000 });

  // Middleware
  server.use(async (ctx, next) => {
    console.log(`${ctx.method} ${ctx.path}`);
    await next();
  });

  // Body parser middleware
  server.use(async (ctx, next) => {
    if (['POST', 'PUT', 'PATCH'].includes(ctx.method)) {
      ctx.body = await parseBody(ctx.req);
    }
    await next();
  });

  // Routes
  server.get('/', (ctx) => {
    ctx.res.json({ message: 'Welcome' });
  });

  server.get('/users/:id', (ctx) => {
    ctx.res.json({ userId: ctx.params.id });
  });

  server.post('/users', (ctx) => {
    ctx.res.status(201).json({ created: ctx.body });
  });

  // Error handler
  server.onError((err, ctx) => {
    if (err.status) {
      ctx.res.status(err.status).json({ error: err.message });
    }
  });

  server.on('request', ({ method, path, status, duration }) => {
    console.log(`${method} ${path} ${status} ${duration}ms`);
  });

  await server.start();
  console.log('Server started on port 3000');
}

// Body parser helper
function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    req.on('data', (chunk) => chunks.push(chunk));

    req.on('end', () => {
      const body = Buffer.concat(chunks).toString();
      const contentType = req.headers['content-type'] || '';

      if (contentType.includes('application/json')) {
        try {
          resolve(JSON.parse(body));
        } catch {
          resolve(body);
        }
      } else if (contentType.includes('application/x-www-form-urlencoded')) {
        resolve(Object.fromEntries(new URLSearchParams(body)));
      } else {
        resolve(body);
      }
    });

    req.on('error', reject);
  });
}

runServer().catch(console.error);
```

## Request Handling

### Comprehensive Request Parser

```javascript
const http = require('http');
const { URL } = require('url');
const querystring = require('querystring');

class RequestParser {
  static parse(req) {
    const url = new URL(req.url, `http://${req.headers.host}`);

    return {
      // Basic info
      method: req.method,
      url: req.url,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),

      // Headers
      headers: req.headers,
      contentType: req.headers['content-type'],
      contentLength: parseInt(req.headers['content-length'] || '0'),

      // Client info
      ip: this.getClientIP(req),
      userAgent: req.headers['user-agent'],

      // Protocol info
      protocol: req.socket.encrypted ? 'https' : 'http',
      httpVersion: req.httpVersion,
      secure: req.socket.encrypted || false,

      // Helpers
      is: (type) => this.isContentType(req, type),
      get: (header) => req.headers[header.toLowerCase()],
      accepts: (types) => this.accepts(req, types)
    };
  }

  static getClientIP(req) {
    // Check proxy headers
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }

    const realIP = req.headers['x-real-ip'];
    if (realIP) {
      return realIP;
    }

    return req.socket.remoteAddress;
  }

  static isContentType(req, type) {
    const contentType = req.headers['content-type'] || '';
    return contentType.toLowerCase().includes(type.toLowerCase());
  }

  static accepts(req, types) {
    const accept = req.headers['accept'] || '*/*';

    if (!Array.isArray(types)) {
      types = [types];
    }

    for (const type of types) {
      if (accept.includes(type) || accept.includes('*/*')) {
        return type;
      }
    }

    return false;
  }
}

// Multipart form parser
class MultipartParser {
  static async parse(req) {
    const contentType = req.headers['content-type'] || '';
    const boundary = this.getBoundary(contentType);

    if (!boundary) {
      throw new Error('No boundary found in content-type');
    }

    const buffer = await this.readBody(req);
    return this.parseBuffer(buffer, boundary);
  }

  static getBoundary(contentType) {
    const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/);
    return match ? (match[1] || match[2]) : null;
  }

  static readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  static parseBuffer(buffer, boundary) {
    const parts = [];
    const delimiter = Buffer.from(`--${boundary}`);
    const endDelimiter = Buffer.from(`--${boundary}--`);

    let start = buffer.indexOf(delimiter) + delimiter.length + 2;

    while (start < buffer.length) {
      let end = buffer.indexOf(delimiter, start);

      if (end === -1) {
        end = buffer.indexOf(endDelimiter, start);
        if (end === -1) break;
      }

      const part = buffer.slice(start, end - 2);
      const parsed = this.parsePart(part);

      if (parsed) {
        parts.push(parsed);
      }

      start = end + delimiter.length + 2;
    }

    return parts;
  }

  static parsePart(buffer) {
    const headerEnd = buffer.indexOf('\r\n\r\n');
    if (headerEnd === -1) return null;

    const headerSection = buffer.slice(0, headerEnd).toString();
    const content = buffer.slice(headerEnd + 4);

    const headers = {};
    for (const line of headerSection.split('\r\n')) {
      const [name, ...valueParts] = line.split(':');
      if (name && valueParts.length) {
        headers[name.toLowerCase().trim()] = valueParts.join(':').trim();
      }
    }

    const disposition = headers['content-disposition'] || '';
    const nameMatch = disposition.match(/name="([^"]+)"/);
    const filenameMatch = disposition.match(/filename="([^"]+)"/);

    return {
      name: nameMatch ? nameMatch[1] : undefined,
      filename: filenameMatch ? filenameMatch[1] : undefined,
      contentType: headers['content-type'],
      data: content
    };
  }
}

// Streaming body parser for large uploads
class StreamingBodyParser {
  static createParser(req, options = {}) {
    const maxSize = options.maxSize || 10 * 1024 * 1024; // 10MB

    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];

      req.on('data', (chunk) => {
        size += chunk.length;

        if (size > maxSize) {
          req.destroy();
          reject(new Error('Request body too large'));
          return;
        }

        chunks.push(chunk);
      });

      req.on('end', () => {
        resolve(Buffer.concat(chunks));
      });

      req.on('error', reject);
      req.on('aborted', () => reject(new Error('Request aborted')));
    });
  }

  // Stream directly to file
  static streamToFile(req, filePath, options = {}) {
    const fs = require('fs');
    const maxSize = options.maxSize || 100 * 1024 * 1024; // 100MB

    return new Promise((resolve, reject) => {
      let size = 0;
      const writeStream = fs.createWriteStream(filePath);

      req.on('data', (chunk) => {
        size += chunk.length;

        if (size > maxSize) {
          writeStream.destroy();
          fs.unlinkSync(filePath);
          reject(new Error('File too large'));
          return;
        }

        writeStream.write(chunk);
      });

      req.on('end', () => {
        writeStream.end();
        resolve({ path: filePath, size });
      });

      req.on('error', (err) => {
        writeStream.destroy();
        reject(err);
      });

      writeStream.on('error', reject);
    });
  }
}
```

## Response Management

### Advanced Response Handler

```javascript
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { pipeline } = require('stream');

class ResponseHandler {
  constructor(res) {
    this.res = res;
    this.headersSent = false;
  }

  // Set status code
  status(code) {
    this.res.statusCode = code;
    return this;
  }

  // Set headers
  set(name, value) {
    if (!this.headersSent) {
      this.res.setHeader(name, value);
    }
    return this;
  }

  // Set multiple headers
  headers(obj) {
    for (const [name, value] of Object.entries(obj)) {
      this.set(name, value);
    }
    return this;
  }

  // Set cookie
  cookie(name, value, options = {}) {
    const parts = [`${name}=${encodeURIComponent(value)}`];

    if (options.maxAge) parts.push(`Max-Age=${options.maxAge}`);
    if (options.expires) parts.push(`Expires=${options.expires.toUTCString()}`);
    if (options.path) parts.push(`Path=${options.path}`);
    if (options.domain) parts.push(`Domain=${options.domain}`);
    if (options.secure) parts.push('Secure');
    if (options.httpOnly) parts.push('HttpOnly');
    if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);

    const existing = this.res.getHeader('Set-Cookie') || [];
    const cookies = Array.isArray(existing) ? existing : [existing];
    cookies.push(parts.join('; '));

    this.set('Set-Cookie', cookies);
    return this;
  }

  // Clear cookie
  clearCookie(name, options = {}) {
    return this.cookie(name, '', {
      ...options,
      expires: new Date(0)
    });
  }

  // JSON response
  json(data) {
    const body = JSON.stringify(data);
    this.set('Content-Type', 'application/json');
    this.set('Content-Length', Buffer.byteLength(body));
    this.res.end(body);
  }

  // HTML response
  html(content) {
    this.set('Content-Type', 'text/html; charset=utf-8');
    this.set('Content-Length', Buffer.byteLength(content));
    this.res.end(content);
  }

  // Text response
  text(content) {
    this.set('Content-Type', 'text/plain; charset=utf-8');
    this.set('Content-Length', Buffer.byteLength(content));
    this.res.end(content);
  }

  // Redirect
  redirect(url, status = 302) {
    this.status(status);
    this.set('Location', url);
    this.res.end();
  }

  // Send file
  async sendFile(filePath, options = {}) {
    try {
      const stats = await fs.promises.stat(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const mimeTypes = {
        '.html': 'text/html',
        '.css': 'text/css',
        '.js': 'application/javascript',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.pdf': 'application/pdf'
      };

      this.set('Content-Type', mimeTypes[ext] || 'application/octet-stream');
      this.set('Content-Length', stats.size);

      if (options.download) {
        const filename = options.filename || path.basename(filePath);
        this.set('Content-Disposition', `attachment; filename="${filename}"`);
      }

      // Caching headers
      if (options.maxAge) {
        this.set('Cache-Control', `public, max-age=${options.maxAge}`);
      }

      this.set('Last-Modified', stats.mtime.toUTCString());

      const stream = fs.createReadStream(filePath);
      stream.pipe(this.res);

      return new Promise((resolve, reject) => {
        stream.on('end', resolve);
        stream.on('error', reject);
      });

    } catch (err) {
      if (err.code === 'ENOENT') {
        this.status(404).json({ error: 'File not found' });
      } else {
        throw err;
      }
    }
  }

  // Stream response with compression
  async stream(readableStream, options = {}) {
    const acceptEncoding = options.acceptEncoding || '';

    this.set('Content-Type', options.contentType || 'application/octet-stream');

    let outputStream = this.res;

    if (acceptEncoding.includes('gzip')) {
      this.set('Content-Encoding', 'gzip');
      const gzip = zlib.createGzip();
      readableStream.pipe(gzip).pipe(this.res);
    } else if (acceptEncoding.includes('deflate')) {
      this.set('Content-Encoding', 'deflate');
      const deflate = zlib.createDeflate();
      readableStream.pipe(deflate).pipe(this.res);
    } else {
      readableStream.pipe(this.res);
    }

    return new Promise((resolve, reject) => {
      readableStream.on('end', resolve);
      readableStream.on('error', reject);
    });
  }

  // Server-Sent Events
  sse() {
    this.set('Content-Type', 'text/event-stream');
    this.set('Cache-Control', 'no-cache');
    this.set('Connection', 'keep-alive');
    this.res.flushHeaders();

    return {
      send: (event, data, id) => {
        let message = '';
        if (id) message += `id: ${id}\n`;
        if (event) message += `event: ${event}\n`;
        message += `data: ${JSON.stringify(data)}\n\n`;
        this.res.write(message);
      },
      comment: (text) => {
        this.res.write(`: ${text}\n\n`);
      },
      retry: (ms) => {
        this.res.write(`retry: ${ms}\n\n`);
      },
      close: () => {
        this.res.end();
      }
    };
  }
}

// Compression middleware
function compressionMiddleware(options = {}) {
  const threshold = options.threshold || 1024;

  return async (ctx, next) => {
    await next();

    // Skip if already compressed or no body
    if (ctx.res.getHeader('Content-Encoding')) return;
    if (!ctx.body) return;

    const acceptEncoding = ctx.req.headers['accept-encoding'] || '';
    const body = typeof ctx.body === 'string'
      ? ctx.body
      : JSON.stringify(ctx.body);

    if (Buffer.byteLength(body) < threshold) return;

    if (acceptEncoding.includes('gzip')) {
      const compressed = await new Promise((resolve, reject) => {
        zlib.gzip(body, (err, result) => {
          if (err) reject(err);
          else resolve(result);
        });
      });

      ctx.res.setHeader('Content-Encoding', 'gzip');
      ctx.res.setHeader('Content-Length', compressed.length);
      ctx.res.end(compressed);
    }
  };
}
```

## HTTPS and TLS

### HTTPS Server

```javascript
const https = require('https');
const http = require('http');
const fs = require('fs');
const tls = require('tls');

class HTTPSServer {
  constructor(options = {}) {
    this.port = options.port || 443;
    this.httpPort = options.httpPort || 80;
    this.certPath = options.certPath;
    this.keyPath = options.keyPath;
    this.caPath = options.caPath;
    this.redirectHTTP = options.redirectHTTP !== false;

    this.server = null;
    this.httpServer = null;
  }

  loadCertificates() {
    return {
      key: fs.readFileSync(this.keyPath),
      cert: fs.readFileSync(this.certPath),
      ca: this.caPath ? fs.readFileSync(this.caPath) : undefined
    };
  }

  start(requestHandler) {
    const credentials = this.loadCertificates();

    // HTTPS server
    this.server = https.createServer({
      ...credentials,
      // Security options
      minVersion: 'TLSv1.2',
      ciphers: [
        'ECDHE-ECDSA-AES128-GCM-SHA256',
        'ECDHE-RSA-AES128-GCM-SHA256',
        'ECDHE-ECDSA-AES256-GCM-SHA384',
        'ECDHE-RSA-AES256-GCM-SHA384'
      ].join(':'),
      honorCipherOrder: true
    }, requestHandler);

    this.server.listen(this.port, () => {
      console.log(`HTTPS server listening on port ${this.port}`);
    });

    // HTTP redirect server
    if (this.redirectHTTP) {
      this.httpServer = http.createServer((req, res) => {
        const host = req.headers.host?.split(':')[0] || 'localhost';
        const location = `https://${host}:${this.port}${req.url}`;

        res.writeHead(301, { Location: location });
        res.end();
      });

      this.httpServer.listen(this.httpPort, () => {
        console.log(`HTTP redirect server listening on port ${this.httpPort}`);
      });
    }

    return this;
  }

  // Enable automatic certificate renewal
  enableAutoRenewal(checkInterval = 86400000) {
    setInterval(() => {
      this.checkCertificateExpiry();
    }, checkInterval);
  }

  async checkCertificateExpiry() {
    const cert = fs.readFileSync(this.certPath);
    const certInfo = tls.Certificate(cert);

    const expiryDate = new Date(certInfo.valid_to);
    const daysUntilExpiry = (expiryDate - new Date()) / (1000 * 60 * 60 * 24);

    if (daysUntilExpiry < 30) {
      console.warn(`Certificate expires in ${Math.floor(daysUntilExpiry)} days`);
      // Trigger renewal process
    }
  }

  stop() {
    return Promise.all([
      new Promise(r => this.server?.close(r)),
      new Promise(r => this.httpServer?.close(r))
    ]);
  }
}

// Self-signed certificate generator for development
const { execSync } = require('child_process');

function generateDevCertificates(outputDir = './certs') {
  const keyPath = `${outputDir}/key.pem`;
  const certPath = `${outputDir}/cert.pem`;

  fs.mkdirSync(outputDir, { recursive: true });

  execSync(`openssl req -x509 -newkey rsa:4096 -keyout ${keyPath} -out ${certPath} -days 365 -nodes -subj "/CN=localhost"`, {
    stdio: 'pipe'
  });

  console.log('Development certificates generated');
  return { keyPath, certPath };
}

// Mutual TLS (mTLS)
function createMTLSServer(options) {
  const credentials = {
    key: fs.readFileSync(options.keyPath),
    cert: fs.readFileSync(options.certPath),
    ca: fs.readFileSync(options.caPath),
    requestCert: true,
    rejectUnauthorized: true
  };

  return https.createServer(credentials, (req, res) => {
    const cert = req.socket.getPeerCertificate();

    if (req.client.authorized) {
      console.log('Client authenticated:', cert.subject.CN);
      // Handle request
    } else {
      res.writeHead(401);
      res.end('Client certificate required');
    }
  });
}
```

## HTTP/2 Support

### HTTP/2 Server

```javascript
const http2 = require('http2');
const fs = require('fs');
const path = require('path');

class HTTP2Server {
  constructor(options = {}) {
    this.port = options.port || 443;
    this.keyPath = options.keyPath;
    this.certPath = options.certPath;

    this.server = null;
    this.pushEnabled = options.pushEnabled !== false;
  }

  start(requestHandler) {
    const credentials = {
      key: fs.readFileSync(this.keyPath),
      cert: fs.readFileSync(this.certPath),
      allowHTTP1: true // Fallback for older clients
    };

    this.server = http2.createSecureServer(credentials);

    this.server.on('error', (err) => {
      console.error('Server error:', err);
    });

    this.server.on('stream', (stream, headers) => {
      this.handleStream(stream, headers, requestHandler);
    });

    this.server.listen(this.port, () => {
      console.log(`HTTP/2 server listening on port ${this.port}`);
    });

    return this;
  }

  async handleStream(stream, headers, handler) {
    const method = headers[':method'];
    const path = headers[':path'];
    const authority = headers[':authority'];

    // Create request-like object
    const req = {
      method,
      url: path,
      headers,
      authority,
      stream
    };

    // Create response-like object
    const res = {
      stream,
      statusCode: 200,
      headers: {},

      setHeader(name, value) {
        this.headers[name.toLowerCase()] = value;
      },

      writeHead(status, headers = {}) {
        this.statusCode = status;
        Object.assign(this.headers, headers);
      },

      end(data) {
        stream.respond({
          ':status': this.statusCode,
          ...this.headers
        });
        if (data) stream.end(data);
        else stream.end();
      },

      json(data) {
        this.setHeader('content-type', 'application/json');
        this.end(JSON.stringify(data));
      },

      // Server Push
      push(pushPath, pushHeaders = {}) {
        if (!stream.pushAllowed) return null;

        return new Promise((resolve, reject) => {
          stream.pushStream({
            ':path': pushPath,
            ...pushHeaders
          }, (err, pushStream) => {
            if (err) {
              reject(err);
              return;
            }
            resolve(pushStream);
          });
        });
      }
    };

    try {
      await handler(req, res);
    } catch (err) {
      console.error('Request error:', err);
      if (!stream.destroyed) {
        stream.respond({ ':status': 500 });
        stream.end('Internal Server Error');
      }
    }
  }

  stop() {
    return new Promise((resolve) => {
      this.server?.close(resolve);
    });
  }
}

// HTTP/2 Server Push example
async function http2Handler(req, res) {
  if (req.url === '/') {
    // Push CSS and JS files
    try {
      const cssStream = await res.push('/styles.css', {
        'content-type': 'text/css'
      });
      if (cssStream) {
        cssStream.respond({ ':status': 200 });
        cssStream.end('body { font-family: sans-serif; }');
      }

      const jsStream = await res.push('/app.js', {
        'content-type': 'application/javascript'
      });
      if (jsStream) {
        jsStream.respond({ ':status': 200 });
        jsStream.end('console.log("Pushed!");');
      }
    } catch (err) {
      // Push not supported or failed
    }

    res.setHeader('content-type', 'text/html');
    res.end(`
      <!DOCTYPE html>
      <html>
        <head>
          <link rel="stylesheet" href="/styles.css">
        </head>
        <body>
          <h1>HTTP/2 Server Push</h1>
          <script src="/app.js"></script>
        </body>
      </html>
    `);
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
}

// HTTP/2 Client
async function http2ClientExample() {
  const client = http2.connect('https://localhost:443', {
    rejectUnauthorized: false // For self-signed certs
  });

  client.on('error', console.error);

  const req = client.request({
    ':path': '/',
    ':method': 'GET'
  });

  req.on('response', (headers) => {
    console.log('Status:', headers[':status']);
  });

  let data = '';
  req.on('data', (chunk) => {
    data += chunk;
  });

  req.on('end', () => {
    console.log('Response:', data);
    client.close();
  });

  req.end();
}
```

## Proxy and Tunneling

### HTTP Proxy Server

```javascript
const http = require('http');
const https = require('https');
const { URL } = require('url');
const net = require('net');

class ProxyServer {
  constructor(options = {}) {
    this.port = options.port || 8080;
    this.allowConnect = options.allowConnect !== false;
    this.server = null;
  }

  start() {
    this.server = http.createServer();

    // Handle HTTP requests
    this.server.on('request', (req, res) => {
      this.handleRequest(req, res);
    });

    // Handle HTTPS CONNECT tunneling
    if (this.allowConnect) {
      this.server.on('connect', (req, clientSocket, head) => {
        this.handleConnect(req, clientSocket, head);
      });
    }

    this.server.listen(this.port, () => {
      console.log(`Proxy server listening on port ${this.port}`);
    });

    return this;
  }

  handleRequest(clientReq, clientRes) {
    console.log(`Proxy: ${clientReq.method} ${clientReq.url}`);

    const url = new URL(clientReq.url);
    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname + url.search,
      method: clientReq.method,
      headers: { ...clientReq.headers }
    };

    // Remove hop-by-hop headers
    delete options.headers['proxy-connection'];
    delete options.headers['proxy-authorization'];

    const protocol = url.protocol === 'https:' ? https : http;

    const proxyReq = protocol.request(options, (proxyRes) => {
      clientRes.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(clientRes);
    });

    proxyReq.on('error', (err) => {
      console.error('Proxy request error:', err);
      clientRes.writeHead(502);
      clientRes.end('Bad Gateway');
    });

    clientReq.pipe(proxyReq);
  }

  handleConnect(req, clientSocket, head) {
    const [hostname, port] = req.url.split(':');

    console.log(`CONNECT tunnel: ${hostname}:${port}`);

    const serverSocket = net.connect(
      parseInt(port) || 443,
      hostname,
      () => {
        clientSocket.write(
          'HTTP/1.1 200 Connection Established\r\n' +
          'Proxy-agent: Node.js-Proxy\r\n' +
          '\r\n'
        );

        serverSocket.write(head);
        serverSocket.pipe(clientSocket);
        clientSocket.pipe(serverSocket);
      }
    );

    serverSocket.on('error', (err) => {
      console.error('Tunnel error:', err);
      clientSocket.end();
    });

    clientSocket.on('error', (err) => {
      console.error('Client error:', err);
      serverSocket.end();
    });
  }

  stop() {
    return new Promise((resolve) => {
      this.server?.close(resolve);
    });
  }
}

// Reverse proxy
class ReverseProxy {
  constructor(options = {}) {
    this.port = options.port || 80;
    this.targets = options.targets || {};
    this.server = null;
  }

  start() {
    this.server = http.createServer((req, res) => {
      this.handleRequest(req, res);
    });

    this.server.listen(this.port, () => {
      console.log(`Reverse proxy listening on port ${this.port}`);
    });

    return this;
  }

  handleRequest(clientReq, clientRes) {
    const host = clientReq.headers.host?.split(':')[0];
    const target = this.targets[host];

    if (!target) {
      clientRes.writeHead(404);
      clientRes.end('Not Found');
      return;
    }

    const targetUrl = new URL(target);

    const options = {
      hostname: targetUrl.hostname,
      port: targetUrl.port || 80,
      path: clientReq.url,
      method: clientReq.method,
      headers: {
        ...clientReq.headers,
        host: targetUrl.host,
        'x-forwarded-for': clientReq.socket.remoteAddress,
        'x-forwarded-proto': 'http',
        'x-forwarded-host': host
      }
    };

    const proxyReq = http.request(options, (proxyRes) => {
      // Modify headers if needed
      const headers = { ...proxyRes.headers };

      clientRes.writeHead(proxyRes.statusCode, headers);
      proxyRes.pipe(clientRes);
    });

    proxyReq.on('error', (err) => {
      console.error('Proxy error:', err);
      clientRes.writeHead(502);
      clientRes.end('Bad Gateway');
    });

    clientReq.pipe(proxyReq);
  }

  stop() {
    return new Promise((resolve) => {
      this.server?.close(resolve);
    });
  }
}

// Load balancer
class LoadBalancer {
  constructor(options = {}) {
    this.port = options.port || 80;
    this.servers = options.servers || [];
    this.algorithm = options.algorithm || 'round-robin';
    this.currentIndex = 0;
    this.healthChecks = new Map();
    this.server = null;
  }

  start() {
    this.server = http.createServer((req, res) => {
      this.handleRequest(req, res);
    });

    this.server.listen(this.port, () => {
      console.log(`Load balancer listening on port ${this.port}`);
    });

    // Start health checks
    this.startHealthChecks();

    return this;
  }

  getNextServer() {
    const healthyServers = this.servers.filter(s =>
      this.healthChecks.get(s) !== false
    );

    if (healthyServers.length === 0) {
      return null;
    }

    switch (this.algorithm) {
      case 'round-robin':
        this.currentIndex = (this.currentIndex + 1) % healthyServers.length;
        return healthyServers[this.currentIndex];

      case 'random':
        return healthyServers[Math.floor(Math.random() * healthyServers.length)];

      case 'least-connections':
        // Would need connection tracking
        return healthyServers[0];

      default:
        return healthyServers[0];
    }
  }

  handleRequest(clientReq, clientRes) {
    const target = this.getNextServer();

    if (!target) {
      clientRes.writeHead(503);
      clientRes.end('Service Unavailable');
      return;
    }

    const targetUrl = new URL(target);

    const options = {
      hostname: targetUrl.hostname,
      port: targetUrl.port || 80,
      path: clientReq.url,
      method: clientReq.method,
      headers: {
        ...clientReq.headers,
        'x-forwarded-for': clientReq.socket.remoteAddress
      }
    };

    const proxyReq = http.request(options, (proxyRes) => {
      clientRes.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(clientRes);
    });

    proxyReq.on('error', (err) => {
      console.error(`Backend ${target} error:`, err);
      this.healthChecks.set(target, false);
      clientRes.writeHead(502);
      clientRes.end('Bad Gateway');
    });

    clientReq.pipe(proxyReq);
  }

  startHealthChecks() {
    setInterval(() => {
      for (const server of this.servers) {
        this.checkHealth(server);
      }
    }, 10000);
  }

  async checkHealth(server) {
    const url = new URL(server);

    return new Promise((resolve) => {
      const req = http.request({
        hostname: url.hostname,
        port: url.port || 80,
        path: '/health',
        method: 'GET',
        timeout: 5000
      }, (res) => {
        this.healthChecks.set(server, res.statusCode === 200);
        resolve(res.statusCode === 200);
      });

      req.on('error', () => {
        this.healthChecks.set(server, false);
        resolve(false);
      });

      req.on('timeout', () => {
        req.destroy();
        this.healthChecks.set(server, false);
        resolve(false);
      });

      req.end();
    });
  }

  stop() {
    return new Promise((resolve) => {
      this.server?.close(resolve);
    });
  }
}
```

## Performance Optimization

### HTTP Server Performance

```javascript
const http = require('http');
const cluster = require('cluster');
const os = require('os');

// Clustered HTTP server
if (cluster.isPrimary) {
  const numCPUs = os.cpus().length;

  console.log(`Primary ${process.pid} starting ${numCPUs} workers`);

  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  cluster.on('exit', (worker, code, signal) => {
    console.log(`Worker ${worker.process.pid} died, restarting...`);
    cluster.fork();
  });

} else {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ pid: process.pid }));
  });

  // Performance tuning
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.maxHeadersCount = 50;
  server.timeout = 120000;

  server.listen(3000, () => {
    console.log(`Worker ${process.pid} listening on port 3000`);
  });
}

// Connection pooling for outbound requests
const http = require('http');

const agent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 100,
  maxFreeSockets: 10,
  timeout: 60000
});

function makeRequest(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { agent }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
  });
}

// Response caching
class ResponseCache {
  constructor(options = {}) {
    this.cache = new Map();
    this.maxAge = options.maxAge || 60000;
    this.maxSize = options.maxSize || 100;
  }

  generateKey(req) {
    return `${req.method}:${req.url}`;
  }

  get(req) {
    const key = this.generateKey(req);
    const cached = this.cache.get(key);

    if (!cached) return null;

    if (Date.now() > cached.expires) {
      this.cache.delete(key);
      return null;
    }

    return cached;
  }

  set(req, response) {
    if (this.cache.size >= this.maxSize) {
      // Evict oldest
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    const key = this.generateKey(req);
    this.cache.set(key, {
      headers: response.headers,
      body: response.body,
      status: response.status,
      expires: Date.now() + this.maxAge
    });
  }

  middleware() {
    return (req, res, next) => {
      const cached = this.get(req);

      if (cached) {
        res.writeHead(cached.status, {
          ...cached.headers,
          'X-Cache': 'HIT'
        });
        res.end(cached.body);
        return;
      }

      // Capture response
      const originalEnd = res.end.bind(res);
      const chunks = [];

      res.end = (data) => {
        if (data) chunks.push(data);

        if (res.statusCode === 200) {
          this.set(req, {
            headers: res.getHeaders(),
            body: Buffer.concat(chunks.map(c => Buffer.from(c))),
            status: res.statusCode
          });
        }

        originalEnd(data);
      };

      next();
    };
  }
}
```

## Summary

Key concepts covered:
- HTTP protocol structure and message format
- Building production HTTP servers
- Request parsing including multipart forms
- Response handling with streaming and compression
- HTTPS configuration and TLS security
- HTTP/2 with server push
- Proxy servers and load balancing
- Performance optimization techniques

Best practices:
1. Always set appropriate timeouts
2. Handle errors gracefully at all levels
3. Use keep-alive connections for performance
4. Implement proper request validation
5. Set security headers (CORS, CSP, etc.)
6. Use compression for large responses
7. Consider HTTP/2 for modern applications
8. Implement health checks for backends

## Questions to Consider

1. When would you use HTTP/2 over HTTP/1.1?
2. How do you prevent denial-of-service attacks?
3. What security headers should every API implement?
4. How do you handle large file uploads efficiently?
5. When is server-side caching appropriate?
